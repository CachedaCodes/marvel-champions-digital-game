import { css } from "lit";

/**
 * The Helicarrier as the training manual lays it out: the blue band (the run's name on an amber ribbon, where the run is,
 * and the agency's seal), section ribbons, each Agent as a character plate (hero art, Aspect chip, resource strip),
 * and the shop's three spaces (a ribbon with the tier letter and its price, the offer or a stamped well, the Aspect chip).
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

  /* The band: the manual's blue duotone, its halftone screen, and the run's own identity on paper. */
  .band {
    position: relative;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    box-sizing: border-box;
    margin: calc(var(--gutter) * -1) calc(var(--gutter) * -1) 0;
    padding: 18px var(--gutter) 20px;
    overflow: hidden;
    background: linear-gradient(
      158deg,
      var(--mc-fill-ink) 0%,
      var(--mc-fill-cost) 46%,
      var(--mc-fill-cost) 68%,
      var(--mc-fill-ink) 100%
    );
  }
  /* The halftone screen the manual prints its art under: paper dots, at a screen's own low weight. */
  .band::after {
    content: "";
    position: absolute;
    inset: 0;
    background-image: radial-gradient(circle, var(--mc-fill-paper) 1px, transparent 1.4px);
    background-size: 6px 6px;
    opacity: 0.14;
    pointer-events: none;
  }
  .band-words {
    position: relative;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .kicker {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 2.4px;
    text-transform: uppercase;
    color: var(--mc-text-caution);
  }
  /* The manual's section ribbon: an amber plate with the name cut into it, and its own ink shadow. */
  .run-name {
    margin: 0;
    max-width: 100%;
    box-sizing: border-box;
    padding: 4px 16px 7px;
    border-radius: 3px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink);
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 27px;
    letter-spacing: 0.6px;
    line-height: 1.08;
    overflow-wrap: anywhere;
    box-shadow: 4px 4px 0 var(--mc-fill-ink);
  }
  .world {
    margin: 2px 0 0;
    padding: 3px 9px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.6px;
    text-transform: uppercase;
    color: var(--mc-text-paper);
    outline: 1px solid var(--mc-line-paper);
    outline-offset: -1px;
    opacity: 0.85;
  }
  .seal {
    position: relative;
    flex: none;
    width: 56px;
    height: 56px;
    color: var(--mc-text-paper);
    opacity: 0.9;
  }
  .seal-ring {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
  }
  .seal-ring.thin {
    stroke-width: 0.7;
    opacity: 0.75;
  }
  .seal-eagle {
    fill: currentColor;
  }

  .agents-heading,
  .shop-heading {
    margin: 6px 0 0;
    width: fit-content;
    padding: 2px 12px 4px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink);
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 15px;
    letter-spacing: 1px;
    line-height: 1.2;
    text-transform: uppercase;
    box-shadow: 3px 3px 0 var(--mc-fill-ink);
  }

  .agents {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    width: 100%;
    max-width: 1280px;
  }
  /* The read-only run log, below the plates: a secondary action, never one of the shop's primaries. */
  .more {
    display: flex;
    width: 100%;
    max-width: 1280px;
  }
  /* "Learn an Aspect" and "Research and Development": two Agents' rows, each with its offers and their price. */
  .learn,
  .research {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    max-width: 1280px;
  }
  .learn-intro,
  .research-intro {
    margin: 0;
    max-width: 760px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.75;
  }
  .learn-agents,
  .research-agents {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .learn-agent,
  .research-agent {
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-sizing: border-box;
    padding: 10px 12px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .learn-facts,
  .research-facts {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  .learn-agent-title,
  .research-agent-title {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .learn-agent-xp,
  .research-agent-xp {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 16px;
  }
  .learn-offers,
  .research-offers {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  /* "Trade": the same two giver rows as Learn, each holding what that Agent may give the other. */
  .trade {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    max-width: 1280px;
  }
  .trade-intro {
    margin: 0;
    max-width: 760px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.75;
  }
  .trade-agents {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  /* Block stacking, not a flex column: the header, the Asset list and the XP row take the card's full width in turn,
     so nothing inside can be shrunk side-by-side into a narrow column. */
  .trade-agent {
    min-width: 0;
    box-sizing: border-box;
    padding: 10px 12px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .trade-agent > * + * {
    margin-top: 8px;
  }
  .trade-assets-heading,
  .trade-xp-label {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.55;
  }
  .trade-assets {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .trade-asset-row {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
  }
  /* The name takes whatever the row leaves the fixed-width button: it grows and wraps at word boundaries, and its
     min-content is its longest word — never one letter per line. */
  .trade-asset-words {
    margin: 0;
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: baseline;
    gap: 6px;
    flex-wrap: wrap;
  }
  .trade-asset-label {
    font-weight: 800;
    font-size: var(--mc-small-12);
    overflow-wrap: break-word;
  }
  .trade-asset-meta {
    font-weight: 700;
    font-size: var(--mc-small-10);
    opacity: 0.6;
    white-space: nowrap;
  }
  .trade-asset-row mc-button {
    flex: none;
    width: 168px;
    height: 40px;
    --mc-button-size: 11px;
  }
  .trade-empty {
    margin: 0;
    font-weight: 700;
    font-size: 13px;
    opacity: 0.65;
  }
  .trade-xp {
    display: flex;
    align-items: flex-end;
    gap: 8px;
  }
  /* The field flexes to fill what the fixed-width button leaves, but never below a usable written amount. */
  .trade-xp-field {
    flex: 1 1 0;
    min-width: 150px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .trade-balance {
    margin: 0;
    font-weight: 700;
    font-size: var(--mc-small-10);
    opacity: 0.65;
  }
  .trade-xp-field mc-text-field {
    display: block;
    width: 100%;
  }
  .trade-xp-button {
    flex: none;
    width: 190px;
    height: 44px;
    --mc-button-size: 11px;
  }
  /* The swap between the rows: the blue accent action, with each Agent's learned Aspects named over it. */
  .trade-swap {
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-sizing: border-box;
    padding: 10px 12px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .trade-swap-line {
    margin: 0;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.4;
  }
  .trade-swap mc-button {
    margin-top: 4px;
    width: fit-content;
    min-width: 200px;
    height: 44px;
    --mc-button-size: 12px;
  }
  /* An Agent is a dossier plate, as the manual prints one: the facts on paper, the hero's art bleeding off the right.
     The plate is the way to that Agent's deck, so it is a press card with no frame padding of its own. */
  .agent {
    --press-card-pad: 0;
    --press-card-inner-height: 100%;
    cursor: pointer;
  }
  .agent-body {
    display: flex;
    align-items: stretch;
    min-height: 172px;
  }
  .portrait {
    position: relative;
    flex: none;
    width: 46%;
    min-height: 172px;
    background: var(--mc-fill-ink);
  }
  .portrait mc-picture-tile {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
  }
  .agent-badge {
    position: absolute;
    left: 10px;
    top: 10px;
    margin: 0;
    padding: 3px 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.3px;
    text-transform: uppercase;
  }
  .facts {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding: 14px 12px;
  }
  .hero {
    margin: 0;
    max-width: 100%;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 26px;
    letter-spacing: 0.4px;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .aspect {
    display: flex;
  }
  /* The Agent's resource strip (ticket 17): boxed counts at the facts column's foot, sized for a phone's half-plate. */
  .resources {
    --mc-stat-tile-min: 68px;
    display: block;
    width: 100%;
    margin-top: auto;
  }
  /* At tablet widths the plates stay halved, so the third tile wraps by the wider minimum instead of clipping. */
  @media (min-width: 721px) and (max-width: 1100px) {
    .resources {
      --mc-stat-tile-min: 84px;
    }
  }

  .settlement {
    display: flex;
    align-items: stretch;
    gap: 14px;
    max-width: 1280px;
    box-sizing: border-box;
    padding: 14px 16px;
    background: var(--mc-fill-parchment);
    outline: 3px solid var(--mc-fill-cost);
    outline-offset: -3px;
  }
  /* The Encounter's own art, beside the words: the banner names a mission, so it shows the mission. */
  .settlement-art {
    flex: none;
    width: 104px;
    min-height: 132px;
    background: var(--mc-fill-ink);
  }
  .settlement-art mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
  }
  .settlement-words {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  .settlement-heading {
    margin: 0 0 4px;
    width: fit-content;
    padding: 2px 12px 4px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink);
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 15px;
    letter-spacing: 1px;
    line-height: 1.2;
    text-transform: uppercase;
    box-shadow: 3px 3px 0 var(--mc-fill-ink);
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
    max-width: 1280px;
  }
  /* A space is four rows: its name and Aspect, the card itself tall, then who pays and the Buy. */
  .space {
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-sizing: border-box;
    padding: 0 0 12px;
    overflow: hidden;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .space-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 0 10px;
    min-height: 26px;
  }
  .space-name {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 20px;
    letter-spacing: 0.4px;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
  /* A space with no offer says its state in the page's own voice, where the card's name would be. */
  .space[data-state="unresolved"] .space-name,
  .space[data-state="sold"] .space-name,
  .space[data-state="empty"] .space-name,
  .space[data-state="unrestocked"] .space-name {
    font-family: var(--mc-font-body);
    font-weight: 700;
    font-size: 13px;
    letter-spacing: 0;
    line-height: 1.35;
    opacity: 0.75;
  }
  .space-art {
    flex: 1 1 auto;
    display: grid;
    place-items: center;
    min-height: 188px;
    padding: 0 10px;
  }
  .space-art mc-picture-tile {
    display: block;
    width: 136px;
    height: 190px;
  }
  /* A space with nothing to offer: the tier as a watermark on an empty well, and the rolled 6 as the die face. */
  .well {
    box-sizing: border-box;
    width: 136px;
    height: 190px;
    display: grid;
    place-items: center;
    background: var(--mc-fill-paper);
    outline: 1px dashed var(--mc-line-ink);
    outline-offset: -8px;
  }
  .well-mark {
    font-family: var(--mc-font-display);
    font-size: 92px;
    line-height: 1;
    color: var(--mc-line-ink);
    opacity: 0.16;
  }
  /* A space that rolled its 6: the die face, waiting for the Agent to name the Aspect. */
  .roll {
    font-family: var(--mc-font-display);
    font-size: 96px;
    line-height: 1;
    color: var(--mc-fill-cost);
    opacity: 0.45;
  }
  /* The tier's own ribbon, as the manual prints a Card Tier: the letter big, the word small, the price on ink. */
  .space-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 5px 10px 6px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink);
    box-shadow: inset 0 -2px 0 var(--mc-line-ink);
  }
  .tier {
    display: flex;
    align-items: baseline;
    gap: 5px;
    margin: 0;
  }
  .tier-letter {
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 25px;
    line-height: 1;
  }
  .tier-word {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }
  .cost {
    margin: 0;
    padding: 3px 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.8px;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .choose {
    flex: none;
    width: calc(100% - 20px);
    margin: 0 10px;
    height: 44px;
    --mc-button-size: 12px;
  }
  .buyer {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 0 10px;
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
    width: calc(100% - 20px);
    margin: 0 10px;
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
  :host([phone]) .band {
    align-items: flex-start;
    padding: 14px var(--gutter) 16px;
  }
  :host([phone]) .run-name {
    font-size: 19px;
    padding: 3px 12px 6px;
    box-shadow: 3px 3px 0 var(--mc-fill-ink);
  }
  :host([phone]) .kicker {
    letter-spacing: 1.8px;
  }
  :host([phone]) .seal {
    width: 44px;
    height: 44px;
  }
  :host([phone]) .agents,
  :host([phone]) .shop,
  :host([phone]) .learn-agents,
  :host([phone]) .research-agents,
  :host([phone]) .trade-agents {
    grid-template-columns: minmax(0, 1fr);
  }
  /* Phone Trade rows: narrower fixed buttons leave the name and the amount field the room they need. */
  :host([phone]) .trade-asset-row mc-button {
    width: 150px;
  }
  :host([phone]) .trade-xp-field {
    min-width: 110px;
  }
  :host([phone]) .trade-xp-button {
    width: 158px;
  }
  :host([phone]) .hero {
    font-size: 23px;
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
    .learn-agents,
    .research-agents,
    .trade-agents {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  /* A short window keeps the shop within reach: the band and the plates give back the height the art would take. */
  @media (max-height: 820px) {
    .band {
      padding: 11px var(--gutter) 13px;
    }
    .portrait {
      min-height: 142px;
    }
    .hero {
      font-size: 23px;
    }
  }
  @media (max-width: 380px) {
    .choice-aspects {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
