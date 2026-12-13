/**
 * Achievements and Decorations in play (rulebook v2.2, printed p. 13; ticket 21).
 *
 * Progress is **derived from the record, never stored** (owner, 2026-12-13) — the influence checkboxes' precedent
 * (`influence.ts`): wins come from the standing settlement events (`settledEvents`, so an undone settlement counts
 * for nothing), grants replay the Helicarrier events that put a card in an Agent's hands after Suit-Up, and the
 * collection counts distinct pool card ids granted to either Agent, selling never uncrossing a card. What is
 * recorded is the **payment**: one `achievement` event per line completion, paying XP at the completing cause, a
 * Mastery Unit where the completion carries one (a Decoration's, a completed Reality's, or both), and queueing a
 * Loot Drop into the derived FIFO the next settlement draft resolves. Because payments are events, nothing pays
 * twice; because a settlement's payments name their settlement, undoing that settlement unpays exactly what it paid
 * and a hub payment after it stands (it is also what keeps that later decision from being undoable at all).
 *
 * The one stored echo of a completion is the settlement draft's own awards: at draft creation a victory's
 * predictable lines (Encounters, Modular Sets, Realities) are worked out like the influence awards, their XP rides
 * the draft's lines, and a Reality completion's printed choice — On Leave or the Drop, per Agent (ticket 22) — rides
 * the same draft, its answer recorded on the payment. A line the picks themselves complete — collecting the last Asset of an Aspect out of this
 * settlement's loot — is caught at the commit, when the picks are known.
 *
 * Grant replay is a whitelist, on purpose: shop purchases (the bucket its copy left), settlement loot cards,
 * R&D bundles, Learn packs and Clearance claims count; Suit-Up starter packages (no grant event ever names them),
 * sales, deck moves and trades (no such event exists yet, and none counts when it does) never do.
 */
import { ASSET_POOL_ENTRIES, POOL_ASPECTS, type PoolAspect } from "../data/assetPool.js";
import {
  ACHIEVEMENT_LINES,
  achievementBlockOf,
  achievementLineOf,
  type AchievementBlockId,
  type AchievementLine,
  type EncounterAchievementBand,
} from "../data/achievements.js";
import { MODULAR_SET_TIERS } from "../data/modularSets.js";
import {
  ENCOUNTER_GROUPS,
  dropZoneOf,
  encounterGroupOf,
  influenceTierOf,
  isImplementedTier,
  slotsMatchingDz,
  type DropZoneNumber,
  type InfluenceTier,
  type LootTier,
  type RealityNumber,
} from "../data/realities.js";
import type {
  AchievementPaymentDetail,
  AgentId,
  ClearanceClaimDetail,
  EndeavorAgent,
  EndeavorRun,
  LaunchDetail,
  LearnAspectDetail,
  LeaveAward,
  OwnedAsset,
  PurchaseDetail,
  ResearchDetail,
  SettlementAchievementAward,
  SettlementDetail,
} from "../run/types.js";
import { settledEvents, undoneSettlementNumbersOf, withEvent } from "./events.js";

/** The two Agents, in seat order: the recipients of every shared line. */
const BOTH_AGENTS: readonly AgentId[] = ["A1", "A2"];

/** Every pool card's Aspect, by card id: the catalogue holds one bucket per card (`assetPool.ts` asserts it). */
const ENTRY_BY_CARD = new Map(ASSET_POOL_ENTRIES.map((entry) => [String(entry.cardId), entry]));

/** How many distinct pool cards each Aspect's checklist holds. */
const POOL_COUNT_BY_ASPECT: Readonly<Record<PoolAspect, number>> = {
  basic: ASSET_POOL_ENTRIES.filter((entry) => entry.aspect === "basic").length,
  protection: ASSET_POOL_ENTRIES.filter((entry) => entry.aspect === "protection").length,
  leadership: ASSET_POOL_ENTRIES.filter((entry) => entry.aspect === "leadership").length,
  aggression: ASSET_POOL_ENTRIES.filter((entry) => entry.aspect === "aggression").length,
  justice: ASSET_POOL_ENTRIES.filter((entry) => entry.aspect === "justice").length,
};

/** The modular sets of one tier, from the printed checklist (`modularSets.ts`). */
const SETS_BY_TIER = new Map<string, readonly string[]>();
for (const [setId, tier] of MODULAR_SET_TIERS) {
  SETS_BY_TIER.set(tier, [...(SETS_BY_TIER.get(tier) ?? []), setId]);
}

const agentLabelOf = (agent: AgentId): string => (agent === "A1" ? "Agent 1" : "Agent 2");

/** "1,000": an XP amount as a history sentence prints it. */
const xpLabelOf = (amount: number): string => String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** One victory, as the achievement replay reads it: the row, the scenario, the sets in play. */
export interface AchievementWinFact {
  readonly reality: number;
  readonly dz: number;
  readonly scenarioId: string;
  readonly modularSetIds: readonly string[];
}

/** The Solo Operations firsts one Agent has earned, by the events that earned them. */
export interface AchievementFirsts {
  readonly purchase: boolean;
  readonly sTierPurchase: boolean;
  readonly researchAndDevelopment: boolean;
  readonly recruit: boolean;
  readonly learnAspect: boolean;
}

/** One band × DZ group's tally: wins counted with repeats, encounters completed distinctly. */
export interface EncounterWinProgress {
  readonly band: EncounterAchievementBand;
  readonly group: 1 | 2 | 3 | 4 | 5;
  readonly wins: number;
  readonly scenarios: readonly string[];
}

/** Everything about the printed page that the record says, derived in one replay. */
export interface AchievementProgress {
  /** All twenty band × group tallies, in band then group order (zeros included). */
  readonly encounterWins: readonly EncounterWinProgress[];
  /** Distinct modular sets won with in play, in the order first won. */
  readonly modularSetsWon: readonly string[];
  /** Distinct pool card ids granted per Aspect, either Agent, in the order first granted. */
  readonly collectedByAspect: Readonly<Record<PoolAspect, readonly string[]>>;
  /** The Solo Operations firsts, per Agent. */
  readonly firstsByAgent: Readonly<Record<AgentId, AchievementFirsts>>;
  /** Realities whose last playable tier's boxes are all complete. */
  readonly completedRealities: readonly RealityNumber[];
}

/** One completed line and who it pays: both Agents together, or one Agent for a Solo Operations line. */
export interface CompletedAchievement {
  readonly lineId: string;
  readonly block: AchievementBlockId;
  readonly agents: readonly AgentId[];
}

/** One standing payment: its event number and what it paid. */
export interface AchievementPayment {
  readonly event: number;
  readonly detail: AchievementPaymentDetail;
}

/** One unpaid Loot Drop the payments owe, first in first out. */
export interface QueuedAchievementDrop {
  readonly payment: number;
  readonly lineId: string;
  readonly agent: AgentId;
  readonly lootTier: LootTier;
}

/** The facets one replay fills: wins, grants, firsts, modular sets and the H.E.R.O. boxes. */
interface Replay {
  readonly encounter: Map<string, { wins: number; scenarios: Set<string> }>;
  readonly modularWon: Set<string>;
  readonly collected: Record<PoolAspect, Set<string>>;
  readonly firsts: Record<AgentId, AchievementFirsts>;
  readonly boxes: Record<number, Record<InfluenceTier, boolean[]>>;
  /** Per Agent: a Life Model Decoy was called in a standing settlement (ticket 26). */
  readonly lmdUse: Record<AgentId, boolean>;
  /** Per Agent: an Advanced call stood in a won settlement. */
  readonly lmdAdvancedWin: Record<AgentId, boolean>;
}

const emptyFirsts = (): AchievementFirsts => ({
  purchase: false,
  sTierPurchase: false,
  researchAndDevelopment: false,
  recruit: false,
  learnAspect: false,
});

/** The last tier of a Reality this build can play to completion — the tier whose boxes complete the Reality. */
export function lastPlayableTierOf(reality: RealityNumber): InfluenceTier | null {
  for (const tier of ["S", "A", "B", "C"] as const) {
    if (isImplementedTier(reality, tier)) return tier;
  }
  return null;
}

/** The printed difficulty band of one won row, or null for a Heroic row the achievement bands do not count. */
function bandOfWin(fact: AchievementWinFact): EncounterAchievementBand | null {
  const difficulty = dropZoneOf(fact.reality, fact.dz)?.difficulty;
  return difficulty === "standard" ||
    difficulty === "standard-ii" ||
    difficulty === "expert" ||
    difficulty === "expert-ii"
    ? difficulty
    : null;
}

/**
 * Replays the run into one achievement snapshot. Standing means what `settledEvents` leaves standing: an undone
 * settlement's win, modular sets and loot cards count for nothing, exactly as its influence boxes unmark. The
 * hypothetical win, where given, is the settlement draft's own victory, counted as if committed.
 */
function replay(run: EndeavorRun, hypotheticalWin?: AchievementWinFact): Replay {
  const encounter = new Map<string, { wins: number; scenarios: Set<string> }>();
  const modularWon = new Set<string>();
  const collected: Record<PoolAspect, Set<string>> = {
    basic: new Set(),
    protection: new Set(),
    leadership: new Set(),
    aggression: new Set(),
    justice: new Set(),
  };
  const firsts: Record<AgentId, AchievementFirsts> = { A1: emptyFirsts(), A2: emptyFirsts() };
  const lmdUse: Record<AgentId, boolean> = { A1: false, A2: false };
  const lmdAdvancedWin: Record<AgentId, boolean> = { A1: false, A2: false };
  const boxes: Record<number, Record<InfluenceTier, boolean[]>> = {};
  for (const reality of [1, 2, 3, 4, 5, 6]) {
    boxes[reality] = {
      C: [false, false, false],
      B: [false, false, false],
      A: [false, false, false],
      S: [false, false, false],
    };
  }

  const collect = (cardIdValue: string): void => {
    const entry = ENTRY_BY_CARD.get(cardIdValue);
    if (entry) collected[entry.aspect].add(String(entry.cardId));
  };
  const collectAsset = (asset: OwnedAsset): void => {
    collect(String(asset.cardId));
  };

  // The sets in play per launched node, for settlements recorded before the detail carried them.
  const launchedSets = new Map<string, readonly string[]>();
  for (const event of run.history) {
    if (event.kind !== "launch") continue;
    const detail = event.detail as LaunchDetail;
    if (detail.nodeId !== undefined && detail.modularSetIds !== undefined)
      launchedSets.set(detail.nodeId, detail.modularSetIds);
  }

  const wins: AchievementWinFact[] = [];
  const standing = new Set(settledEvents(run).map((event) => event.n));
  for (const event of run.history) {
    if (event.agent !== "shared" && event.agent !== "A1" && event.agent !== "A2") continue;
    switch (event.kind) {
      case "purchase": {
        if (event.agent === "shared") break;
        const detail = event.detail as PurchaseDetail;
        const [aspect, tier, granted] = (detail.bucket ?? "").split(":");
        firsts[event.agent] = {
          ...firsts[event.agent],
          purchase: true,
          sTierPurchase: firsts[event.agent].sTierPurchase || tier === "S",
        };
        if (granted !== undefined && (POOL_ASPECTS as readonly string[]).includes(aspect ?? "")) collect(granted);
        break;
      }
      case "research-and-development": {
        if (event.agent === "shared") break;
        firsts[event.agent] = { ...firsts[event.agent], researchAndDevelopment: true };
        for (const asset of (event.detail as ResearchDetail).cards ?? []) collectAsset(asset);
        break;
      }
      case "learn-aspect": {
        if (event.agent === "shared") break;
        firsts[event.agent] = { ...firsts[event.agent], learnAspect: true };
        for (const asset of (event.detail as LearnAspectDetail).cards ?? []) collectAsset(asset);
        break;
      }
      case "clearance-claim": {
        const card = (event.detail as ClearanceClaimDetail).card;
        if (card) collectAsset(card);
        break;
      }
      case "recruit": {
        if (event.agent === "shared") break;
        firsts[event.agent] = { ...firsts[event.agent], recruit: true };
        break;
      }
      case "settle": {
        if (!standing.has(event.n)) break;
        const detail = event.detail as SettlementDetail;
        for (const agent of BOTH_AGENTS) {
          for (const asset of detail.cards?.[agent] ?? []) collectAsset(asset);
          // The call was made in this game whatever the outcome (ticket 26); the Advanced line also needs the win.
          const call = detail.lmdCalls?.[agent] ?? null;
          if (call !== null) {
            lmdUse[agent] = true;
            if ((call === "heal-7" || call === "threat-7") && detail.outcome === "win") lmdAdvancedWin[agent] = true;
          }
        }
        if (detail.outcome === "win") {
          wins.push({
            reality: detail.reality,
            dz: detail.dz,
            scenarioId: detail.scenarioId,
            modularSetIds: detail.modularSetIds ?? launchedSets.get(detail.nodeId) ?? [],
          });
        }
        break;
      }
      default:
        break;
    }
  }
  if (hypotheticalWin) wins.push(hypotheticalWin);

  for (const fact of wins) {
    const band = bandOfWin(fact);
    if (band !== null && Number.isInteger(fact.dz) && fact.dz >= 1 && fact.dz <= 10) {
      const key = `${band}:${encounterGroupOf(fact.dz as DropZoneNumber)}`;
      const tally = encounter.get(key) ?? { wins: 0, scenarios: new Set<string>() };
      tally.wins += 1;
      tally.scenarios.add(fact.scenarioId);
      encounter.set(key, tally);
    }
    for (const setId of fact.modularSetIds) modularWon.add(setId);
    const realityBoxes = boxes[fact.reality];
    if (realityBoxes && Number.isInteger(fact.dz) && fact.dz >= 1 && fact.dz <= 10) {
      const tier = influenceTierOf(fact.dz as DropZoneNumber);
      // The same marking `influence.ts` derives the checkboxes by: the DZ's own slot, then the shared middle slot.
      for (const slot of slotsMatchingDz(tier, fact.dz as DropZoneNumber)) {
        const index = slot.slot - 1;
        if (!realityBoxes[tier][index]) {
          realityBoxes[tier][index] = true;
          break;
        }
      }
    }
  }

  return { encounter, modularWon, collected, firsts, boxes, lmdUse, lmdAdvancedWin };
}

/** The Realities a replay has completed: the last playable tier's boxes all marked. */
function completedRealitiesOf(replayState: Replay): readonly RealityNumber[] {
  const completed: RealityNumber[] = [];
  for (const reality of [1, 2, 3, 4, 5, 6] as const) {
    const lastTier = lastPlayableTierOf(reality);
    if (lastTier !== null && replayState.boxes[reality]?.[lastTier].every(Boolean)) completed.push(reality);
  }
  return completed;
}

/** Every printed line whose goal one replay satisfies, in printed order. */
function completeLinesOf(replayState: Replay): readonly CompletedAchievement[] {
  const completedRealities = completedRealitiesOf(replayState);
  const completed: CompletedAchievement[] = [];
  for (const line of ACHIEVEMENT_LINES) {
    const goal = line.goal;
    switch (goal.kind) {
      case "first-purchase":
      case "first-s-tier-purchase":
      case "first-research-and-development":
      case "first-recruit":
      case "first-learn-aspect": {
        const key =
          goal.kind === "first-purchase"
            ? "purchase"
            : goal.kind === "first-s-tier-purchase"
              ? "sTierPurchase"
              : goal.kind === "first-research-and-development"
                ? "researchAndDevelopment"
                : goal.kind === "first-recruit"
                  ? "recruit"
                  : "learnAspect";
        for (const agent of BOTH_AGENTS) {
          if (replayState.firsts[agent][key]) completed.push({ lineId: line.id, block: line.block, agents: [agent] });
        }
        break;
      }
      case "use-lmd":
        for (const agent of BOTH_AGENTS) {
          if (replayState.lmdUse[agent]) completed.push({ lineId: line.id, block: line.block, agents: [agent] });
        }
        break;
      case "use-advanced-lmd-and-win":
        for (const agent of BOTH_AGENTS) {
          if (replayState.lmdAdvancedWin[agent])
            completed.push({ lineId: line.id, block: line.block, agents: [agent] });
        }
        break;
      case "collect-all-aspect": {
        if (replayState.collected[goal.aspect].size >= POOL_COUNT_BY_ASPECT[goal.aspect])
          completed.push({ lineId: line.id, block: line.block, agents: [...BOTH_AGENTS] });
        break;
      }
      case "encounter-any": {
        const tally = replayState.encounter.get(`${goal.band}:${goal.group}`);
        if ((tally?.wins ?? 0) >= goal.count)
          completed.push({ lineId: line.id, block: line.block, agents: [...BOTH_AGENTS] });
        break;
      }
      case "encounter-all": {
        const tally = replayState.encounter.get(`${goal.band}:${goal.group}`);
        const offered = [
          ...ENCOUNTER_GROUPS[goal.group].scenarioIds,
          ...ENCOUNTER_GROUPS[goal.group].optionalScenarioIds,
        ];
        if (tally && offered.every((scenarioId) => tally.scenarios.has(scenarioId)))
          completed.push({ lineId: line.id, block: line.block, agents: [...BOTH_AGENTS] });
        break;
      }
      case "modular-tier-complete": {
        const sets = SETS_BY_TIER.get(goal.tier) ?? [];
        if (sets.length > 0 && sets.every((setId) => replayState.modularWon.has(setId)))
          completed.push({ lineId: line.id, block: line.block, agents: [...BOTH_AGENTS] });
        break;
      }
      case "reality-complete": {
        if (completedRealities.includes(goal.reality))
          completed.push({ lineId: line.id, block: line.block, agents: [...BOTH_AGENTS] });
        break;
      }
    }
  }
  return completed;
}

/** The derived progress of a run (plus, where given, the victory its settlement draft is about to commit). */
export function achievementProgressOf(run: EndeavorRun, hypotheticalWin?: AchievementWinFact): AchievementProgress {
  const state = replay(run, hypotheticalWin);
  const encounterWins: EncounterWinProgress[] = [];
  for (const band of ["standard", "standard-ii", "expert", "expert-ii"] as const) {
    for (const group of [1, 2, 3, 4, 5] as const) {
      const tally = state.encounter.get(`${band}:${group}`);
      encounterWins.push({ band, group, wins: tally?.wins ?? 0, scenarios: [...(tally?.scenarios ?? [])] });
    }
  }
  return {
    encounterWins,
    modularSetsWon: [...state.modularWon],
    collectedByAspect: {
      basic: [...state.collected.basic],
      protection: [...state.collected.protection],
      leadership: [...state.collected.leadership],
      aggression: [...state.collected.aggression],
      justice: [...state.collected.justice],
    },
    firstsByAgent: state.firsts,
    completedRealities: completedRealitiesOf(state),
  };
}

/** Every line the record (plus the hypothetical victory, if given) has completed, whether paid yet or not. */
export function completedAchievementsOf(
  run: EndeavorRun,
  hypotheticalWin?: AchievementWinFact,
): readonly CompletedAchievement[] {
  return completeLinesOf(replay(run, hypotheticalWin));
}

/** The recipient keys (`line:agent`) one list of completions covers. */
const recipientKeysOf = (completed: readonly CompletedAchievement[]): ReadonlySet<string> => {
  const keys = new Set<string>();
  for (const entry of completed) for (const agent of entry.agents) keys.add(`${entry.lineId}:${agent}`);
  return keys;
};

/** The achievement payments that still stand: every payment but one its settlement's undo unpays. */
export function achievementPaymentsOf(run: EndeavorRun): readonly AchievementPayment[] {
  const undone = undoneSettlementNumbersOf(run.history);
  const payments: AchievementPayment[] = [];
  for (const event of run.history) {
    if (event.kind !== "achievement") continue;
    const detail = event.detail as AchievementPaymentDetail;
    if (detail.lineId === undefined || detail.agents === undefined) continue;
    if (detail.settlement !== undefined && undone.has(detail.settlement)) continue;
    payments.push({ event: event.n, detail });
  }
  return payments;
}

/** The recipient keys the standing payments have already paid. */
const paidRecipientKeysOf = (run: EndeavorRun): ReadonlySet<string> => {
  const keys = new Set<string>();
  for (const payment of achievementPaymentsOf(run))
    for (const agent of payment.detail.agents) keys.add(`${payment.detail.lineId}:${agent}`);
  return keys;
};

/**
 * The unpaid Loot Drops the payments owe, in payment order (FIFO): every queued payment's Drop per receiving
 * Agent, less the ones a standing settlement's draft already resolved — and less a Reality Drop, which resolved
 * inside the very draft that earned it and never queues.
 */
export function queuedAchievementDropsOf(run: EndeavorRun): readonly QueuedAchievementDrop[] {
  const resolved = new Set<number>();
  for (const event of settledEvents(run)) {
    for (const payment of event.detail.achievementDropsResolved ?? []) resolved.add(payment);
  }
  const queued: QueuedAchievementDrop[] = [];
  for (const payment of achievementPaymentsOf(run)) {
    const { detail } = payment;
    if (detail.lootTier === null || detail.lootTier === undefined || detail.lootResolvedInSettlement) continue;
    if (resolved.has(payment.event)) continue;
    for (const agent of detail.agents)
      queued.push({ payment: payment.event, lineId: detail.lineId, agent, lootTier: detail.lootTier });
  }
  return queued;
}

/** The Mastery Units achievement payments have granted one Agent (Decorations and completed Realities). */
export function masteryUnitsFromAchievementsOf(run: EndeavorRun, agent: AgentId): number {
  return achievementPaymentsOf(run).reduce(
    (sum, payment) => sum + (payment.detail.agents.includes(agent) ? (payment.detail.masteryUnits ?? 0) : 0),
    0,
  );
}

/** The Decorations one Agent has gained from standing payments, in the order gained. */
export function decorationsOf(run: EndeavorRun, agent: AgentId): readonly string[] {
  return achievementPaymentsOf(run).flatMap((payment) =>
    payment.detail.agents.includes(agent) && payment.detail.decoration !== undefined ? [payment.detail.decoration] : [],
  );
}

/** What one payment skeleton carries before its event is written. */
interface PaymentSkeleton {
  readonly line: AchievementLine;
  readonly agents: readonly AgentId[];
  readonly xp: number;
  readonly lootTier: LootTier | null;
  readonly decoration?: string;
  readonly masteryUnits?: number;
  readonly reality?: RealityNumber;
}

/**
 * Builds the payments for freshly completed lines, in printed order, flagging the payment that completes a block
 * with its Decoration and counting each completion's Mastery Units: one for a completed Reality, one for the
 * Decoration, both where a Reality line is the block's last.
 *
 * The cumulative state is seeded from the **standing paid** recipient keys, never from derived completions: a
 * record written before this feature derives its blocks complete but holds no payments, and seeding from
 * completions would read its Decoration as already earned — suppressing the Decoration and its Unit forever at
 * the first evaluation that back-pays the lines. Seeded from payments, that first evaluation's fresh lines
 * complete the block in the cumulative as they are paid, so the Decoration lands exactly once, on whichever
 * cause (hub tail, draft, or settle catch-all) evaluates it.
 */
function buildPayments(
  fresh: readonly CompletedAchievement[],
  paidKeys: ReadonlySet<string>,
): readonly PaymentSkeleton[] {
  const cumulative = new Set(paidKeys);
  const freshByLine = new Map<string, CompletedAchievement[]>();
  for (const entry of fresh) freshByLine.set(entry.lineId, [...(freshByLine.get(entry.lineId) ?? []), entry]);

  const skeletons: PaymentSkeleton[] = [];
  for (const line of ACHIEVEMENT_LINES) {
    const entries = freshByLine.get(line.id);
    if (!entries) continue;
    for (const entry of entries) {
      const blockCompleteBefore = (agent: AgentId): boolean =>
        ACHIEVEMENT_LINES.filter((candidate) => candidate.block === line.block).every((candidate) =>
          cumulative.has(`${candidate.id}:${agent}`),
        );
      const decorationBefore = entry.agents.map(blockCompleteBefore);
      for (const agent of entry.agents) cumulative.add(`${line.id}:${agent}`);
      const decorationEarned = entry.agents.some(
        (agent, index) =>
          !decorationBefore[index] &&
          ACHIEVEMENT_LINES.filter((candidate) => candidate.block === line.block).every((candidate) =>
            cumulative.has(`${candidate.id}:${agent}`),
          ),
      );
      const reality = line.goal.kind === "reality-complete" ? line.goal.reality : undefined;
      const masteryUnits = (reality !== undefined ? 1 : 0) + (decorationEarned ? 1 : 0);
      skeletons.push({
        line,
        agents: entry.agents,
        xp: line.reward.kind === "xp" ? line.reward.amount : 0,
        lootTier: line.reward.kind === "loot" || line.reward.kind === "loot-or-leave" ? line.reward.lootTier : null,
        ...(decorationEarned ? { decoration: achievementBlockOf(line.block).decoration } : {}),
        ...(masteryUnits > 0 ? { masteryUnits } : {}),
        ...(reality !== undefined ? { reality } : {}),
      });
    }
  }
  return skeletons;
}

/** The history sentence of one payment, in the record's own words. */
export function achievementPaymentResultOf(detail: AchievementPaymentDetail): string {
  const line = achievementLineOf(detail.lineId);
  const printed = line?.printedLine ?? detail.lineId;
  const both = detail.agents.length > 1;
  const who = both ? "Both Agents" : agentLabelOf(detail.agents[0] ?? "A1");
  let reward = "";
  if (detail.reality !== undefined) {
    // A Realities line whose draft choices sent a hero On Leave says so per Agent (ticket 22); a line taken as
    // Drops throughout (forced, or written before the choice existed) keeps the Drop's own sentence.
    const leaves = detail.leaves ?? [];
    reward = leaves.some((leave) => leave.resolution?.kind === "leave")
      ? ` ${leaves
          .map((leave) =>
            leave.resolution?.kind === "leave"
              ? `${agentLabelOf(leave.agent)} chose On Leave`
              : `${agentLabelOf(leave.agent)} took the ${leave.lootTier} Drop`,
          )
          .join("; ")}.`
      : detail.lootTier !== null
        ? ` ${detail.lootTier} Drop earned.`
        : " The multiverse is saved.";
  } else if (detail.xp > 0) {
    reward = both ? ` +${xpLabelOf(detail.xp)} XP to both Agents.` : ` +${xpLabelOf(detail.xp)} XP to ${who}.`;
  } else if (detail.lootTier !== null) {
    reward = detail.lootResolvedInSettlement
      ? ` ${detail.lootTier} Drop earned.`
      : ` ${detail.lootTier} Drop queued for the next Aftermath.`;
  }
  const mastery =
    detail.masteryUnits !== undefined && detail.masteryUnits > 0
      ? ` (+${detail.masteryUnits} Mastery Unit${detail.masteryUnits === 1 ? "" : "s"})`
      : "";
  const decoration =
    detail.decoration !== undefined
      ? ` ${detail.decoration} decoration gained${mastery}.`
      : mastery
        ? `${mastery}.`
        : "";
  if (detail.reality !== undefined) {
    const tail =
      detail.decoration !== undefined
        ? ` ${detail.decoration} decoration gained${mastery}.`
        : mastery
          ? `${mastery}.`
          : "";
    return `Reality ${String(detail.reality).padStart(2, "0")} complete.${reward}${tail}`;
  }
  const lead = detail.xp > 0 ? "Achievement complete:" : `${who} completed an achievement:`;
  return `${lead} ${printed}${reward}${decoration}`;
}

/** One payment skeleton as the detail its event records, for the cause that completed it. */
function paymentDetailOf(
  skeleton: PaymentSkeleton,
  cause: number,
  settlement: number | undefined,
  lootResolvedInSettlement: boolean,
  leaves?: readonly LeaveAward[],
): AchievementPaymentDetail {
  return {
    lineId: skeleton.line.id,
    block: skeleton.line.block,
    agents: skeleton.agents,
    xp: skeleton.xp,
    lootTier: skeleton.lootTier,
    cause,
    ...(settlement !== undefined ? { settlement } : {}),
    ...(lootResolvedInSettlement ? { lootResolvedInSettlement: true } : {}),
    ...(skeleton.decoration !== undefined ? { decoration: skeleton.decoration } : {}),
    ...(skeleton.masteryUnits !== undefined ? { masteryUnits: skeleton.masteryUnits } : {}),
    ...(skeleton.reality !== undefined ? { reality: skeleton.reality } : {}),
    ...(leaves !== undefined && leaves.length > 0 ? { leaves } : {}),
  };
}

/** The run with freshly completed lines' payments appended and their XP credited (the hub causes' shared tail). */
export function withAchievementPayments(run: EndeavorRun, at: string): EndeavorRun {
  const cause = run.history.at(-1);
  if (!cause || cause.kind === "achievement") return run;
  const paid = paidRecipientKeysOf(run);
  const fresh = completedAchievementsOf(run).filter((entry) =>
    entry.agents.some((agent) => !paid.has(`${entry.lineId}:${agent}`)),
  );
  if (fresh.length === 0) return run;
  const skeletons = buildPayments(fresh, paid);

  const xpByAgent: Record<AgentId, number> = { A1: 0, A2: 0 };
  for (const skeleton of skeletons) for (const agent of skeleton.agents) xpByAgent[agent] += skeleton.xp;
  const agents = run.agents.map((agent) =>
    xpByAgent[agent.id] > 0 ? { ...agent, xp: agent.xp + xpByAgent[agent.id] } : agent,
  ) as [EndeavorAgent, EndeavorAgent];

  let history = run.history;
  for (const skeleton of skeletons) {
    const detail = paymentDetailOf(skeleton, cause.n, undefined, false);
    history = withEvent(history, {
      at,
      kind: "achievement",
      agent: skeleton.agents.length === 1 ? (skeleton.agents[0] as AgentId) : "shared",
      result: achievementPaymentResultOf(detail),
      detail,
    });
  }
  return { ...run, agents, history };
}

/** The awards one victory completes but for its settlement: the draft's predictable lines, in printed order. */
export function achievementAwardsForWin(
  run: EndeavorRun,
  win: AchievementWinFact,
): readonly SettlementAchievementAward[] {
  const before = completedAchievementsOf(run);
  const beforeKeys = recipientKeysOf(before);
  const paid = paidRecipientKeysOf(run);
  const fresh = completedAchievementsOf(run, win).filter(
    (entry) =>
      entry.agents.some((agent) => !beforeKeys.has(`${entry.lineId}:${agent}`)) &&
      entry.agents.some((agent) => !paid.has(`${entry.lineId}:${agent}`)),
  );
  return buildPayments(fresh, paid).map((skeleton) => ({
    lineId: skeleton.line.id,
    agents: skeleton.agents,
    xp: skeleton.xp,
    lootTier: skeleton.lootTier,
    ...(skeleton.decoration !== undefined ? { decoration: skeleton.decoration } : {}),
    ...(skeleton.masteryUnits !== undefined ? { masteryUnits: skeleton.masteryUnits } : {}),
    ...(skeleton.reality !== undefined ? { reality: skeleton.reality } : {}),
  }));
}

/** What a settlement commit still owes the lines its draft did not predict, beside the payments it records. */
export interface SettlementAchievementPayments {
  /** Every payment detail the commit records, draft awards first among equals (printed order). */
  readonly payments: readonly AchievementPaymentDetail[];
  /** XP the commit credits beyond the draft's own lines, per Agent (a collection the picks completed). */
  readonly additionalXpByAgent: Readonly<Record<AgentId, number>>;
}

/**
 * The payments a settlement commit records: its draft awards (already credited through the draft's XP lines and
 * its Reality Drops) plus every line the committed settlement completes beyond them — the loot picks completing a
 * collection, say — credited here as `additionalXpByAgent` so the settle event's totals carry them for undo.
 */
export function achievementPaymentsForSettlement(input: {
  readonly runBefore: EndeavorRun;
  readonly runAfterSettle: EndeavorRun;
  readonly awards: readonly SettlementAchievementAward[];
  readonly settlement: number;
  /** The draft's answered Realities choices (ticket 22), recorded on their line's payment. */
  readonly leaves?: readonly LeaveAward[];
}): SettlementAchievementPayments {
  const paid = paidRecipientKeysOf(input.runBefore);
  const awardLineIds = new Set(input.awards.map((award) => award.lineId));
  // Every line complete after this settlement that no standing payment covers, beyond the draft's own awards:
  // lines this settlement's picks completed, and — on a record written before achievements existed, whose
  // completions were never paid — the whole unpaid backlog, back-paid here exactly as the hub tail back-pays
  // it. On a post-feature record the backlog is empty by invariant (every completion was paid at its cause),
  // so this is precisely the lines this settlement itself completes.
  const catchAll = completedAchievementsOf(input.runAfterSettle).filter(
    (entry) => !awardLineIds.has(entry.lineId) && entry.agents.some((agent) => !paid.has(`${entry.lineId}:${agent}`)),
  );
  const awardEntries: CompletedAchievement[] = input.awards.map((award) => ({
    lineId: award.lineId,
    block: achievementLineOf(award.lineId)?.block ?? ("assets" as AchievementBlockId),
    agents: award.agents,
  }));
  const skeletons = buildPayments([...awardEntries, ...catchAll], paid);

  const payments: AchievementPaymentDetail[] = [];
  const additionalXpByAgent: Record<AgentId, number> = { A1: 0, A2: 0 };
  for (const skeleton of skeletons) {
    const fromAward = awardLineIds.has(skeleton.line.id);
    // A draft award's Drop resolved in this draft; a catch-all line's Drop (none printed today) would queue.
    // A Realities award's payment records each Agent's answered On Leave-or-Drop choice with it (ticket 22); a
    // catch-all Realities line back-paid on a pre-choice record queues its Drop instead, as before.
    const leavesForLine = (input.leaves ?? []).filter((leave) => leave.lineId === skeleton.line.id);
    payments.push(
      paymentDetailOf(
        skeleton,
        input.settlement,
        input.settlement,
        fromAward && skeleton.lootTier !== null,
        leavesForLine.length > 0 ? leavesForLine : undefined,
      ),
    );
    if (!fromAward) for (const agent of skeleton.agents) additionalXpByAgent[agent] += skeleton.xp;
  }
  return { payments, additionalXpByAgent };
}
