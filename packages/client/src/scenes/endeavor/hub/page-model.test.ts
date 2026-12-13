// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import {
  chooseSpecialization,
  claimClearanceRank,
  ASSET_POOL_ENTRIES,
  emptyAssetPool,
  equipAsset,
  learnAspect,
  shopViewOf,
  suitUp,
  tierCHeroesOf,
  type EndeavorAgent,
  type EndeavorRun,
  type OwnedAsset,
  type Shop,
} from "@mc/endeavor";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { hubPageModelOf, type EndeavorHubState } from "./page-model.js";

const ROSTER = tierCHeroesOf();

/** A stored run with the fixed seed: two Tier-C heroes, one of each starting Aspect. */
const RUN: EndeavorRun = (() => {
  const result = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 4242,
    now: "2026-12-08T12:00:00.000Z",
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error("the fixture run did not build");
  return result.run;
})();

/** The fixture run with its shop replaced, so a screen state can be built without rolling any die. */
function withShop(spaces: Shop["spaces"]): EndeavorRun {
  return { ...RUN, shared: { ...RUN.shared, shop: { spaces } } };
}

/** The fixture run holding a Settlement draft, the way Game over leaves it after a victory. */
function withPendingSettlement(): EndeavorRun {
  const attempt = {
    nodeId: "run-1/R-01/DZ-1/1",
    reality: 1,
    dz: 1,
    attempt: 1,
    scenarioId: "breakout",
    difficulty: "standard" as const,
    modularSetIds: [],
    rewardModularSetIds: [],
    seed: 7,
    launchedAt: "2026-12-08T12:00:00.000Z",
  };
  return {
    ...RUN,
    activeAttempt: attempt,
    pendingSettlement: {
      nodeId: attempt.nodeId,
      attempt,
      outcome: "win",
      reason: "villainDefeated",
      settledAt: "2026-12-08T13:00:00.000Z",
      xp: [
        { agent: "A1", source: "dz", amount: 200 },
        { agent: "A2", source: "dz", amount: 200 },
      ],
      drops: [],
      tech: [],
      unbandedMinions: [],
      influence: [],
      rolls: null,
    },
  };
}

const OFFERED_AND_WAITING = withShop({
  B: { tier: "B", state: "unresolved" },
  A: { tier: "A", state: "offered", aspect: "protection", cardId: cardId("01080"), cardTier: "S" },
  S: { tier: "S", state: "empty", aspect: "basic" },
});

function state(run: EndeavorRun = RUN, over: Partial<EndeavorHubState> = {}): EndeavorHubState {
  return {
    run,
    shop: shopViewOf(run),
    loading: false,
    failure: null,
    confirmingDelete: false,
    confirmingRestock: false,
    confirmingUndo: false,
    choosingTier: null,
    buyer: { B: "A1", A: "A1", S: "A1" },
    buyingTier: null,
    learning: null,
    researching: null,
    trading: null,
    tradeXpAmounts: { A1: "", A2: "" },
    error: null,
    ...over,
  };
}

const modelOf = (s: EndeavorHubState) =>
  hubPageModelOf({
    frame: campaignFrameOf({ width: 1440, height: 980 }),
    state: s,
    leases: new PictureLeases(),
    glyphs: { back: null, restock: null },
  });

describe("the Helicarrier page model", () => {
  it("names the run's Reality and hands each Agent its own Aspect id, for the band and the chip", () => {
    const model = modelOf(state());
    expect(model.kicker).toBe("S.H.I.E.L.D. Helicarrier");
    expect(model.world).toBe("Reality 01 · Earth-616");
    expect(model.agents.map((agent) => agent.aspect)).toEqual([
      { id: "aggression", label: "Aggression" },
      { id: "protection", label: "Protection" },
    ]);
    // The resource strip (ticket 17): XP balance and every Asset owned, decked or General, as boxed counts.
    // A fresh Suit-Up is 25 Assets: the package in the deck, nothing General yet. Ticket 20's third tile reads
    // "No specialization" until an Agent chooses a track: nobody has claimed toward a rank yet.
    expect(model.agents.map((agent) => agent.resources)).toEqual([
      [
        { id: "xp", text: "XP 0" },
        { id: "assets", text: "Assets 25" },
        { id: "clearance", text: "No specialization" },
      ],
      [
        { id: "xp", text: "XP 0" },
        { id: "assets", text: "Assets 25" },
        { id: "clearance", text: "No specialization" },
      ],
    ]);
    expect(model.clearance).toEqual({ label: "Clearance" });
    for (const agent of model.agents) expect(agent.picture).not.toBeNull();
  });

  it("words the Clearance tile from the Agent's standing: chosen at 01, claimed at its highest rank", () => {
    const now = "2026-12-13T12:00:00.000Z";
    const funded: EndeavorRun = { ...RUN, agents: [{ ...RUN.agents[0], xp: 5000 }, RUN.agents[1]] };
    const claimed = claimClearanceRank(funded, "A1", "commander", 2, now);
    if (!claimed.ok) throw new Error(claimed.problems[0]?.message);
    const chosen = chooseSpecialization(claimed.run, "A2", "cavalry", now);
    if (!chosen.ok) throw new Error(chosen.problems[0]?.message);
    const model = modelOf(state(chosen.run));
    expect(model.agents[0]?.resources[2]).toEqual({ id: "clearance", text: "Commander 02" });
    expect(model.agents[1]?.resources[2]).toEqual({ id: "clearance", text: "Cavalry 01" });
  });

  it("shows three unrestocked spaces, in the order a restock rolls them, with what each costs", () => {
    const shop = modelOf(state()).shop!;
    expect(shop.heading).toBe("Helicarrier shop");
    expect(shop.spaces.map((space) => space.tier)).toEqual(["B", "A", "S"]);
    expect(shop.spaces.map((space) => space.tierLabel)).toEqual(["Tier B", "Tier A", "Tier S"]);
    expect(shop.spaces.map((space) => space.cost)).toEqual(["250 XP", "500 XP", "1,000 XP"]);
    for (const space of shop.spaces) {
      expect(space.state).toBe("unrestocked");
      expect(space.label).toBe("Not restocked yet");
      expect(space.aspect).toBeNull();
      expect(space.cardId).toBeNull();
      expect(space.picture).toBeNull();
      expect(space.choose).toBeNull();
    }
    expect(shop.restock.label).toBe("Restock");
  });

  it("shows an offer's card name, its Aspect chip and the id the desktop hover opens", () => {
    const shop = modelOf(state(OFFERED_AND_WAITING)).shop!;
    const [waiting, offered, empty] = shop.spaces;
    expect(waiting!.state).toBe("unresolved");
    expect(waiting!.label).toBe("Rolled a 6: your choice");
    expect(waiting!.choose?.label).toBe("Choose the Aspect");
    expect(waiting!.aspect).toBeNull();

    expect(offered!.state).toBe("offered");
    expect(offered!.label).toBe("Med Team");
    expect(offered!.cardId).toBe("01080");
    expect(offered!.picture).not.toBeNull();
    expect(offered!.aspect).toEqual({ id: "protection", label: "Protection" });
    expect(offered!.choose).toBeNull();

    // An empty space still names the Aspect it rolled; it offers nothing, so it has no card and no action.
    expect(empty!.state).toBe("empty");
    expect(empty!.label).toBe("Nothing left in the pool");
    expect(empty!.aspect).toEqual({ id: "basic", label: "Basic" });
    expect(empty!.cardId).toBeNull();
    expect(empty!.choose).toBeNull();
  });

  it("offers 'Your Choice' for the waiting space, with the five pool Aspects in roll order", () => {
    const choice = modelOf(state(OFFERED_AND_WAITING, { choosingTier: "B" })).choice!;
    expect(choice.tier).toBe("B");
    expect(choice.heading).toBe("Your Choice");
    expect(choice.intro).toBe("Tier B rolled a 6. Pick the Aspect its offer draws from.");
    expect(choice.closeLabel).toBe("Cancel");
    expect(choice.aspects.map((aspect) => aspect.id)).toEqual([
      "basic",
      "protection",
      "leadership",
      "aggression",
      "justice",
    ]);
    expect(choice.aspects.map((aspect) => aspect.label)).toEqual([
      "Basic",
      "Protection",
      "Leadership",
      "Aggression",
      "Justice",
    ]);
  });

  it("never offers a choice for a space that is not waiting on one", () => {
    expect(modelOf(state(OFFERED_AND_WAITING, { choosingTier: "A" })).choice).toBeNull();
    expect(modelOf(state(OFFERED_AND_WAITING, { choosingTier: "S" })).choice).toBeNull();
    expect(modelOf(state()).choice).toBeNull();
  });

  it("takes the shop's action away while the page asks about deleting the run", () => {
    const shop = modelOf(state(OFFERED_AND_WAITING, { confirmingDelete: true })).shop!;
    expect(shop.spaces.map((space) => space.choose)).toEqual([null, null, null]);
  });

  it("asks the restock question only while the page is asking it", () => {
    expect(modelOf(state()).confirmRestock).toBeNull();
    expect(modelOf(state(RUN, { confirmingRestock: true })).confirmRestock).toEqual({
      heading: "Restock the shop?",
      body: "One D6 per space decides the Aspect it offers, drawn from the shared Asset Pool. Restock reserves nothing from the pool.",
      keepLabel: "Keep shop",
      confirmLabel: "Restock",
    });
  });

  it("has no shop to show before the run is read", () => {
    const model = modelOf(state(RUN, { run: null, shop: null }));
    expect(model.runName).toBe("");
    expect(model.agents).toEqual([]);
    expect(model.shop).toBeNull();
  });

  it("gives a pending Settlement draft the shop's and the map's place, with the way to its Aftermath", () => {
    const run = withPendingSettlement();
    const model = modelOf(state(run));
    expect(model.shop).toBeNull();
    expect(model.map).toBeNull();
    expect(model.settlement).toMatchObject({
      heading: "Encounter to settle",
      encounter: "Breakout",
      line: "Reality 01 · DZ-1 · Attempt 1",
      label: "Show the Aftermath",
    });
    // The deck screen and Delete run stay reachable: only shopping and launching wait for the settlement.
    expect(model.decks).not.toBeNull();
    expect(model.deleteRun).not.toBeNull();
  });
});

describe("the Helicarrier's Buy", () => {
  it("gives an offer a Buyer selector, the first Agent selected, and a Buy disabled by what it lacks", () => {
    const offered = modelOf(state(OFFERED_AND_WAITING)).shop!.spaces[1]!;
    expect(offered.buyer?.label).toBe("Buy for");
    expect(offered.buyer?.options.map((option) => option.label)).toEqual(["Agent 1", "Agent 2"]);
    expect(offered.buyer?.options.map((option) => option.selected)).toEqual([true, false]);
    expect(offered.buy?.label).toBe("Buy");
    // A Suit-Up run has no XP yet: the Buy is there, dimmed, and says why in the package's own words.
    expect(offered.buy?.disabled).toBe("Agent 1 has 0 XP; Med Team costs 500.");
  });

  it("follows the Agent the Buyer selector chose, including whether that Agent can pay", () => {
    const funded = (xp: number): EndeavorRun => ({
      ...OFFERED_AND_WAITING,
      agents: [{ ...OFFERED_AND_WAITING.agents[0], xp }, OFFERED_AND_WAITING.agents[1]],
    });
    // Agent 1 has no XP, Agent 2 has plenty: the same offer is affordable by one and not the other.
    const run = funded(0);
    const rich: EndeavorRun = {
      ...run,
      agents: [run.agents[0], { ...run.agents[1], xp: 1000 }] as [EndeavorAgent, EndeavorAgent],
    };
    const a1 = modelOf(state(rich)).shop!.spaces[1]!;
    expect(a1.buyer?.options.map((option) => option.selected)).toEqual([true, false]);
    expect(a1.buy?.disabled).toBe("Agent 1 has 0 XP; Med Team costs 500.");

    const a2 = modelOf(state(rich, { buyer: { B: "A2", A: "A2", S: "A2" } })).shop!.spaces[1]!;
    expect(a2.buyer?.options.map((option) => option.selected)).toEqual([false, true]);
    expect(a2.buy?.disabled).toBeNull();
  });

  it("greys a Buy whose bucket another space already drained, rather than letting it take a copy that is not there", () => {
    const drained = { ...OFFERED_AND_WAITING, shared: { ...OFFERED_AND_WAITING.shared, assetPool: emptyAssetPool() } };
    const offered = modelOf(state(drained)).shop!.spaces[1]!;
    expect(offered.buy?.disabled).toBe("Med Team has no copies left in the Asset Pool.");
  });

  it("refuses a Buy on an Aspect the chosen Agent has not unlocked", () => {
    // Agent 1 started Aggression; the offer is Protection. It has the XP, so the Aspect is the reason it is refused.
    const funded: EndeavorRun = {
      ...OFFERED_AND_WAITING,
      agents: [{ ...OFFERED_AND_WAITING.agents[0], xp: 5000 }, OFFERED_AND_WAITING.agents[1]],
    };
    const shop = {
      ...funded.shared.shop.spaces,
      A: {
        tier: "A" as const,
        state: "offered" as const,
        aspect: "protection" as const,
        cardId: cardId("01080"),
        cardTier: "S" as const,
      },
    };
    const model = modelOf(
      state(
        { ...funded, shared: { ...funded.shared, shop: { spaces: shop } } },
        { buyer: { B: "A2", A: "A1", S: "A1" } },
      ),
    );
    expect(model.shop?.spaces[1]?.buy?.disabled).toBe("Med Team is Protection, which Agent 1 has not unlocked.");
  });

  it("says a bought space is Sold and offers nothing more from it", () => {
    const sold = withShop({
      B: { tier: "B", state: "sold" },
      A: { tier: "A", state: "offered", aspect: "protection", cardId: cardId("01080"), cardTier: "A" },
      S: { tier: "S", state: "empty", aspect: "basic" },
    });
    const space = modelOf(state(sold)).shop!.spaces[0]!;
    expect(space.state).toBe("sold");
    expect(space.label).toBe("Sold");
    expect(space.cardId).toBeNull();
    expect(space.buyer).toBeNull();
    expect(space.buy).toBeNull();
  });

  it("asks before buying: the card, the Agent who pays and the price, with the two answers", () => {
    expect(modelOf(state(OFFERED_AND_WAITING)).confirmBuy).toBeNull();
    const confirm = modelOf(state(OFFERED_AND_WAITING, { buyingTier: "A" })).confirmBuy!;
    expect(confirm.heading).toBe("Buy this Asset?");
    expect(confirm.body).toBe(
      "Med Team goes to Agent 1's General Assets for 500 XP. One copy leaves the shared Asset Pool.",
    );
    expect(confirm.keepLabel).toBe("Keep shop");
    expect(confirm.confirmLabel).toBe("Buy");
  });

  it("takes the shop's Buy away while the page asks about deleting the run", () => {
    const offered = modelOf(state(OFFERED_AND_WAITING, { confirmingDelete: true })).shop!.spaces[1]!;
    expect(offered.buyer).toBeNull();
    expect(offered.buy).toBeNull();
  });
});

describe("the Helicarrier's debrief and undo", () => {
  const settledOnce = (): EndeavorRun => ({
    ...RUN,
    history: [
      {
        n: 1,
        at: "2026-12-08T13:00:00.000Z",
        kind: "settle",
        agent: "shared",
        result: "Won Breakout",
        detail: {
          nodeId: "run-1/R-01/DZ-1/1",
          reality: 1,
          dz: 1,
          attempt: 1,
          scenarioId: "breakout",
          difficulty: "standard",
          seed: 7,
          outcome: "win",
          xp: { A1: 200, A2: 200 },
          cards: { A1: [], A2: [] },
          shawarma: 0,
          rolls: null,
          techBefore: { A1: null, A2: null },
          techAfter: { A1: null, A2: null },
          lossStreakBefore: { A1: 0, A2: 0 },
        },
      },
    ],
    debrief: { outcome: "win", at: "2026-12-08T13:00:00.000Z" },
  });

  it("shows a win's obligatory debrief and hides the map until it is performed", () => {
    const model = modelOf(state(settledOnce()));
    expect(model.debrief).toMatchObject({
      heading: "Debrief owed",
      body: "The mission was a success: the shop must be restocked before the next one.",
      restockLabel: "Restock the shop",
      keepLabel: null,
    });
    expect(model.map).toBeNull();
    expect(model.shop).toBeNull();
  });

  it("lets a loss keep the shop", () => {
    const run = { ...settledOnce(), debrief: { outcome: "loss" as const, at: "2026-12-08T13:00:00.000Z" } };
    expect(modelOf(state(run)).debrief?.keepLabel).toBe("Keep the shop");
  });

  it("offers Undo on the latest settlement, and says why when a later decision blocks it", () => {
    const latest = modelOf(state(settledOnce()));
    expect(latest.undo?.label).toBe("Undo the settlement");
    expect(latest.undo?.reason).toBeNull();

    const later: EndeavorRun = {
      ...settledOnce(),
      history: [
        ...settledOnce().history,
        { n: 2, at: "2026-12-08T14:00:00.000Z", kind: "equip", agent: "A1", result: "Equipped", detail: {} as never },
      ],
    };
    expect(modelOf(state(later)).undo?.reason).toBe("Only the latest settlement can be undone.");
  });

  it("asks before undoing", () => {
    const model = modelOf(state(settledOnce(), { confirmingUndo: true }));
    expect(model.confirmUndo).toEqual({
      heading: "Undo the settlement",
      body: "Undo the last settlement? XP, Loot and the Tech card go back; the roll log keeps its draws.",
      keepLabel: "Keep it",
      confirmLabel: "Undo it",
    });
  });

  it("offers Justice and Leadership per Agent, with the package's own refusal", () => {
    const poor = modelOf(state({ ...RUN, agents: [{ ...RUN.agents[0], xp: 0 }, RUN.agents[1]] }));
    const offers = poor.learn?.agents[0]?.offers ?? [];
    expect(offers.map((offer) => offer.aspect)).toEqual(["justice", "leadership"]);
    expect(offers[0]?.disabled).toContain("learning Justice costs 2500");

    const rich: EndeavorRun = { ...RUN, agents: [{ ...RUN.agents[0], xp: 5000 }, RUN.agents[1]] };
    const paid = modelOf(state(rich)).learn?.agents[0]?.offers[0];
    expect(paid?.disabled).toBeNull();
    expect(paid?.label).toBe("Learn Justice · 2,500 XP");
  });

  it("asks before learning, in the Agent's and the Aspect's own words", () => {
    const rich: EndeavorRun = { ...RUN, agents: [{ ...RUN.agents[0], xp: 5000 }, RUN.agents[1]] };
    const model = modelOf(state(rich, { learning: { agent: "A1", aspect: "justice" } }));
    expect(model.learn?.confirm?.body).toContain("spends 2,500 XP to learn Justice");
    expect(model.learn?.confirm?.confirmLabel).toBe("Learn it");
  });

  it("hides the section while a draft is pending", () => {
    expect(modelOf(state(withPendingSettlement())).learn).toBeNull();
  });

  it("offers an R&D bundle per unlocked Aspect per Agent, with the package's own refusal", () => {
    const poor = modelOf(state());
    expect(poor.research?.heading).toBe("Research and Development");
    const offers = poor.research?.agents[0]?.offers ?? [];
    // Agent 1 unlocked Basic and its starting Aggression only: Justice and Leadership are never offered.
    expect(offers.map((offer) => offer.aspect)).toEqual(["basic", "aggression"]);
    expect(offers.map((offer) => offer.label)).toEqual(["R&D · Basic · 750 XP", "R&D · Aggression · 750 XP"]);
    expect(offers[0]?.disabled).toBe("Agent 1 has 0 XP; an R&D bundle costs 750.");
    expect(poor.research?.agents[1]?.offers.map((offer) => offer.aspect)).toEqual(["basic", "protection"]);

    const rich: EndeavorRun = { ...RUN, agents: [{ ...RUN.agents[0], xp: 5000 }, RUN.agents[1]] };
    const paid = modelOf(state(rich)).research?.agents[0]?.offers[0];
    expect(paid?.disabled).toBeNull();
    expect(paid?.label).toBe("R&D · Basic · 750 XP");
  });

  it("asks before buying an R&D bundle, in the Agent's and the Aspect's own words", () => {
    const rich: EndeavorRun = { ...RUN, agents: [{ ...RUN.agents[0], xp: 5000 }, RUN.agents[1]] };
    const model = modelOf(state(rich, { researching: { agent: "A1", aspect: "basic" } }));
    expect(model.research?.confirm).toEqual({
      heading: "Research and Development",
      body: "Agent 1 spends 750 XP on an R&D bundle of Basic: one D6 decides the bundle, drawn from the Supply into their General Assets.",
      keepLabel: "Keep",
      confirmLabel: "Buy bundle",
    });
    // An Agent who cannot pay is never asked.
    expect(modelOf(state(RUN, { researching: { agent: "A1", aspect: "basic" } })).research?.confirm).toBeNull();
  });

  it("hides Research and Development while a draft is pending, a debrief is owed, or Delete is asked", () => {
    expect(modelOf(state(withPendingSettlement())).research).toBeNull();
    const owed: EndeavorRun = { ...RUN, debrief: { outcome: "win", at: "2026-12-08T13:00:00.000Z" } };
    expect(modelOf(state(owed)).research).toBeNull();
    expect(modelOf(state(RUN, { confirmingDelete: true })).research).toBeNull();
  });

  it("offers the run log whatever the run is waiting on, because it only reads", () => {
    expect(modelOf(state()).log).toEqual({ label: "Run log" });
    // A pending draft keeps it: the log is how the draft is explained.
    expect(modelOf(state(withPendingSettlement())).log).toEqual({ label: "Run log" });
    expect(modelOf(state(RUN, { run: null })).log).toBeNull();
  });
});

describe("the Helicarrier's Trade", () => {
  const MED_TEAM: OwnedAsset = { cardId: cardId("01080"), cardTier: "S", source: "pool" };

  /** A run where A1 holds Med Team in General Assets and 1,000 XP, and A2 holds nothing to give. */
  const givable = (): EndeavorRun =>
    ({
      ...RUN,
      agents: [{ ...RUN.agents[0], xp: 1000, generalAssets: [MED_TEAM] }, RUN.agents[1]],
    }) as EndeavorRun;

  /** A run where each Agent has learned a different Aspect (written straight onto the unlock lists). */
  const learnedRun = (): EndeavorRun =>
    ({
      ...RUN,
      agents: [
        { ...RUN.agents[0], unlockedAspects: ["basic", RUN.agents[0].startingAspect, "justice"] },
        { ...RUN.agents[1], unlockedAspects: ["basic", RUN.agents[1].startingAspect, "leadership"] },
      ],
    }) as EndeavorRun;

  it("offers only the giver's General Assets, never the deck's, each naming the receiver", () => {
    const trade = modelOf(state(givable())).trade!;
    expect(trade.heading).toBe("Trade");
    expect(trade.agents[0]!.assets).toEqual([
      {
        asset: MED_TEAM,
        label: "Med Team",
        meta: "Tier S",
        trade: { label: "Trade to Agent 2", disabled: null },
      },
    ]);
    // The twenty-five decked Assets are not givable: only unequipped ones are.
    expect(trade.agents[0]!.assets).toHaveLength(1);
    expect(trade.agents[1]!.assets).toEqual([]);
    expect(trade.agents[1]!.noAssetsLabel).toBe("No General Assets to trade.");
  });

  it("bounds the typed XP amount by the giver's balance, in the package's own words", () => {
    const run = givable();
    const typed = (text: string) =>
      modelOf(state(run, { tradeXpAmounts: { A1: text, A2: "" } })).trade!.agents[0]!.xpTrade;

    expect(typed("300")).toMatchObject({ amountValue: "300", balance: "XP 1,000" });
    expect(typed("300").trade).toEqual({ label: "Trade XP to Agent 2", disabled: null });
    // Comma-grouped balances, as printed, read as the numbers they name; surrounding spaces are trimmed.
    expect(typed("1,000").trade.disabled).toBeNull();
    expect(typed(" 300 ").trade.disabled).toBeNull();
    expect(typed("1001").trade.disabled).toBe("Agent 1 has 1000 XP; it cannot trade 1001 XP.");
    expect(typed("").trade.disabled).toBe("The XP amount must be a whole, positive number.");
    expect(typed("0").trade.disabled).toBe("The XP amount must be a whole, positive number.");
    expect(typed("-50").trade.disabled).toBe("The XP amount must be a whole, positive number.");
    // Loose number spellings `Number()` would accept are not amounts: exponents, hex, decimals, broken grouping.
    for (const text of ["1e3", "0x10", "100.0", "1,00", "+300"]) {
      expect(typed(text).trade.disabled).toBe("The XP amount must be a whole, positive number.");
    }
  });

  it("names each Agent's learned Aspects and offers the swap whole", () => {
    const swap = modelOf(state(learnedRun())).trade!.swap;
    expect(swap).toEqual({
      label: "Swap Aspects",
      disabled: null,
      lines: ["Agent 1 learned: Justice", "Agent 2 learned: Leadership"],
    });
  });

  it("says why the swap cannot be pressed when neither Agent has learned anything", () => {
    const swap = modelOf(state()).trade!.swap;
    expect(swap.disabled).toBe("Neither Agent has a learned Aspect to swap.");
    expect(swap.lines).toEqual(["Agent 1 learned: none", "Agent 2 learned: none"]);
  });

  it("says why the swap cannot be pressed when a deck would lose its learned Aspect", () => {
    // A2 learns Leadership and decks one of its cards; A1 (Justice only, nothing Justice decked) may swap, A2 may not.
    const leadership = ASSET_POOL_ENTRIES.find(
      (entry) => entry.aspect === "leadership" && entry.cardTier === "B" && entry.quantity > 0,
    )!;
    const asset: OwnedAsset = { cardId: leadership.cardId, cardTier: "B", source: "pool" };
    let run = {
      ...learnedRun(),
      agents: [RUN.agents[0], { ...RUN.agents[1], xp: 5000, generalAssets: [asset] }],
    } as EndeavorRun;
    const learned = learnAspect(run, "A2", "leadership", "2026-12-13T12:00:00.000Z");
    if (!learned.ok) throw new Error("the fixture could not learn Leadership");
    run = learned.run;
    const equipped = equipAsset(run, "A2", asset, "2026-12-13T12:00:00.000Z");
    if (!equipped.ok) throw new Error("the fixture could not deck the Leadership Asset");

    const swap = modelOf(state(equipped.run)).trade!.swap;
    expect(swap.disabled).toContain("Agent 2:");
    expect(swap.disabled).toContain("not Basic, not an unlocked Aspect");
    expect(swap.lines[1]).toBe("Agent 2 learned: Leadership");
  });

  it("asks before moving an Asset, an amount of XP, or the learned Aspects", () => {
    const assetConfirm = modelOf(
      state(givable(), { trading: { kind: "asset", from: "A1", to: "A2", asset: MED_TEAM } }),
    ).trade!.confirm;
    expect(assetConfirm).toEqual({
      heading: "Trade",
      body: "Med Team moves from Agent 1's General Assets to Agent 2's General Assets. Nothing is paid for it.",
      keepLabel: "Keep",
      confirmLabel: "Trade it",
    });

    const run = givable();
    expect(modelOf(state(run, { trading: { kind: "xp", from: "A1", to: "A2", amount: 300 } })).trade!.confirm).toEqual({
      heading: "Trade",
      body: "Agent 1 trades 300 XP to Agent 2.",
      keepLabel: "Keep",
      confirmLabel: "Trade it",
    });

    expect(modelOf(state(learnedRun(), { trading: { kind: "swap" } })).trade!.confirm).toEqual({
      heading: "Trade",
      body:
        "Agent 1 and Agent 2 swap their learned Aspects: Agent 1 ends with Leadership learned; " +
        "Agent 2 ends with Justice learned. Basic and each Agent's starting Aspect stay put.",
      keepLabel: "Keep",
      confirmLabel: "Swap them",
    });
  });

  it("presents the effective swap result when an incoming Aspect is already the receiver's starting Aspect", () => {
    // A2's learned list holds Aggression — A1's starting Aspect — so A1 gains nothing from that side, while A2
    // receives A1's Justice. The question must say what each Agent ends with, not what each intended to send.
    const run: EndeavorRun = {
      ...RUN,
      agents: [
        { ...RUN.agents[0], unlockedAspects: ["basic", RUN.agents[0].startingAspect, "justice"] },
        { ...RUN.agents[1], unlockedAspects: ["basic", RUN.agents[1].startingAspect, RUN.agents[0].startingAspect] },
      ],
    } as EndeavorRun;
    const confirm = modelOf(state(run, { trading: { kind: "swap" } })).trade!.confirm;
    expect(confirm?.body).toBe(
      "Agent 1 and Agent 2 swap their learned Aspects: Agent 1 ends with no learned Aspects; " +
        "Agent 2 ends with Justice learned. Basic and each Agent's starting Aspect stay put.",
    );
  });

  it("stops asking when the run has moved on under the question", () => {
    // The Asset is no longer A1's to give, so the question drops rather than confirming into a refusal.
    const model = modelOf(state(RUN, { trading: { kind: "asset", from: "A1", to: "A2", asset: MED_TEAM } }));
    expect(model.trade!.confirm).toBeNull();
  });

  it("is available exactly when Learn is: hidden behind a draft, a debrief or the delete question", () => {
    expect(modelOf(state(withPendingSettlement())).trade).toBeNull();
    const owed: EndeavorRun = { ...RUN, debrief: { outcome: "win", at: "2026-12-08T13:00:00.000Z" } };
    expect(modelOf(state(owed)).trade).toBeNull();
    expect(modelOf(state(RUN, { confirmingDelete: true })).trade).toBeNull();
    expect(modelOf(state()).trade).not.toBeNull();
  });

  it("carries the Encounter's refusal while a game is in progress", () => {
    const attempt = {
      nodeId: "run-1/R-01/DZ-1/1",
      reality: 1,
      dz: 1,
      attempt: 1,
      scenarioId: "rhino",
      difficulty: "standard" as const,
      modularSetIds: [],
      rewardModularSetIds: [],
      seed: 1,
      launchedAt: "2026-12-08T12:00:00.000Z",
    };
    const trade = modelOf(state({ ...givable(), activeAttempt: attempt })).trade!;
    expect(trade.swap.disabled).toBe(
      "An Encounter is in progress. The Helicarrier's actions wait until it is settled.",
    );
    expect(trade.agents[0]!.assets[0]!.trade.disabled).toBe(trade.swap.disabled);
  });
});
