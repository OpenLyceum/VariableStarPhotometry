/**
 * AnalyzerStarSelectionNode.ts
 *
 * CCD field, star-selection markers, pointer/keyboard field cursor, and selection controls.
 */
import { BooleanProperty } from "scenerystack/axon";
import { Bounds2, Vector2, Vector2Property } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { ModelViewTransform2, StringUtils } from "scenerystack/phetcommon";
import {
  Circle,
  HBox,
  KeyboardDragListener,
  KeyboardListener,
  Line,
  Node,
  Rectangle,
  RichText,
  type SceneryEvent,
  Text,
  VBox,
} from "scenerystack/scenery";
import { AccessibleDraggableOptions } from "scenerystack/scenery-phet";
import { Checkbox, TextPushButton } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import { fieldPixelAt } from "../../common/model/fieldPixel.js";
import { FLAT_RECTANGULAR_BUTTON_OPTIONS } from "../../common/VariableStarPhotometryButtonOptions.js";
import { FieldGridNode } from "../../common/view/FieldGridNode.js";
import { PixelReadoutNode } from "../../common/view/PixelReadoutNode.js";
import { StarFieldNode } from "../../common/view/StarFieldNode.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { VariableStarPhotometryPreferencesModel } from "../../preferences/VariableStarPhotometryPreferencesModel.js";
import VariableStarPhotometryColors from "../../VariableStarPhotometryColors.js";
import VariableStarPhotometryConstants from "../../VariableStarPhotometryConstants.js";
import type { AnalyzerModel } from "../model/AnalyzerModel.js";
import { SMALL_FONT } from "./analyzerViewOptions.js";
import { adjacentStar, STARS_LEFT_TO_RIGHT } from "./starNavigation.js";

const FIELD_W = VariableStarPhotometryConstants.FIELD.WIDTH;
const FIELD_H = VariableStarPhotometryConstants.FIELD.HEIGHT;

export class AnalyzerStarSelectionNode extends VBox {
  /** View-owned crosshair visibility, independent of the scientific model. */
  private readonly showCrosshairProperty: BooleanProperty;

  /** CCD pixel under the field cursor. */
  private readonly cursorPixelProperty: Vector2Property;

  public constructor(model: AnalyzerModel, preferences: VariableStarPhotometryPreferencesModel) {
    // These components share the non-disposable ScreenView lifetime.
    super({ isDisposable: false });
    const strings = StringManager.getInstance().getAnalyzerViewStrings();
    const a11y = StringManager.getInstance().getAnalyzerA11yStrings();
    const showCrosshairProperty = new BooleanProperty(true);
    // Transform from model (CCD pixel) space to field-container view space.
    // The field is rendered at 1:1 scale so the transform is identity.
    // Used to convert pointer clicks from view coordinates back to model
    // coordinates when the student selects variable/comparison stars.
    const fieldMVT = ModelViewTransform2.createIdentity();

    const starField = new StarFieldNode(0, preferences.invertImagesProperty.value);
    preferences.invertImagesProperty.link((invert) => starField.setObservation(0, invert));
    const fieldClip = new Node({
      clipArea: Shape.rectangle(0, 0, FIELD_W, FIELD_H),
      children: [starField],
    });
    const grid = new FieldGridNode(FIELD_W, FIELD_H, preferences.showGridProperty);
    const frame = new Rectangle(0, 0, FIELD_W, FIELD_H, {
      stroke: VariableStarPhotometryColors.controlPanelStrokeProperty,
      lineWidth: 1,
    });

    // Selection markers.
    const variableMarker = new Circle(8, {
      stroke: VariableStarPhotometryColors.variableStarColorProperty,
      lineWidth: 2,
      visible: false,
    });
    const comparisonMarker = new Rectangle(-7, -7, 14, 14, {
      stroke: VariableStarPhotometryColors.comparisonStarColorProperty,
      lineWidth: 2,
      visible: false,
    });
    model.variableStarPositionProperty.link((p) => {
      variableMarker.visible = p !== null;
      if (p) {
        variableMarker.translation = fieldMVT.modelToViewPosition(p);
      }
    });
    model.comparisonStarPositionProperty.link((p) => {
      comparisonMarker.visible = p !== null;
      if (p) {
        comparisonMarker.translation = fieldMVT.modelToViewPosition(p);
      }
    });

    // Crosshair on the field cursor, which the pointer or the keyboard can move.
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

    const cursorPixelProperty = new Vector2Property(new Vector2(Math.floor(FIELD_W / 2), Math.floor(FIELD_H / 2)));
    cursorPixelProperty.link((pixel) => {
      const center = fieldMVT.modelToViewXY(pixel.x + 0.5, pixel.y + 0.5);
      crosshairH.y = center.y;
      crosshairV.x = center.x;
      crosshairCoords.setReadout(`${pixel.x}, ${pixel.y}`);
      crosshairCoords.placeBeside(center.x, center.y, FIELD_W, FIELD_H);
    });

    const hitArea = new Rectangle(0, 0, FIELD_W, FIELD_H, {
      ...AccessibleDraggableOptions,
      fill: "transparent",
      cursor: "crosshair",
      accessibleName: a11y.controls.starFieldStringProperty,
      accessibleHelpText: a11y.controls.starFieldHelpTextStringProperty,
    });
    let pointerInside = false;
    let hasFocus = false;
    const updateCrosshairVisible = () => {
      // With keyboard focus the crosshair is the cursor, so it shows even when the checkbox is off.
      const visible = hasFocus || (showCrosshairProperty.value && pointerInside);
      crosshair.visible = visible;
      crosshairCoords.visible = visible;
    };
    showCrosshairProperty.link(updateCrosshairVisible);

    const pixelFromEvent = (event: SceneryEvent) =>
      fieldPixelAt(fieldMVT.viewToModelPosition(hitArea.globalToLocalPoint(event.pointer.point)));

    hitArea.addInputListener({
      enter: () => {
        pointerInside = true;
        updateCrosshairVisible();
      },
      exit: () => {
        pointerInside = false;
        updateCrosshairVisible();
      },
      focus: () => {
        hasFocus = true;
        updateCrosshairVisible();
      },
      blur: () => {
        hasFocus = false;
        updateCrosshairVisible();
      },
      move: (event: SceneryEvent) => {
        cursorPixelProperty.value = pixelFromEvent(event);
      },
      down: (event: SceneryEvent) => {
        cursorPixelProperty.value = pixelFromEvent(event);
        model.selectStarAt(cursorPixelProperty.value);
      },
    });

    const cursorUtterance = new Utterance();
    const announceCursor = () => {
      const { x, y } = cursorPixelProperty.value;
      const starIndex = STARS_LEFT_TO_RIGHT.findIndex((star) => star.x === x && star.y === y);
      cursorUtterance.alert =
        starIndex < 0
          ? StringUtils.fillIn(a11y.responses.cursorPatternStringProperty.value, { x, y })
          : StringUtils.fillIn(a11y.responses.cursorOnStarPatternStringProperty.value, {
              number: starIndex + 1,
              total: STARS_LEFT_TO_RIGHT.length,
              x,
              y,
            });
      hitArea.addAccessibleContextResponse(cursorUtterance);
    };

    hitArea.addInputListener(
      new KeyboardDragListener({
        dragDelta: VariableStarPhotometryConstants.ANALYZER.CURSOR_STEP,
        shiftDragDelta: VariableStarPhotometryConstants.ANALYZER.CURSOR_FINE_STEP,
        drag: (_event, listener) => {
          cursorPixelProperty.value = fieldPixelAt(cursorPixelProperty.value.plus(listener.modelDelta));
        },
        end: announceCursor,
      }),
    );

    // Next or previous star to the right or left of the cursor, wrapping at the edges.
    const jumpToStar = (direction: 1 | -1) => {
      const next = adjacentStar(cursorPixelProperty.value, direction);
      cursorPixelProperty.value = new Vector2(next.x, next.y);
      announceCursor();
    };
    hitArea.addInputListener(new KeyboardListener({ keys: ["n"], fire: () => jumpToStar(1) }));
    hitArea.addInputListener(new KeyboardListener({ keys: ["p"], fire: () => jumpToStar(-1) }));
    hitArea.addInputListener(
      new KeyboardListener({
        keys: ["enter", "space"],
        fire: () => model.selectStarAt(cursorPixelProperty.value),
      }),
    );

    // Announce each selection, whether it was made by pointer or keyboard.
    const selectionUtterance = new Utterance();
    model.variableStarPositionProperty.lazyLink((position) => {
      if (position) {
        selectionUtterance.alert = StringUtils.fillIn(a11y.responses.variableSelectedPatternStringProperty.value, {
          x: position.x,
          y: position.y,
        });
        hitArea.addAccessibleContextResponse(selectionUtterance);
      }
    });
    model.comparisonStarPositionProperty.lazyLink((position) => {
      if (position) {
        selectionUtterance.alert = StringUtils.fillIn(a11y.responses.comparisonSelectedPatternStringProperty.value, {
          x: position.x,
          y: position.y,
          count: model.measurementsProperty.value.length,
        });
        hitArea.addAccessibleContextResponse(selectionUtterance);
      }
    });

    // Markers and the crosshair must not resize the fixed CCD field during selection.
    const fieldContainer = new Node({
      localBounds: new Bounds2(0, 0, FIELD_W, FIELD_H),
      children: [fieldClip, grid, frame, variableMarker, comparisonMarker, crosshair, crosshairCoords, hitArea],
    });

    // Legend + controls beneath the field.
    const legend = new HBox({
      spacing: 16,
      children: [
        new HBox({
          spacing: 5,
          children: [
            new Circle(6, { stroke: VariableStarPhotometryColors.variableStarColorProperty, lineWidth: 2 }),
            new Text(strings.variableStringProperty, {
              font: SMALL_FONT,
              fill: VariableStarPhotometryColors.textColorProperty,
            }),
          ],
        }),
        new HBox({
          spacing: 5,
          children: [
            new Rectangle(-5, -5, 10, 10, {
              stroke: VariableStarPhotometryColors.comparisonStarColorProperty,
              lineWidth: 2,
            }),
            new Text(strings.comparisonStringProperty, {
              font: SMALL_FONT,
              fill: VariableStarPhotometryColors.textColorProperty,
            }),
          ],
        }),
      ],
    });

    // NOTE: this Text sits directly on the dark screen background (this section is
    // not wrapped in a panel), so it uses textColorProperty (light-on-dark) rather
    // than mutedTextColorProperty (which is designed for light panel surfaces).
    const instructions = new RichText(strings.selectHintStringProperty, {
      lineWrap: FIELD_W,
      font: SMALL_FONT,
      fill: VariableStarPhotometryColors.textColorProperty,
    });
    const clearButton = new TextPushButton(strings.clearSelectionStringProperty, {
      font: SMALL_FONT,
      baseColor: VariableStarPhotometryColors.buttonColorProperty,
      listener: () => model.clearSelections(),
      accessibleName: strings.clearSelectionStringProperty,
      accessibleHelpText: a11y.controls.clearSelectionHelpTextStringProperty,
      accessibleContextResponse: a11y.responses.selectionClearedStringProperty,
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
    });
    const crosshairCheckbox = new Checkbox(
      showCrosshairProperty,
      new Text(strings.showCrosshairsStringProperty, {
        font: SMALL_FONT,
        fill: VariableStarPhotometryColors.textColorProperty,
      }),
      {
        boxWidth: 14,
        accessibleName: strings.showCrosshairsStringProperty,
        checkboxColor: VariableStarPhotometryColors.textColorProperty,
        checkboxColorBackground: VariableStarPhotometryColors.backgroundColorProperty,
      },
    );

    this.mutate({
      spacing: 8,
      align: "left",
      children: [
        fieldContainer,
        legend,
        instructions,
        new HBox({ spacing: 12, children: [clearButton, crosshairCheckbox] }),
      ],
    });
    this.pdomOrder = [hitArea, clearButton, crosshairCheckbox];
    this.showCrosshairProperty = showCrosshairProperty;
    this.cursorPixelProperty = cursorPixelProperty;
  }

  /** Restore the field cursor and display toggle when Reset All is pressed. */
  public reset(): void {
    this.showCrosshairProperty.reset();
    this.cursorPixelProperty.reset();
  }
}
