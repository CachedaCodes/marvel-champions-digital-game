import { css } from "lit";

/**
 * The run log: the shared ink bar, the run's name, then the event log (newest first) and the roll log (draw order).
 * An event is a header line — number, kind, who it belongs to, the moment — with the record's one-line result under it;
 * a settlement or an undo carries a caution edge. On a phone the header wraps the moment onto its own line, so the
 * result keeps the page's width.
 */
export const McEndeavorLogPageStyles = css`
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
  .section {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    max-width: 1000px;
  }
  .heading {
    margin: 4px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.4px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  .events,
  .rolls {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  /* One event: a header line over the record's own result. The caution edge marks a decision. */
  .event {
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-sizing: border-box;
    padding: 8px 12px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    border-left: 5px solid transparent;
  }
  .event[data-prominent="true"] {
    border-left-color: var(--mc-fill-caution);
  }
  .event-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
  }
  .num {
    font-family: var(--mc-font-display);
    font-size: 15px;
    opacity: 0.55;
  }
  .kind {
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .event[data-prominent="true"] .kind {
    color: var(--mc-text-ink);
    background: var(--mc-fill-caution);
    padding: 0 6px 1px;
  }
  .agent {
    font-weight: 700;
    font-size: 12px;
    opacity: 0.7;
  }
  .time {
    margin-left: auto;
    font-weight: 700;
    font-size: 12px;
    opacity: 0.55;
  }
  .result {
    margin: 0;
    font-weight: 700;
    font-size: 14px;
    line-height: 1.45;
  }
  /* One roll: its place, the die, then what it was for and what it decided. */
  .roll {
    display: flex;
    align-items: center;
    gap: 12px;
    box-sizing: border-box;
    padding: 6px 12px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .roll .num {
    flex: none;
    min-width: 30px;
  }
  .die {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 30px;
    height: 30px;
    padding: 0 6px;
    font-family: var(--mc-font-display);
    font-size: 18px;
    color: var(--mc-fill-paper);
    background: var(--mc-fill-ink);
  }
  .roll-words {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .purpose {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.8px;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .roll .result {
    font-size: 13px;
  }
  .empty {
    margin: 0;
    padding: 10px 12px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.6;
  }
  :host([phone]) .body {
    gap: 12px;
  }
  :host([phone]) .run-name {
    font-size: 24px;
  }
  :host([phone]) .time {
    margin-left: 0;
    flex-basis: 100%;
  }
  @media (max-width: 720px) {
    .time {
      margin-left: 0;
      flex-basis: 100%;
    }
  }
`;
