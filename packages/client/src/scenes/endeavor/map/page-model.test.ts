import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import { suitUp, tierCHeroesOf, type EndeavorRun, type RealityNumber } from "@mc/endeavor";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import {
  defaultHeroIdsOf,
  defaultRepeatSetIdsOf,
  defaultRewardSetIdsOf,
  isRepeatState,
  launchChoiceOf,
  mapPageModelOf,
  mapStateFor,
  modularSetIdsOf,
} from "./page-model.js";

const ROSTER = tierCHeroesOf();
const NOW = "2026-12-09T10:00:00.000Z";

function aRun() {
  const result = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 4242,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(result.problems.join(" "));
  return result.run;
}

function openState(reality = 1, dz = 1) {
  const state = mapStateFor();
  state.run = aRun();
  state.loading = false;
  state.openDz = { reality, dz };
  state.encounterId = "rhino";
  state.rewardSetIds = defaultRewardSetIdsOf("rhino");
  state.heroIds = defaultHeroIdsOf(state.run, reality);
  return state;
}

const frame = campaignFrameOf({ width: 1440, height: 900 });

/** A run whose record already holds a settled win at this Reality × DZ: the record is what makes a repeat play. */
function clearedRun(run: EndeavorRun, reality: number, dz: number): EndeavorRun {
  return {
    ...run,
    history: [
      ...run.history,
      {
        n: run.history.length + 1,
        at: NOW,
        kind: "settle",
        agent: "shared",
        result: "Settled: the Drop Zone was cleared.",
        detail: {
          nodeId: `run-1/R-0${reality}/DZ-${dz}/1`,
          reality,
          dz,
          attempt: 1,
          scenarioId: "rhino",
          difficulty: "standard",
          seed: 1,
          outcome: "win",
          xp: { A1: 0, A2: 0 },
          cards: { A1: [], A2: [] },
          shawarma: 0,
          rolls: null,
          techBefore: { A1: null, A2: null },
          techAfter: { A1: null, A2: null },
          lossStreakBefore: { A1: 0, A2: 0 },
        },
      },
    ],
  };
}

/** A run whose two Agents have both recruited a hero into `reality`'s Tier C, which opens that Reality. */
function withHeroIn(run: EndeavorRun, reality: RealityNumber): EndeavorRun {
  const taken = new Set(run.agents.map((agent) => String(agent.identityCardId)));
  const heroes = tierCHeroesOf()
    .filter((hero) => !taken.has(String(hero.id)))
    .slice(0, 2);
  const write = (agent: EndeavorRun["agents"][number], hero: string): EndeavorRun["agents"][number] => ({
    ...agent,
    heroDocument: {
      ...agent.heroDocument,
      [reality]: { ...agent.heroDocument[reality], C: { recruit: cardId(hero) } },
    },
  });
  return {
    ...run,
    agents: [write(run.agents[0], String(heroes[0]!.id)), write(run.agents[1], String(heroes[1]!.id))],
  };
}

describe("the Reality map", () => {
  it("draws all six Realities and ten Drop Zones; Reality 01 is open and Reality 02 waits for a hero", () => {
    const state = mapStateFor();
    state.run = aRun();
    state.loading = false;
    const model = mapPageModelOf({ frame, state, glyph: null });
    expect(model.realities).toHaveLength(6);
    for (const reality of model.realities) expect(reality.cells).toHaveLength(10);
    expect(model.realities[0]!.label).toBe("Reality 01 · Earth-616");
    // All of Reality 01 is open from Suit-Up; Reality 02 and later are not.
    expect(model.realities[0]!.cells.map((cell) => cell.playable)).toEqual(Array<boolean>(10).fill(true));
    expect(model.realities[1]!.cells.map((cell) => cell.playable)).toEqual(Array<boolean>(10).fill(false));
    expect(model.realities[0]!.cells[0]).toMatchObject({
      reality: 1,
      dz: 1,
      label: "DZ-1",
      difficulty: "Standard",
      difficultyKind: "standard",
      xp: "200 XP",
      reward: "200 XP · L-2 · L-1 · L-1",
      selected: false,
    });
    expect(model.realities[0]!.cells[3]!.lockedLabel).toBeNull();
    // Implemented but not open says which Reality to finish; a Heroic row is not in the build at all.
    expect(model.realities[1]!.cells[0]!.lockedLabel).toBe("Finish Reality 01");
    expect(model.realities[2]!.cells[0]!.lockedLabel).toBe("Finish Reality 02");
    expect(model.realities[3]!.cells[0]!.lockedLabel).toBe("Finish Reality 03");
    expect(model.realities[3]!.cells[6]!.lockedLabel).toBe("Heroic — not in this build");
    expect(model.realities[4]!.cells[0]!.lockedLabel).toBe("Heroic — not in this build");
    expect(model.tiers.map((tier) => `${tier.tier}:${tier.span}`)).toEqual(["C:3", "B:2", "A:3", "S:2"]);
    // The columns each band holds, for the phone's own tab.
    expect(model.tiers.map((tier) => tier.dzs.join(","))).toEqual(["1,2,3", "4,5", "6,7,8", "9,10"]);
  });

  it("opens Reality 02 once both Agents have recruited a hero there, and seats them", () => {
    const run = withHeroIn(aRun(), 2);
    const state = mapStateFor();
    state.run = run;
    state.loading = false;
    let model = mapPageModelOf({ frame, state, glyph: null });
    expect(model.realities[1]!.cells.every((cell) => cell.playable)).toBe(true);
    // Reality 03 is implemented but still waits for its own heroes.
    expect(model.realities[2]!.cells.every((cell) => !cell.playable)).toBe(true);
    expect(model.realities[2]!.cells[0]!.lockedLabel).toBe("Finish Reality 02");

    state.openDz = { reality: 2, dz: 1 };
    state.encounterId = "risky-business";
    state.rewardSetIds = defaultRewardSetIdsOf("risky-business");
    state.heroIds = defaultHeroIdsOf(run, 2);
    model = mapPageModelOf({ frame, state, glyph: null });
    const dialog = model.dialog!;
    expect(dialog.heading).toBe("Reality 02 · DZ-1");
    expect(dialog.agents.map((agent) => agent.options.map((option) => option.cardId))).toEqual(
      run.agents.map((agent) => [String(agent.heroDocument[2].C.recruit)]),
    );
    expect(dialog.launch.enabled).toBe(true);
  });

  it("opens Reality 03 whole and Reality 04 only through its Expert II rows", () => {
    const run = withHeroIn(withHeroIn(aRun(), 3), 4);
    const state = mapStateFor();
    state.run = run;
    state.loading = false;
    const model = mapPageModelOf({ frame, state, glyph: null });
    expect(model.realities[2]!.cells.every((cell) => cell.playable)).toBe(true);
    expect(model.realities[3]!.cells.map((cell) => cell.playable)).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(model.realities[3]!.cells[0]!.lockedLabel).toBeNull();
    expect(model.realities[3]!.cells[5]!.lockedLabel).toBe("Heroic — not in this build");

    state.openDz = { reality: 3, dz: 6 };
    state.encounterId = "rhino";
    state.rewardSetIds = defaultRewardSetIdsOf("rhino");
    state.heroIds = defaultHeroIdsOf(run, 3);
    const dialog = mapPageModelOf({ frame, state, glyph: null }).dialog!;
    expect(dialog.heading).toBe("Reality 03 · DZ-6");
    expect(dialog.difficulty).toBe("Expert II");
    expect(dialog.launch.enabled).toBe(true);
  });

  it("opens a DZ with its first encounter and its printed modular sets", () => {
    const model = mapPageModelOf({ frame, state: openState(), glyph: null });
    const dialog = model.dialog!;
    expect(dialog.heading).toBe("Reality 01 · DZ-1");
    expect(dialog.difficulty).toBe("Standard");
    expect(dialog.encounters.map((option) => option.name)).toEqual(["Risky Business", "Rhino", "Breakout"]);
    expect(dialog.encounters.find((option) => option.selected)?.id).toBe("rhino");
    expect(dialog.modulars).toEqual([
      {
        id: "bomb_scare",
        name: "Bomb Scare",
        tier: "M-1",
        tierLabel: "Tier M-1",
        rewardSet: true,
        locked: true,
      },
    ]);
    expect(dialog.launch.enabled).toBe(true);
  });

  it("models the no-modular encounter", () => {
    const state = openState(1, 1);
    state.encounterId = "breakout";
    state.rewardSetIds = defaultRewardSetIdsOf("breakout");
    const dialog = mapPageModelOf({ frame, state, glyph: null }).dialog!;
    expect(dialog.modulars).toEqual([]);
    expect(dialog.modularHint).toBe("This encounter takes no modular sets.");
  });

  it("makes Crossbones' three sets a choice of two reward sets", () => {
    const state = openState(1, 2);
    state.encounterId = "crossbones";
    state.rewardSetIds = defaultRewardSetIdsOf("crossbones");
    expect(modularSetIdsOf("crossbones")).toEqual(["hydra_assault", "weap_master", "legions_of_hydra"]);
    expect(state.rewardSetIds).toEqual(["legions_of_hydra", "hydra_assault"]);
    const dialog = mapPageModelOf({ frame, state, glyph: null }).dialog!;
    expect(dialog.modulars.map((option) => option.locked)).toEqual([false, false, false]);
    expect(dialog.modulars.filter((option) => option.rewardSet).map((option) => option.id)).toEqual([
      "hydra_assault",
      "legions_of_hydra",
    ]);
    expect(dialog.modularHint).toBe("Every printed set is in play. Up to two pay Endeavor rewards.");
  });

  it("dims Launch with the package's own refusal when no encounter is chosen", () => {
    const state = openState();
    state.encounterId = null;
    state.rewardSetIds = [];
    const dialog = mapPageModelOf({ frame, state, glyph: null }).dialog!;
    expect(dialog.launch.enabled).toBe(false);
    expect(dialog.launch.reason).toBeTruthy();
  });

  it("shows no dialog without an open DZ", () => {
    const state = mapStateFor();
    state.run = aRun();
    state.loading = false;
    expect(mapPageModelOf({ frame, state, glyph: null }).dialog).toBeNull();
  });

  it("says why there is no run", () => {
    const state = mapStateFor();
    state.loading = false;
    state.failure = "missing";
    const model = mapPageModelOf({ frame, state, glyph: null });
    expect(model.realities).toEqual([]);
    expect(model.failed?.message).toBe("This run could not be found.");
    expect(model.failed?.backLabel).toBe("Back to the Helicarrier");
  });
});

describe("repeat plays", () => {
  it("marks a cleared Drop Zone and opens its dialog as a repeat play", () => {
    const state = openState(1, 2);
    state.run = clearedRun(aRun(), 1, 2);
    state.encounterId = "crossbones";
    state.rewardSetIds = defaultRepeatSetIdsOf("crossbones");

    const model = mapPageModelOf({ frame, state, glyph: null });
    const cell = model.realities[0]!.cells[1]!;
    expect(cell.clearedLabel).toBe("Cleared");
    // An uncleared DZ says nothing.
    expect(model.realities[0]!.cells[0]!.clearedLabel).toBeNull();

    const dialog = model.dialog!;
    expect(dialog.repeatLabel).toBe("Repeat play");
    expect(dialog.modularHeading).toBe("Repeat play: modular sets");
    expect(dialog.modularHint).toBe(
      "A repeat play brings one or two of these sets. Every set brought pays its own Endeavor reward.",
    );
    // All three printed sets are offered, so the player can switch which two come.
    expect(dialog.modulars.map((option) => option.id)).toEqual(["hydra_assault", "weap_master", "legions_of_hydra"]);
    expect(dialog.modulars.every((option) => !option.locked)).toBe(true);
    // The defaults are selected (order is the dialog's printed order, not the selection's tier ranking).
    expect([...dialog.modulars.filter((option) => option.rewardSet).map((option) => option.id)].sort()).toEqual(
      [...state.rewardSetIds].sort(),
    );
  });

  it("keeps a first play's module list fixed and its reward pair editable", () => {
    const state = openState(1, 2);
    state.encounterId = "crossbones";
    state.rewardSetIds = defaultRewardSetIdsOf("crossbones");
    const dialog = mapPageModelOf({ frame, state, glyph: null }).dialog!;
    expect(dialog.repeatLabel).toBeNull();
    expect(dialog.modularHeading).toBe("Modular sets");
    expect(dialog.modulars.map((option) => option.locked)).toEqual([false, false, false]);
  });

  it("sends the whole printed list on a first play and only the selection on a repeat", () => {
    const first = openState(1, 2);
    first.encounterId = "crossbones";
    first.rewardSetIds = defaultRewardSetIdsOf("crossbones");
    expect(isRepeatState(first)).toBe(false);
    expect(launchChoiceOf(first)).toMatchObject({
      modularSetIds: ["hydra_assault", "weap_master", "legions_of_hydra"],
      rewardModularSetIds: ["legions_of_hydra", "hydra_assault"],
    });

    const repeat = openState(1, 3);
    repeat.run = clearedRun(aRun(), 1, 3);
    repeat.encounterId = "ebony-maw";
    repeat.rewardSetIds = defaultRepeatSetIdsOf("ebony-maw");
    expect(isRepeatState(repeat)).toBe(true);
    // Ebony Maw prints two sets; a repeat may bring only one of them, and it pays alone.
    repeat.rewardSetIds = ["armies_of_titan"];
    expect(launchChoiceOf(repeat)).toMatchObject({
      modularSetIds: ["armies_of_titan"],
      rewardModularSetIds: ["armies_of_titan"],
    });
  });

  it("does not repeat an encounter whose DZ was only lost", () => {
    const state = openState(1, 2);
    state.run = { ...aRun(), history: [] };
    expect(isRepeatState(state)).toBe(false);
  });
});

/** Writes a hero into A1's Reality 01 document, as a completed recruit would. */
function withRecruit(run: EndeavorRun, tier: "B" | "A" | "S", hero: string): EndeavorRun {
  const agent = run.agents[0];
  return {
    ...run,
    agents: [
      {
        ...agent,
        heroDocument: {
          ...agent.heroDocument,
          1: { ...agent.heroDocument[1], [tier]: { recruit: cardId(hero) } },
        },
      },
      run.agents[1],
    ],
  };
}

describe("deploying a hero", () => {
  it("opens the dialog with each Agent's current hero and the heroes it recruited in the Reality", () => {
    const roster = tierCHeroesOf();
    const recruit = String(roster[2]!.id);
    const run = withRecruit(aRun(), "B", recruit);
    const state = mapStateFor();
    state.run = run;
    state.loading = false;
    state.openDz = { reality: 1, dz: 1 };
    state.encounterId = "rhino";
    state.heroIds = defaultHeroIdsOf(run, 1);

    const dialog = mapPageModelOf({ frame, state, glyph: null }).dialog!;
    expect(dialog.heroesHeading).toBe("Heroes");
    expect(dialog.heroesHint).toBe(
      "Each Agent names the hero commanding this Reality. Only heroes recruited here can be seated.",
    );
    const [first, second] = dialog.agents;
    expect(first!.label).toBe("Agent 1");
    expect(first!.options.map((option) => option.cardId)).toEqual([String(run.agents[0].identityCardId), recruit]);
    expect(first!.options.find((option) => option.selected)!.cardId).toBe(String(run.agents[0].identityCardId));
    expect(first!.deckLabel).toBe("40 counted cards");
    expect(first!.fixed).toBe(false);
    // Agent 2 has one hero here, so its row is information.
    expect(second!.options.map((option) => option.cardId)).toEqual([String(run.agents[1].identityCardId)]);
    expect(second!.fixed).toBe(true);
  });

  it("defaults to the hero the Agent last commanded at that Reality", () => {
    const roster = tierCHeroesOf();
    const recruit = String(roster[2]!.id);
    const run = withRecruit(aRun(), "B", recruit);
    const launched: EndeavorRun = {
      ...run,
      history: [
        ...run.history,
        {
          n: run.history.length + 1,
          at: NOW,
          kind: "launch",
          agent: "shared",
          result: "Launched rhino",
          detail: {
            nodeId: "run-1/R-01/DZ-1/1",
            reality: 1,
            dz: 1,
            attempt: 1,
            scenarioId: "rhino",
            modularSetIds: ["bomb_scare"],
            rewardModularSetIds: ["bomb_scare"],
            heroCardIds: [cardId(recruit), run.agents[1].identityCardId],
            seed: 1,
          },
        },
      ],
    };
    expect(defaultHeroIdsOf(launched, 1).A1).toBe(recruit);
  });

  it("sends the chosen heroes with the launch choice", () => {
    const roster = tierCHeroesOf();
    const recruit = String(roster[2]!.id);
    const run = withRecruit(aRun(), "B", recruit);
    const state = openState(1, 1);
    state.run = run;
    state.heroIds = { A1: recruit, A2: String(run.agents[1].identityCardId) };
    expect(launchChoiceOf(state)).toMatchObject({
      heroCardIds: [recruit, String(run.agents[1].identityCardId)],
    });
  });
});
