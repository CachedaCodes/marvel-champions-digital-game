import { McEndeavorHubPage } from "./McEndeavorHubPage.js";

if (!customElements.get("mc-endeavor-hub-page")) {
  customElements.define("mc-endeavor-hub-page", McEndeavorHubPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-hub-page": McEndeavorHubPage;
  }
}

export { McEndeavorHubPage };
