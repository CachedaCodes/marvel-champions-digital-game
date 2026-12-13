import type { AgentId, Specialization } from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";

/** The ink bar across the top. */
export interface EndeavorClearanceTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** One Agent toggle tab. */
export interface EndeavorClearanceAgentTab {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly title: string;
  readonly selected: boolean;
}

/** One cell of the shared document: a rank, what it grants, and who has claimed it. */
export interface EndeavorClearanceRankModel {
  readonly rank: number;
  /** "Rank 02". */
  readonly rankLabel: string;
  /** "250 XP"; "Start" at rank 01. */
  readonly costLabel: string;
  /** The fixed grant's name: the card's name, "Life Model Decoy access", "+1 Mastery Unit", or "Start". */
  readonly rewardLabel: string;
  /** The granted card, so a mouse over its face opens the card hover; null for LMD, Mastery and Start cells. */
  readonly cardId: string | null;
  readonly picture: PictureSource | null;
  /** "Claimed by Agent 2", or for rank 05 "{agent} crossed here"; null while the cell is unclaimed. */
  readonly status: string | null;
  /** The claim action, drawn only on the selected Agent's next rank in this column. */
  readonly claim: { readonly label: string; readonly enabled: boolean; readonly reason: string | null } | null;
}

/** One Specialization column of the shared document. */
export interface EndeavorClearanceColumnModel {
  readonly specialization: Specialization;
  /** "Commander". */
  readonly title: string;
  /** "Leadership column": the Aspect whose colour heads it. */
  readonly subtitle: string;
  /** This column is the selected Agent's current Specialization. */
  readonly current: boolean;
  /** "Following this specialization", "{other Agent} follows this specialization", or null. */
  readonly status: string | null;
  /** Follow (switch to) this column for free; null while the selected Agent follows it or the other Agent holds it. */
  readonly follow: { readonly label: string; readonly enabled: boolean; readonly reason: string | null } | null;
  readonly ranks: readonly EndeavorClearanceRankModel[];
}

/** The claim confirmation: what the rank costs and grants, and the two answers. */
export interface EndeavorClearanceConfirmModel {
  readonly heading: string;
  readonly body: string;
  readonly keepLabel: string;
  readonly confirmLabel: string;
}

/** Everything the Clearance page shows. */
export interface EndeavorClearancePageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorClearanceTopBarModel;
  readonly intro: string;
  readonly agentsHeading: string;
  readonly agents: readonly EndeavorClearanceAgentTab[];
  readonly standingHeading: string;
  /** "{agent} follows the {specialization} specialization, highest rank claimed {rank}.", or that none is chosen yet. */
  readonly standing: string;
  readonly lmdHeading: string;
  /** The selected Agent's Life Model Decoy access in words: none, standard or advanced. */
  readonly lmd: string;
  readonly columnsHeading: string;
  readonly columns: readonly EndeavorClearanceColumnModel[];
  /** The claim question while it is up; null otherwise. */
  readonly dialog: EndeavorClearanceConfirmModel | null;
  readonly error: string | null;
  readonly failed: { readonly message: string; readonly backLabel: string } | null;
  readonly loading: boolean;
  readonly reading: string;
}

/** What the Clearance page says as one typed event. */
export type EndeavorClearanceEvent =
  | { readonly type: "back" }
  | { readonly type: "select-agent"; readonly agent: AgentId }
  | { readonly type: "follow"; readonly specialization: Specialization }
  | { readonly type: "claim"; readonly specialization: Specialization; readonly rank: number }
  | { readonly type: "confirm-claim" }
  | { readonly type: "keep-claim" };

export const ENDEAVOR_CLEARANCE_EVENT = "mc-endeavor-clearance";
