/**
 * EpochRowNode.ts
 *
 * One selectable row of the observation list or the blinking queue. Rows are
 * created once and follow `obsIndexProperty`, because recreating them while the
 * list scrolls or blinks would drop keyboard focus.
 */
import { DerivedProperty, Multilink, PatternStringProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { toFixed } from "scenerystack/dot";
import { Node, Rectangle, type TColor, Text } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { OBSERVATIONS } from "../../common/model/StarFieldData.js";
import { StringManager } from "../../i18n/StringManager.js";
import VariableStarPhotometryColors from "../../VariableStarPhotometryColors.js";
import VariableStarPhotometryConstants from "../../VariableStarPhotometryConstants.js";

export const EPOCH_ROW_WIDTH = 118;
export const EPOCH_ROW_HEIGHT = 22;

const LABEL_FONT = new PhetFont(VariableStarPhotometryConstants.FONT_SIZE.LABEL);

type EpochRowNodeOptions = {
  /** Observation shown in this row, or null for an empty row. */
  obsIndexProperty: TReadOnlyProperty<number | null>;
  isSelectedProperty: TReadOnlyProperty<boolean>;
  /** Marker at the left edge, such as a check mark or a dot. */
  marker: Node;
  markerVisibleProperty: TReadOnlyProperty<boolean>;
  epochLeft: number;
  epochFill: TColor;
  stroke: TColor;
  /** Accessible-name pattern with an {{epoch}} placeholder. */
  namePatternProperty: TReadOnlyProperty<string>;
  select: () => void;
};

export class EpochRowNode extends Node {
  public constructor(options: EpochRowNodeOptions) {
    // Rows live as long as the ScreenView.
    super({ isDisposable: false, tagName: "button" });

    const epochProperty = new DerivedProperty([options.obsIndexProperty], (obsIndex) => {
      const observation = obsIndex === null ? undefined : OBSERVATIONS[obsIndex];
      return observation === undefined ? "" : toFixed(observation.epoch, 4);
    });
    this.accessibleName = new PatternStringProperty(options.namePatternProperty, { epoch: epochProperty });

    const background = new Rectangle(0, 0, EPOCH_ROW_WIDTH, EPOCH_ROW_HEIGHT, {
      stroke: options.stroke,
      lineWidth: 1,
    });
    const epochText = new Text(
      new PatternStringProperty(StringManager.getInstance().getUnitStrings().daysPatternStringProperty, {
        value: epochProperty,
      }),
      { font: LABEL_FONT, maxWidth: EPOCH_ROW_WIDTH - options.epochLeft - 4 },
    );
    epochText.localBoundsProperty.link(() => {
      epochText.left = options.epochLeft;
      epochText.centerY = EPOCH_ROW_HEIGHT / 2;
    });
    this.children = [background, options.marker, epochText];

    options.markerVisibleProperty.link((visible) => {
      options.marker.visible = visible;
    });
    Multilink.multilink([options.obsIndexProperty, options.isSelectedProperty], (obsIndex, isSelected) => {
      const isFilled = obsIndex !== null;
      background.fill =
        isFilled && isSelected
          ? VariableStarPhotometryColors.selectionFillProperty
          : VariableStarPhotometryColors.tableRowFillProperty;
      epochText.fill = isSelected ? VariableStarPhotometryColors.panelTextColorProperty : options.epochFill;
      epochText.visible = isFilled;
      this.pdomVisible = isFilled;
      this.cursor = isFilled ? "pointer" : "default";
    });

    const select = () => {
      if (options.obsIndexProperty.value !== null) {
        options.select();
      }
    };
    this.addInputListener({ down: select, click: select });
  }
}
