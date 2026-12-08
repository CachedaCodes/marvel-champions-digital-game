import { McEndeavorDeckPage } from "./McEndeavorDeckPage.js";

if (!customElements.get("mc-endeavor-deck-page")) {
  customElements.define("mc-endeavor-deck-page", McEndeavorDeckPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-deck-page": McEndeavorDeckPage;
  }
}

export { McEndeavorDeckPage };
