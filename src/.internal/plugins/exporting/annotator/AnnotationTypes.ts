/**
 * Shapes an annotation can have.
 *
 * * `"rectangle"` - a frame, optionally filled.
 * * `"ellipse"` - an ellipse, optionally filled.
 * * `"line"` - a straight line, with optional arrow heads or ticks at the ends.
 * * `"curve"` - a curved line, with a control point.
 * * `"freehand"` - a line drawn by hand.
 * * `"polyline"` - straight lines from point to point, optionally closed.
 * * `"text"` - text.
 * * `"callout"` - text in a box, pointing at something.
 * * `"caption"` - a frame with a caption bar above it.
 */
export type AnnotationShape = "rectangle" | "ellipse" | "line" | "curve" | "freehand" | "polyline" | "text" | "callout" | "caption" | "icon";

/**
 * Tools in the annotator's toolbar. Most create an annotation of the shape
 * with the same name; the rest are presets:
 *
 * * `"highlight"` - a semi-transparent filled rectangle.
 * * `"cover"` - an opaque filled rectangle.
 * * `"arrow"` - a line with an arrow head.
 * * `"measure"` - a line with ticks at both ends.
 */
/**
 * Buttons in the annotator's toolbar, besides the tools.
 *
 * @since 5.25.0
 */
export type AnnotatorButton = "pin" | "undo" | "redo" | "delete" | "clear" | "layout" | "done" | "cancel";

export type AnnotationTool = "rectangle" | "ellipse" | "highlight" | "cover" | "line" | "arrow" | "curve" | "measure" | "polyline" | "freehand" | "text" | "callout" | "caption" | "icon";

/**
 * What a line has at its end.
 */
export type AnnotationCap = "none" | "arrow" | "tick";

/**
 * A point of an annotation. What `x` and `y` mean depends on the
 * annotation's `pin`:
 *
 * * No pin: share of the chart's width and height (0-1).
 * * `"xy"`: values of the X and Y axes (a timestamp on a date axis, a
 *   category on a category axis).
 * * `"geo"`: longitude (`x`) and latitude (`y`).
 * * `"item"`: share of the item's width and height (0-1), or for a slice
 *   the share of its arc (`x`) and its thickness (`y`).
 */
export interface IAnnotationPoint {

	/**
	 * What this point is pinned to, if not the annotation's `pin`: e.g. a
	 * line from one node to another has its end pinned to the other node.
	 * `x` and `y` are then relative to this pin.
	 *
	 * @since 5.25.0
	 */
	pin?: IAnnotationPin;

	/**
	 * Horizontal position.
	 */
	x: number | string;

	/**
	 * Vertical position.
	 */
	y: number | string;

	/**
	 * For a category on the X axis: where in its cell (0-1).
	 */
	xl?: number;

	/**
	 * For a category on the Y axis: where in its cell (0-1).
	 */
	yl?: number;

}

/**
 * What an annotation is pinned to, so that it moves with it.
 */
export interface IAnnotationPin {

	/**
	 * * `"xy"` - values of an XY chart's axes.
	 * * `"geo"` - geographic coordinates on a map.
	 * * `"item"` - a pie slice, a hierarchy node, a flow node, or a column or
	 *   data point of a radar or timeline chart.
	 */
	kind: "xy" | "geo" | "item";

	/**
	 * The chart or series: its `id` setting, or its index among the charts
	 * and series annotations can be pinned to, in the order they are drawn.
	 */
	target: number | string;

	/**
	 * For `"xy"`: the X axis, as its `id` or its index in `xAxes`.
	 */
	xAxis?: number | string;

	/**
	 * For `"xy"`: the Y axis, as its `id` or its index in `yAxes`.
	 */
	yAxis?: number | string;

	/**
	 * For `"item"`: the item, as its ID, category, or index path from the
	 * top of a hierarchy. On a radar or timeline chart: the index of the
	 * series and of its data item.
	 */
	item?: number | string | Array<number>;

	/**
	 * For `"item"`: `"polar"` for a slice, `"point"` for a data point (the
	 * annotation's points are pixel offsets from it), `"radial"` for a line's
	 * end on a round node (distance from its center, in radii, and an angle;
	 * the end is drawn on the side facing the line's other end), `"box"`
	 * otherwise.
	 */
	space?: "box" | "polar" | "point" | "radial";

}

/**
 * An annotation, as stored in the [[Annotator]]'s `annotations` setting.
 *
 * Colors are CSS color strings. Sizes are in pixels.
 */
export interface IAnnotation {

	/**
	 * Shape of the annotation.
	 */
	shape: AnnotationShape;

	/**
	 * Points that define the annotation:
	 *
	 * * `"rectangle"`, `"ellipse"`, `"caption"`: two opposite corners.
	 * * `"icon"`: two opposite corners of the box the icon fits in.
	 * * `"line"`: start and end.
	 * * `"curve"`: start, end and control point.
	 * * `"polyline"`: every point, in order. Each is pinned to what it is on.
	 * * `"freehand"`: every point of the line; or, for one drawn with an
	 *   earlier version, two corners of `image`.
	 * * `"text"`: center.
	 * * `"callout"`: the point it points at, and the center of its box.
	 */
	points: Array<IAnnotationPoint>;

	/**
	 * What the annotation is pinned to. Without one, it stays where it is on
	 * the chart's area.
	 */
	pin?: IAnnotationPin;

	/**
	 * A `"polyline"` goes back from its last point to its first.
	 *
	 * @since 5.25.0
	 */
	closed?: boolean;

	/**
	 * What screen readers say for the annotation. If not set: its tool's name,
	 * its text, and what it is pinned to (a slice, a node, a data item).
	 *
	 * An annotation with no text that isn't pinned to such an item (a frame on
	 * an XY chart, a shape pinned to the screen) is read only if this is set.
	 * Set it to `""` to keep an annotation from screen readers.
	 *
	 * @since 5.25.0
	 */
	ariaLabel?: string;

	/**
	 * The tool the annotation was made with, if not one named after its
	 * shape.
	 */
	tool?: AnnotationTool;

	/**
	 * Line color.
	 */
	stroke?: string;

	/**
	 * Line width.
	 */
	strokeWidth?: number;

	/**
	 * Line dash pattern, e.g. `[3, 3]`.
	 */
	strokeDasharray?: Array<number>;

	/**
	 * Fill color. None if not set.
	 */
	fill?: string;

	/**
	 * Opacity of the fill (0-1).
	 */
	fillOpacity?: number;

	/**
	 * Opacity of the whole annotation (0-1).
	 */
	opacity?: number;

	/**
	 * A rectangle blurs what is under it: from `0` (no blur) to `1` (most).
	 * Its fill, if any, tints the blur. Used by the `"cover"` tool.
	 *
	 * @since 5.25.0
	 */
	blur?: number;

	/**
	 * SVG path of an `"icon"` annotation, drawn in a 50 by 50 box.
	 *
	 * @since 5.25.0
	 */
	icon?: string;

	/**
	 * Rotation in degrees, around the center.
	 */
	rotation?: number;

	/**
	 * What the line has at its start.
	 */
	startCap?: AnnotationCap;

	/**
	 * What the line has at its end.
	 */
	endCap?: AnnotationCap;

	/**
	 * Text of a text, callout or caption.
	 */
	text?: string;

	/**
	 * Text color.
	 */
	textColor?: string;

	/**
	 * Font family.
	 */
	fontFamily?: string;

	/**
	 * Font size.
	 */
	fontSize?: number;

	/**
	 * Width of a text or callout box. Text wraps to it. Fits the text if not
	 * set.
	 */
	width?: number;

	/**
	 * Image of a hand-drawn line made with an earlier version, as a data URL.
	 */
	image?: string;

	/**
	 * Notes, kept from annotations made with an earlier version.
	 */
	notes?: string;

}

/**
 * An icon the annotator's icon tool can place.
 *
 * @since 5.25.0
 */
export interface IAnnotatorIcon {

	/**
	 * SVG path of the icon, drawn in a 50 by 50 box.
	 */
	svgPath: string;

	/**
	 * The point of the icon placed on the clicked spot, across: `0` is its left
	 * edge, `1` its right.
	 *
	 * @default 0.5
	 */
	centerX?: number;

	/**
	 * The point of the icon placed on the clicked spot, down: `0` is its top
	 * edge, `1` its bottom.
	 *
	 * @default 0.5
	 */
	centerY?: number;

	/**
	 * Drawn as an outline only.
	 */
	fillDisabled?: boolean;
}
