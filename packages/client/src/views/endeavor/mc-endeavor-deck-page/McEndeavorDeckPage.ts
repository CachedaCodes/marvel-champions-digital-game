import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { EndeavorResponsive } from "../responsive.styles.js";
import { McEndeavorDeckPageStyles } from "./mc-endeavor-deck-page.styles.js";
import {
  ENDEAVOR_DECK_EVENT,
  type EndeavorDeckEvent,
  type EndeavorDeckMasteryRowModel,
  type EndeavorDeckPageModel,
  type EndeavorDeckRowModel,
} from "./mc-endeavor-deck-page.types.js";

/**
 * # Endeavor decks (page)
 * One run's two decks, one Agent at a time: a tab per Agent, "In the deck" (the identity set, then the owned Assets in it),
 * "General Assets", and the Mastery loadout — every card of the shared Mastery deck with its Unit Cost, taken,
 * equipped and unequipped between Encounters — each row a card face, its name, how many copies and one action. A live
 * counted size and one legality line sit over the deck, and the loadout's capacity over its section. An action that
 * would be refused is dimmed and carries its reason; the identity set has no action at all.
 *
 * Nothing here judges a deck: the screen runs the package's own rules and hands the page a model.
 *
 * @element mc-endeavor-deck-page
 * @prop model - `EndeavorDeckPageModel`.
 * @attr phone - Set from the model: the tabs and rows stack, and the bar is smaller.
 * @fires mc-endeavor-deck - `EndeavorDeckEvent`, from any part.
 */
export class McEndeavorDeckPage extends LitElement {
  static override styles = [ThemeStyles, EndeavorResponsive, McEndeavorDeckPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: EndeavorDeckPageModel | null;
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

  #say(detail: EndeavorDeckEvent): void {
    this.dispatchEvent(
      new CustomEvent<EndeavorDeckEvent>(ENDEAVOR_DECK_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  #row(row: EndeavorDeckRowModel) {
    const asset = row.asset;
    const action = row.action;
    return html`<article class="card" data-row=${row.key} aria-label=${`${row.name} ×${row.quantity}. ${row.note}`}>
      <div class="face">
        <mc-picture-tile
          card-id=${row.cardId}
          .picture=${row.picture ?? { src: null, missing: "" }}
          .frame=${0}
          ground="parchment"
        ></mc-picture-tile>
      </div>
      <div class="foot">
        <div class="foot-row">
          <p class="quantity">×${row.quantity}</p>
          ${
            action && asset
              ? html`<mc-button
                  class="action"
                  kind=${action.move === "equip" ? "primary" : "secondary"}
                  data-stop=${`${action.move}:${row.key}`}
                  .label=${action.label}
                  .disabled=${action.disabled !== null}
                  .reason=${action.disabled ?? ""}
                  @mc-press=${() =>
                    this.#say({
                      type: action.move,
                      cardId: row.cardId,
                      cardTier: asset.cardTier,
                      source: asset.source,
                    })}
                ></mc-button>`
              : nothing
          }
        </div>
        ${
          row.sell && asset
            ? html`<mc-button
                class="sell"
                kind="secondary"
                data-stop=${`sell:${row.key}`}
                .label=${row.sell.label}
                .disabled=${row.sell.disabled !== null}
                .reason=${row.sell.disabled ?? ""}
                @mc-press=${() =>
                  this.#say({
                    type: "sell",
                    cardId: row.cardId,
                    cardTier: asset.cardTier,
                    source: asset.source,
                  })}
              ></mc-button>`
            : nothing
        }
      </div>
    </article>`;
  }

  #masteryRow(row: EndeavorDeckMasteryRowModel) {
    const action = row.action;
    return html`<article class="card" data-row=${`mastery:${row.key}`} aria-label=${`${row.name}. ${row.note}`}>
      <div class="face">
        <mc-picture-tile
          card-id=${row.cardId}
          .picture=${row.picture ?? { src: null, missing: "" }}
          .frame=${0}
          ground="parchment"
        ></mc-picture-tile>
      </div>
      <div class="foot">
        <div class="foot-row">
          <p class="quantity">×1</p>
          <p class="mastery-note">${row.note}</p>
        </div>
        <mc-button
          class="action mastery-action"
          kind=${action.move === "take-mastery" ? "primary" : "secondary"}
          data-stop=${`${action.move}:${row.key}`}
          .label=${action.label}
          .disabled=${action.disabled !== null}
          .reason=${action.disabled ?? ""}
          @mc-press=${() => this.#say({ type: action.move, cardId: row.cardId })}
        ></mc-button>
      </div>
    </article>`;
  }

  #content(m: EndeavorDeckPageModel): TemplateResult {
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
    const agent = m.agent;
    return html`<h2 class="run-name">${m.runName}</h2>
      <div class="tabs">
        ${repeat(
          m.tabs,
          (tab) => tab.agent,
          (tab) =>
            html`<mc-button
              class="tab"
              kind=${tab.selected ? "primary" : "secondary"}
              data-stop=${`tab:${tab.agent}`}
              .label=${`${tab.title} · ${tab.heroName}`}
              .selected=${tab.selected}
              @mc-press=${() => this.#say({ type: "tab", agent: tab.agent })}
            ></mc-button>`,
        )}
      </div>
      ${
        agent
          ? html`<div class="summary">
                <p class="size">${agent.size}</p>
                <p class=${agent.legal ? "legality ok" : "legality bad"} role="status">${agent.legality}</p>
                <p class="mastery-capacity">${agent.masteryCapacity}</p>
              </div>
              ${
                m.confirm
                  ? html`<div class="confirm" role="group" aria-label=${m.confirm.question}>
                      <p class="confirm-question">${m.confirm.question}</p>
                      <div class="confirm-actions">
                        <mc-button
                          kind="primary"
                          data-stop="confirm-sell"
                          .label=${m.confirm.sellLabel}
                          @mc-press=${() => this.#say({ type: "confirm-sell" })}
                        ></mc-button>
                        <mc-button
                          kind="secondary"
                          data-stop="keep-sell"
                          .label=${m.confirm.keepLabel}
                          @mc-press=${() => this.#say({ type: "keep-sell" })}
                        ></mc-button>
                      </div>
                    </div>`
                  : nothing
              }
              <section class="section" aria-label=${agent.deckHeading}>
                <p class="heading">${agent.deckHeading}</p>
                <div class="rows">
                  ${repeat(
                    agent.deck,
                    (row) => row.key,
                    (row) => this.#row(row),
                  )}
                </div>
                ${agent.deckEmpty ? html`<p class="empty">${agent.deckEmpty}</p>` : nothing}
              </section>
              <section class="section" aria-label=${agent.generalHeading}>
                <p class="heading">${agent.generalHeading}</p>
                <div class="rows">
                  ${repeat(
                    agent.general,
                    (row) => row.key,
                    (row) => this.#row(row),
                  )}
                </div>
                ${agent.generalEmpty ? html`<p class="empty">${agent.generalEmpty}</p>` : nothing}
              </section>
              <section class="section" aria-label=${agent.masteryHeading}>
                <p class="heading">${agent.masteryHeading}</p>
                <p class="mastery-capacity">${agent.masteryCapacity}</p>
                <div class="rows">
                  ${repeat(
                    agent.mastery,
                    (row) => row.key,
                    (row) => this.#masteryRow(row),
                  )}
                </div>
              </section>`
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
    </mc-campaign-page>`;
  }
}
