// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import { shopViewOf, suitUp, tierCHeroesOf, type EndeavorRun, type Shop } from "@mc/endeavor";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { hubPageModelOf, type EndeavorHubState } from "./page-model.js";

const ROSTER = tierCHeroesOf();

/** A stored run with the fixed seed: two Tier-C heroes, one of each starting Aspect. */
const RUN: EndeavorRun = (() => {
  const result = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 4242,
    now: "2026-12-08T12:00:00.000Z",
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error("the fixture run did not build");
  return result.run;
})();

/** The fixture run with its shop replaced, so a screen state can be built without rolling any die. */
function withShop(spaces: Shop["spaces"]): EndeavorRun {
  return { ...RUN, shared: { ...RUN.shared, shop: { spaces } } };
}

const OFFERED_AND_WAITING = withShop({
  B: { tier: "B", state: "unresolved" },
  A: { tier: "A", state: "offered", aspect: "protection", cardId: cardId("01080"), cardTier: "A" },
  S: { tier: "S", state: "empty", aspect: "basic" },
});

function state(run: EndeavorRun = RUN, over: Partial<EndeavorHubState> = {}): EndeavorHubState {
  return {
    run,
    shop: shopViewOf(run),
    loading: false,
    failure: null,
    confirmingDelete: false,
    confirmingRestock: false,
    choosingTier: null,
    error: null,
    ...over,
  };
}

const modelOf = (s: EndeavorHubState) =>
  hubPageModelOf({
    frame: campaignFrameOf({ width: 1440, height: 980 }),
    state: s,
    leases: new PictureLeases(),
    glyphs: { back: null, restock: null },
  });

describe("the Helicarrier page model", () => {
  it("shows three unrestocked spaces, in the order a restock rolls them, with what each costs", () => {
    const shop = modelOf(state()).shop!;
    expect(shop.heading).toBe("Helicarrier shop");
    expect(shop.spaces.map((space) => space.tier)).toEqual(["B", "A", "S"]);
    expect(shop.spaces.map((space) => space.tierLabel)).toEqual(["Tier B", "Tier A", "Tier S"]);
    expect(shop.spaces.map((space) => space.cost)).toEqual(["250 XP", "500 XP", "1,000 XP"]);
    for (const space of shop.spaces) {
      expect(space.state).toBe("unrestocked");
      expect(space.label).toBe("Not restocked yet");
      expect(space.aspect).toBeNull();
      expect(space.cardId).toBeNull();
      expect(space.picture).toBeNull();
      expect(space.choose).toBeNull();
    }
    expect(shop.restock.label).toBe("Restock");
  });

  it("shows an offer's card name, its Aspect chip and the id the desktop hover opens", () => {
    const shop = modelOf(state(OFFERED_AND_WAITING)).shop!;
    const [waiting, offered, empty] = shop.spaces;
    expect(waiting!.state).toBe("unresolved");
    expect(waiting!.label).toBe("Rolled a 6: your choice");
    expect(waiting!.choose?.label).toBe("Choose the Aspect");
    expect(waiting!.aspect).toBeNull();

    expect(offered!.state).toBe("offered");
    expect(offered!.label).toBe("Med Team");
    expect(offered!.cardId).toBe("01080");
    expect(offered!.picture).not.toBeNull();
    expect(offered!.aspect).toEqual({ id: "protection", label: "Protection" });
    expect(offered!.choose).toBeNull();

    // An empty space still names the Aspect it rolled; it offers nothing, so it has no card and no action.
    expect(empty!.state).toBe("empty");
    expect(empty!.label).toBe("Nothing left in the pool");
    expect(empty!.aspect).toEqual({ id: "basic", label: "Basic" });
    expect(empty!.cardId).toBeNull();
    expect(empty!.choose).toBeNull();
  });

  it("offers 'Your Choice' for the waiting space, with the five pool Aspects in roll order", () => {
    const choice = modelOf(state(OFFERED_AND_WAITING, { choosingTier: "B" })).choice!;
    expect(choice.tier).toBe("B");
    expect(choice.heading).toBe("Your Choice");
    expect(choice.intro).toBe("Tier B rolled a 6. Pick the Aspect its offer draws from.");
    expect(choice.closeLabel).toBe("Cancel");
    expect(choice.aspects.map((aspect) => aspect.id)).toEqual([
      "basic",
      "protection",
      "leadership",
      "aggression",
      "justice",
    ]);
    expect(choice.aspects.map((aspect) => aspect.label)).toEqual([
      "Basic",
      "Protection",
      "Leadership",
      "Aggression",
      "Justice",
    ]);
  });

  it("never offers a choice for a space that is not waiting on one", () => {
    expect(modelOf(state(OFFERED_AND_WAITING, { choosingTier: "A" })).choice).toBeNull();
    expect(modelOf(state(OFFERED_AND_WAITING, { choosingTier: "S" })).choice).toBeNull();
    expect(modelOf(state()).choice).toBeNull();
  });

  it("takes the shop's action away while the page asks about deleting the run", () => {
    const shop = modelOf(state(OFFERED_AND_WAITING, { confirmingDelete: true })).shop!;
    expect(shop.spaces.map((space) => space.choose)).toEqual([null, null, null]);
  });

  it("asks the restock question only while the page is asking it", () => {
    expect(modelOf(state()).confirmRestock).toBeNull();
    expect(modelOf(state(RUN, { confirmingRestock: true })).confirmRestock).toEqual({
      heading: "Restock the shop?",
      body: "One D6 per space decides the Aspect it offers, drawn from the shared Asset Pool. Restock reserves nothing from the pool.",
      keepLabel: "Keep shop",
      confirmLabel: "Restock",
    });
  });

  it("has no shop to show before the run is read", () => {
    const model = modelOf(state(RUN, { run: null, shop: null }));
    expect(model.runName).toBe("");
    expect(model.agents).toEqual([]);
    expect(model.shop).toBeNull();
  });
});
