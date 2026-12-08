/**
 * The Endeavor run record: the persistent state of one campaign, and the only thing a run stores.
 *
 * One record holds both Agents and (from ticket 03 on) the state they share. It is plain serializable data — no
 * functions, no class instances — so a run travels through IndexedDB, a save file and device sync unchanged.
 */
import type { CardId, DeckContents } from "@mc/content";
import type { RngState } from "@mc/engine";
import type { CardTier, PoolAspect } from "../data/assetPool.js";
import type { AssetPool } from "../rules/pool.js";
import type { StartingAspect } from "../data/starterPackages.js";

/**
 * The record's shape version, bumped when a field changes meaning. Runs are disposable in this fork: a run written by
 * another version of the mode is deleted, not migrated (owner decision, 2026-12-08). Version 2 (ticket 03) added
 * `shared`: the Asset Pool, the shop, the run's random state and its roll log.
 */
export const ENDEAVOR_RECORD_SCHEMA = 2;

/**
 * The version of the mode's own data (tiers, packages, the pool). Stored so a later build can tell a run written
 * against different data apart. A run whose version differs is deleted rather than migrated.
 */
export const ENDEAVOR_MODE_VERSION = "2";

/** Which of the two Agents a value belongs to. */
export type AgentId = "A1" | "A2";

/**
 * One Asset an Agent owns, identified by the pool bucket it came from: the same card may sit in two Card Tiers as two
 * independent Assets, so the bucket — not the card id — is its identity. The bucket's Aspect is not stored: every card
 * id appears in exactly one catalogue bucket (asserted by the data test), so the pool entry supplies it.
 */
export interface OwnedAsset {
  readonly cardId: CardId;
  readonly cardTier: CardTier;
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
 * One Helicarrier shop space. It is always in exactly one of four states: not restocked yet, waiting for the Agent to
 * answer a rolled 6 (`unresolved`), holding an offer, or `empty` — the Aspect is known but no copy was left anywhere
 * down the fallback chain, which the rules leave unsold rather than compensated.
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

/** One Agent's persistent state. */
export interface EndeavorAgent {
  readonly id: AgentId;
  readonly identityCardId: CardId;
  readonly startingAspect: StartingAspect;
  /** The Agent's deck: a copy, so editing a saved deck elsewhere cannot change a run in progress. */
  readonly deck: DeckContents;
  readonly xp: number;
  /** The Aspects this Agent may buy and deck cards from ("basic" plus the starting Aspect at Suit-Up). */
  readonly unlockedAspects: readonly string[];
  /** Assets the Agent owns that are not in its deck. */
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
}
