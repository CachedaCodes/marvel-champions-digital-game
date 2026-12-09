/**
 * Suit-Up: turning two hero-and-Aspect choices into a run.
 *
 * The rulebook's third step picks two different Tier-C heroes, one with Aggression and the other with Protection.
 * Everything else a run needs at this point follows from that: each Agent's deck is built (signature cards plus the
 * package) and judged by the game's own deck rules, so an illegal starting deck is a data bug that fails loudly here
 * instead of at the first game.
 *
 * A pure function of its request and the card pool: no clock, no randomness beyond the seed it is handed, so two
 * identical Suit-Ups produce identical runs (bar the ids, which a caller may supply).
 */
import { PLAYABLE_CARDS, type CardId } from "@mc/content";
import { createRng, type CardPool } from "@mc/engine";
import { STARTING_ASPECTS, type StartingAspect } from "../data/starterPackages.js";
import { heroDecksByTier, heroTierOf } from "../data/heroTiers.js";
import { emptyHeroDocument } from "../rules/influence.js";
import { SHAWARMA_SUPPLY } from "../data/shawarma.js";
import { printedAssetPool } from "../rules/pool.js";
import { unrestockedShop } from "../rules/shop.js";
import { startingDeckFor } from "../rules/startingDeck.js";
import { randomToken } from "./tokens.js";
import {
  ENDEAVOR_MODE_VERSION,
  ENDEAVOR_RECORD_SCHEMA,
  type EndeavorAgent,
  type EndeavorRun,
  type HeroDocument,
} from "./types.js";

export type { StartingAspect };

export interface SuitUpChoice {
  readonly hero: CardId;
  readonly aspect: StartingAspect;
}

export interface SuitUpRequest {
  /** Both Agents' choices; exactly two, in seat order (A1, A2). */
  readonly agents: readonly [SuitUpChoice, SuitUpChoice];
  readonly seed: number;
  /** ISO 8601, supplied by the caller so the module never reads a clock. */
  readonly now: string;
  /** Supply these when the caller owns the identity (tests, an import); otherwise they are generated. */
  readonly id?: string;
  readonly writeId?: string;
}

export type SuitUpResult =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly string[] };

const nameOf = (pool: CardPool, identityCardId: CardId): string => {
  const identity = (Array.isArray(pool) ? pool : Object.values(pool)).find(
    (card) => String(card.id) === String(identityCardId),
  );
  return identity && identity.type === "hero_identity" ? identity.name : String(identityCardId);
};

/** "Black Widow & Hulk · 2026-12-08" — automatic, and the reason a run needs no rename. */
export function runNameOf(first: string, second: string, now: string): string {
  return `${first} & ${second} · ${now.slice(0, 10)}`;
}

/**
 * The support decks at Suit-Up: every hero deck once, in the table's order, less the two starting heroes (they are in
 * R-01/Tier C instead). The Hero Lock comment lives on `Candidate`; the deck is one copy of each hero, shared by both
 * Agents (printed p. 8).
 */
function influenceDeckWithout(chosen: readonly CardId[]) {
  const taken = new Set(chosen.map((cardId_) => String(cardId_)));
  const byTier = heroDecksByTier();
  return {
    byTier: {
      C: byTier.C.filter((hero) => !taken.has(String(hero))),
      B: byTier.B.filter((hero) => !taken.has(String(hero))),
      A: byTier.A.filter((hero) => !taken.has(String(hero))),
      S: byTier.S.filter((hero) => !taken.has(String(hero))),
    },
  };
}

export function suitUp(request: SuitUpRequest, pool: CardPool = PLAYABLE_CARDS): SuitUpResult {
  const problems: string[] = [];
  const [first, second] = request.agents;
  if (request.agents.length !== 2) problems.push("a run has exactly two Agents");
  if (String(first.hero) === String(second.hero)) problems.push("the two Agents must choose different heroes");
  if (first.aspect === second.aspect) problems.push("the two Agents must choose different starting Aspects");
  for (const choice of request.agents) {
    if (!STARTING_ASPECTS.includes(choice.aspect)) {
      problems.push(`${String(choice.aspect)} is not a starting Aspect`);
    }
    const tier = heroTierOf(choice.hero);
    if (tier === undefined) problems.push(`${nameOf(pool, choice.hero)} has no Hero Tier, so it cannot be recruited`);
    else if (tier !== "C")
      problems.push(`${nameOf(pool, choice.hero)} is Tier ${tier}: Suit-Up recruits Tier-C heroes`);
  }
  if (problems.length > 0) return { ok: false, problems };

  const deckResults = request.agents.map((choice) =>
    startingDeckFor({ identityCardId: choice.hero, aspect: choice.aspect }, pool),
  );
  for (const [index, result] of deckResults.entries()) {
    if (!result.ok) problems.push(...result.problems.map((problem) => `Agent ${index + 1}: ${problem}`));
  }
  if (problems.length > 0) return { ok: false, problems };

  const agents: EndeavorAgent[] = request.agents.map((choice, index) => {
    const built = deckResults[index];
    if (!built?.ok) throw new Error("unreachable: a failed deck was already reported");
    // The starting hero is written into R-01/Tier C; every other cell waits for a win and a recruit.
    const document = emptyHeroDocument();
    const heroDocument: HeroDocument = { ...document, 1: { ...document[1], C: { recruit: choice.hero } } };
    return {
      id: index === 0 ? "A1" : "A2",
      identityCardId: choice.hero,
      startingAspect: choice.aspect,
      deck: built.deck,
      // The package is dealt as owned Assets, one copy each, and taken from nowhere: the Asset Pool keeps its printed
      // quantities, so an Agent may own a title the pool also holds (the owner's three-Haymakers case).
      deckAssets: built.package.map((cardId) => ({ cardId, cardTier: null, source: "package" as const })),
      xp: 0,
      unlockedAspects: ["basic", choice.aspect],
      generalAssets: [],
      // No Encounter has been lost: the display holds all eight Tech cards.
      shieldTech: null,
      lossesInARow: 0,
      heroDocument,
    };
  });

  const [agentA, agentB] = agents;
  if (!agentA || !agentB) throw new Error("unreachable: Suit-Up always seats two Agents");

  const run: EndeavorRun = {
    schemaVersion: ENDEAVOR_RECORD_SCHEMA,
    modeVersion: ENDEAVOR_MODE_VERSION,
    id: request.id ?? randomToken(),
    name: runNameOf(nameOf(pool, agentA.identityCardId), nameOf(pool, agentB.identityCardId), request.now),
    createdAt: request.now,
    seed: request.seed,
    revision: 1,
    writeId: request.writeId ?? randomToken(),
    agents: [agentA, agentB],
    // A run is complete the moment it exists: the pool is stocked, the Shawarma supply is full, the shop is empty and
    // the RNG sits at the seed. The influence decks hold one hero per deck except the two the Agents chose.
    shared: {
      assetPool: printedAssetPool(),
      shop: unrestockedShop(),
      shawarma: SHAWARMA_SUPPLY,
      rng: createRng(request.seed),
      rolls: [],
      influenceDeck: influenceDeckWithout(request.agents.map((choice) => choice.hero)),
      candidates: [],
    },
    // Suit-Up is the run's beginning, not a decision inside it: nothing has been bought or moved yet.
    history: [],
    // No Encounter has been launched: the map is the next step.
    activeAttempt: null,
    // Nothing has been won yet: the first settlement draft arrives with a finished Encounter.
    pendingSettlement: null,
    // No Encounter has been settled yet, so no reset is owed.
    debrief: null,
  };
  return { ok: true, run };
}
