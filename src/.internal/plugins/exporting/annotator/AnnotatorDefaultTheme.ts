import { Theme } from "../../../core/Theme";
import { color } from "../../../core/util/Color";
import { setColor } from "../../../themes/DefaultTheme";

/**
 * @ignore
 */
export class AnnotatorDefaultTheme extends Theme {
	protected setupDefaultRules() {
		super.setupDefaultRules();

		const l = this._root.language;
		const ic = this._root.interfaceColors;
		const r = this.rule.bind(this);

		// Line and text colors as marker.js had them: red stands out on any chart.
		// Fills and fonts are the chart's.
		const rule = r("Annotator");
		setColor(rule, "fill", ic, "background");
		rule.setAll({
			pinTo: "chart",
			toolbarLayout: "auto",
			buttons: ["pin", "undo", "redo", "delete", "clear", "layout", "done"],
			escapeAction: "save",
			tools: ["rectangle", "ellipse", "highlight", "cover", "line", "arrow", "curve", "measure", "polyline", "freehand", "text", "callout", "caption", "icon"],
			// the stock chart's drawing colors
			colors: [
				0x000000, 0x464e56, 0x5b636a, 0x767d84, 0xb9bdc5, 0xe0e4e9, 0xf7f8ff, 0xffffff,
				0x72d3ff, 0xad6eff, 0xff80c5, 0xffbd74, 0xffe786, 0x64f1d9, 0xff8084, 0x79f4bd,
				0x2bbcff, 0x882dff, 0xff4aad, 0xffa33f, 0xffdb48, 0x22dbbc, 0xff333a, 0x00b061,
				0x0780eb, 0x6500e8, 0xc70085, 0xe5632a, 0xefbb00, 0x00a19a, 0xdc142d, 0x009c56,
				0x0061cb, 0x4300ac, 0x970064, 0xc73b0a, 0xe09c00, 0x006c84, 0xae1125, 0x00894c
			].map((hex) => color(hex)),
			stroke: color(0xEF4444),
			textColor: color(0xEF4444),
			highlightColor: color(0xFFFF00),
			highlightOpacity: 0.5,
			strokeWidth: 3,
			strokeWidths: [1, 2, 3, 5, 10],
			strokeDasharrays: [[], [3, 3], [12, 3], [9, 6, 3, 6]],
			opacitySteps: [0.1, 0.25, 0.5, 0.75, 1],
			fontFamilies: ["Helvetica, Arial, sans-serif", "Times, \"Times New Roman\", serif", "Courier, \"Courier New\", monospace", "cursive", "fantasy"],
			fontSize: 16,
			fontSizes: [12, 16, 20, 28, 40],
			defaultText: l.translateAny("Your text here"),
			captionText: l.translateAny("Text"),
			disableRotation: false
		});
	}
}
