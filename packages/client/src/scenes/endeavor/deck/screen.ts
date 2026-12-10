/**
 * One Agent's deck screen: the read of the run (by id), the tab, and every equip or remove as its own conditional write.
 *
 * The package decides both halves — what the deck may hold (`validateRunDeck` through `equipAsset`/`unequipAsset`) and
 * what a refusal says — so this module only finds the Asset a pressed row names, asks for the move, and saves the run the
 * package hands back. A refused move is the package's own words and writes nothing.
 */
import { equipAsset, unequipAsset, type EndeavorRun, type OwnedAsset } from "@mc/endeavor";
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/endeavor/mc-endeavor-deck-page/mc-endeavor-deck-page.js";
import {
  ENDEAVOR_DECK_EVENT,
  type EndeavorDeckEvent,
} from "../../../views/endeavor/mc-endeavor-deck-page/mc-endeavor-deck-page.types.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorDeckData } from "../routes.js";
import { deckPageModelOf, deckStateFor } from "./page-model.js";

/** Whether a row's typed action names `asset`: the same card, tier and source is the Asset's whole identity. */
const matches = (asset: OwnedAsset, reference: { cardId: string; cardTier: string | null; source: string }): boolean =>
  String(asset.cardId) === reference.cardId &&
  asset.cardTier === reference.cardTier &&
  asset.source === reference.source;

export function startEndeavorDeckScreen(
  start: CampaignRouteStart<"mc-endeavor-deck-page", EndeavorDeckData>,
): CampaignScreenView<"mc-endeavor-deck-page"> {
  const { scene, data, host, hints } = start;
  const state = deckStateFor();
  // The run home's Agent plate opens the deck on that Agent; the tab then moves as the page says.
  if (data.agent) state.agent = data.agent;
  /** A write is in flight: a second press must not move a copy over the same read. */
  let saving = false;

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  const go = (key: string, handOff?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, handOff));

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

  /**
   * Writes `next` back over the revision and token this screen read, and shows the run as stored. A refused write is a
   * conflict: the newer record is loaded and said, never overwritten.
   */
  const commit = async (next: EndeavorRun): Promise<void> => {
    if (saving) return;
    saving = true;
    state.error = null;
    try {
      const saved = await endeavorService().saveRun(next);
      if (!host.alive) return;
      if (saved.ok) {
        state.run = saved.run;
        host.draw();
        return;
      }
      const reloaded = await endeavorService().loadRun(next.id);
      if (!host.alive) return;
      state.run = reloaded;
      state.failure = reloaded === null ? "missing" : null;
      state.error = t("endeavor.deck.conflict");
      host.draw();
    } catch {
      if (!host.alive) return;
      state.error = t("endeavor.deck.saveFailed");
      host.draw();
    } finally {
      saving = false;
    }
  };

  /** One pressed row: find the Asset it names in the list the move expects, ask the package, then save. */
  const move = (detail: Extract<EndeavorDeckEvent, { type: "equip" | "unequip" }>): void => {
    const run = state.run;
    if (!run) return;
    const agent = run.agents.find((candidate) => candidate.id === state.agent);
    if (!agent) return;
    const pool = detail.type === "equip" ? agent.generalAssets : agent.deckAssets;
    const asset = pool.find((candidate) => matches(candidate, detail));
    if (!asset) {
      state.error = t("endeavor.deck.saveFailed");
      host.draw();
      return;
    }
    const at = endeavorService().timestamp();
    const outcome =
      detail.type === "equip" ? equipAsset(run, agent.id, asset, at) : unequipAsset(run, agent.id, asset, at);
    if (!outcome.ok) {
      state.error = outcome.problems.map((problem) => problem.message).join(" ");
      host.draw();
      return;
    }
    void commit(outcome.run);
  };

  const cancel = (): void => {
    void go(SCENES.endeavorHub, { runId: data.runId });
  };

  const heard = (detail: EndeavorDeckEvent): void => {
    switch (detail.type) {
      case "back":
        return void go(SCENES.endeavorHub, { runId: data.runId });
      case "tab":
        state.agent = detail.agent;
        state.error = null;
        host.draw();
        return;
      case "equip":
      case "unequip":
        return move(detail);
    }
  };

  host.element.addEventListener(ENDEAVOR_DECK_EVENT, (event) =>
    heard((event as CustomEvent<EndeavorDeckEvent>).detail),
  );
  void load();

  return {
    ready: () => true,
    paint: (page, leases, frame) => {
      page.model = deckPageModelOf({ frame, state, leases, glyphs: { back: hints.glyph("back") } });
    },
    focus: () => ({
      onCancel: cancel,
      onScroll: (_dx, dy) => scroller()?.scrollBy({ top: dy }),
      onPage: (direction) => scroller()?.scrollBy({ top: direction * (scroller()?.clientHeight ?? 0) * 0.9 }),
      onHomeEnd: (edge) => {
        const page = scroller();
        if (page) page.scrollTop = edge === "home" ? 0 : page.scrollHeight;
      },
    }),
  };
}
