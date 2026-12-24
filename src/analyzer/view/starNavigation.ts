/**
 * starNavigation.ts
 *
 * Keyboard order of the catalogue stars, for jumping the field cursor from star
 * to star. The order gives no hint about which stars vary.
 */
import type { Vector2 } from "scenerystack/dot";
import { STARS, type StarDef } from "../../common/model/StarFieldData.js";

const byPosition = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x - b.x || a.y - b.y;

/** All stars from left to right, then top to bottom. */
export const STARS_LEFT_TO_RIGHT: readonly StarDef[] = [...STARS].sort(byPosition);

/** The first star after (1) or before (−1) `pixel` in that order, wrapping at the ends. */
export function adjacentStar(pixel: Vector2, direction: 1 | -1): StarDef {
  const found =
    direction === 1
      ? STARS_LEFT_TO_RIGHT.find((star) => byPosition(star, pixel) > 0)
      : STARS_LEFT_TO_RIGHT.findLast((star) => byPosition(star, pixel) < 0);
  return found ?? (STARS_LEFT_TO_RIGHT.at(direction === 1 ? 0 : -1) as StarDef);
}
