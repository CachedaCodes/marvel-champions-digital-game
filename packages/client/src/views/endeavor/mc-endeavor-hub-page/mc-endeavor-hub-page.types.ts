import type { AgentId } from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";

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
  /** The identity card the face stands for: hovering the picture shows that card. */
  readonly cardId: string;
  readonly picture: PictureSource | null;
  readonly aspect: string;
  /** "40-card deck". */
  readonly deck: string;
  /** "XP 0". */
  readonly xp: string;
}

/** Everything the run home shows (ticket 3 grows this into the Helicarrier). */
export interface EndeavorHubPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorHubTopBarModel;
  /** The run's automatic name, as stored. */
  readonly runName: string;
  readonly agentsHeading: string;
  readonly agents: readonly EndeavorAgentCardModel[];
  readonly deleteRun: { readonly label: string } | null;
  /** The page is asking "Delete this run?": its sentence and two answers replace the delete action. */
  readonly confirmingDelete: boolean;
  readonly ask: string;
  readonly keepLabel: string;
  readonly confirmDeleteLabel: string;
  /** A delete that failed; null for none. */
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
  | { readonly type: "confirm-delete" };

export const ENDEAVOR_HUB_EVENT = "mc-endeavor-hub";
