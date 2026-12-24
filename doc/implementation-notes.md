# Implementation Notes - Variable Star Photometry

Developer-facing notes on the architecture. Educator-facing workflow and physics are in
[model.md](./model.md).

## Architecture Overview

Four independent screens; no `VSPSimulationContext` or cross-screen state.

```
src/main.ts                          Sim, 4 screens, VariableStarPhotometryPreferencesModel
src/init.ts                          locales en/es/fr, colorProfiles, no sound
src/VariableStarPhotometryConstants.ts                  FIELD, APERTURE, TIME, LAYOUT, FONT_SIZE, PDM, ANALYZER
src/VariableStarPhotometryColors.ts, VariableStarPhotometryNamespace.ts, brand/splash/assert

src/common/model/
  StarFieldData.ts                   26 stars, 113 obs, pulsating/eclipsing presets
  LightCurveLibrary.ts               getPulsatingMagnitude, getEclipsingMagnitude
  CCDField.ts                        singleton render + getPhotometry + cache
  AperturePhotometry.ts              measureAperture, differentialMagnitude
  fieldPixel.ts                      field position → covering CCD pixel (floor)
  PDMCalculator.ts                   NAAP interleaved PDM (PDM_NB=5, PDM_NC=2, PDM_M=10)

src/common/view/
  StarFieldNode.ts                   CanvasNode + offscreen buffer
  PixelReadoutNode.ts                boxed pixel readout beside the pointer
  ApertureNode.ts                    DragListener + KeyboardDragListener + identity MVT
  FieldGridNode.ts                   optional grid overlay
  VariableStarPhotometryKeyboardHelpContent.ts

src/{registration,blink-comparator,photometry,analyzer}/
  model/*Model.ts
  view/*ScreenView.ts, *ScreenSummaryContent.ts
  *Screen.ts

src/preferences/
  VariableStarPhotometryPreferencesModel.ts             showGrid, invertImages
  VariableStarPhotometryPreferencesNode.ts
  variableStarPhotometryQueryParameters.ts              showGrid, invertImages, blinkIntervalMs, showCrosshair,
                                     apertureDiameter, trialPeriod, lightCurveMode
```

Data flows Model → View via AXON `Property` / `DerivedProperty` / `Multilink`.

## Key design decisions

1. **Identity `ModelViewTransform2`** — `ModelViewTransform2.createIdentity()` in `PhotometryScreenView`,
   `AnalyzerStarSelectionNode`, and `ApertureNode`; model coords are pixel space. Blink view uses
   `FIELD_SCALE = 1.25` on the view container only.
2. **CCDField singleton** — caches `ImageData` per `(obsIndex, invert)` and `buildFieldData` for photometry
   loops. Photometry uses **raw counts**, not gamma-mapped display pixels.
3. **Airy disc PSF + chunked noise shuffle** — not Gaussian PSF or per-render random noise.
4. **Blink via `step(dt)`** — accumulates time; may advance multiple frames after long pauses; requires
   queue length ≥ 2.
5. **PDM synchronous on main thread** — ~113 × 2500 evaluations on the full range (about 10 ms); acceptable cost.
6. **Registration preference sync** — bidirectional links on invert/grid with `VariableStarPhotometryPreferencesModel`.
7. **Query params seed screen models** — preferences hold grid/invert only; other params initialize models
   at construction.

## Screen models

### RegistrationModel(preferences)

Fixed `obsIndex1/2/3`; offsets ±100; `nudgeOnTopField(dx, dy)`; preference sync for invert/grid.

### BlinkComparatorModel

Queue ops: `addSelectedToQueue`, `removeFromQueue`, `clearQueue`. `displayedObsIndexProperty` derived
from queue vs selection.

### PhotometryModel

Slider-backed aperture geometry; `epochIndexProperty`; two `Vector2Property` centres.

### AnalyzerModel

`selectStarAt`, `clearSelections`, zoom/undo methods, `getPhase`. `FULL_PDM_RANGE = [0.2, 10]`.
`measurementsProperty` derived from both star positions; filters null Δm.

## Analyzer view composition

`AnalyzerScreenView` composes four screen-lifetime components:

- `AnalyzerStarSelectionNode` owns the CCD field, selection markers, the
  pointer/keyboard field cursor (star order in `starNavigation.ts`),
  legend, and clear/crosshair controls. Fixed field bounds prevent marker and
  crosshair movement from shifting the selection surface.
- `AnalyzerObservationsNode` owns the light-curve scatter plot, adaptive axes,
  period guides, and time/phase/offset controls.
- `AnalyzerDifferenceToolNode` owns the magnitude-difference overlay and its
  pointer/keyboard bar dragging (`RichDragListener` constrained to `"upDown"`,
  with `Shift` for slower steps — documented in `VariableStarPhotometryKeyboardHelpContent`
  via a dedicated Difference Tool section); the observations component refreshes
  it after axis changes.
- `AnalyzerPeriodSearchNode` owns the PDM curve, period marker, pointer selection,
  rubber-band zoom, best-period readout, and zoom controls. Plot dragging is
  pointer-only because keyboard period selection and zoom are owned by the
  trial-period `NumberControl` and zoom controls.

An `HBox` aligns the field and observations at the top; a `VBox` places PDM below
both and relayouts when strings or readouts resize. The best-period readout groups
with the PDM heading, and the selection hint wraps at the CCD field width.
`ANALYZER` in the root constants file owns chart sizes and section spacing.
Each section defines its own `pdomOrder`, including both difference-tool bars;
Reset All remains last. Reset All resets scientific state in the model and the
field cursor, crosshair toggle and difference tool in their owning components.

## Shared UI wiring

- `VariableStarPhotometryPreferencesModel` and `VariableStarPhotometryPreferencesNode` own the
  sim-wide grid and image-inversion preferences; the four NAAP screens share `src/common/` utilities
  without a shared root state model.
- `ApertureNode` binds disc and sky-annulus radii directly to model `NumberProperty` sliders.

## Disposal

Screen-lifetime architecture. The analyzer components use `isDisposable: false`,
matching their owning `ScreenView`; model/preference subscriptions and view-only
Properties remain alive for that screen. The period-guide lines
share one `Path`. In `BlinkComparatorScreenView`, both lists create their rows
(`EpochRowNode`) once and update them in place, so scrolling and blinking never
drop keyboard focus.

## Testing

Unit suites (`npm test`):

| File | Covers |
|---|---|
| `tests/AperturePhotometry.test.ts` | Net flux and differential magnitude |
| `tests/PDMCalculator.test.ts` | NAAP interleaved `θ` scan (`5 × 2` bins) and best period |
| `tests/AnalyzerModel.test.ts` | Star selection, best period of all five variables, zoom history |
| `tests/BlinkComparatorModel.test.ts` | List scrolling, queue, blink timing, reset |
| `tests/viewGeometry.test.ts` | Pixel readouts, period guide lines, star-to-star cursor order |
| `tests/PhotometryModel.test.ts` | Aperture geometry, epoch selection and reset |
| `tests/RegistrationModel.test.ts` | Fixed epochs, pointing-error offsets, nudging and preference sync |
| `tests/chartRescale.test.ts` | Adaptive Analyzer chart axis rescaling |
| `tests/memory-leak.test.ts` | Dispose regression, including `BlinkComparatorScreenView` row updates |

## Known gaps

- Full screen integration tests and pixel-by-pixel `CCDField` render parity checks against Flash.
