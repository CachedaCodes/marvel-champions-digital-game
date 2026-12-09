/**
 * The Aftermath's words: how a settlement source, a Reward Type, a drop's state and its roll range read on the page.
 * Kept out of the page model so they are testable without a DOM and reusable by the hub's banner.
 */
import type { AftermathLineSource, RewardType, SettlementDrop } from "@mc/endeavor";
import { t } from "../i18n/translate.js";

/** "Drop Zone", "Loot", "Shawarma", "Nothing", "Compensation". */
export function aftermathSourceLabelOf(source: AftermathLineSource): string {
  return t(`endeavor.aftermath.source.${source}`);
}

/** "Nothing", "Tier C Basic", "Tier B Roll", … as the Reward Table names it. */
export function aftermathRewardLabelOf(reward: RewardType): string {
  return t(`endeavor.aftermath.reward.${reward}`);
}

/** "Choose an Aspect", "Choose a card", "Resolved". */
export function aftermathDropStateLabelOf(state: SettlementDrop["state"]): string {
  return t(`endeavor.aftermath.state.${state}`);
}

/** "Tier C" for a Card Tier, or the no-tier line for a package/Shawarma copy. */
export function aftermathCardTierLabelOf(tier: string | null): string {
  return tier === null ? t("endeavor.aftermath.lineShawarma") : t("endeavor.aftermath.cardTier", { tier });
}
