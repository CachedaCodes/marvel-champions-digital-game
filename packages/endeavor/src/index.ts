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
export {
  ASSET_POOL_ENTRIES,
  CARD_TIERS,
  POOL_ASPECTS,
  POOL_LISTED_COPIES,
  POOL_PRINTED_COPIES,
  POOL_PRINTED_TOTALS,
  type BucketKey,
  type CardTier,
  type PoolAspect,
  type PoolEntry,
  type PrintedBucketKey,
} from "./data/assetPool.js";
export { STARTER_DECKS, starterDeckFor } from "./data/starterDecks.js";
export { STARTING_ASPECTS, starterPackageOf, type StartingAspect } from "./data/starterPackages.js";
export {
  ALL_BUCKET_KEYS,
  PRINTED_BUCKET_KEYS,
  bucketKeyOf,
  bucketSupply,
  eligibleEntries,
  emptyAssetPool,
  entriesOfBucket,
  poolCopies,
  printedAssetPool,
  printedBucketKeyOf,
  returnToBucket,
  supplyOf,
  takeFromBucket,
  type AssetPool,
} from "./rules/pool.js";
export { drawDie, drawPosition, withRoll } from "./rules/rolls.js";
export {
  ASPECT_OF_ROLL,
  CHOICE_ROLL,
  SHOP_COST,
  SHOP_TIERS,
  fallbackChainOf,
  offeredBucketKeyOf,
  resolveShopChoice,
  restockShop,
  shopViewOf,
  unrestockedShop,
  type ShopOutcome,
  type ShopSpaceView,
  type ShopView,
} from "./rules/shop.js";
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
  type EndeavorShared,
  type OwnedAsset,
  type Roll,
  type Shop,
  type ShopSpace,
  type ShopTier,
} from "./run/types.js";
