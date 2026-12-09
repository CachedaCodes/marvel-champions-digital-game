import { endeavorMapVisits } from "../../../scenes/endeavor/map.js";
import { startEndeavorMapScreen } from "../../../scenes/endeavor/map/screen.js";
import type { EndeavorMapData } from "../../../scenes/endeavor/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { cssOf } from "../../../ui/theme.js";
import { surface } from "../../../tokens.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Endeavor Reality map route
 * The map as a routed page: `mc-endeavor-map-page` on paper, run by `map/screen.ts` over the shared campaign route. It is
 * started with the run's id (`EndeavorMapData`), like every other Endeavor screen.
 *
 * @element mc-endeavor-map-route
 */
export class McEndeavorMapRoute extends McCampaignRoute<"mc-endeavor-map-page", EndeavorMapData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-endeavor-map-page", EndeavorMapData> = {
    sceneKey: SCENES.endeavorMap,
    visits: endeavorMapVisits,
    tag: "mc-endeavor-map-page",
    background: cssOf(surface.paper.hex),
    start: startEndeavorMapScreen,
  };
}
