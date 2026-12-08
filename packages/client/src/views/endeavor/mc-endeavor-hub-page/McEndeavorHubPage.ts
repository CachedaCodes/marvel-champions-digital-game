import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorHubPageStyles } from "./mc-endeavor-hub-page.styles.js";
import { ENDEAVOR_HUB_EVENT, type EndeavorHubEvent, type EndeavorHubPageModel } from "./mc-endeavor-hub-page.types.js";

/**
 * # Endeavor run home (page)
 * One run's home in the shared campaign frame: its automatic name, then both Agents as cards (hero face, hero, Aspect,
 * deck size and XP), with the run's actions in the ink action bar. Delete run asks first (Keep run / Delete run). This
 * is the page ticket 3 grows into the Helicarrier: the content is one column of sections, so a shop or a launch row is
 * added without moving the Agents.
 *
 * @element mc-endeavor-hub-page
 * @prop model - `EndeavorHubPageModel`.
 * @attr phone - Set from the model: stacked Agent cards and a smaller bar.
 * @fires mc-endeavor-hub - `EndeavorHubEvent`, from any part.
 */
export class McEndeavorHubPage extends LitElement {
  static override styles = [ThemeStyles, EndeavorResponsive, McEndeavorHubPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: EndeavorHubPageModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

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

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  #say(detail: EndeavorHubEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorHubEvent>(ENDEAVOR_HUB_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  #agent(agent: EndeavorHubPageModel["agents"][number]) {
    return html`<article class="agent" aria-label=${`${agent.title}: ${agent.heroName}`}>
      <div class="face">
        <mc-picture-tile
          card-id=${agent.cardId}
          .picture=${agent.picture}
          .frame=${2}
          ground="parchment"
        ></mc-picture-tile>
      </div>
      <div class="facts">
        <p class="agent-title">${agent.title}</p>
        <h3 class="hero">${agent.heroName}</h3>
        <p class="aspect">${agent.aspect}</p>
        <p class="deck">${agent.deck}</p>
        <p class="xp">${agent.xp}</p>
      </div>
    </article>`;
  }

  #content(m: EndeavorHubPageModel): TemplateResult {
    if (m.failed)
      return html`<mc-campaign-status
        kind="error"
        .message=${m.failed.message}
        .backLabel=${m.failed.backLabel}
        @mc-campaign-back=${(event: Event) => {
          event.stopPropagation();
          this.#say({ type: "back" });
        }}
      ></mc-campaign-status>`;
    if (m.loading) return html`<mc-campaign-status kind="loading" .message=${m.reading}></mc-campaign-status>`;
    return html`<h2 class="run-name">${m.runName}</h2>
      <p class="agents-heading">${m.agentsHeading}</p>
      <div class="agents">
        ${repeat(
          m.agents,
          (agent) => agent.agent,
          (agent) => this.#agent(agent),
        )}
      </div>`;
  }

  #bar(m: EndeavorHubPageModel): TemplateResult | typeof nothing {
    if (m.failed || m.loading) return nothing;
    if (m.confirmingDelete)
      return html`<div slot="actions" class="bar">
        <p class="ask" role="alert">${m.ask}</p>
        <mc-button
          kind="secondary"
          data-stop="keep-run"
          .label=${m.keepLabel}
          @mc-press=${() => this.#say({ type: "keep-run" })}
        ></mc-button>
        <mc-button
          kind="primary"
          data-stop="confirm-delete"
          .label=${m.confirmDeleteLabel}
          @mc-press=${() => this.#say({ type: "confirm-delete" })}
        ></mc-button>
      </div>`;
    if (!m.deleteRun) return nothing;
    return html`<div slot="actions" class="bar">
      <mc-button
        kind="primary"
        data-stop="delete-run"
        .label=${m.deleteRun.label}
        @mc-press=${() => this.#say({ type: "delete-run" })}
      ></mc-button>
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
      <div class="body">${this.#content(m)}</div>
      ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing} ${this.#bar(m)}
    </mc-campaign-page>`;
  }
}
