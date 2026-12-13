import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles, type PressEvent } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorAftermathPageStyles } from "./mc-endeavor-aftermath-page.styles.js";
import {
  ENDEAVOR_AFTERMATH_EVENT,
  type EndeavorAftermathBucketModel,
  type EndeavorAftermathDropModel,
  type EndeavorAftermathEvent,
  type EndeavorAftermathInfluenceModel,
  type EndeavorAftermathLeaveModel,
  type EndeavorAftermathPageModel,
  type EndeavorAftermathTechModel,
} from "./mc-endeavor-aftermath-page.types.js";

/** What a press-card's action carries: the Aspect a rolled 6 is answered with, the card a drop takes, or the Tech choice. */
type AftermathAction =
  | { readonly kind: "aspect"; readonly aspect: string }
  | { readonly kind: "card"; readonly cardId: string }
  | { readonly kind: "tech-card"; readonly agent: "A1" | "A2"; readonly cardId: string }
  | { readonly kind: "tech-decision"; readonly agent: "A1" | "A2"; readonly choice: "none" | "keep" | "enhance" }
  | { readonly kind: "leave-hero"; readonly agent: "A1" | "A2"; readonly cardId: string };

/**
 * # Aftermath (page)
 * The settled Encounter: its name, Reality/DZ/attempt, difficulty, seed and roll range; both Agents' XP before and after;
 * one line per source the draft produced; and the six Loot Drops, with only the next unresolved one accepting an answer.
 * A drop that rolled a 6 shows the five Aspects; a card drop shows its bucket with the copies this draft may still draw.
 *
 * The page draws what the package worked out and says what was pressed as one typed event. The single exit settles the
 * run; it stays disabled until every drop is resolved, because a settlement with an unresolved drop cannot be applied.
 *
 * @element mc-endeavor-aftermath-page
 * @prop model - `EndeavorAftermathPageModel`.
 * @attr phone - Set from the model: the drop grid stacks and the bar shrinks.
 * @fires mc-endeavor-aftermath - `EndeavorAftermathEvent`, from any part.
 */
export class McEndeavorAftermathPage extends LitElement {
  static override styles = [ThemeStyles, EndeavorResponsive, McEndeavorAftermathPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: EndeavorAftermathPageModel | null;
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

  #say(detail: EndeavorAftermathEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorAftermathEvent>(ENDEAVOR_AFTERMATH_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  readonly #pressed = (event: PressEvent): void => {
    const action = event.detail.action as Partial<AftermathAction> | null;
    if (!action || action.kind === undefined) return;
    event.stopPropagation();
    if (action.kind === "aspect" && action.aspect !== undefined) {
      this.#say({ type: "pick-aspect", aspect: action.aspect });
    } else if (action.kind === "card" && action.cardId !== undefined) {
      this.#say({ type: "take-card", cardId: action.cardId });
    } else if (action.kind === "tech-card" && action.agent !== undefined && action.cardId !== undefined) {
      this.#say({ type: "tech-card", agent: action.agent, cardId: action.cardId });
    } else if (action.kind === "tech-decision" && action.agent !== undefined && action.choice !== undefined) {
      this.#say({ type: "tech-decision", agent: action.agent, kind: action.choice });
    } else if (action.kind === "leave-hero" && action.agent !== undefined && action.cardId !== undefined) {
      this.#say({ type: "leave-choice", agent: action.agent, choice: { kind: "leave", cardId: action.cardId } });
    }
  };

  #bucket(bucket: EndeavorAftermathBucketModel): TemplateResult {
    return html`<div class="bucket">
      <p class="bucket-heading">${bucket.heading}</p>
      <div class="bucket-cards">
        ${repeat(
          bucket.cards,
          (card) => card.cardId,
          (card) =>
            html`<mc-press-card
              class="bucket-card"
              data-stop=${`card:${card.cardId}`}
              .action=${{ kind: "card", cardId: card.cardId } satisfies AftermathAction}
            >
              ${
                card.picture
                  ? html`<div class="bucket-face">
                      <mc-picture-tile
                        card-id=${card.cardId}
                        .picture=${card.picture}
                        .frame=${2}
                        ground="parchment"
                      ></mc-picture-tile>
                    </div>`
                  : nothing
              }
              <span class="bucket-name">${card.name}</span>
              <span class="bucket-tier">${card.tierLabel} · ×${card.remaining}</span>
            </mc-press-card>`,
        )}
      </div>
    </div>`;
  }

  #drop(drop: EndeavorAftermathDropModel): TemplateResult {
    return html`<article class="drop" data-state=${drop.state} data-current=${drop.current ? "true" : "false"}>
      <div class="drop-head">
        <h3 class="drop-title">${drop.title}</h3>
        <span class="drop-state">${drop.stateLabel}</span>
      </div>
      <p class="drop-reward">${drop.reward} · ${drop.sourceLabel}</p>
      ${drop.outcome ? html`<p class="drop-outcome">${drop.outcome}</p>` : nothing}
      ${
        drop.aspects
          ? html`<div class="aspects">
              ${repeat(
                drop.aspects,
                (aspect) => aspect.id,
                (aspect) =>
                  html`<mc-press-card
                    class="aspect-choice"
                    data-stop=${`aspect:${aspect.id}`}
                    .action=${{ kind: "aspect", aspect: aspect.id } satisfies AftermathAction}
                  >
                    <mc-aspect-chip
                      aspect=${aspect.id}
                      label=${aspect.label}
                      .height=${28}
                      .size=${13}
                    ></mc-aspect-chip>
                  </mc-press-card>`,
              )}
            </div>`
          : nothing
      }
      ${drop.bucket ? this.#bucket(drop.bucket) : nothing}
      ${drop.emptyChain ? html`<p class="empty-chain" role="status">${drop.emptyChain}</p>` : nothing}
    </article>`;
  }

  #tech(offer: EndeavorAftermathTechModel): TemplateResult {
    return html`<article class="tech" data-agent=${offer.agent}>
      <div class="tech-head">
        <h3 class="tech-title">${offer.title}</h3>
        <span class="tech-heading">${offer.heading}</span>
      </div>
      ${offer.held ? html`<p class="tech-held">${offer.held}</p>` : nothing}
      <p class="tech-chosen">${offer.chosen}</p>
      <div class="tech-cards">
        ${repeat(
          offer.cards,
          (card) => card.cardId,
          (card) =>
            html`<mc-press-card
              class="tech-card"
              data-stop=${`tech:${offer.agent}:${card.cardId}`}
              .action=${{ kind: "tech-card", agent: offer.agent, cardId: card.cardId } satisfies AftermathAction}
            >
              ${
                card.picture
                  ? html`<div class="tech-face">
                      <mc-picture-tile
                        card-id=${card.cardId}
                        .picture=${card.picture}
                        .frame=${2}
                        ground="parchment"
                      ></mc-picture-tile>
                    </div>`
                  : nothing
              }
              <span class="tech-name">${card.name}</span>
            </mc-press-card>`,
        )}
      </div>
      ${
        offer.actions.length > 0
          ? html`<div class="tech-actions">
              ${offer.actions.map(
                (action) =>
                  html`<mc-button
                    kind="secondary"
                    data-stop=${`tech-${action.id}:${offer.agent}`}
                    .label=${action.label}
                    @mc-press=${() => this.#say({ type: "tech-decision", agent: offer.agent, kind: action.id })}
                  ></mc-button>`,
              )}
            </div>`
          : nothing
      }
    </article>`;
  }

  /** One influence checkbox: the two rulebook choices while it waits, then the hero or Loot it came to. */
  #influence(award: EndeavorAftermathInfluenceModel): TemplateResult {
    return html`<article class="tech influence" data-agent=${award.agent}>
      <div class="tech-head">
        <h3 class="tech-title">${award.title}</h3>
        <span class="tech-heading">${award.checkbox}</span>
      </div>
      <p class="tech-held">${award.target}</p>
      ${
        award.chosen
          ? html`<p class="tech-chosen">${award.chosen}</p>`
          : html`<div class="tech-actions">
              ${award.options.map(
                (option) =>
                  html`<mc-button
                    kind="secondary"
                    data-stop=${`influence:${award.agent}:${option.id}`}
                    .label=${option.label}
                    @mc-press=${() => this.#say({ type: "influence-choice", agent: award.agent, choice: option.id })}
                  ></mc-button>`,
              )}
            </div>`
      }
    </article>`;
  }

  /**
   * One Agent's Reality-completion choice (ticket 22): their recruited heroes as press cards and the printed Drop
   * as a button while it waits, then the hero sent On Leave or the Drop it came to. A forced Drop arrives answered,
   * so it shows only its choice.
   */
  #leave(choice: EndeavorAftermathLeaveModel): TemplateResult {
    return html`<article class="tech leave" data-agent=${choice.agent}>
      <div class="tech-head">
        <h3 class="tech-title">${choice.title}</h3>
        <span class="tech-heading">${choice.heading}</span>
      </div>
      ${
        choice.chosen
          ? html`<p class="tech-chosen">${choice.chosen}</p>`
          : html`<div class="tech-cards leave-heroes">
                ${repeat(
                  choice.heroes,
                  (hero) => hero.cardId,
                  (hero) =>
                    html`<mc-press-card
                      class="tech-card leave-hero"
                      data-stop=${`leave-hero:${choice.agent}:${hero.cardId}`}
                      .action=${{ kind: "leave-hero", agent: choice.agent, cardId: hero.cardId } satisfies AftermathAction}
                    >
                      ${
                        hero.picture
                          ? html`<div class="tech-face">
                              <mc-picture-tile
                                card-id=${hero.cardId}
                                .picture=${hero.picture}
                                .frame=${2}
                                ground="parchment"
                              ></mc-picture-tile>
                            </div>`
                          : nothing
                      }
                      <span class="tech-name">${hero.name}</span>
                      <span class="leave-cell">${hero.cell}</span>
                    </mc-press-card>`,
                )}
              </div>
              <div class="tech-actions">
                <mc-button
                  kind="secondary"
                  data-stop=${`leave-drop:${choice.agent}`}
                  .label=${choice.dropLabel}
                  @mc-press=${() => this.#say({ type: "leave-choice", agent: choice.agent, choice: { kind: "drop" } })}
                ></mc-button>
              </div>`
      }
    </article>`;
  }

  #content(m: EndeavorAftermathPageModel): TemplateResult {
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
    return html`<p class="intro">${m.intro}</p>
      <section class="encounter" aria-label=${m.encounterHeading}>
        ${
          m.encounter.picture
            ? html`<div class="encounter-art">
                <mc-picture-tile .picture=${m.encounter.picture} .frame=${0} ground="ink"></mc-picture-tile>
              </div>`
            : nothing
        }
        <div class="encounter-words">
          <p class="encounter-heading">${m.encounterHeading}</p>
          <h2 class="encounter-name">${m.encounter.name}</h2>
          <p class="encounter-line">${m.encounter.line}</p>
          <p class="encounter-facts">
            <span class="fact">${m.encounter.difficulty}</span>
            <span class="fact">${m.encounter.seed}</span>
            ${m.encounter.rolls ? html`<span class="fact">${m.encounter.rolls}</span>` : nothing}
            ${m.encounter.clearedLabel ? html`<span class="fact cleared">${m.encounter.clearedLabel}</span>` : nothing}
          </p>
        </div>
      </section>
      <p class="section-heading">${m.agentsHeading}</p>
      <div class="agents">
        ${m.agents.map(
          (agent) =>
            html`<div class="agent">
              <span class="agent-title">${agent.title}</span>
              <span class="agent-xp">${agent.xp}</span>
            </div>`,
        )}
      </div>
      <p class="section-heading">${m.linesHeading}</p>
      <ul class="lines">
        ${m.lines.map(
          (line) =>
            html`<li class="line">
              <span class="line-source">${line.label}</span>
              <span class="line-agent">${line.agent}</span>
              <span class="line-description">${line.description}</span>
              ${line.amount ? html`<span class="line-amount">${line.amount}</span>` : nothing}
            </li>`,
        )}
      </ul>
      <div class="drops-head">
        <p class="section-heading">${m.dropsHeading}</p>
        <span class="progress">${m.progress}</span>
      </div>
      <div class="drops">${m.drops.map((drop) => this.#drop(drop))}</div>
      ${
        m.influence.length > 0
          ? html`<p class="section-heading">${m.influenceHeading}</p>
              <div class="techs">${m.influence.map((award) => this.#influence(award))}</div>`
          : nothing
      }
      ${
        m.leaves.length > 0
          ? html`<p class="section-heading">${m.leavesHeading}</p>
              <div class="techs">${m.leaves.map((choice) => this.#leave(choice))}</div>`
          : nothing
      }
      ${
        m.tech.length > 0
          ? html`<p class="section-heading">${m.techHeading}</p>
              <div class="techs">${m.tech.map((offer) => this.#tech(offer))}</div>`
          : nothing
      }`;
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
      ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing}
      ${
        m.failed || m.loading
          ? nothing
          : html`<div slot="actions" class="bar">
              ${m.leave.reason ? html`<p class="ask" role="status">${m.leave.reason}</p>` : nothing}
              <mc-button
                kind="primary"
                data-stop="leave"
                .label=${m.leave.label}
                .disabled=${!m.leave.enabled}
                .reason=${m.leave.reason ?? ""}
                .wrap=${true}
                @mc-press=${() => this.#say({ type: "leave" })}
              ></mc-button>
            </div>`
      }
    </mc-campaign-page>`;
  }
}
