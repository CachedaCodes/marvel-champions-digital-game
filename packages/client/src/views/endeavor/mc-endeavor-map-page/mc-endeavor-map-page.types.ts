import type { AgentId, EndeavorDifficulty, InfluenceTier } from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";

/** The ink bar across the top. */
export interface EndeavorMapTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** One Drop Zone on the map: a small tile in its Reality's row. */
export interface EndeavorMapCellModel {
  readonly reality: number;
  readonly dz: number;
  readonly tier: InfluenceTier;
  /** "DZ-2". */
  readonly label: string;
  /** The printed difficulty's own word ("Standard II"). */
  readonly difficulty: string;
  /** The printed difficulty as the data names it, so the tile can wear its colour. */
  readonly difficultyKind: EndeavorDifficulty;
  /** "250 XP". */
  readonly xp: string;
  /** "250 XP · L-2 · L-2 · L-1". */
  readonly reward: string;
  /** Whether this run may play it: implemented by the build and its Reality open. */
  readonly playable: boolean;
  /** Why it cannot be played ("Finish Reality 01", "Not in this build"), or null when it can. */
  readonly lockedLabel: string | null;
  /** "Cleared" when the run already won this DZ, or null: its next Attempt is a repeat play. */
  readonly clearedLabel: string | null;
  /** The dialog is open on this cell. */
  readonly selected: boolean;
}

/** One Reality: its printed name and its ten Drop Zones. */
export interface EndeavorRealityMapModel {
  readonly number: number;
  /** "Reality 01 · Earth-616". */
  readonly label: string;
  readonly cells: readonly EndeavorMapCellModel[];
}

/** The band over the columns: three Tier-C DZs, two Tier-B, three Tier-A and two Tier-S. */
export interface EndeavorTierBandModel {
  readonly tier: InfluenceTier;
  readonly label: string;
  /** How many of the ten columns this band spans. */
  readonly span: number;
  /** The Drop Zones under this band, in printed order: a phone shows one band's worth at a time. */
  readonly dzs: readonly number[];
}

/** One encounter the DZ offers. */
export interface EndeavorEncounterOptionModel {
  readonly id: string;
  readonly name: string;
  readonly selected: boolean;
  /** The document prints this one as optional (DZ-5's Ronan the Accuser). */
  readonly optional: boolean;
}

/** One modular set the encounter prints: whether it is chosen, and whether the row can be pressed. */
export interface EndeavorModularOptionModel {
  readonly id: string;
  readonly name: string;
  /** "Tier M-2", or the no-reward line. */
  readonly tierLabel: string;
  readonly tier: string | null;
  /** Chosen: one of the reward sets on a first play, one of the sets brought on a repeat. `selected` is what the page draws. */
  readonly rewardSet: boolean;
  /** The row is information, not a control: a first play of two sets or fewer, or a repeat of a single-set encounter. */
  readonly locked: boolean;
}

/** One hero an Agent may command in the dialog's Reality. */
export interface EndeavorDeployOptionModel {
  readonly cardId: string;
  readonly name: string;
  /** "Tier C", or null when the card has no tier. */
  readonly tierLabel: string | null;
  readonly selected: boolean;
}

/** One Agent's Deploy row: the hero it commands and the heroes it recruited in this Reality. */
export interface EndeavorDeployModel {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly label: string;
  readonly heroName: string;
  readonly tierLabel: string | null;
  /** "40 counted cards". */
  readonly deckLabel: string;
  readonly options: readonly EndeavorDeployOptionModel[];
  /** One hero or none: the row is information, not a choice. */
  readonly fixed: boolean;
}

/** The launch dialog's content. */
export interface EndeavorLaunchDialogModel {
  readonly heading: string;
  /** "Repeat play" when the DZ was cleared, or null on a first play. */
  readonly repeatLabel: string | null;
  readonly difficulty: string;
  readonly reward: string;
  /** The selected Encounter's villain art; null when the box has none filed. */
  readonly picture: PictureSource | null;
  readonly heroesHeading: string;
  readonly heroesHint: string;
  readonly agents: readonly EndeavorDeployModel[];
  readonly encountersHeading: string;
  readonly encounters: readonly EndeavorEncounterOptionModel[];
  readonly optionalLabel: string;
  readonly modularHeading: string;
  readonly modularHint: string | null;
  readonly modulars: readonly EndeavorModularOptionModel[];
  readonly rewardSetLabel: string;
  readonly launch: {
    readonly label: string;
    readonly enabled: boolean;
    readonly reason: string | null;
    readonly busy: boolean;
  };
  readonly closeLabel: string;
}

/** Everything the Reality map shows. */
export interface EndeavorMapPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorMapTopBarModel;
  readonly intro: string;
  readonly tiers: readonly EndeavorTierBandModel[];
  readonly realities: readonly EndeavorRealityMapModel[];
  /** The launch dialog, or null when no DZ is open. */
  readonly dialog: EndeavorLaunchDialogModel | null;
  readonly error: string | null;
  readonly failed: { readonly message: string; readonly backLabel: string } | null;
  readonly loading: boolean;
  readonly reading: string;
}

/** What the map says as one typed event. */
export type EndeavorMapEvent =
  | { readonly type: "back" }
  | { readonly type: "open-dz"; readonly reality: number; readonly dz: number }
  | { readonly type: "pick-encounter"; readonly scenarioId: string }
  | { readonly type: "toggle-reward-set"; readonly setId: string }
  | { readonly type: "seat-hero"; readonly agent: AgentId; readonly cardId: string }
  | { readonly type: "close" }
  | { readonly type: "launch" };

export const ENDEAVOR_MAP_EVENT = "mc-endeavor-map";
