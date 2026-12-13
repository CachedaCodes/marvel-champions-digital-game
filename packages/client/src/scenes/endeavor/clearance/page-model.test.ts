import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import {
  chooseSpecialization,
  claimClearanceRank,
  suitUp,
  type AgentId,
  type ClearanceRank,
  type EndeavorRun,
  type Specialization,
} from "@mc/endeavor";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { clearancePageModelOf, clearanceStateFor, type EndeavorClearanceState } from "./page-model.js";

const NOW = "2026-12-13T10:00:00.000Z";
const frame = campaignFrameOf({ width: 1440, height: 900 });
const leases = new PictureLeases();

function aRun(): EndeavorRun {
  const built = suitUp({
    agents: [
      { hero: cardId("08001a"), aspect: "aggression" },
      { hero: cardId("10001a"), aspect: "protection" },
    ],
    seed: 4242,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  return built.run;
}

const withXp = (run: EndeavorRun, id: AgentId, xp: number): EndeavorRun => ({
  ...run,
  agents: run.agents.map((agent) => (agent.id === id ? { ...agent, xp } : agent)) as [
    (typeof run.agents)[0],
    (typeof run.agents)[1],
  ],
});

function claim(run: EndeavorRun, agent: AgentId, specialization: Specialization, rank: ClearanceRank): EndeavorRun {
  const outcome = claimClearanceRank(withXp(run, agent, 30000), agent, specialization, rank, NOW);
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join(" "));
  return outcome.run;
}

function choose(run: EndeavorRun, agent: AgentId, specialization: Specialization): EndeavorRun {
  const outcome = chooseSpecialization(run, agent, specialization, NOW);
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join(" "));
  return outcome.run;
}

function upTo(run: EndeavorRun, agent: AgentId, specialization: Specialization, target: ClearanceRank): EndeavorRun {
  let next = run;
  for (let rank = 2; rank <= target; rank += 1) next = claim(next, agent, specialization, rank as ClearanceRank);
  return next;
}

function state(run: EndeavorRun | null, over: Partial<EndeavorClearanceState> = {}): EndeavorClearanceState {
  return { ...clearanceStateFor(), run, loading: false, ...over };
}

const modelOf = (s: EndeavorClearanceState) => clearancePageModelOf({ frame, state: s, leases, glyph: null });

const columnOf = (run: EndeavorRun, specialization: Specialization, over: Partial<EndeavorClearanceState> = {}) =>
  modelOf(state(run, over)).columns.find((column) => column.specialization === specialization)!;

describe("the Clearance page", () => {
  it("draws the four printed columns at ten ranks, with the next rank's Claim dimmed by the Agent's XP", () => {
    const model = modelOf(state(aRun()));
    expect(model.columns.map((column) => column.specialization)).toEqual([
      "commander",
      "cavalry",
      "infiltrator",
      "tactician",
    ]);
    for (const column of model.columns) expect(column.ranks).toHaveLength(10);
    expect(model.standing).toBe("Agent 1 has not chosen a Specialization yet.");
    expect(model.lmd).toBe("Agent 1 has no Life Model Decoy access.");

    const commander = columnOf(aRun(), "commander");
    expect(commander.title).toBe("Commander");
    expect(commander.subtitle).toBe("Leadership column");
    expect(commander.ranks[0]).toMatchObject({ rankLabel: "Rank 01", costLabel: "Start", rewardLabel: "Start" });
    expect(commander.ranks[1]).toMatchObject({
      rankLabel: "Rank 02",
      costLabel: "250 XP",
      rewardLabel: "Get Ready",
      cardId: "01069",
      status: null,
      claim: {
        label: "Claim rank 02 · 250 XP",
        enabled: false,
        reason: "Agent 1 has 0 XP; claiming Commander rank 02 costs 250.",
      },
    });
    expect(commander.ranks[4]?.rewardLabel).toBe("Life Model Decoy access");
    expect(commander.ranks[8]).toMatchObject({ costLabel: "10,000 XP", rewardLabel: "+1 Mastery Unit", cardId: null });
    // Following a column is free: the Follow is there and pressable even with no XP.
    expect(commander.follow).toEqual({ label: "Follow Commander", enabled: true, reason: null });
  });

  it("shows a claimed rank as claimed, moves the Claim down the column, and words the standing", () => {
    const run = claim(aRun(), "A1", "commander", 2);
    const commander = columnOf(run, "commander");
    expect(commander.current).toBe(true);
    expect(commander.status).toBe("Following this specialization");
    expect(commander.follow).toBeNull();
    expect(commander.ranks[1]?.status).toBe("Claimed by Agent 1");
    expect(commander.ranks[1]?.claim).toBeNull();
    expect(commander.ranks[2]?.claim).toMatchObject({ label: "Claim rank 03 · 500 XP", enabled: true, reason: null });
    expect(modelOf(state(run)).standing).toBe("Agent 1 follows the Commander specialization, highest rank claimed 02.");
  });

  it("shows a column the other Agent follows as held, with its Claim refused in the package's words", () => {
    const run = choose(aRun(), "A2", "cavalry");
    const cavalry = columnOf(run, "cavalry");
    expect(cavalry.status).toBe("Agent 2 follows this specialization");
    expect(cavalry.follow).toBeNull();
    expect(cavalry.ranks[1]?.claim?.enabled).toBe(false);
    expect(cavalry.ranks[1]?.claim?.reason).toBe(
      "Agent 2 already follows the Cavalry specialization: the two Agents follow different Specializations.",
    );
  });

  it("words Advanced LMD access after rank 05 is crossed in a second column", () => {
    let run = upTo(aRun(), "A1", "commander", 5);
    run = upTo(run, "A1", "cavalry", 5);
    const model = modelOf(state(run));
    expect(model.lmd).toBe("Agent 1 has Advanced Life Model Decoy access.");
    expect(columnOf(run, "commander").ranks[4]?.status).toBe("Agent 1 crossed here");
    expect(columnOf(run, "cavalry").ranks[4]?.status).toBe("Agent 1 crossed here");
  });

  it("asks before claiming, in the Agent's, the rank's and the grant's own words", () => {
    const run = withXp(aRun(), "A1", 5000);
    const model = modelOf(state(run, { claiming: { specialization: "commander", rank: 2 } }));
    expect(model.dialog).toEqual({
      heading: "Claim this rank?",
      body: "Agent 1 spends 250 XP to claim Commander rank 02: Get Ready.",
      keepLabel: "Keep",
      confirmLabel: "Claim it",
    });
    // A question the run no longer allows simply stops being asked.
    expect(modelOf(state(aRun(), { claiming: { specialization: "commander", rank: 2 } })).dialog).toBeNull();
  });

  it("says why a run is missing", () => {
    const failed = modelOf(state(null, { failure: "missing" }));
    expect(failed.failed?.message).toContain("could not be found");
    expect(failed.columns).toEqual([]);
  });
});
