/**
 * What a lost Encounter pays, by the Encounter's difficulty (rulebook v2.2, rewards chart, printed p. 6).
 *
 * The row is a floor under a defeat: the Agents are paid for having played it, and each also takes a SHIELD Tech card
 * (`data/tech.ts`). It is **not** a Drop Zone's reward row: a loss completes no DZ and marks no Influence Slot.
 *
 * Heroic I–III are the rulebook's "Heroic Mode (using Expert II)", so every Heroic row pays Expert II's.
 */
import type { EndeavorDifficulty, LootTier } from "./realities.js";

/** One difficulty's loss row. */
export interface LossRow {
  readonly xp: number;
  readonly loot: LootTier;
}

/** The loss rows, keyed by the printed difficulty. */
export const LOSS_ROWS: Readonly<Record<EndeavorDifficulty, LossRow>> = {
  standard: { xp: 150, loot: "L-2" },
  "standard-ii": { xp: 200, loot: "L-3" },
  expert: { xp: 250, loot: "L-4" },
  "expert-ii": { xp: 300, loot: "L-5" },
  "heroic-i": { xp: 300, loot: "L-5" },
  "heroic-ii": { xp: 300, loot: "L-5" },
  "heroic-iii": { xp: 300, loot: "L-5" },
};

/** The XP and Loot Tier a loss at `difficulty` pays each Agent. */
export function lossRowOf(difficulty: EndeavorDifficulty): LossRow {
  return LOSS_ROWS[difficulty];
}
