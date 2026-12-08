import { css } from "lit";

/**
 * Suit-Up: the ink bar, the intro and two Agent panels (side by side on a wide screen, stacked on a phone), each with
 * the eight Tier-C hero tiles and the two Aspect cards, and the one Create run action in the ink bar. The tiles are
 * `mc-press-card`s (a tap, never the lift that ends a scroll), so the hero's face and the Aspect's colour are only
 * content: the card itself takes the press and owns the focus stop.
 */
export const McEndeavorSuitUpPageStyles = css`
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
  .intro {
    margin: 0;
    max-width: 780px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.5;
    opacity: 0.75;
  }
  .problem {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.4px;
    line-height: 1.4;
    color: var(--mc-text-red);
  }
  .agents {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    align-items: start;
  }
  .agent {
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-sizing: border-box;
    padding: 12px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .agent-head {
    display: flex;
    align-items: baseline;
    gap: 10px;
    min-width: 0;
  }
  .agent-title {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 20px;
    letter-spacing: 0.5px;
    white-space: nowrap;
  }
  .agent-sub {
    margin: 0;
    min-width: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.8px;
    text-transform: uppercase;
    opacity: 0.6;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .panel-heading {
    margin: 4px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.4px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  .heroes {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  .hero {
    --press-card-pad: 0;
    --press-card-inner-height: 100%;
    height: 128px;
  }
  .hero mc-picture-tile {
    display: block;
    height: 96px;
  }
  .hero-name {
    display: block;
    padding: 4px 4px 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    line-height: 1.2;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .taken {
    display: block;
    padding: 1px 4px 4px;
    font-weight: 700;
    font-size: var(--mc-small-8);
    line-height: 1.2;
    text-align: center;
    color: var(--mc-text-red);
  }
  .aspects {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .aspect {
    --press-card-pad: 8px;
  }
  .aspect-inner {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .swatch {
    display: block;
    height: 14px;
    border: 1.5px solid var(--mc-line-ink);
  }
  .swatch[data-aspect="aggression"] {
    background: var(--mc-fill-aggression);
  }
  .swatch[data-aspect="protection"] {
    background: var(--mc-fill-protection);
  }
  .aspect-name {
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 18px;
    letter-spacing: 0.5px;
    line-height: 1.1;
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
  .create {
    flex: 0 1 320px;
    min-width: 220px;
    height: 52px;
    --mc-button-size: 16px;
  }
  @media (max-width: 720px) {
    .agents {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  :host([phone]) .body {
    gap: 10px;
  }
  :host([phone]) .agents {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  :host([phone]) .heroes {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  :host([phone]) .hero {
    height: 124px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .create {
    flex: 1 1 0;
    min-width: 0;
  }
`;
