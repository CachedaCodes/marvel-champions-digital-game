// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  equipMasteryCard,
  signatureCardsOf,
  suitUp,
  takeMasteryCard,
  type AgentId,
  type CardTier,
  type EndeavorAgent,
  type EndeavorRun,
  type OwnedAsset,
  type RunEvent,
} from "@mc/endeavor";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { deckPageModelOf, deckStateFor, type EndeavorDeckState } from "./page-model.js";

const ROSTER = suitUp({
  agents: [
    { hero: cardId("08001a"), aspect: "aggression" },
    { hero: cardId("10001a"), aspect: "protection" },
  ],
  seed: 4242,
  now: "2026-12-08T12:00:00.000Z",
  id: "run-1",
  writeId: "write-1",
});
if (!ROSTER.ok) throw new Error("the fixture run did not build");
const RUN: EndeavorRun = ROSTER.run;

const BASIC = ASSET_POOL_ENTRIES.find(
  (entry) => entry.aspect === "basic" && entry.cardTier === "C" && entry.quantity > 0,
)!;
const PROTECTION = ASSET_POOL_ENTRIES.find(
  (entry) => entry.aspect === "protection" && entry.cardTier === "B" && entry.quantity > 0,
)!;

const assetOf = (entry: { cardId: string }, cardTier: CardTier): OwnedAsset => ({
  cardId: cardId(entry.cardId),
  cardTier,
  source: "pool",
});

const withAgent = (run: EndeavorRun, id: AgentId, agent: EndeavorAgent): EndeavorRun => ({
  ...run,
  agents: run.agents.map((current) => (current.id === id ? agent : current)) as [EndeavorAgent, EndeavorAgent],
});

const a1 = RUN.agents[0];
const a2 = RUN.agents[1];

/** A1 holding one Basic pool Asset and one Protection Asset it may not deck (it started Aggression). */
const WITH_GENERAL = withAgent(RUN, "A1", {
  ...a1,
  generalAssets: [assetOf(BASIC, "C"), assetOf(PROTECTION, "B")],
});

function state(run: EndeavorRun = WITH_GENERAL, over: Partial<EndeavorDeckState> = {}): EndeavorDeckState {
  return { ...deckStateFor(), run, loading: false, ...over };
}

const modelOf = (s: EndeavorDeckState) =>
  deckPageModelOf({
    frame: campaignFrameOf({ width: 1440, height: 980 }),
    state: s,
    leases: new PictureLeases(),
    glyphs: { back: null },
  });

describe("the deck page model", () => {
  it("shows one tab per Agent, the first selected, and the deck and General Assets of that Agent", () => {
    const model = modelOf(state());
    expect(model.tabs.map((tab) => tab.agent)).toEqual(["A1", "A2"]);
    expect(model.tabs.map((tab) => tab.selected)).toEqual([true, false]);
    expect(model.tabs.map((tab) => tab.title)).toEqual(["Agent 1", "Agent 2"]);
    expect(model.tabs[0]!.heroName).toBe("Black Widow");
    expect(model.agent?.agent).toBe("A1");
    expect(model.agent?.deckHeading).toBe("In the deck");
    expect(model.agent?.generalHeading).toBe("General Assets");
  });

  it("puts the identity set and the package in the deck, and the bought Assets in General Assets", () => {
    const agent = modelOf(state()).agent!;
    // One row per signature card id, then one per package card: 25 one-copy cards.
    expect(agent.deck).toHaveLength(signatureCardsOf(a1.identityCardId).length + 25);
    expect(agent.general).toHaveLength(2);
    // The identity set comes first and is not an Asset: no asset and no action at all.
    expect(agent.deck[0]).toMatchObject({ note: "Signature card", asset: null, action: null });
    // A package card carries its own note and can be unequipped — once the deck has room above 40.
    const pack = agent.deck.find((row) => row.note === "Package card")!;
    expect(pack.action?.label).toBe("Unequip");
    expect(pack.action?.disabled).toContain("39 counted cards");
    // A bought Asset names its bucket and can be equipped.
    const bought = agent.general.find((row) => row.note === "Basic · Tier C")!;
    expect(bought.action?.label).toBe("Equip");
    expect(bought.action?.disabled).toBeNull();
  });

  it("counts the deck and says it is legal", () => {
    const agent = modelOf(state()).agent!;
    expect(agent.size).toBe("40 counted cards (a deck holds 40–50; the identity and permanents do not count)");
    expect(agent.legal).toBe(true);
    expect(agent.legality).toBe("Legal deck");
  });

  it("refuses an Asset of an Aspect the Agent has not unlocked, with the package's own reason", () => {
    const agent = modelOf(state()).agent!;
    const locked = agent.general.find((row) => row.cardId === String(PROTECTION.cardId))!;
    expect(locked.action?.disabled).toContain("not Basic, not an unlocked Aspect");
  });

  it("offers the rulebook's sale price, and refuses a copy the Supply never held", () => {
    const agent = modelOf(state()).agent!;
    const basic = agent.general.find((row) => row.cardId === String(BASIC.cardId))!;
    expect(basic.sell?.label).toBe("Sell · 50 XP");
    expect(basic.sell?.disabled).toBeNull();
    const coloured = agent.general.find((row) => row.cardId === String(PROTECTION.cardId))!;
    expect(coloured.sell?.label).toBe("Sell · 100 XP");
    // A package copy has no bucket to return to, so the row says so before it can be pressed.
    const pack = agent.deck.find((row) => row.note === "Package card")!;
    expect(pack.sell?.label).toBe("Sell");
    expect(pack.sell?.disabled).toContain("starter-package");
  });

  it("switches to the other Agent's deck without touching the first", () => {
    const model = modelOf(state(WITH_GENERAL, { agent: "A2" }));
    expect(model.agent?.agent).toBe("A2");
    expect(model.tabs.map((tab) => tab.selected)).toEqual([false, true]);
    expect(model.agent?.general).toHaveLength(0);
    expect(model.agent?.generalEmpty).toBe("No Assets outside the deck.");
    expect(model.agent?.deck).toHaveLength(signatureCardsOf(a2.identityCardId).length + 25);
    // A2 is Hulk, who started Protection: A1's Aggression Asset would be locked for it, but A2 has none.
    expect(model.agent?.heroName).toBe("Hulk");
  });

  it("says an Agent's deck is illegal with the first reason when it has drifted", () => {
    // A signature copy short, balanced by a spare owned Asset so the size itself still reads 40: the identity set is the
    // one thing wrong, and it is the one thing no move can do.
    const signature = a1.deck.cards.find((line) => line.quantity > 1)!;
    const doctored = withAgent(WITH_GENERAL, "A1", {
      ...a1,
      generalAssets: [],
      deckAssets: [...a1.deckAssets, assetOf(BASIC, "C")],
      deck: {
        ...a1.deck,
        cards: [
          ...a1.deck.cards.map((line) => (line === signature ? { ...line, quantity: line.quantity - 1 } : line)),
          { cardId: cardId(BASIC.cardId), quantity: 1 },
        ],
      },
    });
    const agent = modelOf(state(doctored)).agent!;
    expect(agent.size).toContain("40 counted cards");
    expect(agent.legal).toBe(false);
    expect(agent.legality).toMatch(/printed quantity/);
  });

  it("has no deck before the run is read, and says so", () => {
    const model = modelOf({ ...deckStateFor(), loading: false, failure: "missing" });
    expect(model.agent).toBeNull();
    expect(model.tabs).toEqual([]);
    expect(model.failed?.message).toBe("This run could not be found.");
    expect(model.failed?.backLabel).toBe("Back to the Helicarrier");
  });

  it("keeps both Agents independent: A2's General Assets are untouched by A1's", () => {
    const model = modelOf(state(WITH_GENERAL, { agent: "A2" }));
    expect(model.agent?.general).toHaveLength(0);
    expect(model.agent?.deck.some((row) => row.note === "Basic · Tier C")).toBe(false);
    void a2;
  });
});

describe("the Mastery loadout section", () => {
  const NOW = "2026-12-13T10:00:00.000Z";

  /** A1 with one Clearance Unit, Brainstorm (cost 1) equipped and Calculate the Odds (cost 2) merely possessed. */
  function masteryRun(): EndeavorRun {
    const claim: RunEvent = {
      n: 1,
      at: NOW,
      kind: "clearance-claim",
      agent: "A1",
      result: "fabricated claim",
      detail: { specialization: "commander", rank: 9, cost: 10000, card: null, masteryUnit: true },
    };
    const taken = takeMasteryCard({ ...RUN, history: [claim] }, "A1", cardId("16150"), NOW);
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", cardId("16150"), NOW);
    if (!equipped.ok) throw new Error("unreachable");
    const possessed = takeMasteryCard(equipped.run, "A1", cardId("16154"), NOW);
    if (!possessed.ok) throw new Error("unreachable");
    return possessed.run;
  }

  it("shows the capacity, the equipped card and the possessed card, each with the package's own answer", () => {
    const agent = modelOf(state(masteryRun())).agent!;
    expect(agent.masteryHeading).toBe("Mastery loadout");
    expect(agent.masteryCapacity).toBe("Mastery loadout: 1 of 1 Units");
    expect(agent.mastery).toHaveLength(20);

    const equipped = agent.mastery.find((row) => row.cardId === "16150")!;
    expect(equipped).toMatchObject({
      name: "Brainstorm",
      unitCost: 1,
      note: "Unit Cost 1",
      state: "equipped",
      action: { label: "Unequip", move: "unequip-mastery", disabled: null },
    });

    const possessed = agent.mastery.find((row) => row.cardId === "16154")!;
    expect(possessed).toMatchObject({
      name: "Calculate the Odds",
      unitCost: 2,
      note: "Unit Cost 2",
      state: "possessed",
      action: { label: "Equip", move: "equip-mastery" },
    });
    // One Unit is spent and the card costs two: the package's refusal, dimming the button.
    expect(possessed.action?.disabled).toContain("Mastery Units");
  });

  it("offers a card still in the shared deck for the taking, free", () => {
    const agent = modelOf(state(masteryRun())).agent!;
    const available = agent.mastery.find((row) => row.cardId === "16174")!;
    expect(available).toMatchObject({
      name: "Grand Strategy",
      unitCost: 7,
      state: "available",
      action: { label: "Take", move: "take-mastery", disabled: null },
    });
  });

  it("keeps Mastery Cards out of the ordinary deck and General Assets sections", () => {
    const agent = modelOf(state(masteryRun())).agent!;
    expect(agent.deck.some((row) => row.cardId === "16150")).toBe(false);
    expect(agent.general.some((row) => row.cardId === "16150")).toBe(false);
    // The stored deck cache still counts the equipped card toward the deck's size.
    expect(agent.size).toContain("41 counted cards");
  });

  it("shows the other Agent's possession as taken, with the package's reason", () => {
    const agent = modelOf(state(masteryRun(), { agent: "A2" })).agent!;
    expect(agent.masteryCapacity).toBe("Mastery loadout: 0 of 0 Units");
    const held = agent.mastery.find((row) => row.cardId === "16150")!;
    expect(held.state).toBe("other-agent");
    expect(held.action?.move).toBe("take-mastery");
    expect(held.action?.disabled).toContain("Agent 1");
  });
});
