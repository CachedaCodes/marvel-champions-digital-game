/**
 * The H.E.R.O. document's scene identity. The screen is a routed Lit page (`views/endeavor/mc-endeavor-hero-route`),
 * drawing `mc-endeavor-hero-page` from the screen module (`hero/screen.ts`); this scene only marks the screen as up. It
 * is started with the run's id (`EndeavorHeroData`), like every other Endeavor screen.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { EndeavorHeroData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run whose document it shows. */
export const endeavorHeroVisits = new SceneVisitSlot<EndeavorHeroData>();

export class EndeavorHeroScene extends Phaser.Scene {
  constructor() {
    super(SCENES.endeavorHero);
  }

  create(data?: EndeavorHeroData): void {
    // A start without hand-off data (a dev jump) has no run to show: the page says so rather than reading another's.
    endeavorHeroVisits.open(this, data ?? { runId: "" });
  }
}
