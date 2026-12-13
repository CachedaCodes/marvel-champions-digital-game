import { describe, expect, it } from "vitest";
import { ENDEAVOR_LMD_ABILITIES, ENDEAVOR_LMD_ACTION_ID, ENDEAVOR_LMD_ADVANCED_ACTION_ID } from "@mc/cards";
import {
  ENDEAVOR_LMD_ADVANCED_FACE,
  ENDEAVOR_LMD_CARD_ID,
  claimClearanceRank,
  launchEncounter,
  suitUp,
  tierCHeroesOf,
  type ClearanceRank,
  type EndeavorRun,
  type Specialization,
} from "@mc/endeavor";
import { MemoryGameStorage, type SaveMeta } from "../../../engine/game-storage.js";
import { EngineSessionCore } from "../../../engine/session-core.js";
import { withLoadedPacks } from "../../../packs/game-packs.js";
import { sessionConfigOf } from "./session.js";

const ROSTER = tierCHeroesOf();
const NOW = "2026-12-09T10:00:00.000Z";

function launchedRun() {
  const built = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 99,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  const launched = launchEncounter(
    built.run,
    {
      reality: 1,
      dz: 2,
      scenarioId: "crossbones",
      modularSetIds: ["hydra_assault", "weap_master", "legions_of_hydra"],
      rewardModularSetIds: ["legions_of_hydra", "hydra_assault"],
    },
    NOW,
  );
  if (!launched.ok) throw new Error(launched.problems.map((problem) => problem.message).join(" "));
  return launched;
}

/** Claims rank 05 down each named column for one Agent (funded, as a long campaign would be). */
function withLmdAccess(run: EndeavorRun, agentId: "A1" | "A2", columns: readonly Specialization[]): EndeavorRun {
  let next: EndeavorRun = {
    ...run,
    agents: run.agents.map((agent) => (agent.id === agentId ? { ...agent, xp: 30000 } : agent)) as [
      EndeavorRun["agents"][number],
      EndeavorRun["agents"][number],
    ],
  };
  for (const specialization of columns) {
    for (let rank = 2; rank <= 5; rank += 1) {
      const claimed = claimClearanceRank(next, agentId, specialization, rank as ClearanceRank, NOW);
      if (!claimed.ok) throw new Error(claimed.problems.map((problem) => problem.message).join(" "));
      next = claimed.run;
    }
  }
  return next;
}

/** A launched run whose A1 crossed rank 05 down the named columns, through the production launch path. */
function lmdLaunchedRun(columns: readonly Specialization[]) {
  const built = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 99,
    now: NOW,
    id: "run-lmd",
    writeId: "write-lmd",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  const launched = launchEncounter(
    withLmdAccess(built.run, "A1", columns),
    {
      reality: 1,
      dz: 2,
      scenarioId: "crossbones",
      modularSetIds: ["hydra_assault", "weap_master", "legions_of_hydra"],
      rewardModularSetIds: ["legions_of_hydra", "hydra_assault"],
    },
    NOW,
  );
  if (!launched.ok) throw new Error(launched.problems.map((problem) => problem.message).join(" "));
  return launched;
}

const hasLmd = (deck: readonly string[]): number =>
  deck.filter((id) => String(id) === String(ENDEAVOR_LMD_CARD_ID)).length;

describe("the launch plan as a SessionConfig", () => {
  it("carries the scenario, both run decks, the seed, the modes and the campaign", () => {
    const { plan } = launchedRun();
    const config = sessionConfigOf(plan);
    expect(config.scenarioId).toBe("crossbones");
    expect(config.difficulty).toBe("standard");
    expect(config.seed).toBe(plan.seed);
    expect(config.players).toHaveLength(2);
    expect(config.players[0]).toMatchObject({ identityCardId: plan.seats[0]!.identityCardId, aspects: ["aggression"] });
    const first = config.players[0]!;
    expect("deck" in first ? first.deck : null).toEqual(plan.seats[0]!.deck);
    expect(config.modes).toEqual(plan.modes);
    expect(config.modes?.campaign?.campaignId).toBe("endeavor");
    expect(config.modularSetIds).toEqual(["hydra_assault", "weap_master", "legions_of_hydra"]);
    expect(config.campaign).toBe(plan.campaign);
    expect(config.campaign?.nodeId).toBe("run-1/R-01/DZ-2/1");
    // No difficulty set on a Standard row: the printed Standard set is the default.
    expect("difficultySets" in config).toBe(false);
    // No LMD access, no synthesized pack: an ordinary Endeavor game is unchanged.
    expect("packs" in config).toBe(false);
  });

  it("omits modularSetIds when the encounter takes none", () => {
    const built = suitUp({
      agents: [
        { hero: ROSTER[0]!.id, aspect: "aggression" },
        { hero: ROSTER[1]!.id, aspect: "protection" },
      ],
      seed: 5,
      now: NOW,
      id: "run-2",
    });
    if (!built.ok) throw new Error("unreachable");
    const launched = launchEncounter(
      built.run,
      { reality: 1, dz: 1, scenarioId: "breakout", modularSetIds: [], rewardModularSetIds: [] },
      NOW,
    );
    if (!launched.ok) throw new Error("unreachable");
    expect("modularSetIds" in sessionConfigOf(launched.plan)).toBe(false);
  });

  it("builds a real game from the plan, with both granted seats", async () => {
    const { plan } = launchedRun();
    const core = new EngineSessionCore({ storage: new MemoryGameStorage(), newId: () => "game-1" });
    const started = await core.start(sessionConfigOf(plan));
    const state = started.snapshot.state;
    expect(state.players).toHaveLength(2);
    expect(state.step.phase).toBe("setup");
    expect(state.campaign?.campaignId).toBe("endeavor");
    expect(state.campaign?.nodeId).toBe(plan.nodeId);
    // Both seats are the run's own identities, and the game knows the scenario's required sets.
    expect(state.players.map((player) => String(player.identity.cardId))).toEqual(
      plan.seats.map((seat) => String(seat.identityCardId)),
    );
  });

  it("attaches the synthesized Life Model Decoy pack when a seat carries the granted copy, and it survives start and resume", async () => {
    const { plan } = lmdLaunchedRun(["commander"]);
    const config = sessionConfigOf(plan);
    const [first, second] = config.players;
    expect(hasLmd(("deck" in first! ? first.deck : []).map(String))).toBe(1);
    expect(hasLmd(("deck" in second! ? second.deck : []).map(String))).toBe(0);
    expect(plan.seats[0]!.grantFaces).toBeUndefined();

    // The pack is the endeavor-owned record beside the cards-owned scripting, ids agreeing.
    expect(config.packs).toHaveLength(1);
    const pack = config.packs![0]!;
    expect(pack.id).toBe("endeavor-lmd");
    expect(pack.cards.map((card) => String(card.id))).toEqual([String(ENDEAVOR_LMD_CARD_ID)]);
    expect(Object.keys(pack.abilities)).toEqual(
      expect.arrayContaining([ENDEAVOR_LMD_ACTION_ID, ENDEAVOR_LMD_ADVANCED_ACTION_ID]),
    );
    expect(Object.keys(pack.abilities)).toEqual(Object.keys(ENDEAVOR_LMD_ABILITIES));

    // Both hosts fold a campaign config through `withLoadedPacks`, which keeps the packs it carries.
    expect(withLoadedPacks(config)).toBe(config);

    const storage = new MemoryGameStorage();
    const core = new EngineSessionCore({ storage, newId: () => "game-lmd-1" });
    const started = await core.start(config);
    const inGame = (instances: object): boolean =>
      Object.values(instances).some(
        (instance) => String((instance as { cardId: unknown }).cardId) === String(ENDEAVOR_LMD_CARD_ID),
      );
    expect(inGame(started.snapshot.state.instances)).toBe(true);
    expect(started.snapshot.state.campaignWrites?.logWrites).toEqual([]);

    // Resume rebuilds the same game from the stored config, pack included, with no pack store to consult.
    const saveMeta = await storage.latestActive();
    expect(saveMeta).not.toBeNull();
    const resumed = await new EngineSessionCore({ storage }).resume((saveMeta as SaveMeta).id);
    expect(resumed.snapshot.config?.packs).toHaveLength(1);
    expect(inGame(resumed.snapshot.state.instances)).toBe(true);
  });

  it("turns an advanced seat over to the Advanced face through the production start path", async () => {
    const { plan } = lmdLaunchedRun(["commander", "cavalry"]);
    expect(plan.seats[0]!.grantFaces).toEqual([{ cardId: ENDEAVOR_LMD_CARD_ID, face: ENDEAVOR_LMD_ADVANCED_FACE }]);
    const config = sessionConfigOf(plan);
    expect(config.packs).toHaveLength(1);
    expect(config.campaign?.seats[0]!.grantFaces).toEqual(plan.seats[0]!.grantFaces);

    const core = new EngineSessionCore({ storage: new MemoryGameStorage(), newId: () => "game-lmd-2" });
    const started = await core.start(config);
    const lmd = Object.values(started.snapshot.state.instances).find(
      (instance) => String(instance.cardId) === String(ENDEAVOR_LMD_CARD_ID),
    );
    expect(lmd).toBeDefined();
  });
});
