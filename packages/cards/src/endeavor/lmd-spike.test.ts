/**
 * SPIKE (ticket 25) — proving tests for `./lmd-spike.ts`, throwaway-quality by design: they exist so the main
 * agent can run them and confirm or refute the route, not as production coverage.
 *
 * A real Rhino game (Ghost-Spider's precon, the wave-5 harness the SHIELD Tech tests use) with the spike card
 * in the deck through the pool param, the spike abilities merged into the wave's deps the way the client's
 * pack merge folds a `PackRuntime` in, and a minimal Endeavor-shaped `CampaignGameInput` (campaign seats with
 * the LMD copy granted, as `launchEncounter` composes them). Each test drives the activation with a
 * label/ref picker and captures every event `applyOk` returns, so the game-log assertions read the same
 * stream a settlement would.
 */
import { campaignId, cardId, type CardId, type CoreAspect } from "@mc/content";
import type { CampaignGameInput } from "@mc/engine";
import { createGame, type EngineDeps, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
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
import { ghostSpiderScenarioWithExtras } from "../wave5/sm/ghost-spider/support.js";
import { WAVE5_DEPS } from "../wave5/testing.js";
import {
  ENDEAVOR_LMD_SPIKE_ABILITIES,
  ENDEAVOR_LMD_SPIKE_ACTION_ID,
  ENDEAVOR_LMD_SPIKE_ADVANCED_ACTION_ID,
  ENDEAVOR_LMD_SPIKE_CARD,
  ENDEAVOR_LMD_SPIKE_CARD_ID,
} from "./lmd-spike.js";

const DEPS: EngineDeps = {
  ...WAVE5_DEPS,
  abilities: { ...WAVE5_DEPS.abilities, ...ENDEAVOR_LMD_SPIKE_ABILITIES },
};

/** A wave-5 game past setup at the first player phase, its LMD copy in play (Setup), campaign input attached. */
function startSpikeGame(): { readonly state: GameState; readonly lmdId: InstanceId } {
  const built = ghostSpiderScenarioWithExtras("rhino", { seed: 7, extraCodes: [ENDEAVOR_LMD_SPIKE_CARD_ID] });
  const seat = built.players[0]!;
  const endeavor = campaignId("endeavor");
  const campaign: CampaignGameInput = {
    campaignId: endeavor,
    nodeId: "spike-run/R-01/DZ-1/1",
    definitionVersion: "spike",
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
        grantedCardIds: [cardId(ENDEAVOR_LMD_SPIKE_CARD_ID)],
      },
    ],
    seed: 7,
  };
  const created = createGame({ ...built, cards: [...(built.cards ?? []), ENDEAVOR_LMD_SPIKE_CARD], campaign }, DEPS);
  if (!created.ok) throw new Error(`setup failed: ${created.error.message}`);
  const state = settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS);
  const lmdId = Object.values(state.instances).find((i) => i.cardId === cardId(ENDEAVOR_LMD_SPIKE_CARD_ID))
    ?.instanceId as InstanceId | undefined;
  if (!lmdId) throw new Error("the spike LMD copy never entered the game");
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

describe("spike: the Endeavor LMD activation in a real game", () => {
  it("Setup puts the granted copy into play, attached to its owner's identity (the Tech shape)", () => {
    const { state, lmdId } = startSpikeGame();
    expect(playerOf(state, P1).playArea).toContain(lmdId);
    expect(inst(state, lmdId).attachedTo).toBe(identityOf(state));
  });

  it("heal branch: +5 HP to your identity, the card discarded, the call in the log and the campaign writes", () => {
    const { state, lmdId } = startSpikeGame();
    const identity = identityOf(state);
    const damaged = patchInstance(state, identity, { damage: 6 });
    const used = drive(damaged, use(P1, lmdId, ENDEAVOR_LMD_SPIKE_ACTION_ID), pickFor("Heal"));
    expect(inst(used.state, identity).damage).toBe(1);
    expect(playerOf(used.state, P1).discard).toContain(lmdId);
    expect(
      used.events.some(
        (e) => e.type === "abilityResolved" && e.abilityId === ENDEAVOR_LMD_SPIKE_ACTION_ID && e.controllerId === P1,
      ),
    ).toBe(true);
    expect(lmdWritesOf(used.state)).toEqual([
      expect.objectContaining({ seatNumber: 1, value: expect.objectContaining({ kind: "choice", option: "heal-5" }) }),
    ]);
    // Once per Encounter: the discarded source cannot be used again this game.
    expect(() => applyOk(used.state, use(P1, lmdId, ENDEAVOR_LMD_SPIKE_ACTION_ID), DEPS)).toThrow();
  });

  it("threat branch: −5 threat on the chosen scheme, recorded the same way", () => {
    const { state, lmdId } = startSpikeGame();
    const threatened = patchInstance(state, state.mainScheme.instanceId, { threat: 8 });
    expect(mainThreat(threatened)).toBe(8);
    const used = drive(threatened, use(P1, lmdId, ENDEAVOR_LMD_SPIKE_ACTION_ID), pickFor("Remove"));
    expect(mainThreat(used.state)).toBe(3);
    expect(lmdWritesOf(used.state)).toEqual([
      expect.objectContaining({
        seatNumber: 1,
        value: expect.objectContaining({ kind: "choice", option: "threat-5" }),
      }),
    ]);
  });

  it("advanced face (grantFaces' flip, staged as the Tech tests stage it): +7 heal, recorded as heal-7", () => {
    const { state, lmdId } = startSpikeGame();
    const identity = identityOf(state);
    const flipped = patchInstance(state, lmdId, { flipped: true });
    const damaged = patchInstance(flipped, identity, { damage: 8 });
    const used = drive(damaged, use(P1, lmdId, ENDEAVOR_LMD_SPIKE_ADVANCED_ACTION_ID), pickFor("Heal"));
    expect(inst(used.state, identity).damage).toBe(1);
    expect(lmdWritesOf(used.state)).toEqual([
      expect.objectContaining({ seatNumber: 1, value: expect.objectContaining({ kind: "choice", option: "heal-7" }) }),
    ]);
  });
});
