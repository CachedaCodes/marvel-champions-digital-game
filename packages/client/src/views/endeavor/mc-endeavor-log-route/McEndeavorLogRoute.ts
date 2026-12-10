import { endeavorLogVisits } from "../../../scenes/endeavor/log.js";
import { startEndeavorLogScreen } from "../../../scenes/endeavor/log/screen.js";
import type { EndeavorLogData } from "../../../scenes/endeavor/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Endeavor run log route
 * One run's log as a routed page: `mc-endeavor-log-page` on paper, run by `log/screen.ts` over the shared campaign route.
 * It is started with the run's id (`EndeavorLogData`), and it reads: nothing on this route writes.
 *
 * @element mc-endeavor-log-route
 */
export class McEndeavorLogRoute extends McCampaignRoute<"mc-endeavor-log-page", EndeavorLogData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-endeavor-log-page", EndeavorLogData> = {
    sceneKey: SCENES.endeavorLog,
    visits: endeavorLogVisits,
    tag: "mc-endeavor-log-page",
    background: cssOf(surface.paper.hex),
    start: startEndeavorLogScreen,
  };
}
