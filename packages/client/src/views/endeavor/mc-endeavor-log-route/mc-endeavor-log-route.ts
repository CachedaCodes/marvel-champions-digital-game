import { McEndeavorLogRoute } from "./McEndeavorLogRoute.js";

if (!customElements.get("mc-endeavor-log-route")) {
  customElements.define("mc-endeavor-log-route", McEndeavorLogRoute);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-log-route": McEndeavorLogRoute;
  }
}

export { McEndeavorLogRoute };
