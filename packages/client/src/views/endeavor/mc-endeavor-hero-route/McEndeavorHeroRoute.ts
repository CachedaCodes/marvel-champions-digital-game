import { endeavorHeroVisits } from "../../../scenes/endeavor/hero.js";
import { startEndeavorHeroScreen } from "../../../scenes/endeavor/hero/screen.js";
import type { EndeavorHeroData } from "../../../scenes/endeavor/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { cssOf } from "../../../ui/theme.js";
import { surface } from "../../../tokens.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Endeavor H.E.R.O. document route
 * The document as a routed page: `mc-endeavor-hero-page` on paper, run by `hero/screen.ts` over the shared campaign
 * route. It is started with the run's id (`EndeavorHeroData`), like every other Endeavor screen.
 *
 * @element mc-endeavor-hero-route
 */
export class McEndeavorHeroRoute extends McCampaignRoute<"mc-endeavor-hero-page", EndeavorHeroData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-endeavor-hero-page", EndeavorHeroData> = {
    sceneKey: SCENES.endeavorHero,
    visits: endeavorHeroVisits,
    tag: "mc-endeavor-hero-page",
    background: cssOf(surface.paper.hex),
    start: startEndeavorHeroScreen,
  };
}
