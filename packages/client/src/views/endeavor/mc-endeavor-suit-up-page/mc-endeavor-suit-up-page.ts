import { McEndeavorSuitUpPage } from "./McEndeavorSuitUpPage.js";

if (!customElements.get("mc-endeavor-suit-up-page")) {
  customElements.define("mc-endeavor-suit-up-page", McEndeavorSuitUpPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-suit-up-page": McEndeavorSuitUpPage;
  }
}

export { McEndeavorSuitUpPage };
