/**
 * The Aftermath's scene identity. The screen is a routed Lit page (`views/endeavor/mc-endeavor-aftermath-route`), drawing
 * `mc-endeavor-aftermath-page` from the screen module (`aftermath/screen.ts`); this scene only marks the screen as up. It
 * is started with the run's id (`EndeavorAftermathData`), like every other Endeavor screen.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { EndeavorAftermathData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run whose draft it resolves. */
export const endeavorAftermathVisits = new SceneVisitSlot<EndeavorAftermathData>();

export class EndeavorAftermathScene extends Phaser.Scene {
  constructor() {
    super(SCENES.endeavorAftermath);
  }

  create(data?: EndeavorAftermathData): void {
    // A start without hand-off data (a dev jump) has no run to show: the page says so rather than reading another's.
    endeavorAftermathVisits.open(this, data ?? { runId: "" });
  }
}
