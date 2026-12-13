import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles, type PressEvent } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorClearancePageStyles } from "./mc-endeavor-clearance-page.styles.js";
import {
  ENDEAVOR_CLEARANCE_EVENT,
  type EndeavorClearanceColumnModel,
  type EndeavorClearanceEvent,
  type EndeavorClearancePageModel,
  type EndeavorClearanceRankModel,
} from "./mc-endeavor-clearance-page.types.js";

/** What an Agent tab's press carries. */
type ClearanceAction = { readonly kind: "agent"; readonly agent: "A1" | "A2" };

/**
 * # Clearance levels (page)
 * The shared Clearance document: both Agents' toggle, the selected Agent's standing and Life Model Decoy
 * access, then the four Specialization columns with their ten ranks in printed order — each rank's fixed grant,
 * who claimed it, the free Follow that switches columns, and the Claim on the selected Agent's next rank.
 * Claiming asks first, in a dialog built like the host's Buy question.
 *
 * The page draws what the model says and says what was pressed as one typed event (`EndeavorClearanceEvent`).
 *
 * @element mc-endeavor-clearance-page
 * @prop model - `EndeavorClearancePageModel`.
 * @attr phone - Set from the model: the columns stack into one.
 * @fires mc-endeavor-clearance - `EndeavorClearanceEvent`, from any part.
 */
export class McEndeavorClearancePage extends LitElement {
  static override styles = [ThemeStyles, EndeavorResponsive, McEndeavorClearancePageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: EndeavorClearancePageModel | null;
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
    super.disconnectedCallback();
    this.removeEventListener("mc-pressed", this.#pressed);
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  #say(detail: EndeavorClearanceEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorClearanceEvent>(ENDEAVOR_CLEARANCE_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  readonly #pressed = (event: PressEvent): void => {
    const action = event.detail.action as Partial<ClearanceAction> | null;
    if (!action || action.kind !== "agent" || action.agent === undefined) return;
    event.stopPropagation();
    this.#say({ type: "select-agent", agent: action.agent });
  };

  #rank(column: EndeavorClearanceColumnModel, cell: EndeavorClearanceRankModel): TemplateResult {
    return html`<div class="rank" data-claimed=${cell.status ? "" : nothing}>
      <div class="rank-top">
        <span class="rank-label">${cell.rankLabel}</span>
        <span class="rank-cost">${cell.costLabel}</span>
      </div>
      <div class="rank-main">
        ${
          cell.picture
            ? html`<div class="rank-face">
                <mc-picture-tile
                  card-id=${cell.cardId ?? ""}
                  .picture=${cell.picture}
                  .frame=${0}
                  ground="parchment"
                ></mc-picture-tile>
              </div>`
            : nothing
        }
        <span class="reward">${cell.rewardLabel}</span>
      </div>
      ${cell.status ? html`<p class="rank-status">${cell.status}</p>` : nothing}
      ${
        cell.claim
          ? html`<mc-button
              kind="accent"
              data-stop=${`claim:${column.specialization}:${cell.rank}`}
              .label=${cell.claim.label}
              .disabled=${!cell.claim.enabled}
              .reason=${cell.claim.reason ?? ""}
              .wrap=${true}
              @mc-press=${() => this.#say({ type: "claim", specialization: column.specialization, rank: cell.rank })}
            ></mc-button>`
          : nothing
      }
    </div>`;
  }

  #column(column: EndeavorClearanceColumnModel): TemplateResult {
    return html`<section class="column" data-current=${column.current ? "" : nothing} aria-label=${column.title}>
      <h3 class="column-title">${column.title}</h3>
      <p class="column-subtitle">${column.subtitle}</p>
      ${column.status ? html`<p class="column-status">${column.status}</p>` : nothing}
      ${
        column.follow
          ? html`<mc-button
              kind="secondary"
              data-stop=${`follow:${column.specialization}`}
              .label=${column.follow.label}
              .disabled=${!column.follow.enabled}
              .reason=${column.follow.reason ?? ""}
              .wrap=${true}
              @mc-press=${() => this.#say({ type: "follow", specialization: column.specialization })}
            ></mc-button>`
          : nothing
      }
      ${column.ranks.map((cell) => this.#rank(column, cell))}
    </section>`;
  }

  #dialog(dialog: NonNullable<EndeavorClearancePageModel["dialog"]>): TemplateResult {
    return html`<mc-dialog
      slot="overlay"
      .heading=${dialog.heading}
      .width=${520}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "keep-claim" });
      }}
    >
      <p class="dialog-body">${dialog.body}</p>
      <div slot="footer" class="dialog-footer">
        <mc-button
          kind="secondary"
          data-stop="keep-claim"
          .label=${dialog.keepLabel}
          @mc-press=${() => this.#say({ type: "keep-claim" })}
        ></mc-button>
        <mc-button
          kind="accent"
          data-stop="confirm-claim"
          .label=${dialog.confirmLabel}
          @mc-press=${() => this.#say({ type: "confirm-claim" })}
        ></mc-button>
      </div>
    </mc-dialog>`;
  }

  #content(m: EndeavorClearancePageModel): TemplateResult {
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
      <h2>${m.agentsHeading}</h2>
      <div class="agents">
        ${m.agents.map(
          (tab) =>
            html`<mc-press-card
              class="agent"
              data-stop=${`select-agent:${tab.agent}`}
              .selected=${tab.selected}
              .action=${{ kind: "agent", agent: tab.agent } satisfies ClearanceAction}
            >
              <span class="reward">${tab.title}</span>
            </mc-press-card>`,
        )}
      </div>
      <h2>${m.standingHeading}</h2>
      <p class="standing">${m.standing}</p>
      <h2>${m.lmdHeading}</h2>
      <p class="lmd-line">${m.lmd}</p>
      <h2>${m.columnsHeading}</h2>
      <div class="columns">
        ${repeat(
          m.columns,
          (column) => column.specialization,
          (column) => this.#column(column),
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
      <div class="body">${this.#content(m)}</div>
      ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing}
      ${m.dialog ? this.#dialog(m.dialog) : nothing}
    </mc-campaign-page>`;
  }
}
