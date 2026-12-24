/**
 * BlinkComparatorModel.test.ts — list scrolling, the queue, blink timing and reset.
 */
import { describe, expect, it } from "vitest";
import { BlinkComparatorModel, VISIBLE_OBSERVATION_ROWS } from "../src/blink-comparator/model/BlinkComparatorModel.js";
import { OBSERVATIONS } from "../src/common/model/StarFieldData.js";

describe("observation list scrolling", () => {
  it("scrolls past the selected row, to the last observation and no further", () => {
    const model = new BlinkComparatorModel();
    model.scrollObservations(5);
    expect(model.firstVisibleObsIndexProperty.value).toBe(5);
    expect(model.selectedObsIndexProperty.value).toBe(0);
    model.scrollObservations(1000);
    expect(model.firstVisibleObsIndexProperty.value + VISIBLE_OBSERVATION_ROWS).toBe(OBSERVATIONS.length);
    model.scrollObservations(-1000);
    expect(model.firstVisibleObsIndexProperty.value).toBe(0);
  });

  it("brings a newly selected observation into view", () => {
    const model = new BlinkComparatorModel();
    model.selectedObsIndexProperty.value = 50;
    expect(model.firstVisibleObsIndexProperty.value).toBe(50 - VISIBLE_OBSERVATION_ROWS + 1);
    model.selectedObsIndexProperty.value = 45; // already visible
    expect(model.firstVisibleObsIndexProperty.value).toBe(50 - VISIBLE_OBSERVATION_ROWS + 1);
    model.selectedObsIndexProperty.value = 3;
    expect(model.firstVisibleObsIndexProperty.value).toBe(3);
  });
});

describe("blink queue", () => {
  it("adds without duplicates and keeps the position valid on removal", () => {
    const model = new BlinkComparatorModel();
    model.addSelectedToQueue(); // 0 is already queued
    expect([...model.blinkQueue]).toEqual([0, 36]);
    model.queuePositionProperty.value = 1;
    model.removeFromQueue(36);
    expect(model.queuePositionProperty.value).toBe(0);
    model.clearQueue();
    model.selectedObsIndexProperty.value = 9;
    expect(model.displayedObsIndexProperty.value).toBe(9);
  });

  it("advances once per interval while blinking, and not while stopped", () => {
    const model = new BlinkComparatorModel();
    model.blinkIntervalMsProperty.value = 500;
    model.step(0.4);
    expect(model.displayedObsIndexProperty.value).toBe(0);
    model.step(0.2);
    expect(model.displayedObsIndexProperty.value).toBe(36);
    model.isBlinkingProperty.value = false;
    model.step(5);
    expect(model.displayedObsIndexProperty.value).toBe(36);
  });

  it("restores the queue, selection and scroll position on reset", () => {
    const model = new BlinkComparatorModel();
    model.scrollObservations(20);
    model.selectedObsIndexProperty.value = 25;
    model.addSelectedToQueue();
    model.reset();
    expect([...model.blinkQueue]).toEqual([0, 36]);
    expect(model.selectedObsIndexProperty.value).toBe(0);
    expect(model.firstVisibleObsIndexProperty.value).toBe(0);
    model.scrollObservations(20); // scrolled, but the selection never changed
    model.reset();
    expect(model.firstVisibleObsIndexProperty.value).toBe(0);
  });
});
