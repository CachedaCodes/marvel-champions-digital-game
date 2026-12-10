import { css } from "lit";

/**
 * The H.E.R.O. document: the Agent toggle, the campaign's next step, the 6 × 4 cell matrix and the shared Candidate Pool.
 * The matrix keeps the printed sheet's shape (four tier columns per Reality row), so on a narrow screen it pans sideways
 * rather than reflowing into a different document.
 */
export const McEndeavorHeroPageStyles = css`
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
  h2 {
    margin: 10px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .agents {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .agent {
    min-width: 160px;
  }
  .step {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  .progress {
    margin: 0;
    font-weight: 700;
    font-size: 14px;
  }
  .reason {
    margin: 0;
    font-size: 12px;
    opacity: 0.7;
  }
  .matrix-scroll {
    overflow-x: auto;
    overscroll-behavior-x: contain;
    -webkit-overflow-scrolling: touch;
    padding-bottom: 4px;
  }
  .matrix {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 760px;
  }
  .reality {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .reality-label {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    opacity: 0.7;
  }
  .cells {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  /* One cell of the document: empty paper, or the recruited hero's own art with the boxes and the name over it. */
  .cell {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 4px;
    min-height: 132px;
    padding: 8px;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
    border-radius: 6px;
    background: var(--mc-fill-paper);
  }
  .cell[data-filled] {
    border-color: var(--mc-line-ink);
    color: var(--mc-text-paper);
  }
  .cell-art {
    position: absolute;
    inset: 0;
    display: block;
  }
  /* The scrim that keeps the boxes and the name legible over the art. */
  .cell[data-filled]::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(
      180deg,
      color-mix(in srgb, var(--mc-fill-ink) 78%, transparent) 0%,
      color-mix(in srgb, var(--mc-fill-ink) 10%, transparent) 38%,
      color-mix(in srgb, var(--mc-fill-ink) 12%, transparent) 52%,
      color-mix(in srgb, var(--mc-fill-ink) 88%, transparent) 100%
    );
    pointer-events: none;
  }
  .cell-top,
  .cell-bottom {
    position: relative;
    z-index: 1;
  }
  /* An empty cell still says which tier it is: the letter as a watermark, as the manual's blanks do. */
  .cell-mark {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--mc-font-display);
    font-size: 68px;
    line-height: 1;
    color: var(--mc-line-ink);
    opacity: 0.1;
    pointer-events: none;
  }
  .cell-bottom {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .cell-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .tier {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .boxes {
    display: flex;
    gap: 3px;
  }
  .box {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border: 1px solid currentColor;
    border-radius: 3px;
    font-size: 11px;
    line-height: 1;
  }
  .box.marked {
    background: currentColor;
    color: var(--mc-fill-paper);
  }
  .cell[data-filled] .box.marked {
    background: var(--mc-fill-paper);
    color: var(--mc-fill-ink);
  }
  .recruit {
    min-height: 16px;
    font-weight: 800;
    font-size: 13px;
    line-height: 1.15;
  }
  .recruit.empty {
    opacity: 0.45;
    font-weight: 400;
  }
  .target {
    font-size: 10px;
    opacity: 0.6;
  }
  .cell[data-filled] .target {
    opacity: 0.85;
  }
  .pool {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 8px;
  }
  .candidate {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px;
    border: 1px solid rgb(0 0 0 / 0.18);
    border-radius: 6px;
  }
  .candidate-face {
    width: 44px;
    height: 44px;
    flex: none;
    border-radius: 4px;
    overflow: hidden;
  }
  .candidate-face img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .candidate-name {
    font-weight: 700;
    font-size: 12px;
  }
  .candidate-meta {
    font-size: 10px;
    opacity: 0.65;
  }
  .empty {
    margin: 0;
    font-size: 12px;
    opacity: 0.6;
  }
  .dialog-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 8px;
    max-height: 50vh;
    overflow-y: auto;
  }
  .dialog-footer {
    display: flex;
    justify-content: flex-end;
  }
  .error {
    margin: 0;
    padding: 0 var(--gutter);
    font-weight: 700;
    font-size: 12px;
  }
`;
