// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import {
  TECH_DISPLAY,
  emptyAssetPool,
  entriesOfBucket,
  launchEncounter,
  printedAssetPool,
  suitUp,
  tierCHeroesOf,
  type EndeavorRun,
  type EndeavorSettlement,
  type SettlementDrop,
} from "@mc/endeavor";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { aftermathPageModelOf, aftermathStateFor, type EndeavorAftermathState } from "./page-model.js";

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

function drop(
  n: number,
  agent: "A1" | "A2",
  lootTier: SettlementDrop["lootTier"],
  reward: SettlementDrop["reward"],
  over: Partial<SettlementDrop> = {},
): SettlementDrop {
  return { n, agent, source: "dz", lootTier, d6: 1, reward, state: "card", ...over };
}

function withDraft(run: EndeavorRun, drops: readonly SettlementDrop[], pool = printedAssetPool()): EndeavorRun {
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
    rolls: { from: 1, to: 4 },
  };
  return { ...run, pendingSettlement: draft, shared: { ...run.shared, assetPool: pool } };
}

function state(run: EndeavorRun | null, over: Partial<EndeavorAftermathState> = {}): EndeavorAftermathState {
  return { ...aftermathStateFor(), run, loading: false, ...over };
}

const modelOf = (s: EndeavorAftermathState) =>
  aftermathPageModelOf({
    frame: campaignFrameOf({ width: 1440, height: 900 }),
    state: s,
    leases: new PictureLeases(),
    glyph: null,
  });

const ENTRY = entriesOfBucket("C", "basic")[0]!;

const DRAFT = [
  drop(1, "A1", "L-2", "tier-c-basic", {
    state: "resolved",
    aspect: "basic",
    rewardTier: "C",
    pick: { cardId: ENTRY.cardId, cardTier: "C", source: "loot" },
  }),
  drop(2, "A1", "L-1", "nothing", { state: "resolved" }),
  drop(3, "A1", "L-6", "tier-a-roll", { state: "aspect", aspectRoll: 6, rewardTier: "A" }),
  drop(4, "A2", "L-2", "tier-b-roll", { state: "card", aspect: "basic", rewardTier: "B" }),
  drop(5, "A2", "L-1", "tier-c-basic", { state: "resolved", compensation: 50 }),
  drop(6, "A2", "L-7", "shawarma", { state: "resolved", shawarma: true }),
] as const;

describe("the Aftermath page model", () => {
  it("names the Encounter, both Agents' XP, the lines and the six drops", () => {
    const run = withDraft(launchedRun(), [...DRAFT]);
    const model = modelOf(state(run));
    expect(model.encounter.name).toBe("Breakout");
    expect(model.encounter.line).toBe("Reality 01 · DZ-1 · Attempt 1");
    expect(model.encounter.difficulty).toBe("Standard");
    expect(model.encounter.rolls).toBe("Rolls 1-4");
    expect(model.encounter.clearedLabel).toBe("Drop Zone cleared");
    expect(model.agents.map((agent) => agent.title)).toEqual(["Agent 1", "Agent 2"]);
    expect(model.agents[0]!.xp).toBe("0 XP → 200 XP (+200)");
    expect(model.agents[1]!.xp).toBe("0 XP → 250 XP (+250)");
    expect(model.progress).toBe("4 of 6 drops resolved");
    expect(model.drops).toHaveLength(6);
    expect(model.lines.map((line) => line.source)).toEqual(["dz", "dz", "loot", "nothing", "compensation", "shawarma"]);
    expect(model.lines[0]).toMatchObject({ agent: "Agent 1", amount: "+200 XP" });
    expect(model.lines[2]!.description).toContain(ENTRY.printedName);
    expect(model.lines[4]!.description).toBe("50 XP compensation");
  });

  it("marks only the next unresolved drop as the one to answer", () => {
    const run = withDraft(launchedRun(), [...DRAFT]);
    const model = modelOf(state(run));
    expect(model.drops.filter((entry) => entry.current).map((entry) => entry.n)).toEqual([3]);
    expect(model.drops[2]!.aspects?.map((aspect) => aspect.id)).toEqual([
      "basic",
      "protection",
      "leadership",
      "aggression",
      "justice",
    ]);
    expect(model.drops[3]!.aspects).toBeNull();
    expect(model.drops[0]!.outcome).toContain(ENTRY.printedName);
    expect(model.drops[5]!.outcome).toBe("Shawarma");
  });

  it("offers the current card drop's bucket with the copies this draft may still draw", () => {
    // Drop 3 resolved first, so drop 4 is the current card drop.
    const resolved = DRAFT.map((entry) =>
      entry.n === 3 ? { ...entry, state: "resolved" as const, aspect: "justice" as const, compensation: 100 } : entry,
    );
    const run = withDraft(launchedRun(), resolved);
    const model = modelOf(state(run));
    const bucket = model.drops[3]!.bucket!;
    expect(bucket.heading).toBe("Choose a card from Basic Tier B");
    expect(bucket.cards.length).toBeGreaterThan(0);
    for (const card of bucket.cards) expect(card.remaining).toBeGreaterThan(0);
  });

  it("advertises compensation when the current drop's whole chain is empty", () => {
    const resolved = DRAFT.map((entry) =>
      entry.n === 3 ? { ...entry, state: "resolved" as const, aspect: "justice" as const, compensation: 100 } : entry,
    );
    const run = withDraft(launchedRun(), resolved, emptyAssetPool());
    const model = modelOf(state(run));
    expect(model.drops[3]!.bucket).toBeNull();
    expect(model.drops[3]!.emptyChain).toBe("The chain is empty: this drop pays 100 XP compensation.");
    // Nothing left to choose for that drop, so the exit may resolve it as it commits.
    expect(model.leave.enabled).toBe(true);
  });

  it("opens the exit only once every drop is resolved, and says why otherwise", () => {
    const run = withDraft(launchedRun(), [...DRAFT]);
    const blocked = modelOf(state(run));
    expect(blocked.leave.enabled).toBe(false);
    expect(blocked.leave.reason).toBe("Resolve every drop first.");

    const allResolved = DRAFT.map((entry) => ({
      ...entry,
      state: "resolved" as const,
      ...(entry.state === "card" || entry.state === "aspect" ? { aspect: "basic" as const, compensation: 50 } : {}),
    }));
    const open = modelOf(state(withDraft(launchedRun(), allResolved)));
    expect(open.leave.enabled).toBe(true);
    expect(open.leave.reason).toBeNull();
  });

  it("says there is no settlement when the run holds no draft, and never draws one", () => {
    const run = { ...launchedRun(), activeAttempt: null, pendingSettlement: null };
    const model = modelOf(state(run, { failure: "settled" }));
    expect(model.failed?.message).toBe("This run has no settlement waiting.");
    expect(model.drops).toEqual([]);
    expect(model.lines).toEqual([]);
    expect(model.agents).toEqual([]);
  });

  it("shows a loading page with no encounter", () => {
    const model = modelOf({ ...aftermathStateFor(), run: null });
    expect(model.loading).toBe(true);
    expect(model.drops).toEqual([]);
    expect(model.encounter.name).toBe("");
  });
});

describe("a win's influence award", () => {
  it("words the two choices, the revealed hero, and blocks leaving until each is answered", () => {
    const run = launchedRun();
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
      drops: [],
      tech: [],
      unbandedMinions: [],
      influence: [
        { agent: "A1", reality: 1, tier: "C", slot: 1, options: ["reveal", "loot"], resolution: null },
        {
          agent: "A2",
          reality: 1,
          tier: "C",
          slot: 1,
          options: ["reveal", "loot"],
          resolution: { kind: "reveal", identityCardId: cardId("01001a"), deckIndex: 0 },
        },
      ],
      rolls: null,
    };
    const model = modelOf(state({ ...run, pendingSettlement: draft }));
    expect(model.influence).toHaveLength(2);
    expect(model.influence[0]!.checkbox).toBe("Reality 01 · Tier C · box 1");
    expect(model.influence[0]!.target).toBe("Reveals a B hero");
    expect(model.influence[0]!.options.map((option) => option.label)).toEqual(["Reveal a hero", "Take an L-2 drop"]);
    expect(model.influence[0]!.chosen).toBeNull();
    expect(model.influence[1]!.chosen).toContain("Spider-Man");
    expect(model.leave.enabled).toBe(false);
    expect(model.leave.reason).toContain("Choose a hero or the Loot Drop first.");
  });
});

describe("a Reality completion's On Leave choice", () => {
  /** Writes a recruited hero into one Agent's document cell; Agent 1's starting hero stays in Reality 01 Tier C. */
  function withRecruit(
    run: EndeavorRun,
    agent: "A1" | "A2",
    reality: 1 | 2,
    tier: "B" | "A",
    hero: string,
  ): EndeavorRun {
    return {
      ...run,
      agents: run.agents.map((seated) =>
        seated.id === agent
          ? {
              ...seated,
              heroDocument: {
                ...seated.heroDocument,
                [reality]: { ...seated.heroDocument[reality], [tier]: { recruit: cardId(hero) } },
              },
            }
          : seated,
      ) as unknown as EndeavorRun["agents"],
    };
  }

  const leaveDraft = (run: EndeavorRun, resolved: boolean): EndeavorRun => {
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
      drops: [],
      tech: [],
      unbandedMinions: [],
      influence: [],
      leaves: [
        {
          agent: "A1",
          lineId: "reality-01-complete",
          reality: 1,
          lootTier: "L-6",
          options: ["leave", "drop"],
          resolution: resolved ? { kind: "leave", identityCardId: cardId("01001a"), reality: 1, tier: "B" } : null,
        },
        {
          agent: "A2",
          lineId: "reality-01-complete",
          reality: 1,
          lootTier: "L-6",
          options: ["drop"],
          resolution: { kind: "drop", lootTier: "L-6" },
        },
      ],
      rolls: null,
    };
    return { ...run, pendingSettlement: draft };
  };

  it("presents each Agent their choice: the Drop, or their own recruited heroes with names, cells and art", () => {
    let run = withRecruit(launchedRun(), "A1", 1, "B", "01001a");
    run = withRecruit(run, "A1", 2, "A", "01029a");
    const model = modelOf(state(leaveDraft(run, false)));
    expect(model.leavesHeading).toBe("On Leave");
    expect(model.leaves).toHaveLength(2);
    expect(model.leaves[0]).toMatchObject({
      agent: "A1",
      title: "Agent 1",
      heading: "Reality 01 complete",
      dropLabel: "Take the L-6 Drop",
      chosen: null,
    });
    expect(model.leaves[0]!.heroes.map((hero) => [hero.cardId, hero.cell])).toEqual([
      ["01001a", "Reality 01 · Tier B"],
      ["01029a", "Reality 02 · Tier A"],
    ]);
    expect(model.leaves[0]!.heroes[0]!.name).toContain("Spider-Man");
    expect(model.leaves[0]!.heroes[1]!.name).toBe("Iron Man");
    expect(model.leaves[0]!.heroes[0]).toHaveProperty("picture");
    // Agent 2 recruited nobody, so the Drop was forced at draft time: no heroes to name, choice already standing.
    expect(model.leaves[1]).toMatchObject({ agent: "A2", title: "Agent 2", heading: "Reality 01 complete" });
    expect(model.leaves[1]!.heroes).toEqual([]);
    expect(model.leaves[1]!.chosen).toBe("L-6 Drop");
    expect(model.leave.enabled).toBe(false);
    expect(model.leave.reason).toBe("Choose On Leave or the Loot Drop first.");
  });

  it("words the choices once answered, and opens the exit", () => {
    let run = withRecruit(launchedRun(), "A1", 1, "B", "01001a");
    run = withRecruit(run, "A1", 2, "A", "01029a");
    const model = modelOf(state(leaveDraft(run, true)));
    expect(model.leaves[0]!.chosen).toContain("Spider-Man");
    expect(model.leaves[0]!.chosen).toContain("sent On Leave");
    expect(model.leaves[1]!.chosen).toBe("L-6 Drop");
    expect(model.leave.enabled).toBe(true);
    expect(model.leave.reason).toBeNull();
  });
});

describe("an achievement in the Aftermath", () => {
  it("words achievement XP lines with their printed line, and a queued achievement Drop with its source", () => {
    const run = launchedRun();
    const attempt = run.activeAttempt!;
    const draft: EndeavorSettlement = {
      nodeId: attempt.nodeId,
      attempt,
      outcome: "win",
      reason: "villainDefeated",
      settledAt: NOW,
      xp: [
        { agent: "A1", source: "dz", amount: 200 },
        { agent: "A1", source: "achievement", amount: 150, achievementLineId: "standard-any-2-dz-1" },
        { agent: "A2", source: "dz", amount: 200 },
        { agent: "A2", source: "achievement", amount: 150, achievementLineId: "standard-any-2-dz-1" },
      ],
      drops: [
        drop(1, "A1", "L-3", "tier-c-basic", {
          source: "achievement",
          state: "resolved",
          aspect: "basic",
          rewardTier: "C",
          achievementPayment: 2,
          achievementLineId: "first-purchase",
          pick: { cardId: ENTRY.cardId, cardTier: "C", source: "loot" },
        }),
      ],
      tech: [],
      unbandedMinions: [],
      influence: [],
      achievements: [{ lineId: "standard-any-2-dz-1", agents: ["A1", "A2"], xp: 150, lootTier: null }],
      rolls: null,
    };
    const model = modelOf(state({ ...run, pendingSettlement: draft }));
    const achievementLines = model.lines.filter((line) => line.source === "achievement");
    expect(achievementLines.map((line) => [line.agent, line.label, line.description, line.amount])).toEqual([
      ["Agent 1", "Achievement", "Complete Any 2 DZ-1 Encounters", "+150 XP"],
      ["Agent 2", "Achievement", "Complete Any 2 DZ-1 Encounters", "+150 XP"],
    ]);
    expect(model.drops[0]!.sourceLabel).toBe("Achievement");
    expect(model.drops[0]!.outcome).toContain(ENTRY.printedName);
    expect(model.lines.find((line) => line.source === "loot")?.description).toContain("· Achievement");
    expect(model.agents[0]!.xp).toBe("0 XP → 350 XP (+350)");
  });
});

describe("a loss's Aftermath", () => {
  it("words the loss, the side schemes, the minions and the Tech chooser", () => {
    const run = launchedRun();
    const attempt = run.activeAttempt!;
    const draft: EndeavorSettlement = {
      nodeId: attempt.nodeId,
      attempt,
      outcome: "loss",
      reason: "mainSchemeCompleted",
      settledAt: NOW,
      xp: [
        { agent: "A1", source: "loss", amount: 150, difficulty: "standard" },
        { agent: "A1", source: "sideScheme", amount: 100, sideSchemes: 2 },
        { agent: "A2", source: "loss", amount: 150, difficulty: "standard" },
        { agent: "A2", source: "sideScheme", amount: 100, sideSchemes: 2 },
      ],
      drops: [
        drop(1, "A1", "L-2", "nothing", { source: "loss", state: "resolved" }),
        drop(2, "A1", "L-1", "nothing", {
          source: "minion",
          state: "resolved",
          minion: { cardId: "01120" as never, hp: 3 },
        }),
        drop(3, "A2", "L-2", "nothing", { source: "loss", state: "resolved" }),
      ],
      tech: [
        { agent: "A1", kind: "take", cardIds: [TECH_DISPLAY[0]!], decision: { kind: "none" } },
        { agent: "A2", kind: "upgrade", cardIds: [TECH_DISPLAY[2]!], decision: { kind: "keep" } },
      ],
      unbandedMinions: [{ agent: "A1", cardId: "51034" as never, hp: 1 }],
      influence: [],
      rolls: { from: 1, to: 2 },
    };
    const model = modelOf(state({ ...run, pendingSettlement: draft }));
    expect(model.encounter.clearedLabel).toBeNull();
    expect(model.lines.map((line) => line.source)).toContain("loss");
    expect(model.lines.map((line) => line.source)).toContain("sideScheme");
    expect(model.lines.map((line) => line.source)).toContain("minion");
    expect(model.drops[1]!.sourceLabel).toBe("Minion defeat");
    expect(model.tech).toHaveLength(2);
    expect(model.tech[0]!.state).toBe("take");
    expect(model.tech[0]!.chosen).toBe("Skip");
    expect(model.tech[0]!.cards[0]!.cardId).toBe(String(TECH_DISPLAY[0]));
    expect(model.tech[0]!.actions.map((action) => action.id)).toEqual(["none"]);
    expect(model.tech[1]!.state).toBe("upgrade");
    expect(model.tech[1]!.actions.map((action) => action.id)).toEqual(["keep", "enhance"]);
  });
});
