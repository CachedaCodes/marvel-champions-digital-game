import { endeavorClearanceVisits } from "../../../scenes/endeavor/clearance.js";
import { startEndeavorClearanceScreen } from "../../../scenes/endeavor/clearance/screen.js";
import type { EndeavorClearanceData } from "../../../scenes/endeavor/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { cssOf } from "../../../ui/theme.js";
import { surface } from "../../../tokens.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Endeavor Clearance levels route
 * The shared document as a routed page: `mc-endeavor-clearance-page` on paper, run by `clearance/screen.ts`
 * over the shared campaign route. It is started with the run's id (`EndeavorClearanceData`), like every other
 * Endeavor screen.
 *
 * @element mc-endeavor-clearance-route
 */
export class McEndeavorClearanceRoute extends McCampaignRoute<"mc-endeavor-clearance-page", EndeavorClearanceData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-endeavor-clearance-page", EndeavorClearanceData> = {
    sceneKey: SCENES.endeavorClearance,
    visits: endeavorClearanceVisits,
    tag: "mc-endeavor-clearance-page",
    background: cssOf(surface.paper.hex),
    start: startEndeavorClearanceScreen,
  };
}
