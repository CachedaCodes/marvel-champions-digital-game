import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles, type PressEvent } from "@mc/ui";
import type { AgentId, StartingAspect } from "@mc/endeavor";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorSuitUpPageStyles } from "./mc-endeavor-suit-up-page.styles.js";
import {
  ENDEAVOR_SUIT_UP_EVENT,
  type EndeavorAgentPanelModel,
  type EndeavorSuitUpEvent,
  type EndeavorSuitUpPageModel,
} from "./mc-endeavor-suit-up-page.types.js";

/** What a hero or Aspect tile's press carries: which Agent and which card (the press control's `action`). */
type PickAction =
  | { readonly kind: "hero"; readonly agent: AgentId; readonly id: string }
  | { readonly kind: "aspect"; readonly agent: AgentId; readonly id: StartingAspect };

/**
 * # Suit-Up (page)
 * Two Agents' choices as a routed page in the shared campaign frame: the intro, one panel per Agent (the eight Tier-C
 * heroes as picture cards, then Aggression and Protection), and Create run in the ink action bar, unavailable until
 * both choices are valid. Each tile is a `mc-press-card`, so a tap (never the lift that ends a scroll) is the press,
 * each is a focus stop, and a hero's picture still opens the card hover popover through its `card-id`.
 *
 * @element mc-endeavor-suit-up-page
 * @prop model - `EndeavorSuitUpPageModel`.
 * @attr phone - Set from the model: stacked panels, a 2 by 4 hero grid and a smaller bar.
 * @fires mc-endeavor-suit-up - `EndeavorSuitUpEvent`, from any part.
 */
export class McEndeavorSuitUpPage extends LitElement {
  static override styles = [ThemeStyles, EndeavorResponsive, McEndeavorSuitUpPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: EndeavorSuitUpPageModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** The scrolling part: the intro and both panels. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  get scrollers(): HTMLElement[] {
    const body = this.scroller;
    return body ? [body] : [];
  }

  scrollerFor(target: Element | null): HTMLElement | null {
    return scrollerHolding(target, this.scrollers);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener("mc-pressed", this.#pressed);
  }

  override disconnectedCallback(): void {
    this.removeEventListener("mc-pressed", this.#pressed);
    super.disconnectedCallback();
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  #say(detail: EndeavorSuitUpEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorSuitUpEvent>(ENDEAVOR_SUIT_UP_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  /** A tap on a hero or Aspect tile: the tile's own action says which Agent and which card. */
  readonly #pressed = (event: PressEvent): void => {
    const action = event.detail.action as Partial<PickAction> | null;
    if (!action || action.kind === undefined || action.agent === undefined || action.id === undefined) return;
    event.stopPropagation();
    if (action.kind === "hero") this.#say({ type: "pick-hero", agent: action.agent, hero: action.id });
    else this.#say({ type: "pick-aspect", agent: action.agent, aspect: action.id as StartingAspect });
  };

  #hero(agent: AgentId, hero: EndeavorAgentPanelModel["heroes"][number]) {
    return html`<mc-press-card
      class="hero"
      data-stop=${`hero:${agent}:${hero.id}`}
      .selected=${hero.selected}
      .dim=${hero.taken}
      .disabled=${hero.taken}
      .action=${{ kind: "hero", agent, id: hero.id }}
    >
      <mc-picture-tile card-id=${hero.id} .picture=${hero.picture} .frame=${0} ground="parchment"></mc-picture-tile>
      <span class="hero-name">${hero.name}</span>
      ${hero.takenLabel ? html`<span class="taken">${hero.takenLabel}</span>` : nothing}
    </mc-press-card>`;
  }

  #aspect(agent: AgentId, aspect: EndeavorAgentPanelModel["aspects"][number]) {
    return html`<mc-press-card
      class="aspect"
      data-stop=${`aspect:${agent}:${aspect.id}`}
      .selected=${aspect.selected}
      .dim=${aspect.taken}
      .disabled=${aspect.taken}
      .action=${{ kind: "aspect", agent, id: aspect.id }}
    >
      <div class="aspect-inner">
        <span class="swatch" data-aspect=${aspect.id}></span>
        <span class="aspect-name">${aspect.label}</span>
        ${aspect.takenLabel ? html`<span class="taken">${aspect.takenLabel}</span>` : nothing}
      </div>
    </mc-press-card>`;
  }

  #panel(panel: EndeavorAgentPanelModel) {
    return html`<section class="agent" aria-label=${panel.title}>
      <div class="agent-head">
        <h2 class="agent-title">${panel.title}</h2>
        <p class="agent-sub">${panel.subtitle}</p>
      </div>
      <p class="panel-heading">${panel.heroesHeading}</p>
      <div class="heroes">
        ${repeat(
          panel.heroes,
          (hero) => hero.id,
          (hero) => this.#hero(panel.agent, hero),
        )}
      </div>
      <p class="panel-heading">${panel.aspectsHeading}</p>
      <div class="aspects">
        ${repeat(
          panel.aspects,
          (aspect) => aspect.id,
          (aspect) => this.#aspect(panel.agent, aspect),
        )}
      </div>
    </section>`;
  }

  #bar(m: EndeavorSuitUpPageModel): TemplateResult {
    return html`<div slot="actions" class="bar">
      <mc-hint-button
        class="create"
        kind="accent"
        display
        data-stop="create"
        .label=${m.create.label}
        .glyph=${m.create.glyph}
        .disabled=${!m.create.enabled || m.create.busy}
        .reason=${m.create.reason ?? ""}
        @mc-press=${() => this.#say({ type: "create" })}
      ></mc-hint-button>
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.topBar;
    return html`<mc-campaign-page
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backName=${bar.backName}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "back" });
      }}
    >
      <div class="body">
        <p class="intro">${m.intro}</p>
        ${m.problem ? html`<p class="problem" role="status">${m.problem}</p>` : nothing}
        <div class="agents">${m.agents.map((panel) => this.#panel(panel))}</div>
      </div>
      ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing} ${this.#bar(m)}
    </mc-campaign-page>`;
  }
}
