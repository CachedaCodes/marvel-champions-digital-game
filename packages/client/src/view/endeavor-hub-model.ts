/**
 * The run home's numbers, as plain data: how many cards an Agent's deck holds, the words around XP and the deck, and the
 * Helicarrier's tier, cost and state words. The run record is the authority for all of it; nothing here decides a rule.
 */
import type { DeckContents } from "@mc/content";
import { clearanceTileOf } from "@mc/endeavor";
import type { AgentId, EndeavorAgent, EndeavorRun, ShopSpace, ShopTier } from "@mc/endeavor";
import { t } from "../i18n/translate.js";
import { formatCount } from "./number-format.js";

/** "Agent 1" / "Agent 2", the label every Endeavor screen uses for a seat. */
export function currentAgentLabelOf(agent: AgentId): string {
  return t("endeavor.suitUp.agent", { number: agent === "A1" ? 1 : 2 });
}

/** The number of cards in a deck: every line's quantity, added up (the identity card is not part of it). */
export function deckSizeOf(deck: DeckContents): number {
  return deck.cards.reduce((total, line) => total + line.quantity, 0);
}

/** "40-card deck". */
export function deckSizeLabelOf(size: number): string {
  return t("endeavor.hub.deck", { count: size });
}

/** "XP 0". */
export function xpLabelOf(xp: number): string {
  return t("endeavor.hub.xp", { xp: formatCount(xp) });
}

/**
 * A typed XP amount for Trade, as a number: trimmed decimal digits with optional comma grouping ("300", "1,000"), and
 * nothing else — no exponents, hex, decimals, signs or loose commas, which `Number()` would happily accept or
 * misread. Anything else parses to NaN, which the package's own XP check then refuses in its own words; this decides
 * no rule, it only reads what was typed the way balances are printed.
 */
export function tradeXpAmountOf(text: string): number {
  const trimmed = text.trim();
  return /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(trimmed) ? Number(trimmed.replace(/,/g, "")) : Number.NaN;
}

/** "Assets 25": every Asset an Agent owns, in the deck and in General Assets together. */
export function ownedAssetsLabelOf(agent: Pick<EndeavorAgent, "deckAssets" | "generalAssets">): string {
  return t("endeavor.hub.assets", { count: formatCount(agent.deckAssets.length + agent.generalAssets.length) });
}

/**
 * The Agent's Clearance tile: their current Specialization and highest rank claimed in it, floored at 01
 * ("Commander 04"), or that no Specialization has been chosen yet. The rank and follower come from the
 * package's own derivation over the history (`clearanceTileOf`); this only words them.
 */
export function clearanceLabelOf(run: EndeavorRun, agentId: AgentId): string {
  const tile = clearanceTileOf(run, agentId);
  if (tile.specialization === null) return t("endeavor.hub.clearanceNone");
  return t("endeavor.hub.clearance", {
    specialization: t(`endeavor.clearance.spec.${tile.specialization}`),
    rank: String(tile.rank).padStart(2, "0"),
  });
}

/** "Tier B": a shop space's Card Tier as the rulebook names it. */
export function shopTierLabelOf(tier: ShopTier): string {
  return t("endeavor.helicarrier.tier", { tier });
}

/** "250 XP": what a purchase in a space costs (the rulebook prices Buy in XP, not in a separate currency). */
export function shopCostLabelOf(cost: number): string {
  return t("endeavor.helicarrier.cost", { cost: formatCount(cost) });
}

/** "Sold", "Not restocked yet", "Rolled a 6: your choice" or "Nothing left in the pool". */
export function shopStateLabelOf(state: ShopSpace["state"]): string {
  switch (state) {
    case "unrestocked":
      return t("endeavor.helicarrier.state.unrestocked");
    case "unresolved":
      return t("endeavor.helicarrier.state.unresolved");
    case "sold":
      return t("endeavor.helicarrier.state.sold");
    case "offered":
      // A screen puts the card's own name where an offer sits; this only keeps the words total for another caller.
      return t("endeavor.helicarrier.state.offered");
    case "empty":
      return t("endeavor.helicarrier.state.empty");
  }
}

/** "Buy for": the caption over a space's Agent selector. */
export function shopBuyerLabelOf(): string {
  return t("endeavor.helicarrier.buyFor");
}

/** "Buy". */
export function shopBuyLabelOf(): string {
  return t("endeavor.helicarrier.buy");
}
