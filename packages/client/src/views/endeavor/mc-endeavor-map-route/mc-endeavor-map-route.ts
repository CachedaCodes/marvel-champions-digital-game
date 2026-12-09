import { McEndeavorMapRoute } from "./McEndeavorMapRoute.js";

if (!customElements.get("mc-endeavor-map-route")) {
  customElements.define("mc-endeavor-map-route", McEndeavorMapRoute);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-map-route": McEndeavorMapRoute;
  }
}

export { McEndeavorMapRoute };
