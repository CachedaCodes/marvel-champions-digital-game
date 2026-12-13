/**
 * One quantity-weighted draw down a Card Tier chain, shared by the Helicarrier's restock (`shop.ts`), a learned
 * Aspect's pack (`learn.ts`) and an R&D bundle (`research.ts`).
 *
 * The first tier of the chain with a copy left gets one position over its remaining copies, the way a physical stack is
 * cut: a card with six copies left is six times as likely as one with a single copy. The draw always advances the run's
 * stream exactly once, even when only one copy is left, and appends exactly one roll. Nothing left anywhere down the
 * chain draws nothing at all — no position, no roll — so an empty pool never moves the stream.
 */
import type { RngState } from "@mc/engine";
import type { CardTier, PoolAspect, PoolEntry } from "../data/assetPool.js";
import type { Roll } from "../run/types.js";
import { fallbackChainOf } from "./loot.js";
import { eligibleEntries, supplyOf, type AssetPool } from "./pool.js";
import { drawPosition, withRoll } from "./rolls.js";

/** What one draw found: the entry the position landed on, the chain tier it came from, and the state it advanced. */
export interface WeightedDraw {
  readonly entry: PoolEntry;
  /** The tier the copy actually came from, which differs from the one asked for when the chain fell. */
  readonly tier: CardTier;
  readonly rng: RngState;
  readonly rolls: readonly Roll[];
}

export function drawDownChain(input: {
  readonly pool: AssetPool;
  readonly rng: RngState;
  readonly rolls: readonly Roll[];
  /** The tier the caller asked for; the chain may answer with a lower one. */
  readonly tier: CardTier;
  readonly aspect: PoolAspect;
  /** The roll log's purpose for this draw, e.g. `restock:offer:B` or `learn-aspect:A`. */
  readonly purpose: string;
  /** The tiers to try, in order; the Loot chain from `tier` unless the caller stops higher (R&D stops at B). */
  readonly chain?: readonly CardTier[];
}): WeightedDraw | null {
  for (const chainTier of input.chain ?? fallbackChainOf(input.tier)) {
    const entries = eligibleEntries(input.pool, chainTier, input.aspect);
    if (entries.length === 0) continue;
    const copies = entries.reduce((sum, entry) => sum + supplyOf(input.pool, entry), 0);
    const [position, rng] = drawPosition(input.rng, copies);
    let walk = position;
    let chosen = entries[entries.length - 1] as PoolEntry;
    for (const entry of entries) {
      const remaining = supplyOf(input.pool, entry);
      if (walk < remaining) {
        chosen = entry;
        break;
      }
      walk -= remaining;
    }
    const rolls = withRoll(input.rolls, {
      purpose: input.purpose,
      value: position,
      result: `${chosen.printedName} (${input.aspect} ${chainTier})`,
    });
    return { entry: chosen, tier: chainTier, rng, rolls };
  }
  return null;
}
