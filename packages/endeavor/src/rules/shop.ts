/**
 * The Helicarrier's shop: three spaces, a D6 Aspect Roll each, and a card drawn from the pool.
 *
 * The rulebook's rule is one line long and the whole module: "para rellenar los tiers, por cada uno se lanza un dado D6
 * … 1 (Basic), 2 (Protection), 3 (Leadership), 4 (Aggression), 5 (Justice), 6 (Your choice)", then a random card of
 * that Aspect and the space's Card Tier. Three consequences make the code longer than the rule:
 *
 * - A rolled 6 does not pick an Aspect: the space waits as `unresolved` until the Agent answers, so the run never
 *   chooses for them (the rulebook's "Your choice" is a real choice).
 * - A bucket can be empty. The rules fall down the Card Tier chain (S→A→B→C, A→B→C, B→C) and, when the whole chain is
 *   empty, the space stays `empty`: the rulebook's XP compensation belongs to Loot Drops, not to a free action, and
 *   paying XP here would mint it.
 * - Restock reserves nothing. It reads the pool and writes the shop, the RNG and the roll log — never a quantity — so
 *   two Agents can both see the same last copy until one of them buys it (ticket 04).
 *
 * The draw is quantity-weighted over the copies that remain, the way a shuffled physical stack behaves: a card with six
 * copies left is six times as likely as one with a single copy. Opening the screen draws nothing; only these two
 * functions advance the run's random stream, and each draw appends exactly one roll.
 */
import type { CardId } from "@mc/content";
import type { RngState } from "@mc/engine";
import {
  ASSET_POOL_ENTRIES,
  POOL_ASPECTS,
  type CardTier,
  type BucketKey,
  type PoolAspect,
  type PoolEntry,
} from "../data/assetPool.js";
import type { AgentId, EndeavorAgent, EndeavorRun, Roll, Shop, ShopSpace, ShopTier } from "../run/types.js";
import { bucketKeyOf, bucketSupply, eligibleEntries, supplyOf, takeFromBucketKey, type AssetPool } from "./pool.js";
import type { BuyProblemCode, EndeavorProblem } from "./problems.js";
import { withEvent } from "./events.js";
import { drawDie, drawPosition, withRoll } from "./rolls.js";

/** The three tiers the Helicarrier sells, in the order a restock rolls them. */
export const SHOP_TIERS: readonly ShopTier[] = ["B", "A", "S"];

/** What a purchase costs an Agent, by the Card Tier of the space (rulebook p. 6, "Buy"). */
export const SHOP_COST: Readonly<Record<ShopTier, number>> = { B: 250, A: 500, S: 1000 };

/** The Aspect a face of the Aspect Roll names. A 6 is absent on purpose: it is the Agent's choice. */
export const ASPECT_OF_ROLL: Readonly<Record<number, PoolAspect>> = {
  1: "basic",
  2: "protection",
  3: "leadership",
  4: "aggression",
  5: "justice",
};

/** The face that leaves the space to the Agent. */
export const CHOICE_ROLL = 6;

const ASPECT_LABEL: Readonly<Record<PoolAspect, string>> = {
  basic: "Basic",
  protection: "Protection",
  leadership: "Leadership",
  aggression: "Aggression",
  justice: "Justice",
};

/** The tiers an offer falls through when its own bucket has no copies left. */
const FALLBACK_CHAIN: Readonly<Record<CardTier, readonly CardTier[]>> = {
  C: ["C"],
  B: ["B", "C"],
  A: ["A", "B", "C"],
  S: ["S", "A", "B", "C"],
};

/** The Card Tiers an offer at `tier` may draw from, in the order it tries them. */
export const fallbackChainOf = (tier: CardTier): readonly CardTier[] => FALLBACK_CHAIN[tier];

/** A shop with three spaces, none restocked yet: what a new run starts with. */
export const unrestockedShop = (): Shop => ({
  spaces: {
    B: { tier: "B", state: "unrestocked" },
    A: { tier: "A", state: "unrestocked" },
    S: { tier: "S", state: "unrestocked" },
  },
});

export type ShopOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly string[] };

const purposeOf = (kind: "aspect" | "offer", tier: ShopTier): string => `restock:${kind}:${tier}`;

interface OfferDrawn {
  readonly space: ShopSpace;
  readonly rng: RngState;
  readonly rolls: readonly Roll[];
}

/**
 * One space's offer: the first bucket of the chain with a copy left gets one weighted draw over its remaining copies.
 * Nothing left anywhere down the chain leaves the space `empty` with the Aspect it rolled, and draws nothing.
 */
function drawOfferOf(input: {
  readonly tier: ShopTier;
  readonly aspect: PoolAspect;
  readonly pool: AssetPool;
  readonly rng: RngState;
  readonly rolls: readonly Roll[];
}): OfferDrawn {
  for (const chainTier of fallbackChainOf(input.tier)) {
    const entries = eligibleEntries(input.pool, chainTier, input.aspect);
    if (entries.length === 0) continue;
    const copies = entries.reduce((sum, entry) => sum + supplyOf(input.pool, entry), 0);
    const [position, rng] = drawPosition(input.rng, copies);
    let walk = position;
    let chosen = entries[entries.length - 1] as PoolEntry;
    for (const entry of entries) {
      const remaining = supplyOf(input.pool, entry);
      if (walk < remaining) {
        chosen = entry;
        break;
      }
      walk -= remaining;
    }
    const rolls = withRoll(input.rolls, {
      purpose: purposeOf("offer", input.tier),
      value: position,
      result: `${chosen.printedName} (${input.aspect} ${chainTier})`,
    });
    return {
      space: {
        tier: input.tier,
        state: "offered",
        aspect: input.aspect,
        cardId: chosen.cardId,
        cardTier: chainTier,
      },
      rng,
      rolls,
    };
  }
  return { space: { tier: input.tier, state: "empty", aspect: input.aspect }, rng: input.rng, rolls: input.rolls };
}

/**
 * Restocks all three spaces: one Aspect Roll per space, in B, A, S order, then an offer for every space whose roll
 * named an Aspect. The pool is only read; a purchase is what takes a copy out of it.
 *
 * It cannot fail: there is no precondition to check and a drained pool is a legal shop (`empty` spaces), so it returns
 * the run rather than a union a caller would have to unwrap for nothing.
 */
export function restockShop(run: EndeavorRun): EndeavorRun {
  const { assetPool } = run.shared;
  let rng = run.shared.rng;
  let rolls = run.shared.rolls;
  const spaces: Partial<Record<ShopTier, ShopSpace>> = {};

  for (const tier of SHOP_TIERS) {
    const [face, afterDie] = drawDie(rng, 6);
    rng = afterDie;
    const aspect = ASPECT_OF_ROLL[face];
    rolls = withRoll(rolls, {
      purpose: purposeOf("aspect", tier),
      value: face,
      result: aspect ? ASPECT_LABEL[aspect] : "Your choice",
    });
    if (!aspect) {
      spaces[tier] = { tier, state: "unresolved" };
      continue;
    }
    const drawn = drawOfferOf({ tier, aspect, pool: assetPool, rng, rolls });
    spaces[tier] = drawn.space;
    rng = drawn.rng;
    rolls = drawn.rolls;
  }

  return {
    ...run,
    shared: {
      ...run.shared,
      shop: { spaces: shopSpacesOf(spaces) },
      rng,
      rolls,
    },
  };
}

/** The three spaces a restock filled, as the shop holds them: B, A and S are all present by construction. */
function shopSpacesOf(spaces: Partial<Record<ShopTier, ShopSpace>>): Shop["spaces"] {
  const [b, a, s] = SHOP_TIERS;
  if (b === undefined || a === undefined || s === undefined) throw new Error("unreachable: the shop has three tiers");
  return {
    B: spaces.B ?? { tier: b, state: "unrestocked" },
    A: spaces.A ?? { tier: a, state: "unrestocked" },
    S: spaces.S ?? { tier: s, state: "unrestocked" },
  };
}

/**
 * Answers a space that rolled a 6: the Agent names the Aspect and the space draws exactly as a rolled one would.
 * Any other space is refused — a resolved or unrestocked space is not waiting for an answer.
 */
export function resolveShopChoice(run: EndeavorRun, tier: ShopTier, aspect: PoolAspect): ShopOutcome {
  if (!POOL_ASPECTS.includes(aspect)) return { ok: false, problems: [`${String(aspect)} is not a pool Aspect`] };
  const space = run.shared.shop.spaces[tier];
  if (space.state !== "unresolved") {
    return { ok: false, problems: [`the Tier-${tier} space is ${space.state}, not waiting for a choice`] };
  }
  const drawn = drawOfferOf({
    tier,
    aspect,
    pool: run.shared.assetPool,
    rng: run.shared.rng,
    rolls: run.shared.rolls,
  });
  return {
    ok: true,
    run: {
      ...run,
      shared: {
        ...run.shared,
        shop: { spaces: { ...run.shared.shop.spaces, [tier]: drawn.space } },
        rng: drawn.rng,
        rolls: drawn.rolls,
      },
    },
  };
}

/** One space as a screen reads it: what it holds, what it costs, and the Aspect if one is known. */
export interface ShopSpaceView {
  readonly tier: ShopTier;
  readonly cost: number;
  readonly state: ShopSpace["state"];
  readonly aspect: PoolAspect | null;
  readonly cardId: CardId | null;
  /** Copies of the offer's own bucket still in the pool, so a screen can grey a Buy without rebuilding its key; 0 otherwise. */
  readonly supply: number;
}

/** A read-only view of the shop: it never draws, never mutates and never advances the run. */
export interface ShopView {
  readonly spaces: readonly ShopSpaceView[];
}

export const shopViewOf = (run: EndeavorRun): ShopView => ({
  spaces: SHOP_TIERS.map((tier) => {
    const space = run.shared.shop.spaces[tier];
    const bucket = offeredBucketKeyOf(space);
    return {
      tier,
      cost: SHOP_COST[tier],
      state: space.state,
      aspect: space.state === "offered" || space.state === "empty" ? space.aspect : null,
      cardId: space.state === "offered" ? space.cardId : null,
      supply: bucket === null ? 0 : bucketSupply(run.shared.assetPool, bucket),
    };
  }),
});

/** The bucket key an offer sits in, for a purchase to take its copy from (ticket 04): the card's own tier, not the space's. */
export const offeredBucketKeyOf = (space: ShopSpace): BucketKey | null =>
  space.state === "offered" ? `${space.aspect}:${space.cardTier}:${space.cardId}` : null;

/** Who is buying, in which space, and when: the timestamp is the caller's, because the package never reads a clock. */
export interface BuyRequest {
  readonly agent: AgentId;
  readonly tier: ShopTier;
  /** ISO 8601, supplied by the caller and carried by the run event. */
  readonly at: string;
}

export type BuyOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<BuyProblemCode>[] };

const agentLabelOf = (agent: EndeavorAgent): string => (agent.id === "A1" ? "Agent 1" : "Agent 2");

/**
 * Whether an Agent can buy a space right now, and what the purchase would be: the offer's own bucket, its catalogue
 * entry, the buyer and the price. `buyOffer` applies exactly this check, and the Hub greys its Buy from the very same
 * answer, so a dimmed button and a refused purchase cannot disagree about why.
 */
export type PurchaseCheck =
  | {
      readonly ok: true;
      readonly space: Extract<ShopSpace, { readonly state: "offered" }>;
      readonly entry: PoolEntry;
      readonly agent: EndeavorAgent;
      readonly cost: number;
    }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<BuyProblemCode>[] };

/** The four questions a purchase asks, in order: a space with an offer, a copy to take, XP to pay, an unlocked Aspect. */
export function purchaseCheck(run: EndeavorRun, agentId: AgentId, tier: ShopTier): PurchaseCheck {
  const space = run.shared.shop.spaces[tier];
  if (space.state !== "offered") {
    return {
      ok: false,
      problems: [
        { code: "space_not_offered", message: `The Tier-${tier} space is ${space.state}: there is nothing to buy.` },
      ],
    };
  }
  const bucket = offeredBucketKeyOf(space);
  const entry = bucket === null ? undefined : ASSET_POOL_ENTRIES.find((candidate) => bucketKeyOf(candidate) === bucket);
  if (bucket === null || !entry) {
    // Only a space Restock filled can be offered, so this is a data bug rather than a player's mistake: refuse, never
    // throw from a press handler.
    return {
      ok: false,
      problems: [{ code: "space_not_offered", message: `The Tier-${tier} space's offer is not in the Asset Pool.` }],
    };
  }
  if (bucketSupply(run.shared.assetPool, bucket) < 1) {
    return {
      ok: false,
      problems: [{ code: "pool_exhausted", message: `${entry.printedName} has no copies left in the Asset Pool.` }],
    };
  }
  const index = run.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) throw new Error(`unreachable: ${agentId} is not seated in this run`);
  const agent = run.agents[index] as EndeavorAgent;
  const cost = SHOP_COST[tier];
  if (agent.xp < cost) {
    return {
      ok: false,
      problems: [
        {
          code: "not_enough_xp",
          message: `${agentLabelOf(agent)} has ${agent.xp} XP; ${entry.printedName} costs ${cost}.`,
        },
      ],
    };
  }
  if (!agent.unlockedAspects.includes(space.aspect)) {
    return {
      ok: false,
      problems: [
        {
          code: "aspect_not_unlocked",
          message: `${entry.printedName} is ${ASPECT_LABEL[space.aspect]}, which ${agentLabelOf(agent)} has not unlocked.`,
        },
      ],
    };
  }
  return { ok: true, space, entry, agent, cost };
}

/**
 * Buys the Asset a space offers: the copy leaves its own bucket, the price leaves that Agent's XP, the Asset joins the
 * Agent's General Assets and the space reads `sold`. One conditional write, one run event, no draw.
 *
 * Every refusal writes nothing at all — no XP, no copy, no space state, no event. Two spaces may offer the same card,
 * because Restock reserves nothing; the first purchase drains the bucket and the second is refused `pool_exhausted`
 * rather than taking a copy that is not there.
 */
export function buyOffer(run: EndeavorRun, request: BuyRequest): BuyOutcome {
  const { agent: agentId, tier, at } = request;
  const checked = purchaseCheck(run, agentId, tier);
  if (!checked.ok) return checked;
  const { space, entry, agent, cost } = checked;
  const bucket = offeredBucketKeyOf(space);
  if (bucket === null) throw new Error("unreachable: a checked offer always names its bucket");

  const buyer: EndeavorAgent = {
    ...agent,
    xp: agent.xp - cost,
    generalAssets: [...agent.generalAssets, { cardId: space.cardId, cardTier: space.cardTier, source: "pool" }],
  };
  const index = run.agents.findIndex((candidate) => candidate.id === agentId);
  const agents = run.agents.map((current, seat) => (seat === index ? buyer : current)) as [
    EndeavorAgent,
    EndeavorAgent,
  ];
  const history = withEvent(run.history, {
    at,
    kind: "purchase",
    agent: agentId,
    result: `${agentLabelOf(agent)} bought ${entry.printedName} (${ASPECT_LABEL[space.aspect]} ${space.cardTier}) for ${cost} XP.`,
    detail: { bucket, cost },
  });
  return {
    ok: true,
    run: {
      ...run,
      agents,
      shared: {
        ...run.shared,
        assetPool: takeFromBucketKey(run.shared.assetPool, bucket),
        shop: { spaces: { ...run.shared.shop.spaces, [tier]: { tier, state: "sold" } } },
      },
      history,
    },
  };
}
