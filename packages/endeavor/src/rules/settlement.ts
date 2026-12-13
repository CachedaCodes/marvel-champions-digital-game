/**
 * Settling a finished Endeavor Encounter: the Settlement draft, its drop-by-drop resolution, the one commit, the undo,
 * and the Aftermath the page shows.
 *
 * The seam is one pure function of `(run, what the game ended as, the caller's timestamp)`; the caller saves the run it
 * returns. Nothing here reads a clock, the live game or storage, so the same run plus the same result always produces the
 * same draft — the draws come from the run's recorded `shared.rng` and append to `shared.rolls` exactly once.
 *
 * The draft is computed and stored **before** anything is awarded (owner decision, 2026-12-09). That is what makes a
 * reload safe: the Reward Table rolls and the Aspect Rolls already happened, so reopening the Aftermath never draws
 * again. What is deliberately left until each drop is reached is the **card**: the bucket is read against the pool minus
 * this draft's own earlier picks, so two drops cannot claim one last copy and compensation is never paid against a
 * supply an earlier pick already spent.
 *
 * Three outcomes, one mechanism (ticket 07):
 *
 * - a **win** pays the DZ row, the counted modular rows, the side schemes and every credited minion defeat;
 * - a **loss** pays the loss row, the side schemes, every credited minion defeat and a SHIELD Tech card;
 * - a **concession** (or a `teams` game) is a **void**: the attempt is released with one recorded line and no award, so
 *   conceding can never become the cheapest XP-and-Tech farm in the mode.
 *
 * The Life Model Decoy call (ticket 26) mixes the first two per Agent, on the Encounter's real outcome: a team
 * **win** in which an Agent called the LMD pays that Agent as a loss — the loss row for the Encounter's
 * difficulty and the loss Tech lifecycle, no DZ or modular win rows — while the Drop Zone's influence slot
 * still marks for both Agents and the calling Agent still receives their influence award. The other Agent
 * settles as the win it was. A team **loss** is an ordinary loss for both, call or not. The calls are recorded
 * on the draft and the settle event, so replay, undo and ticket 21's achievements read the same record.
 *
 * The void is not a draft. A win and a loss are the same draft with different `outcome`, which is why the Aftermath never
 * needs to know which kind it opened.
 */
import { PLAYABLE_CARDS, type CardId } from "@mc/content";
import type { CardPool, LogWrite, RngState } from "@mc/engine";
import { isLmdCall, type LmdCall } from "../data/lmd.js";
import { dropZoneOf, type DropZoneNumber, type LootTier, type RealityNumber } from "../data/realities.js";
import { REWARD_CARD_TIER, needsAspectRoll, rewardTypeOf } from "../data/rewardTable.js";
import { POOL_ASPECTS, type CardTier, type PoolAspect } from "../data/assetPool.js";
import { SHAWARMA_CARD_ID } from "../data/shawarma.js";
import { lossRowOf } from "../data/lossRewards.js";
import { modularRewardOf, modularTierOf, type ModularTier } from "../data/modularSets.js";
import type {
  AgentId,
  Candidate,
  DropSource,
  EndeavorAgent,
  EndeavorRun,
  EndeavorSettlement,
  HeldTech,
  InfluenceAward,
  InfluenceChoice,
  LeaveAward,
  LeaveChoice,
  OwnedAsset,
  Roll,
  RewardType,
  RunEvent,
  SettlementAchievementAward,
  SettlementDrop,
  SettlementXpLine,
} from "../run/types.js";
import { ASSET_POOL_ENTRIES } from "../data/assetPool.js";
import { returnToBucket, takeFromBucketKey } from "./pool.js";
import { compensationOf, dropOf, openBucketOf } from "./loot.js";
import type { EndeavorProblem, SettlementProblemCode } from "./problems.js";
import { latestSettlement, withEvent, withUndoEvent } from "./events.js";
import { drawDie, withRoll } from "./rolls.js";
import { ASPECT_OF_ROLL } from "./shop.js";
import { deckOf } from "./deck.js";
import { loadoutOf } from "./mastery.js";
import {
  achievementAwardsForWin,
  achievementPaymentResultOf,
  achievementPaymentsForSettlement,
  queuedAchievementDropsOf,
} from "./achievements.js";
import { lootTierOfMinionHealth, minionHealthOf, SIDE_SCHEME_XP } from "./minions.js";
import { settledTechOf, techOfferFor } from "./tech.js";
import {
  awardForWin,
  drawInfluence,
  eligibleLeaveHeroesOf,
  influenceLootTierOf,
  resetExcludedHeroIdsOf,
  targetTierOf,
  type InfluenceDraw,
  type InfluenceDrawState,
  type InfluenceOutcome,
} from "./influence.js";

/** The result the finished game carries. */
export interface EncounterOutcome {
  readonly result: "win" | "loss" | "conceded" | "teams";
  readonly reason: string;
}

/** What a caller hands the settler: the game's node id, its outcome, and the facts the settlement pays from. */
export interface SettleRequest {
  readonly nodeId: string;
  readonly outcome: EncounterOutcome;
  /** Credited minion defeats by Agent, in the order they happened (the feat fold's reading). */
  readonly minionsDefeated: Readonly<Record<AgentId, readonly CardId[]>>;
  /** Side schemes defeated this game, both seats together. */
  readonly sideSchemesDefeated: number;
  /** The Life Model Decoy call each Agent made in this game, or null — read from the finished game's campaign
   * writes (`lmdCallsOfWrites`). Absent means no call was recorded for that Agent. */
  readonly lmdCalls?: Readonly<Partial<Record<AgentId, LmdCall | null>>>;
}

/**
 * What settling a finished Encounter came to. `draft` carries the run (already holding the draft) and the draft itself;
 * `existing` says the run already had this draft and nothing was drawn. `void` released a winless, lossless attempt.
 */
export type SettleOutcome =
  | {
      readonly kind: "draft";
      readonly run: EndeavorRun;
      readonly draft: EndeavorSettlement;
      readonly existing: boolean;
    }
  | { readonly kind: "void"; readonly run: EndeavorRun }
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

/** Undoing the latest settlement: the run with the reversal applied and one `undo` event, or why it was refused. */
export type UndoOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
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

/** No Life Model Decoy call by either Agent: the record every absent or older input normalizes to. */
const noLmdCalls = (): Record<AgentId, LmdCall | null> => ({ A1: null, A2: null });

/**
 * The calls a settle request carries, normalized per Agent — or null when a present value is not a call an
 * activation can record, which the settler refuses as impossible game facts rather than paying as nothing.
 */
function lmdCallsOfRequest(calls: SettleRequest["lmdCalls"]): Record<AgentId, LmdCall | null> | null {
  const normalized = noLmdCalls();
  for (const agent of ["A1", "A2"] as const) {
    const call = calls?.[agent];
    if (call === undefined || call === null) continue;
    if (!isLmdCall(call)) return null;
    normalized[agent] = call;
  }
  return normalized;
}

/** The calls a stored draft or settle detail carries, normalized the same way (absent stays absent-as-null). */
function lmdCallsOfRecord(
  calls: Readonly<Partial<Record<AgentId, LmdCall | null>>> | undefined,
): Record<AgentId, LmdCall | null> {
  return {
    A1: calls?.A1 !== undefined && isLmdCall(calls.A1) ? calls.A1 : null,
    A2: calls?.A2 !== undefined && isLmdCall(calls.A2) ? calls.A2 : null,
  };
}

/**
 * The Life Model Decoy calls a finished game recorded, per Agent: the first `lmdCall` campaign write each
 * seat made (the discard cost allows at most one), seat 1 → A1 and seat 2 → A2 as `seatOf` seats them.
 * Anything else — another field, a shared write, an unrecognized option — is not a call and is ignored, so
 * a game that never drew the card settles exactly as it always has.
 */
export function lmdCallsOfWrites(writes: readonly LogWrite[] | null | undefined): Record<AgentId, LmdCall | null> {
  const calls = noLmdCalls();
  for (const write of writes ?? []) {
    if (write.field !== "lmdCall" || write.value.kind !== "choice" || !isLmdCall(write.value.option)) continue;
    const agent: AgentId | null = write.seatNumber === 1 ? "A1" : write.seatNumber === 2 ? "A2" : null;
    if (agent !== null && calls[agent] === null) calls[agent] = write.value.option;
  }
  return calls;
}

/**
 * Whether this Agent is paid as a loss: every Agent of a lost Encounter, and — on a won one — only an Agent
 * who called the Life Model Decoy (ticket 26). The Encounter itself still settles with its real outcome, so
 * the Drop Zone clears and its influence slot marks for both.
 */
const settledAsLossOf = (
  outcome: "win" | "loss",
  calls: Readonly<Record<AgentId, LmdCall | null>>,
  agent: AgentId,
): boolean => outcome === "loss" || calls[agent] !== null;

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
    if (drop.state === "resolved") {
      return { code: "out_of_order", message: `Drop ${n} is already resolved; drop ${next.n} is next.` };
    }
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

/** One drop's card or nothing: the draws are described by plain data before any of them happens. */
interface DrawnDrop {
  readonly agent: AgentId;
  readonly source: DropSource;
  readonly lootTier: LootTier;
  readonly minion?: { readonly cardId: CardId; readonly hp: number };
  readonly modularSet?: { readonly setId: string; readonly tier: ModularTier };
  readonly achievementPayment?: number;
  readonly achievementLineId?: string;
}

/**
 * The drops a draft owes, in draw order: per Agent, the DZ row's printed tiers, then the counted modular rows
 * (highest tier first), then the credited minion defeats in game order, then the loss row. An Agent settled
 * as a loss (`settledAsLossOf`) has no DZ or modular rows and exactly one loss-row drop; the minion defeats
 * are credited either way, exactly as a loss has always paid them.
 */
function dropsToDraw(
  run: EndeavorRun,
  settledAsLoss: Readonly<Record<AgentId, boolean>>,
  request: SettleRequest,
  pool: CardPool,
): { readonly drops: readonly DrawnDrop[]; readonly unbanded: EndeavorSettlement["unbandedMinions"] } {
  const attempt = run.activeAttempt;
  if (!attempt) throw new Error("unreachable: a draft is worked out over a launched attempt");
  const drops: DrawnDrop[] = [];
  const unbanded: { agent: AgentId; cardId: CardId; hp: number }[] = [];

  const modularCounted = attempt.rewardModularSetIds
    .map((setId) => ({ setId, tier: modularTierOf(setId) }))
    .filter((entry): entry is { setId: string; tier: ModularTier } => entry.tier !== null)
    .sort((left, right) => Number(right.tier.slice(2)) - Number(left.tier.slice(2)));

  for (const agent of run.agents) {
    if (!settledAsLoss[agent.id]) {
      const row = dropZoneOf(attempt.reality, attempt.dz);
      if (!row) throw new Error(`unreachable: ${attempt.reality}/DZ-${attempt.dz} has no printed rewards row`);
      for (const lootTier of row.loot) drops.push({ agent: agent.id, source: "dz", lootTier });
      for (const set of modularCounted) {
        drops.push({ agent: agent.id, source: "modular", lootTier: modularRewardOf(set.tier).loot, modularSet: set });
      }
    } else {
      drops.push({ agent: agent.id, source: "loss", lootTier: lossRowOf(attempt.difficulty).loot });
    }
    for (const cardId of request.minionsDefeated[agent.id]) {
      const hp = minionHealthOf(cardId, pool);
      if (hp === null) {
        throw new InvalidGameFacts(`${String(cardId)} is not a minion in the card pool.`);
      }
      const lootTier = lootTierOfMinionHealth(hp);
      if (lootTier === null) {
        unbanded.push({ agent: agent.id, cardId, hp });
        continue;
      }
      drops.push({ agent: agent.id, source: "minion", lootTier, minion: { cardId, hp } });
    }
  }
  return { drops, unbanded };
}

/** Thrown inside the draft builder for facts no payment can represent; `settleEncounter` turns it into a refusal. */
class InvalidGameFacts extends Error {}

/** The mutable draw state one drop's rolls advance (the settlement's own, or a post-commit influence loot's). */
interface DropRollState {
  readonly rng: RngState;
  readonly rolls: readonly Roll[];
  readonly shawarmaLeft: number;
}

/**
 * Rolls one planned drop: the Reward Table's die, then the Aspect Roll when the reward needs one, appending both draws
 * to the log. The card is deliberately not picked here — the bucket is read when the Agent reaches the drop.
 */
function rollOneDrop(input: {
  readonly planned: DrawnDrop;
  readonly n: number;
  readonly nodeId: string;
  readonly state: DropRollState;
}): { readonly drop: SettlementDrop; readonly state: DropRollState } {
  const { planned, n, nodeId } = input;
  let { rng, rolls, shawarmaLeft } = input.state;
  const [face, afterReward] = drawDie(rng, 6);
  rng = afterReward;
  const reward = rewardTypeOf(planned.lootTier, face);
  rolls = withRoll(rolls, {
    purpose: `loot:reward:${nodeId}:${n}`,
    value: face,
    result: `${planned.lootTier} → ${rewardLabelOf(reward)} (${agentLabelOf(planned.agent)})`,
  });

  const base = {
    n,
    agent: planned.agent,
    source: planned.source,
    lootTier: planned.lootTier,
    d6: face,
    reward,
    ...(planned.minion ? { minion: planned.minion } : {}),
    ...(planned.modularSet ? { modularSet: planned.modularSet } : {}),
    ...(planned.achievementPayment !== undefined ? { achievementPayment: planned.achievementPayment } : {}),
    ...(planned.achievementLineId !== undefined ? { achievementLineId: planned.achievementLineId } : {}),
  };
  if (reward === "nothing") {
    return { drop: { ...base, state: "resolved" }, state: { rng, rolls, shawarmaLeft } };
  }
  if (reward === "shawarma") {
    if (shawarmaLeft > 0) {
      shawarmaLeft -= 1;
      return { drop: { ...base, state: "resolved", shawarma: true }, state: { rng, rolls, shawarmaLeft } };
    }
    return {
      drop: { ...base, state: "resolved", compensation: compensationOf(reward) },
      state: { rng, rolls, shawarmaLeft },
    };
  }
  if (!needsAspectRoll(reward)) {
    // Tier-C Basic: Basic by definition, so it waits for a card and never for an Aspect.
    return { drop: { ...base, state: "card", aspect: "basic", rewardTier: "C" }, state: { rng, rolls, shawarmaLeft } };
  }
  const [aspectFace, afterAspect] = drawDie(rng, 6);
  rng = afterAspect;
  const aspect = ASPECT_OF_ROLL[aspectFace];
  rolls = withRoll(rolls, {
    purpose: `loot:aspect:${nodeId}:${n}`,
    value: aspectFace,
    result: aspect ? `Aspect ${aspect}` : "Your choice",
  });
  return {
    drop: {
      ...base,
      state: aspect ? "card" : "aspect",
      aspectRoll: aspectFace,
      ...(aspect ? { aspect } : {}),
      rewardTier: REWARD_CARD_TIER[reward] as CardTier,
    },
    state: { rng, rolls, shawarmaLeft },
  };
}

/**
 * The XP lines a draft owes, per Agent, in payout order: the row first, then the modular sum, the side schemes,
 * then the achievement lines this victory completes (ticket 21), each naming its printed line. An Agent settled
 * as a loss (`settledAsLossOf`) takes the loss row at the Encounter's difficulty and no modular sum; the side
 * schemes are shared either way, exactly as a loss has always paid them.
 */
function xpLinesToPay(
  run: EndeavorRun,
  settledAsLoss: Readonly<Record<AgentId, boolean>>,
  request: SettleRequest,
  achievementAwards: readonly SettlementAchievementAward[] = [],
): readonly SettlementXpLine[] {
  const attempt = run.activeAttempt;
  if (!attempt) throw new Error("unreachable: a draft is worked out over a launched attempt");
  const lines: SettlementXpLine[] = [];
  const modular = attempt.rewardModularSetIds
    .map((setId) => ({ setId, tier: modularTierOf(setId) }))
    .filter((entry): entry is { setId: string; tier: ModularTier } => entry.tier !== null);
  for (const agent of run.agents) {
    if (!settledAsLoss[agent.id]) {
      const row = dropZoneOf(attempt.reality, attempt.dz);
      if (!row) throw new Error(`unreachable: ${attempt.reality}/DZ-${attempt.dz} has no printed rewards row`);
      lines.push({ agent: agent.id, source: "dz", amount: row.xp });
    } else {
      lines.push({
        agent: agent.id,
        source: "loss",
        amount: lossRowOf(attempt.difficulty).xp,
        difficulty: attempt.difficulty,
      });
    }
    if (!settledAsLoss[agent.id] && modular.length > 0) {
      lines.push({
        agent: agent.id,
        source: "modular",
        amount: modular.reduce((sum, entry) => sum + modularRewardOf(entry.tier).xp, 0),
        modularSets: modular,
      });
    }
    if (request.sideSchemesDefeated > 0) {
      lines.push({
        agent: agent.id,
        source: "sideScheme",
        amount: request.sideSchemesDefeated * SIDE_SCHEME_XP,
        sideSchemes: request.sideSchemesDefeated,
      });
    }
    for (const award of achievementAwards) {
      if (award.xp > 0 && award.agents.includes(agent.id)) {
        lines.push({ agent: agent.id, source: "achievement", amount: award.xp, achievementLineId: award.lineId });
      }
    }
  }
  return lines;
}

/**
 * Work out the run's Settlement draft for a finished Encounter, without awarding anything. Refused when the run is not
 * waiting on that Encounter; idempotent when it already holds that Encounter's draft (no new draw, no new rolls). A
 * concession or a `teams` result is a void: one event and no draft.
 */
export function settleEncounter(
  run: EndeavorRun,
  request: SettleRequest,
  at: string,
  pool: CardPool = PLAYABLE_CARDS,
): SettleOutcome {
  if (run.pendingSettlement !== null) {
    if (run.pendingSettlement.nodeId !== request.nodeId) {
      return refuseSettle(
        "draft_mismatch",
        `The run is holding a settlement for ${run.pendingSettlement.nodeId}, not ${request.nodeId}.`,
      );
    }
    return { kind: "draft", run, draft: run.pendingSettlement, existing: true };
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
  if (!Number.isInteger(request.sideSchemesDefeated) || request.sideSchemesDefeated < 0) {
    return refuseSettle(
      "invalid_game_facts",
      `The game reported ${request.sideSchemesDefeated} completed side schemes; a count is a non-negative integer.`,
    );
  }
  const lmdCalls = lmdCallsOfRequest(request.lmdCalls);
  if (lmdCalls === null) {
    return refuseSettle(
      "invalid_game_facts",
      "The game reported a Life Model Decoy call that no activation can record.",
    );
  }

  const attempt = run.activeAttempt;
  if (request.outcome.result === "conceded" || request.outcome.result === "teams") {
    return { kind: "void", run: voidRun(run, request, at, lmdCalls) };
  }
  const outcome = request.outcome.result === "win" ? "win" : "loss";
  // Per Agent, on the real outcome: a loss settles both as losses; a win settles a calling Agent as a loss
  // and the other as the win it was (ticket 26). The draft's own outcome stays the real one throughout.
  const settledAsLoss: Record<AgentId, boolean> = {
    A1: settledAsLossOf(outcome, lmdCalls, "A1"),
    A2: settledAsLossOf(outcome, lmdCalls, "A2"),
  };

  let drawn: { readonly drops: readonly DrawnDrop[]; readonly unbanded: EndeavorSettlement["unbandedMinions"] };
  try {
    drawn = dropsToDraw(run, settledAsLoss, request, pool);
  } catch (error) {
    if (error instanceof InvalidGameFacts) return refuseSettle("invalid_game_facts", error.message);
    throw error;
  }
  const achievementAwards =
    outcome === "win"
      ? achievementAwardsForWin(run, {
          reality: attempt.reality,
          dz: attempt.dz,
          scenarioId: attempt.scenarioId,
          modularSetIds: attempt.modularSetIds,
        })
      : [];
  // A Reality completion's printed choice (ticket 22): per receiving Agent, On Leave or the Drop. An award with a
  // Reality and a Loot Tier is a `loot-or-leave` line (#01–#05; #06 prints no Drop, so it carries none). An Agent
  // with no recruited hero to send has the Drop forced, resolved here like an influence award that can only pay
  // loot; an Agent who may choose rolls their Drop only when they answer it below, so no roll is spent unchosen.
  const leaves: LeaveAward[] = [];
  for (const award of achievementAwards) {
    if (award.reality === undefined || award.lootTier === null) continue;
    for (const agent of award.agents) {
      const canLeave = eligibleLeaveHeroesOf(run, agent).length > 0;
      leaves.push({
        agent,
        lineId: award.lineId,
        reality: award.reality,
        lootTier: award.lootTier,
        options: canLeave ? ["leave", "drop"] : ["drop"],
        resolution: canLeave ? null : { kind: "drop", lootTier: award.lootTier },
      });
    }
  }
  const xp = xpLinesToPay(run, settledAsLoss, request, achievementAwards);

  // The influence checkboxes a victory filled. The award is worked out before the drops but a reveal is drawn after
  // them, so the DZ's own rewards keep their printed order and the draft's roll range covers the reveals too.
  const influence: InfluenceAward[] = [];
  let influenceDeck = run.shared.influenceDeck;
  if (outcome === "win") {
    for (const agent of run.agents) {
      const awarded = awardForWin(run, {
        reality: attempt.reality as RealityNumber,
        dz: attempt.dz as DropZoneNumber,
        agent: agent.id,
      });
      if (!awarded.ok) return { kind: "refused", problems: awarded.problems };
      if (!awarded.value) continue;
      const award = awarded.value;
      // A deck that can only pay its Loot alternative is answered now: there is no hero to reveal, so no choice.
      influence.push(
        award.options.length === 1 && award.options[0] === "loot"
          ? { ...award, resolution: { kind: "loot", lootTier: influenceLootTierOf(award) } }
          : award,
      );
    }
  }

  const planned: DrawnDrop[] = [
    ...drawn.drops,
    ...influence.flatMap((award) =>
      award.resolution?.kind === "loot"
        ? [{ agent: award.agent, source: "influence" as const, lootTier: award.resolution.lootTier }]
        : [],
    ),
    // The achievement Drops earlier causes queued (ticket 21), FIFO, resolve in this Aftermath; after them, this
    // victory's own Reality completions draw their Drops here too — but only the forced ones (ticket 22): an Agent
    // who may choose On Leave or the Drop rolls theirs when they answer, like an influence award's loot.
    ...queuedAchievementDropsOf(run).map((queued) => ({
      agent: queued.agent,
      source: "achievement" as const,
      lootTier: queued.lootTier,
      achievementPayment: queued.payment,
      achievementLineId: queued.lineId,
    })),
    ...achievementAwards.flatMap((award) => {
      if (award.lootTier === null) return [];
      if (award.reality !== undefined) {
        return leaves
          .filter((leave) => leave.lineId === award.lineId && leave.resolution?.kind === "drop")
          .map((leave) => ({
            agent: leave.agent,
            source: "achievement" as const,
            lootTier: leave.lootTier,
            achievementLineId: award.lineId,
          }));
      }
      return award.agents.map((agent) => ({
        agent,
        source: "achievement" as const,
        lootTier: award.lootTier as LootTier,
        achievementLineId: award.lineId,
      }));
    }),
  ];

  let state: DropRollState = { rng: run.shared.rng, rolls: run.shared.rolls, shawarmaLeft: run.shared.shawarma };
  const from = state.rolls.length + 1;
  const drops: SettlementDrop[] = [];
  for (const [index, plan] of planned.entries()) {
    const rolled = rollOneDrop({ planned: plan, n: index + 1, nodeId: attempt.nodeId, state });
    drops.push(rolled.drop);
    state = rolled.state;
  }

  const awards: InfluenceAward[] = [];
  // The draft's Candidate Pool as its draws leave it: a reset draw takes the target tier's pooled candidates back
  // into the rebuilt deck here, at draw time, so the commit only adds this draft's own reveals to what remains.
  // What each reset took out is kept (in pool order) on the draft, for the commit to record for undo.
  let candidates = run.shared.candidates;
  const resetReturns: Candidate[] = [];
  for (const award of influence) {
    if (award.resolution !== null || award.options.length !== 1 || award.options[0] !== "reveal") {
      awards.push(award);
      continue;
    }
    const revealed = drawReveal({
      run,
      answeredAwards: awards,
      award,
      state: { rng: state.rng, rolls: state.rolls, influenceDeck, candidates },
      pool,
    });
    if (!revealed.ok) {
      // A tier emptied by the first Agent's reveal with nothing left to rebuild (and no candidate of the tier in
      // the pool, or the reset above would have dealt one) earns this Agent no award — the box still marks on the
      // commit's settle event — rather than refusing a settlement the Agents have won.
      if (revealed.problems[0]?.code !== "influence_deck_empty")
        return { kind: "refused", problems: revealed.problems };
      continue;
    }
    awards.push(revealed.value.draw.award);
    state = { ...state, rng: revealed.value.draw.state.rng, rolls: revealed.value.draw.state.rolls };
    influenceDeck = revealed.value.draw.state.influenceDeck;
    candidates = revealed.value.draw.state.candidates;
    resetReturns.push(...revealed.value.resetReturns);
  }

  const to = state.rolls.length;
  const draft: EndeavorSettlement = {
    nodeId: attempt.nodeId,
    attempt,
    outcome,
    reason: request.outcome.reason,
    settledAt: at,
    xp,
    drops,
    // The loss Tech lifecycle, per Agent settled as a loss: both on a team loss, only the caller on a team
    // win (ticket 26), nobody on an ordinary win.
    tech: (["A1", "A2"] as const).filter((agent) => settledAsLoss[agent]).map((agent) => techOfferFor(run, agent)),
    lmdCalls,
    unbandedMinions: drawn.unbanded,
    influence: awards,
    ...(achievementAwards.length > 0 ? { achievements: achievementAwards } : {}),
    ...(leaves.length > 0 ? { leaves } : {}),
    ...(resetReturns.length > 0 ? { influenceResetReturns: resetReturns } : {}),
    rolls: to >= from ? { from, to } : null,
  };

  return {
    kind: "draft",
    run: {
      ...run,
      shared: { ...run.shared, rng: state.rng, rolls: state.rolls, influenceDeck, candidates },
      pendingSettlement: draft,
    },
    draft,
    existing: false,
  };
}

/** The run with one award of its draft answered. */
function withInfluenceAward(draft: EndeavorSettlement, index: number, award: InfluenceAward): EndeavorSettlement {
  return { ...draft, influence: draft.influence.map((current, at) => (at === index ? award : current)) };
}

/**
 * One reveal draw for a settlement draft, shared by the forced draws at draft creation and a later chosen reveal:
 * the heroes a reset must leave out are the run's recruited and starting heroes plus every hero the draft has
 * already revealed, and the draw's pooled Candidates come back out as `resetReturns` — the exact Candidate records
 * the reset took from the pool, for the draft (and at commit the settle event) to remember for undo. A draw that
 * refuses moved nothing and returns no state, so no returns are recorded for it.
 */
function drawReveal(input: {
  readonly run: EndeavorRun;
  readonly answeredAwards: readonly InfluenceAward[];
  readonly award: InfluenceAward;
  readonly state: Omit<InfluenceDrawState, "resetExcludedHeroIds">;
  readonly pool?: CardPool;
}): InfluenceOutcome<{ readonly draw: InfluenceDraw; readonly resetReturns: readonly Candidate[] }> {
  const alreadyRevealed = input.answeredAwards.flatMap((answered) =>
    answered.resolution?.kind === "reveal" ? [answered.resolution.identityCardId] : [],
  );
  const revealed = drawInfluence(
    {
      ...input.state,
      resetExcludedHeroIds: resetExcludedHeroIdsOf(input.run, alreadyRevealed),
    },
    input.award,
    input.pool,
  );
  if (!revealed.ok) return revealed;
  const remaining = new Set(revealed.value.state.candidates);
  return {
    ok: true,
    value: {
      draw: revealed.value,
      resetReturns: input.state.candidates.filter((candidate) => !remaining.has(candidate)),
    },
  };
}

/** The draft with one draw's reset returns appended to what earlier draws on the same draft already returned. */
function withResetReturns(draft: EndeavorSettlement, resetReturns: readonly Candidate[]): EndeavorSettlement {
  if (resetReturns.length === 0) return draft;
  return {
    ...draft,
    influenceResetReturns: [...(draft.influenceResetReturns ?? []), ...resetReturns],
  };
}

/**
 * Answers one Agent's influence choice on the draft. `reveal` draws the next-tier hero now (one weighted draw, logged),
 * resetting the tier's deck first if it has emptied since the draft was made — or, if the first Agent's reveal took
 * the last rebuildable hero, drops this Agent's award from the draft rather than refusing it; `loot` appends the
 * tier's Loot Drop to the draft, rolled exactly like the DZ's own. No event is appended: the choice rides the
 * `settle` event, so undo can still reverse it until the draft is committed.
 */
export function chooseInfluence(run: EndeavorRun, agent: AgentId, choice: InfluenceChoice): DropOutcome {
  const draft = run.pendingSettlement;
  if (!draft) return refuse("no_active_attempt", "The run is not holding a settlement.");
  const index = draft.influence.findIndex((award) => award.agent === agent);
  const award = index < 0 ? undefined : draft.influence[index];
  if (!award) {
    return refuse("influence_choice_not_offered", `${agentLabelOf(agent)} has no influence award to answer here.`);
  }
  if (award.resolution !== null) {
    return refuse("influence_choice_not_offered", `${agentLabelOf(agent)}'s influence choice is already resolved.`);
  }
  if (!award.options.includes(choice)) {
    return refuse(
      "influence_choice_not_offered",
      `${agentLabelOf(agent)}'s award offers ${award.options.join(" or ")}; ${choice} is not one of them.`,
    );
  }

  if (choice === "reveal") {
    const revealed = drawReveal({
      run,
      answeredAwards: draft.influence,
      award,
      state: {
        rng: run.shared.rng,
        rolls: run.shared.rolls,
        influenceDeck: run.shared.influenceDeck,
        candidates: run.shared.candidates,
      },
    });
    if (!revealed.ok) {
      if (revealed.problems[0]?.code !== "influence_deck_empty") return { ok: false, problems: revealed.problems };
      // The first Agent's reveal took the last rebuildable hero since this draft was made: this Agent's award
      // drops off the draft altogether (the forced path's outcome), the box still marks at the commit, and the
      // draft stays committable. The refused draw moved no stream, roll, deck or pool, so nothing else changes.
      return {
        ok: true,
        run: {
          ...run,
          pendingSettlement: {
            ...draft,
            influence: draft.influence.filter((_current, at) => at !== index),
          },
        },
      };
    }
    return {
      ok: true,
      run: {
        ...run,
        shared: {
          ...run.shared,
          rng: revealed.value.draw.state.rng,
          rolls: revealed.value.draw.state.rolls,
          influenceDeck: revealed.value.draw.state.influenceDeck,
          candidates: revealed.value.draw.state.candidates,
        },
        pendingSettlement: withResetReturns(
          withInfluenceAward(draft, index, revealed.value.draw.award),
          revealed.value.resetReturns,
        ),
      },
    };
  }

  const lootTier = influenceLootTierOf(award);
  const rolled = rollOneDrop({
    planned: { agent, source: "influence", lootTier },
    n: draft.drops.length + 1,
    nodeId: draft.nodeId,
    state: { rng: run.shared.rng, rolls: run.shared.rolls, shawarmaLeft: run.shared.shawarma },
  });
  const resolved: InfluenceAward = { ...award, resolution: { kind: "loot", lootTier } };
  return {
    ok: true,
    run: {
      ...run,
      shared: { ...run.shared, rng: rolled.state.rng, rolls: rolled.state.rolls },
      pendingSettlement: {
        ...withInfluenceAward(draft, index, resolved),
        drops: [...draft.drops, rolled.drop],
      },
    },
  };
}

/** The run with one leave award of its draft answered. */
function withLeaveAward(draft: EndeavorSettlement, index: number, award: LeaveAward): EndeavorSettlement {
  return { ...draft, leaves: (draft.leaves ?? []).map((current, at) => (at === index ? award : current)) };
}

/**
 * Answers one Agent's Reality-completion choice on the draft (ticket 22): take the printed Drop — rolled now and
 * appended to the draft exactly like an influence award's loot — or send one of the Agent's own recruited heroes
 * On Leave. A leave rolls nothing and applies nothing yet: the draft is unapplied by contract, and emptying the
 * cell now would let this same draft's later reveal draws rebuild the sent hero back into a reset deck. The commit
 * empties the cell and returns the hero to its tier's deck, recording both on the settle event for undo. No event
 * is appended here, so undo can still reverse the choice until the draft is committed — as with influence.
 */
export function chooseLeave(run: EndeavorRun, agent: AgentId, choice: LeaveChoice): DropOutcome {
  const draft = run.pendingSettlement;
  if (!draft) return refuse("no_active_attempt", "The run is not holding a settlement.");
  const index = (draft.leaves ?? []).findIndex((award) => award.agent === agent);
  const award = index < 0 ? undefined : draft.leaves?.[index];
  if (!award) {
    return refuse("leave_choice_not_offered", `${agentLabelOf(agent)} has no On Leave choice to answer here.`);
  }
  if (award.resolution !== null) {
    return refuse("leave_choice_not_offered", `${agentLabelOf(agent)}'s On Leave choice is already resolved.`);
  }
  if (!award.options.includes(choice.kind)) {
    return refuse(
      "leave_choice_not_offered",
      `${agentLabelOf(agent)}'s Reality completion offers ${award.options.join(" or ")}; ${choice.kind} is not one of them.`,
    );
  }

  if (choice.kind === "leave") {
    const hero = eligibleLeaveHeroesOf(run, agent).find(
      (candidate) => String(candidate.identityCardId) === String(choice.identityCardId),
    );
    if (!hero) {
      return refuse(
        "leave_choice_not_offered",
        `${agentLabelOf(agent)} has no recruited hero ${String(choice.identityCardId)} to send On Leave.`,
      );
    }
    const resolved: LeaveAward = {
      ...award,
      resolution: {
        kind: "leave",
        identityCardId: hero.identityCardId,
        reality: hero.reality,
        tier: hero.tier,
      },
    };
    return { ok: true, run: { ...run, pendingSettlement: withLeaveAward(draft, index, resolved) } };
  }

  const rolled = rollOneDrop({
    planned: { agent, source: "achievement", lootTier: award.lootTier, achievementLineId: award.lineId },
    n: draft.drops.length + 1,
    nodeId: draft.nodeId,
    state: { rng: run.shared.rng, rolls: run.shared.rolls, shawarmaLeft: run.shared.shawarma },
  });
  const resolved: LeaveAward = { ...award, resolution: { kind: "drop", lootTier: award.lootTier } };
  return {
    ok: true,
    run: {
      ...run,
      shared: { ...run.shared, rng: rolled.state.rng, rolls: rolled.state.rolls },
      pendingSettlement: {
        ...withLeaveAward(draft, index, resolved),
        drops: [...draft.drops, rolled.drop],
      },
    },
  };
}

/** The void: release the attempt with one recorded line and award nothing. It never draws, so it cannot move the run's
 * RNG or its economy. */
function voidRun(
  run: EndeavorRun,
  request: SettleRequest,
  at: string,
  lmdCalls: Readonly<Record<AgentId, LmdCall | null>>,
): EndeavorRun {
  const attempt = run.activeAttempt;
  if (!attempt) throw new Error("unreachable: a void is worked out over a launched attempt");
  const detail = {
    nodeId: attempt.nodeId,
    reality: attempt.reality,
    dz: attempt.dz,
    attempt: attempt.attempt,
    scenarioId: attempt.scenarioId,
    difficulty: attempt.difficulty,
    seed: attempt.seed,
    outcome: "void" as const,
    xp: { A1: 0, A2: 0 },
    cards: { A1: [], A2: [] },
    shawarma: 0,
    rolls: null,
    techBefore: { A1: run.agents[0].shieldTech, A2: run.agents[1].shieldTech },
    techAfter: { A1: run.agents[0].shieldTech, A2: run.agents[1].shieldTech },
    lossStreakBefore: { A1: run.agents[0].lossesInARow, A2: run.agents[1].lossesInARow },
    modularSetIds: attempt.modularSetIds,
    // A void pays nothing, but the call was still made in this game: record it as every settlement does.
    lmdCalls,
  };
  return {
    ...run,
    history: withEvent(run.history, {
      at,
      kind: "settle",
      agent: "shared",
      result: `Released ${attempt.scenarioId} at ${attempt.nodeId} without a result (${request.outcome.reason}).`,
      detail,
    }),
    activeAttempt: null,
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
  if (!POOL_ASPECTS.includes(aspect)) {
    return refuse("invalid_aspect", `${String(aspect)} is not one of the pool's five Aspects.`);
  }
  return { ok: true, run: withDrop(run, n, (current) => ({ ...current, aspect, state: "card" })) };
}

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
 * Whether every drop still waiting can only pay compensation because its whole chain is empty, and every Reality
 * completion choice is answered (ticket 22). Such a draft has no choice left, so its Aftermath may leave: the exit
 * resolves those drops as it commits — but an unanswered On Leave-or-Drop choice still refuses the commit, so it
 * keeps the run on the screen. A drop waiting for an Aspect or for a card with copies left is likewise actionable.
 */
export function canCommitByCompensation(run: EndeavorRun): boolean {
  const draft = run.pendingSettlement;
  if (!draft) return false;
  const leavesAnswered = (draft.leaves ?? []).every((award) => award.resolution !== null);
  const unresolved = draft.drops.filter((drop) => drop.state !== "resolved");
  return leavesAnswered && unresolved.every((drop) => drop.state === "card" && openBucketOf(run, drop.n) === null);
}

/** How much XP a drop paid, for the commit's per-Agent totals. */
const compensationOfDrop = (drop: SettlementDrop): number => drop.compensation ?? 0;

/**
 * Applies the draft to the run: both Agents' XP and Assets, the copies out of the pool, the Shawarma supply, the Tech
 * decision and the loss streak, one `settle` event and the owed debrief, then clears the draft and the attempt. Applying
 * again with no draft is a successful no-op, so the Aftermath's exit can never award twice.
 */
export function commitSettlement(run: EndeavorRun, at: string): CommitOutcome {
  const draft = run.pendingSettlement;
  if (!draft) return { ok: true, run, committed: false };

  const unresolved = draft.drops.filter((drop) => drop.state !== "resolved");
  if (unresolved.length > 0) {
    return refuse("drops_unresolved", `Drops ${unresolved.map((drop) => drop.n).join(", ")} are still unresolved.`);
  }
  // A win's influence award must be answered at the Aftermath: leaving with a reveal-or-loot still open would need a
  // pending-award path, which this slice deliberately does not have.
  const unanswered = draft.influence.filter((award) => award.resolution === null);
  if (unanswered.length > 0) {
    return refuse(
      "influence_pending",
      `${unanswered.map((award) => agentLabelOf(award.agent)).join(" and ")} must choose a hero or the Loot Drop first.`,
    );
  }
  // A Reality completion's On Leave-or-Drop choice must likewise be answered at the Aftermath (ticket 22): there
  // is no banked permission to spend later, and a leave already answered must still name a hero the Agent holds.
  const unansweredLeaves = (draft.leaves ?? []).filter((award) => award.resolution === null);
  if (unansweredLeaves.length > 0) {
    return refuse(
      "leave_pending",
      `${unansweredLeaves.map((award) => agentLabelOf(award.agent)).join(" and ")} must choose On Leave or the ${unansweredLeaves[0]!.lootTier} Drop first.`,
    );
  }
  // Re-validated exactly as `chooseLeave` derived it: the resolution must name a hero in `eligibleLeaveHeroesOf`
  // for that Agent at that cell — so a crafted or persisted resolution cannot empty a starting hero's cell.
  for (const award of draft.leaves ?? []) {
    const resolution = award.resolution;
    if (resolution?.kind !== "leave") continue;
    const eligible = eligibleLeaveHeroesOf(run, award.agent).some(
      (hero) =>
        String(hero.identityCardId) === String(resolution.identityCardId) &&
        hero.reality === resolution.reality &&
        hero.tier === resolution.tier,
    );
    if (!eligible) {
      return refuse(
        "leave_choice_not_offered",
        `${agentLabelOf(award.agent)} has no recruited hero to send On Leave from Reality ${resolution.reality} Tier ${resolution.tier}.`,
      );
    }
  }

  const xp: Record<AgentId, number> = { A1: 0, A2: 0 };
  const cards: Record<AgentId, OwnedAsset[]> = { A1: [], A2: [] };
  let awardedShawarma = 0;
  let assetPool = run.shared.assetPool;

  for (const agent of run.agents) {
    xp[agent.id] =
      draft.xp.filter((line) => line.agent === agent.id).reduce((sum, line) => sum + line.amount, 0) +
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

  const techBefore: Record<AgentId, HeldTech | null> = {
    A1: run.agents[0].shieldTech,
    A2: run.agents[1].shieldTech,
  };
  const lossStreakBefore: Record<AgentId, number> = {
    A1: run.agents[0].lossesInARow,
    A2: run.agents[1].lossesInARow,
  };
  // A victory returns the held Tech card to the display; a loss applies each Agent's choice. Per Agent
  // (ticket 26): an Agent settled as a loss — every Agent of a lost Encounter, or the LMD caller of a won
  // one — keeps the card its Tech lifecycle settled, and its loss streak grows; the other Agent's card
  // returns on the win and its streak resets, exactly as an ordinary victory has always committed.
  const lmdCalls = lmdCallsOfRecord(draft.lmdCalls);
  const settledAsLoss = (agent: AgentId): boolean => settledAsLossOf(draft.outcome, lmdCalls, agent);
  const settled = settledTechOf(run);
  if (!settled.ok) return { ok: false, problems: settled.problems };
  const techAfter: Record<AgentId, HeldTech | null> = {
    A1: settledAsLoss("A1") ? settled.held.A1 : null,
    A2: settledAsLoss("A2") ? settled.held.A2 : null,
  };

  const achievementDropsResolved = [
    ...new Set(draft.drops.flatMap((drop) => (drop.achievementPayment !== undefined ? [drop.achievementPayment] : []))),
  ];
  const detail = {
    nodeId: draft.nodeId,
    reality: draft.attempt.reality,
    dz: draft.attempt.dz,
    attempt: draft.attempt.attempt,
    scenarioId: draft.attempt.scenarioId,
    difficulty: draft.attempt.difficulty,
    seed: draft.attempt.seed,
    outcome: draft.outcome,
    xp,
    cards,
    shawarma: awardedShawarma,
    rolls: draft.rolls,
    techBefore,
    techAfter,
    lossStreakBefore,
    // The calls settlement paid from, per Agent (ticket 26): with `outcome` above it is the whole
    // per-Agent treatment, so undo reverses exactly what was committed and ticket 21 reads the same record.
    lmdCalls,
    influence: draft.influence,
    // What a reset returned from the pool during this draft, for undo; absent (as on older records) when none did.
    ...(draft.influenceResetReturns?.length ? { influenceResetReturns: draft.influenceResetReturns } : {}),
    modularSetIds: draft.attempt.modularSetIds,
    ...(achievementDropsResolved.length > 0 ? { achievementDropsResolved } : {}),
    // The answered Reality choices, for undo (ticket 22): what the commit below emptied and returned to a deck.
    ...(draft.leaves?.length ? { leaves: draft.leaves } : {}),
  };

  // The payments this commit records (ticket 21): the draft's awards — credited through the draft's own lines
  // and drops above — plus any line the committed picks complete beyond them, whose XP joins these totals. The
  // preliminary settle event lets the replay see this settlement standing; the event finally recorded carries
  // the final totals, which is also what undo subtracts.
  const settlementN = run.history.length + 1;
  const prelimHistory = withEvent(run.history, {
    at,
    kind: "settle",
    agent: "shared",
    result: "",
    detail,
  });
  const achievementSettlement = achievementPaymentsForSettlement({
    runBefore: run,
    runAfterSettle: { ...run, history: prelimHistory },
    awards: draft.achievements ?? [],
    settlement: settlementN,
    leaves: draft.leaves ?? [],
  });
  xp.A1 += achievementSettlement.additionalXpByAgent.A1;
  xp.A2 += achievementSettlement.additionalXpByAgent.A2;

  const updated = run.agents.map((agent) => {
    const next: EndeavorAgent = {
      ...agent,
      xp: agent.xp + xp[agent.id],
      generalAssets: [...agent.generalAssets, ...cards[agent.id]],
      shieldTech: techAfter[agent.id],
      lossesInARow: settledAsLoss(agent.id) ? agent.lossesInARow + 1 : 0,
    };
    // `deckOf` is the one place the Tech card joins or leaves the deck, so the stored deck and the held card agree.
    // The Mastery loadout joins the same way (ticket 23): derived from this run's history, cached in the deck.
    return { ...next, deck: deckOf(next, loadoutOf(run, agent.id)) };
  });
  const [firstUpdated, secondUpdated] = updated;
  if (!firstUpdated || !secondUpdated) throw new Error("unreachable: a run always seats two Agents");
  const agents: [EndeavorAgent, EndeavorAgent] = [firstUpdated, secondUpdated];

  // The answered leaves apply here (ticket 22): each sent hero's cell empties — the derived recruit flow asks it
  // again in the normal way — and the hero card is appended to its tier's Influence Deck. Deck draws pick
  // uniformly by position, so the append needs no shuffle; a later reset rebuilds it like any unrecruited hero.
  let agentsAfterLeaves: [EndeavorAgent, EndeavorAgent] = agents;
  let influenceDeckAfterLeaves = run.shared.influenceDeck;
  for (const award of draft.leaves ?? []) {
    const resolution = award.resolution;
    if (resolution?.kind !== "leave") continue;
    agentsAfterLeaves = agentsAfterLeaves.map((agent) =>
      agent.id === award.agent
        ? {
            ...agent,
            heroDocument: {
              ...agent.heroDocument,
              [resolution.reality]: {
                ...agent.heroDocument[resolution.reality],
                [resolution.tier]: { recruit: null },
              },
            },
          }
        : agent,
    ) as [EndeavorAgent, EndeavorAgent];
    influenceDeckAfterLeaves = {
      byTier: {
        ...influenceDeckAfterLeaves.byTier,
        [resolution.tier]: [...influenceDeckAfterLeaves.byTier[resolution.tier], resolution.identityCardId],
      },
    };
  }

  const candidatePool = [
    ...run.shared.candidates,
    ...draft.influence.flatMap((award) =>
      award.resolution?.kind === "reveal"
        ? [
            {
              identityCardId: award.resolution.identityCardId,
              tier: targetTierOf(award),
              revealedBy: award.agent,
              settlement: run.history.length + 1,
              source: { reality: award.reality, tier: award.tier, slot: award.slot },
            },
          ]
        : [],
    ),
  ];

  const finalDetail = {
    ...detail,
    xp: { ...xp },
    ...(achievementSettlement.payments.length > 0
      ? { achievementLines: achievementSettlement.payments.map((payment) => payment.lineId) }
      : {}),
  };
  let history: readonly RunEvent[] = [
    ...run.history,
    {
      ...prelimHistory.at(-1)!,
      result: `${draft.outcome === "win" ? "Won" : "Lost"} ${draft.attempt.scenarioId} (Reality ${draft.attempt.reality} DZ-${draft.attempt.dz}): +${xp.A1} XP to Agent 1, +${xp.A2} XP to Agent 2.`,
      detail: finalDetail,
    },
  ];
  for (const payment of achievementSettlement.payments) {
    history = withEvent(history, {
      at,
      kind: "achievement",
      agent: payment.agents.length === 1 ? (payment.agents[0] as AgentId) : "shared",
      result: achievementPaymentResultOf(payment),
      detail: payment,
    });
  }

  return {
    ok: true,
    committed: true,
    run: {
      ...run,
      agents: agentsAfterLeaves,
      shared: {
        ...run.shared,
        assetPool,
        influenceDeck: influenceDeckAfterLeaves,
        shawarma: Math.max(0, run.shared.shawarma - awardedShawarma),
        // The revealed heroes join the shared Candidate Pool; each reveal already left its tier's deck at draw
        // time, and a reset's pooled candidates already left this pool at that draw, so nothing leaves twice.
        candidates: candidatePool,
      },
      history,
      activeAttempt: null,
      pendingSettlement: null,
      // The Helicarrier is owed its reset before the next mission; a win's is obligatory, a loss's may be skipped.
      debrief: { outcome: draft.outcome, at },
    },
  };
}

/** Removes one copy of `asset` from a list: the first identical entry. */
function withoutAsset(assets: readonly OwnedAsset[], asset: OwnedAsset): readonly OwnedAsset[] {
  const index = assets.findIndex(
    (candidate) =>
      String(candidate.cardId) === String(asset.cardId) &&
      candidate.cardTier === asset.cardTier &&
      candidate.source === asset.source,
  );
  return index < 0 ? assets : assets.filter((_candidate, at) => at !== index);
}

/** The pool entry a looted Asset came out of: the catalogue holds one entry per (card id, Card Tier). */
function entryOfPick(asset: OwnedAsset) {
  if (asset.cardTier === null) return undefined;
  return ASSET_POOL_ENTRIES.find(
    (entry) => String(entry.cardId) === String(asset.cardId) && entry.cardTier === asset.cardTier,
  );
}

/**
 * Undoes the latest settlement: every stored effect is subtracted, the settlement's own `settle` event stays and one
 * `undo` event names it. The roll log is never rewound — a draw is not unmade — and a new settlement after an undo draws
 * again, which is why the log is longer than it was.
 */
export function undoLatestSettlement(run: EndeavorRun, at: string): UndoOutcome {
  if (run.pendingSettlement !== null) {
    return refuse("draft_pending", "Resolve this Encounter's Aftermath before undoing anything.");
  }
  const latest = latestSettlement(run);
  if (!latest) return refuse("nothing_to_undo", "The run's history holds no settlement to undo.");
  if (!latest.latest) {
    return refuse(
      "settlement_not_latest",
      "A decision was made after that settlement; only the latest one, untouched since, can be undone.",
    );
  }
  const detail = latest.event.detail;

  let assetPool = run.shared.assetPool;
  let restoredShawarma = 0;
  // Reversing a reveal puts its hero back at the deck position it left and drops it from the Candidate Pool. The draw
  // itself is not unmade: the roll log stays advanced, exactly as 07's rule says.
  let influenceDeck = run.shared.influenceDeck;
  let candidates = run.shared.candidates;
  for (const award of detail.influence ?? []) {
    const resolution = award.resolution;
    if (resolution?.kind !== "reveal") continue;
    candidates = candidates.filter(
      (candidate) =>
        !(
          String(candidate.identityCardId) === String(resolution.identityCardId) &&
          candidate.settlement === latest.event.n
        ),
    );
    const tier = targetTierOf(award);
    const restored = [...influenceDeck.byTier[tier]];
    restored.splice(Math.min(resolution.deckIndex, restored.length), 0, resolution.identityCardId);
    influenceDeck = { byTier: { ...influenceDeck.byTier, [tier]: restored } };
  }
  // A reset during this settlement took pooled Candidates back into the deck; undoing it puts exactly those
  // Candidate records back in the pool and lifts them out of the deck (one copy each), after the reveals above
  // have been put back — a returned hero the settlement itself revealed is spliced in first, then lifted out
  // here. Settlements recorded before the reset existed carry no returns and undo exactly as they did.
  for (const returned of detail.influenceResetReturns ?? []) {
    const tier = returned.tier;
    const deck = [...influenceDeck.byTier[tier]];
    const at = deck.findIndex((hero) => String(hero) === String(returned.identityCardId));
    if (at >= 0) {
      deck.splice(at, 1);
      influenceDeck = { byTier: { ...influenceDeck.byTier, [tier]: deck } };
    }
    candidates = [...candidates, returned];
  }
  const agents = run.agents.map((agent) => {
    let generalAssets = agent.generalAssets;
    for (const asset of detail.cards[agent.id]) {
      generalAssets = withoutAsset(generalAssets, asset);
      const entry = entryOfPick(asset);
      if (entry) assetPool = returnToBucket(assetPool, entry);
      if (asset.source === "shawarma") restoredShawarma += 1;
    }
    const next: EndeavorAgent = {
      ...agent,
      xp: agent.xp - detail.xp[agent.id],
      generalAssets,
      shieldTech: detail.techBefore[agent.id],
      lossesInARow: detail.lossStreakBefore[agent.id],
    };
    return { ...next, deck: deckOf(next, loadoutOf(run, agent.id)) };
  });
  const [first, second] = agents;
  if (!first || !second) throw new Error("unreachable: a run always seats two Agents");
  const clean: [EndeavorAgent, EndeavorAgent] = [first, second];

  // Undoing a leave (ticket 22) lifts the sent hero back out of its tier's deck — one copy, the one the commit
  // appended — and writes it back into the exact cell the commit emptied. Settlements recorded before the choice
  // existed carry no leaves and undo exactly as they did.
  let agentsAfterUndoLeaves: [EndeavorAgent, EndeavorAgent] = clean;
  for (const award of detail.leaves ?? []) {
    const resolution = award.resolution;
    if (resolution?.kind !== "leave") continue;
    const deck = [...influenceDeck.byTier[resolution.tier]];
    const at = deck.findIndex((hero) => String(hero) === String(resolution.identityCardId));
    if (at >= 0) {
      deck.splice(at, 1);
      influenceDeck = { byTier: { ...influenceDeck.byTier, [resolution.tier]: deck } };
    }
    agentsAfterUndoLeaves = agentsAfterUndoLeaves.map((agent) =>
      agent.id === award.agent
        ? {
            ...agent,
            heroDocument: {
              ...agent.heroDocument,
              [resolution.reality]: {
                ...agent.heroDocument[resolution.reality],
                [resolution.tier]: { recruit: resolution.identityCardId },
              },
            },
          }
        : agent,
    ) as [EndeavorAgent, EndeavorAgent];
  }

  return {
    ok: true,
    run: {
      ...run,
      agents: agentsAfterUndoLeaves,
      shared: {
        ...run.shared,
        assetPool,
        shawarma: run.shared.shawarma + restoredShawarma,
        influenceDeck,
        candidates,
      },
      history: withUndoEvent(run.history, at, latest.event.n),
      // The debrief was the settlement's consequence; undoing the settlement puts the shop back where it was, so the
      // obligation is cleared rather than restored (a Restock that already happened is a decision, not an award).
      debrief: null,
    },
  };
}

/** Where one Aftermath line came from; the page words each source differently. */
export type AftermathLineSource =
  | "dz"
  | "modular"
  | "sideScheme"
  | "loss"
  | "minion"
  | "loot"
  | "shawarma"
  | "nothing"
  | "achievement"
  | "compensation";

/** One structured Aftermath line. The page model turns it into copy and card names. */
export interface AftermathLine {
  readonly source: AftermathLineSource;
  readonly agent: AgentId | "shared";
  /** XP the line paid (0 for a card, Shawarma, a minion or `nothing`). */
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
  /** A minion line: the minion and its health. */
  readonly minion?: { readonly cardId: CardId; readonly hp: number };
  /** A modular line or drop: the sets and tiers it names (a summed XP line may name two). */
  readonly modularSets?: readonly { readonly setId: string; readonly tier: ModularTier }[];
  readonly modularSet?: { readonly setId: string; readonly tier: ModularTier };
  /** A side-scheme line: how many schemes the count covered. */
  readonly sideSchemes?: number;
  /** A loss line: the difficulty whose row paid it. */
  readonly difficulty?: EndeavorSettlement["attempt"]["difficulty"];
  /** An achievement line or drop: the printed line that paid it. */
  readonly achievementLineId?: string;
  /** A queued achievement drop's line: the payment event that owes it. */
  readonly achievementPayment?: number;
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
  readonly outcome: "win" | "loss";
  readonly reason: string;
  readonly agents: readonly AftermathAgent[];
  readonly lines: readonly AftermathLine[];
  readonly drops: readonly SettlementDrop[];
  readonly tech: EndeavorSettlement["tech"];
  /** The Life Model Decoy call each Agent made in this Encounter, or null (ticket 26). */
  readonly lmdCalls: Readonly<Record<AgentId, LmdCall | null>>;
  /** The influence checkboxes this victory filled and what each has chosen so far (ticket 08). */
  readonly influence: readonly InfluenceAward[];
  /** The achievement lines this victory completes, as worked out for the draft (ticket 21). */
  readonly achievements: readonly SettlementAchievementAward[];
  /** The Reality completion's On Leave-or-Drop choices, per Agent (ticket 22). */
  readonly leaves: readonly LeaveAward[];
  readonly resolved: number;
  readonly total: number;
  /** The drop the Agent must answer next, or null when every drop is resolved. */
  readonly nextDrop: number | null;
  /** A settled victory marks the Drop Zone cleared; a loss does not. The Influence Slot mark is ticket 08's line. */
  readonly cleared: boolean;
  readonly rolls: { readonly from: number; readonly to: number } | null;
}

/** The XP a draft's lines and compensation grant one Agent. */
function gainedOf(draft: EndeavorSettlement, agent: AgentId): number {
  return (
    draft.xp.filter((line) => line.agent === agent).reduce((sum, line) => sum + line.amount, 0) +
    draft.drops.filter((drop) => drop.agent === agent).reduce((sum, drop) => sum + compensationOfDrop(drop), 0)
  );
}

/**
 * The Aftermath of the run's Settlement draft, or null when there is none. Pure: it reads the draft and projects the XP
 * the commit will grant, so the screen can show "before → after" without awarding anything.
 */
export function aftermathOf(run: EndeavorRun): EndeavorAftermath | null {
  const draft = run.pendingSettlement;
  if (!draft) return null;

  const agents: readonly AftermathAgent[] = run.agents.map((agent) => {
    const gained = gainedOf(draft, agent.id);
    return { id: agent.id, xpBefore: agent.xp, xpAfter: agent.xp + gained, xpGained: gained };
  });

  const lines: AftermathLine[] = [];
  for (const agent of run.agents) {
    for (const line of draft.xp.filter((candidate) => candidate.agent === agent.id)) {
      lines.push({
        source: line.source,
        agent: line.agent,
        amount: line.amount,
        ...(line.sideSchemes ? { sideSchemes: line.sideSchemes } : {}),
        ...(line.difficulty ? { difficulty: line.difficulty } : {}),
        ...(line.modularSets ? { modularSets: line.modularSets } : {}),
        ...(line.achievementLineId ? { achievementLineId: line.achievementLineId } : {}),
      });
    }
  }
  for (const unbanded of draft.unbandedMinions) {
    lines.push({
      source: "minion",
      agent: unbanded.agent,
      amount: 0,
      minion: { cardId: unbanded.cardId, hp: unbanded.hp },
    });
  }
  for (const drop of draft.drops) {
    const achievementFields = {
      ...(drop.achievementLineId !== undefined ? { achievementLineId: drop.achievementLineId } : {}),
      ...(drop.achievementPayment !== undefined ? { achievementPayment: drop.achievementPayment } : {}),
    };
    switch (drop.state) {
      case "aspect":
      case "card":
        // Still being resolved: the drop list shows it, not a line the settlement has not produced yet.
        break;
      case "resolved":
        if (drop.pick) {
          lines.push({
            ...achievementFields,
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
            ...(drop.minion ? { minion: drop.minion } : {}),
            ...(drop.modularSet ? { modularSet: drop.modularSet } : {}),
          });
        } else if (drop.shawarma) {
          lines.push({
            ...achievementFields,
            source: "shawarma",
            agent: drop.agent,
            amount: 0,
            drop: drop.n,
            lootTier: drop.lootTier,
            cardId: SHAWARMA_CARD_ID,
            cardTier: null,
            reward: drop.reward,
            d6: drop.d6,
            ...(drop.minion ? { minion: drop.minion } : {}),
            ...(drop.modularSet ? { modularSet: drop.modularSet } : {}),
          });
        } else if (drop.compensation !== undefined) {
          lines.push({
            ...achievementFields,
            source: "compensation",
            agent: drop.agent,
            amount: drop.compensation,
            drop: drop.n,
            lootTier: drop.lootTier,
            reward: drop.reward,
            ...(drop.rewardTier ? { rewardTier: drop.rewardTier } : {}),
            d6: drop.d6,
            ...(drop.aspectRoll !== undefined ? { aspectRoll: drop.aspectRoll } : {}),
            ...(drop.minion ? { minion: drop.minion } : {}),
            ...(drop.modularSet ? { modularSet: drop.modularSet } : {}),
          });
        } else {
          lines.push({
            ...achievementFields,
            source: "nothing",
            agent: drop.agent,
            amount: 0,
            drop: drop.n,
            lootTier: drop.lootTier,
            reward: drop.reward,
            d6: drop.d6,
            ...(drop.minion ? { minion: drop.minion } : {}),
            ...(drop.modularSet ? { modularSet: drop.modularSet } : {}),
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
    outcome: draft.outcome,
    reason: draft.reason,
    agents,
    lines,
    drops: draft.drops,
    tech: draft.tech,
    lmdCalls: lmdCallsOfRecord(draft.lmdCalls),
    influence: draft.influence,
    achievements: draft.achievements ?? [],
    leaves: draft.leaves ?? [],
    resolved: draft.drops.filter((drop) => drop.state === "resolved").length,
    total: draft.drops.length,
    nextDrop: next?.n ?? null,
    cleared: draft.outcome === "win",
    rolls: draft.rolls,
  };
}
