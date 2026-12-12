import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import { suitUp, type Candidate, type EndeavorRun, type RunEvent, type SettlementDetail } from "@mc/endeavor";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { heroPageModelOf, heroStateFor, type EndeavorHeroState } from "./page-model.js";

const NOW = "2026-12-09T10:00:00.000Z";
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

function withWin(run: EndeavorRun, dz: number): EndeavorRun {
  const detail = { outcome: "win", reality: 1, dz } as unknown as SettlementDetail;
  const event: RunEvent = {
    n: run.history.length + 1,
    at: NOW,
    kind: "settle",
    agent: "shared",
    result: "synthetic",
    detail,
  };
  return { ...run, history: [...run.history, event] };
}

const candidate = (identity: string, slot: 1 | 2 | 3 = 1): Candidate => ({
  identityCardId: cardId(identity),
  tier: "B",
  revealedBy: "A1",
  settlement: 1,
  source: { reality: 1, tier: "C", slot },
});

function state(run: EndeavorRun | null, over: Partial<EndeavorHeroState> = {}): EndeavorHeroState {
  return { ...heroStateFor(), run, loading: false, ...over };
}

describe("the H.E.R.O. page", () => {
  it("draws six Realities by four tiers, with the starting hero in R-01/Tier C", () => {
    const model = heroPageModelOf({ frame, state: state(aRun()), leases, glyph: null });
    // The picture leases only matter for art; the matrix itself is built from the record.
    expect(model.realities).toHaveLength(6);
    for (const reality of model.realities) expect(reality.cells).toHaveLength(4);
    const cell = model.realities[0]!.cells[0]!;
    expect(cell.tier).toBe("C");
    expect(cell.boxes).toEqual([false, false, false]);
    expect(cell.recruit).toBe("Black Widow");
    expect(cell.target).toBe("Next: Tier B");
    expect(model.progress).toContain("Tier C");
    expect(model.progress).toContain("win Drop Zones");
    expect(model.recruit).toBeNull();
  });

  it("does not promise a next cell the build cannot run", () => {
    const model = heroPageModelOf({ frame, state: state(aRun()), leases, glyph: null });
    const cell = (reality: number, tier: "C" | "B" | "A" | "S") =>
      model.realities[reality - 1]!.cells.find((candidate) => candidate.tier === tier)!;
    expect(cell(3, "S").target).toBe("Next: Tier C");
    expect(cell(4, "C").target).toBe("Next: Tier B");
    // Reality 04's Tier B completes into Tier A, which prints only Heroic rows.
    expect(cell(4, "B").target).toBe("Next cell not in this build");
    expect(cell(4, "S").target).toBe("Next cell not in this build");
    expect(cell(5, "C").target).toBe("Next cell not in this build");
  });

  it("shows the same marks to Agent 2 and its own starting hero", () => {
    const run = withWin(aRun(), 1);
    const model = heroPageModelOf({
      frame,
      state: state(run, { selectedAgent: "A2" }),
      leases,
      glyph: null,
    });
    expect(model.agents.map((tab) => [tab.agent, tab.selected])).toEqual([
      ["A1", false],
      ["A2", true],
    ]);
    expect(model.realities[0]!.cells[0]!.boxes).toEqual([true, false, false]);
    expect(model.realities[0]!.cells[0]!.recruit).toBe("Hulk");
  });

  it("offers the recruit of a candidate once the Tier-C cell is complete", () => {
    let run = withWin(withWin(withWin(aRun(), 1), 2), 3);
    run = { ...run, shared: { ...run.shared, candidates: [candidate("01001a"), candidate("16001a", 2)] } };
    const model = heroPageModelOf({ frame, state: state(run), leases, glyph: null });
    expect(model.progress).toContain("recruit a Tier B hero");
    expect(model.recruit).toEqual({ label: "Recruit a hero", enabled: true, reason: null });
    expect(model.candidates.map((hero) => hero.cardId)).toEqual(["01001a", "16001a"]);
    expect(model.candidates[0]!.revealedBy).toBe("Revealed by Agent 1");
    expect(model.realities[0]!.cells[0]!.boxes).toEqual([true, true, true]);
  });

  it("lists only the target tier's eligible candidates in the recruit dialog", () => {
    let run = withWin(withWin(withWin(aRun(), 1), 2), 3);
    run = {
      ...run,
      shared: {
        ...run.shared,
        candidates: [
          candidate("01001a"),
          { ...candidate("18001a"), tier: "A" as const },
          { ...candidate("08001a"), tier: "B" as const },
        ],
      },
    };
    const model = heroPageModelOf({
      frame,
      state: state(run, { recruitOpen: true }),
      leases,
      glyph: null,
    });
    // The starting hero (already in the document) and the Tier-A candidate are not eligible for R-01/Tier B.
    expect(model.dialog?.candidates.map((hero) => hero.cardId)).toEqual(["01001a"]);
  });

  it("says why a run is missing and why a cell cannot recruit yet", () => {
    const failed = heroPageModelOf({ frame, state: state(null, { failure: "missing" }), leases, glyph: null });
    expect(failed.failed?.message).toContain("could not be found");
    const empty = heroPageModelOf({
      frame,
      state: state(withWin(withWin(withWin(aRun(), 1), 2), 3)),
      leases,
      glyph: null,
    });
    expect(empty.recruit?.enabled).toBe(false);
    expect(empty.recruit?.reason).toContain("No eligible candidate");
  });
});
