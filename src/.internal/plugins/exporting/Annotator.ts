import type { IPoint } from "../../core/util/IPoint";
import type { IBounds } from "../../core/util/IBounds";
import type { IAnnotation, IAnnotationPin, IAnnotationPoint, AnnotationTool, IAnnotatorIcon, AnnotatorButton } from "./annotator/AnnotationTypes";
import type { IPinResolver } from "./annotator/AnnotationPins";
import type { AnnotatorEditor } from "./annotator/AnnotatorEditor";
import type { AnnotationElement } from "./annotator/AnnotationElement";
import type { IMarkerState } from "./annotator/MarkerState";
import type { Sprite } from "../../core/render/Sprite";

import { Entity, IEntitySettings, IEntityPrivate, IEntityEvents } from "../../core/util/Entity"
import { Container } from "../../core/render/Container";
import { Color } from "../../core/util/Color";
import { parseColor, TOOL_NAMES, ORDER_ANNOTATIONS } from "./annotator/Utils";
import { AnnotatorDefaultTheme } from "./annotator/AnnotatorDefaultTheme";
import { findTargets, getTarget, targetRef } from "./annotator/AnnotationTargets";
import { p100 } from "../../core/util/Percent";

import * as $array from "../../core/util/Array";
import * as $object from "../../core/util/Object";
import * as $type from "../../core/util/Type";
import * as $utils from "../../core/util/Utils";


export interface IAnnotatorSettings extends IEntitySettings {

	/**
	 * Layer the annotations are drawn on, above the chart.
	 *
	 * @default 1000
	 */
	layer?: number;

	/**
	 * The annotations. Setting it draws them, e.g. to restore annotations
	 * saved earlier. It is updated when annotation mode closes.
	 *
	 * @since 5.25.0
	 */
	annotations?: Array<IAnnotation>;

	/**
	 * What new annotations are pinned to:
	 *
	 * * `"chart"` - what is under them: values of an XY chart's axes, a place on
	 *   a map, a pie slice, or a hierarchy or flow node. They then move,
	 *   resize and zoom with it. Where there is nothing to pin to, they stay
	 *   where they are on the chart's area.
	 * * `"screen"` - where they are on the chart's area.
	 *
	 * The user can switch it in the toolbar.
	 *
	 * @default "chart"
	 * @since 5.25.0
	 */
	pinTo?: "chart" | "screen";

	/**
	 * How the toolbar is laid out when annotation mode opens: in rows along the
	 * chart's top, or in a column by its left edge. `"auto"` picks a column if
	 * the chart is taller than it is wide, and rows otherwise.
	 *
	 * The user can switch it, move the toolbar by its grip, and collapse it by
	 * clicking the grip.
	 *
	 * @default "auto"
	 * @since 5.25.0
	 */
	toolbarLayout?: "horizontal" | "vertical" | "auto";

	/**
	 * Buttons in the toolbar besides the tools, in their usual places:
	 *
	 * * `"pin"` - pins new annotations to the chart or to the screen.
	 * * `"undo"`, `"redo"`.
	 * * `"delete"` - removes the selected annotation.
	 * * `"clear"` - removes all annotations, once confirmed.
	 * * `"layout"` - lays the toolbar out in rows or in a column.
	 * * `"done"` - closes annotation mode, keeping the changes.
	 * * `"cancel"` - closes annotation mode, dropping the changes.
	 *
	 * @default ["pin", "undo", "redo", "delete", "clear", "layout", "done"]
	 * @since 5.25.0
	 */
	buttons?: Array<AnnotatorButton>;

	/**
	 * What ESC does in annotation mode, once nothing is selected:
	 *
	 * * `"save"` - closes it, keeping the changes.
	 * * `"cancel"` - closes it, dropping the changes.
	 * * `"none"` - nothing.
	 *
	 * @default "save"
	 * @since 5.25.0
	 */
	escapeAction?: "save" | "cancel" | "none";

	/**
	 * Icons the icon tool offers. The stock chart's arrows and icons if not
	 * set.
	 *
	 * @since 5.25.0
	 */
	icons?: Array<IAnnotatorIcon>;

	/**
	 * Tools in the toolbar, in this order.
	 *
	 * @default ["rectangle", "ellipse", "highlight", "cover", "line", "arrow", "curve", "measure", "polyline", "freehand", "text", "callout", "caption", "icon"]
	 * @since 5.25.0
	 */
	tools?: Array<AnnotationTool>;

	/**
	 * Colors offered in the toolbar.
	 *
	 * @since 5.25.0
	 */
	colors?: Array<Color>;

	/**
	 * Line color of new annotations.
	 *
	 * @since 5.25.0
	 */
	stroke?: Color;

	/**
	 * Fill color of new ellipses that are filled and of callouts. The chart's
	 * background color by default.
	 *
	 * @since 5.25.0
	 */
	fill?: Color;

	/**
	 * Text color of new annotations.
	 *
	 * @since 5.25.0
	 */
	textColor?: Color;

	/**
	 * Color of new highlights.
	 *
	 * @since 5.25.0
	 */
	highlightColor?: Color;

	/**
	 * Opacity of new highlights.
	 *
	 * @default 0.5
	 * @since 5.25.0
	 */
	highlightOpacity?: number;

	/**
	 * Line width of new annotations.
	 *
	 * @default 3
	 * @since 5.25.0
	 */
	strokeWidth?: number;

	/**
	 * Line widths offered in the toolbar.
	 *
	 * @default [1, 2, 3, 5, 10]
	 * @since 5.25.0
	 */
	strokeWidths?: Array<number>;

	/**
	 * Dash pattern of new annotations.
	 *
	 * @since 5.25.0
	 */
	strokeDasharray?: Array<number>;

	/**
	 * Dash patterns offered in the toolbar. An empty one is a solid line.
	 *
	 * @default [[], [3, 3], [12, 3], [9, 6, 3, 6]]
	 * @since 5.25.0
	 */
	strokeDasharrays?: Array<Array<number>>;

	/**
	 * Opacities offered in the toolbar.
	 *
	 * @default [0.1, 0.25, 0.5, 0.75, 1]
	 * @since 5.25.0
	 */
	opacitySteps?: Array<number>;

	/**
	 * Font family of new annotations. The chart's if not set.
	 *
	 * @since 5.25.0
	 */
	fontFamily?: string;

	/**
	 * Font families offered in the toolbar.
	 *
	 * @since 5.25.0
	 */
	fontFamilies?: Array<string>;

	/**
	 * Font size of new annotations.
	 *
	 * @default 16
	 * @since 5.25.0
	 */
	fontSize?: number;

	/**
	 * Font sizes offered in the toolbar.
	 *
	 * @default [12, 16, 20, 28, 40]
	 * @since 5.25.0
	 */
	fontSizes?: Array<number>;

	/**
	 * Text of a new text or callout.
	 *
	 * @since 5.25.0
	 */
	defaultText?: string;

	/**
	 * Text of a new caption.
	 *
	 * @since 5.25.0
	 */
	captionText?: string;

	/**
	 * Hides the grip that rotates an annotation.
	 *
	 * @default false
	 * @since 5.25.0
	 */
	disableRotation?: boolean;

	/**
	 * Annotations in the format of marker.js 2, which earlier versions used.
	 * Setting it draws them. When annotation mode closes, the annotations are
	 * also written here in that format, so setups that save it keep working.
	 *
	 * Use `annotations` instead: only it keeps what annotations are pinned to.
	 *
	 * @deprecated Use `annotations`
	 */
	markerState?: any;

	/**
	 * Settings of marker.js 2, which earlier versions used. Those that have
	 * an equivalent are applied, e.g. `defaultColorSet` as `colors` and
	 * `defaultStrokeWidth` as `strokeWidth`.
	 *
	 * @deprecated Use the Annotator's own settings
	 * @since 5.7.4
	 */
	markerSettings?: { [index: string]: any };

	/**
	 * Toolbar styles of marker.js 2, which earlier versions used. Colors of
	 * the toolbar and toolbox are applied.
	 *
	 * @deprecated Use a theme
	 * @since 5.7.5
	 */
	markerStyleSettings?: { [index: string]: any };

}

export interface IAnnotatorPrivate extends IEntityPrivate {

	/**
	 * `true` while annotation mode is open.
	 */
	isOpen?: boolean;

}

export interface IAnnotatorEvents extends IEntityEvents {

	/**
	 * Annotation mode opened.
	 *
	 * @since 5.25.0
	 */
	opened: {};

	/**
	 * Annotation mode closed. `cancelled` is `true` if the changes were
	 * discarded.
	 *
	 * @since 5.25.0
	 */
	closed: { cancelled: boolean };

	/**
	 * The user changed the annotations.
	 *
	 * @since 5.25.0
	 */
	annotationschanged: {};

}

/**
 * Drawing annotations and the toolbar, loaded when first needed.
 */
type AnnotatorLib = typeof import("./annotator/AnnotatorLib");

/**
 * One annotation as drawn.
 *
 * @ignore
 */
export interface IAnnotatorItem {
	annotation: IAnnotation;
	element: AnnotationElement;
	resolver?: IPinResolver;
	retryAt?: number;
	dirty: boolean;
	// of points with their own pins, by the pin as JSON
	pointResolvers?: { [pin: string]: { resolver?: IPinResolver, retryAt?: number } };
}

const MARKER_SETTINGS: { [key: string]: (annotator: Annotator, value: any) => void } = {
	defaultColorSet: (a, v) => a._setFromLegacy("colors", $type.isArray(v) ? $array.map(v, (c) => toColor(c)).filter((c) => !!c) as Array<Color> : undefined),
	defaultColor: (a, v) => { a._setFromLegacy("stroke", toColor(v)); a._setFromLegacy("textColor", toColor(v)); },
	defaultFillColor: (a, v) => a._setFromLegacy("fill", toColor(v)),
	defaultHighlightColor: (a, v) => a._setFromLegacy("highlightColor", toColor(v)),
	defaultHighlightOpacity: (a, v) => a._setFromLegacy("highlightOpacity", v),
	defaultStrokeWidth: (a, v) => a._setFromLegacy("strokeWidth", v),
	defaultStrokeWidths: (a, v) => a._setFromLegacy("strokeWidths", v),
	defaultStrokeDasharray: (a, v) => a._setFromLegacy("strokeDasharray", toDash(v)),
	defaultStrokeDasharrays: (a, v) => a._setFromLegacy("strokeDasharrays", $type.isArray(v) ? $array.map(v, (d) => toDash(d) || []) : undefined),
	defaultOpacitySteps: (a, v) => a._setFromLegacy("opacitySteps", v),
	defaultFontFamily: (a, v) => a._setFromLegacy("fontFamily", v),
	defaultFontFamilies: (a, v) => a._setFromLegacy("fontFamilies", v),
	defaultText: (a, v) => a._setFromLegacy("defaultText", v),
	defaultCaptionText: (a, v) => a._setFromLegacy("captionText", v),
	disableRotation: (a, v) => a._setFromLegacy("disableRotation", v)
};

// marker.js settings that have nothing to do here any more
const MARKER_SETTINGS_IGNORED = ["defaultStrokeColor", "displayMode", "popupMargin", "newFreehandMarkerOnPointerUp", "defaultColorsFollowCurrentColors", "freehandPixelRatio", "uiOffsetTop", "uiOffsetLeft", "defaultCaptionFontSize", "wrapText"];

const MARKER_STYLE_SETTINGS = ["toolbarBackgroundColor", "toolbarBackgroundHoverColor", "toolbarColor", "toolboxColor", "toolboxAccentColor", "toolboxBackgroundColor", "hideToolbar", "hideToolbox", "undoButtonVisible", "redoButtonVisible", "clearButtonVisible", "selectButtonColor", "deleteButtonColor", "okButtonColor", "closeButtonColor"];
const MARKER_STYLE_SETTINGS_IGNORED = ["canvasBackgroundColor", "toolbarHeight", "notesButtonVisible", "zoomButtonVisible", "zoomOutButtonVisible", "resultButtonBlockVisible", "toolbarStyleColorsClassName", "toolbarOverflowBlockStyleColorsClassName", "toolbarButtonStyleColorsClassName", "toolbarActiveButtonStyleColorsClassName", "toolbarActiveButtonStyleColorsClassName", "toolboxStyleColorsClassName", "toolboxButtonStyleColorsClassName", "toolboxActiveButtonStyleColorsClassName", "toolboxButtonRowStyleColorsClassName", "toolboxPanelRowStyleColorsClassName", "logoPosition", "zIndex"];

function toColor(value: any): Color | undefined {
	if (value instanceof Color) {
		return value;
	}
	const parsed = parseColor(value);
	return parsed ? parsed.color : undefined;
}

function toDash(value: any): Array<number> | undefined {
	if ($type.isArray(value)) {
		return value as Array<number>;
	}
	if ($type.isString(value)) {
		const parts = value.trim() === "" ? [] : $array.map(value.trim().split(/[\s,]+/), (p) => parseFloat(p));
		return parts.some((p) => isNaN(p)) ? undefined : parts;
	}
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value));
}

const warned: { [key: string]: boolean } = {};

/**
 * @ignore
 */
export function warnOnce(message: string): void {
	if (!warned[message]) {
		warned[message] = true;
		console.warn("Annotator: " + message);
	}
}

/**
 * Lets the user draw annotations over the chart: shapes, lines, arrows, text
 * and callouts. They are drawn as part of the chart, so they are exported
 * with it.
 *
 * Annotations can be pinned to what is under them, so they move and zoom
 * with it: values of an XY chart's axes, a place on a map, a pie slice, or a
 * hierarchy or flow node.
 *
 * @see {@link https://docs.amcharts.com/v5/concepts/exporting/annotator/} for more info
 */
export class Annotator extends Entity {
	public static className: string = "Annotator";
	public static classNames: Array<string> = Entity.classNames.concat([Annotator.className]);

	declare public _settings: IAnnotatorSettings;
	declare public _privateSettings: IAnnotatorPrivate;
	declare public _events: IAnnotatorEvents;

	/**
	 * Layer container with the annotations, and the toolbar while annotation
	 * mode is open.
	 */
	public container!: Container;

	/**
	 * Container with the annotations.
	 */
	public annotationsContainer!: Container;

	/**
	 * @ignore
	 */
	public _items: Array<IAnnotatorItem> = [];

	/**
	 * @ignore
	 */
	public _editor?: AnnotatorEditor;

	protected _lib?: AnnotatorLib;
	protected _libLoading?: Promise<AnnotatorLib>;
	// what to draw once the code for it has loaded
	protected _pendingAnnotations?: Array<IAnnotation>;
	protected _pendingMarkerState: boolean = false;
	// What the Annotator itself last wrote to these, so it is not read back in
	protected _ownAnnotations?: Array<IAnnotation>;
	protected _ownMarkerState?: any;
	protected _scope?: Container;
	protected _markerArea?: any;
	protected _renderListeners: Array<(event: any) => void> = [];
	protected _closeListeners: Array<(event: any) => void> = [];

	protected _afterNew() {
		const theme = AnnotatorDefaultTheme.new(this._root);
		this._defaultThemes.push(theme);
		// no parent to get the themes from
		super._afterNewApplyThemes();
		this._setRawDefault("layer", 1000);
		this._root.addDisposer(this);
		this._root._serializedPlugins.push(this);

		this.container = this._root.container.children.push(Container.new(this._root, {
			width: p100,
			height: p100,
			layer: this.get("layer"),
			// annotations don't get in the way of the chart, except while editing
			forceInactive: true,
			isMeasured: false
		}));
		// for the toolbar and the rest inside
		this.container._defaultThemes.push(theme);

		this.annotationsContainer = this.container.children.push(Container.new(this._root, {
			isMeasured: false
		}));

		this._disposers.push(this._root.events.on("frameended", () => {
			this._updateItems();
		}));

		// what was last focused in the chart: where an annotation made by
		// keyboard goes
		if ($utils.supports("keyboardevents")) {
			this._disposers.push($utils.addEventListener(document, "focusin", () => {
				// the chart has taken the focus once the event is through
				setTimeout(() => {
					const focused: Sprite | undefined = (this._root as any)._focusedSprite;
					if (focused && !this.isDisposed() && !this._isOwn(focused)) {
						this._lastChartFocus = focused;
					}
				}, 0);
			}));
		}

		if (this.get("markerSettings")) {
			this._applyMarkerSettings();
		}
		if (this.get("markerStyleSettings")) {
			this._checkMarkerStyleSettings();
		}
		if (this.get("annotations")) {
			this._setItems(this.get("annotations")!);
		}
		else if (this.get("markerState")) {
			this._importMarkerState();
		}
	}

	public _beforeChanged() {
		super._beforeChanged();

		if (this.isDirty("layer")) {
			this.container.set("layer", this.get("layer"));
		}

		if (this.isDirty("markerSettings")) {
			this._applyMarkerSettings();
		}

		if (this.isDirty("markerStyleSettings")) {
			this._checkMarkerStyleSettings();
		}

		if (this.isDirty("annotations") && this.get("annotations") !== this._ownAnnotations) {
			this._setItems(this.get("annotations", []) as Array<IAnnotation>);
		}
		else if (this.isDirty("markerState") && this.get("markerState") !== this._ownMarkerState) {
			this._importMarkerState();
		}
	}

	/**
	 * @ignore
	 */
	public _setFromLegacy<Key extends keyof IAnnotatorSettings>(key: Key, value: IAnnotatorSettings[Key]): void {
		// not over a setting the user gave themselves
		if (value !== undefined && (!this.isUserSetting(key) || this.isComputedSetting(key))) {
			this._setCRaw(key, value as any);
		}
	}

	/**
	 * @ignore
	 */
	public _applyMarkerSettings(): void {
		$object.each(this.get("markerSettings", {}), (key: any, value) => {
			const apply = MARKER_SETTINGS[key];
			if (apply) {
				apply(this, value);
			}
			else if (MARKER_SETTINGS_IGNORED.indexOf(key) === -1) {
				warnOnce("markerSettings." + key + " is not supported any more.");
			}
		});
	}

	protected _checkMarkerStyleSettings(): void {
		$object.each(this.get("markerStyleSettings", {}), (key: any) => {
			if (MARKER_STYLE_SETTINGS.indexOf(key) === -1 && MARKER_STYLE_SETTINGS_IGNORED.indexOf(key) === -1) {
				warnOnce("markerStyleSettings." + key + " is not supported any more.");
			}
		});
	}

	/**
	 * Loads the code that draws annotations and the toolbar.
	 *
	 * @ignore
	 */
	public _loadLib(): Promise<AnnotatorLib> {
		if (!this._libLoading) {
			this._libLoading = import(/* webpackChunkName: "annotator" */ "./annotator/AnnotatorLib").then((lib) => {
				this._lib = lib;
				if (!this.isDisposed()) {
					if (this._pendingMarkerState) {
						this._importMarkerState();
					}
					else if (this._pendingAnnotations) {
						this._setItems(this._pendingAnnotations);
					}
				}
				this._pendingMarkerState = false;
				this._pendingAnnotations = undefined;
				return lib;
			});
		}
		return this._libLoading;
	}

	protected _importMarkerState(): void {
		const lib = this._lib;
		if (!lib) {
			this._pendingMarkerState = true;
			this._loadLib();
			return;
		}
		this._pendingMarkerState = false;
		const annotations = lib.fromMarkerState(this.get("markerState"));
		this._ownAnnotations = annotations;
		this.set("annotations", annotations);
		this._setItems(annotations);
	}

	/**
	 * Container that annotations' `pin.target` indexes count in.
	 *
	 * @ignore
	 */
	public _getScope(): Container {
		const scope = this._scope;
		return scope && !scope.isDisposed() ? scope : this._root.container;
	}

	/**
	 * Replaces what is drawn with `annotations`.
	 *
	 * @ignore
	 */
	public _setItems(annotations: Array<IAnnotation>): void {
		if (!this._lib) {
			this._pendingMarkerState = false;
			this._pendingAnnotations = clone(annotations);
			if (annotations.length) {
				this._loadLib();
			}
			return;
		}
		$array.each(this._items, (item) => {
			item.element.dispose();
		});
		this._items = [];
		$array.each(annotations, (annotation) => {
			if (annotation && $type.isArray(annotation.points)) {
				this._addItem(clone(annotation));
			}
		});
	}

	/**
	 * @ignore
	 */
	/**
	 * What was last focused in the chart, outside the annotations.
	 *
	 * @ignore
	 */
	public _lastChartFocus?: Sprite;

	// Part of the annotations or their toolbar
	protected _isOwn(sprite: Sprite): boolean {
		let parent: Sprite | undefined = sprite;
		while (parent) {
			if (parent === this.container) {
				return true;
			}
			parent = parent.parent;
		}
		return false;
	}

	/**
	 * What screen readers hear for an annotation: its `ariaLabel`, or its
	 * tool's name and its text, and what it is pinned to (a slice, a node, a
	 * data item). While editing, every annotation is a TAB stop, moved by the
	 * arrow keys; otherwise only one that says something.
	 *
	 * @ignore
	 */
	public _updateA11y(item: IAnnotatorItem): void {
		const annotation = item.annotation;
		const element = item.element;
		const language = this._root.language;
		const tool = annotation.tool || annotation.shape;
		const text = $type.isString(annotation.text) ? annotation.text.replace(/\s+/g, " ").trim() : "";
		const own = $type.isString(annotation.ariaLabel) ? annotation.ariaLabel : undefined;
		const name = own != null ? own : language.translateAny(TOOL_NAMES[tool] || "") + (text ? ": " + text : "");

		// what it is pinned to, by name: a line's ends may be on two things
		const targets: Array<string> = [];
		if (this._lib) {
			const scope = findTargets(this._getScope());
			$array.each([annotation.pin].concat($array.map(annotation.points, (point) => point.pin)), (pin) => {
				const pinName = pin ? this._lib!.pinName(scope, pin) : undefined;
				if (pinName && targets.indexOf(pinName) === -1) {
					targets.push(pinName);
				}
			});
		}
		const on = targets.join(", ");

		const order = ORDER_ANNOTATIONS + this._items.indexOf(item);
		if (this.isOpen()) {
			element.setAll({
				focusable: true,
				role: "slider",
				ariaLabel: name,
				// not on a slice, node or data item: what it moves with
				ariaValueText: on || language.translateAny(annotation.pin ? "Pinned to the chart" : "Pinned to the screen"),
				tabindexOrder: order
			});
		}
		else {
			const readable = own != null ? own !== "" : (text !== "" || on !== "");
			element.setAll({
				focusable: readable,
				role: "img",
				ariaLabel: readable ? (own == null && on ? name + " (" + on + ")" : name) : undefined,
				ariaValueText: undefined,
				tabindexOrder: order
			});
		}
	}

	/**
	 * @ignore
	 */
	public _updateAllA11y(): void {
		$array.each(this._items, (item) => {
			this._updateA11y(item);
		});
	}

	public _addItem(annotation: IAnnotation, index?: number): IAnnotatorItem {
		const element = this._lib!.AnnotationElement.new(this._root, {});
		element.annotation = annotation;
		const item: IAnnotatorItem = { annotation, element, dirty: true };
		if (index === undefined || index >= this._items.length) {
			this._items.push(item);
			this.annotationsContainer.children.push(element);
		}
		else {
			this._items.splice(index, 0, item);
			this.annotationsContainer.children.insertIndex(index, element);
		}
		if (this._editor && this.isOpen()) {
			this._editor._attachItem(item);
		}
		this._renderItem(item);
		if (index !== undefined) {
			this._updateAllA11y();
		}
		return item;
	}

	/**
	 * @ignore
	 */
	public _removeItem(item: IAnnotatorItem): void {
		$array.remove(this._items, item);
		item.element.dispose();
		// later ones move up the keyboard order
		this._updateAllA11y();
	}

	/**
	 * Annotations as they are being drawn now, including changes not yet
	 * saved to `annotations`.
	 *
	 * @ignore
	 */
	public _currentAnnotations(): Array<IAnnotation> {
		if (!this._lib) {
			return clone(this._pendingAnnotations || this.get("annotations", []) as Array<IAnnotation>);
		}
		return $array.map(this._items, (item) => clone(item.annotation));
	}

	/**
	 * Saves the annotations as they are drawn now to `annotations` and
	 * `markerState`.
	 *
	 * @ignore
	 */
	public _commit(): void {
		const annotations = this._currentAnnotations();
		this._ownAnnotations = annotations;
		this.set("annotations", annotations);
		// worked out from the annotations, so not part of the configuration
		const state = this._toMarkerState();
		this._ownMarkerState = state;
		this._setC("markerState", state);
		$array.each(this._renderListeners, (listener) => {
			listener({ type: "render", state: state, dataUrl: undefined });
		});
	}

	/**
	 * @ignore
	 */
	public _toMarkerState(): IMarkerState {
		const container = this._root.container;
		if (!this._lib) {
			return this.get("markerState") || { width: container.width(), height: container.height(), markers: [] };
		}
		const items = $array.map(this._items.filter((item) => item.element.isVisible()), (item) => {
			const label = item.element.label;
			let bounds: IBounds | undefined;
			if (label && !label.get("forceHidden")) {
				bounds = label.globalBounds();
			}
			return { annotation: item.annotation, points: item.element.points, label: bounds };
		});
		return this._lib.toMarkerState(items, container.width(), container.height());
	}

	/**
	 * What a pin points at, if it is on the chart.
	 *
	 * @ignore
	 */
	public _resolve(pin: IAnnotationPin): IPinResolver | undefined {
		return this._lib!.resolvePin(findTargets(this._getScope()), pin);
	}

	/**
	 * The resolver of a point's own pin.
	 *
	 * @ignore
	 */
	public _pointResolver(item: IAnnotatorItem, pin: IAnnotationPin): IPinResolver | undefined {
		const key = JSON.stringify(pin);
		if (!item.pointResolvers) {
			item.pointResolvers = {};
		}
		let entry = item.pointResolvers[key];
		if (!entry) {
			entry = item.pointResolvers[key] = {};
		}
		if (!entry.resolver || entry.resolver.stale()) {
			const now = Date.now();
			if (!entry.retryAt || entry.retryAt <= now) {
				entry.resolver = this._resolve(pin);
				entry.retryAt = entry.resolver ? undefined : now + 500;
			}
		}
		return entry.resolver;
	}

	/**
	 * Where a point of `item` is now, relative to the [[Root]].
	 *
	 * @ignore
	 */
	public _toGlobal(item: IAnnotatorItem, point: IAnnotationPoint): IPoint | undefined {
		if (point.pin) {
			const resolver = this._pointResolver(item, point.pin);
			return resolver && resolver.isVisible() ? resolver.toGlobal(point) : undefined;
		}
		if (item.annotation.pin) {
			return item.resolver ? item.resolver.toGlobal(point) : undefined;
		}
		const container = this._root.container;
		return { x: (point.x as number) * container.width(), y: (point.y as number) * container.height() };
	}

	/**
	 * A point of `item` at `point`, relative to the [[Root]].
	 *
	 * @ignore
	 */
	public _toPoint(item: IAnnotatorItem, point: IPoint, index?: number): IAnnotationPoint {
		// a point with its own pin keeps it
		const old = index !== undefined ? item.annotation.points[index] : undefined;
		if (old && old.pin) {
			const resolver = this._pointResolver(item, old.pin);
			if (resolver) {
				const result = resolver.toPin(point);
				result.pin = old.pin;
				return result;
			}
		}
		if (item.annotation.pin && item.resolver) {
			return item.resolver.toPin(point);
		}
		const container = this._root.container;
		return { x: point.x / (container.width() || 1), y: point.y / (container.height() || 1) };
	}

	/**
	 * Draws `item` again, with its points where they are now.
	 *
	 * @ignore
	 */
	public _renderItem(item: IAnnotatorItem): void {
		const annotation = item.annotation;
		const element = item.element;
		if (annotation.pin && (!item.resolver || item.resolver.stale())) {
			const now = Date.now();
			if (!item.retryAt || item.retryAt <= now) {
				item.resolver = this._resolve(annotation.pin);
				item.retryAt = item.resolver ? undefined : now + 500;
			}
		}

		if (annotation.pin && (!item.resolver || !item.resolver.isVisible())) {
			element.set("forceHidden", true);
			return;
		}

		const points: Array<IPoint> = [];
		let valid = true;
		$array.each(annotation.points, (point) => {
			const global = this._toGlobal(item, point);
			if (global) {
				points.push(global);
			}
			else {
				valid = false;
			}
		});

		if (!valid) {
			element.set("forceHidden", true);
			return;
		}

		element.set("forceHidden", false);

		if (!this._editor || !this._editor._isFree(item)) {
			this._aimEnds(item, points);
		}

		let changed = item.dirty || points.length != element.points.length;
		if (!changed) {
			$array.eachContinue(points, (point, i) => {
				const old = element.points[i];
				if (Math.abs(old.x - point.x) > 0.01 || Math.abs(old.y - point.y) > 0.01) {
					changed = true;
					return false;
				}
				return true;
			});
		}

		const clip = annotation.pin && item.resolver ? item.resolver.clip() : undefined;
		const oldClip = (element as any)._clipBounds as IBounds | undefined;
		if (!sameBounds(clip, oldClip)) {
			(element as any)._clipBounds = clip;
			element.setClip(clip);
		}

		if (changed) {
			item.dirty = false;
			element.render(points);
			this._updateA11y(item);
		}
	}

	// A line's end that goes round a node is drawn on the side facing the
	// line's other end (the other node's center, if that end goes round one
	// too), as far from the center as it was placed
	protected _aimEnds(item: IAnnotatorItem, points: Array<IPoint>): void {
		const annotation = item.annotation;
		const shape = annotation.shape;
		const count = points.length;
		if ((shape != "line" && shape != "curve" && shape != "polyline") || count < 2) {
			return;
		}
		const centerOf = (index: number): IPoint | undefined => {
			const point = annotation.points[index];
			const pin = point.pin || annotation.pin;
			if (pin && pin.space == "radial") {
				const resolver = point.pin ? this._pointResolver(item, point.pin) : item.resolver;
				return resolver && resolver.center ? resolver.center() : undefined;
			}
			return;
		};
		// each end, and what it faces: a curve's control point, the next point
		const ends: Array<Array<number>> = shape == "curve" && count > 2 ? [[0, 2], [1, 2]] : shape == "polyline" ? [[0, 1], [count - 1, count - 2]] : [[0, 1], [1, 0]];
		const aims = $array.map(ends, (end) => centerOf(end[1]) || points[end[1]]);
		$array.each(ends, (end, i) => {
			const index = end[0];
			const center = centerOf(index);
			const aim = aims[i];
			if (!center || (aim.x == center.x && aim.y == center.y)) {
				return;
			}
			const angle = Math.atan2(aim.y - center.y, aim.x - center.x);
			const distance = Math.hypot(points[index].x - center.x, points[index].y - center.y);
			points[index] = { x: center.x + distance * Math.cos(angle), y: center.y + distance * Math.sin(angle) };
		});
	}

	protected _updateItems(): void {
		$array.each(this._items, (item) => {
			this._renderItem(item);
		});
		if (this._editor) {
			this._editor._afterFrame();
		}
		this._checkBlur();
	}

	// What is under blurring annotations changes with the chart: copied again
	// at most every 100ms, and not for the frame that drew the copies
	protected _blurAt: number = 0;
	protected _blurTimer?: number;
	protected _blurFrame: boolean = false;

	protected _checkBlur(): void {
		if (this._blurFrame) {
			this._blurFrame = false;
			return;
		}
		if (this._blurTimer || !$array.find(this._items, (item) => (item.element as any).blurred)) {
			return;
		}
		this._blurTimer = window.setTimeout(() => {
			this._blurTimer = undefined;
			if (this.isDisposed()) {
				return;
			}
			this._blurAt = Date.now();
			this._blurFrame = true;
			$array.each(this._items, (item) => {
				const element: any = item.element;
				if (element.blurred) {
					element.refreshBlur();
				}
			});
		}, Math.max(0, this._blurAt + 100 - Date.now()));
	}

	/**
	 * Whether annotation mode is open.
	 *
	 * @since 5.25.0
	 */
	public isOpen(): boolean {
		return !!this.getPrivate("isOpen");
	}

	/**
	 * @ignore
	 */
	public async _getEditor(): Promise<AnnotatorEditor> {
		if (this._editor) {
			return this._editor;
		}
		const lib = await this._loadLib();
		if (!this._editor) {
			this._editor = new lib.AnnotatorEditor(this);
		}
		return this._editor;
	}

	/**
	 * Opens annotation mode: shows the toolbar, and stops interaction with the
	 * chart until annotation mode is closed.
	 */
	public async open() {
		if (this.isOpen()) {
			return;
		}
		this.setPrivate("isOpen", true);
		const editor = await this._getEditor();
		if (!this.isOpen() || this.isDisposed()) {
			return;
		}
		editor.open();
		// annotations become TAB stops, moved by the arrow keys
		this._updateAllA11y();
		this.events.dispatch("opened", { type: "opened", target: this });
	}

	/**
	 * Closes annotation mode, keeping the changes. The annotations stay on the
	 * chart.
	 */
	public async close() {
		await this._close(false);
	}

	/**
	 * Closes annotation mode, discarding the changes made since it opened.
	 */
	public async cancel() {
		await this._close(true);
	}

	protected async _close(cancel: boolean) {
		if (!this.isOpen()) {
			return;
		}
		this.setPrivate("isOpen", false);
		const editor = await this._getEditor();
		editor.close();
		this._updateAllA11y();
		if (cancel) {
			this._setItems(this.get("annotations", []) as Array<IAnnotation>);
		}
		else {
			this._commit();
		}
		this.events.dispatch("closed", { type: "closed", target: this, cancelled: cancel });
		$array.each(this._closeListeners, (listener) => {
			listener({ type: "close" });
		});
	}

	/**
	 * Removes all annotations.
	 */
	public clear() {
		if (this._editor && this.isOpen()) {
			this._editor.clear();
			return;
		}
		this._setItems([]);
		this._commit();
	}

	/**
	 * Opens annotation mode, or closes it, keeping the changes, if it is open.
	 */
	public async toggle() {
		if (this.isOpen()) {
			await this.close();
		}
		else {
			await this.open();
		}
	}

	protected _dispose(): void {
		super._dispose();
		$array.remove(this._root._serializedPlugins, this);
		if (this._editor) {
			this._editor.dispose();
		}
		if (this.container) {
			this.container.dispose();
		}
	}

	/**
	 * The earlier versions returned the marker.js `MarkerArea` here. This
	 * returns a stand-in with its most used members, which warn that they are
	 * deprecated and do what they can.
	 *
	 * @deprecated Use the Annotator's own methods, settings and events
	 * @return Stand-in for MarkerArea
	 */
	public async getMarkerArea(): Promise<any> {
		if (!this._markerArea) {
			this._markerArea = this._makeMarkerArea();
		}
		return this._markerArea;
	}

	protected _makeMarkerArea(): any {
		const annotator = this;
		const deprecated = (name: string, instead: string) => warnOnce("MarkerArea." + name + " is deprecated: use " + instead + " instead.");

		const settings = new Proxy({}, {
			get: (_target, key: any) => (annotator.get("markerSettings", {}) as any)[key],
			set: (_target, key: any, value) => {
				deprecated("settings", "the Annotator's settings");
				const markerSettings: any = $object.copy(annotator.get("markerSettings", {}));
				markerSettings[key] = value;
				annotator.set("markerSettings", markerSettings);
				annotator._applyMarkerSettings();
				return true;
			}
		});

		const uiStyleSettings = new Proxy({}, {
			get: (_target, key: any) => (annotator.get("markerStyleSettings", {}) as any)[key],
			set: (_target, key: any, value) => {
				deprecated("uiStyleSettings", "a theme");
				const styleSettings: any = $object.copy(annotator.get("markerStyleSettings", {}));
				styleSettings[key] = value;
				annotator.set("markerStyleSettings", styleSettings);
				return true;
			}
		});

		const area: any = {
			settings: settings,
			uiStyleSettings: uiStyleSettings,
			get isOpen() {
				return annotator.isOpen();
			},
			get availableMarkerTypes() {
				return annotator.get("tools");
			},
			set availableMarkerTypes(value: any) {
				deprecated("availableMarkerTypes", "the tools setting");
				if ($type.isArray(value)) {
					const tools: Array<AnnotationTool> = [];
					const map: { [name: string]: AnnotationTool } = {
						FrameMarker: "rectangle", EllipseFrameMarker: "ellipse", EllipseMarker: "ellipse", HighlightMarker: "highlight",
						CoverMarker: "cover", LineMarker: "line", ArrowMarker: "arrow", CurveMarker: "curve", MeasurementMarker: "measure",
						FreehandMarker: "freehand", TextMarker: "text", CalloutMarker: "callout", CaptionFrameMarker: "caption"
					};
					$array.each(value, (type: any) => {
						const name = map[$type.isString(type) ? type : type && type.typeName];
						if (name && tools.indexOf(name) === -1) {
							tools.push(name);
						}
					});
					annotator.set("tools", tools);
				}
			},
			show: () => {
				deprecated("show()", "open()");
				annotator.open();
			},
			close: () => {
				deprecated("close()", "close()");
				annotator.close();
			},
			clear: () => {
				deprecated("clear()", "clear()");
				annotator.clear();
			},
			restoreState: (state: any) => {
				deprecated("restoreState()", "the annotations setting");
				annotator.set("markerState", state);
			},
			renderState: (state: any) => {
				deprecated("renderState()", "the annotations setting");
				annotator.set("markerState", state);
			},
			getState: () => {
				deprecated("getState()", "the annotations setting");
				return annotator._toMarkerState();
			},
			addEventListener: (type: string, listener: (event: any) => void) => {
				if (type == "render") {
					deprecated("addEventListener(\"render\")", "the Annotator's closed event");
					annotator._renderListeners.push(listener);
				}
				else if (type == "close") {
					deprecated("addEventListener(\"close\")", "the Annotator's closed event");
					annotator._closeListeners.push(listener);
				}
				else {
					warnOnce("MarkerArea \"" + type + "\" event is not supported any more.");
				}
			},
			removeEventListener: (type: string, listener: (event: any) => void) => {
				$array.remove(type == "render" ? annotator._renderListeners : annotator._closeListeners, listener);
			}
		};

		return new Proxy(area, {
			get: (target, key: any) => {
				if (key in target) {
					return target[key];
				}
				if ($type.isString(key) && key !== "then" && key !== "toJSON") {
					warnOnce("MarkerArea." + key + " is not supported any more.");
					return () => { };
				}
				return undefined;
			},
			set: (target, key: any, value) => {
				if (key in target) {
					target[key] = value;
				}
				else {
					warnOnce("MarkerArea." + key + " is not supported any more.");
				}
				return true;
			}
		});
	}

	/**
	 * The Annotator as config, for [[ChartSerializer]] serializing `source`.
	 * Annotations pinned to something outside `source` are left out.
	 *
	 * @ignore
	 */
	public _serializeFor(source: Container, serializer: any): any {
		const from = findTargets(this._getScope());
		const to = findTargets(source);
		const annotations: Array<any> = [];

		$array.each(this._currentAnnotations(), (annotation) => {
			if (annotation.pin) {
				const target = getTarget(from, annotation.pin.target);
				if (!target || to.indexOf(target) === -1) {
					return;
				}
				annotation.pin.target = targetRef(to, target);
			}
			// Data, not a config: read back exactly as it is
			annotations.push($object.copy({ __parse: false, ...annotation }));
		});

		const config: any = serializer.serialize(this, 0, false);
		if (!config.settings) {
			config.settings = {};
		}
		delete config.settings.markerState;
		delete config.settings.annotations;
		$array.each(["markerSettings", "markerStyleSettings"], (key: "markerSettings" | "markerStyleSettings") => {
			if (this.isUserSetting(key) && this.get(key)) {
				config.settings[key] = { __parse: false, ...this.get(key) };
			}
		});
		if (!annotations.length && !$object.keys(config.settings).length) {
			return;
		}
		config.settings.annotations = annotations;
		return config;
	}

	/**
	 * Made from a config by [[JsonParser]] along with `output`: its
	 * annotations' `pin.target` count in `output`.
	 *
	 * @ignore
	 */
	public _parsedFor(output: any): void {
		if (output instanceof Container) {
			this._scope = output;
			$array.each(this._items, (item) => {
				item.resolver = undefined;
				item.retryAt = undefined;
				item.dirty = true;
			});
		}
	}

}

function sameBounds(a: IBounds | undefined, b: IBounds | undefined): boolean {
	if (!a || !b) {
		return a === b;
	}
	return a.left == b.left && a.top == b.top && a.right == b.right && a.bottom == b.bottom;
}
