// @vitest-environment happy-dom
/**
 * One visit to the Reality map: the read (nothing drawn or launched), opening a playable DZ, and the launch that saves
 * the attempt and starts the ordinary game. A locked DZ opens nothing; a conflicted save reloads and starts nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EndeavorRun } from "@mc/endeavor";
import type { EndeavorMapPageModel } from "../../../views/endeavor/mc-endeavor-map-page/mc-endeavor-map-page.types.js";

const h = vi.hoisted(() => ({
  loaded: null as unknown,
  loads: 0,
  saves: [] as unknown[],
  write: (run: unknown) => ({ ok: true, run: { ...(run as object), revision: 2, writeId: "write-2" } }) as unknown,
  requests: [] as { key: string; data: unknown }[],
  starts: [] as unknown[],
  start: async () => true,
  status: "ready" as string,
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
    timestamp: () => "2026-12-09T10:00:00.000Z",
  }),
}));
vi.mock("../../../session.js", () => ({
  appSession: () => ({
    store: {
      start: async (config: unknown) => {
        h.starts.push(config);
        return h.start();
      },
      state: { status: h.status, setupError: null, error: null },
    },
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
const { ENDEAVOR_MAP_EVENT } =
  await import("../../../views/endeavor/mc-endeavor-map-page/mc-endeavor-map-page.types.js");
const { startEndeavorMapScreen } = await import("./screen.js");

const ROSTER = tierCHeroesOf();

function aRun(): EndeavorRun {
  const result = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 4242,
    now: "2026-12-09T10:00:00.000Z",
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(result.problems.join(" "));
  return result.run;
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};

beforeEach(() => {
  h.loaded = deepFreeze(aRun());
  h.loads = 0;
  h.saves.length = 0;
  h.requests.length = 0;
  h.starts.length = 0;
  h.start = async () => true;
  h.status = "ready";
  h.write = (run: unknown) => ({ ok: true, run: { ...(run as object), revision: 2, writeId: "write-2" } });
});

afterEach(() => {
  vi.clearAllMocks();
});

function open() {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-endeavor-map-page"];
  const element = page as unknown as Record<string, unknown>;
  element.scrollerFor = () => null;
  const host = new RoutedCampaignHost<"mc-endeavor-map-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: new PictureLeases(),
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw: vi.fn(),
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
  const view = startEndeavorMapScreen({
    scene: {} as never,
    data: { runId: "run-1" },
    host,
    screen: { launch: () => undefined, stopOwn: () => undefined, isActive: () => false } as never,
    hints: { glyph: () => null } as never,
  });
  const model = () => {
    view.paint(page, new PictureLeases(), campaignFrameOf({ width: 1440, height: 900 }));
    return (page as unknown as { model: EndeavorMapPageModel }).model;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(ENDEAVOR_MAP_EVENT, { detail }));
  return { visit, host, view, page, model, press };
}

describe("the Reality map screen", () => {
  it("reads the run and draws the whole map without writing or launching", async () => {
    const { model } = open();
    await flush();
    expect(h.loads).toBe(1);
    expect(h.saves).toEqual([]);
    expect(h.starts).toEqual([]);
    const map = model();
    expect(map.realities).toHaveLength(6);
    expect(map.dialog).toBeNull();
  });

  it("opens a playable DZ with its first encounter, then launches it and starts the ordinary game", async () => {
    const { model, press, host } = open();
    await flush();
    press({ type: "open-dz", reality: 1, dz: 2 });
    await flush();
    const dialog = model().dialog!;
    expect(dialog.heading).toBe("Reality 01 · DZ-2");
    expect(dialog.encounters.find((option) => option.selected)?.id).toBe("absorbing-man");
    expect(dialog.launch.enabled).toBe(true);
    expect(h.saves).toEqual([]);

    press({ type: "launch" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.activeAttempt).toMatchObject({
      nodeId: "run-1/R-01/DZ-2/1",
      reality: 1,
      dz: 2,
      scenarioId: "absorbing-man",
    });
    expect(h.starts).toHaveLength(1);
    const config = h.starts[0] as { scenarioId: string; campaign: { campaignId: string; nodeId: string } };
    expect(config.scenarioId).toBe("absorbing-man");
    expect(config.campaign).toMatchObject({ campaignId: "endeavor", nodeId: "run-1/R-01/DZ-2/1" });
    expect(h.requests.at(-1)).toEqual({ key: "SetupDeal", data: undefined });
    expect(host.alive).toBe(true);
    // The run the screen loaded was never written into.
    expect((h.loaded as EndeavorRun).activeAttempt).toBeNull();
  });

  it("does not open a DZ this build cannot launch", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "open-dz", reality: 1, dz: 4 });
    await flush();
    expect(model().dialog).toBeNull();
  });

  it("a conflicted save reloads the run and starts nothing", async () => {
    h.write = () => ({ ok: false, reason: "conflict" });
    const newer = aRun();
    h.loaded = deepFreeze(newer);
    const { model, press } = open();
    await flush();
    press({ type: "open-dz", reality: 1, dz: 1 });
    press({ type: "launch" });
    await flush();
    expect(h.loads).toBe(2);
    expect(h.starts).toEqual([]);
    expect(model().error).toBe("This run changed elsewhere. The map was reloaded: check it before launching again.");
  });

  it("a failed start says so and starts nothing else", async () => {
    h.start = async () => false;
    const { model, press } = open();
    await flush();
    press({ type: "open-dz", reality: 1, dz: 1 });
    press({ type: "launch" });
    await flush();
    expect(h.saves).toHaveLength(1);
    expect(h.starts).toHaveLength(1);
    expect(model().error).toBe("The encounter could not be started.");
  });
});
