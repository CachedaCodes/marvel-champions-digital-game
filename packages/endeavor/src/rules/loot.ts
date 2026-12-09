/**
 * The Loot Drop's fallback and its bucket, as printed p. 5 and pp. 5–7 of the rulebook v2.2 settle them.
 *
 * When the Card Tier a reward names has no copies left in the rolled Aspect, the drop falls **one Card Tier down at the
 * same Aspect** (S→A→B→C, A→B→C, B→C; C is terminal). The first tier on that chain with a copy is the drop's bucket, and
 * the Agent picks any card still in it. When the whole chain is empty the drop pays **XP Compensation**: 100 XP, or 50
 * when the reward was the Tier-C Basic card.
 *
 * The projection is deliberately **not** "the pool at draft time". A draft is worked out before any of its cards are
 * picked, so a bucket must be read against the pool minus the picks this same draft has already made: otherwise two
 * drops could claim one last copy, and a drained chain could be detected after the copy was already gone. `openBucketOf`
 * subtracts those earlier picks; it is a pure read and never writes the run.
 */
import type { CardId } from "@mc/content";
import type { CardTier, PoolAspect, PoolEntry } from "../data/assetPool.js";
import { REWARD_CARD_TIER } from "../data/rewardTable.js";
import type { EndeavorRun, RewardType, SettlementDrop } from "../run/types.js";
import { entriesOfBucket, supplyOf } from "./pool.js";

/** The tiers a drop falls through when its own bucket has no copies left: S→A→B→C, A→B→C, B→C, C→C. */
const FALLBACK_CHAIN: Readonly<Record<CardTier, readonly CardTier[]>> = {
  C: ["C"],
  B: ["B", "C"],
  A: ["A", "B", "C"],
  S: ["S", "A", "B", "C"],
};

/** The Card Tiers a drop at `tier` may draw from, in the order it tries them. Shared with the shop's offer chain. */
export const fallbackChainOf = (tier: CardTier): readonly CardTier[] => FALLBACK_CHAIN[tier];

/** XP a drained chain pays when the reward was not the Tier-C Basic card. */
export const COMPENSATION_XP = 100;

/** XP a drained chain pays when the reward was the Tier-C Basic card (printed p. 5). */
export const TIER_C_COMPENSATION_XP = 50;

/** What an empty chain pays for one reward: 50 for Tier-C Basic, 100 for every other card reward. */
export function compensationOf(reward: RewardType): number {
  return reward === "tier-c-basic" ? TIER_C_COMPENSATION_XP : COMPENSATION_XP;
}

/** The bucket a card drop can draw from, with the entries that still have a copy after this draft's earlier picks. */
export interface OpenBucket {
  readonly tier: CardTier;
  readonly entries: readonly PoolEntry[];
}

/** The draft drop `n`, or null when the run holds no draft or no such drop. */
export function dropOf(run: EndeavorRun, n: number): SettlementDrop | null {
  return run.pendingSettlement?.drops.find((drop) => drop.n === n) ?? null;
}

/**
 * Copies of `entry` a draft's earlier drops have already picked. The draft's order is the printed order, so only a drop
 * numbered below `n` can have taken a copy before `n` is reached.
 */
export function pickedBefore(run: EndeavorRun, n: number, entry: PoolEntry): number {
  const drops = run.pendingSettlement?.drops ?? [];
  return drops.filter(
    (drop) =>
      drop.n < n &&
      drop.pick !== undefined &&
      drop.pick.source === "loot" &&
      String(drop.pick.cardId) === String(entry.cardId) &&
      drop.pick.cardTier === entry.cardTier &&
      drop.aspect === entry.aspect,
  ).length;
}

/** Copies of an entry a draft drop `n` may still draw from: the pool's supply minus this draft's earlier picks. */
export function copiesLeftInDraft(run: EndeavorRun, n: number, entry: PoolEntry): number {
  return Math.max(0, supplyOf(run.shared.assetPool, entry) - pickedBefore(run, n, entry));
}

/**
 * The bucket a card drop draws from: the first Card Tier on its fallback chain whose entries still have a copy after
 * this draft's earlier picks. Null when the whole chain is drained (the drop then pays compensation) or when `n` is not
 * a card drop with an Aspect already known.
 */
export function openBucketOf(run: EndeavorRun, n: number): OpenBucket | null {
  const drop = dropOf(run, n);
  if (!drop || drop.state !== "card" || drop.aspect === undefined) return null;
  const rewardTier = REWARD_CARD_TIER[drop.reward];
  if (rewardTier === null) return null;
  for (const tier of fallbackChainOf(rewardTier)) {
    const entries = entriesOfBucket(tier, drop.aspect).filter((entry) => copiesLeftInDraft(run, n, entry) > 0);
    if (entries.length > 0) return { tier, entries };
  }
  return null;
}

/** Whether `cardId` is one of the bucket's entries (the card a pick must name, before any supply question). */
export function bucketHasCard(bucket: OpenBucket, cardId: CardId): PoolEntry | undefined {
  return bucket.entries.find((entry) => String(entry.cardId) === String(cardId));
}

/** A drop's Aspect, as the panel's wording needs it: the known one, or null while a rolled 6 waits. */
export function aspectOf(drop: SettlementDrop): PoolAspect | null {
  return drop.aspect ?? null;
}
