import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import {
  ENDEAVOR_RECORD_SCHEMA,
  chooseSpecialization,
  claimClearanceRank,
  clearanceCheck,
  clearanceStateOf,
  clearanceTileOf,
  highestClaimedRankOf,
  lmdAccessOf,
  masteryUnitsFromClearanceOf,
  nextClearanceRankOf,
  poolCopies,
  sellAsset,
  sellPriceOf,
  specializationOf,
  suitUp,
  type AgentId,
  type ClearanceRank,
  type EndeavorAgent,
  type EndeavorRun,
  type Specialization,
} from "../index.js";

/**
 * The shared Clearance document (ticket 20, printed pp. 11–12): one claim per (column, rank) between both
 * Agents, XP prices, the set-aside card entering the claimer's General Assets without touching the Supply,
 * free switching that keeps every claim, rank 05's per-Agent Life Model Decoy access (Advanced replacing
 * standard on a second arrival), and Mastery Units at ranks 09–10. All of it derived from the history events.
 */
const NOW = "2026-12-13T12:00:00.000Z";

function baseRun(): EndeavorRun {
  const result = suitUp({
    agents: [
      { hero: cardId("08001a"), aspect: "aggression" },
      { hero: cardId("10001a"), aspect: "protection" },
    ],
    seed: 7,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(`Suit-Up failed: ${result.problems.join("; ")}`);
  return result.run;
}

const RUN = baseRun();

const agentOf = (run: EndeavorRun, id: AgentId = "A1"): EndeavorAgent => {
  const agent = run.agents.find((candidate) => candidate.id === id);
  if (!agent) throw new Error(`unreachable: ${id} is not seated`);
  return agent;
};

const withAgent = (run: EndeavorRun, id: AgentId, agent: EndeavorAgent): EndeavorRun => ({
  ...run,
  agents: run.agents.map((current) => (current.id === id ? agent : current)) as [EndeavorAgent, EndeavorAgent],
});

/** Tops one Agent's XP up, the way a long campaign would have: the fixture does not grind for it. */
const funded = (run: EndeavorRun, id: AgentId = "A1", xp = 30000): EndeavorRun =>
  withAgent(run, id, { ...agentOf(run, id), xp });

function claim(run: EndeavorRun, agent: AgentId, specialization: Specialization, rank: ClearanceRank): EndeavorRun {
  const outcome = claimClearanceRank(funded(run, agent), agent, specialization, rank, NOW);
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join("; "));
  return outcome.run;
}

function choose(run: EndeavorRun, agent: AgentId, specialization: Specialization): EndeavorRun {
  const outcome = chooseSpecialization(run, agent, specialization, NOW);
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join("; "));
  return outcome.run;
}

/** Claims a fresh column from rank 02 up to `target`, topping XP up before each rank. */
function upTo(run: EndeavorRun, agent: AgentId, specialization: Specialization, target: ClearanceRank): EndeavorRun {
  let next = run;
  for (let rank = 2; rank <= target; rank += 1) {
    next = claim(next, agent, specialization, rank as ClearanceRank);
  }
  return next;
}

const lastEvent = (run: EndeavorRun) => run.history[run.history.length - 1]!;

const ATTEMPT: EndeavorRun["activeAttempt"] = {
  nodeId: "run-1/R-01/DZ-1/1",
  reality: 1,
  dz: 1,
  attempt: 1,
  scenarioId: "rhino",
  difficulty: "standard",
  modularSetIds: [],
  rewardModularSetIds: [],
  seed: 1,
  launchedAt: NOW,
};

describe("derived Clearance state", () => {
  test("a fresh run has claimed nothing, follows no Specialization, has no LMD access and no Mastery Units", () => {
    const state = clearanceStateOf(RUN);
    expect(state.claims).toEqual([]);
    expect(state.specializationByAgent).toEqual({ A1: null, A2: null });
    expect(state.lmdByAgent).toEqual({ A1: "none", A2: "none" });
    expect(state.masteryUnitsByAgent).toEqual({ A1: 0, A2: 0 });
    expect(specializationOf(RUN, "A1")).toBeNull();
    expect(lmdAccessOf(RUN, "A2")).toBe("none");
    expect(nextClearanceRankOf(RUN, "A1", "commander")).toBe(2);
    // The hub tile's source: no Specialization yet, and the rank floor is 01 (printed p. 11: everyone begins at 01).
    expect(clearanceTileOf(RUN, "A1")).toEqual({ specialization: null, rank: 1 });
  });

  test("needs no record schema bump: a run carrying clearance events is still written at the current schema", () => {
    // Clearance state lives only in the history, which an older record simply does not hold yet: old records load
    // with an empty document, and new ones keep the shape their version already describes.
    expect(ENDEAVOR_RECORD_SCHEMA).toBe(8);
    const next = claim(RUN, "A1", "commander", 2);
    expect(next.schemaVersion).toBe(8);
    expect(RUN.schemaVersion).toBe(8);
  });

  test("choosing a Specialization is free, records one event, and sets the tile at the rank-01 floor", () => {
    const run = choose(RUN, "A1", "cavalry");
    expect(specializationOf(run, "A1")).toBe("cavalry");
    expect(agentOf(run).xp).toBe(agentOf(RUN).xp);
    expect(agentOf(run).generalAssets).toEqual(agentOf(RUN).generalAssets);
    expect(clearanceTileOf(run, "A1")).toEqual({ specialization: "cavalry", rank: 1 });
    const event = lastEvent(run);
    expect(event.kind).toBe("clearance-specialization");
    expect(event.agent).toBe("A1");
    expect(event.result).toBe("Agent 1 now follows the Cavalry specialization.");
    expect(event.detail).toEqual({ specialization: "cavalry" });
  });

  test("refuses to follow the Specialization the other Agent already follows, or the one already followed", () => {
    const held = choose(RUN, "A1", "commander");
    const refused = chooseSpecialization(held, "A2", "commander", NOW);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("specialization_held_by_other_agent");

    const again = chooseSpecialization(held, "A1", "commander", NOW);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.problems[0]?.code).toBe("specialization_already_current");
  });
});

describe("claiming a rank", () => {
  test("charges the rank's price, puts the set-aside card in General Assets and leaves the Supply untouched", () => {
    const run = funded(RUN, "A1", 5000);
    const before = poolCopies(run.shared.assetPool);
    const outcome = claimClearanceRank(run, "A1", "commander", 2, NOW);
    if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join("; "));
    const next = outcome.run;
    const agent = agentOf(next);

    expect(agent.xp).toBe(4750);
    expect(agent.generalAssets).toEqual([{ cardId: cardId("01069"), cardTier: "S", source: "clearance" }]);
    // The copy came from the set-aside deck (printed p. 2), never from a Supply bucket.
    expect(poolCopies(next.shared.assetPool)).toBe(before);
    expect(next.shared.assetPool).toEqual(run.shared.assetPool);
    // Claiming is also choosing: the claimed column becomes the Agent's current Specialization.
    expect(specializationOf(next, "A1")).toBe("commander");
    expect(clearanceTileOf(next, "A1")).toEqual({ specialization: "commander", rank: 2 });
    expect(nextClearanceRankOf(next, "A1", "commander")).toBe(3);

    const event = lastEvent(next);
    expect(event.kind).toBe("clearance-claim");
    expect(event.agent).toBe("A1");
    expect(event.result).toBe("Agent 1 claimed Commander rank 02 (Get Ready) for 250 XP.");
    expect(event.detail).toEqual({
      specialization: "commander",
      rank: 2,
      cost: 250,
      card: { cardId: cardId("01069"), cardTier: "S", source: "clearance" },
      masteryUnit: false,
    });
    expect(clearanceStateOf(next).claims).toEqual([
      {
        agent: "A1",
        specialization: "commander",
        rank: 2,
        cost: 250,
        cardId: cardId("01069"),
        masteryUnit: false,
        event: event.n,
      },
    ]);
    // The other Agent is untouched.
    expect(agentOf(next, "A2")).toEqual(agentOf(run, "A2"));
  });

  test("walks down the column at the printed prices: 02: 250, 03: 500, 04: 750", () => {
    let run = funded(RUN, "A1", 5000);
    run = claim(run, "A1", "commander", 2);
    // `claim` tops XP back up to its fixture level; measure this step from a hand-set balance instead.
    run = funded(run, "A1", 5000);
    const three = claimClearanceRank(run, "A1", "commander", 3, NOW);
    if (!three.ok) throw new Error(three.problems[0]?.message);
    expect(three.run.agents[0].xp).toBe(4500);
    expect(agentOf(three.run).generalAssets.at(-1)).toEqual({
      cardId: cardId("23016"),
      cardTier: "S",
      source: "clearance",
    });

    const four = claimClearanceRank(funded(three.run, "A1", 5000), "A1", "commander", 4, NOW);
    if (!four.ok) throw new Error(four.problems[0]?.message);
    expect(four.run.agents[0].xp).toBe(4250);
    expect(agentOf(four.run).generalAssets.at(-1)).toEqual({
      cardId: cardId("01073"),
      cardTier: "S",
      source: "clearance",
    });
    expect(highestClaimedRankOf(four.run, "A1", "commander")).toBe(4);
    expect(clearanceTileOf(four.run, "A1")).toEqual({ specialization: "commander", rank: 4 });
  });

  test("refuses a rank the Agent cannot pay for, in the package's own words", () => {
    const run = funded(RUN, "A1", 249);
    const check = clearanceCheck(run, "A1", "commander", 2);
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.problems[0]?.code).toBe("not_enough_xp");
      expect(check.problems[0]?.message).toBe("Agent 1 has 249 XP; claiming Commander rank 02 costs 250.");
    }
    const outcome = claimClearanceRank(run, "A1", "commander", 2, NOW);
    expect(outcome.ok).toBe(false);
    // A refusal writes nothing.
    expect(run.history).toHaveLength(RUN.history.length);
    expect(agentOf(run).generalAssets).toEqual([]);
  });

  test("refuses a rank already claimed between the two Agents, once the column is free again", () => {
    let run = claim(RUN, "A1", "commander", 2);
    run = choose(run, "A1", "cavalry"); // Agent 1 leaves the Commander column behind
    run = choose(run, "A2", "commander"); // Agent 2 may follow it now
    const outcome = claimClearanceRank(funded(run, "A2"), "A2", "commander", 2, NOW);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.problems[0]?.code).toBe("rank_already_claimed");
    // And Agent 2 continues at the column's first unclaimed rank instead.
    expect(nextClearanceRankOf(run, "A2", "commander")).toBe(3);
  });

  test("refuses a rank out of order, and the START rank itself", () => {
    const skip = claimClearanceRank(funded(RUN), "A1", "commander", 3, NOW);
    expect(skip.ok).toBe(false);
    if (!skip.ok) expect(skip.problems[0]?.code).toBe("rank_not_next");

    const start = claimClearanceRank(funded(RUN), "A1", "commander", 1, NOW);
    expect(start.ok).toBe(false);
    if (!start.ok) expect(start.problems[0]?.code).toBe("rank_already_claimed");
  });

  test("refuses a column the other Agent currently follows, even for its next rank", () => {
    const run = choose(funded(RUN, "A1"), "A2", "infiltrator");
    const outcome = claimClearanceRank(run, "A1", "infiltrator", 2, NOW);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.problems[0]?.code).toBe("specialization_held_by_other_agent");
  });

  test("refuses both actions while an Encounter is in progress or a Settlement is pending", () => {
    const engaged: EndeavorRun = { ...funded(RUN), activeAttempt: ATTEMPT };
    const claimRefused = claimClearanceRank(engaged, "A1", "commander", 2, NOW);
    expect(claimRefused.ok).toBe(false);
    if (!claimRefused.ok) expect(claimRefused.problems[0]?.code).toBe("attempt_in_progress");
    const chooseRefused = chooseSpecialization(engaged, "A1", "commander", NOW);
    expect(chooseRefused.ok).toBe(false);
    if (!chooseRefused.ok) expect(chooseRefused.problems[0]?.code).toBe("attempt_in_progress");

    const settling: EndeavorRun = {
      ...engaged,
      activeAttempt: null,
      pendingSettlement: {
        nodeId: ATTEMPT.nodeId,
        attempt: ATTEMPT,
        outcome: "win",
        reason: "villainDefeated",
        settledAt: NOW,
        xp: [],
        drops: [],
        tech: [],
        unbandedMinions: [],
        influence: [],
        rolls: null,
      },
    };
    const pendingRefused = claimClearanceRank(settling, "A1", "commander", 2, NOW);
    expect(pendingRefused.ok).toBe(false);
    if (!pendingRefused.ok) expect(pendingRefused.problems[0]?.code).toBe("attempt_in_progress");
  });
});

describe("switching Specializations", () => {
  test("keeps every claimed rank and card, and continues at the new column's first unclaimed rank", () => {
    let run = upTo(RUN, "A1", "commander", 3);
    run = choose(run, "A1", "cavalry");
    expect(specializationOf(run, "A1")).toBe("cavalry");
    expect(clearanceStateOf(run).claims.map((entry) => [entry.specialization, entry.rank])).toEqual([
      ["commander", 2],
      ["commander", 3],
    ]);
    expect(agentOf(run).generalAssets.map((asset) => String(asset.cardId))).toEqual(["01069", "23016"]);
    expect(nextClearanceRankOf(run, "A1", "cavalry")).toBe(2);

    // The other Agent takes the freed Commander column and carries on where the shared document stopped.
    run = choose(run, "A2", "commander");
    expect(nextClearanceRankOf(run, "A2", "commander")).toBe(4);
    run = claim(run, "A2", "commander", 4);
    expect(agentOf(run, "A2").generalAssets).toEqual([{ cardId: cardId("01073"), cardTier: "S", source: "clearance" }]);
    expect(highestClaimedRankOf(run, "A1", "commander")).toBe(3);
    expect(highestClaimedRankOf(run, "A2", "commander")).toBe(4);

    // Switching back resumes the first column at its first unclaimed rank, not at the start.
    run = choose(run, "A1", "infiltrator");
    run = choose(run, "A2", "tactician");
    run = choose(run, "A1", "commander");
    expect(nextClearanceRankOf(run, "A1", "commander")).toBe(5);
  });

  test("two Agents never follow the same Specialization at once, whichever door they try", () => {
    let run = claim(RUN, "A1", "tactician", 2);
    const claimRefused = claimClearanceRank(funded(run, "A2"), "A2", "tactician", 3, NOW);
    expect(claimRefused.ok).toBe(false);
    if (!claimRefused.ok) expect(claimRefused.problems[0]?.code).toBe("specialization_held_by_other_agent");
    const chooseRefused = chooseSpecialization(run, "A2", "tactician", NOW);
    expect(chooseRefused.ok).toBe(false);
    if (!chooseRefused.ok) expect(chooseRefused.problems[0]?.code).toBe("specialization_held_by_other_agent");
  });
});

describe("rank 05 and the Life Model Decoy", () => {
  test("reaching rank 05 grants that Agent standard access, no card, for 1,000 XP", () => {
    const run = upTo(RUN, "A1", "commander", 4);
    const before = agentOf(run).generalAssets.length;
    const next = claim(run, "A1", "commander", 5);
    expect(lmdAccessOf(next, "A1")).toBe("standard");
    expect(clearanceStateOf(next).lmdByAgent).toEqual({ A1: "standard", A2: "none" });
    expect(agentOf(next).generalAssets).toHaveLength(before);
    expect(lastEvent(next).result).toBe(
      "Agent 1 claimed Commander rank 05 for 1,000 XP and gained Life Model Decoy access.",
    );
    expect(lastEvent(next).detail).toEqual({
      specialization: "commander",
      rank: 5,
      cost: 1000,
      card: null,
      masteryUnit: false,
    });
    expect(nextClearanceRankOf(next, "A1", "commander")).toBe(6);
  });

  test("reaching rank 05 through a second Specialization replaces standard access with Advanced", () => {
    let run = upTo(RUN, "A1", "commander", 5);
    expect(lmdAccessOf(run, "A1")).toBe("standard");
    run = choose(run, "A2", "infiltrator"); // Agent 2 takes a third column, leaving the Cavalry free
    run = upTo(run, "A1", "cavalry", 5);
    expect(lmdAccessOf(run, "A1")).toBe("advanced");
    expect(lastEvent(run).result).toBe(
      "Agent 1 claimed Cavalry rank 05 for 1,000 XP and gained Advanced Life Model Decoy access.",
    );
    // A third crossing is redundant once Advanced: rank 05 in a further column refuses as already claimed
    // for this Agent, writes nothing, and the column's gate counts as passed — progression continues at 06
    // without paying 1,000 XP for a crossing that would change no access.
    run = choose(run, "A2", "tactician");
    run = upTo(run, "A1", "infiltrator", 4);
    const eventsBefore = run.history.length;
    const third = claimClearanceRank(funded(run, "A1"), "A1", "infiltrator", 5, NOW);
    expect(third.ok).toBe(false);
    if (!third.ok) {
      expect(third.problems[0]?.code).toBe("rank_already_claimed");
      expect(third.problems[0]?.message).toBe("Agent 1 already holds Advanced Life Model Decoy access.");
    }
    expect(run.history).toHaveLength(eventsBefore);
    expect(nextClearanceRankOf(run, "A1", "infiltrator")).toBe(6);
    const sixth = claim(run, "A1", "infiltrator", 6);
    expect(agentOf(sixth).generalAssets.at(-1)).toEqual({
      cardId: cardId("27041"),
      cardTier: "S",
      source: "clearance",
    });
    expect(lmdAccessOf(sixth, "A1")).toBe("advanced");
  });

  test("rank 05 is crossed per Agent: the other Agent still crosses it in the same column, paying their own 1,000 XP", () => {
    let run = upTo(RUN, "A1", "commander", 5);
    run = choose(run, "A1", "infiltrator");
    run = choose(run, "A2", "commander");
    expect(nextClearanceRankOf(run, "A2", "commander")).toBe(5);
    run = claim(run, "A2", "commander", 5);
    expect(lmdAccessOf(run, "A2")).toBe("standard");
    expect(lmdAccessOf(run, "A1")).toBe("standard");
    const commanderClaims = clearanceStateOf(run).claims.filter(
      (entry) => entry.specialization === "commander" && entry.rank === 5,
    );
    expect(commanderClaims.map((entry) => entry.agent)).toEqual(["A1", "A2"]);
    // But a card rank in that column is still claimed only once between them.
    expect(nextClearanceRankOf(run, "A1", "commander")).toBe(6);
    run = choose(run, "A1", "tactician");
    run = choose(run, "A2", "cavalry");
    run = choose(run, "A1", "commander");
    const sixth = claim(run, "A1", "commander", 6);
    expect(agentOf(sixth).generalAssets.at(-1)).toEqual({
      cardId: cardId("21011"),
      cardTier: "A",
      source: "clearance",
    });
    expect(nextClearanceRankOf(sixth, "A2", "commander")).toBe(7);
  });

  test("an Agent who claimed 02–04 before switching away may still cross that column's 05 late, even after the other Agent claimed 05–10 there", () => {
    let run = upTo(RUN, "A1", "commander", 4); // Agent 1's own claims, then away to another column
    run = choose(run, "A1", "infiltrator");
    run = choose(run, "A2", "commander");
    for (let rank = 5; rank <= 10; rank += 1) {
      run = claim(run, "A2", "commander", rank as ClearanceRank);
    }
    expect(lmdAccessOf(run, "A2")).toBe("standard");
    expect(masteryUnitsFromClearanceOf(run, "A2")).toBe(2);

    run = choose(run, "A2", "tactician"); // the Commander column is free again
    run = choose(run, "A1", "commander");
    // Their own checkbox stands: the other Agent's 05–10 claims never closed Agent 1's crossing.
    expect(nextClearanceRankOf(run, "A1", "commander")).toBe(5);
    const before = agentOf(run).generalAssets.length;
    run = claim(run, "A1", "commander", 5);
    expect(lmdAccessOf(run, "A1")).toBe("standard");
    expect(agentOf(run).generalAssets).toHaveLength(before);
    expect(lastEvent(run).result).toBe(
      "Agent 1 claimed Commander rank 05 for 1,000 XP and gained Life Model Decoy access.",
    );
    // Every other rank of the column is spent between them now.
    expect(nextClearanceRankOf(run, "A1", "commander")).toBeNull();
  });
});

describe("Mastery Units at ranks 09 and 10", () => {
  test("grant capacity, not a card, at 10,000 XP each", () => {
    let run = upTo(RUN, "A1", "commander", 8);
    expect(masteryUnitsFromClearanceOf(run, "A1")).toBe(0);
    const before = agentOf(run).generalAssets.length;

    run = funded(run, "A1", 25000);
    const nine = claimClearanceRank(run, "A1", "commander", 9, NOW);
    if (!nine.ok) throw new Error(nine.problems[0]?.message);
    run = nine.run;
    expect(agentOf(run).xp).toBe(15000);
    expect(agentOf(run).generalAssets).toHaveLength(before);
    expect(masteryUnitsFromClearanceOf(run, "A1")).toBe(1);
    expect(clearanceStateOf(run).masteryUnitsByAgent).toEqual({ A1: 1, A2: 0 });
    expect(lastEvent(run).result).toBe("Agent 1 claimed Commander rank 09 (+1 Mastery Unit) for 10,000 XP.");
    expect(lastEvent(run).detail).toEqual({
      specialization: "commander",
      rank: 9,
      cost: 10000,
      card: null,
      masteryUnit: true,
    });

    const ten = claimClearanceRank(funded(run, "A1", 10000), "A1", "commander", 10, NOW);
    if (!ten.ok) throw new Error(ten.problems[0]?.message);
    expect(masteryUnitsFromClearanceOf(ten.run, "A1")).toBe(2);
    expect(nextClearanceRankOf(ten.run, "A1", "commander")).toBeNull();
    expect(clearanceTileOf(ten.run, "A1")).toEqual({ specialization: "commander", rank: 10 });
    // The other Agent earns their own units in their own column.
    expect(masteryUnitsFromClearanceOf(ten.run, "A2")).toBe(0);
  });
});

describe("a claimed Clearance card", () => {
  test("is an Inventory Asset like any other, but never a Supply copy: it cannot be sold back", () => {
    const run = claim(RUN, "A1", "commander", 2);
    const asset = agentOf(run).generalAssets[0]!;
    expect(sellPriceOf(asset)).toBeNull();
    const sold = sellAsset(run, "A1", asset, NOW);
    expect(sold.ok).toBe(false);
    if (!sold.ok) {
      expect(sold.problems[0]?.code).toBe("asset_not_sellable");
      expect(sold.problems[0]?.message).toContain("set-aside");
    }
    // It stays owned, and the Supply never gained the set-aside copy either.
    expect(agentOf(run).generalAssets).toHaveLength(1);
    expect(poolCopies(run.shared.assetPool)).toBe(poolCopies(RUN.shared.assetPool));
  });
});
