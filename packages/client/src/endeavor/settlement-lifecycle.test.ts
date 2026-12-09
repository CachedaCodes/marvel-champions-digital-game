/**
 * The headless lifecycle, end to end: Suit-Up two Agents, restock the Helicarrier, launch DZ-1 through the real
 * `SessionConfig` path, start a real `EngineSessionCore`, take the dealt state and substitute only the verdict (the same
 * substitution the campaign tests make), settle it, resolve every drop with a scripted picker, commit, save, reload and
 * assert what a player would see. Then the two idempotence guarantees: the same snapshot settles to the same draft, and a
 * second commit after a reload writes nothing.
 */
import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import {
  MemoryEndeavorStorage,
  TECH_DISPLAY,
  chooseTech,
  commitSettlement,
  launchCheck,
  launchEncounter,
  nameDropAspect,
  openBucketOf,
  openDrop,
  performDebrief,
  restockShop,
  settleEncounter,
  settledEvents,
  suitUp,
  takeDropCard,
  tierCHeroesOf,
  undoLatestSettlement,
  type EndeavorRun,
} from "@mc/endeavor";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { sessionConfigOf } from "../scenes/endeavor/map/session.js";

const ROSTER = tierCHeroesOf();
const NOW = "2026-12-09T10:00:00.000Z";
const SETTLED_AT = "2026-12-09T11:00:00.000Z";

function suitedRun(): EndeavorRun {
  const built = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 20261209,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  return built.run;
}

/** Resolve every drop the way the Aftermath does: name a 6's Aspect, take the bucket's first card, let empty chains pay. */
function resolveEveryDrop(run: EndeavorRun): EndeavorRun {
  let current = run;
  const nodes = current.pendingSettlement?.drops.map((drop) => drop.n) ?? [];
  for (const n of nodes) {
    let drop = current.pendingSettlement!.drops.find((candidate) => candidate.n === n)!;
    if (drop.state === "resolved") continue;
    if (drop.state === "aspect") {
      const named = nameDropAspect(current, n, "basic");
      if (!named.ok) throw new Error(named.problems.map((problem) => problem.message).join(" "));
      current = named.run;
    }
    const opened = openDrop(current, n);
    if (!opened.ok) throw new Error(opened.problems.map((problem) => problem.message).join(" "));
    current = opened.run;
    drop = current.pendingSettlement!.drops.find((candidate) => candidate.n === n)!;
    if (drop.state === "card") {
      const bucket = openBucketOf(current, n);
      if (!bucket) throw new Error(`drop ${n} advertises a card but holds no bucket`);
      const taken = takeDropCard(current, n, bucket.entries[0]!.cardId);
      if (!taken.ok) throw new Error(taken.problems.map((problem) => problem.message).join(" "));
      current = taken.run;
    }
  }
  return current;
}

describe("an Endeavor Encounter, settled headlessly", () => {
  it("awards, commits once, survives a reload, and settles and commits idempotently", async () => {
    const storage = new MemoryEndeavorStorage();
    const created = await storage.create(suitedRun());
    if (!created.ok) throw new Error("the run already exists");
    const stocked = restockShop(created.run);
    expect(stocked.shared.rolls.length).toBeGreaterThanOrEqual(3);

    const launched = launchEncounter(
      stocked,
      { reality: 1, dz: 1, scenarioId: "breakout", modularSetIds: [], rewardModularSetIds: [] },
      NOW,
    );
    if (!launched.ok) throw new Error(launched.problems.map((problem) => problem.message).join(" "));
    const { run: launchedRun, plan } = launched;
    expect(launchedRun.activeAttempt?.nodeId).toBe(plan.nodeId);

    // The ordinary host starts the ordinary game from the launch plan.
    const core = new EngineSessionCore({ storage: new MemoryGameStorage(), newId: () => "game-1" });
    const started = await core.start(sessionConfigOf(plan));
    expect(started.snapshot.state.players).toHaveLength(2);
    expect(started.snapshot.state.campaign?.nodeId).toBe(plan.nodeId);

    // Only the verdict is substituted: the state itself was dealt by the real engine.
    const ended = {
      ...started.snapshot.state,
      cardPool: started.cardPool,
      outcome: { result: "win" as const, reason: "villainDefeated" as const },
    };
    const verdict = ended.outcome;
    const request = {
      nodeId: plan.nodeId,
      outcome: verdict,
      minionsDefeated: { A1: [], A2: [] },
      sideSchemesDefeated: 0,
    };

    const first = settleEncounter(launchedRun, request, SETTLED_AT);
    if (first.kind !== "draft") throw new Error(`expected a draft, got ${first.kind}`);
    expect(first.existing).toBe(false);
    expect(first.draft.drops).toHaveLength(6);

    // The same starting snapshot settles to an identical draft: this is the replay guarantee, from the record alone.
    const replay = settleEncounter(launchedRun, request, SETTLED_AT);
    if (replay.kind !== "draft") throw new Error("the replay did not settle");
    expect(replay.draft).toEqual(first.draft);
    expect(replay.run.shared.rolls).toEqual(first.run.shared.rolls);

    const ready = resolveEveryDrop(first.run);
    const committed = commitSettlement(ready, SETTLED_AT);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(committed.committed).toBe(true);

    await storage.put(committed.run);
    const reloaded = await storage.load(created.run.id);
    if (!reloaded) throw new Error("the run did not survive the reload");
    expect(reloaded.activeAttempt).toBeNull();
    expect(reloaded.pendingSettlement).toBeNull();
    expect(reloaded.agents.map((agent) => agent.xp)).toEqual(committed.run.agents.map((agent) => agent.xp));
    // The DZ row awards 200 XP to each Agent before any compensation.
    expect(reloaded.agents.every((agent) => agent.xp >= 200)).toBe(true);
    expect(reloaded.history.filter((event) => event.kind === "settle")).toHaveLength(1);
    // A win owes the Helicarrier its debrief (the shop reset) before the next Encounter.
    expect(reloaded.debrief).toEqual({ outcome: "win", at: SETTLED_AT });
    expect(reloaded.shared.shawarma).toBe(committed.run.shared.shawarma);
    expect(reloaded.shared.assetPool).toEqual(committed.run.shared.assetPool);

    // A second exit from Aftermath, after the reload, is a successful no-op: no XP, no event, no copy moves.
    const twice = commitSettlement(reloaded, SETTLED_AT);
    expect(twice.ok).toBe(true);
    if (!twice.ok) return;
    expect(twice.committed).toBe(false);
    expect(twice.run).toBe(reloaded);
  });
});

describe("a lost Endeavor Encounter, settled headlessly", () => {
  it("pays the loss row, offers a Tech card, keeps it across a reload, undoes and owes a debrief", async () => {
    const storage = new MemoryEndeavorStorage();
    const created = await storage.create(suitedRun());
    if (!created.ok) throw new Error("the run already exists");
    const stocked = restockShop(created.run);
    const launched = launchEncounter(
      stocked,
      { reality: 1, dz: 1, scenarioId: "breakout", modularSetIds: [], rewardModularSetIds: [] },
      NOW,
    );
    if (!launched.ok) throw new Error(launched.problems.map((problem) => problem.message).join(" "));
    const { run: launchedRun, plan } = launched;

    const settled = settleEncounter(
      launchedRun,
      {
        nodeId: plan.nodeId,
        outcome: { result: "loss", reason: "mainSchemeCompleted" },
        // The feat fold's own reading, card ids and all: an Armored Guard paid, a 1-health M.U.S.I.C. named only.
        minionsDefeated: { A1: [cardId("01120"), cardId("51034")], A2: [] },
        sideSchemesDefeated: 2,
      },
      SETTLED_AT,
    );
    if (settled.kind !== "draft") throw new Error(`expected a loss draft, got ${settled.kind}`);
    expect(settled.draft.outcome).toBe("loss");
    expect(settled.draft.drops.map((drop) => drop.source)).toEqual(["loss", "minion", "loss"]);
    expect(settled.draft.unbandedMinions).toEqual([{ agent: "A1", cardId: cardId("51034"), hp: 1 }]);
    expect(settled.draft.xp.filter((line) => line.source === "loss").map((line) => line.amount)).toEqual([150, 150]);
    expect(settled.draft.tech.map((offer) => offer.kind)).toEqual(["take", "take"]);

    const taken = chooseTech(settled.run, "A1", { kind: "take", cardId: TECH_DISPLAY[0]! });
    if (!taken.ok) throw new Error(taken.problems.map((problem) => problem.message).join(" "));
    const committed = commitSettlement(resolveEveryDrop(taken.run), SETTLED_AT);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(committed.run.agents[0].shieldTech).toEqual({ cardId: TECH_DISPLAY[0], enhanced: false });
    expect(committed.run.agents.map((agent) => agent.lossesInARow)).toEqual([1, 1]);
    expect(committed.run.debrief).toEqual({ outcome: "loss", at: SETTLED_AT });
    expect(committed.run.agents[0].deck.cards.some((line) => String(line.cardId) === String(TECH_DISPLAY[0]))).toBe(
      true,
    );

    await storage.put(committed.run);
    const reloaded = await storage.load(created.run.id);
    if (!reloaded) throw new Error("the run did not survive the reload");
    expect(reloaded.agents[0].shieldTech).toEqual({ cardId: TECH_DISPLAY[0], enhanced: false });
    expect(reloaded.debrief?.outcome).toBe("loss");

    // The debrief is owed: the map refuses to launch until it is performed, and a loss may keep the shop.
    const blocked = launchCheck(reloaded, {
      reality: 1,
      dz: 1,
      scenarioId: "breakout",
      modularSetIds: [],
      rewardModularSetIds: [],
    });
    if (blocked.ok) throw new Error("the launch should wait for the debrief");
    expect(blocked.problems[0]?.code).toBe("debrief_pending");
    const performed = performDebrief(reloaded, false);
    if (!performed.ok) throw new Error(performed.problems.map((problem) => problem.message).join(" "));
    expect(performed.run.debrief).toBeNull();
    expect(
      launchCheck(performed.run, {
        reality: 1,
        dz: 1,
        scenarioId: "breakout",
        modularSetIds: [],
        rewardModularSetIds: [],
      }).ok,
    ).toBe(true);

    // Undo reverses the loss: XP, the Asset pool, the Tech card and the streak, keeping the roll log.
    const rolls = performed.run.shared.rolls;
    const undone = undoLatestSettlement(performed.run, SETTLED_AT);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));
    expect(undone.run.agents).toEqual(launchedRun.agents);
    expect(undone.run.shared.assetPool).toEqual(launchedRun.shared.assetPool);
    expect(undone.run.shared.shawarma).toBe(launchedRun.shared.shawarma);
    expect(undone.run.shared.rolls).toEqual(rolls);
    expect(settledEvents(undone.run)).toHaveLength(0);
  });
});
