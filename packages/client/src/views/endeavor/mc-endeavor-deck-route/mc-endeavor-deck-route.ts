import { McEndeavorDeckRoute } from "./McEndeavorDeckRoute.js";

if (!customElements.get("mc-endeavor-deck-route")) {
  customElements.define("mc-endeavor-deck-route", McEndeavorDeckRoute);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-deck-route": McEndeavorDeckRoute;
  }
}

export { McEndeavorDeckRoute };
