/**
 * The Reality map's scene identity. The screen is a routed Lit page (`views/endeavor/mc-endeavor-map-route`), drawing
 * `mc-endeavor-map-page` from the screen module (`map/screen.ts`); this scene only marks the screen as up. It is started
 * with the run's id (`EndeavorMapData`), like every other Endeavor screen.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { EndeavorMapData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run it shows. */
export const endeavorMapVisits = new SceneVisitSlot<EndeavorMapData>();

export class EndeavorMapScene extends Phaser.Scene {
  constructor() {
    super(SCENES.endeavorMap);
  }

  create(data?: EndeavorMapData): void {
    // A start without hand-off data (a dev jump) has no run to show: the page says so rather than reading another's.
    endeavorMapVisits.open(this, data ?? { runId: "" });
  }
}
