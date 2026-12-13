// @vitest-environment happy-dom
/**
 * The deck screen of one visit: the read of the run, the tab, every equip or remove as its own conditional write, a
 * refusal that writes nothing, and a conflict that reloads instead of overwriting.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardId } from "@mc/content";
import type { EndeavorRun } from "@mc/endeavor";
import type { EndeavorDeckPageModel } from "../../../views/endeavor/mc-endeavor-deck-page/mc-endeavor-deck-page.types.js";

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
    timestamp: () => "2026-12-08T12:00:00.000Z",
  }),
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return true;
  },
}));

const {
  ASSET_POOL_ENTRIES,
  countedCardsOf,
  equipMasteryCard,
  starterPackageOf,
  suitUp,
  takeMasteryCard,
  tierCHeroesOf,
} = await import("@mc/endeavor");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { PictureLeases } = await import("../../../dom/picture-leases.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { ENDEAVOR_DECK_EVENT } =
  await import("../../../views/endeavor/mc-endeavor-deck-page/mc-endeavor-deck-page.types.js");
const { startEndeavorDeckScreen } = await import("./screen.js");

const ROSTER = tierCHeroesOf();

/** A Basic card neither package deals: a General Asset whose title the deck does not already hold. */
const SPARE = ASSET_POOL_ENTRIES.find(
  (entry) =>
    entry.aspect === "basic" &&
    entry.cardTier === "C" &&
    entry.quantity > 0 &&
    ![...starterPackageOf("aggression"), ...starterPackageOf("protection")].some(
      (dealt) => String(dealt) === String(entry.cardId),
    ),
)!;

const ASSET = { cardId: SPARE.cardId, cardTier: SPARE.cardTier, source: "pool" as const };

/** A run with a fixed seed, A1 holding one spare Basic Asset in General Assets. */
function aRun(): EndeavorRun {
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
  return {
    ...result.run,
    agents: [{ ...result.run.agents[0], generalAssets: [ASSET] }, result.run.agents[1]],
  };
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
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-endeavor-deck-page"];
  const element = page as unknown as Record<string, unknown>;
  element.scrollerFor = () => null;
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-endeavor-deck-page">({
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
  const view = startEndeavorDeckScreen({
    scene: {} as never,
    data: { runId: "run-1" },
    host,
    screen: { launch: () => undefined, stopOwn: () => undefined, isActive: () => false } as never,
    hints: { glyph: () => null } as never,
  });
  const model = () => {
    view.paint(page, new PictureLeases(), campaignFrameOf({ width: 1440, height: 900 }));
    return (page as unknown as { model: EndeavorDeckPageModel }).model;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(ENDEAVOR_DECK_EVENT, { detail }));
  return { visit, host, view, page, model, press, redraw };
}

describe("the deck screen", () => {
  it("reads the run and shows the first Agent's deck and General Assets without writing", async () => {
    const { model } = open();
    await flush();
    expect(h.loads).toBe(1);
    expect(h.saves).toEqual([]);
    expect(model().agent?.agent).toBe("A1");
    expect(model().agent?.general).toHaveLength(1);
    expect(model().agent?.general[0]?.name).toBe(SPARE.printedName);
  });

  it("switches tabs without writing", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "tab", agent: "A2" });
    await flush();
    expect(model().agent?.agent).toBe("A2");
    expect(h.saves).toEqual([]);
  });

  it("equips an Asset: one conditional write, the deck one card larger, the history one event longer", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "equip", cardId: String(SPARE.cardId), cardTier: SPARE.cardTier, source: "pool" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.agents[0].generalAssets).toEqual([]);
    expect(saved.agents[0].deckAssets).toHaveLength(26);
    expect(countedCardsOf(saved.agents[0].deck)).toBe(41);
    expect(saved.history.map((event) => event.kind)).toEqual(["equip"]);
    expect(model().agent?.generalEmpty).toBe("No Assets outside the deck.");
  });

  it("sells an Asset only after the confirmation: the price, the copy back in the Supply and one event", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "sell", cardId: String(SPARE.cardId), cardTier: SPARE.cardTier, source: "pool" });
    await flush();
    // The press only asks: a pending sale writes nothing.
    expect(h.saves).toEqual([]);
    expect(model().confirm?.question).toContain("for 50 XP");
    press({ type: "confirm-sell" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.agents[0].xp).toBe(50);
    expect(saved.agents[0].generalAssets).toEqual([]);
    expect(saved.history.map((event) => event.kind)).toEqual(["sell"]);
    expect(model().confirm).toBeNull();
  });

  it("keeps the Asset when the sale is declined", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "sell", cardId: String(SPARE.cardId), cardTier: SPARE.cardTier, source: "pool" });
    await flush();
    press({ type: "keep-sell" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().confirm).toBeNull();
    expect(model().agent?.general).toHaveLength(1);
  });

  it("refuses to leave the deck at 39 cards, says why and writes nothing", async () => {
    const run = h.loaded as EndeavorRun;
    const pack = run.agents[0].deckAssets.find((asset) => asset.source === "package")!;
    const { model, press } = open();
    await flush();
    press({ type: "unequip", cardId: String(pack.cardId), cardTier: pack.cardTier, source: pack.source });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().error).toContain("at least 40");
    expect(model().agent?.general).toHaveLength(1);
  });

  it("reloads and says so when the write loses a race", async () => {
    h.write = () => ({ ok: false, reason: "conflict" });
    const { model, press } = open();
    await flush();
    press({ type: "equip", cardId: String(SPARE.cardId), cardTier: SPARE.cardTier, source: "pool" });
    await flush();
    expect(h.loads).toBe(2);
    expect(model().error).toBe("This run changed elsewhere. The deck was reloaded: check it before acting again.");
  });

  it("Back returns to the Helicarrier with the run's id", async () => {
    const { press } = open();
    await flush();
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: "EndeavorHub", data: { runId: "run-1" } }]);
  });

  it("takes a Mastery Card from the shared deck for free: one write, and the row becomes possessed", async () => {
    const before = h.loaded as EndeavorRun;
    const { model, press } = open();
    await flush();
    press({ type: "take-mastery", cardId: "16150" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.history.map((event) => event.kind)).toEqual(["mastery-take"]);
    expect(saved.agents[0].xp).toBe(before.agents[0].xp);
    const row = model().agent?.mastery.find((candidate) => candidate.cardId === "16150");
    expect(row?.state).toBe("possessed");
    // At zero Units the equip press is dimmed with the package's reason.
    expect(row?.action.move).toBe("equip-mastery");
    expect(row?.action.disabled).toContain("Mastery Units");
  });

  it("refuses an equip over capacity as the package words it, and writes nothing", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "take-mastery", cardId: "16150" });
    await flush();
    press({ type: "equip-mastery", cardId: "16150" });
    await flush();
    expect(h.saves).toHaveLength(1); // the take only
    expect(model().error).toContain("Mastery Units");
    expect(model().agent?.mastery.find((candidate) => candidate.cardId === "16150")?.state).toBe("possessed");
  });

  it("unequips an equipped Mastery Card in one write, back to possessed", async () => {
    const withUnit: EndeavorRun = {
      ...aRun(),
      history: [
        {
          n: 1,
          at: "2026-12-08T12:00:00.000Z",
          kind: "clearance-claim",
          agent: "A1",
          result: "fabricated claim",
          detail: { specialization: "commander", rank: 9, cost: 10000, card: null, masteryUnit: true },
        },
      ],
    };
    const taken = takeMasteryCard(withUnit, "A1", cardId("16150"), "2026-12-08T12:00:00.000Z");
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", cardId("16150"), "2026-12-08T12:00:00.000Z");
    if (!equipped.ok) throw new Error("unreachable");
    h.loaded = deepFreeze(equipped.run);

    const { model, press } = open();
    await flush();
    expect(model().agent?.mastery.find((candidate) => candidate.cardId === "16150")?.state).toBe("equipped");
    press({ type: "unequip-mastery", cardId: "16150" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.history.map((event) => event.kind)).toEqual([
      "clearance-claim",
      "mastery-take",
      "mastery-equip",
      "mastery-unequip",
    ]);
    expect(model().agent?.mastery.find((candidate) => candidate.cardId === "16150")?.state).toBe("possessed");
    expect(model().agent?.masteryCapacity).toBe("Mastery loadout: 0 of 1 Units");
  });
});
