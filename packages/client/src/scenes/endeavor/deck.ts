/**
 * The Endeavor deck screen's scene identity. The screen is a routed Lit page
 * (`views/endeavor/mc-endeavor-deck-route`), drawing `mc-endeavor-deck-page` from the screen module
 * (`deck/screen.ts`); this scene only marks the screen as up. It is started with the run's id (`EndeavorDeckData`), the
 * way the run home is, so a deck is always read from its one store and never from a stale hand-off.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { EndeavorDeckData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run whose decks it shows. */
export const endeavorDeckVisits = new SceneVisitSlot<EndeavorDeckData>();

export class EndeavorDeckScene extends Phaser.Scene {
  constructor() {
    super(SCENES.endeavorDeck);
  }

  create(data?: EndeavorDeckData): void {
    // A start without hand-off data (a dev jump) has no run to show: the page says so rather than reading another's.
    endeavorDeckVisits.open(this, data ?? { runId: "" });
  }
}
