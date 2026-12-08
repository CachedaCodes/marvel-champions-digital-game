/**
 * The run home's numbers, as plain data: how many cards an Agent's deck holds, and the words around XP and the deck.
 * The run record is the authority for all of it; nothing here decides a rule.
 */
import type { DeckContents } from "@mc/content";
import { t } from "../i18n/translate.js";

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
  return t("endeavor.hub.xp", { xp });
}
