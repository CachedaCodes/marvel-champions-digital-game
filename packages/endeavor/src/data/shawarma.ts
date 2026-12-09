/**
 * Shawarma, the finite reward the Reward Table's best cells name.
 *
 * The card is Mad Titan's Shadow's `Shawarma` (`21183`): a Basic resource card, `Max 1 per deck`, printed for the campaign
 * rather than standard deckbuilding. Endeavor hands copies out as Assets, so a copy joins General Assets with source
 * `"shawarma"` and never touches the Asset Pool (it is not one of page 14's buckets).
 *
 * The rulebook never prints how many copies the campaign holds (printed pp. 5–7 name the result but no count). Ten is the
 * owner's decision (2026-12-09), matching the companion's count and the physical supply; an exhausted Shawarma result pays
 * 100 XP Compensation like any other empty reward, per printed p. 5.
 */
import { cardId, type CardId } from "@mc/content";

/** The card a Shawarma result awards. */
export const SHAWARMA_CARD_ID: CardId = cardId("21183");

/** Copies a run shares for the whole campaign: finite, outside the Asset Pool. */
export const SHAWARMA_SUPPLY = 10;
