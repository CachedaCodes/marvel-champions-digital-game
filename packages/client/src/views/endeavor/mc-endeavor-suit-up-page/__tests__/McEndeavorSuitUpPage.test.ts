// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import "../mc-endeavor-suit-up-page.js";
import {
  ENDEAVOR_SUIT_UP_EVENT,
  type EndeavorAgentPanelModel,
  type EndeavorSuitUpEvent,
  type EndeavorSuitUpPageModel,
} from "../mc-endeavor-suit-up-page.types.js";

afterEach(() => document.body.replaceChildren());

const sorted = (el: Element): string[] => stopsOf(el).sort();

const HEROES = ["08001a", "16001a", "04001a", "10001a", "16029a", "01019a", "06001a", "25001a"] as const;

const panel = (agent: "A1" | "A2", over: Partial<EndeavorAgentPanelModel> = {}): EndeavorAgentPanelModel => ({
  agent,
  title: `Agent ${agent === "A1" ? 1 : 2}`,
  subtitle: "No hero or Aspect chosen yet",
  heroesHeading: "Hero",
  heroes: HEROES.map((id) => ({
    id,
    name: id,
    picture: null,
    selected: false,
    taken: false,
    takenLabel: null,
  })),
  aspectsHeading: "Aspect",
  aspects: [
    { id: "aggression", label: "Aggression", selected: false, taken: false, takenLabel: null },
    { id: "protection", label: "Protection", selected: false, taken: false, takenLabel: null },
  ],
  ...over,
});

const model = (over: Partial<EndeavorSuitUpPageModel> = {}): EndeavorSuitUpPageModel => ({
  phone: false,
  topBar: { backLabel: "◂ Endeavor", backName: "Endeavor", title: "Suit up", right: "Tier-C heroes", backGlyph: null },
  intro: "Pick two different Tier-C heroes: one takes Aggression, the other Protection.",
  agents: [panel("A1"), panel("A2")],
  problem: "Choose a hero and an Aspect for both Agents.",
  error: null,
  create: {
    label: "Create run",
    enabled: false,
    reason: "Choose a hero and an Aspect for both Agents.",
    busy: false,
    glyph: null,
  },
  ...over,
});

describe("mc-endeavor-suit-up-page", () => {
  it("draws both Agent panels with the eight heroes and two Aspects each, and Create run", async () => {
    const el = await mount("mc-endeavor-suit-up-page", { model: model() });
    const stops = sorted(el);
    expect(stops).toHaveLength(1 + 2 * (HEROES.length + 2) + 1);
    expect(stops).toContain("back");
    expect(stops).toContain("hero:A1:08001a");
    expect(stops).toContain("hero:A2:25001a");
    expect(stops).toContain("aspect:A1:aggression");
    expect(stops).toContain("aspect:A2:protection");
    expect(stops).toContain("create");
    expect(wordsOf(el)).toContain("Pick two different Tier-C heroes");
    expect(findAll(el, "mc-press-card")).toHaveLength(2 * (HEROES.length + 2));
  });

  it("keeps Create run unavailable until the model says the choices are valid", async () => {
    const off = await mount("mc-endeavor-suit-up-page", { model: model() });
    expect(findAll(off, "mc-button[disabled]").length).toBeGreaterThan(0);
    expect(wordsOf(off)).toContain("Choose a hero and an Aspect for both Agents.");

    const on = await mount("mc-endeavor-suit-up-page", {
      model: model({
        problem: null,
        create: { label: "Create run", enabled: true, reason: null, busy: false, glyph: null },
      }),
    });
    expect(findAll(on, "mc-button[disabled]")).toHaveLength(0);
  });

  it("raises the Agent, hero and Aspect a tile stands for, and Create run", async () => {
    const el = await mount("mc-endeavor-suit-up-page", {
      model: model({ create: { label: "Create run", enabled: true, reason: null, busy: false, glyph: null } }),
    });
    const seen: EndeavorSuitUpEvent[] = [];
    el.addEventListener(ENDEAVOR_SUIT_UP_EVENT, (event) =>
      seen.push((event as CustomEvent<EndeavorSuitUpEvent>).detail),
    );
    findAll(el, "[data-stop='hero:A2:04001a']")[0]!.click();
    findAll(el, "[data-stop='aspect:A1:protection']")[0]!.click();
    findAll(el, "[data-stop='create']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([
      { type: "pick-hero", agent: "A2", hero: "04001a" },
      { type: "pick-aspect", agent: "A1", aspect: "protection" },
      { type: "create" },
      { type: "back" },
    ]);
  });

  it("shows a hero the other Agent has dimmed, with the reason, and takes no press on it", async () => {
    const el = await mount("mc-endeavor-suit-up-page", {
      model: model({
        agents: [
          panel("A1"),
          panel("A2", {
            heroes: HEROES.map((id) => ({
              id,
              name: id,
              picture: null,
              selected: false,
              taken: id === "08001a",
              takenLabel: id === "08001a" ? "Agent 1 has this hero" : null,
            })),
          }),
        ],
      }),
    });
    const tile = findAll(el, "[data-stop='hero:A2:08001a']")[0]!;
    expect(tile.hasAttribute("disabled")).toBe(true);
    expect(wordsOf(el)).toContain("Agent 1 has this hero");
    const seen: EndeavorSuitUpEvent[] = [];
    el.addEventListener(ENDEAVOR_SUIT_UP_EVENT, (event) =>
      seen.push((event as CustomEvent<EndeavorSuitUpEvent>).detail),
    );
    tile.click();
    expect(seen).toEqual([]);
  });
});
