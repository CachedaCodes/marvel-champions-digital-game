/**
 * The precons the mode reads a hero's signature cards from.
 *
 * Endeavor's starting deck is hero signature cards plus a fixed aspect package. The game already holds every hero's
 * precon (`StarterDeck`: identity, aspect(s) and card list with quantities), and a signature card is exactly a card
 * whose aspect tag names that identity (`hero:<identity id>`), so no second signature-card list is kept here.
 *
 * The aggregate is composed the way the client's own pool does (`packages/client/src/content/pool.ts`,
 * `POOL_STARTER_DECKS`): the Core Set's precons plus every wave's, plus the hero packs that ship outside a wave. A
 * hero whose precon is missing fails the tier coverage test rather than producing a short deck.
 */
import {
  CORE_STARTER_DECKS,
  ELEKTRA_STARTER_DECKS,
  FNE_STARTER_DECKS,
  IRON_FIST_STARTER_DECKS,
  JJ_STARTER_DECKS,
  LUKE_CAGE_STARTER_DECKS,
  WAVE1_STARTER_DECKS,
  WAVE2_STARTER_DECKS,
  WAVE3_STARTER_DECKS,
  WAVE4_STARTER_DECKS,
  WAVE5_STARTER_DECKS,
  WAVE6_STARTER_DECKS,
  WAVE7_STARTER_DECKS,
  WAVE8_STARTER_DECKS,
  WAVE9_STARTER_DECKS,
  WAVE10_STARTER_DECKS,
  WAVE11_STARTER_DECKS,
  type CardId,
  type StarterDeck,
} from "@mc/content";

export const STARTER_DECKS: readonly StarterDeck[] = [
  ...CORE_STARTER_DECKS,
  ...WAVE1_STARTER_DECKS,
  ...WAVE2_STARTER_DECKS,
  ...WAVE3_STARTER_DECKS,
  ...WAVE4_STARTER_DECKS,
  ...WAVE5_STARTER_DECKS,
  ...WAVE6_STARTER_DECKS,
  ...WAVE7_STARTER_DECKS,
  ...WAVE8_STARTER_DECKS,
  ...WAVE9_STARTER_DECKS,
  ...WAVE10_STARTER_DECKS,
  ...WAVE11_STARTER_DECKS,
  ...FNE_STARTER_DECKS,
  ...JJ_STARTER_DECKS,
  ...LUKE_CAGE_STARTER_DECKS,
  ...ELEKTRA_STARTER_DECKS,
  ...IRON_FIST_STARTER_DECKS,
];

const BY_IDENTITY: ReadonlyMap<string, StarterDeck> = new Map(
  STARTER_DECKS.map((deck) => [String(deck.identityCardId), deck]),
);

/** The precon whose identity is `identityCardId`, or `undefined` when the hero has none. */
export function starterDeckFor(identityCardId: CardId): StarterDeck | undefined {
  return BY_IDENTITY.get(String(identityCardId));
}
