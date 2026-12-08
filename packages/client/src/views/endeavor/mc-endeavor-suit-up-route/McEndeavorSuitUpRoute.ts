import { endeavorSuitUpVisits } from "../../../scenes/endeavor/suit-up.js";
import { startEndeavorSuitUpScreen } from "../../../scenes/endeavor/suit-up/screen.js";
import type { EndeavorSuitUpData } from "../../../scenes/endeavor/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Suit-Up route
 * Suit-Up as a routed page: `mc-endeavor-suit-up-page` on paper, run by `suit-up/screen.ts` over the shared campaign
 * route. `scenes/endeavor/suit-up.ts` is only the scene identity.
 *
 * @element mc-endeavor-suit-up-route
 */
export class McEndeavorSuitUpRoute extends McCampaignRoute<"mc-endeavor-suit-up-page", EndeavorSuitUpData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-endeavor-suit-up-page", EndeavorSuitUpData> = {
    sceneKey: SCENES.endeavorSuitUp,
    visits: endeavorSuitUpVisits,
    tag: "mc-endeavor-suit-up-page",
    background: cssOf(surface.paper.hex),
    start: startEndeavorSuitUpScreen,
  };
}
