import { Vector2 } from "scenerystack/dot";
import { describe, expect, it } from "vitest";
import { differentialMagnitude, measureAperture } from "../src/common/model/AperturePhotometry.ts";
import { STARS } from "../src/common/model/StarFieldData.ts";

describe("differentialMagnitude", () => {
  it("returns −2.5 log₁₀(f1/f2) for positive fluxes", () => {
    expect(differentialMagnitude(100, 100)).toBeCloseTo(0, 10);
    expect(differentialMagnitude(1000, 100)).toBeCloseTo(-2.5, 10);
    expect(differentialMagnitude(100, 1000)).toBeCloseTo(2.5, 10);
  });

  it("returns null when either flux is non-positive", () => {
    expect(differentialMagnitude(0, 100)).toBeNull();
    expect(differentialMagnitude(100, 0)).toBeNull();
    expect(differentialMagnitude(-1, 100)).toBeNull();
  });

  it("returns null when either flux is not finite", () => {
    expect(differentialMagnitude(Number.NaN, 100)).toBeNull();
    expect(differentialMagnitude(100, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("measureAperture", () => {
  it("returns positive net flux on a bright catalogue star at epoch 0", () => {
    const star = STARS[0];
    expect(star).toBeDefined();
    if (star === undefined) {
      return;
    }
    const result = measureAperture(0, new Vector2(star.x, star.y), 5, 8, 12);
    expect(result.disc.totalPixels).toBeGreaterThan(0);
    expect(result.sky.totalPixels).toBeGreaterThan(0);
    expect(result.netFlux).toBeGreaterThan(0);
  });

  it("yields lower net flux far from any star than on a star centre", () => {
    const star = STARS[0];
    expect(star).toBeDefined();
    if (star === undefined) {
      return;
    }
    const onStar = measureAperture(0, new Vector2(star.x, star.y), 5, 8, 12);
    const offStar = measureAperture(0, new Vector2(10, 10), 5, 8, 12);
    expect(onStar.netFlux).toBeGreaterThan(offStar.netFlux);
  });

  it("recovers the catalogue magnitude difference of two constant stars", () => {
    const bright = measureAperture(0, new Vector2(111, 54), 7, 10, 16); // magnitude 3.2
    const faint = measureAperture(0, new Vector2(29, 157), 7, 10, 16); // magnitude 4.23
    const difference = differentialMagnitude(bright.netFlux, faint.netFlux);
    expect(difference).not.toBeNull();
    expect(Math.abs((difference as number) - (3.2 - 4.23))).toBeLessThan(0.05);
  });

  it("counts whole pixels when a radius is a half-integer", () => {
    const { disc, sky } = measureAperture(0, new Vector2(100, 100), 1.5, 2.5, 3.5);
    expect(disc.totalPixels).toBe(9); // 3 × 3 block: the corners are √2 px away
    expect(sky.totalPixels).toBe(16); // squared distances 8, 9 and 10
    expect(Number.isFinite(disc.totalCounts + sky.totalCounts)).toBe(true);
  });
});
