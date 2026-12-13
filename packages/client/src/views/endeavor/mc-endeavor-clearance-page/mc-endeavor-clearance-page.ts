import { McEndeavorClearancePage } from "./McEndeavorClearancePage.js";

if (!customElements.get("mc-endeavor-clearance-page")) {
  customElements.define("mc-endeavor-clearance-page", McEndeavorClearancePage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-clearance-page": McEndeavorClearancePage;
  }
}

export { McEndeavorClearancePage };
