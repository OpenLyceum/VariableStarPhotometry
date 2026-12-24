/**
 * AnalyzerModel.test.ts — star selection, the period search for every variable
 * star, and the zoom history.
 */
import { Vector2 } from "scenerystack/dot";
import { describe, expect, it } from "vitest";
import { AnalyzerModel } from "../src/analyzer/model/AnalyzerModel.js";
import { bestPeriod } from "../src/common/model/PDMCalculator.js";
import { OBSERVATIONS } from "../src/common/model/StarFieldData.js";

const COMPARISON = new Vector2(111, 54);

const createModelFor = (x: number, y: number): AnalyzerModel => {
  const model = new AnalyzerModel();
  model.selectStarAt(new Vector2(x, y));
  model.selectStarAt(COMPARISON);
  return model;
};

describe("AnalyzerModel period search on the full range", () => {
  // PZ Aql covers only two cycles, so its best period differs from the true one.
  const variables = [
    { name: "MT Tel", x: 64, y: 113, period: 0.3169, tolerance: 0.001 },
    { name: "RR Leo", x: 131, y: 201, period: 0.4524, tolerance: 0.001 },
    { name: "TW Cas", x: 331, y: 22, period: 1.425, tolerance: 0.01 },
    { name: "delta Cep", x: 308, y: 175, period: 5.3663, tolerance: 0.05 },
    { name: "PZ Aql", x: 124, y: 259, period: 8.7513, tolerance: 0.3 },
  ];

  for (const { name, x, y, period, tolerance } of variables) {
    it(`finds the period of ${name}`, () => {
      const model = createModelFor(x, y);
      expect(model.measurementsProperty.value).toHaveLength(OBSERVATIONS.length);
      const best = bestPeriod(model.pdmScanResultsProperty.value);
      expect(Math.abs((best as number) - period)).toBeLessThan(tolerance);
    });
  }
});

describe("AnalyzerModel selection", () => {
  it("chooses the variable, then the comparison, then starts over", () => {
    const model = new AnalyzerModel();
    const first = new Vector2(308, 175);
    model.selectStarAt(first);
    expect(model.variableStarPositionProperty.value).toBe(first);
    expect(model.measurementsProperty.value).toHaveLength(0);
    model.selectStarAt(COMPARISON);
    expect(model.comparisonStarPositionProperty.value).toBe(COMPARISON);
    const third = new Vector2(64, 113);
    model.selectStarAt(third);
    expect(model.variableStarPositionProperty.value).toBe(third);
    expect(model.comparisonStarPositionProperty.value).toBeNull();
  });

  it("clears the light curve and scan", () => {
    const model = createModelFor(308, 175);
    model.clearSelections();
    expect(model.measurementsProperty.value).toHaveLength(0);
    expect(model.pdmScanResultsProperty.value).toHaveLength(0);
  });
});

describe("AnalyzerModel zoom", () => {
  it("zooms, undoes and resets", () => {
    const model = new AnalyzerModel();
    const full = model.pdmZoomRangeProperty.value;
    model.trialPeriodProperty.value = 5;
    model.zoomInAroundPeriod();
    const zoomed = model.pdmZoomRangeProperty.value;
    expect(zoomed.getLength()).toBeCloseTo(full.getLength() / 2, 10);
    model.zoomToPeriodRange(6, 4);
    expect(model.pdmZoomRangeProperty.value.min).toBe(4);
    model.undoLastZoom();
    expect(model.pdmZoomRangeProperty.value.equals(zoomed)).toBe(true);
    model.reset();
    expect(model.pdmZoomRangeProperty.value.equals(full)).toBe(true);
    model.undoLastZoom(); // the history is empty after a reset
    expect(model.pdmZoomRangeProperty.value.equals(full)).toBe(true);
  });
});
