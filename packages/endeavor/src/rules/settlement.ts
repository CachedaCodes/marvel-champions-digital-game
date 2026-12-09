/**
 * Settling a finished Endeavor Encounter: the Settlement draft, its drop-by-drop resolution, the one commit, and the
 * Aftermath the page shows.
 *
 * The seam is one pure function of `(run, what the game ended as, the caller's timestamp)`; the caller saves the run it
 * returns. Nothing here reads a clock, the live game or storage, so the same run plus the same result always produces the
 * same draft — the draws come from the run's recorded `shared.rng` and append to `shared.rolls` exactly once.
 *
 * The draft is computed and stored **before** anything is awarded (owner decision, 2026-12-09). That is what makes a
 * reload safe: the six Reward Table rolls and the Aspect Rolls already happened, so reopening the Aftermath never draws
 * again. What is deliberately left until each drop is reached is the **card**: the bucket is read against the pool minus
 * this draft's own earlier picks, so two drops cannot claim one last copy and compensation is never paid against a
 * supply an earlier pick already spent.
 *
 * Scope is victory only. A loss or a concession writes nothing (ticket 07 settles those, with the loss row and SHIELD
 * Tech); it returns `kind: "loss"` and leaves `activeAttempt` in place for that ticket.
 */
import type { CardId } from "@mc/content";
import { dropZoneOf, type LootTier } from "../data/realities.js";
import { REWARD_CARD_TIER, needsAspectRoll, rewardTypeOf } from "../data/rewardTable.js";
import type { CardTier, PoolAspect } from "../data/assetPool.js";
import { SHAWARMA_CARD_ID } from "../data/shawarma.js";
import type {
  AgentId,
  EndeavorAgent,
  EndeavorRun,
  EndeavorSettlement,
  OwnedAsset,
  RewardType,
  SettlementDrop,
} from "../run/types.js";
import { takeFromBucketKey } from "./pool.js";
import { compensationOf, dropOf, openBucketOf } from "./loot.js";
import type { EndeavorProblem, SettlementProblemCode } from "./problems.js";
import { withEvent } from "./events.js";
import { drawDie, withRoll } from "./rolls.js";
import { ASPECT_OF_ROLL } from "./shop.js";

/** The result the finished game carries: only `win` settles in this ticket. */
export interface EncounterOutcome {
  readonly result: "win" | "loss" | "conceded" | "teams";
  readonly reason: string;
}

/** What a caller hands the settler: the game's node id and its own outcome. */
export interface SettleRequest {
  readonly nodeId: string;
  readonly outcome: EncounterOutcome;
}

/**
 * What settling a finished Encounter came to. `win` carries the run (already holding the draft) and the draft itself;
 * `existing` says the run already had this draft and nothing was drawn. `loss` is a winless result this ticket leaves
 * untouched for ticket 07.
 */
export type SettleOutcome =
  | { readonly kind: "win"; readonly run: EndeavorRun; readonly draft: EndeavorSettlement; readonly existing: boolean }
  | { readonly kind: "loss"; readonly run: EndeavorRun }
  | { readonly kind: "refused"; readonly problems: readonly EndeavorProblem<SettlementProblemCode>[] };

/** The result of one drop's resolution step: the run to store, or why the step was refused. */
export type DropOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<SettlementProblemCode>[] };

/** `openDrop` answers whether it changed anything: only an empty chain (compensation) changes the record. */
export type OpenDropOutcome =
  | { readonly ok: true; readonly run: EndeavorRun; readonly changed: boolean }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<SettlementProblemCode>[] };

/** The one commit: `committed: false` is the successful no-op of a second exit from the Aftermath. */
export type CommitOutcome =
  | { readonly ok: true; readonly run: EndeavorRun; readonly committed: boolean }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<SettlementProblemCode>[] };

const refuse = <Code extends string>(code: Code, message: string) => ({
  ok: false as const,
  problems: [{ code, message } as EndeavorProblem<Code>],
});

/** The `refused` arm of a whole-settlement answer, wrapping one problem. */
const refuseSettle = (
  code: SettlementProblemCode,
  message: string,
): Extract<SettleOutcome, { readonly kind: "refused" }> => ({
  kind: "refused",
  problems: [{ code, message }],
});

const agentLabelOf = (agent: AgentId): string => (agent === "A1" ? "Agent 1" : "Agent 2");

/** One line for the roll log, in the words a provenance screen can show. */
const rewardLabelOf = (reward: RewardType): string => {
  switch (reward) {
    case "nothing":
      return "Nothing";
    case "tier-c-basic":
      return "Tier C Basic";
    case "tier-b-roll":
      return "Tier B Roll";
    case "tier-a-roll":
      return "Tier A Roll";
    case "tier-s-roll":
      return "Tier S Roll";
    case "shawarma":
      return "Shawarma";
  }
};

/** The first drop that is still waiting on the Agent, or null when every drop is resolved. */
function nextUnresolved(drops: readonly SettlementDrop[]): SettlementDrop | null {
  return drops.find((drop) => drop.state !== "resolved") ?? null;
}

/** The problems that stop a step on drop `n` before it is even looked at: exists, and all earlier drops are done. */
function orderProblem(drops: readonly SettlementDrop[], n: number): EndeavorProblem<SettlementProblemCode> | null {
  const drop = drops.find((candidate) => candidate.n === n);
  if (!drop) return { code: "unknown_drop", message: `The settlement has no drop ${n}.` };
  const next = nextUnresolved(drops);
  if (next && next.n !== n) {
    return {
      code: "out_of_order",
      message: `Drop ${next.n} (${agentLabelOf(next.agent)}) must be resolved before drop ${n}.`,
    };
  }
  return null;
}

/** The run with drop `n` replaced and the draft around it rebuilt. */
function withDrop(run: EndeavorRun, n: number, next: (drop: SettlementDrop) => SettlementDrop): EndeavorRun {
  const draft = run.pendingSettlement;
  if (!draft) throw new Error("unreachable: withDrop needs a settlement draft");
  return {
    ...run,
    pendingSettlement: {
      ...draft,
      drops: draft.drops.map((drop) => (drop.n === n ? next(drop) : drop)),
    },
  };
}

/**
 * Work out the run's Settlement draft for a finished Encounter, without awarding anything. Refused when the run is not
 * waiting on that Encounter; idempotent when it already holds that Encounter's draft (no new draw, no new rolls).
 */
export function settleEncounter(run: EndeavorRun, request: SettleRequest, at: string): SettleOutcome {
  if (run.pendingSettlement !== null) {
    if (run.pendingSettlement.nodeId !== request.nodeId) {
      return refuseSettle(
        "draft_mismatch",
        `The run is holding a settlement for ${run.pendingSettlement.nodeId}, not ${request.nodeId}.`,
      );
    }
    return { kind: "win", run, draft: run.pendingSettlement, existing: true };
  }
  if (run.activeAttempt === null) {
    return refuseSettle("no_active_attempt", "The run is not waiting on any Encounter.");
  }
  if (run.activeAttempt.nodeId !== request.nodeId) {
    return refuseSettle(
      "attempt_mismatch",
      `The run is waiting on ${run.activeAttempt.nodeId}, not ${request.nodeId}.`,
    );
  }
  if (request.outcome.result !== "win") return { kind: "loss", run };

  const attempt = run.activeAttempt;
  const row = dropZoneOf(attempt.reality, attempt.dz);
  if (!row) throw new Error(`unreachable: ${attempt.reality}/DZ-${attempt.dz} has no printed rewards row`);

  let rng = run.shared.rng;
  let rolls = run.shared.rolls;
  const from = rolls.length + 1;
  let shawarmaLeft = run.shared.shawarma;
  const drops: SettlementDrop[] = [];

  for (const agent of run.agents) {
    for (const lootTier of row.loot) {
      const n = drops.length + 1;
      const [face, afterReward] = drawDie(rng, 6);
      rng = afterReward;
      const reward = rewardTypeOf(lootTier, face);
      rolls = withRoll(rolls, {
        purpose: `loot:reward:${attempt.nodeId}:${n}`,
        value: face,
        result: `${lootTier} → ${rewardLabelOf(reward)} (${agentLabelOf(agent.id)})`,
      });

      const base = { n, agent: agent.id, lootTier, d6: face, reward };
      if (reward === "nothing") {
        drops.push({ ...base, state: "resolved" });
        continue;
      }
      if (reward === "shawarma") {
        if (shawarmaLeft > 0) {
          shawarmaLeft -= 1;
          drops.push({ ...base, state: "resolved", shawarma: true });
        } else {
          drops.push({ ...base, state: "resolved", compensation: compensationOf(reward) });
        }
        continue;
      }
      if (!needsAspectRoll(reward)) {
        // Tier-C Basic: Basic by definition, so it waits for a card and never for an Aspect.
        drops.push({ ...base, state: "card", aspect: "basic", rewardTier: "C" });
        continue;
      }
      const [aspectFace, afterAspect] = drawDie(rng, 6);
      rng = afterAspect;
      const aspect = ASPECT_OF_ROLL[aspectFace];
      rolls = withRoll(rolls, {
        purpose: `loot:aspect:${attempt.nodeId}:${n}`,
        value: aspectFace,
        result: aspect ? `Aspect ${aspect}` : "Your choice",
      });
      drops.push({
        ...base,
        state: aspect ? "card" : "aspect",
        aspectRoll: aspectFace,
        ...(aspect ? { aspect } : {}),
        rewardTier: REWARD_CARD_TIER[reward] as CardTier,
      });
    }
  }

  const to = rolls.length;
  const draft: EndeavorSettlement = {
    nodeId: attempt.nodeId,
    attempt,
    outcome: "win",
    reason: request.outcome.reason,
    settledAt: at,
    dzXp: row.xp,
    drops,
    rolls: to >= from ? { from, to } : null,
  };

  return {
    kind: "win",
    run: {
      ...run,
      shared: { ...run.shared, rng, rolls },
      pendingSettlement: draft,
    },
    draft,
    existing: false,
  };
}

/** Answers a drop that rolled a 6: the Agent names the Aspect, and the drop moves on to its card. */
export function nameDropAspect(run: EndeavorRun, n: number, aspect: PoolAspect): DropOutcome {
  const draft = run.pendingSettlement;
  if (!draft) return refuse("no_active_attempt", "The run is not holding a settlement.");
  const ordered = orderProblem(draft.drops, n);
  if (ordered) return { ok: false, problems: [ordered] };
  const drop = dropOf(run, n);
  if (!drop) return refuse("unknown_drop", `The settlement has no drop ${n}.`);
  if (drop.state !== "aspect") {
    return refuse(
      "drop_not_waiting_for_aspect",
      `Drop ${n} is ${drop.state === "resolved" ? "already resolved" : "not waiting for an Aspect"}.`,
    );
  }
  if (!ASPECTS.includes(aspect)) {
    return refuse("invalid_aspect", `${String(aspect)} is not one of the pool's five Aspects.`);
  }
  return { ok: true, run: withDrop(run, n, (current) => ({ ...current, aspect, state: "card" })) };
}

/** The five pool Aspects, in the Aspect Roll's order (the values `ASPECT_OF_ROLL` can name). */
const ASPECTS: readonly PoolAspect[] = ["basic", "protection", "leadership", "aggression", "justice"];

/**
 * Reaches drop `n`. A card drop whose whole fallback chain is empty has nothing to pick, so it resolves as XP
 * Compensation here and the run changes; any other card drop is left waiting for its pick. Callers invoke this for the
 * next unresolved drop (after a pick, and when the Aftermath opens), and save only when `changed` is true.
 */
export function openDrop(run: EndeavorRun, n: number): OpenDropOutcome {
  const draft = run.pendingSettlement;
  if (!draft) return refuse("no_active_attempt", "The run is not holding a settlement.");
  const ordered = orderProblem(draft.drops, n);
  if (ordered) return { ok: false, problems: [ordered] };
  const drop = dropOf(run, n);
  if (!drop) return refuse("unknown_drop", `The settlement has no drop ${n}.`);
  if (drop.state !== "card") {
    return refuse(
      "drop_not_waiting_for_card",
      `Drop ${n} is ${drop.state === "resolved" ? "already resolved" : "still waiting for its Aspect"}.`,
    );
  }
  if (openBucketOf(run, n) !== null) return { ok: true, run, changed: false };
  return {
    ok: true,
    run: withDrop(run, n, (current) => ({
      ...current,
      state: "resolved",
      compensation: compensationOf(current.reward),
    })),
    changed: true,
  };
}

/** The Agent picks a card out of the drop's open bucket: the one decision a resolved card drop needs. */
export function takeDropCard(run: EndeavorRun, n: number, cardId: CardId): DropOutcome {
  const draft = run.pendingSettlement;
  if (!draft) return refuse("no_active_attempt", "The run is not holding a settlement.");
  const ordered = orderProblem(draft.drops, n);
  if (ordered) return { ok: false, problems: [ordered] };
  const drop = dropOf(run, n);
  if (!drop) return refuse("unknown_drop", `The settlement has no drop ${n}.`);
  if (drop.state !== "card") {
    return refuse(
      "drop_not_waiting_for_card",
      `Drop ${n} is ${drop.state === "resolved" ? "already resolved" : "still waiting for its Aspect"}.`,
    );
  }
  const bucket = openBucketOf(run, n);
  if (!bucket) {
    return refuse("card_not_available", `Drop ${n} has no copies left to draw from; it pays compensation instead.`);
  }
  const entry = bucket.entries.find((candidate) => String(candidate.cardId) === String(cardId));
  if (!entry) {
    return refuse(
      "card_not_available",
      `${String(cardId)} is not in drop ${n}'s bucket (${drop.aspect ?? "unknown"} ${bucket.tier}).`,
    );
  }
  return {
    ok: true,
    run: withDrop(run, n, (current) => ({
      ...current,
      state: "resolved",
      pick: { cardId: entry.cardId, cardTier: bucket.tier, source: "loot" },
      bucketTier: bucket.tier,
    })),
  };
}

/**
 * Whether every drop still waiting can only pay compensation because its whole chain is empty. Such a draft has no
 * choice left, so its Aftermath may leave: the exit resolves those drops as it commits. A drop waiting for an Aspect or
 * for a card with copies left is actionable and keeps the run on the screen.
 */
export function canCommitByCompensation(run: EndeavorRun): boolean {
  const draft = run.pendingSettlement;
  if (!draft) return false;
  const unresolved = draft.drops.filter((drop) => drop.state !== "resolved");
  return unresolved.every((drop) => drop.state === "card" && openBucketOf(run, drop.n) === null);
}

/** How much XP a drop paid, for the commit's per-Agent totals. */
const compensationOfDrop = (drop: SettlementDrop): number => drop.compensation ?? 0;

/**
 * Applies the draft to the run: both Agents' XP and Assets, the copies out of the pool, the Shawarma supply and one
 * `settle` event, then clears the draft and the attempt. Applying again with no draft is a successful no-op, so the
 * Aftermath's exit can never award twice.
 */
export function commitSettlement(run: EndeavorRun, at: string): CommitOutcome {
  const draft = run.pendingSettlement;
  if (!draft) return { ok: true, run, committed: false };

  const unresolved = draft.drops.filter((drop) => drop.state !== "resolved");
  if (unresolved.length > 0) {
    return refuse("drops_unresolved", `Drops ${unresolved.map((drop) => drop.n).join(", ")} are still unresolved.`);
  }

  const xp: Record<AgentId, number> = { A1: 0, A2: 0 };
  const cards: Record<AgentId, OwnedAsset[]> = { A1: [], A2: [] };
  let awardedShawarma = 0;
  let assetPool = run.shared.assetPool;

  for (const agent of run.agents) {
    xp[agent.id] =
      draft.dzXp +
      draft.drops.filter((drop) => drop.agent === agent.id).reduce((sum, drop) => sum + compensationOfDrop(drop), 0);
  }

  for (const drop of draft.drops) {
    if (drop.pick) {
      const bucketTier = drop.pick.cardTier;
      const aspect = drop.aspect;
      if (bucketTier === null || aspect === undefined) {
        throw new Error("unreachable: a looted card has a bucket and an Aspect");
      }
      assetPool = takeFromBucketKey(assetPool, `${aspect}:${bucketTier}:${drop.pick.cardId}`);
      cards[drop.agent].push(drop.pick);
    } else if (drop.shawarma) {
      cards[drop.agent].push({ cardId: SHAWARMA_CARD_ID, cardTier: null, source: "shawarma" });
      awardedShawarma += 1;
    }
  }

  const updated = run.agents.map((agent) => ({
    ...agent,
    xp: agent.xp + xp[agent.id],
    generalAssets: [...agent.generalAssets, ...cards[agent.id]],
  }));
  const [firstUpdated, secondUpdated] = updated;
  if (!firstUpdated || !secondUpdated) throw new Error("unreachable: a run always seats two Agents");
  const agents: [EndeavorAgent, EndeavorAgent] = [firstUpdated, secondUpdated];

  const detail = {
    nodeId: draft.nodeId,
    reality: draft.attempt.reality,
    dz: draft.attempt.dz,
    attempt: draft.attempt.attempt,
    scenarioId: draft.attempt.scenarioId,
    difficulty: draft.attempt.difficulty,
    seed: draft.attempt.seed,
    xp,
    cards,
    shawarma: awardedShawarma,
    rolls: draft.rolls,
  };

  const history = withEvent(run.history, {
    at,
    kind: "settle",
    agent: "shared",
    result: `Settled ${draft.attempt.scenarioId} (Reality ${draft.attempt.reality} DZ-${draft.attempt.dz}): +${xp.A1} XP to Agent 1, +${xp.A2} XP to Agent 2.`,
    detail,
  });

  return {
    ok: true,
    committed: true,
    run: {
      ...run,
      agents,
      shared: {
        ...run.shared,
        assetPool,
        shawarma: Math.max(0, run.shared.shawarma - awardedShawarma),
      },
      history,
      activeAttempt: null,
      pendingSettlement: null,
    },
  };
}

/** Where one Aftermath line came from; the page words each source differently. */
export type AftermathLineSource = "dz" | "loot" | "shawarma" | "nothing" | "compensation";

/** One structured Aftermath line. The page model turns it into copy and card names. */
export interface AftermathLine {
  readonly source: AftermathLineSource;
  readonly agent: AgentId | "shared";
  /** XP the line paid (0 for a card, Shawarma or `nothing`). */
  readonly amount: number;
  readonly drop?: number;
  readonly lootTier?: LootTier;
  readonly cardId?: CardId;
  readonly cardTier?: CardTier | null;
  readonly reward?: RewardType;
  readonly rewardTier?: CardTier;
  readonly bucketTier?: CardTier;
  readonly aspect?: PoolAspect;
  readonly d6?: number;
  readonly aspectRoll?: number;
}

/** One Agent's XP around the settlement: what the draft grants, shown before it is committed. */
export interface AftermathAgent {
  readonly id: AgentId;
  readonly xpBefore: number;
  readonly xpAfter: number;
  readonly xpGained: number;
}

/** Everything the Aftermath screen shows, worked out from the draft without changing the run. */
export interface EndeavorAftermath {
  readonly nodeId: string;
  readonly scenarioId: string;
  readonly reality: number;
  readonly dz: number;
  readonly attempt: number;
  readonly difficulty: EndeavorSettlement["attempt"]["difficulty"];
  readonly seed: number;
  readonly reason: string;
  readonly agents: readonly AftermathAgent[];
  readonly lines: readonly AftermathLine[];
  readonly drops: readonly SettlementDrop[];
  readonly resolved: number;
  readonly total: number;
  /** The drop the Agent must answer next, or null when all six are resolved. */
  readonly nextDrop: number | null;
  /** A settled victory marks the Drop Zone cleared; the Influence Slot mark is ticket 08's line. */
  readonly cleared: true;
  readonly rolls: { readonly from: number; readonly to: number } | null;
}

/**
 * The Aftermath of the run's Settlement draft, or null when there is none. Pure: it reads the draft and projects the XP
 * the commit will grant, so the screen can show "before → after" without awarding anything.
 */
export function aftermathOf(run: EndeavorRun): EndeavorAftermath | null {
  const draft = run.pendingSettlement;
  if (!draft) return null;

  const agents: readonly AftermathAgent[] = run.agents.map((agent) => {
    const awarded = draft.drops
      .filter((drop) => drop.agent === agent.id)
      .reduce((sum, drop) => sum + (drop.compensation ?? 0), 0);
    const gained = draft.dzXp + awarded;
    return { id: agent.id, xpBefore: agent.xp, xpAfter: agent.xp + gained, xpGained: gained };
  });

  const lines: AftermathLine[] = [];
  for (const agent of run.agents) {
    lines.push({ source: "dz", agent: agent.id, amount: draft.dzXp });
  }
  for (const drop of draft.drops) {
    switch (drop.state) {
      case "aspect":
      case "card":
        // Still being resolved: the drop list shows it, not a line the settlement has not produced yet.
        break;
      case "resolved":
        if (drop.pick) {
          lines.push({
            source: "loot",
            agent: drop.agent,
            amount: 0,
            drop: drop.n,
            lootTier: drop.lootTier,
            cardId: drop.pick.cardId,
            cardTier: drop.pick.cardTier,
            reward: drop.reward,
            ...(drop.rewardTier ? { rewardTier: drop.rewardTier } : {}),
            ...(drop.aspect ? { aspect: drop.aspect } : {}),
            d6: drop.d6,
            ...(drop.aspectRoll !== undefined ? { aspectRoll: drop.aspectRoll } : {}),
          });
        } else if (drop.shawarma) {
          lines.push({
            source: "shawarma",
            agent: drop.agent,
            amount: 0,
            drop: drop.n,
            lootTier: drop.lootTier,
            cardId: SHAWARMA_CARD_ID,
            cardTier: null,
            reward: drop.reward,
            d6: drop.d6,
          });
        } else if (drop.compensation !== undefined) {
          lines.push({
            source: "compensation",
            agent: drop.agent,
            amount: drop.compensation,
            drop: drop.n,
            lootTier: drop.lootTier,
            reward: drop.reward,
            ...(drop.rewardTier ? { rewardTier: drop.rewardTier } : {}),
            d6: drop.d6,
            ...(drop.aspectRoll !== undefined ? { aspectRoll: drop.aspectRoll } : {}),
          });
        } else {
          lines.push({
            source: "nothing",
            agent: drop.agent,
            amount: 0,
            drop: drop.n,
            lootTier: drop.lootTier,
            reward: drop.reward,
            d6: drop.d6,
          });
        }
        break;
    }
  }

  const next = nextUnresolved(draft.drops);
  return {
    nodeId: draft.nodeId,
    scenarioId: draft.attempt.scenarioId,
    reality: draft.attempt.reality,
    dz: draft.attempt.dz,
    attempt: draft.attempt.attempt,
    difficulty: draft.attempt.difficulty,
    seed: draft.attempt.seed,
    reason: draft.reason,
    agents,
    lines,
    drops: draft.drops,
    resolved: draft.drops.filter((drop) => drop.state === "resolved").length,
    total: draft.drops.length,
    nextDrop: next?.n ?? null,
    cleared: true,
    rolls: draft.rolls,
  };
}
