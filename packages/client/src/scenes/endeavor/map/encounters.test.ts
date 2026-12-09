import { describe, expect, it } from "vitest";
import { DROP_ZONES, MODULAR_SET_TIERS } from "@mc/endeavor";
import { POOL_ENCOUNTER_SETS, POOL_SCENARIOS } from "../../../content/pool.js";

/**
 * The package's mode data against the app's own pools: every encounter the rulebook names must be a scenario this build
 * can open, and every modular set must be an encounter set it knows. A missing one is a data bug, never a runtime
 * surprise (the design document's §7 content checks).
 */
describe("the Reality × DZ data against the app's pools", () => {
  const scenarios = new Set(POOL_SCENARIOS.map((scenario) => scenario.id as string));
  const sets = new Set(POOL_ENCOUNTER_SETS.map((set) => set.id as string));

  it("resolves every referenced encounter to a scenario in the pool", () => {
    const missing = DROP_ZONES.flatMap((row) =>
      [...row.scenarioIds, ...row.optionalScenarioIds].filter((id) => !scenarios.has(id)),
    );
    expect([...new Set(missing)]).toEqual([]);
  });

  it("resolves every modular set to an encounter set in the pool", () => {
    const missing = [...MODULAR_SET_TIERS.keys()].filter((id) => !sets.has(id));
    expect(missing).toEqual([]);
  });

  it("names every encounter of the first playable slice", () => {
    const playable = DROP_ZONES.filter((row) => row.playable);
    expect(playable.map((row) => `${row.reality}/${row.dz}`)).toEqual(["1/1", "1/2", "1/3"]);
    for (const row of playable) {
      for (const id of row.scenarioIds) {
        expect(scenarios.has(id), `${row.reality}/DZ-${row.dz}: ${id}`).toBe(true);
      }
    }
  });
});
