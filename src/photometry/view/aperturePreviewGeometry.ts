/**
 * aperturePreviewGeometry.ts
 *
 * Shared by the zoomed aperture preview and its hover readout, so the readout
 * names exactly the pixel that is drawn under the pointer.
 */
import { roundSymmetric, Vector2 } from "scenerystack/dot";

export const APERTURE_PREVIEW_SIZE = 170;
export const APERTURE_PREVIEW_FIELD_SIZE = 90;
export const APERTURE_PREVIEW_SCALE = APERTURE_PREVIEW_SIZE / APERTURE_PREVIEW_FIELD_SIZE;

/** Field pixel drawn at the preview's top-left corner. */
export function previewCropOrigin(center: Vector2): Vector2 {
  const half = APERTURE_PREVIEW_FIELD_SIZE / 2;
  return new Vector2(roundSymmetric(center.x - half), roundSymmetric(center.y - half));
}

/** Field pixel drawn under a preview-local point (it may lie outside the field). */
export function previewPixelAt(local: Vector2, center: Vector2): Vector2 {
  const origin = previewCropOrigin(center);
  return new Vector2(
    Math.floor(local.x / APERTURE_PREVIEW_SCALE) + origin.x,
    Math.floor(local.y / APERTURE_PREVIEW_SCALE) + origin.y,
  );
}
