/**
 * The Helicarrier's home of one visit: the read of the run (by id), the shop (`@mc/endeavor`'s `restockShop` and
 * `resolveShopChoice`, each saved with a conditional write), Delete run with its confirmation, and the way back to the
 * shelf. The routed page (`mc-endeavor-hub-route`) draws what `paint` sets; the scene is only its identity.
 *
 * Opening this screen draws nothing: the shop is read with `shopViewOf`, and the run's random stream only moves when a
 * confirmed press reaches the package. Every write goes through `EndeavorService.saveRun`, so a run another writer moved
 * on is said and reloaded rather than overwritten.
 */
import {
  buyOffer,
  buyResearchBundle,
  debriefOf,
  learnAspect,
  learnCheck,
  performDebrief,
  researchCheck,
  resolveShopChoice,
  restockShop,
  shopViewOf,
  swapAspects,
  swapAspectsCheck,
  tradeAsset,
  tradeAssetCheck,
  tradeXp,
  tradeXpCheck,
  undoLatestSettlement,
  type AgentId,
  type EndeavorRun,
  type PoolAspect,
  type ShopTier,
} from "@mc/endeavor";
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { tradeXpAmountOf } from "../../../view/endeavor-hub-model.js";
import "../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.js";
import { ENDEAVOR_HUB_EVENT } from "../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.types.js";
import type { EndeavorHubEvent } from "../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.types.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorHubData } from "../routes.js";
import { hubPageModelOf, hubStateFor } from "./page-model.js";

export function startEndeavorHubScreen(
  start: CampaignRouteStart<"mc-endeavor-hub-page", EndeavorHubData>,
): CampaignScreenView<"mc-endeavor-hub-page"> {
  const { scene, data, host, hints } = start;
  const state = hubStateFor();
  /** A delete is in flight: a second tap on Delete run must not delete twice. */
  let deleting = false;
  /** A shop write is in flight: a second press must not roll the dice again over the same read. */
  let saving = false;

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  /** Asks for another screen through the host; a refused hand-over gives the page back. */
  const go = (key: string, data?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, data));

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
    state.shop = outcome.value === null ? null : shopViewOf(outcome.value);
    state.loading = false;
    state.failure = outcome.value === null ? "missing" : null;
    host.draw();
  };

  /**
   * Deletes the run and goes back to the shelf. The write is not cancelled by leaving; the navigation is checked
   * against the visit after it answers.
   */
  const remove = async (): Promise<void> => {
    if (deleting) return;
    deleting = true;
    state.confirmingDelete = false;
    state.error = null;
    try {
      await endeavorService().deleteRun(data.runId);
    } catch {
      deleting = false;
      if (!host.alive) return;
      state.error = t("endeavor.hub.deleteFailed");
      host.draw();
      return;
    }
    deleting = false;
    if (!host.alive) return;
    const accepted = await go(SCENES.endeavorShelf);
    // A refused hand-over leaves the page up: the run is gone, so the page says it rather than offering Delete again.
    if (!accepted && host.alive) {
      state.run = null;
      state.shop = null;
      state.failure = "missing";
      host.draw();
    }
  };

  /**
   * Writes `next` back over the revision and token this screen read, and shows the run as stored. A refused write is a
   * conflict: the newer record is loaded and said, never overwritten, and the unsaved change is dropped so the shop on
   * the page is the one that is really stored.
   */
  const commit = async (next: EndeavorRun): Promise<void> => {
    if (saving) return;
    saving = true;
    state.error = null;
    try {
      const saved = await endeavorService().saveRun(next);
      if (!host.alive) return;
      state.confirmingRestock = false;
      state.confirmingUndo = false;
      state.choosingTier = null;
      state.buyingTier = null;
      state.learning = null;
      state.researching = null;
      state.trading = null;
      if (saved.ok) {
        state.run = saved.run;
        state.shop = shopViewOf(saved.run);
        state.tradeXpAmounts = { A1: "", A2: "" };
        host.draw();
        return;
      }
      const reloaded = await endeavorService().loadRun(next.id);
      if (!host.alive) return;
      state.run = reloaded;
      state.shop = reloaded === null ? null : shopViewOf(reloaded);
      state.failure = reloaded === null ? "missing" : null;
      state.error = t("endeavor.helicarrier.conflict");
      host.draw();
    } catch {
      if (!host.alive) return;
      state.confirmingRestock = false;
      state.choosingTier = null;
      state.buyingTier = null;
      state.learning = null;
      state.researching = null;
      state.trading = null;
      state.error = t("endeavor.helicarrier.failed");
      host.draw();
    } finally {
      saving = false;
    }
  };

  /** The only place the shop's dice are rolled: a confirmed Restock, one package call, then the conditional save. */
  const restock = (): void => {
    if (!state.run || state.run.pendingSettlement || state.run.debrief) return;
    void commit(restockShop(state.run));
  };

  /** Performs the debrief: the win's obligatory reset, or the loss's choice. It clears the obligation and saves. */
  const debrief = (restocking: boolean): void => {
    if (!state.run || state.run.pendingSettlement) return;
    const performed = performDebrief(state.run, restocking);
    if (!performed.ok) {
      state.error = performed.problems.map((problem) => problem.message).join(" ") || t("endeavor.hub.undoFailed");
      host.draw();
      return;
    }
    void commit(performed.run);
  };

  /** Undoes the latest settlement, after its confirmation; a refusal says why in the page's own words. */
  const undo = (): void => {
    state.confirmingUndo = false;
    if (!state.run) return;
    const undone = undoLatestSettlement(state.run, endeavorService().timestamp());
    if (!undone.ok) {
      const code = undone.problems[0]?.code;
      state.error =
        code === "settlement_not_latest"
          ? t("endeavor.hub.undoNotLatest")
          : code === "nothing_to_undo"
            ? t("endeavor.hub.undoNothing")
            : code === "draft_pending"
              ? t("endeavor.hub.undoDraft")
              : t("endeavor.hub.undoFailed");
      host.draw();
      return;
    }
    void commit(undone.run);
  };

  /**
   * The only place an offer is bought: one package call with this Agent's seat and the client's clock, then the
   * conditional save. A refusal is the package's own words and writes nothing, so the run on the page is untouched.
   */
  const buy = (): void => {
    const tier = state.buyingTier;
    if (!state.run || tier === null || state.run.pendingSettlement || state.run.debrief) return;
    const outcome = buyOffer(state.run, {
      agent: state.buyer[tier],
      tier,
      at: endeavorService().timestamp(),
    });
    if (!outcome.ok) {
      state.buyingTier = null;
      state.error = outcome.problems.map((problem) => problem.message).join(" ") || t("endeavor.helicarrier.buyFailed");
      host.draw();
      return;
    }
    void commit(outcome.run);
  };

  /** Answers a rolled 6 with the Aspect the Agent picked, saved the same way as a restock. */
  const pickAspect = (tier: ShopTier, aspect: PoolAspect): void => {
    if (!state.run || state.choosingTier !== tier) return;
    const outcome = resolveShopChoice(state.run, tier, aspect);
    if (!outcome.ok) {
      state.choosingTier = null;
      state.error = outcome.problems.join(" ") || t("endeavor.helicarrier.failed");
      host.draw();
      return;
    }
    void commit(outcome.run);
  };

  /**
   * The only place an Aspect is bought: one package call with this Agent and Aspect, then the conditional save. A refusal
   * is the package's own words and writes nothing, so the run on the page is untouched.
   */
  const learn = (): void => {
    const pending = state.learning;
    if (!state.run || !pending || state.run.pendingSettlement || state.run.debrief) return;
    state.learning = null;
    const outcome = learnAspect(state.run, pending.agent, pending.aspect, endeavorService().timestamp());
    if (!outcome.ok) {
      state.error = outcome.problems.map((problem) => problem.message).join(" ") || t("endeavor.helicarrier.failed");
      host.draw();
      return;
    }
    void commit(outcome.run);
  };

  /**
   * Whether the Aspect question the page holds is still askable. A run that moved on (a draft, an Encounter) drops the
   * dialog from the model; this keeps the focus route from stranding the player on answers that are no longer drawn.
   */
  const learnQuestionUp = (): boolean => {
    const pending = state.learning;
    const run = state.run;
    if (!pending || !run || run.pendingSettlement !== null || run.debrief !== null) return false;
    return learnCheck(run, pending.agent, pending.aspect).ok;
  };

  /**
   * The only place an R&D bundle is bought: one package call with this Agent and Aspect, then the conditional save.
   * The package pays the XP before rolling the D6 from the run's stream; a refusal is its own words, writing nothing.
   */
  const research = (): void => {
    const pending = state.researching;
    if (!state.run || !pending || state.run.pendingSettlement || state.run.debrief) return;
    state.researching = null;
    const outcome = buyResearchBundle(state.run, pending.agent, pending.aspect, endeavorService().timestamp());
    if (!outcome.ok) {
      state.error = outcome.problems.map((problem) => problem.message).join(" ") || t("endeavor.helicarrier.failed");
      host.draw();
      return;
    }
    void commit(outcome.run);
  };

  /** Whether Trade is gated off right now, exactly as Learn is: a draft, a debrief or the delete question. */
  const tradeGated = (): boolean =>
    state.confirmingDelete || state.run?.pendingSettlement != null || state.run?.debrief != null;

  const otherAgentOf = (agent: AgentId): AgentId => (agent === "A1" ? "A2" : "A1");

  /** The typed XP amount as a number, read by the one strict parser both seams share; the package re-validates it. */
  const xpAmountDraft = (agent: AgentId): number => tradeXpAmountOf(state.tradeXpAmounts[agent] ?? "");

  /** Opens the question for one General Asset's move, or says why it cannot move. */
  const askTradeAsset = (
    from: AgentId,
    to: AgentId,
    asset: EndeavorRun["agents"][number]["generalAssets"][number],
  ): void => {
    if (tradeGated() || !state.run) return;
    const check = tradeAssetCheck(state.run, from, to, asset);
    if (!check.ok) {
      state.error = check.problems.map((problem) => problem.message).join(" ") || t("endeavor.hub.tradeFailed");
      host.draw();
      return;
    }
    state.trading = { kind: "asset", from, to, asset };
    state.error = null;
    host.draw();
  };

  /** Opens the question for the typed XP amount, or says why that amount cannot move. */
  const askTradeXp = (agent: AgentId): void => {
    if (tradeGated() || !state.run) return;
    const to = otherAgentOf(agent);
    const amount = xpAmountDraft(agent);
    const check = tradeXpCheck(state.run, agent, to, amount);
    if (!check.ok) {
      state.error = check.problems.map((problem) => problem.message).join(" ") || t("endeavor.hub.tradeFailed");
      host.draw();
      return;
    }
    state.trading = { kind: "xp", from: agent, to, amount };
    state.error = null;
    host.draw();
  };

  /** Opens the swap question, or says why the swap is refused before confirming (nothing, or an illegal deck). */
  const askSwap = (): void => {
    if (tradeGated() || !state.run) return;
    const check = swapAspectsCheck(state.run);
    if (!check.ok) {
      state.error = check.problems.map((problem) => problem.message).join(" ") || t("endeavor.hub.tradeFailed");
      host.draw();
      return;
    }
    state.trading = { kind: "swap" };
    state.error = null;
    host.draw();
  };

  /**
   * The only place a Trade movement lands: one package call for the asked movement, then the conditional save. A
   * refusal is the package's own words and writes nothing, so the run on the page is untouched.
   */
  const confirmTrade = (): void => {
    const pending = state.trading;
    if (!state.run || !pending || state.run.pendingSettlement || state.run.debrief) return;
    state.trading = null;
    const at = endeavorService().timestamp();
    const outcome =
      pending.kind === "asset"
        ? tradeAsset(state.run, pending.from, pending.to, pending.asset, at)
        : pending.kind === "xp"
          ? tradeXp(state.run, pending.from, pending.to, pending.amount, at)
          : swapAspects(state.run, at);
    if (!outcome.ok) {
      state.error = outcome.problems.map((problem) => problem.message).join(" ") || t("endeavor.hub.tradeFailed");
      host.draw();
      return;
    }
    void commit(outcome.run);
  };

  /** Whether the R&D question the page holds is still askable, as `learnQuestionUp` judges the Aspect question. */
  const researchQuestionUp = (): boolean => {
    const pending = state.researching;
    const run = state.run;
    if (!pending || !run || run.pendingSettlement !== null || run.debrief !== null) return false;
    return researchCheck(run, pending.agent, pending.aspect).ok;
  };

  /**
   * Whether the Trade question the page holds is still askable, judged movement by movement with the package's own
   * checks; a run that moved on drops the dialog from the model, as Learn's does.
   */
  const tradeQuestionUp = (): boolean => {
    const pending = state.trading;
    const run = state.run;
    if (!pending || !run || run.pendingSettlement !== null || run.debrief !== null) return false;
    if (pending.kind === "asset") return tradeAssetCheck(run, pending.from, pending.to, pending.asset).ok;
    if (pending.kind === "xp") return tradeXpCheck(run, pending.from, pending.to, pending.amount).ok;
    return swapAspectsCheck(run).ok;
  };

  /** B: the open dialog first (a modal answers B before the page does), then the way back to the shelf. */
  const cancel = (): void => {
    if (
      state.confirmingRestock ||
      state.confirmingUndo ||
      state.buyingTier !== null ||
      state.choosingTier !== null ||
      state.learning !== null ||
      state.researching !== null ||
      state.trading !== null
    ) {
      state.confirmingRestock = false;
      state.confirmingUndo = false;
      state.buyingTier = null;
      state.choosingTier = null;
      state.learning = null;
      state.researching = null;
      state.trading = null;
      host.draw();
      return;
    }
    void go(SCENES.endeavorShelf);
  };

  const heard = (detail: EndeavorHubEvent): void => {
    switch (detail.type) {
      case "back":
        return void go(SCENES.endeavorShelf);
      case "decks":
        return void go(SCENES.endeavorDeck, {
          runId: data.runId,
          ...(detail.agent ? { agent: detail.agent } : {}),
        });
      case "map":
        // A pending draft or an owed debrief must be dealt with first; the page hides the action, and a stale press gets
        // nothing.
        if (state.run?.pendingSettlement || state.run?.debrief) return;
        return void go(SCENES.endeavorMap, { runId: data.runId });
      case "hero":
        return void go(SCENES.endeavorHero, { runId: data.runId });
      case "clearance":
        return void go(SCENES.endeavorClearance, { runId: data.runId });
      case "log":
        // Read-only: no draft, debrief or delete question has anything to guard.
        return void go(SCENES.endeavorLog, { runId: data.runId });
      case "show-aftermath":
        return void go(SCENES.endeavorAftermath, { runId: data.runId });
      case "delete-run":
        state.confirmingDelete = true;
        state.error = null;
        host.draw();
        return;
      case "keep-run":
        state.confirmingDelete = false;
        host.draw();
        return;
      case "confirm-delete":
        return void remove();
      case "restock":
        if (state.confirmingDelete || state.run?.pendingSettlement || state.run?.debrief) return;
        state.confirmingRestock = true;
        state.error = null;
        host.draw();
        return;
      case "keep-shop":
        state.confirmingRestock = false;
        host.draw();
        return;
      case "confirm-restock":
        return restock();
      case "choose-aspect": {
        // Only a space that rolled a 6 is waiting for an answer; any other space has nothing to choose.
        if (state.confirmingDelete || state.run?.pendingSettlement || state.run?.debrief) return;
        const space = state.shop?.spaces.find((candidate) => candidate.tier === detail.tier);
        if (!space || space.state !== "unresolved") return;
        state.choosingTier = detail.tier;
        state.error = null;
        host.draw();
        return;
      }
      case "pick-aspect":
        return pickAspect(detail.tier, detail.aspect);
      case "choose-buyer":
        if (state.confirmingDelete) return;
        state.buyer = { ...state.buyer, [detail.tier]: detail.agent };
        host.draw();
        return;
      case "buy": {
        // Only a space holding an offer can be bought; the page only draws the action there, but a stale press must not ask.
        if (state.confirmingDelete || state.run?.pendingSettlement || state.run?.debrief) return;
        const space = state.shop?.spaces.find((candidate) => candidate.tier === detail.tier);
        if (!space || space.state !== "offered") return;
        state.buyingTier = detail.tier;
        state.error = null;
        host.draw();
        return;
      }
      case "keep-buy":
        state.buyingTier = null;
        host.draw();
        return;
      case "confirm-buy":
        return buy();
      case "learn":
        if (state.confirmingDelete || state.run?.pendingSettlement || state.run?.debrief) return;
        state.learning = { agent: detail.agent, aspect: detail.aspect };
        state.error = null;
        host.draw();
        return;
      case "keep-learn":
        state.learning = null;
        host.draw();
        return;
      case "confirm-learn":
        return learn();
      case "research": {
        if (state.confirmingDelete || !state.run || state.run.pendingSettlement || state.run.debrief) return;
        // A stale press (the run moved on since the page drew it) must not enter the researching state the model
        // would then silently drop: ask the package first, and say its refusal instead.
        const check = researchCheck(state.run, detail.agent, detail.aspect);
        if (!check.ok) {
          state.error = check.problems.map((problem) => problem.message).join(" ") || t("endeavor.helicarrier.failed");
          host.draw();
          return;
        }
        state.researching = { agent: detail.agent, aspect: detail.aspect };
        state.error = null;
        host.draw();
        return;
      }
      case "keep-research":
        state.researching = null;
        host.draw();
        return;
      case "confirm-research":
        return research();
      case "trade-asset":
        return askTradeAsset(detail.from, detail.to, detail.asset);
      case "trade-xp-amount":
        if (tradeGated()) return;
        state.tradeXpAmounts = { ...state.tradeXpAmounts, [detail.agent]: detail.value };
        host.draw();
        return;
      case "trade-xp":
        return askTradeXp(detail.agent);
      case "swap-aspects":
        return askSwap();
      case "keep-trade":
        state.trading = null;
        host.draw();
        return;
      case "confirm-trade":
        return confirmTrade();
      case "debrief-restock":
        return debrief(true);
      case "debrief-keep":
        // A win's reset cannot be skipped; the page hides the action, and the package refuses it anyway.
        if (state.run && debriefOf(state.run)?.maySkip) debrief(false);
        return;
      case "undo":
        if (!state.run || state.run.pendingSettlement) return;
        state.confirmingUndo = true;
        state.error = null;
        host.draw();
        return;
      case "keep-undo":
        state.confirmingUndo = false;
        host.draw();
        return;
      case "confirm-undo":
        return undo();
    }
  };

  host.element.addEventListener(ENDEAVOR_HUB_EVENT, (event) => heard((event as CustomEvent<EndeavorHubEvent>).detail));
  void load();

  return {
    ready: () => true,
    paint: (page, leases, frame) => {
      page.model = hubPageModelOf({
        frame,
        state,
        leases,
        glyphs: { back: hints.glyph("back"), restock: hints.glyph("open") },
      });
    },
    // A dialog over the page owns the focus route: its answers are the only stops while it is up.
    arrange: (keys) => {
      if (state.confirmingRestock) return keys.filter((key) => key === "keep-shop" || key === "confirm-restock");
      if (state.confirmingUndo) return keys.filter((key) => key === "keep-undo" || key === "confirm-undo");
      if (state.buyingTier !== null) return keys.filter((key) => key === "keep-buy" || key === "confirm-buy");
      if (learnQuestionUp()) return keys.filter((key) => key === "keep-learn" || key === "confirm-learn");
      if (researchQuestionUp()) return keys.filter((key) => key === "keep-research" || key === "confirm-research");
      if (tradeQuestionUp()) return keys.filter((key) => key === "keep-trade" || key === "confirm-trade");
      if (state.choosingTier !== null) return keys.filter((key) => key.startsWith("aspect:") || key === "close-choice");
      return keys;
    },
    // The card hover stays out of a dialog's way.
    hoverBlocked: () =>
      state.confirmingRestock ||
      state.confirmingUndo ||
      state.buyingTier !== null ||
      learnQuestionUp() ||
      researchQuestionUp() ||
      tradeQuestionUp() ||
      state.choosingTier !== null,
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
