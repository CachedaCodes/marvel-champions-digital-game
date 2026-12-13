import { css } from "lit";

/**
 * The shared Clearance document: the Agent toggle, the selected Agent's standing and LMD access, then the four
 * Specialization columns as printed pp. 11–12 lay them out — four across on a wide screen, one per row on a
 * phone, each column its ten ranks in order. The blue accent (`--mc-text-blue`, the claim button's `accent`
 * kind) marks the page's one forward action and the LMD line; everything else stays in the paper and ink.
 */
export const McEndeavorClearancePageStyles = css`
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
  .standing {
    margin: 0;
    font-weight: 700;
    font-size: 14px;
  }
  .lmd-line {
    margin: 0;
    font-weight: 700;
    font-size: 13px;
    color: var(--mc-text-blue);
  }
  .columns {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    align-items: start;
  }
  :host([phone]) .columns {
    grid-template-columns: minmax(0, 1fr);
  }
  .column {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px;
    border: 1px solid color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
    border-radius: 6px;
    background: var(--mc-fill-paper);
  }
  .column[data-current] {
    border-color: var(--mc-text-blue);
    box-shadow: inset 0 0 0 1px var(--mc-text-blue);
  }
  .column-title {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 18px;
    line-height: 1.15;
  }
  .column-subtitle {
    margin: 0;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.65;
  }
  .column-status {
    margin: 0;
    font-size: 11px;
    font-weight: 700;
    color: var(--mc-text-blue);
  }
  .rank {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px;
    border: 1px solid color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
    border-radius: 6px;
  }
  .rank[data-claimed] {
    background: color-mix(in srgb, var(--mc-fill-parchment) 70%, transparent);
  }
  .rank-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
  }
  .rank-label {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .rank-cost {
    font-size: 11px;
    font-weight: 700;
    opacity: 0.75;
  }
  .rank-main {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
  }
  .rank-face {
    flex: none;
    width: 44px;
    height: 44px;
    border-radius: 4px;
    overflow: hidden;
  }
  .rank-face mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
  }
  .reward {
    font-weight: 700;
    font-size: 12px;
    line-height: 1.25;
  }
  .rank-status {
    margin: 0;
    font-size: 11px;
    font-weight: 700;
    opacity: 0.75;
  }
  .dialog-body {
    margin: 0 0 4px;
    font-size: 13px;
    line-height: 1.5;
  }
  .dialog-footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  .error {
    margin: 0;
    padding: 0 var(--gutter);
    font-weight: 700;
    font-size: 12px;
  }
`;
