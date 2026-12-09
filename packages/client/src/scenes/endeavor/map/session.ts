/**
 * The launch plan as the ordinary host's `SessionConfig`.
 *
 * The package builds everything the rules need (the campaign input, both seats, the modes and the seed); this file only
 * adds what the client's host wants beside it: the scenario id and difficulty the scenario builder reads, and the two
 * seats as `CorePlayer`s. `campaign` is attached verbatim, so the saved game and its replay carry the run and DZ without
 * consulting the live run (`session-core.ts`'s `scenarioFor`).
 */
import type { CorePlayer } from "@mc/cards";
import type { EndeavorLaunchPlan } from "@mc/endeavor";
import type { SessionConfig } from "../../../engine/host.js";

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
  };
}
