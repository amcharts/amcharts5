import type { Axis } from "./axes/Axis";
import type { XYCursor } from "./XYCursor";
import type { AxisRenderer } from "./axes/AxisRenderer";
import type { DataItem } from "../../core/render/Component";
import type { IDisposer } from "../../core/util/Disposer";
import type { XYSeries, IXYSeriesDataItem } from "./series/XYSeries";
import type { IPointerEvent } from "../../core/render/backend/Renderer";;
import type { Scrollbar } from "../../core/render/Scrollbar";
import type { Tooltip } from "../../core/render/Tooltip";
import type { IPoint } from "../../core/util/IPoint";
import type { ISpritePointerEvent } from "../../core/render/Sprite";
import type { Animation } from "../../core/util/Entity";
import type { CategoryAxis } from "./axes/CategoryAxis";
import type { DateAxis } from "./axes/DateAxis";

import { XYChartDefaultTheme } from "./XYChartDefaultTheme";
import { Container } from "../../core/render/Container";
import { Rectangle } from "../../core/render/Rectangle";
import { SerialChart, ISerialChartPrivate, ISerialChartSettings, ISerialChartEvents } from "../../core/render/SerialChart";
import { ListAutoDispose } from "../../core/util/List";
import { p100 } from "../../core/util/Percent";
import { Button } from "../../core/render/Button";
import { Graphics } from "../../core/render/Graphics";
import { Percent } from "../../core/util/Percent";

import * as $array from "../../core/util/Array";
import * as $type from "../../core/util/Type";
import * as $order from "../../core/util/Order";
import * as $object from "../../core/util/Object";
import * as $utils from "../../core/util/Utils";
import { Disposer } from "../../core/util/Disposer";
import { setFit } from "../../core/util/Fit";
import * as $math from "../../core/util/Math";

export interface IXYChartSettings extends ISerialChartSettings {

	/**
	 * Horizontal scrollbar that zooms and pans the X axes. It goes above the
	 * plot area, or below it with the scrollbar's `opposite` set.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/scrollbars/} for more info
	 */
	scrollbarX?: Scrollbar;

	/**
	 * Vertical scrollbar that zooms and pans the Y axes. It goes right of the
	 * plot area, or left of it with the scrollbar's `opposite` set.
	 */
	scrollbarY?: Scrollbar;

	/**
	 * Stroke widths in pixels for line series to cycle through, by each
	 * series' index in `series`. Helps tell lines apart without color.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/series/#series-colors} for related info
	 */
	strokeWidths?: Array<number>;

	/**
	 * Dash patterns for line series to cycle through, by each series' index
	 * in `series`. Each entry is a `strokeDasharray` value; `0` or an empty
	 * array draws a solid line.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/series/#series-colors} for related info
	 */
	strokeDasharrays?: Array<number | Array<number>>;

	/**
	 * Lets the user pan the chart horizontally by dragging the plot area.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/zoom-and-pan/#panning} for more info
	 * @default false
	 */
	panX?: boolean;

	/**
	 * Lets the user pan the chart vertically by dragging the plot area.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/zoom-and-pan/#panning} for more info
	 * @default false
	 */
	panY?: boolean;

	/**
	 * What scrolling the wheel horizontally over the plot area does: zoom or
	 * pan along X, Y or both.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/zoom-and-pan/#mouse-wheel-behavior} for more info
	 */
	wheelX?: "zoomX" | "zoomY" | "zoomXY" | "panX" | "panY" | "panXY" | "none";

	/**
	 * What scrolling the wheel vertically over the plot area does: zoom or pan
	 * along X, Y or both.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/zoom-and-pan/#mouse-wheel-behavior} for more info
	 */
	wheelY?: "zoomX" | "zoomY" | "zoomXY" | "panX" | "panY" | "panXY" | "none";

	/**
	 * How far one wheel step zooms or pans, as a share of the visible range.
	 *
	 * @default 0.25
	 */
	wheelStep?: number;

	/**
	 * The chart's cursor.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/cursor/} for more info
	 */
	cursor?: XYCursor;

	/**
	 * Limits the cursor's series tooltips to the one closest to the pointer,
	 * plus any within this many pixels of it. `-1` shows only the closest one,
	 * even when others are at the same spot. If not set, every series shows
	 * its tooltip.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/cursor/#tooltips} for more info
	 */
	maxTooltipDistance?: number;

	/**
	 * How `maxTooltipDistance` measures distance: `"xy"` by straight
	 * distance, `"x"` or `"y"` along one direction only.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/cursor/#tooltips} for more info
	 * @since 5.2.6
	 */
	maxTooltipDistanceBy?: "xy" | "x" | "y";

	/**
	 * Moves the series tooltips shown by the cursor apart vertically so they
	 * don't overlap. Works only with a `cursor`.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/cursor/#tooltips} for more info
	 * @default true
	 */
	arrangeTooltips?: boolean

	/**
	 * Zooms the chart horizontally with a pinch gesture on the plot area. Not
	 * supported in a [[RadarChart]].
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/zoom-and-pan/#pinch-zoom} for more info
	 * @since 5.1.8
	 * @default false
	 */
	pinchZoomX?: boolean;

	/**
	 * Zooms the chart vertically with a pinch gesture on the plot area. Not
	 * supported in a [[RadarChart]].
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/zoom-and-pan/#pinch-zoom} for more info
	 * @since 5.1.8
	 * @default false
	 */
	pinchZoomY?: boolean;

	/**
	 * Position (0-1) to zoom the X axes around with the wheel, instead of the
	 * pointer's position: `0` keeps the start of the visible range in place,
	 * `1` the end.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/zoom-and-pan/#mouse-wheel-behavior} for more info
	 * @since 5.2.11
	 */
	wheelZoomPositionX?: number;

	/**
	 * Position (0-1) to zoom the Y axes around with the wheel, instead of the
	 * pointer's position: `0` keeps the start of the visible range in place,
	 * `1` the end.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/zoom-and-pan/#mouse-wheel-behavior} for more info
	 * @since 5.2.11
	 */
	wheelZoomPositionY?: number;

}

export interface IXYChartPrivate extends ISerialChartPrivate {

	/**
	 * Series whose tooltips the cursor currently shows.
	 */
	tooltipSeries?: Array<XYSeries>

	/**
	 * Other charts whose plot areas count as this chart's when checking if
	 * the pointer is over the plot, such as the other panels of a stock chart.
	 */
	otherCharts?: Array<XYChart>

}


export interface IXYChartEvents extends ISerialChartEvents {

	/**
	 * The pointer was pressed on the plot area, starting a pan (`panX` or
	 * `panY` is set).
	 *
	 * @since 5.0.4
	 */
	panstarted: {
		originalEvent: IPointerEvent
	};

	/**
	 * The pointer was released, ending a pan.
	 *
	 * @since 5.0.4
	 */
	panended: {
		originalEvent: IPointerEvent
	};

	/**
	 * The pointer was pressed on the plot area and released without moving,
	 * so nothing was panned. `panended` follows it.
	 *
	 * @since 5.2.19
	 */
	pancancelled: {
		originalEvent: IPointerEvent
	};

	/**
	 * A zoom or pan by the wheel finished.
	 *
	 * @since 5.0.4
	 */
	wheelended: {};

}

/**
 * A chart with X and Y axes, for line, column, scatter and other XY series.
 *
 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/} for more info
 * @important
 */
export class XYChart extends SerialChart {

	public static className: string = "XYChart";
	public static classNames: Array<string> = SerialChart.classNames.concat([XYChart.className]);

	declare public _settings: IXYChartSettings;
	declare public _privateSettings: IXYChartPrivate;
	declare public _seriesType: XYSeries;
	declare public _events: IXYChartEvents;

	/**
	 * The chart's X (horizontal) axes.
	 */
	public readonly xAxes: ListAutoDispose<Axis<AxisRenderer>> = new ListAutoDispose();

	/**
	 * The chart's Y (vertical) axes.
	 */
	public readonly yAxes: ListAutoDispose<Axis<AxisRenderer>> = new ListAutoDispose();

	/**
	 * Container above the plot area that holds the X axes with `opposite`
	 * renderers.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly topAxesContainer: Container = this.chartContainer.children.push(Container.new(this._root, { width: p100, layout: this._root.verticalLayout })._markC("width", "layout"));

	/**
	 * Container in the middle of the chart that holds the Y axes and the plot
	 * area.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly yAxesAndPlotContainer: Container = this.chartContainer.children.push(Container.new(this._root, { width: p100, height: p100, layout: this._root.horizontalLayout })._markC("width", "height", "layout"));

	/**
	 * Container below the plot area that holds the X axes.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly bottomAxesContainer: Container = this.chartContainer.children.push(Container.new(this._root, { width: p100, layout: this._root.verticalLayout })._markC("width", "layout"));

	/**
	 * Container left of the plot area that holds the Y axes.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly leftAxesContainer: Container = this.yAxesAndPlotContainer.children.push(Container.new(this._root, { height: p100, layout: this._root.horizontalLayout })._markC("height", "layout"));

	/**
	 * Container that holds `plotContainer` and, over it, `topPlotContainer`.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly plotsContainer: Container = this.yAxesAndPlotContainer.children.push(Container.new(this._root, { width: p100, height: p100, maskContent: false })._markC("width", "height", "maskContent"));

	/**
	 * The plot area, which holds the series, grid and bullets.
	 *
	 * It comes with a `background` already set: to change the plot area's fill
	 * or outline, configure `plotContainer.get("background")`.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly plotContainer: Container = this.plotsContainer.children.push(Container.new(this._root, { width: p100, height: p100 })._markC("width", "height"));

	/**
	 * Container over `plotContainer` for elements drawn on top of the plot
	 * area, such as the zoom-out button.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly topPlotContainer: Container = this.plotsContainer.children.push(Container.new(this._root, { width: p100, height: p100 })._markC("width", "height"));

	/**
	 * Container in the plot area that holds the axes' grid, below the series.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly gridContainer: Container = this.plotContainer.children.push(Container.new(this._root, { width: p100, height: p100, isMeasured: false })._markC("width", "height", "isMeasured"));

	/**
	 * Container in the plot area that holds the axis grid drawn above the
	 * series, such as axis ranges with `above` set.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly topGridContainer: Container = Container.new(this._root, { width: p100, height: p100, isMeasured: false })._markC("width", "height", "isMeasured");

	/**
	 * Container right of the plot area that holds the Y axes with `opposite`
	 * renderers.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/xy-chart-containers/} for more info
	 * @default Container.new()
	 */
	public readonly rightAxesContainer: Container = this.yAxesAndPlotContainer.children.push(Container.new(this._root, { height: p100, layout: this._root.horizontalLayout })._markC("height", "layout"));

	/**
	 * Container that holds the axis headers.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/axis-headers/} for more info
	 * @default Container.new()
	 */
	public readonly axisHeadersContainer: Container = this.plotContainer.children.push(Container.new(this._root, {}));

	/**
	 * Button that zooms the chart out, shown while any axis is zoomed in.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/zoom-and-pan/#zoom-out-button} for more info
	 * @default Button.new()
	 */
	public readonly zoomOutButton: Button = this.topPlotContainer.children.push(Button.new(this._root, {
		themeTags: ["zoom"],
		icon: Graphics.new(this._root, {
			themeTags: ["button", "icon"]
		})
	}));

	public _movePoint: IPoint = { x: 0, y: 0 };

	protected _wheelDp: IDisposer | undefined;

	public _otherCharts?: Array<XYChart>;

	protected _movePoints: { [index: number]: IPoint } = {};

	// the finger a pan follows, so a second one does not make it jump, and where it is now
	protected _panPointerId?: number;
	protected _panAt?: IPoint;
	// where the pan started, for telling a pan from a press that did not move
	protected _panFrom?: IPoint;

	// where each finger of a pinch started from: the first may have moved before the second came down
	protected _pinchFrom: { [index: number]: IPoint } = {};

	/**
	 * Drawings in drawing mode, which take every touch on the plot area.
	 *
	 * @ignore
	 */
	public _touchDrawings: Array<object> = [];

	protected _downStartX?: number;
	protected _downEndX?: number;

	protected _downStartY?: number;
	protected _downEndY?: number;

	protected _afterNew() {
		this._defaultThemes.push(XYChartDefaultTheme.new(this._root));

		super._afterNew();

		this._disposers.push(this.xAxes);
		this._disposers.push(this.yAxes);

		const root = this._root;

		let verticalLayout = this._root.verticalLayout;

		const zoomOutButton = this.zoomOutButton;
		zoomOutButton.events.on("click", () => {
			this.zoomOut();
		})
		zoomOutButton.hide(0);
		zoomOutButton.states.lookup("default")!._setC("opacity", 1);

		this.chartContainer.set("layout", verticalLayout);

		const plotContainer = this.plotContainer;
		plotContainer.children.push(this.seriesContainer);

		this._disposers.push(this._processAxis(this.xAxes, this.bottomAxesContainer));
		this._disposers.push(this._processAxis(this.yAxes, this.leftAxesContainer));


		plotContainer.children.push(this.topGridContainer);
		plotContainer.children.push(this.bulletsContainer);

		// Setting trasnparent background so that full body of the plot container
		// is interactive
		plotContainer._setC("interactive", true);
		plotContainer._setC("interactiveChildren", false);
		plotContainer._setC("background", Rectangle.new(root, {
			themeTags: ["plotbackground", "xy", "background"]
		})._markC("themeTags"));

		this._disposers.push(plotContainer.events.on("pointerdown", (event) => {
			this._handlePlotDown(event);
		}));

		this._disposers.push(plotContainer.events.on("globalpointerup", (event) => {
			this._handlePlotUp(event);
		}));

		this._disposers.push(plotContainer.events.on("globalpointermove", (event) => {
			this._handlePlotMove(event);
		}));

		this._maskGrid();
		this._setUpTouch();
	}

	public _beforeChanged() {
		super._beforeChanged();

		if (this.isDirty("pinchZoomX") || this.isDirty("pinchZoomY") || this.isDirty("panX") || this.isDirty("panY") || this.isDirty("cursor")) {
			this._setUpTouch();
		}

	}

	/**
	 * What a touch on the plot area needs: it pans, zooms by pinching, selects
	 * with the cursor or draws. With `touchGestures: "auto"` a swipe that
	 * starts sideways or uses two fingers is the chart's, unless the cursor
	 * selects only up and down or a drawing is being drawn: those take any.
	 *
	 * @ignore
	 */
	public _setUpTouch(): void {
		const cursor = this.get("cursor");
		const behavior = cursor ? cursor.get("behavior", "none") : "none";
		const drawing = this._touchDrawings.length > 0;
		const display = this.plotContainer._display;
		display.cancelTouch = (drawing || this.get("pinchZoomX") || this.get("pinchZoomY") || this.get("panX") || this.get("panY") || behavior != "none") ? true : false;
		display.touchAxis = (drawing || behavior == "zoomY" || behavior == "selectY") ? "xy" : "x";
	}

	/**
	 * A drawing turns its drawing mode on or off.
	 *
	 * @ignore
	 */
	public _drawingTouch(drawing: object, on: boolean): void {
		const had = this._touchDrawings.length;
		if (on) {
			$array.pushOne(this._touchDrawings, drawing);
		}
		else {
			$array.remove(this._touchDrawings, drawing);
		}
		if (had != this._touchDrawings.length) {
			this._setUpTouch();
		}
	}

	protected _maskGrid() {
		this.gridContainer.set("maskContent", true);
		this.topGridContainer.set("maskContent", true);
	}

	protected _removeSeries(series: this["_seriesType"]) {
		series._unstack();
		// the series stacked on it stack on the ones below now
		$object.each(series._stackedSeries, (_key, stacked) => {
			if (!stacked.isDisposed()) {
				stacked.markDirtyValues();
			}
		});
		// a drawing taken out in drawing mode no longer takes the plot's touches
		this._drawingTouch(series, false);

		if (series._posXDp) {
			series._posXDp.dispose();
		}

		if (series._posYDp) {
			series._posYDp.dispose();
		}

		series.set("baseAxis", undefined);

		const xAxis = series.get("xAxis");
		if (xAxis) {
			$array.remove(xAxis.series, series);
			xAxis.markDirtyExtremes();
		}
		const yAxis = series.get("yAxis");
		if (yAxis) {
			$array.remove(yAxis.series, series);
			yAxis.markDirtyExtremes();
		}

		const cursor = this.get("cursor");
		if (cursor) {
			const snapToSeries = cursor.get("snapToSeries");
			if (snapToSeries) {
				$array.remove(snapToSeries, series);
			}
		}

		super._removeSeries(series);
	}

	public _applyThemes(force: boolean = false): boolean {
		const colors = this.get("colors");
		if (colors) {
			colors.reset();
		}
		const changed = super._applyThemes(force);

		// Recolorize all series that might've not been added before theme was
		// applied to the chart
		this.series.each((series) => {
			this._colorize(series);
		});

		return changed;
	}

	/**
	 * Zooms or pans the chart for a wheel event, as set in `wheelX` and
	 * `wheelY`. The chart calls it for the wheel over the plot area; call it
	 * yourself to give other elements of the chart the same wheel behavior.
	 *
	 * @param  event  Wheel event, with `point` relative to the root
	 */
	public handleWheel(event: { originalEvent: WheelEvent, point: IPoint, target: Container }) {
		const wheelX = this.get("wheelX");
		const wheelY = this.get("wheelY");
		const plotContainer = this.plotContainer;

		const wheelEvent = event.originalEvent;

		// Ignore wheel event if it is happening on a non-chart element, e.g. if
		// some page element is over the chart.
		let prevent = false;
		if ($utils.isLocalEvent(wheelEvent, this)) {
			prevent = true;
		}
		else {
			return;
		}

		const plotPoint = plotContainer.toLocal(event.point);
		const wheelStep = this.get("wheelStep", 0.2);

		const shiftY = wheelEvent.deltaY / 100;
		const shiftX = wheelEvent.deltaX / 100;

		const wheelZoomPositionX = this.get("wheelZoomPositionX");
		const wheelZoomPositionY = this.get("wheelZoomPositionY");


		if ((wheelX === "zoomX" || wheelX === "zoomXY") && shiftX != 0) {
			this.xAxes.each((axis) => {
				if (axis.get("zoomX")) {
					let start = axis.get("start")!;
					let end = axis.get("end")!;

					let position = axis.fixPosition(plotPoint.x / plotContainer.width());

					if (wheelZoomPositionX != null) {
						position = wheelZoomPositionX;
					}

					let maxDeviation = axis.get("maxDeviation", 0);

					let newStart = Math.min(1 + maxDeviation, Math.max(-maxDeviation, start - wheelStep * (end - start) * shiftX * position));
					let newEnd = Math.max(-maxDeviation, Math.min(1 + maxDeviation, end + wheelStep * (end - start) * shiftX * (1 - position)));

					if (newStart == start && newEnd == end) {
						prevent = false;
					}

					if (1 / (newEnd - newStart) < axis.getPrivate("maxZoomFactor", Infinity) / axis.get("minZoomCount", 1)) {
						this._handleWheelAnimation(axis.zoom(newStart, newEnd));
					}
					else {
						prevent = false;
					}
				}
			})
		}

		if ((wheelY === "zoomX" || wheelY === "zoomXY") && shiftY != 0) {
			this.xAxes.each((axis) => {
				if (axis.get("zoomX")) {
					let start = axis.get("start")!;
					let end = axis.get("end")!;

					let position = axis.fixPosition(plotPoint.x / plotContainer.width());

					if (wheelZoomPositionX != null) {
						position = wheelZoomPositionX;
					}

					let maxDeviation = axis.get("maxDeviation", 0);

					let newStart = Math.min(1 + maxDeviation, Math.max(-maxDeviation, start - wheelStep * (end - start) * shiftY * position));
					let newEnd = Math.max(-maxDeviation, Math.min(1 + maxDeviation, end + wheelStep * (end - start) * shiftY * (1 - position)));

					if (newStart == start && newEnd == end) {
						prevent = false;
					}

					if (1 / (newEnd - newStart) < axis.getPrivate("maxZoomFactor", Infinity) / axis.get("minZoomCount", 1)) {
						this._handleWheelAnimation(axis.zoom(newStart, newEnd));
					}
					else {
						prevent = false;
					}
				}
			})
		}


		if ((wheelX === "zoomY" || wheelX === "zoomXY") && shiftX != 0) {
			this.yAxes.each((axis) => {
				if (axis.get("zoomY")) {
					let start = axis.get("start")!;
					let end = axis.get("end")!;

					let position = axis.fixPosition(plotPoint.y / plotContainer.height());

					if (wheelZoomPositionY != null) {
						position = wheelZoomPositionY;
					}

					let maxDeviation = axis.get("maxDeviation", 0);

					let newStart = Math.min(1 + maxDeviation, Math.max(-maxDeviation, start - wheelStep * (end - start) * shiftX * position));
					let newEnd = Math.max(-maxDeviation, Math.min(1 + maxDeviation, end + wheelStep * (end - start) * shiftX * (1 - position)));

					if (newStart == start && newEnd == end) {
						prevent = false;
					}

					if (1 / (newEnd - newStart) < axis.getPrivate("maxZoomFactor", Infinity) / axis.get("minZoomCount", 1)) {
						this._handleWheelAnimation(axis.zoom(newStart, newEnd));
					}
					else {
						prevent = false;
					}
				}
			})
		}

		if ((wheelY === "zoomY" || wheelY === "zoomXY") && shiftY != 0) {
			this.yAxes.each((axis) => {
				if (axis.get("zoomY")) {
					let start = axis.get("start")!;
					let end = axis.get("end")!;

					let position = axis.fixPosition(plotPoint.y / plotContainer.height());

					if (wheelZoomPositionY != null) {
						position = wheelZoomPositionY;
					}

					let maxDeviation = axis.get("maxDeviation", 0);

					let newStart = Math.min(1 + maxDeviation, Math.max(-maxDeviation, start - wheelStep * (end - start) * shiftY * position));
					let newEnd = Math.max(-maxDeviation, Math.min(1 + maxDeviation, end + wheelStep * (end - start) * shiftY * (1 - position)));

					if (newStart == start && newEnd == end) {
						prevent = false;
					}

					if (1 / (newEnd - newStart) < axis.getPrivate("maxZoomFactor", Infinity) / axis.get("minZoomCount", 1)) {
						this._handleWheelAnimation(axis.zoom(newStart, newEnd));
					}
					else {
						prevent = false;
					}
				}
			})
		}


		if ((wheelX === "panX" || wheelX === "panXY") && shiftX != 0) {
			this.xAxes.each((axis) => {
				if (axis.get("panX")) {
					let start = axis.get("start")!;
					let end = axis.get("end")!;

					let delta = this._getWheelSign(axis) * wheelStep * (end - start) * shiftX;
					let newStart = start + delta;
					let newEnd = end + delta;

					let se = this._fixWheel(newStart, newEnd);
					newStart = se[0];
					newEnd = se[1];

					if (newStart == start && newEnd == end) {
						prevent = false;
					}

					this._handleWheelAnimation(axis.zoom(newStart, newEnd));
				}
			})
		}

		if ((wheelY === "panX" || wheelY === "panXY") && shiftY != 0) {
			this.xAxes.each((axis) => {
				if (axis.get("panX")) {
					let start = axis.get("start")!;
					let end = axis.get("end")!;

					let delta = this._getWheelSign(axis) * wheelStep * (end - start) * shiftY;
					let newStart = start + delta;
					let newEnd = end + delta;

					let se = this._fixWheel(newStart, newEnd);
					newStart = se[0];
					newEnd = se[1];

					if (newStart == start && newEnd == end) {
						prevent = false;
					}

					this._handleWheelAnimation(axis.zoom(newStart, newEnd));
				}
			})
		}

		if ((wheelX === "panY" || wheelX === "panXY") && shiftX != 0) {
			this.yAxes.each((axis) => {
				if (axis.get("panY")) {
					let start = axis.get("start")!;
					let end = axis.get("end")!;

					let delta = this._getWheelSign(axis) * wheelStep * (end - start) * shiftX;
					let newStart = start + delta;
					let newEnd = end + delta;

					let se = this._fixWheel(newStart, newEnd);
					newStart = se[0];
					newEnd = se[1];

					if (newStart == start && newEnd == end) {
						prevent = false;
					}

					this._handleWheelAnimation(axis.zoom(newStart, newEnd));
				}
			})
		}

		if ((wheelY === "panY" || wheelY === "panXY") && shiftY != 0) {
			this.yAxes.each((axis) => {
				if (axis.get("panY")) {
					let start = axis.get("start")!;
					let end = axis.get("end")!;

					let delta = this._getWheelSign(axis) * wheelStep * (end - start) * shiftY;
					let newStart = start - delta;
					let newEnd = end - delta;

					let se = this._fixWheel(newStart, newEnd);
					newStart = se[0];
					newEnd = se[1];

					if (newStart == start && newEnd == end) {
						prevent = false;
					}

					this._handleWheelAnimation(axis.zoom(newStart, newEnd));
				}
			})
		}

		if (prevent) {
			wheelEvent.preventDefault();
		}
	}

	protected _handleSetWheel() {
		const wheelX = this.get("wheelX");
		const wheelY = this.get("wheelY");
		const plotContainer = this.plotContainer;

		if (wheelX !== "none" || wheelY !== "none") {
			this._wheelDp = plotContainer.events.on("wheel", (event) => {
				const wheelEvent = event.originalEvent;
				if ((wheelX !== "none" && Math.abs(wheelEvent.deltaX) != 0) || (wheelY !== "none" && Math.abs(wheelEvent.deltaY) != 0)) {
					this.handleWheel(event);
				}
			});

			this._disposers.push(this._wheelDp);
		}
		else {
			if (this._wheelDp) {
				this._wheelDp.dispose();
			}
		}
	}

	protected _getWheelSign(axis: Axis<AxisRenderer>) {
		let sign = 1;
		if (axis.get("renderer").get("inversed")) {
			sign = -1;
		}

		return sign
	}

	protected _fixWheel(start: number, end: number): [number, number] {
		const diff = end - start;
		if (start < 0) {
			start = 0;
			end = start + diff;
		}
		if (end > 1) {
			end = 1;
			start = end - diff;
		}

		return [start, end];
	}

	protected _handlePlotDown(event: ISpritePointerEvent) {
		const originalEvent = event.originalEvent as any;

		if (originalEvent.button == 2) {
			return;
		}
		const plotContainer = this.plotContainer;
		let local = plotContainer.toLocal(event.point);

		if (this.get("pinchZoomX") || this.get("pinchZoomY")) {
			const pointerId = originalEvent.pointerId;

			if (pointerId) {

				if ($object.keys(plotContainer._downPoints).length > 0) {
					const xAxis = this.xAxes.getIndex(0);
					const yAxis = this.yAxes.getIndex(0);


					if (xAxis) {
						this._downStartX = xAxis.get("start", 0);
						this._downEndX = xAxis.get("end", 1);
					}

					if (yAxis) {
						this._downStartY = yAxis.get("start", 0);
						this._downEndY = yAxis.get("end", 1);
					}

					// the first finger may have moved since it went down
					this._pinchFrom = {};
					$object.each(plotContainer._downPoints, (id, point) => {
						this._pinchFrom[id] = this._movePoints[id] || point;
					});

					// two fingers also pan the way they do not zoom, from where the axes are now
					if (!this.get("pinchZoomX") && this.get("panX")) {
						this.xAxes.each((axis) => {
							axis._panStart = axis.get("start")!;
							axis._panEnd = axis.get("end")!;
						})
					}
					if (!this.get("pinchZoomY") && this.get("panY")) {
						this.yAxes.each((axis) => {
							axis._panStart = axis.get("start")!;
							axis._panEnd = axis.get("end")!;
						})
					}
				}
				this._movePoints[pointerId] = event.point;
			}
		}

		// a first finger: the end of an earlier pan may never have come
		if (this._downPoint && originalEvent.pointerId !== this._panPointerId && originalEvent.isPrimary === true) {
			this._downPoint = undefined;
		}

		// a second finger leaves the pan to the first
		if ((this.get("panX") || this.get("panY")) && !(this._downPoint && originalEvent.pointerId !== this._panPointerId)) {

			if (local.x >= 0 && local.y >= 0 && local.x <= plotContainer.width() && local.y <= plotContainer.height()) {
				//this._downPoint = local;
				this._downPoint = { x: originalEvent.clientX, y: originalEvent.clientY };
				this._panPointerId = originalEvent.pointerId;
				this._panAt = undefined;
				this._panFrom = this._downPoint;

				const panX = this.get("panX");
				const panY = this.get("panY");

				if (panX) {
					this.xAxes.each((axis) => {
						axis._panStart = axis.get("start")!;
						axis._panEnd = axis.get("end")!;
					})
				}
				if (panY) {
					this.yAxes.each((axis) => {
						axis._panStart = axis.get("start")!;
						axis._panEnd = axis.get("end")!;
					})
				}

				const eventType = "panstarted";
				if (this.events.isEnabled(eventType)) {
					this.events.dispatch(eventType, { type: eventType, target: this, originalEvent: event.originalEvent });
				}
			}
		}
	}

	protected _handleWheelAnimation(animation?: Animation<any>) {
		if (animation) {
			animation.events.on("stopped", () => {
				this._dispatchWheelAnimation();
			})
		}
		else {
			this._dispatchWheelAnimation();
		}
	}

	protected _dispatchWheelAnimation() {
		const eventType = "wheelended";
		if (this.events.isEnabled(eventType)) {
			this.events.dispatch(eventType, { type: eventType, target: this });
		}
	}

	protected _handlePlotUp(event: ISpritePointerEvent) {
		const downPoint = this._downPoint;
		if (downPoint && (event.originalEvent as any).pointerId !== this._panPointerId) {
			// another finger lifted: the pan goes on with its own finger, from where that is now
			this._downPoint = this._panAt || downPoint;
			this._anchorPan(!!this.get("panX"), !!this.get("panY"));
			return;
		}
		if (downPoint) {
			if (this.get("panX") || this.get("panY")) {
				const from = this._panFrom || downPoint;
				if (event.cancelled || (event.originalEvent.clientX == from.x && event.originalEvent.clientY == from.y)) {
					const eventType = "pancancelled";
					if (this.events.isEnabled(eventType)) {
						this.events.dispatch(eventType, { type: eventType, target: this, originalEvent: event.originalEvent });
					}
				}

				const eventType = "panended";
				if (this.events.isEnabled(eventType)) {
					this.events.dispatch(eventType, { type: eventType, target: this, originalEvent: event.originalEvent });
				}
			}
		}

		// TODO: handle multitouch
		this._downPoint = undefined;
		this.xAxes.each((xAxis) => {
			xAxis._isPanning = false;
		})
		this.yAxes.each((yAxis) => {
			yAxis._isPanning = false;
		})
	}

	// a pan starts again from where the axes are now
	protected _anchorPan(panX: boolean, panY: boolean) {
		if (panX) {
			this.xAxes.each((axis) => {
				axis._panStart = axis.get("start")!;
				axis._panEnd = axis.get("end")!;
			})
		}
		if (panY) {
			this.yAxes.each((axis) => {
				axis._panStart = axis.get("start")!;
				axis._panEnd = axis.get("end")!;
			})
		}
	}

	protected _handlePlotMove(event: ISpritePointerEvent) {
		const plotContainer = this.plotContainer;
		const originalEvent = event.originalEvent as any;
		if (this._downPoint && originalEvent.pointerId === this._panPointerId) {
			this._panAt = { x: originalEvent.clientX, y: originalEvent.clientY };
		}

		if (this.get("pinchZoomX") || this.get("pinchZoomY")) {
			const touchEvent = event.originalEvent as any;
			const pointerId = touchEvent.pointerId;

			if (pointerId) {
				this._movePoints[pointerId] = event.point;

				if ($object.keys(plotContainer._downPoints).length > 1) {
					this._handlePinch();
					return;
				}
			}
		}

		let downPoint = this._downPoint!;

		if (downPoint && (event.originalEvent as any).pointerId === this._panPointerId) {

			downPoint = plotContainer.toLocal(this._root.documentPointToRoot(downPoint));
			let local = plotContainer.toLocal(event.point);

			const panX = this.get("panX");
			const panY = this.get("panY");

			this._panAxes(downPoint, local, !!panX, !!panY);
		}
	}

	// pans the axes as if a pointer moved from `downPoint` to `local`, both in the plot area
	protected _panAxes(downPoint: IPoint, local: IPoint, panX: boolean, panY: boolean) {
		const plotContainer = this.plotContainer;
		if (panX) {

			let scrollbarX = this.get("scrollbarX");
			if (scrollbarX) {
				scrollbarX.events.disableType("rangechanged");
			}

			this.xAxes.each((axis) => {
				if (axis.get("panX")) {
					axis._isPanning = true;
					//const maxDeviation = axis.get("maxDeviation", 0);
					let panStart = axis._panStart;
					let panEnd = axis._panEnd;
					let difference = (panEnd - panStart);
					let deltaX = difference * (downPoint.x - local.x) / plotContainer.width();

					if (axis.get("renderer").get("inversed")) {
						deltaX *= -1;
					}
					let start = panStart + deltaX;
					let end = panEnd + deltaX;

					if (end - start < 1 + axis.get("maxDeviation", 1) * 2) {
						axis.set("start", start);
						axis.set("end", end);
					}
				}
			})
			if (scrollbarX) {
				scrollbarX.events.enableType("rangechanged");
			}
		}
		if (panY) {

			let scrollbarY = this.get("scrollbarY");
			if (scrollbarY) {
				scrollbarY.events.disableType("rangechanged");
			}

			this.yAxes.each((axis) => {
				if (axis.get("panY")) {
					axis._isPanning = true;
					//const maxDeviation = axis.get("maxDeviation", 0);

					let panStart = axis._panStart;
					let panEnd = axis._panEnd;
					let difference = (panEnd - panStart);
					let deltaY = difference * (downPoint.y - local.y) / plotContainer.height();
					if (axis.get("renderer").get("inversed")) {
						deltaY *= -1;
					}
					let start = panStart - deltaY;
					let end = panEnd - deltaY;

					if (end - start < 1 + axis.get("maxDeviation", 1) * 2) {
						axis.set("start", start);
						axis.set("end", end);
					}
				}
			})

			if (scrollbarY) {
				scrollbarY.events.enableType("rangechanged");
			}

		}
	}

	protected _handlePinch() {
		const plotContainer = this.plotContainer;
		let i = 0;
		let downPoints: Array<IPoint> = [];
		let movePoints: Array<IPoint> = [];

		$object.each(plotContainer._downPoints, (k, point) => {
			downPoints[i] = this._pinchFrom[k] || point;
			let movePoint = this._movePoints[k];
			if (movePoint) {
				movePoints[i] = movePoint;
			}
			i++;
		});

		if (downPoints.length > 1 && movePoints.length > 1) {
			const w = plotContainer.width();
			const h = plotContainer.height();

			let downPoint0 = downPoints[0];
			let downPoint1 = downPoints[1];

			let movePoint0 = movePoints[0];
			let movePoint1 = movePoints[1];

			if (downPoint0 && downPoint1 && movePoint0 && movePoint1) {

				movePoint0 = plotContainer.toLocal(movePoint0)
				movePoint1 = plotContainer.toLocal(movePoint1)

				downPoint0 = plotContainer.toLocal(downPoint0)
				downPoint1 = plotContainer.toLocal(downPoint1)

				if (this.get("pinchZoomX")) {
					const downStartX = this._downStartX;
					const downEndX = this._downEndX;

					if (downStartX != null && downEndX != null) {

						if (downPoint0.x > downPoint1.x) {
							[downPoint0, downPoint1] = [downPoint1, downPoint0];
							[movePoint0, movePoint1] = [movePoint1, movePoint0];
						}

						let downPos0 = downStartX + (downPoint0.x / w) * (downEndX - downStartX);
						let downPos1 = downStartX + (downPoint1.x / w) * (downEndX - downStartX);

						let movePos0 = downStartX + (movePoint0.x / w) * (downEndX - downStartX);
						let movePos1 = downStartX + (movePoint1.x / w) * (downEndX - downStartX);

						let initialDistance = Math.max(0.001, downPos1 - downPos0);
						let currentDistance = Math.max(0.001, movePos1 - movePos0);


						let d = initialDistance / currentDistance;

						let s = downStartX * d + downPos0 - movePos0 * d;
						let e = downEndX * d + downPos1 - movePos1 * d;

						this.xAxes.each((xAxis) => {
							let sa = xAxis.fixPosition(s);
							let ea = xAxis.fixPosition(e);

							xAxis.zoom(sa, ea, 0);
						})
					}
				}
				if (this.get("pinchZoomY")) {
					const downStartY = this._downStartY;
					const downEndY = this._downEndY;

					if (downStartY != null && downEndY != null) {

						if (downPoint0.y < downPoint1.y) {
							[downPoint0, downPoint1] = [downPoint1, downPoint0];
							[movePoint0, movePoint1] = [movePoint1, movePoint0];
						}

						let downPos0 = downStartY + (1 - downPoint0.y / h) * (downEndY - downStartY);
						let downPos1 = downStartY + (1 - downPoint1.y / h) * (downEndY - downStartY);

						let movePos0 = downStartY + (1 - movePoint0.y / h) * (downEndY - downStartY);
						let movePos1 = downStartY + (1 - movePoint1.y / h) * (downEndY - downStartY);

						let initialDistance = Math.max(0.001, downPos1 - downPos0);
						let currentDistance = Math.max(0.001, movePos1 - movePos0);

						let d = initialDistance / currentDistance;

						let s = downStartY * d + downPos0 - movePos0 * d;
						let e = downEndY * d + downPos1 - movePos1 * d;

						this.yAxes.each((yAxis) => {

							let sa = yAxis.fixPosition(s);
							let ea = yAxis.fixPosition(e);

							yAxis.zoom(sa, ea, 0);
						})
					}
				}

				const panX = !this.get("pinchZoomX") && !!this.get("panX");
				const panY = !this.get("pinchZoomY") && !!this.get("panY");
				if (panX || panY) {
					const downCenter = { x: (downPoint0.x + downPoint1.x) / 2, y: (downPoint0.y + downPoint1.y) / 2 };
					const moveCenter = { x: (movePoint0.x + movePoint1.x) / 2, y: (movePoint0.y + movePoint1.y) / 2 };
					this._panAxes(downCenter, moveCenter, panX, panY);
				}
			}
		}
	}

	public _handleCursorPosition() {
		const cursor = this.get("cursor");
		if (cursor) {
			const cursorPoint = cursor.getPrivate("point");

			let snapToSeries = cursor.get("snapToSeries");

			if (cursor._downPoint) {
				snapToSeries = undefined;
			}

			if (snapToSeries && cursorPoint && !this._snapLater) {
				const snapToSeriesBy = cursor.get("snapToSeriesBy");
				const dataItems: Array<DataItem<IXYSeriesDataItem>> = [];
				$array.each(snapToSeries, (series) => {
					if (!series.isHidden() && !series.isHiding()) {
						if (snapToSeriesBy != "x!" && snapToSeriesBy != "y!") {
							const startIndex = series.startIndex();
							const endIndex = series.endIndex();
							for (let i = startIndex; i < endIndex; i++) {
								const dataItem = series.dataItems[i];
								if (dataItem && !dataItem.isHidden()) {
									dataItems.push(dataItem);
								}
							}
						}
						else {
							const tooltipDataItem = series.get("tooltipDataItem");
							if (tooltipDataItem) {
								dataItems.push(tooltipDataItem);
							}
						}
					}
				})

				let minDistance = Infinity;
				let closestItem: DataItem<IXYSeriesDataItem> | undefined;

				$array.each(dataItems, (dataItem) => {
					const point = dataItem.get("point");

					if (point) {
						let distance = 0;
						if (snapToSeriesBy == "x" || snapToSeriesBy == "x!") {
							distance = Math.abs(cursorPoint.x - point.x);
						}
						else if (snapToSeriesBy == "y" || snapToSeriesBy == "y!") {
							distance = Math.abs(cursorPoint.y - point.y);
						}
						else {
							distance = Math.hypot(cursorPoint.x - point.x, cursorPoint.y - point.y);
						}
						if (distance < minDistance) {
							minDistance = distance;
							closestItem = dataItem;
						}
					}
				})

				$array.each(snapToSeries, (series) => {
					const tooltip = series.get("tooltip");
					if (tooltip) {
						tooltip._setDataItem(undefined);
					}
				})

				if (closestItem) {
					let series = closestItem.component as XYSeries;
					series.showDataItemTooltip(closestItem);
					series.setRaw("tooltipDataItem", closestItem);

					const point = closestItem.get("point");
					if (point) {

						// removing x and y to solve #72225
						cursor._snapTo(series.toGlobal({ x: point.x - series.x(), y: point.y - series.y() }));
					}
				}
			}
		}
	}

	public _updateCursor() {
		let cursor = this.get("cursor");
		if (cursor) {
			// the series still sit where the old zoom put them: snapping waits for the frame to end
			this._snapLater = true;
			try {
				cursor.updateCursor();
			}
			finally {
				this._snapLater = false;
			}
			this._updateCursorLater();
		}
	}

	protected _snapLater: boolean = false;
	protected _cursorLater?: IDisposer;

	/**
	 * Once the frame is drawn, a shown cursor finds its data item, legend
	 * values and snap point again, e.g. after data changed under it.
	 *
	 * @ignore
	 */
	public _updateCursorLater() {
		if (!this._cursorLater) {
			this._cursorLater = this._root.events.once("frameended", () => {
				this._cursorLater = undefined;
				const cursor = this.get("cursor");
				if (!this.isDisposed() && cursor && !cursor.isHidden()) {
					cursor._refresh();
				}
			});
		}
	}

	protected _addCursor(cursor: XYCursor) {
		this.plotContainer.children.push(cursor);
	}

	public _prepareChildren() {
		super._prepareChildren();

		this.series.each((series) => {
			this._colorize(series);
		})

		if (this.isDirty("wheelX") || this.isDirty("wheelY")) {
			this._handleSetWheel();
		}

		if (this.isDirty("cursor")) {
			const previous = this._prevSettings.cursor;
			const cursor = this.get("cursor")!;
			if (cursor !== previous) {
				this._disposeProperty("cursor");
				if (previous) {
					previous.dispose();
				}
				if (cursor) {
					cursor._setChart(this);
					this._addCursor(cursor);

					this._pushPropertyDisposer("cursor", cursor.events.on("selectended", () => {
						this._handleCursorSelectEnd();
					}))
				}

				//this.setRaw("cursor", cursor) // to reset previous value
				this._prevSettings.cursor = cursor;
			}
		}

		if (this.isDirty("scrollbarX")) {
			const previous = this._prevSettings.scrollbarX;
			const scrollbarX = this.get("scrollbarX")!;
			if (scrollbarX !== previous) {
				this._disposeProperty("scrollbarX");
				if (previous) {
					previous.dispose();
				}
				if (scrollbarX) {
					this._placeScrollbar("scrollbarX", scrollbarX, this.topAxesContainer, this.bottomAxesContainer);

					// Starts at the axes' zoom, so that its first range doesn't reset it
					const axis = this.xAxes.getIndex(0);
					if (axis && !scrollbarX.isUserSetting("start") && !scrollbarX.isUserSetting("end")) {
						this._handleAxisSelection(axis, true);
					}

					this._pushPropertyDisposer("scrollbarX", scrollbarX.events.on("rangechanged", (e) => {
						this._handleScrollbar(this.xAxes, e.start, e.end, e.grip);
					}))

					this._pushPropertyDisposer("scrollbarX", scrollbarX.events.on("released", () => {
						this.xAxes.each((axis) => {
							if (axis.get("zoomable")) {
								this._handleAxisSelection(axis);
							}
						})
					}))

					// Used to populate `ariaLabel` with meaningful values
					scrollbarX.setPrivate("positionTextFunction", (position: number, isEnd?: boolean) => {
						const axis = this.xAxes.getIndex(0);
						return axis ? axis._scrollbarText(position, isEnd) : "";
					});

					// An inversed axis has its values going right to left
					scrollbarX.setPrivate("reversedFunction", () => {
						const axis = this.xAxes.getIndex(0);
						return axis ? axis.fixPosition(0) == 1 : false;
					});

				}

				this._prevSettings.scrollbarX = scrollbarX;
			}
		}

		if (this.isDirty("scrollbarY")) {
			const previous = this._prevSettings.scrollbarY;
			const scrollbarY = this.get("scrollbarY")!;
			if (scrollbarY !== previous) {
				this._disposeProperty("scrollbarY");
				if (previous) {
					previous.dispose();
				}
				if (scrollbarY) {
					this._placeScrollbar("scrollbarY", scrollbarY, this.rightAxesContainer, this.leftAxesContainer, true);

					// Starts at the axes' zoom, so that its first range doesn't reset it
					const axis = this.yAxes.getIndex(0);
					if (axis && !scrollbarY.isUserSetting("start") && !scrollbarY.isUserSetting("end")) {
						this._handleAxisSelection(axis, true);
					}

					this._pushPropertyDisposer("scrollbarY", scrollbarY.events.on("rangechanged", (e) => {
						this._handleScrollbar(this.yAxes, e.start, e.end, e.grip);
					}))

					this._pushPropertyDisposer("scrollbarY", scrollbarY.events.on("released", () => {
						this.yAxes.each((axis) => {
							if (axis.get("zoomable")) {
								this._handleAxisSelection(axis);
							}
						})
					}))

					// Used to populate `ariaLabel` with meaningful values
					scrollbarY.setPrivate("positionTextFunction", (position: number, isEnd?: boolean) => {
						const axis = this.yAxes.getIndex(0);
						return axis ? axis._scrollbarText(position, isEnd) : "";
					});

					// Values go bottom to top unless the axis is inversed
					scrollbarY.setPrivate("reversedFunction", () => {
						const axis = this.yAxes.getIndex(0);
						return axis ? axis.fixPosition(0) == 1 : false;
					});

				}
				this._prevSettings.scrollbarY = scrollbarY;
			}
		}

		this._handleZoomOut();
	}

	/**
	 * Puts a scrollbar into one of two containers, depending on its `opposite`
	 * setting, and moves it over if the setting changes later. `unshift` is for
	 * the left container, which fills left to right, so the scrollbar has to go
	 * in at the front to end up outside the axes. `outsideAxes`, when set,
	 * decides the order instead.
	 *
	 * @ignore
	 */
	/**
	 * The size `autoHide` compares: the chart's width for a vertical scrollbar, its height for a horizontal one.
	 *
	 * @ignore
	 */
	protected _autoHideSize(vertical: boolean): number {
		return vertical ? this.width() : this.height();
	}

	// `autoHide`: a scrollbar is hidden by the chart's size across it, which its going does not
	// change; pinching zooms while it is hidden
	protected _autoHideScrollbar(key: "scrollbarX" | "scrollbarY", scrollbar: Scrollbar, release?: boolean) {
		const autoHide = scrollbar.get("autoHide");
		let hide = false;
		if (!release && autoHide != null && !scrollbar.isDisposed() && !(scrollbar.isUserSetting("forceHidden") && !scrollbar.isComputedSetting("forceHidden"))) {
			const across = this._autoHideSize(scrollbar.get("orientation") == "vertical");
			hide = across > 0 && across <= autoHide;
		}
		if (hide != !!scrollbar.getPrivate("autoHidden")) {
			if (!scrollbar.isDisposed()) {
				setFit(scrollbar, "forceHidden", hide ? true : undefined);
				scrollbar.setPrivate("autoHidden", hide);
			}
			if (!this.isDisposed()) {
				setFit(this, key == "scrollbarX" ? "pinchZoomX" : "pinchZoomY", hide ? true : undefined);
			}
		}
	}

	protected _placeScrollbar(key: "scrollbarX" | "scrollbarY", scrollbar: Scrollbar, container: Container, oppositeContainer: Container, unshift?: boolean) {
		// a chart's scrollbar, for theme rules, but not the scrollbars of what is inside it
		if (!scrollbar.hasTag("chart")) {
			scrollbar._setC("themeTagsSelf", $utils.mergeTags(scrollbar.get("themeTagsSelf"), ["chart"]));
			if (scrollbar.parent) {
				scrollbar._applyThemes();
			}
		}
		// `autoHide`: checked when the chart's size or the scrollbar's settings change
		const check = () => this._autoHideScrollbar(key, scrollbar);
		this._pushPropertyDisposer(key, this.onPrivate("width", check));
		this._pushPropertyDisposer(key, this.onPrivate("height", check));
		this._pushPropertyDisposer(key, scrollbar.on("autoHide", check));
		this._pushPropertyDisposer(key, scrollbar.on("forceHidden", check));
		this._pushPropertyDisposer(key, new Disposer(() => {
			this._autoHideScrollbar(key, scrollbar, true);
		}));
		check();

		const place = () => {
			const opposite = scrollbar.get("opposite");
			const target = opposite ? oppositeContainer : container;
			const children = target.children;
			const outside = scrollbar.get("outsideAxes");
			const front = outside == null ? !!(opposite && unshift) : this._scrollbarInFront(target, outside);
			const index = front ? 0 : children.length - 1;

			if (scrollbar.parent != target || children.indexOf(scrollbar) != index) {
				// A vertical layout only ever sets a child's private `y` and a
				// horizontal one only `x`, so whatever the new container does not
				// own would keep the value the previous one gave it. Drop both, the
				// same way a container resets its children when its own layout
				// changes.
				scrollbar.removePrivate("x");
				scrollbar.removePrivate("y");

				if (front) {
					children.moveValue(scrollbar, 0);
				}
				else {
					children.moveValue(scrollbar);
				}

				// Inserting a child only marks the container it came from, so make
				// the receiving side re-measure and lay out again.
				target.markDirtyBounds();

				// A vertical scrollbar changes the width of the left/right
				// containers, which the top/bottom padding is derived from. Those
				// widths only settle once the layout has run, hence the wait.
				this._root.events.once("frameended", () => {
					if (!this.isDisposed()) {
						this._updateChartLayout();
					}
				});
			}
		}

		if (!scrollbar.parent) {
			place();
		}

		this._disposers.push(scrollbar.on("outsideAxes", () => {
			const parent = scrollbar.parent;
			if (parent == container || parent == oppositeContainer) {
				place();
			}
		}));

		this._pushPropertyDisposer(key, scrollbar.on("opposite", () => {
			// only move scrollbars the chart placed itself
			const parent = scrollbar.parent;
			if (parent == container || parent == oppositeContainer) {
				place();
			}
		}))
	}

	protected _processSeries(series: this["_seriesType"]) {
		super._processSeries(series);

		const xAxis = series.get("xAxis");
		const yAxis = series.get("yAxis");

		$array.move(xAxis.series, series);
		$array.move(yAxis.series, series);

		series._posXDp = series.addDisposer(xAxis.events.on("positionchanged", () => {
			series._fixPosition();
		}))

		series._posYDp = series.addDisposer(yAxis.events.on("positionchanged", () => {
			series._fixPosition();
		}))

		if (!series.get("baseAxis")) {
			// the chart working it out, not something anyone asked for
			if (yAxis.isType<CategoryAxis<any>>("CategoryAxis") || yAxis.isType<DateAxis<any>>("DateAxis")) {
				series._setC("baseAxis", yAxis);
			}
			else {
				series._setC("baseAxis", xAxis);
			}
		}

		if (series.get("stacked")) {
			series._markDirtyKey("stacked");
			$array.each(series.dataItems, (dataItem) => {
				dataItem.set("stackToItemY", undefined);
				dataItem.set("stackToItemX", undefined);
			})
		}
		series._markDirtyAxes();
		yAxis.markDirtyExtremes();
		xAxis.markDirtyExtremes();
		xAxis._seriesAdded = true;
		yAxis._seriesAdded = true;

		this._colorize(series);
	}

	protected _colorize(series: this["_seriesType"]) {
		const colorSet = this.get("colors")!;
		// A series coloring its own data items still takes a color of its own: it
		// is what the columns go back to when that is switched off again
		if (colorSet) {
			if (series.get("fill") == null) {
				const color = colorSet.next();

				series._setSoft("stroke", color);
				series._setSoft("fill", color);
			}
		}
		const patternSet = this.get("patterns")!;
		if (patternSet) {
			if (series.get("fillPattern") == null) {
				const pattern = patternSet.next();

				series._setSoft("fillPattern", pattern);
			}
		}

		// Cycle stroke widths / dash arrays for line series (those that have a
		// `strokes` list), keyed by the series' position — so line series can be
		// told apart by weight and dashiness without relying on color.
		const strokeWidths = this.get("strokeWidths");
		const strokeDasharrays = this.get("strokeDasharrays");
		if (strokeWidths || strokeDasharrays) {
			const strokes = (series as any).strokes;
			if (strokes && strokes.template) {
				const index = this.series.indexOf(series);
				if (strokeWidths && strokeWidths.length > 0) {
					strokes.template._setC("strokeWidth", strokeWidths[index % strokeWidths.length]);
				}
				if (strokeDasharrays && strokeDasharrays.length > 0) {
					strokes.template._setC("strokeDasharray", strokeDasharrays[index % strokeDasharrays.length]);
				}
			}
		}
	}

	protected _handleCursorSelectEnd() {
		const cursor = this.get("cursor")!;
		const behavior = cursor.get("behavior");

		const downPositionX = cursor.getPrivate("downPositionX", 0);
		const downPositionY = cursor.getPrivate("downPositionY", 0);

		const positionX = Math.min(1, Math.max(0, cursor.getPrivate("positionX", 0.5)));
		const positionY = Math.min(1, Math.max(0, cursor.getPrivate("positionY", 0.5)));

		this.xAxes.each((axis) => {
			if (behavior === "zoomX" || behavior === "zoomXY") {
				let position0 = axis.toAxisPosition(downPositionX);
				let position1 = axis.toAxisPosition(positionX);

				axis.zoom(position0, position1);
			}
			axis.setPrivate("updateScrollbar", true);
		})

		this.yAxes.each((axis) => {
			if (behavior === "zoomY" || behavior === "zoomXY") {
				let position0 = axis.toAxisPosition(downPositionY);
				let position1 = axis.toAxisPosition(positionY);
				axis.zoom(position0, position1);
			}
			axis.setPrivate("updateScrollbar", true);
		})
	}

	protected _handleScrollbar(axes: ListAutoDispose<Axis<any>>, start: number, end: number, priority?: "start" | "end") {

		axes.each((axis) => {

			let axisStart = axis.fixPosition(start);
			let axisEnd = axis.fixPosition(end);

			let zoomAnimation = axis.zoom(axisStart, axisEnd, undefined, priority);

			const updateScrollbar = "updateScrollbar";
			axis.setPrivateRaw(updateScrollbar, false);

			if (zoomAnimation) {
				zoomAnimation.events.on("stopped", () => {
					axis.setPrivateRaw(updateScrollbar, true);
				});
			}
			else {
				axis.setPrivateRaw(updateScrollbar, true);
			}
		})
	}


	protected _processAxis<R extends AxisRenderer>(axes: ListAutoDispose<Axis<R>>, container: Container): IDisposer {
		return axes.events.onAll((change) => {
			if (change.type === "clear") {
				$array.each(change.oldValues, (axis) => {
					this._removeAxis(axis);
				})
			} else if (change.type === "push") {
				container.children.push(change.newValue);
				change.newValue.processChart(this);
			} else if (change.type === "setIndex") {
				container.children.setIndex(change.index, change.newValue);
				change.newValue.processChart(this);
			} else if (change.type === "insertIndex") {
				container.children.insertIndex(change.index, change.newValue);
				change.newValue.processChart(this);
			} else if (change.type === "removeIndex") {
				this._removeAxis(change.oldValue);
			} else if (change.type === "moveIndex") {
				container.children.moveValue(change.value, change.newIndex);
				change.value.processChart(this);
			} else {
				throw new Error("Unknown IListEvent type");
			}
			this._keepScrollbarsInPlace();
		});
	}

	// Whether a scrollbar goes first in an axes container: the top and left
	// ones fill from the outside in, the bottom and right ones from the plot out
	protected _scrollbarInFront(container: Container, outside: boolean): boolean {
		const outerFirst = container === this.topAxesContainer || container === this.leftAxesContainer;
		return outside ? outerFirst : !outerFirst;
	}

	/**
	 * Keeps scrollbars with `outsideAxes` set on their side of the axes when
	 * axes come or move.
	 *
	 * @ignore
	 */
	public _keepScrollbarsInPlace() {
		$array.each([this.get("scrollbarX"), this.get("scrollbarY")], (scrollbar) => {
			if (scrollbar) {
				const outside = scrollbar.get("outsideAxes");
				const parent = scrollbar.parent;
				if (outside != null && parent && (parent === this.topAxesContainer || parent === this.bottomAxesContainer || parent === this.leftAxesContainer || parent === this.rightAxesContainer)) {
					const children = parent.children;
					if (this._scrollbarInFront(parent, outside)) {
						if (children.indexOf(scrollbar) != 0) {
							children.moveValue(scrollbar, 0);
						}
					}
					else if (children.indexOf(scrollbar) != children.length - 1) {
						children.moveValue(scrollbar);
					}
				}
			}
		});
	}

	protected _removeAxis(axis: Axis<AxisRenderer>) {
		if (!axis.isDisposed()) {
			const axisParent = axis.parent
			if (axisParent) {
				axisParent.children.removeValue(axis);
			}

			const gridContainer = axis.gridContainer;
			const gridParent = gridContainer.parent;
			if (gridParent) {
				gridParent.children.removeValue(gridContainer);
			}

			const topGridContainer = axis.topGridContainer;
			const topGridParent = topGridContainer.parent;
			if (topGridParent) {
				topGridParent.children.removeValue(topGridContainer);
			}
		}
	}

	public _updateChartLayout() {
		const left = this.leftAxesContainer.width();
		const right = this.rightAxesContainer.width();

		const bottomAxesContainer = this.bottomAxesContainer;
		bottomAxesContainer.set("paddingLeft", left);
		bottomAxesContainer.set("paddingRight", right);

		const topAxesContainer = this.topAxesContainer;
		topAxesContainer.set("paddingLeft", left);
		topAxesContainer.set("paddingRight", right);
	}

	/**
	 * @ignore
	 */
	public processAxis(axis: Axis<AxisRenderer>) {
		var cursor = this.get("cursor");
		if (cursor) {
			this.addDisposer(axis.on("start", () => {
				this._updateCursor();
			}))

			this.addDisposer(axis.on("end", () => {
				this._updateCursor();
			}))
		}
	}


	public _handleAxisSelection(axis: Axis<any>, force?: boolean) {

		let start = axis.fixPosition(axis.get("start", 0));
		let end = axis.fixPosition(axis.get("end", 1));

		if (start > end) {
			[start, end] = [end, start];
		}

		if (this.xAxes.indexOf(axis) != -1) {
			if (force || axis.getPrivate("updateScrollbar")) {
				let scrollbarX = this.get("scrollbarX");

				if (scrollbarX && (!scrollbarX.getPrivate("isBusy") || force)) {
					scrollbarX._setCRaw("start", start);
					scrollbarX._setCRaw("end", end);
					scrollbarX.updateGrips();
				}
			}
		}
		else if (this.yAxes.indexOf(axis) != -1) {
			if (force || axis.getPrivate("updateScrollbar")) {
				let scrollbarY = this.get("scrollbarY");

				if (scrollbarY && (!scrollbarY.getPrivate("isBusy") || force)) {
					scrollbarY._setCRaw("start", start);
					scrollbarY._setCRaw("end", end);
					scrollbarY.updateGrips();
				}
			}
		}

		this._handleZoomOut();
	}

	protected _handleZoomOut() {
		let zoomOutButton = this.zoomOutButton;
		if (zoomOutButton && zoomOutButton.parent) {
			let visible = false;
			this.xAxes.each((axis) => {
				if (axis.get("zoomOut", true) && !axis._isSynced()) {
					if ($math.round(axis.get("start", 0), 5) != 0 || $math.round(axis.get("end", 1), 5) != 1) {
						visible = true;
					}
				}
			})
			this.yAxes.each((axis) => {
				if (axis.get("zoomOut", true) && !axis._isSynced()) {
					if ($math.round(axis.get("start", 0), 5) != 0 || $math.round(axis.get("end", 1), 5) != 1) {
						visible = true;
					}
				}
			})

			if (visible) {
				if (zoomOutButton.isHidden()) {
					zoomOutButton.show();
				}
			}
			else {
				zoomOutButton.hide();
			}
		}
	}

	/**
	 * Checks if a point is within the plot area.
	 *
	 * @param   point  Point relative to the plot area
	 * @return         `true` if the point is within the plot area
	 */
	public inPlot(point: IPoint): boolean {
		const plotContainer = this.plotContainer;
		const otherCharts = this.getPrivate("otherCharts", this._otherCharts);
		const global = plotContainer.toGlobal(point);

		if (point.x >= -0.5 && point.y >= -0.5 && point.x <= plotContainer.width() + 0.5 && point.y <= plotContainer.height() + 0.5) {
			return true;
		}
		if (otherCharts) {

			for (let i = otherCharts.length - 1; i >= 0; i--) {
				const chart = otherCharts[i];

				if (chart != this) {
					const chartPlotContainer = chart.plotContainer;
					const documentPoint = this._root.rootPointToDocument(global);
					const chartRoot = chart._root.documentPointToRoot(documentPoint);
					const local = chartPlotContainer.toLocal(chartRoot);
					if (local.x >= -0.1 && local.y >= -0.1 && local.x <= chartPlotContainer.width() + 0.1 && local.y <= chartPlotContainer.height() + 0.1) {
						return true;
					}
				}
			}
		}

		return false;
	}

	/**
	 * @ignore
	 */
	public arrangeTooltips() {
		const plotContainer = this.plotContainer;

		const w = plotContainer.width();
		const h = plotContainer.height();

		let hh = this.height();

		const bounds = this._root.tooltipContainer.get("layerMargin");

		if (bounds) {
			if (bounds.bottom > hh) {
				hh = bounds.bottom;
			}
		}

		let plotT = plotContainer._display.toGlobal({ x: 0, y: 0 });
		let plotB = plotContainer._display.toGlobal({ x: w, y: h });

		const tooltips: Array<Tooltip> = [];
		let sum = 0;

		let minDistance = Infinity;
		let movePoint = this._movePoint;
		let maxTooltipDistance = this.get("maxTooltipDistance");
		let maxTooltipDistanceBy = this.get("maxTooltipDistanceBy", "xy");
		let closest: XYSeries;
		let closestPoint: IPoint;

		if ($type.isNumber(maxTooltipDistance)) {
			this.series.each((series) => {
				if (!series.isHidden()) {
					const tooltip = series.get("tooltip");
					if (tooltip) {
						let point = tooltip.get("pointTo")!;
						if (point) {
							let distance = Math.hypot(movePoint.x - point.x, movePoint.y - point.y);
							if (maxTooltipDistanceBy == "x") {
								distance = Math.abs(movePoint.x - point.x);
							}
							else if (maxTooltipDistanceBy == "y") {
								distance = Math.abs(movePoint.y - point.y);
							}

							if (distance < minDistance) {
								minDistance = distance;
								closest = series;
								closestPoint = point;
							}
						}
					}
				}
			})
		}
		const tooltipSeries: Array<XYSeries> = [];

		this.series.each((series) => {
			const tooltip = series.get("tooltip")!;

			if (tooltip && !tooltip.get("forceHidden")) {
				let hidden = false;
				let point = tooltip.get("pointTo")!;
				if (point) {
					if (maxTooltipDistance >= 0) {
						let point = tooltip.get("pointTo")!;
						if (point && closestPoint) {
							if (series != closest) {
								let distance = Math.hypot(closestPoint.x - point.x, closestPoint.y - point.y);
								if (maxTooltipDistanceBy == "x") {
									distance = Math.abs(closestPoint.x - point.x);
								}
								else if (maxTooltipDistanceBy == "y") {
									distance = Math.abs(closestPoint.y - point.y);
								}

								if (distance > maxTooltipDistance) {
									hidden = true;
								}
							}
						}
					}
					else if (maxTooltipDistance == -1) {
						if (series != closest) {
							hidden = true;
						}
					}

					if (!this.inPlot(this._tooltipToLocal(point)) || !tooltip.dataItem) {
						hidden = true;
					}
					else {
						if (!hidden) {
							sum += point.y;
						}
					}

					if (hidden || series.isHidden() || series.isHiding()) {
						tooltip.hide(0);
					}
					else {
						tooltip.show();
						tooltips.push(tooltip);

						tooltipSeries.push(series);
					}
				}
			}
		})

		// an equal list does not mark the chart, and so all its series, for a redraw
		const shownSeries = this.getPrivate("tooltipSeries");
		if (!shownSeries || shownSeries.length !== tooltipSeries.length || $array.findIndex(shownSeries, (s, i) => s !== tooltipSeries[i]) !== -1) {
			this.setPrivate("tooltipSeries", tooltipSeries);
		}
		else {
			this.setPrivateRaw("tooltipSeries", tooltipSeries);
		}

		if (this.get("arrangeTooltips")) {

			let totalTooltipH = 0;
			let tooltipCount = 0;

			const tooltipContainer = this._root.tooltipContainer;

			const count = tooltips.length;
			const average = sum / count;

			if (average > h / 2 + plotT.y) {
				tooltips.sort((a, b) => $order.compareNumber(b.get("pointTo")!.y, a.get("pointTo")!.y));

				let prevY = plotB.y;

				$array.each(tooltips, (tooltip) => {
					let height = tooltip.height();
					tooltipCount++;
					totalTooltipH += height;
					let centerY = tooltip.get("centerY");
					if (centerY instanceof Percent) {
						height *= centerY.value;
					}
					height += tooltip.get("marginBottom", 0);

					tooltip.set("bounds", { left: plotT.x, top: plotT.y, right: plotB.x, bottom: prevY })
					tooltip.setPrivate("customData", { left: plotT.x, top: plotT.y, right: plotB.x, bottom: prevY })
					prevY = Math.min(prevY - height, tooltip._fy - height);
					if (tooltip.parent == tooltipContainer) {
						tooltipContainer.children.moveValue(tooltip, 0);
					}
				})
				if (prevY < 0) {
					tooltips.reverse();
					let prevBottom = prevY;

					$array.each(tooltips, (tooltip) => {
						tooltipCount++;
						let bounds = tooltip.get("bounds");
						if (bounds) {
							let top = bounds.top - prevY;
							let bottom = bounds.bottom - prevY;
							if (top < prevBottom) {
								top = prevBottom;
								bottom = top + tooltip.height();
							}
							tooltip.set("bounds", { left: bounds.left, top: top, right: bounds.right, bottom: bottom })
							prevBottom = bounds.bottom - prevY + tooltip.get("marginBottom", 0);
						}
					})
				}
			}
			else {
				tooltips.reverse();
				tooltips.sort((a, b) => $order.compareNumber(a.get("pointTo")!.y, b.get("pointTo")!.y));

				let prevY = 0;
				$array.each(tooltips, (tooltip) => {
					tooltipCount++;
					let height = tooltip.height();
					totalTooltipH += height;
					let centerY = tooltip.get("centerY");
					if (centerY instanceof Percent) {
						height *= centerY.value;
					}
					height += tooltip.get("marginBottom", 0);

					tooltip.set("bounds", { left: plotT.x, top: prevY, right: plotB.x, bottom: Math.max(plotT.y + hh, prevY + height) })
					if (tooltip.parent == tooltipContainer) {
						tooltipContainer.children.moveValue(tooltip, 0);
					}
					prevY = Math.max(prevY + height, tooltip._fy + height);
				})

				if (prevY > hh) {
					tooltips.reverse();
					let prevBottom = hh;

					$array.each(tooltips, (tooltip) => {
						tooltipCount++;
						let bounds = tooltip.get("bounds");
						if (bounds) {
							let top = bounds.top - (hh - prevY);
							let bottom = bounds.bottom - (hh - prevY);
							if (bottom > prevBottom) {
								bottom = prevBottom
								top = bottom - tooltip.height();
							}
							tooltip.set("bounds", { left: bounds.left, top: top, right: bounds.right, bottom: bottom })
							prevBottom = bottom - tooltip.height() - tooltip.get("marginBottom", 0);
						}
					})
				}
			}

			if (totalTooltipH == 0 && tooltipCount > 0) {
				this._disposers.push(this.root.events.once("frameended", () => {
					this.arrangeTooltips();
				}))
			}
		}
	}

	protected _tooltipToLocal(point: IPoint): IPoint {
		return this.plotContainer.toLocal(point);
	}

	/**
	 * Zooms the chart fully out, on every axis whose `zoomOut` is not
	 * `false`.
	 */
	public zoomOut() {
		this.xAxes.each((axis) => {
			if (axis.get("zoomOut", true) && !axis._isSynced()) {
				axis.setPrivate("updateScrollbar", true);
				axis.zoom(0, 1);
			}
		})

		this.yAxes.each((axis) => {
			if (axis.get("zoomOut", true) && !axis._isSynced()) {
				axis.setPrivate("updateScrollbar", true);
				axis.zoom(0, 1);
			}
		})
	}

	protected _dispose() {
		super._dispose();

		// Explicitly disposing cursor to avoid memory leak of cursor adding
		// keyboard events after parent chart has been disposed
		const cursor = this.get("cursor");
		if (cursor) {
			cursor.dispose();
		}
	}

}
