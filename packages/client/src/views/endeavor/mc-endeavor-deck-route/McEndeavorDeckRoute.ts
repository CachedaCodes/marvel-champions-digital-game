import { endeavorDeckVisits } from "../../../scenes/endeavor/deck.js";
import { startEndeavorDeckScreen } from "../../../scenes/endeavor/deck/screen.js";
import type { EndeavorDeckData } from "../../../scenes/endeavor/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Endeavor deck route
 * One run's two decks as a routed page: `mc-endeavor-deck-page` on paper, run by `deck/screen.ts` over the shared campaign
 * route. It is started with the run's id (`EndeavorDeckData`), so the deck is read from the run's one store; the scene
 * (`scenes/endeavor/deck.ts`) is only its identity.
 *
 * @element mc-endeavor-deck-route
 */
export class McEndeavorDeckRoute extends McCampaignRoute<"mc-endeavor-deck-page", EndeavorDeckData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-endeavor-deck-page", EndeavorDeckData> = {
    sceneKey: SCENES.endeavorDeck,
    visits: endeavorDeckVisits,
    tag: "mc-endeavor-deck-page",
    background: cssOf(surface.paper.hex),
    start: startEndeavorDeckScreen,
  };
}
