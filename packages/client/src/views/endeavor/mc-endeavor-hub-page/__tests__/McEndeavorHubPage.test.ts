// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { cardId } from "@mc/content";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import { focusStopsOf } from "../../../../dom/element-stops.js";
import "../mc-endeavor-hub-page.js";
import {
  ENDEAVOR_HUB_EVENT,
  type EndeavorHubEvent,
  type EndeavorHubPageModel,
  type EndeavorLearnModel,
  type EndeavorResearchModel,
  type EndeavorShopSpaceModel,
  type EndeavorTradeModel,
} from "../mc-endeavor-hub-page.types.js";

afterEach(() => document.body.replaceChildren());

const sorted = (el: Element): string[] => stopsOf(el).sort();

/** The page's stops in composed document order: the order the focus route walks them in. */
const ordered = (el: Element): string[] => [...focusStopsOf(el, () => ({ x: 0, y: 0, width: 1, height: 1 })).keys()];

const space = (over: Partial<EndeavorShopSpaceModel>): EndeavorShopSpaceModel => ({
  tier: "B",
  tierLabel: "Tier B",
  cost: "250 XP",
  state: "unrestocked",
  label: "Not restocked yet",
  cardId: null,
  picture: null,
  aspect: null,
  choose: null,
  buyer: null,
  buy: null,
  ...over,
});

const model = (over: Partial<EndeavorHubPageModel> = {}): EndeavorHubPageModel => ({
  phone: false,
  topBar: { backLabel: "◂ Endeavor", backName: "Endeavor", title: "Endeavor", right: "8 Dec 2026", backGlyph: null },
  kicker: "S.H.I.E.L.D. Helicarrier",
  runName: "Black Widow & Hulk · 2026-12-08",
  world: "Reality 01 · Earth-616",
  agentsHeading: "Agents",
  learn: null,
  research: null,
  trade: null,
  map: { label: "Reality map" },
  agents: [
    {
      agent: "A1",
      title: "Agent 1",
      heroName: "Black Widow",
      cardId: "08001a",
      picture: null,
      aspect: { id: "aggression", label: "Aggression" },
      openDeck: "Open the deck",
      resources: [
        { id: "xp", text: "XP 0" },
        { id: "assets", text: "Assets 25" },
        { id: "clearance", text: "Commander 02" },
      ],
    },
    {
      agent: "A2",
      title: "Agent 2",
      heroName: "Hulk",
      cardId: "10001a",
      picture: null,
      aspect: { id: "protection", label: "Protection" },
      openDeck: "Open the deck",
      resources: [
        { id: "xp", text: "XP 0" },
        { id: "assets", text: "Assets 30" },
        { id: "clearance", text: "No specialization" },
      ],
    },
  ],
  shop: {
    heading: "Helicarrier shop",
    tierWord: "Tier",
    spaces: [
      space({ tier: "B", tierLabel: "Tier B", cost: "250 XP" }),
      space({
        tier: "A",
        tierLabel: "Tier A",
        cost: "500 XP",
        state: "offered",
        label: "Med Team",
        cardId: "01080",
        picture: { src: "/card-art/core/01080.png" },
        aspect: { id: "protection", label: "Protection" },
      }),
      space({
        tier: "S",
        tierLabel: "Tier S",
        cost: "1,000 XP",
        state: "unresolved",
        label: "Rolled a 6: your choice",
        choose: { label: "Choose the Aspect" },
      }),
    ],
    restock: { label: "Restock", glyph: null },
  },
  settlement: null,
  debrief: null,
  undo: null,
  confirmUndo: null,
  confirmRestock: null,
  confirmBuy: null,
  choice: null,
  decks: { label: "Decks" },
  hero: { label: "H.E.R.O. document" },
  clearance: { label: "Clearance" },
  log: { label: "Run log" },
  deleteRun: { label: "Delete run" },
  confirmingDelete: false,
  ask: "Delete this run and both Agents? It can't be undone.",
  keepLabel: "Keep run",
  confirmDeleteLabel: "Delete run",
  error: null,
  failed: null,
  loading: false,
  reading: "Reading the run…",
  ...over,
});

const heard = (el: Element, seen: EndeavorHubEvent[]): void => {
  el.addEventListener(ENDEAVOR_HUB_EVENT, (event) => seen.push((event as CustomEvent<EndeavorHubEvent>).detail));
};

describe("mc-endeavor-hub-page", () => {
  it("shows the run, both Agents and the three shop spaces (tier, cost, offer or state, Aspect)", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model() });
    const words = wordsOf(el);
    expect(words).toContain("S.H.I.E.L.D. Helicarrier");
    expect(words).toContain("Black Widow & Hulk · 2026-12-08");
    expect(words).toContain("Reality 01 · Earth-616");
    expect(words).toContain("Black Widow");
    expect(words).toContain("XP 0");
    expect(words).toContain("Helicarrier shop");
    for (const tier of ["B Tier", "A Tier", "S Tier"]) expect(words).toContain(tier);
    for (const cost of ["250 XP", "500 XP", "1,000 XP"]) expect(words).toContain(cost);
    expect(words).toContain("Not restocked yet");
    expect(words).toContain("Med Team");
    expect(words).toContain("Protection");
    expect(words).toContain("Rolled a 6: your choice");
    expect(words).toContain("Choose the Aspect");
    // Back, the two Agent plates (each opens its Agent's deck), the waiting space's own action, then the action bar's.
    expect(ordered(el)).toEqual([
      "back",
      "decks:A1",
      "decks:A2",
      "log",
      "choose-aspect:S",
      "map",
      "hero",
      "clearance",
      "decks",
      "restock",
      "delete-run",
    ]);
  });

  it("gives a pending draft the shop's place and raises the way to its Aftermath", async () => {
    const el = await mount("mc-endeavor-hub-page", {
      model: model({
        shop: null,
        map: null,
        settlement: {
          heading: "Encounter to settle",
          encounter: "Breakout",
          line: "Reality 01 · DZ-1 · Attempt 1",
          label: "Show the Aftermath",
          picture: { src: "/art/scenarios/breakout/villain.jpg" },
        },
      }),
    });
    const words = wordsOf(el);
    expect(words).toContain("Encounter to settle");
    expect(words).toContain("Breakout");
    expect(words).toContain("Reality 01 · DZ-1 · Attempt 1");
    expect(words).toContain("Show the Aftermath");
    expect(words).not.toContain("Helicarrier shop");
    expect(ordered(el)).toEqual([
      "back",
      "decks:A1",
      "decks:A2",
      "log",
      "show-aftermath",
      "hero",
      "clearance",
      "decks",
      "delete-run",
    ]);

    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='show-aftermath']")[0]!.click();
    expect(seen).toEqual([{ type: "show-aftermath" }]);
  });

  it("carries the offered card's id on its face, so the desktop hover opens the card", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model() });
    const tiles = findAll(el, "mc-picture-tile").map((tile) => tile.getAttribute("card-id"));
    expect(tiles).toContain("01080");
    expect(findAll(el, ".shop mc-aspect-chip").map((chip) => chip.getAttribute("label"))).toEqual(["Protection"]);
  });

  it("sets the run on the manual's band: the caption, the ribbon, the Reality stamp and the seal", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model() });
    expect(findAll(el, ".band .kicker")[0]?.textContent?.trim()).toBe("S.H.I.E.L.D. Helicarrier");
    expect(findAll(el, ".band .run-name")[0]?.textContent?.trim()).toBe("Black Widow & Hulk · 2026-12-08");
    expect(findAll(el, ".band .world")[0]?.textContent?.trim()).toBe("Reality 01 · Earth-616");
    expect(findAll(el, "svg.seal")).toHaveLength(1);
  });

  it("draws each Agent as a character plate that opens that Agent's deck", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model() });
    expect(findAll(el, ".agent")).toHaveLength(2);
    expect(findAll(el, ".agent .portrait mc-picture-tile").map((tile) => tile.getAttribute("card-id"))).toEqual([
      "08001a",
      "10001a",
    ]);
    expect(findAll(el, ".agent mc-aspect-chip").map((chip) => chip.getAttribute("aspect"))).toEqual([
      "aggression",
      "protection",
    ]);
    // The resource strip: each Agent's boxed counts, in order, over the shared stat-tile kit.
    expect(findAll(el, "mc-stat-tiles")).toHaveLength(2);
    expect(findAll(el, "mc-stat-tile").map((tile) => (tile as HTMLElement & { text: string }).text)).toEqual([
      "XP 0",
      "Assets 25",
      "Commander 02",
      "XP 0",
      "Assets 30",
      "No specialization",
    ]);
    // The plate is one button: its accessible name carries the strip's words, or a screen reader hears only the deck.
    expect(findAll(el, ".agent")[0]?.getAttribute("aria-label")).toBe(
      "Agent 1: Black Widow. XP 0, Assets 25, Commander 02. Open the deck",
    );

    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='decks:A2']")[0]!.click();
    expect(seen).toEqual([{ type: "decks", agent: "A2" }]);
  });

  it("marks a space with nothing to offer with its tier on an empty well", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model() });
    // Tier B has no offer yet: its state is on the top row, its tier watermarks the well. Tier S rolled a 6.
    expect(findAll(el, ".well .well-mark").map((mark) => mark.textContent?.trim())).toEqual(["B"]);
    expect(findAll(el, ".well .roll").map((roll) => roll.textContent?.trim())).toEqual(["6"]);
    expect(findAll(el, ".well mc-picture-tile")).toHaveLength(0);
  });

  it("asks before restocking: Keep shop and Restock over the page, and says each press", async () => {
    const el = await mount("mc-endeavor-hub-page", {
      model: model({
        confirmRestock: {
          heading: "Restock the shop?",
          body: "One D6 per space decides the Aspect it offers.",
          keepLabel: "Keep shop",
          confirmLabel: "Restock",
        },
      }),
    });
    expect(wordsOf(el)).toContain("One D6 per space decides the Aspect it offers.");
    expect(ordered(el)).toEqual([
      "back",
      "decks:A1",
      "decks:A2",
      "log",
      "choose-aspect:S",
      "map",
      "hero",
      "clearance",
      "decks",
      "restock",
      "delete-run",
      "keep-shop",
      "confirm-restock",
    ]);
    const prompt = findAll(el, "mc-confirm-prompt")[0]!;
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    for (const key of ["keep-shop", "confirm-restock"])
      prompt.dispatchEvent(new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "keep-shop" }, { type: "confirm-restock" }]);
  });

  it("asks with 'Your Choice': the five pool Aspects and a way out, each a stop", async () => {
    const el = await mount("mc-endeavor-hub-page", {
      model: model({
        choice: {
          tier: "S",
          heading: "Your Choice",
          intro: "Tier S rolled a 6. Pick the Aspect its offer draws from.",
          closeLabel: "Cancel",
          aspects: [
            { id: "basic", label: "Basic" },
            { id: "protection", label: "Protection" },
            { id: "leadership", label: "Leadership" },
            { id: "aggression", label: "Aggression" },
            { id: "justice", label: "Justice" },
          ],
        },
      }),
    });
    const words = wordsOf(el);
    expect(words).toContain("Your Choice");
    expect(words).toContain("Tier S rolled a 6. Pick the Aspect its offer draws from.");
    for (const aspect of ["Basic", "Protection", "Leadership", "Aggression", "Justice"])
      expect(words).toContain(aspect);
    expect(ordered(el)).toEqual([
      "back",
      "decks:A1",
      "decks:A2",
      "log",
      "choose-aspect:S",
      "map",
      "hero",
      "clearance",
      "decks",
      "restock",
      "delete-run",
      "aspect:basic",
      "aspect:protection",
      "aspect:leadership",
      "aspect:aggression",
      "aspect:justice",
      "close-choice",
    ]);
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='aspect:justice']")[0]!.click();
    findAll(el, "[data-stop='close-choice']")[0]!.click();
    expect(seen).toEqual([{ type: "pick-aspect", tier: "S", aspect: "justice" }, { type: "keep-shop" }]);
  });

  it("closes 'Your Choice' on its scrim without choosing anything", async () => {
    const el = await mount("mc-endeavor-hub-page", {
      model: model({
        choice: {
          tier: "B",
          heading: "Your Choice",
          intro: "Tier B rolled a 6.",
          closeLabel: "Cancel",
          aspects: [{ id: "basic", label: "Basic" }],
        },
      }),
    });
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    findAll(el, "mc-dialog")[0]!.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "keep-shop" }]);
  });

  it("says a shop write that failed, above the bar", async () => {
    const el = await mount("mc-endeavor-hub-page", {
      model: model({ error: "This run changed elsewhere. The shop was reloaded: check it before acting again." }),
    });
    expect(wordsOf(el)).toContain("This run changed elsewhere.");
  });

  it("asks before deleting the run: Keep run and Delete run in place of the actions", async () => {
    const base = model();
    // The page model takes the shop's action away while the delete question is up, as the bar loses Restock.
    const shop = base.shop && { ...base.shop, spaces: base.shop.spaces.map((space) => ({ ...space, choose: null })) };
    const el = await mount("mc-endeavor-hub-page", { model: { ...base, confirmingDelete: true, shop } });
    expect(wordsOf(el)).toContain("Delete this run and both Agents? It can't be undone.");
    expect(sorted(el)).toEqual(["back", "confirm-delete", "decks:A1", "decks:A2", "keep-run", "log"]);
  });

  it("offers a Buyer selector and a Buy on an offer, each a stop, and asks before buying", async () => {
    const base = model();
    const offered: EndeavorShopSpaceModel = space({
      tier: "A",
      tierLabel: "Tier A",
      cost: "500 XP",
      state: "offered",
      label: "Med Team",
      cardId: "01080",
      picture: { src: "/card-art/core/01080.png" },
      aspect: { id: "protection", label: "Protection" },
      buyer: {
        label: "Buy for",
        options: [
          { agent: "A1", label: "Agent 1", selected: true },
          { agent: "A2", label: "Agent 2", selected: false },
        ],
      },
      buy: { label: "Buy", disabled: null },
    });
    const shop = base.shop && { ...base.shop, spaces: [base.shop.spaces[0]!, offered, base.shop.spaces[2]!] };
    const el = await mount("mc-endeavor-hub-page", {
      model: model({
        shop,
        confirmBuy: {
          heading: "Buy this Asset?",
          body: "Med Team goes to Agent 1's General Assets for 500 XP.",
          keepLabel: "Keep shop",
          confirmLabel: "Buy",
        },
      }),
    });
    expect(wordsOf(el)).toContain("Buy for");
    expect(wordsOf(el)).toContain("Med Team goes to Agent 1's General Assets for 500 XP.");
    expect(ordered(el)).toContain("buyer:A:A2");
    expect(ordered(el)).toContain("buy:A");
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='buyer:A:A2']")[0]!.click();
    findAll(el, "[data-stop='buy:A']")[0]!.click();
    expect(seen).toEqual([
      { type: "choose-buyer", tier: "A", agent: "A2" },
      { type: "buy", tier: "A" },
    ]);
    const prompt = findAll(el, "mc-confirm-prompt")[0]!;
    for (const key of ["keep-buy", "confirm-buy"])
      prompt.dispatchEvent(new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true }));
    expect(seen.slice(2)).toEqual([{ type: "keep-buy" }, { type: "confirm-buy" }]);
  });

  it("offers the two Aspects and asks before paying for one", async () => {
    const learn: EndeavorLearnModel = {
      heading: "Learn an Aspect",
      intro: "Justice or Leadership, once each per Agent.",
      agents: [
        {
          agent: "A1",
          title: "Agent 1",
          xp: "XP 5,000",
          offers: [
            { aspect: "justice", label: "Learn Justice · 2,500 XP", disabled: null },
            {
              aspect: "leadership",
              label: "Learn Leadership · 2,500 XP",
              disabled: "Agent 1 already has Leadership unlocked.",
            },
          ],
        },
      ],
      confirm: null,
    };
    const el = await mount("mc-endeavor-hub-page", { model: model({ learn }) });
    const justice = findAll(el, "[data-stop='learn:A1:justice']")[0] as HTMLElement & { label: string };
    expect(justice.label).toBe("Learn Justice · 2,500 XP");
    const leadership = findAll(el, "[data-stop='learn:A1:leadership']")[0] as HTMLElement & {
      disabled: boolean;
      reason: string;
    };
    expect(leadership.disabled).toBe(true);
    expect(leadership.reason).toContain("already has Leadership");
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    justice.click();
    expect(seen).toEqual([{ type: "learn", agent: "A1", aspect: "justice" }]);
  });

  it("shows the Aspect question and raises its two answers", async () => {
    const learn: EndeavorLearnModel = {
      heading: "Learn an Aspect",
      intro: "",
      agents: [],
      confirm: {
        heading: "Learn an Aspect",
        body: "Agent 1 spends 2,500 XP to learn Justice.",
        keepLabel: "Keep",
        confirmLabel: "Learn it",
      },
    };
    const el = await mount("mc-endeavor-hub-page", { model: model({ learn }) });
    const prompt = findAll(el, "mc-confirm-prompt")[0]!;
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    for (const key of ["keep-learn", "confirm-learn"])
      prompt.dispatchEvent(new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "keep-learn" }, { type: "confirm-learn" }]);
  });

  it("offers a bundle per unlocked Aspect and raises its press", async () => {
    const research: EndeavorResearchModel = {
      heading: "Research and Development",
      intro: "750 XP buys a bundle of one unlocked Aspect from the Supply.",
      agents: [
        {
          agent: "A1",
          title: "Agent 1",
          xp: "XP 5,000",
          offers: [
            { aspect: "basic", label: "R&D · Basic · 750 XP", disabled: null },
            {
              aspect: "aggression",
              label: "R&D · Aggression · 750 XP",
              disabled: "Agent 1 has 0 XP; an R&D bundle costs 750.",
            },
          ],
        },
      ],
      confirm: null,
    };
    const el = await mount("mc-endeavor-hub-page", { model: model({ research }) });
    const words = wordsOf(el);
    expect(words).toContain("Research and Development");
    expect(words).toContain("750 XP buys a bundle of one unlocked Aspect from the Supply.");
    const basic = findAll(el, "[data-stop='research:A1:basic']")[0] as HTMLElement & { label: string };
    expect(basic.label).toBe("R&D · Basic · 750 XP");
    const aggression = findAll(el, "[data-stop='research:A1:aggression']")[0] as HTMLElement & {
      disabled: boolean;
      reason: string;
    };
    expect(aggression.disabled).toBe(true);
    expect(aggression.reason).toContain("an R&D bundle costs 750");
    expect(ordered(el)).toContain("research:A1:basic");
    expect(ordered(el)).toContain("research:A1:aggression");

    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    basic.click();
    expect(seen).toEqual([{ type: "research", agent: "A1", aspect: "basic" }]);
  });

  it("shows the R&D question and raises its two answers", async () => {
    const research: EndeavorResearchModel = {
      heading: "Research and Development",
      intro: "",
      agents: [],
      confirm: {
        heading: "Research and Development",
        body: "Agent 1 spends 750 XP on an R&D bundle of Basic.",
        keepLabel: "Keep",
        confirmLabel: "Buy bundle",
      },
    };
    const el = await mount("mc-endeavor-hub-page", { model: model({ research }) });
    const prompt = findAll(el, "mc-confirm-prompt")[0]!;
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    for (const key of ["keep-research", "confirm-research"])
      prompt.dispatchEvent(new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "keep-research" }, { type: "confirm-research" }]);
  });

  it("raises one typed event for each press", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model() });
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='choose-aspect:S']")[0]!.click();
    findAll(el, "[data-stop='log']")[0]!.click();
    findAll(el, "[data-stop='clearance']")[0]!.click();
    findAll(el, "[data-stop='restock']")[0]!.click();
    findAll(el, "[data-stop='delete-run']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([
      { type: "choose-aspect", tier: "S" },
      { type: "log" },
      { type: "clearance" },
      { type: "restock" },
      { type: "delete-run" },
      { type: "back" },
    ]);
  });

  it("says a run it could not read, with the way back to the shelf", async () => {
    const el = await mount("mc-endeavor-hub-page", {
      model: model({
        agents: [],
        runName: "",
        shop: null,
        deleteRun: null,
        failed: { message: "This run could not be found.", backLabel: "Back to the shelf" },
      }),
    });
    expect(wordsOf(el)).toContain("This run could not be found.");
    expect(sorted(el)).toEqual(["back", "status-back"]);
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='status-back']")[0]!.click();
    expect(seen).toEqual([{ type: "back" }]);
  });

  /** The Trade section as the page model hands it over: one givable Asset, two typed amounts, the swap. */
  const tradeModel = (confirm: EndeavorTradeModel["confirm"] = null): EndeavorTradeModel => ({
    heading: "Trade",
    intro: "Agents may trade Assets and XP freely.",
    assetsHeading: "General Assets",
    agents: [
      {
        agent: "A1",
        title: "Agent 1",
        xp: "XP 1,000",
        assets: [
          {
            asset: { cardId: cardId("01080"), cardTier: "S", source: "pool" },
            label: "Med Team",
            meta: "Tier S",
            trade: { label: "Trade to Agent 2", disabled: null },
          },
        ],
        noAssetsLabel: "No General Assets to trade.",
        xpTrade: {
          amountLabel: "XP amount",
          amountName: "XP amount for Agent 1",
          amountValue: "300",
          balance: "XP 1,000",
          trade: { label: "Trade XP to Agent 2", disabled: null },
        },
      },
      {
        agent: "A2",
        title: "Agent 2",
        xp: "XP 0",
        assets: [],
        noAssetsLabel: "No General Assets to trade.",
        xpTrade: {
          amountLabel: "XP amount",
          amountName: "XP amount for Agent 2",
          amountValue: "",
          balance: "XP 0",
          trade: { label: "Trade XP to Agent 1", disabled: "The XP amount must be a whole, positive number." },
        },
      },
    ],
    swap: {
      label: "Swap Aspects",
      disabled: null,
      lines: ["Agent 1 learned: Justice", "Agent 2 learned: none"],
    },
    confirm,
  });

  it("shows the Trade section: givable Assets, typed XP amounts, the swap, each a stop in order", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model({ trade: tradeModel() }) });
    const words = wordsOf(el);
    expect(words).toContain("Trade");
    expect(words).toContain("Med Team");
    expect(words).toContain("Tier S");
    expect(words).toContain("No General Assets to trade.");
    expect(words).toContain("Agent 1 learned: Justice");
    expect(words).toContain("Agent 2 learned: none");
    expect(words).toContain("Swap Aspects");
    expect(ordered(el)).toEqual([
      "back",
      "decks:A1",
      "decks:A2",
      "log",
      "trade-asset:A1:0",
      "trade-xp-amount:A1",
      "trade-xp:A1",
      "trade-xp-amount:A2",
      "trade-xp:A2",
      "swap-aspects",
      "choose-aspect:S",
      "map",
      "hero",
      "clearance",
      "decks",
      "restock",
      "delete-run",
    ]);
  });

  it("raises the Trade movements as typed events, and the typed amount as text", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model({ trade: tradeModel() }) });
    const field = findAll(el, "[data-stop='trade-xp-amount:A1']")[0] as HTMLElement & {
      value: string;
      placeholder: string;
    };
    // The field the screen handed it, named for its giver: the caption is shared, the field's own name is not.
    expect(field.value).toBe("300");
    expect(field.placeholder).toBe("XP amount for Agent 1");
    const dimmed = findAll(el, "[data-stop='trade-xp:A2']")[0] as HTMLElement & { disabled: boolean; reason: string };
    expect(dimmed.disabled).toBe(true);
    expect(dimmed.reason).toContain("whole, positive number");

    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='trade-asset:A1:0']")[0]!.click();
    findAll(el, "[data-stop='trade-xp:A1']")[0]!.click();
    findAll(el, "[data-stop='swap-aspects']")[0]!.click();
    field.dispatchEvent(new CustomEvent("mc-input", { detail: { value: "450" }, bubbles: true, composed: true }));
    expect(seen).toEqual([
      { type: "trade-asset", from: "A1", to: "A2", asset: { cardId: "01080", cardTier: "S", source: "pool" } },
      { type: "trade-xp", agent: "A1" },
      { type: "swap-aspects" },
      { type: "trade-xp-amount", agent: "A1", value: "450" },
    ]);
  });

  it("asks before a Trade movement and raises its two answers", async () => {
    const el = await mount("mc-endeavor-hub-page", {
      model: model({
        trade: tradeModel({
          heading: "Trade",
          body: "Agent 1 trades 300 XP to Agent 2.",
          keepLabel: "Keep",
          confirmLabel: "Trade it",
        }),
      }),
    });
    expect(wordsOf(el)).toContain("Agent 1 trades 300 XP to Agent 2.");
    expect(ordered(el).slice(-2)).toEqual(["keep-trade", "confirm-trade"]);
    const prompt = findAll(el, "mc-confirm-prompt")[0]!;
    const seen: EndeavorHubEvent[] = [];
    heard(el, seen);
    for (const key of ["keep-trade", "confirm-trade"])
      prompt.dispatchEvent(new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "keep-trade" }, { type: "confirm-trade" }]);
  });
});
