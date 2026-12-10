import { css } from "lit";

/**
 * The shelf: the ink bar, a note under it, then the run rows (or the empty / loading / failed state), and the New run
 * action in the ink bar. One column that scrolls; a row is a white card with its name over its date, and Open / Delete
 * at the right (Delete asks first, with Keep run and Delete run in the row's place).
 */
export const McEndeavorShelfPageStyles = css`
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
    gap: 12px;
    padding: var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .body > * {
    flex: none;
  }
  .body > mc-empty-state {
    margin-block: auto;
  }
  .note {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.4px;
    line-height: 1.5;
    opacity: 0.65;
  }
  /* The list and, where the desk is wide, the mode's key art beside it: the horizontal space is a picture, not a gap. */
  .page {
    display: flex;
    align-items: flex-start;
    gap: 24px;
    width: 100%;
  }
  .main {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .main > mc-empty-state {
    margin-block: auto;
  }
  .side {
    display: none;
  }
  .runs {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    max-width: 900px;
  }
  .run {
    display: flex;
    align-items: center;
    gap: 16px;
    box-sizing: border-box;
    padding: 12px 16px;
    background: var(--mc-fill-card);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .words {
    flex: 1 1 0;
    min-width: 0;
  }
  .words h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 24px;
    letter-spacing: 0.5px;
    line-height: 1.15;
    color: var(--mc-text-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .words p {
    margin: 2px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1px;
    text-transform: uppercase;
    opacity: 0.6;
    color: var(--mc-text-ink);
  }
  .buttons {
    display: flex;
    flex: none;
    gap: 8px;
  }
  .buttons mc-button {
    --mc-button-size: 11px;
    min-width: 84px;
    height: 40px;
  }
  .confirm {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
  }
  .confirm p {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.4px;
    color: var(--mc-text-red);
    text-align: right;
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
  .bar {
    position: relative;
    flex: none;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .new-run {
    flex: 0 1 360px;
    min-width: 240px;
    height: 52px;
    --mc-button-size: 16px;
  }
  @media (min-width: 1080px) {
    .side {
      display: block;
      flex: 0 1 460px;
      height: 360px;
      align-self: stretch;
      max-height: 480px;
    }
  }
  :host([phone]) .body {
    gap: 10px;
  }
  :host([phone]) .run {
    align-items: stretch;
    flex-direction: column;
    gap: 10px;
  }
  :host([phone]) .words h2 {
    font-size: 21px;
  }
  :host([phone]) .buttons {
    justify-content: flex-end;
  }
  :host([phone]) .buttons mc-button {
    flex: 1 1 0;
    min-width: 0;
  }
  :host([phone]) .confirm {
    align-items: stretch;
  }
  :host([phone]) .confirm p {
    text-align: left;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .new-run {
    flex: 1 1 0;
    min-width: 0;
  }
`;
