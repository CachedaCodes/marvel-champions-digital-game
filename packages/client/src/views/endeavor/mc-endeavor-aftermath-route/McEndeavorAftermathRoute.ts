import { endeavorAftermathVisits } from "../../../scenes/endeavor/aftermath.js";
import { startEndeavorAftermathScreen } from "../../../scenes/endeavor/aftermath/screen.js";
import type { EndeavorAftermathData } from "../../../scenes/endeavor/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { cssOf } from "../../../ui/theme.js";
import { surface } from "../../../tokens.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Endeavor Aftermath route
 * The Aftermath as a routed page: `mc-endeavor-aftermath-page` on paper, run by `aftermath/screen.ts` over the shared
 * campaign route. It is started with the run's id (`EndeavorAftermathData`), like every other Endeavor screen.
 *
 * @element mc-endeavor-aftermath-route
 */
export class McEndeavorAftermathRoute extends McCampaignRoute<"mc-endeavor-aftermath-page", EndeavorAftermathData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-endeavor-aftermath-page", EndeavorAftermathData> = {
    sceneKey: SCENES.endeavorAftermath,
    visits: endeavorAftermathVisits,
    tag: "mc-endeavor-aftermath-page",
    background: cssOf(surface.paper.hex),
    start: startEndeavorAftermathScreen,
  };
}
