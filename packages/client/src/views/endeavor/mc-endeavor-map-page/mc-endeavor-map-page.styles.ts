import { css } from "lit";

/**
 * The Reality map: the intro, the four Hero-Tier bands over ten Drop-Zone columns, six Reality rows, and the launch
 * dialog over the page. The map keeps the printed document's shape (Realities across, DZs down each row), so on a narrow
 * screen it pans sideways rather than reflowing into a different map.
 */
export const McEndeavorMapPageStyles = css`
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
  .map-scroll {
    overflow-x: auto;
    overscroll-behavior-x: contain;
    -webkit-overflow-scrolling: touch;
    padding-bottom: 4px;
  }
  .map {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 820px;
  }
  .tier-band,
  .dz-row {
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    gap: 6px;
  }
  .tier-band {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--mc-fill-paper);
    padding: 2px 0;
  }
  .tier {
    padding: 4px 6px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1px;
    text-transform: uppercase;
    text-align: center;
    color: var(--mc-fill-paper);
    background: var(--mc-fill-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .reality {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .reality-name {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 16px;
    letter-spacing: 0.4px;
    line-height: 1.2;
  }
  .dz {
    --press-card-pad: 5px;
    --press-card-inner-height: 100%;
    min-height: 74px;
    text-align: left;
  }
  .dz-name {
    display: block;
    font-weight: 900;
    font-size: var(--mc-small-10);
    letter-spacing: 0.6px;
    line-height: 1.2;
  }
  .dz-diff {
    display: block;
    font-weight: 700;
    font-size: var(--mc-small-8);
    line-height: 1.2;
    opacity: 0.7;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dz-xp {
    display: block;
    font-weight: 800;
    font-size: var(--mc-small-8);
    line-height: 1.2;
    color: var(--mc-text-blue);
    white-space: nowrap;
  }
  .dz-lock {
    display: block;
    margin-top: 2px;
    font-weight: 700;
    font-size: var(--mc-small-8);
    line-height: 1.2;
    opacity: 0.55;
  }
  .dialog-facts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0 0 10px;
  }
  .fact {
    padding: 2px 8px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.6px;
    text-transform: uppercase;
    background: var(--mc-fill-parchment);
    outline: 1.5px solid var(--mc-line-ink);
    outline-offset: -1.5px;
  }
  .dialog-heading {
    margin: 10px 0 6px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .modular-hint {
    margin: 0 0 6px;
    font-weight: 700;
    font-size: var(--mc-small-9);
    line-height: 1.4;
    opacity: 0.7;
  }
  .encounters,
  .modulars {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .encounter,
  .modular {
    --press-card-pad: 8px;
  }
  .encounter-name,
  .modular-name {
    display: block;
    font-weight: 800;
    font-size: var(--mc-small-10);
    line-height: 1.25;
  }
  .optional,
  .modular-tier {
    display: block;
    margin-top: 2px;
    font-weight: 700;
    font-size: var(--mc-small-8);
    letter-spacing: 0.4px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .reward-mark {
    display: inline-block;
    margin-top: 4px;
    padding: 1px 6px;
    font-weight: 800;
    font-size: var(--mc-small-8);
    letter-spacing: 0.6px;
    text-transform: uppercase;
    color: var(--mc-fill-paper);
    background: var(--mc-fill-cost);
  }
  .modular.locked {
    box-sizing: border-box;
    padding: 8px;
    outline: 1.5px solid var(--mc-line-ink);
    outline-offset: -1.5px;
    background: var(--mc-fill-parchment);
  }
  .launch-reason {
    margin: 8px 0 0;
    font-weight: 700;
    font-size: var(--mc-small-9);
    line-height: 1.4;
    color: var(--mc-text-red);
  }
  .dialog-footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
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
  @media (max-width: 720px) {
    .encounters,
    .modulars {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  :host([phone]) .body {
    gap: 10px;
  }
  :host([phone]) .map {
    min-width: 700px;
  }
  :host([phone]) .dz {
    min-height: 70px;
  }
  :host([phone]) .dialog-footer {
    flex-direction: column-reverse;
  }
`;
