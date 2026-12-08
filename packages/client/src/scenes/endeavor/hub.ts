/**
 * The Endeavor run home's scene identity. The screen is a routed Lit page (`views/endeavor/mc-endeavor-hub-route`),
 * drawing `mc-endeavor-hub-page` from the screen module (`hub/screen.ts`); this scene only marks the screen as up. It is
 * started with the run's id (`EndeavorHubData`), the way campaign screens are started with theirs.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { EndeavorHubData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run it shows. */
export const endeavorHubVisits = new SceneVisitSlot<EndeavorHubData>();

export class EndeavorHubScene extends Phaser.Scene {
  constructor() {
    super(SCENES.endeavorHub);
  }

  create(data?: EndeavorHubData): void {
    // A start without hand-off data (a dev jump) has no run to show: the page says so rather than reading another's.
    endeavorHubVisits.open(this, data ?? { runId: "" });
  }
}
