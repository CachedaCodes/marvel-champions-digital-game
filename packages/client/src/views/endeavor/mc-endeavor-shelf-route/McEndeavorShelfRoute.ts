import { endeavorShelfVisits } from "../../../scenes/endeavor/shelf.js";
import { startEndeavorShelfScreen } from "../../../scenes/endeavor/shelf/screen.js";
import type { EndeavorShelfData } from "../../../scenes/endeavor/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Endeavor shelf route
 * The Endeavor shelf as a routed page: `mc-endeavor-shelf-page` on paper, run by `shelf/screen.ts` over the shared
 * campaign route (`McCampaignRoute`, which brings the scene visit, the draws, the focus stops, the card hover and the
 * page fade). `scenes/endeavor/shelf.ts` is only the scene identity. Nothing here knows about box campaigns: the base
 * is the routed-page machinery, and this screen's own state lives in its screen module.
 *
 * @element mc-endeavor-shelf-route
 */
export class McEndeavorShelfRoute extends McCampaignRoute<"mc-endeavor-shelf-page", EndeavorShelfData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-endeavor-shelf-page", EndeavorShelfData> = {
    sceneKey: SCENES.endeavorShelf,
    visits: endeavorShelfVisits,
    tag: "mc-endeavor-shelf-page",
    background: cssOf(surface.paper.hex),
    start: startEndeavorShelfScreen,
  };
}
