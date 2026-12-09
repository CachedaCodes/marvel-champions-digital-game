import { McEndeavorHeroPage } from "./McEndeavorHeroPage.js";

if (!customElements.get("mc-endeavor-hero-page")) {
  customElements.define("mc-endeavor-hero-page", McEndeavorHeroPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-hero-page": McEndeavorHeroPage;
  }
}

export { McEndeavorHeroPage };
