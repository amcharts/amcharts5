import type { IAnnotatorIcon } from "./AnnotationTypes";

import { Theme } from "../../../core/Theme";
import { p50, p100 } from "../../../core/util/Percent";
import { color } from "../../../core/util/Color";
import { setColor } from "../../../themes/DefaultTheme";

import * as $array from "../../../core/util/Array";

/**
 * Tool and button icons, drawn in a 20x20 box.
 *
 * @ignore
 */
export const ANNOTATOR_ICONS: { [name: string]: string } = {
	select: "M 5 2 L 5 16 L 8.5 12.5 L 11 18 L 13 17 L 10.5 11.5 L 15 11.5 Z",
	rectangle: "M 3 5 L 17 5 L 17 15 L 3 15 Z",
	ellipse: "M 2 10 A 8 5.5 0 1 0 18 10 A 8 5.5 0 1 0 2 10",
	highlight: "M 6 14 L 3 17 L 7 17 L 8 16 M 6 14 L 13 7 L 16 10 L 9 17 Z M 13 7 L 15 5 L 18 8 L 16 10",
	cover: "M 3 5 L 17 5 L 17 15 L 3 15 Z M 3 10 L 8 5 M 3 15 L 13 5 M 8 15 L 17 6 M 13 15 L 17 11",
	line: "M 3 17 L 17 3",
	arrow: "M 3 17 L 17 3 M 9 3 L 17 3 L 17 11",
	curve: "M 3 16 Q 6 3 17 4",
	measure: "M 4 14 L 16 6 M 2 11 L 6 17 M 14 3 L 18 9",
	polyline: "M 2 15 L 7 5 L 12 13 L 18 4",
	freehand: "M 2 14 C 5 4 8 4 9 10 C 10 16 13 16 18 6",
	text: "M 4 4 L 16 4 M 10 4 L 10 17 M 7 17 L 13 17",
	callout: "M 2 3 L 18 3 L 18 13 L 9 13 L 5 17 L 5 13 L 2 13 Z",
	caption: "M 2 3 L 18 3 L 18 17 L 2 17 Z M 2 7 L 18 7",
	pin: "M 10 18 L 10 12 M 5 12 L 15 12 L 12.5 9 L 12.5 3 L 7.5 3 L 7.5 9 Z",
	undo: "M 7 4 L 3 8 L 7 12 M 3 8 L 12 8 C 16 8 17 11 17 13 C 17 15 15 17 12 17 L 8 17",
	redo: "M 13 4 L 17 8 L 13 12 M 17 8 L 8 8 C 4 8 3 11 3 13 C 3 15 5 17 8 17 L 12 17",
	delete: "M 2.4 4 L 4.8 19.2 L 15.2 19.2 L 17.6 4 L 2.4 4 M 5.6 5.6 L 7.2 17.2 M 10 5.6 L 10 17.2 M 14.4 5.6 L 12.8 17.2 M 2.4 3.2 L 17.6 3.2 M 8.4 3.2 L 8.4 1.2 L 12 1.2 L 12 3.2",
	clear: "M 3 3 L 17 3 L 17 17 L 3 17 Z M 7 7 L 13 13 M 13 7 L 7 13",
	ok: "M 3 10 L 8 15 L 17 5",
	cancel: "M 4 4 L 16 16 M 16 4 L 4 16",
	strokecolor: "M 4 16 L 16 4",
	fillcolor: "M 3 10 L 9 4 L 15 10 L 9 16 Z M 9 4 L 7 2 M 17 12 C 18 14 19 15 19 16 C 19 17.2 18.2 18 17 18 C 15.8 18 15 17.2 15 16 C 15 15 16 14 17 12 Z",
	textcolor: "M 5 5 L 15 5 M 10 5 L 10 16",
	blur: "M 9 3 A 1 1 0 1 0 11 3 A 1 1 0 1 0 9 3 M 4 6 A 1 1 0 1 0 6 6 A 1 1 0 1 0 4 6 M 14 6 A 1 1 0 1 0 16 6 A 1 1 0 1 0 14 6 M 9 8 A 1 1 0 1 0 11 8 A 1 1 0 1 0 9 8 M 2 11 A 1 1 0 1 0 4 11 A 1 1 0 1 0 2 11 M 16 11 A 1 1 0 1 0 18 11 A 1 1 0 1 0 16 11 M 6 12 A 1 1 0 1 0 8 12 A 1 1 0 1 0 6 12 M 12 12 A 1 1 0 1 0 14 12 A 1 1 0 1 0 12 12 M 9 15 A 1 1 0 1 0 11 15 A 1 1 0 1 0 9 15 M 4 16 A 1 1 0 1 0 6 16 A 1 1 0 1 0 4 16 M 14 16 A 1 1 0 1 0 16 16 A 1 1 0 1 0 14 16 M 9 18.5 A 1 1 0 1 0 11 18.5 A 1 1 0 1 0 9 18.5",
	icon: "M 10,0.8 L 10,0.8 L 13.2,5.6 L 18.8,7.2 L 14.8,11.6 L 15.6,17.6 L 10,15.2 L 4.4,17.6 L 5.2,11.6 L 1.2,7.2 L 6.8,5.6 L 10,0.8 Z",
	layoutRows: "M 2 7 L 6 7 L 6 13 L 2 13 Z M 8 7 L 12 7 L 12 13 L 8 13 Z M 14 7 L 18 7 L 18 13 L 14 13 Z",
	layoutColumn: "M 7 2 L 13 2 L 13 6 L 7 6 Z M 7 8 L 13 8 L 13 12 L 7 12 Z M 7 14 L 13 14 L 13 18 L 7 18 Z",
	opacity: "M 10 2 C 10 2 4 9 4 13 C 4 16.5 7 18 10 18 C 13 18 16 16.5 16 13 C 16 9 10 2 10 2 Z M 10 18 L 10 2",
	caps: "M 2 10 L 18 10 M 13 6 L 18 10 L 13 14 M 2 6 L 2 14",
	font: "M 3 17 L 8 3 L 13 17 M 5 12 L 11 12 M 14 11 L 18 11 M 16 9 L 16 17 M 13 17 L 18 17",
	fontsize: "M 2 17 L 6 6 L 10 17 M 3.5 13 L 8.5 13 M 11 17 L 14.5 3 L 18 17"
};

/**
 * The stock chart's arrows and icons: the icon tool's if the annotator's
 * `icons` are not set.
 *
 * @ignore
 */
export const ANNOTATOR_DEFAULT_ICONS: Array<IAnnotatorIcon> = [
	{ svgPath: "M 5 35 L 5 15 L 26 15 L 26 5 L 45 25 L 26 45 L 26 35 L 5 35 Z", centerX: 1 },
	{ svgPath: "M 45 35 L 45 15 L 24 15 L 24 5 L 5 25 L 24 45 L 24 35 L 45 35 Z", centerX: 0 },
	{ svgPath: "M 35 5 L 15 5 L 15 26 L 5 26 L 25 45 L 45 26 L 35 26 L 35 5 Z", centerY: 1 },
	{ svgPath: "M 35 45 L 15 45 L 15 24 L 5 24 L 25 5 L 45 24 L 35 24 L 35 45 Z", centerY: 0 },
	{ svgPath: "M 5 25 A 1 1 0 0 0 45 25 A 1 1 0 0 0 5 25 M 14 19 A 1 1 0 0 0 19 19 A 1 1 0 0 0 14 19 M 36 19 A 1 1 0 0 0 31 19 A 1 1 0 0 0 36 19 M 16 32 C 20 39 30 39 34 32" },
	{ svgPath: "M 5 25 A 1 1 0 0 0 45 25 A 1 1 0 0 0 5 25 M 14 19 A 1 1 0 0 0 19 19 A 1 1 0 0 0 14 19 M 36 19 A 1 1 0 0 0 31 19 A 1 1 0 0 0 36 19 M 33 37 C 28 32 21 32 16 37" },
	{ svgPath: "M 5 25 A 1 1 0 0 0 45 25 A 1 1 0 0 0 5 25 M 14 19 A 1 1 0 0 0 19 19 A 1 1 0 0 0 14 19 M 36 19 A 1 1 0 0 0 31 19 A 1 1 0 0 0 36 19 M 32 35 L 18 35" },
	{ svgPath: "M 25 46 C 25 38 -6 18 10 5 C 16 1 25 3 25 10 C 25 3 34 1 40 5 C 56 18 25 38 25 46", centerY: 1 },
	{ svgPath: "M 2 43 L 2 4 L 26 4 L 17 15 L 26 26 L 2 26 Z", centerX: 0, centerY: 1 },
	{ svgPath: "M 25,2 L 25,2 L 33,14 L 47,18 L 37,29 L 39,44 L 25,38 L 11,44 L 13,29 L 3,18 L 17,14 L 25,2 Z" },
	{ svgPath: "M 25,2 L 25,2 L 30,13 L 41,9 L 37,20 L 48,25 L 37,30 L 41,41 L 30,37 L 25,48 L 20,37 L 9,41 L 13,30 L 2,25 L 13,20 L 9,9 L 20,13 L 25,2 Z" },
	{ svgPath: "M 25,2 L 25,2 L 30,10 L 39,6 L 38,16 L 47,18 L 41,25 L 47,32 L 38,34 L 39,44 L 30,40 L 25,48 L 20,40 L 11,44 L 12,34 L 3,32 L 9,25 L 3,18 L 12,16 L 11,6 L 20,10 L 25,2 Z", fillDisabled: true },
	{ svgPath: "M 8 8 L 25 25 L 8 42 M 20 8 L 37 25 L 20 42", centerX: 1, fillDisabled: true },
	{ svgPath: "M 42 8 L 25 25 L 42 42 M 30 8 L 13 25 L 30 42", centerX: 0, fillDisabled: true },
	{ svgPath: "M 42 42 L 25 25 L 9 42 M 9 29 L 25 13 L 42 30", centerX: 1, fillDisabled: true },
	{ svgPath: "M 42 8 L 25 25 L 8 8 M 8 20 L 25 37 L 42 20", centerX: 1, fillDisabled: true }
];

/**
 * The annotator's toolbar, grips and pop-ups.
 *
 * @ignore
 */
export class AnnotatorEditorTheme extends Theme {
	protected setupDefaultRules() {
		super.setupDefaultRules();

		const l = this._root.language;
		const ic = this._root.interfaceColors;
		const r = this.rule.bind(this);

		// Toolbar: floats over the chart, moved by its grip
		r("Container", ["annotator", "toolbar"]).setAll({
			exportable: false,
			paddingTop: 4,
			paddingBottom: 4,
			paddingLeft: 4,
			paddingRight: 4,
			interactive: true
		});

		{
			const rule = r("RoundedRectangle", ["annotator", "toolbar", "background"]);
			rule.setAll({
				fillOpacity: 1,
				strokeOpacity: 1,
				cornerRadiusTL: 6,
				cornerRadiusTR: 6,
				cornerRadiusBL: 6,
				cornerRadiusBR: 6,
				shadowBlur: 6,
				shadowOpacity: 0.15,
				shadowColor: color(0x000000)
			});
			setColor(rule, "fill", ic, "background");
			setColor(rule, "stroke", ic, "secondaryButton");
		}

		r("Container", ["annotator", "toolbarstyle"]).setAll({
			paddingTop: 3,
			paddingBottom: 3,
			paddingLeft: 3,
			paddingRight: 3
		});

		{
			const rule = r("RoundedRectangle", ["annotator", "toolbarstyle", "background"]);
			rule.setAll({
				fillOpacity: 0.5,
				cornerRadiusTL: 5,
				cornerRadiusTR: 5,
				cornerRadiusBL: 5,
				cornerRadiusBR: 5
			});
			setColor(rule, "fill", ic, "secondaryButton");
		}

		// a tool with more in a fly-out
		{
			const rule = r("Graphics", ["annotator", "flyoutmark"]);
			rule.setAll({
				x: p100,
				y: p100,
				fillOpacity: 0.8,
				forceInactive: true
			});
			setColor(rule, "fill", ic, "secondaryButtonText");
		}

		// text choices in a pop-up, all of one width
		r("Button", ["annotator", "choice"]).setAll({
			width: 56,
			paddingLeft: 0,
			paddingRight: 0
		});

		r("Label", ["annotator", "button", "choice"]).setAll({
			x: p50,
			centerX: p50
		});

		r("Button", ["annotator", "fontchoice"]).setAll({
			width: 96,
			paddingLeft: 0,
			paddingRight: 0
		});

		r("Label", ["annotator", "button", "fontchoice"]).setAll({
			x: p50,
			centerX: p50
		});

		r("Button", ["annotator", "flyoutitem"]).setAll({
			minWidth: 110
		});

		r("Label", ["annotator", "button", "flyoutitem"]).setAll({
			paddingLeft: 6
		});

		// labels of buttons of the same width as the icon buttons
		r("Label", ["annotator", "button", "fixedwidth"]).setAll({
			x: p50,
			centerX: p50,
			paddingLeft: 0,
			paddingRight: 0
		});

		r("Container", ["annotator", "grip"]).setAll({
			interactive: true,
			focusable: true,
			// movable with the arrow keys: a slider, so screen readers pass them on
			role: "slider",
			cursorOverStyle: "move"
		});

		{
			const rule = r("RoundedRectangle", ["annotator", "grip", "background"]);
			rule.setAll({
				cornerRadiusTL: 3,
				cornerRadiusTR: 3,
				cornerRadiusBL: 3,
				cornerRadiusBR: 3,
				// filled, or it can't be grabbed
				fillOpacity: 1
			});
			setColor(rule, "fill", ic, "background");
		}

		{
			const rule = r("RoundedRectangle", ["annotator", "grip", "background"]).states.create("hover", {
				fillOpacity: 0.2
			});
			setColor(rule, "fill", ic, "secondaryButtonHover");
		}

		r("Container", ["annotator", "grip"]).states.create("hover", {});

		{
			const rule = r("Graphics", ["annotator", "grip", "dots"]);
			rule.setAll({
				x: p50,
				y: p50,
				fillOpacity: 0.6,
				// the grip under them takes the pointer
				forceInactive: true
			});
			setColor(rule, "fill", ic, "secondaryButtonText");
		}

		// Buttons, as Gantt's, but more compact
		r("Button", ["annotator"]).setAll({
			height: 28,
			minWidth: 28,
			paddingTop: 0,
			paddingBottom: 0,
			paddingLeft: 6,
			paddingRight: 6,
			role: "button",
			tooltipY: p100
		});

		r("Button", ["annotator", "fixedwidth"]).setAll({
			width: 28,
			paddingLeft: 0,
			paddingRight: 0
		});

		{
			const rule = r("RoundedRectangle", ["annotator", "button", "background"]);
			setColor(rule, "fill", ic, "background");
			setColor(rule, "stroke", ic, "secondaryButton");
			rule.setAll({
				strokeOpacity: 1,
				fillOpacity: 1
			});
		}

		{
			const rule = r("RoundedRectangle", ["annotator", "button", "background"]).states.create("hover", {
				fillOpacity: 0.2
			});
			setColor(rule, "fill", ic, "secondaryButtonHover");
		}

		{
			const rule = r("RoundedRectangle", ["annotator", "button", "background"]).states.create("down", {
				stateAnimationDuration: 0,
				fillOpacity: 0.4
			});
			setColor(rule, "fill", ic, "secondaryButtonDown");
		}

		{
			const rule = r("RoundedRectangle", ["annotator", "button", "background"]).states.create("active", {
				fillOpacity: 0.3
			});
			setColor(rule, "fill", ic, "secondaryButtonActive");
		}

		// disabled: plain, with a faded icon
		{
			const rule = r("RoundedRectangle", ["annotator", "button", "background"]).states.create("disabled", {
				fillOpacity: 1
			});
			setColor(rule, "fill", ic, "background");
		}

		// The tool in use, and the pin when on, stand out: filled with the
		// primary color, also while hovered
		$array.each(["tool", "flyoutitem", "pin"], (tag) => {
			r("Button", ["annotator", tag]).states.create("hoverActive", {});
			$array.each(["active", "hoverActive"], (state) => {
				const background = r("RoundedRectangle", ["annotator", "button", "background", tag]).states.create(state, {
					fillOpacity: 1
				});
				setColor(background, "fill", ic, state == "active" ? "primaryButton" : "primaryButtonHover");
				setColor(background, "stroke", ic, "primaryButton");
				const icon = r("Graphics", ["annotator", "button", "icon", tag]).states.create(state, {});
				setColor(icon, "stroke", ic, "primaryButtonText");
				const label = r("Label", ["annotator", "button", tag]).states.create(state, {});
				setColor(label, "fill", ic, "primaryButtonText");
				const mark = r("Graphics", ["annotator", "flyoutmark"]).states.create(state, {});
				setColor(mark, "fill", ic, "primaryButtonText");
			});
		});

		r("Graphics", ["annotator", "button", "icon", "fixedwidth"]).setAll({
			x: p50,
			centerX: p50
		});

		{
			const rule = r("Graphics", ["annotator", "button", "icon"]);
			rule.setAll({
				y: p50,
				centerY: p50,
				scale: 0.8,
				strokeWidth: 1.75,
				fillOpacity: 0,
				strokeOpacity: 1
			});
			setColor(rule, "stroke", ic, "secondaryButtonText");
		}

		r("Graphics", ["annotator", "button", "icon"]).states.create("disabled", {
			strokeOpacity: 0.3
		});

		{
			const rule = r("Label", ["annotator", "button"]);
			rule.setAll({
				y: p50,
				centerY: p50,
				fontSize: "0.8em",
				populateText: false
			});
			setColor(rule, "fill", ic, "secondaryButtonText");
		}

		r("Label", ["annotator", "button"]).states.create("disabled", {
			fillOpacity: 0.3
		});

		// Actions in a pop-up, such as Clear all's
		r("Button", ["annotator", "popupaction"]).setAll({
			minWidth: 110
		});

		r("Label", ["annotator", "button", "popupaction"]).setAll({
			paddingLeft: 6
		});

		// what can't be undone stands out, in the negative color
		{
			const rule = r("RoundedRectangle", ["annotator", "button", "background", "danger"]);
			rule.setAll({ fillOpacity: 1 });
			setColor(rule, "fill", ic, "negative");
			setColor(rule, "stroke", ic, "negative");
			$array.each(["hover", "down"], (name) => {
				const state = rule.states.create(name, { fillOpacity: name == "hover" ? 0.85 : 1 });
				setColor(state, "fill", ic, "negative");
			});
		}

		{
			const rule = r("Graphics", ["annotator", "button", "icon", "danger"]);
			setColor(rule, "stroke", ic, "primaryButtonText");
		}

		{
			const rule = r("Label", ["annotator", "button", "danger"]);
			setColor(rule, "fill", ic, "primaryButtonText");
		}

		r("Button", ["annotator", "ok"]).setAll({
			tooltipText: l.translateAny("Done"),
			ariaLabel: l.translateAny("Done")
		});

		r("Button", ["annotator", "cancel"]).setAll({
			tooltipText: l.translateAny("Cancel"),
			ariaLabel: l.translateAny("Cancel")
		});

		// Pop-up lists of choices
		r("Container", ["annotator", "popup"]).setAll({
			exportable: false,
			layout: this._root.verticalLayout,
			paddingTop: 4,
			paddingBottom: 4,
			paddingLeft: 4,
			paddingRight: 4,
			interactive: true
		});

		{
			const rule = r("RoundedRectangle", ["annotator", "popup", "background"]);
			rule.setAll({
				fillOpacity: 1,
				strokeOpacity: 1,
				shadowBlur: 6,
				shadowOpacity: 0.2,
				shadowColor: color(0x000000)
			});
			setColor(rule, "fill", ic, "background");
			setColor(rule, "stroke", ic, "secondaryButton");
		}


		// Color swatches
		{
			const rule = r("RoundedRectangle", ["annotator", "swatch"]);
			rule.setAll({
				cornerRadiusTL: 3,
				cornerRadiusTR: 3,
				cornerRadiusBL: 3,
				cornerRadiusBR: 3,
				strokeOpacity: 1,
				strokeWidth: 1
			});
			setColor(rule, "stroke", ic, "secondaryButton");
		}

		// a color button: the color behind a glyph of what it is for, filling
		// the button (in its shape: corners set with the button's)
		r("Container", ["annotator", "colorswatch"]).setAll({
			position: "absolute",
			// the button under it takes the pointer
			forceInactive: true,
			width: p100,
			height: p100,
			x: 0,
			y: 0
		});

		{
			const rule = r("RoundedRectangle", ["annotator", "colorswatch", "background"]);
			rule.setAll({
				strokeOpacity: 1
			});
			setColor(rule, "stroke", ic, "secondaryButton");
		}

		r("Graphics", ["annotator", "checkers"]).setAll({
			forceInactive: true
		});

		r("Graphics", ["annotator", "colorglyph"]).setAll({
			x: p50,
			centerX: p50,
			y: p50,
			centerY: p50,
			scale: 0.8,
			strokeWidth: 2,
			fillOpacity: 0,
			strokeOpacity: 1
		});

		{
			const rule = r("Graphics", ["annotator", "nocolor"]);
			rule.setAll({
				x: p50,
				centerX: p50,
				y: p50,
				centerY: p50,
				strokeWidth: 1.5,
				strokeOpacity: 0.8
			});
			setColor(rule, "stroke", ic, "negative");
		}

		r("Container", ["annotator", "swatchitem"]).setAll({
			width: 22,
			height: 22,
			interactive: true,
			focusable: true,
			role: "button",
			cursorOverStyle: "pointer",
			setStateOnChildren: true
		});

		// without a hover state of its own, the item doesn't reset its swatch on rollout
		r("Container", ["annotator", "swatchitem"]).states.create("hover", {});

		{
			const rule = r("RoundedRectangle", ["annotator", "swatch", "swatchitem"]).states.create("hover", {
				strokeWidth: 2
			});
			setColor(rule, "stroke", ic, "secondaryButtonText");
		}

		{
			const rule = r("RoundedRectangle", ["annotator", "swatch", "swatchitem"]).states.create("active", {
				strokeWidth: 2
			});
			setColor(rule, "stroke", ic, "primaryButton");
		}

		// "No color", "More colors": as wide as the swatches
		r("Button", ["annotator", "popupwide"]).setAll({
			width: 8 * 22 + 7 * 3,
			height: 30
		});

		r("Label", ["annotator", "button", "popupwide"]).setAll({
			x: p50,
			centerX: p50
		});

		// Grips of the selected annotation
		r("Container", ["annotator", "handles"]).setAll({
			exportable: false
		});

		{
			const rule = r("Circle", ["annotator", "handle"]);
			rule.setAll({
				radius: 5,
				strokeWidth: 1.5,
				fillOpacity: 1,
				strokeOpacity: 1,
				interactive: true,
				cursorOverStyle: "move"
			});
			setColor(rule, "fill", ic, "background");
			setColor(rule, "stroke", ic, "primaryButton");
		}

		{
			const rule = r("Circle", ["annotator", "handle"]).states.create("hover", {
				scale: 1.3
			});
			setColor(rule, "fill", ic, "primaryButton");
		}

		r("Circle", ["annotator", "handle", "rotate"]).setAll({
			cursorOverStyle: "grab"
		});

		{
			const rule = r("Graphics", ["annotator", "outline"]);
			rule.setAll({
				strokeWidth: 1,
				strokeDasharray: [4, 3],
				strokeOpacity: 1,
				fillOpacity: 0
			});
			setColor(rule, "stroke", ic, "primaryButton");
		}

		r("Rectangle", ["annotator", "surface"]).setAll({
			exportable: false,
			fill: color(0x000000),
			fillOpacity: 0,
			interactive: true,
			cursorOverStyle: "crosshair"
		});

		r("EditableLabel", ["annotator"]).setAll({
			exportable: false,
			multiLine: true,
			editOn: "none"
		});
	}
}
