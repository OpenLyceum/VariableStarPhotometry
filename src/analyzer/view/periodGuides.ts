/**
 * periodGuides.ts
 *
 * Epochs of the vertical guide lines at whole multiples of the trial period.
 */

/** Every epoch offset + n·period inside [min, max]; none are skipped. */
export function periodGuideEpochs(min: number, max: number, period: number, offset: number): number[] {
  if (!(Number.isFinite(period) && period > 0)) {
    return [];
  }
  const epochs: number[] = [];
  const last = Math.floor((max - offset) / period);
  for (let multiple = Math.ceil((min - offset) / period); multiple <= last; multiple++) {
    epochs.push(offset + multiple * period);
  }
  return epochs;
}
