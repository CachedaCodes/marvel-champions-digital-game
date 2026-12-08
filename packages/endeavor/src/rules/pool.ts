/**
 * The shared Asset Pool: how many copies of each card a run still has.
 *
 * The catalogue (`data/assetPool.ts`) is what the rulebook prints; this module is the moving count over it. The unit is
 * the rulebook's own: **one bucket per card**, keyed by Aspect, Card Tier and card id. That is what the page's "only
 * one of each unique asset" rule needs (two printings of `Spider-Man` are two supplies) and what a purchase needs (one
 * copy out of one card, not out of a group). Page 14's printed headers — "Basic A-Tier (35)" — are rounded-up groups of
 * those buckets, kept in `POOL_PRINTED_TOTALS` as checksums, never as the pool itself.
 *
 * Only a purchase, a sale or a reward moves a copy (tickets 04 and 07); Restock reads the pool and never writes it,
 * which is why nothing here is called from `restockShop`. Every function is pure and returns the pool it was given,
 * changed, so a caller can drop the result and leave the run untouched — which is what a refused purchase will need.
 */
import {
  ASSET_POOL_ENTRIES,
  POOL_ASPECTS,
  type BucketKey,
  type CardTier,
  type PoolAspect,
  type PoolEntry,
  type PrintedBucketKey,
} from "../data/assetPool.js";

/** One run's copy counts, by bucket (one bucket per card). Every catalogue card is present, at zero or more. */
export interface AssetPool {
  readonly supplies: Readonly<Record<BucketKey, number>>;
}

/** The bucket a catalogue entry belongs to: the card's own supply, not the page's printed group. */
export const bucketKeyOf = (entry: Pick<PoolEntry, "aspect" | "cardTier" | "cardId">): BucketKey =>
  `${entry.aspect}:${entry.cardTier}:${entry.cardId}`;

/** The printed header an entry sits under, for a checksum against page 14. */
export const printedBucketKeyOf = (entry: Pick<PoolEntry, "aspect" | "cardTier">): PrintedBucketKey =>
  `${entry.aspect}:${entry.cardTier}`;

/** Every bucket the pool has: one per catalogue card, in the page's order. */
export const ALL_BUCKET_KEYS: readonly BucketKey[] = ASSET_POOL_ENTRIES.map(bucketKeyOf);

/** Every printed header of page 14, basic's four tiers and the four Aspects' S, A and B. */
export const PRINTED_BUCKET_KEYS: readonly PrintedBucketKey[] = (() => {
  const keys: PrintedBucketKey[] = [];
  for (const aspect of POOL_ASPECTS) {
    const tiers: readonly CardTier[] = aspect === "basic" ? ["S", "A", "B", "C"] : ["S", "A", "B"];
    for (const tier of tiers) keys.push(`${aspect}:${tier}`);
  }
  return keys;
})();

/** The catalogue's entries under one printed header, in the page's order. */
export function entriesOfBucket(tier: CardTier, aspect: PoolAspect): readonly PoolEntry[] {
  return ASSET_POOL_ENTRIES.filter((entry) => entry.aspect === aspect && entry.cardTier === tier);
}

function poolOf(quantityOf: (entry: PoolEntry) => number): AssetPool {
  const supplies = {} as Record<BucketKey, number>;
  for (const entry of ASSET_POOL_ENTRIES) supplies[bucketKeyOf(entry)] = quantityOf(entry);
  return { supplies };
}

/** A pool with nothing in it: every card at zero (a drained campaign, and the shape a test starts from). */
export const emptyAssetPool = (): AssetPool => poolOf(() => 0);

/** The pool a run starts with: every printed copy of every entry, at the quantity page 14 lists. */
export const printedAssetPool = (): AssetPool => poolOf((entry) => entry.quantity);

/** Copies left of one card. */
export const bucketSupply = (pool: AssetPool, key: BucketKey): number => pool.supplies[key] ?? 0;

/** Copies left of an entry's card. */
export const supplyOf = (pool: AssetPool, entry: PoolEntry): number => bucketSupply(pool, bucketKeyOf(entry));

/** Every copy a pool holds: the sum of its buckets. */
export const poolCopies = (pool: AssetPool): number =>
  ALL_BUCKET_KEYS.reduce((sum, key) => sum + bucketSupply(pool, key), 0);

/** One copy out of a bucket by key; taking from an empty bucket leaves it empty. */
export function takeFromBucketKey(pool: AssetPool, key: BucketKey): AssetPool {
  return { supplies: { ...pool.supplies, [key]: Math.max(0, bucketSupply(pool, key) - 1) } };
}

/** One copy out of an entry's bucket. Taking from an empty bucket leaves it empty. */
export function takeFromBucket(pool: AssetPool, entry: PoolEntry): AssetPool {
  return takeFromBucketKey(pool, bucketKeyOf(entry));
}

/** One copy back into an entry's bucket, never above the copies page 14 prints for it. */
export function returnToBucket(pool: AssetPool, entry: PoolEntry): AssetPool {
  const key = bucketKeyOf(entry);
  return { supplies: { ...pool.supplies, [key]: Math.min(entry.quantity, bucketSupply(pool, key) + 1) } };
}

/** The entries of one printed group that still have a copy of their own: what a draw can offer. */
export function eligibleEntries(pool: AssetPool, tier: CardTier, aspect: PoolAspect): readonly PoolEntry[] {
  return entriesOfBucket(tier, aspect).filter((entry) => supplyOf(pool, entry) > 0);
}
