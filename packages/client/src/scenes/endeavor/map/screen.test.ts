// @vitest-environment happy-dom
/**
 * One visit to the Reality map: the read (nothing drawn or launched), opening a playable DZ, and the launch that saves
 * the attempt and starts the ordinary game. A locked DZ opens nothing; a conflicted save reloads and starts nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EndeavorRun, RealityNumber } from "@mc/endeavor";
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

/** A run with a hero written into A1's Reality 01 document, as a completed recruit would. */
function withRecruit(
  run: EndeavorRun,
  tier: "B" | "A" | "S",
  hero: EndeavorRun["agents"][number]["identityCardId"],
): EndeavorRun {
  const agent = run.agents[0];
  return {
    ...run,
    agents: [
      { ...agent, heroDocument: { ...agent.heroDocument, 1: { ...agent.heroDocument[1], [tier]: { recruit: hero } } } },
      run.agents[1],
    ],
  };
}

/** A run whose two Agents have both recruited a hero into `reality`'s Tier C, which opens that Reality. */
function withHeroIn(run: EndeavorRun, reality: RealityNumber): EndeavorRun {
  const taken = new Set(run.agents.map((agent) => String(agent.identityCardId)));
  const heroes = ROSTER.filter((hero) => !taken.has(String(hero.id))).slice(0, 2);
  const write = (agent: EndeavorRun["agents"][number], hero: EndeavorRun["agents"][number]["identityCardId"]) => ({
    ...agent,
    heroDocument: {
      ...agent.heroDocument,
      [reality]: { ...agent.heroDocument[reality], C: { recruit: hero } },
    },
  });
  return {
    ...run,
    agents: [write(run.agents[0], heroes[0]!.id), write(run.agents[1], heroes[1]!.id)],
  };
}

/** A run whose record holds a settled win at this Reality × DZ: the next Attempt there is a repeat play. */
function clearedRun(run: EndeavorRun, reality: number, dz: number): EndeavorRun {
  return {
    ...run,
    history: [
      ...run.history,
      {
        n: run.history.length + 1,
        at: "2026-12-09T10:00:00.000Z",
        kind: "settle",
        agent: "shared",
        result: "Settled: the Drop Zone was cleared.",
        detail: {
          nodeId: `run-1/R-0${reality}/DZ-${dz}/1`,
          reality,
          dz,
          attempt: 1,
          scenarioId: "rhino",
          difficulty: "standard",
          seed: 1,
          outcome: "win",
          xp: { A1: 0, A2: 0 },
          cards: { A1: [], A2: [] },
          shawarma: 0,
          rolls: null,
          techBefore: { A1: null, A2: null },
          techAfter: { A1: null, A2: null },
          lossStreakBefore: { A1: 0, A2: 0 },
        },
      },
    ],
  };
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

  it("does not open a Reality this run has not unlocked, and opens all of Reality 01", async () => {
    const { model, press } = open();
    await flush();
    // Implemented but closed: no hero recruited there yet.
    press({ type: "open-dz", reality: 2, dz: 1 });
    await flush();
    expect(model().dialog).toBeNull();
    press({ type: "open-dz", reality: 3, dz: 1 });
    await flush();
    expect(model().dialog).toBeNull();
    // Not implemented at all: Reality 05 prints only Heroic rows.
    press({ type: "open-dz", reality: 5, dz: 1 });
    await flush();
    expect(model().dialog).toBeNull();
    // Reality 01 is open whole, not only DZ-1..3.
    press({ type: "open-dz", reality: 1, dz: 4 });
    await flush();
    expect(model().dialog?.heading).toBe("Reality 01 · DZ-4");
  });

  it("opens Reality 02 once both Agents have a hero there, and launches its first encounter", async () => {
    const run = withHeroIn(aRun(), 2);
    h.loaded = deepFreeze(run);
    const { model, press } = open();
    await flush();
    press({ type: "open-dz", reality: 2, dz: 1 });
    await flush();
    const dialog = model().dialog!;
    expect(dialog.heading).toBe("Reality 02 · DZ-1");
    expect(dialog.launch.enabled).toBe(true);

    press({ type: "launch" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.activeAttempt).toMatchObject({ reality: 2, dz: 1, scenarioId: "risky-business" });
    expect(saved.history.at(-1)).toMatchObject({
      detail: {
        heroCardIds: [run.agents[0].heroDocument[2].C.recruit, run.agents[1].heroDocument[2].C.recruit],
      },
    });
    expect(h.starts).toHaveLength(1);
  });

  it("refuses an unimplemented row inside an open Reality", async () => {
    const run = withHeroIn(aRun(), 4);
    h.loaded = deepFreeze(run);
    const { model, press } = open();
    await flush();
    // Reality 04 is open, but its DZ-6..10 print Heroic I, which this build does not run.
    press({ type: "open-dz", reality: 4, dz: 6 });
    await flush();
    expect(model().dialog).toBeNull();
    press({ type: "open-dz", reality: 4, dz: 5 });
    await flush();
    expect(model().dialog?.heading).toBe("Reality 04 · DZ-5");
  });

  it("launches a repeat play with only the sets the player kept, and never with none", async () => {
    h.loaded = deepFreeze(clearedRun(aRun(), 1, 3));
    const { model, press } = open();
    await flush();
    press({ type: "open-dz", reality: 1, dz: 3 });
    await flush();
    press({ type: "pick-encounter", scenarioId: "ebony-maw" });
    await flush();

    let dialog = model().dialog!;
    expect(dialog.repeatLabel).toBe("Repeat play");
    expect(dialog.modulars.filter((option) => option.rewardSet)).toHaveLength(2);

    // One press takes one set out; a second press on the last one leaves it, because a repeat brings at least one.
    const first = dialog.modulars.find((option) => option.rewardSet)!;
    press({ type: "toggle-reward-set", setId: first.id });
    await flush();
    dialog = model().dialog!;
    expect(dialog.modulars.filter((option) => option.rewardSet)).toHaveLength(1);
    const kept = dialog.modulars.find((option) => option.rewardSet)!;
    press({ type: "toggle-reward-set", setId: kept.id });
    await flush();
    expect(model().dialog!.modulars.filter((option) => option.rewardSet)).toHaveLength(1);

    expect(h.saves).toEqual([]);
    press({ type: "launch" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.activeAttempt).toMatchObject({
      dz: 3,
      scenarioId: "ebony-maw",
      modularSetIds: [kept.id],
      rewardModularSetIds: [kept.id],
    });
    expect(h.starts).toHaveLength(1);
  });

  it("seats a recruited hero on the Deploy row and launches with that identity", async () => {
    const recruit = ROSTER[2]!.id;
    h.loaded = deepFreeze(withRecruit(aRun(), "B", recruit));
    const { model, press } = open();
    await flush();
    press({ type: "open-dz", reality: 1, dz: 1 });
    await flush();

    const before = model().dialog!.agents[0]!;
    expect(before.options.map((option) => option.cardId)).toContain(String(recruit));
    expect(before.options.find((option) => option.selected)!.cardId).toBe(String(aRun().agents[0].identityCardId));
    // Choosing a hero is local state: nothing is written before Launch.
    press({ type: "seat-hero", agent: "A1", cardId: String(recruit) });
    await flush();
    expect(h.saves).toEqual([]);
    expect(model().dialog!.agents[0]!.options.find((option) => option.selected)!.cardId).toBe(String(recruit));

    press({ type: "launch" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.agents[0].identityCardId).toBe(recruit);
    expect(saved.history.at(-1)).toMatchObject({
      kind: "launch",
      detail: { heroCardIds: [recruit, saved.agents[1].identityCardId] },
    });
    expect(h.starts).toHaveLength(1);
  });

  it("still sends every printed set on a first play, choosing only which of them pay", async () => {
    const { model, press } = open();
    await flush();
    press({ type: "open-dz", reality: 1, dz: 2 });
    await flush();
    press({ type: "pick-encounter", scenarioId: "crossbones" });
    await flush();
    const dialog = model().dialog!;
    expect(dialog.repeatLabel).toBeNull();
    const unselected = dialog.modulars.find((option) => !option.rewardSet)!;
    press({ type: "toggle-reward-set", setId: unselected.id });
    await flush();
    press({ type: "launch" });
    await flush();
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.activeAttempt?.modularSetIds).toEqual(["hydra_assault", "weap_master", "legions_of_hydra"]);
    expect(saved.activeAttempt?.rewardModularSetIds).toHaveLength(2);
    expect(saved.activeAttempt?.rewardModularSetIds).toContain(unselected.id);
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
