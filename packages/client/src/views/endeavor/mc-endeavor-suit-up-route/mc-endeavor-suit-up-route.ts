import { McEndeavorSuitUpRoute } from "./McEndeavorSuitUpRoute.js";

if (!customElements.get("mc-endeavor-suit-up-route")) {
  customElements.define("mc-endeavor-suit-up-route", McEndeavorSuitUpRoute);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-suit-up-route": McEndeavorSuitUpRoute;
  }
}

export { McEndeavorSuitUpRoute };
