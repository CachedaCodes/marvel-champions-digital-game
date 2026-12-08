/**
 * The Endeavor shelf's rows: what `views/endeavor/mc-endeavor-shelf-page` shows for each stored run, as plain data.
 *
 * A run's `name` is generated once, at Suit-Up, as "Black Widow & Hulk · 2026-12-08" (`@mc/endeavor`'s `runNameOf`),
 * and it is where the shelf's two lines come from: the heroes before the last " · ", and the date from the record's own
 * ISO `createdAt`, formatted in the card language. No screen holds a run of its own; this only words a summary.
 */
import type { EndeavorSummary } from "@mc/endeavor";
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";

/** One run as the shelf draws it. */
export interface EndeavorShelfRowModel {
  readonly id: string;
  /** "Black Widow & Hulk": the heroes the run was named for. */
  readonly title: string;
  /** "8 Dec 2026": the day it was created. */
  readonly detail: string;
  /** The generated name as stored, for the row's accessible title. */
  readonly fullName: string;
  /** The row is asking "Delete this run?" and shows its two answers instead of Open / Delete. */
  readonly confirming: boolean;
  readonly openLabel: string;
  readonly deleteLabel: string;
  readonly ask: string;
  readonly keepLabel: string;
  readonly confirmDeleteLabel: string;
}

/** The heroes of a generated run name: everything before its last " · ". */
export function runHeroesOf(name: string): string {
  const at = name.lastIndexOf(" · ");
  return at < 0 ? name : name.slice(0, at);
}

/** A run's creation day in the card language's own date form, or the stored text when it isn't a date. */
export function runDateLabel(createdAt: string, lang: CardLanguage = artLanguageNow()): string {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return createdAt;
  return new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(at);
}

/** One summary as the shelf's row; `confirming` is the run the shelf is asking to delete. */
export function shelfRowOf(summary: EndeavorSummary, confirming: boolean): EndeavorShelfRowModel {
  return {
    id: summary.id,
    title: runHeroesOf(summary.name),
    detail: runDateLabel(summary.createdAt),
    fullName: summary.name,
    confirming,
    openLabel: t("endeavor.shelf.open"),
    deleteLabel: t("endeavor.shelf.delete"),
    ask: t("endeavor.shelf.ask"),
    keepLabel: t("endeavor.shelf.keep"),
    confirmDeleteLabel: t("endeavor.shelf.confirmDelete"),
  };
}
