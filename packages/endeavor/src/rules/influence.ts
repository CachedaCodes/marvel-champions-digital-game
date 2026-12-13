/**
 * The H.E.R.O. document: the influence checkboxes a victory fills, the reveal (or Loot Drop) each award earns, and the
 * recruit that moves a hero into the next tier's cell.
 *
 * Everything here is a pure function of `(run, decision, the caller's timestamp)`: no clock, no storage, no game state.
 * The caller saves the run it returns. The two printed pages this implements are the H.E.R.O. document (rulebook v2.2,
 * printed pp. 7 and 9A–9B) and the Agent #1 Log Sheet (p. 9A); the plan in ticket 08 records each question with its page.
 *
 * The checkboxes are **derived from the win log**, never stored: `settledEvents` already drops an undone settlement, so
 * undoing a win unmarks its slot by construction and no cleared flag can double count. The only stored parts of the
 * document are the cells' recruits.
 */
import { PLAYABLE_CARDS, type CardId } from "@mc/content";
import type { CardPool } from "@mc/engine";
import { heroDecksByTier } from "../data/heroTiers.js";
import {
  IMPLEMENTED_REALITIES,
  INFLUENCE_LOOT_TIER,
  dropZoneOf,
  influenceTierOf,
  isImplementedTier,
  nextInfluenceCellOf,
  nextInfluenceTierOf,
  slotsMatchingDz,
  type DropZoneNumber,
  type InfluenceTier,
  type LootTier,
  type RealityNumber,
} from "../data/realities.js";
import type {
  AgentId,
  Candidate,
  EndeavorAgent,
  EndeavorRun,
  HeroDocument,
  InfluenceAward,
  InfluenceChoice,
  InfluenceDeck,
  SettlementDetail,
} from "../run/types.js";
import type { RngState } from "@mc/engine";
import type { Roll } from "../run/types.js";
import { withAchievementPayments } from "./achievements.js";
import { settledEvents, withEvent } from "./events.js";
import type { EndeavorProblem, InfluenceProblemCode } from "./problems.js";
import { drawPosition, withRoll } from "./rolls.js";

/** The four tiers, in the document's printed column order. */
export const INFLUENCE_TIERS: readonly InfluenceTier[] = ["C", "B", "A", "S"];

/** The six Realities, in the map's printed order. */
export const REALITY_NUMBERS: readonly RealityNumber[] = [1, 2, 3, 4, 5, 6];

/** An Agent's H.E.R.O. document with all 24 cells empty (Suit-Up then writes the starting heroes into R-01/C). */
export function emptyHeroDocument(): HeroDocument {
  const document: Record<string, Record<InfluenceTier, { recruit: CardId | null }>> = {};
  for (const reality of REALITY_NUMBERS) {
    document[String(reality)] = {
      C: { recruit: null },
      B: { recruit: null },
      A: { recruit: null },
      S: { recruit: null },
    };
  }
  return document as unknown as HeroDocument;
}

/** The run with one Agent's document replaced (the Agent is always seated, so a miss is a bug, not a refusal). */
function withAgentDocument(run: EndeavorRun, agent: AgentId, heroDocument: HeroDocument): EndeavorRun {
  const agents = run.agents.map((agent_) => (agent_.id === agent ? { ...agent_, heroDocument } : agent_)) as [
    EndeavorAgent,
    EndeavorAgent,
  ];
  return { ...run, agents };
}

/** The cell at one Reality × tier, or null for a pair no document has (the typed record makes this a bug). */
export function heroCellOf(run: EndeavorRun, agent: AgentId, reality: RealityNumber, tier: InfluenceTier) {
  const seated = run.agents.find((candidate) => candidate.id === agent);
  return seated?.heroDocument[reality]?.[tier] ?? null;
}

/** The document with one cell's recruit written (`null` clears it). */
function withRecruit(
  document: HeroDocument,
  reality: RealityNumber,
  tier: InfluenceTier,
  recruit: CardId | null,
): HeroDocument {
  return {
    ...document,
    [reality]: { ...document[reality], [tier]: { recruit } },
  };
}

/** A hero's printed name, from whichever shape of pool the caller holds. */
export function heroNameOf(identityCardId: CardId, pool: CardPool = PLAYABLE_CARDS): string {
  const identity = (Array.isArray(pool) ? pool : Object.values(pool)).find(
    (card) => String(card.id) === String(identityCardId) && card.type === "hero_identity",
  );
  return identity?.name ?? String(identityCardId);
}

/** One slot's place in an Agent's H.E.R.O. document. */
export interface InfluenceSlotRef {
  readonly reality: RealityNumber;
  readonly tier: InfluenceTier;
  readonly slot: 1 | 2 | 3;
}

/** The mutable three-checkbox state one replay fills. */
type SlotState = Record<InfluenceTier, [boolean, boolean, boolean]>;

const emptySlots = (): SlotState => ({
  C: [false, false, false],
  B: [false, false, false],
  A: [false, false, false],
  S: [false, false, false],
});

/**
 * Fills the one checkbox a victory marks: the DZ's own slot when it is still empty, else the shared middle slot that
 * accepts either DZ (`DZ 4/5`, `DZ 9/10`). A win with no matching unchecked slot is a farming run and marks nothing.
 * Returns the slot it filled, or null.
 */
function markWin(slots: SlotState, reality: RealityNumber, dz: DropZoneNumber): InfluenceSlotRef | null {
  const tier = influenceTierOf(dz);
  for (const slot of slotsMatchingDz(tier, dz)) {
    const index = slot.slot - 1;
    if (!slots[tier][index]) {
      slots[tier][index] = true;
      return { reality, tier, slot: slot.slot };
    }
  }
  return null;
}

/** Replays the run's standing victories into a per-tier checkbox state, for one Reality. */
function replayWins(run: EndeavorRun, reality: RealityNumber): SlotState {
  const slots = emptySlots();
  for (const event of settledEvents(run)) {
    const detail: SettlementDetail = event.detail;
    if (detail.outcome !== "win" || detail.reality !== reality) continue;
    markWin(slots, reality, detail.dz as DropZoneNumber);
  }
  return slots;
}

/**
 * The three checkboxes of one Reality × tier, in printed order. The same answer serves both Agents: both play the same
 * wins, and the rulebook fills the same box in both documents.
 */
export function markedSlotsOf(run: EndeavorRun, reality: RealityNumber, tier: InfluenceTier): readonly boolean[] {
  return [...replayWins(run, reality)[tier]];
}

/** How many wins a Reality × tier has marked, 0–3. */
export function markedCountOf(run: EndeavorRun, reality: RealityNumber, tier: InfluenceTier): number {
  return markedSlotsOf(run, reality, tier).filter(Boolean).length;
}

/** Whether every checkbox of a Reality × tier is marked: the cell may then be recruited. */
export function cellComplete(run: EndeavorRun, reality: RealityNumber, tier: InfluenceTier): boolean {
  return markedCountOf(run, reality, tier) === 3;
}

/**
 * The slot the next win at this Reality × DZ would fill, or null when it would mark nothing. Idempotent: the draft is
 * computed once, and only the commit's `settle` event makes the mark visible afterwards.
 */
export function slotForWin(
  run: EndeavorRun,
  win: { readonly reality: RealityNumber; readonly dz: DropZoneNumber },
): InfluenceSlotRef | null {
  return markWin(replayWins(run, win.reality), win.reality, win.dz);
}

export type InfluenceOutcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<InfluenceProblemCode>[] };

const refuse = <T>(code: InfluenceProblemCode, message: string): InfluenceOutcome<T> => ({
  ok: false,
  problems: [{ code, message }],
});

/**
 * The heroes an **Influence Deck Reset** must never bring back, as card ids: every hero written in either Agent's
 * H.E.R.O. document (a recruit, which **Hero Lock** binds to its Reality; a starting hero sits in R-01/Tier C) and
 * each Agent's starting identity, plus — for a draw inside a settlement draft — any hero that draft has already
 * revealed and not yet committed to the **Candidate Pool**, whom a reset for the second Agent must not deal again.
 */
export function resetExcludedHeroIdsOf(
  run: EndeavorRun,
  alreadyRevealedHeroIds: readonly CardId[] = [],
): readonly CardId[] {
  const excluded = new Map<string, CardId>();
  const exclude = (identityCardId: CardId): void => {
    excluded.set(String(identityCardId), identityCardId);
  };
  for (const agent of run.agents) {
    exclude(agent.identityCardId);
    for (const reality of REALITY_NUMBERS) {
      for (const tier of INFLUENCE_TIERS) {
        const recruit = agent.heroDocument[reality][tier].recruit;
        if (recruit !== null) exclude(recruit);
      }
    }
  }
  for (const identityCardId of alreadyRevealedHeroIds) exclude(identityCardId);
  return [...excluded.values()];
}

/** Every hero of `tier` a reset could rebuild, given the heroes it must leave out. */
function rebuildableFromExcluded(tier: InfluenceTier, excludedHeroIds: readonly CardId[]): readonly CardId[] {
  const excluded = new Set(excludedHeroIds.map((identityCardId) => String(identityCardId)));
  return heroDecksByTier()[tier].filter((hero) => !excluded.has(String(hero)));
}

/**
 * The heroes one tier's **Influence Deck Reset** would rebuild from this run: every hero of the tier neither
 * recruited in either document nor a starting hero. Unrecruited **Candidates** of the tier are among them (they
 * leave the pool back into the deck when the reset draws); `alreadyRevealedHeroIds` is a settlement draft's own
 * reveals, which the reset must not deal a second time.
 */
export function rebuildableHeroesOf(
  run: EndeavorRun,
  tier: InfluenceTier,
  alreadyRevealedHeroIds: readonly CardId[] = [],
): readonly CardId[] {
  return rebuildableFromExcluded(tier, resetExcludedHeroIdsOf(run, alreadyRevealedHeroIds));
}

/**
 * The award one win earns an Agent: the checkbox it filled, the tier it reveals from, and the choices the rulebook
 * allows. A reveal is offered while the target tier's deck still holds a hero **or** its heroes can be rebuilt by an
 * **Influence Deck Reset** (the reset itself happens later, at draw time inside the settlement draft, so this stays
 * a pure derivation); a reveal is forced while no target-tier candidate exists yet. The Loot Drop alternative needs
 * at least one collected hero influence card of that tier (a candidate in the pool). When neither a reveal nor a
 * Loot Drop is possible the win earns no award at all — the box still marks, and the settlement is never refused
 * for want of a reveal.
 */
export function awardForWin(
  run: EndeavorRun,
  win: { readonly reality: RealityNumber; readonly dz: DropZoneNumber; readonly agent: AgentId },
): InfluenceOutcome<InfluenceAward | null> {
  const slot = slotForWin(run, win);
  if (slot === null) return { ok: true, value: null };
  // Reality 06's Tier S is the campaign's last cell: its win still marks the box, but there is nowhere to reveal a hero,
  // so it earns no award rather than failing the whole settlement.
  const target = nextInfluenceCellOf(win.reality, slot.tier);
  if (target === null) return { ok: true, value: null };
  // A cell this build does not run is the same case one step earlier (Reality 04's Tier A prints only Heroic rows): the
  // box is still marked, but the reveal would land where no run can recruit, and asking its deck could refuse a
  // settlement the run has already won.
  if (!isImplementedTier(target.reality, target.tier)) return { ok: true, value: null };
  const deck = run.shared.influenceDeck.byTier[target.tier];
  const hasCandidate = run.shared.candidates.some((candidate) => candidate.tier === target.tier);
  const canReveal = deck.length > 0 || rebuildableHeroesOf(run, target.tier).length > 0;
  let options: readonly InfluenceChoice[];
  if (canReveal && hasCandidate) options = ["reveal", "loot"];
  else if (canReveal) options = ["reveal"];
  else if (hasCandidate) options = ["loot"];
  else return { ok: true, value: null };
  return {
    ok: true,
    value: {
      agent: win.agent,
      reality: win.reality,
      tier: slot.tier,
      slot: slot.slot,
      options,
      resolution: null,
    },
  };
}

/**
 * The mutable shared state one reveal draws from (the settlement builds its draft around these). `candidates` and
 * `resetExcludedHeroIds` are required on every draw, even one the current deck can answer: whether a deck is empty
 * is only known at draw time, and an **Influence Deck Reset** is only safe with the **Candidate Pool** it must take
 * its tier's candidates back out of and the heroes it must never bring back (`resetExcludedHeroIdsOf` of the run,
 * plus the draft's own reveals, as the settlement supplies them). There is deliberately no default for either — a
 * caller that cannot name them must not be able to draw through an empty deck.
 */
export interface InfluenceDrawState {
  readonly rng: RngState;
  readonly rolls: readonly Roll[];
  readonly influenceDeck: InfluenceDeck;
  readonly candidates: readonly Candidate[];
  readonly resetExcludedHeroIds: readonly CardId[];
}

export interface InfluenceDraw {
  readonly award: InfluenceAward;
  readonly state: InfluenceDrawState;
}

/**
 * Draws a reveal: one weighted draw over the target tier's deck, logged as `influence:reveal:<tier>`, and removes
 * the hero from the deck at once so the second Agent's draw cannot pick it.
 *
 * When the tier's deck is empty at draw time — including emptied mid-settlement by the first Agent's reveal — the
 * tier is first rebuilt by an **Influence Deck Reset**: every hero of the tier neither recruited nor a starting
 * hero (and none the caller excluded: a draft's own reveals) is shuffled back in, pooled candidates of the tier
 * among them, and those candidates leave the pool with the returned state, so the commit adds this draft's reveals
 * to a pool they have already left — exactly once, and `returnUnchosen` can never return them a second time. The
 * shuffle draws from the run's own stream through `drawPosition` and logs one roll per draw as
 * `influence:reset:<tier>` naming the rebuilt size, so stream and log stay in step even for a one-hero rebuild
 * (the trivial last shuffle position still draws, as `rolls.ts` requires of every draw). Other tiers' decks and
 * candidates are untouched. A deck that is empty with nothing rebuildable still refuses here; the settlement
 * turns that into no award for the Agent rather than a refused settlement.
 */
export function drawInfluence(
  state: InfluenceDrawState,
  award: InfluenceAward,
  pool: CardPool = PLAYABLE_CARDS,
): InfluenceOutcome<InfluenceDraw> {
  const target = nextInfluenceCellOf(award.reality, award.tier);
  if (target === null) {
    return refuse("influence_deck_empty", `Reality ${award.reality} has no next cell.`);
  }
  let deck: readonly CardId[] = state.influenceDeck.byTier[target.tier];
  let rng = state.rng;
  let rolls = state.rolls;
  let candidates = state.candidates;
  if (deck.length === 0) {
    const rebuilt = rebuildableFromExcluded(target.tier, state.resetExcludedHeroIds);
    if (rebuilt.length === 0) {
      return refuse(
        "influence_deck_empty",
        `Tier ${target.tier}'s influence deck is empty and no Tier ${target.tier} hero can be rebuilt into it.`,
      );
    }
    const shuffled = [...rebuilt];
    for (let index = shuffled.length - 1; index >= 0; index -= 1) {
      const [swapWith, nextRng] = drawPosition(rng, index + 1);
      rng = nextRng;
      rolls = withRoll(rolls, {
        purpose: `influence:reset:${target.tier}`,
        value: swapWith,
        result: `Tier ${target.tier} influence deck reset: rebuilt ${shuffled.length} hero${shuffled.length === 1 ? "" : "es"}`,
      });
      const held = shuffled[index]!;
      shuffled[index] = shuffled[swapWith]!;
      shuffled[swapWith] = held;
    }
    deck = shuffled;
    candidates = candidates.filter((candidate) => candidate.tier !== target.tier);
  }
  const [position, afterReveal] = drawPosition(rng, deck.length);
  const identityCardId = deck[position]!;
  rolls = withRoll(rolls, {
    purpose: `influence:reveal:${target.tier}`,
    value: position,
    result: `${heroNameOf(identityCardId, pool)} (Tier ${target.tier})`,
  });
  return {
    ok: true,
    value: {
      award: {
        ...award,
        resolution: { kind: "reveal", identityCardId, deckIndex: position },
      },
      state: {
        rng: afterReveal,
        rolls,
        influenceDeck: {
          byTier: {
            ...state.influenceDeck.byTier,
            [target.tier]: deck.filter((_hero, index) => index !== position),
          },
        },
        candidates,
        resetExcludedHeroIds: state.resetExcludedHeroIds,
      },
    },
  };
}

/** The target tier an award reveals from, for the page's wording. */
export const targetTierOf = (award: InfluenceAward): InfluenceTier =>
  nextInfluenceCellOf(award.reality, award.tier)?.tier ?? nextInfluenceTierOf(award.tier);

/** The Loot Drop an award's alternative pays: the completed tier's printed tier (L-2…L-5). */
export const influenceLootTierOf = (award: InfluenceAward): LootTier => INFLUENCE_LOOT_TIER[award.tier];

/**
 * Recruits one candidate into the completed cell's next tier. Refuses unless all three checkboxes of the completed cell
 * are marked, the target cell is empty, the candidate is in the shared pool at the target tier, and the hero is not
 * already locked to a Reality by either Agent's document.
 */
export function recruitHero(
  run: EndeavorRun,
  request: {
    readonly agent: AgentId;
    readonly reality: RealityNumber;
    readonly completedTier: InfluenceTier;
    readonly identityCardId: CardId;
  },
  at: string,
): InfluenceOutcome<EndeavorRun> {
  const { agent, reality, completedTier, identityCardId } = request;
  if (!cellComplete(run, reality, completedTier)) {
    return refuse(
      "influence_slot_not_marked",
      `Reality ${reality} Tier ${completedTier} still has unchecked boxes; a hero can only be recruited into a completed cell.`,
    );
  }
  const target = nextInfluenceCellOf(reality, completedTier);
  const seated = run.agents.find((candidate) => candidate.id === agent);
  if (!seated) throw new Error(`unreachable: ${agent} is not seated in this run`);
  if (target === null || seated.heroDocument[target.reality][target.tier].recruit !== null) {
    return refuse(
      "recruit_cell_occupied",
      target === null
        ? `Tier ${completedTier} of Reality ${reality} has no next cell to recruit into.`
        : `Reality ${target.reality} Tier ${target.tier} already holds a recruit.`,
    );
  }
  const candidate = run.shared.candidates.find(
    (candidate_) => String(candidate_.identityCardId) === String(identityCardId),
  );
  if (!candidate) {
    return refuse("candidate_not_available", `${heroNameOf(identityCardId)} is not in the Candidate Pool.`);
  }
  if (candidate.tier !== target.tier) {
    return refuse(
      "candidate_tier_mismatch",
      `${heroNameOf(identityCardId)} is Tier ${candidate.tier}; this cell recruits a Tier ${target.tier} hero.`,
    );
  }
  if (lockedRealityOf(run, identityCardId) !== null) {
    return refuse(
      "hero_already_recruited",
      `${heroNameOf(identityCardId)} is already locked to a Reality and cannot be recruited again.`,
    );
  }
  const next = withAgentDocument(
    run,
    agent,
    withRecruit(seated.heroDocument, target.reality, target.tier, identityCardId),
  );
  const recruited: EndeavorRun = {
    ...next,
    shared: {
      ...next.shared,
      candidates: next.shared.candidates.filter(
        (candidate_) => String(candidate_.identityCardId) !== String(identityCardId),
      ),
    },
    history: withEvent(run.history, {
      at,
      kind: "recruit",
      agent,
      result: `Recruited ${heroNameOf(identityCardId)} into Reality ${target.reality} Tier ${target.tier}.`,
      detail: {
        reality: target.reality,
        completedTier,
        targetTier: target.tier,
        identityCardId,
      },
    }),
  };
  // A first recruit pays that Agent's Solo Operations Drop at this cause (ticket 21).
  return { ok: true, value: withAchievementPayments(recruited, at) };
}

/**
 * Returns a completed cell's unchosen candidates to their own tier's influence deck. The printed rule returns them after
 * a Recruit; with two Agents and one shared pool, this waits until every Agent whose completed cell is complete has a
 * recruit in the target cell, so finishing Agent 1's recruitment cannot delete Agent 2's options.
 */
export function returnUnchosen(
  run: EndeavorRun,
  reality: RealityNumber,
  completedTier: InfluenceTier,
  at: string,
): EndeavorRun {
  const target = nextInfluenceCellOf(reality, completedTier);
  if (target === null) return run;
  // Both Agents mark the same box, so completeness is the same answer for both; the document decides who recruited.
  const complete = run.agents.filter(() => cellComplete(run, reality, completedTier));
  if (complete.length === 0) return run;
  if (complete.some((agent) => agent.heroDocument[target.reality][target.tier].recruit === null)) return run;

  const returning = run.shared.candidates.filter((candidate) => candidate.tier === target.tier);
  if (returning.length === 0) return run;
  return {
    ...run,
    shared: {
      ...run.shared,
      candidates: run.shared.candidates.filter((candidate) => candidate.tier !== target.tier),
      influenceDeck: {
        byTier: {
          ...run.shared.influenceDeck.byTier,
          [target.tier]: [
            ...run.shared.influenceDeck.byTier[target.tier],
            ...returning.map((candidate) => candidate.identityCardId),
          ],
        },
      },
    },
    history: withEvent(run.history, {
      at,
      kind: "influence-return",
      agent: "shared",
      result: `Returned ${returning.length} unchosen Tier ${target.tier} hero${returning.length === 1 ? "" : "es"} to the influence deck.`,
      detail: {
        tier: target.tier,
        identityCardIds: returning.map((candidate) => candidate.identityCardId),
      },
    }),
  };
}

/** One recruited hero cell an Agent may send **On Leave** (ticket 22): the hero and the cell it was recruited into. */
export interface LeaveEligibleHero {
  readonly identityCardId: CardId;
  readonly reality: RealityNumber;
  readonly tier: InfluenceTier;
}

/**
 * The heroes an Agent may send On Leave: their own **recruited** heroes from any Reality or tier of their document
 * (owner, 2026-12-13 — not only the just-completed Reality's), in document order. A **starting hero** is never
 * eligible: the Reality 01 Tier-C cell has no derived refill path, so emptying it would break the document.
 */
export function eligibleLeaveHeroesOf(run: EndeavorRun, agent: AgentId): readonly LeaveEligibleHero[] {
  const seated = run.agents.find((candidate) => candidate.id === agent);
  if (!seated) return [];
  const eligible: LeaveEligibleHero[] = [];
  for (const reality of REALITY_NUMBERS) {
    for (const tier of INFLUENCE_TIERS) {
      const recruit = seated.heroDocument[reality][tier].recruit;
      if (recruit === null) continue;
      if (reality === 1 && tier === "C") continue;
      if (String(recruit) === String(seated.identityCardId)) continue;
      eligible.push({ identityCardId: recruit, reality, tier });
    }
  }
  return eligible;
}

/** Every hero an Agent has in that Reality's cells: the starting hero and each recruit, tier by tier. */
export function playableHeroesOf(run: EndeavorRun, agent: AgentId, reality: RealityNumber): readonly CardId[] {
  const seated = run.agents.find((candidate) => candidate.id === agent);
  if (!seated) return [];
  return INFLUENCE_TIERS.flatMap((tier) => {
    const recruit = seated.heroDocument[reality][tier].recruit;
    return recruit === null ? [] : [recruit];
  });
}

/**
 * Whether a Reality is open to this run. A Reality the build does not implement is never open. Reality 01 is where the
 * campaign starts. A later Reality opens once **both** Agents have recruited a hero there; the H.E.R.O. document only
 * writes a hero into the next Reality's Tier C after the previous Reality's Tier S is complete, and the rulebook moves the
 * pair on together ("Once both agents are finished with the current reality, they may now move onto the next reality
 * together", printed p. 7).
 */
export function realityOpenFor(run: EndeavorRun, reality: RealityNumber): boolean {
  if (!IMPLEMENTED_REALITIES.includes(reality)) return false;
  if (reality === 1) return true;
  return run.agents.every((agent) => playableHeroesOf(run, agent.id, reality).length > 0);
}

/**
 * Whether this run may play a Reality × DZ: the build implements the row **and** its Reality is open to the run. The map
 * tile and the screen's open action read this one rule; `launchCheck` splits it in two only to say which of the two failed.
 */
export function dropZonePlayableFor(run: EndeavorRun, reality: RealityNumber, dz: number): boolean {
  const row = dropZoneOf(reality, dz);
  return row !== undefined && row.implemented && realityOpenFor(run, reality);
}

/** The Reality a hero is locked to, or null when neither Agent has recruited it. */
export function lockedRealityOf(run: EndeavorRun, identityCardId: CardId): RealityNumber | null {
  for (const agent of run.agents) {
    for (const reality of REALITY_NUMBERS) {
      const recruits = INFLUENCE_TIERS.map((tier) => agent.heroDocument[reality][tier].recruit);
      if (recruits.some((recruit) => recruit !== null && String(recruit) === String(identityCardId))) return reality;
    }
  }
  return null;
}

/** Where the campaign stands for an Agent, derived from the documents and the win log. */
export interface InfluenceProgress {
  readonly reality: RealityNumber;
  readonly tier: InfluenceTier;
  readonly step: "play" | "recruit" | "complete";
}

/**
 * The first cell the Agent still owes: a tier whose boxes are not full ("play"), a completed tier whose next cell is
 * still empty ("recruit"), or `complete` once every cell this build implements is filled and recruited. Tiers and
 * Realities the build cannot play are skipped, so a run that finishes the last implemented row is complete rather than
 * pointed at a map with nothing to play, and no recruit is asked into a cell the build never runs (Reality 04's Tier A).
 */
export function progressOf(run: EndeavorRun, agent: AgentId): InfluenceProgress {
  const seated = run.agents.find((candidate) => candidate.id === agent);
  for (const reality of IMPLEMENTED_REALITIES) {
    for (const tier of INFLUENCE_TIERS) {
      if (!isImplementedTier(reality, tier)) continue;
      if (!cellComplete(run, reality, tier)) return { reality, tier, step: "play" };
      const target = nextInfluenceCellOf(reality, tier);
      if (target === null) continue;
      if (!isImplementedTier(target.reality, target.tier)) continue;
      if (seated && seated.heroDocument[target.reality][target.tier].recruit === null) {
        return { reality, tier, step: "recruit" };
      }
    }
  }
  // The build's last playable cell: the last implemented Reality's last implemented tier.
  const lastReality = IMPLEMENTED_REALITIES.at(-1) ?? 1;
  const lastTier = [...INFLUENCE_TIERS].reverse().find((tier) => isImplementedTier(lastReality, tier)) ?? "S";
  return { reality: lastReality, tier: lastTier, step: "complete" };
}

/** A candidate's provenance, worded for a page: the Reality, tier and checkbox where it was revealed. */
export const candidateLabelOf = (candidate: Candidate): string =>
  `Reality ${String(candidate.source.reality).padStart(2, "0")} · Tier ${candidate.source.tier} · box ${candidate.source.slot}`;
