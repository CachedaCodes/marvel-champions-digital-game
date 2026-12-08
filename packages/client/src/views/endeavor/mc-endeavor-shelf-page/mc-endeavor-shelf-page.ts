import { McEndeavorShelfPage } from "./McEndeavorShelfPage.js";

if (!customElements.get("mc-endeavor-shelf-page")) {
  customElements.define("mc-endeavor-shelf-page", McEndeavorShelfPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-shelf-page": McEndeavorShelfPage;
  }
}

export { McEndeavorShelfPage };
