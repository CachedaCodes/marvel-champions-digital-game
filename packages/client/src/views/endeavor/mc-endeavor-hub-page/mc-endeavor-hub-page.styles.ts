import { css } from "lit";

/**
 * The Helicarrier: the ink bar, the run's name over the two Agent cards (hero face, hero, Aspect, deck size, XP), the
 * shop's three spaces (tier, cost, the offer or its state, the Aspect chip), and the run's own actions in the ink bar.
 * Restock's confirmation and "Your Choice" are dialogs over the page (`mc-confirm-prompt`, `mc-dialog`), so they take no
 * room in this column.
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
  .agents-heading,
  .shop-heading {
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
  .settlement {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    max-width: 900px;
    box-sizing: border-box;
    padding: 14px 16px;
    background: var(--mc-fill-parchment);
    outline: 3px solid var(--mc-fill-cost);
    outline-offset: -3px;
  }
  .settlement-heading {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: var(--mc-text-blue);
  }
  .settlement-encounter {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 22px;
    letter-spacing: 0.4px;
    line-height: 1.15;
  }
  .settlement-line {
    margin: 0 0 8px;
    font-weight: 700;
    font-size: 13px;
    opacity: 0.75;
  }
  .settlement mc-button {
    min-width: 240px;
    height: 44px;
    --mc-button-size: 12px;
  }
  .debrief-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .shop {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
    width: 100%;
    max-width: 900px;
  }
  .space {
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-sizing: border-box;
    padding: 12px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .space-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  .tier {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 20px;
    letter-spacing: 0.5px;
    line-height: 1.1;
    white-space: nowrap;
  }
  .cost {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.8px;
    text-transform: uppercase;
    opacity: 0.7;
    white-space: nowrap;
  }
  .offer {
    display: flex;
    gap: 10px;
    min-height: 90px;
  }
  .offer-face {
    flex: none;
    width: 64px;
    height: 90px;
  }
  .offer-face mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
  }
  .offer-facts {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .offer-name {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 18px;
    letter-spacing: 0.4px;
    line-height: 1.15;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* A space with no offer says its state in the same place the card's name would be, in the page's own voice. */
  .space[data-state="unrestocked"] .offer-name,
  .space[data-state="unresolved"] .offer-name,
  .space[data-state="sold"] .offer-name,
  .space[data-state="empty"] .offer-name {
    font-family: var(--mc-font-body);
    font-weight: 700;
    font-size: 13px;
    letter-spacing: 0;
    opacity: 0.7;
  }
  .choose {
    flex: none;
    width: 100%;
    height: 44px;
    --mc-button-size: 12px;
  }
  .buyer {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .buyer-label {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  .buyer-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .buyer-option {
    height: 40px;
    --mc-button-size: 12px;
  }
  .buy {
    flex: none;
    width: 100%;
    height: 44px;
    --mc-button-size: 12px;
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
  .choice-intro {
    margin: 0 0 12px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.75;
  }
  .choice-aspects {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .aspect-choice {
    --press-card-pad: 12px;
  }
  .aspect-choice mc-aspect-chip {
    display: block;
    width: fit-content;
    margin: 0 auto;
  }
  .choice-footer {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }
  .choice-footer mc-button {
    flex: 0 1 200px;
    min-width: 140px;
    height: 44px;
    --mc-button-size: 12px;
  }
  :host([phone]) .body {
    gap: 12px;
  }
  :host([phone]) .run-name {
    font-size: 24px;
  }
  :host([phone]) .agents,
  :host([phone]) .shop {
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
  @media (max-width: 720px) {
    .agents {
      grid-template-columns: minmax(0, 1fr);
    }
    .shop {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @media (max-width: 380px) {
    .choice-aspects {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
