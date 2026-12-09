/**
 * The Reality map's words: how a printed difficulty, Loot row, Reality and DZ read on the page. Kept out of the page
 * model so the same labels can be reused by any later Endeavor screen (the H.E.R.O. document, Aftermath) and tested
 * without a DOM.
 */
import type { EndeavorDifficulty, InfluenceTier, LootTier, RealityDropZone } from "@mc/endeavor";
import { POOL_SCENARIOS } from "../content/pool.js";
import { t } from "../i18n/translate.js";

/** The scenario's display name from the app's pool, never blank even when the pool cannot name the id. */
export function encounterNameOf(scenarioId: string): string {
  return POOL_SCENARIOS.find((scenario) => (scenario.id as string) === scenarioId)?.name ?? scenarioId;
}

/** "Standard", "Standard II", "Expert", … as the rewards chart names it. */
export function endeavorDifficultyLabelOf(difficulty: EndeavorDifficulty): string {
  return t(`endeavor.difficulty.${difficulty}`);
}

/** "Tier-C heroes", "Tier-B heroes", … for the map's band over the DZ columns. */
export function influenceTierLabelOf(tier: InfluenceTier): string {
  return t(`endeavor.map.tier.${tier}`);
}

/** "L-2 · L-1 · L-1": the three printed Loot Tiers in chart order. */
export function lootRowLabelOf(loot: readonly LootTier[]): string {
  return loot.join(" · ");
}

/** "200 XP · L-2 · L-1 · L-1": a row's whole reward, as the chart prints it. */
export function dzRewardLabelOf(row: Pick<RealityDropZone, "xp" | "loot">): string {
  return t("endeavor.map.rewardLine", { xp: row.xp, loot: lootRowLabelOf(row.loot) });
}

/** "DZ-2". */
export function dzLabelOf(dz: number): string {
  return t("endeavor.map.dz", { dz });
}

/** "Reality 01 · Earth-616". */
export function realityLabelOf(reality: { readonly name: string; readonly earth: string }): string {
  return t("endeavor.map.realityLine", { name: reality.name, earth: reality.earth });
}

/** "Tier M-2" for a modular set, or the "no Endeavor reward" line for a set the checklist does not print. */
export function modularTierLabelOf(tier: string | null): string {
  return tier === null ? t("endeavor.map.noModularReward") : t("endeavor.map.modularTier", { tier });
}
