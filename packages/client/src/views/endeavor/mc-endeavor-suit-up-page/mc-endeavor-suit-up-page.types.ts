import type { AgentId, StartingAspect } from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";

/** The ink bar across the top. */
export interface EndeavorSuitUpTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** One Tier-C hero the Agent may take. */
export interface EndeavorHeroOptionModel {
  readonly id: string;
  readonly name: string;
  /** The hero's face (`dom/hero-picture.ts`); it is a card picture, so hovering it shows the card. */
  readonly picture: PictureSource | null;
  readonly selected: boolean;
  /** The other Agent has this hero: shown dimmed with the reason, never a press. */
  readonly taken: boolean;
  /** "Agent 2 has this hero" while taken. */
  readonly takenLabel: string | null;
}

/** Aggression or Protection. */
export interface EndeavorAspectOptionModel {
  readonly id: StartingAspect;
  readonly label: string;
  readonly selected: boolean;
  readonly taken: boolean;
  readonly takenLabel: string | null;
}

/** One Agent's half of Suit-Up: the eight Tier-C heroes and the two starting Aspects. */
export interface EndeavorAgentPanelModel {
  readonly agent: AgentId;
  /** "Agent 1". */
  readonly title: string;
  /** "Black Widow · Aggression", or "Choose a hero and an Aspect". */
  readonly subtitle: string;
  /** The heading over the hero grid. */
  readonly heroesHeading: string;
  readonly heroes: readonly EndeavorHeroOptionModel[];
  /** The heading over the two Aspect cards. */
  readonly aspectsHeading: string;
  readonly aspects: readonly EndeavorAspectOptionModel[];
}

/** Everything Suit-Up shows. */
export interface EndeavorSuitUpPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorSuitUpTopBarModel;
  readonly intro: string;
  readonly agents: readonly [EndeavorAgentPanelModel, EndeavorAgentPanelModel];
  /** The choices cannot make a run, and why (`view/endeavor-suit-up-model.ts`). */
  readonly problem: string | null;
  /** What the package refused a create for (it should never disagree with `problem`); null for none. */
  readonly error: string | null;
  readonly create: {
    readonly label: string;
    readonly enabled: boolean;
    readonly reason: string | null;
    readonly busy: boolean;
    readonly glyph: HintGlyph | null;
  };
}

/** What Suit-Up says as one typed event. */
export type EndeavorSuitUpEvent =
  | { readonly type: "back" }
  | { readonly type: "pick-hero"; readonly agent: AgentId; readonly hero: string }
  | { readonly type: "pick-aspect"; readonly agent: AgentId; readonly aspect: StartingAspect }
  | { readonly type: "create" };

export const ENDEAVOR_SUIT_UP_EVENT = "mc-endeavor-suit-up";
