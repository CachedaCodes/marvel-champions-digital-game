/**
 * The in-play rewards a finished Encounter pays: a credited minion's defeat and the completed side schemes.
 *
 * Both are counted during the game and carried to the settler as facts (`SettleRequest`). The settler never re-derives
 * them from the live game, and this module turns one fact into one band:
 *
 * - **A minion's Loot Tier by its printed health** (owner decision, 2026-12-09): 2–4 → L-1, 5–7 → L-2, 8+ → L-3. A
 *   minion that prints 1 health has no band and pays no drop; the Aftermath still names the defeat, because it happened.
 * - **A completed side scheme pays 50 XP to both Agents** (design document D11, a house rule): the rulebook gives it to
 *   the Agent who completed it, which would make one seat's turn decide the other's reward.
 */
import { PLAYABLE_CARDS, type AnyCard, type CardId } from "@mc/content";
import type { CardPool } from "@mc/engine";
import type { LootTier } from "../data/realities.js";

/** The printed health whose band picks a minion's Loot Tier, or null for a minion with no band (1 health). */
export function lootTierOfMinionHealth(hp: number): LootTier | null {
  if (hp >= 8) return "L-3";
  if (hp >= 5) return "L-2";
  if (hp >= 2) return "L-1";
  return null;
}

/**
 * A minion's health in an Endeavor game: the printed value, times two when it prints the per-player icon (the mode
 * always seats two Agents; RRG v1.8 "Per Player Icon", p. 32). Null when the pool does not hold `cardId` as a minion,
 * which is a content bug the settler refuses rather than paying as nothing.
 */
export function minionHealthOf(cardId: CardId, pool: CardPool = PLAYABLE_CARDS): number | null {
  const cards: readonly AnyCard[] = Array.isArray(pool) ? pool : Object.values(pool);
  const card = cards.find((candidate) => String(candidate.id) === String(cardId));
  if (!card || card.type !== "minion") return null;
  return card.hp * (card.hpPerPlayer ? 2 : 1);
}

/** XP a completed side scheme pays each Agent: a house rule (design document D11), not the printed wording. */
export const SIDE_SCHEME_XP = 50;
