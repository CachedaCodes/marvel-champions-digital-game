// @vitest-environment happy-dom
/**
 * One visit to the Aftermath: the read (nothing written), the two drop answers, the exit that commits once, and a
 * conflicted write that reloads and re-shows. A draft with an unresolved drop cannot be left.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  entriesOfBucket,
  launchEncounter,
  suitUp,
  tierCHeroesOf,
  type EndeavorRun,
  type EndeavorSettlement,
  type SettlementDrop,
} from "@mc/endeavor";
import type { EndeavorAftermathPageModel } from "../../../views/endeavor/mc-endeavor-aftermath-page/mc-endeavor-aftermath-page.types.js";

const h = vi.hoisted(() => ({
  loaded: null as unknown,
  loads: 0,
  saves: [] as unknown[],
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
    timestamp: () => "2026-12-09T11:00:00.000Z",
  }),
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return true;
  },
}));

const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { PictureLeases } = await import("../../../dom/picture-leases.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { ENDEAVOR_AFTERMATH_EVENT } =
  await import("../../../views/endeavor/mc-endeavor-aftermath-page/mc-endeavor-aftermath-page.types.js");
const { startEndeavorAftermathScreen } = await import("./screen.js");

const ROSTER = tierCHeroesOf();
const NOW = "2026-12-09T10:00:00.000Z";

function launchedRun(): EndeavorRun {
  const built = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 4242,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  const launched = launchEncounter(
    built.run,
    { reality: 1, dz: 1, scenarioId: "breakout", modularSetIds: [], rewardModularSetIds: [] },
    NOW,
  );
  if (!launched.ok) throw new Error(launched.problems.map((problem) => problem.message).join(" "));
  return launched.run;
}

function drop(n: number, reward: SettlementDrop["reward"], over: Partial<SettlementDrop> = {}): SettlementDrop {
  return { n, agent: "A1", source: "dz", lootTier: "L-1", d6: 1, reward, state: "resolved", ...over };
}

function withDraft(run: EndeavorRun, drops: readonly SettlementDrop[]): EndeavorRun {
  const attempt = run.activeAttempt!;
  const draft: EndeavorSettlement = {
    nodeId: attempt.nodeId,
    attempt,
    outcome: "win",
    reason: "villainDefeated",
    settledAt: NOW,
    xp: [
      { agent: "A1", source: "dz", amount: 200 },
      { agent: "A2", source: "dz", amount: 200 },
    ],
    drops,
    tech: [],
    unbandedMinions: [],
    influence: [],
    rolls: { from: 1, to: 2 },
  };
  return { ...run, pendingSettlement: draft };
}

const RESOLVED = [
  drop(1, "nothing"),
  drop(2, "nothing"),
  drop(3, "nothing"),
  drop(4, "nothing"),
  drop(5, "nothing"),
  drop(6, "nothing"),
];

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
  h.loaded = deepFreeze(withDraft(launchedRun(), RESOLVED));
  h.loads = 0;
  h.saves.length = 0;
  h.requests.length = 0;
  h.write = (run: unknown) => ({ ok: true, run: { ...(run as object), revision: 2, writeId: "write-2" } });
});

afterEach(() => vi.clearAllMocks());

function open() {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-endeavor-aftermath-page"];
  const element = page as unknown as Record<string, unknown>;
  element.scrollerFor = () => null;
  const host = new RoutedCampaignHost<"mc-endeavor-aftermath-page">({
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
  const view = startEndeavorAftermathScreen({
    scene: {} as never,
    data: { runId: "run-1" },
    host,
    screen: { launch: () => undefined, stopOwn: () => undefined, isActive: () => false } as never,
    hints: { glyph: () => null } as never,
  });
  const model = (): EndeavorAftermathPageModel => {
    view.paint(page, new PictureLeases(), campaignFrameOf({ width: 1440, height: 900 }));
    return (page as unknown as { model: EndeavorAftermathPageModel }).model;
  };
  const press = (detail: object): void =>
    void page.dispatchEvent(new CustomEvent(ENDEAVOR_AFTERMATH_EVENT, { detail }));
  return { view, page, model, press };
}

describe("the Aftermath screen", () => {
  it("reads the draft and draws it without writing", async () => {
    const { model } = open();
    await flush();
    expect(h.loads).toBe(1);
    expect(h.saves).toEqual([]);
    expect(model().progress).toBe("6 of 6 drops resolved");
    expect(model().leave.enabled).toBe(true);
  });

  it("says so when the run holds no settlement, without writing", async () => {
    h.loaded = deepFreeze({ ...launchedRun(), activeAttempt: null, pendingSettlement: null });
    const { model } = open();
    await flush();
    expect(model().failed?.message).toBe("This run has no settlement waiting.");
    expect(h.saves).toEqual([]);
  });

  it("saves the Aspect a rolled 6 is answered with", async () => {
    h.loaded = deepFreeze(
      withDraft(launchedRun(), [
        drop(1, "tier-a-roll", { state: "aspect", aspectRoll: 6, rewardTier: "A", lootTier: "L-6" }),
        ...RESOLVED.slice(1),
      ]),
    );
    const { model, press } = open();
    await flush();
    expect(model().drops[0]!.aspects).toHaveLength(5);

    press({ type: "pick-aspect", aspect: "justice" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.pendingSettlement!.drops[0]).toMatchObject({ state: "card", aspect: "justice" });
    expect(model().error).toBeNull();
  });

  it("saves the card the Agent takes out of the drop's bucket", async () => {
    const entry = entriesOfBucket("B", "basic")[0]!;
    h.loaded = deepFreeze(
      withDraft(launchedRun(), [
        drop(1, "tier-b-roll", { state: "card", aspect: "basic", rewardTier: "B", lootTier: "L-2" }),
        ...RESOLVED.slice(1),
      ]),
    );
    const { model, press } = open();
    await flush();
    expect(model().drops[0]!.bucket?.cards.length).toBeGreaterThan(0);

    press({ type: "take-card", cardId: String(entry.cardId) });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.pendingSettlement!.drops[0]).toMatchObject({
      state: "resolved",
      pick: { cardId: entry.cardId, source: "loot" },
    });
  });

  it("cannot be left while a drop is unresolved", async () => {
    h.loaded = deepFreeze(
      withDraft(launchedRun(), [
        drop(1, "tier-b-roll", { state: "card", aspect: "basic", rewardTier: "B", lootTier: "L-2" }),
        ...RESOLVED.slice(1),
      ]),
    );
    const { model, press } = open();
    await flush();
    press({ type: "leave" });
    await flush();
    expect(h.saves).toEqual([]);
    expect(h.requests).toEqual([]);
    expect(model().error).toBe("Resolve every drop first.");
  });

  it("commits once on leaving and returns to the Helicarrier", async () => {
    const { press, model } = open();
    await flush();
    press({ type: "leave" });
    await flush();
    expect(h.saves).toHaveLength(1);
    const saved = h.saves[0] as EndeavorRun;
    expect(saved.pendingSettlement).toBeNull();
    expect(saved.activeAttempt).toBeNull();
    expect(saved.agents.map((agent) => agent.xp)).toEqual([200, 200]);
    expect(saved.history.filter((event) => event.kind === "settle")).toHaveLength(1);
    expect(h.requests).toEqual([{ key: "EndeavorHub", data: { runId: "run-1" } }]);
    // The draft is gone from the stored run the screen now holds.
    expect(model().drops).toEqual([]);
  });

  it("a conflicted save reloads and says so, writing nothing else", async () => {
    h.loaded = deepFreeze(
      withDraft(launchedRun(), [
        drop(1, "tier-a-roll", { state: "aspect", aspectRoll: 6, rewardTier: "A", lootTier: "L-6" }),
        ...RESOLVED.slice(1),
      ]),
    );
    h.write = () => ({ ok: false, reason: "conflict" });
    const { model, press } = open();
    await flush();
    press({ type: "pick-aspect", aspect: "justice" });
    await flush();
    expect(h.loads).toBe(2);
    expect(model().error).toBe("This run changed elsewhere. The Aftermath was reloaded: check it before acting again.");
    expect(h.requests).toEqual([]);
  });
});
