import { css } from "lit";

/**
 * The run home: the ink bar, the run's name over the two Agent cards (hero face, hero, Aspect, deck size, XP), and the
 * run's own actions in the ink bar. Ticket 3 grows this into the Helicarrier: the content slot is one column, so a shop
 * or a launch row can be added without moving the cards.
 */
export const McEndeavorHubPageStyles = css`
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
  .agents-heading {
    margin: 4px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.4px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  .agents {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    width: 100%;
    max-width: 900px;
  }
  .agent {
    display: flex;
    gap: 14px;
    box-sizing: border-box;
    padding: 12px;
    background: var(--mc-fill-card);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .face {
    flex: none;
    width: 96px;
    height: 96px;
  }
  .face mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
  }
  .facts {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .agent-title {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  .hero {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 24px;
    letter-spacing: 0.5px;
    line-height: 1.1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .aspect {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .deck,
  .xp {
    margin: 0;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.4;
    opacity: 0.7;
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
    gap: 12px;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .bar .ask {
    flex: 1 1 0;
    margin: 0;
    min-width: 0;
    color: var(--mc-text-paper);
    font-weight: 700;
    font-size: var(--mc-small-10);
    letter-spacing: 0.6px;
    line-height: 1.4;
  }
  .bar mc-button,
  .bar mc-hint-button {
    flex: 0 1 240px;
    min-width: 160px;
    height: 52px;
    --mc-button-size: 13px;
  }
  :host([phone]) .body {
    gap: 12px;
  }
  :host([phone]) .run-name {
    font-size: 24px;
  }
  :host([phone]) .agents {
    grid-template-columns: minmax(0, 1fr);
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .bar .ask {
    display: none;
  }
  :host([phone]) .bar mc-button,
  :host([phone]) .bar mc-hint-button {
    flex: 1 1 0;
    min-width: 0;
  }
`;
