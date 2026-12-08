import { css } from "lit";

/**
 * The three Endeavor pages share the campaign frame's own measurements (an ink bar over the page, an action bar under
 * it). `phone` is set from the page model: the game's width after couch scaling, which a media query on the browser
 * window would not see.
 */
export const EndeavorResponsive = css`
  :host {
    --gutter: 24px;
    --bar-height: 60px;
    --action-height: 88px;
  }
  :host([phone]) {
    --gutter: 16px;
    --bar-height: 52px;
    --action-height: 80px;
  }
`;
