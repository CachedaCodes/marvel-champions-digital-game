import type { EndeavorDifficulty, InfluenceTier } from "@mc/endeavor";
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
  /** Whether this build can launch it. */
  readonly playable: boolean;
  /** Why it cannot be launched ("Not in this build"), or null when it can. */
  readonly lockedLabel: string | null;
  /** The run already cleared this DZ: its next Attempt is a repeat play. */
  readonly cleared: boolean;
  /** "Cleared", or null while the DZ has not been won. */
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

/** One modular set in play, with whether it is one of the two whose rewards count. */
export interface EndeavorModularOptionModel {
  readonly id: string;
  readonly name: string;
  /** "Tier M-2", or the no-reward line. */
  readonly tierLabel: string;
  readonly tier: string | null;
  /** One of the reward sets; `selected` is what the page draws. */
  readonly rewardSet: boolean;
  /** Toggling it changes nothing when the encounter brings two sets or fewer. */
  readonly locked: boolean;
}

/** The launch dialog's content. */
export interface EndeavorLaunchDialogModel {
  readonly heading: string;
  /** The DZ was cleared: this Attempt is a repeat play, so the modular list is the sets to bring. */
  readonly repeat: boolean;
  /** "Repeat play", or null on a first play. */
  readonly repeatLabel: string | null;
  readonly difficulty: string;
  readonly reward: string;
  /** The selected Encounter's villain art; null when the box has none filed. */
  readonly picture: PictureSource | null;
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
  | { readonly type: "close" }
  | { readonly type: "launch" };

export const ENDEAVOR_MAP_EVENT = "mc-endeavor-map";
