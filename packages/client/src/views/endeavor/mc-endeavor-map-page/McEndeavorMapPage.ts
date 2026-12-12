import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { AgentId, InfluenceTier } from "@mc/endeavor";
import { ThemeStyles, type PressEvent } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorMapPageStyles } from "./mc-endeavor-map-page.styles.js";
import {
  ENDEAVOR_MAP_EVENT,
  type EndeavorDeployModel,
  type EndeavorLaunchDialogModel,
  type EndeavorMapCellModel,
  type EndeavorMapEvent,
  type EndeavorMapPageModel,
  type EndeavorRealityMapModel,
} from "./mc-endeavor-map-page.types.js";

/** What a press-card's action carries. */
type MapAction =
  | { readonly kind: "dz"; readonly reality: number; readonly dz: number }
  | { readonly kind: "encounter"; readonly scenarioId: string }
  | { readonly kind: "reward"; readonly setId: string }
  | { readonly kind: "hero"; readonly agent: AgentId; readonly cardId: string };

/**
 * # Reality map (page)
 * The whole Endeavor campaign as the H.E.R.O. document draws it: six Reality rows of ten Drop Zones under the four
 * Hero-Tier bands, with only the zones this build can run pressable. A playable zone opens a dialog over the page: its
 * encounter list, the modular sets in play with their tier, the two whose rewards count, and Launch.
 *
 * Every control is a stop of its own; the dialog, when it is up, is the only route. The page draws what the model says
 * and says what was pressed as one typed event (`EndeavorMapEvent`).
 *
 * @element mc-endeavor-map-page
 * @prop model - `EndeavorMapPageModel`.
 * @attr phone - Set from the model: the map pans horizontally and the dialog fills the width.
 * @fires mc-endeavor-map - `EndeavorMapEvent`, from any part.
 */
export class McEndeavorMapPage extends LitElement {
  static override styles = [ThemeStyles, EndeavorResponsive, McEndeavorMapPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    // Which Hero-Tier column a phone is showing (the map pans all ten only on a desk). Presentation state, not a rule.
    tier: { type: String, state: true },
  };

  declare model: EndeavorMapPageModel | null;
  declare phone: boolean;
  declare tier: InfluenceTier;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.tier = "C";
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

  #say(detail: EndeavorMapEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorMapEvent>(ENDEAVOR_MAP_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  readonly #pressed = (event: PressEvent): void => {
    const action = event.detail.action as Partial<MapAction> | null;
    if (!action || action.kind === undefined) return;
    event.stopPropagation();
    if (action.kind === "dz" && action.reality !== undefined && action.dz !== undefined) {
      this.#say({ type: "open-dz", reality: action.reality, dz: action.dz });
    } else if (action.kind === "encounter" && action.scenarioId !== undefined) {
      this.#say({ type: "pick-encounter", scenarioId: action.scenarioId });
    } else if (action.kind === "reward" && action.setId !== undefined) {
      this.#say({ type: "toggle-reward-set", setId: action.setId });
    } else if (action.kind === "hero" && action.agent !== undefined && action.cardId !== undefined) {
      this.#say({ type: "seat-hero", agent: action.agent, cardId: action.cardId });
    }
  };

  #cell(cell: EndeavorMapCellModel): TemplateResult {
    return html`<mc-press-card
      class="dz"
      data-level=${cell.difficultyKind}
      data-stop=${`dz:${cell.reality}:${cell.dz}`}
      .disabled=${!cell.playable}
      .selected=${cell.selected}
      .action=${{ kind: "dz", reality: cell.reality, dz: cell.dz } satisfies MapAction}
    >
      <div class="dz-body">
        <span class="dz-diff">${cell.difficulty}</span>
        ${cell.lockedLabel ? html`<span class="dz-lock">${cell.lockedLabel}</span>` : nothing}
        ${cell.clearedLabel ? html`<span class="dz-cleared">${cell.clearedLabel}</span>` : nothing}
        <span class="dz-xp">${cell.xp}</span>
        <span class="dz-name">${cell.label}</span>
      </div>
    </mc-press-card>`;
  }

  #reality(reality: EndeavorRealityMapModel, cells: readonly EndeavorMapCellModel[]): TemplateResult {
    return html`<section class="reality" aria-label=${reality.label}>
      <h2 class="reality-name">${reality.label}</h2>
      <div class="dz-row" style=${`grid-template-columns: repeat(${cells.length}, minmax(0, 1fr))`}>
        ${cells.map((cell) => this.#cell(cell))}
      </div>
    </section>`;
  }

  /** A phone shows one Hero Tier at a time: the bands become tabs over the columns they hold. */
  #tabs(tiers: EndeavorMapPageModel["tiers"]): TemplateResult {
    return html`<div class="tier-tabs" role="tablist">
      ${tiers.map(
        (band) =>
          html`<mc-button
            class="tier-tab"
            role="tab"
            kind=${band.tier === this.tier ? "primary" : "secondary"}
            data-stop=${`tier:${band.tier}`}
            .label=${band.label}
            .selected=${band.tier === this.tier}
            @mc-press=${() => {
              this.tier = band.tier;
            }}
          ></mc-button>`,
      )}
    </div>`;
  }

  #encounter(option: EndeavorLaunchDialogModel["encounters"][number], optionalLabel: string): TemplateResult {
    return html`<mc-press-card
      class="encounter"
      data-stop=${`encounter:${option.id}`}
      .selected=${option.selected}
      .action=${{ kind: "encounter", scenarioId: option.id } satisfies MapAction}
    >
      <span class="encounter-name">${option.name}</span>
      ${option.optional ? html`<span class="optional">${optionalLabel}</span>` : nothing}
    </mc-press-card>`;
  }

  /** One Agent's Deploy row. One hero or none is information, not a choice. */
  #deployRow(seat: EndeavorDeployModel): TemplateResult {
    if (seat.fixed) {
      return html`<div class="agent fixed" data-agent=${seat.agent}>
        <span class="agent-label">${seat.label}</span>
        <span class="agent-hero">${seat.heroName}</span>
        ${seat.tierLabel ? html`<span class="agent-tier">${seat.tierLabel}</span>` : nothing}
        <span class="agent-deck">${seat.deckLabel}</span>
      </div>`;
    }
    return html`<div class="agent" data-agent=${seat.agent}>
      <div class="agent-top">
        <span class="agent-label">${seat.label}</span>
        <span class="agent-deck">${seat.deckLabel}</span>
      </div>
      <div class="agent-options">
        ${seat.options.map(
          (option) =>
            html`<mc-press-card
              class="agent-option"
              data-stop=${`agent:${seat.agent}:${option.cardId}`}
              .selected=${option.selected}
              .action=${{ kind: "hero", agent: seat.agent, cardId: option.cardId } satisfies MapAction}
            >
              <span class="agent-option-name">${option.name}</span>
              ${option.tierLabel ? html`<span class="agent-option-tier">${option.tierLabel}</span>` : nothing}
            </mc-press-card>`,
        )}
      </div>
    </div>`;
  }

  #modular(option: EndeavorLaunchDialogModel["modulars"][number], label: string): TemplateResult {
    const body = html`
      <span class="modular-name">${option.name}</span>
      <span class="modular-tier">${option.tierLabel}</span>
      ${option.rewardSet ? html`<span class="reward-mark">${label}</span>` : nothing}
    `;
    // With two sets or fewer every set is a reward set, so the row is information, not a control.
    return option.locked
      ? html`<div class="modular locked">${body}</div>`
      : html`<mc-press-card
          class="modular"
          data-stop=${`reward:${option.id}`}
          .selected=${option.rewardSet}
          .action=${{ kind: "reward", setId: option.id } satisfies MapAction}
        >
          ${body}
        </mc-press-card>`;
  }

  #dialog(dialog: EndeavorLaunchDialogModel): TemplateResult {
    return html`<mc-dialog
      slot="overlay"
      .heading=${dialog.heading}
      .width=${560}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "close" });
      }}
    >
      ${
        dialog.picture
          ? html`<div class="dialog-art">
              <mc-picture-tile .picture=${dialog.picture} .frame=${0} ground="ink"></mc-picture-tile>
            </div>`
          : nothing
      }
      <p class="dialog-facts">
        ${dialog.repeatLabel ? html`<span class="fact repeat">${dialog.repeatLabel}</span>` : nothing}
        <span class="fact">${dialog.difficulty}</span>
        <span class="fact">${dialog.reward}</span>
      </p>
      <h3 class="dialog-heading">${dialog.heroesHeading}</h3>
      <p class="hero-hint">${dialog.heroesHint}</p>
      <div class="agents">${dialog.agents.map((seat) => this.#deployRow(seat))}</div>
      <h3 class="dialog-heading">${dialog.encountersHeading}</h3>
      <div class="encounters">
        ${repeat(
          dialog.encounters,
          (option) => option.id,
          (option) => this.#encounter(option, dialog.optionalLabel),
        )}
      </div>
      <h3 class="dialog-heading">${dialog.modularHeading}</h3>
      ${dialog.modularHint ? html`<p class="modular-hint">${dialog.modularHint}</p>` : nothing}
      <div class="modulars">
        ${repeat(
          dialog.modulars,
          (option) => option.id,
          (option) => this.#modular(option, dialog.rewardSetLabel),
        )}
      </div>
      ${dialog.launch.reason ? html`<p class="launch-reason" role="status">${dialog.launch.reason}</p>` : nothing}
      <div slot="footer" class="dialog-footer">
        <mc-button
          kind="secondary"
          data-stop="close-map"
          .label=${dialog.closeLabel}
          @mc-press=${() => this.#say({ type: "close" })}
        ></mc-button>
        <mc-button
          kind="primary"
          data-stop="launch"
          .label=${dialog.launch.label}
          .disabled=${!dialog.launch.enabled || dialog.launch.busy}
          .reason=${dialog.launch.reason ?? ""}
          @mc-press=${() => this.#say({ type: "launch" })}
        ></mc-button>
      </div>
    </mc-dialog>`;
  }

  #content(m: EndeavorMapPageModel): TemplateResult {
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
    // A phone holds one band at a time (its tabs say which); a desk draws the printed sheet whole.
    const band = m.tiers.find((candidate) => candidate.tier === this.tier) ?? m.tiers[0];
    const cellsOf = (reality: EndeavorRealityMapModel): readonly EndeavorMapCellModel[] =>
      m.phone && band ? reality.cells.filter((cell) => band.dzs.includes(cell.dz)) : reality.cells;
    return html`<p class="intro">${m.intro}</p>
      ${m.phone && m.tiers.length > 0 ? this.#tabs(m.tiers) : nothing}
      <div class="map-scroll">
        <div class="map">
          ${
            m.phone
              ? nothing
              : html`<div class="tier-band">
                  ${m.tiers.map(
                    (tier) => html`<span class="tier" style=${`grid-column: span ${tier.span}`}>${tier.label}</span>`,
                  )}
                </div>`
          }
          ${m.realities.map((reality) => this.#reality(reality, cellsOf(reality)))}
        </div>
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
