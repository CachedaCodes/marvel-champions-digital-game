/**
 * The launch plan as the ordinary host's `SessionConfig`.
 *
 * The package builds everything the rules need (the campaign input, both seats, the modes and the seed); this file only
 * adds what the client's host wants beside it: the scenario id and difficulty the scenario builder reads, and the two
 * seats as `CorePlayer`s. `campaign` is attached verbatim, so the saved game and its replay carry the run and DZ without
 * consulting the live run (`session-core.ts`'s `scenarioFor`).
 *
 * The Life Model Decoy (ticket 26) rides the same way, as a synthesized pack: the card record Endeavor owns
 * (`@mc/endeavor`'s `data/lmd.ts`) plus the scripting `@mc/cards` owns, attached here — and only here — when
 * a seat carries the copy `launchEncounter` granted it. A campaign config keeps the packs it is handed
 * through both hosts (`withLoadedPacks`) and across resume (the packs ride the stored config), so the
 * synthetic card needs no loader validation and enters no ordinary game's pool, deps or registry: a game
 * without an LMD seat carries no pack at all, exactly as before.
 */
import { ENDEAVOR_LMD_ABILITIES, type CorePlayer } from "@mc/cards";
import { ENDEAVOR_LMD_CARD, ENDEAVOR_LMD_CARD_ID, ENDEAVOR_MODE_VERSION, type EndeavorLaunchPlan } from "@mc/endeavor";
import type { SessionConfig } from "../../../engine/host.js";
import type { PackRuntime } from "../../../packs/pack-runtime.js";

/** The synthesized pack carrying the one synthetic card: plain data, structured-cloneable to the worker. */
const endeavorLmdPack: PackRuntime = {
  id: "endeavor-lmd",
  version: ENDEAVOR_MODE_VERSION,
  name: "Endeavor Life Model Decoy",
  requires: [],
  cards: [ENDEAVOR_LMD_CARD],
  abilities: ENDEAVOR_LMD_ABILITIES,
  decks: [],
};

/** Whether any seat of this launch was granted the Life Model Decoy copy (in its deck, as `seatOf` grants it). */
const carriesLmd = (plan: EndeavorLaunchPlan): boolean =>
  plan.seats.some((seat) => seat.deck.some((cardId) => String(cardId) === String(ENDEAVOR_LMD_CARD_ID)));

export function sessionConfigOf(plan: EndeavorLaunchPlan): SessionConfig {
  const players: readonly CorePlayer[] = plan.campaign.seats.map((seat) => ({
    identityCardId: seat.identityCardId,
    deck: seat.deck,
    aspects: seat.aspects,
  }));
  return {
    scenarioId: plan.scenarioId,
    difficulty: plan.gameDifficulty,
    ...(plan.modes ? { modes: plan.modes } : {}),
    ...(plan.difficultySets ? { difficultySets: plan.difficultySets } : {}),
    players,
    seed: plan.seed,
    ...(plan.modularSetIds.length > 0 ? { modularSetIds: plan.modularSetIds } : {}),
    campaign: plan.campaign,
    ...(carriesLmd(plan) ? { packs: [endeavorLmdPack] } : {}),
  };
}
