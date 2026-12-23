import type { Root } from "../../core/Root";
import type { Chart } from "./Chart";
import type { Bullet } from "./Bullet";
import type { Graphics } from "../../core/render/Graphics";
import type { ILegendDataItem } from "./Legend";
import { Template } from "../../core/util/Template";
import type { Sprite } from "../../core/render/Sprite";
import type { Pattern } from "./patterns/Pattern";
import type { Gradient } from "./gradients/Gradient";
import type { IBounds } from "../../core/util/IBounds";
import type { IDisposer } from "../../core/util/Disposer";

import { Component, IComponentSettings, IComponentPrivate, DataItem, IComponentEvents, IComponentDataItem } from "../../core/render/Component";
import { List } from "../../core/util/List";
import { Color } from "../../core/util/Color";
import { percentInterpolate } from "../../core/util/Animation";
import { Percent } from "../../core/util/Percent";
import { p100 } from "../../core/util/Percent";
import { Container } from "../../core/render/Container";
import { Label } from "../../core/render/Label";
import { LabelFit, inside, overlap, passLater } from "../../core/util/Fit";
//import { Animations } from "../../core/util/Animation";

import { populateString } from "../../core/util/PopulateString";

import * as $array from "../../core/util/Array";
import * as $utils from "../../core/util/Utils";
import * as $type from "../../core/util/Type";
import * as $time from "../../core/util/Time";

// `autoLabels`: label boxes on the page, kept in cells to find overlaps fast
class LabelBoxes {
	protected _cells: { [key: string]: Array<IBounds> } = {};

	public hits(box: IBounds): boolean {
		let hit = false;
		this._cellsOf(box, (key) => {
			const cell = this._cells[key];
			if (!hit && cell) {
				hit = $array.any(cell, (other) => overlap(box, other));
			}
		});
		return hit;
	}

	public add(box: IBounds) {
		this._cellsOf(box, (key) => {
			(this._cells[key] || (this._cells[key] = [])).push(box);
		});
	}

	protected _cellsOf(box: IBounds, f: (key: string) => void) {
		if (!isFinite(box.left) || !isFinite(box.right) || !isFinite(box.top) || !isFinite(box.bottom)) {
			return;
		}
		const size = 64;
		const right = Math.floor(box.right / size);
		const bottom = Math.floor(box.bottom / size);
		for (let x = Math.floor(box.left / size); x <= right; x++) {
			for (let y = Math.floor(box.top / size); y <= bottom; y++) {
				f(x + "," + y);
			}
		}
	}
}

/**
 * A rule that sets a setting of each series element, such as its color or
 * size, by its data item's value: from `min` at the lowest value to `max` at
 * the highest.
 *
 * @see {@link https://docs.amcharts.com/v5/concepts/settings/heat-rules/} for more info
 */
export interface IHeatRule {

	/**
	 * Template of the elements to set, e.g. `series.columns.template`.
	 */
	target: Template<any>;

	/**
	 * Setting value for the element with the lowest value.
	 */
	min?: any;

	/**
	 * Setting value for the element with the highest value.
	 */
	max?: any;

	/**
	 * Setting value for elements whose data item has no value.
	 */
	neutral?: any;

	/**
	 * Setting values for a scale through more than two, in place of `min` and
	 * `max`: the element with the lowest value gets the first, the one with
	 * the highest the last, and the ones between blend through the stops
	 * between. Numbers, percents or colors, all of one kind, e.g.
	 * `[negative, warning, positive]` from the interface colors. Values
	 * outside `minValue` and `maxValue` get the first or last stop.
	 *
	 * @since 5.21.2
	 */
	stops?: Array<any>;

	/**
	 * Data item field that holds the value, e.g. `"value"` or `"valueY"`.
	 */
	dataField: string;

	/**
	 * The setting to set, e.g. `"fill"`.
	 */
	key?: string;

	/**
	 * Lowest value of the range. If not set, the series' lowest value is used,
	 * which needs `calculateAggregates`. Lower values get `min`.
	 */
	minValue?: number;

	/**
	 * Highest value of the range. If not set, the series' highest value is
	 * used, which needs `calculateAggregates`. Higher values get `max`.
	 */
	maxValue?: number;

	/**
	 * Spreads the values between `min` and `max` on a logarithmic scale.
	 * Values of zero or less get `min`. If `minValue` is zero or less, the
	 * lowest value above zero is used instead.
	 *
	 * @default false
	 */
	logarithmic?: boolean;

	/**
	 * A function that sets the element's settings itself, in place of `min`,
	 * `max` and `key`. It is called for each element, also for one with no
	 * value.
	 */
	customFunction?: (target: Sprite, minValue: number, maxValue: number, value?: any) => void;

}


// Series settings a bullet with no paint of its own takes
const bulletPaintKeys: Array<"fill" | "fillGradient" | "fillPattern" | "stroke" | "strokeGradient"> = ["fill", "fillGradient", "fillPattern", "stroke", "strokeGradient"];

// A value on a scale through `stops`, spread evenly, as `min` and `max` blend
function interpolateStops(position: number, stops: Array<any>): any {
	const last = stops.length - 1;
	if (last < 1) {
		return stops[0];
	}
	const at = (position > 0 ? Math.min(1, position) : 0) * last;
	const index = Math.min(Math.floor(at), last - 1);
	const from = stops[index];
	const to = stops[index + 1];
	const t = at - index;
	if ($type.isNumber(from)) {
		return from + (to - from) * t;
	}
	else if (from instanceof Color) {
		return Color.interpolate(t, from, to);
	}
	else if (from instanceof Percent) {
		return percentInterpolate(t, from, to);
	}
}

export interface ISeriesDataItem extends IComponentDataItem {
	id?: string;

	/**
	 * A URL to open when the data item's element is clicked.
	 *
	 * @since 5.20.7
	 */
	url?: string;
	value?: number;
	valueWorking?:number;
	valueChange?: number;
	valueChangePercent?: number;
	valueChangeSelection?: number;
	valueChangeSelectionPercent?: number;
	valueChangePrevious?: number;
	valueChangePreviousPercent?: number;
	valueWorkingOpen?: number;
	valueWorkingClose?: number;

	customValue?: number;
	customValueWorking?:number;
	customValueChange?: number;
	customValueChangePercent?: number;
	customValueChangeSelection?: number;
	customValueChangeSelectionPercent?: number;
	customValueChangePrevious?: number;
	customValueChangePreviousPercent?: number;
}

/**
 * One data item in a series' summary for screen readers.
 */
export interface ISeriesSummaryItem {

	/**
	 * What the value is for: a category, date or name.
	 */
	label: string;

	/**
	 * The value.
	 */
	value: number;

	/**
	 * The value, formatted.
	 */
	text: string;

}

/**
 * A summary of a series' data, as returned by `getSummary()`.
 */
export interface ISeriesSummary {

	/**
	 * Number of data items with a value.
	 */
	count: number;

	/**
	 * The first data item with a value (series whose data has an order, like
	 * XY series).
	 */
	first?: ISeriesSummaryItem;

	/**
	 * The last data item with a value (series whose data has an order).
	 */
	last?: ISeriesSummaryItem;

	/**
	 * The data item with the highest value.
	 */
	highest: ISeriesSummaryItem;

	/**
	 * The data item with the lowest value.
	 */
	lowest: ISeriesSummaryItem;

	/**
	 * All of it in a few short sentences, as screen readers read it.
	 */
	text: string;

}

/**
 * Sets an element's `ariaDescription` to a summary the library worked out,
 * unless one was set in code. No text takes it away.
 *
 * @ignore
 */
export function setSummaryDescription(target: Sprite | undefined, text: string | undefined): void {
	if (!target || target.isDisposed() || (target.isUserSetting("ariaDescription") && !target.isComputedSetting("ariaDescription"))) {
		return;
	}
	if (text) {
		target._setC("ariaDescription", text);
	}
	else if (target.get("ariaDescription") != null) {
		target.remove("ariaDescription");
	}
}

/**
 * One column of a data table for screen readers: a heading and its values.
 *
 * @ignore
 */
export interface IDataTableColumn {
	name: string;
	items: Array<ISeriesSummaryItem>;
}

/**
 * Builds or updates a data table for screen readers, hidden from view, for
 * `owner` (a chart, or a series not in a chart): a row for each category or
 * date, a column for each series. No columns take it away. Returns the table.
 *
 * @ignore
 */
export function renderDataTable(owner: Sprite, table: HTMLTableElement | undefined, columns: Array<IDataTableColumn>): HTMLTableElement | undefined {
	const container = owner._root._getReaderContainer();
	if (!container || !columns.length || owner.isDisposed()) {
		if (table && table.parentNode) {
			table.parentNode.removeChild(table);
		}
		return;
	}

	// Rows in the order the categories or dates first come
	const labels: Array<string> = [];
	const rows: { [label: string]: Array<string> } = {};
	$array.each(columns, (column, index) => {
		$array.each(column.items, (item) => {
			let row = rows[item.label];
			if (!row) {
				row = [];
				rows[item.label] = row;
				labels.push(item.label);
			}
			row[index] = item.text;
		});
	});

	if (!table) {
		table = document.createElement("table");
		table.className = "am5-data-table";
	}
	if (table.parentNode !== container) {
		container.appendChild(table);
	}

	// Built again only if anything in it changed (zooming marks values dirty)
	const ariaLabel = owner.get("ariaLabel");
	const key = JSON.stringify([ariaLabel, $array.map(columns, (column) => column.name), labels, $array.map(labels, (label) => rows[label])]);
	if ((<any>table)._am5Key === key) {
		return table;
	}
	(<any>table)._am5Key = key;

	while (table.firstChild) {
		table.removeChild(table.firstChild);
	}

	if (ariaLabel) {
		const caption = document.createElement("caption");
		caption.textContent = populateString(owner, ariaLabel);
		table.appendChild(caption);
	}

	const cell = (tag: string, text: string, scope?: string) => {
		const element = document.createElement(tag);
		element.textContent = text;
		if (scope) {
			element.setAttribute("scope", scope);
		}
		return element;
	};

	const head = document.createElement("thead");
	const headRow = document.createElement("tr");
	headRow.appendChild(cell("th", owner._root.language.translate("Category"), "col"));
	$array.each(columns, (column) => {
		headRow.appendChild(cell("th", column.name, "col"));
	});
	head.appendChild(headRow);
	table.appendChild(head);

	const body = document.createElement("tbody");
	$array.each(labels, (label) => {
		const tr = document.createElement("tr");
		tr.appendChild(cell("th", label, "row"));
		const row = rows[label];
		$array.each(columns, (_column, index) => {
			tr.appendChild(cell("td", row[index] || ""));
		});
		body.appendChild(tr);
	});
	table.appendChild(body);

	return table;
}

export interface ISeriesSettings extends IComponentSettings {

	/**
	 * Name of the series.
	 */
	name?: string;

	/**
	 * Describes the series' data to screen readers in a few short sentences:
	 * how many values it has, its highest and lowest, and where the data has
	 * an order (XY series), its first and last.
	 *
	 * The summary goes to the series' legend item, and to the series itself
	 * when it is not in a chart (a hierarchy, flow or word cloud), for which
	 * the series has to be `focusable`. In a chart, set `ariaSummary` on the
	 * chart instead: then `false` here leaves this series out.
	 *
	 * @since 5.24.0
	 * @see {@link https://docs.amcharts.com/v5/concepts/accessibility/#data-summary} for more info
	 */
	ariaSummary?: boolean;

	/**
	 * Gives screen readers the series' data as a table, hidden from view: a
	 * row for each category or date, with its value. Screen readers can move
	 * through it by row and column.
	 *
	 * With grouped data (a date axis with `groupData`), the table has the
	 * groups shown when the chart is zoomed out all the way, whatever the zoom.
	 *
	 * In a chart, set `ariaDataTable` on the chart instead, for one table with
	 * a column for each series: then `false` here leaves this series out.
	 * A series not in a chart (a hierarchy, flow or word cloud) with `true`
	 * gets a table of its own.
	 *
	 * @since 5.24.0
	 * @see {@link https://docs.amcharts.com/v5/concepts/accessibility/#data-table} for more info
	 */
	ariaDataTable?: boolean;

	/**
	 * A key to look up in data for an id of the data item.
	 */
	idField?: string;

	/**
	 * A key to look up in data for a URL to open when the data item's element
	 * (a bullet, column, slice, map polygon or map line) is clicked. Links are
	 * off until this is set.
	 *
	 * @since 5.20.7
	 */
	urlField?: string;

	/**
	 * Where a data item's URL opens: `"_self"` for the same window, `"_blank"`
	 * for a new tab, or a named window / frame. A chart embedded in an iframe
	 * usually wants `"_blank"` or `"_top"`.
	 *
	 * @default "_self"
	 * @since 5.20.7
	 */
	linkTarget?: string;

	/**
	 * A key to look up in data for a numeric value of the data item. Some
	 * series draw their elements by it; heat rules can use it too.
	 */
	valueField?: string;

	/**
	 * A key to look up in data for an extra numeric value of the data item
	 * (`customValue`), e.g. for heat rules.
	 */
	customValueField?: string;

	/**
	 * Text template for the item's label in a [[Legend]].
	 */
	legendLabelText?: string;

	/**
	 * Text template for the item's value label in a [[Legend]].
	 */
	legendValueText?: string;

	/**
	 * Shows and hides the data items one after another instead of all at
	 * once, including in the initial animation. Works in XY and percent
	 * series.
	 *
	 * @see {@link https://docs.amcharts.com/v5/concepts/animations/#animation-of-series} for more info
	 */
	sequencedInterpolation?:boolean;

	/**
	 * Extra delay in milliseconds between the animations of consecutive data
	 * items, with `sequencedInterpolation`.
	 *
	 * @see {@link https://docs.amcharts.com/v5/concepts/animations/#animation-of-series} for more info
	 */
	sequencedDelay?:number;

	/**
	 * Heat rules to apply to the series' elements. A rule without `minValue`
	 * and `maxValue` needs `calculateAggregates` to find the value range.
	 *
	 * @see {@link https://docs.amcharts.com/v5/concepts/settings/heat-rules/} for more info
	 */
	heatRules?:IHeatRule[];

	/**
	 * Makes the series compute aggregate values, such as sums, averages, lows,
	 * highs and changes.
	 *
	 * Enable it only if they are used, e.g. in tooltips, data fields or heat
	 * rules.
	 */
	calculateAggregates?: boolean;

	/**
	 * Series stroke color.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/series/#series-colors} for more info
	 */
	stroke?: Color;

	/**
	 * Series fill color.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/series/#series-colors} for more info
	 */
	fill?: Color;

	/**
	 * Series fill pattern.
	 *
	 * @see {@link https://docs.amcharts.com/v5/concepts/colors-gradients-and-patterns/patterns/} for more info
	 * @since 5.10.0
	 */
	fillPattern?: Pattern;

	/**
	 * Series fill gradient.
	 *
	 * @see {@link https://docs.amcharts.com/v5/concepts/colors-gradients-and-patterns/gradients/} for more info
	 */
	fillGradient?: Gradient;

	/**
	 * Series stroke gradient.
	 *
	 * @see {@link https://docs.amcharts.com/v5/concepts/colors-gradients-and-patterns/gradients/} for more info
	 */
	strokeGradient?: Gradient;

	/**
	 * The series' data item in a [[Legend]].
	 *
	 * @readonly
	 */
	legendDataItem?: DataItem<ILegendDataItem>;

	/**
	 * Fields to leave out of `calculateAggregates`, to save work where their
	 * aggregates are not needed.
	 *
	 * @since 5.14.4
	 */
	excludeFromAggregate?: Array<string>;

	/**
	 * Hides a label in the series' bullets where it would overlap a label
	 * shown before it, or be cut off at the edge of the area it is drawn in.
	 * Labels of the chart's earlier series come first, then those of earlier
	 * data items. A hidden label comes back once it fits.
	 *
	 * Only labels are hidden: a bullet's circle or other shape stays. A label
	 * with its own `forceHidden`, or in a bullet with `stacked` set, is left
	 * as it is. Labels of series without this setting are never hidden, and
	 * the others make room for them.
	 *
	 * @default false
	 * @since 5.22.0
	 * @see {@link https://docs.amcharts.com/v5/concepts/common-elements/bullets/#hiding-overlapping-labels} for more info
	 */
	autoLabels?: boolean;
}

export interface ISeriesPrivate extends IComponentPrivate {

	/**
	 * @ignore
	 */
	chart?: Chart;
	startIndex?: number;
	endIndex?: number;
	adjustedStartIndex?:number;
	adjustedEndIndex?:number;

	/**
	 * Average of all data items' values (with `calculateAggregates`).
	 */
	valueAverage?: number;
	/**
	 * Number of data items with a value (with `calculateAggregates`).
	 */
	valueCount?: number;
	/**
	 * Sum of all data items' values (with `calculateAggregates`).
	 */
	valueSum?: number;
	/**
	 * Sum of the absolute values of all data items (with `calculateAggregates`).
	 */
	valueAbsoluteSum?: number;
	/**
	 * Lowest value of all data items (with `calculateAggregates`).
	 */
	valueLow?: number;
	/**
	 * Highest value of all data items (with `calculateAggregates`).
	 */
	valueHigh?: number;
	/**
	 * Value of the first data item that has one (with `calculateAggregates`).
	 */
	valueOpen?: number;
	/**
	 * Value of the last data item that has one (with `calculateAggregates`).
	 */
	valueClose?: number;

	customValueAverage?: number;
	customValueCount?: number;
	customValueSum?: number;
	customValueAbsoluteSum?: number;
	customValueLow?: number;
	customValueHigh?: number;
	customValueOpen?: number;
	customValueClose?: number;

	baseValueSeries?: Series;
}

export interface ISeriesEvents extends IComponentEvents {

}

/**
 * Base class of all series.
 */
export abstract class Series extends Component {
	public static className: string = "Series";
	public static classNames: Array<string> = Component.classNames.concat([Series.className]);

	declare public _settings: ISeriesSettings;
	declare public _privateSettings: ISeriesPrivate;
	declare public _dataItemSettings: ISeriesDataItem;
	declare public _events: ISeriesEvents;

	/**
	 * @ignore
	 */
	public _exportName(): string | undefined {
		const name = this.get("name");
		return name != null && name !== "" ? String(name) : $utils.classNameWords(this.className);
	}

	/**
	 * @ignore
	 */
	public _dataItemName(dataItem: DataItem<this["_dataItemSettings"]>, sprite: Sprite): string | undefined {
		const item: any = dataItem;
		const context: any = dataItem.dataContext;
		let name: string | undefined;
		$array.eachContinue(["name", "category", "categoryX", "categoryY"], (field) => {
			const value = item.get(field);
			if (value != null && value !== "") {
				name = String(value);
				return false;
			}
			return true;
		});
		if (name === undefined && context && context.name != null && context.name !== "") {
			name = String(context.name);
		}
		if (name === undefined && item.get("id") != null && item.get("id") !== "") {
			name = String(item.get("id"));
		}
		// A slice's label and tick, apart from the slice
		const part = ({ Label: "label", RadialLabel: "label", Tick: "tick" } as { [className: string]: string })[sprite.className];
		return name !== undefined && part ? name + " " + part : name;
	}

	protected _aggregatesCalculated: boolean = false;
	protected _dataProcessed: boolean = false;

	protected _psi: number | undefined;
	protected _pei: number | undefined;

	// the range the aggregates in view were last worked out for
	protected _aggregatesStart: number | undefined;
	protected _aggregatesEnd: number | undefined;
	protected _aggregatesAdjustedStart: number | undefined;
	protected _aggregatesAdjustedEnd: number | undefined;
	// what the pass over all data wrote as the aggregates in view, and whether every pass in view since then
	// started at the first item (so the change values it wrote are the same)
	protected _aggregatesOfAll?: Array<[string, number]>;
	protected _aggregatesSameOpen: boolean = false;
	// aggregates put off until the data shown has settled (see `_aggregatesDeferred`), and forced after a frame
	protected _aggregatesPending: boolean = false;
	protected _aggregatesForced: boolean = false;
	// put off since the legend was last told: the legend is refreshed once they are in
	protected _aggregatesLate: boolean = false;

	protected _baseSeriesDirty: boolean = false;

	protected _bulletPaint?: Template<Graphics>;

	// `autoLabels`: the bullet labels hidden for not fitting
	protected _labelFit?: LabelFit;
	// fitting passes: frames left to run after a change, and the size and time of the last one
	public _passFrames: number = 0;
	protected _passKey?: string;
	protected _passTime: number = 0;

	/**
	 * The chart the series belongs to.
	 */
	public chart:Chart | undefined;

	/**
	 * Functions that make the series' bullets: each is called for every data
	 * item and returns a [[Bullet]], or nothing for no bullet.
	 *
	 * @see {@link https://docs.amcharts.com/v5/concepts/common-elements/bullets/} for more info
	 */
	public bullets: List<<D extends DataItem<this["_dataItemSettings"]>>(root: Root, series:Series, dataItem: D) => Bullet | undefined> = new List();

	/**
	 * The [[Container]] that holds the series' bullets.
	 */
	public readonly bulletsContainer: Container = Container.new(this._root, {width:p100, height:p100, position:"absolute"})._markC("width", "height", "position");

	protected _afterNew() {
		this.valueFields.push("value", "customValue");
		this.fields.push("url");

		super._afterNew();

		this.setPrivate("customData", {});

		this._disposers.push(this.bullets.events.onAll(() => {
			this._handleBullets(this.dataItems);
		}));
	}

	protected _dispose(){
		this.bulletsContainer.dispose(); // can be in a different parent
		renderDataTable(this, this._dataTable, []);
		super._dispose();
	}

	protected _summaryTimer: IDisposer | undefined;

	/**
	 * The series' summary text, as last worked out for its chart.
	 *
	 * @ignore
	 */
	public _summaryText: string | undefined;

	/**
	 * Returns a summary of the series' data: how many values it has, its
	 * highest and lowest, and where the data has an order its first and last,
	 * with a text for screen readers. `undefined` if it has no values.
	 *
	 * @since 5.24.0
	 * @return Summary
	 */
	public getSummary(): ISeriesSummary | undefined {
		const items = this._summaryItems();
		const count = items.length;
		if (!count) {
			return;
		}

		let highest = items[0];
		let lowest = items[0];
		$array.each(items, (item) => {
			if (item.value > highest.value) {
				highest = item;
			}
			if (item.value < lowest.value) {
				lowest = item;
			}
		});

		const summary: ISeriesSummary = { count, highest, lowest, text: "" };

		const itemText = (item: ISeriesSummaryItem) => {
			return item.label ? item.label + " (" + item.text + ")" : item.text;
		};

		const parts = [this._t("Values: %1", undefined, this.getNumberFormatter().format(count, "#,###"))];
		if (this._summaryOrdered()) {
			summary.first = items[0];
			summary.last = items[count - 1];
			if (count > 1) {
				parts.push(this._t("From %1 to %2", undefined, itemText(summary.first), itemText(summary.last)));
			}
		}
		parts.push(this._t("Highest: %1", undefined, itemText(highest)));
		if (count > 1) {
			parts.push(this._t("Lowest: %1", undefined, itemText(lowest)));
		}
		summary.text = parts.join(". ") + ".";

		return summary;
	}

	// The data items that have a value, with a label for each: a category,
	// date or name
	protected _summaryItems(dataItems: Array<DataItem<this["_dataItemSettings"]>> = this._mainDataItems): Array<ISeriesSummaryItem> {
		const items: Array<ISeriesSummaryItem> = [];
		$array.each(dataItems, (dataItem) => {
			const value = dataItem.get("value");
			if ($type.isNumber(value)) {
				items.push({ label: this._summaryLabel(dataItem), value, text: this._summaryValueText(value, dataItem) });
			}
		});
		return items;
	}

	protected _summaryLabel(dataItem: DataItem<this["_dataItemSettings"]>): string {
		const context: any = dataItem.dataContext;
		const label = (<any>dataItem).get("category") || (<any>dataItem).get("name") || (context && context.name) || dataItem.get("id");
		return label != null ? "" + label : "";
	}

	protected _summaryValueText(value: number, _dataItem: DataItem<this["_dataItemSettings"]>): string {
		return this.getNumberFormatter().format(value);
	}

	// Whether the data has an order, so that its first and last values mean
	// something
	protected _summaryOrdered(): boolean {
		return false;
	}

	// Whether the summary is shown: the chart's `ariaSummary`, or the series'
	// own. `false` on the series leaves it out
	protected _summaryWanted(): boolean {
		const own = this.get("ariaSummary");
		if (own === false) {
			return false;
		}
		const chart: any = this.chart;
		return own === true || (chart && chart.get("ariaSummary")) ? true : false;
	}

	// The data items for the data table: all of them, unless the series groups
	// its data
	protected _tableDataItems(): Array<DataItem<this["_dataItemSettings"]>> {
		return this._mainDataItems;
	}

	// Whether the data table is shown: the chart's `ariaDataTable`, or the
	// series' own if it is not in a chart. `false` on the series leaves it out
	protected _tableWanted(): boolean {
		const own = this.get("ariaDataTable");
		if (own === false) {
			return false;
		}
		const chart: any = this.chart;
		return chart ? !!chart.get("ariaDataTable") : own === true;
	}

	/**
	 * The series' column of the data table, as last worked out for its chart.
	 *
	 * @ignore
	 */
	public _tableItems: Array<ISeriesSummaryItem> | undefined;

	protected _dataTable: HTMLTableElement | undefined;

	/**
	 * The summary and the data table are worked out again a little later:
	 * values can change many times in a row.
	 *
	 * @ignore
	 */
	public _scheduleSummary(): void {
		if (this._summaryTimer || (this._summaryText === undefined && this._tableItems === undefined && !this._summaryWanted() && !this._tableWanted())) {
			return;
		}
		this._summaryTimer = this.setTimeout(() => {
			this._summaryTimer = undefined;
			this._applySummary();
		}, 100);
	}

	protected _applySummary(): void {
		if (this.isDisposed()) {
			return;
		}
		const summary = this._summaryWanted() ? this.getSummary() : undefined;
		const text = summary ? summary.text : undefined;
		this._summaryText = text;

		const legendDataItem = this.get("legendDataItem");
		if (legendDataItem) {
			setSummaryDescription(legendDataItem.get("itemContainer"), text);
		}

		this._tableItems = this._tableWanted() ? this._summaryItems(this._tableDataItems()) : undefined;

		const chart: any = this.chart;
		if (chart && chart._updateSummary) {
			chart._updateSummary();
			chart._updateDataTable();
		}
		else if (!chart) {
			setSummaryDescription(this, text);
			const items = this._tableItems;
			this._dataTable = renderDataTable(this, this._dataTable, items ? [{ name: "" + (this.get("name") || this._t("Series")), items: items }] : []);
		}
	}

	// `autoLabels`: each label in the bullets of the data items in range, in order
	protected _eachBulletLabel(f: (label: Label, bullet: Bullet) => void) {
		const dataItems = this.dataItems;
		const count = dataItems.length;
		let start = this.startIndex();
		let end = this.endIndex();
		if (start > 0) {
			start--;
		}
		if (end < count) {
			end++;
		}
		const visit = (sprite: Sprite, bullet: Bullet) => {
			if (sprite instanceof Label) {
				f(sprite, bullet);
			}
			else if (sprite instanceof Container) {
				sprite.children.each((child) => visit(child, bullet));
			}
		};
		for (let i = start; i < end; i++) {
			const bullets = dataItems[i].bullets;
			if (bullets) {
				$array.each(bullets, (bullet) => {
					const sprite = bullet.get("sprite");
					if (sprite && !sprite.isDisposed()) {
						visit(sprite, bullet);
					}
				});
			}
		}
	}

	// `autoLabels`: whether a bullet label would be drawn, leaving the setting aside;
	// `drawn` keeps whether its containers are drawn, for the pass
	protected _bulletLabelShown(label: Label, drawn: { [uid: number]: boolean }): boolean {
		if (label.isDisposed()) {
			return false;
		}
		if (label.isComputedSetting("forceHidden")) {
			if (!label.get("visible") || !label.getPrivate("visible")) {
				return false;
			}
		}
		else if (!label._display.visible) {
			return false;
		}
		const parent = label.parent;
		if (!parent || !this._bulletDrawn(parent, drawn) || label.get("opacity", 1) <= 0) {
			return false;
		}
		return label.text._display.text !== "" || label.get("html", "") !== "";
	}

	// `autoLabels`: whether a container and all around it are drawn
	protected _bulletDrawn(sprite: Sprite, drawn: { [uid: number]: boolean }): boolean {
		let known = drawn[sprite.uid];
		if (known === undefined) {
			const parent = sprite.parent;
			known = sprite._display.visible && (!parent || this._bulletDrawn(parent, drawn));
			drawn[sprite.uid] = known;
		}
		return known;
	}

	// `autoLabels`: a bullet label's box on the page, or nothing while its text is not drawn
	protected _bulletLabelBox(label: Label): IBounds | undefined {
		const radial: any = label;
		let box: IBounds | undefined = radial._arcGlobalBounds ? radial._arcGlobalBounds() : undefined;
		if (!box) {
			box = label.text._drawnGlobalBounds();
			// an HTML label's, or a label's background, is what shows
			if (label.get("html", "") !== "" || (box.right - box.left > 0 && label.get("background"))) {
				box = label.globalBounds();
			}
		}
		return box.right - box.left > 0 && box.bottom - box.top > 0 ? box : undefined;
	}

	// `autoLabels`: the chart's first series with the setting fits the labels of all its series
	protected _fitBulletLabels() {
		const chart: any = this.chart;
		let group: Array<Series> = chart && chart.series ? chart.series.values : [this];
		if (group.indexOf(this) < 0) {
			group = [this];
		}
		if ($array.find(group, (series) => !series.isDisposed() && series.get("autoLabels", false)) !== this) {
			return;
		}
		const area = this._root.container.globalBounds();
		if (!this._passDue(group, [area.left, area.top, area.right, area.bottom, this._root._fontLoads].join())) {
			return;
		}

		const placed = new LabelBoxes();
		const drawn: { [uid: number]: boolean } = {};
		const clips: { [uid: number]: IBounds } = {};
		// labels of series without the setting stay where they are: the others make room for them
		$array.each([false, true], (own) => {
			$array.each(group, (series) => {
				if (!series.isDisposed() && series.get("autoLabels", false) == own) {
					series._fitOwnBulletLabels(placed, area, clips, drawn);
				}
			});
		});
	}

	// `autoLabels`: hides this series' labels that do not fit; a hidden one comes back
	// once its box would fit. Without the setting, its labels are only in the way of the others
	protected _fitOwnBulletLabels(placed: LabelBoxes, area: IBounds, clips: { [uid: number]: IBounds }, drawn: { [uid: number]: boolean }) {
		const fit = this.get("autoLabels") ? this._labelFit : undefined;
		if (!this.bullets.length) {
			this._releaseBulletLabels();
			return;
		}
		// the area a label is cut off at: the nearest container that masks its content, within the root's
		const clipOf = (label: Label): IBounds => {
			const parent = label.parent;
			if (!parent) {
				return area;
			}
			let clip = clips[parent.uid];
			if (!clip) {
				clip = area;
				for (let p: Container | undefined = parent; p; p = p.parent) {
					if (p.get("maskContent")) {
						const a = p.toGlobal({ x: 0, y: 0 });
						const b = p.toGlobal({ x: p.width(), y: p.height() });
						clip = {
							left: Math.max(area.left, Math.min(a.x, b.x)),
							right: Math.min(area.right, Math.max(a.x, b.x)),
							top: Math.max(area.top, Math.min(a.y, b.y)),
							bottom: Math.min(area.bottom, Math.max(a.y, b.y))
						};
						break;
					}
				}
				clips[parent.uid] = clip;
			}
			return clip;
		};

		let current: Label | undefined;
		const fits = (box: IBounds) => {
			const ok = inside(box, clipOf(current!)) && !placed.hits(box);
			if (ok) {
				placed.add(box);
			}
			return ok;
		};
		this._eachBulletLabel((label, bullet) => {
			const shown = this._bulletLabelShown(label, drawn);
			let hidden = false;
			if (fit && fit.out[label.uid]) {
				if (label.isComputedSetting("forceHidden")) {
					hidden = true;
				}
				else {
					delete fit.out[label.uid];
				}
			}
			if (!shown) {
				return;
			}
			if (bullet._moving()) {
				// on its way across the others: neither hidden nor in their way
				if (hidden) {
					label.remove("forceHidden");
					delete fit!.out[label.uid];
				}
				return;
			}
			const box = hidden ? undefined : this._bulletLabelBox(label);
			if (!fit || bullet.get("stacked") || (label.isUserSetting("forceHidden") && !label.isComputedSetting("forceHidden"))) {
				// not ours to hide: only in the way of the others
				if (box) {
					placed.add(box);
				}
				return;
			}
			current = label;
			const result = fit.check(label, box, fits);
			if (result > 0) {
				label._setC("forceHidden", true);
			}
			else if (result < 0) {
				label.remove("forceHidden");
				// checked again where it is drawn now, which takes two passes to hide it
				this._passFrames = Math.max(this._passFrames, 2);
			}
		});

		// one more frame to check again
		const last = current as Label | undefined;
		if (fit && fit.end() && last) {
			last.markDirty();
			this._passFrames = Math.max(this._passFrames, 1);
		}
	}

	// Whether a fitting pass is due: for a few frames after any of `group` changed or
	// `key` (a size) did, and otherwise twice a second, for what moves without a change
	public _passDue(group: Array<Series>, key: string): boolean {
		let frames = 0;
		$array.each(group, (series) => {
			frames = Math.max(frames, series._passFrames);
			series._passFrames = Math.max(0, series._passFrames - 1);
		});
		const now = Date.now();
		key += "|" + this._root._passRound;
		if (frames > 0 || key !== this._passKey || now - this._passTime >= 500) {
			this._passKey = key;
			this._passTime = now;
			return true;
		}
		// what moved in a frame passed over gets a pass once the half second is up
		passLater(this._root, 500 - (now - this._passTime));
		return false;
	}

	// `autoLabels`: shows the labels the setting hid
	protected _releaseBulletLabels() {
		const fit = this._labelFit;
		if (fit) {
			for (const uid in fit.out) {
				const label = fit.out[uid].label;
				if (!label.isDisposed() && label.isComputedSetting("forceHidden")) {
					label.remove("forceHidden");
				}
			}
			fit.out = {};
		}
	}

	/**
	 * Returns the index of the first data item in the visible range.
	 */
	public startIndex():number {
		let len = this.dataItems.length;
		return Math.min(this.getPrivate("startIndex", 0), len);
	}

	/**
	 * Returns the index after the last data item in the visible range.
	 */
	public endIndex():number {
		let len = this.dataItems.length;
		return Math.max(0, Math.min(this.getPrivate("endIndex", len), len));
	}

	protected _handleBullets(dataItems:Array<DataItem<this["_dataItemSettings"]>>){
		$array.each(dataItems, (dataItem)=>{
			const bullets = dataItem.bullets;
			if(bullets){
				$array.each(bullets, (bullet)=>{
					bullet.dispose();
				})

				dataItem.bullets = undefined;
			}
		})

		this.markDirtyValues();
	}


	protected _makeBullets(dataItem: DataItem<this["_dataItemSettings"]>) {
		if(this._shouldMakeBullet(dataItem)){
			dataItem.bullets = [];

			this.bullets.each((bulletFunction) => {
				this._makeBullet(dataItem, bulletFunction);
			})
		}
	}

	protected _shouldMakeBullet(_dataItem: DataItem<this["_dataItemSettings"]>):boolean{
		return true;
	}

	protected _makeBullet(dataItem: DataItem<this["_dataItemSettings"]>, bulletFunction:(root: Root, series:Series, dataItem: DataItem<this["_dataItemSettings"]>) => Bullet | undefined, index?:number):Bullet | undefined{
		const bullet = bulletFunction(this._root, this, dataItem);
		if(bullet){
			bullet._index = index;
			this._makeBulletReal(dataItem, bullet);
		}
		return bullet;
	}

	/**
	 * Container a data item's bullets are added to. Series that lay their data
	 * items out as separate containers can put bullets into the item itself, so
	 * that they move with it and can be stacked among its other children.
	 */
	protected _getBulletContainer(_dataItem: DataItem<this["_dataItemSettings"]>): Container {
		return this.bulletsContainer;
	}

	protected _makeBulletReal(dataItem: DataItem<this["_dataItemSettings"]>, bullet:Bullet){
		let sprite = bullet.get("sprite");

		if (sprite) {
			sprite._setDataItem(dataItem);
			sprite.setRaw("position", "absolute");

			this._applyBulletDefaultPaint(sprite, dataItem);
			this._linkSprite(sprite, dataItem);

			this._getBulletContainer(dataItem).children.push(sprite);
		}
		bullet.series = this;
		dataItem.bullets!.push(bullet);
	}

	/**
	 * Makes an element open its data item's URL when clicked.
	 *
	 * @ignore
	 */
	public _linkSprite(sprite: Sprite, dataItem: DataItem<this["_dataItemSettings"]>) {
		// the url can come or go later (setIndex, urlField set), so the click and pointer follow it
		let clicking = false;
		const sync = (url: string | undefined) => {
			if (url && !clicking) {
				clicking = true;
				sprite.events.on("click", () => {
					this.openUrl(dataItem);
				});
			}
			// a cursor someone chose stays; only the library's own pointer follows the url
			if (sprite.isUserSetting("cursorOverStyle") && !sprite.isComputedSetting("cursorOverStyle")) {
				return;
			}
			if (url) {
				sprite._setC("cursorOverStyle", "pointer");
			}
			else if (sprite.get("cursorOverStyle") == "pointer") {
				sprite.remove("cursorOverStyle");
			}
		};
		sync(dataItem.get("url"));
		sprite.addDisposer(dataItem.on("url", (url) => sync(url)));
	}

	/**
	 * Opens a data item's URL in the window set by `linkTarget`.
	 *
	 * Override to intercept links, e.g. in an editor.
	 *
	 * @param  dataItem  Data item
	 * @since 5.20.7
	 */
	public openUrl(dataItem: DataItem<this["_dataItemSettings"]>) {
		const url = dataItem.get("url");
		// a script url would run code in the chart's page, not go anywhere
		if (url && !/^(javascript|data|vbscript):/i.test(String(url).replace(/[\s\x00-\x1f]/g, "")) && this._root._allowUrl(String(url))) {
			const target = this.get("linkTarget", "_self");
			window.open(url, target, target == "_blank" ? "noopener" : undefined);
		}
	}

	/**
	 * A bullet whose shape defines none of its own paint inherits the full set
	 * from the series, so bullets match their series without restating the color
	 * (like columns do). It's all-or-nothing: if the bullet sets even one of
	 * `fill`/`fillGradient`/`fillPattern`/`stroke`/`strokeGradient`, it is left
	 * entirely alone. Only `Graphics`-based shapes are touched; container/label/
	 * picture bullets are left to style their own children.
	 *
	 * @ignore
	 */
	public _applyBulletDefaultPaint(sprite: Sprite, dataItem?: DataItem<this["_dataItemSettings"]>) {
		if (sprite.isType<Graphics>("Graphics")) {
			const unstyled = sprite.get("fill") == null
				&& sprite.get("fillGradient") == null
				&& sprite.get("fillPattern") == null
				&& sprite.get("stroke") == null
				&& sprite.get("strokeGradient") == null;

			if (unstyled) {
				// pie slices, flow nodes and hierarchy nodes hold their color on the data item
				const itemFill = dataItem ? (dataItem as any).get("fill") : undefined;

				if (itemFill != null) {
					sprite.set("fill", itemFill);
					sprite.set("fillGradient", this.get("fillGradient"));
					sprite.set("fillPattern", this.get("fillPattern"));
					sprite.set("stroke", this.get("stroke"));
					sprite.set("strokeGradient", this.get("strokeGradient"));
				}
				else {
					// lowest template, so the bullet's own template wins, also when colored later
					sprite._addBaseTemplate(this._getBulletPaint() as any);
				}
			}
		}
	}

	/**
	 * Template with the series' paint, for bullets that have none of their own.
	 *
	 * @ignore
	 */
	public _getBulletPaint(): Template<Graphics> {
		if (!this._bulletPaint) {
			this._bulletPaint = Template.new({});
			this._syncBulletPaint();
		}
		return this._bulletPaint;
	}

	protected _syncBulletPaint() {
		const template = this._bulletPaint;
		if (template) {
			$array.each(bulletPaintKeys, (key) => {
				const value = this.get(key);
				if (value != null) {
					template._setC(key, value as any);
				}
				else {
					template.remove(key);
				}
			});
		}
	}

	/**
	 * Adds a bullet to one data item. Unlike `series.bullets`, it takes a
	 * [[Bullet]] instance, not a function.
	 *
	 * @see {@link https://docs.amcharts.com/v5/concepts/common-elements/bullets/#adding-directly-to-data-item} for more info
	 * @since 5.6.0
	 *
	 * @param  dataItem  Target data item
	 * @param  bullet    Bullet instance
	 */
	public addBullet(dataItem:DataItem<this["_dataItemSettings"]>, bullet:Bullet){
		if(!dataItem.bullets){
			dataItem.bullets = [];
		}
		if(bullet){
			this._makeBulletReal(dataItem, bullet);
		}
	}

	// autoAppear waits for data: a series that gets it later grows when it does
	protected _autoAppearReady(): boolean {
		return this.dataItems.length > 0;
	}

	public _clearDirty() {
		super._clearDirty();
		this._aggregatesCalculated = false;
		this._baseSeriesDirty = false;
	}

	public _prepareChildren(){
		super._prepareChildren();

		if (this._valuesDirty || this.isDirty("ariaSummary") || this.isDirty("ariaDataTable") || this.isDirty("name") || this.isDirty("legendDataItem")) {
			this._scheduleSummary();
		}

		this._passFrames = 3;
		if (this.get("autoLabels") && !this._labelFit) {
			this._labelFit = new LabelFit();
			this._disposers.push(this._root.events.on("frameended", () => {
				if (this.get("autoLabels")) {
					this._fitBulletLabels();
				}
				else {
					this._releaseBulletLabels();
				}
			}));
		}

		// bullets painted by the series follow it
		if (this._bulletPaint && $array.any(bulletPaintKeys, (key) => this.isDirty(key))) {
			this._syncBulletPaint();
		}

		const dataItems = this.dataItems;
		const count = dataItems.length;

		let startIndex = this.startIndex();
		let endIndex = this.endIndex();

		// links switched on, off or moved to another field after the items exist
		if (this.isDirty("urlField")) {
			this._updateFields();
			const urlField = this.get("urlField");
			$array.each(dataItems, (dataItem) => {
				const context: any = dataItem.dataContext;
				dataItem.set("url", urlField && context ? context[urlField] : undefined);
			});
		}

		if(this.isDirty("name")){
			this.updateLegendValue();
		}

		if(this.isDirty("heatRules")){
			this._valuesDirty = true;
		}

		if(this.isPrivateDirty("baseValueSeries")){
			const baseValueSeries = this.getPrivate("baseValueSeries");
			if(baseValueSeries){
				this._disposers.push(baseValueSeries.onPrivate("startIndex", ()=>{
					this._baseSeriesDirty = true;
					this.markDirtyValues();
				}))
			}
		}

		const calculateAggregates = this.get("calculateAggregates");
		if(calculateAggregates){
			if ((this._valuesDirty && !this._dataProcessed) || this.isDirty("calculateAggregates") || this._aggregatesPending) {
				if (!this._aggregatesCalculated) {
					if (this._aggregatesDeferred() && !this._aggregatesForced) {
						// the data shown is about to change (e.g. grouped): worked out for that, or after this frame at the latest
						if (!this._aggregatesPending) {
							this._aggregatesPending = true;
							this._aggregatesLate = true;
							this._root.events.once("frameended", () => {
								if (this._aggregatesPending && !this.isDisposed()) {
									this._aggregatesForced = true;
									// a values pass: what is drawn from the aggregates is worked out again too
									this.markDirtyValues();
								}
							});
						}
					}
					else {
						this._aggregatesPending = false;
						this._aggregatesForced = false;
						this._calculateAggregates(0, count, true);
						this._aggregatesCalculated = true;
						if(startIndex != 0){
							this._psi = undefined;
						}
						// the values in view are worked out again after the ones of all data
						this._aggregatesStart = undefined;
						this._aggregatesSameOpen = true;
					}
				}
			}

			// worked out again whenever the range in view differs from the one they were worked out for,
			// also when the axes move it later in the same frame
			const adjustedStartIndex = this.getPrivate("adjustedStartIndex", startIndex);
			const adjustedEndIndex = this.getPrivate("adjustedEndIndex", endIndex);
			if (!this._aggregatesPending && (this._aggregatesStart !== startIndex || this._aggregatesEnd !== endIndex || this._aggregatesAdjustedStart !== adjustedStartIndex || this._aggregatesAdjustedEnd !== adjustedEndIndex)) {
				const aggregatesOfAll = this._aggregatesOfAll;
				if (startIndex === 0 && endIndex === count && adjustedStartIndex === 0 && adjustedEndIndex === count && this._aggregatesSameOpen && aggregatesOfAll && !this.getPrivate("baseValueSeries")) {
					// all data is in view: the pass over all data worked them out
					for (let i = 0, len = aggregatesOfAll.length; i < len; i++) {
						this.setPrivate(<any>aggregatesOfAll[i][0], aggregatesOfAll[i][1]);
					}
				}
				else {
					this._calculateAggregates(startIndex, endIndex);
					this._aggregatesSameOpen = this._aggregatesSameOpen && adjustedStartIndex === 0 && startIndex === 0;
				}
				this._aggregatesStart = startIndex;
				this._aggregatesEnd = endIndex;
				this._aggregatesAdjustedStart = adjustedStartIndex;
				this._aggregatesAdjustedEnd = adjustedEndIndex;
				if (this._aggregatesLate) {
					this._aggregatesLate = false;
					this._aggregatesChanged();
				}
			}
		}

		if(this.isDirty("tooltip")){
			let tooltip = this.get("tooltip");
			if(tooltip){
				tooltip.hide(0);
				tooltip.set("tooltipTarget", this);
			}
		}

		if (this.isDirty("fill") || this.isDirty("stroke")) {

			let markerRectangle: Graphics | undefined;
			const legendDataItem = this.get("legendDataItem");
			if (legendDataItem) {
				markerRectangle = legendDataItem.get("markerRectangle");

				if (markerRectangle) {
					if(this.isVisible()){
						if (this.isDirty("stroke")) {
							let stroke = this.get("stroke");
							markerRectangle.set("stroke", stroke);
						}
						if (this.isDirty("fill")) {
							let fill = this.get("fill");
							markerRectangle.set("fill", fill);
						}
					}
				}
			}
			this.updateLegendMarker(undefined);
		}


		if (this.bullets.length > 0) {
			let startIndex = this.startIndex();
			let endIndex = this.endIndex();

			if(endIndex < count){
				endIndex++;
			}

			for (let i = startIndex; i < endIndex; i++) {
				let dataItem = dataItems[i];
				if (!dataItem.bullets) {
					this._makeBullets(dataItem);
				}
			}
		}

	}

	public _handleRemoved(){

	}

	/**
	 * @ignore
	 */
	public _adjustStartIndex(index:number):number{
		return index;
	}

	/**
	 * @ignore
	 */
	public _adjustEndIndex(index:number):number{
		return index;
	}

	/**
	 * Whether the data shown is about to be replaced in this frame, so
	 * aggregates worked out now would be thrown away.
	 *
	 * @ignore
	 */
	public _aggregatesDeferred(): boolean {
		return false;
	}

	/**
	 * Called after the aggregates in view were worked out again.
	 *
	 * @ignore
	 */
	public _aggregatesChanged(): void {
	}

	/**
	 * Works out the aggregates of the data items in view (from `startIndex`
	 * to `endIndex`), or with `all`, of all data items (`startIndex` 0 and
	 * `endIndex` the number of data items).
	 */
	protected _calculateAggregates(startIndex: number, endIndex: number, all?: boolean) {

		let fields = this._valueFields;
		if (!fields) {
			throw new Error("No value fields are set for the series.");
		}

		const excludeFromAggregate = this.get("excludeFromAggregate");
		if(excludeFromAggregate){
			fields = fields.filter((field)=>{
				return excludeFromAggregate.indexOf(field) == -1;
			});
		}

		const sum: { [index: string]: number } = {};
		const absSum: { [index: string]: number } = {};
		const count: { [index: string]: number } = {};
		const low: { [index: string]: number } = {};
		const high: { [index: string]: number } = {};
		const open: { [index: string]: number } = {};
		const close: { [index: string]: number } = {};
		const average: { [index: string]: number } = {};
		const previous: { [index: string]: number } = {};

		for(let f = 0, flen = fields.length; f < flen; f++){
			let key = fields[f];
			sum[key] = 0;
			absSum[key] = 0;
			count[key] = 0;
		}

		const dataItems = this.dataItems;
		const len = dataItems.length;

		// the range in view counts the items really in view; all data counts every item
		const adjustedStartIndex = all ? 0 : this.getPrivate("adjustedStartIndex", startIndex);
		const adjustedEndIndex = all ? len : Math.max(adjustedStartIndex, Math.min(endIndex, this.getPrivate("adjustedEndIndex", endIndex)));
		// the item before the range in view gets change values too
		const beforeIndex = startIndex > 0 ? startIndex - 1 : 0;

		// change values go straight in; through setRaw only where someone listens for that key
		const write = (dataItem: any, key: string, value: number) => {
			if (dataItem._settingEvents[key] || dataItem._debouncedSettingEvents[key]) {
				dataItem.setRaw(key, value);
			}
			else {
				dataItem._settings[key] = value;
			}
		};

		for(let f = 0, flen = fields.length; f < flen; f++){
			let key = fields[f];
			let change = key + "Change";
			let changePercent = key + "ChangePercent";
			let changePrevious = key + "ChangePrevious";
			let changePreviousPercent = key + "ChangePreviousPercent";
			let changeSelection = key + "ChangeSelection";
			let changeSelectionPercent = key + "ChangeSelectionPercent";

			let openKey = key;

			if (key === "valueX" || key.endsWith("ValueX")) {
				openKey = "valueX";
			}
			else if (key === "valueY" || key.endsWith("ValueY")) {
				openKey = "valueY";
			}

			const baseValueSeries = this.getPrivate("baseValueSeries");

			const calculateChangesForItem = (dataItem: any, value:number, key: string) => {
				if (all) {
					const openValue = open[openKey];
					const changeValue = value - openValue;
					write(dataItem, change, changeValue);
					write(dataItem, changePercent, changeValue / openValue * 100);
				}

				const changePreviousValue = value - previous[openKey];
				const changeSelectionValue = value - open[openKey];
				write(dataItem, changePrevious, changePreviousValue);
				write(dataItem, changePreviousPercent, changePreviousValue / previous[openKey] * 100);
				write(dataItem, changeSelection, changeSelectionValue);
				write(dataItem, changeSelectionPercent, changeSelectionValue / open[openKey] * 100);
				previous[key] = value;
			};

			// find first non-null value to initialize open, low, high instead of checking in loop
			for (let i = adjustedStartIndex; i < adjustedEndIndex; i++) {
				const dataItem = dataItems[i];
				if(dataItem){
					let value = dataItem.get(<any>key)
					if(value != null){
						if(low[key] == null){
							low[key] = value;
						}
						if(high[key] == null){
							high[key] = value;
						}

						if (open[key] == null) {
							open[key] = value;
							previous[key] = value;

							if(baseValueSeries){
								open[openKey] = baseValueSeries._getBase(openKey);
							}
						}

						// stop cycle
						break;
					}
				}
			}

			// no item's middle is in view: the change values count from the first value in the range
			if (open[key] == null) {
				for (let i = adjustedEndIndex; i < endIndex; i++) {
					const dataItem = dataItems[i];
					const value = dataItem ? dataItem.get(<any>key) : undefined;
					if (value != null) {
						open[key] = value;
						previous[key] = value;
						if (baseValueSeries) {
							open[openKey] = baseValueSeries._getBase(openKey);
						}
						break;
					}
				}
			}

			for (let i = adjustedStartIndex; i < endIndex; i++) {
				const dataItem = dataItems[i];
				if(dataItem){
					let value = (dataItem._settings as any)[key];

					if (value != null) {
						// items past the end of the view get change values, but are not counted
						if (i < adjustedEndIndex) {
							count[key]++;
							sum[key] += value;

							absSum[key] += Math.abs(value);

							if (low[key] > value) {
								low[key] = value;
							}
							if (high[key] < value) {
								high[key] = value;
							}

							close[key] = value;
						}
						calculateChangesForItem(dataItem, value, key);
					}
				}
			}

			average[key] = sum[key] / count[key];

			if (endIndex < len) {
				const dataItem = dataItems[endIndex];
				if(dataItem){
					let value = dataItem.get(<any>key);
					if(value != null){
						calculateChangesForItem(dataItem, value, key);
					}
				}
			}

			if (endIndex + 1 < len) {
				const dataItem = dataItems[endIndex + 1];
				if(dataItem){
					let value = dataItem.get(<any>key);
					if(value != null){
						calculateChangesForItem(dataItem, value, key);
					}
				}
			}

			delete previous[key];

			for (let i = beforeIndex; i < adjustedStartIndex; i++) {
				const dataItem = dataItems[i];
				if(dataItem) {
					let value = dataItem.get(<any>key);

					if (previous[key] == null) {
						previous[key] = value;
					}

					if (value != null) {
						calculateChangesForItem(dataItem, value, key);
					}
				}
			}
		}

		for(let f = 0, flen = fields.length; f < flen; f++){
			let key = fields[f];
			this.setPrivate(<any>(key + "AverageSelection"), average[key]);
			this.setPrivate(<any>(key + "CountSelection"), count[key]);
			this.setPrivate(<any>(key + "SumSelection"), sum[key]);
			this.setPrivate(<any>(key + "AbsoluteSumSelection"), absSum[key]);
			this.setPrivate(<any>(key + "LowSelection"), low[key]);
			this.setPrivate(<any>(key + "HighSelection"), high[key]);
			this.setPrivate(<any>(key + "OpenSelection"), open[key]);
			this.setPrivate(<any>(key + "CloseSelection"), close[key]);
		}

		if (all) {
			// kept, to be put back when all data comes into view again
			const aggregatesOfAll: Array<[string, number]> = [];
			for(let f = 0, flen = fields.length; f < flen; f++){
				let key = fields[f];
				aggregatesOfAll.push([key + "AverageSelection", average[key]], [key + "CountSelection", count[key]], [key + "SumSelection", sum[key]], [key + "AbsoluteSumSelection", absSum[key]],
					[key + "LowSelection", low[key]], [key + "HighSelection", high[key]], [key + "OpenSelection", open[key]], [key + "CloseSelection", close[key]]);
			}
			this._aggregatesOfAll = aggregatesOfAll;

			for(let f = 0, flen = fields.length; f < flen; f++){
				let key = fields[f];
				this.setPrivate(<any>(key + "Average"), average[key]);
				this.setPrivate(<any>(key + "Count"), count[key]);
				this.setPrivate(<any>(key + "Sum"), sum[key]);
				this.setPrivate(<any>(key + "AbsoluteSum"), absSum[key]);
				this.setPrivate(<any>(key + "Low"), low[key]);
				this.setPrivate(<any>(key + "High"), high[key]);
				this.setPrivate(<any>(key + "Open"), open[key]);
				this.setPrivate(<any>(key + "Close"), close[key]);
			}
		}
	}

	public _updateChildren() {
		super._updateChildren();

		this._psi = this.startIndex();
		this._pei = this.endIndex();

		if(this.isDirty("visible")){
			this.bulletsContainer._setC("visible", this.get("visible"));
		}


		// Apply heat rules
		const rules = this.get("heatRules");

		if (this._valuesDirty && rules && rules.length > 0) {
			$array.each(rules, (rule) => {
				let minValue = $type.isNumber(rule.minValue) ? rule.minValue : (this.getPrivate(<any>(rule.dataField + "Low")) || 0);
				const maxValue = $type.isNumber(rule.maxValue) ? rule.maxValue : (this.getPrivate(<any>(rule.dataField + "High")) || 0);

				// A logarithmic scale starts at the lowest value above zero
				if (rule.logarithmic && !rule.customFunction && minValue <= 0) {
					let lowest = Infinity;
					$array.each(rule.target._entities, (target) => {
						const value = target.dataItem ? target.dataItem.get(rule.dataField) : undefined;
						if ($type.isNumber(value) && value > 0 && value < lowest) {
							lowest = value;
						}
					});
					if (lowest < Infinity) {
						minValue = lowest;
					}
				}

				$array.each(rule.target._entities, (target) => {

					const value = target.dataItem.get(rule.dataField);

					if (!$type.isNumber(value)) {
						if(rule.neutral){
							target._setC(rule.key, rule.neutral);
						}

						const states = target.states;
						if(states){
							const defaultState = states.lookup("default");
							if(defaultState && rule.neutral){
								defaultState._setC(rule.key, rule.neutral);
							}
						}
						if(!rule.customFunction){
							return;
						}
					}

					if (rule.customFunction) {
						rule.customFunction.call(this, target, minValue, maxValue, value);
					}
					else {
						let percent: number;
						if (rule.logarithmic) {
							percent = (Math.log(value) * Math.LOG10E - Math.log(minValue) * Math.LOG10E) / ((Math.log(maxValue) * Math.LOG10E - Math.log(minValue) * Math.LOG10E));
						}
						else {
							percent = (value - minValue) / (maxValue - minValue);
						}

						if (rule.logarithmic && value <= 0) {
							percent = 0;
						}

						if ($type.isNumber(value) && (!$type.isNumber(percent) || Math.abs(percent) == Infinity)) {
							percent = 0.5;
						}

						// Values outside `minValue` and `maxValue` get `min` or `max`
						percent = Math.max(0, Math.min(1, percent));

						// fixes problems if all values are the same
						let propertyValue;
						if (rule.stops && rule.stops.length) {
							propertyValue = interpolateStops(percent, rule.stops);
						}
						else if ($type.isNumber(rule.min)) {
							propertyValue = rule.min + (rule.max - rule.min) * percent;
						}
						else if (rule.min instanceof Color) {
							propertyValue = Color.interpolate(percent, rule.min, rule.max);
						}
						else if (rule.min instanceof Percent) {
							propertyValue = percentInterpolate(percent, rule.min, rule.max);
						}

						target._setC(rule.key, propertyValue);
						const states = target.states;
						if(states){
							const defaultState = states.lookup("default");
							if(defaultState){
								defaultState._setC(rule.key, propertyValue);
							}
						}
					}
				});
			});
		}

		if(this.get("visible")){
			const dataItems = this.dataItems;
			let count = dataItems.length;
			let startIndex = this.startIndex();
			let endIndex = this.endIndex();

			if(endIndex < count){
				endIndex++;
			}
			if(startIndex > 0){
				startIndex--;
			}

			for (let i = 0; i < startIndex; i++) {
				this._hideBullets(dataItems[i]);
			}

			for (let i = startIndex; i < endIndex; i++) {
				this._positionBullets(dataItems[i]);
			}

			for (let i = endIndex; i < count; i++) {
				this._hideBullets(dataItems[i]);
			}
		}
	}

	public _positionBullets(dataItem: DataItem<this["_dataItemSettings"]>){
		if(dataItem.bullets){
			$array.each(dataItem.bullets, (bullet) => {
				this._positionBullet(bullet);
				const sprite = bullet.get("sprite");

				if(bullet.get("dynamic")){

					if(sprite){
						sprite._markDirtyKey("fill" as any);
						sprite.markDirtySize();
					}
					if(sprite instanceof Container){
						sprite.walkChildren((child)=>{
							child._markDirtyKey("fill" as any);
							child.markDirtySize();

							if(child instanceof Label){
								child.text.markDirtyText();
							}
						})
					}
				}
				if(sprite instanceof Label && sprite.get("populateText" as any)){
					sprite.text.markDirtyText();
				}
			})
		}
	}

	protected _hideBullets(dataItem: DataItem<this["_dataItemSettings"]>) {
		if (dataItem.bullets) {
			$array.each(dataItem.bullets, (bullet) => {
				let sprite = bullet.get("sprite");
				if (sprite) {
					sprite.setPrivate("visible", false);
				}
			})
		}
	}

	public _positionBullet(_bullet: Bullet) {
	}

	public _placeBulletsContainer(chart:Chart){
		chart.bulletsContainer.children.moveValue(this.bulletsContainer);
	}

	public _removeBulletsContainer(){
		const bulletsContainer = this.bulletsContainer;
		if(bulletsContainer.parent){
			bulletsContainer.parent.children.removeValue(bulletsContainer)
		}
	}

	/**
	 * @ignore
	 */
	public disposeDataItem(dataItem: DataItem<this["_dataItemSettings"]>) {
		//super.disposeDataItem(dataItem); // does nothing

		const bullets = dataItem.bullets;

		if(bullets){
			$array.each(bullets, (bullet)=>{
				bullet.dispose();
			})
			dataItem.bullets = undefined;
		}
	}

	protected _getItemReaderLabel(): string {
		return "";
	}

	/**
	 * Shows a data item and its bullets.
	 *
	 * @param   dataItem  Data item
	 * @param   duration  Animation duration in milliseconds
	 * @return            Promise
	 */
	public async showDataItem(dataItem: DataItem<this["_dataItemSettings"]>, duration?: number): Promise<void> {
		const promises = [super.showDataItem(dataItem, duration)];
		const bullets = dataItem.bullets;
		if(bullets){
			$array.each(bullets, (bullet)=>{
				const sprite = bullet.get("sprite");
				if(sprite){
					promises.push(sprite.show(duration));
				}
			})
		}
		await Promise.all(promises);
	}

	/**
	 * Hides a data item and its bullets.
	 *
	 * @param   dataItem  Data item
	 * @param   duration  Animation duration in milliseconds
	 * @return            Promise
	 */
	public async hideDataItem(dataItem: DataItem<this["_dataItemSettings"]>, duration?: number): Promise<void> {
		const promises = [super.hideDataItem(dataItem, duration)];
		const bullets = dataItem.bullets;
		if(bullets){
			$array.each(bullets, (bullet)=>{
				const sprite = bullet.get("sprite");
				if(sprite){
					promises.push(sprite.hide(duration));
				}
			})
		}
		await Promise.all(promises);
	}


	protected async _sequencedShowHide(show: boolean, duration?: number): Promise<void> {
		if (this.get("sequencedInterpolation")) {

			if (!$type.isNumber(duration)) {
				duration = this.get("interpolationDuration", 0);
			}

			if (duration > 0) {
				const startIndex = this.startIndex();
				const endIndex = this.endIndex();

				await Promise.all($array.map(this.dataItems, async (dataItem, i) => {
					let realDuration = duration || 0;

					if (i < startIndex - 10 || i > endIndex + 10) {
						realDuration = 0;
					}

					//let delay = this.get("sequencedDelay", 0) * i + realDuration * (i - startIndex) / (endIndex - startIndex);
					let delay = this.get("sequencedDelay", 0) + realDuration / (endIndex - startIndex);

					await $time.sleep(delay * (i - startIndex));

					if (show) {
						await this.showDataItem(dataItem, realDuration);
					}
					else {
						await this.hideDataItem(dataItem, realDuration);
					}
				}));
			}
			else {
				await Promise.all($array.map(this.dataItems, (dataItem) => {
					if (show) {
						return this.showDataItem(dataItem, 0);
					}
					else {
						return this.hideDataItem(dataItem, 0);
					}
				}));
			}
		}
	}

	/**
	 * @ignore
	 */
	public updateLegendValue(dataItem?: DataItem<this["_dataItemSettings"]>) {
		if(dataItem){
			const legendDataItem = dataItem.get("legendDataItem" as any) as DataItem<ILegendDataItem>;

			if (legendDataItem) {
				const valueLabel = legendDataItem.get("valueLabel");
				if (valueLabel) {
					const text = valueLabel.text;
					let txt = "";
					valueLabel._setDataItem(dataItem);
					txt = this.get("legendValueText", text.get("text", ""));

					valueLabel.set("text", txt);
					text.markDirtyText();
				}

				const label = legendDataItem.get("label");
				if (label) {
					const text = label.text;
					let txt = "";
					label._setDataItem(dataItem);
					txt = this.get("legendLabelText", text.get("text", ""));

					label.set("text", txt);
					text.markDirtyText();
				}
			}
		}
	}

	/**
	 * @ignore
	 */
	public updateLegendMarker(_dataItem?: DataItem<this["_dataItemSettings"]>) {
	}

	protected _onHide(){
		super._onHide();

		const tooltip = this.getTooltip();
		if(tooltip){
			tooltip.hide();
		}
	}

	/**
	 * @ignore
	 */
	public hoverDataItem(_dataItem: DataItem<this["_dataItemSettings"]>) {}

	/**
	 * @ignore
	 */
	public unhoverDataItem(_dataItem: DataItem<this["_dataItemSettings"]>) {}

	/**
	 * @ignore
	 */
	public _getBase(key: any): number {
		const dataItem = this.dataItems[this.startIndex()];
		if (dataItem) {
			return dataItem.get(key);
		}
		return 0;
	}
}
