/**
 * The run log's scene identity. The screen is a routed Lit page (`views/endeavor/mc-endeavor-log-route`), drawing
 * `mc-endeavor-log-page` from the screen module (`log/screen.ts`); this scene only marks the screen as up. It is started
 * with the run's id (`EndeavorLogData`), like every other Endeavor screen, so the log is always read from its one store.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { EndeavorLogData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run whose log it shows. */
export const endeavorLogVisits = new SceneVisitSlot<EndeavorLogData>();

export class EndeavorLogScene extends Phaser.Scene {
  constructor() {
    super(SCENES.endeavorLog);
  }

  create(data?: EndeavorLogData): void {
    // A start without hand-off data (a dev jump) has no run to show: the page says so rather than reading another's.
    endeavorLogVisits.open(this, data ?? { runId: "" });
  }
}
