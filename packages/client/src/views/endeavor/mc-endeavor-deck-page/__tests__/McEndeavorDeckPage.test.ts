// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import { focusStopsOf } from "../../../../dom/element-stops.js";
import "../mc-endeavor-deck-page.js";
import {
  ENDEAVOR_DECK_EVENT,
  type EndeavorDeckEvent,
  type EndeavorDeckMasteryRowModel,
  type EndeavorDeckPageModel,
  type EndeavorDeckRowModel,
} from "../mc-endeavor-deck-page.types.js";

afterEach(() => document.body.replaceChildren());

const sorted = (el: Element): string[] => stopsOf(el).sort();

/** The page's stops in composed document order: the order the focus route walks them in. */
const ordered = (el: Element): string[] => [...focusStopsOf(el, () => ({ x: 0, y: 0, width: 1, height: 1 })).keys()];

const row = (over: Partial<EndeavorDeckRowModel>): EndeavorDeckRowModel => ({
  key: "identity:08002",
  cardId: "08002",
  name: "Dance of Death",
  quantity: 2,
  picture: null,
  note: "Signature card",
  asset: null,
  action: null,
  sell: null,
  ...over,
});

const masteryRow = (over: Partial<EndeavorDeckMasteryRowModel>): EndeavorDeckMasteryRowModel => ({
  key: "mastery:16150",
  cardId: "16150",
  name: "Brainstorm",
  unitCost: 1,
  picture: null,
  note: "Unit Cost 1",
  state: "possessed",
  action: { label: "Equip", move: "equip-mastery", disabled: null },
  ...over,
});

const model = (over: Partial<EndeavorDeckPageModel> = {}): EndeavorDeckPageModel => ({
  phone: false,
  topBar: { backLabel: "◂ Endeavor", backName: "Endeavor", title: "Decks", right: "8 Dec 2026", backGlyph: null },
  runName: "Black Widow & Hulk · 2026-12-08",
  tabs: [
    { agent: "A1", title: "Agent 1", heroName: "Black Widow", selected: true },
    { agent: "A2", title: "Agent 2", heroName: "Hulk", selected: false },
  ],
  agent: {
    agent: "A1",
    title: "Agent 1",
    heroName: "Black Widow",
    aspect: "Aggression",
    size: "40 counted cards (a deck holds 40–50; the identity and permanents do not count)",
    legal: true,
    legality: "Legal deck",
    deckHeading: "In the deck",
    generalHeading: "General Assets",
    deck: [
      row({ key: "identity:08002", cardId: "08002", name: "Dance of Death", quantity: 2 }),
      row({
        key: "deck:01087:-:package",
        cardId: "01087",
        name: "Haymaker",
        quantity: 1,
        note: "Package card",
        asset: { cardTier: null, source: "package" },
        action: { label: "Unequip", move: "unequip", disabled: "The deck has 39 counted cards." },
      }),
    ],
    general: [
      row({
        key: "general:01085:C:pool",
        cardId: "01085",
        name: "Emergency",
        quantity: 1,
        note: "Basic · Tier C",
        asset: { cardTier: "C", source: "pool" },
        action: { label: "Equip", move: "equip", disabled: null },
      }),
    ],
    deckEmpty: null,
    generalEmpty: null,
    masteryHeading: "Mastery loadout",
    masteryCapacity: "Mastery loadout: 1 of 3 Units",
    mastery: [
      masteryRow({
        cardId: "16150",
        name: "Brainstorm",
        unitCost: 1,
        note: "Unit Cost 1",
        state: "equipped",
        action: { label: "Unequip", move: "unequip-mastery", disabled: null },
      }),
      masteryRow({
        key: "mastery:16154",
        cardId: "16154",
        name: "Calculate the Odds",
        unitCost: 2,
        note: "Unit Cost 2",
      }),
      masteryRow({
        key: "mastery:16174",
        cardId: "16174",
        name: "Grand Strategy",
        unitCost: 7,
        note: "Unit Cost 7",
        state: "available",
        action: { label: "Take", move: "take-mastery", disabled: null },
      }),
    ],
  },
  confirm: null,
  error: null,
  failed: null,
  loading: false,
  reading: "Reading the deck.",
  ...over,
});

const heard = (el: Element, seen: EndeavorDeckEvent[]): void => {
  el.addEventListener(ENDEAVOR_DECK_EVENT, (event) => seen.push((event as CustomEvent<EndeavorDeckEvent>).detail));
};

describe("mc-endeavor-deck-page", () => {
  it("shows the run, the Agent tabs, both sections, the counted size and the legality line", async () => {
    const el = await mount("mc-endeavor-deck-page", { model: model() });
    const words = wordsOf(el);
    expect(words).toContain("Black Widow & Hulk · 2026-12-08");
    expect(words).toContain("Agent 1 · Black Widow");
    expect(words).toContain("Agent 2 · Hulk");
    expect(words).toContain("In the deck");
    expect(words).toContain("General Assets");
    expect(words).toContain("× 2");
    expect(words).toContain("40 counted cards (a deck holds 40–50; the identity and permanents do not count)");
    expect(words).toContain("Legal deck");
    // Each card is a gallery cell: the art, then the count and the move, with the name in its accessible label.
    expect(findAll(el, ".card").map((card) => card.getAttribute("aria-label"))).toContain(
      "Dance of Death ×2. Signature card",
    );
  });

  it("walks the stops in order: back, both tabs, then each row's action", async () => {
    const el = await mount("mc-endeavor-deck-page", { model: model() });
    expect(ordered(el)).toEqual([
      "back",
      "tab:A1",
      "tab:A2",
      "unequip:deck:01087:-:package",
      "equip:general:01085:C:pool",
      "unequip-mastery:mastery:16150",
      "equip-mastery:mastery:16154",
      "take-mastery:mastery:16174",
    ]);
  });

  it("shows the Mastery loadout section with its capacity and each card's Unit Cost", async () => {
    const el = await mount("mc-endeavor-deck-page", { model: model() });
    const words = wordsOf(el);
    expect(words).toContain("Mastery loadout");
    expect(words).toContain("Mastery loadout: 1 of 3 Units");
    expect(words).toContain("Unit Cost 1");
    expect(words).toContain("Unit Cost 7");
    expect(findAll(el, ".card").map((card) => card.getAttribute("aria-label"))).toContain("Brainstorm. Unit Cost 1");
  });

  it("raises one typed event per Mastery press, carrying the card it names", async () => {
    const el = await mount("mc-endeavor-deck-page", { model: model() });
    const seen: EndeavorDeckEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='unequip-mastery:mastery:16150']")[0]!.click();
    findAll(el, "[data-stop='equip-mastery:mastery:16154']")[0]!.click();
    findAll(el, "[data-stop='take-mastery:mastery:16174']")[0]!.click();
    expect(seen).toEqual([
      { type: "unequip-mastery", cardId: "16150" },
      { type: "equip-mastery", cardId: "16154" },
      { type: "take-mastery", cardId: "16174" },
    ]);
  });

  it("keeps a refused Mastery action dimmed with its reason", async () => {
    const base = model();
    const agent = base.agent!;
    const mastery = agent.mastery.map((candidate) =>
      candidate.cardId === "16154"
        ? { ...candidate, action: { label: "Equip", move: "equip-mastery" as const, disabled: "Over capacity." } }
        : candidate,
    );
    const el = await mount("mc-endeavor-deck-page", { model: { ...base, agent: { ...agent, mastery } } });
    const button = findAll(el, "[data-stop='equip-mastery:mastery:16154']")[0] as HTMLElement & {
      disabled: boolean;
      reason: string;
    };
    expect(button.disabled).toBe(true);
    expect(button.reason).toBe("Over capacity.");
  });

  it("raises one typed event per press, carrying the Asset a row names", async () => {
    const el = await mount("mc-endeavor-deck-page", { model: model() });
    const seen: EndeavorDeckEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='tab:A2']")[0]!.click();
    findAll(el, "[data-stop='equip:general:01085:C:pool']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([
      { type: "tab", agent: "A2" },
      { type: "equip", cardId: "01085", cardTier: "C", source: "pool" },
      { type: "back" },
    ]);
  });

  it("keeps a refused action in place, dimmed, and says why", async () => {
    const el = await mount("mc-endeavor-deck-page", { model: model() });
    const button = findAll(el, "[data-stop='unequip:deck:01087:-:package']")[0] as HTMLElement & {
      disabled: boolean;
      reason: string;
    };
    expect(button.disabled).toBe(true);
    expect(button.reason).toContain("39 counted cards");
    const seen: EndeavorDeckEvent[] = [];
    heard(el, seen);
    button.click();
    // A dimmed button does not raise its press: the screen never receives a move it would refuse.
    expect(seen).toEqual([]);
  });

  it("offers the sale under the move, carrying the Asset the row names", async () => {
    const base = model();
    const agent = base.agent!;
    const general = agent.general.map((row) => ({ ...row, sell: { label: "Sell · 100 XP", disabled: null } }));
    const el = await mount("mc-endeavor-deck-page", { model: { ...base, agent: { ...agent, general } } });
    const button = findAll(el, "[data-stop='sell:general:01085:C:pool']")[0] as HTMLElement & { label: string };
    expect(button.label).toBe("Sell · 100 XP");
    const seen: EndeavorDeckEvent[] = [];
    heard(el, seen);
    button.click();
    expect(seen).toEqual([{ type: "sell", cardId: "01085", cardTier: "C", source: "pool" }]);
  });

  it("asks the sale's one question with its two answers", async () => {
    const el = await mount("mc-endeavor-deck-page", {
      model: model({
        confirm: {
          question: "Sell Emergency for 100 XP? The copy returns to the Supply.",
          sellLabel: "Sell",
          keepLabel: "Keep",
        },
      }),
    });
    expect(findAll(el, ".confirm-question")[0]!.textContent).toContain("The copy returns to the Supply.");
    const seen: EndeavorDeckEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='confirm-sell']")[0]!.click();
    findAll(el, "[data-stop='keep-sell']")[0]!.click();
    expect(seen).toEqual([{ type: "confirm-sell" }, { type: "keep-sell" }]);
  });

  it("says a run it could not read, with the way back to the Helicarrier", async () => {
    const el = await mount("mc-endeavor-deck-page", {
      model: model({
        agent: null,
        tabs: [],
        runName: "",
        failed: { message: "This run could not be found.", backLabel: "Back to the Helicarrier" },
      }),
    });
    expect(wordsOf(el)).toContain("This run could not be found.");
    expect(sorted(el)).toEqual(["back", "status-back"]);
    const seen: EndeavorDeckEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='status-back']")[0]!.click();
    expect(seen).toEqual([{ type: "back" }]);
  });
});
