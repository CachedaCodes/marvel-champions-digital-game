import type { AgentId, InfluenceTier } from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";

/** The ink bar across the top. */
export interface EndeavorHeroTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** One Agent toggle tab. */
export interface EndeavorHeroAgentTab {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly title: string;
  readonly selected: boolean;
}

/** One H.E.R.O. cell: its three derived checkboxes, the hero written into it, and where its boxes point. */
export interface EndeavorHeroCellModel {
  readonly tier: InfluenceTier;
  /** "Tier C". */
  readonly tierLabel: string;
  /** The three boxes, in printed order; a marked one is crossed. */
  readonly boxes: readonly boolean[];
  /** The starting hero or the recruit written into the cell; null while it is empty. */
  readonly recruit: string | null;
  /** The recruited hero's own artwork, which the cell wears as its card face; null while it is empty. */
  readonly picture: PictureSource | null;
  /** "Reveals Tier-B heroes", or "Recruits into Tier B". */
  readonly target: string;
}

/** One Reality's row of four cells. */
export interface EndeavorHeroRealityModel {
  readonly reality: number;
  /** "Reality 01 · Earth-616". */
  readonly label: string;
  readonly cells: readonly EndeavorHeroCellModel[];
}

/** One hero in the shared Candidate Pool. */
export interface EndeavorHeroCandidateModel {
  readonly cardId: string;
  readonly name: string;
  /** "Tier B". */
  readonly tierLabel: string;
  /** "Revealed by Agent 1". */
  readonly revealedBy: string;
  readonly picture: PictureSource | null;
}

/** The recruit dialog: the eligible candidates of the completed cell's target tier. */
export interface EndeavorHeroRecruitDialogModel {
  readonly heading: string;
  readonly intro: string;
  readonly closeLabel: string;
  readonly candidates: readonly EndeavorHeroCandidateModel[];
}

/** Everything the H.E.R.O. page shows. */
export interface EndeavorHeroPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorHeroTopBarModel;
  readonly intro: string;
  readonly agentsHeading: string;
  readonly agents: readonly EndeavorHeroAgentTab[];
  readonly progressHeading: string;
  /** "Reality 01 · Tier C: win DZ-2", "Recruit into Tier B", or "Reality complete". */
  readonly progress: string;
  readonly matrixHeading: string;
  readonly realities: readonly EndeavorHeroRealityModel[];
  readonly candidatesHeading: string;
  readonly candidates: readonly EndeavorHeroCandidateModel[];
  readonly candidatesEmpty: string;
  /** The recruit action for the current cell; null while the selected Agent owes no recruit. */
  readonly recruit: { readonly label: string; readonly enabled: boolean; readonly reason: string | null } | null;
  readonly dialog: EndeavorHeroRecruitDialogModel | null;
  readonly error: string | null;
  readonly failed: { readonly message: string; readonly backLabel: string } | null;
  readonly loading: boolean;
  readonly reading: string;
}

/** What the H.E.R.O. page says as one typed event. */
export type EndeavorHeroEvent =
  | { readonly type: "back" }
  | { readonly type: "select-agent"; readonly agent: AgentId }
  | { readonly type: "open-recruit" }
  | { readonly type: "close-recruit" }
  | { readonly type: "recruit"; readonly cardId: string };

export const ENDEAVOR_HERO_EVENT = "mc-endeavor-hero";
