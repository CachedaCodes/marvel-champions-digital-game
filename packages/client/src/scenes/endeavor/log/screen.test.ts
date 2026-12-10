// @vitest-environment happy-dom
/**
 * The run log screen of one visit: the read of the run (by id), the two sections painted from the record, a run that is
 * gone, and the way back to the Helicarrier. It never writes, so no save may happen whatever the page says.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EndeavorRun } from "@mc/endeavor";
import type { EndeavorLogPageModel } from "../../../views/endeavor/mc-endeavor-log-page/mc-endeavor-log-page.types.js";

const h = vi.hoisted(() => ({
  /** The run the fake storage answers: what a load reads back. */
  loaded: null as unknown,
  loads: 0,
  saves: [] as unknown[],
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
      return { ok: true, run };
    },
    timestamp: () => "2026-12-10T12:00:00.000Z",
  }),
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return true;
  },
}));

const { suitUp, tierCHeroesOf } = await import("@mc/endeavor");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { PictureLeases } = await import("../../../dom/picture-leases.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { ENDEAVOR_LOG_EVENT } =
  await import("../../../views/endeavor/mc-endeavor-log-page/mc-endeavor-log-page.types.js");
const { startEndeavorLogScreen } = await import("./screen.js");

const ROSTER = tierCHeroesOf();

/** A run with one purchase, one settlement and two draws already recorded. */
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
    history: [
      {
        n: 1,
        at: "2026-12-10T10:00:00.000Z",
        kind: "purchase",
        agent: "A1",
        result: "Agent 1 bought Haymaker (Leadership B) for 250 XP.",
        detail: {} as never,
      },
      {
        n: 2,
        at: "2026-12-10T11:00:00.000Z",
        kind: "settle",
        agent: "shared",
        result: "Settled: the Drop Zone was cleared.",
        detail: {} as never,
      },
    ],
    shared: {
      ...result.run.shared,
      rolls: [
        { n: 1, purpose: "restock:aspect:B", value: 3, result: "Leadership" },
        { n: 2, purpose: "restock:offer:B", value: 5, result: "Haymaker (Leadership B)" },
      ],
    },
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
});

afterEach(() => {
  vi.clearAllMocks();
});

function open(runId = "run-1") {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-endeavor-log-page"];
  const element = page as unknown as Record<string, unknown>;
  element.scrollerFor = () => null;
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-endeavor-log-page">({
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
  const view = startEndeavorLogScreen({
    scene: {} as never,
    data: { runId },
    host,
    screen: { launch: () => undefined, stopOwn: () => undefined, isActive: () => false } as never,
    hints: { glyph: () => null } as never,
  });
  const model = () => {
    view.paint(page, new PictureLeases(), campaignFrameOf({ width: 1440, height: 900 }));
    return (page as unknown as { model: EndeavorLogPageModel }).model;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(ENDEAVOR_LOG_EVENT, { detail }));
  return { visit, host, view, page, model, press, redraw };
}

describe("the run log screen", () => {
  it("reads the run and shows its events newest first and its rolls, without writing", async () => {
    const { model } = open();
    await flush();
    const painted = model();
    expect(h.loads).toBe(1);
    expect(painted.runName).toBe((h.loaded as EndeavorRun).name);
    expect(painted.events.map((line) => line.number)).toEqual(["#2", "#1"]);
    expect(painted.events[0]?.kindLabel).toBe("Settlement");
    expect(painted.rolls.map((line) => line.purpose)).toEqual(["Aspect Roll · Tier B", "Shop draw · Tier B"]);
    expect(h.saves).toEqual([]);
  });

  it("says a run it could not find, with the way back", async () => {
    h.loaded = null;
    const { model } = open();
    await flush();
    expect(model().failed?.message).toBe("This run could not be found.");
    expect(h.saves).toEqual([]);
  });

  it("says a read that failed", async () => {
    h.loaded = Promise.reject(new Error("storage down"));
    const { model } = open();
    await flush();
    expect(model().failed?.message).toBe("Could not read this run.");
    expect(h.saves).toEqual([]);
  });

  it("treats a start without a run id as a run that is gone", async () => {
    const { model } = open("");
    await flush();
    expect(h.loads).toBe(0);
    expect(model().failed?.message).toBe("This run could not be found.");
  });

  it("goes back to the Helicarrier with the run's id, and writes nothing", async () => {
    const { press } = open();
    await flush();
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: "EndeavorHub", data: { runId: "run-1" } }]);
    expect(h.saves).toEqual([]);
  });
});
