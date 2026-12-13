/**
 * Trading between the Agents, and swapping learned Aspects (rulebook v2.2, printed p. 10): "Agents may trade both
 * assets and XP freely. It is not required to be an even trade." No limit, cost or evenness is printed, and gifts are
 * legal, so each movement is confirmed on its own — there is no cart to keep atomic.
 *
 * Only Inventory (General Assets) moves: a decked Asset is unequipped on the deck screen first, which keeps every
 * intermediate state legal. Swap Aspects exchanges each Agent's **learned** Aspects — the unlocked Aspects beyond Basic
 * and that Agent's starting Aspect, which never moves — and is refused before confirming when either Agent's current
 * deck would become illegal, judged on the hypothetical post-swap Agents with the launch's own two deck checks.
 *
 * A movement is a decision, not a draw and not a grant: no die is rolled, no Supply bucket changes, and one
 * `trade-asset`, `trade-xp` or `swap-aspects` event records it, so the Assets checklist (ticket 21), which replays
 * grants, is unaffected.
 */
import { PLAYABLE_CARDS, type AnyCard, type CardId } from "@mc/content";
import type { CardPool } from "@mc/engine";
import type { PoolAspect } from "../data/assetPool.js";
import type {
  AgentId,
  EndeavorAgent,
  EndeavorRun,
  OwnedAsset,
  SwapAspectsDetail,
  TradeAssetDetail,
  TradeXpDetail,
} from "../run/types.js";
import { indexOfOwnedAsset, validateRunDeck } from "./deck.js";
import { withEvent } from "./events.js";
import { loadoutOf } from "./mastery.js";
import { REALITY_NUMBERS, playableHeroesOf } from "./influence.js";
import { deployedAgentOf, engineDeckProblems, seatOf } from "./launch.js";
import type { EndeavorProblem, TradeProblemCode } from "./problems.js";

const ASPECT_LABEL: Readonly<Record<PoolAspect, string>> = {
  basic: "Basic",
  protection: "Protection",
  leadership: "Leadership",
  aggression: "Aggression",
  justice: "Justice",
};

const agentLabel = (agent: EndeavorAgent): string => (agent.id === "A1" ? "Agent 1" : "Agent 2");

/** Every card in a pool, by id, indexed once and reused — the deck module's own habit. */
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

/** Where an Agent sits in a run; typed `AgentId` means it is always there, so a miss is a bug and not a refusal. */
function seatOfRun(run: EndeavorRun, agentId: AgentId): number {
  const index = run.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) throw new Error(`unreachable: ${agentId} is not seated in this run`);
  return index;
}

const attemptRefusal = (): TradeCheck<never> => ({
  ok: false,
  problems: [
    {
      code: "attempt_in_progress",
      message: "An Encounter is in progress. The Helicarrier's actions wait until it is settled.",
    },
  ],
});

export type TradeCheck<Detail> =
  | { readonly ok: true; readonly detail: Detail }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<TradeProblemCode>[] };

export type TradeOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<TradeProblemCode>[] };

const without = (assets: readonly OwnedAsset[], index: number): readonly OwnedAsset[] =>
  assets.filter((_asset, at) => at !== index);

/**
 * An Agent's learned Aspects (GLOSSARY): the unlocked Aspects beyond Basic and their starting Aspect. What Swap
 * Aspects exchanges, whole.
 */
export function learnedAspectsOf(agent: EndeavorAgent): readonly string[] {
  return agent.unlockedAspects.filter((aspect) => aspect !== "basic" && aspect !== agent.startingAspect);
}

export type TradeAssetCheck = TradeCheck<{
  readonly fromIndex: number;
  readonly toIndex: number;
  readonly placed: number;
}>;

/**
 * Whether one Asset may move from the giver's General Assets to the other Agent: no Encounter in progress, another
 * Agent receiving, and the copy in General Assets — in the deck it must be unequipped first. Pure, so a screen can
 * dim a Trade button with the same sentence a refused movement would print.
 */
export function tradeAssetCheck(
  run: EndeavorRun,
  fromId: AgentId,
  toId: AgentId,
  asset: OwnedAsset,
  pool: CardPool = PLAYABLE_CARDS,
): TradeAssetCheck {
  if (run.activeAttempt !== null) return attemptRefusal();
  const fromIndex = seatOfRun(run, fromId);
  const toIndex = seatOfRun(run, toId);
  const from = run.agents[fromIndex]!;
  if (fromId === toId) {
    return {
      ok: false,
      problems: [{ code: "same_agent", message: `${agentLabel(from)} cannot trade with themselves.` }],
    };
  }
  const placed = indexOfOwnedAsset(from.generalAssets, asset);
  if (placed >= 0) return { ok: true, detail: { fromIndex, toIndex, placed } };
  const name = cardNameOf(poolIndex(pool), asset.cardId);
  if (indexOfOwnedAsset(from.deckAssets, asset) >= 0) {
    return {
      ok: false,
      problems: [
        {
          code: "asset_in_deck",
          message: `${name} is in ${agentLabel(from)}'s deck. Unequip it on the deck screen before trading it.`,
        },
      ],
    };
  }
  return {
    ok: false,
    problems: [
      {
        code: "asset_not_in_general_assets",
        message: `${name} is not in ${agentLabel(from)}'s General Assets.`,
      },
    ],
  };
}

/**
 * Moves one General Asset to the other Agent: the copy leaves the giver's General Assets and joins the receiver's,
 * decks and Supply untouched, and one `trade-asset` event records the giver, the receiver and the copy.
 */
export function tradeAsset(
  run: EndeavorRun,
  fromId: AgentId,
  toId: AgentId,
  asset: OwnedAsset,
  at: string,
  pool: CardPool = PLAYABLE_CARDS,
): TradeOutcome {
  const checked = tradeAssetCheck(run, fromId, toId, asset, pool);
  if (!checked.ok) return checked;
  const { fromIndex, toIndex, placed } = checked.detail;
  const from = run.agents[fromIndex]!;
  const to = run.agents[toIndex]!;
  const moved = from.generalAssets[placed]!;
  const nextFrom: EndeavorAgent = { ...from, generalAssets: without(from.generalAssets, placed) };
  const nextTo: EndeavorAgent = { ...to, generalAssets: [...to.generalAssets, moved] };
  const name = cardNameOf(poolIndex(pool), asset.cardId);
  const detail: TradeAssetDetail = {
    from: fromId,
    to: toId,
    cardId: asset.cardId,
    cardTier: asset.cardTier,
    source: asset.source,
  };
  const history = withEvent(run.history, {
    at,
    kind: "trade-asset",
    agent: fromId,
    result: `${agentLabel(from)} traded ${name} to ${agentLabel(to)}.`,
    detail,
  });
  const agents = run.agents.map((current, seat) =>
    seat === fromIndex ? nextFrom : seat === toIndex ? nextTo : current,
  ) as [EndeavorAgent, EndeavorAgent];
  return { ok: true, run: { ...run, agents, history } };
}

export type TradeXpCheck = TradeCheck<{ readonly fromIndex: number; readonly toIndex: number }>;

/**
 * Whether XP may move from the giver to the other Agent: no Encounter in progress, another Agent receiving, a whole
 * positive amount, and no more than the giver holds — a balance never goes negative.
 */
export function tradeXpCheck(run: EndeavorRun, fromId: AgentId, toId: AgentId, amount: number): TradeXpCheck {
  if (run.activeAttempt !== null) return attemptRefusal();
  const fromIndex = seatOfRun(run, fromId);
  const toIndex = seatOfRun(run, toId);
  const from = run.agents[fromIndex]!;
  if (fromId === toId) {
    return {
      ok: false,
      problems: [{ code: "same_agent", message: `${agentLabel(from)} cannot trade with themselves.` }],
    };
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    return {
      ok: false,
      problems: [{ code: "invalid_amount", message: "The XP amount must be a whole, positive number." }],
    };
  }
  if (from.xp < amount) {
    return {
      ok: false,
      problems: [
        {
          code: "not_enough_xp",
          message: `${agentLabel(from)} has ${from.xp} XP; it cannot trade ${amount} XP.`,
        },
      ],
    };
  }
  return { ok: true, detail: { fromIndex, toIndex } };
}

/** Moves XP between the Agents, unevenly or as a gift, and records it in one `trade-xp` event. */
export function tradeXp(run: EndeavorRun, fromId: AgentId, toId: AgentId, amount: number, at: string): TradeOutcome {
  const checked = tradeXpCheck(run, fromId, toId, amount);
  if (!checked.ok) return checked;
  const { fromIndex, toIndex } = checked.detail;
  const from = run.agents[fromIndex]!;
  const to = run.agents[toIndex]!;
  const nextFrom: EndeavorAgent = { ...from, xp: from.xp - amount };
  const nextTo: EndeavorAgent = { ...to, xp: to.xp + amount };
  const detail: TradeXpDetail = { from: fromId, to: toId, amount };
  const history = withEvent(run.history, {
    at,
    kind: "trade-xp",
    agent: fromId,
    result: `${agentLabel(from)} traded ${amount} XP to ${agentLabel(to)}.`,
    detail,
  });
  const agents = run.agents.map((current, seat) =>
    seat === fromIndex ? nextFrom : seat === toIndex ? nextTo : current,
  ) as [EndeavorAgent, EndeavorAgent];
  return { ok: true, run: { ...run, agents, history } };
}

/** One Agent with another's learned Aspects grafted onto its own Basic and starting Aspect, which never move. */
function withLearned(agent: EndeavorAgent, learned: readonly string[]): EndeavorAgent {
  const base = ["basic", agent.startingAspect];
  const incoming = learned.filter((aspect) => !base.includes(aspect as (typeof base)[number]));
  return { ...agent, unlockedAspects: [...base, ...incoming] };
}

/** An effective learned list in words: "Justice learned", or "no learned Aspects" when the swap leaves none. */
const aspectWords = (learned: readonly string[]): string =>
  learned.length === 0
    ? "no learned Aspects"
    : `${learned.map((aspect) => ASPECT_LABEL[aspect as PoolAspect] ?? aspect).join(", ")} learned`;

export type SwapCheck = TradeCheck<{
  readonly learned: Readonly<Record<AgentId, readonly string[]>>;
  readonly agents: readonly [EndeavorAgent, EndeavorAgent];
}>;

/**
 * Whether the learned Aspects may swap, judged before confirming: no Encounter in progress, something to exchange
 * (the learned sets differ), and for **both** Agents every hero in their H.E.R.O. document still deploys a legal deck
 * with the other's learned Aspects — the run deck check first, then the engine's seat validator as the second opinion,
 * exactly as a launch judges a seat. A launch may seat any recruited hero (ticket 14), so judging only the stored
 * identity could strand a deck at the next launch under a different hero.
 */
export function swapAspectsCheck(run: EndeavorRun, pool: CardPool = PLAYABLE_CARDS): SwapCheck {
  if (run.activeAttempt !== null) return attemptRefusal();
  const [first, second] = run.agents;
  const learnedFirst = learnedAspectsOf(first);
  const learnedSecond = learnedAspectsOf(second);
  const sameSet =
    learnedFirst.length === learnedSecond.length && learnedFirst.every((aspect) => learnedSecond.includes(aspect));
  if (sameSet) {
    return {
      ok: false,
      problems: [
        {
          code: "nothing_to_swap",
          message:
            learnedFirst.length === 0
              ? "Neither Agent has a learned Aspect to swap."
              : "Both Agents have the same learned Aspects, so there is nothing to swap.",
        },
      ],
    };
  }
  const hypotheticals: readonly [EndeavorAgent, EndeavorAgent] = [
    withLearned(first, learnedSecond),
    withLearned(second, learnedFirst),
  ];
  const problems: EndeavorProblem<TradeProblemCode>[] = [];
  // The documents do not move in a swap, so the hypotheticals themselves answer who could be deployed.
  const hypotheticalRun: EndeavorRun = { ...run, agents: hypotheticals };
  for (const agent of hypotheticals) {
    const label = agentLabel(agent);
    const heroIds = [
      agent.identityCardId,
      ...REALITY_NUMBERS.flatMap((reality) => playableHeroesOf(hypotheticalRun, agent.id, reality)),
    ].filter((heroId, at, all) => all.findIndex((candidate) => String(candidate) === String(heroId)) === at);
    const said = new Set<string>();
    for (const heroId of heroIds) {
      // The Agent's Mastery loadout deploys with every hero (ticket 23), so each judged seat carries it counted —
      // a swap that is legal bare can still strand the 51-card seat under a 16-card identity set.
      const loadout = loadoutOf(run, agent.id);
      const deployed = deployedAgentOf(agent, heroId, loadout, pool);
      const atRunLevel = validateRunDeck(deployed, loadout, pool);
      const messages = atRunLevel.ok
        ? engineDeckProblems(deployed, seatOf(deployed, pool), pool)
        : atRunLevel.problems.map((problem) => problem.message);
      for (const message of messages) {
        const full = `${label}: ${message}`;
        if (!said.has(full)) {
          said.add(full);
          problems.push({ code: "deck_illegal", message: full });
        }
      }
    }
  }
  if (problems.length > 0) return { ok: false, problems };
  return {
    ok: true,
    detail: {
      learned: { A1: learnedFirst, A2: learnedSecond },
      agents: hypotheticals,
    },
  };
}

/**
 * Exchanges the learned Aspects whole: each Agent keeps Basic and its starting Aspect and takes the other's learned
 * list, and one `swap-aspects` event records what each side held before the exchange.
 */
export function swapAspects(run: EndeavorRun, at: string, pool: CardPool = PLAYABLE_CARDS): TradeOutcome {
  const checked = swapAspectsCheck(run, pool);
  if (!checked.ok) return checked;
  const { learned, agents } = checked.detail;
  const [first, second] = run.agents;
  const detail: SwapAspectsDetail = { learned };
  // The line reports the effective result: an incoming Aspect the receiver already holds as their starting Aspect is
  // filtered out by `withLearned`, so the log must not claim it moved.
  const history = withEvent(run.history, {
    at,
    kind: "swap-aspects",
    agent: "shared",
    result:
      `${agentLabel(first)} and ${agentLabel(second)} swapped their learned Aspects ` +
      `(${agentLabel(first)} ends with ${aspectWords(learnedAspectsOf(agents[0]))}; ` +
      `${agentLabel(second)} ends with ${aspectWords(learnedAspectsOf(agents[1]))}).`,
    detail,
  });
  return { ok: true, run: { ...run, agents, history } };
}
