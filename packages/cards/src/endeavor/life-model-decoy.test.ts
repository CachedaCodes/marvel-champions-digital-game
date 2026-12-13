/**
 * The production Life Model Decoy activation (ticket 26, on ticket 25's proven route): a real Rhino game
 * (Ghost-Spider's precon, the wave-5 harness the SHIELD Tech tests use) with the LMD copy in the deck through
 * the pool param, the LMD abilities merged into the wave's deps the way the client's pack merge folds a
 * synthesized `PackRuntime` in, and a minimal Endeavor-shaped `CampaignGameInput` (campaign seats with the
 * LMD copy granted, as `launchEncounter` composes them). Each test drives the activation with a label/ref
 * picker and captures every event `applyOk` returns, so the game-log assertions read the same stream a
 * settlement would.
 *
 * The card record itself is owned by `@mc/endeavor` (`data/lmd.ts`, the content role) and `@mc/cards` must
 * not depend on that package, so the fixture below mirrors the record's engine-relevant shape (id, Setup +
 * Permanent + dash cost, flip side, ability refs) for staging a game here. The client's session test proves
 * the real record and these abilities assembled into one pack start a production game.
 */
import {
  abilityId,
  campaignId,
  cardId,
  cycleId,
  encounterSetId,
  setCode,
  SM_STARTER_DECKS,
  trait,
  type CardId,
  type CoreAspect,
  type DeckContents,
  type UpgradeCard,
} from "@mc/content";
import type { CampaignGameInput } from "@mc/engine";
import {
  cardsInPlay,
  createGame,
  validateDeck,
  type CampaignDeckContext,
  type DeckContext,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { describe, expect, it } from "vitest";
import { PLAYABLE_ABILITIES } from "../playable/index.js";
import {
  applyOk,
  firstLegal,
  identityOf,
  inst,
  mainThreat,
  P1,
  patchInstance,
  playerOf,
  settle,
  use,
  type Picker,
} from "../testing/harness.js";
import { WAVE5_CARDS } from "../wave5/index.js";
import { ghostSpiderScenarioWithExtras } from "../wave5/sm/ghost-spider/support.js";
import { WAVE5_DEPS } from "../wave5/testing.js";
import { ENDEAVOR_LMD_ABILITIES, ENDEAVOR_LMD_ACTION_ID, ENDEAVOR_LMD_ADVANCED_ACTION_ID } from "./life-model-decoy.js";

const ENDEAVOR_LMD_CARD_ID = "99701a";
const ENDEAVOR_LMD_ADVANCED_FACE = "Advanced Life Model Decoy";

/** The endeavor-owned record's shape, mirrored for staging (see the header): one copy changes in lockstep. */
const LMD_CARD: UpgradeCard = {
  id: cardId(ENDEAVOR_LMD_CARD_ID),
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

const DEPS: EngineDeps = {
  ...WAVE5_DEPS,
  abilities: { ...WAVE5_DEPS.abilities, ...ENDEAVOR_LMD_ABILITIES },
};

/** A wave-5 game past setup at the first player phase, its LMD copy in play (Setup), campaign input attached. */
function startLmdGame(): { readonly state: GameState; readonly lmdId: InstanceId } {
  const built = ghostSpiderScenarioWithExtras("rhino", { seed: 7, extraCodes: [ENDEAVOR_LMD_CARD_ID] });
  const seat = built.players[0]!;
  const endeavor = campaignId("endeavor");
  const campaign: CampaignGameInput = {
    campaignId: endeavor,
    nodeId: "run-1/R-01/DZ-1/1",
    definitionVersion: "test",
    modes: { campaign: { campaignId: endeavor } },
    log: { shared: {}, perSeat: [{ seatNumber: 1, fields: {} }] },
    instructions: [],
    removedFromCampaign: [],
    seats: [
      {
        seatNumber: 1,
        identityCardId: seat.identityCardId,
        deck: [...seat.deck] as unknown as CardId[],
        aspects: [...(seat.aspects ?? [])] as unknown as CoreAspect[],
        grantedCardIds: [cardId(ENDEAVOR_LMD_CARD_ID)],
      },
    ],
    seed: 7,
  };
  const created = createGame({ ...built, cards: [...(built.cards ?? []), LMD_CARD], campaign }, DEPS);
  if (!created.ok) throw new Error(`setup failed: ${created.error.message}`);
  const state = settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS);
  const lmdId = Object.values(state.instances).find((i) => i.cardId === cardId(ENDEAVOR_LMD_CARD_ID))?.instanceId as
    | InstanceId
    | undefined;
  if (!lmdId) throw new Error("the LMD copy never entered the game");
  return { state, lmdId };
}

const pickFor =
  (label: string): Picker =>
  (state) => {
    const choice = state.pendingChoice;
    if (!choice) return [];
    if (choice.prompt.kind === "chooseOption") {
      const hit = choice.options.find((o) => o.label.includes(label));
      if (hit) return [hit.optionId];
    }
    if (choice.prompt.kind === "chooseTarget") {
      const scheme = choice.options.find(
        (o) => o.ref.kind === "card" && o.ref.instanceId === state.mainScheme.instanceId,
      );
      if (scheme) return [scheme.optionId];
    }
    return firstLegal(state);
  };

/** `useAbility` plus every answer it parks at, capturing the events each step returns. */
function drive(
  state: GameState,
  command: ReturnType<typeof use>,
  pick: Picker,
): { readonly state: GameState; readonly events: readonly GameEvent[] } {
  let current = applyOk(state, command, DEPS);
  const events: GameEvent[] = [...current.events];
  for (let guard = 0; current.state.pendingChoice && !current.state.outcome; guard++) {
    if (guard > 50) throw new Error(`choices did not settle (stuck on ${current.state.pendingChoice.prompt.kind})`);
    const choice = current.state.pendingChoice;
    current = applyOk(
      current.state,
      {
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: pick(current.state),
      },
      DEPS,
    );
    events.push(...current.events);
  }
  return { state: current.state, events };
}

const lmdWritesOf = (state: GameState) =>
  (state.campaignWrites?.logWrites ?? []).filter((write) => write.field === "lmdCall");

describe("the Endeavor Life Model Decoy activation in a real game", () => {
  it("is scripted nowhere global: ordinary games never see its abilities", () => {
    expect(PLAYABLE_ABILITIES).not.toHaveProperty(ENDEAVOR_LMD_ACTION_ID);
    expect(PLAYABLE_ABILITIES).not.toHaveProperty(ENDEAVOR_LMD_ADVANCED_ACTION_ID);
  });

  it("Setup puts the granted copy into play, attached to its owner's identity (the Tech shape)", () => {
    const { state, lmdId } = startLmdGame();
    // An attached permanent is in play through its host, not the player's playArea list: `cardsInPlay` walks
    // each identity and its attachments (`packages/engine/src/select.ts`), and the host lists it.
    expect(cardsInPlay(state)).toContain(lmdId);
    expect(inst(state, identityOf(state)).attachments).toContain(lmdId);
    expect(inst(state, lmdId).attachedTo).toBe(identityOf(state));
  });

  it("heal branch: +5 HP to your identity, the card removed from the game, the call in the log and the campaign writes", () => {
    const { state, lmdId } = startLmdGame();
    const identity = identityOf(state);
    const damaged = patchInstance(state, identity, { damage: 6 });
    const used = drive(damaged, use(P1, lmdId, ENDEAVOR_LMD_ACTION_ID), pickFor("Heal"));
    expect(inst(used.state, identity).damage).toBe(1);
    // The discard lands in removed-from-game, not the discard pile: the card is double-sided (`flipSide`), and
    // RRG 1.8 "Double-Sided Card" (p. 17) removes such a card from the game when it would enter an out-of-play
    // area other than the victory display or set-aside (`removedAsDoubleSided`, `packages/engine/src/effects.ts`).
    expect(used.state.removedFromGame).toContain(lmdId);
    expect(playerOf(used.state, P1).discard).not.toContain(lmdId);
    expect(inst(used.state, lmdId).attachedTo).toBeNull();
    expect(inst(used.state, identity).attachments).not.toContain(lmdId);
    expect(cardsInPlay(used.state)).not.toContain(lmdId);
    expect(
      used.events.some(
        (e) => e.type === "abilityResolved" && e.abilityId === ENDEAVOR_LMD_ACTION_ID && e.controllerId === P1,
      ),
    ).toBe(true);
    expect(lmdWritesOf(used.state)).toEqual([
      expect.objectContaining({ seatNumber: 1, value: expect.objectContaining({ kind: "choice", option: "heal-5" }) }),
    ]);
    // Once per Encounter: removed-from-game is stronger than a discard pile (no find searches it, nothing
    // reshuffles it back), and the `discardSelf` cost's in-play guard refuses the source outright
    // (`packages/engine/src/actions.ts`, "the card must be in play to pay this cost").
    expect(() => applyOk(used.state, use(P1, lmdId, ENDEAVOR_LMD_ACTION_ID), DEPS)).toThrow();
  });

  it("threat branch: −5 threat on the chosen scheme, recorded the same way", () => {
    const { state, lmdId } = startLmdGame();
    const threatened = patchInstance(state, state.mainScheme.instanceId, { threat: 8 });
    expect(mainThreat(threatened)).toBe(8);
    const used = drive(threatened, use(P1, lmdId, ENDEAVOR_LMD_ACTION_ID), pickFor("Remove"));
    expect(mainThreat(used.state)).toBe(3);
    expect(lmdWritesOf(used.state)).toEqual([
      expect.objectContaining({
        seatNumber: 1,
        value: expect.objectContaining({ kind: "choice", option: "threat-5" }),
      }),
    ]);
  });

  it("advanced face (grantFaces' flip, staged as the Tech tests stage it): +7 heal, recorded as heal-7", () => {
    const { state, lmdId } = startLmdGame();
    const identity = identityOf(state);
    const flipped = patchInstance(state, lmdId, { flipped: true });
    const damaged = patchInstance(flipped, identity, { damage: 8 });
    const used = drive(damaged, use(P1, lmdId, ENDEAVOR_LMD_ADVANCED_ACTION_ID), pickFor("Heal"));
    expect(inst(used.state, identity).damage).toBe(1);
    expect(lmdWritesOf(used.state)).toEqual([
      expect.objectContaining({ seatNumber: 1, value: expect.objectContaining({ kind: "choice", option: "heal-7" }) }),
    ]);
  });

  it("advanced threat branch: −7 threat, recorded as threat-7", () => {
    const { state, lmdId } = startLmdGame();
    const flipped = patchInstance(state, lmdId, { flipped: true });
    const threatened = patchInstance(flipped, state.mainScheme.instanceId, { threat: 8 });
    const used = drive(threatened, use(P1, lmdId, ENDEAVOR_LMD_ADVANCED_ACTION_ID), pickFor("Remove"));
    expect(mainThreat(used.state)).toBe(1);
    expect(lmdWritesOf(used.state)).toEqual([
      expect.objectContaining({
        seatNumber: 1,
        value: expect.objectContaining({ kind: "choice", option: "threat-7" }),
      }),
    ]);
  });
});

/**
 * The `specificTo: campaign` legality, proven the way `campaigns/sm-campaign-cards-availability.test.ts`
 * proves it for the Tech cards: the deck validator never looks up an encounter-set record for
 * `endeavor_lmd` — it checks the id string against the campaign's derived set ids
 * (`packages/engine/src/deck.ts`, `campaign_card`), which setup derives from the granted cards themselves
 * (`campaignDeckContextOf`). No set stub needed.
 */
describe("the synthetic card's campaign-specific deck legality", () => {
  const POOL = [...WAVE5_CARDS, LMD_CARD];
  const LMD = cardId(ENDEAVOR_LMD_CARD_ID);

  const ghostSpiderDeckWithLmd = (quantity: number): DeckContents => {
    const starter = SM_STARTER_DECKS.find((deck) => (deck.id as string) === "ghost-spider");
    if (!starter) throw new Error("no sm starter deck ghost-spider");
    return {
      identityCardId: starter.identityCardId,
      aspects: starter.aspects,
      cards: [...starter.cards, { cardId: LMD, quantity }],
    };
  };

  const inEndeavorCampaign = (over: Partial<CampaignDeckContext> = {}): DeckContext => ({
    campaign: {
      campaignId: campaignId("endeavor"),
      campaignSetIds: ["endeavor_lmd"],
      identityCardId: ghostSpiderDeckWithLmd(1).identityCardId,
      grantedCardIds: [],
      ...over,
    },
  });

  const codesOf = (deck: DeckContents, context?: DeckContext): readonly string[] => {
    const verdict = validateDeck(deck, POOL, context);
    return verdict.ok ? [] : verdict.problems.map((p) => p.code);
  };

  it("illegal in a standalone deck (no campaign context)", () => {
    expect(codesOf(ghostSpiderDeckWithLmd(1))).toEqual(["campaign_card"]);
  });

  it("illegal in an Endeavor deck the campaign has not granted it to", () => {
    expect(codesOf(ghostSpiderDeckWithLmd(1), inEndeavorCampaign())).toEqual(["campaign_card_not_granted"]);
  });

  it("legal once Endeavor has granted exactly one copy, and no more", () => {
    const granted = inEndeavorCampaign({ grantedCardIds: [LMD] });
    expect(codesOf(ghostSpiderDeckWithLmd(1), granted)).toEqual([]);
    expect(codesOf(ghostSpiderDeckWithLmd(2), granted)).toEqual(["campaign_card_not_granted"]);
  });
});
