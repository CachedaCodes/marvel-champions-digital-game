/**
 * The run home's page model: the run's name, both Agents (hero, Aspect, resource strip), the Helicarrier shop and the run's
 * actions. The run record is the authority; the card pool only names the heroes and the shop's offers, and
 * `view/endeavor-hub-model.ts` words the numbers. Opening the screen only reads: `shopViewOf` draws nothing and advances
 * no random stream, and the package is the only place a roll comes from.
 */
import type { AnyCard } from "@mc/content";
import {
  LEARNABLE_ASPECTS,
  LEARN_ASPECT_COST,
  POOL_ASPECTS,
  REALITIES,
  RESEARCH_COST,
  debriefOf,
  latestSettlement,
  learnedAspectsOf,
  learnCheck,
  progressOf,
  purchaseCheck,
  researchCheck,
  swapAspectsCheck,
  tradeAssetCheck,
  tradeXpCheck,
  type AgentId,
  type EndeavorAgent,
  type EndeavorRun,
  type OwnedAsset,
  type PoolAspect,
  type ShopSpaceView,
  type ShopTier,
  type ShopView,
} from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";
import { artFor } from "../../../art/art-source.js";
import { currentCardsById } from "../../../content/pool.js";
import { heroPictureOf } from "../../../dom/hero-picture.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { encounterArtOf, outcomeArtOf } from "../../../view/endeavor-art.js";
import { encounterNameOf } from "../../../view/endeavor-map-model.js";
import { runDateLabel } from "../../../view/endeavor-shelf-model.js";
import {
  clearanceLabelOf,
  currentAgentLabelOf,
  ownedAssetsLabelOf,
  shopBuyLabelOf,
  shopBuyerLabelOf,
  shopCostLabelOf,
  shopStateLabelOf,
  shopTierLabelOf,
  tradeXpAmountOf,
  xpLabelOf,
} from "../../../view/endeavor-hub-model.js";
import { formatCount } from "../../../view/number-format.js";
import { startingAspectLabelOf } from "../../../view/endeavor-suit-up-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import type {
  EndeavorAgentCardModel,
  EndeavorBuyConfirmModel,
  EndeavorChoiceModel,
  EndeavorHubPageModel,
  EndeavorLearnConfirmModel,
  EndeavorLearnModel,
  EndeavorResearchConfirmModel,
  EndeavorResearchModel,
  EndeavorRestockConfirmModel,
  EndeavorShopModel,
  EndeavorShopSpaceModel,
  EndeavorSwapModel,
  EndeavorTradeAgentModel,
  EndeavorTradeConfirmModel,
  EndeavorTradeModel,
} from "../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.types.js";

/** The one movement the page is asking about: an Asset, an XP amount, or the Aspect swap. */
export type EndeavorPendingTrade =
  | { readonly kind: "asset"; readonly from: AgentId; readonly to: AgentId; readonly asset: OwnedAsset }
  | { readonly kind: "xp"; readonly from: AgentId; readonly to: AgentId; readonly amount: number }
  | { readonly kind: "swap" };

/** The Agent a space's Buy would charge until the screen says otherwise: the first seat. */
const DEFAULT_BUYER: AgentId = "A1";

/** What the run home holds while its screen is open. */
export interface EndeavorHubState {
  run: EndeavorRun | null;
  /** The shop as `shopViewOf` reads the run; null until the run is, and kept in step with every commit. */
  shop: ShopView | null;
  loading: boolean;
  /** Why there is no run to show: gone (`missing`) or the read failed (`unreadable`); null while there is one. */
  failure: "missing" | "unreadable" | null;
  confirmingDelete: boolean;
  /** The page is asking "Restock the shop?": a modal over the page, so nothing behind it is pressed. */
  confirmingRestock: boolean;
  /** The page is asking "Undo the last settlement?": a modal over the page. */
  confirmingUndo: boolean;
  /** The space whose "Your Choice" dialog is open, or null. */
  choosingTier: ShopTier | null;
  /** Which Agent each space's Buy would charge. */
  buyer: Readonly<Record<ShopTier, AgentId>>;
  /** The space whose purchase is awaiting confirmation, or null. */
  buyingTier: ShopTier | null;
  /** The Aspect purchase awaiting its answer: which Agent, which Aspect; null when none is. */
  learning: { readonly agent: AgentId; readonly aspect: PoolAspect } | null;
  /** The R&D bundle purchase awaiting its answer: which Agent, which Aspect; null when none is. */
  researching: { readonly agent: AgentId; readonly aspect: PoolAspect } | null;
  /** The one Trade movement awaiting confirmation; null when none is. */
  trading: EndeavorPendingTrade | null;
  /** The XP amount each giver has typed, kept as text until a press parses it. */
  tradeXpAmounts: Readonly<Record<AgentId, string>>;
  error: string | null;
}

/** A new run home's state: nothing read, nothing asked, and the first seat buying everywhere. */
export function hubStateFor(): EndeavorHubState {
  return {
    run: null,
    shop: null,
    loading: true,
    failure: null,
    confirmingDelete: false,
    confirmingRestock: false,
    confirmingUndo: false,
    choosingTier: null,
    buyer: { B: DEFAULT_BUYER, A: DEFAULT_BUYER, S: DEFAULT_BUYER },
    buyingTier: null,
    learning: null,
    researching: null,
    trading: null,
    tradeXpAmounts: { A1: "", A2: "" },
    error: null,
  };
}

/** The glyphs the page's buttons carry (none on a touch screen). */
export interface EndeavorHubGlyphs {
  readonly back: HintGlyph | null;
  readonly restock: HintGlyph | null;
}

function agentCardOf(run: EndeavorRun, agent: EndeavorAgent, leases: PictureLeases): EndeavorAgentCardModel {
  const identity = currentCardsById().get(String(agent.identityCardId));
  // The hero's own artwork, not the roster tile: the card is a character plate, so it draws the large picture.
  const hero = heroPictureOf(identity, leases, "large");
  return {
    agent: agent.id,
    title: currentAgentLabelOf(agent.id),
    heroName: identity ? cardDisplayName(identity) : String(agent.identityCardId),
    cardId: String(agent.identityCardId),
    picture:
      hero.src === null ? null : { src: hero.src, cover: hero.cover, ...(hero.retry ? { retry: hero.retry } : {}) },
    aspect: { id: agent.startingAspect, label: startingAspectLabelOf(agent.startingAspect) },
    // The resource strip ticket 09 asked for (ticket 17): spendable XP and every Asset owned, decked or General.
    // Ticket 20 adds the third tile: the Agent's Clearance standing, derived from the history by the package.
    resources: [
      { id: "xp", text: xpLabelOf(agent.xp) },
      { id: "assets", text: ownedAssetsLabelOf(agent) },
      { id: "clearance", text: clearanceLabelOf(run, agent.id) },
    ],
    openDeck: t("endeavor.hub.agentDeck", { agent: currentAgentLabelOf(agent.id) }),
  };
}

/**
 * "Reality 01 · Earth-616": the Reality the campaign is on, from the first cell the first Agent still owes. Both H.E.R.O.
 * documents are written by the same settlements, so the two Agents agree on the Reality even when their recruits differ,
 * and a run that has played nothing is in Reality 01, where the campaign begins (printed p. 1).
 */
function worldLabelOf(run: EndeavorRun): string {
  const { reality } = progressOf(run, run.agents[0].id);
  const row = REALITIES.find((candidate) => candidate.number === reality) ?? REALITIES[0]!;
  return t("endeavor.hub.world", { reality: row.name, earth: row.earth });
}

/** A card scan for a space's offer, held through the visit's leases; a card this build cannot name has no picture. */
function cardPictureOf(leases: PictureLeases, card: AnyCard | undefined): PictureSource {
  const held = leases.image(artFor(card, { kind: "front" }));
  return { src: held.src, missing: t("inspect.noScan"), ...(held.retry !== undefined ? { retry: held.retry } : {}) };
}

/** One shop space as the page shows it: the tier, its price, and the offer or the state that stands in for one. */
function shopSpaceOf(input: {
  readonly space: ShopSpaceView;
  readonly run: EndeavorRun;
  readonly buyer: AgentId;
  readonly leases: PictureLeases;
  readonly offerActions: boolean;
}): EndeavorShopSpaceModel {
  const { space, run, buyer, leases, offerActions } = input;
  const offered = space.state === "offered";
  const card = space.cardId === null ? undefined : currentCardsById().get(String(space.cardId));
  const chosen = run.agents.find((agent) => agent.id === buyer) ?? run.agents[0];
  // The delete question owns the page while it is up: the shop offers no action behind it.
  const canAct = offerActions && offered;
  return {
    tier: space.tier,
    tierLabel: shopTierLabelOf(space.tier),
    cost: shopCostLabelOf(space.cost),
    state: space.state,
    // An offer this build cannot name still shows the id it came with, never a blank space.
    label: offered ? (card ? cardDisplayName(card) : String(space.cardId)) : shopStateLabelOf(space.state),
    cardId: offered ? String(space.cardId) : null,
    picture: offered ? cardPictureOf(leases, card) : null,
    aspect: space.aspect === null ? null : { id: space.aspect, label: t(`aspect.${space.aspect}`) },
    choose: offerActions && space.state === "unresolved" ? { label: t("endeavor.helicarrier.choose") } : null,
    buyer: canAct
      ? {
          label: shopBuyerLabelOf(),
          options: run.agents.map((agent) => ({
            agent: agent.id,
            label: currentAgentLabelOf(agent.id),
            selected: agent.id === buyer,
          })),
        }
      : null,
    buy: canAct
      ? {
          label: shopBuyLabelOf(),
          // The package's own answer, not a second copy of its rules: a dimmed Buy and a refused purchase agree.
          disabled: buyRefusalOf(run, chosen?.id ?? buyer, space.tier),
        }
      : null,
  };
}

/** Why this Agent's Buy would be refused, in the package's words, or null when it would go through. */
function buyRefusalOf(run: EndeavorRun, agent: AgentId, tier: ShopTier): string | null {
  const check = purchaseCheck(run, agent, tier);
  return check.ok ? null : (check.problems[0]?.message ?? null);
}

function shopModelOf(
  shop: ShopView,
  run: EndeavorRun,
  buyer: Readonly<Record<ShopTier, AgentId>>,
  leases: PictureLeases,
  glyph: HintGlyph | null,
  offerActions: boolean,
): EndeavorShopModel {
  return {
    heading: t("endeavor.helicarrier.shop"),
    tierWord: t("endeavor.helicarrier.tierWord"),
    spaces: shop.spaces.map((space) => shopSpaceOf({ space, run, buyer: buyer[space.tier], leases, offerActions })),
    restock: { label: t("endeavor.helicarrier.restock"), glyph },
  };
}

/** "Your Choice", for the one space waiting on its Agent; null when none is (or the run moved on under it). */
function choiceOf(state: EndeavorHubState): EndeavorChoiceModel | null {
  const tier = state.choosingTier;
  if (tier === null) return null;
  const space = state.shop?.spaces.find((candidate) => candidate.tier === tier);
  if (!space || space.state !== "unresolved") return null;
  return {
    tier,
    heading: t("endeavor.helicarrier.choiceHeading"),
    intro: t("endeavor.helicarrier.choiceIntro", { tier }),
    closeLabel: t("endeavor.helicarrier.choiceClose"),
    aspects: POOL_ASPECTS.map((aspect) => ({ id: aspect, label: t(`aspect.${aspect}`) })),
  };
}

function restockConfirmOf(state: EndeavorHubState): EndeavorRestockConfirmModel | null {
  if (!state.confirmingRestock) return null;
  return {
    heading: t("endeavor.helicarrier.restockHeading"),
    body: t("endeavor.helicarrier.restockBody"),
    keepLabel: t("endeavor.helicarrier.keepShop"),
    confirmLabel: t("endeavor.helicarrier.confirmRestock"),
  };
}

/** "Buy this Asset?": what the chosen Agent is paying, and where the card goes. Null unless the question is up. */
function buyConfirmOf(state: EndeavorHubState): EndeavorBuyConfirmModel | null {
  const tier = state.buyingTier;
  const run = state.run;
  if (tier === null || !run) return null;
  const space = state.shop?.spaces.find((candidate) => candidate.tier === tier);
  if (!space || space.state !== "offered") return null;
  const card = space.cardId === null ? undefined : currentCardsById().get(String(space.cardId));
  return {
    heading: t("endeavor.helicarrier.buyHeading"),
    body: t("endeavor.helicarrier.buyBody", {
      card: card ? cardDisplayName(card) : String(space.cardId),
      agent: currentAgentLabelOf(state.buyer[tier]),
      cost: shopCostLabelOf(space.cost),
    }),
    keepLabel: t("endeavor.helicarrier.keepBuy"),
    confirmLabel: t("endeavor.helicarrier.confirmBuy"),
  };
}

/** The question a press on "Learn Justice · 2,500 XP" asks; null when nothing is being asked (or the run moved on). */
function learnConfirmOf(run: EndeavorRun, state: EndeavorHubState): EndeavorLearnConfirmModel | null {
  const pending = state.learning;
  if (!pending) return null;
  // The package's own answer: a run that moved on (a draft, an Encounter) simply stops asking.
  if (!learnCheck(run, pending.agent, pending.aspect).ok) return null;
  return {
    heading: t("endeavor.hub.learnHeading"),
    body: t("endeavor.hub.learnBody", {
      agent: currentAgentLabelOf(pending.agent),
      aspect: t(`aspect.${pending.aspect}`),
      cost: shopCostLabelOf(LEARN_ASPECT_COST),
    }),
    keepLabel: t("endeavor.hub.learnKeep"),
    confirmLabel: t("endeavor.hub.learnConfirm"),
  };
}

/** "Learn an Aspect": the rulebook's two Aspects for each Agent, each carrying the package's own refusal. */
function learnModelOf(run: EndeavorRun, state: EndeavorHubState): EndeavorLearnModel {
  return {
    heading: t("endeavor.hub.learnHeading"),
    intro: t("endeavor.hub.learnIntro"),
    agents: run.agents.map((agent) => ({
      agent: agent.id,
      title: currentAgentLabelOf(agent.id),
      xp: xpLabelOf(agent.xp),
      offers: LEARNABLE_ASPECTS.map((aspect) => {
        const check = learnCheck(run, agent.id, aspect);
        return {
          aspect,
          label: t("endeavor.hub.learnOffer", {
            aspect: t(`aspect.${aspect}`),
            cost: shopCostLabelOf(LEARN_ASPECT_COST),
          }),
          disabled: check.ok ? null : (check.problems[0]?.message ?? null),
        };
      }),
    })),
    confirm: learnConfirmOf(run, state),
  };
}

/** The question a press on an R&D bundle asks; null when nothing is being asked (or the run moved on). */
function researchConfirmOf(run: EndeavorRun, state: EndeavorHubState): EndeavorResearchConfirmModel | null {
  const pending = state.researching;
  if (!pending) return null;
  // The package's own answer: a run that moved on (a draft, a debrief, an Encounter) simply stops asking.
  if (!researchCheck(run, pending.agent, pending.aspect).ok) return null;
  return {
    heading: t("endeavor.hub.researchHeading"),
    body: t("endeavor.hub.researchBody", {
      agent: currentAgentLabelOf(pending.agent),
      aspect: t(`aspect.${pending.aspect}`),
      cost: shopCostLabelOf(RESEARCH_COST),
    }),
    keepLabel: t("endeavor.hub.researchKeep"),
    confirmLabel: t("endeavor.hub.researchConfirm"),
  };
}

/** The other Agent: a Trade always moves between the pair. */
const otherAgentOf = (agent: AgentId): AgentId => (agent === "A1" ? "A2" : "A1");

/** A card's name for a Trade row, or the id it came with when this build cannot name it. */
function tradeCardNameOf(asset: OwnedAsset): string {
  const card = currentCardsById().get(String(asset.cardId));
  return card ? cardDisplayName(card) : String(asset.cardId);
}

/** A giver's row in "Trade": their General Assets (never the deck's), and the XP amount they have typed. */
function tradeAgentModelOf(
  run: EndeavorRun,
  agent: EndeavorAgent,
  amounts: Readonly<Record<AgentId, string>>,
): EndeavorTradeAgentModel {
  const to = otherAgentOf(agent.id);
  const amountValue = amounts[agent.id] ?? "";
  const xpCheck = tradeXpCheck(run, agent.id, to, tradeXpAmountOf(amountValue));
  return {
    agent: agent.id,
    title: currentAgentLabelOf(agent.id),
    xp: xpLabelOf(agent.xp),
    assets: agent.generalAssets.map((asset) => {
      const check = tradeAssetCheck(run, agent.id, to, asset);
      return {
        asset,
        label: tradeCardNameOf(asset),
        meta: asset.cardTier === null ? null : t("endeavor.hub.tradeTier", { tier: asset.cardTier }),
        trade: {
          label: t("endeavor.hub.tradeAssetTo", { agent: currentAgentLabelOf(to) }),
          disabled: check.ok ? null : (check.problems[0]?.message ?? null),
        },
      };
    }),
    noAssetsLabel: t("endeavor.hub.tradeNoAssets"),
    xpTrade: {
      amountLabel: t("endeavor.hub.tradeXpAmount"),
      amountName: t("endeavor.hub.tradeXpAmountFor", { agent: currentAgentLabelOf(agent.id) }),
      amountValue,
      balance: xpLabelOf(agent.xp),
      trade: {
        label: t("endeavor.hub.tradeXpTo", { agent: currentAgentLabelOf(to) }),
        disabled: xpCheck.ok ? null : (xpCheck.problems[0]?.message ?? null),
      },
    },
  };
}

/** Each Agent's learned Aspects in words, or "none". */
function learnedWordsOf(agent: EndeavorAgent): string {
  const learned = learnedAspectsOf(agent);
  return learned.length === 0
    ? t("endeavor.hub.tradeNone")
    : learned.map((aspect) => t(`aspect.${aspect as PoolAspect}`)).join(", ");
}

/** Swap Aspects as the page offers it: the learned lists, and the package's own refusal (nothing, or an illegal deck). */
function swapModelOf(run: EndeavorRun): EndeavorSwapModel {
  const check = swapAspectsCheck(run);
  return {
    label: t("endeavor.hub.swapAspects"),
    disabled: check.ok ? null : (check.problems[0]?.message ?? null),
    lines: run.agents.map((agent) =>
      t("endeavor.hub.tradeLearned", { agent: currentAgentLabelOf(agent.id), aspects: learnedWordsOf(agent) }),
    ),
  };
}

/**
 * "Research and Development": one bundle per Agent per unlocked Aspect (basic, starting or learned), each carrying
 * the package's own refusal. A locked Aspect is never offered — like Buy, R&D purchases refuse locked Aspects.
 */
function researchModelOf(run: EndeavorRun, state: EndeavorHubState): EndeavorResearchModel {
  return {
    heading: t("endeavor.hub.researchHeading"),
    intro: t("endeavor.hub.researchIntro"),
    agents: run.agents.map((agent) => ({
      agent: agent.id,
      title: currentAgentLabelOf(agent.id),
      xp: xpLabelOf(agent.xp),
      offers: POOL_ASPECTS.filter((aspect) => agent.unlockedAspects.includes(aspect)).map((aspect) => {
        const check = researchCheck(run, agent.id, aspect);
        return {
          aspect,
          label: t("endeavor.hub.researchOffer", {
            aspect: t(`aspect.${aspect}`),
            cost: shopCostLabelOf(RESEARCH_COST),
          }),
          disabled: check.ok ? null : (check.problems[0]?.message ?? null),
        };
      }),
    })),
    confirm: researchConfirmOf(run, state),
  };
}

/**
 * What a receiver would hold learned after a swap, in words: the giver's learned Aspects with the receiver's Basic and
 * starting Aspect filtered out — an incoming Aspect the receiver already holds as their starting Aspect moves nothing
 * to them, so the question must present the effective result, never the intended incoming list.
 */
function resultingLearnedWordsOf(receiver: EndeavorAgent, giver: EndeavorAgent): string {
  const kept = new Set(["basic", receiver.startingAspect]);
  const learned = learnedAspectsOf(giver).filter((aspect) => !kept.has(aspect));
  return learned.length === 0
    ? t("endeavor.hub.tradeNoLearned")
    : `${learned.map((aspect) => t(`aspect.${aspect as PoolAspect}`)).join(", ")} learned`;
}

/** The question a Trade press asks; null when nothing is being asked (or the run moved on under it). */
function tradeConfirmOf(run: EndeavorRun, state: EndeavorHubState): EndeavorTradeConfirmModel | null {
  const pending = state.trading;
  if (!pending) return null;
  const heading = t("endeavor.hub.tradeHeading");
  const keepLabel = t("endeavor.hub.tradeKeep");
  if (pending.kind === "asset") {
    // The package's own answer: a movement that is no longer legal simply stops asking.
    if (!tradeAssetCheck(run, pending.from, pending.to, pending.asset).ok) return null;
    return {
      heading,
      body: t("endeavor.hub.tradeAssetBody", {
        card: tradeCardNameOf(pending.asset),
        from: currentAgentLabelOf(pending.from),
        to: currentAgentLabelOf(pending.to),
      }),
      keepLabel,
      confirmLabel: t("endeavor.hub.tradeConfirm"),
    };
  }
  if (pending.kind === "xp") {
    if (!tradeXpCheck(run, pending.from, pending.to, pending.amount).ok) return null;
    return {
      heading,
      body: t("endeavor.hub.tradeXpBody", {
        from: currentAgentLabelOf(pending.from),
        amount: formatCount(pending.amount),
        to: currentAgentLabelOf(pending.to),
      }),
      keepLabel,
      confirmLabel: t("endeavor.hub.tradeConfirm"),
    };
  }
  if (!swapAspectsCheck(run).ok) return null;
  const [first, second] = run.agents;
  return {
    heading,
    body: t("endeavor.hub.tradeSwapBody", {
      first: currentAgentLabelOf(first.id),
      second: currentAgentLabelOf(second.id),
      firstLearned: resultingLearnedWordsOf(first, second),
      secondLearned: resultingLearnedWordsOf(second, first),
    }),
    keepLabel,
    confirmLabel: t("endeavor.hub.swapConfirm"),
  };
}

/** "Trade": one giver's row per Agent, the swap between them, and the question a press asks. */
function tradeModelOf(run: EndeavorRun, state: EndeavorHubState): EndeavorTradeModel {
  return {
    heading: t("endeavor.hub.tradeHeading"),
    intro: t("endeavor.hub.tradeIntro"),
    assetsHeading: t("endeavor.hub.tradeAssets"),
    agents: run.agents.map((agent) => tradeAgentModelOf(run, agent, state.tradeXpAmounts)),
    swap: swapModelOf(run),
    confirm: tradeConfirmOf(run, state),
  };
}

export function hubPageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorHubState;
  readonly leases: PictureLeases;
  readonly glyphs: EndeavorHubGlyphs;
}): EndeavorHubPageModel {
  const { frame, state, leases, glyphs } = input;
  const run = state.run;
  const pending = run?.pendingSettlement ?? null;
  const debrief = run ? debriefOf(run) : null;
  const latest = run ? latestSettlement(run) : null;
  const undoReason = !run
    ? null
    : run.pendingSettlement
      ? t("endeavor.hub.undoDraft")
      : !latest
        ? t("endeavor.hub.undoNothing")
        : !latest.latest
          ? t("endeavor.hub.undoNotLatest")
          : null;
  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("endeavor.hub.back"),
      backName: t("endeavor.hub.back").replace(/^◂\s*/, ""),
      title: t("endeavor.hub.title"),
      right: run ? runDateLabel(run.createdAt) : "",
      backGlyph: glyphs.back,
    },
    runName: run?.name ?? "",
    kicker: t("endeavor.hub.kicker"),
    world: run ? worldLabelOf(run) : "",
    agentsHeading: t("endeavor.hub.agents"),
    agents: run ? run.agents.map((agent) => agentCardOf(run, agent, leases)) : [],
    // Between Encounters, and not behind the delete question: the Helicarrier's own actions (printed p. 10).
    learn: run && !pending && !debrief && !state.confirmingDelete ? learnModelOf(run, state) : null,
    // R&D is a Helicarrier purchase like Learn: between Encounters, no draft pending and no debrief owed.
    research: run && !pending && !debrief && !state.confirmingDelete ? researchModelOf(run, state) : null,
    // Trade is available exactly when Learn is: between Encounters, never behind a draft, a debrief or the delete question.
    trade: run && !pending && !debrief && !state.confirmingDelete ? tradeModelOf(run, state) : null,
    // A pending Settlement draft takes the shop's place, and so does an owed debrief: the run cannot buy, restock or
    // launch until the draft is settled or the reset is performed.
    shop:
      run && state.shop && !pending && !debrief
        ? shopModelOf(state.shop, run, state.buyer, leases, glyphs.restock, !state.confirmingDelete)
        : null,
    settlement: pending
      ? {
          heading: t("endeavor.hub.settlementHeading"),
          encounter: encounterNameOf(pending.attempt.scenarioId),
          line: t("endeavor.hub.settlementLine", {
            reality: String(pending.attempt.reality).padStart(2, "0"),
            dz: pending.attempt.dz,
            attempt: pending.attempt.attempt,
          }),
          label: t("endeavor.hub.settlementPending"),
          picture: encounterArtOf(pending.attempt.scenarioId),
        }
      : null,
    debrief:
      debrief && !pending
        ? {
            heading: t("endeavor.hub.debriefHeading"),
            body: t(debrief.outcome === "win" ? "endeavor.hub.debriefWin" : "endeavor.hub.debriefLoss"),
            restockLabel: t("endeavor.hub.debriefRestock"),
            keepLabel: debrief.maySkip ? t("endeavor.hub.debriefKeep") : null,
            picture: outcomeArtOf(debrief.outcome),
          }
        : null,
    undo: run && latest ? { label: t("endeavor.hub.undo"), reason: undoReason } : null,
    confirmUndo: state.confirmingUndo
      ? {
          heading: t("endeavor.hub.undo"),
          body: t("endeavor.hub.undoAsk"),
          keepLabel: t("endeavor.hub.undoCancel"),
          confirmLabel: t("endeavor.hub.undoConfirm"),
        }
      : null,
    confirmRestock: run ? restockConfirmOf(state) : null,
    confirmBuy: run ? buyConfirmOf(state) : null,
    choice: run ? choiceOf(state) : null,
    decks: run ? { label: t("endeavor.hub.decks") } : null,
    map: run && !pending && !debrief ? { label: t("endeavor.map.mapButton") } : null,
    // The document stays reachable between Encounters, even while a debrief is owed: it is where a recruit is recorded.
    hero: run ? { label: t("endeavor.hub.heroAction") } : null,
    // The shared Clearance document, likewise reachable as a document; its actions refuse while an Encounter runs.
    clearance: run ? { label: t("endeavor.hub.clearanceAction") } : null,
    // Read-only, so it stays reachable whatever the run is waiting on: the log is how a player explains the state.
    log: run ? { label: t("endeavor.hub.log") } : null,
    deleteRun: run ? { label: t("endeavor.hub.deleteRun") } : null,
    confirmingDelete: state.confirmingDelete,
    ask: t("endeavor.hub.ask"),
    keepLabel: t("endeavor.hub.keep"),
    confirmDeleteLabel: t("endeavor.hub.confirmDelete"),
    error: state.error,
    failed: state.failure
      ? {
          message: state.failure === "missing" ? t("endeavor.hub.notFound") : t("endeavor.hub.loadFailed"),
          backLabel: t("endeavor.hub.backToShelf"),
        }
      : null,
    loading: state.loading,
    reading: t("endeavor.hub.loading"),
  };
}
