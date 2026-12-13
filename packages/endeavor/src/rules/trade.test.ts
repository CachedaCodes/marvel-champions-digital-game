import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  deployedAgentOf,
  equipAsset,
  learnAspect,
  learnedAspectsOf,
  playableHeroesOf,
  poolCopies,
  suitUp,
  swapAspects,
  swapAspectsCheck,
  tradeAsset,
  tradeAssetCheck,
  tradeXp,
  tradeXpCheck,
  validateRunDeck,
  type AgentId,
  type EndeavorAgent,
  type EndeavorRun,
  type OwnedAsset,
  type StartingAspect,
} from "../index.js";

/**
 * Trade and Swap Aspects (ticket 24; printed p. 10): Inventory Assets and XP move between the Agents freely, one confirmed
 * movement at a time, and learned Aspects swap whole — refused before confirming when either Agent's current deck would
 * become illegal. Trades are movements, not grants, so the Supply and the roll log stand still.
 */
const NOW = "2026-12-13T12:00:00.000Z";

function runWithHero(hero: string, aspect: StartingAspect, otherHero: string): EndeavorRun {
  const result = suitUp({
    agents: [
      { hero: cardId(hero), aspect },
      { hero: cardId(otherHero), aspect: aspect === "aggression" ? "protection" : "aggression" },
    ],
    seed: 7,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(`Suit-Up failed: ${result.problems.join("; ")}`);
  return result.run;
}

/** Black Widow (Aggression) and Hulk (Protection). */
const RUN = runWithHero("08001a", "aggression", "10001a");

const agentOf = (run: EndeavorRun, id: AgentId = "A1"): EndeavorAgent => {
  const agent = run.agents.find((candidate) => candidate.id === id);
  if (!agent) throw new Error(`unreachable: ${id} is not seated`);
  return agent;
};

const withAgent = (run: EndeavorRun, id: AgentId, agent: EndeavorAgent): EndeavorRun => ({
  ...run,
  agents: run.agents.map((current) => (current.id === id ? agent : current)) as [EndeavorAgent, EndeavorAgent],
});

const withUnlocked = (run: EndeavorRun, id: AgentId, unlockedAspects: readonly string[]): EndeavorRun =>
  withAgent(run, id, { ...agentOf(run, id), unlockedAspects });

/** One General Asset of A1's (ticket 24's givable kind): Med Team out of the Supply. */
const MED_TEAM = ASSET_POOL_ENTRIES.find((entry) => entry.printedName === "Med Team")!;
const MED_TEAM_ASSET: OwnedAsset = { cardId: MED_TEAM.cardId, cardTier: MED_TEAM.cardTier, source: "pool" };

const LEADERSHIP = ASSET_POOL_ENTRIES.find(
  (entry) => entry.aspect === "leadership" && entry.cardTier === "B" && entry.quantity > 0,
)!;
const LEADERSHIP_ASSET: OwnedAsset = { cardId: LEADERSHIP.cardId, cardTier: "B", source: "pool" };

/** A1 holding Med Team in General Assets and 1,000 XP; A2 holding 200 XP. */
function funded(): EndeavorRun {
  let run = withAgent(RUN, "A1", { ...agentOf(RUN, "A1"), xp: 1000, generalAssets: [MED_TEAM_ASSET] });
  run = withAgent(run, "A2", { ...agentOf(run, "A2"), xp: 200 });
  return run;
}

const tradedAsset = (run: EndeavorRun, from: AgentId, to: AgentId, asset: OwnedAsset): EndeavorRun => {
  const outcome = tradeAsset(run, from, to, asset, NOW);
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join("; "));
  return outcome.run;
};

const tradedXp = (run: EndeavorRun, from: AgentId, to: AgentId, amount: number): EndeavorRun => {
  const outcome = tradeXp(run, from, to, amount, NOW);
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join("; "));
  return outcome.run;
};

const swapped = (run: EndeavorRun): EndeavorRun => {
  const outcome = swapAspects(run, NOW);
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join("; "));
  return outcome.run;
};

const busy = (run: EndeavorRun): EndeavorRun => ({
  ...run,
  activeAttempt: {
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
  },
});

describe("learned Aspects", () => {
  test("are the unlocked Aspects beyond Basic and the Agent's starting Aspect", () => {
    const agent = {
      ...agentOf(RUN),
      startingAspect: "aggression" as const,
      unlockedAspects: ["basic", "aggression", "justice", "leadership"],
    };
    expect(learnedAspectsOf(agent)).toEqual(["justice", "leadership"]);
    expect(learnedAspectsOf({ ...agent, unlockedAspects: ["basic", "aggression"] })).toEqual([]);
  });
});

describe("trading an Asset", () => {
  test("moves one General Asset to the other Agent, decks and Supply untouched, in one recorded movement", () => {
    const run = funded();
    const before = poolCopies(run.shared.assetPool);
    const next = tradedAsset(run, "A1", "A2", MED_TEAM_ASSET);

    expect(agentOf(next).generalAssets).toEqual([]);
    expect(agentOf(next, "A2").generalAssets).toEqual([MED_TEAM_ASSET]);
    // A movement, not a grant: no bucket loses a copy, no die is drawn, neither deck changes.
    expect(poolCopies(next.shared.assetPool)).toBe(before);
    expect(next.shared.rolls).toEqual(run.shared.rolls);
    expect(agentOf(next).deckAssets).toEqual(agentOf(run).deckAssets);
    expect(agentOf(next, "A2").deckAssets).toEqual(agentOf(run, "A2").deckAssets);
    expect(agentOf(next).deck).toEqual(agentOf(run).deck);
    expect(agentOf(next).xp).toBe(1000);
    expect(agentOf(next, "A2").xp).toBe(200);

    const event = next.history[next.history.length - 1]!;
    expect(event.kind).toBe("trade-asset");
    expect(event.agent).toBe("A1");
    expect(event.result).toBe("Agent 1 traded Med Team to Agent 2.");
    expect(event.detail).toEqual({
      from: "A1",
      to: "A2",
      cardId: MED_TEAM_ASSET.cardId,
      cardTier: "S",
      source: "pool",
    });
    // The run that was read is never written into.
    expect(agentOf(run).generalAssets).toEqual([MED_TEAM_ASSET]);
    expect(agentOf(run, "A2").generalAssets).toEqual([]);
  });

  test("is a gift when nothing comes back, in either direction", () => {
    // A1 → A2: A1 holds the copy, A2 holds nothing (funded()'s A2 starts with no General Assets).
    const forward = tradedAsset(funded(), "A1", "A2", MED_TEAM_ASSET);
    expect(agentOf(forward).generalAssets).toEqual([]);
    expect(agentOf(forward, "A2").generalAssets).toEqual([MED_TEAM_ASSET]);
    expect(agentOf(forward).xp).toBe(1000);
    expect(agentOf(forward, "A2").xp).toBe(200);

    // A2 → A1: the mirror fixture, A2 holding the only copy and A1 holding none.
    let backwards = withAgent(RUN, "A1", { ...agentOf(RUN, "A1"), xp: 1000, generalAssets: [] });
    backwards = withAgent(backwards, "A2", { ...agentOf(backwards, "A2"), xp: 200, generalAssets: [MED_TEAM_ASSET] });
    const next = tradedAsset(backwards, "A2", "A1", MED_TEAM_ASSET);
    expect(agentOf(next, "A2").generalAssets).toEqual([]);
    expect(agentOf(next).generalAssets).toEqual([MED_TEAM_ASSET]);
    expect(agentOf(next).xp).toBe(1000);
    expect(agentOf(next, "A2").xp).toBe(200);
  });

  test("refuses a decked Asset: it moves only after being unequipped", () => {
    const run = funded();
    const decked = agentOf(run).deckAssets[0]!;
    const check = tradeAssetCheck(run, "A1", "A2", decked);
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.problems[0]?.code).toBe("asset_in_deck");
      expect(check.problems[0]?.message).toContain("Unequip it on the deck screen before trading it");
    }
    const outcome = tradeAsset(run, "A1", "A2", decked, NOW);
    expect(outcome.ok).toBe(false);
    expect(agentOf(run).deckAssets).toContainEqual(decked);
    expect(agentOf(run, "A2").generalAssets).toEqual([]);
    expect(run.history).toEqual(RUN.history);
  });

  test("refuses an Asset that is not in the giver's General Assets", () => {
    const run = funded();
    // Med Team is A1's; A2 cannot give it.
    const check = tradeAssetCheck(run, "A2", "A1", MED_TEAM_ASSET);
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.problems[0]?.code).toBe("asset_not_in_general_assets");
  });

  test("refuses to trade with the same Agent, and while an Encounter is in progress", () => {
    const run = funded();
    const same = tradeAssetCheck(run, "A1", "A1", MED_TEAM_ASSET);
    expect(same.ok).toBe(false);
    if (!same.ok) expect(same.problems[0]?.code).toBe("same_agent");

    const during = tradeAssetCheck(busy(run), "A1", "A2", MED_TEAM_ASSET);
    expect(during.ok).toBe(false);
    if (!during.ok) expect(during.problems[0]?.code).toBe("attempt_in_progress");
  });
});

describe("trading XP", () => {
  test("moves a chosen amount within the giver's balance, in one recorded movement", () => {
    const run = funded();
    const next = tradedXp(run, "A1", "A2", 300);

    expect(agentOf(next).xp).toBe(700);
    expect(agentOf(next, "A2").xp).toBe(500);
    expect(agentOf(next).generalAssets).toEqual([MED_TEAM_ASSET]);
    expect(agentOf(next).deck).toEqual(agentOf(run).deck);
    expect(next.shared.rolls).toEqual(run.shared.rolls);

    const event = next.history[next.history.length - 1]!;
    expect(event.kind).toBe("trade-xp");
    expect(event.agent).toBe("A1");
    expect(event.result).toBe("Agent 1 traded 300 XP to Agent 2.");
    expect(event.detail).toEqual({ from: "A1", to: "A2", amount: 300 });
  });

  test("moves the giver's whole balance without going negative", () => {
    const next = tradedXp(funded(), "A1", "A2", 1000);
    expect(agentOf(next).xp).toBe(0);
    expect(agentOf(next, "A2").xp).toBe(1200);
  });

  test("refuses a non-positive or fractional amount", () => {
    const run = funded();
    for (const amount of [0, -50, 1.5, Number.NaN]) {
      const check = tradeXpCheck(run, "A1", "A2", amount);
      expect(check.ok).toBe(false);
      if (!check.ok) {
        expect(check.problems[0]?.code).toBe("invalid_amount");
        expect(check.problems[0]?.message).toBe("The XP amount must be a whole, positive number.");
      }
    }
    expect(tradeXp(run, "A1", "A2", 0, NOW).ok).toBe(false);
    expect(agentOf(run).xp).toBe(1000);
  });

  test("refuses more XP than the giver holds, saying the balance", () => {
    const check = tradeXpCheck(funded(), "A1", "A2", 1001);
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.problems[0]?.code).toBe("not_enough_xp");
      expect(check.problems[0]?.message).toBe("Agent 1 has 1000 XP; it cannot trade 1001 XP.");
    }
  });

  test("refuses the same Agent and an Encounter in progress", () => {
    const run = funded();
    const same = tradeXpCheck(run, "A2", "A2", 100);
    expect(same.ok).toBe(false);
    if (!same.ok) expect(same.problems[0]?.code).toBe("same_agent");

    const during = tradeXpCheck(busy(run), "A1", "A2", 100);
    expect(during.ok).toBe(false);
    if (!during.ok) expect(during.problems[0]?.code).toBe("attempt_in_progress");
  });
});

describe("swapping learned Aspects", () => {
  test("exchanges the learned Aspects only: Basic and each starting Aspect never move", () => {
    let run = withUnlocked(RUN, "A1", ["basic", "aggression", "justice"]);
    run = withUnlocked(run, "A2", ["basic", "protection", "leadership"]);
    const before = poolCopies(run.shared.assetPool);
    const next = swapped(run);

    expect(agentOf(next).unlockedAspects).toEqual(["basic", "aggression", "leadership"]);
    expect(agentOf(next, "A2").unlockedAspects).toEqual(["basic", "protection", "justice"]);
    expect(agentOf(next).startingAspect).toBe("aggression");
    expect(agentOf(next, "A2").startingAspect).toBe("protection");
    // Only the unlock lists move: decks, Assets, XP, Supply and dice stand still.
    expect(agentOf(next).deck).toEqual(agentOf(run).deck);
    expect(agentOf(next, "A2").deck).toEqual(agentOf(run, "A2").deck);
    expect(agentOf(next).xp).toBe(agentOf(run).xp);
    expect(poolCopies(next.shared.assetPool)).toBe(before);
    expect(next.shared.rolls).toEqual(run.shared.rolls);

    const event = next.history[next.history.length - 1]!;
    expect(event.kind).toBe("swap-aspects");
    expect(event.agent).toBe("shared");
    expect(event.result).toBe(
      "Agent 1 and Agent 2 swapped their learned Aspects (Agent 1 ends with Leadership learned; Agent 2 ends with Justice learned).",
    );
    expect(event.detail).toEqual({ learned: { A1: ["justice"], A2: ["leadership"] } });
  });

  test("a one-sided swap moves the learned Aspect across and leaves the giver with only its starting Aspect", () => {
    let run = withUnlocked(RUN, "A1", ["basic", "aggression", "justice"]);
    run = withUnlocked(run, "A2", ["basic", "protection"]);
    const next = swapped(run);
    expect(agentOf(next).unlockedAspects).toEqual(["basic", "aggression"]);
    expect(agentOf(next, "A2").unlockedAspects).toEqual(["basic", "protection", "justice"]);
    expect(next.history[next.history.length - 1]?.result).toBe(
      "Agent 1 and Agent 2 swapped their learned Aspects (Agent 1 ends with no learned Aspects; Agent 2 ends with Justice learned).",
    );
  });

  test("refuses when there is nothing to swap: neither learned, or both learned the same", () => {
    const neither = swapAspectsCheck(RUN);
    expect(neither.ok).toBe(false);
    if (!neither.ok) {
      expect(neither.problems[0]?.code).toBe("nothing_to_swap");
      expect(neither.problems[0]?.message).toBe("Neither Agent has a learned Aspect to swap.");
    }

    let same = withUnlocked(RUN, "A1", ["basic", "aggression", "justice"]);
    same = withUnlocked(same, "A2", ["basic", "protection", "justice"]);
    const identical = swapAspects(same, NOW);
    expect(identical.ok).toBe(false);
    if (!identical.ok) {
      expect(identical.problems[0]?.code).toBe("nothing_to_swap");
      expect(identical.problems[0]?.message).toBe(
        "Both Agents have the same learned Aspects, so there is nothing to swap.",
      );
    }
  });

  test("refuses before confirming when the second Agent's deck would lose its learned Aspect", () => {
    // A2 learns Leadership and decks a Leadership Asset; A1 has learned Justice but decks no Justice card.
    // A swap is legal for A1 and would strand A2's deck — so the swap as a whole is refused.
    let run = withAgent(RUN, "A2", { ...agentOf(RUN, "A2"), xp: 5000, generalAssets: [LEADERSHIP_ASSET] });
    run = withUnlocked(run, "A1", ["basic", "aggression", "justice"]);
    const learnedRun = learnAspect(run, "A2", "leadership", NOW);
    if (!learnedRun.ok) throw new Error(learnedRun.problems.map((problem) => problem.message).join("; "));
    const equipped = equipAsset(learnedRun.run, "A2", LEADERSHIP_ASSET, NOW);
    if (!equipped.ok) throw new Error(equipped.problems.map((problem) => problem.message).join("; "));
    const ready = equipped.run;
    expect(validateRunDeck(agentOf(ready, "A2"), []).ok).toBe(true);

    const check = swapAspectsCheck(ready);
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.problems).toHaveLength(1);
      expect(check.problems[0]?.code).toBe("deck_illegal");
      expect(check.problems[0]?.message).toContain("Agent 2:");
      expect(check.problems[0]?.message).toContain("not Basic, not an unlocked Aspect");
    }
    // Refused before confirming: no swap, no event, both unlock lists as they were.
    const outcome = swapAspects(ready, NOW);
    expect(outcome.ok).toBe(false);
    expect(agentOf(ready).unlockedAspects).toEqual(["basic", "aggression", "justice"]);
    expect(agentOf(ready, "A2").unlockedAspects).toContain("leadership");
    expect(ready.history).toEqual(equipped.run.history);
  });

  test("refuses when a recruited hero's deck would strand, even though the stored hero's would not", () => {
    // Beast is a Leadership X-MEN ally. Cyclops (A2's stored identity here) may include X-MEN allies of any Aspect, so
    // his deck stays legal after losing Leadership; Hulk — the hero A2's document holds — has no such allowance, and
    // the same deck strands under him at the next launch. The swap must therefore refuse.
    const beast: OwnedAsset = { cardId: cardId("33011"), cardTier: "B", source: "pool" };
    let run = withAgent(RUN, "A2", { ...agentOf(RUN, "A2"), xp: 5000, generalAssets: [beast, MED_TEAM_ASSET] });
    run = withAgent(run, "A2", deployedAgentOf(agentOf(run, "A2"), cardId("33001a"), []));
    run = withUnlocked(run, "A1", ["basic", "aggression", "justice"]);
    expect(playableHeroesOf(run, "A2", 1)).toEqual([cardId("10001a")]);

    const learnedRun = learnAspect(run, "A2", "leadership", NOW);
    if (!learnedRun.ok) throw new Error(learnedRun.problems.map((problem) => problem.message).join("; "));
    const withBeast = equipAsset(learnedRun.run, "A2", beast, NOW);
    if (!withBeast.ok) throw new Error(withBeast.problems.map((problem) => problem.message).join("; "));
    const equipped = equipAsset(withBeast.run, "A2", MED_TEAM_ASSET, NOW);
    if (!equipped.ok) throw new Error(equipped.problems.map((problem) => problem.message).join("; "));
    const ready = equipped.run;

    // The premise, hero by hero under the post-swap unlocks (A2 would hold Justice from A1): Cyclops passes, Hulk fails.
    const postSwapA2 = { ...agentOf(ready, "A2"), unlockedAspects: ["basic", "protection", "justice"] };
    expect(validateRunDeck(deployedAgentOf(postSwapA2, cardId("33001a"), []), []).ok).toBe(true);
    expect(validateRunDeck(deployedAgentOf(postSwapA2, cardId("10001a"), []), []).ok).toBe(false);

    const check = swapAspectsCheck(ready);
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.problems).toHaveLength(1);
      expect(check.problems[0]?.code).toBe("deck_illegal");
      expect(check.problems[0]?.message).toContain("Agent 2:");
      expect(check.problems[0]?.message).toContain("Beast");
      expect(check.problems[0]?.message).toContain("not Basic, not an unlocked Aspect");
    }
    expect(swapAspects(ready, NOW).ok).toBe(false);
    expect(agentOf(ready, "A2").unlockedAspects).toContain("leadership");
  });

  test("refuses while an Encounter is in progress", () => {
    let run = withUnlocked(RUN, "A1", ["basic", "aggression", "justice"]);
    run = withUnlocked(run, "A2", ["basic", "protection", "leadership"]);
    const check = swapAspectsCheck(busy(run));
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.problems[0]?.code).toBe("attempt_in_progress");
  });
});
