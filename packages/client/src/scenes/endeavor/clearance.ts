/**
 * The shared Clearance document's scene identity. The screen is a routed Lit page
 * (`views/endeavor/mc-endeavor-clearance-route`), drawing `mc-endeavor-clearance-page` from the screen module
 * (`clearance/screen.ts`); this scene only marks the screen as up. It is started with the run's id
 * (`EndeavorClearanceData`), like every other Endeavor screen.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { EndeavorClearanceData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run whose document it shows. */
export const endeavorClearanceVisits = new SceneVisitSlot<EndeavorClearanceData>();

export class EndeavorClearanceScene extends Phaser.Scene {
  constructor() {
    super(SCENES.endeavorClearance);
  }

  create(data?: EndeavorClearanceData): void {
    // A start without hand-off data (a dev jump) has no run to show: the page says so rather than reading another's.
    endeavorClearanceVisits.open(this, data ?? { runId: "" });
  }
}
