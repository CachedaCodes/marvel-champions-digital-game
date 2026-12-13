import { css } from "lit";

/**
 * The decks page: the shared ink bar, the run's name, the two Agent tabs, the size and legality lines, then one section per
 * place a card can be (in the deck, General Assets, the Mastery loadout). A row is a face, its name and note, its count,
 * a move and a sale; a Mastery row trades the sale for its printed Unit Cost.
 * Rows stack their buttons under the facts on a phone, where the row is too narrow for four columns.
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
    max-width: 1280px;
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
    max-width: 1280px;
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
  .mastery-capacity {
    margin: 0;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.4;
    opacity: 0.75;
  }
  .section {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    max-width: 1280px;
  }
  .heading {
    margin: 4px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.4px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  /* A gallery: as many card-sized cells as the width holds, however wide the desk is. */
  .rows {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(138px, 1fr));
    gap: 12px;
  }
  /* One card of the gallery: the card's own art, then its count and its one move. */
  .card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .face {
    position: relative;
    aspect-ratio: 5 / 7;
    background: var(--mc-fill-ink);
  }
  .face mc-picture-tile {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
  }
  .foot {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .foot-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .quantity {
    margin: 0;
    flex: none;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 17px;
    letter-spacing: 0.4px;
    line-height: 1;
    white-space: nowrap;
  }
  .action {
    flex: 1 1 auto;
    min-width: 0;
    height: 34px;
    --mc-button-size: 11px;
  }
  .mastery-note {
    margin: 0;
    font-weight: 700;
    font-size: 12px;
    line-height: 1.4;
    letter-spacing: 0.4px;
    opacity: 0.75;
    white-space: nowrap;
  }
  /* A Mastery row's move, under its Unit Cost: the one thing its section may do with the card. */
  .mastery-action {
    width: 100%;
  }
  /* The sale, under the move: the same card, the second thing a player may do with it. */
  .sell {
    width: 100%;
    height: 30px;
    --mc-button-size: 10px;
  }
  /* The one question a sale asks before it writes. */
  .confirm {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    box-sizing: border-box;
    width: 100%;
    max-width: 1280px;
    padding: 10px 12px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-fill-caution);
    outline-offset: -2px;
  }
  .confirm-question {
    margin: 0;
    flex: 1 1 320px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.45;
  }
  .confirm-actions {
    display: flex;
    gap: 8px;
  }
  :host([phone]) .confirm-actions {
    width: 100%;
  }
  :host([phone]) .confirm-actions mc-button {
    flex: 1 1 0;
    min-width: 0;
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
  :host([phone]) .rows {
    grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
    gap: 10px;
  }
  @media (max-width: 720px) {
    .rows {
      grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
      gap: 10px;
    }
    .action {
      height: 32px;
      --mc-button-size: 10px;
    }
  }
`;
