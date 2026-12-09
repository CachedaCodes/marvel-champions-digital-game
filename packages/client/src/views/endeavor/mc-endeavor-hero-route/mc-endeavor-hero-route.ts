import { McEndeavorHeroRoute } from "./McEndeavorHeroRoute.js";

if (!customElements.get("mc-endeavor-hero-route")) {
  customElements.define("mc-endeavor-hero-route", McEndeavorHeroRoute);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-endeavor-hero-route": McEndeavorHeroRoute;
  }
}

export { McEndeavorHeroRoute };
