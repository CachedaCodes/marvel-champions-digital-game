import { McEndeavorHubRoute } from "./McEndeavorHubRoute.js";

if (!customElements.get("mc-endeavor-hub-route")) {
  customElements.define("mc-endeavor-hub-route", McEndeavorHubRoute);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-hub-route": McEndeavorHubRoute;
  }
}

export { McEndeavorHubRoute };
