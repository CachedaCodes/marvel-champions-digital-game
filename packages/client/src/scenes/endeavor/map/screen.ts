/**
 * One visit to the Reality map: the read of the run (by id), opening a DZ's launch dialog, the encounter and
 * modular-reward choices, and the launch itself, which is the only write this screen makes.
 *
 * Nothing is drawn or rolled until the player presses Launch: opening a DZ is local state, `launchCheck` only reads, and
 * `launchEncounter` is the one call that advances the run's stream and appends its history. That write is conditional
 * (`saveRun`), and only then does the ordinary host start the game (`store.start`), which is the same path every other
 * screen uses. A refused or conflicted write starts nothing.
 */
import {
  dropZoneOf,
  launchCheck,
  launchEncounter,
  realityOpenFor,
  type AgentId,
  type RealityNumber,
} from "@mc/endeavor";
import { appSession } from "../../../session.js";
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/endeavor/mc-endeavor-map-page/mc-endeavor-map-page.js";
import { ENDEAVOR_MAP_EVENT } from "../../../views/endeavor/mc-endeavor-map-page/mc-endeavor-map-page.types.js";
import type { EndeavorMapEvent } from "../../../views/endeavor/mc-endeavor-map-page/mc-endeavor-map-page.types.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorMapData } from "../routes.js";
import {
  defaultHeroIdsOf,
  defaultSetIdsOf,
  isRepeatState,
  launchChoiceOf,
  mapPageModelOf,
  mapStateFor,
  modularSetIdsOf,
  selectionRulesOf,
} from "./page-model.js";
import { sessionConfigOf } from "./session.js";

export function startEndeavorMapScreen(
  start: CampaignRouteStart<"mc-endeavor-map-page", EndeavorMapData>,
): CampaignScreenView<"mc-endeavor-map-page"> {
  const { scene, data, host, hints } = start;
  const state = mapStateFor();
  /** A launch is in flight: a second press must not draw a second seed over the same read. */
  let launching = false;

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  /** Asks for another screen through the host; a refused hand-over gives the page back. */
  const go = (key: string, payload?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, payload));

  /** Reads the run by id; a run that is gone (or a read that failed) is said on the page, with the way back. */
  const load = async (): Promise<void> => {
    if (data.runId === "") {
      state.loading = false;
      state.failure = "missing";
      host.draw();
      return;
    }
    const outcome = await host.load("run", () => endeavorService().loadRun(data.runId));
    if (outcome.status === "stale") return;
    if (outcome.status === "error") {
      state.loading = false;
      state.failure = "unreadable";
      host.draw();
      return;
    }
    state.run = outcome.value;
    state.loading = false;
    state.failure = outcome.value === null ? "missing" : null;
    host.draw();
  };

  /** Opens a playable DZ with its first printed encounter, its default selection and its Deploy defaults. */
  const openDz = (reality: number, dz: number): void => {
    if (state.launching) return;
    const row = dropZoneOf(reality, dz);
    // A row is open when the build implements it and the run may play its Reality: Reality 01 from the start, a later
    // one once the pair is there. An open Reality can still hold rows the build does not run (Reality 04's Heroic DZs).
    if (!row || !row.implemented || state.run === null || !realityOpenFor(state.run, reality as RealityNumber)) return;
    const first = row.scenarioIds[0] ?? row.optionalScenarioIds[0] ?? null;
    state.openDz = { reality, dz };
    state.encounterId = first;
    // A cleared DZ is a repeat: the selection is what comes into play, not only what pays.
    state.rewardSetIds = defaultSetIdsOf(state);
    // Seating is per Reality: the dialog starts with the hero each Agent last commanded here (ticket 14).
    state.heroIds = state.run === null ? { A1: null, A2: null } : defaultHeroIdsOf(state.run, reality);
    state.error = null;
    host.draw();
  };

  /** Chooses an encounter of the open DZ; its modular sets and their default rewards follow. */
  const pickEncounter = (scenarioId: string): void => {
    if (state.launching) return;
    const open = state.openDz;
    const row = open === null ? undefined : dropZoneOf(open.reality, open.dz);
    if (!row || (!row.scenarioIds.includes(scenarioId) && !row.optionalScenarioIds.includes(scenarioId))) return;
    state.encounterId = scenarioId;
    state.rewardSetIds = defaultSetIdsOf(state);
    state.error = null;
    host.draw();
  };

  /**
   * A set on or off. On a first play the list is fixed and the choice is which two pay: with two sets or fewer all of
   * them count, so the toggle does nothing; with three, the two chosen sets are a rolling window (picking a third drops
   * the oldest), and never fewer than two are left chosen, because the rulebook rewards "2 of those sets".
   *
   * On a repeat play the choice is what comes into play: the player brings one or two of the printed sets, so one is the
   * floor and two the ceiling, and every set brought pays its own reward.
   */
  const toggleRewardSet = (setId: string): void => {
    if (state.launching) return;
    const printed = modularSetIdsOf(state.encounterId);
    if (!printed.includes(setId)) return;
    const { locked, min, max } = selectionRulesOf(printed.length, isRepeatState(state));
    if (locked) return;
    const selected = state.rewardSetIds;
    if (selected.includes(setId)) {
      if (selected.length <= min) return;
      state.rewardSetIds = selected.filter((id) => id !== setId);
    } else {
      const next = [...selected, setId];
      state.rewardSetIds = next.length > max ? next.slice(next.length - max) : next;
    }
    host.draw();
  };

  const close = (): void => {
    if (state.launching) return;
    state.openDz = null;
    state.encounterId = null;
    state.rewardSetIds = [];
    state.heroIds = { A1: null, A2: null };
    state.error = null;
    host.draw();
  };

  /**
   * Saves the launched run, then starts the ordinary game. A refused package call writes nothing; a conflicted save
   * reloads and says so; a failed start leaves the attempt on the run (it is harmless and can be launched again) but
   * never navigates to a table that is not there.
   */
  const launch = async (): Promise<void> => {
    if (launching) return;
    const choice = launchChoiceOf(state);
    if (!state.run || !choice) return;
    // The page's dimmed button is the package's answer; a stale press must not slip past it.
    if (!launchCheck(state.run, choice).ok) return;
    launching = true;
    state.launching = true;
    state.error = null;
    host.draw();
    const stop = (message: string): void => {
      launching = false;
      state.launching = false;
      // The dialog covers the page, so an error behind it would never be read: close it and let the page say what
      // happened. The choice is not lost from the record (a refused launch wrote nothing; a conflict reloaded the run).
      state.openDz = null;
      state.encounterId = null;
      state.rewardSetIds = [];
      state.heroIds = { A1: null, A2: null };
      if (!host.alive) return;
      state.error = message;
      host.draw();
    };

    const outcome = launchEncounter(state.run, choice, endeavorService().timestamp());
    if (!outcome.ok) {
      stop(outcome.problems.map((problem) => problem.message).join(" "));
      return;
    }

    try {
      const saved = await endeavorService().saveRun(outcome.run);
      if (!host.alive) return;
      if (!saved.ok) {
        const reloaded = await endeavorService().loadRun(outcome.run.id);
        if (!host.alive) return;
        state.run = reloaded;
        state.failure = reloaded === null ? "missing" : null;
        stop(t("endeavor.map.conflict"));
        return;
      }
      state.run = saved.run;
    } catch {
      stop(t("endeavor.map.launchFailed"));
      return;
    }

    const store = appSession().store;
    const started = await store.start(sessionConfigOf(outcome.plan));
    if (!host.alive) return;
    if (!started) {
      stop(t("endeavor.map.launchFailed"));
      return;
    }
    if (store.state.status === "failed") {
      stop(
        store.state.setupError?.illegalDecks[0]
          ? t("briefing.error.illegalDeck")
          : (store.state.error ?? t("endeavor.map.launchFailed")),
      );
      return;
    }
    if (await go(SCENES.setupDeal)) return;
    if (!host.alive) return;
    // The game is already running, so the only safe outcomes are the board or a message: never a second seed.
    if (await go(SCENES.board)) return;
    if (!host.alive) return;
    launching = false;
    state.launching = false;
    state.openDz = null;
    state.encounterId = null;
    state.rewardSetIds = [];
    state.heroIds = { A1: null, A2: null };
    state.error = t("endeavor.map.launchFailed");
    host.draw();
  };

  /** The Deploy choice: local state only; the launch is still the screen's one write. */
  const seatHero = (agent: AgentId, cardId: string): void => {
    if (state.launching) return;
    state.heroIds = { ...state.heroIds, [agent]: cardId };
    state.error = null;
    host.draw();
  };

  const heard = (detail: EndeavorMapEvent): void => {
    switch (detail.type) {
      case "back":
        if (state.openDz !== null) return close();
        return void go(SCENES.endeavorHub, { runId: data.runId });
      case "open-dz":
        return openDz(detail.reality, detail.dz);
      case "pick-encounter":
        return pickEncounter(detail.scenarioId);
      case "toggle-reward-set":
        return toggleRewardSet(detail.setId);
      case "seat-hero":
        return seatHero(detail.agent, detail.cardId);
      case "close":
        return close();
      case "launch":
        return void launch();
    }
  };

  host.element.addEventListener(ENDEAVOR_MAP_EVENT, (event) => heard((event as CustomEvent<EndeavorMapEvent>).detail));
  void load();

  return {
    ready: () => true,
    paint: (page, _leases, frame) => {
      page.model = mapPageModelOf({ frame, state, glyph: hints.glyph("back") });
    },
    // A dialog over the page owns the focus route: its answers are the only stops while it is up.
    arrange: (keys) => {
      if (state.openDz === null) return keys;
      return keys.filter(
        (key) =>
          key === "close-map" ||
          key === "launch" ||
          key.startsWith("encounter:") ||
          key.startsWith("reward:") ||
          key.startsWith("agent:"),
      );
    },
    hoverBlocked: () => state.openDz !== null,
    focus: () => ({
      onCancel: () => {
        if (state.openDz !== null) close();
        else void go(SCENES.endeavorHub, { runId: data.runId });
      },
      onScroll: (_dx, dy) => scroller()?.scrollBy({ top: dy }),
      onPage: (direction) => scroller()?.scrollBy({ top: direction * (scroller()?.clientHeight ?? 0) * 0.9 }),
      onHomeEnd: (edge) => {
        const page = scroller();
        if (page) page.scrollTop = edge === "home" ? 0 : page.scrollHeight;
      },
    }),
  };
}
