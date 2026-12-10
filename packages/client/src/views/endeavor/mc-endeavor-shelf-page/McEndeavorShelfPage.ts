import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorShelfPageStyles } from "./mc-endeavor-shelf-page.styles.js";
import {
  ENDEAVOR_SHELF_EVENT,
  type EndeavorShelfEvent,
  type EndeavorShelfPageModel,
} from "./mc-endeavor-shelf-page.types.js";

/**
 * # Endeavor shelf (page)
 * Every Endeavor run the player has, as a routed page in the shared campaign frame (`mc-campaign-page`: the ink top bar,
 * the content and an action bar): a line saying the mode is not a box campaign, then one card per run (its heroes, the
 * day it was created, Open and Delete), the empty state when there is none, and New run in the ink action bar. Delete
 * asks in the row itself first (Keep run / Delete run), so no modal is needed and the question's answers are ordinary
 * focus stops. Every control is a `data-stop`; the page raises one typed event (`mc-endeavor-shelf`) and decides nothing.
 *
 * @element mc-endeavor-shelf-page
 * @prop model - `EndeavorShelfPageModel`.
 * @attr phone - Set from the model: tighter gutters and a smaller bar.
 * @fires mc-endeavor-shelf - `EndeavorShelfEvent`, from any part.
 */
export class McEndeavorShelfPage extends LitElement {
  static override styles = [ThemeStyles, EndeavorResponsive, McEndeavorShelfPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: EndeavorShelfPageModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** The scrolling part: the list (and the states that stand in for it). */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  /** The scroller that holds `target` (the control the focus route is on), else the first. */
  scrollerFor(target: Element | null): HTMLElement | null {
    const body = this.scroller;
    return body ? scrollerHolding(target, [body]) : null;
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  #say(detail: EndeavorShelfEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorShelfEvent>(ENDEAVOR_SHELF_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  #row(row: EndeavorShelfPageModel["rows"][number]) {
    const id = row.id;
    return html`<article class="run" aria-label=${row.fullName} data-run=${id}>
      <div class="words">
        <h2>${row.title}</h2>
        <p>${row.detail}</p>
      </div>
      ${
        row.confirming
          ? html`<div class="confirm">
              <p role="alert">${row.ask}</p>
              <div class="buttons">
                <mc-button
                  kind="secondary"
                  hug
                  data-stop=${`keep:${id}`}
                  .label=${row.keepLabel}
                  @mc-press=${() => this.#say({ type: "keep", id })}
                ></mc-button>
                <mc-button
                  kind="primary"
                  hug
                  data-stop=${`confirm-delete:${id}`}
                  .label=${row.confirmDeleteLabel}
                  @mc-press=${() => this.#say({ type: "confirm-delete", id })}
                ></mc-button>
              </div>
            </div>`
          : html`<div class="buttons">
              <mc-button
                kind="accent"
                hug
                data-stop=${`open:${id}`}
                .label=${row.openLabel}
                @mc-press=${() => this.#say({ type: "open", id })}
              ></mc-button>
              <mc-button
                kind="secondary"
                hug
                data-stop=${`delete:${id}`}
                .label=${row.deleteLabel}
                @mc-press=${() => this.#say({ type: "delete", id })}
              ></mc-button>
            </div>`
      }
    </article>`;
  }

  #content(m: EndeavorShelfPageModel): TemplateResult | typeof nothing {
    if (m.failed)
      return html`<mc-campaign-status
        kind="error"
        .message=${m.failed.message}
        .retryLabel=${m.failed.retryLabel}
        @mc-campaign-retry=${(event: Event) => {
          event.stopPropagation();
          this.#say({ type: "retry" });
        }}
      ></mc-campaign-status>`;
    if (m.loading) return html`<mc-campaign-status kind="loading" .message=${m.reading}></mc-campaign-status>`;
    if (m.empty)
      return html`<mc-empty-state
        .message=${m.empty.message}
        .detail=${m.empty.detail}
        .size=${15}
        align="center"
      ></mc-empty-state>`;
    return html`<div class="runs">
      ${repeat(
        m.rows,
        (row) => row.id,
        (row) => this.#row(row),
      )}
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
        <p class="note">${m.note}</p>
        <div class="page">
          <div class="main">${this.#content(m)}</div>
          ${
            m.art && !m.failed
              ? html`<mc-picture-tile class="side" .picture=${m.art} .frame=${0} ground="parchment"></mc-picture-tile>`
              : nothing
          }
        </div>
      </div>
      ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing}
      ${
        m.failed
          ? nothing
          : html`<div slot="actions" class="bar">
              <mc-hint-button
                class="new-run"
                kind="accent"
                display
                data-stop="new-run"
                .label=${m.newRun.label}
                .glyph=${m.newRun.glyph}
                @mc-press=${() => this.#say({ type: "new-run" })}
              ></mc-hint-button>
            </div>`
      }
    </mc-campaign-page>`;
  }
}
