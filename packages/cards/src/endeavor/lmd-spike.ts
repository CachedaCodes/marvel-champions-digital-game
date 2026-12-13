/**
 * SPIKE (ticket 25) — throwaway prototype, NOT registered in any wave or in `PLAYABLE_ABILITIES`.
 *
 * The question: can an Endeavor-only Life Model Decoy activation — once per Encounter per Agent, heal your
 * hero or remove threat from a scheme, at standard (5) or advanced (7) values — fire in a real game and be
 * recorded for settlement, with no edit inside `packages/engine` or `packages/content`?
 *
 * The route prototyped here, following the SHIELD Tech precedent (`wave5/sm/campaign/shield-tech.ts`):
 *
 * - One synthetic `UpgradeCard` (Setup + Permanent + dash cost, Basic, campaign-specific) that Endeavor would
 *   place in a seat's deck and grant at launch exactly as it grants a held Tech card (`grantFaces` turns the
 *   Advanced face over at setup). The card record lives here only for the spike; ticket 26 should own the data
 *   in `@mc/endeavor` (the content role) and the abilities here (the scripting role), assembled by the client
 *   into a synthesized `PackRuntime` — see ticket 25's Answer.
 * - One generic `action` per face: `discardThis` is the cost, which is the once-per-Encounter enforcement.
 *   `AbilityLimit.period` has no "game" value (`packages/engine/src/abilities.ts`), so a printed limit cannot
 *   say this; the discard is the machinery that can — and because the card is double-sided (`flipSide`), the
 *   discard from play removes it from the game instead of the discard pile (RRG 1.8 "Double-Sided Card", p. 17;
 *   `removedAsDoubleSided` in `packages/engine/src/effects.ts`), so it cannot be searched back, reshuffled or
 *   replayed, and the `discardSelf` in-play guard refuses a second use outright.
 * - `chooseOne` between healing your own identity and removing threat from any scheme (the Iliad's shape,
 *   `wave9/aos/maria-hill/support-upgrades-allies.ts`), each branch recording the call in the campaign log
 *   (`recordInCampaignLog`, per seat) so settlement detects it from the finished game's own `campaignWrites`
 *   instead of trusting a UI flag.
 */
import { abilityId, cardId, cycleId, encounterSetId, setCode, trait, type UpgradeCard } from "@mc/content";
import type { AbilityRegistry } from "@mc/engine";
import {
  action,
  chooseOne,
  defineAbilities,
  discardThis,
  heal,
  logOption,
  option,
  recordInCampaignLog,
  removeThreatFromAScheme,
  you,
  yourIdentity,
} from "../dsl/index.js";

/**
 * The spike card's code: `99701`, unused by every real card and every test fixture in the pool (`99001`/`99002`
 * are the fixtures' codes). The shape is forced by the base DSL's own validator — `defineAbilities` accepts only
 * `/^\d{5}[a-z]?\.[a-z0-9-]+$/` ability ids (`packages/cards/src/dsl/validate.ts`), so the card code is five digits
 * with the Tech a/b face letters (`27183a` front, `27183b` back abilities). The pack-loader shape
 * (`x.<pack>.<number>.<slug>`, `packages/mod-sdk/src/define.ts`) is for abilities authored through the mod SDK;
 * this module lives in `@mc/cards`, which the mod SDK imports — not the other way round — so the base shape is
 * the one available here. The card id itself is only constrained to be non-empty (`validateCard`) and unique in
 * the merged pool (`cardPoolWithPacks`).
 */
export const ENDEAVOR_LMD_SPIKE_CARD_ID = "99701a";
export const ENDEAVOR_LMD_SPIKE_ACTION_ID = "99701a.lmd-action";
export const ENDEAVOR_LMD_SPIKE_ADVANCED_ACTION_ID = "99701b.lmd-advanced-action";
/** The face name `CampaignSeatInput.grantFaces` names for an Advanced copy (`seatOf`'s Tech precedent). */
export const ENDEAVOR_LMD_ADVANCED_FACE = "Advanced Life Model Decoy";

const callTheLmd = (amount: 5 | 7) =>
  action(
    { cost: discardThis },
    chooseOne(
      option(
        `Heal ${amount} damage from your identity`,
        heal(amount, yourIdentity),
        recordInCampaignLog("lmdCall", logOption(`heal-${amount}`), { seat: you }),
      ),
      option(
        `Remove ${amount} threat from a scheme`,
        ...removeThreatFromAScheme(amount),
        recordInCampaignLog("lmdCall", logOption(`threat-${amount}`), { seat: you }),
      ),
    ),
  );

/** Both faces' activations: standard values on the front, advanced on the flip side (grantFaces' job at launch). */
export const ENDEAVOR_LMD_SPIKE_ABILITIES: AbilityRegistry = defineAbilities({
  [ENDEAVOR_LMD_SPIKE_ACTION_ID]: callTheLmd(5),
  [ENDEAVOR_LMD_SPIKE_ADVANCED_ACTION_ID]: callTheLmd(7),
});

/** The synthetic campaign card: Setup + Permanent + dash, Basic, `deckLimit: 1` — a Tech card's data shape. */
export const ENDEAVOR_LMD_SPIKE_CARD: UpgradeCard = {
  id: cardId(ENDEAVOR_LMD_SPIKE_CARD_ID),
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
  abilities: [{ id: abilityId(ENDEAVOR_LMD_SPIKE_ACTION_ID) }],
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
    abilities: [{ id: abilityId(ENDEAVOR_LMD_SPIKE_ADVANCED_ACTION_ID) }],
  },
  specificTo: { kind: "campaign", encounterSetId: encounterSetId("endeavor_lmd") },
};

/**
 * The spike's content bundle, shaped like what the client's pack merge consumes (`PackRuntime.cards` +
 * `abilities`, folded in by `poolViewOfPacks`/`depsWithPacks`): ticket 26 attaches this (split data/script
 * ownership aside) to the Endeavor `SessionConfig`, which a campaign config keeps through `withLoadedPacks`.
 */
export const ENDEAVOR_LMD_SPIKE_CONTENT: {
  readonly cards: readonly UpgradeCard[];
  readonly abilities: AbilityRegistry;
} = { cards: [ENDEAVOR_LMD_SPIKE_CARD], abilities: ENDEAVOR_LMD_SPIKE_ABILITIES };
