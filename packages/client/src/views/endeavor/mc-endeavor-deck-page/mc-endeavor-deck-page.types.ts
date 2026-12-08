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
}

/** Everything the deck screen shows. */
export interface EndeavorDeckPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorDeckTopBarModel;
  readonly runName: string;
  readonly tabs: readonly EndeavorDeckTabModel[];
  /** The selected Agent's deck; null until the run is read. */
  readonly agent: EndeavorDeckAgentModel | null;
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
    };

export const ENDEAVOR_DECK_EVENT = "mc-endeavor-deck";
