/**
 * The run-level deck: building an Agent's deck from its owned Assets, moving an Asset in and out of it, and judging it.
 *
 * The run is the authority on a run deck, not the engine's `validateDeck`: an Endeavor deck may hold several Aspects
 * (`docs/endeavor-mode-design.md` §5.6), which a single-Aspect deck rule refuses outright. What the engine still owns is
 * the *meaning* of the rules — `isPermanentCard`, `cardOfferedToDeck`, `uniqueLabel`, the copy limit and the 40–50 range —
 * so this module reads those instead of restating them. Ticket 05 runs the engine's own validator on the assembled seat as
 * a second opinion, with the off-Aspect cards granted.
 *
 * Three invariants hold after every write, and each is pinned by a test:
 *
 * 1. `deckOf(agent, loadout, pool)` equals `agent.deck` for the loadout its stored deck was built with. The deck is
 *    stored, not derived at play time, so a game reads one `DeckContents`; every move rewrites it from `deckAssets`
 *    plus the Agent's Mastery loadout (ticket 23), which lives in the history events, never in `deckAssets` — the
 *    stored deck is its cache, rebuilt from those two sources so a rebuild can never count a card twice. The loadout
 *    is a required argument everywhere a deck is built or judged: a caller who has not derived it cannot silently
 *    build a deck without it (`[]` is a statement that the Agent truly has none).
 * 2. Every owned Asset is in exactly one of `deckAssets` and `generalAssets`. Nothing is owned by being in the deck alone.
 * 3. No move touches the run's RNG: purchases and deck edits are decisions, and Restock stays the only draw.
 */
import {
  PLAYABLE_CARDS,
  type AnyCard,
  type CardId,
  type CoreAspect,
  type DeckCardEntry,
  type DeckContents,
  type HeroIdentityCard,
} from "@mc/content";
import {
  CHOOSABLE_ASPECTS,
  DECK_COPY_LIMIT,
  DECK_MAX_CARDS,
  DECK_MIN_CARDS,
  cardOfferedToDeck,
  isPermanentCard,
  isUnique,
  uniqueLabel,
  type CardPool,
} from "@mc/engine";
import type { AgentId, EndeavorAgent, EndeavorRun, OwnedAsset } from "../run/types.js";
import type { DeckMoveProblemCode, EndeavorProblem, RunDeckProblemCode } from "./problems.js";
import { signatureCardsOf } from "./startingDeck.js";
import { withEvent } from "./events.js";
import { loadoutOf } from "./mastery.js";

/** Every card in a pool, by id, whichever shape the pool is given in. A pool is never edited once built, so it is
 * indexed once and reused by every row of the deck screen (`#223`'s lesson in the engine's own deck index). */
const poolIndexes = new WeakMap<object, ReadonlyMap<string, AnyCard>>();
const poolIndex = (pool: CardPool): ReadonlyMap<string, AnyCard> => {
  let index = poolIndexes.get(pool);
  if (!index) {
    index = new Map((Array.isArray(pool) ? pool : Object.values(pool)).map((card) => [String(card.id), card]));
    poolIndexes.set(pool, index);
  }
  return index;
};

const cardNameOf = (cards: ReadonlyMap<string, AnyCard>, cardId: CardId): string =>
  cards.get(String(cardId))?.name ?? String(cardId);

const agentLabel = (agent: EndeavorAgent): string => (agent.id === "A1" ? "Agent 1" : "Agent 2");

/** The Aspects an Agent has unlocked, as the engine's deck rules name them: Basic is handled by the rule itself. */
const choosableUnlocks = (agent: EndeavorAgent): readonly CoreAspect[] =>
  agent.unlockedAspects.filter((aspect): aspect is CoreAspect =>
    (CHOOSABLE_ASPECTS as readonly string[]).includes(aspect),
  );

/**
 * The Agent's deck as it must be stored: the identity set at its printed quantities, then one line per owned Asset in the
 * deck, aggregated by card id in first-appearance order. Suit-Up and every move go through this, so the stored deck and the
 * Assets cannot disagree. `masteryCardIds` is required — the Agent's derived loadout, or `[]` where there is none —
 * so no caller can build a deck that silently drops equipped Mastery Cards.
 */
export function deckOf(
  agent: EndeavorAgent,
  masteryCardIds: readonly CardId[],
  pool: CardPool = PLAYABLE_CARDS,
): DeckContents {
  const lines = new Map<string, DeckCardEntry>();
  const add = (cardId: CardId, quantity: number): void => {
    const key = String(cardId);
    const existing = lines.get(key);
    lines.set(key, { cardId, quantity: (existing?.quantity ?? 0) + quantity });
  };
  for (const entry of signatureCardsOf(agent.identityCardId, pool)) add(entry.cardId, entry.quantity);
  for (const asset of agent.deckAssets) add(asset.cardId, 1);
  // The equipped Mastery Cards (ticket 23): derived from the run's history by the caller, never owned Assets, so
  // they join the deck here and only here — a rebuild from these sources counts each exactly once.
  for (const cardId of masteryCardIds) add(cardId, 1);
  // The held SHIELD Tech card is campaign state, not an Asset: it joins the deck here and leaves it the same way, so no
  // owned-Asset list ever holds it and no sell or return-to-pool path can reach it (ticket 07).
  if (agent.shieldTech) add(agent.shieldTech.cardId, 1);
  return {
    identityCardId: agent.identityCardId,
    aspects: [agent.startingAspect],
    cards: [...lines.values()],
  };
}

/**
 * How many cards a deck counts toward the 40–50 range: every line, less the printed permanents, which RRG v1.8 p. 49
 * leaves out ("The identity card and any cards with the permanent keyword are not counted as part of this number"). The
 * identity is not a line at all. A card this build cannot name counts: an unknown card cannot be permanent.
 */
export function countedCardsOf(deck: DeckContents, pool: CardPool = PLAYABLE_CARDS): number {
  const cards = poolIndex(pool);
  return deck.cards.reduce((total, line) => {
    const card = cards.get(String(line.cardId));
    return total + (card !== undefined && isPermanentCard(card) ? 0 : line.quantity);
  }, 0);
}

export type RunDeckValidation =
  | { readonly ok: true }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<RunDeckProblemCode>[] };

/**
 * How many copies of one title a deck may hold, the engine's own reading (`maxCopies` in `@mc/engine`): one for a unique
 * card, otherwise three lowered by every line's printed "Max N per deck". `null` when a line's data cannot say, which is
 * a content bug the caller falls back to the three-copy rule for.
 */
function copyLimitOf(cards: readonly AnyCard[]): number | null {
  if (cards.some((card) => isUnique(card))) return 1;
  let limit = DECK_COPY_LIMIT;
  for (const card of cards) {
    const deckLimit = "deckLimit" in card ? card.deckLimit : undefined;
    if (!Number.isInteger(deckLimit) || (deckLimit as number) < 1) return null;
    limit = Math.min(limit, deckLimit as number);
  }
  return limit;
}

/**
 * Whether an Agent's deck is legal under the rules ticket 02 settled: owned, on an allowed Aspect, the identity set at its
 * printed quantities, 40–50 counted cards, and at most three copies of any title. Every problem is reported, not just the
 * first, so a screen can say everything that is wrong at once. `masteryCardIds` is required — the Agent's derived
 * loadout, or `[]` where there is none — so a deck carrying equipped Mastery Cards is never judged without them.
 */
export function validateRunDeck(
  agent: EndeavorAgent,
  masteryCardIds: readonly CardId[],
  pool: CardPool = PLAYABLE_CARDS,
): RunDeckValidation {
  const cards = poolIndex(pool);
  const identity = cards.get(String(agent.identityCardId));
  if (!identity || identity.type !== "hero_identity") {
    return {
      ok: false,
      problems: [
        {
          code: "identity_missing",
          message: `The card pool does not hold ${String(agent.identityCardId)} as a hero identity.`,
        },
      ],
    };
  }
  return validateAgainst(agent, identity, cards, pool, masteryCardIds);
}

function validateAgainst(
  agent: EndeavorAgent,
  identity: HeroIdentityCard,
  cards: ReadonlyMap<string, AnyCard>,
  pool: CardPool,
  masteryCardIds: readonly CardId[],
): RunDeckValidation {
  const problems: EndeavorProblem<RunDeckProblemCode>[] = [];
  const signature = signatureCardsOf(agent.identityCardId, pool);
  const signatureIds = new Set(signature.map((entry) => String(entry.cardId)));
  const ownedIds = new Set([
    ...agent.deckAssets.map((asset) => String(asset.cardId)),
    ...agent.generalAssets.map((asset) => String(asset.cardId)),
    // The held Tech card is owned by being held: it is in the deck without being an Asset (ticket 07).
    ...(agent.shieldTech ? [String(agent.shieldTech.cardId)] : []),
    // The equipped Mastery Cards are held the same way (ticket 23): derived from the history, in the deck
    // without being Assets, so the caller names the Agent's loadout here.
    ...masteryCardIds.map((cardId) => String(cardId)),
  ]);
  const masteryIds = new Set(masteryCardIds.map((cardId) => String(cardId)));

  // 1. Ownership: a deck line is one the Agent may have, never a card conjured into the list.
  const unowned = agent.deck.cards
    .filter((line) => !signatureIds.has(String(line.cardId)) && !ownedIds.has(String(line.cardId)))
    .map((line) => cardNameOf(cards, line.cardId));
  if (unowned.length > 0) {
    problems.push({
      code: "not_owned",
      message: `The deck holds ${unowned.join(", ")}, which this ${agentLabel(agent)} does not own.`,
    });
  }

  // 2. The Aspect gate: Basic, an unlocked Aspect, or the hero's own printed deckbuilding rule. The identity set is the
  // hero's own cards and is never gated.
  const chosen = choosableUnlocks(agent);
  const locked = agent.deck.cards
    .filter((line) => {
      if (signatureIds.has(String(line.cardId))) return false;
      // The held SHIELD Tech card is a campaign grant: `specificTo` an encounter set, so the ordinary offer rule
      // refuses it, while the campaign is exactly what makes it legal (RRG v1.8 p. 11; ticket 07).
      if (agent.shieldTech && String(line.cardId) === String(agent.shieldTech.cardId)) return false;
      // An equipped Mastery Card likewise joins by the campaign's own rule (ticket 23), whatever its Aspect or
      // campaign set: the loadout, not the deckbuilding offer, is what admits it.
      if (masteryIds.has(String(line.cardId))) return false;
      const card = cards.get(String(line.cardId));
      return card !== undefined && !cardOfferedToDeck(card, identity, chosen).offered;
    })
    .map((line) => cardNameOf(cards, line.cardId));
  if (locked.length > 0) {
    problems.push({
      code: "aspect_locked",
      message: `${locked.join(", ")} ${locked.length === 1 ? "is" : "are"} not Basic, not an unlocked Aspect, and not allowed by this hero.`,
    });
  }

  // 3. Size. Identity and permanents do not count (RRG v1.8 p. 49).
  const counted = countedCardsOf(agent.deck, pool);
  if (counted < DECK_MIN_CARDS) {
    problems.push({
      code: "deck_too_small",
      message: `The deck has ${counted} counted cards; it must have at least ${DECK_MIN_CARDS} (the identity and permanent cards do not count).`,
    });
  } else if (counted > DECK_MAX_CARDS) {
    problems.push({
      code: "deck_too_large",
      message: `The deck has ${counted} counted cards; it must have at most ${DECK_MAX_CARDS} (the identity and permanent cards do not count).`,
    });
  }

  // 4. Copies by title (RRG v1.8 "Copy", p. 13): different ids of one title are copies of each other, and the identity
  // set is governed by its own printed quantities instead. The cap is the engine's own — three, lowered by a printed
  // "Max N per deck", and one for a unique card — so a run deck legal here is legal to the engine at seat assembly.
  const byTitle = new Map<string, { title: string; quantity: number; cards: AnyCard[] }>();
  for (const line of agent.deck.cards) {
    if (signatureIds.has(String(line.cardId))) continue;
    const card = cards.get(String(line.cardId));
    if (!card) continue;
    const title = uniqueLabel(card);
    const group = byTitle.get(title);
    if (group) {
      group.quantity += line.quantity;
      group.cards.push(card);
    } else {
      byTitle.set(title, { title, quantity: line.quantity, cards: [card] });
    }
  }
  for (const group of byTitle.values()) {
    const limit = copyLimitOf(group.cards) ?? DECK_COPY_LIMIT;
    if (group.quantity > limit) {
      problems.push({
        code: "too_many_copies",
        message: `The deck holds ${group.quantity} copies of ${group.title}; ${
          limit === 1 ? "only 1 copy" : `no more than ${limit} copies`
        } may be in it.`,
      });
    }
  }

  // 5. The identity set, at exactly its printed quantities: it is compulsory, and no copy of it may be cut.
  const quantityOf = (cardId: CardId): number =>
    agent.deck.cards
      .filter((line) => String(line.cardId) === String(cardId))
      .reduce((total, line) => total + line.quantity, 0);
  const mismatched = signature.find((entry) => quantityOf(entry.cardId) !== entry.quantity);
  if (mismatched) {
    problems.push({
      code: "identity_set_mismatch",
      message: `${cardNameOf(cards, mismatched.cardId)} must be in the deck at its printed quantity of ${mismatched.quantity}.`,
    });
  }

  return problems.length === 0 ? { ok: true } : { ok: false, problems };
}

/** One Asset as the run stores it: two copies of a pool card are two Assets with the same three fields. */
const sameAsset = (left: OwnedAsset, right: OwnedAsset): boolean =>
  String(left.cardId) === String(right.cardId) && left.cardTier === right.cardTier && left.source === right.source;

/** Where one owned Asset sits in a list of copies; -1 when it is not there. Selling needs the same identity rule. */
export const indexOfOwnedAsset = (assets: readonly OwnedAsset[], asset: OwnedAsset): number =>
  assets.findIndex((candidate) => sameAsset(candidate, asset));

const without = (assets: readonly OwnedAsset[], index: number): readonly OwnedAsset[] =>
  assets.filter((_asset, at) => at !== index);

/** The run with one Agent replaced (and, when given, a new event log). */
function withAgent(
  run: EndeavorRun,
  index: number,
  agent: EndeavorAgent,
  history: EndeavorRun["history"] = run.history,
): EndeavorRun {
  const agents = run.agents.map((current, at) => (at === index ? agent : current)) as [EndeavorAgent, EndeavorAgent];
  return { ...run, agents, history };
}

/** The settled refusal shape of a move. */
export type DeckMoveOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<DeckMoveProblemCode>[] };

/** Where an Agent sits in a run; typed `AgentId` means it is always there, so a miss is a bug and not a refusal. */
function seatOf(run: EndeavorRun, agentId: AgentId): number {
  const index = run.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) throw new Error(`unreachable: ${agentId} is not seated in this run`);
  return index;
}

/**
 * Moves one owned Asset from General Assets into the Agent's deck. Refused unless the Asset is there and the resulting deck
 * is legal — so a stored run is never at 39 or 51 cards, never over the copy cap, and never holds a locked Aspect.
 */
export function equipAsset(
  run: EndeavorRun,
  agentId: AgentId,
  asset: OwnedAsset,
  at: string,
  pool: CardPool = PLAYABLE_CARDS,
): DeckMoveOutcome {
  const index = seatOf(run, agentId);
  const agent = run.agents[index]!;
  const placed = indexOfOwnedAsset(agent.generalAssets, asset);
  if (placed < 0) {
    return {
      ok: false,
      problems: [
        {
          code: "not_in_general_assets",
          message: `${cardNameOf(poolIndex(pool), asset.cardId)} is not in ${agentLabel(agent)}'s General Assets.`,
        },
      ],
    };
  }
  const next: EndeavorAgent = {
    ...agent,
    deckAssets: [...agent.deckAssets, agent.generalAssets[placed]!],
    generalAssets: without(agent.generalAssets, placed),
  };
  // The loadout derives from the history, the one source every rebuild in the package reads (ticket 23) — never
  // reconstructed from the stored deck cache this move is about to rewrite.
  const masteryCardIds = loadoutOf(run, agentId);
  const candidate: EndeavorAgent = { ...next, deck: deckOf(next, masteryCardIds, pool) };
  const verdict = validateRunDeck(candidate, masteryCardIds, pool);
  if (!verdict.ok) return { ok: false, problems: verdict.problems };

  const history = withEvent(run.history, {
    at,
    kind: "equip",
    agent: agentId,
    result: `${agentLabel(agent)} equipped ${cardNameOf(poolIndex(pool), asset.cardId)}.`,
    detail: { cardId: asset.cardId, cardTier: asset.cardTier, source: asset.source },
  });
  return { ok: true, run: withAgent(run, index, candidate, history) };
}

/**
 * Moves one owned Asset out of the Agent's deck into General Assets — the same operation a bought card will take in
 * reverse, and the one an Agent uses to cut a starter card down to the 40-card floor. Refused when it would leave the deck
 * illegal; the identity set is not an Asset, so no move can reach it.
 */
export function unequipAsset(
  run: EndeavorRun,
  agentId: AgentId,
  asset: OwnedAsset,
  at: string,
  pool: CardPool = PLAYABLE_CARDS,
): DeckMoveOutcome {
  const index = seatOf(run, agentId);
  const agent = run.agents[index]!;
  const placed = indexOfOwnedAsset(agent.deckAssets, asset);
  if (placed < 0) {
    return {
      ok: false,
      problems: [
        {
          code: "not_in_deck",
          message: `${cardNameOf(poolIndex(pool), asset.cardId)} is not in ${agentLabel(agent)}'s deck.`,
        },
      ],
    };
  }
  const next: EndeavorAgent = {
    ...agent,
    deckAssets: without(agent.deckAssets, placed),
    generalAssets: [...agent.generalAssets, agent.deckAssets[placed]!],
  };
  const masteryCardIds = loadoutOf(run, agentId);
  const candidate: EndeavorAgent = { ...next, deck: deckOf(next, masteryCardIds, pool) };
  const verdict = validateRunDeck(candidate, masteryCardIds, pool);
  if (!verdict.ok) return { ok: false, problems: verdict.problems };

  const history = withEvent(run.history, {
    at,
    kind: "unequip",
    agent: agentId,
    result: `${agentLabel(agent)} moved ${cardNameOf(poolIndex(pool), asset.cardId)} to General Assets.`,
    detail: { cardId: asset.cardId, cardTier: asset.cardTier, source: asset.source },
  });
  return { ok: true, run: withAgent(run, index, candidate, history) };
}
