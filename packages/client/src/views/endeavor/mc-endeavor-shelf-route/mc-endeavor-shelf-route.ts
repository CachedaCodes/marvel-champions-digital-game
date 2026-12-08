import { McEndeavorShelfRoute } from "./McEndeavorShelfRoute.js";

if (!customElements.get("mc-endeavor-shelf-route")) {
  customElements.define("mc-endeavor-shelf-route", McEndeavorShelfRoute);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-shelf-route": McEndeavorShelfRoute;
  }
}

export { McEndeavorShelfRoute };
