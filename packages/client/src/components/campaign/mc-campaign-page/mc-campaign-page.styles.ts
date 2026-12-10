import { css } from "lit";

export const McCampaignPageStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    /* Paper carries the room's halftone screen: every campaign screen sits on the same sheet. */
    background-color: var(--mc-fill-paper);
    background-image: radial-gradient(
      circle,
      color-mix(in srgb, var(--mc-line-ink) 11%, transparent) 1px,
      transparent 1.4px
    );
    background-size: 6px 6px;
    container-type: inline-size;
  }
  .art {
    position: absolute;
    inset: 0;
    opacity: var(--campaign-art-opacity, 0.12);
    pointer-events: none;
  }
  mc-top-bar {
    position: relative;
    flex: none;
    min-height: var(--bar-height, 60px);
  }
  mc-top-bar[compact] {
    --mc-top-bar-back-min: 44px;
  }
  .content {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .actions {
    position: relative;
    flex: none;
  }
  .actions:empty {
    display: none;
  }
`;
