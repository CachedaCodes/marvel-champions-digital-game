import type { HintGlyph, PictureSource } from "@mc/ui";
import type { EndeavorShelfRowModel } from "../../../view/endeavor-shelf-model.js";

/** The ink bar across the top. */
export interface EndeavorShelfTopBarModel {
  /** "◂ Title" (a phone: the bare arrow). */
  readonly backLabel: string;
  /** What a screen reader says for a bare arrow. */
  readonly backName: string;
  readonly title: string;
  /** "2 runs". */
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/**
 * Everything the Endeavor shelf shows. `phone` is a phone or a sideways phone: tighter gutters and a smaller bar. The
 * list scrolls as one page; the New run action sits in the ink action bar.
 */
export interface EndeavorShelfPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorShelfTopBarModel;
  /** "Endeavor is a fan-made mode: its runs are separate from the box campaigns." */
  readonly note: string;
  /** The list has nothing to show (and is not failed): the empty state, with the New run action still in the bar. */
  readonly empty: { readonly message: string; readonly detail: string } | null;
  readonly rows: readonly EndeavorShelfRowModel[];
  /** The mode's key art beside the list, where the screen is wide enough to hold it; null for none. */
  readonly art: PictureSource | null;
  readonly newRun: { readonly label: string; readonly glyph: HintGlyph | null };
  /** What went wrong (a delete that failed), said above the list; null for none. */
  readonly error: string | null;
  /** The list could not be read at all: the page says so and offers Retry (and Back) instead of the list. */
  readonly failed: { readonly message: string; readonly retryLabel: string } | null;
  /** The first read has not answered yet: the page says it is reading rather than "none". */
  readonly loading: boolean;
  /** "Reading your runs…", while loading. */
  readonly reading: string;
}

/** What the shelf says as one typed event (the screen module turns it into a load, a navigation or a delete). */
export type EndeavorShelfEvent =
  | { readonly type: "back" }
  | { readonly type: "new-run" }
  | { readonly type: "open"; readonly id: string }
  | { readonly type: "delete"; readonly id: string }
  | { readonly type: "keep"; readonly id: string }
  | { readonly type: "confirm-delete"; readonly id: string }
  | { readonly type: "retry" };

export const ENDEAVOR_SHELF_EVENT = "mc-endeavor-shelf";
