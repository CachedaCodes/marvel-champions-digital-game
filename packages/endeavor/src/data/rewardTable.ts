/**
 * The D6 Analog Chart: one die against the eight Loot Tiers (Endeavor rulebook v2.2, printed p. 5).
 *
 * The page prints the chart as **rows = the die face** and **columns = L-1 … L-8**, which is the orientation this table
 * keeps: `REWARD_TABLE[d6 - 1]![lootIndex]`. Read at 600 DPI on 2026-12-09; the page wins over every other copy of the
 * chart. One cell disagrees with the companion's transcribed `REWARD_TABLE` (`shared/types/loot.ts` there): at a D6 of
 * 2, L-3 the page prints **Tier C Basic**, where the companion has a Tier B Roll. This table follows the page, and the
 * data test pins the disagreement cell by cell so a later edit cannot quietly copy the companion back in.
 *
 * Three results need no second roll: `nothing` (a real result that pays nothing), `tier-c-basic` (always the Basic
 * Aspect), and `shawarma`. A Tier B/A/S roll draws one more D6 for its Aspect, and a 6 there is the Agent's choice.
 */
import type { CardTier } from "./assetPool.js";
import type { LootTier } from "./realities.js";
import type { RewardType } from "../run/types.js";

/** The eight Loot Tiers, L-1 to L-8, in the chart's column order. */
export const LOOT_TIERS: readonly LootTier[] = ["L-1", "L-2", "L-3", "L-4", "L-5", "L-6", "L-7", "L-8"];

/**
 * The chart, one row per die face (index 0 = a roll of 1), one column per Loot Tier in `LOOT_TIERS` order.
 * Transcribed from printed p. 5, cell by cell.
 */
export const REWARD_TABLE: readonly (readonly RewardType[])[] = [
  [
    "nothing",
    "tier-c-basic",
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
  ],
  [
    "nothing",
    "tier-c-basic",
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
  ],
  [
    "tier-c-basic",
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
    "tier-s-roll",
  ],
  [
    "tier-c-basic",
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
    "tier-s-roll",
  ],
  [
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
    "tier-s-roll",
    "shawarma",
  ],
  ["tier-b-roll", "tier-b-roll", "tier-a-roll", "tier-a-roll", "tier-s-roll", "tier-s-roll", "shawarma", "shawarma"],
];

/** What a Loot Drop's D6 rolled at one Loot Tier: the chart cell, never a guess. */
export function rewardTypeOf(lootTier: LootTier, d6: number): RewardType {
  const column = LOOT_TIERS.indexOf(lootTier);
  const row = REWARD_TABLE[d6 - 1];
  const cell = row?.[column];
  if (cell === undefined) throw new RangeError(`the Reward Table has no cell for ${lootTier} at a D6 of ${d6}`);
  return cell;
}

/** The Card Tier a reward draws from, or null when it draws no card (`nothing`, Shawarma). */
export const REWARD_CARD_TIER: Readonly<Record<RewardType, CardTier | null>> = {
  nothing: null,
  "tier-c-basic": "C",
  "tier-b-roll": "B",
  "tier-a-roll": "A",
  "tier-s-roll": "S",
  shawarma: null,
};

/** Whether a reward draws a second D6 for its Aspect. A Tier-C Basic card is Basic already, so it does not. */
export function needsAspectRoll(reward: RewardType): boolean {
  return reward === "tier-b-roll" || reward === "tier-a-roll" || reward === "tier-s-roll";
}

/** Whether a reward is resolved by a card the Agent picks (`tier-c-basic` and a tier roll). */
export function isCardReward(reward: RewardType): boolean {
  return REWARD_CARD_TIER[reward] !== null;
}
