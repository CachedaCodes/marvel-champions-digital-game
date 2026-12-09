/**
 * The SHIELD Tech display: the eight campaign upgrades Sinister Motives prints (rulebook v2.2, "Tech", printed p. 10).
 *
 * They are one physical display, never consumed: a card is either in the display or in one Agent's deck, and the two
 * Agents can never hold the same one. The mode therefore stores what each Agent holds (`HeldTech`) and derives the
 * display from this constant, instead of storing a list of eight that could drift.
 *
 * Each is Basic, `permanent` (so it never counts toward the deck's 40–50, RRG v1.8 p. 49) and prints `deckLimit: 1`. Its
 * `flipSide` is the Enhanced face a second consecutive loss may flip it to; the engine already turns a granted copy over
 * at setup (`CampaignSeatInput.grantFaces`, MC27 p. 22's Enhanced side).
 */
import { cardId, type CardId } from "@mc/content";

/** The eight cards of the display, in collector-number order (27182A–27189A). */
export const TECH_DISPLAY: readonly CardId[] = [
  cardId("27182a"),
  cardId("27183a"),
  cardId("27184a"),
  cardId("27185a"),
  cardId("27186a"),
  cardId("27187a"),
  cardId("27188a"),
  cardId("27189a"),
];

/** Whether `cardId` is one of the display's eight. */
export function isTechCard(cardId: CardId): boolean {
  return TECH_DISPLAY.some((candidate) => String(candidate) === String(cardId));
}
