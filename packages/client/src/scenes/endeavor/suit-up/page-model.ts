/**
 * The Suit-Up page model: both Agent panels (the fourteen Tier-C heroes and the two Aspects, with what is chosen and what
 * the other Agent holds), the problem line and the create action. The rules that say whether the choices are valid live
 * in `view/endeavor-suit-up-model.ts`; nothing here decides anything.
 */
import { STARTING_ASPECTS, tierCHeroesOf, type AgentId, type StartingAspect, type SuitUpChoice } from "@mc/endeavor";
import type { HeroIdentityCard } from "@mc/content";
import type { PictureSource } from "@mc/ui";
import type { HintGlyph } from "@mc/ui";
import { currentCardsById } from "../../../content/pool.js";
import { heroPictureOf } from "../../../dom/hero-picture.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import {
  agentTitleOf,
  startingAspectLabelOf,
  suitUpCreateOf,
  type EndeavorPick,
  type EndeavorPicks,
} from "../../../view/endeavor-suit-up-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import type {
  EndeavorAgentPanelModel,
  EndeavorSuitUpPageModel,
} from "../../../views/endeavor/mc-endeavor-suit-up-page/mc-endeavor-suit-up-page.types.js";

/** The Tier-C heroes, in the table's order: the rulebook's eight, then ticket 08's six extensions. */
export const TIER_C_ROSTER: readonly HeroIdentityCard[] = tierCHeroesOf();

/** What Suit-Up holds while its screen is open. */
export interface EndeavorSuitUpState {
  /** The two Agents' choices, replaced (never mutated in place) as they change. */
  picks: EndeavorPicks;
  /** A create is being stored: the action is unavailable until it answers. */
  creating: boolean;
  /** What the package refused a create for; null for none. */
  error: string | null;
}

/** The picture a hero tile shows: the hero's face, as the roster's own tiles draw it. */
function heroPicture(identity: HeroIdentityCard, leases: PictureLeases): PictureSource | null {
  const hero = heroPictureOf(identity, leases, "tile");
  return hero.src === null
    ? null
    : { src: hero.src, cover: hero.cover, ...(hero.retry !== undefined ? { retry: hero.retry } : {}) };
}

/** Which of the two Agents a seat is, and its title. */
const agentOf = (seat: 0 | 1): { readonly id: AgentId; readonly title: string } => ({
  id: seat === 0 ? "A1" : "A2",
  title: agentTitleOf(seat === 0 ? 1 : 2),
});

function panelOf(seat: 0 | 1, picks: EndeavorPicks, leases: PictureLeases): EndeavorAgentPanelModel {
  const own = picks[seat];
  const other = picks[seat === 0 ? 1 : 0];
  const identity = own.hero === null ? undefined : currentCardsById().get(String(own.hero));
  const subtitle =
    own.hero === null && own.aspect === null
      ? t("endeavor.suitUp.none")
      : [
          identity ? cardDisplayName(identity) : own.hero === null ? t("endeavor.suitUp.chooseHero") : String(own.hero),
          own.aspect === null ? t("endeavor.suitUp.chooseAspect") : startingAspectLabelOf(own.aspect),
        ].join(" · ");
  return {
    agent: agentOf(seat).id,
    title: agentOf(seat).title,
    subtitle,
    heroesHeading: t("endeavor.suitUp.heroes"),
    heroes: TIER_C_ROSTER.map((hero) => {
      const taken = String(other.hero) === String(hero.id);
      return {
        id: String(hero.id),
        name: cardDisplayName(hero),
        picture: heroPicture(hero, leases),
        selected: String(own.hero) === String(hero.id),
        taken,
        takenLabel: taken ? t("endeavor.suitUp.takenHero", { number: seat === 0 ? "2" : "1" }) : null,
      };
    }),
    aspectsHeading: t("endeavor.suitUp.aspects"),
    aspects: STARTING_ASPECTS.map((aspect: StartingAspect) => {
      const taken = other.aspect === aspect;
      return {
        id: aspect,
        label: startingAspectLabelOf(aspect),
        selected: own.aspect === aspect,
        taken,
        takenLabel: taken ? t("endeavor.suitUp.takenAspect", { number: seat === 0 ? "2" : "1" }) : null,
      };
    }),
  };
}

export function suitUpPageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorSuitUpState;
  readonly leases: PictureLeases;
  readonly glyphs: { readonly back: HintGlyph | null; readonly create: HintGlyph | null };
}): EndeavorSuitUpPageModel {
  const { frame, state, leases, glyphs } = input;
  const create = suitUpCreateOf(state.picks);
  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("endeavor.suitUp.back"),
      backName: t("endeavor.suitUp.back").replace(/^◂\s*/, ""),
      title: t("endeavor.suitUp.title"),
      right: t("endeavor.suitUp.tierC"),
      backGlyph: glyphs.back,
    },
    intro: t("endeavor.suitUp.intro"),
    agents: [panelOf(0, state.picks, leases), panelOf(1, state.picks, leases)],
    problem: create.reason,
    error: state.error,
    create: {
      label: state.creating ? t("endeavor.suitUp.creating") : t("endeavor.suitUp.create"),
      enabled: create.enabled,
      reason: create.reason,
      busy: state.creating,
      glyph: glyphs.create,
    },
  };
}

/** What the two picks become as the package's request: both Agents' hero and Aspect, in seat order. */
export function suitUpChoicesOf(picks: EndeavorPicks): readonly [SuitUpChoice, SuitUpChoice] | null {
  const [first, second] = picks;
  if (first.hero === null || first.aspect === null || second.hero === null || second.aspect === null) return null;
  return [
    { hero: first.hero, aspect: first.aspect },
    { hero: second.hero, aspect: second.aspect },
  ];
}

export type { EndeavorPick };
