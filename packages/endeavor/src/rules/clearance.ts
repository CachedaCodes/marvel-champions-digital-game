/**
 * The shared Clearance document in play (rulebook v2.2, printed pp. 11–12; ticket 20).
 *
 * Both Agents progress down four Specialization columns of one shared document: each card or Mastery rank is
 * claimed once between them, in order, for the printed XP, and the card enters the claimer's Inventory
 * (General Assets) from the set-aside deck — the Supply's buckets are never decremented, because their printed
 * quantities already follow the set-aside (printed p. 2). Each Agent follows one Specialization at a time and
 * the two always differ; switching is free, keeps every claim, and continues at the destination column's first
 * unclaimed rank. Rank 05 is the exception that proves the sharing: where the columns converge, each Agent
 * crosses off their own Life Model Decoy checkbox, so crossing it in a second column grants the Advanced LMD,
 * replacing the standard access (printed p. 11). Only the first two crossings count: once an Agent holds
 * Advanced access, rank 05 in any further column refuses as already claimed for that Agent (the gate is already
 * passed twice over, and progression there continues at rank 06 without paying for a redundant crossing), while
 * an Agent with standard access or none may still cross a column's 05 late — their own checkbox stands even if
 * the other Agent has since claimed the rest of that column. Ranks 09 and 10 grant a Mastery Unit instead of a card.
 *
 * Nothing here is stored: the whole state — claimed ranks, each Agent's current Specialization (the last track
 * they chose or claimed in), LMD access and the Mastery Units Clearance granted — is derived from the run's
 * `clearance-claim` and `clearance-specialization` history events, so an older record with neither simply reads
 * as a fresh document and no record schema change was needed.
 */
import { ASSET_POOL_ENTRIES } from "../data/assetPool.js";
import {
  clearanceCostOf,
  clearanceRewardOf,
  type ClearanceRank,
  type ClearanceReward,
  type LmdAccess,
  type Specialization,
} from "../data/clearance.js";
import type {
  AgentId,
  ClearanceClaimDetail,
  ClearanceSpecializationDetail,
  EndeavorAgent,
  EndeavorRun,
  OwnedAsset,
  RunEvent,
} from "../run/types.js";
import { withAchievementPayments } from "./achievements.js";
import { withEvent } from "./events.js";
import type { ClearanceProblemCode, EndeavorProblem } from "./problems.js";

/** A column's printed name, as the history sentences and refusals word it. */
const SPECIALIZATION_LABEL: Readonly<Record<Specialization, string>> = {
  commander: "Commander",
  cavalry: "Cavalry",
  infiltrator: "Infiltrator",
  tactician: "Tactician",
};

/** Every card's own pool entry, by id: a claimed copy's Card Tier is its entry's tier. */
const ENTRY_BY_CARD = new Map(ASSET_POOL_ENTRIES.map((entry) => [String(entry.cardId), entry]));

const agentLabel = (agent: EndeavorAgent): string => (agent.id === "A1" ? "Agent 1" : "Agent 2");

/** "02": a rank as the document prints it. */
const rankLabel = (rank: ClearanceRank): string => String(rank).padStart(2, "0");

/** "1,000": an XP amount as a history sentence prints it. */
const xpLabel = (cost: number): string => String(cost).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const seatedAgent = (run: EndeavorRun, agentId: AgentId): { readonly agent: EndeavorAgent; readonly index: number } => {
  const index = run.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) throw new Error(`unreachable: ${agentId} is not seated in this run`);
  return { agent: run.agents[index] as EndeavorAgent, index };
};

/** One claimed rank, as derived from its history event. */
export interface ClearanceClaim {
  readonly agent: AgentId;
  readonly specialization: Specialization;
  readonly rank: ClearanceRank;
  readonly cost: number;
  /** The set-aside card granted; null at rank 05 (LMD) and ranks 09–10 (Mastery Units). */
  readonly cardId: OwnedAsset["cardId"] | null;
  readonly masteryUnit: boolean;
  /** The `n` of the `clearance-claim` event this claim came from. */
  readonly event: number;
}

/** Everything about the shared document that the history says: claims, followers, LMD access, Mastery Units. */
export interface ClearanceState {
  readonly claims: readonly ClearanceClaim[];
  /** The last track each Agent chose or claimed in; null before their first choice. */
  readonly specializationByAgent: Readonly<Record<AgentId, Specialization | null>>;
  readonly lmdByAgent: Readonly<Record<AgentId, LmdAccess>>;
  /** Mastery Units granted by Clearance ranks 09–10, per Agent (other sources earn their own elsewhere). */
  readonly masteryUnitsByAgent: Readonly<Record<AgentId, number>>;
}

/** What the hub's resource strip shows for one Agent: their Specialization and their standing rank in it. */
export interface ClearanceTile {
  readonly specialization: Specialization | null;
  /**
   * The highest rank this Agent has claimed in their current Specialization, floored at 01: rank 01 is the
   * START everyone begins at, so a chosen-but-unclaimed column reads 01, never 00.
   */
  readonly rank: number;
}

const claimDetailOf = (event: RunEvent): ClearanceClaimDetail | null => {
  if (event.kind !== "clearance-claim") return null;
  const detail = event.detail as Partial<ClearanceClaimDetail>;
  return detail.specialization !== undefined && detail.rank !== undefined ? (detail as ClearanceClaimDetail) : null;
};

const specializationDetailOf = (event: RunEvent): ClearanceSpecializationDetail | null => {
  if (event.kind !== "clearance-specialization") return null;
  const detail = event.detail as Partial<ClearanceSpecializationDetail>;
  return detail.specialization !== undefined ? (detail as ClearanceSpecializationDetail) : null;
};

/** Replays the two Clearance event kinds, in history order, into the document's whole state. */
export function clearanceStateOf(run: EndeavorRun): ClearanceState {
  const claims: ClearanceClaim[] = [];
  const specializationByAgent: Record<AgentId, Specialization | null> = { A1: null, A2: null };
  const lmdColumnsByAgent: Record<AgentId, Set<Specialization>> = { A1: new Set(), A2: new Set() };
  const masteryUnitsByAgent: Record<AgentId, number> = { A1: 0, A2: 0 };

  for (const event of run.history) {
    if (event.agent === "shared") continue;
    const claim = claimDetailOf(event);
    if (claim !== null) {
      claims.push({
        agent: event.agent,
        specialization: claim.specialization,
        rank: claim.rank,
        cost: claim.cost,
        cardId: claim.card?.cardId ?? null,
        masteryUnit: claim.masteryUnit,
        event: event.n,
      });
      specializationByAgent[event.agent] = claim.specialization;
      if (claim.rank === 5) lmdColumnsByAgent[event.agent].add(claim.specialization);
      if (claim.masteryUnit) masteryUnitsByAgent[event.agent] += 1;
      continue;
    }
    const chosen = specializationDetailOf(event);
    if (chosen !== null) specializationByAgent[event.agent] = chosen.specialization;
  }

  const lmdByAgent: Record<AgentId, LmdAccess> = {
    A1: lmdAccessFor(lmdColumnsByAgent.A1.size),
    A2: lmdAccessFor(lmdColumnsByAgent.A2.size),
  };
  return { claims, specializationByAgent, lmdByAgent, masteryUnitsByAgent };
}

/** Access after crossing rank 05 in that many distinct columns: the second crossing replaces, never adds. */
const lmdAccessFor = (columnsCrossed: number): LmdAccess =>
  columnsCrossed >= 2 ? "advanced" : columnsCrossed === 1 ? "standard" : "none";

/** The Specialization this Agent currently follows, or null before their first choice or claim. */
export const specializationOf = (run: EndeavorRun, agentId: AgentId): Specialization | null =>
  clearanceStateOf(run).specializationByAgent[agentId];

/** This Agent's Life Model Decoy access: none, standard, or advanced (replacing standard). */
export const lmdAccessOf = (run: EndeavorRun, agentId: AgentId): LmdAccess => clearanceStateOf(run).lmdByAgent[agentId];

/** The Mastery Units Clearance ranks 09–10 have granted this Agent. */
export const masteryUnitsFromClearanceOf = (run: EndeavorRun, agentId: AgentId): number =>
  clearanceStateOf(run).masteryUnitsByAgent[agentId];

/** The columns in which this Agent has crossed rank 05: none, one (standard access) or two-plus (Advanced). */
function lmdCrossingsOf(claims: readonly ClearanceClaim[], agentId: AgentId): ReadonlySet<Specialization> {
  const crossed = new Set<Specialization>();
  for (const claim of claims) {
    if (claim.agent === agentId && claim.rank === 5) crossed.add(claim.specialization);
  }
  return crossed;
}

/**
 * The first rank this Agent may claim in a column, walking down from 02: a card or Mastery rank is open until
 * either Agent has claimed it, while rank 05 is open until *this* Agent has crossed it in this column — the
 * convergence is per Agent, so the other Agent's crossing (and every rank they claim after it) never closes
 * yours while you hold no access or only standard. Once Advanced, the gate counts as passed in every further
 * column: rank 05 itself refuses there, and progression continues at 06. Null when the column is spent.
 */
function nextRankFromClaims(
  claims: readonly ClearanceClaim[],
  agentId: AgentId,
  specialization: Specialization,
): ClearanceRank | null {
  const crossed = lmdCrossingsOf(claims, agentId);
  for (let rank = 2; rank <= 10; rank += 1) {
    const claimed =
      rank === 5
        ? crossed.has(specialization) || crossed.size >= 2
        : claims.some((claim) => claim.specialization === specialization && claim.rank === rank);
    if (!claimed) return rank as ClearanceRank;
  }
  return null;
}

/** The first rank this Agent may claim in a column (see `nextRankFromClaims`), or null when it is spent. */
export const nextClearanceRankOf = (
  run: EndeavorRun,
  agentId: AgentId,
  specialization: Specialization,
): ClearanceRank | null => nextRankFromClaims(clearanceStateOf(run).claims, agentId, specialization);

/** The highest rank this Agent has claimed in a column; 0 when they have claimed none of it. */
export const highestClaimedRankOf = (run: EndeavorRun, agentId: AgentId, specialization: Specialization): number =>
  highestFromClaims(clearanceStateOf(run).claims, agentId, specialization);

function highestFromClaims(
  claims: readonly ClearanceClaim[],
  agentId: AgentId,
  specialization: Specialization,
): number {
  let highest = 0;
  for (const claim of claims) {
    if (claim.agent === agentId && claim.specialization === specialization && claim.rank > highest)
      highest = claim.rank;
  }
  return highest;
}

/** The hub tile's source for one Agent: current Specialization and standing rank, floored at 01. */
export function clearanceTileOf(run: EndeavorRun, agentId: AgentId): ClearanceTile {
  const state = clearanceStateOf(run);
  const specialization = state.specializationByAgent[agentId];
  if (specialization === null) return { specialization: null, rank: 1 };
  return { specialization, rank: Math.max(1, highestFromClaims(state.claims, agentId, specialization)) };
}

const refuse = <Problem extends string>(
  code: Problem,
  message: string,
): { readonly ok: false; readonly problems: readonly EndeavorProblem<Problem>[] } => ({
  ok: false,
  problems: [{ code, message }],
});

const attemptMessage = "An Encounter is in progress. The Helicarrier's actions wait until it is settled.";

export type ClearanceCheck =
  | {
      readonly ok: true;
      readonly agent: EndeavorAgent;
      readonly index: number;
      readonly cost: number;
      readonly reward: ClearanceReward;
    }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<ClearanceProblemCode>[] };

/**
 * Whether one Agent may claim one rank of one column, in order: no Encounter in progress, the column not
 * currently followed by the other Agent, the rank this column's first open rank for this Agent, and the XP.
 * Pure, so a screen can dim a Claim button with the same sentence a refused claim would print.
 */
export function clearanceCheck(
  run: EndeavorRun,
  agentId: AgentId,
  specialization: Specialization,
  rank: ClearanceRank,
): ClearanceCheck {
  if (run.activeAttempt !== null || run.pendingSettlement !== null) {
    return refuse("attempt_in_progress", attemptMessage);
  }
  const { agent, index } = seatedAgent(run, agentId);
  const other = run.agents.find((candidate) => candidate.id !== agentId) as EndeavorAgent;
  const state = clearanceStateOf(run);
  const label = SPECIALIZATION_LABEL[specialization];

  if (state.specializationByAgent[other.id] === specialization) {
    return refuse(
      "specialization_held_by_other_agent",
      `${agentLabel(other)} already follows the ${label} specialization: the two Agents follow different Specializations.`,
    );
  }
  if (rank === 1) {
    return refuse("rank_already_claimed", "Rank 01 is the start: there is nothing to claim.");
  }
  if (rank === 5) {
    const crossed = lmdCrossingsOf(state.claims, agentId);
    if (crossed.has(specialization)) {
      return refuse("rank_already_claimed", `${label} rank ${rankLabel(rank)} is already claimed.`);
    }
    if (crossed.size >= 2) {
      return refuse("rank_already_claimed", `${agentLabel(agent)} already holds Advanced Life Model Decoy access.`);
    }
  } else if (state.claims.some((claim) => claim.specialization === specialization && claim.rank === rank)) {
    return refuse("rank_already_claimed", `${label} rank ${rankLabel(rank)} is already claimed.`);
  }
  const next = nextRankFromClaims(state.claims, agentId, specialization);
  if (next === null || next !== rank) {
    return refuse(
      "rank_not_next",
      next === null
        ? `Every rank in the ${label} column is already claimed.`
        : `Ranks are claimed in order: ${agentLabel(agent)}'s next rank in the ${label} column is ${rankLabel(next)}.`,
    );
  }
  const cost = clearanceCostOf(rank);
  if (agent.xp < cost) {
    return refuse(
      "not_enough_xp",
      `${agentLabel(agent)} has ${agent.xp} XP; claiming ${label} rank ${rankLabel(rank)} costs ${cost}.`,
    );
  }
  return { ok: true, agent, index, cost, reward: clearanceRewardOf(specialization, rank) };
}

export type ClearanceOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<ClearanceProblemCode>[] };

/**
 * Claims the rank: the XP leaves that Agent, a granted card enters their General Assets from the set-aside deck
 * (the Supply is untouched), ranks 09–10 record their Mastery Unit, rank 05 records this Agent's LMD crossing,
 * and one `clearance-claim` event records it all. The claimed column becomes the Agent's current Specialization.
 */
export function claimClearanceRank(
  run: EndeavorRun,
  agentId: AgentId,
  specialization: Specialization,
  rank: ClearanceRank,
  at: string,
): ClearanceOutcome {
  const checked = clearanceCheck(run, agentId, specialization, rank);
  if (!checked.ok) return checked;
  const { agent, index, cost, reward } = checked;
  const label = SPECIALIZATION_LABEL[specialization];

  let card: OwnedAsset | null = null;
  let result: string;
  if (reward.kind === "card") {
    const entry = ENTRY_BY_CARD.get(String(reward.cardId));
    if (!entry) throw new Error(`unreachable: ${String(reward.cardId)} has no Asset Pool entry`);
    card = { cardId: reward.cardId, cardTier: entry.cardTier, source: "clearance" };
    result = `${agentLabel(agent)} claimed ${label} rank ${rankLabel(rank)} (${entry.printedName}) for ${xpLabel(cost)} XP.`;
  } else if (reward.kind === "lmd") {
    const crossedBefore = lmdCrossingsOf(clearanceStateOf(run).claims, agentId).size;
    if (crossedBefore >= 2) {
      throw new Error("unreachable: an Agent holding Advanced access cannot cross rank 05 again");
    }
    result =
      crossedBefore === 0
        ? `${agentLabel(agent)} claimed ${label} rank ${rankLabel(rank)} for ${xpLabel(cost)} XP and gained Life Model Decoy access.`
        : `${agentLabel(agent)} claimed ${label} rank ${rankLabel(rank)} for ${xpLabel(cost)} XP and gained Advanced Life Model Decoy access.`;
  } else if (reward.kind === "mastery-unit") {
    result = `${agentLabel(agent)} claimed ${label} rank ${rankLabel(rank)} (+1 Mastery Unit) for ${xpLabel(cost)} XP.`;
  } else {
    throw new Error("unreachable: rank 01 is the start and cannot be claimed");
  }

  const next: EndeavorAgent = {
    ...agent,
    xp: agent.xp - cost,
    generalAssets: card === null ? agent.generalAssets : [...agent.generalAssets, card],
  };
  const history = withEvent(run.history, {
    at,
    kind: "clearance-claim",
    agent: agentId,
    result,
    detail: {
      specialization,
      rank,
      cost,
      card,
      masteryUnit: reward.kind === "mastery-unit",
    } satisfies ClearanceClaimDetail,
  });
  const agents = run.agents.map((current, seat) => (seat === index ? next : current)) as [EndeavorAgent, EndeavorAgent];
  // A claimed card counts toward its Aspect's collection like any post-Suit-Up grant (ticket 21): claiming the
  // last missing card of an Aspect pays that line here, at the claim.
  return { ok: true, run: withAchievementPayments({ ...run, agents, history }, at) };
}

export type ChooseSpecializationCheck =
  | { readonly ok: true; readonly agent: EndeavorAgent; readonly index: number }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<ClearanceProblemCode>[] };

/**
 * Whether one Agent may follow one column: no Encounter in progress, the other Agent not already following it,
 * and not the column this Agent already follows. Pure, like `clearanceCheck`.
 */
export function chooseSpecializationCheck(
  run: EndeavorRun,
  agentId: AgentId,
  specialization: Specialization,
): ChooseSpecializationCheck {
  if (run.activeAttempt !== null || run.pendingSettlement !== null) {
    return refuse("attempt_in_progress", attemptMessage);
  }
  const { agent, index } = seatedAgent(run, agentId);
  const other = run.agents.find((candidate) => candidate.id !== agentId) as EndeavorAgent;
  const label = SPECIALIZATION_LABEL[specialization];
  const state = clearanceStateOf(run);

  if (state.specializationByAgent[other.id] === specialization) {
    return refuse(
      "specialization_held_by_other_agent",
      `${agentLabel(other)} already follows the ${label} specialization: the two Agents follow different Specializations.`,
    );
  }
  if (state.specializationByAgent[agentId] === specialization) {
    return refuse(
      "specialization_already_current",
      `${agentLabel(agent)} already follows the ${label} specialization.`,
    );
  }
  return { ok: true, agent, index };
}

export type ChooseSpecializationOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<ClearanceProblemCode>[] };

/**
 * Follows a Specialization for free (printed p. 11: either Agent may switch at any time, keeping every claimed
 * rank and card). Only a `clearance-specialization` event is recorded; claiming the column's next rank works
 * the same switch, in the same event as the claim.
 */
export function chooseSpecialization(
  run: EndeavorRun,
  agentId: AgentId,
  specialization: Specialization,
  at: string,
): ChooseSpecializationOutcome {
  const checked = chooseSpecializationCheck(run, agentId, specialization);
  if (!checked.ok) return checked;
  const history = withEvent(run.history, {
    at,
    kind: "clearance-specialization",
    agent: agentId,
    result: `${agentLabel(checked.agent)} now follows the ${SPECIALIZATION_LABEL[specialization]} specialization.`,
    detail: { specialization } satisfies ClearanceSpecializationDetail,
  });
  return { ok: true, run: { ...run, history } };
}
