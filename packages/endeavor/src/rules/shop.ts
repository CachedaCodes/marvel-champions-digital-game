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
import { POOL_ASPECTS, type CardTier, type BucketKey, type PoolAspect, type PoolEntry } from "../data/assetPool.js";
import type { EndeavorRun, Roll, Shop, ShopSpace, ShopTier } from "../run/types.js";
import { eligibleEntries, supplyOf, type AssetPool } from "./pool.js";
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
}

/** A read-only view of the shop: it never draws, never mutates and never advances the run. */
export interface ShopView {
  readonly spaces: readonly ShopSpaceView[];
}

export const shopViewOf = (run: EndeavorRun): ShopView => ({
  spaces: SHOP_TIERS.map((tier) => {
    const space = run.shared.shop.spaces[tier];
    return {
      tier,
      cost: SHOP_COST[tier],
      state: space.state,
      aspect: space.state === "offered" || space.state === "empty" ? space.aspect : null,
      cardId: space.state === "offered" ? space.cardId : null,
    };
  }),
});

/** The bucket key an offer sits in, for a purchase to take its copy from (ticket 04): the card's own tier, not the space's. */
export const offeredBucketKeyOf = (space: ShopSpace): BucketKey | null =>
  space.state === "offered" ? `${space.aspect}:${space.cardTier}:${space.cardId}` : null;
