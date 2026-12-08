import { endeavorHubVisits } from "../../../scenes/endeavor/hub.js";
import { startEndeavorHubScreen } from "../../../scenes/endeavor/hub/screen.js";
import type { EndeavorHubData } from "../../../scenes/endeavor/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Endeavor run home route
 * The run home as a routed page: `mc-endeavor-hub-page` on paper, run by `hub/screen.ts` over the shared campaign
 * route. It is started with the run's id (`EndeavorHubData`), the way a campaign screen is started with its run's.
 * `scenes/endeavor/hub.ts` is only the scene identity. Ticket 3 grows the page into the Helicarrier without moving the
 * route.
 *
 * @element mc-endeavor-hub-route
 */
export class McEndeavorHubRoute extends McCampaignRoute<"mc-endeavor-hub-page", EndeavorHubData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-endeavor-hub-page", EndeavorHubData> = {
    sceneKey: SCENES.endeavorHub,
    visits: endeavorHubVisits,
    tag: "mc-endeavor-hub-page",
    background: cssOf(surface.paper.hex),
    start: startEndeavorHubScreen,
  };
}
