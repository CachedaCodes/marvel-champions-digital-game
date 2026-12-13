import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  ENCOUNTER_GROUPS,
  POOL_ASPECTS,
  achievementPaymentsOf,
  achievementProgressOf,
  bucketKeyOf,
  buyOffer,
  buyResearchBundle,
  claimClearanceRank,
  completedAchievementsOf,
  decorationsOf,
  dropZoneOf,
  learnAspect,
  masteryUnitsFromAchievementsOf,
  queuedAchievementDropsOf,
  recruitHero,
  suitUp,
  withAchievementPayments,
  type Candidate,
  type EndeavorAgent,
  type EndeavorRun,
  type PoolEntry,
  type RealityNumber,
  type RunEvent,
  type SettlementDetail,
} from "../index.js";

/**
 * Achievements derived from the record (ticket 21, seam 1): progress replayed from standing wins and post-Suit-Up
 * grants, payments recorded once at their completing cause, the Loot Drop queue derived FIFO, Decorations and
 * Mastery Units recorded on the payments that earn them, and undo unpaying only what its settlement paid.
 */
const NOW = "2026-12-13T10:00:00.000Z";

function baseRun(seed = 4242): EndeavorRun {
  const built = suitUp({
    agents: [
      { hero: cardId("08001a"), aspect: "aggression" },
      { hero: cardId("10001a"), aspect: "protection" },
    ],
    seed,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  return built.run;
}

const withXp = (run: EndeavorRun, agentId: "A1" | "A2", xp: number): EndeavorRun => ({
  ...run,
  agents: run.agents.map((agent) => (agent.id === agentId ? { ...agent, xp } : agent)) as [
    EndeavorAgent,
    EndeavorAgent,
  ],
});

const pushEvent = (run: EndeavorRun, event: Omit<RunEvent, "n">): EndeavorRun => ({
  ...run,
  history: [...run.history, { n: run.history.length + 1, ...event }],
});

/** A fabricated standing victory carrying exactly what the achievement replay reads. */
function fabricatedWin(
  run: EndeavorRun,
  reality: RealityNumber,
  dz: number,
  scenarioId: string,
  modularSetIds: readonly string[] = [],
  cards: SettlementDetail["cards"] = { A1: [], A2: [] },
  extras: Partial<SettlementDetail> = {},
): EndeavorRun {
  const detail: SettlementDetail = {
    nodeId: `fabricated-${run.history.length + 1}`,
    reality,
    dz,
    attempt: 1,
    scenarioId,
    difficulty: dropZoneOf(reality, dz)?.difficulty ?? "standard",
    seed: 1,
    outcome: "win",
    xp: { A1: 0, A2: 0 },
    cards,
    shawarma: 0,
    rolls: null,
    techBefore: { A1: null, A2: null },
    techAfter: { A1: null, A2: null },
    lossStreakBefore: { A1: 0, A2: 0 },
    modularSetIds,
    ...extras,
  };
  return pushEvent(run, { at: NOW, kind: "settle", agent: "shared", result: "fabricated", detail });
}

const fabricatedPurchase = (run: EndeavorRun, agent: "A1" | "A2", entry: PoolEntry): EndeavorRun =>
  pushEvent(run, {
    at: NOW,
    kind: "purchase",
    agent,
    result: "fabricated purchase",
    detail: { bucket: bucketKeyOf(entry), cost: 0 },
  });

/** Buys one named pool entry through a real Tier-B shop space (the fallback the shop itself would print). */
function buyEntry(run: EndeavorRun, agent: "A1" | "A2", entry: PoolEntry): EndeavorRun {
  const offered: EndeavorRun = {
    ...run,
    shared: {
      ...run.shared,
      shop: {
        spaces: {
          ...run.shared.shop.spaces,
          B: { tier: "B", state: "offered", aspect: entry.aspect, cardId: entry.cardId, cardTier: entry.cardTier },
        },
      },
    },
  };
  const outcome = buyOffer(offered, { agent, tier: "B", at: NOW });
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join(" "));
  return outcome.run;
}

// Adrenaline Rush (Basic B, three copies): both Agents can buy from the same bucket in one test.
const BASIC_FIRST = ASSET_POOL_ENTRIES.find((entry) => String(entry.cardId) === "14022")!;
const BASIC_S = ASSET_POOL_ENTRIES.find(
  (entry) => entry.aspect === "basic" && entry.cardTier === "S" && entry.quantity > 0,
)!;

const completedIdsOf = (run: EndeavorRun): readonly string[] =>
  completedAchievementsOf(run).flatMap((entry) => entry.agents.map(() => entry.lineId));

describe("derived progress", () => {
  it("reads a fresh run as nothing won, granted or firsted — starter packages never count", () => {
    const run = baseRun();
    const progress = achievementProgressOf(run);
    expect(progress.encounterWins.every((tally) => tally.wins === 0 && tally.scenarios.length === 0)).toBe(true);
    expect(progress.modularSetsWon).toEqual([]);
    expect(progress.collectedByAspect).toEqual({
      basic: [],
      protection: [],
      leadership: [],
      aggression: [],
      justice: [],
    });
    expect(progress.firstsByAgent).toEqual({
      A1: { purchase: false, sTierPurchase: false, researchAndDevelopment: false, recruit: false, learnAspect: false },
      A2: { purchase: false, sTierPurchase: false, researchAndDevelopment: false, recruit: false, learnAspect: false },
    });
    expect(progress.completedRealities).toEqual([]);
    expect(completedAchievementsOf(run)).toEqual([]);
    expect(achievementPaymentsOf(run)).toEqual([]);
    expect(queuedAchievementDropsOf(run)).toEqual([]);
    expect(masteryUnitsFromAchievementsOf(run, "A1")).toBe(0);
  });

  it("counts Any wins with repeats, by band and DZ group", () => {
    let run = fabricatedWin(baseRun(), 1, 1, "rhino");
    run = fabricatedWin(run, 1, 1, "rhino"); // a repeat: farming counts (printed p. 8)
    run = fabricatedWin(run, 1, 2, "sandman");
    run = fabricatedWin(run, 1, 2, "sandman");

    const progress = achievementProgressOf(run);
    expect(progress.encounterWins.find((tally) => tally.band === "standard" && tally.group === 1)).toEqual({
      band: "standard",
      group: 1,
      wins: 2,
      scenarios: ["rhino"],
    });
    expect(progress.encounterWins.find((tally) => tally.band === "standard" && tally.group === 2)?.wins).toBe(2);
    // Any 2 DZ-1 is complete; Any 3 DZ-2 is not yet.
    expect(completedIdsOf(run)).toContain("standard-any-2-dz-1");
    expect(completedIdsOf(run)).not.toContain("standard-any-3-dz-2");
  });

  it("joins Standard II rows across the chart equivalence for All lines", () => {
    let run = baseRun();
    run = fabricatedWin(run, 1, 6, "risky-business"); // Reality 01 DZ-6, Standard II group 1
    run = fabricatedWin(run, 2, 1, "rhino"); // Reality 02 DZ-1, the same band and group
    expect(completedIdsOf(run)).not.toContain("standard-ii-all-dz-6-1");
    run = fabricatedWin(run, 1, 6, "breakout");

    const progress = achievementProgressOf(run);
    expect(progress.encounterWins.find((tally) => tally.band === "standard-ii" && tally.group === 1)).toEqual({
      band: "standard-ii",
      group: 1,
      wins: 3,
      scenarios: ["risky-business", "rhino", "breakout"],
    });
    expect(completedAchievementsOf(run)).toContainEqual({
      lineId: "standard-ii-all-dz-6-1",
      block: "encounters-standard",
      agents: ["A1", "A2"],
    });
    // A Standard-band win in the same group does not leak into the Standard II tally.
    const mixed = fabricatedWin(run, 1, 1, "rhino");
    expect(
      achievementProgressOf(mixed).encounterWins.find((tally) => tally.band === "standard-ii" && tally.group === 1)
        ?.wins,
    ).toBe(3);
  });

  it("joins Expert across Reality 02's top rows and Reality 03's first rows, and caps Expert II at the implemented rows", () => {
    let run = fabricatedWin(baseRun(), 2, 6, "risky-business");
    run = fabricatedWin(run, 3, 1, "rhino");
    const progress = achievementProgressOf(run);
    expect(progress.encounterWins.find((tally) => tally.band === "expert" && tally.group === 1)).toEqual({
      band: "expert",
      group: 1,
      wins: 2,
      scenarios: ["risky-business", "rhino"],
    });
    expect(completedIdsOf(run)).toContain("expert-any-2-dz-1");

    // Expert II is Reality 03 DZ-6..10 and Reality 04 DZ-1..5; a Heroic row win counts for no band.
    let capped = fabricatedWin(baseRun(), 3, 6, "risky-business");
    capped = fabricatedWin(capped, 4, 1, "rhino");
    capped = fabricatedWin(capped, 4, 6, "breakout"); // Heroic I in this build: never an Expert II win
    expect(
      achievementProgressOf(capped).encounterWins.find((tally) => tally.band === "expert-ii" && tally.group === 1),
    ).toEqual({
      band: "expert-ii",
      group: 1,
      wins: 2,
      scenarios: ["risky-business", "rhino"],
    });
    expect(completedIdsOf(capped)).not.toContain("expert-ii-all-dz-6-1");
  });

  it("completes a modular tier when every set of it was won with in play — and only then", () => {
    const M1 = [
      "bomb_scare",
      "brothers_grimm",
      "city_in_chaos",
      "down_to_earth",
      "goblin_gimmicks",
      "power_stone",
      "streets_of_mayhem",
    ];
    let run = fabricatedWin(baseRun(), 1, 1, "rhino", M1.slice(0, 3));
    run = fabricatedWin(run, 1, 1, "rhino", M1.slice(3));
    expect(achievementProgressOf(run).modularSetsWon).toEqual(M1);
    // Both printed checklist lines state this one shared goal, at their own XP.
    expect(completedIdsOf(run)).toEqual(expect.arrayContaining(["modular-standard-all-m-1", "modular-expert-all-m-1"]));

    // A reward set that was not in play completes nothing.
    const rewardOnly = fabricatedWin(baseRun(), 1, 1, "rhino", []);
    expect(achievementProgressOf(rewardOnly).modularSetsWon).toEqual([]);
    expect(completedIdsOf(rewardOnly)).not.toContain("modular-standard-all-m-1");
  });

  it("replays every post-Suit-Up grant source into the collection, distinct cards only", () => {
    const basic = ASSET_POOL_ENTRIES.find((entry) => entry.aspect === "basic" && entry.cardTier === "C")!;
    const justiceSpider = ASSET_POOL_ENTRIES.find((entry) => String(entry.cardId) === "04045")!;
    let run = fabricatedWin(baseRun(), 1, 1, "rhino", [], {
      A1: [],
      A2: [{ cardId: basic.cardId, cardTier: basic.cardTier, source: "loot" }],
    });
    run = pushEvent(run, {
      at: NOW,
      kind: "research-and-development",
      agent: "A1",
      result: "fabricated",
      detail: {
        aspect: "basic",
        cost: 750,
        roll: 5,
        cards: [{ cardId: basic.cardId, cardTier: basic.cardTier, source: "pool" }],
        compensation: 0,
      },
    });
    run = pushEvent(run, {
      at: NOW,
      kind: "sell",
      agent: "A2",
      result: "fabricated sale",
      detail: { cardId: basic.cardId, cardTier: basic.cardTier, source: "loot", xp: 50 },
    });
    const progress = achievementProgressOf(run);
    // Granted twice (loot, then R&D) and sold once: crossed off once, and still crossed off.
    expect(progress.collectedByAspect.basic).toEqual([String(basic.cardId)]);
    expect(progress.collectedByAspect.justice).toEqual([]);

    // The Aspect a card counts toward is its pool entry's, not its title's other printing.
    const withJustice = fabricatedPurchase(run, "A2", justiceSpider);
    expect(achievementProgressOf(withJustice).collectedByAspect.justice).toEqual(["04045"]);
    expect(achievementProgressOf(withJustice).collectedByAspect.basic).toEqual([String(basic.cardId)]);
  });

  it("completes a Reality when its last playable tier's boxes fill — Tier S in 01–03, Tier B in 04, never in 05", () => {
    const fill = (run: EndeavorRun, reality: RealityNumber, dzs: readonly number[]): EndeavorRun =>
      dzs.reduce(
        (current, dz) =>
          fabricatedWin(current, reality, dz, ENCOUNTER_GROUPS[(dz <= 5 ? dz : dz - 5) as 1].scenarioIds[0]!),
        run,
      );
    let run = fill(baseRun(), 1, [1, 2, 3, 4, 5, 4, 6, 7, 8, 9, 10]);
    expect(achievementProgressOf(run).completedRealities).toEqual([]);
    run = fabricatedWin(run, 1, 9, "thanos"); // the shared Tier-S box is the last one standing
    expect(achievementProgressOf(run).completedRealities).toEqual([1]);
    expect(completedAchievementsOf(run)).toContainEqual({
      lineId: "reality-01-complete",
      block: "realities",
      agents: ["A1", "A2"],
    });

    let four = fill(baseRun(), 4, [1, 2, 3, 4, 5, 4]);
    expect(achievementProgressOf(four).completedRealities).toEqual([4]);
    four = fill(four, 5, [4, 5, 4]);
    expect(achievementProgressOf(four).completedRealities).toEqual([4]); // Reality 05 has no playable tier to complete

    // Undoing the completing settlement unmarks the box and the completion with it.
    const lastSettle = run.history.at(-1)!;
    const undone = pushEvent(run, {
      at: NOW,
      kind: "undo",
      agent: "shared",
      result: "fabricated undo",
      detail: { settlement: lastSettle.n },
    });
    expect(achievementProgressOf(undone).completedRealities).toEqual([]);
  });
});

describe("payments at the completing cause", () => {
  it("pays a Solo Operations first purchase to that Agent alone, queueing its Drop", () => {
    const run = withXp(baseRun(), "A1", 1000);
    const bought = buyEntry(run, "A1", BASIC_FIRST);

    expect(bought.agents[0]!.xp).toBe(750); // the price only: a Drop line pays no XP
    expect(bought.agents[1]!.xp).toBe(0);
    const payments = achievementPaymentsOf(bought);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({
      event: 2,
      detail: {
        lineId: "first-purchase",
        block: "solo-operations",
        agents: ["A1"],
        xp: 0,
        lootTier: "L-3",
        cause: 1,
      },
    });
    expect(bought.history.at(-1)).toMatchObject({
      kind: "achievement",
      agent: "A1",
      result:
        "Agent 1 completed an achievement: Purchase your first asset from the Helicarrier vendor. L-3 Drop queued for the next Aftermath.",
    });
    expect(queuedAchievementDropsOf(bought)).toEqual([
      { payment: 2, lineId: "first-purchase", agent: "A1", lootTier: "L-3" },
    ]);

    // Agent 2's own first purchase pays Agent 2 separately, and Agent 1's second purchase pays nothing again.
    const boughtBySecond = buyEntry(withXp(bought, "A2", 1000), "A2", BASIC_FIRST);
    expect(
      achievementPaymentsOf(boughtBySecond).map((payment) => [payment.detail.lineId, payment.detail.agents]),
    ).toEqual([
      ["first-purchase", ["A1"]],
      ["first-purchase", ["A2"]],
    ]);
    const again = buyEntry(withXp(boughtBySecond, "A1", 1000), "A1", BASIC_S);
    expect(achievementPaymentsOf(again).filter((payment) => payment.detail.lineId === "first-purchase")).toHaveLength(
      2,
    );
  });

  it("pays the first S-Tier vendor asset only for an S-tier card, not an S space's fallback", () => {
    const rich = withXp(baseRun(), "A1", 5000);
    const fallbackEntry = ASSET_POOL_ENTRIES.find(
      (entry) => entry.aspect === "basic" && entry.cardTier === "A" && entry.quantity > 0,
    )!;
    const fallback: EndeavorRun = {
      ...rich,
      shared: {
        ...rich.shared,
        shop: {
          spaces: {
            ...rich.shared.shop.spaces,
            S: { tier: "S", state: "offered", aspect: "basic", cardId: fallbackEntry.cardId, cardTier: "A" },
          },
        },
      },
    };
    const fellBack = buyOffer(fallback, { agent: "A1", tier: "S", at: NOW });
    if (!fellBack.ok) throw new Error(fellBack.problems.map((problem) => problem.message).join(" "));
    expect(achievementProgressOf(fellBack.run).firstsByAgent.A1.sTierPurchase).toBe(false);
    expect(achievementPaymentsOf(fellBack.run).map((payment) => payment.detail.lineId)).toEqual(["first-purchase"]);

    const bought = buyEntry(withXp(fellBack.run, "A1", 5000), "A1", BASIC_S);
    // BASIC_S bought through a Tier-B space still is an S-tier asset from the vendor.
    expect(achievementPaymentsOf(bought).map((payment) => payment.detail.lineId)).toEqual([
      "first-purchase",
      "first-s-tier-purchase",
    ]);
    expect(queuedAchievementDropsOf(bought).at(-1)).toMatchObject({
      lineId: "first-s-tier-purchase",
      agent: "A1",
      lootTier: "L-4",
    });
  });

  it("pays first R&D, first Learn and first Recruit per Agent from their own events", () => {
    const researched = buyResearchBundle(withXp(baseRun(), "A1", 5000), "A1", "aggression", NOW);
    if (!researched.ok) throw new Error(researched.problems.map((problem) => problem.message).join(" "));
    expect(achievementPaymentsOf(researched.run).map((payment) => payment.detail.lineId)).toEqual([
      "first-r-and-d-package",
    ]);
    const researchedTwice = buyResearchBundle(withXp(researched.run, "A1", 5000), "A1", "aggression", NOW);
    if (!researchedTwice.ok) throw new Error(researchedTwice.problems.map((problem) => problem.message).join(" "));
    expect(
      achievementPaymentsOf(researchedTwice.run).filter((payment) => payment.detail.lineId === "first-r-and-d-package"),
    ).toHaveLength(1);

    const learned = learnAspect(withXp(baseRun(), "A1", 5000), "A1", "justice", NOW);
    if (!learned.ok) throw new Error(learned.problems.map((problem) => problem.message).join(" "));
    expect(achievementPaymentsOf(learned.run).map((payment) => payment.detail.lineId)).toEqual(["learn-a-new-aspect"]);
    const learnDetail = learned.run.history.find((event) => event.kind === "learn-aspect")!.detail as {
      cards: readonly { cardId: unknown }[];
    };
    expect(new Set(learnDetail.cards.map((asset) => String(asset.cardId))).size).toBe(
      achievementProgressOf(learned.run).collectedByAspect.justice.length,
    );

    // Recruit: complete Reality 01 Tier C, then each Agent recruits their first hero.
    let pool = fabricatedWin(fabricatedWin(fabricatedWin(baseRun(), 1, 1, "rhino"), 1, 2, "sandman"), 1, 3, "klaw");
    const candidate = (identityCardId: string): Candidate => ({
      identityCardId: cardId(identityCardId),
      tier: "B",
      revealedBy: "A1",
      settlement: null,
      source: { reality: 1, tier: "C", slot: 1 },
    });
    pool = { ...pool, shared: { ...pool.shared, candidates: [candidate("01001a"), candidate("16001a")] } };
    const first = recruitHero(
      pool,
      { agent: "A1", reality: 1, completedTier: "C", identityCardId: cardId("01001a") },
      NOW,
    );
    if (!first.ok) throw new Error(first.problems.map((problem) => problem.message).join(" "));
    expect(achievementPaymentsOf(first.value).map((payment) => [payment.detail.lineId, payment.detail.agents])).toEqual(
      [["first-recruit", ["A1"]]],
    );
    const second = recruitHero(
      first.value,
      { agent: "A2", reality: 1, completedTier: "C", identityCardId: cardId("16001a") },
      NOW,
    );
    if (!second.ok) throw new Error(second.problems.map((problem) => problem.message).join(" "));
    expect(
      achievementPaymentsOf(second.value).map((payment) => [payment.detail.lineId, payment.detail.agents]),
    ).toEqual([
      ["first-recruit", ["A1"]],
      ["first-recruit", ["A2"]],
    ]);
  });

  it("counts a Clearance claim's card toward its Aspect collection", () => {
    const claimed = claimClearanceRank(withXp(baseRun(), "A1", 5000), "A1", "commander", 2, NOW);
    if (!claimed.ok) throw new Error(claimed.problems.map((problem) => problem.message).join(" "));
    // Rank 02 Commander grants Get Ready (01069, Leadership A).
    expect(achievementProgressOf(claimed.run).collectedByAspect.leadership).toEqual(["01069"]);
    expect(achievementPaymentsOf(claimed.run)).toEqual([]);
  });

  it("leaves the LMD lines incomplete without a recorded call, and earns no Solo decoration without them", () => {
    let run = baseRun();
    run = fabricatedPurchase(withXp(run, "A1", 5000), "A1", BASIC_S);
    run = pushEvent(run, {
      at: NOW,
      kind: "research-and-development",
      agent: "A1",
      result: "fabricated",
      detail: { aspect: "basic", cost: 750, roll: 5, cards: [], compensation: 0 },
    });
    run = pushEvent(run, {
      at: NOW,
      kind: "learn-aspect",
      agent: "A1",
      result: "fabricated",
      detail: { aspect: "justice", cost: 2500, cards: [], shortfall: 15 },
    });
    run = pushEvent(run, {
      at: NOW,
      kind: "recruit",
      agent: "A1",
      result: "fabricated",
      detail: { reality: 1, completedTier: "C", targetTier: "B", identityCardId: cardId("01001a") },
    });
    const paid = withAchievementPayments(run, NOW);
    expect(achievementPaymentsOf(paid).map((payment) => payment.detail.lineId)).toEqual([
      "first-purchase",
      "first-s-tier-purchase",
      "first-r-and-d-package",
      "first-recruit",
      "learn-a-new-aspect",
    ]);
    expect(decorationsOf(paid, "A1")).toEqual([]);
    expect(completedIdsOf(paid)).not.toEqual(expect.arrayContaining(["use-a-lmd", "use-an-advanced-lmd-and-win"]));
    expect(queuedAchievementDropsOf(paid).map((drop) => drop.lootTier)).toEqual(["L-3", "L-4", "L-4", "L-4", "L-4"]);
  });

  it("completes the LMD lines from standing settlements that record a call", () => {
    let run = fabricatedWin(
      baseRun(),
      1,
      1,
      "rhino",
      [],
      { A1: [], A2: [] },
      {
        lmdCalls: { A1: "heal-5", A2: "threat-7" },
      },
    );
    const completed = completedAchievementsOf(run);
    expect(completed.filter((entry) => entry.lineId === "use-a-lmd").map((entry) => entry.agents)).toEqual([
      ["A1"],
      ["A2"],
    ]);
    // Only the Advanced call in a won Encounter completes the Advanced line, for that Agent alone.
    expect(
      completed.filter((entry) => entry.lineId === "use-an-advanced-lmd-and-win").map((entry) => entry.agents),
    ).toEqual([["A2"]]);

    // An Advanced call in a lost Encounter is still a use, but not the Advanced-and-Win line.
    run = fabricatedWin(
      run,
      1,
      2,
      "rhino",
      [],
      { A1: [], A2: [] },
      {
        outcome: "loss",
        lmdCalls: { A1: "heal-7", A2: null },
      },
    );
    expect(completedAchievementsOf(run).filter((entry) => entry.lineId === "use-an-advanced-lmd-and-win")).toHaveLength(
      1,
    );

    // Undoing the winning settlement uncounts both lines again, exactly as its win unmarks.
    const winN = run.history
      .filter((event) => event.kind === "settle" && (event.detail as SettlementDetail).outcome === "win")
      .at(-1)!.n;
    run = pushEvent(run, {
      at: NOW,
      kind: "undo",
      agent: "shared",
      result: "fabricated undo",
      detail: { settlement: winN },
    });
    const afterUndo = completedAchievementsOf(run);
    expect(afterUndo.filter((entry) => entry.lineId === "use-an-advanced-lmd-and-win")).toEqual([]);
    expect(afterUndo.filter((entry) => entry.lineId === "use-a-lmd").map((entry) => entry.agents)).toEqual([["A1"]]);
  });

  it("queues hub Drops FIFO and drops them out of the queue as a settlement resolves them", () => {
    let run = buyEntry(withXp(baseRun(), "A1", 5000), "A1", BASIC_FIRST);
    const researched = buyResearchBundle(withXp(run, "A1", 5000), "A1", "aggression", NOW);
    if (!researched.ok) throw new Error(researched.problems.map((problem) => problem.message).join(" "));
    run = buyEntry(withXp(researched.run, "A2", 5000), "A2", BASIC_FIRST);
    expect(queuedAchievementDropsOf(run)).toEqual([
      { payment: 2, lineId: "first-purchase", agent: "A1", lootTier: "L-3" },
      { payment: 4, lineId: "first-r-and-d-package", agent: "A1", lootTier: "L-4" },
      { payment: 6, lineId: "first-purchase", agent: "A2", lootTier: "L-3" },
    ]);

    // A standing settlement that recorded resolving the first payment takes it off the queue; undoing that
    // settlement puts it back, because its loot is unmade with the settlement.
    const resolvedRun = pushEvent(run, {
      at: NOW,
      kind: "settle",
      agent: "shared",
      result: "fabricated",
      detail: { outcome: "loss", achievementDropsResolved: [2] } as unknown as SettlementDetail,
    });
    expect(queuedAchievementDropsOf(resolvedRun).map((drop) => drop.payment)).toEqual([4, 6]);
    const undone = pushEvent(resolvedRun, {
      at: NOW,
      kind: "undo",
      agent: "shared",
      result: "fabricated undo",
      detail: { settlement: resolvedRun.history.at(-1)!.n },
    });
    expect(queuedAchievementDropsOf(undone).map((drop) => drop.payment)).toEqual([2, 4, 6]);
  });
});

describe("collections, Decorations and Mastery Units", () => {
  it("pays each Aspect's 1,000 XP to both Agents at its last card, and Tools of the Trade with the fifth", () => {
    let run = withXp(withXp(baseRun(), "A1", 100000), "A2", 100000);
    // The fixture unlocks every Aspect, so each Aspect's last card can be bought for real through the shop.
    run = {
      ...run,
      agents: [
        { ...run.agents[0]!, unlockedAspects: [...POOL_ASPECTS] },
        { ...run.agents[1]!, unlockedAspects: [...POOL_ASPECTS] },
      ],
    };
    const aspectLineId: Readonly<Record<string, string>> = {
      basic: "collect-all-basic-assets",
      protection: "collect-all-protection-assets",
      leadership: "collect-all-leadership-assets",
      aggression: "collect-all-aggression-assets",
      justice: "collect-all-justice-assets",
    };
    for (const aspect of POOL_ASPECTS) {
      const entries = ASSET_POOL_ENTRIES.filter((entry) => entry.aspect === aspect);
      const last = [...entries].reverse().find((entry) => entry.quantity > 0)!;
      for (const [index, entry] of entries.entries()) {
        if (entry === last) continue;
        run = fabricatedPurchase(run, index % 2 === 0 ? "A1" : "A2", entry);
      }
      const before = run.agents.map((agent) => agent.xp);
      run = buyEntry(run, "A1", last);
      // The buyer paid 250 for the shop space; both Agents then gained the line's 1,000 XP.
      expect(
        run.agents.map((agent) => agent.xp),
        aspect,
      ).toEqual([before[0]! - 250 + 1000, before[1]! + 1000]);
      const payment = achievementPaymentsOf(run).at(-1)!;
      expect(payment.detail).toMatchObject({
        lineId: aspectLineId[aspect],
        agents: ["A1", "A2"],
        xp: 1000,
        lootTier: null,
      });
      expect(run.history.at(-1)?.result).toContain("+1,000 XP to both Agents.");
    }
    const payments = achievementPaymentsOf(run).filter((payment) => payment.detail.lineId.startsWith("collect-all-"));
    expect(payments.map((payment) => payment.detail.lineId)).toEqual([
      "collect-all-basic-assets",
      "collect-all-protection-assets",
      "collect-all-leadership-assets",
      "collect-all-aggression-assets",
      "collect-all-justice-assets",
    ]);
    expect(payments.at(-1)?.detail).toMatchObject({ decoration: "Tools of the Trade", masteryUnits: 1 });
    expect(payments.slice(0, 4).every((payment) => payment.detail.decoration === undefined)).toBe(true);
    expect(masteryUnitsFromAchievementsOf(run, "A1")).toBe(1);
    expect(masteryUnitsFromAchievementsOf(run, "A2")).toBe(1);
    expect(decorationsOf(run, "A1")).toEqual(["Tools of the Trade"]);

    // Nothing pays twice: a further grant of an already-collected card completes nothing new. (Both Agents'
    // first-purchase lines were already paid in the first Aspect's buy above — the fabricated purchases that
    // earned them only pass through buyOffer's tail at that real purchase — so the last payment overall is
    // still the Justice collection, and each Solo line was paid exactly once, to its own Agent.)
    expect(
      achievementPaymentsOf(run)
        .filter((payment) => payment.detail.lineId === "first-purchase")
        .map((payment) => payment.detail.agents),
    ).toEqual([["A1"], ["A2"]]);
    const paymentCount = achievementPaymentsOf(run).length;
    const again = withAchievementPayments(fabricatedPurchase(run, "A2", BASIC_FIRST), NOW);
    expect(
      achievementPaymentsOf(again).filter((payment) => payment.detail.lineId.startsWith("collect-all-")),
    ).toHaveLength(5);
    expect(achievementPaymentsOf(again)).toHaveLength(paymentCount);
  });

  it("records Combat Distinguished on the last Standard line, with its Mastery Unit", () => {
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
    const paid = withAchievementPayments(run, NOW);
    const payments = achievementPaymentsOf(paid);
    expect(payments.map((payment) => payment.detail.lineId)).toEqual([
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
    ]);
    expect(payments[0]?.detail).toMatchObject({ xp: 150, agents: ["A1", "A2"] });
    expect(payments.at(-1)?.detail).toMatchObject({
      lineId: "standard-ii-all-dz-10-5",
      xp: 1000,
      decoration: "Combat Distinguished",
      masteryUnits: 1,
    });
    expect(masteryUnitsFromAchievementsOf(paid, "A1")).toBe(1);
    expect(decorationsOf(paid, "A2")).toEqual(["Combat Distinguished"]);
  });

  it("back-pays a pre-feature completion with its Decoration at the first hub cause that evaluates it", () => {
    // A record written before achievements existed: fabricated wins complete Combat Distinguished in full,
    // and there are no payment events at all — the way the existing fixtures fabricate history.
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
    // Derived complete — but nothing paid, decorated or unit-granted yet.
    expect(completedAchievementsOf(run).map((entry) => entry.lineId)).toEqual(standardLines);
    expect(achievementPaymentsOf(run)).toEqual([]);
    expect(decorationsOf(run, "A1")).toEqual([]);
    expect(masteryUnitsFromAchievementsOf(run, "A1")).toBe(0);

    // One real purchase evaluates the backlog: every line back-pays, and the Decoration with its Unit lands
    // on the block's last line in printed order (4950 XP in all: the ten printed awards summed).
    const bought = buyEntry(withXp(run, "A1", 100000), "A1", BASIC_FIRST);
    const payments = achievementPaymentsOf(bought);
    expect(payments.map((payment) => payment.detail.lineId)).toEqual(["first-purchase", ...standardLines]);
    expect(payments.at(-1)?.detail).toMatchObject({
      lineId: "standard-ii-all-dz-10-5",
      xp: 1000,
      decoration: "Combat Distinguished",
      masteryUnits: 1,
    });
    expect(payments.at(-1)?.detail.cause).toBe(payments[0]?.detail.cause);
    expect(bought.history.find((event) => event.n === payments.at(-1)?.detail.cause)?.kind).toBe("purchase");
    expect(bought.agents[0]?.xp).toBe(100000 - 250 + 4950);
    expect(bought.agents[1]?.xp).toBe(4950);
    expect(decorationsOf(bought, "A1")).toEqual(["Combat Distinguished"]);
    expect(decorationsOf(bought, "A2")).toEqual(["Combat Distinguished"]);
    expect(masteryUnitsFromAchievementsOf(bought, "A1")).toBe(1);
    expect(masteryUnitsFromAchievementsOf(bought, "A2")).toBe(1);

    // Exactly once: the next purchase pays none of the block again.
    const again = buyEntry(withXp(bought, "A1", 100000), "A1", BASIC_S);
    expect(
      achievementPaymentsOf(again).filter((payment) => payment.detail.block === "encounters-standard"),
    ).toHaveLength(10);
    expect(decorationsOf(again, "A1")).toEqual(["Combat Distinguished"]);
    expect(masteryUnitsFromAchievementsOf(again, "A1")).toBe(1);
  });

  it("records Keeper of the Peace on the last Modular line", () => {
    const tiers: Readonly<Record<string, readonly string[]>> = {
      "M-1": [
        "bomb_scare",
        "brothers_grimm",
        "city_in_chaos",
        "down_to_earth",
        "goblin_gimmicks",
        "power_stone",
        "streets_of_mayhem",
      ],
      "M-2": [
        "exper_weapon",
        "hydra_assault",
        "power_drain",
        "ransacked_armory",
        "running_interference",
        "under_attack",
        "weap_master",
        "whispers_of_paranoia",
      ],
      "M-3": [
        "armies_of_titan",
        "band_of_badoon",
        "beasty_boys",
        "enchantress",
        "guerrilla_tactics",
        "hydra_patrol",
        "mot",
        "mister_hyde",
        "personal_nightmare",
        "temporal",
        "state_of_emergency",
      ],
      "M-4": [
        "a_mess_of_things",
        "children_of_thanos",
        "crossfire_crew",
        "galactic_artifacts",
        "goblin_gear",
        "legions_of_hel",
        "masters_of_evil",
        "sinister_syndicate",
        "space_pirates",
        "symbiotic_strength",
        "black_order",
      ],
      "M-5": [
        "anachronauts",
        "the_doomsday_chair",
        "frost_giants",
        "infinity_gauntlet",
        "kree_militant",
        "legions_of_hydra",
        "menagerie_medley",
        "osborn_tech",
        "sinister_assault",
        "wrecking_crew_modular",
      ],
    };
    let run = baseRun();
    for (const sets of Object.values(tiers)) {
      for (let at = 0; at < sets.length; at += 3) run = fabricatedWin(run, 1, 1, "rhino", sets.slice(at, at + 3));
    }
    const paid = withAchievementPayments(run, NOW);
    const modularPayments = achievementPaymentsOf(paid).filter((payment) => payment.detail.block === "modular-sets");
    expect(modularPayments.map((payment) => payment.detail.lineId)).toEqual([
      "modular-standard-all-m-1",
      "modular-standard-all-m-2",
      "modular-standard-all-m-3",
      "modular-standard-all-m-4",
      "modular-standard-all-m-5",
      "modular-expert-all-m-1",
      "modular-expert-all-m-2",
      "modular-expert-all-m-3",
      "modular-expert-all-m-4",
      "modular-expert-all-m-5",
    ]);
    expect(modularPayments.at(-1)?.detail).toMatchObject({
      decoration: "Keeper of the Peace",
      masteryUnits: 1,
      xp: 1000,
    });
    expect(decorationsOf(paid, "A1")).toEqual(["Keeper of the Peace"]);
  });

  it("unpays a settlement's payment when that settlement is undone, and no other", () => {
    let run = fabricatedWin(baseRun(), 1, 1, "rhino");
    run = fabricatedWin(run, 1, 1, "rhino");
    const settleN = run.history.at(-1)!.n;
    run = pushEvent(run, {
      at: NOW,
      kind: "achievement",
      agent: "shared",
      result: "fabricated payment",
      detail: {
        lineId: "standard-any-2-dz-1",
        block: "encounters-standard",
        agents: ["A1", "A2"],
        xp: 150,
        lootTier: null,
        cause: settleN,
        settlement: settleN,
      },
    });
    run = pushEvent(run, {
      at: NOW,
      kind: "achievement",
      agent: "A1",
      result: "fabricated hub payment",
      detail: {
        lineId: "first-purchase",
        block: "solo-operations",
        agents: ["A1"],
        xp: 0,
        lootTier: "L-3",
        cause: settleN,
      },
    });
    expect(masteryUnitsFromAchievementsOf(run, "A1")).toBe(0);
    expect(achievementPaymentsOf(run)).toHaveLength(2);

    const undone = pushEvent(run, {
      at: NOW,
      kind: "undo",
      agent: "shared",
      result: "fabricated undo",
      detail: { settlement: settleN },
    });
    expect(achievementPaymentsOf(undone).map((payment) => payment.detail.lineId)).toEqual(["first-purchase"]);
    expect(queuedAchievementDropsOf(undone).map((drop) => drop.lineId)).toEqual(["first-purchase"]);
  });
});
