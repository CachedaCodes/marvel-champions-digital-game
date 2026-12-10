import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles, type PressEvent } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorHeroPageStyles } from "./mc-endeavor-hero-page.styles.js";
import {
  ENDEAVOR_HERO_EVENT,
  type EndeavorHeroCandidateModel,
  type EndeavorHeroCellModel,
  type EndeavorHeroEvent,
  type EndeavorHeroPageModel,
  type EndeavorHeroRealityModel,
} from "./mc-endeavor-hero-page.types.js";

/** What a press-card's action carries. */
type HeroAction =
  | { readonly kind: "agent"; readonly agent: "A1" | "A2" }
  | { readonly kind: "candidate"; readonly cardId: string };

/**
 * # H.E.R.O. document (page)
 * Both Agents' documents: the 6 × 4 matrix with each cell's three derived checkboxes, the hero written into it and where
 * its boxes lead; the campaign's next step; and the shared Candidate Pool with who revealed each hero. The recruit action
 * opens a dialog of the completed cell's eligible candidates; picking one writes it into the next tier.
 *
 * The page draws what the model says and says what was pressed as one typed event (`EndeavorHeroEvent`).
 *
 * @element mc-endeavor-hero-page
 * @prop model - `EndeavorHeroPageModel`.
 * @attr phone - Set from the model: the matrix pans horizontally and the bar shrinks.
 * @fires mc-endeavor-hero - `EndeavorHeroEvent`, from any part.
 */
export class McEndeavorHeroPage extends LitElement {
  static override styles = [ThemeStyles, EndeavorResponsive, McEndeavorHeroPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: EndeavorHeroPageModel | null;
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

  #say(detail: EndeavorHeroEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorHeroEvent>(ENDEAVOR_HERO_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  readonly #pressed = (event: PressEvent): void => {
    const action = event.detail.action as Partial<HeroAction> | null;
    if (!action || action.kind === undefined) return;
    event.stopPropagation();
    if (action.kind === "agent" && action.agent !== undefined) {
      this.#say({ type: "select-agent", agent: action.agent });
    } else if (action.kind === "candidate" && action.cardId !== undefined) {
      this.#say({ type: "recruit", cardId: action.cardId });
    }
  };

  #cell(cell: EndeavorHeroCellModel): TemplateResult {
    return html`<div class="cell" data-filled=${cell.picture ? "" : nothing}>
      ${
        cell.picture
          ? html`<mc-picture-tile class="cell-art" .picture=${cell.picture} .frame=${0} ground="ink"></mc-picture-tile>`
          : nothing
      }
      <div class="cell-top">
        <span class="tier">${cell.tierLabel}</span>
        <span class="boxes" aria-label=${cell.tierLabel}>
          ${cell.boxes.map((marked) => html`<span class=${marked ? "box marked" : "box"}>${marked ? "✕" : "○"}</span>`)}
        </span>
      </div>
      ${cell.picture ? nothing : html`<span class="cell-mark" aria-hidden="true">${cell.tier}</span>`}
      <div class="cell-bottom">
        <span class=${cell.recruit === null ? "recruit empty" : "recruit"}>${cell.recruit ?? "—"}</span>
        <span class="target">${cell.target}</span>
      </div>
    </div>`;
  }

  #reality(reality: EndeavorHeroRealityModel): TemplateResult {
    return html`<section class="reality" aria-label=${reality.label}>
      <h3 class="reality-label">${reality.label}</h3>
      <div class="cells">${reality.cells.map((cell) => this.#cell(cell))}</div>
    </section>`;
  }

  #candidate(candidate: EndeavorHeroCandidateModel): TemplateResult {
    return html`<div class="candidate">
      ${
        candidate.picture
          ? html`<div class="candidate-face">
              <img src=${candidate.picture.src} alt="" loading="lazy" />
            </div>`
          : nothing
      }
      <div>
        <div class="candidate-name">${candidate.name}</div>
        <div class="candidate-meta">${candidate.tierLabel} · ${candidate.revealedBy}</div>
      </div>
    </div>`;
  }

  #dialog(dialog: NonNullable<EndeavorHeroPageModel["dialog"]>): TemplateResult {
    return html`<mc-dialog
      slot="overlay"
      .heading=${dialog.heading}
      .width=${620}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "close-recruit" });
      }}
    >
      <p class="intro">${dialog.intro}</p>
      <div class="dialog-list">
        ${repeat(
          dialog.candidates,
          (candidate) => candidate.cardId,
          (candidate) =>
            html`<mc-press-card
              class="candidate"
              data-stop=${`candidate:${candidate.cardId}`}
              .action=${{ kind: "candidate", cardId: candidate.cardId } satisfies HeroAction}
            >
              ${this.#candidate(candidate)}
            </mc-press-card>`,
        )}
      </div>
      <div slot="footer" class="dialog-footer">
        <mc-button
          kind="secondary"
          data-stop="close-recruit"
          .label=${dialog.closeLabel}
          @mc-press=${() => this.#say({ type: "close-recruit" })}
        ></mc-button>
      </div>
    </mc-dialog>`;
  }

  #content(m: EndeavorHeroPageModel): TemplateResult {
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
              .action=${{ kind: "agent", agent: tab.agent } satisfies HeroAction}
            >
              <span class="candidate-name">${tab.title}</span>
            </mc-press-card>`,
        )}
      </div>
      <section class="step">
        <h2>${m.progressHeading}</h2>
        <p class="progress">${m.progress}</p>
        ${
          m.recruit
            ? html`<mc-button
                kind="primary"
                data-stop="open-recruit"
                .label=${m.recruit.label}
                .disabled=${!m.recruit.enabled}
                .reason=${m.recruit.reason ?? ""}
                @mc-press=${() => this.#say({ type: "open-recruit" })}
              ></mc-button>`
            : nothing
        }
        ${m.recruit?.reason ? html`<p class="reason" role="status">${m.recruit.reason}</p>` : nothing}
      </section>
      <h2>${m.matrixHeading}</h2>
      <div class="matrix-scroll">
        <div class="matrix">${m.realities.map((reality) => this.#reality(reality))}</div>
      </div>
      <h2>${m.candidatesHeading}</h2>
      ${
        m.candidates.length === 0
          ? html`<p class="empty">${m.candidatesEmpty}</p>`
          : html`<div class="pool">${m.candidates.map((candidate) => this.#candidate(candidate))}</div>`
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
      ${m.dialog ? this.#dialog(m.dialog) : nothing}
    </mc-campaign-page>`;
  }
}
