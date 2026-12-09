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
  DROP_ZONES,
  ENCOUNTER_GROUPS,
  ENCOUNTER_MODULAR_SETS,
  INFLUENCE_SLOTS,
  PLAYABLE_DZS,
  PLAYABLE_REALITY,
  REALITIES,
  dropZoneOf,
  encounterGroupOf,
  influenceTierOf,
  isPlayableDropZone,
  type DropZoneNumber,
  type DropZoneRecord,
  type EncounterGroup,
  type EndeavorDifficulty,
  type InfluenceSlot,
  type InfluenceTier,
  type LootTier,
  type RealityDropZone,
  type RealityNumber,
  type RealityRow,
} from "./data/realities.js";
export {
  MODULAR_SET_TIERS,
  MODULAR_TIER_REWARDS,
  modularRewardFor,
  modularRewardOf,
  modularTierOf,
  rewardModularSetsOf,
  type ModularTier,
  type ModularTierReward,
} from "./data/modularSets.js";
export {
  LOOT_TIERS,
  REWARD_CARD_TIER,
  REWARD_TABLE,
  isCardReward,
  needsAspectRoll,
  rewardTypeOf,
} from "./data/rewardTable.js";
export { SHAWARMA_CARD_ID, SHAWARMA_SUPPLY } from "./data/shawarma.js";
export { LOSS_ROWS, lossRowOf, type LossRow } from "./data/lossRewards.js";
export { TECH_DISPLAY, isTechCard } from "./data/tech.js";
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
  takeFromBucketKey,
  type AssetPool,
} from "./rules/pool.js";
export { drawDie, drawPosition, withRoll } from "./rules/rolls.js";
export { latestSettlement, settledEvents, withEvent, withUndoEvent } from "./rules/events.js";
export { SIDE_SCHEME_XP, lootTierOfMinionHealth, minionHealthOf } from "./rules/minions.js";
export {
  applyTech,
  chooseTech,
  displayFor,
  heldTechInDeck,
  otherAgentTechOf,
  settledTechOf,
  techOfferFor,
  type TechOutcome,
} from "./rules/tech.js";
export { debriefOf, performDebrief, type DebriefOutcome, type DebriefView } from "./rules/debrief.js";
export {
  COMPENSATION_XP,
  TIER_C_COMPENSATION_XP,
  bucketHasCard,
  compensationOf,
  copiesLeftInDraft,
  dropOf,
  fallbackChainOf,
  openBucketOf,
  pickedBefore,
  type OpenBucket,
} from "./rules/loot.js";
export {
  aftermathOf,
  canCommitByCompensation,
  commitSettlement,
  nameDropAspect,
  openDrop,
  settleEncounter,
  takeDropCard,
  undoLatestSettlement,
  type AftermathAgent,
  type AftermathLine,
  type AftermathLineSource,
  type CommitOutcome,
  type DropOutcome,
  type EncounterOutcome,
  type EndeavorAftermath,
  type OpenDropOutcome,
  type SettleOutcome,
  type SettleRequest,
  type UndoOutcome,
} from "./rules/settlement.js";
export {
  countedCardsOf,
  deckOf,
  equipAsset,
  unequipAsset,
  validateRunDeck,
  type DeckMoveOutcome,
  type RunDeckValidation,
} from "./rules/deck.js";
export type {
  BuyProblemCode,
  DeckMoveProblemCode,
  EndeavorProblem,
  LaunchProblemCode,
  RunDeckProblemCode,
  SettlementProblemCode,
} from "./rules/problems.js";
export {
  ENDEAVOR_CAMPAIGN_ID,
  attemptNumberOf,
  gameDifficultyOf,
  launchCheck,
  launchEncounter,
  nodeIdOf,
  runForNode,
  seatOf,
  type EndeavorGameDifficulty,
  type EndeavorLaunchChoice,
  type EndeavorLaunchPlan,
  type EndeavorSeat,
  type LaunchCheck,
  type LaunchOutcome,
} from "./rules/launch.js";
export {
  ASPECT_OF_ROLL,
  CHOICE_ROLL,
  SHOP_COST,
  SHOP_TIERS,
  buyOffer,
  offeredBucketKeyOf,
  purchaseCheck,
  resolveShopChoice,
  restockShop,
  shopViewOf,
  unrestockedShop,
  type BuyOutcome,
  type BuyRequest,
  type PurchaseCheck,
  type ShopOutcome,
  type ShopSpaceView,
  type ShopView,
} from "./rules/shop.js";
export {
  signatureCardsOf,
  startingDeckFor,
  type StartingDeckRequest,
  type StartingDeckResult,
} from "./rules/startingDeck.js";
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
  type AssetSource,
  type Debrief,
  type DropSource,
  type EndeavorAgent,
  type EndeavorAttempt,
  type EndeavorRun,
  type EndeavorSettlement,
  type EndeavorShared,
  type HeldTech,
  type LaunchDetail,
  type MoveDetail,
  type OwnedAsset,
  type PurchaseDetail,
  type RewardType,
  type Roll,
  type RunEvent,
  type SettlementDetail,
  type SettlementDrop,
  type SettlementXpLine,
  type Shop,
  type ShopSpace,
  type ShopTier,
  type TechDecision,
  type TechOffer,
  type UnbandedMinion,
  type UndoDetail,
} from "./run/types.js";
