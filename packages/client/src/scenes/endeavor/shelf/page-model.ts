/**
 * The shelf page model: what `views/endeavor/mc-endeavor-shelf-page` shows, from the reads and the row state. The page
 * and its parts render this and decide nothing.
 */
import type { EndeavorSummary } from "@mc/endeavor";
import type { HintGlyph } from "@mc/ui";
import { t, tPlural } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { shelfRowOf } from "../../../view/endeavor-shelf-model.js";
import type { EndeavorShelfPageModel } from "../../../views/endeavor/mc-endeavor-shelf-page/mc-endeavor-shelf-page.types.js";

/** What the shelf holds while its screen is open. */
export interface EndeavorShelfState {
  /** Every stored run, most recently created first. */
  summaries: readonly EndeavorSummary[];
  /** The run the shelf is asking to delete, or null. */
  confirming: string | null;
  /** The first read has not answered yet. */
  loading: boolean;
  /** The list could not be read (the page offers Retry instead of the runs). */
  loadFailed: boolean;
  /** A delete that failed, said above the list; null for none. */
  error: string | null;
}

/** The glyphs the page's buttons carry (none on a touch screen). */
export interface EndeavorShelfGlyphs {
  readonly back: HintGlyph | null;
  readonly newRun: HintGlyph | null;
}

export function shelfPageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorShelfState;
  readonly glyphs: EndeavorShelfGlyphs;
}): EndeavorShelfPageModel {
  const { state } = input;
  const rows = state.summaries.map((summary) => shelfRowOf(summary, summary.id === state.confirming));
  return {
    phone: input.frame.phone,
    topBar: {
      backLabel: input.frame.phone ? "◂" : t("endeavor.shelf.back"),
      backName: t("endeavor.shelf.back").replace(/^◂\s*/, ""),
      title: t("endeavor.shelf.title"),
      right: state.loading || state.loadFailed ? "" : tPlural("endeavor.shelf.runs", rows.length),
      backGlyph: input.glyphs.back,
    },
    note: t("endeavor.shelf.note"),
    empty:
      rows.length === 0 && !state.loading && !state.loadFailed
        ? { message: t("endeavor.shelf.empty"), detail: t("endeavor.shelf.emptyDetail") }
        : null,
    rows,
    newRun: { label: t("endeavor.shelf.newRun"), glyph: input.glyphs.newRun },
    error: state.error,
    failed: state.loadFailed
      ? { message: t("endeavor.shelf.loadFailed"), retryLabel: t("endeavor.shelf.retry") }
      : null,
    loading: state.loading,
    reading: t("endeavor.shelf.loading"),
  };
}
