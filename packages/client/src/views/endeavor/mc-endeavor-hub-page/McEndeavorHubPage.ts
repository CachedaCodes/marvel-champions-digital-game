import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { PoolAspect, ShopTier } from "@mc/endeavor";
import { ThemeStyles, type ActivateDetail, type PopupButton, type PressEvent } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorHubPageStyles } from "./mc-endeavor-hub-page.styles.js";
import {
  ENDEAVOR_HUB_EVENT,
  type EndeavorBuyConfirmModel,
  type EndeavorChoiceModel,
  type EndeavorHubEvent,
  type EndeavorHubPageModel,
  type EndeavorRestockConfirmModel,
  type EndeavorShopSpaceModel,
  type EndeavorUndoConfirmModel,
} from "./mc-endeavor-hub-page.types.js";

/** What a "Your Choice" aspect tile's press carries: which space, and the Aspect the Agent picked. */
interface AspectPickAction {
  readonly tier: ShopTier;
  readonly aspect: PoolAspect;
}

/**
 * # Endeavor run home (page)
 * One run's home in the shared campaign frame: its automatic name, both Agents as cards (hero face, hero, Aspect, deck
 * size and XP), then the Helicarrier's three shop spaces (tier, cost, the offered card or the space's state, and the
 * Aspect it rolled), with Restock behind a confirmation and "Your Choice" as a dialog over the page. The run's actions
 * live in the ink action bar: Restock, and Delete run (which asks first).
 *
 * Nothing here draws a die: the screen calls the package's rules on a confirmed press and hands the page a model.
 *
 * @element mc-endeavor-hub-page
 * @prop model - `EndeavorHubPageModel`.
 * @attr phone - Set from the model: stacked Agent cards and shop spaces, and a smaller bar.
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

  override connectedCallback(): void {
    super.connectedCallback();
    // A "Your Choice" tile is an `mc-press-card`: its press arrives here as one typed event, with the tier in its action.
    this.addEventListener("mc-pressed", this.#pressed);
  }

  override disconnectedCallback(): void {
    this.removeEventListener("mc-pressed", this.#pressed);
    super.disconnectedCallback();
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  #say(detail: EndeavorHubEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorHubEvent>(ENDEAVOR_HUB_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  /** A tap on an Aspect of "Your Choice": the tile's own action says which space and which Aspect. */
  readonly #pressed = (event: PressEvent): void => {
    const action = event.detail.action as Partial<AspectPickAction> | null;
    if (!action || action.tier === undefined || action.aspect === undefined) return;
    event.stopPropagation();
    this.#say({ type: "pick-aspect", tier: action.tier, aspect: action.aspect });
  };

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

  #space(space: EndeavorShopSpaceModel) {
    return html`<article class="space" data-state=${space.state}>
      <div class="space-head">
        <h3 class="tier">${space.tierLabel}</h3>
        <p class="cost">${space.cost}</p>
      </div>
      <div class="offer">
        ${
          space.picture
            ? html`<div class="offer-face">
                <mc-picture-tile
                  card-id=${space.cardId ?? ""}
                  .picture=${space.picture}
                  .frame=${2}
                  ground="parchment"
                ></mc-picture-tile>
              </div>`
            : nothing
        }
        <div class="offer-facts">
          <p class="offer-name">${space.label}</p>
          ${
            space.aspect
              ? html`<mc-aspect-chip aspect=${space.aspect.id} label=${space.aspect.label}></mc-aspect-chip>`
              : nothing
          }
        </div>
      </div>
      ${
        space.choose
          ? html`<mc-button
              class="choose"
              kind="secondary"
              data-stop=${`choose-aspect:${space.tier}`}
              .label=${space.choose.label}
              @mc-press=${() => this.#say({ type: "choose-aspect", tier: space.tier })}
            ></mc-button>`
          : nothing
      }
      ${
        space.buyer
          ? html`<div class="buyer">
              <p class="buyer-label">${space.buyer.label}</p>
              <div class="buyer-options">
                ${space.buyer.options.map(
                  (option) =>
                    html`<mc-button
                      class="buyer-option"
                      kind=${option.selected ? "primary" : "secondary"}
                      data-stop=${`buyer:${space.tier}:${option.agent}`}
                      .label=${option.label}
                      .selected=${option.selected}
                      @mc-press=${() => this.#say({ type: "choose-buyer", tier: space.tier, agent: option.agent })}
                    ></mc-button>`,
                )}
              </div>
            </div>`
          : nothing
      }
      ${
        space.buy
          ? html`<mc-button
              class="buy"
              kind="primary"
              data-stop=${`buy:${space.tier}`}
              .label=${space.buy.label}
              .disabled=${space.buy.disabled !== null}
              .reason=${space.buy.disabled ?? ""}
              .wrap=${true}
              @mc-press=${() => this.#say({ type: "buy", tier: space.tier })}
            ></mc-button>`
          : nothing
      }
    </article>`;
  }

  /** A pending Settlement draft: the Encounter still to settle and the one way to its Aftermath. */
  #settlement(settlement: NonNullable<EndeavorHubPageModel["settlement"]>): TemplateResult {
    return html`<section class="settlement" aria-label=${settlement.heading}>
      <p class="settlement-heading">${settlement.heading}</p>
      <h3 class="settlement-encounter">${settlement.encounter}</h3>
      <p class="settlement-line">${settlement.line}</p>
      <mc-button
        kind="primary"
        data-stop="show-aftermath"
        .label=${settlement.label}
        @mc-press=${() => this.#say({ type: "show-aftermath" })}
      ></mc-button>
    </section>`;
  }

  /** The debrief the Helicarrier is owed: the reset action, plus the loss's choice to keep the shop. */
  #debrief(debrief: NonNullable<EndeavorHubPageModel["debrief"]>): TemplateResult {
    return html`<section class="settlement" aria-label=${debrief.heading}>
      <p class="settlement-heading">${debrief.heading}</p>
      <p class="settlement-line">${debrief.body}</p>
      <div class="debrief-actions">
        <mc-button
          kind="primary"
          data-stop="debrief-restock"
          .label=${debrief.restockLabel}
          @mc-press=${() => this.#say({ type: "debrief-restock" })}
        ></mc-button>
        ${
          debrief.keepLabel
            ? html`<mc-button
                kind="secondary"
                data-stop="debrief-keep"
                .label=${debrief.keepLabel}
                @mc-press=${() => this.#say({ type: "debrief-keep" })}
              ></mc-button>`
            : nothing
        }
      </div>
    </section>`;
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
      </div>
      ${m.settlement ? this.#settlement(m.settlement) : nothing} ${m.debrief ? this.#debrief(m.debrief) : nothing}
      ${
        m.shop
          ? html`<p class="shop-heading">${m.shop.heading}</p>
              <div class="shop">
                ${repeat(
                  m.shop.spaces,
                  (space) => space.tier,
                  (space) => this.#space(space),
                )}
              </div>`
          : nothing
      }`;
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
      ${
        m.map
          ? html`<mc-button
              kind="secondary"
              data-stop="map"
              .label=${m.map.label}
              @mc-press=${() => this.#say({ type: "map" })}
            ></mc-button>`
          : nothing
      }
      ${
        m.hero
          ? html`<mc-button
              kind="secondary"
              data-stop="hero"
              .label=${m.hero.label}
              @mc-press=${() => this.#say({ type: "hero" })}
            ></mc-button>`
          : nothing
      }
      ${
        m.decks
          ? html`<mc-button
              kind="secondary"
              data-stop="decks"
              .label=${m.decks.label}
              @mc-press=${() => this.#say({ type: "decks" })}
            ></mc-button>`
          : nothing
      }
      ${
        m.shop && !m.debrief
          ? html`<mc-hint-button
              class="restock"
              kind="primary"
              data-stop="restock"
              .label=${m.shop.restock.label}
              .glyph=${m.shop.restock.glyph}
              @mc-press=${() => this.#say({ type: "restock" })}
            ></mc-hint-button>`
          : nothing
      }
      ${
        m.undo
          ? html`<mc-button
              kind="secondary"
              data-stop="undo"
              .label=${m.undo.label}
              .disabled=${m.undo.reason !== null}
              .reason=${m.undo.reason ?? ""}
              .wrap=${true}
              @mc-press=${() => this.#say({ type: "undo" })}
            ></mc-button>`
          : nothing
      }
      <mc-button
        kind="secondary"
        data-stop="delete-run"
        .label=${m.deleteRun.label}
        @mc-press=${() => this.#say({ type: "delete-run" })}
      ></mc-button>
    </div>`;
  }

  /** Restock's confirmation: a modal over the page, its two answers the only stops while it is up. */
  #restockPrompt(confirm: EndeavorRestockConfirmModel) {
    const buttons: readonly PopupButton[] = [
      { key: "keep-shop", label: confirm.keepLabel, kind: "secondary" },
      { key: "confirm-restock", label: confirm.confirmLabel, kind: "primary" },
    ];
    const answer = (key: string): void => {
      if (key === "keep-shop" || key === "confirm-restock") this.#say({ type: key });
    };
    return html`<mc-confirm-prompt
      slot="overlay"
      .heading=${confirm.heading}
      .body=${confirm.body}
      .buttons=${buttons}
      .width=${480}
      @mc-activate=${(event: CustomEvent<ActivateDetail>) => {
        event.stopPropagation();
        answer(event.detail.key);
      }}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "keep-shop" });
      }}
    ></mc-confirm-prompt>`;
  }

  /** Undo's confirmation, built exactly like Restock's: one row per question, one answer per press. */
  #undoPrompt(confirm: EndeavorUndoConfirmModel) {
    const buttons: readonly PopupButton[] = [
      { key: "keep-undo", label: confirm.keepLabel, kind: "secondary" },
      { key: "confirm-undo", label: confirm.confirmLabel, kind: "primary" },
    ];
    const answer = (key: string): void => {
      if (key === "keep-undo" || key === "confirm-undo") this.#say({ type: key });
    };
    return html`<mc-confirm-prompt
      slot="overlay"
      .heading=${confirm.heading}
      .body=${confirm.body}
      .buttons=${buttons}
      .width=${480}
      @mc-activate=${(event: CustomEvent<ActivateDetail>) => {
        event.stopPropagation();
        answer(event.detail.key);
      }}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "keep-undo" });
      }}
    ></mc-confirm-prompt>`;
  }

  /** Buy's confirmation, built exactly like Restock's: one row per question, one answer per press. */
  #buyPrompt(confirm: EndeavorBuyConfirmModel) {
    const buttons: readonly PopupButton[] = [
      { key: "keep-buy", label: confirm.keepLabel, kind: "secondary" },
      { key: "confirm-buy", label: confirm.confirmLabel, kind: "primary" },
    ];
    const answer = (key: string): void => {
      if (key === "keep-buy" || key === "confirm-buy") this.#say({ type: key });
    };
    return html`<mc-confirm-prompt
      slot="overlay"
      .heading=${confirm.heading}
      .body=${confirm.body}
      .buttons=${buttons}
      .width=${480}
      @mc-activate=${(event: CustomEvent<ActivateDetail>) => {
        event.stopPropagation();
        answer(event.detail.key);
      }}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "keep-buy" });
      }}
    ></mc-confirm-prompt>`;
  }

  /** "Your Choice": the five pool Aspects of the space that rolled a 6, each a tile of its own. */
  #choice(choice: EndeavorChoiceModel) {
    const close = (event: Event): void => {
      event.stopPropagation();
      this.#say({ type: "keep-shop" });
    };
    return html`<mc-dialog slot="overlay" .heading=${choice.heading} .width=${520} @mc-dialog-dismiss=${close}>
      <p class="choice-intro">${choice.intro}</p>
      <div class="choice-aspects">
        ${repeat(
          choice.aspects,
          (aspect) => aspect.id,
          (aspect) =>
            html`<mc-press-card
              class="aspect-choice"
              data-stop=${`aspect:${aspect.id}`}
              .action=${{ tier: choice.tier, aspect: aspect.id } satisfies AspectPickAction}
            >
              <mc-aspect-chip aspect=${aspect.id} label=${aspect.label} .height=${28} .size=${13}></mc-aspect-chip>
            </mc-press-card>`,
        )}
      </div>
      <div slot="footer" class="choice-footer">
        <mc-button kind="secondary" data-stop="close-choice" .label=${choice.closeLabel} @mc-press=${close}></mc-button>
      </div>
    </mc-dialog>`;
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
      ${m.confirmRestock ? this.#restockPrompt(m.confirmRestock) : nothing}
      ${m.confirmUndo ? this.#undoPrompt(m.confirmUndo) : nothing}
      ${m.confirmBuy ? this.#buyPrompt(m.confirmBuy) : nothing} ${m.choice ? this.#choice(m.choice) : nothing}
    </mc-campaign-page>`;
  }
}
