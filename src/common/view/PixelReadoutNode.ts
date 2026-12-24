/**
 * PixelReadoutNode.ts
 *
 * Small boxed text that follows the pointer and names the pixel under it.
 */
import { Node, Rectangle, type TColor, Text } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import VariableStarPhotometryColors from "../../VariableStarPhotometryColors.js";
import VariableStarPhotometryConstants from "../../VariableStarPhotometryConstants.js";

const X_MARGIN = 3;
const Y_MARGIN = 2;

export class PixelReadoutNode extends Node {
  private readonly readoutText: Text;
  private readonly box: Rectangle;

  public constructor(textFill: TColor, boxStroke: TColor) {
    super({ pickable: false, visible: false });
    this.readoutText = new Text("", {
      font: new PhetFont({ size: VariableStarPhotometryConstants.FONT_SIZE.TICK, family: "monospace" }),
      fill: textFill,
    });
    this.box = new Rectangle(0, 0, 1, 1, {
      fill: VariableStarPhotometryColors.controlPanelFillProperty,
      stroke: boxStroke,
      lineWidth: 0.5,
      cornerRadius: 2,
    });
    this.children = [this.box, this.readoutText];
    this.setReadout("");
  }

  /** Set the text and fit the box around it. */
  public setReadout(readout: string): void {
    this.readoutText.string = readout;
    this.readoutText.left = X_MARGIN;
    this.readoutText.top = Y_MARGIN;
    this.box.setRect(0, 0, this.readoutText.width + 2 * X_MARGIN, this.readoutText.height + 2 * Y_MARGIN);
  }

  /** Place the readout beside (x, y): to the right, or to the left near the field's right edge. */
  public placeBeside(x: number, y: number, fieldWidth: number, fieldHeight: number): void {
    const offset = 15;
    this.x = x + offset + this.box.width < fieldWidth ? x + offset : x - offset - this.box.width;
    this.y = Math.max(0, Math.min(fieldHeight - this.box.height, y - this.box.height / 2));
  }
}
