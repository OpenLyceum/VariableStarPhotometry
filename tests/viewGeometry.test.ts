/**
 * viewGeometry.test.ts — pixel readouts, period guide lines and star-to-star
 * cursor order.
 */
import { Vector2 } from "scenerystack/dot";
import { describe, expect, it } from "vitest";
import { periodGuideEpochs } from "../src/analyzer/view/periodGuides.js";
import { adjacentStar, STARS_LEFT_TO_RIGHT } from "../src/analyzer/view/starNavigation.js";
import { fieldPixelAt } from "../src/common/model/fieldPixel.js";
import {
  APERTURE_PREVIEW_SCALE,
  APERTURE_PREVIEW_SIZE,
  previewCropOrigin,
  previewPixelAt,
} from "../src/photometry/view/aperturePreviewGeometry.js";

describe("pixel readouts", () => {
  it("names the pixel that covers the pointer, clamped to the field", () => {
    expect(fieldPixelAt(new Vector2(10.9, 20.5)).equals(new Vector2(10, 20))).toBe(true);
    expect(fieldPixelAt(new Vector2(-3, 1000)).equals(new Vector2(0, 289))).toBe(true);
  });

  it("agrees with the pixels drawn in the aperture preview", () => {
    for (const center of [new Vector2(308, 175), new Vector2(111.4, 54.7)]) {
      const origin = previewCropOrigin(center);
      expect(previewPixelAt(new Vector2(0, 0), center).equals(origin)).toBe(true);
      const nearEndOfPixel3 = 3.9 * APERTURE_PREVIEW_SCALE;
      expect(previewPixelAt(new Vector2(nearEndOfPixel3, nearEndOfPixel3), center).x).toBe(origin.x + 3);
      expect(previewPixelAt(new Vector2(APERTURE_PREVIEW_SIZE - 0.01, 0), center).x).toBe(origin.x + 89);
    }
  });
});

describe("periodGuideEpochs", () => {
  it("draws every multiple, however short the period", () => {
    const epochs = periodGuideEpochs(1, 22, 0.4524, 0);
    expect(epochs).toHaveLength(46);
    expect((epochs[1] as number) - (epochs[0] as number)).toBeCloseTo(0.4524, 10);
  });

  it("applies the offset and rejects a bad period", () => {
    expect(periodGuideEpochs(1, 22, 10, 3)).toEqual([3, 13]);
    expect(periodGuideEpochs(1, 22, 0, 0)).toEqual([]);
  });
});

describe("adjacentStar", () => {
  it("visits every star once in each direction and wraps", () => {
    for (const direction of [1, -1] as const) {
      const visited = new Set<string>();
      let pixel = new Vector2(190, 145);
      for (const _star of STARS_LEFT_TO_RIGHT) {
        const star = adjacentStar(pixel, direction);
        visited.add(`${star.x},${star.y}`);
        pixel = new Vector2(star.x, star.y);
      }
      expect(visited.size).toBe(STARS_LEFT_TO_RIGHT.length);
    }
  });
});
