/**
 * The Life Model Decoy card's data (ticket 26, on ticket 25's proven route): the synthetic campaign card
 * an Agent with Clearance rank-05 access carries into an Encounter.
 *
 * The card is an Endeavor invention, not a shipped Marvel Champions card, so no content-pool record
 * exists for it — and the ordinary pool is fixed content this fork must not edit. The record therefore
 * lives here, in the mode's own data (the content role, mirroring the SHIELD Tech record `27183a` in
 * `packages/content/src/data/sm/cards.ts`), and rides into a game as plain-data pack content the client
 * synthesizes beside the scripting `@mc/cards` owns (`endeavor/life-model-decoy.ts`). Its ability ids
 * (`99701a.lmd-action` / `99701b.lmd-advanced-action`) are the base DSL's five-digit shape; that module
 * names the same two ids, and the client's session test proves record and abilities agree.
 *
 * The shape is a Tech card's, for the same reasons: Basic, Setup + Permanent, dash cost, `deckLimit: 1`,
 * campaign-specific, so Setup puts the copy into play attached to its owner's identity and — being
 * permanent — it never counts toward 40–50 (RRG v1.8 p. 49). The `discardThis` cost on its one Action is
 * the once-per-Encounter enforcement, and being double-sided the discarded copy leaves the game rather
 * than the discard pile (RRG v1.8 p. 17). No art asset exists for it: the table's parchment fallback for
 * an imageless card is the designed path, and the record's name and text still render and hover.
 */
import { abilityId, cardId, cycleId, encounterSetId, setCode, trait, type CardId, type UpgradeCard } from "@mc/content";

/**
 * The LMD card's code: `99701`, unused by every real card and every test fixture in the pool
 * (`99001`/`99002` are the fixtures' codes), with the Tech a/b face letters (`99701a` front, `99701b`
 * back abilities).
 */
export const ENDEAVOR_LMD_CARD_ID: CardId = cardId("99701a");
/** The standard face's activation id, as `@mc/cards`' LMD module scripts it. */
export const ENDEAVOR_LMD_ACTION_ID = "99701a.lmd-action";
/** The Advanced face's activation id: advanced replaces standard, never beside it. */
export const ENDEAVOR_LMD_ADVANCED_ACTION_ID = "99701b.lmd-advanced-action";
/** The face name `CampaignSeatInput.grantFaces` names for an Advanced copy at launch. */
export const ENDEAVOR_LMD_ADVANCED_FACE = "Advanced Life Model Decoy";

/**
 * One recorded LMD call, as the in-game ability writes it into the campaign log (`recordInCampaignLog`
 * with these exact option strings) and as settlement records it per Agent: the form and tier value in
 * one word. Ticket 21's achievements ("Use a Life Model Decoy" / "Use an Advanced LMD and Win") read
 * this record later; nothing here pre-empts them.
 */
export type LmdCall = "heal-5" | "threat-5" | "heal-7" | "threat-7";

/** Every call an LMD activation can record, in the order the ability offers them. */
export const ENDEAVOR_LMD_CALLS: readonly LmdCall[] = ["heal-5", "threat-5", "heal-7", "threat-7"];

/** Whether a value read back from a finished game is one of the calls an activation can record. */
export const isLmdCall = (value: unknown): value is LmdCall =>
  typeof value === "string" && (ENDEAVOR_LMD_CALLS as readonly string[]).includes(value);

/** The synthetic campaign card: Setup + Permanent + dash, Basic, `deckLimit: 1` — a Tech card's data shape. */
export const ENDEAVOR_LMD_CARD: UpgradeCard = {
  id: ENDEAVOR_LMD_CARD_ID,
  type: "upgrade",
  name: "Life Model Decoy",
  setCode: setCode("endeavor"),
  cycleId: cycleId("endeavor"),
  collectorNumber: "99701A",
  quantityInSet: 1,
  unique: false,
  cost: 0,
  specialCost: "dash",
  resourceIcons: {},
  aspect: "basic",
  traits: [trait("S.H.I.E.L.D."), trait("TECH")],
  keywords: [{ name: "setup" }, { name: "permanent" }],
  deckLimit: 1,
  text: {
    printed:
      "Setup. Permanent.\nAction: Discard this card → choose:\n• Heal 5 damage from your identity.\n• Remove 5 threat from a scheme.",
    current:
      "Setup. Permanent.\nAction: Discard this card → choose:\n• Heal 5 damage from your identity.\n• Remove 5 threat from a scheme.",
  },
  abilities: [{ id: abilityId(ENDEAVOR_LMD_ACTION_ID) }],
  flipSide: {
    name: ENDEAVOR_LMD_ADVANCED_FACE,
    traits: [trait("ENHANCED"), trait("S.H.I.E.L.D."), trait("TECH")],
    keywords: [{ name: "permanent" }],
    text: {
      printed:
        "Permanent.\nAction: Discard this card → choose:\n• Heal 7 damage from your identity.\n• Remove 7 threat from a scheme.",
      current:
        "Permanent.\nAction: Discard this card → choose:\n• Heal 7 damage from your identity.\n• Remove 7 threat from a scheme.",
    },
    abilities: [{ id: abilityId(ENDEAVOR_LMD_ADVANCED_ACTION_ID) }],
  },
  specificTo: { kind: "campaign", encounterSetId: encounterSetId("endeavor_lmd") },
};
