// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, settle, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import "../mc-endeavor-map-page.js";
import {
  ENDEAVOR_MAP_EVENT,
  type EndeavorLaunchDialogModel,
  type EndeavorMapEvent,
  type EndeavorMapPageModel,
} from "../mc-endeavor-map-page.types.js";

afterEach(() => document.body.replaceChildren());

const cells = (reality: number) =>
  Array.from({ length: 10 }, (_, index) => {
    const dz = index + 1;
    const playable = reality === 1 && dz <= 3;
    return {
      reality,
      dz,
      tier: "C" as const,
      label: `DZ-${dz}`,
      difficulty: "Standard",
      difficultyKind: "standard" as const,
      xp: "200 XP",
      reward: "200 XP · L-2 · L-1 · L-1",
      playable,
      lockedLabel: playable ? null : "Locked",
      clearedLabel: null,
      selected: false,
    };
  });

const dialog = (over: Partial<EndeavorLaunchDialogModel> = {}): EndeavorLaunchDialogModel => ({
  heading: "Reality 01 · DZ-2",
  repeatLabel: null,
  difficulty: "Standard",
  reward: "250 XP · L-2 · L-2 · L-1",
  picture: { src: "/art/scenarios/rhino/villain.jpg" },
  heroesHeading: "Heroes",
  heroesHint: "Each Agent names the hero commanding this Reality.",
  agents: [
    {
      agent: "A1",
      label: "Agent 1",
      heroName: "She-Hulk",
      tierLabel: "Tier C",
      deckLabel: "40 counted cards",
      options: [{ cardId: "25001a", name: "She-Hulk", tierLabel: "Tier C", selected: true }],
      locked: true,
    },
    {
      agent: "A2",
      label: "Agent 2",
      heroName: "Hulk",
      tierLabel: "Tier C",
      deckLabel: "40 counted cards",
      options: [{ cardId: "01050a", name: "Hulk", tierLabel: "Tier C", selected: true }],
      locked: true,
    },
  ],
  encountersHeading: "Encounter",
  encounters: [
    { id: "absorbing-man", name: "Absorbing Man", selected: true, optional: false },
    { id: "crossbones", name: "Crossbones", selected: false, optional: false },
  ],
  optionalLabel: "optional",
  modularHeading: "Modular sets",
  modularHint: null,
  modulars: [
    {
      id: "hydra_patrol",
      name: "Hydra Patrol",
      tier: "M-3",
      tierLabel: "Tier M-3",
      rewardSet: true,
      locked: true,
    },
  ],
  rewardSetLabel: "Reward",
  launch: { label: "Launch encounter", enabled: true, reason: null, busy: false },
  closeLabel: "Cancel",
  ...over,
});

const model = (over: Partial<EndeavorMapPageModel> = {}): EndeavorMapPageModel => ({
  phone: false,
  topBar: { backLabel: "◂ Endeavor", backName: "Endeavor", title: "Reality map", right: "9 Dec 2026", backGlyph: null },
  intro: "Every Reality and Drop Zone of the campaign.",
  tiers: [
    { tier: "C", label: "Tier-C heroes", span: 3, dzs: [1, 2, 3] },
    { tier: "B", label: "Tier-B heroes", span: 2, dzs: [4, 5] },
    { tier: "A", label: "Tier-A heroes", span: 3, dzs: [6, 7, 8] },
    { tier: "S", label: "Tier-S heroes", span: 2, dzs: [9, 10] },
  ],
  realities: [
    { number: 1, label: "Reality 01 · Earth-616", cells: cells(1) },
    { number: 2, label: "Reality 02 · Earth-1610", cells: cells(2) },
  ],
  dialog: null,
  error: null,
  failed: null,
  loading: false,
  reading: "Reading the run.",
  ...over,
});

describe("mc-endeavor-map-page", () => {
  it("draws the tier bands and both Reality rows, with only the playable DZs pressable", async () => {
    const el = await mount("mc-endeavor-map-page", { model: model() });
    const stops = stopsOf(el).sort();
    expect(stops).toContain("dz:1:1");
    expect(stops).toContain("dz:1:10");
    expect(stops).toContain("dz:2:1");
    const locked = findAll(el, "[data-stop='dz:1:4']")[0]!;
    expect(locked.hasAttribute("disabled")).toBe(true);
    expect(wordsOf(el)).toContain("Tier-C heroes");
    expect(wordsOf(el)).toContain("Reality 02 · Earth-1610");
    expect(wordsOf(el)).toContain("Locked");
    expect(findAll(el, "mc-press-card.dz")).toHaveLength(20);
  });

  it("raises the Reality and DZ of a press, and nothing for a locked one", async () => {
    const el = await mount("mc-endeavor-map-page", { model: model() });
    const seen: EndeavorMapEvent[] = [];
    el.addEventListener(ENDEAVOR_MAP_EVENT, (event) => seen.push((event as CustomEvent<EndeavorMapEvent>).detail));
    findAll(el, "[data-stop='dz:1:2']")[0]!.click();
    findAll(el, "[data-stop='dz:1:4']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([{ type: "open-dz", reality: 1, dz: 2 }, { type: "back" }]);
  });

  it("shows one Hero Tier at a time on a phone, each with only its own columns", async () => {
    const el = await mount("mc-endeavor-map-page", { model: model({ phone: true }) });
    // The printed band gives way to four tabs; the first Reality starts on Tier C, which holds DZ-1 to DZ-3.
    expect(findAll(el, "[role='tab']").map((tab) => tab.getAttribute("data-stop"))).toEqual([
      "tier:C",
      "tier:B",
      "tier:A",
      "tier:S",
    ]);
    expect(findAll(el, ".tier-band")).toHaveLength(0);
    expect(findAll(el, ".reality")[0]!.querySelectorAll(".dz")).toHaveLength(3);

    findAll(el, "[data-stop='tier:B']")[0]!.click();
    await settle(el);
    expect(findAll(el, ".reality")[0]!.querySelectorAll(".dz")).toHaveLength(2);
    expect(findAll(el, "[data-stop='dz:1:4']")).toHaveLength(1);
    expect(findAll(el, "[data-stop='dz:1:1']")).toHaveLength(0);
  });

  it("draws the launch dialog with its encounters, modular sets and two answers", async () => {
    const el = await mount("mc-endeavor-map-page", {
      model: model({
        dialog: dialog({
          modulars: [
            {
              id: "hydra_assault",
              name: "Hydra Assault",
              tier: "M-2",
              tierLabel: "Tier M-2",
              rewardSet: true,
              locked: false,
            },
            {
              id: "weap_master",
              name: "Weapon Master",
              tier: "M-2",
              tierLabel: "Tier M-2",
              rewardSet: false,
              locked: false,
            },
          ],
          modularHint: "Every printed set is in play.",
        }),
      }),
    });
    const stops = stopsOf(el).sort();
    expect(stops).toContain("encounter:absorbing-man");
    expect(stops).toContain("encounter:crossbones");
    expect(stops).toContain("reward:hydra_assault");
    expect(stops).toContain("launch");
    expect(stops).toContain("close-map");
    expect(wordsOf(el)).toContain("Reality 01 · DZ-2");
    expect(wordsOf(el)).toContain("250 XP · L-2 · L-2 · L-1");
    expect(wordsOf(el)).toContain("Tier M-2");
    expect(wordsOf(el)).toContain("Every printed set is in play.");

    const seen: EndeavorMapEvent[] = [];
    el.addEventListener(ENDEAVOR_MAP_EVENT, (event) => seen.push((event as CustomEvent<EndeavorMapEvent>).detail));
    findAll(el, "[data-stop='encounter:crossbones']")[0]!.click();
    findAll(el, "[data-stop='reward:weap_master']")[0]!.click();
    findAll(el, "[data-stop='launch']")[0]!.click();
    findAll(el, "[data-stop='close-map']")[0]!.click();
    expect(seen).toEqual([
      { type: "pick-encounter", scenarioId: "crossbones" },
      { type: "toggle-reward-set", setId: "weap_master" },
      { type: "launch" },
      { type: "close" },
    ]);
  });

  it("marks a cleared Drop Zone on its tile", async () => {
    const clearedCells = cells(1).map((cell) => (cell.dz === 2 ? { ...cell, clearedLabel: "Cleared" } : cell));
    const el = await mount("mc-endeavor-map-page", {
      model: model({ realities: [{ number: 1, label: "Reality 01 · Earth-616", cells: clearedCells }] }),
    });
    expect(wordsOf(el)).toContain("Cleared");
    expect(findAll(el, ".dz-cleared")).toHaveLength(1);
  });

  it("marks a repeat play in the dialog and names the sets as the ones to bring", async () => {
    const el = await mount("mc-endeavor-map-page", {
      model: model({
        dialog: dialog({
          repeatLabel: "Repeat play",
          modularHeading: "Repeat play: modular sets",
          modularHint: "A repeat play brings one or two of these sets.",
          modulars: [
            {
              id: "hydra_assault",
              name: "Hydra Assault",
              tier: "M-2",
              tierLabel: "Tier M-2",
              rewardSet: true,
              locked: false,
            },
            {
              id: "legions_of_hydra",
              name: "Legions of Hydra",
              tier: "M-5",
              tierLabel: "Tier M-5",
              rewardSet: false,
              locked: false,
            },
          ],
        }),
      }),
    });
    const words = wordsOf(el);
    expect(words).toContain("Repeat play");
    expect(words).toContain("Repeat play: modular sets");
    expect(words).toContain("A repeat play brings one or two of these sets.");
  });

  it("shows each Agent's Deploy row and presses another hero to seat it", async () => {
    const el = await mount("mc-endeavor-map-page", {
      model: model({
        dialog: dialog({
          agents: [
            {
              agent: "A1",
              label: "Agent 1",
              heroName: "Black Widow",
              tierLabel: "Tier C",
              deckLabel: "40 counted cards",
              options: [
                { cardId: "08001a", name: "Black Widow", tierLabel: "Tier C", selected: true },
                { cardId: "04001a", name: "Hawkeye", tierLabel: "Tier C", selected: false },
              ],
              locked: false,
            },
            {
              agent: "A2",
              label: "Agent 2",
              heroName: "Groot",
              tierLabel: "Tier C",
              deckLabel: "40 counted cards",
              options: [{ cardId: "16001a", name: "Groot", tierLabel: "Tier C", selected: true }],
              locked: true,
            },
          ],
        }),
      }),
    });
    const words = wordsOf(el);
    expect(words).toContain("Heroes");
    expect(words).toContain("Agent 1");
    expect(words).toContain("Black Widow");
    expect(words).toContain("Hawkeye");
    expect(words).toContain("40 counted cards");
    const stops = stopsOf(el).sort();
    expect(stops).toContain("agent:A1:08001a");
    expect(stops).toContain("agent:A1:04001a");
    // One hero is information: Agent 2's row is not a stop.
    expect(stops).not.toContain("agent:A2:16001a");

    const seen: EndeavorMapEvent[] = [];
    el.addEventListener(ENDEAVOR_MAP_EVENT, (event) => seen.push((event as CustomEvent<EndeavorMapEvent>).detail));
    findAll(el, "[data-stop='agent:A1:04001a']")[0]!.click();
    expect(seen).toEqual([{ type: "seat-hero", agent: "A1", cardId: "04001a" }]);
  });

  it("holds Launch when the model says why", async () => {
    const el = await mount("mc-endeavor-map-page", {
      model: model({
        dialog: dialog({
          launch: { label: "Launch encounter", enabled: false, reason: "Choose an encounter.", busy: false },
        }),
      }),
    });
    expect(findAll(el, "mc-button[data-stop='launch']")[0]!.hasAttribute("disabled")).toBe(true);
    expect(wordsOf(el)).toContain("Choose an encounter.");
  });

  it("shows a missing run and its way back", async () => {
    const el = await mount("mc-endeavor-map-page", {
      model: model({
        realities: [],
        failed: { message: "This run could not be found.", backLabel: "Back to the Helicarrier" },
      }),
    });
    expect(findAll(el, "mc-campaign-status")).toHaveLength(1);
    expect(findAll(el, "mc-press-card.dz")).toHaveLength(0);
  });
});
