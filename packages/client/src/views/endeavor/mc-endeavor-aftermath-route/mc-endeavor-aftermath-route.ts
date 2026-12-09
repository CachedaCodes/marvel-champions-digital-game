import { McEndeavorAftermathRoute } from "./McEndeavorAftermathRoute.js";

if (!customElements.get("mc-endeavor-aftermath-route")) {
  customElements.define("mc-endeavor-aftermath-route", McEndeavorAftermathRoute);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-aftermath-route": McEndeavorAftermathRoute;
  }
}

export { McEndeavorAftermathRoute };
