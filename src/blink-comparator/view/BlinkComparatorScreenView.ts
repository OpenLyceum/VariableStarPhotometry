/**
 * BlinkComparatorScreenView.ts
 *
 * View for the Blink Comparator screen.
 *
 * Layout
 * ┌────────────────────────────────┬────────────────────────────┐
 * │  Blink Comparator              │  Blinking Queue Controls   │
 * │  ┌──────────────────────────┐  │  observations list: queue  │
 * │  │ star field + crosshairs  │  │  [epoch table] → [queue]   │
 * │  └──────────────────────────┘  │        add/remove          │
 * │  epoch of field above: N.NNNN  │      <  blink  >   rate    │
 * └────────────────────────────────┴────────────────────────────┘
 *                                                    [Reset All]
 */
import { DerivedProperty, Multilink, PatternStringProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { Bounds2, toFixed } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import type { SceneryEvent } from "scenerystack/scenery";
import { Circle, HBox, KeyboardListener, Line, Node, Rectangle, Text, VBox } from "scenerystack/scenery";
import { PhetFont, ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { Checkbox, HSlider, Panel, RectangularPushButton, TextPushButton } from "scenerystack/sun";
import { Tandem } from "scenerystack/tandem";
import { Utterance } from "scenerystack/utterance-queue";
import { fieldPixelAt } from "../../common/model/fieldPixel.js";
import { OBSERVATIONS } from "../../common/model/StarFieldData.js";
import {
  FLAT_RECTANGULAR_BUTTON_OPTIONS,
  FLAT_RESET_ALL_BUTTON_OPTIONS,
} from "../../common/VariableStarPhotometryButtonOptions.js";
import { FieldGridNode } from "../../common/view/FieldGridNode.js";
import { PixelReadoutNode } from "../../common/view/PixelReadoutNode.js";
import { StarFieldNode } from "../../common/view/StarFieldNode.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { VariableStarPhotometryPreferencesModel } from "../../preferences/VariableStarPhotometryPreferencesModel.js";
import VariableStarPhotometryColors from "../../VariableStarPhotometryColors.js";
import VariableStarPhotometryConstants from "../../VariableStarPhotometryConstants.js";
import {
  BLINK_INTERVAL_RANGE,
  type BlinkComparatorModel,
  VISIBLE_OBSERVATION_ROWS,
} from "../model/BlinkComparatorModel.js";
import { EPOCH_ROW_HEIGHT, EPOCH_ROW_WIDTH, EpochRowNode } from "./EpochRowNode.js";

const FIELD_W = VariableStarPhotometryConstants.FIELD.WIDTH;
const FIELD_H = VariableStarPhotometryConstants.FIELD.HEIGHT;
const FIELD_SCALE = 1.25;
const QUEUE_LIST_VISIBLE_ROWS = 10;

/** Widest text that keeps both panels inside the layout in every locale (px). */
const READOUT_MAX_WIDTH = 270;
const CHECKBOX_LABEL_MAX_WIDTH = 170;
const BUTTON_LABEL_MAX_WIDTH = 140;
const PANEL_TITLE_MAX_WIDTH = 440;
const RATE_LABEL_MAX_WIDTH = 90;

/** Hold a scroll button to keep scrolling through the 113 observations. */
const SCROLL_ON_HOLD_OPTIONS = { fireOnHold: true, fireOnHoldDelay: 400, fireOnHoldInterval: 60 } as const;

const LABEL_FONT = new PhetFont(VariableStarPhotometryConstants.FONT_SIZE.LABEL);
const HEADER_FONT = new PhetFont({ size: VariableStarPhotometryConstants.FONT_SIZE.HEADER, weight: "bold" });
const SMALL_FONT = new PhetFont(VariableStarPhotometryConstants.FONT_SIZE.SMALL);

function makeTableHeader(width: number, epochLabelProperty: TReadOnlyProperty<string>): Node {
  return new Node({
    children: [
      new Rectangle(0, 0, width, EPOCH_ROW_HEIGHT, {
        fill: VariableStarPhotometryColors.tableHeaderFillProperty,
        stroke: VariableStarPhotometryColors.controlPanelStrokeProperty,
        lineWidth: 1,
      }),
      new Text(epochLabelProperty, {
        font: LABEL_FONT,
        maxWidth: width - 16,
        left: 8,
        centerY: EPOCH_ROW_HEIGHT / 2,
      }),
    ],
  });
}

export type BlinkComparatorScreenViewOptions = ScreenViewOptions;

export class BlinkComparatorScreenView extends ScreenView {
  private readonly model: BlinkComparatorModel;

  public constructor(
    model: BlinkComparatorModel,
    preferences: VariableStarPhotometryPreferencesModel,
    providedOptions?: BlinkComparatorScreenViewOptions,
  ) {
    const options = optionize<BlinkComparatorScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      {},
      providedOptions,
    );
    super(options);

    this.model = model;

    const tandem = options?.tandem instanceof Tandem ? options.tandem : Tandem.OPT_OUT;
    const strings = StringManager.getInstance().getBlinkViewStrings();
    const unitStrings = StringManager.getInstance().getUnitStrings();
    const a11y = StringManager.getInstance().getBlinkComparatorA11yStrings();
    const a11yControls = a11y.controls;

    const blinkStateUtterance = new Utterance();
    const queueUtterance = new Utterance();
    const blinkStateListener = (isBlinking: boolean): void => {
      blinkStateUtterance.alert = isBlinking
        ? a11y.responses.blinkingStartedStringProperty
        : a11y.responses.blinkingStoppedStringProperty;
      this.addAccessibleContextResponse(blinkStateUtterance);
    };
    const queueLengthListener = (count: number): void => {
      queueUtterance.alert = StringUtils.fillIn(a11y.responses.queueUpdatedPatternStringProperty.value, { count });
      this.addAccessibleContextResponse(queueUtterance);
    };
    model.isBlinkingProperty.lazyLink(blinkStateListener);
    model.blinkQueue.lengthProperty.lazyLink(queueLengthListener);
    this.disposeEmitter.addListener(() => {
      model.isBlinkingProperty.unlink(blinkStateListener);
      model.blinkQueue.lengthProperty.unlink(queueLengthListener);
    });

    // -----------------------------------------------------------------------
    // Star field + crosshair overlay
    // -----------------------------------------------------------------------
    const starField = new StarFieldNode(model.displayedObsIndexProperty.value, preferences.invertImagesProperty.value);
    Multilink.multilink([model.displayedObsIndexProperty, preferences.invertImagesProperty], (index, invert) =>
      starField.setObservation(index, invert),
    );

    const fieldClip = new Node({
      clipArea: Shape.rectangle(0, 0, FIELD_W, FIELD_H),
      children: [starField],
    });

    const grid = new FieldGridNode(FIELD_W, FIELD_H, preferences.showGridProperty);

    const frame = new Rectangle(0, 0, FIELD_W, FIELD_H, {
      stroke: VariableStarPhotometryColors.controlPanelStrokeProperty,
      lineWidth: 1,
    });

    const crosshairH = new Line(0, 0, FIELD_W, 0, {
      stroke: VariableStarPhotometryColors.crosshairColorProperty,
      lineWidth: 1,
    });
    const crosshairV = new Line(0, 0, 0, FIELD_H, {
      stroke: VariableStarPhotometryColors.crosshairColorProperty,
      lineWidth: 1,
    });
    const crosshair = new Node({ children: [crosshairH, crosshairV], pickable: false, visible: false });

    // Coordinate readout near the crosshair (matching Flash's xField/yField).
    const crosshairCoords = new PixelReadoutNode(
      VariableStarPhotometryColors.crosshairColorProperty,
      VariableStarPhotometryColors.crosshairColorProperty,
    );

    // Transparent hit target on top of the field that reports mouse position.
    const hitArea = new Rectangle(0, 0, FIELD_W, FIELD_H, { fill: "transparent" });

    let pointerInside = false;
    const updateCrosshairVisible = () => {
      const visible = model.showCrosshairProperty.value && pointerInside;
      crosshair.visible = visible;
      crosshairCoords.visible = visible;
    };
    model.showCrosshairProperty.link(updateCrosshairVisible);

    hitArea.addInputListener({
      enter: () => {
        pointerInside = true;
        updateCrosshairVisible();
      },
      exit: () => {
        pointerInside = false;
        updateCrosshairVisible();
      },
      move: (event: SceneryEvent) => {
        const point = hitArea.globalToLocalPoint(event.pointer.point);
        crosshairH.y = point.y;
        crosshairV.x = point.x;

        const pixel = fieldPixelAt(point);
        crosshairCoords.setReadout(`${pixel.x}, ${pixel.y}`);
        crosshairCoords.placeBeside(point.x, point.y, FIELD_W, FIELD_H);
      },
    });

    // Fixed bounds, so the crosshair and its readout never shift the layout.
    const fieldContainer = new Node({
      localBounds: new Bounds2(0, 0, FIELD_W, FIELD_H),
      children: [fieldClip, grid, frame, crosshair, crosshairCoords, hitArea],
    });

    fieldContainer.scale(FIELD_SCALE);

    // Epoch readout below the field, matching the Flash reference. The displayed
    // epoch value (numeric, localized "days") is folded into the readout pattern.
    const displayedEpochDaysProperty = new PatternStringProperty(unitStrings.daysPatternStringProperty, {
      value: new DerivedProperty([model.displayedObsIndexProperty], (index) => {
        const obs = OBSERVATIONS[index];
        return obs ? toFixed(obs.epoch, 4) : "";
      }),
    });
    const epochReadout = new Text(
      new PatternStringProperty(strings.epochOfFieldAboveStringProperty, { value: displayedEpochDaysProperty }),
      { font: LABEL_FONT, maxWidth: READOUT_MAX_WIDTH },
    );

    const crosshairCheckbox = new Checkbox(
      model.showCrosshairProperty,
      new Text(strings.showCrosshairsStringProperty, {
        font: LABEL_FONT,
        maxWidth: CHECKBOX_LABEL_MAX_WIDTH,
        fill: VariableStarPhotometryColors.panelTextColorProperty,
      }),
      {
        boxWidth: 16,
        accessibleName: strings.showCrosshairsStringProperty,
        checkboxColor: VariableStarPhotometryColors.panelTextColorProperty,
        checkboxColorBackground: VariableStarPhotometryColors.controlSurfaceColorProperty,
      },
    );

    const fieldFooter = new HBox({
      justify: "spaceBetween",
      align: "center",
      layoutOptions: { stretch: true },
      children: [epochReadout, crosshairCheckbox],
    });

    const leftColumn = new VBox({
      spacing: 8,
      align: "left",
      children: [
        new Text(strings.titleStringProperty, { font: HEADER_FONT, maxWidth: PANEL_TITLE_MAX_WIDTH }),
        fieldContainer,
        fieldFooter,
      ],
    });

    const leftPanel = new Panel(leftColumn, {
      fill: VariableStarPhotometryColors.controlPanelFillProperty,
      stroke: VariableStarPhotometryColors.controlPanelStrokeProperty,
      cornerRadius: VariableStarPhotometryConstants.LAYOUT.PANEL_CORNER_RADIUS,
      xMargin: VariableStarPhotometryConstants.LAYOUT.PANEL_X_MARGIN,
      yMargin: VariableStarPhotometryConstants.LAYOUT.PANEL_Y_MARGIN,
    });
    leftPanel.left = VariableStarPhotometryConstants.LAYOUT.SCREEN_MARGIN;
    this.addChild(leftPanel);

    // -----------------------------------------------------------------------
    // Blinking queue controls
    // -----------------------------------------------------------------------
    const addButton = new TextPushButton(strings.addToQueueStringProperty, {
      font: LABEL_FONT,
      maxTextWidth: BUTTON_LABEL_MAX_WIDTH,
      baseColor: VariableStarPhotometryColors.buttonAddColorProperty,
      accessibleName: strings.addToQueueStringProperty,
      accessibleHelpText: a11yControls.addToQueueHelpTextStringProperty,
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
      listener: () => {
        const selected = model.selectedObsIndexProperty.value;
        model.addSelectedToQueue();
        const queueIndex = model.blinkQueue.indexOf(selected);
        if (queueIndex >= 0) {
          model.queuePositionProperty.value = queueIndex;
        }
      },
    });

    const removeButton = new TextPushButton(strings.removeFromQueueStringProperty, {
      font: LABEL_FONT,
      maxTextWidth: BUTTON_LABEL_MAX_WIDTH,
      baseColor: VariableStarPhotometryColors.buttonNeutralColorProperty,
      accessibleName: strings.removeFromQueueStringProperty,
      accessibleHelpText: a11yControls.removeFromQueueHelpTextStringProperty,
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
      listener: () => {
        if (model.blinkQueue.length > 0) {
          const obsIndex =
            model.blinkQueue[Math.max(0, Math.min(model.queuePositionProperty.value, model.blinkQueue.length - 1))];
          if (obsIndex !== undefined) {
            model.removeFromQueue(obsIndex);
          }
        }
      },
    });

    const observationRows = new VBox({
      spacing: 0,
      align: "left",
      children: Array.from({ length: VISIBLE_OBSERVATION_ROWS }, (_, row) => {
        const obsIndexProperty = new DerivedProperty([model.firstVisibleObsIndexProperty], (first) => first + row);
        return new EpochRowNode({
          obsIndexProperty,
          isSelectedProperty: new DerivedProperty(
            [obsIndexProperty, model.selectedObsIndexProperty],
            (obsIndex, selected) => obsIndex === selected,
          ),
          // A check mark flags observations already in the queue.
          marker: new Text(strings.inQueueMarkerStringProperty, {
            font: LABEL_FONT,
            fill: VariableStarPhotometryColors.queueMarkerColorProperty,
            left: 2,
            centerY: EPOCH_ROW_HEIGHT / 2,
          }),
          markerVisibleProperty: new DerivedProperty([obsIndexProperty, model.blinkQueue.lengthProperty], (obsIndex) =>
            model.blinkQueue.includes(obsIndex),
          ),
          epochLeft: 18,
          epochFill: VariableStarPhotometryColors.mutedTextColorProperty,
          stroke: VariableStarPhotometryColors.tableStrokeProperty,
          namePatternProperty: a11yControls.observationPatternStringProperty,
          select: () => {
            model.selectedObsIndexProperty.value = obsIndexProperty.value;
          },
        });
      }),
    });

    const obsScrollUpButton = new RectangularPushButton({
      content: new Text(strings.scrollUpStringProperty, { font: SMALL_FONT }),
      baseColor: VariableStarPhotometryColors.tableHeaderFillProperty,
      xMargin: 3,
      yMargin: 2,
      listener: () => model.scrollObservations(-1),
      ...SCROLL_ON_HOLD_OPTIONS,
      accessibleName: a11yControls.scrollUpStringProperty,
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
    });
    const obsScrollDownButton = new RectangularPushButton({
      content: new Text(strings.scrollDownStringProperty, { font: SMALL_FONT }),
      baseColor: VariableStarPhotometryColors.tableHeaderFillProperty,
      xMargin: 3,
      yMargin: 2,
      listener: () => model.scrollObservations(1),
      ...SCROLL_ON_HOLD_OPTIONS,
      accessibleName: a11yControls.scrollDownStringProperty,
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
    });

    const observationTable = new HBox({
      spacing: 2,
      align: "top",
      children: [
        new VBox({
          spacing: 0,
          align: "left",
          children: [makeTableHeader(EPOCH_ROW_WIDTH, strings.epochStringProperty), observationRows],
        }),
        new VBox({ spacing: 4, align: "center", children: [obsScrollUpButton, obsScrollDownButton] }),
      ],
    });

    const queueRows = new VBox({
      spacing: 0,
      align: "left",
      children: Array.from({ length: QUEUE_LIST_VISIBLE_ROWS }, (_, row) => {
        // The queue length changes with every add or remove, so it stands in for the contents.
        const obsIndexProperty = new DerivedProperty(
          [model.blinkQueue.lengthProperty],
          () => model.blinkQueue[row] ?? null,
        );
        const isCurrentProperty = new DerivedProperty(
          [obsIndexProperty, model.queuePositionProperty],
          (obsIndex, position) => obsIndex !== null && position === row,
        );
        return new EpochRowNode({
          obsIndexProperty,
          isSelectedProperty: isCurrentProperty,
          marker: new Circle(4, {
            fill: VariableStarPhotometryColors.queueMarkerColorProperty,
            left: 12,
            centerY: EPOCH_ROW_HEIGHT / 2,
          }),
          markerVisibleProperty: isCurrentProperty,
          epochLeft: 28,
          epochFill: VariableStarPhotometryColors.panelTextColorProperty,
          stroke: VariableStarPhotometryColors.dividerColorProperty,
          namePatternProperty: a11yControls.queuedObservationPatternStringProperty,
          select: () => {
            model.queuePositionProperty.value = row;
          },
        });
      }),
    });

    const queueTable = new VBox({
      spacing: 0,
      align: "left",
      children: [makeTableHeader(EPOCH_ROW_WIDTH, strings.epochStringProperty), queueRows],
    });

    const previousButton = new TextPushButton("<", {
      font: LABEL_FONT,
      baseColor: VariableStarPhotometryColors.buttonNeutralColorProperty,
      accessibleName: a11yControls.previousStringProperty,
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
      listener: () => {
        if (model.blinkQueue.length > 0) {
          model.queuePositionProperty.value =
            (model.queuePositionProperty.value + model.blinkQueue.length - 1) % model.blinkQueue.length;
        }
      },
    });
    const blinkButton = new TextPushButton(strings.blinkStringProperty, {
      font: LABEL_FONT,
      maxTextWidth: BUTTON_LABEL_MAX_WIDTH,
      baseColor: VariableStarPhotometryColors.buttonNeutralColorProperty,
      accessibleName: strings.blinkStringProperty,
      accessibleHelpText: a11yControls.blinkHelpTextStringProperty,
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
      listener: () => {
        model.isBlinkingProperty.value = !model.isBlinkingProperty.value;
      },
    });
    model.isBlinkingProperty.link((isBlinking) => {
      blinkButton.baseColor = isBlinking
        ? VariableStarPhotometryColors.buttonActiveColorProperty
        : VariableStarPhotometryColors.buttonNeutralColorProperty;
    });
    const nextButton = new TextPushButton(">", {
      font: LABEL_FONT,
      baseColor: VariableStarPhotometryColors.buttonNeutralColorProperty,
      accessibleName: a11yControls.nextStringProperty,
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
      listener: () => {
        if (model.blinkQueue.length > 0) {
          model.queuePositionProperty.value = (model.queuePositionProperty.value + 1) % model.blinkQueue.length;
        }
      },
    });

    const blinkSpeedSlider = new HSlider(model.blinkIntervalMsProperty, BLINK_INTERVAL_RANGE, {
      tandem: tandem.createTandem("blinkSpeedSlider"),
      accessibleName: a11yControls.blinkSpeedStringProperty,
      accessibleHelpText: a11yControls.blinkSpeedHelpTextStringProperty,
    });
    blinkSpeedSlider.addMajorTick(BLINK_INTERVAL_RANGE.min, new Text(strings.fastStringProperty, { font: SMALL_FONT }));
    blinkSpeedSlider.addMajorTick(BLINK_INTERVAL_RANGE.max, new Text(strings.slowStringProperty, { font: SMALL_FONT }));

    const transferControls = new VBox({
      spacing: 20,
      align: "center",
      children: [
        new Text(strings.addToQueueArrowStringProperty, {
          font: new PhetFont(38),
          fill: VariableStarPhotometryColors.transferArrowColorProperty,
        }),
        addButton,
        removeButton,
        new Text(strings.removeFromQueueArrowStringProperty, {
          font: new PhetFont(34),
          fill: VariableStarPhotometryColors.transferArrowColorProperty,
        }),
      ],
    });

    const listRow = new HBox({
      spacing: 22,
      align: "top",
      children: [
        new VBox({
          spacing: 6,
          align: "left",
          children: [
            new Text(strings.observationsListStringProperty, { font: LABEL_FONT, maxWidth: observationTable.width }),
            observationTable,
          ],
        }),
        transferControls,
        new VBox({
          spacing: 6,
          align: "left",
          children: [
            new Text(strings.blinkingQueueStringProperty, { font: LABEL_FONT, maxWidth: EPOCH_ROW_WIDTH }),
            queueTable,
          ],
        }),
      ],
    });

    const navigationRow = new HBox({
      spacing: 12,
      align: "center",
      children: [previousButton, blinkButton, nextButton],
    });

    const rateRow = new HBox({
      spacing: 8,
      align: "center",
      children: [
        new Text(strings.rateStringProperty, { font: LABEL_FONT, maxWidth: RATE_LABEL_MAX_WIDTH }),
        blinkSpeedSlider,
      ],
    });

    const controlContent = new VBox({
      spacing: 14,
      align: "left",
      children: [
        new Text(strings.queueControlsStringProperty, { font: HEADER_FONT, maxWidth: PANEL_TITLE_MAX_WIDTH }),
        listRow,
        new HBox({ spacing: 38, align: "center", children: [new Node({ maxWidth: 150 }), navigationRow] }),
        new HBox({ spacing: 42, align: "center", children: [new Node({ maxWidth: 150 }), rateRow] }),
      ],
    });

    const controlPanel = new Panel(controlContent, {
      fill: VariableStarPhotometryColors.controlPanelFillProperty,
      stroke: VariableStarPhotometryColors.controlPanelStrokeProperty,
      cornerRadius: VariableStarPhotometryConstants.LAYOUT.PANEL_CORNER_RADIUS,
      xMargin: VariableStarPhotometryConstants.LAYOUT.PANEL_X_MARGIN,
      yMargin: VariableStarPhotometryConstants.LAYOUT.PANEL_Y_MARGIN,
    });
    controlPanel.left = leftPanel.right + 8;
    this.addChild(controlPanel);

    // -----------------------------------------------------------------------
    // Keyboard: B toggles blinking. Not Space, which also presses the focused control.
    // -----------------------------------------------------------------------
    KeyboardListener.createGlobal(this, {
      keys: ["b"] as const,
      fire: () => {
        model.isBlinkingProperty.value = !model.isBlinkingProperty.value;
      },
    });

    // -----------------------------------------------------------------------
    // Reset All
    // -----------------------------------------------------------------------
    const resetAllButton = new ResetAllButton({
      listener: () => model.reset(),
      right: this.layoutBounds.maxX - VariableStarPhotometryConstants.LAYOUT.RESET_BUTTON_MARGIN,
      bottom: this.layoutBounds.maxY - VariableStarPhotometryConstants.LAYOUT.RESET_BUTTON_MARGIN,
      tandem: tandem.createTandem("resetAllButton"),
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
    });
    this.addChild(resetAllButton);

    // Keep the taller queue panel inside the layout and above Reset All.
    controlPanel.maxWidth =
      this.layoutBounds.maxX - VariableStarPhotometryConstants.LAYOUT.RESET_BUTTON_MARGIN - controlPanel.left;
    controlPanel.centerY = this.layoutBounds.centerY;
    controlPanel.bottom = Math.min(
      controlPanel.bottom,
      resetAllButton.top - VariableStarPhotometryConstants.LAYOUT.PANEL_SPACING,
    );
    leftPanel.top = controlPanel.top;

    // -----------------------------------------------------------------------
    // Accessibility: keyboard / reading traversal order. ScreenView throws if
    // pdomOrder is set on itself, so a wrapper Node "borrows" the interactive
    // nodes — list/table controls first, then playback, Reset All last.
    // -----------------------------------------------------------------------
    this.addChild(
      new Node({
        pdomOrder: [
          observationTable,
          addButton,
          removeButton,
          queueTable,
          previousButton,
          blinkButton,
          nextButton,
          blinkSpeedSlider,
          crosshairCheckbox,
          resetAllButton,
        ],
      }),
    );
  }

  public override step(dt: number): void {
    super.step(dt);
    this.model.step(dt);
  }
}
