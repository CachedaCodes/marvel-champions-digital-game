/**
 * The Endeavor run record: the persistent state of one campaign, and the only thing a run stores.
 *
 * One record holds both Agents and (from ticket 03 on) the state they share. It is plain serializable data — no
 * functions, no class instances — so a run travels through IndexedDB, a save file and device sync unchanged.
 */
import type { CardId, DeckContents } from "@mc/content";
import type { RngState } from "@mc/engine";
import type { BucketKey, CardTier, PoolAspect } from "../data/assetPool.js";
import type { EndeavorDifficulty } from "../data/realities.js";
import type { AssetPool } from "../rules/pool.js";
import type { StartingAspect } from "../data/starterPackages.js";

/**
 * The record's shape version, bumped when a field changes meaning. Runs are disposable in this fork: a run written by
 * another version of the mode is deleted, not migrated (owner decision, 2026-12-08). Version 2 (ticket 03) added
 * `shared`: the Asset Pool, the shop, the run's random state and its roll log. Version 3 (ticket 04) gave an owned
 * Asset its source and a nullable Card Tier, gave an Agent its `deckAssets` and the run its `history` of decisions.
 * Version 4 (ticket 05) added `activeAttempt`: the launched Encounter the run is waiting on, and the history event that
 * put it there.
 */
export const ENDEAVOR_RECORD_SCHEMA = 4;

/**
 * The version of the mode's own data (tiers, packages, the pool). Stored so a later build can tell a run written
 * against different data apart. A run whose version differs is deleted rather than migrated.
 *
 * Ticket 04 does not move it: the catalogue, the packages and the Hero Tiers are unchanged, and only the record's shape
 * moved (schema 2 → 3). Version "2" is the catalogue ticket 03 stocked, whatever shape the record carrying it has.
 */
export const ENDEAVOR_MODE_VERSION = "2";

/** Which of the two Agents a value belongs to. */
export type AgentId = "A1" | "A2";

/**
 * Where an Agent's copy of a card came from. A pool Asset names the bucket it was taken from; a package card was dealt
 * with the starter package, so no bucket ever held it and it must never be returned to one. Loot and clearance join this
 * union in later milestones.
 */
export type AssetSource = "package" | "pool";

/**
 * One Asset an Agent owns. Its identity is the pair `(cardId, cardTier, source)`: the same card may sit in two Card Tiers
 * as two independent Assets (`Spider-Man` prints as Basic A and Justice A), and the pool's printing and the package's copy
 * of a title are two separate cards an Agent may own at once. The bucket's Aspect is not stored: every card id appears in
 * exactly one catalogue bucket (asserted by the data test), so the pool entry supplies it.
 */
export interface OwnedAsset {
  readonly cardId: CardId;
  /** The bucket's Card Tier; null for a package card, which no bucket holds. */
  readonly cardTier: CardTier | null;
  /** Where the Asset came from: this is what keeps a package card out of the pool's counts. */
  readonly source: AssetSource;
}

/** One entry of a run's roll log: every mode roll is recorded, so the run can be replayed and a bad roll reported. */
export interface Roll {
  /** 1-based position in the run's log, in the order the rolls happened. */
  readonly n: number;
  /** What the roll was for, machine-readable: `restock:aspect:A`, `restock:offer:S`. */
  readonly purpose: string;
  /** The number the draw produced: a die face, or the position a weighted draw picked. */
  readonly value: number;
  /** What the roll decided, in one line a provenance screen can show. */
  readonly result: string;
}

/** The three Card Tiers the Helicarrier sells, and the only tiers a shop space can be. */
export type ShopTier = "B" | "A" | "S";

/**
 * One Helicarrier shop space. It is always in exactly one of five states: not restocked yet, waiting for the Agent to
 * answer a rolled 6 (`unresolved`), holding an offer, `sold` — its Asset was bought and the space stays sold until the
 * next Restock — or `empty`, the Aspect is known but no copy was left anywhere down the fallback chain, which the rules
 * leave unsold rather than compensated.
 *
 * An offer keeps **both** tiers: `tier` is the space (what a purchase costs), `cardTier` is the tier the card actually
 * came from. They differ whenever the chain fell (an S space selling an A card), and the pool bucket — and an
 * `OwnedAsset` — is keyed by the card's own tier, never the space's.
 */
export type ShopSpace =
  | { readonly tier: ShopTier; readonly state: "unrestocked" }
  | { readonly tier: ShopTier; readonly state: "unresolved" }
  | {
      readonly tier: ShopTier;
      readonly state: "offered";
      readonly aspect: PoolAspect;
      readonly cardId: CardId;
      /** The Card Tier the card is printed at, which is the space's tier unless the fallback chain was used. */
      readonly cardTier: CardTier;
    }
  | { readonly tier: ShopTier; readonly state: "sold" }
  | { readonly tier: ShopTier; readonly state: "empty"; readonly aspect: PoolAspect };

/** The Helicarrier's three spaces: one Tier-B, one Tier-A and one Tier-S, keyed by the tier it sells. */
export interface Shop {
  readonly spaces: Readonly<Record<ShopTier, ShopSpace>>;
}

/** What both Agents share: the pool, the shop, and the one seeded random stream every mode roll comes from. */
export interface EndeavorShared {
  readonly assetPool: AssetPool;
  readonly shop: Shop;
  /** The engine's mulberry32 state: same run plus same state, the same shop and the same rolls. */
  readonly rng: RngState;
  /** Append-only, one entry per draw. */
  readonly rolls: readonly Roll[];
}

/** What a purchase changed: the bucket its copy left, and what it cost. */
export interface PurchaseDetail {
  readonly bucket: BucketKey;
  readonly cost: number;
}

/** What a deck move changed: the card, and the source that keeps it out of (or in) the pool. */
export interface MoveDetail {
  readonly cardId: CardId;
  readonly cardTier: CardTier | null;
  readonly source: AssetSource;
}

/**
 * What a launch changed: the Encounter the run is waiting on. It carries the printed row and the game's own inputs, so
 * a finished game can be attributed back to this run and DZ without re-deriving anything from the game state.
 */
export interface LaunchDetail {
  /** `<run id>/R-01/DZ-1/1`: the campaign input's own node id, which the game save carries. */
  readonly nodeId: string;
  readonly reality: number;
  readonly dz: number;
  /** 1 for the first attempt at this Reality × DZ, 2 for the next, and so on. */
  readonly attempt: number;
  readonly scenarioId: string;
  readonly modularSetIds: readonly string[];
  /** The sets whose rewards count (the rulebook's "up to 2"): a subset of `modularSetIds`. */
  readonly rewardModularSetIds: readonly string[];
  /** The game's attempt seed, drawn from the run's stream and recorded in the roll log as well. */
  readonly seed: number;
}

/** One thing that happened to a run and changed it: a purchase, an Asset entering or leaving a deck, or a launch. A roll
 * is a draw; an event is a decision. Both live beside each other so a provenance screen can read the run in order. */
export interface RunEvent {
  /** 1-based position in the run's event log. */
  readonly n: number;
  /** ISO 8601, supplied by the caller: the package never reads a clock. */
  readonly at: string;
  readonly kind: "purchase" | "equip" | "unequip" | "launch";
  /** Which Agent the event belongs to; `"shared"` for a decision about the run itself (a launch). */
  readonly agent: AgentId | "shared";
  /** One line a history or provenance screen can show as it stands. */
  readonly result: string;
  /** Machine-readable detail: the bucket key and cost for a purchase, the card and its source for a move, the Encounter
   * for a launch. */
  readonly detail: PurchaseDetail | MoveDetail | LaunchDetail;
}

/**
 * The Encounter a run has launched and not yet settled. It lives on the run (not only in the history) because it is the
 * one thing a finished game has to find: the game save carries `campaignId` + `nodeId`, and `nodeId` must lead back to
 * exactly one run. Ticket 06 clears it when the result is settled.
 */
export interface EndeavorAttempt {
  readonly nodeId: string;
  readonly reality: number;
  readonly dz: number;
  readonly attempt: number;
  readonly scenarioId: string;
  readonly difficulty: EndeavorDifficulty;
  readonly modularSetIds: readonly string[];
  readonly rewardModularSetIds: readonly string[];
  readonly seed: number;
  /** ISO 8601, supplied by the caller. */
  readonly launchedAt: string;
}

/** One Agent's persistent state. */
export interface EndeavorAgent {
  readonly id: AgentId;
  readonly identityCardId: CardId;
  readonly startingAspect: StartingAspect;
  /** The Agent's deck: a copy, so editing a saved deck elsewhere cannot change a run in progress. */
  readonly deck: DeckContents;
  /** The owned Assets in the deck (the starter package starts here); `deck` is kept in step from this list. */
  readonly deckAssets: readonly OwnedAsset[];
  /** The Agent's XP balance: what a purchase is paid from, never substituted for by a pool quantity. */
  readonly xp: number;
  /** The Aspects this Agent may buy and deck cards from ("basic" plus the starting Aspect at Suit-Up). */
  readonly unlockedAspects: readonly string[];
  /** Owned Assets that are not in the deck. */
  readonly generalAssets: readonly OwnedAsset[];
}

/** One stored Endeavor campaign. */
export interface EndeavorRun {
  readonly schemaVersion: number;
  readonly modeVersion: string;
  readonly id: string;
  /** "Black Widow & Hulk · 2026-12-08": automatic, never edited. */
  readonly name: string;
  /** ISO 8601, supplied by the caller, so nothing here reads a clock. */
  readonly createdAt: string;
  /** The run's seed: every mode roll (shop, Loot, influence) comes from it. */
  readonly seed: number;
  /** IndexedDB revision, incremented by every write (`CampaignRecord`'s convention). */
  readonly revision: number;
  /** The write's token, so a conditional write can tell two writes at one revision apart. */
  readonly writeId: string;
  readonly agents: readonly [EndeavorAgent, EndeavorAgent];
  /** The state the two Agents share: the Asset Pool, the Helicarrier shop, the run's RNG and its roll log. */
  readonly shared: EndeavorShared;
  /** Append-only: every purchase and every deck move, in the order they happened. */
  readonly history: readonly RunEvent[];
  /** The Encounter this run is waiting on, or null before the first launch and after a settlement (ticket 06). */
  readonly activeAttempt: EndeavorAttempt | null;
}
