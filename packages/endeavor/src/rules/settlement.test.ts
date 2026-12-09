import { describe, expect, it } from "vitest";
import { createRng } from "@mc/engine";
import {
  ASSET_POOL_ENTRIES,
  SHAWARMA_CARD_ID,
  aftermathOf,
  bucketKeyOf,
  bucketSupply,
  canCommitByCompensation,
  commitSettlement,
  emptyAssetPool,
  entriesOfBucket,
  printedAssetPool,
  suitUp,
  takeDropCard,
  nameDropAspect,
  openDrop,
  openBucketOf,
  settleEncounter,
  tierCHeroesOf,
  type EndeavorRun,
  type EndeavorSettlement,
  type SettlementDrop,
} from "../index.js";
import type { PoolAspect, PoolEntry } from "../data/assetPool.js";
import type { LootTier } from "../data/realities.js";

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
  const outcome = settleEncounter(run, { nodeId, outcome: WIN }, NOW);
  if (outcome.kind !== "win") throw new Error(`expected a win draft, got ${outcome.kind}`);
  return outcome;
}

function drop(
  n: number,
  agent: "A1" | "A2",
  lootTier: LootTier,
  reward: SettlementDrop["reward"],
  over: Partial<SettlementDrop> = {},
): SettlementDrop {
  return { n, agent, lootTier, d6: 1, reward, state: "card", ...over };
}

/** A draft built by hand over a launched run, for the resolution rules a real roll cannot select on demand. */
function withDraft(run: EndeavorRun, drops: readonly SettlementDrop[], dzXp = 200): EndeavorRun {
  const attempt = run.activeAttempt;
  if (!attempt) throw new Error("the fixture run is not waiting on an Encounter");
  const draft: EndeavorSettlement = {
    nodeId: attempt.nodeId,
    attempt,
    outcome: "win",
    reason: "villainDefeated",
    settledAt: NOW,
    dzXp,
    drops,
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
  for (let n = 1; n <= 6; n++) {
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
    expect(draft.dzXp).toBe(200);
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
    const draws = 6 + aspectRolls;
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

  it("leaves the run byte-identical on a loss and on a concession, keeping the attempt for ticket 07", () => {
    const run = waitingAt(1, 1);
    for (const outcome of [
      { result: "loss" as const, reason: "mainSchemeCompleted" },
      { result: "conceded" as const, reason: "playerConceded" },
    ]) {
      const result = settleEncounter(run, { nodeId: run.activeAttempt!.nodeId, outcome }, NOW);
      if (result.kind !== "loss") throw new Error(`expected a loss, got ${result.kind}`);
      expect(result.run).toBe(run);
      expect(result.run.activeAttempt).not.toBeNull();
      expect(result.run.pendingSettlement).toBeNull();
    }
  });

  it("refuses a run with no attempt, a different node, and a draft for another Encounter", () => {
    const none = settleEncounter(baseRun(), { nodeId: "run-1/R-01/DZ-1/1", outcome: WIN }, NOW);
    expect(none.kind).toBe("refused");
    if (none.kind === "refused") expect(none.problems[0]?.code).toBe("no_active_attempt");

    const run = waitingAt(1, 1);
    const wrong = settleEncounter(run, { nodeId: "run-1/R-01/DZ-1/9", outcome: WIN }, NOW);
    expect(wrong.kind).toBe("refused");
    if (wrong.kind === "refused") expect(wrong.problems[0]?.code).toBe("attempt_mismatch");

    const drafted = settle(run).run;
    const otherNode = settleEncounter(drafted, { nodeId: "run-1/R-01/DZ-2/1", outcome: WIN }, NOW);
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
      draft.dzXp +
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
      const outcome = settleEncounter(candidate, { nodeId, outcome: WIN }, NOW);
      if (outcome.kind !== "win") continue;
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
      const outcome = settleEncounter(candidate, { nodeId, outcome: WIN }, NOW);
      if (outcome.kind !== "win") continue;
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
