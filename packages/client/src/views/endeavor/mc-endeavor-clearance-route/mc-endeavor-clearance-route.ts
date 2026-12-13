import { McEndeavorClearanceRoute } from "./McEndeavorClearanceRoute.js";

if (!customElements.get("mc-endeavor-clearance-route")) {
  customElements.define("mc-endeavor-clearance-route", McEndeavorClearanceRoute);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-clearance-route": McEndeavorClearanceRoute;
  }
}

export { McEndeavorClearanceRoute };
