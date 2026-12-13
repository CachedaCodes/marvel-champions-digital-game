// @vitest-environment happy-dom
/**
 * The Helicarrier screen of one visit: the load (nothing rolled), Restock behind its confirmation, the package's two
 * rules applied on a confirmed press and saved conditionally, a conflict that reloads instead of overwriting, and
 * "Your Choice" opened only for a space that rolled a 6.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EndeavorRun, Shop } from "@mc/endeavor";
import type { EndeavorHubPageModel } from "../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.types.js";

const h = vi.hoisted(() => ({
  /** The run the fake storage answers: what a load reads back. */
  loaded: null as unknown,
  loads: 0,
  saves: [] as unknown[],
  /** What a write answers: the storage's own contract, with a fresh revision and token. */
  write: (run: unknown) => ({ ok: true, run: { ...(run as object), revision: 2, writeId: "write-2" } }) as unknown,
  requests: [] as { key: string; data: unknown }[],
}));

vi.mock("../../../endeavor/endeavor-service.js", () => ({
  endeavorService: () => ({
    loadRun: async () => {
      h.loads += 1;
      return h.loaded;
    },
    saveRun: async (run: unknown) => {
      h.saves.push(run);
      return h.write(run);
    },
    deleteRun: async () => true,
    timestamp: () => "2026-12-08T12:00:00.000Z",
  }),
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return true;
  },
}));

const { cardId } = await import("@mc/content");
const { ASSET_POOL_ENTRIES, bucketKeyOf, bucketSupply, emptyAssetPool, starterPackageOf, suitUp, tierCHeroesOf } =
  await import("@mc/endeavor");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { PictureLeases } = await import("../../../dom/picture-leases.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { ENDEAVOR_HUB_EVENT } =
  await import("../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.types.js");
const { startEndeavorHubScreen } = await import("./screen.js");

const ROSTER = tierCHeroesOf();

/** A run with a fixed seed: two Tier-C heroes, one of each starting Aspect, an empty shop and an empty roll log. */
function aRun(spaces?: Shop["spaces"], xp = 0): EndeavorRun {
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
  const run: EndeavorRun = {
    ...result.run,
    agents: [{ ...result.run.agents[0], xp }, result.run.agents[1]],
  };
  return spaces ? { ...run, shared: { ...run.shared, shop: { spaces } } } : run;
}

/** A run holding a Settlement draft, the way Game over leaves it after a victory. */
function aPendingRun(): EndeavorRun {
  const run = aRun();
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
    ...run,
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

/** A Basic card neither package deals, so a purchase is the only copy of its title the deck could hold. */
const SPARE = ASSET_POOL_ENTRIES.find(
  (entry) =>
    entry.aspect === "basic" &&
    entry.cardTier === "C" &&
    entry.quantity > 0 &&
    ![...starterPackageOf("aggression"), ...starterPackageOf("protection")].some(
      (dealt) => String(dealt) === String(entry.cardId),
    ),
)!;

/** The run with an offer of `SPARE` in its Tier-B space, and the XP to buy it. */
function aRunWithOffer(xp = 1000): EndeavorRun {
  return aRun(
    {
      B: { tier: "B", state: "offered", aspect: SPARE.aspect, cardId: SPARE.cardId, cardTier: SPARE.cardTier },
      A: { tier: "A", state: "unrestocked" },
      S: { tier: "S", state: "unrestocked" },
    },
    xp,
  );
}

/** Freezes everything, so a screen that writes into the run it loaded fails loudly instead of drifting from storage. */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};

beforeEach(() => {
  h.loaded = deepFreeze(aRun());
  h.loads = 0;
  h.saves.length = 0;
  h.requests.length = 0;
  h.write = (run: unknown) => ({ ok: true, run: { ...(run as object), revision: 2, writeId: "write-2" } });
});

afterEach(() => {
  vi.clearAllMocks();
});

function open() {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-endeavor-hub-page"];
  const element = page as unknown as Record<string, unknown>;
  element.scrollerFor = () => null;
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-endeavor-hub-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: new PictureLeases(),
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async (fn) => {
      fn();
      return true;
    },
    focus: {
      focus: () => undefined,
      get focused() {
        return null;
      },
    },
    stops: () => new Map(),
  });
  const view = startEndeavorHubScreen({
    scene: {} as never,
    data: { runId: "run-1" },
    host,
    screen: { launch: () => undefined, stopOwn: () => undefined, isActive: () => false } as never,
    hints: { glyph: () => null } as never,
  });
  const model = () => {
    view.paint(page, new PictureLeases(), campaignFrameOf({ width: 1440, height: 900 }));
    return (page as unknown as { model: EndeavorHubPageModel }).model;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(ENDEAVOR_HUB_EVENT, { detail }));
  return { visit, host, view, page, model, press, redraw };
}

describe("the Helicarrier screen", () => {
  it("reads the run and shows three unrestocked spaces without rolling anything", async () => {
    const { model } = open();
    await flush();
    const shop = model().shop!;
    expect(shop.spaces.map((space) => space.state)).toEqual(["unrestocked", "unrestocked", "unrestocked"]);
    expect(shop.spaces.map((space) => space.cost)).toEqual(["250 XP", "500 XP", "1,000 XP"]);
    expect(h.loads).toBe(1);
    expect(h.saves).toEqual([]);
    expect((h.loaded as EndeavorRun).shared.rolls).toEqual([]);
  });

  it("opens Restock's confirmation without rolling, and rolls only on the confirmed press", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "restock" });
    await flush();
    expect(model().confirmRestock?.heading).toBe("Restock the shop?");
    expect(h.saves).toEqual([]);
    expect((h.loaded as EndeavorRun).shared.rolls).toEqual([]);

    press({ type: "confirm-restock" });
    await flush();
    // One write, the run as the package built it: the shop filled and the roll log grew by its draws.
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.shared.rolls.length).toBeGreaterThanOrEqual(3);
    expect(saved.shared.shop).not.toEqual((h.loaded as EndeavorRun).shared.shop);
    expect(model().confirmRestock).toBeNull();
    expect(model().error).toBeNull();
    expect(model().shop!.spaces.some((space) => space.state !== "unrestocked")).toBe(true);
    // The run the screen loaded was never written into.
    expect((h.loaded as EndeavorRun).shared.rolls).toEqual([]);
  });

  it("keep-shop closes the confirmation and writes nothing", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "restock" });
    press({ type: "keep-shop" });
    await flush();
    expect(model().confirmRestock).toBeNull();
    expect(h.saves).toEqual([]);
  });

  it("a conflict reloads the run and says so, keeping the newer record", async () => {
    const { model, press } = open();
    await flush();
    // Another writer moved the run on: the save is refused, and the read after it answers the newer record.
    h.write = () => ({ ok: false, reason: "conflict" });
    const newer = aRun({
      B: { tier: "B", state: "offered", aspect: "justice", cardId: cardId("01060"), cardTier: "B" },
      A: { tier: "A", state: "unrestocked" },
      S: { tier: "S", state: "unrestocked" },
    });
    h.loaded = deepFreeze(newer);

    press({ type: "restock" });
    press({ type: "confirm-restock" });
    await flush();
    expect(h.loads).toBe(2);
    expect(model().error).toBe("This run changed elsewhere. The shop was reloaded: check it before acting again.");
    expect(model().confirmRestock).toBeNull();
    expect(model().shop!.spaces[0]!.label).toBe("For Justice!");
  });

  it("opens 'Your Choice' only for a space that rolled a 6, and saves the answer it is given", async () => {
    h.loaded = deepFreeze(
      aRun({
        B: { tier: "B", state: "unresolved" },
        A: { tier: "A", state: "offered", aspect: "protection", cardId: cardId("01080"), cardTier: "A" },
        S: { tier: "S", state: "unrestocked" },
      }),
    );
    const { model, press } = open();
    await flush();
    press({ type: "choose-aspect", tier: "A" });
    await flush();
    expect(model().choice).toBeNull();

    press({ type: "choose-aspect", tier: "B" });
    await flush();
    expect(model().choice?.tier).toBe("B");

    press({ type: "pick-aspect", tier: "B", aspect: "justice" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.shared.shop.spaces.B).toMatchObject({ state: "offered", aspect: "justice" });
    expect(saved.shared.rolls).toHaveLength(1);
    expect(model().choice).toBeNull();
    expect(model().shop!.spaces[0]!.state).toBe("offered");
  });

  it("takes no answer for the delete question's shop action, and Back leaves once", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "delete-run" });
    await flush();
    press({ type: "restock" });
    await flush();
    expect(model().confirmRestock).toBeNull();
    expect(model().shop!.spaces.every((space) => space.choose === null)).toBe(true);

    press({ type: "keep-run" });
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests.map((request) => request.key)).toEqual(["EndeavorShelf"]);
  });

  it("buys on a confirmed press: XP falls, the copy leaves its bucket, the space reads Sold and one write is made", async () => {
    h.loaded = deepFreeze(aRunWithOffer(1000));
    const { model, press } = open();
    await flush();
    const key = bucketKeyOf(SPARE);
    const copies = bucketSupply((h.loaded as EndeavorRun).shared.assetPool, key);

    press({ type: "buy", tier: "B" });
    await flush();
    expect(model().confirmBuy?.body).toContain(SPARE.printedName);
    expect(h.saves).toEqual([]);

    press({ type: "confirm-buy" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.agents[0].xp).toBe(750);
    expect(saved.agents[0].generalAssets).toEqual([{ cardId: SPARE.cardId, cardTier: SPARE.cardTier, source: "pool" }]);
    expect(saved.shared.shop.spaces.B).toEqual({ tier: "B", state: "sold" });
    expect(bucketSupply(saved.shared.assetPool, key)).toBe(copies - 1);
    expect(saved.history.map((event) => event.kind)).toEqual(["purchase", "achievement"]);
    expect(model().confirmBuy).toBeNull();
    expect(model().shop!.spaces[0]!.label).toBe("Sold");
    // A purchase is a decision: the run's dice and roll log stand still.
    expect((h.loaded as EndeavorRun).shared.rolls).toEqual([]);
  });

  it("shows a refusal in the package's words and writes nothing", async () => {
    const offer = aRunWithOffer(1000);
    h.loaded = deepFreeze({
      ...offer,
      shared: { ...offer.shared, assetPool: emptyAssetPool() },
    });
    const { model, press } = open();
    await flush();

    press({ type: "buy", tier: "B" });
    press({ type: "confirm-buy" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().error).toContain("no copies left in the Asset Pool");
    expect(model().confirmBuy).toBeNull();
    expect(model().shop!.spaces[0]!.state).toBe("offered");
  });

  it("learns an Aspect on a confirmed press: XP falls, 15 assets arrive and one write is made", async () => {
    h.loaded = deepFreeze(aRun(undefined, 5000));
    const { model, press } = open();
    await flush();

    press({ type: "learn", agent: "A1", aspect: "justice" });
    await flush();
    expect(model().learn?.confirm?.body).toContain("learn Justice");
    expect(h.saves).toEqual([]);

    press({ type: "confirm-learn" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.agents[0].xp).toBe(2500);
    expect(saved.agents[0].unlockedAspects).toContain("justice");
    expect(saved.agents[0].generalAssets).toHaveLength(15);
    expect(saved.history.map((event) => event.kind)).toEqual(["learn-aspect", "achievement"]);
    expect(model().learn?.confirm).toBeNull();
  });

  it("keeps the XP when the Aspect question is answered with Keep", async () => {
    h.loaded = deepFreeze(aRun(undefined, 5000));
    const { model, press } = open();
    await flush();
    press({ type: "learn", agent: "A1", aspect: "justice" });
    await flush();
    press({ type: "keep-learn" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().learn?.confirm).toBeNull();
  });

  it("buys an R&D bundle on a confirmed press: XP falls before the roll, the run's stream pays, and one write is made", async () => {
    h.loaded = deepFreeze(aRun(undefined, 2000));
    const { model, press } = open();
    await flush();

    press({ type: "research", agent: "A1", aspect: "basic" });
    await flush();
    expect(model().research?.confirm?.body).toContain("R&D bundle of Basic");
    expect(h.saves).toEqual([]);
    // Opening the question draws nothing.
    expect((h.loaded as EndeavorRun).shared.rolls).toEqual([]);

    press({ type: "confirm-research" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    // Seed 4242 rolls a 1 first: 3 Tier-B cards of Basic, all from the Supply, no compensation.
    expect(saved.agents[0].xp).toBe(1250);
    expect(saved.agents[0].generalAssets.map((asset) => asset.cardTier)).toEqual(["B", "B", "B"]);
    expect(saved.shared.rolls.map((roll) => roll.purpose)).toEqual([
      "research-and-development:bundle",
      "research-and-development:B",
      "research-and-development:B",
      "research-and-development:B",
    ]);
    expect(saved.shared.rolls[0]?.value).toBe(1);
    expect(saved.history.map((event) => event.kind)).toEqual(["research-and-development", "achievement"]);
    expect(model().research?.confirm).toBeNull();
    // The run the screen loaded was never written into.
    expect((h.loaded as EndeavorRun).shared.rolls).toEqual([]);
  });

  it("keeps the XP when the R&D question is answered with Keep", async () => {
    h.loaded = deepFreeze(aRun(undefined, 2000));
    const { model, press } = open();
    await flush();
    press({ type: "research", agent: "A1", aspect: "basic" });
    await flush();
    press({ type: "keep-research" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().research?.confirm).toBeNull();
  });

  it("shows an R&D refusal in the package's words and writes nothing", async () => {
    h.loaded = deepFreeze(aRun(undefined, 749));
    const { model, press } = open();
    await flush();
    press({ type: "research", agent: "A1", aspect: "basic" });
    press({ type: "confirm-research" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().error).toContain("an R&D bundle costs 750");
    expect(model().research?.confirm).toBeNull();
  });

  it("refuses a stale R&D press in the package's words, without entering the researching state", async () => {
    // Agent 1 has not unlocked Justice: a press naming it is stale (the page never offers it), so the screen asks
    // the package before entering the researching state and says why, rather than stranding a silent dialog.
    h.loaded = deepFreeze(aRun(undefined, 2000));
    const { model, press } = open();
    await flush();
    press({ type: "research", agent: "A1", aspect: "justice" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().research?.confirm).toBeNull();
    expect(model().error).toBe("Justice is an Aspect Agent 1 has not unlocked.");
    // No question is up, so a confirm press answers nothing and writes nothing either.
    press({ type: "confirm-research" });
    await flush();
    expect(h.saves).toEqual([]);
  });

  it("opens the deck screen with the run's id", async () => {
    const { press } = open();
    await flush();
    press({ type: "decks" });
    await flush();
    expect(h.requests).toEqual([{ key: "EndeavorDeck", data: { runId: "run-1" } }]);
  });

  it("opens an Agent's deck on that Agent", async () => {
    const { press } = open();
    await flush();
    press({ type: "decks", agent: "A2" });
    await flush();
    expect(h.requests).toEqual([{ key: "EndeavorDeck", data: { runId: "run-1", agent: "A2" } }]);
  });

  it("opens the run log with the run's id, writing nothing", async () => {
    const { press } = open();
    await flush();
    press({ type: "log" });
    await flush();
    expect(h.requests).toEqual([{ key: "EndeavorLog", data: { runId: "run-1" } }]);
    expect(h.saves).toEqual([]);
  });

  it("gives a pending draft the shop's place, refuses the shop and the map, and opens its Aftermath", async () => {
    h.loaded = deepFreeze(aPendingRun());
    const { model, press } = open();
    await flush();
    expect(model().settlement?.encounter).toBe("Breakout");
    expect(model().shop).toBeNull();
    expect(model().map).toBeNull();

    press({ type: "map" });
    press({ type: "restock" });
    await flush();
    expect(h.requests).toEqual([]);
    expect(model().confirmRestock).toBeNull();
    expect(h.saves).toEqual([]);

    press({ type: "show-aftermath" });
    await flush();
    expect(h.requests).toEqual([{ key: "EndeavorAftermath", data: { runId: "run-1" } }]);
  });

  /** Med Team in A1's General Assets: the one copy a Trade press may move. */
  const TRADE_ASSET = { cardId: cardId("01080"), cardTier: "S" as const, source: "pool" as const };

  /** A run where A1 holds `TRADE_ASSET` in General Assets and the given XP. */
  function aRunTrading(xp = 1000): EndeavorRun {
    const base = aRun(undefined, xp);
    return {
      ...base,
      agents: [{ ...base.agents[0], generalAssets: [TRADE_ASSET] }, base.agents[1]],
    } as EndeavorRun;
  }

  it("trades a General Asset on a confirmed press: the copy moves, one event, one write", async () => {
    h.loaded = deepFreeze(aRunTrading());
    const { model, press } = open();
    await flush();

    press({ type: "trade-asset", from: "A1", to: "A2", asset: TRADE_ASSET });
    await flush();
    expect(model().trade?.confirm?.body).toContain("Med Team moves from Agent 1's General Assets to Agent 2's");
    expect(h.saves).toEqual([]);

    press({ type: "confirm-trade" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.agents[0].generalAssets).toEqual([]);
    expect(saved.agents[1].generalAssets).toEqual([TRADE_ASSET]);
    expect(saved.history.map((event) => event.kind)).toEqual(["trade-asset"]);
    expect(model().trade?.confirm).toBeNull();
    // The run the screen loaded was never written into.
    expect((h.loaded as EndeavorRun).agents[0].generalAssets).toEqual([TRADE_ASSET]);
  });

  it("keeps the Asset when the Trade question is answered with Keep", async () => {
    h.loaded = deepFreeze(aRunTrading());
    const { model, press } = open();
    await flush();
    press({ type: "trade-asset", from: "A1", to: "A2", asset: TRADE_ASSET });
    await flush();
    press({ type: "keep-trade" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().trade?.confirm).toBeNull();
  });

  it("trades the typed XP on a confirmed press: balances move, the draft clears, one write", async () => {
    h.loaded = deepFreeze(aRunTrading(1000));
    const { model, press } = open();
    await flush();

    press({ type: "trade-xp-amount", agent: "A1", value: "300" });
    await flush();
    expect(model().trade?.agents[0]?.xpTrade.amountValue).toBe("300");
    expect(h.saves).toEqual([]);

    press({ type: "trade-xp", agent: "A1" });
    await flush();
    expect(model().trade?.confirm?.body).toBe("Agent 1 trades 300 XP to Agent 2.");
    expect(h.saves).toEqual([]);

    press({ type: "confirm-trade" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.agents[0].xp).toBe(700);
    expect(saved.agents[1].xp).toBe(300);
    expect(saved.history.map((event) => event.kind)).toEqual(["trade-xp"]);
    expect(model().trade?.confirm).toBeNull();
    expect(model().trade?.agents[0]?.xpTrade.amountValue).toBe("");
  });

  it("refuses XP beyond the giver's balance before asking, and writes nothing", async () => {
    h.loaded = deepFreeze(aRunTrading(1000));
    const { model, press } = open();
    await flush();
    press({ type: "trade-xp-amount", agent: "A1", value: "2000" });
    press({ type: "trade-xp", agent: "A1" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().error).toContain("cannot trade 2000 XP");
    expect(model().trade?.confirm).toBeNull();
  });

  it("reads a comma-grouped XP amount and refuses loose number spellings", async () => {
    h.loaded = deepFreeze(aRunTrading(1000));
    const { model, press } = open();
    await flush();

    // "1e3" is a number to `Number()`, but not an amount as balances are printed: refused before asking.
    press({ type: "trade-xp-amount", agent: "A1", value: "1e3" });
    press({ type: "trade-xp", agent: "A1" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().error).toContain("whole, positive number");
    expect(model().trade?.confirm).toBeNull();

    // The grouped spelling of the same balance trades whole.
    press({ type: "trade-xp-amount", agent: "A1", value: "1,000" });
    press({ type: "trade-xp", agent: "A1" });
    await flush();
    expect(model().trade?.confirm?.body).toBe("Agent 1 trades 1,000 XP to Agent 2.");
    press({ type: "confirm-trade" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.agents[0].xp).toBe(0);
    expect(saved.agents[1].xp).toBe(1000);
  });

  it("swaps the learned Aspects on a confirmed press: one event, one write", async () => {
    const base = aRunTrading();
    const run: EndeavorRun = {
      ...base,
      agents: [
        { ...base.agents[0], unlockedAspects: ["basic", "aggression", "justice"] },
        { ...base.agents[1], unlockedAspects: ["basic", "protection", "leadership"] },
      ],
    } as EndeavorRun;
    h.loaded = deepFreeze(run);
    const { model, press } = open();
    await flush();

    press({ type: "swap-aspects" });
    await flush();
    expect(model().trade?.confirm?.body).toContain("swap their learned Aspects");
    expect(h.saves).toEqual([]);

    press({ type: "confirm-trade" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.agents[0].unlockedAspects).toEqual(["basic", "aggression", "leadership"]);
    expect(saved.agents[1].unlockedAspects).toEqual(["basic", "protection", "justice"]);
    expect(saved.history.map((event) => event.kind)).toEqual(["swap-aspects"]);
    expect(model().trade?.confirm).toBeNull();
  });

  it("refuses a swap with nothing to exchange before asking, and writes nothing", async () => {
    h.loaded = deepFreeze(aRunTrading());
    const { model, press } = open();
    await flush();
    press({ type: "swap-aspects" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().error).toContain("Neither Agent has a learned Aspect to swap");
    expect(model().trade?.confirm).toBeNull();
  });
});
