/**
 * The artwork an Endeavor screen borrows from the game: a scenario's villain picture, for the Encounter a screen names, and
 * the game's own outcome scene for a lost Encounter.
 *
 * Both are deterministic (the first picture filed), so a redraw draws the same one and no screen ever advances a random
 * stream: the mode's rolls belong to the run (`@mc/endeavor`), never to a picture choice.
 */
import type { PictureSource } from "@mc/ui";
import type { Picture } from "../art/pictures.js";
import { ART_CATALOG, outcomeArtFor, villainArtFor } from "../art/scenario-art.js";

/** "The first one filed": a stable pick, never `Math.random`. */
const FIRST = (): number => 0;

const sourceOf = (picture: Picture | null): PictureSource | null =>
  picture === null ? null : { src: picture.url, cover: { x: 0.5, y: 0.5 } };

/** A scenario's own villain art (`art/scenarios/<id>/villain.*`), cropped to fill; null when the box has none filed. */
export function encounterArtOf(scenarioId: string): PictureSource | null {
  return sourceOf(villainArtFor(ART_CATALOG, scenarioId, FIRST));
}

/**
 * The game's outcome scene for a result: a box's own won/lost scene where it has one, the shared defeat otherwise (which
 * is the only shared one the game ships). Null when nothing is filed.
 */
export function outcomeArtOf(result: "win" | "loss", scenarioId = ""): PictureSource | null {
  return sourceOf(outcomeArtFor(ART_CATALOG, scenarioId, result, FIRST));
}
