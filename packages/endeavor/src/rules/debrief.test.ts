import { describe, expect, it } from "vitest";
import { debriefOf, launchCheck, performDebrief, suitUp, tierCHeroesOf, type EndeavorRun } from "../index.js";

const ROSTER = tierCHeroesOf();
const NOW = "2026-12-09T10:00:00.000Z";
const CHOICE = { reality: 1, dz: 1, scenarioId: "breakout", modularSetIds: [], rewardModularSetIds: [] };

function baseRun(): EndeavorRun {
  const built = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 1234,
    now: NOW,
    id: "run-debrief",
    writeId: "write-debrief",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  return built.run;
}

const owing = (outcome: "win" | "loss"): EndeavorRun => ({
  ...baseRun(),
  debrief: { outcome, at: NOW },
});

describe("the debrief", () => {
  it("is nothing when the run owes no reset", () => {
    expect(debriefOf(baseRun())).toBeNull();
  });

  it("is obligatory after a win and optional after a loss", () => {
    expect(debriefOf(owing("win"))).toEqual({ outcome: "win", maySkip: false });
    expect(debriefOf(owing("loss"))).toEqual({ outcome: "loss", maySkip: true });
  });

  it("blocks the next launch until it is performed", () => {
    const refused = launchCheck(owing("win"), CHOICE);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("debrief_pending");
  });

  it("restocks the shop after a win and clears the obligation", () => {
    const run = owing("win");
    const performed = performDebrief(run, true);
    if (!performed.ok) throw new Error(performed.problems.map((problem) => problem.message).join(" "));
    expect(performed.run.debrief).toBeNull();
    expect(performed.run.shared.rolls.length).toBeGreaterThan(run.shared.rolls.length);
    expect(launchCheck(performed.run, CHOICE).ok).toBe(true);
  });

  it("refuses to skip a win's reset", () => {
    const refused = performDebrief(owing("win"), false);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("debrief_restock_required");
  });

  it("lets a loss keep the shop, and still clears the obligation", () => {
    const run = owing("loss");
    const performed = performDebrief(run, false);
    if (!performed.ok) throw new Error(performed.problems.map((problem) => problem.message).join(" "));
    expect(performed.run.debrief).toBeNull();
    expect(performed.run.shared.rolls).toEqual(run.shared.rolls);
    expect(performed.run.shared.shop).toEqual(run.shared.shop);
  });

  it("refuses when nothing is owed", () => {
    const refused = performDebrief(baseRun(), true);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("debrief_not_pending");
  });
});
