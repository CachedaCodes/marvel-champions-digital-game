import { css } from "lit";

/**
 * The Aftermath: the settled Encounter's card, both Agents' XP, the settlement lines and the six Loot Drops. The next
 * unresolved drop is outlined in the mode's blue; the others are read-only until their turn.
 */
export const McEndeavorAftermathPageStyles = css`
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
    max-width: 820px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.5;
    opacity: 0.75;
  }
  .encounter {
    box-sizing: border-box;
    padding: 14px 16px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .encounter-heading,
  .section-heading {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  .encounter-name {
    margin: 4px 0 2px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 26px;
    letter-spacing: 0.4px;
    line-height: 1.15;
  }
  .encounter-line {
    margin: 0 0 8px;
    font-weight: 700;
    font-size: 13px;
    opacity: 0.75;
  }
  .encounter-facts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
  }
  .fact {
    padding: 2px 8px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.6px;
    text-transform: uppercase;
    background: var(--mc-fill-card);
    outline: 1.5px solid var(--mc-line-ink);
    outline-offset: -1.5px;
  }
  .fact.cleared {
    color: var(--mc-text-paper);
    background: var(--mc-fill-cost);
    outline-color: var(--mc-fill-cost);
  }
  .agents {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    max-width: 900px;
  }
  .agent {
    display: flex;
    flex-direction: column;
    gap: 2px;
    box-sizing: border-box;
    padding: 10px 12px;
    background: var(--mc-fill-card);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .agent-title {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  .agent-xp {
    font-weight: 800;
    font-size: 14px;
  }
  .lines {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-width: 900px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .line {
    display: grid;
    grid-template-columns: 120px 90px minmax(0, 1fr) auto;
    gap: 8px;
    align-items: baseline;
    box-sizing: border-box;
    padding: 6px 10px;
    background: var(--mc-fill-parchment);
  }
  .line-source {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.8px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .line-agent {
    font-weight: 700;
    font-size: var(--mc-small-10);
    opacity: 0.75;
  }
  .line-description {
    font-weight: 700;
    font-size: 13px;
    line-height: 1.3;
  }
  .line-amount {
    font-weight: 800;
    font-size: 13px;
    color: var(--mc-text-blue);
    white-space: nowrap;
  }
  .drops-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }
  .progress {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.8px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .drops {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    max-width: 1100px;
  }
  .drop {
    display: flex;
    flex-direction: column;
    gap: 6px;
    box-sizing: border-box;
    padding: 10px 12px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .drop[data-current="true"] {
    background: var(--mc-fill-card);
    outline: 3px solid var(--mc-fill-cost);
  }
  .drop-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  .drop-title {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.4px;
  }
  .drop-state {
    font-weight: 800;
    font-size: var(--mc-small-8);
    letter-spacing: 0.6px;
    text-transform: uppercase;
    opacity: 0.6;
    white-space: nowrap;
  }
  .drop[data-current="true"] .drop-state {
    color: var(--mc-text-blue);
    opacity: 1;
  }
  .drop-reward {
    margin: 0;
    font-weight: 700;
    font-size: 12px;
    opacity: 0.7;
  }
  .drop-outcome {
    margin: 0;
    font-weight: 800;
    font-size: 13px;
  }
  .aspects {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .aspect-choice {
    --press-card-pad: 8px;
  }
  .aspect-choice mc-aspect-chip {
    display: block;
    width: fit-content;
    margin: 0 auto;
  }
  .bucket {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .bucket-heading {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.6px;
    text-transform: uppercase;
    opacity: 0.65;
  }
  .bucket-cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .bucket-card {
    --press-card-pad: 6px;
    text-align: left;
  }
  .bucket-face {
    width: 100%;
    aspect-ratio: 1 / 1.4;
    margin-bottom: 4px;
  }
  .bucket-face mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
  }
  .bucket-name {
    display: block;
    font-weight: 800;
    font-size: var(--mc-small-9);
    line-height: 1.2;
  }
  .bucket-tier {
    display: block;
    margin-top: 2px;
    font-weight: 700;
    font-size: var(--mc-small-8);
    opacity: 0.65;
  }
  .empty-chain {
    margin: 0;
    font-weight: 700;
    font-size: var(--mc-small-10);
    line-height: 1.4;
    color: var(--mc-text-blue);
  }
  .techs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    max-width: 1100px;
  }
  .tech {
    display: flex;
    flex-direction: column;
    gap: 6px;
    box-sizing: border-box;
    padding: 10px 12px;
    background: var(--mc-fill-card);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .tech-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  .tech-title {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.4px;
  }
  .tech-heading {
    font-weight: 700;
    font-size: var(--mc-small-9);
    opacity: 0.7;
  }
  .tech-held,
  .tech-chosen {
    margin: 0;
    font-weight: 700;
    font-size: 12px;
  }
  .tech-chosen {
    color: var(--mc-text-blue);
  }
  .tech-cards {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .tech-card {
    --press-card-pad: 5px;
    text-align: left;
  }
  .tech-face {
    width: 100%;
    aspect-ratio: 1 / 1.4;
    margin-bottom: 4px;
  }
  .tech-face mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
  }
  .tech-name {
    display: block;
    font-weight: 800;
    font-size: var(--mc-small-8);
    line-height: 1.2;
  }
  .tech-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .tech-actions mc-button {
    flex: 0 1 auto;
    min-width: 120px;
    height: 36px;
    --mc-button-size: 11px;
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
  .bar mc-button {
    flex: 0 1 320px;
    min-width: 200px;
    height: 52px;
    --mc-button-size: 13px;
  }
  @media (max-width: 720px) {
    .agents,
    .drops,
    .techs {
      grid-template-columns: minmax(0, 1fr);
    }
    .line {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .line-source,
    .line-agent {
      display: none;
    }
  }
  :host([phone]) .body {
    gap: 10px;
  }
  :host([phone]) .encounter-name {
    font-size: 22px;
  }
  :host([phone]) .bucket-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .bar mc-button {
    flex: 1 1 0;
    min-width: 0;
  }
`;
