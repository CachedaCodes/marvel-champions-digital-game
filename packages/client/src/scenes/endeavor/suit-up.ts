/**
 * Suit-Up's scene identity. The screen is a routed Lit page (`views/endeavor/mc-endeavor-suit-up-route`), drawing
 * `mc-endeavor-suit-up-page` from the screen module (`suit-up/screen.ts`); this scene only marks the screen as up, as
 * the campaign screens do.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { EndeavorSuitUpData } from "./routes.js";

/** The visit in progress: the scene the page leaves through. */
export const endeavorSuitUpVisits = new SceneVisitSlot<EndeavorSuitUpData>();

export class EndeavorSuitUpScene extends Phaser.Scene {
  constructor() {
    super(SCENES.endeavorSuitUp);
  }

  create(data: EndeavorSuitUpData = {}): void {
    endeavorSuitUpVisits.open(this, data);
  }
}
