import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import { createRng, type LogWrite } from "@mc/engine";
import {
  ASSET_POOL_ENTRIES,
  ENCOUNTER_GROUPS,
  SHAWARMA_CARD_ID,
  TECH_DISPLAY,
  achievementPaymentsOf,
  aftermathOf,
  bucketKeyOf,
  bucketSupply,
  buyOffer,
  buyResearchBundle,
  canCommitByCompensation,
  chooseInfluence,
  chooseLeave,
  chooseTech,
  commitSettlement,
  completedAchievementsOf,
  decorationsOf,
  eligibleEntries,
  emptyAssetPool,
  eligibleLeaveHeroesOf,
  entriesOfBucket,
  latestSettlement,
  lmdCallsOfWrites,
  masteryUnitsFromAchievementsOf,
  performDebrief,
  printedAssetPool,
  progressOf,
  queuedAchievementDropsOf,
  rebuildableHeroesOf,
  settledEvents,
  suitUp,
  takeDropCard,
  nameDropAspect,
  openDrop,
  openBucketOf,
  settleEncounter,
  tierCHeroesOf,
  undoLatestSettlement,
  type AgentId,
  type EndeavorRun,
  type EndeavorSettlement,
  type RunEvent,
  type SettlementDetail,
  type SettlementDrop,
} from "../index.js";
import type { PoolAspect, PoolEntry } from "../data/assetPool.js";
import type { InfluenceTier, LootTier, RealityNumber } from "../data/realities.js";

const ROSTER = tierCHeroesOf();
const NOW = "2026-12-09T10:00:00.000Z";
const WIN = { result: "win" as const, reason: "villainDefeated" };

function baseRun(seed = 4242): EndeavorRun {
  const built = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  return built.run;
}

function waitingAt(reality: number, dz: number, seed = 4242): EndeavorRun {
  const run = baseRun(seed);
  return {
    ...run,
    activeAttempt: {
      nodeId: `run-1/R-${String(reality).padStart(2, "0")}/DZ-${dz}/1`,
      reality,
      dz,
      attempt: 1,
      scenarioId: "breakout",
      difficulty: "standard",
      modularSetIds: [],
      rewardModularSetIds: [],
      seed: 7,
      launchedAt: NOW,
    },
  };
}

function settle(run: EndeavorRun) {
  const nodeId = run.activeAttempt?.nodeId ?? "";
  const outcome = settleEncounter(
    run,
    { nodeId, outcome: WIN, minionsDefeated: { A1: [], A2: [] }, sideSchemesDefeated: 0 },
    NOW,
  );
  if (outcome.kind !== "draft") throw new Error(`expected a win draft, got ${outcome.kind}`);
  return outcome;
}

function drop(
  n: number,
  agent: "A1" | "A2",
  lootTier: LootTier,
  reward: SettlementDrop["reward"],
  over: Partial<SettlementDrop> = {},
): SettlementDrop {
  return { n, agent, source: "dz", lootTier, d6: 1, reward, state: "card", ...over };
}

/** A draft built by hand over a launched run, for the resolution rules a real roll cannot select on demand. */
function withDraft(run: EndeavorRun, drops: readonly SettlementDrop[], rowXp = 200): EndeavorRun {
  const attempt = run.activeAttempt;
  if (!attempt) throw new Error("the fixture run is not waiting on an Encounter");
  const draft: EndeavorSettlement = {
    nodeId: attempt.nodeId,
    attempt,
    outcome: "win",
    reason: "villainDefeated",
    settledAt: NOW,
    xp: [
      { agent: "A1", source: "dz", amount: rowXp },
      { agent: "A2", source: "dz", amount: rowXp },
    ],
    drops,
    tech: [],
    unbandedMinions: [],
    influence: [],
    rolls: { from: 1, to: 1 },
  };
  return { ...run, pendingSettlement: draft };
}

/** A pool whose only copies are the ones a test names, keyed by catalogue entry. */
function poolOf(entries: readonly (readonly [PoolEntry, number])[]) {
  const supplies = { ...emptyAssetPool().supplies };
  for (const [entry, quantity] of entries) {
    const found = ASSET_POOL_ENTRIES.find((candidate) => String(candidate.cardId) === String(entry.cardId));
    if (!found) throw new Error(`no catalogue entry ${String(entry.cardId)}`);
    supplies[bucketKeyOf(found)] = quantity;
  }
  return { supplies };
}

const resolveEveryDrop = (run: EndeavorRun): EndeavorRun => {
  let current = run;
  const nodes = current.pendingSettlement?.drops.map((drop) => drop.n) ?? [];
  for (const n of nodes) {
    let currentDrop = current.pendingSettlement?.drops.find((candidate) => candidate.n === n);
    if (!currentDrop) throw new Error(`no drop ${n}`);
    if (currentDrop.state === "resolved") continue;
    if (currentDrop.state === "aspect") {
      const named = nameDropAspect(current, n, "basic");
      if (!named.ok) throw new Error(named.problems.map((problem) => problem.message).join(" "));
      current = named.run;
    }
    const opened = openDrop(current, n);
    if (!opened.ok) throw new Error(opened.problems.map((problem) => problem.message).join(" "));
    current = opened.run;
    currentDrop = current.pendingSettlement!.drops.find((candidate) => candidate.n === n)!;
    if (currentDrop.state === "card") {
      const bucket = openBucketOf(current, n);
      if (!bucket) throw new Error(`drop ${n} advertises a card but has no bucket`);
      const taken = takeDropCard(current, n, bucket.entries[0]!.cardId);
      if (!taken.ok) throw new Error(taken.problems.map((problem) => problem.message).join(" "));
      current = taken.run;
    }
  }
  return current;
};

export { resolveEveryDrop };

describe("settling a finished Encounter", () => {
  it("works out one draft of six drops, Agent 1's three then Agent 2's, in the printed Loot Tier order", () => {
    const run = waitingAt(1, 1);
    const { draft, run: settled, existing } = settle(run);
    expect(existing).toBe(false);
    expect(settled.pendingSettlement).toBe(draft);
    // Reality 1 DZ-1 prints 200 XP and L-2, L-1, L-1.
    expect(draft.xp.filter((line) => line.source === "dz").map((line) => [line.agent, line.amount])).toEqual([
      ["A1", 200],
      ["A2", 200],
    ]);
    expect(draft.drops.map((entry) => [entry.n, entry.agent, entry.lootTier])).toEqual([
      [1, "A1", "L-2"],
      [2, "A1", "L-1"],
      [3, "A1", "L-1"],
      [4, "A2", "L-2"],
      [5, "A2", "L-1"],
      [6, "A2", "L-1"],
    ]);
  });

  it("records every draw in the roll log and advances the stream exactly once per draw", () => {
    const run = waitingAt(1, 1);
    const before = { draws: run.shared.rng.draws, rolls: run.shared.rolls.length };
    const { draft, run: settled } = settle(run);
    const aspectRolls = draft.drops.filter((entry) => entry.aspectRoll !== undefined).length;
    // DZ-1 reveals a Tier-B hero for each Agent, which is one weighted draw each, after the six row drops.
    const reveals = draft.influence.filter((award) => award.resolution?.kind === "reveal").length;
    const draws = 6 + aspectRolls + reveals;
    expect(draft.rolls).toEqual({ from: before.rolls + 1, to: before.rolls + draws });
    expect(settled.shared.rolls).toHaveLength(before.rolls + draws);
    expect(settled.shared.rng.draws).toBe(before.draws + draws);
    expect(settled.shared.rolls.map((roll) => roll.n)).toEqual(
      Array.from({ length: draws }, (_, index) => before.rolls + 1 + index),
    );
    expect(settled.shared.rolls.slice(0, 6).map((roll) => roll.purpose)).toEqual(
      draft.drops.map((entry) => `loot:reward:${draft.nodeId}:${entry.n}`),
    );
    for (const roll of settled.shared.rolls) expect(roll.result).not.toBe("");
  });

  it("is deterministic: the same run and result produce the same draft", () => {
    const run = waitingAt(1, 2);
    const first = settle(run).draft;
    const second = settle(run).draft;
    expect(second).toEqual(first);
  });

  it("draws nothing again when the same Encounter is settled a second time", () => {
    const run = waitingAt(1, 1);
    const first = settle(run);
    const rolls = first.run.shared.rolls.length;
    const again = settle(first.run);
    expect(again.existing).toBe(true);
    expect(again.draft).toBe(first.draft);
    expect(again.run).toBe(first.run);
    expect(again.run.shared.rolls).toHaveLength(rolls);
  });

  it("settles a loss and records a concession as a void that pays nothing", () => {
    const run = waitingAt(1, 1);
    const lost = settleEncounter(
      run,
      {
        nodeId: run.activeAttempt!.nodeId,
        outcome: { result: "loss", reason: "mainSchemeCompleted" },
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
      },
      NOW,
    );
    if (lost.kind !== "draft") throw new Error(`expected a loss draft, got ${lost.kind}`);
    expect(lost.draft.outcome).toBe("loss");
    expect(lost.draft.xp.filter((line) => line.source === "loss").map((line) => line.amount)).toEqual([150, 150]);
    expect(lost.draft.drops.map((entry) => entry.source)).toEqual(["loss", "loss"]);

    for (const result of ["conceded", "teams"] as const) {
      const voided = settleEncounter(
        run,
        {
          nodeId: run.activeAttempt!.nodeId,
          outcome: { result, reason: "playersLeft" },
          minionsDefeated: { A1: [], A2: [] },
          sideSchemesDefeated: 0,
        },
        NOW,
      );
      if (voided.kind !== "void") throw new Error(`expected a void, got ${voided.kind}`);
      expect(voided.run.activeAttempt).toBeNull();
      expect(voided.run.pendingSettlement).toBeNull();
      expect(voided.run.agents).toEqual(run.agents);
      const settleEvent = voided.run.history.at(-1)!;
      expect(settleEvent).toMatchObject({ kind: "settle", detail: { outcome: "void", xp: { A1: 0, A2: 0 } } });
      expect(voided.run.shared.rolls).toEqual(run.shared.rolls);
    }
  });

  it("refuses a run with no attempt, a different node, and a draft for another Encounter", () => {
    const none = settleEncounter(
      baseRun(),
      { nodeId: "run-1/R-01/DZ-1/1", outcome: WIN, minionsDefeated: { A1: [], A2: [] }, sideSchemesDefeated: 0 },
      NOW,
    );
    expect(none.kind).toBe("refused");
    if (none.kind === "refused") expect(none.problems[0]?.code).toBe("no_active_attempt");

    const run = waitingAt(1, 1);
    const wrong = settleEncounter(
      run,
      { nodeId: "run-1/R-01/DZ-1/9", outcome: WIN, minionsDefeated: { A1: [], A2: [] }, sideSchemesDefeated: 0 },
      NOW,
    );
    expect(wrong.kind).toBe("refused");
    if (wrong.kind === "refused") expect(wrong.problems[0]?.code).toBe("attempt_mismatch");

    const drafted = settle(run).run;
    const otherNode = settleEncounter(
      drafted,
      { nodeId: "run-1/R-01/DZ-2/1", outcome: WIN, minionsDefeated: { A1: [], A2: [] }, sideSchemesDefeated: 0 },
      NOW,
    );
    expect(otherNode.kind).toBe("refused");
    if (otherNode.kind === "refused") expect(otherNode.problems[0]?.code).toBe("draft_mismatch");
  });
});

describe("resolving a drop", () => {
  it("waits for the Agent when the Aspect Roll came up 6, and refuses anything else", () => {
    const run = withDraft(waitingAt(1, 1), [
      drop(1, "A1", "L-6", "tier-a-roll", { state: "aspect", aspectRoll: 6, rewardTier: "A" }),
    ]);
    expect(run.pendingSettlement!.drops[0]!.aspect).toBeUndefined();

    const invalid = nameDropAspect(run, 1, "sideways" as PoolAspect);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.problems[0]?.code).toBe("invalid_aspect");

    const named = nameDropAspect(run, 1, "justice");
    expect(named.ok).toBe(true);
    if (!named.ok) return;
    expect(named.run.pendingSettlement!.drops[0]).toMatchObject({ state: "card", aspect: "justice" });

    const again = nameDropAspect(named.run, 1, "basic");
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.problems[0]?.code).toBe("drop_not_waiting_for_aspect");
  });

  it("lets the Agent pick only from the open bucket", () => {
    const entry = entriesOfBucket("C", "basic")[0]!;
    const outsider = entriesOfBucket("C", "basic")[1]!;
    const run = withDraft(
      { ...waitingAt(1, 1), shared: { ...waitingAt(1, 1).shared, assetPool: poolOf([[entry, 2]]) } },
      [drop(1, "A1", "L-2", "tier-c-basic", { aspect: "basic", rewardTier: "C" })],
    );
    const refused = takeDropCard(run, 1, outsider.cardId);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("card_not_available");

    const taken = takeDropCard(run, 1, entry.cardId);
    expect(taken.ok).toBe(true);
    if (!taken.ok) return;
    expect(taken.run.pendingSettlement!.drops[0]).toMatchObject({
      state: "resolved",
      pick: { cardId: entry.cardId, cardTier: "C", source: "loot" },
      bucketTier: "C",
    });
  });

  it("falls the second drop down the chain when the first took the last copy", () => {
    const entry = entriesOfBucket("C", "basic")[0]!;
    const run = withDraft(
      { ...waitingAt(1, 1), shared: { ...waitingAt(1, 1).shared, assetPool: poolOf([[entry, 1]]) } },
      [
        drop(1, "A1", "L-2", "tier-b-roll", { aspect: "basic", rewardTier: "B" }),
        drop(2, "A1", "L-2", "tier-b-roll", { aspect: "basic", rewardTier: "B" }),
      ],
    );
    // The B bucket is empty, so the first drop falls to C and takes its only copy.
    expect(openBucketOf(run, 1)?.tier).toBe("C");
    const taken = takeDropCard(run, 1, entry.cardId);
    if (!taken.ok) throw new Error(taken.problems.map((problem) => problem.message).join(" "));
    // The second drop's whole chain is now empty: it pays compensation instead of taking a copy that is gone.
    const opened = openDrop(taken.run, 2);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.changed).toBe(true);
    expect(opened.run.pendingSettlement!.drops[1]).toMatchObject({ state: "resolved", compensation: 100 });
  });

  it("pays 50 for a drained Tier-C Basic chain and 100 for every other reward", () => {
    const drained = { ...waitingAt(1, 1), shared: { ...waitingAt(1, 1).shared, assetPool: emptyAssetPool() } };
    const run = withDraft(drained, [
      drop(1, "A1", "L-1", "tier-c-basic", { aspect: "basic", rewardTier: "C" }),
      drop(2, "A1", "L-2", "tier-b-roll", { aspect: "justice", rewardTier: "B" }),
    ]);
    const first = openDrop(run, 1);
    if (!first.ok) throw new Error(first.problems.map((problem) => problem.message).join(" "));
    expect(first.run.pendingSettlement!.drops[0]).toMatchObject({ state: "resolved", compensation: 50 });
    const second = openDrop(first.run, 2);
    if (!second.ok) throw new Error(second.problems.map((problem) => problem.message).join(" "));
    expect(second.run.pendingSettlement!.drops[1]).toMatchObject({ state: "resolved", compensation: 100 });
  });

  it("knows when nothing is left but drained chains, so the exit may resolve them", () => {
    const drained = { ...waitingAt(1, 1), shared: { ...waitingAt(1, 1).shared, assetPool: emptyAssetPool() } };
    expect(
      canCommitByCompensation(
        withDraft(drained, [drop(1, "A1", "L-2", "tier-b-roll", { aspect: "basic", rewardTier: "B" })]),
      ),
    ).toBe(true);
    expect(
      canCommitByCompensation(
        withDraft({ ...drained, shared: { ...drained.shared, assetPool: printedAssetPool() } }, [
          drop(1, "A1", "L-2", "tier-b-roll", { aspect: "basic", rewardTier: "B" }),
        ]),
      ),
    ).toBe(false);
    expect(
      canCommitByCompensation(
        withDraft(drained, [drop(1, "A1", "L-6", "tier-a-roll", { state: "aspect", aspectRoll: 6, rewardTier: "A" })]),
      ),
    ).toBe(false);
  });

  it("keeps a 'nothing' as a real result that pays nothing", () => {
    const run = withDraft(waitingAt(1, 1), [drop(1, "A1", "L-1", "nothing", { d6: 1, state: "resolved" })]);
    const opened = openDrop(run, 1);
    expect(opened.ok).toBe(false);
    if (!opened.ok) expect(opened.problems[0]?.code).toBe("drop_not_waiting_for_card");
    expect(run.pendingSettlement!.drops[0]!.compensation).toBeUndefined();
  });

  it("resolves drops in order: a later drop cannot be answered first", () => {
    const run = withDraft(waitingAt(1, 1), [
      drop(1, "A1", "L-2", "tier-c-basic", { aspect: "basic", rewardTier: "C" }),
      drop(2, "A1", "L-2", "tier-c-basic", { aspect: "basic", rewardTier: "C" }),
    ]);
    const refused = takeDropCard(run, 2, entriesOfBucket("C", "basic")[0]!.cardId);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("out_of_order");

    const opened = openDrop(run, 2);
    expect(opened.ok).toBe(false);
    if (!opened.ok) expect(opened.problems[0]?.code).toBe("out_of_order");
  });
});

describe("committing a settlement", () => {
  it("awards both Agents their XP and Assets, takes the copies out of the pool, and records one settle event", () => {
    const { run: drafted } = settle(waitingAt(1, 1));
    const ready = resolveEveryDrop(drafted);
    const draft = ready.pendingSettlement!;
    const keyOf = (entry: SettlementDrop): ReturnType<typeof bucketKeyOf> =>
      bucketKeyOf({
        aspect: entry.aspect!,
        cardTier: entry.pick!.cardTier!,
        cardId: entry.pick!.cardId,
      });
    const picks = draft.drops.filter((entry) => entry.pick);
    const pickedByKey = new Map<ReturnType<typeof bucketKeyOf>, number>();
    for (const pick of picks) {
      const key = keyOf(pick);
      pickedByKey.set(key, (pickedByKey.get(key) ?? 0) + 1);
    }
    const beforeSupply = ready.shared.shawarma;

    const committed = commitSettlement(ready, NOW);
    expect(committed.ok).toBe(true);
    if (!committed.ok) return;
    expect(committed.committed).toBe(true);
    const { run } = committed;

    const expectedXp = (agent: "A1" | "A2") =>
      draft.xp.filter((line) => line.agent === agent).reduce((sum, line) => sum + line.amount, 0) +
      draft.drops.filter((entry) => entry.agent === agent).reduce((sum, entry) => sum + (entry.compensation ?? 0), 0);
    expect(run.agents.map((agent) => agent.xp)).toEqual([expectedXp("A1"), expectedXp("A2")]);

    for (const [key, count] of pickedByKey) {
      expect(bucketSupply(run.shared.assetPool, key), key).toBe(bucketSupply(ready.shared.assetPool, key) - count);
    }
    for (const agent of run.agents) {
      const fromLoot = picks.filter((entry) => entry.agent === agent.id).map((entry) => entry.pick!);
      const shawarma = draft.drops.filter((entry) => entry.agent === agent.id && entry.shawarma).length;
      expect(agent.generalAssets).toHaveLength(fromLoot.length + shawarma);
    }
    expect(run.shared.shawarma).toBe(beforeSupply - draft.drops.filter((entry) => entry.shawarma).length);
    expect(run.pendingSettlement).toBeNull();
    expect(run.activeAttempt).toBeNull();

    const settlements = run.history.filter((event) => event.kind === "settle");
    expect(settlements).toHaveLength(1);
    expect(settlements[0]!.detail).toMatchObject({
      nodeId: draft.nodeId,
      reality: 1,
      dz: 1,
      attempt: 1,
      scenarioId: "breakout",
      difficulty: "standard",
      rolls: draft.rolls,
      shawarma: draft.drops.filter((entry) => entry.shawarma).length,
    });
    const detail = settlements[0]!.detail as { xp: Record<string, number> };
    expect(detail.xp).toEqual({ A1: expectedXp("A1"), A2: expectedXp("A2") });
  });

  it("is a successful no-op the second time, so the Aftermath's exit cannot award twice", () => {
    const ready = resolveEveryDrop(settle(waitingAt(1, 1)).run);
    const once = commitSettlement(ready, NOW);
    if (!once.ok) throw new Error(once.problems.map((problem) => problem.message).join(" "));
    const twice = commitSettlement(once.run, NOW);
    expect(twice.ok).toBe(true);
    if (!twice.ok) return;
    expect(twice.committed).toBe(false);
    expect(twice.run).toBe(once.run);
  });

  it("refuses while any drop is unresolved, naming which", () => {
    const run = withDraft(waitingAt(1, 1), [
      drop(1, "A1", "L-2", "tier-c-basic", { aspect: "basic", rewardTier: "C" }),
      drop(2, "A1", "L-2", "tier-b-roll", { state: "aspect", aspectRoll: 6, rewardTier: "B" }),
      drop(3, "A1", "L-1", "nothing", { state: "resolved" }),
    ]);
    const refused = commitSettlement(run, NOW);
    expect(refused.ok).toBe(false);
    if (!refused.ok) {
      expect(refused.problems[0]?.code).toBe("drops_unresolved");
      expect(refused.problems[0]?.message).toContain("1, 2");
    }
  });

  it("pays Shawarma against the run's finite supply and compensates the copies past it", () => {
    const base = waitingAt(6, 10);
    const nodeId = base.activeAttempt!.nodeId;
    let found: EndeavorRun | null = null;
    for (let seed = 1; seed <= 2000 && found === null; seed++) {
      const candidate: EndeavorRun = {
        ...base,
        shared: { ...base.shared, rng: createRng(seed), rolls: [], shawarma: 2 },
      };
      const outcome = settleEncounter(
        candidate,
        { nodeId, outcome: WIN, minionsDefeated: { A1: [], A2: [] }, sideSchemesDefeated: 0 },
        NOW,
      );
      if (outcome.kind !== "draft") continue;
      const awarded = outcome.draft.drops.filter((entry) => entry.shawarma).length;
      const compensated = outcome.draft.drops.filter(
        (entry) => entry.reward === "shawarma" && entry.compensation === 100,
      ).length;
      if (awarded === 2 && compensated >= 1) found = outcome.run;
    }
    expect(found, "a seed with two Shawarma copies and a third result").not.toBeNull();
    if (!found) return;

    const ready = resolveEveryDrop(found);
    const committed = commitSettlement(ready, NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(committed.run.shared.shawarma).toBe(0);
    const shawarmaCopies = committed.run.agents
      .flatMap((agent) => agent.generalAssets)
      .filter((asset) => asset.source === "shawarma");
    expect(shawarmaCopies).toHaveLength(2);
    for (const copy of shawarmaCopies) {
      expect(String(copy.cardId)).toBe(String(SHAWARMA_CARD_ID));
      expect(copy.cardTier).toBeNull();
    }
    const event = committed.run.history.find((entry) => entry.kind === "settle");
    if (!event) throw new Error("the commit wrote no settle event");
    expect((event.detail as { shawarma: number }).shawarma).toBe(2);
  });

  it("compensates every Shawarma result once the supply is empty", () => {
    const base = waitingAt(6, 10);
    const nodeId = base.activeAttempt!.nodeId;
    let checked = 0;
    for (let seed = 1; seed <= 2000 && checked < 5; seed++) {
      const candidate: EndeavorRun = {
        ...base,
        shared: { ...base.shared, rng: createRng(seed), rolls: [], shawarma: 0 },
      };
      const outcome = settleEncounter(
        candidate,
        { nodeId, outcome: WIN, minionsDefeated: { A1: [], A2: [] }, sideSchemesDefeated: 0 },
        NOW,
      );
      if (outcome.kind !== "draft") continue;
      const shawarma = outcome.draft.drops.filter((entry) => entry.reward === "shawarma");
      if (shawarma.length === 0) continue;
      checked += 1;
      for (const entry of shawarma) {
        expect(entry.shawarma).toBeUndefined();
        expect(entry.compensation).toBe(100);
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("the Aftermath", () => {
  it("is null without a draft", () => {
    expect(aftermathOf(baseRun())).toBeNull();
  });

  it("shows the encounter, both Agents' before/after XP, the lines and the next drop", () => {
    const entry = entriesOfBucket("C", "basic")[0]!;
    const pick = { cardId: entry.cardId, cardTier: "C" as const, source: "loot" as const };
    const run = withDraft(waitingAt(1, 1), [
      drop(1, "A1", "L-2", "tier-c-basic", { state: "resolved", aspect: "basic", rewardTier: "C", pick }),
      drop(2, "A1", "L-7", "shawarma", { state: "resolved", shawarma: true }),
      drop(3, "A1", "L-1", "tier-c-basic", { state: "resolved", compensation: 50 }),
      drop(4, "A2", "L-1", "nothing", { state: "resolved" }),
      drop(5, "A2", "L-2", "tier-b-roll", { state: "card", aspect: "basic", rewardTier: "B" }),
      drop(6, "A2", "L-1", "tier-a-roll", { state: "aspect", aspectRoll: 6, rewardTier: "A" }),
    ]);
    const aftermath = aftermathOf(run)!;
    expect(aftermath).toMatchObject({
      scenarioId: "breakout",
      reality: 1,
      dz: 1,
      attempt: 1,
      difficulty: "standard",
      cleared: true,
      resolved: 4,
      total: 6,
      nextDrop: 5,
    });
    expect(aftermath.agents).toEqual([
      { id: "A1", xpBefore: 0, xpAfter: 250, xpGained: 250 },
      { id: "A2", xpBefore: 0, xpAfter: 200, xpGained: 200 },
    ]);
    expect(aftermath.lines.map((line) => line.source)).toEqual([
      "dz",
      "dz",
      "loot",
      "shawarma",
      "compensation",
      "nothing",
    ]);
    expect(aftermath.lines[2]).toMatchObject({ agent: "A1", drop: 1, cardId: entry.cardId, cardTier: "C" });
    expect(aftermath.lines[3]).toMatchObject({ agent: "A1", drop: 2, cardId: SHAWARMA_CARD_ID, cardTier: null });
    expect(aftermath.lines[4]).toMatchObject({ agent: "A1", drop: 3, amount: 50 });
    expect(aftermath.drops[4]!.state).toBe("card");
  });
});

describe("the rewards a finished Encounter brings", () => {
  const noMinions = { A1: [] as const, A2: [] as const };
  const request = (run: EndeavorRun, over: Partial<Parameters<typeof settleEncounter>[1]> = {}) => ({
    nodeId: run.activeAttempt!.nodeId,
    outcome: WIN,
    minionsDefeated: noMinions,
    sideSchemesDefeated: 0,
    ...over,
  });

  it("pays the two counted modular rows, the side schemes and every credited minion", () => {
    const run: EndeavorRun = {
      ...waitingAt(1, 1),
      activeAttempt: {
        ...waitingAt(1, 1).activeAttempt!,
        modularSetIds: ["hydra_assault", "bomb_scare"],
        rewardModularSetIds: ["hydra_assault", "bomb_scare"],
      },
    };
    const settled = settleEncounter(
      run,
      request(run, { minionsDefeated: { A1: [cardId("01120")], A2: [cardId("01162")] }, sideSchemesDefeated: 2 }),
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a draft, got ${settled.kind}`);
    const { draft } = settled;
    expect(draft.outcome).toBe("win");
    expect(draft.drops.map((entry) => entry.source)).toEqual([
      "dz",
      "dz",
      "dz",
      "modular",
      "modular",
      "minion",
      "dz",
      "dz",
      "dz",
      "modular",
      "modular",
      "minion",
    ]);
    // Highest tier first: Hydra Assault is M-2 (L-2), Bomb Scare M-1 (L-1).
    expect(draft.drops.slice(3, 5).map((entry) => entry.modularSet?.tier)).toEqual(["M-2", "M-1"]);
    expect(draft.drops[5]!.minion).toEqual({ cardId: "01120", hp: 3 });
    expect(draft.drops[5]!.lootTier).toBe("L-1");
    expect(draft.drops[11]!.minion).toEqual({ cardId: "01162", hp: 6 });
    expect(draft.drops[11]!.lootTier).toBe("L-2");
    expect(draft.xp).toEqual([
      { agent: "A1", source: "dz", amount: 200 },
      {
        agent: "A1",
        source: "modular",
        amount: 75,
        modularSets: [expect.objectContaining({ tier: "M-2" }), expect.objectContaining({ tier: "M-1" })],
      },
      { agent: "A1", source: "sideScheme", amount: 100, sideSchemes: 2 },
      { agent: "A2", source: "dz", amount: 200 },
      {
        agent: "A2",
        source: "modular",
        amount: 75,
        modularSets: [expect.objectContaining({ tier: "M-2" }), expect.objectContaining({ tier: "M-1" })],
      },
      { agent: "A2", source: "sideScheme", amount: 100, sideSchemes: 2 },
    ]);
  });

  it("names a 1-health defeat without paying it a drop or a roll", () => {
    const run = waitingAt(1, 1);
    const before = run.shared.rolls.length;
    const settled = settleEncounter(run, request(run, { minionsDefeated: { A1: [cardId("51034")], A2: [] } }), NOW);
    if (settled.kind !== "draft") throw new Error(`expected a draft, got ${settled.kind}`);
    expect(settled.draft.unbandedMinions).toEqual([{ agent: "A1", cardId: "51034", hp: 1 }]);
    // The six row drops drew; the unbanded defeat added no seventh, and the influence reveals come after them.
    expect(settled.draft.drops).toHaveLength(6);
    const reveals = settled.draft.influence.filter((award) => award.resolution?.kind === "reveal").length;
    expect(settled.run.shared.rolls.length).toBe(
      before + 6 + settled.draft.drops.filter((entry) => entry.aspectRoll !== undefined).length + reveals,
    );
    expect(aftermathOf(settled.run)!.lines.some((line) => line.source === "minion")).toBe(true);
  });

  it("refuses impossible game facts instead of paying them as nothing", () => {
    const run = waitingAt(1, 1);
    const notAMinion = settleEncounter(run, request(run, { minionsDefeated: { A1: [cardId("01001")], A2: [] } }), NOW);
    expect(notAMinion.kind).toBe("refused");
    if (notAMinion.kind === "refused") expect(notAMinion.problems[0]?.code).toBe("invalid_game_facts");
    const negative = settleEncounter(run, request(run, { sideSchemesDefeated: -1 }), NOW);
    expect(negative.kind).toBe("refused");
    if (negative.kind === "refused") expect(negative.problems[0]?.code).toBe("invalid_game_facts");
  });

  it("pays a loss its row, the side schemes and the minions, and offers a Tech card", () => {
    const run = waitingAt(1, 1);
    const settled = settleEncounter(
      run,
      request(run, {
        outcome: { result: "loss", reason: "mainSchemeCompleted" },
        minionsDefeated: { A1: [cardId("01120")], A2: [] },
        sideSchemesDefeated: 1,
      }),
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a draft, got ${settled.kind}`);
    const { draft } = settled;
    expect(draft.outcome).toBe("loss");
    expect(draft.drops.map((entry) => entry.source)).toEqual(["loss", "minion", "loss"]);
    expect(draft.drops.map((entry) => entry.lootTier)).toEqual(["L-2", "L-1", "L-2"]);
    expect(draft.xp.filter((line) => line.source === "loss").map((line) => line.amount)).toEqual([150, 150]);
    expect(draft.xp.filter((line) => line.source === "sideScheme").map((line) => line.amount)).toEqual([50, 50]);
    expect(draft.tech.map((offer) => offer.kind)).toEqual(["take", "take"]);
    expect(draft.tech.every((offer) => offer.cardIds.length === 8)).toBe(true);
  });
});

describe("the Tech card lifecycle", () => {
  const attemptAt = (run: EndeavorRun, n: number) => ({
    nodeId: `${run.id}/R-01/DZ-1/${n}`,
    reality: 1,
    dz: 1,
    attempt: n,
    scenarioId: "breakout",
    difficulty: "standard" as const,
    modularSetIds: [],
    rewardModularSetIds: [],
    seed: 5 + n,
    launchedAt: NOW,
  });
  /** The run waiting on another attempt at the same DZ: a loss is settled only when an Encounter was launched. */
  const relaunched = (run: EndeavorRun, n: number): EndeavorRun => ({ ...run, activeAttempt: attemptAt(run, n) });
  const lossRequest = (run: EndeavorRun) => ({
    nodeId: run.activeAttempt!.nodeId,
    outcome: { result: "loss" as const, reason: "mainSchemeCompleted" },
    minionsDefeated: { A1: [], A2: [] },
    sideSchemesDefeated: 0,
  });

  /** A loss draft over `run`, with both Agents' Tech decisions made and every drop resolved. */
  function lossReady(
    run: EndeavorRun,
    decisions: readonly [{ agent: "A1" | "A2"; cardId: string }, { agent: "A1" | "A2"; cardId: string }],
  ) {
    const settled = settleEncounter(run, lossRequest(run), NOW);
    if (settled.kind !== "draft") throw new Error(`expected a loss draft, got ${settled.kind}`);
    let current = settled.run;
    for (const decision of decisions) {
      const chosen = chooseTech(current, decision.agent, { kind: "take", cardId: decision.cardId as never });
      if (!chosen.ok) throw new Error(chosen.problems.map((problem) => problem.message).join(" "));
      current = chosen.run;
    }
    return resolveEveryDrop(current);
  }

  it("commits a loss with both Agents' cards, the streak and the owed debrief", () => {
    const run = waitingAt(1, 1);
    const ready = lossReady(run, [
      { agent: "A1", cardId: String(TECH_DISPLAY[0]) },
      { agent: "A2", cardId: String(TECH_DISPLAY[1]) },
    ]);
    const committed = commitSettlement(ready, NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    const { run: next } = committed;
    expect(next.agents[0].shieldTech).toEqual({ cardId: TECH_DISPLAY[0], enhanced: false });
    expect(next.agents[1].shieldTech).toEqual({ cardId: TECH_DISPLAY[1], enhanced: false });
    expect(next.agents.map((agent) => agent.lossesInARow)).toEqual([1, 1]);
    expect(
      next.agents.every((agent) =>
        agent.deck.cards.some((line) => String(line.cardId) === String(agent.shieldTech!.cardId)),
      ),
    ).toBe(true);
    expect(next.debrief).toEqual({ outcome: "loss", at: NOW });
    expect(aftermathOf(next)).toBeNull();
  });

  it("offers keep/enhance/swap after a second consecutive loss and flips the card", () => {
    const first = lossReady(waitingAt(1, 1), [
      { agent: "A1", cardId: String(TECH_DISPLAY[0]) },
      { agent: "A2", cardId: String(TECH_DISPLAY[1]) },
    ]);
    const once = commitSettlement(first, NOW);
    if (!once.ok) throw new Error("the first loss did not commit");
    const performing = performDebrief(once.run, true);
    if (!performing.ok) throw new Error("the first debrief was refused");

    const secondSettled = settleEncounter(
      relaunched(performing.run, 2),
      lossRequest(relaunched(performing.run, 2)),
      NOW,
    );
    if (secondSettled.kind !== "draft") throw new Error("the second loss did not settle");
    expect(secondSettled.draft.tech.map((offer) => offer.kind)).toEqual(["upgrade", "upgrade"]);
    const enhanced = chooseTech(secondSettled.run, "A1", { kind: "enhance" });
    if (!enhanced.ok) throw new Error("the enhance was refused");
    const kept = chooseTech(enhanced.run, "A2", { kind: "keep" });
    if (!kept.ok) throw new Error("the keep was refused");
    const committed = commitSettlement(resolveEveryDrop(kept.run), NOW);
    if (!committed.ok) throw new Error("the second loss did not commit");
    expect(committed.run.agents[0].shieldTech).toEqual({ cardId: TECH_DISPLAY[0], enhanced: true });
    expect(committed.run.agents[1].shieldTech).toEqual({ cardId: TECH_DISPLAY[1], enhanced: false });
    expect(committed.run.agents.map((agent) => agent.lossesInARow)).toEqual([2, 2]);
  });

  it("returns the card on a victory and resets the streak", () => {
    const first = lossReady(waitingAt(1, 1), [
      { agent: "A1", cardId: String(TECH_DISPLAY[0]) },
      { agent: "A2", cardId: String(TECH_DISPLAY[1]) },
    ]);
    const once = commitSettlement(first, NOW);
    if (!once.ok) throw new Error("the loss did not commit");
    const performing = performDebrief(once.run, true);
    if (!performing.ok) throw new Error("the debrief was refused");

    const won = settleEncounter(
      relaunched(performing.run, 2),
      { ...lossRequest(relaunched(performing.run, 2)), outcome: WIN },
      NOW,
    );
    if (won.kind !== "draft") throw new Error("the win did not settle");
    expect(won.draft.tech).toEqual([]);
    const committed = commitSettlement(resolveEveryDrop(won.run), NOW);
    if (!committed.ok) throw new Error("the win did not commit");
    expect(committed.run.agents.map((agent) => agent.shieldTech)).toEqual([null, null]);
    expect(committed.run.agents.map((agent) => agent.lossesInARow)).toEqual([0, 0]);
    expect(
      committed.run.agents.every(
        (agent) => !agent.deck.cards.some((line) => String(line.cardId) === String(TECH_DISPLAY[0])),
      ),
    ).toBe(true);
  });
});

describe("undoing the latest settlement", () => {
  const noMinions = { A1: [] as const, A2: [] as const };
  const winRequest = (run: EndeavorRun) => ({
    nodeId: run.activeAttempt!.nodeId,
    outcome: WIN,
    minionsDefeated: noMinions,
    sideSchemesDefeated: 0,
  });

  it("reverses a win's XP, Loot and pool exactly, keeping the roll log", () => {
    const run = waitingAt(1, 3);
    const settled = settleEncounter(run, winRequest(run), NOW);
    if (settled.kind !== "draft") throw new Error("the win did not settle");
    const ready = resolveEveryDrop(settled.run);
    const committed = commitSettlement(ready, NOW);
    if (!committed.ok) throw new Error("the win did not commit");
    const rolls = committed.run.shared.rolls;
    const undone = undoLatestSettlement(committed.run, NOW);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));

    expect(undone.run.agents.map((agent) => agent.xp)).toEqual(run.agents.map((agent) => agent.xp));
    expect(undone.run.agents.map((agent) => agent.generalAssets)).toEqual(
      run.agents.map((agent) => agent.generalAssets),
    );
    expect(undone.run.shared).toMatchObject({ assetPool: run.shared.assetPool, shawarma: run.shared.shawarma });
    expect(undone.run.shared.rolls).toEqual(rolls);
    expect(undone.run.debrief).toBeNull();
    expect(undone.run.agents.map((agent) => agent.deck)).toEqual(run.agents.map((agent) => agent.deck));
    expect(undone.run.history.at(-1)).toMatchObject({
      kind: "undo",
      detail: { settlement: committed.run.history.at(-1)!.n },
    });
    // The undone settlement no longer counts downstream.
    expect(settledEvents(undone.run)).toHaveLength(0);
    expect(settledEvents(committed.run)).toHaveLength(1);
  });

  it("reverses a loss, including the Tech card and the streak", () => {
    const run = waitingAt(1, 1);
    const settled = settleEncounter(
      run,
      { ...winRequest(run), outcome: { result: "loss", reason: "mainSchemeCompleted" } },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error("the loss did not settle");
    const taken = chooseTech(settled.run, "A1", { kind: "take", cardId: TECH_DISPLAY[0]! });
    if (!taken.ok) throw new Error("the take was refused");
    const committed = commitSettlement(resolveEveryDrop(taken.run), NOW);
    if (!committed.ok) throw new Error("the loss did not commit");
    const undone = undoLatestSettlement(committed.run, NOW);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));
    expect(undone.run.agents).toEqual(run.agents);
    expect(undone.run.shared.assetPool).toEqual(run.shared.assetPool);
    expect(undone.run.shared.shawarma).toBe(run.shared.shawarma);
  });

  it("refuses while a draft exists, with nothing to undo, and after another decision", () => {
    const withDraftRun = withDraft(waitingAt(1, 1), [drop(1, "A1", "L-1", "nothing", { state: "resolved" })]);
    const pending = undoLatestSettlement(withDraftRun, NOW);
    expect(pending.ok).toBe(false);
    if (!pending.ok) expect(pending.problems[0]?.code).toBe("draft_pending");

    const none = undoLatestSettlement(waitingAt(1, 1), NOW);
    expect(none.ok).toBe(false);
    if (!none.ok) expect(none.problems[0]?.code).toBe("nothing_to_undo");

    const settled = settleEncounter(waitingAt(1, 1), winRequest(waitingAt(1, 1)), NOW);
    if (settled.kind !== "draft") throw new Error("the win did not settle");
    const committed = commitSettlement(resolveEveryDrop(settled.run), NOW);
    if (!committed.ok) throw new Error("the win did not commit");
    const later = {
      ...committed.run,
      history: [
        ...committed.run.history,
        { ...committed.run.history.at(-1)!, n: committed.run.history.length + 1, kind: "purchase" as const },
      ],
    };
    const refused = undoLatestSettlement(later, NOW);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("settlement_not_latest");
  });
});

describe("achievement lines in the Aftermath (ticket 21)", () => {
  const attemptAt = (run: EndeavorRun, reality: number, dz: number, n: number, scenarioId = "breakout") => ({
    nodeId: `${run.id}/R-${String(reality).padStart(2, "0")}/DZ-${dz}/${n}`,
    reality,
    dz,
    attempt: n,
    scenarioId,
    difficulty: "standard" as const,
    modularSetIds: [],
    rewardModularSetIds: [],
    seed: 5 + n,
    launchedAt: NOW,
  });
  const relaunched = (run: EndeavorRun, reality: number, dz: number, n: number, scenarioId?: string): EndeavorRun => ({
    ...run,
    activeAttempt: attemptAt(run, reality, dz, n, scenarioId),
  });
  const commitWin = (run: EndeavorRun): EndeavorRun => {
    const drafted = settle(run);
    const committed = commitSettlement(resolveEveryDrop(drafted.run), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    return committed.run;
  };
  /**
   * Answers any unanswered influence awards, as the Aftermath screen would before letting them leave. A repeat
   * win at DZ-1 fills no new slot (DZ-1 matches only Tier C's first slot, already marked by the first win), so
   * its draft holds no award to answer and this is a no-op there.
   */
  const answerInfluence = (run: EndeavorRun): EndeavorRun => {
    let current = run;
    for (const agent of ["A1", "A2"] as const) {
      const award = current.pendingSettlement?.influence.find((candidate) => candidate.agent === agent);
      if (!award || award.resolution !== null) continue;
      const chosen = chooseInfluence(current, agent, "reveal");
      if (!chosen.ok) throw new Error(chosen.problems.map((problem) => problem.message).join(" "));
      current = chosen.run;
    }
    return current;
  };
  const withXp = (run: EndeavorRun, xp: number): EndeavorRun => ({
    ...run,
    agents: [{ ...run.agents[0]!, xp }, run.agents[1]!] as EndeavorRun["agents"],
  });
  const pushEvent = (run: EndeavorRun, event: Omit<RunEvent, "n">): EndeavorRun => ({
    ...run,
    history: [...run.history, { n: run.history.length + 1, ...event }],
  });
  /** A fabricated standing win carrying what the achievement replay reads. */
  const fabricatedWin = (run: EndeavorRun, reality: number, dz: number, scenarioId = "rhino"): EndeavorRun => {
    const detail: SettlementDetail = {
      nodeId: `fabricated-${run.history.length + 1}`,
      reality,
      dz,
      attempt: 1,
      scenarioId,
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
      modularSetIds: [],
    };
    return pushEvent(run, { at: NOW, kind: "settle", agent: "shared", result: "fabricated", detail });
  };
  /**
   * Writes a recruited hero into one Agent's document cell, as a Recruit leaves it: the hero has already left its
   * tier's Influence Deck (it was revealed out of it), so the deck loses it here too (ticket 22 fixtures).
   */
  const withDocumentRecruit = (
    run: EndeavorRun,
    agent: AgentId,
    reality: RealityNumber,
    tier: InfluenceTier,
    hero: string,
  ): EndeavorRun => ({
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
    shared: {
      ...run.shared,
      influenceDeck: {
        byTier: {
          ...run.shared.influenceDeck.byTier,
          [tier]: run.shared.influenceDeck.byTier[tier].filter((heroId) => String(heroId) !== hero),
        },
      },
    },
  });
  /**
   * A run one Reality 01 victory from completing the Reality — the same fabricated wins ticket 21's Reality test
   * settles over, whose repeat DZ-10 win is the completing one — with recruited heroes to send On Leave: Agent 1
   * holds Spider-Man (Peter) in Reality 01 Tier B and Iron Man in Reality 02 Tier A; Agent 2 holds Gamora in
   * Reality 01 Tier A. Their starting heroes (Black Widow `08001a`, Groot `16001a`, in Reality 01 Tier C) are
   * never eligible.
   */
  const reality01CompletingRun = (): EndeavorRun => {
    let run = baseRun();
    for (const dz of [1, 2, 3, 4, 5, 4, 6, 7, 8, 9, 10]) run = fabricatedWin(run, 1, dz);
    run = withDocumentRecruit(run, "A1", 1, "B", "01001a");
    run = withDocumentRecruit(run, "A1", 2, "A", "01029a");
    run = withDocumentRecruit(run, "A2", 1, "A", "18001a");
    return relaunched(run, 1, 10, 2, "thanos");
  };
  /**
   * Buys Agent 1's first asset through a hand-set Tier-B space, queueing its Solo Operations Drop. The card is
   * the first Basic Tier-C entry this run's pool still holds: a settled Encounter's picks may already have
   * taken bucket[0]'s only printed copy (Athletic Conditioning prints one), and a blind offer would refuse.
   */
  const buyFirstAsset = (run: EndeavorRun): EndeavorRun => {
    const entry = eligibleEntries(run.shared.assetPool, "C", "basic")[0];
    if (!entry) throw new Error("the fixture pool holds no Basic Tier-C copy left to buy");
    const offered: EndeavorRun = {
      ...withXp(run, 5000),
      shared: {
        ...run.shared,
        shop: {
          spaces: {
            ...run.shared.shop.spaces,
            B: { tier: "B", state: "offered", aspect: "basic", cardId: entry.cardId, cardTier: entry.cardTier },
          },
        },
      },
    };
    const bought = buyOffer(offered, { agent: "A1", tier: "B", at: NOW });
    if (!bought.ok) throw new Error(bought.problems.map((problem) => problem.message).join(" "));
    return bought.run;
  };

  it("shows the completing victory's achievement XP in its draft, pays it once at the commit, and never again", () => {
    const once = commitWin(waitingAt(1, 1));
    const beforeSecond = once.agents.map((agent) => agent.xp);

    const drafted = settle(relaunched(once, 1, 1, 2));
    expect(drafted.draft.achievements).toEqual([
      { lineId: "standard-any-2-dz-1", agents: ["A1", "A2"], xp: 150, lootTier: null },
    ]);
    expect(drafted.draft.xp.filter((line) => line.source === "achievement")).toEqual([
      { agent: "A1", source: "achievement", amount: 150, achievementLineId: "standard-any-2-dz-1" },
      { agent: "A2", source: "achievement", amount: 150, achievementLineId: "standard-any-2-dz-1" },
    ]);
    const aftermath = aftermathOf(drafted.run)!;
    expect(
      aftermath.lines
        .filter((line) => line.source === "achievement")
        .map((line) => [line.agent, line.amount, line.achievementLineId]),
    ).toEqual([
      ["A1", 150, "standard-any-2-dz-1"],
      ["A2", 150, "standard-any-2-dz-1"],
    ]);
    expect(aftermath.achievements).toEqual(drafted.draft.achievements);
    // The second DZ-1 win fills no new influence slot, so there is no award for either Agent to answer.
    expect(drafted.draft.influence).toEqual([]);

    const committed = commitSettlement(resolveEveryDrop(answerInfluence(drafted.run)), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    const settleEvent = committed.run.history.filter((event) => event.kind === "settle").at(-1)!;
    const detail = settleEvent.detail as SettlementDetail;
    expect(detail.achievementLines).toEqual(["standard-any-2-dz-1"]);
    expect(detail.xp.A1).toBeGreaterThanOrEqual(350); // DZ row 200 + achievement 150, plus any compensation
    expect(committed.run.agents.map((agent, index) => agent.xp - beforeSecond[index]!)).toEqual([
      detail.xp.A1,
      detail.xp.A2,
    ]);
    expect(committed.run.history.slice(-2).map((event) => event.kind)).toEqual(["settle", "achievement"]);
    expect(achievementPaymentsOf(committed.run)).toMatchObject([
      {
        event: settleEvent.n + 1,
        detail: { lineId: "standard-any-2-dz-1", xp: 150, cause: settleEvent.n, settlement: settleEvent.n },
      },
    ]);

    // A third victory at the same Drop Zone completes nothing new here: the line is already paid.
    const third = settle(relaunched(committed.run, 1, 1, 3));
    expect(third.draft.achievements).toBeUndefined();
    expect(third.draft.xp.some((line) => line.source === "achievement")).toBe(false);
  });

  it("resolves queued hub Drops inside the next Aftermath, FIFO, and records the resolution", () => {
    let run = buyFirstAsset(baseRun());
    const researched = buyResearchBundle(withXp(run, 5000), "A1", "aggression", NOW);
    if (!researched.ok) throw new Error(researched.problems.map((problem) => problem.message).join(" "));
    run = relaunched(researched.run, 1, 1, 1);
    expect(queuedAchievementDropsOf(run)).toEqual([
      { payment: 2, lineId: "first-purchase", agent: "A1", lootTier: "L-3" },
      { payment: 4, lineId: "first-r-and-d-package", agent: "A1", lootTier: "L-4" },
    ]);

    const drafted = settle(run);
    expect(
      drafted.draft.drops
        .filter((entry) => entry.source === "achievement")
        .map((entry) => [entry.agent, entry.lootTier, entry.achievementPayment, entry.achievementLineId]),
    ).toEqual([
      ["A1", "L-3", 2, "first-purchase"],
      ["A1", "L-4", 4, "first-r-and-d-package"],
    ]);

    const committed = commitSettlement(resolveEveryDrop(drafted.run), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    const detail = committed.run.history.find((event) => event.kind === "settle")!.detail as SettlementDetail;
    expect(detail.achievementDropsResolved).toEqual([2, 4]);
    expect(queuedAchievementDropsOf(committed.run)).toEqual([]);
  });

  it("awards a completed Reality its Drop in the same draft and records its Mastery Unit at the commit", () => {
    let run = baseRun();
    for (const dz of [1, 2, 3, 4, 5, 4, 6, 7, 8, 9, 10]) run = fabricatedWin(run, 1, dz);
    run = relaunched(run, 1, 10, 2, "thanos");

    const drafted = settle(run);
    expect(drafted.draft.achievements).toEqual([
      { lineId: "reality-01-complete", agents: ["A1", "A2"], xp: 0, lootTier: "L-6", masteryUnits: 1, reality: 1 },
    ]);
    // Neither Agent has recruited a hero (starting heroes never count), so the Drop is forced in the draft itself.
    expect(drafted.draft.leaves).toEqual([
      {
        agent: "A1",
        lineId: "reality-01-complete",
        reality: 1,
        lootTier: "L-6",
        options: ["drop"],
        resolution: { kind: "drop", lootTier: "L-6" },
      },
      {
        agent: "A2",
        lineId: "reality-01-complete",
        reality: 1,
        lootTier: "L-6",
        options: ["drop"],
        resolution: { kind: "drop", lootTier: "L-6" },
      },
    ]);
    const refusedLeave = chooseLeave(drafted.run, "A1", { kind: "leave", identityCardId: cardId("08001a") });
    expect(refusedLeave.ok).toBe(false);
    if (!refusedLeave.ok) expect(refusedLeave.problems[0]?.code).toBe("leave_choice_not_offered");
    expect(
      drafted.draft.drops
        .filter((entry) => entry.achievementLineId === "reality-01-complete")
        .map((entry) => [entry.agent, entry.lootTier, entry.source]),
    ).toEqual([
      ["A1", "L-6", "achievement"],
      ["A2", "L-6", "achievement"],
    ]);

    const committed = commitSettlement(resolveEveryDrop(drafted.run), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    const settleDetail = committed.run.history.filter((event) => event.kind === "settle").at(-1)!
      .detail as SettlementDetail;
    expect(settleDetail.achievementLines).toEqual(["reality-01-complete"]);
    const payment = achievementPaymentsOf(committed.run).find(
      (entry) => entry.detail.lineId === "reality-01-complete",
    )!;
    expect(payment.detail).toMatchObject({
      lootTier: "L-6",
      lootResolvedInSettlement: true,
      masteryUnits: 1,
      reality: 1,
      xp: 0,
    });
    expect(payment.detail.leaves).toEqual([
      {
        agent: "A1",
        lineId: "reality-01-complete",
        reality: 1,
        lootTier: "L-6",
        options: ["drop"],
        resolution: { kind: "drop", lootTier: "L-6" },
      },
      {
        agent: "A2",
        lineId: "reality-01-complete",
        reality: 1,
        lootTier: "L-6",
        options: ["drop"],
        resolution: { kind: "drop", lootTier: "L-6" },
      },
    ]);
    expect(committed.run.history.find((event) => event.kind === "achievement")?.result).toBe(
      "Reality 01 complete. L-6 Drop earned. (+1 Mastery Unit).",
    );
    expect(masteryUnitsFromAchievementsOf(committed.run, "A1")).toBe(1);
    expect(masteryUnitsFromAchievementsOf(committed.run, "A2")).toBe(1);
    // The Reality Drop resolved in its own draft: it never enters the queue for a later Aftermath.
    expect(queuedAchievementDropsOf(committed.run)).toEqual([]);
  });

  it("offers On Leave or the L-6 Drop per Agent in the completing draft, applies the leave at the commit, and undo restores cell and deck", () => {
    const drafted = settle(reality01CompletingRun());
    expect(drafted.draft.leaves).toEqual([
      {
        agent: "A1",
        lineId: "reality-01-complete",
        reality: 1,
        lootTier: "L-6",
        options: ["leave", "drop"],
        resolution: null,
      },
      {
        agent: "A2",
        lineId: "reality-01-complete",
        reality: 1,
        lootTier: "L-6",
        options: ["leave", "drop"],
        resolution: null,
      },
    ]);
    // No Reality Drop is rolled before the choice: an unanswered choice rolls nothing.
    expect(drafted.draft.drops.filter((entry) => entry.achievementLineId === "reality-01-complete")).toEqual([]);
    // Eligible heroes are the Agent's own recruited heroes from any Reality or tier; the starting hero is not one.
    expect(eligibleLeaveHeroesOf(drafted.run, "A1")).toEqual([
      { identityCardId: cardId("01001a"), reality: 1, tier: "B" },
      { identityCardId: cardId("01029a"), reality: 2, tier: "A" },
    ]);
    expect(eligibleLeaveHeroesOf(drafted.run, "A2")).toEqual([
      { identityCardId: cardId("18001a"), reality: 1, tier: "A" },
    ]);
    // The commit refuses while the choice is unanswered, like an influence award.
    const blocked = commitSettlement(resolveEveryDrop(answerInfluence(drafted.run)), NOW);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.problems[0]?.code).toBe("leave_pending");
    // A starting hero, and another Agent's recruited hero, cannot be sent.
    const startingHero = chooseLeave(drafted.run, "A1", { kind: "leave", identityCardId: cardId("08001a") });
    expect(startingHero.ok).toBe(false);
    if (!startingHero.ok) expect(startingHero.problems[0]?.code).toBe("leave_choice_not_offered");
    const otherAgentsHero = chooseLeave(drafted.run, "A2", {
      kind: "leave",
      identityCardId: cardId("01029a"),
    });
    expect(otherAgentsHero.ok).toBe(false);
    if (!otherAgentsHero.ok) expect(otherAgentsHero.problems[0]?.code).toBe("leave_choice_not_offered");

    const deckBBefore = drafted.run.shared.influenceDeck.byTier.B;
    const left = chooseLeave(drafted.run, "A1", { kind: "leave", identityCardId: cardId("01001a") });
    if (!left.ok) throw new Error(left.problems.map((problem) => problem.message).join(" "));
    expect(left.run.pendingSettlement?.leaves?.[0]?.resolution).toEqual({
      kind: "leave",
      identityCardId: cardId("01001a"),
      reality: 1,
      tier: "B",
    });
    // The draft applies nothing yet: the cell still holds the hero until the commit (the draft contract).
    expect(left.run.agents[0]!.heroDocument[1].B.recruit).toBe(cardId("01001a"));
    expect(left.run.shared.influenceDeck.byTier.B).toEqual(deckBBefore);
    // The choice cannot be answered twice.
    const again = chooseLeave(left.run, "A1", { kind: "drop" });
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.problems[0]?.code).toBe("leave_choice_not_offered");

    const dropped = chooseLeave(left.run, "A2", { kind: "drop" });
    if (!dropped.ok) throw new Error(dropped.problems.map((problem) => problem.message).join(" "));
    expect(dropped.run.pendingSettlement?.leaves?.[1]?.resolution).toEqual({ kind: "drop", lootTier: "L-6" });
    expect(
      dropped.run
        .pendingSettlement!.drops.filter((entry) => entry.achievementLineId === "reality-01-complete")
        .map((entry) => [entry.agent, entry.lootTier, entry.source]),
    ).toEqual([["A2", "L-6", "achievement"]]);

    const committed = commitSettlement(resolveEveryDrop(answerInfluence(dropped.run)), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    // The leave empties the cell and appends the hero to its tier's deck; the rest of Agent 1's document stands.
    expect(committed.run.agents[0]!.heroDocument[1].B.recruit).toBeNull();
    expect(committed.run.agents[0]!.heroDocument[1].C.recruit).toBe(cardId("08001a"));
    expect(committed.run.agents[0]!.heroDocument[2].A.recruit).toBe(cardId("01029a"));
    expect(committed.run.shared.influenceDeck.byTier.B).toEqual([...deckBBefore, cardId("01001a")]);
    // The emptied cell is asked again by the derived recruit flow, and a deck reset can rebuild the sent hero.
    expect(progressOf(committed.run, "A1")).toEqual({ reality: 1, tier: "C", step: "recruit" });
    expect(rebuildableHeroesOf(committed.run, "B")).toContainEqual(cardId("01001a"));
    // The choice and the hero sent are recorded on the settlement and on its achievement payment.
    const settleDetail = committed.run.history.filter((event) => event.kind === "settle").at(-1)!
      .detail as SettlementDetail;
    expect(settleDetail.leaves).toEqual(dropped.run.pendingSettlement?.leaves);
    const payment = achievementPaymentsOf(committed.run).find(
      (entry) => entry.detail.lineId === "reality-01-complete",
    )!;
    expect(payment.detail.leaves).toEqual(dropped.run.pendingSettlement?.leaves);
    expect(committed.run.history.find((event) => event.kind === "achievement")?.result).toBe(
      "Reality 01 complete. Agent 1 chose On Leave; Agent 2 took the L-6 Drop. (+1 Mastery Unit).",
    );
    expect(queuedAchievementDropsOf(committed.run)).toEqual([]);

    const undone = undoLatestSettlement(committed.run, NOW);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));
    expect(undone.run.agents[0]!.heroDocument[1].B.recruit).toBe(cardId("01001a"));
    expect(undone.run.shared.influenceDeck.byTier.B).toEqual(deckBBefore);
    expect(achievementPaymentsOf(undone.run).some((entry) => entry.detail.lineId === "reality-01-complete")).toBe(
      false,
    );
  });

  it("offers the L-7 Drop or On Leave for Reality 04, forcing the Drop on the Agent with no recruited hero", () => {
    let run = baseRun();
    for (const dz of [1, 2, 3, 4, 5]) run = fabricatedWin(run, 4, dz);
    run = withDocumentRecruit(run, "A1", 4, "B", "01001a");
    const drafted = settle(relaunched(run, 4, 4, 2));
    expect(drafted.draft.leaves).toEqual([
      {
        agent: "A1",
        lineId: "reality-04-complete",
        reality: 4,
        lootTier: "L-7",
        options: ["leave", "drop"],
        resolution: null,
      },
      {
        agent: "A2",
        lineId: "reality-04-complete",
        reality: 4,
        lootTier: "L-7",
        options: ["drop"],
        resolution: { kind: "drop", lootTier: "L-7" },
      },
    ]);
    expect(
      drafted.draft.drops
        .filter((entry) => entry.achievementLineId === "reality-04-complete")
        .map((entry) => [entry.agent, entry.lootTier, entry.source]),
    ).toEqual([["A2", "L-7", "achievement"]]);

    const deckBBefore = drafted.run.shared.influenceDeck.byTier.B;
    const left = chooseLeave(drafted.run, "A1", { kind: "leave", identityCardId: cardId("01001a") });
    if (!left.ok) throw new Error(left.problems.map((problem) => problem.message).join(" "));
    const committed = commitSettlement(resolveEveryDrop(answerInfluence(left.run)), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(committed.run.agents[0]!.heroDocument[4].B.recruit).toBeNull();
    expect(committed.run.shared.influenceDeck.byTier.B).toEqual([...deckBBefore, cardId("01001a")]);
    const payment = achievementPaymentsOf(committed.run).find(
      (entry) => entry.detail.lineId === "reality-04-complete",
    )!;
    expect(payment.detail).toMatchObject({ lootTier: "L-7", lootResolvedInSettlement: true, reality: 4 });
    expect(payment.detail.leaves).toEqual(left.run.pendingSettlement?.leaves);
    expect(committed.run.history.find((event) => event.kind === "achievement")?.result).toBe(
      "Reality 04 complete. Agent 1 chose On Leave; Agent 2 took the L-7 Drop. (+1 Mastery Unit).",
    );
  });

  it("does not let the exit resolve by compensation while a leave choice is unanswered", () => {
    const drafted = settle(reality01CompletingRun());
    const run = resolveEveryDrop(answerInfluence(drafted.run));
    // Every drop is resolved, so compensation is all that could block the exit — yet the choices still stand.
    expect(canCommitByCompensation(run)).toBe(false);
    const leftA1 = chooseLeave(run, "A1", { kind: "leave", identityCardId: cardId("01001a") });
    if (!leftA1.ok) throw new Error(leftA1.problems.map((problem) => problem.message).join(" "));
    expect(canCommitByCompensation(leftA1.run)).toBe(false);
    const leftA2 = chooseLeave(leftA1.run, "A2", { kind: "leave", identityCardId: cardId("18001a") });
    if (!leftA2.ok) throw new Error(leftA2.problems.map((problem) => problem.message).join(" "));
    expect(canCommitByCompensation(leftA2.run)).toBe(true);
  });

  it("refuses a crafted leave resolution that names the starting hero, writing nothing", () => {
    const base = withDraft(waitingAt(1, 1), [
      drop(1, "A1", "L-1", "nothing", { state: "resolved" }),
      drop(2, "A2", "L-1", "nothing", { state: "resolved" }),
    ]);
    const draft = base.pendingSettlement!;
    const run: EndeavorRun = {
      ...base,
      pendingSettlement: {
        ...draft,
        leaves: [
          {
            agent: "A1",
            lineId: "reality-01-complete",
            reality: 1,
            lootTier: "L-6",
            options: ["leave", "drop"],
            resolution: { kind: "leave", identityCardId: cardId("08001a"), reality: 1, tier: "C" },
          },
        ],
      },
    };
    const historyLength = run.history.length;
    const refused = commitSettlement(run, NOW);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("leave_choice_not_offered");
    expect(run.history).toHaveLength(historyLength);
    expect(run.agents[0]!.heroDocument[1].C.recruit).toBe(cardId("08001a"));
    expect(run.pendingSettlement).not.toBeNull();
  });

  it("undoing the settlement reverts its achievement XP and unresolves the queued Drops it resolved", () => {
    const once = commitWin(waitingAt(1, 1));
    const bought = buyFirstAsset(once);
    const purchasePayment = achievementPaymentsOf(bought).at(-1)!.event;
    const xpAfterPurchase = bought.agents.map((agent) => agent.xp);

    const drafted = settle(relaunched(bought, 1, 1, 2));
    expect(drafted.draft.influence).toEqual([]);
    const committed = commitSettlement(resolveEveryDrop(answerInfluence(drafted.run)), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(latestSettlement(committed.run)?.latest).toBe(true);
    expect(queuedAchievementDropsOf(committed.run)).toEqual([]);

    const undone = undoLatestSettlement(committed.run, NOW);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));
    expect(undone.run.agents.map((agent) => agent.xp)).toEqual(xpAfterPurchase);
    expect(achievementPaymentsOf(undone.run).map((payment) => payment.detail.lineId)).toEqual(["first-purchase"]);
    expect(completedAchievementsOf(undone.run).map((entry) => entry.lineId)).not.toContain("standard-any-2-dz-1");
    expect(queuedAchievementDropsOf(undone.run)).toEqual([
      { payment: purchasePayment, lineId: "first-purchase", agent: "A1", lootTier: "L-3" },
    ]);
  });

  it("pays a settlement's achievement exactly once more after undo and re-settlement, hub payments standing throughout", () => {
    const once = commitWin(waitingAt(1, 1));
    const bought = buyFirstAsset(once);
    const purchasePayment = achievementPaymentsOf(bought).at(-1)!.event;
    const xpAfterPurchase = bought.agents.map((agent) => agent.xp);
    expect(queuedAchievementDropsOf(bought)).toEqual([
      { payment: purchasePayment, lineId: "first-purchase", agent: "A1", lootTier: "L-3" },
    ]);

    const draftedSecond = settle(relaunched(bought, 1, 1, 2));
    expect(draftedSecond.draft.achievements).toEqual([
      { lineId: "standard-any-2-dz-1", agents: ["A1", "A2"], xp: 150, lootTier: null },
    ]);
    const committedSecond = commitSettlement(resolveEveryDrop(answerInfluence(draftedSecond.run)), NOW);
    if (!committedSecond.ok) throw new Error(committedSecond.problems.map((problem) => problem.message).join(" "));
    const settleSecond = committedSecond.run.history.filter((event) => event.kind === "settle").at(-1)!;
    expect(
      achievementPaymentsOf(committedSecond.run).map((payment) => [payment.detail.lineId, payment.detail.settlement]),
    ).toEqual([
      ["first-purchase", undefined],
      ["standard-any-2-dz-1", settleSecond.n],
    ]);
    expect(queuedAchievementDropsOf(committedSecond.run)).toEqual([]);

    const undone = undoLatestSettlement(committedSecond.run, NOW);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));
    // Standing derivation after the undo: the settlement's payment is reverted (still in the raw history), the
    // hub payment before it stands untouched, and the queued Drop it resolved is owed again.
    expect(undone.run.agents.map((agent) => agent.xp)).toEqual(xpAfterPurchase);
    expect(achievementPaymentsOf(undone.run).map((payment) => payment.detail.lineId)).toEqual(["first-purchase"]);
    expect(queuedAchievementDropsOf(undone.run)).toEqual([
      { payment: purchasePayment, lineId: "first-purchase", agent: "A1", lootTier: "L-3" },
    ]);

    // Re-settling the same win recompletes the line: the draft predicts it again (the reverted payment does not
    // count as paid at draft or commit), the queued hub Drop rides this draft again, and it pays exactly once more.
    const draftedThird = settle(relaunched(undone.run, 1, 1, 3));
    expect(draftedThird.draft.influence).toEqual([]);
    expect(draftedThird.draft.achievements).toEqual([
      { lineId: "standard-any-2-dz-1", agents: ["A1", "A2"], xp: 150, lootTier: null },
    ]);
    expect(draftedThird.draft.xp.filter((line) => line.source === "achievement")).toEqual([
      { agent: "A1", source: "achievement", amount: 150, achievementLineId: "standard-any-2-dz-1" },
      { agent: "A2", source: "achievement", amount: 150, achievementLineId: "standard-any-2-dz-1" },
    ]);
    expect(
      draftedThird.draft.drops
        .filter((entry) => entry.source === "achievement")
        .map((entry) => [entry.agent, entry.lootTier, entry.achievementPayment, entry.achievementLineId]),
    ).toEqual([["A1", "L-3", purchasePayment, "first-purchase"]]);

    const readyThird = resolveEveryDrop(answerInfluence(draftedThird.run));
    const compensationThird = (agent: "A1" | "A2"): number =>
      readyThird
        .pendingSettlement!.drops.filter((entry) => entry.agent === agent)
        .reduce((sum, entry) => sum + (entry.compensation ?? 0), 0);
    const committedThird = commitSettlement(readyThird, NOW);
    if (!committedThird.ok) throw new Error(committedThird.problems.map((problem) => problem.message).join(" "));
    const settleThird = committedThird.run.history.filter((event) => event.kind === "settle").at(-1)!;
    const detailThird = settleThird.detail as SettlementDetail;
    expect(detailThird).toMatchObject({
      xp: { A1: 350 + compensationThird("A1"), A2: 350 + compensationThird("A2") },
      achievementLines: ["standard-any-2-dz-1"],
      achievementDropsResolved: [purchasePayment],
    });
    expect(committedThird.run.agents.map((agent, index) => agent.xp - xpAfterPurchase[index]!)).toEqual([
      detailThird.xp.A1,
      detailThird.xp.A2,
    ]);
    // Three achievement events sit in the raw history (hub, reverted settlement, new settlement); exactly the
    // hub payment and the new settlement payment stand, and the queue is empty again.
    expect(committedThird.run.history.filter((event) => event.kind === "achievement")).toHaveLength(3);
    expect(
      achievementPaymentsOf(committedThird.run).map((payment) => [
        payment.event,
        payment.detail.lineId,
        payment.detail.settlement,
      ]),
    ).toEqual([
      [purchasePayment, "first-purchase", undefined],
      [settleThird.n + 1, "standard-any-2-dz-1", settleThird.n],
    ]);
    expect(queuedAchievementDropsOf(committedThird.run)).toEqual([]);
  });

  it("pays a collection the settlement's own picks complete at the commit, not in the draft's lines", () => {
    const lastBasic = entriesOfBucket("C", "basic")[0]!;
    let run = waitingAt(1, 1);
    for (const [index, entry] of ASSET_POOL_ENTRIES.filter((candidate) => candidate.aspect === "basic").entries()) {
      if (entry === lastBasic) continue;
      run = pushEvent(run, {
        at: NOW,
        kind: "purchase",
        agent: index % 2 === 0 ? "A1" : "A2",
        result: "fabricated purchase",
        detail: { bucket: bucketKeyOf(entry), cost: 0 },
      });
    }
    const drafted = withDraft(run, [
      drop(1, "A1", "L-2", "tier-c-basic", {
        state: "resolved",
        aspect: "basic",
        rewardTier: "C",
        pick: { cardId: lastBasic.cardId, cardTier: "C", source: "loot" },
      }),
    ]);
    const aftermath = aftermathOf(drafted)!;
    expect(aftermath.lines.some((line) => line.source === "achievement")).toBe(false);
    expect(aftermath.agents.map((agent) => agent.xpGained)).toEqual([200, 200]);

    const committed = commitSettlement(drafted, NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(committed.run.agents.map((agent) => agent.xp)).toEqual([1200, 1200]); // DZ row 200 + collection 1,000
    const detail = committed.run.history.find((event) => event.kind === "settle")!.detail as SettlementDetail;
    expect(detail).toMatchObject({
      xp: { A1: 1200, A2: 1200 },
      achievementLines: [
        "first-purchase",
        "first-purchase",
        "first-s-tier-purchase",
        "first-s-tier-purchase",
        "collect-all-basic-assets",
      ],
    });
    expect(achievementPaymentsOf(committed.run).map((payment) => payment.detail.lineId)).toEqual([
      "first-purchase",
      "first-purchase",
      "first-s-tier-purchase",
      "first-s-tier-purchase",
      "collect-all-basic-assets",
    ]);
    expect(achievementPaymentsOf(committed.run).at(-1)).toMatchObject({
      detail: {
        lineId: "collect-all-basic-assets",
        xp: 1000,
        settlement: committed.run.history.find((event) => event.kind === "settle")!.n,
      },
    });

    // Undoing that settlement unpays the catch-all collection (its pick leaves the standing grants, and the
    // payment's settlement link reverts it wherever it sits); re-settling the same picks pays it once at the
    // new commit — the reverted payment still in the raw history does not count as paid.
    const undone = undoLatestSettlement(committed.run, NOW);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));
    expect(undone.run.agents.map((agent) => agent.xp)).toEqual([0, 0]);
    expect(achievementPaymentsOf(undone.run)).toEqual([]);
    expect(completedAchievementsOf(undone.run).map((entry) => entry.lineId)).not.toContain("collect-all-basic-assets");

    const redrafted = withDraft(relaunched(undone.run, 1, 1, 2), [
      drop(1, "A1", "L-2", "tier-c-basic", {
        state: "resolved",
        aspect: "basic",
        rewardTier: "C",
        pick: { cardId: lastBasic.cardId, cardTier: "C", source: "loot" },
      }),
    ]);
    const recommitted = commitSettlement(redrafted, NOW);
    if (!recommitted.ok) throw new Error(recommitted.problems.map((problem) => problem.message).join(" "));
    expect(recommitted.run.agents.map((agent) => agent.xp)).toEqual([1200, 1200]);
    const settleAgain = recommitted.run.history.filter((event) => event.kind === "settle").at(-1)!;
    expect(settleAgain.detail).toMatchObject({
      xp: { A1: 1200, A2: 1200 },
      achievementLines: [
        "first-purchase",
        "first-purchase",
        "first-s-tier-purchase",
        "first-s-tier-purchase",
        "collect-all-basic-assets",
      ],
    });
    expect(achievementPaymentsOf(recommitted.run)).toHaveLength(5);
    expect(achievementPaymentsOf(recommitted.run).at(-1)).toMatchObject({
      detail: { lineId: "collect-all-basic-assets", xp: 1000, settlement: settleAgain.n },
    });
  });

  it("back-pays a pre-feature completion with its Decoration at a settlement commit, exactly once", () => {
    // A record written before achievements existed: fabricated wins complete Combat Distinguished in full,
    // with no payment events at all.
    let run = baseRun();
    const groupScenario = (group: 1 | 2 | 3 | 4 | 5, index = 0): string =>
      [...ENCOUNTER_GROUPS[group].scenarioIds, ...ENCOUNTER_GROUPS[group].optionalScenarioIds][index]!;
    for (const [dz, count] of [
      [1, 2],
      [2, 3],
      [3, 3],
      [4, 3],
      [5, 3],
    ] as const) {
      for (let won = 0; won < count; won++) run = fabricatedWin(run, 1, dz, groupScenario(dz as 1, won % 3));
    }
    for (const group of [1, 2, 3, 4, 5] as const) {
      const offered = [...ENCOUNTER_GROUPS[group].scenarioIds, ...ENCOUNTER_GROUPS[group].optionalScenarioIds];
      for (const scenarioId of offered) run = fabricatedWin(run, 2, group, scenarioId);
    }
    const standardLines = [
      "standard-any-2-dz-1",
      "standard-any-3-dz-2",
      "standard-any-3-dz-3",
      "standard-any-3-dz-4",
      "standard-any-3-dz-5",
      "standard-ii-all-dz-6-1",
      "standard-ii-all-dz-7-2",
      "standard-ii-all-dz-8-3",
      "standard-ii-all-dz-9-4",
      "standard-ii-all-dz-10-5",
    ];
    expect(completedAchievementsOf(run).map((entry) => entry.lineId)).toEqual(standardLines);
    expect(achievementPaymentsOf(run)).toEqual([]);
    expect(decorationsOf(run, "A1")).toEqual([]);
    expect(masteryUnitsFromAchievementsOf(run, "A1")).toBe(0);

    // The block was already complete before this win, so no draft award predicts it; the commit catch-all is
    // responsible for the back-pay — every line, and the Decoration with its Unit on the block's last line.
    const drafted = settle(relaunched(run, 1, 1, 1));
    expect(drafted.draft.achievements).toBeUndefined();
    const ready = resolveEveryDrop(drafted.run);
    const compensation = (agent: "A1" | "A2"): number =>
      ready
        .pendingSettlement!.drops.filter((entry) => entry.agent === agent)
        .reduce((sum, entry) => sum + (entry.compensation ?? 0), 0);
    const committed = commitSettlement(ready, NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    const settleEvent = committed.run.history.filter((event) => event.kind === "settle").at(-1)!;
    const detail = settleEvent.detail as SettlementDetail;
    // DZ row 200 + the ten printed awards summed (4,950), plus any drop compensation.
    expect(detail).toMatchObject({
      xp: { A1: 5150 + compensation("A1"), A2: 5150 + compensation("A2") },
      achievementLines: standardLines,
    });
    const payments = achievementPaymentsOf(committed.run);
    expect(payments.map((payment) => payment.detail.lineId)).toEqual(standardLines);
    expect(payments.at(-1)?.detail).toMatchObject({
      lineId: "standard-ii-all-dz-10-5",
      xp: 1000,
      decoration: "Combat Distinguished",
      masteryUnits: 1,
      settlement: settleEvent.n,
    });
    expect(decorationsOf(committed.run, "A1")).toEqual(["Combat Distinguished"]);
    expect(decorationsOf(committed.run, "A2")).toEqual(["Combat Distinguished"]);
    expect(masteryUnitsFromAchievementsOf(committed.run, "A1")).toBe(1);
    expect(masteryUnitsFromAchievementsOf(committed.run, "A2")).toBe(1);
    expect(queuedAchievementDropsOf(committed.run)).toEqual([]);

    // Exactly once: the next win pays none of it again.
    const again = settle(relaunched(committed.run, 1, 1, 2));
    expect(again.draft.achievements).toBeUndefined();
    const recommitted = commitSettlement(resolveEveryDrop(again.run), NOW);
    if (!recommitted.ok) throw new Error(recommitted.problems.map((problem) => problem.message).join(" "));
    expect(achievementPaymentsOf(recommitted.run)).toHaveLength(10);
    expect(decorationsOf(recommitted.run, "A1")).toEqual(["Combat Distinguished"]);
    expect(masteryUnitsFromAchievementsOf(recommitted.run, "A1")).toBe(1);
  });
});

describe("a Life Model Decoy call at settlement", () => {
  /** DZ-1 with both counted modular rows in play, as the modular rewards test above builds it. */
  function modularRun(): EndeavorRun {
    const run = waitingAt(1, 1);
    return {
      ...run,
      activeAttempt: {
        ...run.activeAttempt!,
        modularSetIds: ["hydra_assault", "bomb_scare"],
        rewardModularSetIds: ["hydra_assault", "bomb_scare"],
      },
    };
  }

  const requestOf = (run: EndeavorRun, lmdCalls: { readonly A1?: "heal-5"; readonly A2?: "heal-5" } | undefined) => ({
    nodeId: run.activeAttempt!.nodeId,
    outcome: WIN,
    minionsDefeated: { A1: [cardId("01120")], A2: [cardId("01162")] },
    sideSchemesDefeated: 1,
    ...(lmdCalls ? { lmdCalls } : {}),
  });

  it("pays a winning caller as a loss — loss row and Tech lifecycle, no DZ or modular rows — and still marks influence for both", () => {
    const run = modularRun();
    const settled = settleEncounter(run, requestOf(run, { A1: "heal-5" }), NOW);
    if (settled.kind !== "draft") throw new Error(`expected a draft, got ${settled.kind}`);
    const { draft } = settled;
    // The Encounter settles with its real outcome...
    expect(draft.outcome).toBe("win");
    expect(draft.lmdCalls).toEqual({ A1: "heal-5", A2: null });
    expect(aftermathOf(settled.run)?.lmdCalls).toEqual({ A1: "heal-5", A2: null });
    // ...but the caller takes the loss row (standard: 150 XP, L-2) and no win rows, while minion and
    // side-scheme credit is paid either way; the other Agent takes the full win.
    expect(draft.drops.map((entry) => entry.source)).toEqual([
      "loss",
      "minion",
      "dz",
      "dz",
      "dz",
      "modular",
      "modular",
      "minion",
    ]);
    expect(draft.drops[0]).toMatchObject({ agent: "A1", lootTier: "L-2" });
    expect(draft.xp.filter((line) => line.agent === "A1")).toEqual([
      { agent: "A1", source: "loss", amount: 150, difficulty: "standard" },
      { agent: "A1", source: "sideScheme", amount: 50, sideSchemes: 1 },
    ]);
    expect(draft.xp.filter((line) => line.agent === "A2")).toEqual([
      { agent: "A2", source: "dz", amount: 200 },
      {
        agent: "A2",
        source: "modular",
        amount: 75,
        modularSets: [expect.objectContaining({ tier: "M-2" }), expect.objectContaining({ tier: "M-1" })],
      },
      { agent: "A2", source: "sideScheme", amount: 50, sideSchemes: 1 },
    ]);
    // The Drop Zone's influence slot still marks, and the caller still receives their award.
    expect(draft.influence.map((award) => award.agent)).toEqual(["A1", "A2"]);
    // Only the caller is offered the loss Tech lifecycle.
    expect(draft.tech.map((offer) => [offer.agent, offer.kind])).toEqual([["A1", "take"]]);

    const taken = chooseTech(settled.run, "A1", { kind: "take", cardId: TECH_DISPLAY[0]! });
    if (!taken.ok) throw new Error(taken.problems.map((problem) => problem.message).join(" "));
    const ready = resolveEveryDrop(taken.run);
    const committed = commitSettlement(ready, NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    const { run: next } = committed;
    expect(next.agents[0].shieldTech).toEqual({ cardId: TECH_DISPLAY[0], enhanced: false });
    expect(next.agents[1].shieldTech).toBeNull();
    expect(next.agents.map((agent) => agent.lossesInARow)).toEqual([1, 0]);
    expect(next.debrief).toEqual({ outcome: "win", at: NOW });
    const settleEvent = next.history.find((event) => event.kind === "settle");
    if (!settleEvent) throw new Error("no settle event");
    expect(settleEvent.detail).toMatchObject({
      outcome: "win",
      lmdCalls: { A1: "heal-5", A2: null },
      techAfter: { A1: { cardId: String(TECH_DISPLAY[0]), enhanced: false }, A2: null },
    });
    const expectedXp = (agent: "A1" | "A2") =>
      draft.xp.filter((line) => line.agent === agent).reduce((sum, line) => sum + line.amount, 0) +
      draft.drops.filter((entry) => entry.agent === agent).reduce((sum, entry) => sum + (entry.compensation ?? 0), 0);
    expect(next.agents.map((agent) => agent.xp)).toEqual([expectedXp("A1"), expectedXp("A2")]);

    // Undoing the mixed settlement restores both Agents exactly, caller included.
    const undone = undoLatestSettlement(next, NOW);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));
    expect(undone.run.agents).toEqual(run.agents);
    expect(undone.run.shared.assetPool).toEqual(run.shared.assetPool);
    expect(undone.run.shared.shawarma).toBe(run.shared.shawarma);
  });

  it("settles both callers as losses on a win, influence for both Agents included", () => {
    const run = waitingAt(1, 1);
    const settled = settleEncounter(
      run,
      {
        nodeId: run.activeAttempt!.nodeId,
        outcome: WIN,
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
        lmdCalls: { A1: "threat-5", A2: "heal-7" },
      },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a draft, got ${settled.kind}`);
    expect(settled.draft.outcome).toBe("win");
    expect(settled.draft.lmdCalls).toEqual({ A1: "threat-5", A2: "heal-7" });
    expect(settled.draft.drops.map((entry) => entry.source)).toEqual(["loss", "loss"]);
    expect(settled.draft.xp.filter((line) => line.source === "loss").map((line) => line.amount)).toEqual([150, 150]);
    expect(settled.draft.tech.map((offer) => offer.agent)).toEqual(["A1", "A2"]);
    expect(settled.draft.influence.map((award) => award.agent)).toEqual(["A1", "A2"]);

    const committed = commitSettlement(resolveEveryDrop(settled.run), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(committed.run.agents.map((agent) => agent.lossesInARow)).toEqual([1, 1]);
    expect(committed.run.agents.map((agent) => agent.shieldTech)).toEqual([null, null]);
  });

  it("settles a team loss with a call as an ordinary loss for both: no influence, both Tech offers", () => {
    const run = waitingAt(1, 1);
    const settled = settleEncounter(
      run,
      {
        nodeId: run.activeAttempt!.nodeId,
        outcome: { result: "loss", reason: "mainSchemeCompleted" },
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
        lmdCalls: { A1: "heal-7" },
      },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a draft, got ${settled.kind}`);
    expect(settled.draft.outcome).toBe("loss");
    expect(settled.draft.lmdCalls).toEqual({ A1: "heal-7", A2: null });
    expect(settled.draft.drops.map((entry) => entry.source)).toEqual(["loss", "loss"]);
    expect(settled.draft.xp.filter((line) => line.source === "loss").map((line) => line.amount)).toEqual([150, 150]);
    expect(settled.draft.tech.map((offer) => offer.agent)).toEqual(["A1", "A2"]);
    expect(settled.draft.influence).toEqual([]);

    const committed = commitSettlement(resolveEveryDrop(settled.run), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(committed.run.agents.map((agent) => agent.lossesInARow)).toEqual([1, 1]);
    expect(committed.run.debrief).toEqual({ outcome: "loss", at: NOW });
  });

  it("records no call and pays the ordinary win when the request carries none; refuses a call no activation records; records a void's call", () => {
    const run = waitingAt(1, 1);
    const settled = settleEncounter(run, requestOf(run, undefined), NOW);
    if (settled.kind !== "draft") throw new Error(`expected a draft, got ${settled.kind}`);
    expect(settled.draft.lmdCalls).toEqual({ A1: null, A2: null });
    expect(settled.draft.tech).toEqual([]);
    expect(settled.draft.xp.filter((line) => line.source === "dz").map((line) => line.amount)).toEqual([200, 200]);

    const bogus = settleEncounter(run, requestOf(run, { A1: "heal-9" as never }), NOW);
    expect(bogus.kind).toBe("refused");
    if (bogus.kind === "refused") expect(bogus.problems[0]?.code).toBe("invalid_game_facts");

    const voided = settleEncounter(
      run,
      {
        nodeId: run.activeAttempt!.nodeId,
        outcome: { result: "conceded", reason: "playersLeft" },
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
        lmdCalls: { A2: "threat-5" },
      },
      NOW,
    );
    if (voided.kind !== "void") throw new Error(`expected a void, got ${voided.kind}`);
    expect(voided.run.history.at(-1)?.detail).toMatchObject({
      outcome: "void",
      lmdCalls: { A1: null, A2: "threat-5" },
    });
    expect(voided.run.agents).toEqual(run.agents);
  });

  it("reads the calls a finished game recorded, per seat, first write per seat", () => {
    const writes: readonly LogWrite[] = [
      { field: "lmdCall", seatNumber: 2, mode: "set", value: { kind: "choice", option: "threat-5" } },
      { field: "lmdCall", seatNumber: 1, mode: "set", value: { kind: "choice", option: "heal-7" } },
      { field: "lmdCall", seatNumber: 1, mode: "set", value: { kind: "choice", option: "heal-5" } },
      { field: "otherField", seatNumber: 1, mode: "set", value: { kind: "choice", option: "heal-5" } },
      { field: "lmdCall", seatNumber: null, mode: "set", value: { kind: "choice", option: "heal-5" } },
      { field: "lmdCall", seatNumber: 2, mode: "set", value: { kind: "text", value: "heal-5" } },
    ];
    expect(lmdCallsOfWrites(writes)).toEqual({ A1: "heal-7", A2: "threat-5" });
    expect(lmdCallsOfWrites(undefined)).toEqual({ A1: null, A2: null });
    expect(lmdCallsOfWrites(null)).toEqual({ A1: null, A2: null });
    expect(lmdCallsOfWrites([])).toEqual({ A1: null, A2: null });
  });
});
