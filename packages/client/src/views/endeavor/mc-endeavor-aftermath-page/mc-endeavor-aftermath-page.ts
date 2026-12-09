import { McEndeavorAftermathPage } from "./McEndeavorAftermathPage.js";

if (!customElements.get("mc-endeavor-aftermath-page")) {
  customElements.define("mc-endeavor-aftermath-page", McEndeavorAftermathPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-aftermath-page": McEndeavorAftermathPage;
  }
}

export { McEndeavorAftermathPage };
