import { describe, expect, it } from "vitest";
import {
  TECH_DISPLAY,
  applyTech,
  chooseTech,
  deckOf,
  displayFor,
  settledTechOf,
  suitUp,
  techOfferFor,
  tierCHeroesOf,
  validateRunDeck,
  type EndeavorRun,
  type HeldTech,
} from "../index.js";

const ROSTER = tierCHeroesOf();
const NOW = "2026-12-09T10:00:00.000Z";

function baseRun(): EndeavorRun {
  const built = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 99,
    now: NOW,
    id: "run-tech",
    writeId: "write-tech",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  return built.run;
}

/** The run holding `cardId` for `agent`, with the deck rebuilt the way the commit does it. */
function holding(run: EndeavorRun, agent: "A1" | "A2", held: HeldTech | null): EndeavorRun {
  const agents = run.agents.map((current) => {
    if (current.id !== agent) return current;
    const next = { ...current, shieldTech: held };
    return { ...next, deck: deckOf(next, []) };
  }) as [(typeof run.agents)[0], (typeof run.agents)[1]];
  return { ...run, agents };
}

/** A run whose loss draft is ready for the Tech choice. */
function lossDraft(run: EndeavorRun): EndeavorRun {
  const attempt = {
    nodeId: "run-tech/R-01/DZ-1/1",
    reality: 1,
    dz: 1,
    attempt: 1,
    scenarioId: "breakout",
    difficulty: "standard" as const,
    modularSetIds: [],
    rewardModularSetIds: [],
    seed: 5,
    launchedAt: NOW,
  };
  const withAttempt = { ...run, activeAttempt: attempt };
  return {
    ...withAttempt,
    pendingSettlement: {
      nodeId: attempt.nodeId,
      attempt,
      outcome: "loss",
      reason: "mainSchemeCompleted",
      settledAt: NOW,
      xp: [],
      drops: [],
      tech: [techOfferFor(withAttempt, "A1"), techOfferFor(withAttempt, "A2")],
      unbandedMinions: [],
      influence: [],
      rolls: null,
    },
  };
}

describe("the Tech display", () => {
  it("offers all eight cards when nobody holds one, and a take", () => {
    const run = baseRun();
    expect(displayFor(run, "A1")).toHaveLength(8);
    const offer = techOfferFor(run, "A1");
    expect(offer.kind).toBe("take");
    expect(offer.decision).toEqual({ kind: "none" });
  });

  it("removes the other Agent's card from what this Agent may name", () => {
    const run = holding(baseRun(), "A2", { cardId: TECH_DISPLAY[0]!, enhanced: false });
    expect(displayFor(run, "A1").map(String)).not.toContain(String(TECH_DISPLAY[0]));
    expect(displayFor(run, "A1")).toHaveLength(7);
    // The holder may not name its own card either: it is kept, enhanced or swapped, never taken again.
    expect(displayFor(run, "A2").map(String)).not.toContain(String(TECH_DISPLAY[0]));
  });

  it("offers an upgrade with keep as the no-answer default once a card is held", () => {
    const run = holding(baseRun(), "A1", { cardId: TECH_DISPLAY[1]!, enhanced: false });
    const offer = techOfferFor(run, "A1");
    expect(offer.kind).toBe("upgrade");
    expect(offer.decision).toEqual({ kind: "keep" });
  });
});

describe("the Tech choice", () => {
  it("takes a card on a first loss and refuses a second take", () => {
    const run = lossDraft(baseRun());
    const taken = chooseTech(run, "A1", { kind: "take", cardId: TECH_DISPLAY[2]! });
    if (!taken.ok) throw new Error(taken.problems.map((problem) => problem.message).join(" "));
    const again = chooseTech(holding(taken.run, "A1", { cardId: TECH_DISPLAY[2]!, enhanced: false }), "A1", {
      kind: "take",
      cardId: TECH_DISPLAY[3]!,
    });
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.problems[0]?.code).toBe("tech_choice_invalid");
  });

  it("refuses a card outside the display or one the other Agent holds", () => {
    const run = lossDraft(holding(baseRun(), "A2", { cardId: TECH_DISPLAY[0]!, enhanced: false }));
    const outsider = chooseTech(run, "A1", { kind: "take", cardId: "01001" as never });
    expect(outsider.ok).toBe(false);
    if (!outsider.ok) expect(outsider.problems[0]?.code).toBe("tech_choice_invalid");
    const taken = chooseTech(run, "A1", { kind: "take", cardId: TECH_DISPLAY[0]! });
    expect(taken.ok).toBe(false);
  });

  it("refuses keep, enhance or swap when the Agent holds nothing", () => {
    const run = lossDraft(baseRun());
    for (const decision of [
      { kind: "keep" },
      { kind: "enhance" },
      { kind: "swap", cardId: TECH_DISPLAY[0]! },
    ] as const) {
      const refused = chooseTech(run, "A1", decision);
      expect(refused.ok).toBe(false);
    }
  });

  it("refuses a Tech answer on a win draft", () => {
    const run = lossDraft(baseRun());
    if (!run.pendingSettlement) throw new Error("unreachable");
    const win = { ...run, pendingSettlement: { ...run.pendingSettlement, outcome: "win" as const, tech: [] } };
    const refused = chooseTech(win, "A1", { kind: "take", cardId: TECH_DISPLAY[0]! });
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("tech_not_offered");
  });

  it("applies take, keep, enhance and swap to the held card", () => {
    const card = TECH_DISPLAY[0]!;
    const other = TECH_DISPLAY[1]!;
    expect(applyTech(null, { kind: "take", cardId: card })).toEqual({ cardId: card, enhanced: false });
    expect(applyTech({ cardId: card, enhanced: false }, { kind: "keep" })).toEqual({ cardId: card, enhanced: false });
    expect(applyTech({ cardId: card, enhanced: false }, { kind: "enhance" })).toEqual({
      cardId: card,
      enhanced: true,
    });
    expect(applyTech({ cardId: card, enhanced: true }, { kind: "swap", cardId: other })).toEqual({
      cardId: other,
      enhanced: false,
    });
  });

  it("refuses a commit where both Agents ended up naming one display card", () => {
    const run = lossDraft(baseRun());
    const one = chooseTech(run, "A1", { kind: "take", cardId: TECH_DISPLAY[0]! });
    if (!one.ok) throw new Error("A1's take was refused");
    const both = chooseTech(one.run, "A2", { kind: "take", cardId: TECH_DISPLAY[0]! });
    if (!both.ok) throw new Error("A2's take was refused");
    const settled = settledTechOf(both.run);
    expect(settled.ok).toBe(false);
    if (!settled.ok) expect(settled.problems[0]?.code).toBe("tech_choice_invalid");
  });

  it("settles two different cards", () => {
    const run = lossDraft(baseRun());
    const one = chooseTech(run, "A1", { kind: "take", cardId: TECH_DISPLAY[0]! });
    if (!one.ok) throw new Error("A1's take was refused");
    const both = chooseTech(one.run, "A2", { kind: "take", cardId: TECH_DISPLAY[1]! });
    if (!both.ok) throw new Error("A2's take was refused");
    const settled = settledTechOf(both.run);
    expect(settled.ok).toBe(true);
    if (!settled.ok) return;
    expect(settled.held).toEqual({
      A1: { cardId: TECH_DISPLAY[0], enhanced: false },
      A2: { cardId: TECH_DISPLAY[1], enhanced: false },
    });
  });
});

describe("a held Tech card in the deck", () => {
  it("is appended by deckOf and owned without being an Asset", () => {
    const run = holding(baseRun(), "A1", { cardId: TECH_DISPLAY[0]!, enhanced: false });
    const agent = run.agents[0];
    expect(agent.deck.cards.some((line) => String(line.cardId) === String(TECH_DISPLAY[0]))).toBe(true);
    expect(agent.deckAssets.some((asset) => String(asset.cardId) === String(TECH_DISPLAY[0]))).toBe(false);
    expect(agent.generalAssets.some((asset) => String(asset.cardId) === String(TECH_DISPLAY[0]))).toBe(false);
    expect(validateRunDeck(agent, []).ok).toBe(true);
  });

  it("is one card at most, even if storage somehow holds a duplicate line", () => {
    const run = holding(baseRun(), "A1", { cardId: TECH_DISPLAY[0]!, enhanced: false });
    const deck = deckOf(run.agents[0], []);
    expect(deck.cards.filter((line) => String(line.cardId) === String(TECH_DISPLAY[0]))).toHaveLength(1);
  });
});
