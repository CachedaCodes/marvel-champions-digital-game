import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorLogPageStyles } from "./mc-endeavor-log-page.styles.js";
import {
  ENDEAVOR_LOG_EVENT,
  type EndeavorLogEvent,
  type EndeavorLogEventModel,
  type EndeavorLogPageModel,
  type EndeavorLogRollModel,
} from "./mc-endeavor-log-page.types.js";

/**
 * # Run log (page)
 * Everything the run has done: its events newest first (number, time, kind, who it belongs to, and the one line the record
 * stores) and, below them, every die the run drew in draw order. A settlement or an undo carries a caution edge, so the
 * decision that explains the current state is found without opening the Aftermath.
 *
 * The page only reads: it draws the model's two sections and says "back" when the bar's arrow is pressed.
 *
 * @element mc-endeavor-log-page
 * @prop model - `EndeavorLogPageModel`.
 * @attr phone - Set from the model: the event grid stacks and the bars shrink.
 * @fires mc-endeavor-log - `EndeavorLogEvent`, from the bar.
 */
export class McEndeavorLogPage extends LitElement {
  static override styles = [ThemeStyles, EndeavorResponsive, McEndeavorLogPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: EndeavorLogPageModel | null;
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

  #say(detail: EndeavorLogEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorLogEvent>(ENDEAVOR_LOG_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  /** One event: its place and moment, its kind in words, who it belongs to, then the result the package stored. */
  #event(event: EndeavorLogEventModel) {
    return html`<article
      class="event"
      data-kind=${event.kind}
      data-prominent=${event.prominent ? "true" : "false"}
      aria-label=${`${event.number}. ${event.kindLabel}. ${event.agent}. ${event.time}. ${event.result}`}
    >
      <div class="event-head">
        <span class="num">${event.number}</span>
        <span class="kind">${event.kindLabel}</span>
        <span class="agent">${event.agent}</span>
        <time class="time" datetime=${event.at}>${event.time}</time>
      </div>
      <p class="result">${event.result}</p>
    </article>`;
  }

  /** One roll: its place in the draw order, the number it produced, what it was for, and what it decided. */
  #roll(roll: EndeavorLogRollModel) {
    return html`<article class="roll" aria-label=${`${roll.number}. ${roll.purpose}: ${roll.value}. ${roll.result}`}>
      <span class="num">${roll.number}</span>
      <span class="die" aria-hidden="true">${roll.value}</span>
      <div class="roll-words">
        <p class="purpose">${roll.purpose}</p>
        <p class="result">${roll.result}</p>
      </div>
    </article>`;
  }

  #content(m: EndeavorLogPageModel): TemplateResult {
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
      <section class="section" aria-label=${m.eventsHeading}>
        <p class="heading">${m.eventsHeading}</p>
        <div class="events">
          ${repeat(
            m.events,
            (event) => event.key,
            (event) => this.#event(event),
          )}
        </div>
        ${m.eventsEmpty ? html`<p class="empty">${m.eventsEmpty}</p>` : nothing}
      </section>
      <section class="section" aria-label=${m.rollsHeading}>
        <p class="heading">${m.rollsHeading}</p>
        <div class="rolls">
          ${repeat(
            m.rolls,
            (roll) => roll.key,
            (roll) => this.#roll(roll),
          )}
        </div>
        ${m.rollsEmpty ? html`<p class="empty">${m.rollsEmpty}</p>` : nothing}
      </section>`;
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
    </mc-campaign-page>`;
  }
}
