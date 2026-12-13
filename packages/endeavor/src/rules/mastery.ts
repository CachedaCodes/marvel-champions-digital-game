/**
 * Mastery Units and the Mastery loadout in play (rulebook v2.2, printed pp. 7–8; ticket 23).
 *
 * **Mastery Units are capacity, not currency** (owner, 2026-12-13; design §10 item 2): never spent, they bound the
 * total printed Unit Cost of one Agent's equipped Mastery Cards. The balance is **derived, never stored**, from
 * the three printed sources: one per completed Reality (its last playable tier's boxes complete — read from the
 * standing wins via the achievements replay, so a record written before ticket 21, whose wins complete a Reality
 * with no payment event ever recorded, earns the Unit exactly as a paid one does), one per Decoration (the medal
 * a completed achievement block earns: named by the standing payments, and derived from the completed blocks
 * themselves until a payment back-pays it — the two read as one set of medals, so the back-pay can never count a
 * Decoration twice), and one per Clearance rank 09 and 10 claimed (ticket 20's derivation). An undone settlement
 * unmarks its boxes and unpays its payments, so every source falls away with it. A run starts at zero: no
 * starting amount is printed.
 *
 * **Possession is free and shared.** The Mastery deck (the GMW Market cards minus the Milano mods;
 * `data/mastery.ts`) holds one copy of each: taking a card between Encounters removes it from the deck for both
 * Agents, costs no XP and no capacity. **Equipping is what Units gate**: each Agent's loadout sums to at most
 * their Units, changes only between Encounters on the deck screen, and belongs to the Agent — not to the hero
 * they deploy or the Reality of the Encounter. Equipped cards join the deployed deck at launch and count toward
 * its 40–50 like any other card (ticket 02's seat validation, unchanged). Equipping and unequipping validate the
 * prospective stored deck exactly as an ordinary move does — capacity first, then the deck's own legality — so a
 * loadout change never strands the stored run at 39 or 51; the launch still re-judges the deployed deck, where a
 * 16-card hero can push a legal stored 50 to an illegal 51.
 *
 * Nothing here is stored beyond the history: `mastery-take`, `mastery-equip` and `mastery-unequip` events derive
 * who possesses what and what each Agent has equipped, exactly as Clearance derives its document (ticket 20) —
 * no record schema change was needed, and a record written before this ticket simply holds no such events. The
 * stored deck is only the loadout's cache (`deckOf` rebuilds it from the owned Assets plus the derived loadout),
 * so a rebuild after a launch can never count a Mastery Card twice.
 */
import { PLAYABLE_CARDS, type CardId } from "@mc/content";
import type { CardPool } from "@mc/engine";
import { masteryCardOf, masteryDeckOf, type MasteryCardEntry } from "../data/mastery.js";
import { ACHIEVEMENT_BLOCKS, achievementLinesOfBlock } from "../data/achievements.js";
import type { AgentId, EndeavorAgent, EndeavorRun, MasteryDetail, RunEvent } from "../run/types.js";
import {
  achievementPaymentsOf,
  achievementProgressOf,
  completedAchievementsOf,
  decorationsOf,
} from "./achievements.js";
import { masteryUnitsFromClearanceOf } from "./clearance.js";
import { deckOf, validateRunDeck } from "./deck.js";
import { withEvent } from "./events.js";
import type { EndeavorProblem, MasteryProblemCode, RunDeckProblemCode } from "./problems.js";

/** The other Agent: every rule here is about the pair, so the refusal can always name who holds a card. */
const otherAgentOf = (agentId: AgentId): AgentId => (agentId === "A1" ? "A2" : "A1");

const agentLabelOf = (agent: EndeavorAgent): string => (agent.id === "A1" ? "Agent 1" : "Agent 2");

/** Where an Agent sits in a run; typed `AgentId` means it is always there, so a miss is a bug and not a refusal. */
function seatOfRun(run: EndeavorRun, agentId: AgentId): { readonly agent: EndeavorAgent; readonly index: number } {
  const index = run.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) throw new Error(`unreachable: ${agentId} is not seated in this run`);
  return { agent: run.agents[index]!, index };
}

const sameCard = (left: CardId, right: CardId): boolean => String(left) === String(right);

/** The card's printed name as the pool tells it, or its id when the pool cannot name it. */
function cardNameOf(cardId: CardId, pool: CardPool): string {
  return masteryCardOf(cardId, pool)?.name ?? String(cardId);
}

// ---------------------------------------------------------------------------------------------
// The derived state: possession and loadouts from the mastery events, Units from the three sources.
// ---------------------------------------------------------------------------------------------

/** Who possesses which Mastery Cards and who has what equipped, derived from the history alone. */
export interface MasteryState {
  /** The shared deck's copies in each Agent's hands, in the order taken. */
  readonly possessedByAgent: Readonly<Record<AgentId, readonly CardId[]>>;
  /** Each Agent's equipped set (the loadout), in the order equipped. */
  readonly loadoutByAgent: Readonly<Record<AgentId, readonly CardId[]>>;
}

const masteryDetailOf = (event: RunEvent): MasteryDetail | null => {
  if (event.kind !== "mastery-take" && event.kind !== "mastery-equip" && event.kind !== "mastery-unequip") {
    return null;
  }
  const detail = event.detail as Partial<MasteryDetail>;
  return detail.cardId !== undefined ? (detail as MasteryDetail) : null;
};

/**
 * Replays the three Mastery event kinds, in history order, into possession and loadouts. The replay is defensive
 * about a record it did not write: the first take of a card owns the one shared copy (later takes of it for the
 * other Agent read as nothing), and an equip names only a card the same Agent possesses.
 */
export function masteryStateOf(run: EndeavorRun): MasteryState {
  const possessed: Record<AgentId, CardId[]> = { A1: [], A2: [] };
  const loadout: Record<AgentId, CardId[]> = { A1: [], A2: [] };
  for (const event of run.history) {
    if (event.agent !== "A1" && event.agent !== "A2") continue;
    const detail = masteryDetailOf(event);
    if (detail === null) continue;
    const agentId = event.agent;
    const cardId = detail.cardId;
    if (event.kind === "mastery-take") {
      const taken = [...possessed.A1, ...possessed.A2].some((held) => sameCard(held, cardId));
      if (!taken) possessed[agentId].push(cardId);
    } else if (event.kind === "mastery-equip") {
      const held = possessed[agentId].some((heldCard) => sameCard(heldCard, cardId));
      const equipped = loadout[agentId].some((heldCard) => sameCard(heldCard, cardId));
      if (held && !equipped) loadout[agentId].push(cardId);
    } else {
      loadout[agentId] = loadout[agentId].filter((heldCard) => !sameCard(heldCard, cardId));
    }
  }
  return { possessedByAgent: possessed, loadoutByAgent: loadout };
}

/** The Mastery Cards this Agent possesses, equipped or not, in the order taken. */
export function possessedMasteryOf(run: EndeavorRun, agentId: AgentId): readonly CardId[] {
  return masteryStateOf(run).possessedByAgent[agentId];
}

/** This Agent's loadout: the Mastery Cards they have equipped, in the order equipped. */
export function loadoutOf(run: EndeavorRun, agentId: AgentId): readonly CardId[] {
  return masteryStateOf(run).loadoutByAgent[agentId];
}

/** The total printed Unit Cost of this Agent's loadout: what their Mastery Units must cover. */
export function loadoutCostOf(run: EndeavorRun, agentId: AgentId, pool: CardPool = PLAYABLE_CARDS): number {
  return loadoutOf(run, agentId).reduce((sum, cardId) => sum + (masteryCardOf(cardId, pool)?.unitCost ?? 0), 0);
}

/** The Mastery deck's cards neither Agent has taken yet: what a take may still draw from. */
export function masteryDeckRemainingOf(run: EndeavorRun, pool: CardPool = PLAYABLE_CARDS): readonly MasteryCardEntry[] {
  const state = masteryStateOf(run);
  const taken = new Set([...state.possessedByAgent.A1, ...state.possessedByAgent.A2].map(String));
  return masteryDeckOf(pool).filter((entry) => !taken.has(String(entry.cardId)));
}

/** One Agent's Unit balance, source by source: what the capacity display and the equip check both read. */
export interface MasteryUnitBreakdown {
  /** Completed Realities, each worth one Unit to both Agents. */
  readonly realities: number;
  /** Decorations gained, each worth one Unit to the Agent who gained it. */
  readonly decorations: number;
  /** Clearance ranks 09–10 this Agent claimed, each worth one Unit. */
  readonly clearance: number;
  /** The whole balance: capacity that is never spent. */
  readonly total: number;
}

/** The Decorations the completed blocks themselves name for one Agent, paid or not yet back-paid. */
function derivedDecorationsOf(run: EndeavorRun, agentId: AgentId): readonly string[] {
  const completed = completedAchievementsOf(run);
  return ACHIEVEMENT_BLOCKS.filter((block) =>
    achievementLinesOfBlock(block.id).every((line) =>
      completed.some((entry) => entry.lineId === line.id && entry.agents.includes(agentId)),
    ),
  ).map((block) => block.decoration);
}

/**
 * This Agent's Mastery Units by source, derived from the record and stored nowhere else. Realities read from the
 * standing wins (`achievementProgressOf`'s completed Realities, the last playable tier's boxes), which a
 * pre-ticket-21 record derives with no payment event at all, standing payment realities read beside them — one
 * set, so a Reality is never counted twice. Decorations likewise read as one set of medals: those the standing
 * payments name (`decorationsOf`) and those the completed blocks derive, counted once each either way.
 */
export function masteryUnitsBreakdownOf(run: EndeavorRun, agentId: AgentId): MasteryUnitBreakdown {
  const realityNumbers = new Set<number>(achievementProgressOf(run).completedRealities);
  for (const payment of achievementPaymentsOf(run)) {
    if (payment.detail.agents.includes(agentId) && payment.detail.reality !== undefined) {
      realityNumbers.add(payment.detail.reality);
    }
  }
  const decorations = new Set<string>([...decorationsOf(run, agentId), ...derivedDecorationsOf(run, agentId)]);
  const realities = realityNumbers.size;
  const decorationCount = decorations.size;
  const clearance = masteryUnitsFromClearanceOf(run, agentId);
  return { realities, decorations: decorationCount, clearance, total: realities + decorationCount + clearance };
}

/** This Agent's Mastery Units: the capacity their loadout's total Unit Cost may not exceed. Never spent. */
export function masteryUnitsOf(run: EndeavorRun, agentId: AgentId): number {
  return masteryUnitsBreakdownOf(run, agentId).total;
}

// ---------------------------------------------------------------------------------------------
// Taking, equipping, unequipping: pure checks first, so a screen can dim a press with the same reason.
// ---------------------------------------------------------------------------------------------

const refuse = (
  code: MasteryProblemCode,
  message: string,
): { readonly ok: false; readonly problems: readonly EndeavorProblem<MasteryProblemCode | RunDeckProblemCode>[] } => ({
  ok: false,
  problems: [{ code, message }],
});

const attemptMessage = "An Encounter is in progress. The Helicarrier's actions wait until it is settled.";

/** The between-Encounters gate every Mastery move shares: no launched Encounter, no Settlement awaiting its Aftermath. */
const attemptProblem = (run: EndeavorRun): EndeavorProblem<MasteryProblemCode | RunDeckProblemCode> | null =>
  run.activeAttempt !== null || run.pendingSettlement !== null
    ? { code: "attempt_in_progress", message: attemptMessage }
    : null;

export type MasteryOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<MasteryProblemCode | RunDeckProblemCode>[] };

export type TakeMasteryCheck =
  | {
      readonly ok: true;
      readonly agent: EndeavorAgent;
      readonly index: number;
      readonly entry: MasteryCardEntry;
    }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<MasteryProblemCode | RunDeckProblemCode>[] };

/**
 * Whether one card may be taken from the shared Mastery deck: between Encounters, a card of the deck, and its one
 * copy still there — possession is free, so neither XP nor the Agent's Units are asked after.
 */
export function takeMasteryCardCheck(
  run: EndeavorRun,
  agentId: AgentId,
  cardId: CardId,
  pool: CardPool = PLAYABLE_CARDS,
): TakeMasteryCheck {
  const attempt = attemptProblem(run);
  if (attempt !== null) return { ok: false, problems: [attempt] };
  const { agent, index } = seatOfRun(run, agentId);
  const entry = masteryCardOf(cardId, pool);
  if (entry === undefined) {
    return refuse(
      "not_a_mastery_card",
      `${cardNameOf(cardId, pool)} is not a Mastery Card: the Mastery deck is the Galaxy's Most Wanted Market cards, leaving out the Milano mods.`,
    );
  }
  const state = masteryStateOf(run);
  if (state.possessedByAgent[agentId].some((held) => sameCard(held, cardId))) {
    return refuse("already_possessed", `${agentLabelOf(agent)} already possesses ${entry.name}.`);
  }
  const otherId = otherAgentOf(agentId);
  if (state.possessedByAgent[otherId].some((held) => sameCard(held, cardId))) {
    const other = seatOfRun(run, otherId).agent;
    return refuse(
      "possessed_by_other_agent",
      `${agentLabelOf(other)} possesses ${entry.name}: the Mastery deck is shared, one copy of each, so the card is no longer in the deck.`,
    );
  }
  return { ok: true, agent, index, entry };
}

/** Takes the card into this Agent's possession: one `mastery-take` event, and nothing else anywhere moves. */
export function takeMasteryCard(
  run: EndeavorRun,
  agentId: AgentId,
  cardId: CardId,
  at: string,
  pool: CardPool = PLAYABLE_CARDS,
): MasteryOutcome {
  const checked = takeMasteryCardCheck(run, agentId, cardId, pool);
  if (!checked.ok) return checked;
  const { agent, entry } = checked;
  const history = withEvent(run.history, {
    at,
    kind: "mastery-take",
    agent: agentId,
    result: `${agentLabelOf(agent)} took ${entry.name} from the Mastery deck.`,
    detail: { cardId } satisfies MasteryDetail,
  });
  return { ok: true, run: { ...run, history } };
}

export type EquipMasteryCheck =
  | {
      readonly ok: true;
      readonly agent: EndeavorAgent;
      readonly index: number;
      readonly entry: MasteryCardEntry;
      /** The prospective loadout, with the card in it — what the stored deck is rebuilt from. */
      readonly loadout: readonly CardId[];
      readonly loadoutCost: number;
      readonly units: number;
      /** The Agent as the equip would store it: the prospective deck, already judged legal. */
      readonly candidate: EndeavorAgent;
    }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<MasteryProblemCode | RunDeckProblemCode>[] };

/**
 * Whether one possessed card may join this Agent's loadout, in this order: between Encounters, a card of the
 * Mastery deck, possessed by this Agent and not already equipped, its Unit Cost inside the balance the derived
 * Units leave, and — last, as an ordinary equip judges its resulting deck — the prospective stored deck legal
 * under the package's own deck rules, so the move never strands the run at 51 counted cards. A capacity refusal
 * therefore always speaks before a size refusal when both would fire.
 */
export function equipMasteryCardCheck(
  run: EndeavorRun,
  agentId: AgentId,
  cardId: CardId,
  pool: CardPool = PLAYABLE_CARDS,
): EquipMasteryCheck {
  const attempt = attemptProblem(run);
  if (attempt !== null) return { ok: false, problems: [attempt] };
  const { agent, index } = seatOfRun(run, agentId);
  const entry = masteryCardOf(cardId, pool);
  if (entry === undefined) {
    return refuse(
      "not_a_mastery_card",
      `${cardNameOf(cardId, pool)} is not a Mastery Card: the Mastery deck is the Galaxy's Most Wanted Market cards, leaving out the Milano mods.`,
    );
  }
  const state = masteryStateOf(run);
  if (!state.possessedByAgent[agentId].some((held) => sameCard(held, cardId))) {
    const otherId = otherAgentOf(agentId);
    if (state.possessedByAgent[otherId].some((held) => sameCard(held, cardId))) {
      const other = seatOfRun(run, otherId).agent;
      return refuse(
        "possessed_by_other_agent",
        `${agentLabelOf(other)} possesses ${entry.name}: only the Agent who possesses a Mastery Card may equip it.`,
      );
    }
    return refuse(
      "not_possessed",
      `${entry.name} is not in ${agentLabelOf(agent)}'s possession: take it from the Mastery deck first.`,
    );
  }
  const loadout = state.loadoutByAgent[agentId];
  if (loadout.some((held) => sameCard(held, cardId))) {
    return refuse("already_equipped", `${entry.name} is already in ${agentLabelOf(agent)}'s Mastery loadout.`);
  }
  const loadoutCost = loadoutCostOf(run, agentId, pool);
  const units = masteryUnitsOf(run, agentId);
  if (loadoutCost + entry.unitCost > units) {
    return refuse(
      "mastery_capacity_exceeded",
      `${agentLabelOf(agent)}'s Mastery loadout costs ${loadoutCost} Unit${loadoutCost === 1 ? "" : "s"}; equipping ${entry.name} (+${entry.unitCost}) would exceed ${agentLabelOf(agent)}'s ${units} Mastery Units.`,
    );
  }
  const prospective = [...loadout, entry.cardId];
  const candidate: EndeavorAgent = { ...agent, deck: deckOf(agent, prospective, pool) };
  const verdict = validateRunDeck(candidate, prospective, pool);
  if (!verdict.ok) return { ok: false, problems: verdict.problems };
  return { ok: true, agent, index, entry, loadout: prospective, loadoutCost, units, candidate };
}

/**
 * Equips the card: one `mastery-equip` event, and the Agent's stored deck rewritten with the new loadout as its
 * cache — the very candidate the check judged. The owned Assets do not move: the loadout is not an Asset.
 */
export function equipMasteryCard(
  run: EndeavorRun,
  agentId: AgentId,
  cardId: CardId,
  at: string,
  pool: CardPool = PLAYABLE_CARDS,
): MasteryOutcome {
  const checked = equipMasteryCardCheck(run, agentId, cardId, pool);
  if (!checked.ok) return checked;
  const { agent, index, entry, candidate: next } = checked;
  const history = withEvent(run.history, {
    at,
    kind: "mastery-equip",
    agent: agentId,
    result: `${agentLabelOf(agent)} equipped ${entry.name} in the Mastery loadout.`,
    detail: { cardId } satisfies MasteryDetail,
  });
  const agents = run.agents.map((current, seat) => (seat === index ? next : current)) as [EndeavorAgent, EndeavorAgent];
  return { ok: true, run: { ...run, agents, history } };
}

export type UnequipMasteryCheck =
  | {
      readonly ok: true;
      readonly agent: EndeavorAgent;
      readonly index: number;
      readonly entry: MasteryCardEntry;
      /** The Agent as the unequip would store it: the prospective deck, already judged legal. */
      readonly candidate: EndeavorAgent;
    }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<MasteryProblemCode | RunDeckProblemCode>[] };

/**
 * Whether one equipped card may leave this Agent's loadout: between Encounters, in the loadout to leave, and
 * the deck without it still legal — an ordinary unequip's own guard, so the move never strands the run at 39
 * counted cards. (Cutting an ordinary Asset first, or equipping another card, is how a loadout at the floor swaps.)
 */
export function unequipMasteryCardCheck(
  run: EndeavorRun,
  agentId: AgentId,
  cardId: CardId,
  pool: CardPool = PLAYABLE_CARDS,
): UnequipMasteryCheck {
  const attempt = attemptProblem(run);
  if (attempt !== null) return { ok: false, problems: [attempt] };
  const { agent, index } = seatOfRun(run, agentId);
  const entry = masteryCardOf(cardId, pool);
  if (entry === undefined) {
    return refuse(
      "not_a_mastery_card",
      `${cardNameOf(cardId, pool)} is not a Mastery Card: the Mastery deck is the Galaxy's Most Wanted Market cards, leaving out the Milano mods.`,
    );
  }
  const current = loadoutOf(run, agentId);
  const prospective = current.filter((held) => !sameCard(held, entry.cardId));
  if (prospective.length === current.length) {
    return refuse("not_equipped", `${entry.name} is not in ${agentLabelOf(agent)}'s Mastery loadout.`);
  }
  const candidate: EndeavorAgent = { ...agent, deck: deckOf(agent, prospective, pool) };
  const verdict = validateRunDeck(candidate, prospective, pool);
  if (!verdict.ok) return { ok: false, problems: verdict.problems };
  return { ok: true, agent, index, entry, candidate };
}

/** Unequips the card back into this Agent's possession: one `mastery-unequip` event and the deck cache rewritten. */
export function unequipMasteryCard(
  run: EndeavorRun,
  agentId: AgentId,
  cardId: CardId,
  at: string,
  pool: CardPool = PLAYABLE_CARDS,
): MasteryOutcome {
  const checked = unequipMasteryCardCheck(run, agentId, cardId, pool);
  if (!checked.ok) return checked;
  const { agent, index, entry, candidate: next } = checked;
  const history = withEvent(run.history, {
    at,
    kind: "mastery-unequip",
    agent: agentId,
    result: `${agentLabelOf(agent)} removed ${entry.name} from the Mastery loadout.`,
    detail: { cardId } satisfies MasteryDetail,
  });
  const agents = run.agents.map((current, seat) => (seat === index ? next : current)) as [EndeavorAgent, EndeavorAgent];
  return { ok: true, run: { ...run, agents, history } };
}
