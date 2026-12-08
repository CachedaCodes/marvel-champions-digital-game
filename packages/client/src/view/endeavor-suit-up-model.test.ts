import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import { deckSizeLabelOf, deckSizeOf, xpLabelOf } from "./endeavor-hub-model.js";
import {
  startingAspectLabelOf,
  suitUpCreateOf,
  suitUpProblemOf,
  type EndeavorPicks,
} from "./endeavor-suit-up-model.js";

const HERO_A = cardId("08001a");
const HERO_B = cardId("10001a");

describe("Suit-Up's rule", () => {
  it("is satisfied by two different heroes and one Aggression plus one Protection", () => {
    const picks: EndeavorPicks = [
      { hero: HERO_A, aspect: "aggression" },
      { hero: HERO_B, aspect: "protection" },
    ];
    expect(suitUpProblemOf(picks)).toBeNull();
    expect(suitUpCreateOf(picks)).toEqual({ enabled: true, reason: null });
  });

  it("needs a hero and an Aspect from both Agents first", () => {
    const picks: EndeavorPicks = [
      { hero: HERO_A, aspect: null },
      { hero: null, aspect: null },
    ];
    expect(suitUpProblemOf(picks)).toBe("Choose a hero and an Aspect for both Agents.");
    expect(suitUpCreateOf(picks).enabled).toBe(false);
  });

  it("refuses the same hero twice and the same Aspect twice, and says which", () => {
    expect(
      suitUpProblemOf([
        { hero: HERO_A, aspect: "aggression" },
        { hero: HERO_A, aspect: "protection" },
      ]),
    ).toBe("The two Agents must choose different heroes.");
    expect(
      suitUpProblemOf([
        { hero: HERO_A, aspect: "aggression" },
        { hero: HERO_B, aspect: "aggression" },
      ]),
    ).toBe("One Agent takes Aggression and the other Protection.");
  });

  it("names the two starting Aspects", () => {
    expect(startingAspectLabelOf("aggression")).toBe("Aggression");
    expect(startingAspectLabelOf("protection")).toBe("Protection");
  });
});

describe("the run home's numbers", () => {
  it("counts a deck's cards by quantity, and words the deck and XP", () => {
    expect(
      deckSizeOf({
        identityCardId: HERO_A,
        aspects: ["aggression"],
        cards: [
          { cardId: cardId("01001"), quantity: 2 },
          { cardId: cardId("01002"), quantity: 3 },
        ],
      }),
    ).toBe(5);
    expect(deckSizeLabelOf(40)).toBe("40-card deck");
    expect(xpLabelOf(0)).toBe("XP 0");
  });
});
