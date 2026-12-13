import type { AgentId, AssetSource, CardTier } from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";

/** The ink bar across the top, the same shape the run home's has. */
export interface EndeavorDeckTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  /** The day the run was created. */
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** One row's single action: its word, the move it makes, and why it cannot be pressed (or null when it can). */
export interface EndeavorDeckActionModel {
  /** "Equip" or "Unequip". */
  readonly label: string;
  readonly move: "equip" | "unequip";
  /** The refusal in words, or null. A dimmed button keeps the reason as its tooltip. */
  readonly disabled: string | null;
}

/** One row's sale: the price on the button, and why it cannot be pressed (or null when it can). */
export interface EndeavorDeckSellModel {
  /** "Sell · 100 XP", or "Sell" when the copy is not part of the Supply. */
  readonly label: string;
  /** The refusal in words, or null. A package or Shawarma copy keeps its reason here. */
  readonly disabled: string | null;
}

/** The one question a sale asks before it writes. */
export interface EndeavorDeckConfirmModel {
  /** "Sell Haymaker for 50 XP? The copy returns to the Supply." */
  readonly question: string;
  readonly sellLabel: string;
  readonly keepLabel: string;
}

/** One card line: a face, its name, how many copies, where they came from, and what may be done with one. */
export interface EndeavorDeckRowModel {
  readonly key: string;
  /** The card the face stands for: the hover popover opens it, on desktop. */
  readonly cardId: string;
  readonly name: string;
  readonly quantity: number;
  readonly picture: PictureSource | null;
  /** "Signature card", "Package card", "Basic · Tier C". */
  readonly note: string;
  /** The owned Asset a press moves; null for the identity set, which is not an Asset and never leaves the deck. */
  readonly asset: { readonly cardTier: CardTier | null; readonly source: AssetSource } | null;
  /** Null for the identity set, which never leaves the deck. */
  readonly action: EndeavorDeckActionModel | null;
  /** Null for the identity set, which is not an Asset and cannot be sold. */
  readonly sell: EndeavorDeckSellModel | null;
}

/** One Mastery row's single action: Take from the shared deck, Equip from possession, or Unequip from the loadout. */
export interface EndeavorDeckMasteryActionModel {
  /** "Take", "Equip" or "Unequip". */
  readonly label: string;
  readonly move: "take-mastery" | "equip-mastery" | "unequip-mastery";
  /** The refusal in words, or null. A dimmed button keeps the reason as its tooltip. */
  readonly disabled: string | null;
}

/** One Mastery deck card: its face, its printed Unit Cost, and where it stands for the selected Agent. */
export interface EndeavorDeckMasteryRowModel {
  readonly key: string;
  /** The card the face stands for: the hover popover opens it, on desktop. */
  readonly cardId: string;
  readonly name: string;
  /** The printed Unit Cost equipping this card spends of the Agent's Mastery Units. */
  readonly unitCost: number;
  readonly picture: PictureSource | null;
  /** "Unit Cost 2". */
  readonly note: string;
  /** Equipped by this Agent, possessed by this Agent, still in the shared deck, or possessed by the other Agent. */
  readonly state: "equipped" | "possessed" | "available" | "other-agent";
  readonly action: EndeavorDeckMasteryActionModel;
}

/** One Agent's tab. */
export interface EndeavorDeckTabModel {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly title: string;
  readonly heroName: string;
  readonly selected: boolean;
}

/** One Agent's whole deck: the two sections, the live size and the one legality line. */
export interface EndeavorDeckAgentModel {
  readonly agent: AgentId;
  readonly title: string;
  readonly heroName: string;
  /** "Aggression". */
  readonly aspect: string;
  /** "40 counted cards (a deck holds 40–50; …)". */
  readonly size: string;
  readonly legal: boolean;
  /** "Legal deck", or the first reason the deck is not. */
  readonly legality: string;
  readonly deckHeading: string;
  readonly generalHeading: string;
  readonly deck: readonly EndeavorDeckRowModel[];
  readonly general: readonly EndeavorDeckRowModel[];
  /** The words in a section with no rows, or null. */
  readonly deckEmpty: string | null;
  readonly generalEmpty: string | null;
  readonly masteryHeading: string;
  /** "Mastery loadout: 1 of 3 Units": the equipped cost against this Agent's derived Units. */
  readonly masteryCapacity: string;
  /** Every card of the Mastery deck, for taking, equipping and unequipping between Encounters. */
  readonly mastery: readonly EndeavorDeckMasteryRowModel[];
}

/** Everything the deck screen shows. */
export interface EndeavorDeckPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorDeckTopBarModel;
  readonly runName: string;
  readonly tabs: readonly EndeavorDeckTabModel[];
  /** The selected Agent's deck; null until the run is read. */
  readonly agent: EndeavorDeckAgentModel | null;
  /** The sale waiting for its confirmation; null when no sale is pending. */
  readonly confirm: EndeavorDeckConfirmModel | null;
  /** A move or save that failed; null for none. */
  readonly error: string | null;
  /** The run could not be read (gone, or storage failed): the page says so and offers the way back. */
  readonly failed: { readonly message: string; readonly backLabel: string } | null;
  readonly loading: boolean;
  /** "Reading the deck.", while loading. */
  readonly reading: string;
}

/** What the deck screen says as one typed event. */
export type EndeavorDeckEvent =
  | { readonly type: "back" }
  | { readonly type: "tab"; readonly agent: AgentId }
  | {
      readonly type: "equip" | "unequip";
      readonly cardId: string;
      readonly cardTier: CardTier | null;
      readonly source: AssetSource;
    }
  | { readonly type: "sell"; readonly cardId: string; readonly cardTier: CardTier | null; readonly source: AssetSource }
  | {
      readonly type: "take-mastery" | "equip-mastery" | "unequip-mastery";
      readonly cardId: string;
    }
  | { readonly type: "confirm-sell" }
  | { readonly type: "keep-sell" };

export const ENDEAVOR_DECK_EVENT = "mc-endeavor-deck";
