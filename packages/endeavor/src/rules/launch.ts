/**
 * The seam out: turning a run plus a chosen Drop Zone into one ordinary game.
 *
 * The game is not a new engine feature. It is the `SessionConfig` every other screen starts, with a `CampaignGameInput`
 * attached (`docs/endeavor-mode-design.md` §5.2). Endeavor supplies the campaign context (which run and DZ the game
 * belongs to), both Agents' run-owned decks, the DZ's difficulty and modular sets, and a deterministic seed drawn from
 * the run's own stream. From then on the game is on the ordinary table, saved by the ordinary host and replayed from
 * its own baseline.
 *
 * **Why the seats need grants.** An Endeavor deck may hold several Aspects, but the engine's deck rule allows exactly
 * one. Every deck card whose Aspect is neither Basic nor the seat's chosen Aspect is therefore declared a
 * `CampaignGrant` with `deckSize: "counted"`: the engine waives the Aspect restriction for those copies while still
 * counting them toward 40–50 (ticket 02's recorded seam). Identity-set cards need no grant — the engine already exempts
 * the chosen identity's own cards — and a permanent later added to the deck (SHIELD Tech, ticket 07) will be granted
 * without a size rule. The Life Model Decoy copy is the same shape again (ticket 26): a launch-only grant off derived
 * Clearance access, in the seat's deck and grants but never in the stored run deck. An equipped Mastery Card
 * (ticket 23) is a campaign grant the same way, counted: campaign-specific to the GMW Market set, it is legal in
 * the seat only granted, and it counts toward 40–50 by its grant.
 *
 * Everything here is pure: the seed draw happens in `launchEncounter`, which returns the run with its stream advanced
 * and the draw logged, and the caller persists it. `launchCheck` draws nothing, so a screen may ask "could this launch?"
 * as often as it likes.
 */
import {
  PLAYABLE_CARDS,
  campaignId,
  encounterSetId,
  type AnyCard,
  type CardId,
  type CoreAspect,
  type DeckContents,
  type DifficultySetChoice,
  type PlayModes,
} from "@mc/content";
import { nextUint32, validateDeck, type CampaignGameInput, type CampaignSeatInput, type CardPool } from "@mc/engine";
import type { LmdAccess } from "../data/clearance.js";
import { ENDEAVOR_LMD_ADVANCED_FACE, ENDEAVOR_LMD_CARD, ENDEAVOR_LMD_CARD_ID } from "../data/lmd.js";
import {
  ENCOUNTER_MODULAR_SETS,
  dropZoneOf,
  type DropZoneRecord,
  type EndeavorDifficulty,
  type RealityNumber,
} from "../data/realities.js";
import {
  ENDEAVOR_MODE_VERSION,
  seatIndexOf,
  type EndeavorAgent,
  type EndeavorAttempt,
  type EndeavorRun,
} from "../run/types.js";
import { masteryCardOf } from "../data/mastery.js";
import { settledEvents, withEvent } from "./events.js";
import { loadoutOf } from "./mastery.js";
import type { EndeavorProblem, LaunchProblemCode } from "./problems.js";
import { withRoll } from "./rolls.js";
import { lmdAccessOf } from "./clearance.js";
import { deckOf, validateRunDeck } from "./deck.js";
import { heroNameOf, playableHeroesOf, realityOpenFor } from "./influence.js";

/** The mode's campaign id: the run is a campaign of its own, not one of the eleven printed boxes. */
export const ENDEAVOR_CAMPAIGN_ID = campaignId("endeavor");

/** What a player picked on the Reality map. */
export interface EndeavorLaunchChoice {
  readonly reality: number;
  readonly dz: number;
  readonly scenarioId: string;
  /**
   * The modular sets in play. A first play sends exactly the scenario's printed required/recommended sets; a repeat play
   * (the Drop Zone already cleared) sends the one or two the player chose among them (printed p. 6).
   */
  readonly modularSetIds: readonly string[];
  /**
   * The sets whose Endeavor rewards count: at most two, and a subset of `modularSetIds`. The screen defaults this to the
   * two highest tiers; the player may pick another pair where the encounter brings more. The settlement pays exactly this
   * list, never a re-ranking of it.
   */
  readonly rewardModularSetIds: readonly string[];
  /**
   * The hero each Agent commands, in seat order (ticket 14). Only a hero recruited in the DZ's Reality may be seated
   * (printed p. 8); null is refused as `hero_not_seated`. Omitted means `defaultHeroesOf`, the same answer the dialog
   * starts with, so a caller that does not choose heroes cannot disagree with the screen.
   */
  readonly heroCardIds?: readonly [CardId | null, CardId | null];
}

/**
 * One Agent as it would be deployed with a chosen hero: the same owned Assets, that hero's identity set. The deck is
 * rebuilt because the identity set is derived, never stored; nothing else about the Agent moves (ticket 14). The
 * Agent's Mastery loadout rides along whatever the hero or Reality (ticket 23): the caller derives it from the
 * run's history and names it here — required, so a deployed deck can never silently drop it — and the rebuild —
 * signature plus Assets plus loadout, never the stored deck — counts each equipped card exactly once however the
 * stored cache already reads.
 */
export function deployedAgentOf(
  agent: EndeavorAgent,
  heroCardId: CardId,
  masteryCardIds: readonly CardId[],
  pool: CardPool = PLAYABLE_CARDS,
): EndeavorAgent {
  const deployed: EndeavorAgent = { ...agent, identityCardId: heroCardId };
  return { ...deployed, deck: deckOf(deployed, masteryCardIds, pool) };
}

/** One Agent as a campaign seat: identity, expanded deck, and the off-Aspect copies the engine must grant. */
export type EndeavorSeat = CampaignSeatInput;

/** How the printed difficulty becomes the game's own modes and difficulty sets. */
export interface EndeavorGameDifficulty {
  readonly difficulty: "standard" | "expert";
  readonly modes: PlayModes;
  readonly difficultySets?: DifficultySetChoice;
}

/** Everything the client needs to start the ordinary game and to attribute its result later. */
export interface EndeavorLaunchPlan {
  readonly nodeId: string;
  readonly reality: number;
  readonly dz: number;
  readonly attempt: number;
  readonly scenarioId: string;
  readonly gameDifficulty: "standard" | "expert";
  readonly difficulty: EndeavorDifficulty;
  readonly difficultySets?: DifficultySetChoice;
  readonly modes: PlayModes;
  readonly modularSetIds: readonly string[];
  readonly rewardModularSetIds: readonly string[];
  readonly seed: number;
  readonly seats: readonly [EndeavorSeat, EndeavorSeat];
  readonly campaign: CampaignGameInput;
}

export type LaunchCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<LaunchProblemCode>[] };

export type LaunchOutcome =
  | { readonly ok: true; readonly run: EndeavorRun; readonly plan: EndeavorLaunchPlan }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<LaunchProblemCode>[] };

const refuse = (code: LaunchProblemCode, message: string): LaunchCheck => ({
  ok: false,
  problems: [{ code, message }],
});

/**
 * The campaign input's node id, the key a finished game carries back: `<run id>/R-01/DZ-2/3`.
 *
 * The run id is part of it because a player may hold several runs: `R-01/DZ-1/1` alone would name one attempt in every
 * run, and Game over could not tell which run a finished game belongs to. The rest keeps the design document's printed
 * shape (`<reality>/<dz>/<attempt>`).
 */
export function nodeIdOf(runId: string, reality: number, dz: number, attempt: number): string {
  return `${runId}/R-${String(reality).padStart(2, "0")}/DZ-${dz}/${attempt}`;
}

/** How many attempts at this Reality × DZ the run has already launched. */
export function attemptNumberOf(run: EndeavorRun, reality: number, dz: number): number {
  return (
    run.history.filter(
      (event) =>
        event.kind === "launch" &&
        "reality" in event.detail &&
        "dz" in event.detail &&
        event.detail.reality === reality &&
        event.detail.dz === dz,
    ).length + 1
  );
}

/**
 * Whether the run has already cleared this Reality × DZ, making the next Attempt a **repeat play** (printed p. 6: "After
 * successfully completing the encounter, you may use your choice of modular sets on repeated plays, up to 2 sets max").
 *
 * Only a **settled win** makes a repeat, and only one that still stands: `settledEvents` drops settlements an undo names,
 * and a loss never counts. Farming a cleared Drop Zone is allowed — the manual lets it be replayed and paid — so this is a
 * description of the record, not a guard.
 */
export function isRepeatPlay(run: EndeavorRun, reality: number, dz: number): boolean {
  return settledEvents(run).some(
    (event) => event.detail.outcome === "win" && event.detail.reality === reality && event.detail.dz === dz,
  );
}

/**
 * The printed difficulty as the game plays it. `Standard II`/`Expert II` are The Hood's alternative Standard/Expert
 * sets; Heroic I–III are the rulebook's "Heroic Mode (using Expert II)" — expert mode with both alternative sets plus
 * the engine's heroic level, though the mode's own Heroic difference (only the first player takes the extra cards) is
 * still the open question recorded in the design document §10. Reality 01's first three DZs are all Standard, so the
 * slice never reaches a Heroic row.
 */
export function gameDifficultyOf(difficulty: EndeavorDifficulty): EndeavorGameDifficulty {
  // The content substitutes an alternative difficulty set only where the scenario requires one, so a scenario with no
  // Standard set (The Wrecking Crew's Breakout) keeps none even on a Standard II row: the insert's own semantics.
  switch (difficulty) {
    case "standard":
      return { difficulty: "standard", modes: {} };
    case "standard-ii":
      return { difficulty: "standard", modes: {}, difficultySets: { standard: encounterSetId("standard_ii") } };
    case "expert":
      return { difficulty: "expert", modes: { expert: true } };
    case "expert-ii":
      return {
        difficulty: "expert",
        modes: { expert: true },
        difficultySets: { standard: encounterSetId("standard_ii"), expert: encounterSetId("expert_ii") },
      };
    case "heroic-i":
      return {
        difficulty: "expert",
        modes: { expert: true, heroic: 1 },
        difficultySets: { standard: encounterSetId("standard_ii"), expert: encounterSetId("expert_ii") },
      };
    case "heroic-ii":
      return {
        difficulty: "expert",
        modes: { expert: true, heroic: 2 },
        difficultySets: { standard: encounterSetId("standard_ii"), expert: encounterSetId("expert_ii") },
      };
    case "heroic-iii":
      return {
        difficulty: "expert",
        modes: { expert: true, heroic: 3 },
        difficultySets: { standard: encounterSetId("standard_ii"), expert: encounterSetId("expert_ii") },
      };
  }
}

/** A card pool indexed by id, built once per call. */
function cardIndex(pool: CardPool): ReadonlyMap<string, AnyCard> {
  return new Map((Array.isArray(pool) ? pool : Object.values(pool)).map((card) => [String(card.id), card]));
}

const poolsWithLmd = new WeakMap<object, CardPool>();

/**
 * `pool` with the synthetic Life Model Decoy card added, unless it already carries that id. The card is
 * Endeavor's own data (ticket 26), absent from every ordinary pool, so a seat that grants it can only be
 * judged against a pool holding it — exactly the pool the client folds into the game through its
 * synthesized pack. Augmenting here, rather than asking every caller to pass an extended pool, keeps
 * `launchCheck`'s default-pool callers (the map screen and its page model) judging the same seat the
 * game will be built from. Cached per pool object: a launch check is a render-time question.
 */
function poolWithLmd(pool: CardPool): CardPool {
  const cached = poolsWithLmd.get(pool);
  if (cached) return cached;
  const cards = Array.isArray(pool) ? pool : Object.values(pool);
  const withLmd: CardPool = cards.some((card) => String(card.id) === String(ENDEAVOR_LMD_CARD_ID))
    ? pool
    : [...cards, ENDEAVOR_LMD_CARD];
  poolsWithLmd.set(pool, withLmd);
  return withLmd;
}

/** The deck as the flat list a campaign seat carries, one entry per copy. */
function expandedDeckOf(agent: EndeavorAgent): readonly CardId[] {
  return agent.deck.cards.flatMap((line) => Array.from({ length: line.quantity }, () => line.cardId));
}

/**
 * The copies the engine must be told are campaign grants: every aspect-classified card of an Aspect other than the
 * seat's chosen one. Basic cards are legal in any deck and the identity's own cards are exempt already, so neither is a
 * grant; an unknown card is left ungranted, which lets the engine report it rather than hiding it.
 */
function grantedCopiesOf(agent: EndeavorAgent, cards: ReadonlyMap<string, AnyCard>): readonly CardId[] {
  const chosen = agent.startingAspect as CoreAspect;
  return expandedDeckOf(agent).filter((cardId) => {
    const card = cards.get(String(cardId));
    if (!card || !("aspect" in card)) return false;
    const aspect = card.aspect;
    if (aspect === "basic" || aspect.startsWith("hero:")) return false;
    return aspect !== chosen;
  });
}

/**
 * One Agent as the campaign seat the engine judges and seats. `lmdAccess` is the Agent's derived Life
 * Model Decoy access (ticket 26): a launch-only grant, so the stored run deck never holds the card —
 * access is derived from Clearance claims, not owned — and the seat alone carries the copy, granted
 * without a size rule (it is permanent). Advanced access names the flip face, exactly as an Enhanced
 * Tech card does. Omitted (the default) composes the seat the run deck alone describes, as every caller
 * that judges a deck rather than launching one (Trade's swap check) needs.
 */
export function seatOf(
  agent: EndeavorAgent,
  pool: CardPool = PLAYABLE_CARDS,
  lmdAccess: LmdAccess = "none",
): EndeavorSeat {
  const cards = cardIndex(poolWithLmd(pool));
  // The held SHIELD Tech card is granted rather than counted: it is permanent, so the 40–50 range ignores it (RRG v1.8
  // p. 49) and its campaign-only set would otherwise make the seat illegal. An Enhanced one also names its face, which
  // the engine turns the granted copy over to at setup.
  const tech = agent.shieldTech;
  const techCard = tech ? cards.get(String(tech.cardId)) : undefined;
  const aspectGrants = grantedCopiesOf(agent, cards);
  const lmd = lmdAccess === "none" ? null : ENDEAVOR_LMD_CARD_ID;
  // The equipped Mastery Cards are campaign grants too (ticket 23): campaign-specific to the GMW Market set, so the
  // engine admits a copy only where the campaign granted it — and counted toward 40–50 where its grant says so,
  // which is how the mode means them (owner, 2026-12-13). Recognized in the deck by the pool's own identification.
  const masteryCopies = expandedDeckOf(agent).filter((cardId) => masteryCardOf(cardId, pool) !== undefined);
  const countedGrants = [...aspectGrants, ...masteryCopies];
  const granted = [...countedGrants, ...(tech ? [tech.cardId] : []), ...(lmd ? [lmd] : [])];
  const grantFaces = [
    ...(tech?.enhanced && techCard && "flipSide" in techCard && techCard.flipSide
      ? [{ cardId: tech.cardId, face: techCard.flipSide.name }]
      : []),
    ...(lmdAccess === "advanced" ? [{ cardId: ENDEAVOR_LMD_CARD_ID, face: ENDEAVOR_LMD_ADVANCED_FACE }] : []),
  ];
  return {
    seatNumber: agent.id === "A1" ? 1 : 2,
    identityCardId: agent.identityCardId,
    deck: [...expandedDeckOf(agent), ...(lmd ? [lmd] : [])],
    // Exactly the chosen Aspect, never the unlocked list: the engine allows one chosen Aspect and every other
    // unlocked Aspect's cards arrive as grants above.
    aspects: [agent.startingAspect as CoreAspect],
    grantedCardIds: granted,
    ...(countedGrants.length > 0
      ? { grantDeckSizes: countedGrants.map((cardId) => ({ cardId, deckSize: "counted" as const })) }
      : {}),
    ...(grantFaces.length > 0 ? { grantFaces } : {}),
  };
}

/** The seat's flat deck aggregated back to the `DeckContents` the engine's validator judges: the seat, grants
 * included, is what the game will be built from, so it — not the stored run deck a launch-only grant (the
 * Life Model Decoy, ticket 26) never enters — is the deck this second opinion must judge. */
function deckContentsOfSeat(seat: EndeavorSeat): DeckContents {
  const lines = new Map<string, DeckContents["cards"][number]>();
  for (const cardId of seat.deck) {
    const key = String(cardId);
    const existing = lines.get(key);
    lines.set(key, { cardId, quantity: (existing?.quantity ?? 0) + 1 });
  }
  return {
    identityCardId: seat.identityCardId,
    aspects: [...seat.aspects],
    cards: [...lines.values()],
  };
}

/** Re-judge a seat with the engine's own validator, grants included: the run module's verdict is the authority, this is
 * the second opinion ticket 02 asked ticket 05 to run. The campaign's own set ids are read off the granted cards exactly
 * as setup does (`campaignDeckContextOf`), so a held SHIELD Tech card's set counts as the campaign's. Exported for Swap
 * Aspects (ticket 24), which judges its hypothetical Agents with this same second opinion. */
export function engineDeckProblems(agent: EndeavorAgent, seat: EndeavorSeat, pool: CardPool): readonly string[] {
  const judgedPool = poolWithLmd(pool);
  const cards = cardIndex(judgedPool);
  const campaignSetIds = new Set<string>();
  for (const cardId of seat.grantedCardIds) {
    const card = cards.get(String(cardId));
    const specificTo = card && "specificTo" in card ? card.specificTo : undefined;
    if (specificTo?.kind === "campaign") campaignSetIds.add(String(specificTo.encounterSetId));
  }
  const verdict = validateDeck(deckContentsOfSeat(seat), judgedPool, {
    campaign: {
      campaignId: ENDEAVOR_CAMPAIGN_ID,
      campaignSetIds: [...campaignSetIds],
      identityCardId: String(seat.identityCardId ?? agent.identityCardId),
      grantedCardIds: seat.grantedCardIds,
      ...(seat.grantDeckSizes ? { grantDeckSizes: seat.grantDeckSizes } : {}),
    },
  });
  return verdict.ok ? [] : verdict.problems.map((problem) => problem.message);
}

/** The log view a game reads: the per-seat XP and unlocked Aspects, plus the run's shared counters. Nothing in this
 * slice's instructions reads them, but they travel with the game so a later settlement never needs the live run. */
function logViewOf(run: EndeavorRun): CampaignGameInput["log"] {
  return {
    shared: {
      seed: { kind: "number", value: run.seed },
    },
    perSeat: run.agents.map((agent) => ({
      seatNumber: agent.id === "A1" ? 1 : 2,
      fields: {
        xp: { kind: "number", value: agent.xp },
        unlockedAspects: { kind: "text", value: agent.unlockedAspects.join(",") },
      },
    })),
  };
}

/** The checks that do not depend on the seed, so a screen can dim Launch with the package's own answer. */
export function launchCheck(
  run: EndeavorRun,
  choice: EndeavorLaunchChoice,
  pool: CardPool = PLAYABLE_CARDS,
): LaunchCheck {
  const row = dropZoneOf(choice.reality, choice.dz);
  if (!row) return refuse("unknown_drop_zone", `Reality ${choice.reality} has no DZ-${choice.dz}.`);
  if (!row.implemented) {
    return refuse(
      "drop_zone_not_implemented",
      `Reality ${String(row.reality).padStart(2, "0")} DZ-${row.dz} is not part of this build.`,
    );
  }
  // A later Reality is closed until the pair moves on together: both Agents must have recruited a hero there (p. 7).
  if (!realityOpenFor(run, row.reality)) {
    return refuse(
      "reality_locked",
      `Reality ${String(row.reality).padStart(2, "0")} is locked: both Agents must recruit a hero there first.`,
    );
  }
  if (!isEncounterOf(row, choice.scenarioId)) {
    return refuse(
      "unknown_encounter",
      `${choice.scenarioId} is not one of Reality ${row.reality} DZ-${row.dz}'s encounters.`,
    );
  }
  const unique = new Set(choice.modularSetIds);
  if (unique.size !== choice.modularSetIds.length) {
    return refuse("modular_mismatch", "A modular set is listed twice.");
  }
  // A repeat play may bring any one or two of the encounter's own printed sets; a first play must send exactly the whole
  // printed list, never a shorter or different one. The client builds both from the same data; this is the seat-level
  // check (printed p. 6: "you may use your choice of modular sets on repeated plays, up to 2 sets max").
  const printed = ENCOUNTER_MODULAR_SETS[choice.scenarioId] ?? [];
  if (isRepeatPlay(run, choice.reality, choice.dz)) {
    if (printed.length > 0 && choice.modularSetIds.length === 0) {
      return refuse(
        "modular_mismatch",
        `A repeat play must bring at least one of ${choice.scenarioId}'s modular sets.`,
      );
    }
    if (choice.modularSetIds.length > 2) {
      return refuse(
        "too_many_modular_sets",
        "A repeat play brings at most two modular sets (the rulebook's 'up to 2 sets max').",
      );
    }
    if (choice.modularSetIds.some((id) => !printed.includes(id))) {
      return refuse(
        "modular_mismatch",
        `A repeat play brings only ${choice.scenarioId}'s printed modular sets: ${printed.join(", ")}.`,
      );
    }
  } else if (choice.modularSetIds.length !== printed.length || printed.some((id) => !unique.has(id))) {
    return refuse(
      "modular_mismatch",
      `${choice.scenarioId} brings ${printed.length === 0 ? "no modular sets" : printed.join(", ")}; the launch sent ${
        choice.modularSetIds.length === 0 ? "none" : choice.modularSetIds.join(", ")
      }.`,
    );
  }
  if (new Set(choice.rewardModularSetIds).size !== choice.rewardModularSetIds.length) {
    return refuse("modular_mismatch", "A reward set is listed twice.");
  }
  if (choice.rewardModularSetIds.some((id) => !unique.has(id))) {
    return refuse("modular_mismatch", "A reward set is not one of the modular sets in play.");
  }
  if (choice.rewardModularSetIds.length > 2) {
    return refuse("too_many_reward_sets", "At most two modular sets pay rewards (the rulebook's 'up to 2 sets max').");
  }
  // A pending Settlement draft must be resolved at its Aftermath first: otherwise the map route could orphan it.
  if (run.pendingSettlement !== null) {
    return refuse(
      "settlement_pending",
      `This run still has ${run.pendingSettlement.attempt.scenarioId} to settle. Open its Aftermath first.`,
    );
  }
  // A settlement owes the Helicarrier a debrief (the shop reset): the map route cannot skip it.
  if (run.debrief !== null) {
    return refuse(
      "debrief_pending",
      run.debrief.outcome === "win"
        ? "This run owes the Helicarrier its debrief: restock the shop before the next Encounter."
        : "This run owes the Helicarrier its debrief: choose whether to restock the shop before the next Encounter.",
    );
  }

  const heroes = requestedHeroesOf(run, choice, row.reality);
  if (heroes[0] !== null && heroes[1] !== null && String(heroes[0]) === String(heroes[1])) {
    return refuse("hero_locked", "Both Agents cannot command the same hero.");
  }
  for (const agent of run.agents) {
    // The hero named for this seat must be one this Agent recruited in the Drop Zone's Reality (printed p. 8).
    const requested = heroes[seatIndexOf(agent.id)];
    const roster = playableHeroesOf(run, agent.id, row.reality);
    const hero = requested === null ? undefined : roster.find((id) => String(id) === String(requested));
    const label = agent.id === "A1" ? "Agent 1" : "Agent 2";
    const realityLabel = `Reality ${String(row.reality).padStart(2, "0")}`;
    if (!hero) {
      return refuse(
        requested === null ? "hero_not_seated" : "hero_locked",
        requested === null
          ? `${label} has no hero recruited in ${realityLabel} to command this Encounter.`
          : `${label} cannot command ${heroNameOf(requested, pool)}: that hero is not one ${label} recruited in ${realityLabel}.`,
      );
    }
    // The seat is judged with the chosen hero's identity set, because that is the deck the game will be deployed with.
    // The Agent's Mastery loadout joins it counted (ticket 23), so the 40–50 range judges the deck as launched.
    const loadout = loadoutOf(run, agent.id);
    const deployed = deployedAgentOf(agent, hero, loadout, pool);
    const atRunLevel = validateRunDeck(deployed, loadout, pool);
    if (!atRunLevel.ok) {
      return {
        ok: false,
        problems: atRunLevel.problems.map((problem) => ({
          code: "deck_illegal",
          message: `${label}: ${problem.message}`,
        })),
      };
    }
    const atSeatLevel = engineDeckProblems(deployed, seatOf(deployed, pool, lmdAccessOf(run, agent.id)), pool);
    if (atSeatLevel.length > 0) {
      return {
        ok: false,
        problems: atSeatLevel.map((message) => ({
          code: "deck_illegal",
          message: `${label}: ${message}`,
        })),
      };
    }
  }
  return { ok: true };
}

/** Whether a scenario is one the printed row offers (its ordinary list or its optional line). */
function isEncounterOf(row: DropZoneRecord, scenarioId: string): boolean {
  return row.scenarioIds.includes(scenarioId) || row.optionalScenarioIds.includes(scenarioId);
}

/** The hero each Agent last commanded at a Reality, read from the launch record that deployed it. */
function lastDeployedHeroesOf(run: EndeavorRun, reality: number): readonly [CardId | null, CardId | null] {
  const launches = run.history.filter(
    (event) => event.kind === "launch" && "reality" in event.detail && event.detail.reality === reality,
  );
  const last = launches.at(-1);
  if (!last || !("heroCardIds" in last.detail)) return [null, null];
  return [last.detail.heroCardIds[0] ?? null, last.detail.heroCardIds[1] ?? null];
}

/**
 * The hero each Agent deploys at a Reality when the caller names none: the last hero that Agent commanded here, else its
 * current identity when it was recruited here, else the first hero it recruited here (ticket 14). Null when it has none,
 * which `launchCheck` refuses as `hero_not_seated`.
 */
export function defaultHeroesOf(run: EndeavorRun, reality: number): readonly [CardId | null, CardId | null] {
  const remembered = lastDeployedHeroesOf(run, reality);
  const chosen = (agent: EndeavorAgent): CardId | null => {
    const roster = playableHeroesOf(run, agent.id, reality as RealityNumber);
    const last = remembered[seatIndexOf(agent.id)];
    if (last !== null && roster.some((hero) => String(hero) === String(last))) return last;
    if (roster.some((hero) => String(hero) === String(agent.identityCardId))) return agent.identityCardId;
    return roster[0] ?? null;
  };
  return [chosen(run.agents[0]), chosen(run.agents[1])];
}

/** The heroes the choice deploys: its own names, or the Reality's default when the caller named none. */
function requestedHeroesOf(
  run: EndeavorRun,
  choice: EndeavorLaunchChoice,
  reality: number,
): readonly [CardId | null, CardId | null] {
  return choice.heroCardIds ?? defaultHeroesOf(run, reality);
}

/**
 * Launch the chosen Encounter: draw the attempt's seed from the run's stream, record the draw and the decision, and
 * return the run as it must be stored plus the ordinary game's configuration. A refused launch writes nothing.
 */
export function launchEncounter(
  run: EndeavorRun,
  choice: EndeavorLaunchChoice,
  at: string,
  pool: CardPool = PLAYABLE_CARDS,
): LaunchOutcome {
  const checked = launchCheck(run, choice, pool);
  if (!checked.ok) return checked;

  const row = dropZoneOf(choice.reality, choice.dz);
  if (!row) throw new Error("unreachable: a checked launch has a printed row");
  const attempt = attemptNumberOf(run, row.reality, row.dz);
  const nodeId = nodeIdOf(run.id, row.reality, row.dz, attempt);
  // The hero each Agent named commands this Encounter: the same owned Assets, that hero's identity set (ticket 14).
  const [firstHero, secondHero] = requestedHeroesOf(run, choice, row.reality);
  if (firstHero === null || secondHero === null) {
    throw new Error("unreachable: a checked launch deploys a hero for both Agents");
  }
  const heroes = [firstHero, secondHero] as const;
  const deployedAgents = [
    deployedAgentOf(run.agents[0], heroes[0], loadoutOf(run, "A1"), pool),
    deployedAgentOf(run.agents[1], heroes[1], loadoutOf(run, "A2"), pool),
  ] as const;
  const [seed, rng] = nextUint32(run.shared.rng);
  // Each seat carries its Agent's Life Model Decoy copy when Clearance rank 05 was reached (advanced on a
  // second arrival): a launch-only grant off the derived access, never a stored deck line (ticket 26).
  const seats = [
    seatOf(deployedAgents[0], pool, lmdAccessOf(run, "A1")),
    seatOf(deployedAgents[1], pool, lmdAccessOf(run, "A2")),
  ] as const;
  const game = gameDifficultyOf(row.difficulty);
  const modes: PlayModes = { ...game.modes, campaign: { campaignId: ENDEAVOR_CAMPAIGN_ID } };

  const attemptRecord: EndeavorAttempt = {
    nodeId,
    reality: row.reality,
    dz: row.dz,
    attempt,
    scenarioId: choice.scenarioId,
    difficulty: row.difficulty,
    modularSetIds: [...choice.modularSetIds],
    rewardModularSetIds: [...choice.rewardModularSetIds],
    seed,
    launchedAt: at,
  };

  const campaign: CampaignGameInput = {
    campaignId: ENDEAVOR_CAMPAIGN_ID,
    nodeId,
    definitionVersion: ENDEAVOR_MODE_VERSION,
    modes,
    log: logViewOf({ ...run, agents: deployedAgents }),
    // No in-game campaign instruction in this slice: the SHIELD Tech grant arrives with ticket 07's loss handling.
    instructions: [],
    removedFromCampaign: [],
    seats,
    seed,
  };

  const plan: EndeavorLaunchPlan = {
    nodeId,
    reality: row.reality,
    dz: row.dz,
    attempt,
    scenarioId: choice.scenarioId,
    gameDifficulty: game.difficulty,
    difficulty: row.difficulty,
    ...(game.difficultySets ? { difficultySets: game.difficultySets } : {}),
    modes,
    modularSetIds: attemptRecord.modularSetIds,
    rewardModularSetIds: attemptRecord.rewardModularSetIds,
    seed,
    seats,
    campaign,
  };

  const next: EndeavorRun = {
    ...run,
    // The launch seats the named heroes, so the run's active identity and deck are the ones the game just played.
    agents: deployedAgents,
    shared: {
      ...run.shared,
      rng,
      rolls: withRoll(run.shared.rolls, {
        purpose: `launch:seed:${nodeId}`,
        value: seed,
        result: `Encounter seed ${seed} for ${choice.scenarioId}`,
      }),
    },
    history: withEvent(run.history, {
      at,
      kind: "launch",
      agent: "shared",
      result: `Launched ${choice.scenarioId} at ${nodeId} (${heroNameOf(heroes[0], pool)} & ${heroNameOf(heroes[1], pool)}).`,
      detail: {
        nodeId,
        reality: row.reality,
        dz: row.dz,
        attempt,
        scenarioId: choice.scenarioId,
        modularSetIds: attemptRecord.modularSetIds,
        rewardModularSetIds: attemptRecord.rewardModularSetIds,
        heroCardIds: [heroes[0], heroes[1]],
        seed,
      },
    }),
    activeAttempt: attemptRecord,
  };

  return { ok: true, run: next, plan };
}

/** The run whose launched Encounter a finished game names, from the campaigns the caller holds. Ticket 06 uses this to
 * route a game-over back to the right Aftermath. */
export function runForNode(runs: readonly EndeavorRun[], nodeId: string): EndeavorRun | null {
  return runs.find((run) => run.activeAttempt?.nodeId === nodeId) ?? null;
}
