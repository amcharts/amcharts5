import type { Color } from "../util/Color";
import type { Percent } from "../util/Percent";
import type { IText } from "./backend/Renderer";
import type { IBounds } from "../util/IBounds";
import type { DataItem, IComponentDataItem } from "./Component";
import type { NumberFormatter } from "../util/NumberFormatter";
import type { DateFormatter } from "../util/DateFormatter";
import type { DurationFormatter } from "../util/DurationFormatter";
import type { Gradient } from "../render/gradients/Gradient";

import { Sprite, ISpriteSettings, ISpritePrivate } from "./Sprite";
import { populateString } from "../util/PopulateString";
import { TextFormatter } from "../util/TextFormatter";

import * as $array from "../util/Array";
import * as $utils from "../util/Utils";
import { Disposer } from "../util/Disposer";

/**
 * @ignore Text is an internal class. Use Label instead.
 */
export interface ITextSettings extends ISpriteSettings {
	text?: string;
	fill?: Color;

	/**
	 * Fill gradient.
	 *
	 * @see {@link https://docs.amcharts.com/v5/concepts/colors-gradients-and-patterns/gradients/} for more information
	 * @since 5.10.1
	 */
	fillGradient?: Gradient;

	fillOpacity?: number;
	textAlign?: "start" | "end" | "left" | "right" | "center";
	fontFamily?: string;
	fontSize?: string | number;
	fontWeight?: "normal" | "bold" | "bolder" | "lighter" | "100" | "200" | "300" | "400" | "500" | "600" | "700" | "800" | "900"
	fontStyle?: "normal" | "italic" | "oblique";
	fontVariant?: "normal" | "small-caps";
	textDecoration?: "underline" | "line-through";
	shadowColor?: Color | null;
	shadowBlur?: number;
	shadowOffsetX?: number;
	shadowOffsetY?: number;
	shadowOpacity?: number;
	// leading?: number;
	// letterSpacing?: number;
	lineHeight?: Percent | number;
	baselineRatio?: number;
	// stroke?: number;
	// strokeThickness?: number;
	// trim?: number;
	// wordWrap?: boolean;
	opacity?: number;
	direction?: "ltr" | "rtl";
	textBaseline?: "top" | "hanging" | "middle" | "alphabetic" | "ideographic" | "bottom";
	oversizedBehavior?: "none" | "hide" | "fit" | "wrap" | "wrap-no-break" | "truncate";
	breakWords?: boolean;
	ellipsis?: string;
	minScale?: number;
	populateText?: boolean;
	ignoreFormatting?: boolean;
	maxChars?: number;
}

/**
 * @ignore
 */
export interface ITextPrivate extends ISpritePrivate {

	/**
	 * @ignore
	 */
	tooltipElement?: HTMLDivElement;

}

/**
 * @ignore Text is an internal class. Use Label instead.
 */
export class Text extends Sprite {

	declare public _settings: ITextSettings;
	declare public _privateSettings: ITextPrivate;

	public textStyle = this._root._renderer.makeTextStyle();

	public _display: IText = this._root._renderer.makeText("", this.textStyle);

	protected _textStyles: Array<keyof ITextSettings> = [
		"textAlign",
		"fontFamily",
		"fontSize",
		"fontStyle",
		"fontWeight",
		"fontStyle",
		"fontVariant",
		"textDecoration",
		"shadowColor",
		"shadowBlur",
		"shadowOffsetX",
		"shadowOffsetY",
		"shadowOpacity",
		// "leading",
		// "letterSpacing",
		"lineHeight",
		"baselineRatio",
		//"padding",
		// "stroke",
		// "strokeThickness",
		// "trim",
		// "wordWrap",
		"direction",
		"textBaseline",
		"oversizedBehavior",
		"breakWords",
		"ellipsis",
		"minScale",
		"maxChars"
	];

	protected _originalScale: number | undefined;

	public static className: string = "Text";
	public static classNames: Array<string> = Sprite.classNames.concat([Text.className]);

	public _updateBounds(): void {
		if (!this.get("text")) {

			let newBounds: IBounds = {
				left: 0,
				right: 0,
				top: 0,
				bottom: 0,
			};
			this._adjustedLocalBounds = newBounds;
		}
		else {
			super._updateBounds();
			let fillGradient = this.get("fillGradient");
			if (fillGradient) {
				this._display.style.fill = fillGradient.getFill(this);
			}
		}
	}

	public _changed() {
		super._changed();

		this._display.clear();

		let textStyle = <any>this.textStyle;

		if (this.isDirty("opacity")) {
			let opacity = this.get("opacity", 1);
			this._display.alpha = opacity;
		}

		if (this.isDirty("text") || this.isDirty("populateText")) {
			this._display.text = this._getText();

			this.markDirtyBounds();
			if (this.get("role") == "tooltip") {
				this._root.updateTooltip(this);
			}
		}

		if (this.isPrivateDirty("tooltipElement")) {
			const tooltipElement = this.getPrivate("tooltipElement");
			if (tooltipElement) {
				this._disposers.push(new Disposer(() => {
					this._root._removeTooltipElement(this);
				}));
			}
		}

		if (this.isDirty("width")) {
			textStyle.wordWrapWidth = this.width();
			this.markDirtyBounds();
		}

		if (this.isDirty("oversizedBehavior")) {
			textStyle.oversizedBehavior = this.get("oversizedBehavior", "none");
			this._display.invalidateVisibility();
			this.markDirtyBounds();
		}

		if (this.isDirty("breakWords")) {
			textStyle.breakWords = this.get("breakWords");
			this.markDirtyBounds();
		}

		if (this.isDirty("ellipsis")) {
			textStyle.ellipsis = this.get("ellipsis");
			this.markDirtyBounds();
		}

		if (this.isDirty("ignoreFormatting")) {
			textStyle.ignoreFormatting = this.get("ignoreFormatting", false);
			this.markDirtyBounds();
		}

		if (this.isDirty("minScale")) {
			textStyle.minScale = this.get("minScale", 0);
			this.markDirtyBounds();
		}

		if (this.isDirty("fill") || this.isDirty("fillGradient")) {
			const fill = this.get("fill");
			const fillGradient = this.get("fillGradient");
			const fillOpacity = this.get("fillOpacity");
			if (fillGradient) {
				if (fill) {
					const stops = fillGradient.get("stops", []);
					if (stops.length) {
						$array.each(stops, (stop: any) => {
							if ((!stop.color || stop.colorInherited) && fill) {
								stop.color = fill;
								stop.colorInherited = true;
							}

							if (stop.opacity == null || stop.opacityInherited) {
								stop.opacity = fillOpacity;
								stop.opacityInherited = true;
							}
						})
					}
				}
				textStyle.fill = fillGradient.getFill(this);
			}
			else if (fill) {
				textStyle.fill = fill;
			}
		}

		if (this.isDirty("fillOpacity")) {
			textStyle.fillOpacity = this.get("fillOpacity", 1);
		}

		if (this.isDirty("maxWidth") || this.isPrivateDirty("maxWidth")) {
			textStyle.maxWidth = this.get("maxWidth", this.getPrivate("maxWidth"));
			this.markDirtyBounds();
		}

		if (this.isDirty("maxHeight") || this.isPrivateDirty("maxHeight")) {
			textStyle.maxHeight = this.get("maxHeight", this.getPrivate("maxHeight"));
			this.markDirtyBounds();
		}

		$array.each(this._textStyles, (styleName) => {
			if (this._dirty[styleName]) {
				textStyle[styleName] = this.get(styleName);
				this.markDirtyBounds();
			}
		})

		// Without a direction of its own, text takes the root's, so it is drawn and measured the same way
		const direction = this._direction();
		if (textStyle.direction !== direction) {
			textStyle.direction = direction;
			this.markDirtyBounds();
		}

		textStyle["fontSize"] = this.get("fontSize");
		textStyle["fontFamily"] = this.get("fontFamily");
		this._display.style = textStyle;

		if (this.isDirty("role") && this.get("role") == "tooltip") {
			this._root.updateTooltip(this);
		}
	}

	public _getText(): string {
		let text = this.get("text", "");
		if (this.get("populateText")) {
			text = populateString(this, text);
		}
		return text && this.get("maxChars") ? this._cutText(text) : text;
	}

	// Cuts the text to `maxChars`. Formatting codes, such as `[bold]`, stay and don't count
	protected _cutText(text: string): string {
		const ellipsis = this.get("ellipsis", "...");
		const cut = (text: string) => $utils.truncateTextWithEllipsis(text, this.get("maxChars", 0), this.get("breakWords"), ellipsis);

		if (text.indexOf("[") == -1 || this.get("ignoreFormatting")) {
			return cut(text);
		}

		const chunks = TextFormatter.chunk(text);
		const visible = $array.map(chunks, (chunk) => chunk.type == "format" ? "" : chunk.text).join("");
		const shown = cut(visible);
		if (shown === visible) {
			return text;
		}

		let left = shown.length - ellipsis.length;
		let result = "";
		$array.eachContinue(chunks, (chunk) => {
			if (chunk.type == "format") {
				result += chunk.text;
			}
			else {
				const part = chunk.text.substring(0, left);
				left -= part.length;
				result += part.replace(/[\[\]]/g, "$&$&");
			}
			return left > 0;
		});
		return result + ellipsis;
	}

	public _getAccessibleText(): string {
		const ariaLabel = this.get("ariaLabel");
		if (ariaLabel !== undefined) {
			return this.get("populateText") ? populateString(this, ariaLabel) : ariaLabel;
		}
		return this._getText();
	}

	/**
	 * Bounds of the lines drawn. Wrapped or truncated text takes all of
	 * `maxWidth` in its bounds; its lines may be narrower, or wider where a
	 * word can't be wrapped.
	 *
	 * @ignore
	 */
	public _drawnBounds(): IBounds {
		const bounds = this.localBounds();
		const display: any = this._display;
		const lines: Array<{ left: number, right: number }> | undefined = display._textInfo;
		let left = bounds.left;
		let right = bounds.right;
		if (lines && lines.length && display.textVisible && right > left) {
			let l = 0;
			let r = 0;
			$array.each(lines, (line) => {
				l = Math.max(l, line.left);
				r = Math.max(r, line.right);
			});
			// right-to-left text runs the other way from its x, except with `left` or `right`, which are sides
			const align = this.get("textAlign");
			const mirror = this._direction() == "rtl" && align != "left" && align != "right";
			left = mirror ? -r : -l;
			right = mirror ? l : r;
			if (!(right > left)) {
				left = bounds.left;
				right = bounds.right;
			}
		}
		return { left: left, right: right, top: bounds.top, bottom: bounds.bottom };
	}

	/**
	 * The text's direction: its own, else the root's (its `direction`, or the
	 * chart element's).
	 *
	 * @ignore
	 */
	public _direction(): "ltr" | "rtl" {
		const direction: "ltr" | "rtl" | undefined = this.get("direction");
		return direction || this._root._direction();
	}

	/**
	 * Global bounds of the lines drawn, see `_drawnBounds()`.
	 *
	 * @ignore
	 */
	public _drawnGlobalBounds(): IBounds {
		return this._toGlobalBounds(this._drawnBounds());
	}

	/**
	 * Forces the text to be re-evaluated and re-populated.
	 */
	public markDirtyText(): void {
		this._display.text = this._getText();
		if (this.get("role") == "tooltip") {
			this._root.updateTooltip(this);
		}
		this.markDirtyBounds();
		this.markDirty();
	}

	public _setDataItem(dataItem?: DataItem<IComponentDataItem>): void {
		super._setDataItem(dataItem);
		if (this.get("populateText")) {
			this.markDirtyText();
		}
	}

	public getNumberFormatter(): NumberFormatter {
		if (this.parent) {
			return this.parent.getNumberFormatter();
		}
		else {
			return super.getNumberFormatter();
		}
	}

	public getDateFormatter(): DateFormatter {
		if (this.parent) {
			return this.parent.getDateFormatter();
		}
		else {
			return super.getDateFormatter();
		}
	}

	public getDurationFormatter(): DurationFormatter {
		if (this.parent) {
			return this.parent.getDurationFormatter();
		}
		else {
			return super.getDurationFormatter();
		}
	}
}
