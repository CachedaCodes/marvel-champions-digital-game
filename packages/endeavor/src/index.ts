/**
 * `@mc/endeavor` — the Endeavor campaign mode: run state, mode data and rules.
 *
 * It depends on `@mc/engine` and `@mc/content` and imports nothing from the client, so a run can be created, judged
 * and settled without a browser. The client is its only application consumer.
 */
export {
  HERO_TIERS,
  heroTierOf,
  tierCHeroesOf,
  type HeroTier,
  type HeroTierEntry,
  type HeroTierSource,
} from "./data/heroTiers.js";
export { STARTER_DECKS, starterDeckFor } from "./data/starterDecks.js";
export { STARTING_ASPECTS, starterPackageOf, type StartingAspect } from "./data/starterPackages.js";
export { startingDeckFor, type StartingDeckRequest, type StartingDeckResult } from "./rules/startingDeck.js";
export { MemoryEndeavorStorage } from "./run/memoryStorage.js";
export {
  sameToken,
  summaryOf,
  type EndeavorCreateOutcome,
  type EndeavorPutOutcome,
  type EndeavorStorage,
  type EndeavorSummary,
  type EndeavorToken,
} from "./run/storage.js";
export { randomToken } from "./run/tokens.js";
export { runNameOf, suitUp, type SuitUpChoice, type SuitUpRequest, type SuitUpResult } from "./run/suitUp.js";
export {
  ENDEAVOR_MODE_VERSION,
  ENDEAVOR_RECORD_SCHEMA,
  type AgentId,
  type EndeavorAgent,
  type EndeavorRun,
  type OwnedAsset,
} from "./run/types.js";
