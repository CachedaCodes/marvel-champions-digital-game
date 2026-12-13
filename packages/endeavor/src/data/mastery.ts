/**
 * The Mastery deck: Galaxy's Most Wanted's Market cards, leaving out the Milano-specific ones (ticket 23).
 *
 * The Market is identified from the content data itself, never restated as a list of ids here: a Market card is a
 * player card of the GMW campaign set `the_market` that prints a Unit Cost (`specificTo` campaign
 * `the_market` plus a numeric `unitCost` — the content schema holds `unitCost` only on such a card, "Unit Cost X"
 * in its text box). There are 28 of them (16150–16177, GMW campaign cards #150–177). The eight carrying the
 * MILANO MOD trait are the Milano-specific ones: Milano Mod upgrades whose text improves while their player
 * controls the Milano support, which Endeavor encounters do not put into play — they are excluded from the
 * Mastery deck, leaving twenty cards. The data test asserts both sets against the content pool independently, so
 * a reprint or a trait change in the catalogue fails loudly here rather than silently changing the deck.
 *
 * A card's printed `unitCost` is the Mastery Unit cost equipping means (owner, 2026-12-13; design §10 item 2):
 * read off the card, never copied into this module.
 */
import { PLAYABLE_CARDS, type AnyCard, type CardId } from "@mc/content";
import type { CardPool } from "@mc/engine";

/** One card of the Market (or of the Mastery deck cut from it): its id, printed name and printed Unit Cost. */
export interface MasteryCardEntry {
  readonly cardId: CardId;
  readonly name: string;
  readonly unitCost: number;
}

/** The trait the Milano Mod upgrades carry: the mark of a Milano-specific Market card. */
const MILANO_MOD_TRAIT = "MILANO MOD";

/** Every card of a pool, by id list, whichever shape the pool is given in (the deck module's own habit). */
const cardsOf = (pool: CardPool): readonly AnyCard[] => (Array.isArray(pool) ? pool : Object.values(pool));

/** The Market entry of one pool card, or null when the card is not a Market card on the identification above. */
function marketEntryOf(card: AnyCard): (MasteryCardEntry & { readonly milanoMod: boolean }) | null {
  if (!("specificTo" in card) || !("unitCost" in card) || !("traits" in card)) return null;
  const specificTo = card.specificTo;
  const unitCost = card.unitCost;
  if (
    specificTo?.kind !== "campaign" ||
    String(specificTo.encounterSetId) !== "the_market" ||
    typeof unitCost !== "number" ||
    !Number.isInteger(unitCost) ||
    unitCost < 1
  ) {
    return null;
  }
  return {
    cardId: card.id,
    name: card.name,
    unitCost,
    milanoMod: card.traits.some((trait) => String(trait) === MILANO_MOD_TRAIT),
  };
}

/** The Market entries of a pool (the whole catalogue by default), in card-id order. */
function marketEntriesOf(pool: CardPool): readonly (MasteryCardEntry & { readonly milanoMod: boolean })[] {
  return cardsOf(pool)
    .flatMap((card) => {
      const entry = marketEntryOf(card);
      return entry === null ? [] : [entry];
    })
    .sort((left, right) => String(left.cardId).localeCompare(String(right.cardId)));
}

const withoutMod = (entry: MasteryCardEntry & { readonly milanoMod: boolean }): MasteryCardEntry => ({
  cardId: entry.cardId,
  name: entry.name,
  unitCost: entry.unitCost,
});

/** Galaxy's Most Wanted's Market: every campaign card of `the_market` printing a Unit Cost (28 cards). */
export function marketCardsOf(pool: CardPool = PLAYABLE_CARDS): readonly MasteryCardEntry[] {
  return marketEntriesOf(pool).map(withoutMod);
}

/** The Milano-specific Market cards: the Market cards carrying the MILANO MOD trait (8 cards), excluded below. */
export function milanoSpecificCardsOf(pool: CardPool = PLAYABLE_CARDS): readonly MasteryCardEntry[] {
  return marketEntriesOf(pool)
    .filter((entry) => entry.milanoMod)
    .map(withoutMod);
}

/** The Mastery deck: the Market cards with the Milano-specific ones excluded (20 cards), one copy of each. */
export function masteryDeckOf(pool: CardPool = PLAYABLE_CARDS): readonly MasteryCardEntry[] {
  return marketEntriesOf(pool)
    .filter((entry) => !entry.milanoMod)
    .map(withoutMod);
}

/** The Mastery deck of the whole catalogue: the shared deck both Agents take from (one copy of each card). */
export const MASTERY_DECK: readonly MasteryCardEntry[] = masteryDeckOf();

/** One Mastery Card by id, with its printed Unit Cost; undefined for a Milano mod or any other card. */
export function masteryCardOf(cardId: CardId, pool: CardPool = PLAYABLE_CARDS): MasteryCardEntry | undefined {
  return masteryDeckOf(pool).find((entry) => String(entry.cardId) === String(cardId));
}

/** Whether a card is one of the Mastery deck. */
export function isMasteryCard(cardId: CardId, pool: CardPool = PLAYABLE_CARDS): boolean {
  return masteryCardOf(cardId, pool) !== undefined;
}
