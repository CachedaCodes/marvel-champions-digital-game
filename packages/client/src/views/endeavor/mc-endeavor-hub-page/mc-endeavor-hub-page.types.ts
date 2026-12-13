import type { AgentId, OwnedAsset, PoolAspect, ShopSpace, ShopTier } from "@mc/endeavor";
import type { HintGlyph, PictureSource, StatTile } from "@mc/ui";

/** The ink bar across the top. */
export interface EndeavorHubTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  /** The day the run was created. */
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** One Agent on the run home: who they are, what they brought, and what they have earned so far. */
export interface EndeavorAgentCardModel {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly title: string;
  readonly heroName: string;
  /** The identity card the portrait stands for: hovering it shows that card. */
  readonly cardId: string;
  /** The hero's own artwork (the large picture, not the roster tile), cropped toward the face. */
  readonly picture: PictureSource | null;
  /** The Agent's starting Aspect: its id (the chip's own colour) and its word. */
  readonly aspect: { readonly id: PoolAspect; readonly label: string };
  /** The Agent's resources as boxed counts: XP balance, Assets owned, and Clearance standing (ticket 20). */
  readonly resources: readonly StatTile[];
  /** "Open Agent 1's deck": what a press on the plate says, and its accessible name. */
  readonly openDeck: string;
}

/** The three-or-five states a Helicarrier shop space can be in (`@mc/endeavor`'s own words). */
export type EndeavorShopState = ShopSpace["state"];

/** The Agent selector over a space's Buy: which Agent would pay. */
export interface EndeavorBuyerModel {
  /** "Buy for". */
  readonly label: string;
  readonly options: readonly {
    readonly agent: AgentId;
    /** "Agent 1". */
    readonly label: string;
    readonly selected: boolean;
  }[];
}

/** A space's Buy: its word, and why it cannot be pressed (or null when it can). */
export interface EndeavorBuyModel {
  readonly label: string;
  readonly disabled: string | null;
}

/** One of the shop's three spaces: what it sells, what a purchase costs and what it holds now. */
export interface EndeavorShopSpaceModel {
  readonly tier: ShopTier;
  /** "Tier B". */
  readonly tierLabel: string;
  /** "250 XP": what a purchase here costs (the rulebook prices Buy in XP). */
  readonly cost: string;
  readonly state: EndeavorShopState;
  /** The offered card's name, or the space's state in words ("Not restocked yet"). */
  readonly label: string;
  /** The offered card, so a mouse over its face opens the card hover; null for no offer. */
  readonly cardId: string | null;
  readonly picture: PictureSource | null;
  /** The Aspect the space rolled (or an empty space's), with its name; null until one is known. */
  readonly aspect: { readonly id: PoolAspect; readonly label: string } | null;
  /** "Choose the Aspect" while the space waits on a rolled 6; null otherwise. */
  readonly choose: { readonly label: string } | null;
  /** The Buyer selector an offer carries; null when the space holds nothing to buy. */
  readonly buyer: EndeavorBuyerModel | null;
  /** The Buy action an offer carries; null when the space holds nothing to buy. */
  readonly buy: EndeavorBuyModel | null;
}

/** The Helicarrier's shop: three spaces and the one action that fills them. */
export interface EndeavorShopModel {
  readonly heading: string;
  /** "Tier": the small word beside a space's own letter (B, A, S). */
  readonly tierWord: string;
  /** Tier B, then A, then S: the order a restock rolls them. */
  readonly spaces: readonly EndeavorShopSpaceModel[];
  readonly restock: { readonly label: string; readonly glyph: HintGlyph | null };
}

/** Restock's confirmation: what it does, and the two answers. */
export interface EndeavorRestockConfirmModel {
  readonly heading: string;
  readonly body: string;
  readonly keepLabel: string;
  readonly confirmLabel: string;
}

/** Buy's confirmation: what the chosen Agent is paying for, and the two answers. */
export interface EndeavorBuyConfirmModel {
  readonly heading: string;
  readonly body: string;
  readonly keepLabel: string;
  readonly confirmLabel: string;
}

/** The "Your Choice" dialog a space that rolled a 6 opens: the five pool Aspects to pick from. */
export interface EndeavorChoiceModel {
  readonly tier: ShopTier;
  readonly heading: string;
  /** "Tier B rolled a 6. Pick the Aspect its offer draws from." */
  readonly intro: string;
  readonly closeLabel: string;
  readonly aspects: readonly { readonly id: PoolAspect; readonly label: string }[];
}

/** One Aspect a run home offers to teach an Agent: its word and price, and why it cannot be pressed (or null). */
export interface EndeavorLearnOfferModel {
  readonly aspect: PoolAspect;
  /** "Learn Justice · 2,500 XP". */
  readonly label: string;
  readonly disabled: string | null;
}

/** One Agent's row in "Learn an Aspect": who pays, what they have, and the two Aspects on offer. */
export interface EndeavorLearnAgentModel {
  readonly agent: AgentId;
  readonly title: string;
  readonly xp: string;
  readonly offers: readonly EndeavorLearnOfferModel[];
}

/** "Learn an Aspect": the rulebook's two Aspects per Agent, and the question a press asks. */
export interface EndeavorLearnModel {
  readonly heading: string;
  readonly intro: string;
  readonly agents: readonly EndeavorLearnAgentModel[];
  readonly confirm: EndeavorLearnConfirmModel | null;
}

/** Learn an Aspect's confirmation: what the XP buys, and the two answers. */
export interface EndeavorLearnConfirmModel {
  readonly heading: string;
  readonly body: string;
  readonly keepLabel: string;
  readonly confirmLabel: string;
}

/** One unlocked Aspect an R&D bundle can be bought of: its word and price, and why it cannot be pressed (or null). */
export interface EndeavorResearchOfferModel {
  readonly aspect: PoolAspect;
  /** "R&D · Justice · 750 XP". */
  readonly label: string;
  readonly disabled: string | null;
}

/** One Agent's row in Research and Development: who pays, what they have, and one bundle per unlocked Aspect. */
export interface EndeavorResearchAgentModel {
  readonly agent: AgentId;
  readonly title: string;
  readonly xp: string;
  readonly offers: readonly EndeavorResearchOfferModel[];
}

/** Research and Development: one bundle offer per unlocked Aspect per Agent, and the question a press asks. */
export interface EndeavorResearchModel {
  readonly heading: string;
  readonly intro: string;
  readonly agents: readonly EndeavorResearchAgentModel[];
  readonly confirm: EndeavorResearchConfirmModel | null;
}

/** R&D's confirmation: what the XP buys, and the two answers. */
export interface EndeavorResearchConfirmModel {
  readonly heading: string;
  readonly body: string;
  readonly keepLabel: string;
  readonly confirmLabel: string;
}

/** One givable Asset of "Trade": a General Asset, its name and tier, and the press that offers it to the other Agent. */
export interface EndeavorTradeAssetModel {
  /** The copy that would move, exactly as owned. */
  readonly asset: OwnedAsset;
  readonly label: string;
  /** "Tier S" where the copy has a Card Tier; null for a starter-package copy. */
  readonly meta: string | null;
  /** "Trade to Agent 2", and why it cannot be pressed (or null). */
  readonly trade: { readonly label: string; readonly disabled: string | null };
}

/** The XP a giver may move: the amount as typed, its balance, and the press that offers it to the other Agent. */
export interface EndeavorTradeXpModel {
  /** "XP amount": the caption over the field. */
  readonly amountLabel: string;
  /** "XP amount for Agent 1": the field's own name, for assistive tech where the caption would collide. */
  readonly amountName: string;
  /** What the giver has typed so far; the screen keeps the text. */
  readonly amountValue: string;
  /** "XP 1,000": the giver's balance, the bound the amount is judged against. */
  readonly balance: string;
  /** "Trade XP to Agent 2", and why the typed amount cannot be pressed (or null). */
  readonly trade: { readonly label: string; readonly disabled: string | null };
}

/** One giver's row in "Trade": who gives, what they may give, and the XP they may move. */
export interface EndeavorTradeAgentModel {
  readonly agent: AgentId;
  readonly title: string;
  readonly xp: string;
  /** The giver's General Assets, in owned order; decked Assets are never here. */
  readonly assets: readonly EndeavorTradeAssetModel[];
  readonly noAssetsLabel: string;
  readonly xpTrade: EndeavorTradeXpModel;
}

/** Swap Aspects: each Agent's learned Aspects in words, and the press that exchanges them whole (or why it cannot). */
export interface EndeavorSwapModel {
  readonly label: string;
  readonly disabled: string | null;
  /** "Agent 1 learned: Justice", one line per Agent; "none" where an Agent has learned nothing. */
  readonly lines: readonly string[];
}

/** A Trade confirmation: the one movement being asked about, and the two answers. */
export interface EndeavorTradeConfirmModel {
  readonly heading: string;
  readonly body: string;
  readonly keepLabel: string;
  readonly confirmLabel: string;
}

/** "Trade": General Assets and XP either way between the Agents, and the learned-Aspects swap. */
export interface EndeavorTradeModel {
  readonly heading: string;
  readonly intro: string;
  readonly assetsHeading: string;
  readonly agents: readonly EndeavorTradeAgentModel[];
  readonly swap: EndeavorSwapModel;
  readonly confirm: EndeavorTradeConfirmModel | null;
}

/** The banner a pending Settlement draft puts in the shop's place: what it is, and the one way to it. */
export interface EndeavorSettlementBannerModel {
  /** "Encounter to settle". */
  readonly heading: string;
  /** The scenario's name. */
  readonly encounter: string;
  /** "Reality 01 · DZ-1 · Attempt 1". */
  readonly line: string;
  /** "Show the Aftermath". */
  readonly label: string;
  /** The Encounter's own villain art; null when the box has none filed. */
  readonly picture: PictureSource | null;
}

/** The debrief the Helicarrier is owed before the next Encounter. */
export interface EndeavorDebriefModel {
  readonly heading: string;
  /** "The mission was a success: the shop must be restocked", or the loss's choice. */
  readonly body: string;
  readonly restockLabel: string;
  /** The loss's "keep it" answer; null after a win, whose reset is obligatory. */
  readonly keepLabel: string | null;
  /** The game's outcome scene (the shared defeat where the box has none); null for a win with no scene. */
  readonly picture: PictureSource | null;
}

/** The Undo the last settlement carries. */
export interface EndeavorUndoModel {
  readonly label: string;
  /** Why it cannot be pressed (a draft pending, or not the latest), or null when it can. */
  readonly reason: string | null;
}

/** The Undo confirmation while the page is asking. */
export interface EndeavorUndoConfirmModel {
  readonly heading: string;
  readonly body: string;
  readonly keepLabel: string;
  readonly confirmLabel: string;
}

/** Everything the Helicarrier shows. */
export interface EndeavorHubPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorHubTopBarModel;
  /** "S.H.I.E.L.D. Helicarrier": the band's own caption over the run's name. */
  readonly kicker: string;
  /** The run's automatic name, as stored. */
  readonly runName: string;
  /** "Reality 01 · Earth-616": the Reality the campaign is on, beside the run's name. */
  readonly world: string;
  readonly agentsHeading: string;
  readonly agents: readonly EndeavorAgentCardModel[];
  /** "Learn an Aspect": between Encounters, and null while a draft is pending or a debrief is owed. */
  readonly learn: EndeavorLearnModel | null;
  /** "Research and Development": between Encounters, and null while a draft is pending or a debrief is owed. */
  readonly research: EndeavorResearchModel | null;
  /** "Trade": available exactly when Learn is, and null under the same gates. */
  readonly trade: EndeavorTradeModel | null;
  /** The shop as it stands; null until the run is read, and while a Settlement draft is pending. */
  readonly shop: EndeavorShopModel | null;
  /** The draft waiting to be settled; while it exists the shop and the map give way to it. */
  readonly settlement: EndeavorSettlementBannerModel | null;
  /** The reset the Helicarrier is owed; while it stands the map gives way to it and no launch can start. */
  readonly debrief: EndeavorDebriefModel | null;
  /** Undo of the latest settlement, when there is one to offer. */
  readonly undo: EndeavorUndoModel | null;
  /** The Undo confirmation while the page is asking; null otherwise. */
  readonly confirmUndo: EndeavorUndoConfirmModel | null;
  /** The Restock confirmation while the page is asking; null otherwise. */
  readonly confirmRestock: EndeavorRestockConfirmModel | null;
  /** The Buy confirmation while the page is asking; null otherwise. */
  readonly confirmBuy: EndeavorBuyConfirmModel | null;
  /** The "Your Choice" dialog of the space waiting on its Agent; null when no space is. */
  readonly choice: EndeavorChoiceModel | null;
  /** The action that opens the deck screen; null until the run is read. */
  readonly decks: { readonly label: string } | null;
  /** The action that opens the Reality map; null until the run is read. */
  readonly map: { readonly label: string } | null;
  /** The action that opens the H.E.R.O. document; null until the run is read. */
  readonly hero: { readonly label: string } | null;
  /** The action that opens the shared Clearance document; null until the run is read. */
  readonly clearance: { readonly label: string } | null;
  /** The read-only action that opens the run log, below the Agent plates; null until the run is read. */
  readonly log: { readonly label: string } | null;
  readonly deleteRun: { readonly label: string } | null;
  /** The page is asking "Delete this run?": its sentence and two answers replace the delete action. */
  readonly confirmingDelete: boolean;
  readonly ask: string;
  readonly keepLabel: string;
  readonly confirmDeleteLabel: string;
  /** A restock or delete that failed, or a run another writer moved on; null for none. */
  readonly error: string | null;
  /** The run could not be read (gone, or storage failed): the page says so and offers the way back to the shelf. */
  readonly failed: { readonly message: string; readonly backLabel: string } | null;
  readonly loading: boolean;
  /** "Reading the run…", while loading. */
  readonly reading: string;
}

/** What the run home says as one typed event. */
export type EndeavorHubEvent =
  | { readonly type: "back" }
  | { readonly type: "delete-run" }
  | { readonly type: "keep-run" }
  | { readonly type: "confirm-delete" }
  | { readonly type: "restock" }
  | { readonly type: "keep-shop" }
  | { readonly type: "confirm-restock" }
  | { readonly type: "choose-aspect"; readonly tier: ShopTier }
  | { readonly type: "pick-aspect"; readonly tier: ShopTier; readonly aspect: PoolAspect }
  | { readonly type: "choose-buyer"; readonly tier: ShopTier; readonly agent: AgentId }
  | { readonly type: "buy"; readonly tier: ShopTier }
  | { readonly type: "keep-buy" }
  | { readonly type: "confirm-buy" }
  | { readonly type: "decks"; readonly agent?: AgentId }
  | { readonly type: "map" }
  | { readonly type: "hero" }
  | { readonly type: "clearance" }
  | { readonly type: "log" }
  | { readonly type: "learn"; readonly agent: AgentId; readonly aspect: PoolAspect }
  | { readonly type: "keep-learn" }
  | { readonly type: "confirm-learn" }
  | { readonly type: "research"; readonly agent: AgentId; readonly aspect: PoolAspect }
  | { readonly type: "keep-research" }
  | { readonly type: "confirm-research" }
  | { readonly type: "trade-asset"; readonly from: AgentId; readonly to: AgentId; readonly asset: OwnedAsset }
  | { readonly type: "trade-xp-amount"; readonly agent: AgentId; readonly value: string }
  | { readonly type: "trade-xp"; readonly agent: AgentId }
  | { readonly type: "swap-aspects" }
  | { readonly type: "keep-trade" }
  | { readonly type: "confirm-trade" }
  | { readonly type: "show-aftermath" }
  | { readonly type: "debrief-restock" }
  | { readonly type: "debrief-keep" }
  | { readonly type: "undo" }
  | { readonly type: "keep-undo" }
  | { readonly type: "confirm-undo" };

export const ENDEAVOR_HUB_EVENT = "mc-endeavor-hub";
