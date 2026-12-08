/**
 * Building one Agent's starting deck: the hero's signature cards plus the fixed aspect starter package.
 *
 * A signature card is a card whose printed aspect tag names the hero's identity (`hero:<identity id>`), which the
 * game's own content data already records — so the only lists this module holds are the two packages.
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
  | { readonly ok: true; readonly deck: DeckContents }
  | { readonly ok: false; readonly problems: readonly string[] };

const poolIndex = (pool: CardPool): ReadonlyMap<string, AnyCard> =>
  new Map((Array.isArray(pool) ? pool : Object.values(pool)).map((card) => [String(card.id), card]));

/** A player card's printed aspect tag; encounter cards and identities have none. */
const aspectOf = (card: AnyCard | undefined): string | undefined =>
  card !== undefined && "aspect" in card ? card.aspect : undefined;

/** The Agent's forty cards: the hero's fifteen signature cards, then the package's twenty-five. */
export function startingDeckFor(request: StartingDeckRequest, pool: CardPool = PLAYABLE_CARDS): StartingDeckResult {
  const cards = poolIndex(pool);
  const identity = cards.get(String(request.identityCardId));
  if (!identity || identity.type !== "hero_identity") {
    return { ok: false, problems: [`${String(request.identityCardId)} is not a hero identity`] };
  }
  const precon = starterDeckFor(request.identityCardId);
  if (!precon) {
    return { ok: false, problems: [`${identity.name} has no precon to read signature cards from`] };
  }
  const signatureTag = heroAspect(request.identityCardId);
  const entries = new Map<string, DeckCardEntry>();
  const add = (cardId: CardId, quantity: number): void => {
    const key = String(cardId);
    const existing = entries.get(key);
    entries.set(key, { cardId, quantity: (existing?.quantity ?? 0) + quantity });
  };
  let signatureCount = 0;
  for (const entry of precon.cards) {
    if (aspectOf(cards.get(String(entry.cardId))) !== signatureTag) continue;
    add(entry.cardId, entry.quantity);
    signatureCount += entry.quantity;
  }
  if (signatureCount === 0) {
    return { ok: false, problems: [`${identity.name}'s signature cards are not tagged ${signatureTag}`] };
  }
  for (const cardId of starterPackageOf(request.aspect)) add(cardId, 1);

  const deck: DeckContents = {
    identityCardId: request.identityCardId,
    aspects: [request.aspect],
    cards: [...entries.values()],
  };
  const verdict = validateDeck(deck, pool);
  if (!verdict.ok) return { ok: false, problems: verdict.problems.map((problem) => problem.message) };
  return { ok: true, deck };
}
