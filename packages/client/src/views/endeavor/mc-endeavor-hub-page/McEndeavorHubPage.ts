import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { AgentId, PoolAspect, ShopTier } from "@mc/endeavor";
import { ThemeStyles, type ActivateDetail, type McInputDetail, type PopupButton, type PressEvent } from "@mc/ui";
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
  type EndeavorLearnConfirmModel,
  type EndeavorLearnModel,
  type EndeavorResearchConfirmModel,
  type EndeavorResearchModel,
  type EndeavorRestockConfirmModel,
  type EndeavorShopModel,
  type EndeavorTradeConfirmModel,
  type EndeavorTradeModel,
  type EndeavorShopSpaceModel,
  type EndeavorUndoConfirmModel,
} from "./mc-endeavor-hub-page.types.js";

/** What a "Your Choice" aspect tile's press carries: which space, and the Aspect the Agent picked. */
interface AspectPickAction {
  readonly tier: ShopTier;
  readonly aspect: PoolAspect;
}

/** What an Agent plate's press carries: whose deck to open. */
interface AgentAction {
  readonly kind: "decks";
  readonly agent: AgentId;
}

/**
 * # Endeavor run home (page)
 * One run's home in the shared campaign frame: its automatic name, both Agents as cards (hero face, hero, Aspect and
 * resource strip), then the Helicarrier's three shop spaces (tier, cost, the offered card or the space's state, and the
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

  /** An Agent plate's press opens that Agent's deck; a "Your Choice" tile carries the Aspect it was pressed for. */
  readonly #pressed = (event: PressEvent): void => {
    const action = event.detail.action as (Partial<AspectPickAction> & Partial<AgentAction>) | null;
    if (!action) return;
    if (action.kind === "decks" && action.agent !== undefined) {
      event.stopPropagation();
      this.#say({ type: "decks", agent: action.agent });
      return;
    }
    if (action.tier === undefined || action.aspect === undefined) return;
    event.stopPropagation();
    this.#say({ type: "pick-aspect", tier: action.tier, aspect: action.aspect });
  };

  #agent(agent: EndeavorHubPageModel["agents"][number]) {
    // The plate is one button, so its accessible name carries the strip's words too: an aria-label would otherwise
    // replace them and a screen reader would hear neither the XP nor the Assets.
    const resources = agent.resources.map((tile) => tile.text).join(", ");
    return html`<mc-press-card
      class="agent"
      data-stop=${`decks:${agent.agent}`}
      .action=${{ kind: "decks", agent: agent.agent } satisfies AgentAction}
      aria-label=${`${agent.title}: ${agent.heroName}${resources ? `. ${resources}` : ""}. ${agent.openDeck}`}
    >
      <div class="agent-body">
        <div class="facts">
          <h3 class="hero">${agent.heroName}</h3>
          <div class="aspect">
            <mc-aspect-chip
              aspect=${agent.aspect.id}
              label=${agent.aspect.label}
              .height=${22}
              .size=${11}
            ></mc-aspect-chip>
          </div>
          <mc-stat-tiles class="resources" .tiles=${agent.resources}></mc-stat-tiles>
        </div>
        <div class="portrait">
          <mc-picture-tile card-id=${agent.cardId} .picture=${agent.picture} .frame=${0} ground="ink"></mc-picture-tile>
          <p class="agent-badge">${agent.title}</p>
        </div>
      </div>
    </mc-press-card>`;
  }

  /** The band over the page: the agency's caption, the run's name on its ribbon, where the run is, and the seal. */
  #band(m: EndeavorHubPageModel) {
    return html`<header class="band">
      <div class="band-words">
        <p class="kicker">${m.kicker}</p>
        <h2 class="run-name">${m.runName}</h2>
        <p class="world">${m.world}</p>
      </div>
      ${this.#seal()}
    </header>`;
  }

  /** The agency seal: two rings and an eagle, drawn in the band's own ink so it needs no picture. */
  #seal() {
    return html`<svg class="seal" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <circle class="seal-ring" cx="32" cy="32" r="30" />
      <circle class="seal-ring thin" cx="32" cy="32" r="26" />
      <path
        class="seal-eagle"
        d="M32 15.6c1.6 0 2.9 1.1 3.2 2.6l4.3 1.5-3.1 1.6c2.6 1.5 4.6 3.9 5.6 6.8 3.6-1.7 6.4-4.9 7.4-8.8 1.3 2.9 1.4 6.2.2 9.2 2.5-.2 4.8-1.4 6.2-3.3-.4 4.6-3.4 8.4-7.5 10.2-3.2 1.4-6.7 1.6-9.9.7l-.6 7.3h.7l-1.8 6.4-1.6 4.6-1.6-4.6-1.8-6.4h.7l-.6-7.3c-3.2.9-6.7.7-9.9-.7C13.6 33 10.6 29.2 10.2 24.6c1.4 1.9 3.7 3.1 6.2 3.3-1.2-3-1.1-6.3.2-9.2 1 3.9 3.8 7.1 7.4 8.8 1-2.9 3-5.3 5.6-6.8l-3.1-1.6 4.3-1.5c.4-1.5 1.6-2.6 3.2-2.6Z"
      />
    </svg>`;
  }

  #space(space: EndeavorShopSpaceModel, tierWord: string) {
    // A space with no offer says its state on the top row; its well carries the tier as a watermark.
    const stamped = space.state === "sold" || space.state === "empty" || space.state === "unrestocked";
    return html`<article class="space" data-state=${space.state}>
      <div class="space-head">
        <h3 class="tier" aria-label=${space.tierLabel}>
          <span class="tier-letter" aria-hidden="true">${space.tier}</span>
          <span class="tier-word" aria-hidden="true">${tierWord}</span>
        </h3>
        <p class="cost">${space.cost}</p>
      </div>
      <div class="space-top">
        <p class="space-name">${space.label}</p>
        ${
          space.aspect
            ? html`<mc-aspect-chip aspect=${space.aspect.id} label=${space.aspect.label}></mc-aspect-chip>`
            : nothing
        }
      </div>
      <div class="space-art">
        ${
          space.picture
            ? html`<mc-picture-tile
                card-id=${space.cardId ?? ""}
                .picture=${space.picture}
                .frame=${0}
                ground="parchment"
              ></mc-picture-tile>`
            : html`<div class="well">
                ${
                  stamped
                    ? html`<span class="well-mark" aria-hidden="true">${space.tier}</span>`
                    : html`<span class="roll" aria-hidden="true">6</span>`
                }
              </div>`
        }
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
      ${
        settlement.picture
          ? html`<div class="settlement-art">
              <mc-picture-tile .picture=${settlement.picture} .frame=${0} ground="ink"></mc-picture-tile>
            </div>`
          : nothing
      }
      <div class="settlement-words">
        <p class="settlement-heading">${settlement.heading}</p>
        <h3 class="settlement-encounter">${settlement.encounter}</h3>
        <p class="settlement-line">${settlement.line}</p>
        <mc-button
          kind="primary"
          data-stop="show-aftermath"
          .label=${settlement.label}
          @mc-press=${() => this.#say({ type: "show-aftermath" })}
        ></mc-button>
      </div>
    </section>`;
  }

  /** The debrief the Helicarrier is owed: the reset action, plus the loss's choice to keep the shop. */
  #debrief(debrief: NonNullable<EndeavorHubPageModel["debrief"]>): TemplateResult {
    return html`<section class="settlement" aria-label=${debrief.heading}>
      ${
        debrief.picture
          ? html`<div class="settlement-art">
              <mc-picture-tile .picture=${debrief.picture} .frame=${0} ground="ink"></mc-picture-tile>
            </div>`
          : nothing
      }
      <div class="settlement-words">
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
      </div>
    </section>`;
  }

  /** The shop: its ribbon, then the three spaces in the order a restock rolls them. */
  #shop(shop: EndeavorShopModel) {
    return html`<p class="shop-heading">${shop.heading}</p>
      <div class="shop">
        ${repeat(
          shop.spaces,
          (space) => space.tier,
          (space) => this.#space(space, shop.tierWord),
        )}
      </div>`;
  }

  /** "Learn an Aspect": one row per Agent, the rulebook's two Aspects with their price, and the package's own refusals. */
  #learn(learn: EndeavorLearnModel) {
    return html`<section class="learn" aria-label=${learn.heading}>
      <p class="shop-heading">${learn.heading}</p>
      <p class="learn-intro">${learn.intro}</p>
      <div class="learn-agents">
        ${repeat(
          learn.agents,
          (agent) => agent.agent,
          (agent) =>
            html`<div class="learn-agent">
              <div class="learn-facts">
                <p class="learn-agent-title">${agent.title}</p>
                <p class="learn-agent-xp">${agent.xp}</p>
              </div>
              <div class="learn-offers">
                ${repeat(
                  agent.offers,
                  (offer) => offer.aspect,
                  (offer) =>
                    html`<mc-button
                      kind="secondary"
                      data-stop=${`learn:${agent.agent}:${offer.aspect}`}
                      .label=${offer.label}
                      .disabled=${offer.disabled !== null}
                      .reason=${offer.disabled ?? ""}
                      .wrap=${true}
                      @mc-press=${() => this.#say({ type: "learn", agent: agent.agent, aspect: offer.aspect })}
                    ></mc-button>`,
                )}
              </div>
            </div>`,
        )}
      </div>
    </section>`;
  }

  /**
   * "Research and Development": one row per Agent, a bundle for each of its unlocked Aspects at the printed price,
   * and the package's own refusals. The roll itself happens in the package on a confirmed press; nothing here draws.
   */
  #research(research: EndeavorResearchModel) {
    return html`<section class="research" aria-label=${research.heading}>
      <p class="shop-heading">${research.heading}</p>
      <p class="research-intro">${research.intro}</p>
      <div class="research-agents">
        ${repeat(
          research.agents,
          (agent) => agent.agent,
          (agent) =>
            html`<div class="research-agent">
              <div class="research-facts">
                <p class="research-agent-title">${agent.title}</p>
                <p class="research-agent-xp">${agent.xp}</p>
              </div>
              <div class="research-offers">
                ${repeat(
                  agent.offers,
                  (offer) => offer.aspect,
                  (offer) =>
                    html`<mc-button
                      kind="secondary"
                      data-stop=${`research:${agent.agent}:${offer.aspect}`}
                      .label=${offer.label}
                      .disabled=${offer.disabled !== null}
                      .reason=${offer.disabled ?? ""}
                      .wrap=${true}
                      @mc-press=${() => this.#say({ type: "research", agent: agent.agent, aspect: offer.aspect })}
                    ></mc-button>`,
                )}
              </div>
            </div>`,
        )}
      </div>
    </section>`;
  }

  /**
   * "Trade": each Agent's givable General Assets and typed XP amount toward the other Agent, then the learned-Aspects
   * swap between them. Every press asks first; nothing here moves a copy on its own.
   */
  #trade(trade: EndeavorTradeModel) {
    return html`<section class="trade" aria-label=${trade.heading}>
      <p class="shop-heading">${trade.heading}</p>
      <p class="trade-intro">${trade.intro}</p>
      <div class="trade-agents">
        ${repeat(
          trade.agents,
          (agent) => agent.agent,
          (agent) =>
            html`<div class="trade-agent">
              <div class="learn-facts">
                <p class="learn-agent-title">${agent.title}</p>
                <p class="learn-agent-xp">${agent.xp}</p>
                <p class="trade-assets-heading">${trade.assetsHeading}</p>
                ${
                  agent.assets.length > 0
                    ? html`<div class="trade-assets">
                        ${repeat(
                          agent.assets,
                          (asset, index) =>
                            `${index}:${String(asset.asset.cardId)}:${asset.asset.cardTier ?? ""}:${asset.asset.source}`,
                          (asset, index) =>
                            html`<div class="trade-asset-row">
                              <p class="trade-asset-words">
                                <span class="trade-asset-label">${asset.label}</span>
                                ${asset.meta ? html`<span class="trade-asset-meta">${asset.meta}</span>` : nothing}
                              </p>
                              <mc-button
                                kind="secondary"
                                data-stop=${`trade-asset:${agent.agent}:${index}`}
                                .label=${asset.trade.label}
                                .disabled=${asset.trade.disabled !== null}
                                .reason=${asset.trade.disabled ?? ""}
                                .wrap=${true}
                                @mc-press=${() =>
                                  this.#say({
                                    type: "trade-asset",
                                    from: agent.agent,
                                    to: agent.agent === "A1" ? "A2" : "A1",
                                    asset: asset.asset,
                                  })}
                              ></mc-button>
                            </div>`,
                        )}
                      </div>`
                    : html`<p class="trade-empty">${agent.noAssetsLabel}</p>`
                }
                <div class="trade-xp">
                  <div class="trade-xp-field">
                    <p class="trade-xp-label">${agent.xpTrade.amountLabel}</p>
                    <p class="trade-balance">${agent.xpTrade.balance}</p>
                    <mc-text-field
                      data-stop=${`trade-xp-amount:${agent.agent}`}
                      .value=${agent.xpTrade.amountValue}
                      .placeholder=${agent.xpTrade.amountName}
                      @mc-input=${(event: CustomEvent<McInputDetail>) =>
                        this.#say({ type: "trade-xp-amount", agent: agent.agent, value: event.detail.value })}
                    ></mc-text-field>
                  </div>
                  <mc-button
                    class="trade-xp-button"
                    kind="secondary"
                    data-stop=${`trade-xp:${agent.agent}`}
                    .label=${agent.xpTrade.trade.label}
                    .disabled=${agent.xpTrade.trade.disabled !== null}
                    .reason=${agent.xpTrade.trade.disabled ?? ""}
                    .wrap=${true}
                    @mc-press=${() => this.#say({ type: "trade-xp", agent: agent.agent })}
                  ></mc-button>
                </div>
              </div>
             `,
        )}
      </div>
      <div class="trade-swap">
        ${trade.swap.lines.map((line) => html`<p class="trade-swap-line">${line}</p>`)}
        <mc-button
          kind="accent"
          data-stop="swap-aspects"
          .label=${trade.swap.label}
          .disabled=${trade.swap.disabled !== null}
          .reason=${trade.swap.disabled ?? ""}
          .wrap=${true}
          @mc-press=${() => this.#say({ type: "swap-aspects" })}
        ></mc-button>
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
    return html`${this.#band(m)}
      <p class="agents-heading">${m.agentsHeading}</p>
      <div class="agents">
        ${repeat(
          m.agents,
          (agent) => agent.agent,
          (agent) => this.#agent(agent),
        )}
      </div>
      ${
        m.log
          ? html`<div class="more">
              <mc-button
                kind="secondary"
                data-stop="log"
                .label=${m.log.label}
                @mc-press=${() => this.#say({ type: "log" })}
              ></mc-button>
            </div>`
          : nothing
      }
      ${m.learn ? this.#learn(m.learn) : nothing} ${m.research ? this.#research(m.research) : nothing}
      ${m.learn ? this.#learn(m.learn) : nothing} ${m.trade ? this.#trade(m.trade) : nothing}
      ${m.settlement ? this.#settlement(m.settlement) : nothing} ${m.debrief ? this.#debrief(m.debrief) : nothing}
      ${m.shop ? this.#shop(m.shop) : nothing}`;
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
        m.clearance
          ? html`<mc-button
              kind="secondary"
              data-stop="clearance"
              .label=${m.clearance.label}
              @mc-press=${() => this.#say({ type: "clearance" })}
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

  /** Learn an Aspect's confirmation, built exactly like Buy's: what the XP buys, and the two answers. */
  #learnPrompt(confirm: EndeavorLearnConfirmModel) {
    const buttons: readonly PopupButton[] = [
      { key: "keep-learn", label: confirm.keepLabel, kind: "secondary" },
      { key: "confirm-learn", label: confirm.confirmLabel, kind: "primary" },
    ];
    const answer = (key: string): void => {
      if (key === "keep-learn" || key === "confirm-learn") this.#say({ type: key });
    };
    return html`<mc-confirm-prompt
      slot="overlay"
      .heading=${confirm.heading}
      .body=${confirm.body}
      .buttons=${buttons}
      .width=${520}
      @mc-activate=${(event: CustomEvent<ActivateDetail>) => {
        event.stopPropagation();
        answer(event.detail.key);
      }}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "keep-learn" });
      }}
    ></mc-confirm-prompt>`;
  }

  /** R&D's confirmation, built exactly like Learn's: what the XP buys, and the two answers. */
  #researchPrompt(confirm: EndeavorResearchConfirmModel) {
    const buttons: readonly PopupButton[] = [
      { key: "keep-research", label: confirm.keepLabel, kind: "secondary" },
      { key: "confirm-research", label: confirm.confirmLabel, kind: "primary" },
    ];
    const answer = (key: string): void => {
      if (key === "keep-research" || key === "confirm-research") this.#say({ type: key });
    };
    return html`<mc-confirm-prompt
      slot="overlay"
      .heading=${confirm.heading}
      .body=${confirm.body}
      .buttons=${buttons}
      .width=${520}
      @mc-activate=${(event: CustomEvent<ActivateDetail>) => {
        event.stopPropagation();
        answer(event.detail.key);
      }}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "keep-research" });
      }}
    ></mc-confirm-prompt>`;
  }

  /** A Trade confirmation, built exactly like Learn's: the one movement, and the two answers. */
  #tradePrompt(confirm: EndeavorTradeConfirmModel) {
    const buttons: readonly PopupButton[] = [
      { key: "keep-trade", label: confirm.keepLabel, kind: "secondary" },
      { key: "confirm-trade", label: confirm.confirmLabel, kind: "primary" },
    ];
    const answer = (key: string): void => {
      if (key === "keep-trade" || key === "confirm-trade") this.#say({ type: key });
    };
    return html`<mc-confirm-prompt
      slot="overlay"
      .heading=${confirm.heading}
      .body=${confirm.body}
      .buttons=${buttons}
      .width=${520}
      @mc-activate=${(event: CustomEvent<ActivateDetail>) => {
        event.stopPropagation();
        answer(event.detail.key);
      }}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#say({ type: "keep-trade" });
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
      ${m.confirmBuy ? this.#buyPrompt(m.confirmBuy) : nothing}
      ${m.learn?.confirm ? this.#learnPrompt(m.learn.confirm) : nothing}
      ${m.research?.confirm ? this.#researchPrompt(m.research.confirm) : nothing}
      ${m.trade?.confirm ? this.#tradePrompt(m.trade.confirm) : nothing} ${m.choice ? this.#choice(m.choice) : nothing}
    </mc-campaign-page>`;
  }
}
