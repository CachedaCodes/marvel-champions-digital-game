import type { AgentId, AftermathLineSource, SettlementDrop } from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";

/** The ink bar across the top. */
export interface EndeavorAftermathTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** The settled Encounter, as the page names it. */
export interface EndeavorAftermathEncounterModel {
  readonly name: string;
  /** "Reality 01 · DZ-1 · Attempt 1". */
  readonly line: string;
  readonly difficulty: string;
  /** "Seed 12345". */
  readonly seed: string;
  /** "Rolls 9-14", or null when the draft drew nothing. */
  readonly rolls: string | null;
  /** "Drop Zone cleared", the progression change a settled victory made; null while there is no draft. */
  readonly clearedLabel: string | null;
  /** The Encounter's own villain art; null when the box has none filed. */
  readonly picture: PictureSource | null;
}

/** One Agent's XP around the settlement. */
export interface EndeavorAftermathAgentModel {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly title: string;
  /** "0 XP → 250 XP (+250)". */
  readonly xp: string;
}

/** One structured settlement line, worded for the page. */
export interface EndeavorAftermathLineModel {
  readonly source: AftermathLineSource;
  /** "Drop Zone", "Loot", … */
  readonly label: string;
  /** "Agent 1". */
  readonly agent: string;
  /** What was awarded: a card's name, "Nothing", "100 XP compensation", … */
  readonly description: string;
  /** "+200 XP" for an XP line; empty for a card. */
  readonly amount: string;
  /** The card the line names, for a screen that wants to show its face; null when it names none. */
  readonly cardId: string | null;
}

/** One card a card drop can still draw from. */
export interface EndeavorAftermathBucketCardModel {
  readonly cardId: string;
  readonly name: string;
  /** "Tier C". */
  readonly tierLabel: string;
  /** Copies this draft may still draw. */
  readonly remaining: number;
  readonly picture: PictureSource | null;
}

/** The open bucket of the drop waiting for its card. */
export interface EndeavorAftermathBucketModel {
  /** "Choose a card from Basic Tier C". */
  readonly heading: string;
  readonly cards: readonly EndeavorAftermathBucketCardModel[];
}

/** One of the six Loot Drops. */
export interface EndeavorAftermathDropModel {
  readonly n: number;
  /** "Drop 1 · Agent 1 · L-2". */
  readonly title: string;
  /** "Tier B Roll". */
  readonly reward: string;
  /** "Minion defeat", "Reward set", "Drop Zone row" or "Loss row". */
  readonly sourceLabel: string;
  readonly state: SettlementDrop["state"];
  /** "Choose an Aspect", "Choose a card", "Resolved". */
  readonly stateLabel: string;
  /** What it came to (card name, Shawarma, compensation, Nothing), or null while unresolved. */
  readonly outcome: string | null;
  /** This is the drop the Agent must answer next. */
  readonly current: boolean;
  /** The five Aspects, only for the current drop that rolled a 6. */
  readonly aspects: readonly { readonly id: string; readonly label: string }[] | null;
  /** The cards, only for the current card drop with copies left. */
  readonly bucket: EndeavorAftermathBucketModel | null;
  /** The compensation the current card drop pays when its whole chain is empty; null otherwise. */
  readonly emptyChain: string | null;
}

/** One card the Tech display offers this Agent. */
export interface EndeavorAftermathTechCardModel {
  readonly cardId: string;
  readonly name: string;
  readonly picture: PictureSource | null;
}

/** The influence checkbox a victory filled, and the choice it earns. */
export interface EndeavorAftermathInfluenceModel {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly title: string;
  /** "Reality 01 · Tier C · box 2". */
  readonly checkbox: string;
  /** "Reveals a Tier-B hero". */
  readonly target: string;
  /** The choices the rulebook offers: reveal a hero, or take the tier's Loot Drop. */
  readonly options: readonly { readonly id: "reveal" | "loot"; readonly label: string }[];
  /** The choice as it stands: the revealed hero's name, the Loot Tier, or null while it waits. */
  readonly chosen: string | null;
}

/** One recruited hero an Agent may send On Leave instead of the Drop. */
export interface EndeavorAftermathLeaveHeroModel {
  readonly cardId: string;
  readonly name: string;
  /** "Reality 01 · Tier B": the document cell the hero was recruited into. */
  readonly cell: string;
  readonly picture: PictureSource | null;
}

/** One Agent's Reality-completion choice: send a recruited hero On Leave, or take the printed Drop. */
export interface EndeavorAftermathLeaveModel {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly title: string;
  /** "Reality 01 complete". */
  readonly heading: string;
  /** "Take the L-6 Drop". */
  readonly dropLabel: string;
  /** The Agent's own recruited heroes (never a starting hero); empty when the Drop was forced. */
  readonly heroes: readonly EndeavorAftermathLeaveHeroModel[];
  /** The choice as it stands: the hero sent On Leave, the Loot Tier, or null while it waits. */
  readonly chosen: string | null;
}

/** One Agent's SHIELD Tech choice on a lost Encounter. */
export interface EndeavorAftermathTechModel {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly title: string;
  /** "Take a card from the display", or "Upgrade the held card". */
  readonly heading: string;
  /** "Holding Compact Darts (Enhanced face)", or null when the Agent holds nothing. */
  readonly held: string | null;
  readonly state: "take" | "upgrade";
  /** The choice as it stands: "Skip", "Keep it", "Flip to Enhanced", or the card's name. */
  readonly chosen: string;
  /** The no-answer button, if the state has one. */
  readonly actions: readonly { readonly id: "none" | "keep" | "enhance"; readonly label: string }[];
  /** The display's cards this Agent may name. */
  readonly cards: readonly EndeavorAftermathTechCardModel[];
}

/** Everything the Aftermath shows. */
export interface EndeavorAftermathPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorAftermathTopBarModel;
  readonly intro: string;
  readonly encounterHeading: string;
  readonly encounter: EndeavorAftermathEncounterModel;
  readonly agentsHeading: string;
  readonly agents: readonly EndeavorAftermathAgentModel[];
  readonly linesHeading: string;
  readonly lines: readonly EndeavorAftermathLineModel[];
  readonly dropsHeading: string;
  readonly drops: readonly EndeavorAftermathDropModel[];
  readonly techHeading: string;
  readonly tech: readonly EndeavorAftermathTechModel[];
  readonly influenceHeading: string;
  readonly influence: readonly EndeavorAftermathInfluenceModel[];
  readonly leavesHeading: string;
  readonly leaves: readonly EndeavorAftermathLeaveModel[];
  readonly progress: string;
  /** The screen's one exit: it settles the run. */
  readonly leave: {
    readonly label: string;
    readonly enabled: boolean;
    readonly reason: string | null;
    readonly busy: boolean;
  };
  readonly error: string | null;
  /** The run could not be read, or holds no draft: the page says so and offers the way back. */
  readonly failed: { readonly message: string; readonly backLabel: string } | null;
  readonly loading: boolean;
  readonly reading: string;
}

/** What the Aftermath says as one typed event. */
export type EndeavorAftermathEvent =
  | { readonly type: "back" }
  | { readonly type: "pick-aspect"; readonly aspect: string }
  | { readonly type: "take-card"; readonly cardId: string }
  | { readonly type: "tech-card"; readonly agent: AgentId; readonly cardId: string }
  | { readonly type: "tech-decision"; readonly agent: AgentId; readonly kind: "none" | "keep" | "enhance" }
  | { readonly type: "influence-choice"; readonly agent: AgentId; readonly choice: "reveal" | "loot" }
  | {
      readonly type: "leave-choice";
      readonly agent: AgentId;
      readonly choice: { readonly kind: "drop" } | { readonly kind: "leave"; readonly cardId: string };
    }
  | { readonly type: "leave" };

export const ENDEAVOR_AFTERMATH_EVENT = "mc-endeavor-aftermath";
