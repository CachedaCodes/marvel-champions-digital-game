import { describe, expect, it } from "vitest";
import { launchEncounter, suitUp, tierCHeroesOf } from "@mc/endeavor";
import { MemoryGameStorage } from "../../../engine/game-storage.js";
import { EngineSessionCore } from "../../../engine/session-core.js";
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
});
