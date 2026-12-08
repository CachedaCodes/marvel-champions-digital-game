import { css } from "lit";

/**
 * The decks page: the shared ink bar, the run's name, the two Agent tabs, the size and legality lines, then one section per
 * place a card can be (in the deck, General Assets). A row is a face, its name and note, its count, and one button.
 * Rows stack their button under the facts on a phone, where the row is too narrow for four columns.
 */
export const McEndeavorDeckPageStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .body > * {
    flex: none;
  }
  .run-name {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 30px;
    letter-spacing: 0.5px;
    line-height: 1.1;
  }
  .tabs {
    display: flex;
    gap: 10px;
    width: 100%;
    max-width: 900px;
  }
  .tab {
    flex: 1 1 0;
    min-width: 0;
    height: 44px;
    --mc-button-size: 12px;
  }
  .summary {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 16px;
    width: 100%;
    max-width: 900px;
  }
  .size {
    margin: 0;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.4;
    opacity: 0.75;
  }
  .legality {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.8px;
    text-transform: uppercase;
  }
  .legality.ok {
    color: var(--mc-text-ink);
    opacity: 0.75;
  }
  .legality.bad {
    color: var(--mc-text-red);
  }
  .section {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    max-width: 900px;
  }
  .heading {
    margin: 4px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.4px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .row {
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr) auto minmax(120px, 200px);
    align-items: center;
    gap: 12px;
    box-sizing: border-box;
    padding: 8px 12px;
    background: var(--mc-fill-card);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .face {
    width: 56px;
    height: 78px;
  }
  .face mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
  }
  .facts {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .name {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 18px;
    letter-spacing: 0.4px;
    line-height: 1.15;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .note {
    margin: 0;
    font-weight: 700;
    font-size: 12px;
    line-height: 1.35;
    opacity: 0.65;
  }
  .quantity {
    margin: 0;
    font-weight: 800;
    font-size: 14px;
    letter-spacing: 0.5px;
    white-space: nowrap;
  }
  .action {
    height: 44px;
    --mc-button-size: 12px;
  }
  .empty {
    margin: 0;
    padding: 10px 12px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.6;
  }
  .error {
    position: relative;
    flex: none;
    margin: 0;
    padding: 4px var(--gutter);
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1.2px;
    color: var(--mc-text-red);
    background: var(--mc-fill-paper);
  }
  :host([phone]) .body {
    gap: 12px;
  }
  :host([phone]) .run-name {
    font-size: 24px;
  }
  :host([phone]) .tabs {
    flex-direction: column;
  }
  :host([phone]) .row {
    grid-template-columns: 48px minmax(0, 1fr) auto;
    grid-template-areas:
      "face facts quantity"
      "face action action";
    row-gap: 8px;
  }
  :host([phone]) .face {
    grid-area: face;
    width: 48px;
    height: 67px;
  }
  :host([phone]) .facts {
    grid-area: facts;
  }
  :host([phone]) .quantity {
    grid-area: quantity;
  }
  :host([phone]) .action {
    grid-area: action;
  }
  @media (max-width: 720px) {
    .row {
      grid-template-columns: 48px minmax(0, 1fr) auto;
      grid-template-areas:
        "face facts quantity"
        "face action action";
      row-gap: 8px;
    }
    .face {
      grid-area: face;
      width: 48px;
      height: 67px;
    }
    .facts {
      grid-area: facts;
    }
    .quantity {
      grid-area: quantity;
    }
    .action {
      grid-area: action;
    }
  }
`;
