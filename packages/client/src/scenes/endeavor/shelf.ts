/**
 * The Endeavor shelf's scene identity. The screen is a routed Lit page (`views/endeavor/mc-endeavor-shelf-route`),
 * drawing `mc-endeavor-shelf-page` from the screen module (`shelf/screen.ts`); this scene draws nothing and runs no
 * update. It exists so the scene-keyed machinery that knows "the shelf is up" keeps working unchanged (`goToScreen`'s
 * fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list), exactly as the campaign's own
 * shelf does (`scenes/campaign/saga.ts`).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { EndeavorShelfData } from "./routes.js";

/** The visit in progress: the scene the page leaves through. */
export const endeavorShelfVisits = new SceneVisitSlot<EndeavorShelfData>();

export class EndeavorShelfScene extends Phaser.Scene {
  constructor() {
    super(SCENES.endeavorShelf);
  }

  create(data: EndeavorShelfData = {}): void {
    // Phaser reuses this scene: nothing from the last visit carries over. A cold load starts it with no data at all.
    endeavorShelfVisits.open(this, data);
  }
}
