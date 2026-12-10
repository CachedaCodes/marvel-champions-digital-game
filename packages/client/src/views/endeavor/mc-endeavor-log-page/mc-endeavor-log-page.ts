import { McEndeavorLogPage } from "./McEndeavorLogPage.js";

if (!customElements.get("mc-endeavor-log-page")) {
  customElements.define("mc-endeavor-log-page", McEndeavorLogPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-log-page": McEndeavorLogPage;
  }
}

export { McEndeavorLogPage };
