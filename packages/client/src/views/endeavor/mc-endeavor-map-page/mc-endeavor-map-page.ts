import { McEndeavorMapPage } from "./McEndeavorMapPage.js";

customElements.define("mc-endeavor-map-page", McEndeavorMapPage);

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-map-page": McEndeavorMapPage;
  }
}
