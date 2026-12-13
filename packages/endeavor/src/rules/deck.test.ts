import { describe, expect, test } from "vitest";
import { cardId, type CardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  bucketKeyOf,
  bucketSupply,
  countedCardsOf,
  deckOf,
  equipAsset as equip,
  poolCopies,
  starterPackageOf,
  suitUp,
  unequipAsset,
  validateRunDeck,
  type AgentId,
  type CardTier,
  type EndeavorAgent,
  type EndeavorRun,
  type OwnedAsset,
  type StartingAspect,
} from "../index.js";

/**
 * The run-level deck: the identity set plus the owned Assets, moves between General Assets and the deck, and the rules
 * ticket 02 settled (40–50 counted cards, the identity set at its printed quantities, three copies by title, Basic or an
 * unlocked Aspect).
 */
const NOW = "2026-12-08T10:00:00.000Z";

/** The rulebook's Tier-C heroes, in the table's order. */
const TIER_C = [
  "08001a", // Black Widow
  "16001a", // Groot
  "04001a", // Hawkeye
  "10001a", // Hulk
  "16029a", // Rocket Raccoon
  "01019a", // She-Hulk
  "06001a", // Thor
  "25001a", // Valkyrie
] as const;

function runWithHero(hero: string, aspect: StartingAspect, otherHero: string): EndeavorRun {
  const result = suitUp({
    agents: [
      { hero: cardId(hero), aspect },
      { hero: cardId(otherHero), aspect: aspect === "aggression" ? "protection" : "aggression" },
    ],
    seed: 7,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(`Suit-Up failed: ${result.problems.join("; ")}`);
  return result.run;
}

const RUN = runWithHero("08001a", "aggression", "10001a");

const agentOf = (run: EndeavorRun, id: AgentId = "A1"): EndeavorAgent => {
  const agent = run.agents.find((candidate) => candidate.id === id);
  if (!agent) throw new Error(`unreachable: ${id} is not seated`);
  return agent;
};

/** The run with one Agent replaced, for a fixture that needs XP or an Asset it was not dealt. */
const withAgent = (run: EndeavorRun, id: AgentId, agent: EndeavorAgent): EndeavorRun => ({
  ...run,
  agents: run.agents.map((current) => (current.id === id ? agent : current)) as [EndeavorAgent, EndeavorAgent],
});

/** A pool Asset of the given card, as a purchase would add it. */
const poolAsset = (card: string, cardTier: CardTier): OwnedAsset => ({
  cardId: cardId(card),
  cardTier,
  source: "pool",
});

/** The ids of the first Basic pool cards neither package deals: fresh titles for a deck-size test. */
function spareBasic(wanted: number): readonly string[] {
  const dealt = new Set([...starterPackageOf("aggression"), ...starterPackageOf("protection")].map(String));
  const ids: string[] = [];
  for (const entry of ASSET_POOL_ENTRIES) {
    if (entry.aspect !== "basic" || entry.quantity < 1) continue;
    const id = String(entry.cardId);
    if (dealt.has(id) || ids.includes(id)) continue;
    ids.push(id);
    if (ids.length === wanted) return ids;
  }
  throw new Error(`unreachable: the pool has ${wanted} spare basic cards`);
}

/** Equips the first Asset of `card` the Agent has out of the deck. */
function equipCard(run: EndeavorRun, id: AgentId, card: string) {
  const asset = agentOf(run, id).generalAssets.find((candidate) => String(candidate.cardId) === card);
  if (!asset) throw new Error(`the fixture does not hold ${card}`);
  return equip(run, id, asset, NOW);
}

const codesOf = (outcome: { ok: boolean; problems?: readonly { code: string }[] }): readonly string[] =>
  outcome.ok ? [] : (outcome.problems ?? []).map((problem) => problem.code);

describe("the starting package as owned Assets", () => {
  test("Suit-Up deals the 25 package cards as Assets with no bucket, and takes nothing out of the pool", () => {
    const [, hulk] = RUN.agents;
    expect(agentOf(RUN).deckAssets).toHaveLength(25);
    expect(hulk!.deckAssets).toHaveLength(25);
    for (const asset of agentOf(RUN).deckAssets) {
      expect(asset.source).toBe("package");
      expect(asset.cardTier).toBeNull();
    }
    // The pool keeps every printed copy, including the two Haymakers the Aggression package also deals one of.
    expect(poolCopies(RUN.shared.assetPool)).toBe(640);
    const haymaker = ASSET_POOL_ENTRIES.find((entry) => String(entry.cardId) === "01087");
    expect(haymaker?.aspect).toBe("basic");
    expect(haymaker?.cardTier).toBe("C");
    expect(bucketSupply(RUN.shared.assetPool, bucketKeyOf(haymaker!))).toBe(haymaker!.quantity);
  });

  test("the stored deck is exactly what deckOf rebuilds, for every Tier-C hero and both starting Aspects", () => {
    for (const [index, hero] of TIER_C.entries()) {
      const other = TIER_C[(index + 1) % TIER_C.length]!;
      for (const aspect of ["aggression", "protection"] as const) {
        const run = runWithHero(hero, aspect, other);
        for (const agent of run.agents) {
          expect(deckOf(agent, []), `${hero} ${aspect} ${agent.id}`).toEqual(agent.deck);
          // 25 package cards plus a signature set of 15, or 16 for Valkyrie, whose kit prints one more.
          const expected = String(agent.identityCardId) === "25001a" ? 41 : 40;
          expect(countedCardsOf(agent.deck), `${hero} ${aspect} ${agent.id}`).toBe(expected);
          expect(validateRunDeck(agent, []), `${hero} ${aspect} ${agent.id}`).toEqual({ ok: true });
        }
      }
    }
  });

  test("Suit-Up records nothing in the run's history: the run begins, nothing has been decided", () => {
    expect(RUN.history).toEqual([]);
  });
});

describe("moving an Asset between General Assets and the deck", () => {
  test("equips a bought Asset: it leaves General Assets, enters the deck and is appended to the history", () => {
    const asset = poolAsset("01087", "C");
    const run = withAgent(RUN, "A1", { ...agentOf(RUN), generalAssets: [asset] });

    const outcome = equip(run, "A1", asset, NOW);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const agent = agentOf(outcome.run);
    expect(agent.generalAssets).toEqual([]);
    expect(agent.deckAssets).toEqual([...agentOf(run).deckAssets, asset]);
    expect(deckOf(agent, [])).toEqual(agent.deck);
    expect(countedCardsOf(agent.deck)).toBe(41);
    expect(outcome.run.history).toHaveLength(1);
    expect(outcome.run.history[0]).toMatchObject({
      n: 1,
      at: NOW,
      kind: "equip",
      agent: "A1",
      detail: { cardId: cardId("01087"), cardTier: "C", source: "pool" },
    });
    // No draw: equipping is a decision, and Restock stays the only thing that moves the seed.
    expect(outcome.run.shared.rng).toBe(run.shared.rng);
    expect(outcome.run.shared.rolls).toBe(run.shared.rolls);
  });

  test("round-trips a bought Asset, and a package Asset once there is room above the floor", () => {
    const asset = poolAsset("01087", "C");
    const run = withAgent(RUN, "A1", { ...agentOf(RUN), generalAssets: [asset] });
    const equipped = equip(run, "A1", asset, NOW);
    if (!equipped.ok) throw new Error("unreachable: 41 cards is legal");

    const pack = agentOf(equipped.run).deckAssets.find((candidate) => candidate.source === "package");
    expect(pack).toBeDefined();
    // 41 down to 40: the removal an Agent makes to fit a bought Asset, and the owner's "down to the floor" allowance.
    const trimmed = unequipAsset(equipped.run, "A1", pack!, NOW);
    expect(trimmed.ok).toBe(true);
    if (!trimmed.ok) return;
    expect(countedCardsOf(agentOf(trimmed.run).deck)).toBe(40);
    expect(agentOf(trimmed.run).generalAssets).toEqual([pack]);

    // And back up: the same package card is an ordinary Asset, not a second-class one.
    const again = equip(trimmed.run, "A1", pack!, NOW);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(countedCardsOf(agentOf(again.run).deck)).toBe(41);
    expect(again.run.history.map((event) => event.kind)).toEqual(["equip", "unequip", "equip"]);
  });

  test("Valkyrie's 41-card deck can cut a package card and still be legal", () => {
    const run = runWithHero("25001a", "aggression", "08001a");
    const agent = agentOf(run);
    expect(countedCardsOf(agent.deck)).toBe(41);
    const pack = agent.deckAssets.find((asset) => asset.source === "package")!;
    const outcome = unequipAsset(run, "A1", pack, NOW);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(countedCardsOf(agentOf(outcome.run).deck)).toBe(40);
    expect(outcome.run.history[0]).toMatchObject({ kind: "unequip", agent: "A1" });
  });

  test("refuses to leave the deck at 39 counted cards, and writes nothing", () => {
    const before = structuredClone(RUN);
    const pack = agentOf(RUN).deckAssets[0]!;
    const outcome = unequipAsset(RUN, "A1", pack, NOW);
    expect(codesOf(outcome)).toEqual(["deck_too_small"]);
    expect("run" in outcome).toBe(false);
    expect(RUN).toEqual(before);
    expect(RUN.history).toEqual([]);
  });

  test("the identity set cannot be reached: it is not an Asset, and taking a copy out is a mismatch", () => {
    const agent = agentOf(RUN);
    const signature = agent.deck.cards.find(
      (line) => !agent.deckAssets.some((asset) => String(asset.cardId) === String(line.cardId)),
    )!;
    const verdict = validateRunDeck(
      {
        ...agent,
        deck: {
          ...agent.deck,
          cards: agent.deck.cards
            .map((line) => (line === signature ? { ...line, quantity: line.quantity - 1 } : line))
            .filter((line) => line.quantity > 0),
        },
      },
      [],
    );
    expect(verdict.ok).toBe(false);
    if (verdict.ok) return;
    expect(verdict.problems.map((problem) => problem.code)).toContain("identity_set_mismatch");

    // A fabricated Asset for a signature card is not in the deck's owned list, so no unequip can reach it either.
    const asAsset: OwnedAsset = { cardId: signature.cardId as CardId, cardTier: null, source: "package" };
    expect(codesOf(unequipAsset(RUN, "A1", asAsset, NOW))).toEqual(["not_in_deck"]);
  });

  test("refuses a fourth copy of a title, keeping the deck at three", () => {
    const spare = spareBasic(1)[0]!;
    const entries = ASSET_POOL_ENTRIES.filter((entry) => String(entry.cardId) === spare);
    const entry = entries[0]!;
    const asset: OwnedAsset = { cardId: entry.cardId, cardTier: entry.cardTier, source: "pool" };
    // Three copies out of the deck, then a fourth still in General Assets.
    let run = withAgent(RUN, "A1", { ...agentOf(RUN), generalAssets: [asset, asset, asset, asset] });
    for (let copy = 1; copy <= 3; copy += 1) {
      const equipped = equipCard(run, "A1", spare);
      expect(equipped.ok, `copy ${copy}`).toBe(true);
      if (!equipped.ok) return;
      run = equipped.run;
    }
    expect(countedCardsOf(agentOf(run).deck)).toBe(43);
    expect(agentOf(run).generalAssets).toHaveLength(1);
    const fourth = equipCard(run, "A1", spare);
    expect(codesOf(fourth)).toEqual(["too_many_copies"]);
    expect("run" in fourth).toBe(false);
  });

  test("refuses to leave the deck at 51 counted cards", () => {
    const spare = spareBasic(10);
    let run = withAgent(RUN, "A1", {
      ...agentOf(RUN),
      generalAssets: spare.map((id) => poolAsset(id, "C")),
    });
    for (const id of spare) {
      const equipped = equipCard(run, "A1", id);
      expect(equipped.ok, id).toBe(true);
      if (!equipped.ok) return;
      run = equipped.run;
    }
    expect(countedCardsOf(agentOf(run).deck)).toBe(50);
    // One more card, a fresh title so only the range can refuse it.
    const eleventh = spareBasic(11).at(-1)!;
    run = withAgent(run, "A1", { ...agentOf(run), generalAssets: [poolAsset(eleventh, "C")] });
    expect(codesOf(equipCard(run, "A1", eleventh))).toEqual(["deck_too_large"]);
  });

  test("refuses an Asset of an Aspect this Agent has not unlocked", () => {
    const protection = ASSET_POOL_ENTRIES.find(
      (entry) => entry.aspect === "protection" && entry.cardTier === "B" && entry.quantity > 0,
    )!;
    const asset: OwnedAsset = { cardId: protection.cardId, cardTier: protection.cardTier, source: "pool" };
    const run = withAgent(RUN, "A1", { ...agentOf(RUN), generalAssets: [asset] });
    // Black Widow started Aggression: Basic and Aggression are unlocked, Protection is not.
    expect(codesOf(equip(run, "A1", asset, NOW))).toEqual(["aspect_locked"]);
    expect("run" in equip(run, "A1", asset, NOW)).toBe(false);
  });

  test("refuses an Asset that is not where the move expects it", () => {
    const asset = poolAsset("01087", "C");
    expect(codesOf(equip(RUN, "A1", asset, NOW))).toEqual(["not_in_general_assets"]);

    const withAsset = withAgent(RUN, "A1", { ...agentOf(RUN), generalAssets: [asset] });
    const equipped = equip(withAsset, "A1", asset, NOW);
    if (!equipped.ok) throw new Error("unreachable");
    // It is in the deck now, so there is nothing in General Assets to equip again.
    expect(codesOf(equip(equipped.run, "A1", asset, NOW))).toEqual(["not_in_general_assets"]);

    const unequipped = unequipAsset(equipped.run, "A1", asset, NOW);
    if (!unequipped.ok) throw new Error("unreachable: 40 cards is legal");
    // And once back out, it is not in the deck to take out again.
    expect(codesOf(unequipAsset(unequipped.run, "A1", asset, NOW))).toEqual(["not_in_deck"]);
  });

  test("a deck holding a card the Agent does not own is refused by the validator", () => {
    const agent = agentOf(RUN);
    const stranger = ASSET_POOL_ENTRIES.find(
      (entry) =>
        entry.quantity > 0 &&
        entry.aspect === "basic" &&
        !agent.deck.cards.some((line) => String(line.cardId) === String(entry.cardId)),
    )!;
    const verdict = validateRunDeck(
      {
        ...agent,
        deck: { ...agent.deck, cards: [...agent.deck.cards, { cardId: stranger.cardId, quantity: 1 }] },
      },
      [],
    );
    expect(verdict.ok).toBe(false);
    if (verdict.ok) return;
    expect(verdict.problems.map((problem) => problem.code)).toContain("not_owned");
  });

  test("the two Agents are moved independently", () => {
    const asset = poolAsset("01087", "C");
    const run = withAgent(RUN, "A1", { ...agentOf(RUN), generalAssets: [asset] });
    const hulkBefore = agentOf(run, "A2");
    const outcome = equip(run, "A1", asset, NOW);
    if (!outcome.ok) throw new Error("unreachable");
    expect(agentOf(outcome.run, "A2")).toEqual(hulkBefore);
    expect(outcome.run.history.every((event) => event.agent === "A1")).toBe(true);
  });
});

describe("copies by title", () => {
  test("two ids of one title are copies of each other: 2 + 2 is four, though neither id is over three", () => {
    // Core's four "Wakanda Forever!" codes are one card (RRG 1.8 "Copy", p. 13), and none of them is unique.
    const assets: readonly OwnedAsset[] = [
      { cardId: cardId("01043a"), cardTier: "C", source: "pool" },
      { cardId: cardId("01043a"), cardTier: "C", source: "pool" },
      { cardId: cardId("01043b"), cardTier: "C", source: "pool" },
      { cardId: cardId("01043b"), cardTier: "C", source: "pool" },
    ];
    const agent: EndeavorAgent = {
      ...agentOf(RUN),
      deckAssets: [...agentOf(RUN).deckAssets, ...assets],
      generalAssets: [],
    };
    const decked: EndeavorAgent = { ...agent, deck: deckOf(agent, []) };
    expect(countedCardsOf(decked.deck)).toBe(44);
    const verdict = validateRunDeck(decked, []);
    expect(verdict.ok).toBe(false);
    if (verdict.ok) return;
    // An id-keyed cap would see two copies of each id and pass; the title is what the rules count.
    expect(verdict.problems.map((problem) => problem.code)).toContain("too_many_copies");
    expect(verdict.problems.find((problem) => problem.code === "too_many_copies")?.message).toMatch(/Wakanda Forever!/);
  });

  test("a printed 'Max 1 per deck' caps a title at one, so two bought Energy are not a legal deck", () => {
    const energy = ASSET_POOL_ENTRIES.find((entry) => String(entry.cardId) === "01088")!;
    expect(energy.quantity).toBeGreaterThanOrEqual(2);
    const copies: readonly OwnedAsset[] = [
      { cardId: energy.cardId, cardTier: energy.cardTier, source: "pool" },
      { cardId: energy.cardId, cardTier: energy.cardTier, source: "pool" },
    ];
    const agent: EndeavorAgent = {
      ...agentOf(RUN),
      deckAssets: [...agentOf(RUN).deckAssets, ...copies],
      generalAssets: [],
    };
    const decked: EndeavorAgent = { ...agent, deck: deckOf(agent, []) };
    const verdict = validateRunDeck(decked, []);
    expect(verdict.ok).toBe(false);
    if (verdict.ok) return;
    expect(verdict.problems.map((problem) => problem.code)).toEqual(["too_many_copies"]);
  });
});

describe("the three Haymakers", () => {
  test("the pool's two and the package's one are three owned copies a deck may hold, never a fourth", () => {
    // The Aggression package deals one Haymaker (01087); the pool prints two more at Basic C.
    const haymaker = ASSET_POOL_ENTRIES.find((entry) => String(entry.cardId) === "01087")!;
    expect(haymaker.quantity).toBe(2);
    const poolCopy: OwnedAsset = { cardId: haymaker.cardId, cardTier: haymaker.cardTier, source: "pool" };
    const run = withAgent(RUN, "A1", { ...agentOf(RUN), generalAssets: [poolCopy, poolCopy] });

    const first = equipCard(run, "A1", "01087");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = equipCard(first.run, "A1", "01087");
    expect(second.ok).toBe(true);
    if (!second.ok) return;

    const agent = agentOf(second.run);
    expect(agent.deckAssets.filter((asset) => String(asset.cardId) === "01087")).toHaveLength(3);
    expect(agent.deck.cards.find((line) => String(line.cardId) === "01087")?.quantity).toBe(3);
    expect(validateRunDeck(agent, [])).toEqual({ ok: true });

    // A third pool copy would be the fourth by title.
    const extra = withAgent(second.run, "A1", { ...agent, generalAssets: [poolCopy] });
    expect(codesOf(equipCard(extra, "A1", "01087"))).toEqual(["too_many_copies"]);
  });
});
