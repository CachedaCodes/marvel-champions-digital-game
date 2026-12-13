import { describe, expect, it } from "vitest";
import { PLAYABLE_CARDS } from "@mc/content";
import {
  ENDEAVOR_LMD_ACTION_ID,
  ENDEAVOR_LMD_ADVANCED_ACTION_ID,
  ENDEAVOR_LMD_ADVANCED_FACE,
  ENDEAVOR_LMD_CALLS,
  ENDEAVOR_LMD_CARD,
  ENDEAVOR_LMD_CARD_ID,
  isLmdCall,
} from "./lmd.js";

describe("the Life Model Decoy card record", () => {
  it("is a Setup + Permanent + dash campaign upgrade, one copy, with the Advanced face flipped over", () => {
    expect(ENDEAVOR_LMD_CARD.id).toBe(ENDEAVOR_LMD_CARD_ID);
    expect(ENDEAVOR_LMD_CARD.type).toBe("upgrade");
    expect(ENDEAVOR_LMD_CARD.aspect).toBe("basic");
    expect(ENDEAVOR_LMD_CARD.specialCost).toBe("dash");
    expect(ENDEAVOR_LMD_CARD.cost).toBe(0);
    expect(ENDEAVOR_LMD_CARD.deckLimit).toBe(1);
    expect(ENDEAVOR_LMD_CARD.keywords.map((keyword) => keyword.name)).toEqual(["setup", "permanent"]);
    expect(ENDEAVOR_LMD_CARD.specificTo).toEqual({ kind: "campaign", encounterSetId: "endeavor_lmd" });
    expect(ENDEAVOR_LMD_CARD.name).toBe("Life Model Decoy");
    expect(ENDEAVOR_LMD_CARD.text.printed).toContain("Heal 5 damage from your identity");
    expect(ENDEAVOR_LMD_CARD.text.printed).toContain("Remove 5 threat from a scheme");
    expect(ENDEAVOR_LMD_CARD.flipSide?.name).toBe(ENDEAVOR_LMD_ADVANCED_FACE);
    expect(ENDEAVOR_LMD_ADVANCED_FACE).toBe("Advanced Life Model Decoy");
    expect(ENDEAVOR_LMD_CARD.flipSide?.text.printed).toContain("Heal 7 damage from your identity");
    expect(ENDEAVOR_LMD_CARD.flipSide?.text.printed).toContain("Remove 7 threat from a scheme");
  });

  it("names exactly the two ability ids the scripting side registers, one per face", () => {
    expect(ENDEAVOR_LMD_CARD.abilities.map((ability) => String(ability.id))).toEqual([ENDEAVOR_LMD_ACTION_ID]);
    expect(ENDEAVOR_LMD_CARD.flipSide?.abilities.map((ability) => String(ability.id))).toEqual([
      ENDEAVOR_LMD_ADVANCED_ACTION_ID,
    ]);
    expect(ENDEAVOR_LMD_ACTION_ID).toBe("99701a.lmd-action");
    expect(ENDEAVOR_LMD_ADVANCED_ACTION_ID).toBe("99701b.lmd-advanced-action");
  });

  it("is in no ordinary pool, and needs no art asset to name or render", () => {
    expect(PLAYABLE_CARDS.some((card) => String(card.id) === String(ENDEAVOR_LMD_CARD_ID))).toBe(false);
    expect(ENDEAVOR_LMD_CARD.images).toBeUndefined();
    expect(ENDEAVOR_LMD_CARD.flipSide?.image).toBeUndefined();
  });

  it("records its calls as the four form-and-tier words settlement reads", () => {
    expect(ENDEAVOR_LMD_CALLS).toEqual(["heal-5", "threat-5", "heal-7", "threat-7"]);
    expect(isLmdCall("heal-5")).toBe(true);
    expect(isLmdCall("threat-7")).toBe(true);
    expect(isLmdCall("heal-9")).toBe(false);
    expect(isLmdCall(null)).toBe(false);
    expect(isLmdCall(5)).toBe(false);
  });
});
