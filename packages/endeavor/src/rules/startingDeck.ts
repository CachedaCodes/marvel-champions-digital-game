/**
 * Building one Agent's starting deck: the hero's signature cards plus the fixed aspect starter package.
 *
 * A signature card is a card whose printed aspect tag names the hero's identity (`hero:<identity id>`), which the
 * game's own content data already records — so the only lists this module holds are the two packages.
 *
 * `signatureCardsOf` is the one definition of the identity set, shared with `rules/deck.ts`: the run-level deck rebuilds
 * the signature half from it on every move, and Suit-Up cannot disagree with what a move would produce.
 */
import {
  PLAYABLE_CARDS,
  heroAspect,
  type AnyCard,
  type CardId,
  type DeckCardEntry,
  type DeckContents,
} from "@mc/content";
import { validateDeck, type CardPool } from "@mc/engine";
import { starterDeckFor } from "../data/starterDecks.js";
import { starterPackageOf, type StartingAspect } from "../data/starterPackages.js";

export interface StartingDeckRequest {
  readonly identityCardId: CardId;
  readonly aspect: StartingAspect;
}

export type StartingDeckResult =
  | {
      readonly ok: true;
      readonly deck: DeckContents;
      /** The package cards it dealt, one copy each: what Suit-Up turns into `deckAssets`. */
      readonly package: readonly CardId[];
    }
  | { readonly ok: false; readonly problems: readonly string[] };

/** Every card in a pool, by id. A pool is never edited once built, so it is indexed once: every deck move rebuilds a
 * deck through `signatureCardsOf`, and re-indexing thousands of cards each time was measurable in the engine (`#223`). */
const poolIndexes = new WeakMap<object, ReadonlyMap<string, AnyCard>>();
const poolIndex = (pool: CardPool): ReadonlyMap<string, AnyCard> => {
  let index = poolIndexes.get(pool);
  if (!index) {
    index = new Map((Array.isArray(pool) ? pool : Object.values(pool)).map((card) => [String(card.id), card]));
    poolIndexes.set(pool, index);
  }
  return index;
};

/** A player card's printed aspect tag; encounter cards and identities have none. */
const aspectOf = (card: AnyCard | undefined): string | undefined =>
  card !== undefined && "aspect" in card ? card.aspect : undefined;

/**
 * The hero's identity set at its printed quantities: the cards of its precon printed with its own symbol, in the precon's
 * order. Empty for an identity this build has no precon for.
 */
export function signatureCardsOf(identityCardId: CardId, pool: CardPool = PLAYABLE_CARDS): readonly DeckCardEntry[] {
  const cards = poolIndex(pool);
  const precon = starterDeckFor(identityCardId);
  if (!precon) return [];
  const signatureTag = heroAspect(identityCardId);
  const entries = new Map<string, DeckCardEntry>();
  for (const entry of precon.cards) {
    if (aspectOf(cards.get(String(entry.cardId))) !== signatureTag) continue;
    const key = String(entry.cardId);
    const existing = entries.get(key);
    entries.set(key, { cardId: entry.cardId, quantity: (existing?.quantity ?? 0) + entry.quantity });
  }
  return [...entries.values()];
}

/** The Agent's forty cards: the hero's fifteen signature cards, then the package's twenty-five. */
export function startingDeckFor(request: StartingDeckRequest, pool: CardPool = PLAYABLE_CARDS): StartingDeckResult {
  const cards = poolIndex(pool);
  const identity = cards.get(String(request.identityCardId));
  if (!identity || identity.type !== "hero_identity") {
    return { ok: false, problems: [`${String(request.identityCardId)} is not a hero identity`] };
  }
  if (!starterDeckFor(request.identityCardId)) {
    return { ok: false, problems: [`${identity.name} has no precon to read signature cards from`] };
  }
  const signature = signatureCardsOf(request.identityCardId, pool);
  if (signature.reduce((total, entry) => total + entry.quantity, 0) === 0) {
    return {
      ok: false,
      problems: [`${identity.name}'s signature cards are not tagged ${heroAspect(request.identityCardId)}`],
    };
  }

  const packageCards = starterPackageOf(request.aspect);
  const entries = new Map<string, DeckCardEntry>();
  const add = (cardId: CardId, quantity: number): void => {
    const key = String(cardId);
    const existing = entries.get(key);
    entries.set(key, { cardId, quantity: (existing?.quantity ?? 0) + quantity });
  };
  for (const entry of signature) add(entry.cardId, entry.quantity);
  for (const cardId of packageCards) add(cardId, 1);

  const deck: DeckContents = {
    identityCardId: request.identityCardId,
    aspects: [request.aspect],
    cards: [...entries.values()],
  };
  const verdict = validateDeck(deck, pool);
  if (!verdict.ok) return { ok: false, problems: verdict.problems.map((problem) => problem.message) };
  return { ok: true, deck, package: packageCards };
}
