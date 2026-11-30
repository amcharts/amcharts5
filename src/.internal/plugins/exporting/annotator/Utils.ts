import { Color } from "../../../core/util/Color";

import * as $type from "../../../core/util/Type";

let colorContext: CanvasRenderingContext2D | null | undefined;
const colorCache: { [css: string]: { color: Color, alpha: number } | undefined } = {};

/**
 * Reads any CSS color, color names included.
 *
 * @ignore
 */
export function parseColor(css: string | undefined): { color: Color, alpha: number } | undefined {
	if (!$type.isString(css) || css === "" || css == "transparent") {
		return;
	}
	if (css in colorCache) {
		return colorCache[css];
	}
	let value = css.trim();
	if (value[0] != "#" && value.substr(0, 3) != "rgb") {
		// color names and the like, through the browser
		if (colorContext === undefined) {
			colorContext = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
		}
		if (colorContext) {
			colorContext.fillStyle = "#000000";
			colorContext.fillStyle = value;
			value = String(colorContext.fillStyle);
		}
	}
	let result: { color: Color, alpha: number } | undefined;
	try {
		let alpha = 1;
		const rgba = value.replace(/\s/g, "").match(/^rgba\([^,]*,[^,]*,[^,]*,([.0-9]+)\)/i);
		if (rgba) {
			alpha = parseFloat(rgba[1]);
		}
		result = { color: Color.fromAny(value), alpha: alpha };
	}
	catch (e) {
		result = undefined;
	}
	colorCache[css] = result;
	return result;
}


/**
 * Tools' names, as the toolbar and screen readers say them.
 *
 * @ignore
 */
export const TOOL_NAMES: { [tool: string]: string } = {
	select: "Select", rectangle: "Rectangle", ellipse: "Ellipse", highlight: "Highlight", cover: "Cover",
	line: "Line", arrow: "Arrow", curve: "Curve", measure: "Measure", polyline: "Polyline", freehand: "Draw",
	text: "Text", callout: "Callout", caption: "Caption", icon: "Icon"
};

/**
 * Keyboard order (`tabindexOrder`): after the chart's own stops, the toolbar,
 * its style row, then the annotations, one after another.
 *
 * @ignore
 */
export const ORDER_TOOLBAR = 1000;

/**
 * @ignore
 */
export const ORDER_STYLE = 1001;

/**
 * @ignore
 */
export const ORDER_ANNOTATIONS = 2000;
