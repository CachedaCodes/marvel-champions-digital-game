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
  /* One Drop Zone: the printed card, coloured by its difficulty, with its own number big in the corner. */
  .dz {
    --press-card-pad: 0;
    --press-card-inner-height: 100%;
    min-height: 96px;
    text-align: left;
  }
  .dz-body {
    --dz-fill: var(--mc-fill-cost);
    --dz-ink: var(--mc-text-paper);
    position: relative;
    display: block;
    box-sizing: border-box;
    height: 100%;
    min-height: 93px;
    padding: 0;
    overflow: hidden;
    background: var(--dz-fill);
    color: var(--dz-ink);
  }
  /* The difficulty is the tile's colour: Standard blue, Standard II amber, Expert orange, Expert II red, Heroic deeper. */
  .dz[data-level="standard-ii"] .dz-body {
    --dz-fill: var(--mc-fill-caution);
    --dz-ink: var(--mc-text-ink);
  }
  .dz[data-level="expert"] .dz-body {
    --dz-fill: var(--mc-fill-tough);
    --dz-ink: var(--mc-text-ink);
  }
  .dz[data-level="expert-ii"] .dz-body {
    --dz-fill: var(--mc-fill-red);
    --dz-ink: var(--mc-text-paper);
  }
  .dz[data-level="heroic-i"] .dz-body {
    --dz-fill: var(--mc-fill-confused);
    --dz-ink: var(--mc-text-paper);
  }
  .dz[data-level="heroic-ii"] .dz-body {
    --dz-fill: var(--mc-fill-red-deep);
    --dz-ink: var(--mc-text-paper);
  }
  .dz[data-level="heroic-iii"] .dz-body {
    --dz-fill: var(--mc-fill-ink);
    --dz-ink: var(--mc-text-paper);
  }
  .dz[disabled] .dz-body {
    opacity: 0.5;
  }
  .dz-diff {
    position: absolute;
    top: 4px;
    right: 4px;
    max-width: calc(100% - 8px);
    overflow: hidden;
    font-weight: 800;
    font-size: var(--mc-small-8);
    letter-spacing: 0.7px;
    line-height: 1.2;
    text-align: right;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
    opacity: 0.8;
  }
  .dz-xp {
    position: absolute;
    left: 4px;
    top: 50%;
    transform: translateY(-50%);
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 26px;
    letter-spacing: 0.4px;
    line-height: 1;
    white-space: nowrap;
  }
  .dz-name {
    position: absolute;
    right: -3px;
    bottom: -10px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 45px;
    letter-spacing: 0.6px;
    line-height: 1;
    white-space: nowrap;
    /* Outline type, half faded: the tile's own ink with no fill, cut off by the card's edge. */
    color: transparent;
    -webkit-text-stroke: 1.5px var(--dz-ink);
    opacity: 0.3;
  }
  /* The lock's words are read, not drawn: the tile is already dimmed and disabled, and 57 of them would be noise. */
  .dz-lock {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  /* A cleared DZ is marked, not hidden: the tile is playable and the next Attempt is a repeat play. */
  .dz-cleared {
    position: absolute;
    left: 4px;
    bottom: 4px;
    padding: 1px 5px 2px;
    font-weight: 800;
    font-size: var(--mc-small-8);
    letter-spacing: 0.7px;
    line-height: 1.2;
    text-transform: uppercase;
    color: var(--mc-text-ink);
    background: var(--mc-fill-caution);
  }
  .dialog-facts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0 0 10px;
  }
  /* The Encounter the dialog would launch: its own villain art over the facts. */
  .dialog-art {
    height: 148px;
    margin: 0 0 10px;
    background: var(--mc-fill-ink);
  }
  .dialog-art mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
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
  /* "Repeat play": the DZ was cleared, so this Attempt's modular list is the player's choice. */
  .fact.repeat {
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink);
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
  /* The Deploy step: one row per Agent, with the hero each commands and the deck that hero would play. */
  .hero-hint {
    margin: 0 0 6px;
    font-weight: 700;
    font-size: var(--mc-small-9);
    line-height: 1.4;
    opacity: 0.7;
  }
  .agents {
    display: grid;
    gap: 6px;
    margin: 0 0 4px;
  }
  .agent {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px;
    padding: 6px 8px;
    background: var(--mc-fill-parchment);
    outline: 1.5px solid var(--mc-line-ink);
    outline-offset: -1.5px;
  }
  .agent-top {
    display: flex;
    width: 100%;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
  }
  .agent-label {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.8px;
    text-transform: uppercase;
  }
  .agent-hero {
    font-weight: 800;
    font-size: var(--mc-small-10);
  }
  .agent-tier {
    font-weight: 700;
    font-size: var(--mc-small-8);
    letter-spacing: 0.4px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .agent-deck {
    margin-left: auto;
    font-weight: 700;
    font-size: var(--mc-small-8);
    letter-spacing: 0.4px;
    text-transform: uppercase;
    opacity: 0.7;
    white-space: nowrap;
  }
  .agent-options {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    width: 100%;
  }
  .agent-option {
    --press-card-pad: 6px;
  }
  .agent-option-name {
    display: block;
    font-weight: 800;
    font-size: var(--mc-small-10);
    line-height: 1.2;
  }
  .agent-option-tier {
    display: block;
    margin-top: 1px;
    font-weight: 700;
    font-size: var(--mc-small-8);
    letter-spacing: 0.4px;
    text-transform: uppercase;
    opacity: 0.6;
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
  /* A phone shows one tier at a time: its tabs sit where the printed band would, and the map fits the width. */
  .tier-tabs {
    display: flex;
    gap: 8px;
    width: 100%;
  }
  .tier-tab {
    flex: 1 1 0;
    min-width: 0;
    height: 40px;
    --mc-button-size: 11px;
  }
  :host([phone]) .body {
    gap: 10px;
  }
  :host([phone]) .map {
    min-width: 0;
  }
  :host([phone]) .map-scroll {
    overflow-x: visible;
  }
  :host([phone]) .dz {
    min-height: 118px;
  }
  :host([phone]) .dz .dz-body {
    min-height: 115px;
  }
  :host([phone]) .dialog-footer {
    flex-direction: column-reverse;
  }
`;
