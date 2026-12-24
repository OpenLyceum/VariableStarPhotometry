/**
 * fieldPixel.ts
 *
 * Converts a continuous field position into the CCD pixel that covers it. Pixel
 * n is drawn from n to n + 1, so the covering pixel is the floor, not the
 * nearest integer.
 */
import { Vector2 } from "scenerystack/dot";
import VariableStarPhotometryConstants from "../../VariableStarPhotometryConstants.js";

const { WIDTH, HEIGHT } = VariableStarPhotometryConstants.FIELD;

/** The pixel (column, row) under `point`, clamped to the field. */
export function fieldPixelAt(point: Vector2): Vector2 {
  return new Vector2(
    Math.max(0, Math.min(WIDTH - 1, Math.floor(point.x))),
    Math.max(0, Math.min(HEIGHT - 1, Math.floor(point.y))),
  );
}
