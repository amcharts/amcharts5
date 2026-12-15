import type { AxisRenderer } from "./AxisRenderer";
import type { XYSeries, IXYSeriesDataItem } from "../series/XYSeries";
import type { ITimeInterval } from "../../../core/util/Time";
import type { TimeUnit } from "../../../core/util/Time";

import { DataItem } from "../../../core/render/Component";
import { ValueAxis, IValueAxisSettings, IValueAxisPrivate, IValueAxisDataItem, IMinMaxStep, IValueAxisEvents } from "./ValueAxis";

import * as $type from "../../../core/util/Type";
import * as $math from "../../../core/util/Math";
import * as $order from "../../../core/util/Order";
import * as $array from "../../../core/util/Array";
import * as $object from "../../../core/util/Object";
import * as $utils from "../../../core/util/Utils";
import * as $time from "../../../core/util/Time";

export interface IDateAxisSettings<R extends AxisRenderer> extends IValueAxisSettings<R> {

	/**
	 * The time interval of the data, such as `{ timeUnit: "day", count: 1 }`
	 * for daily data. Each data item takes up one such period on the axis.
	 *
	 * If not set, the axis works it out from the smallest gap between dates in
	 * the data and updates it when the data changes. `baseMainInterval()`
	 * returns the interval in use.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#data-granularity} for more info
	 */
	baseInterval?: ITimeInterval;

	/**
	 * Where within the first period the axis starts, from `0` (its start) to
	 * `1` (its end): `0.5` cuts off the first half of the first period.
	 *
	 * @default 0
	 */
	startLocation?: number;

	/**
	 * Where within the last period the axis ends, from `0` (its start) to `1`
	 * (its end): `0.5` cuts off the second half of the last period.
	 *
	 * @default 1
	 */
	endLocation?: number;

	/**
	 * Groups data items into longer intervals from `groupIntervals` whenever
	 * more than `groupCount` of them would be in view, and back as the chart
	 * zooms in.
	 *
	 * @default false
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#dynamic-data-item-grouping} for more info
	 */
	groupData?: boolean;

	/**
	 * Most data items to show at once before `groupData` groups them into a
	 * longer interval.
	 *
	 * @default 500
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#dynamic-data-item-grouping} for more info
	 */
	groupCount?: number;

	/**
	 * Groups data into this interval at any zoom, when `groupData` is on,
	 * instead of choosing one of `groupIntervals`.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#dynamic-data-item-grouping} for more info
	 */
	groupInterval?: ITimeInterval;

	/**
	 * Intervals `groupData` can group data into, from shortest to longest.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#dynamic-data-item-grouping} for more info
	 */
	groupIntervals?: Array<ITimeInterval>;

	/**
	 * Intervals the grid and labels can be placed at, from shortest to
	 * longest. The axis uses the shortest that keeps grid lines at least
	 * `minGridDistance` apart.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#grid-granularity} for more info
	 */
	gridIntervals?: Array<ITimeInterval>;

	/**
	 * Formats labels where a new period begins, such as the first day of a
	 * month, with `periodChangeDateFormats` instead of `dateFormats`.
	 *
	 * @default true
	 */
	markUnitChange?: boolean;

	/**
	 * Date formats for labels, by the time unit of the grid, such as `"day"`.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#date-formats} for more info
	 */
	dateFormats?: { [index: string]: string | Intl.DateTimeFormatOptions };

	/**
	 * Date formats for minor grid labels, by time unit. If not set,
	 * `dateFormats` is used.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#minor-grid-formats} for more info
	 * @since 5.6.0
	 */
	minorDateFormats?: { [index: string]: string | Intl.DateTimeFormatOptions };

	/**
	 * Date formats, by time unit, for labels where a new period begins (see
	 * `markUnitChange`).
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#date-formats} for more info
	 */
	periodChangeDateFormats?: { [index: string]: string | Intl.DateTimeFormatOptions };

	/**
	 * Date format for the axis tooltip. Overrides `tooltipDateFormats`.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#axis-tooltip} for more info
	 */
	tooltipDateFormat?: string | Intl.DateTimeFormatOptions;

	/**
	 * Date formats for the axis tooltip, by the time unit of the current base
	 * interval (the group interval while data is grouped).
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#axis-tooltip} for more info
	 * @since 5.1.4
	 */
	tooltipDateFormats?: { [index: string]: string | Intl.DateTimeFormatOptions };

	/**
	 * Shifts the date the axis tooltip shows, in base intervals, from `-1` to
	 * `1`. If not set, it is minus `tooltipLocation` (`-0.5` by default), so a
	 * tooltip pointing at the middle of a period shows the period's start.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/#axis-tooltip} for more info
	 * @since 5.1.4
	 */
	tooltipIntervalOffset?: number;

	/**
	 * Skips the minor grid line and label that would fall on each main grid
	 * line.
	 *
	 * @default true
	 * @since 5.14.0
	 */
	skipFirstMinor?: boolean;

	/**
	 * Where labels sit within their cell, from `0` (start) to `1` (end), when
	 * the grid is in weeks. Replaces the labels' `location` then.
	 *
	 * @default 0
	 * @since 5.14.0
	 */
	weekLabelLocation?: number;

}

export interface IDateAxisDataItem extends IValueAxisDataItem {
}

export interface IDateAxisPrivate extends IValueAxisPrivate {

	/**
	 * The interval data is currently grouped into, when `groupData` is on.
	 */
	groupInterval?: ITimeInterval;

	/**
	 * The current base interval: `baseInterval`, or the group interval while
	 * data is grouped.
	 */
	baseInterval: ITimeInterval;

	/**
	 * The interval worked out from the data when `baseInterval` is not set.
	 *
	 * @since 5.24.0
	 */
	autoBaseInterval?: ITimeInterval;

	/**
	 * The interval between grid lines at the current zoom.
	 */
	gridInterval: ITimeInterval;
}

export interface IDateAxisEvents extends IValueAxisEvents {

	/**
	 * The data was regrouped into a different interval, such as after zooming
	 * (`groupData` is on).
	 *
	 * @since 5.2.43
	 */
	groupintervalchanged: {}

}

// Where grouping into one interval stopped: the last group, its running values, and the row each group starts at
interface IGroupRun {
	previousTime: number;
	newDataItem?: DataItem<IXYSeriesDataItem>;
	sum: { [index: string]: number };
	count: { [index: string]: number };
	current: { [index: string]: any };
	starts: Array<number>;
}

interface IGroupState {
	dataSets: { [index: string]: Array<DataItem<IXYSeriesDataItem>> };
	signature: string;
	rows: number;
	sorted: number;
	runs: { [index: string]: IGroupRun };
}

// A series' dates as last read, to work out `baseInterval`
interface ISeriesGap {
	gap: number;
	rows: number;
	last: number;
	sorted: boolean;
	// rows taken off the start since all were read
	dropped: number;
	// the series' counters when last read
	droppedAt: number;
	rewritten: number;
	// rows from the start already checked against the picked interval
	checked: number;
	// read from the start since the interval was last picked
	whole: boolean;
	// a date changed in place
	moved: boolean;
	dirty: boolean;
}

// What an axis without `baseInterval` can pick, longest first; days work out their own count
const AUTO_INTERVALS: Array<[TimeUnit, Array<number>]> = [
	["year", [100, 50, 20, 10, 5, 2, 1]],
	["month", [6, 3, 2, 1]],
	["day", []],
	["hour", [12, 8, 6, 4, 3, 2, 1]],
	["minute", [30, 20, 15, 10, 5, 2, 1]],
	["second", [30, 20, 15, 10, 5, 2, 1]],
	["millisecond", [500, 200, 100, 50, 20, 10, 5, 2, 1]]
];

/**
 * An axis of dates and times, placing each data item at its time.
 *
 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/date-axis/} for more info
 * @important
 */
export class DateAxis<R extends AxisRenderer> extends ValueAxis<R> {
	public static className: string = "DateAxis";
	public static classNames: Array<string> = ValueAxis.classNames.concat([DateAxis.className]);

	declare public _settings: IDateAxisSettings<R>;
	declare public _privateSettings: IDateAxisPrivate;
	declare public _dataItemSettings: IDateAxisDataItem;
	declare public _events: IDateAxisEvents;

	protected _dataGrouped: boolean = false;
	protected _seriesDataGrouped: boolean = false;
	protected _groupStates: WeakMap<XYSeries, IGroupState> = new WeakMap();
	protected _groupingCalculated: boolean = false;
	protected _intervalDuration: number = 1;
	protected _baseDuration: number = 1;
	protected _autoInterval: ITimeInterval = { timeUnit: "day", count: 1 };
	protected _autoGap: number = Infinity;
	protected _seriesGaps: WeakMap<XYSeries, ISeriesGap> = new WeakMap();
	protected _datesMoved: boolean = false;
	protected _datesWatched: boolean = false;

	protected _intervalMax: { [index: string]: number } = {};
	protected _intervalMin: { [index: string]: number } = {};

	public _afterNew() {
		this._settings.themeTags = $utils.mergeTags(this._settings.themeTags, ["axis"]);
		super._afterNew();
		this.addTag("date");
		this._setBaseInterval(this.baseMainInterval());
		this.on("baseInterval", (value) => {
			if (value) {
				this._setBaseInterval(value);
			}
			else {
				this._seriesGaps = new WeakMap();
				this._detectBaseInterval(true);
			}
		})
	}

	protected _setBaseInterval(interval: ITimeInterval) {
		this.setPrivateRaw("baseInterval", interval);
		this._baseDuration = $time.getIntervalDuration(interval);
	}

	/**
	 * @ignore
	 */
	public _seriesDataChanged(series: XYSeries, rewritten?: boolean) {
		if (!this._settings.baseInterval && this._countsForInterval(series)) {
			const state = this._seriesGaps.get(series);
			if (state) {
				state.dirty = true;
				state.moved = state.moved || !!rewritten;
			}
			this._detectBaseInterval();
		}
	}

	/**
	 * @ignore
	 */
	public _seriesDateMoved(series: XYSeries) {
		if (!this._settings.baseInterval && this._countsForInterval(series)) {
			const state = this._seriesGaps.get(series);
			if (state) {
				state.dirty = true;
				state.moved = true;
			}
			this._datesMoved = true;
			if (!this._datesWatched) {
				this._datesWatched = true;
				this._watchDates();
			}
		}
	}

	// Works the interval out again once dates have stopped moving (they can be animated)
	protected _watchDates() {
		this._datesMoved = false;
		this.markDirty();
		this._root.events.once("frameended", () => {
			if (this.isDisposed()) {
				return;
			}
			if (this._datesMoved) {
				this._watchDates();
			}
			else {
				this._datesWatched = false;
				if (!this._settings.baseInterval) {
					this._detectBaseInterval();
				}
			}
		});
	}

	// Indicators' lines come from the main series, and some have dates made from this interval
	protected _countsForInterval(series: XYSeries): boolean {
		return !series.get("ignoreMinMax") && !series.hasTag("indicator");
	}

	// Works out the interval from the data; a series' dates are rounded again if it changed
	protected _detectBaseInterval(force?: boolean) {
		let gap = Infinity;
		let onlyAdded = !force;
		$array.each(this.series, (series) => {
			if (this._countsForInterval(series)) {
				const state = this._seriesGap(series);
				gap = Math.min(gap, state.gap);
				onlyAdded = onlyAdded && !state.whole;
			}
		});

		const current = this._autoInterval;
		let interval = current;
		if (gap < Infinity) {
			// rows added at the end can't make a longer interval fit
			if (!onlyAdded || gap !== this._autoGap || !this._intervalHolds(current)) {
				interval = this._pickInterval(gap);
			}
		}
		this._autoGap = gap;

		$array.each(this.series, (series) => {
			const state = this._seriesGaps.get(series);
			if (state) {
				state.whole = false;
				state.checked = state.rows;
			}
		});

		if (force || interval.timeUnit !== current.timeUnit || interval.count !== current.count) {
			this._autoInterval = interval;
			this.setPrivateRaw("groupInterval", undefined);
			this._setBaseInterval(interval);
			this._groupingCalculated = false;

			$array.each(this.series, (series) => {
				$array.each(series._mainDataItems, (dataItem) => {
					dataItem.open = undefined;
					dataItem.close = undefined;
				});
				series._markDirtyGroup();
				series._markDataSetDirty();
			});

			this.markDirtyExtremes();
			this.markDirtySize();
			this.setPrivate("autoBaseInterval", interval);
		}
	}

	// The smallest gap between two different dates of a series
	protected _seriesGap(series: XYSeries): ISeriesGap {
		let state = this._seriesGaps.get(series);
		if (state && !state.dirty) {
			return state;
		}

		const field: any = series.get("xAxis") === (this as any) ? "valueX" : "valueY";
		const dataItems = series._mainDataItems;
		const rows = dataItems.length;
		const droppedAt = series._rowsDropped;
		const rewritten = series._rowsRewritten;

		// Reads rows from `from` on; false if they are not in date order
		let gap = Infinity;
		let last = -Infinity;
		const read = (from: number): boolean => {
			for (let i = from; i < rows; i++) {
				const time = dataItems[i].get(field);
				if ($type.isNumber(time)) {
					if (time < last) {
						return false;
					}
					const difference = time - last;
					if (difference > 0 && difference < gap) {
						gap = difference;
					}
					last = time;
				}
			}
			return true;
		};

		// Rows only added at the end or taken off the start: just the new ones are read.
		// The smallest gap may have left with those taken off, so all is read once as many have gone as there are rows
		if (state && state.sorted && !state.moved && state.rewritten === rewritten) {
			const dropped = droppedAt - state.droppedAt;
			const kept = state.rows - dropped;
			if (kept > 0 && kept <= rows && state.dropped + dropped < rows) {
				gap = state.gap;
				last = state.last;
				if (read(kept)) {
					state.gap = gap;
					state.last = last;
					state.rows = rows;
					state.dropped += dropped;
					state.droppedAt = droppedAt;
					state.checked = kept;
					state.dirty = false;
					return state;
				}
			}
		}

		gap = Infinity;
		last = -Infinity;
		const sorted = read(0);
		if (!sorted) {
			const times: Array<number> = [];
			for (let i = 0; i < rows; i++) {
				const time = dataItems[i].get(field);
				if ($type.isNumber(time)) {
					times.push(time);
				}
			}
			times.sort((a, b) => a - b);
			gap = Infinity;
			for (let i = 1; i < times.length; i++) {
				const difference = times[i] - times[i - 1];
				if (difference > 0 && difference < gap) {
					gap = difference;
				}
			}
			last = times[times.length - 1];
		}

		state = { gap: gap, rows: rows, last: last, sorted: sorted, dropped: 0, droppedAt: droppedAt, rewritten: rewritten, checked: 0, whole: true, moved: false, dirty: false };
		this._seriesGaps.set(series, state);
		return state;
	}

	// Whether rows not yet checked keep the picked interval
	protected _intervalHolds(interval: ITimeInterval): boolean {
		const timeUnit = interval.timeUnit;
		if (interval.count == 1) {
			if (timeUnit == "year" || timeUnit == "month" || timeUnit == "day") {
				return this._datesApart(timeUnit, true);
			}
			if (timeUnit != "week") {
				return true;
			}
		}
		return this._datesStay(timeUnit, interval.count, timeUnit == "week" ? "day" : timeUnit, true);
	}

	// The longest interval that fits the gap and keeps every date in its own unit
	protected _pickInterval(gap: number): ITimeInterval {
		const hour = $time.getDuration("hour");
		const day = $time.getDuration("day");

		for (let u = 0; u < AUTO_INTERVALS.length; u++) {
			const timeUnit = AUTO_INTERVALS[u][0];

			if (timeUnit == "day") {
				// an hour of slack: a day can be 23 hours long over a clock change
				const days = Math.floor((gap + hour) / day);
				if (days >= 1) {
					if (days == 7 && this._datesStay("week", 1, "day")) {
						return { timeUnit: "week", count: 1 };
					}
					if (days > 1 && this._datesStay("day", days, "day")) {
						return { timeUnit: "day", count: days };
					}
					if (this._datesApart("day")) {
						return { timeUnit: "day", count: 1 };
					}
				}
				continue;
			}

			// a month can be 28 days long; readings can come slightly early
			const fit = timeUnit == "month" ? 0.9 : (timeUnit == "year" ? 0.95 : 0.98);
			const counts = AUTO_INTERVALS[u][1];
			for (let c = 0; c < counts.length; c++) {
				const count = counts[c];
				if (gap >= $time.getDuration(timeUnit, count) * fit) {
					const calendar = timeUnit == "year" || timeUnit == "month";
					if (count == 1 ? (!calendar || this._datesApart(timeUnit)) : this._datesStay(timeUnit, count, timeUnit)) {
						return { timeUnit: timeUnit, count: count };
					}
				}
			}
		}
		return { timeUnit: "millisecond", count: 1 };
	}

	// Whether rounding to the interval leaves every date in its own `unit`; several days are counted from the series' first date
	protected _datesStay(timeUnit: TimeUnit, count: number, unit: TimeUnit, onlyNew?: boolean): boolean {
		const root = this._root;
		const day = $time.getDuration("day");
		for (let s = 0; s < this.series.length; s++) {
			const series = this.series[s];
			if (!this._countsForInterval(series)) {
				continue;
			}
			const field: any = series.get("xAxis") === (this as any) ? "valueX" : "valueY";
			const dataItems = series._mainDataItems;
			const len = dataItems.length;
			const state = onlyNew ? this._seriesGaps.get(series) : undefined;

			let first: number | undefined;
			if (timeUnit == "day") {
				for (let i = 0; i < len && first === undefined; i++) {
					const time = dataItems[i].get(field);
					if ($type.isNumber(time)) {
						first = time;
					}
				}
			}

			for (let i = state ? state.checked : 0; i < len; i++) {
				const time = dataItems[i].get(field);
				if ($type.isNumber(time)) {
					if (timeUnit == "day") {
						if (Math.round((time - first!) / day) % count !== 0) {
							return false;
						}
					}
					else if ($time.roun(time, timeUnit, count, root) !== $time.roun(time, unit, 1, root)) {
						return false;
					}
				}
			}
		}
		return true;
	}

	// Whether no two different dates of a series fall in the same period
	protected _datesApart(timeUnit: TimeUnit, onlyNew?: boolean): boolean {
		const root = this._root;
		for (let s = 0; s < this.series.length; s++) {
			const series = this.series[s];
			if (!this._countsForInterval(series)) {
				continue;
			}
			const field: any = series.get("xAxis") === (this as any) ? "valueX" : "valueY";
			const dataItems = series._mainDataItems;
			const state = this._seriesGaps.get(series);
			const sorted = !state || state.sorted;

			let times: Array<number> | undefined;
			if (!sorted) {
				times = [];
				for (let i = 0; i < dataItems.length; i++) {
					const time = dataItems[i].get(field);
					if ($type.isNumber(time)) {
						times.push(time);
					}
				}
				times.sort((a, b) => a - b);
			}

			const len = times ? times.length : dataItems.length;
			let previous: number | undefined;
			let period: number | undefined;
			// the last row already checked is compared with the first new one
			for (let i = onlyNew && state && sorted ? Math.max(state.checked - 1, 0) : 0; i < len; i++) {
				const time = times ? times[i] : dataItems[i].get(field);
				if ($type.isNumber(time)) {
					const rounded = $time.roun(time, timeUnit, 1, root);
					if (previous !== undefined && time !== previous && rounded === period) {
						return false;
					}
					previous = time;
					period = rounded;
				}
			}
		}
		return true;
	}

	public _prepareChildren() {
		// `startLocation`/`endLocation` shift the axis min/max via `_fixMin`/`_fixMax`
		// (computed in `_getMinMax`), so re-run the extremes when they change. Set the
		// flag directly rather than calling `markDirtyExtremes()` — that also calls
		// `markDirty()`, which would re-enter `_prepareChildren` while these settings
		// are still dirty and recurse. `super._prepareChildren()` reads the flag this
		// same cycle via its `_dirtyExtremes` gate.
		if (this.isDirty("startLocation") || this.isDirty("endLocation")) {
			this._dirtyExtremes = true;
		}

		// These affect label text / minor grid, which are rebuilt in
		// `_prepareAxisItems` (gated by `_sizeDirty` among others). Set the flag
		// directly rather than calling `markDirtySize()` to avoid re-entering
		// `_prepareChildren` while the settings are still dirty.
		if (this.isDirty("markUnitChange") || this.isDirty("skipFirstMinor") || this.isDirty("weekLabelLocation")) {
			this._sizeDirty = true;
		}

		super._prepareChildren();
	}

	protected _fixZoomFactor() {
		const maxZoomFactor = this.get("maxZoomFactor");
		if (maxZoomFactor != null && maxZoomFactor != Infinity) {
			this.setPrivateRaw("maxZoomFactor", maxZoomFactor);
		}
		else {
			this.setPrivateRaw("maxZoomFactor", Math.round((this.getPrivate("max", 0) - this.getPrivate("min", 0)) / this.baseMainDuration()));
		}
	}

	protected _groupData() {
		const min = this.getPrivate("min");
		const max = this.getPrivate("max");

		if (($type.isNumber(min) && $type.isNumber(max))) {

			this._fixZoomFactor();

			const groupInterval = this.getPrivate("groupInterval")!;
			if (groupInterval) {
				this._setBaseInterval(groupInterval);
			}
			else {
				this._setBaseInterval(this.baseMainInterval());
			}


			if (this.isDirty("groupInterval") && this.get("groupInterval")) {
				this._handleRangeChange();
			}
			else if ((this.isDirty("groupInterval") || this.isDirty("groupIntervals")) && !this._intervalsRepicked) {
				// other intervals to choose from: the one to show is picked again (once; the setting stays dirty all frame)
				this._intervalsRepicked = true;
				this._groupingCalculated = false;
				this._handleRangeChange();
			}

			if (this.isDirty("groupData")) {
				if (!this._dataGrouped) {
					if (this.get("groupData")) {
						$array.each(this.series, (series) => {
							this._groupSeriesData(series);
						})

						this._handleRangeChange();
					}
					else {
						let baseInterval = this.baseMainInterval();
						let mainDataSetId: string = baseInterval.timeUnit + baseInterval.count;
						$array.each(this.series, (series) => {
							series.setDataSet(mainDataSetId);
							series.resetGrouping();
						})

						this._setBaseInterval(baseInterval);
						this.setPrivateRaw("groupInterval", undefined);
						this.markDirtyExtremes();
					}
					this._dataGrouped = true;
				}
			}
		}
	}


	/**
	 * How far past a group's start the next group surely starts, but the one
	 * after it surely does not: rounding that point gives the next group's
	 * start. 0 when that can't be told (sub-day periods off UTC, where a
	 * 30-minute daylight saving shift makes them uneven).
	 */
	protected _groupSpan(interval: ITimeInterval): number {
		const root = this._root;
		const utc = root.utc && !root.timezone;
		const unit = interval.timeUnit;
		const count = interval.count;
		const day = 86400000;
		// longer than a daylight saving shift, far shorter than a day
		const margin = 7200000;
		if (!(count >= 1)) {
			return 0;
		}
		// only where rounding a date honours the count (see $time.round): a group then really is this long
		switch (unit) {
			case "millisecond":
				return utc && count < 1000 ? $time.getDuration(unit, count) : 0;
			case "second":
			case "minute":
				return utc && count < 60 ? $time.getDuration(unit, count) : 0;
			case "hour":
				return utc && count < 24 ? $time.getDuration(unit, count) : 0;
			// several days or weeks off UTC are counted from the first row's date and are not evenly long
			case "day":
				return utc ? count * day : (count == 1 ? day + margin : 0);
			case "week":
				return utc ? count * 7 * day : (count == 1 ? 7 * day + margin : 0);
			case "month":
				return (count <= 4 || count == 6) ? count * 31 * day + margin : 0;
			case "year":
				return count * 366 * day + margin;
		}
		return 0;
	}

	/**
	 * Groups the data for the interval `id` the first time it is shown.
	 *
	 * @ignore
	 */
	public _makeDataSet(series: XYSeries, id: string) {
		const baseInterval = this.baseMainInterval();
		if (id === baseInterval.timeUnit + baseInterval.count) {
			// the rows themselves, once the series has grouped sets
			if ($object.keys(series._dataSets).length > 0) {
				series._dataSets[id] = series._mainDataItems;
			}
			return;
		}
		if (this.get("groupData")) {
			this._groupSeriesData(series, id);
		}
	}

	/**
	 * @ignore
	 * @param  onlyId  Group only for this interval, now first shown (data unchanged since the last grouping)
	 */
	public _groupSeriesData(series: XYSeries, onlyId?: string) {
		if (this.get("groupData") && !series.get("groupDataDisabled")) {

			let groupIntervals = this._getGroupIntervals()!;

			// Nothing to group by yet - the intervals come from a theme, which is
			// not applied until the axis is attached to a chart that is itself
			// connected to the root. Leaving before the flags below means grouping
			// is retried once the setting arrives, rather than counted as done.
			if (!groupIntervals) {
				if (!onlyId) {
					this._groupStates.delete(series);
				}
				return;
			}

			if (!onlyId) {
				this._dataGrouped = true; // helps to avoid double grouping

				this._seriesDataGrouped = true;
			}

			// make array of intervals which will be used;
			let intervals: ITimeInterval[] = [];
			let baseDuration = this.baseMainDuration();

			$array.each(groupIntervals, (interval) => {
				let intervalDuration = $time.getIntervalDuration(interval);
				if (intervalDuration > baseDuration) {
					intervals.push(interval);
				}
			})

			const key = this.getPrivate("name")! + this.get("renderer").getPrivate("letter")!;
			let fields: Array<string> = [];

			const baseAxis = series.get("baseAxis");

			if (series.get("xAxis") === baseAxis) {
				fields = series._valueYFields;
			}
			else if (series.get("yAxis") === baseAxis) {
				fields = series._valueXFields;
			}

			let dataItems = series._mainDataItems;
			let baseInterval = this.baseMainInterval();
			let mainDataSetId: string = baseInterval.timeUnit + baseInterval.count;

			const groupCallback = series.get("groupDataCallback");
			let groupOriginals = series.get("groupDataWithOriginals", false);
			if (groupCallback) {
				groupOriginals = true;
			}

			const rowCount = dataItems.length;
			const timeAt = (i: number): any => dataItems[i].get(key as any);

			let firstTime: any;
			if (rowCount > 0) {
				firstTime = timeAt(0);
			}

			// Data only added at the end, or taken off the end, since it was last grouped: the groups
			// carry on from where they stopped instead of being made again from all the data
			const root = this._root;
			const timezone: any = root.timezone;
			const signature = [
				key, mainDataSetId, fields.join(),
				fields.map((field) => series.get((field + "Grouped") as any)).join(),
				intervals.map((interval) => interval.timeUnit + interval.count).join(),
				groupOriginals, !!groupCallback, root.utc, timezone ? timezone.name : "", root.locale.firstDayOfWeek
			].join("|");
			const kept = series._groupKeptRows;
			const dropped = series._groupDroppedRows;
			let state = this._groupStates.get(series);
			const tail = state !== undefined && !groupCallback && kept > 0 && dropped < state.rows && kept <= state.rows - dropped
				&& kept <= rowCount && state.dataSets === series._dataSets && state.signature === signature;

			// only intervals that are shown get grouped: the one shown now, the ones made before (kept up to date),
			// and the others when they are first shown (`_makeDataSet`)
			let use: Array<ITimeInterval>;
			if (onlyId) {
				if ((series as any)._dataGrouped === false || series._dataSets[onlyId]) {
					// data changed since the last grouping: the series' next grouping makes it
					return;
				}
				if (!state || state.dataSets !== series._dataSets || state.signature !== signature || state.rows !== rowCount) {
					// grouping settings changed since the last grouping, or items were added without a data change: all of it again
					this._groupSeriesData(series);
					if (!series._dataSets[onlyId] && this._groupStates.get(series)) {
						this._groupSeriesData(series, onlyId);
					}
					return;
				}
				use = intervals.filter((interval) => interval.timeUnit + interval.count === onlyId);
				if (use.length == 0) {
					return;
				}
			}
			else {
				const current = this.getPrivate("groupInterval");
				const wantedId = current ? current.timeUnit + current.count : series._dataSetId;
				use = intervals.filter((interval) => {
					const id = interval.timeUnit + interval.count;
					return id === wantedId || (tail && series._dataSets[id] !== undefined);
				});
			}

			if (!tail && !onlyId) {
				// Dispose previously grouped data items (and their bullets) before
				// rebuilding the data sets, otherwise they (and their bullets) are
				// orphaned on every regroup and leak. The main data set is owned by
				// the series and must not be disposed here.
				$object.each(series._dataSets, (_id, dataSet) => {
					if (dataSet != series._mainDataItems) {
						$array.each(dataSet, (dataItem) => {
							dataItem.dispose();
						})
					}
				})

				series._dataSets = {};
				state = { dataSets: series._dataSets, signature: signature, rows: 0, sorted: 0, runs: {} };
				this._groupStates.set(series, state);
			}
			const groupState = state!;

			series._dataSets[mainDataSetId] = dataItems;

			// rows from the last grouping still there, and how many of them from the start were in date order
			const oldRows = tail ? groupState.rows - dropped : 0;
			const sortedNow = tail ? Math.max(groupState.sorted - dropped, 0) : 0;

			$array.each(use, (interval) => {
				let dataSetId = interval.timeUnit + interval.count;
				let run = groupState.runs[dataSetId];

				let groupFieldValues: { [index: string]: string } = {};
				let workingFields: { [index: string]: string } = {};

				$array.each(fields, (field) => {
					groupFieldValues[field] = series.get((field + "Grouped") as any);
					workingFields[field] = field + "Working";
				})

				let intervalDuration = $time.getDuration(interval.timeUnit);
				const fieldCount = fields.length;
				const span = this._groupSpan(interval);

				const newRun = (): IGroupRun => {
					const made: IGroupRun = { previousTime: -Infinity, sum: {}, count: {}, current: {}, starts: [] };
					$array.each(fields, (field) => {
						made.sum[field] = 0;
						made.count[field] = 0;
					})
					return made;
				};

				// Groups rows `from` to `to` into `target`, carrying on from where `run` stopped
				const groupRows = (run: IGroupRun, target: Array<DataItem<IXYSeriesDataItem>>, from: number, to: number, fastEnd: number, fastTime: number) => {
					const sum = run.sum;
					const count = run.count;
					const current = run.current;
					const starts = run.starts;
					let previousTime = run.previousTime;
					let newDataItem = run.newDataItem as DataItem<IXYSeriesDataItem>;
					let prevNewDataItem: DataItem<IXYSeriesDataItem> | undefined;

					// The group takes the data of its last merged row, copied once when the group ends
					let hasPending = false;
					let pendingContext: unknown;
					let pendingTime: number = 0;
					const flushContext = () => {
						if (hasPending) {
							const dataContext: any = $object.copy(pendingContext);
							dataContext[key as any] = pendingTime;
							newDataItem.dataContext = dataContext;
							hasPending = false;
							pendingContext = undefined;
						}
					};

					// Merged rows are worked out here and written to the group once, when it ends
					const changed: { [index: string]: boolean } = {};
					const touched: { [index: string]: boolean } = {};
					const flushValues = () => {
						if (newDataItem) {
							$array.each(fields, (field) => {
								if (changed[field]) {
									newDataItem.setRaw(field as any, current[field]);
									changed[field] = false;
								}
								if (touched[field]) {
									newDataItem.setRaw(workingFields[field] as any, current[field]);
									touched[field] = false;
								}
							});
						}
					};

					// rows from a group's start to the next group's start round to the group's date: rounded once per group
					let spanStart = Infinity;
					let spanEnd = -Infinity;

					for (let i = from; i < to; i++) {
						const dataItem = dataItems[i];
						let time = dataItem.get(key as any);
						//let roundedTime = $time.round(new Date(time), interval.timeUnit, interval.count, firstDay, utc, firstDate, timezone).getTime();
						let roundedTime: number;
						if (i < fastEnd) {
							roundedTime = fastTime;
						}
						else if (time >= spanStart && time < spanEnd) {
							roundedTime = spanStart;
						}
						else {
							roundedTime = $time.roun(time, interval.timeUnit, interval.count, root, firstTime);
							if (span > 0) {
								spanStart = roundedTime;
								spanEnd = $time.roun(roundedTime + span, interval.timeUnit, interval.count, root, firstTime);
							}
						}
						let dataContext: any;

						if (previousTime < roundedTime - intervalDuration / 24) {
							flushValues();
							flushContext();
							dataContext = $object.copy(dataItem.dataContext);

							newDataItem = new DataItem(series, dataContext, series._makeDataItem(dataContext));
							newDataItem.setRaw(key as any, roundedTime);

							target.push(newDataItem);
							starts.push(i);

							for (let f = 0; f < fieldCount; f++) {
								const field = fields[f];
								let value = dataItem.get(field as any);
								if ($type.isNumber(value)) {
									newDataItem.setRaw(field as any, value);
									newDataItem.setRaw(workingFields[field] as any, value);
									count[field] = 1;
									sum[field] = value;
								}
								else {
									sum[field] = 0;
									count[field] = 0;
								}
								current[field] = newDataItem.get(field as any);
							}

							if (groupOriginals) {
								newDataItem.set("originals", [dataItem]);
							}

							if (groupCallback && prevNewDataItem) {
								groupCallback(prevNewDataItem, interval);
							}

							prevNewDataItem = newDataItem;
						}
						else {
							let hasValue = false;
							for (let f = 0; f < fieldCount; f++) {
								const field = fields[f];
								let groupKey = groupFieldValues[field];
								let value = dataItem.get(field as any);

								if (value != null) {
									hasValue = true;

									let currentValue = current[field];

									switch (groupKey) {
										case "close":
											current[field] = value;
											changed[field] = true;
											break;

										case "sum":
											current[field] = currentValue + value;
											changed[field] = true;
											break;

										case "open":
											break;

										case "low":
											if (value < currentValue) {
												current[field] = value;
												changed[field] = true;
											}
											break;

										case "high":
											if (value > currentValue) {
												current[field] = value;
												changed[field] = true;
											}
											break;

										case "average":
											count[field]++;
											sum[field] += value;
											current[field] = sum[field] / count[field];
											changed[field] = true;
											break;

										case "extreme":
											if (Math.abs(value) > Math.abs(currentValue)) {
												current[field] = value;
												changed[field] = true;
											}
											break;
									}

									touched[field] = true;
								}
							}

							if (hasValue) {
								hasPending = true;
								pendingContext = dataItem.dataContext;
								pendingTime = roundedTime;
							}

							if (groupOriginals) {
								newDataItem.get("originals")!.push(dataItem);
							}
						}
						previousTime = roundedTime;
					}

					flushValues();
					flushContext();

					if (groupCallback && prevNewDataItem) {
						groupCallback(prevNewDataItem, interval);
					}

					run.previousTime = previousTime;
					run.newDataItem = newDataItem;
				};

				let fresh = !tail || !run || !series._dataSets[dataSetId] || onlyId !== undefined;
				// counted from the first row: made again when that changes
				if (!fresh && dropped > 0 && interval.count > 1 && (interval.timeUnit == "day" || interval.timeUnit == "week")) {
					$array.each(series._dataSets[dataSetId], (dataItem) => {
						dataItem.dispose();
					})
					fresh = true;
				}

				if (fresh) {
					const target: Array<DataItem<IXYSeriesDataItem>> = [];
					series._dataSets[dataSetId] = target;
					run = newRun();
					groupState.runs[dataSetId] = run;
					groupRows(run, target, 0, rowCount, 0, 0);
					return;
				}

				const dataSet = series._dataSets[dataSetId];
				const starts = run.starts;
				let rewindFirst = false;

				if (dropped > 0 && starts.length > 0) {
					// rows were taken off the start: groups with none of their rows left go, and the rest move up
					let g = 0;
					while (g < starts.length - 1 && starts[g + 1] <= dropped) {
						g++;
					}
					for (let i = 0; i < g; i++) {
						dataSet[i].dispose();
					}
					dataSet.splice(0, g);
					starts.splice(0, g);
					const cut = starts[0] < dropped;
					for (let i = 0; i < starts.length; i++) {
						starts[i] = Math.max(starts[i] - dropped, 0);
					}
					if (cut) {
						if (starts.length == 1 || kept < starts[1]) {
							// it is also the last group, or changes at the end reach it: made again below, with the rows after it
							rewindFirst = true;
						}
						else {
							// the first group lost rows: made again from what is left of it
							const end = starts[1];
							const first = newRun();
							const made: Array<DataItem<IXYSeriesDataItem>> = [];
							const ordered = interval.count == 1 && sortedNow >= end;
							groupRows(first, made, 0, end, ordered ? end : 0, ordered ? dataSet[0].get(key as any) : 0);
							dataSet[0].dispose();
							dataSet.splice(0, 1, ...made);
							starts.splice(0, 1, ...first.starts);
						}
					}
				}

				let startIndex = oldRows;
				let fastEnd = 0;
				let fastTime = 0;

				if (rewindFirst || kept < oldRows) {
					if (starts.length == 0) {
						// no group made yet: all of it again
						startIndex = 0;
						run.newDataItem = undefined;
						run.previousTime = -Infinity;
					}
					else {
						// rows changed at the end: the groups from the one holding the last kept row are made again
						let g = starts.length - 1;
						while (g > 0 && (rewindFirst || starts[g] > kept - 1)) {
							g--;
						}
						startIndex = starts[g];
						// rows in date order all round to their group's own date (not exact over DST for several units)
						if (interval.count == 1 && sortedNow >= kept && dataSet[g]) {
							fastEnd = kept;
							fastTime = dataSet[g].get(key as any);
						}
						for (let i = g; i < dataSet.length; i++) {
							dataSet[i].dispose();
						}
						dataSet.length = g;
						starts.length = g;
						run.newDataItem = undefined;
						run.previousTime = startIndex > 0 ? $time.roun(timeAt(startIndex - 1), interval.timeUnit, interval.count, root, firstTime) : -Infinity;
					}
				}

				groupRows(run, dataSet, startIndex, rowCount, fastEnd, fastTime);
			})

			if (onlyId) {
				// made for an interval now shown: the caller shows it
				return;
			}

			groupState.rows = rowCount;

			// how many rows from the start are in date order
			let sorted = tail ? Math.min(sortedNow, kept) : 0;
			if (sorted < 1) {
				sorted = Math.min(1, rowCount);
			}
			while (sorted > 0 && sorted < rowCount && timeAt(sorted) >= timeAt(sorted - 1)) {
				sorted++;
			}
			groupState.sorted = sorted;
			series._groupKeptRows = rowCount;
			series._groupDroppedRows = 0;

			const currentInterval = this.getPrivate("groupInterval");
			const currentId = currentInterval ? currentInterval.timeUnit + currentInterval.count : undefined;
			if (currentId && series._dataSets[currentId]) {
				series.setDataSet(currentId);
			}
			else if (series._dataSetId && series._dataSets[series._dataSetId]) {
				series.setDataSet(series._dataSetId);
			}
			else {
				// The previously active grouped interval may no longer exist in the
				// rebuilt data sets (e.g. groupIntervals changed, or data shrank);
				// fall back to the main set so _dataItems never points at disposed items.
				series.setDataSet(mainDataSetId);
			}
			this.markDirtySize();
			// solves problem if new series was added
			if (this._seriesAdded) {
				this._root.events.once("frameended", () => {
					this.markDirtySize();
				})
			}
		}
		else {
			// not grouped here: nothing kept to carry on from
			this._groupStates.delete(series);
		}
	}

	public _clearDirty() {
		super._clearDirty();
		this._groupingCalculated = false;
		this._dataGrouped = false;
		this._intervalsRepicked = false;
	}

	// the interval to show was picked again this frame because `groupIntervals` changed
	protected _intervalsRepicked: boolean = false;

	// Added twice on a date axis: charts, such as a Gantt, are laid out for it
	protected _needsExtra(_defined: number | undefined): boolean {
		return true;
	}

	// intervals to group into: only `groupInterval` if it is set
	protected _getGroupIntervals(): Array<ITimeInterval> | undefined {
		const groupInterval = this.get("groupInterval");
		return groupInterval ? [groupInterval] : this.get("groupIntervals");
	}

	/**
	 * Returns the interval the axis would group data into to show a time span
	 * of `duration`.
	 *
	 * @since 5.2.1
	 * @param   duration  Time span in milliseconds
	 * @return            Group interval
	 */
	public getGroupInterval(duration: number): ITimeInterval {
		let baseInterval = this.baseMainInterval();
		let groupInterval = $time.chooseInterval(0, duration, this.get("groupCount", Infinity), this._getGroupIntervals()!);
		if ($time.getIntervalDuration(groupInterval) < $time.getIntervalDuration(baseInterval)) {
			groupInterval = { ...baseInterval };
		}
		return groupInterval;
	}

	/**
	 * Returns the axis's maximum with data at `interval`, the `baseInterval`
	 * or a group interval. Known only once the axis has shown data at it.
	 *
	 * @since 5.2.1
	 * @param   interval  Interval
	 * @return            Max
	 */
	public getIntervalMax(interval: ITimeInterval): number {
		return this._intervalMax[interval.timeUnit + interval.count];
	}

	/**
	 * Returns the axis's minimum with data at `interval`, the `baseInterval`
	 * or a group interval. Known only once the axis has shown data at it.
	 *
	 * @since 5.2.1
	 * @param   interval  Interval
	 * @return            Min
	 */
	public getIntervalMin(interval: ITimeInterval): number {
		return this._intervalMin[interval.timeUnit + interval.count];
	}

	protected _handleRangeChange() {
		super._handleRangeChange();

		let selectionMin = Math.round(this.getPrivate("selectionMin")! as number);
		let selectionMax = Math.round(this.getPrivate("selectionMax")! as number);

		if ($type.isNumber(selectionMin) && $type.isNumber(selectionMax)) {

			if (this.get("endLocation") == 0) {
				selectionMax += 1;
			}

			if (this.get("groupData") && !this._groupingCalculated) {
				this._groupingCalculated = true;

				let groupInterval = this.get("groupInterval");
				let current = this.getPrivate("groupInterval");

				let modifiedDifference = (selectionMax - selectionMin) + (this.get("startLocation", 0) + (1 - this.get("endLocation", 1)) * this._baseDuration);

				if (current) {
					let duration = $time.getIntervalDuration(current);
					modifiedDifference = Math.ceil(modifiedDifference / duration) * duration;
				}

				if (!groupInterval) {
					groupInterval = this.getGroupInterval(modifiedDifference);
				}

				if (groupInterval && (!current || (current.timeUnit !== groupInterval.timeUnit || current.count !== groupInterval.count) || this._seriesDataGrouped)) {
					this._seriesDataGrouped = false;
					this.setPrivateRaw("groupInterval", groupInterval);
					this._setBaseInterval(groupInterval)

					let newId = groupInterval.timeUnit + groupInterval.count;
					$array.each(this.series, (series) => {
						if (series.get("baseAxis") === this) {
							series.setDataSet(newId);
						}
					})

					this.markDirtyExtremes();

					this._root.events.once("frameended", () => {
						this._root.events.once("frameended", () => {
							const type = "groupintervalchanged";
							if (this.events.isEnabled(type)) {
								this.events.dispatch(type, { type: type, target: this });
							}
						})
					})
				}
			}

			$array.each(this.series, (series) => {
				if (series.get("baseAxis") === this) {
					let fieldName = <any>(this.getPrivate("name")! + this.get("renderer").getPrivate("letter")!);

					const start = $array.getFirstSortedIndex(series.dataItems, (dataItem) => {
						return $order.compare(dataItem.get(fieldName), selectionMin);
					});

					let startIndex = start.index;

					if (startIndex > 0) {
						startIndex -= 1;
					}

					selectionMax += this._baseDuration * (1 - this.get("endLocation", 1));

					const end = $array.getSortedIndex(series.dataItems, (dataItem) => {
						return $order.compare(dataItem.get(fieldName), selectionMax);
					});

					let endIndex = end.index;
					let endIndex2 = endIndex;

					if (endIndex2 > 1) {
						endIndex2--;
					}

					const firstDataItem = series.dataItems[startIndex];
					const lastDataItem = series.dataItems[endIndex2];

					let lastDate: number | undefined;
					let firstDate: number | undefined;
					if (firstDataItem) {
						firstDate = firstDataItem.get(fieldName);
					}

					if (lastDataItem) {
						lastDate = lastDataItem.get(fieldName);
					}

					let outOfSelection = false;
					if (lastDate != null && firstDate != null) {
						if (lastDate < selectionMin || firstDate > selectionMax) {
							outOfSelection = true;
						}
					}

					series.setPrivate("outOfSelection", outOfSelection);
					series.setPrivate("startIndex", startIndex);
					let adjustedStartIndex = series._adjustStartIndex(startIndex);
					if (series.getPrivate("adjustedStartIndex") !== adjustedStartIndex) {
						series.setPrivate("adjustedStartIndex", adjustedStartIndex);
						this.root.events.once("frameended", () => {
							series._markDirtyPrivateKey("adjustedStartIndex");
						})
					}
					series.setPrivate("endIndex", endIndex);
					series.setPrivate("adjustedEndIndex", series._adjustEndIndex(endIndex));

				}
			})
		}
	}

	protected _adjustMinMax(min: number, max: number, gridCount: number, _strictMode?: boolean): IMinMaxStep {
		return { min: min, max: max, step: (max - min) / gridCount };
	}

	/**
	 * @ignore
	 */
	public intervalDuration(): number {
		return this._intervalDuration;
	}

	protected _saveMinMax(min: number, max: number) {
		let groupInterval = this.getPrivate("groupInterval");

		if (!groupInterval) {
			groupInterval = this.baseMainInterval();
		}

		let id = groupInterval.timeUnit + groupInterval.count;
		this._intervalMin[id] = min;
		this._intervalMax[id] = max;
	}

	protected _getM(timeUnit: TimeUnit) {
		if (timeUnit == "day" || timeUnit == "month" || timeUnit == "year") {
			return 1.05;
		}
		return 1.01;
	}

	/**
	 * A step of a grid of several hours adds elapsed time, so across a DST
	 * change it lands off the chart's clock (07:00 in a 6-hour grid). This moves
	 * it to the next line of the interval on the clock. A line the clocks skip
	 * (03:00 when they jump from 03:00 to 04:00) is drawn at the jump, with the
	 * time the clocks show there; a repeated one is drawn once.
	 */
	protected _keepOnClock(value: number, endValue: number, interval: ITimeInterval): number {
		const root = this._root;
		const count = interval.count;
		if (interval.timeUnit != "hour" || count < 2 || root.utc) {
			return endValue;
		}

		const timezone = root.timezone;
		const wall = (time: number) => {
			const offset = timezone ? timezone.offsetUTC(new Date(time)) : new Date(time).getTimezoneOffset();
			return time - Math.round(offset * 60000);
		};

		const step = count * 3600000;
		const sinceMidnight = (time: number) => (time % 86400000 + 86400000) % 86400000;
		const start = wall(value);

		// No clock change in between, and on the interval
		if (wall(endValue) - start == endValue - value && sinceMidnight(wall(endValue)) % step == 0) {
			return endValue;
		}

		// The interval's next time on the clock, and the first moment that shows it or a later time
		const target = start - sinceMidnight(start) % step + step;
		let low = value;
		let high = value + step + 3 * 3600000;
		if (wall(high) < target) {
			return endValue;
		}
		while (high - low > 60000) {
			const middle = low + Math.floor((high - low) / 2);
			if (wall(middle) >= target) {
				high = middle;
			}
			else {
				low = middle;
			}
		}
		// The moment found is on a whole minute, the only one in (low, high]
		const next = Math.floor(high / 60000) * 60000;
		return next > low && next > value ? next : endValue;
	}

	protected _getMinorInterval(interval: ITimeInterval): ITimeInterval | undefined {
		let minorGridInterval: ITimeInterval | undefined;
		let count = interval.count;
		let timeUnit = interval.timeUnit;
		if (count > 1) {
			if (count == 10) {
				count = 5;
			}
			else if (count == 15) {
				count = 5;
			}
			else if (count == 12) {
				count = 2;
			}
			else if (count == 6) {
				count = 1;
			}
			else if (count == 30) {
				count = 10;
			}
			else if (count < 10) {
				count = 1;
			}
			minorGridInterval = { timeUnit: timeUnit, count: count };
		}
		if (timeUnit == "week") {
			if (this.getPrivate("baseInterval")?.timeUnit != "week") {
				minorGridInterval = { timeUnit: "day", count: 1 };
			}
			else {
				minorGridInterval = { timeUnit: "week", count: 1 };
			}
		}

		if (timeUnit == "year" && count == 1 && this.getPrivate("selectionMax", 0) - this.getPrivate("selectionMin", 0) < 4 * 366 * 24 * 60 * 60 * 1000) {
			minorGridInterval = { timeUnit: "month", count: 1 };
		}
		return minorGridInterval;
	}

	/**
	 * The grid interval for `duration` milliseconds in view.
	 *
	 * @ignore
	 */
	public _chooseGridInterval(duration: number, gridCount: number, intervals: Array<ITimeInterval>): ITimeInterval {
		if (!this.get("renderer").get("autoLabels")) {
			return $time.chooseInterval(0, duration, gridCount, intervals);
		}
		// `autoLabels`: as `chooseInterval`, each interval judged by the size of its own labels
		const last = intervals.length - 1;
		for (let i = 0; i < last; i++) {
			const interval = intervals[i];
			const intervalDuration = $time.getIntervalDuration(interval);
			if (duration < intervalDuration && i > 0) {
				return { ...intervals[i - 1] };
			}
			if (Math.ceil(duration / intervalDuration) <= this._intervalGridCount(interval, gridCount)) {
				return { ...interval };
			}
		}
		return { ...intervals[last] };
	}

	/**
	 * How many grid steps of `interval` fit the axis with `autoLabels`: by the
	 * size its labels were drawn at or, never drawn, the drawn labels' size
	 * scaled by how long its text is against theirs.
	 *
	 * @ignore
	 */
	public _intervalGridCount(interval: ITimeInterval, gridCount: number): number {
		const renderer = this.get("renderer");
		if (!renderer.get("autoLabels")) {
			return gridCount;
		}
		const extents = renderer._intervalExtents;
		let extent = extents[interval.timeUnit + interval.count];
		if (!(extent > 0)) {
			// not the interval chosen now: undrawn too, it would give no size, and the choice would flip forever
			const drawnInterval = renderer._drawnInterval;
			const drawn = drawnInterval ? extents[drawnInterval.timeUnit + drawnInterval.count] : 0;
			if (drawnInterval && drawn > 0) {
				extent = drawn * this._sampleLength(interval) / Math.max(this._sampleLength(drawnInterval), 1);
			}
		}
		return extent > 0 ? renderer._gridCountAt(extent) : gridCount;
	}

	// The length of a label's text for `interval`, on a date with two-digit numbers
	protected _sampleLength(interval: ITimeInterval): number {
		const formats: any = this.get("dateFormats");
		const format = formats ? formats[interval.timeUnit] : undefined;
		return format ? this._root.dateFormatter.format(new Date(2026, 11, 28, 22, 58, 58, 888), format).length : 0;
	}

	protected _prepareAxisItems() {
		const min = this.getPrivate("min");
		const max = this.getPrivate("max");

		if ($type.isNumber(min) && $type.isNumber(max)) {
			const root = this._root;
			const selectionMin = Math.round(this.getPrivate("selectionMin")! as number);
			const selectionMax = Math.round(this.getPrivate("selectionMax")! as number);
			const renderer = this.get("renderer");
			const baseInterval = this.getPrivate("baseInterval");

			let value = selectionMin;
			let i = 0;

			const intervals = this.get("gridIntervals")!;
			let gridInterval = this._chooseGridInterval(selectionMax - selectionMin, renderer.gridCount(), intervals);

			if ($time.getIntervalDuration(gridInterval) < this._baseDuration) {
				gridInterval = { ...baseInterval };
			}

			const intervalDuration = $time.getIntervalDuration(gridInterval);
			this._intervalDuration = intervalDuration;

			const nextGridUnit = $time.getNextUnit(gridInterval.timeUnit);
			const utc = root.utc;
			const timezone = root.timezone;

			//value = $time.round(new Date(selectionMin - intervalDuration), gridInterval.timeUnit, gridInterval.count, firstDay, utc, new Date(min), timezone).getTime();
			value = $time.roun(selectionMin - intervalDuration, gridInterval.timeUnit, gridInterval.count, root, min);
			let previousValue = value - intervalDuration;
			let format: string | Intl.DateTimeFormatOptions;
			const formats = this.get("dateFormats")!;

			this.setPrivateRaw("gridInterval", gridInterval);

			const minorLabelsEnabled = renderer.get("minorLabelsEnabled");
			const minorGridEnabled = renderer.get("minorGridEnabled", minorLabelsEnabled);

			let minorGridInterval: ITimeInterval | undefined;
			let minorDuration = 0;

			if (minorGridEnabled) {
				minorGridInterval = this._getMinorInterval(gridInterval);
				minorDuration = $time.getIntervalDuration(minorGridInterval);
			}

			let m = 0;

			while (value < selectionMax + intervalDuration) {
				let dataItem: DataItem<this["_dataItemSettings"]>;
				if (this.dataItems.length < i + 1) {
					dataItem = new DataItem(this, undefined, {});
					this._dataItems.push(dataItem);
					this.processDataItem(dataItem);
				}
				else {
					dataItem = this.dataItems[i];
				}

				this._createAssets(dataItem, []);

				this._toggleDataItem(dataItem, true);

				dataItem.setRaw("value", value);
				dataItem.setRaw("labelEndValue", undefined);

				let endValue = value + $time.getDuration(gridInterval.timeUnit, gridInterval.count * this._getM(gridInterval.timeUnit));
				//endValue = $time.round(new Date(endValue), gridInterval.timeUnit, 1, firstDay, utc, undefined, timezone).getTime();
				endValue = $time.roun(endValue, gridInterval.timeUnit, 1, root);
				endValue = this._keepOnClock(value, endValue, gridInterval);

				dataItem.setRaw("endValue", endValue);

				let date = new Date(value);

				format = formats[gridInterval.timeUnit];
				if (nextGridUnit && this.get("markUnitChange") && $type.isNumber(previousValue)) {
					if (gridInterval.timeUnit != "year") {
						if ($time.checkChange(value, previousValue, nextGridUnit, utc, timezone)) {
							format = this.get("periodChangeDateFormats")![gridInterval.timeUnit];
						}
					}
				}

				const label = dataItem.get("label");
				if (label) {
					label.set("text", root.dateFormatter.format(date, format!));
				}

				let count = gridInterval.count;
				// so that labels of week would always be at the beginning of the grid
				if (gridInterval.timeUnit == "week") {
					label?.set("location", this.get("weekLabelLocation", 0));
				}
				else {
					label?.set("location", renderer.labels.template.get("location"));
				}

				if (minorGridEnabled) {
					count = 1;
					let timeUnit = gridInterval.timeUnit;
					if (timeUnit == "week" && this.get("skipFirstMinor")) {
						timeUnit = "day";
					}

					let labelEndValue = value + $time.getDuration(timeUnit, this._getM(timeUnit));
					//labelEndValue = $time.round(new Date(labelEndValue), timeUnit, 1, firstDay, utc, undefined, timezone).getTime();
					labelEndValue = $time.roun(labelEndValue, timeUnit, 1, root);
					dataItem.setRaw("labelEndValue", labelEndValue);
				}

				this._prepareDataItem(dataItem, count);

				previousValue = value;
				value = endValue;

				// min grid
				if (minorGridInterval) {
					const minorTimeUnit = minorGridInterval.timeUnit;
					const minorCount = minorGridInterval.count;
					const mmm = this._getM(minorTimeUnit);

					if (!this.get("skipFirstMinor")) {
						previousValue -= minorDuration * mmm;
					}


					//let minorValue = $time.round(new Date(previousValue + minorDuration * this._getM(minorGridInterval.timeUnit)), minorGridInterval.timeUnit, minorGridInterval.count, firstDay, utc, new Date(previousValue), timezone).getTime();
					let minorValue = $time.roun(previousValue + minorDuration * mmm, minorTimeUnit, minorCount, root, previousValue);

					let previousMinorValue: number | undefined;
					let minorFormats = this.get("minorDateFormats", this.get("dateFormats"))!;

					while (minorValue < value - 0.01 * minorDuration) {
						let minorDataItem: DataItem<this["_dataItemSettings"]>;
						if (this.minorDataItems.length < m + 1) {
							minorDataItem = new DataItem(this, undefined, {});
							this.minorDataItems.push(minorDataItem);
							this.processDataItem(minorDataItem);
						}
						else {
							minorDataItem = this.minorDataItems[m];
						}

						this._createAssets(minorDataItem, ["minor"], true);

						this._toggleDataItem(minorDataItem, true);

						minorDataItem.setRaw("value", minorValue);

						let minorEndValue = minorValue + $time.getDuration(minorTimeUnit, minorCount * mmm);
						//minorEndValue = $time.round(new Date(minorEndValue), minorGridInterval.timeUnit, 1, firstDay, utc, undefined, timezone).getTime();
						minorEndValue = $time.roun(minorEndValue, minorTimeUnit, 1, root);
						minorEndValue = this._keepOnClock(minorValue, minorEndValue, minorGridInterval);

						minorDataItem.setRaw("endValue", minorEndValue);

						let date = new Date(minorValue);

						format = minorFormats[minorTimeUnit];

						const minorLabel = minorDataItem.get("label");

						if (minorLabel && minorLabelsEnabled) {
							minorLabel.set("text", root.dateFormatter.format(date, format!));
						}

						this._prepareDataItem(minorDataItem, 1);

						// Hide the minor label after `_prepareDataItem`: it calls
						// `toggleVisibility`, which would otherwise re-show the label.
						if (minorLabel && !minorLabelsEnabled) {
							minorLabel.setPrivate("visible", false);
						}

						if (minorValue == previousMinorValue) {
							break;
						}

						if (!minorDataItem.get("isRange")) {
							const fillRule = this.get("fillRule");
							if (fillRule) {
								fillRule(minorDataItem)
							}
						}

						previousMinorValue = minorValue;
						minorValue = minorEndValue;
						m++;
					}
				}

				if (value == previousValue) {
					break;
				}

				i++;
			}

			for (let j = i; j < this.dataItems.length; j++) {
				this._toggleDataItem(this.dataItems[j], false);
			}

			for (let j = m; j < this.minorDataItems.length; j++) {
				this._toggleDataItem(this.minorDataItems[j], false);
			}

			$array.each(this.series, (series) => {
				if (series.inited) {
					series._markDirtyAxes();
				}
			})
		}

		this._updateGhost();
	}

	protected _updateFinals(start: number, end: number) {
		this.setPrivateRaw("selectionMinFinal", this.positionToValue(start));
		this.setPrivateRaw("selectionMaxFinal", this.positionToValue(end));
	}

	protected _getDelta() {
		this._deltaMinMax = this._baseDuration / 2;
	}

	protected _fixMin(min: number) {
		const baseInterval = this.getPrivate("baseInterval");
		const timeUnit = baseInterval.timeUnit;
		//let startTime = $time.round(new Date(min), timeUnit, baseInterval.count, firstDay, utc, undefined, timezone).getTime();
		let startTime = $time.roun(min, timeUnit, baseInterval.count, this._root);

		let endTime = startTime + $time.getDuration(timeUnit, baseInterval.count * this._getM(timeUnit))
		//endTime = $time.round(new Date(endTime), timeUnit, 1, firstDay, utc, undefined, timezone).getTime();
		endTime = $time.roun(endTime, timeUnit, 1, this._root);
		return startTime + (endTime - startTime) * this.get("startLocation", 0);
	}

	protected _fixMax(max: number) {
		const baseInterval = this.getPrivate("baseInterval");
		const timeUnit = baseInterval.timeUnit;
		//let startTime = $time.round(new Date(max), timeUnit, baseInterval.count, firstDay, utc, undefined, timezone).getTime();
		let startTime = $time.roun(max, timeUnit, baseInterval.count, this._root);
		let endTime = startTime + $time.getDuration(timeUnit, baseInterval.count * this._getM(timeUnit))
		//endTime = $time.round(new Date(endTime), timeUnit, 1, firstDay, utc, undefined, timezone).getTime();
		endTime = $time.roun(endTime, timeUnit, 1, this._root);

		return startTime + (endTime - startTime) * this.get("endLocation", 1);
	}

	protected _updateDates(_date: number, _series: XYSeries) {

	}

	public _handleSeriesRemoved() {
		if (!this._settings.baseInterval) {
			// a longer interval may fit without it, even with the same smallest gap
			this._autoGap = NaN;
			this._detectBaseInterval();
		}
		this.setPrivate("baseInterval", this.baseMainInterval());
		this.setPrivate("min", undefined);
		this.setPrivate("minFinal", undefined);
	}

	/**
	 * Returns the duration of the current base interval in milliseconds: the
	 * group interval while data is grouped, `baseInterval` otherwise.
	 *
	 * @return Duration
	 */
	public baseDuration(): number {
		return this._baseDuration;
		//return $time.getIntervalDuration(this.getPrivate("baseInterval"));
	}

	/**
	 * Returns the interval of the data, whatever the grouping: the
	 * `baseInterval` setting or, if it is not set, the one worked out from the
	 * data.
	 *
	 * @since 5.24.0
	 * @return Interval
	 */
	public baseMainInterval(): ITimeInterval {
		return this.get("baseInterval", this._autoInterval) as ITimeInterval;
	}

	/**
	 * Returns the duration of the `baseInterval` setting in milliseconds,
	 * whatever the grouping.
	 *
	 * @return Duration
	 */
	public baseMainDuration(): number {
		return $time.getIntervalDuration(this.baseMainInterval());
	}

	/**
	 * @ignore
	 */
	public processSeriesDataItem(dataItem: DataItem<IXYSeriesDataItem>, fields: Array<string>) {
		const baseInterval = this.getPrivate("baseInterval");

		if (!dataItem.open) {
			dataItem.open = {};
		}
		if (!dataItem.close) {
			dataItem.close = {};
		}

		const timeUnit = baseInterval.timeUnit;
		const count = baseInterval.count;
		const root = this._root;
		// a period that always lasts the same ends one length on, with no rounding
		const fixed = count * (this._getM(timeUnit) - 1) < 1 && (timeUnit == "second" || timeUnit == "minute" || ((timeUnit == "hour" || timeUnit == "day" || timeUnit == "week") && root.utc && !root.timezone));

		for (let f = 0, len = fields.length; f < len; f++) {
			const field = fields[f];
			let value = dataItem.get(field as any);
			if ($type.isNumber(value)) {
				let startTime = dataItem.open![field];
				let endTime = dataItem.close![field];
				// this is done to save cpu, as rounding is quite expensive, especially with timezone set.
				// if value is between prev start and end, it means it didn't change, all is fine.
				if (value >= startTime && value < endTime) {

				}
				else {
					//startTime = $time.round(new Date(value), timeUnit, count, firstDay, utc, undefined, timezone).getTime();
					startTime = $time.roun(value, timeUnit, count, root);
					if (fixed) {
						endTime = startTime + $time.getDuration(timeUnit, count);
					}
					else {
						endTime = startTime + $time.getDuration(timeUnit, count * this._getM(timeUnit));
						//endTime = $time.round(new Date(endTime), timeUnit, 1, firstDay, utc, undefined, timezone).getTime();
						endTime = $time.roun(endTime, timeUnit, 1, root);
					}

					dataItem.open![field] = startTime;
					dataItem.close![field] = endTime;
				}

				this._updateDates(startTime, dataItem.component as XYSeries);
			}
		}
	}

	protected _handleSizeDirty() {
		// void 
	}

	/**
	 * @ignore
	 */
	public getDataItemPositionX(dataItem: DataItem<IXYSeriesDataItem>, field: string, cellLocation: number, axisLocation: number, exactLocation?: boolean): number {

		let openValue;
		let closeValue;
		let value;

		if (exactLocation) {
			value = dataItem.get(field as any);
		}
		else {
			if (dataItem.open && dataItem.close) {
				openValue = dataItem.open[field];
				closeValue = dataItem.close[field];
			}
			else {
				openValue = dataItem.get(field as any)
				closeValue = openValue;
			}

			value = openValue + (closeValue - openValue) * cellLocation;
			value = this._baseValue + (value - this._baseValue) * axisLocation;
		}

		return this.valueToPosition(value);
	}

	/**
	 * @ignore
	 */
	public getDataItemCoordinateX(dataItem: DataItem<IXYSeriesDataItem>, field: string, cellLocation: number, axisLocation: number): number {
		return this._settings.renderer.positionToCoordinate(this.getDataItemPositionX(dataItem, field, cellLocation, axisLocation));
	}

	/**
	 * @ignore
	 */
	public getDataItemPositionY(dataItem: DataItem<IXYSeriesDataItem>, field: string, cellLocation: number, axisLocation: number, exactLocation?: boolean): number {
		let openValue;
		let closeValue;
		let value;
		if (exactLocation) {
			value = dataItem.get(field as any);
		}
		else {
			if (dataItem.open && dataItem.close) {
				openValue = dataItem.open[field];
				closeValue = dataItem.close[field];
			}
			else {
				openValue = dataItem.get(field as any)
				closeValue = openValue;
			}

			value = openValue + (closeValue - openValue) * cellLocation;
			value = this._baseValue + (value - this._baseValue) * axisLocation;
		}
		return this.valueToPosition(value);
	}

	/**
	 * @ignore
	 */
	public getDataItemCoordinateY(dataItem: DataItem<IXYSeriesDataItem>, field: string, cellLocation: number, axisLocation: number): number {
		return this._settings.renderer.positionToCoordinate(this.getDataItemPositionY(dataItem, field, cellLocation, axisLocation));
	}

	/**
	 * @ignore
	 */
	public roundAxisPosition(position: number, location: number): number {
		let value = this.positionToValue(position);
		value = value - (location - 0.5) * this._baseDuration;

		let baseInterval = this.getPrivate("baseInterval");
		if (!$type.isNaN(value)) {
			const firstDay = this._root.locale.firstDayOfWeek;
			const timeUnit = baseInterval.timeUnit;
			const utc = this._root.utc;
			const timezone = this._root.timezone;
			const count = baseInterval.count;

			//value = $time.round(new Date(value), timeUnit, count, firstDay, utc, new Date(this.getPrivate("min", 0)), timezone).getTime();
			value = $time.roun(value, timeUnit, count, this._root, this.getPrivate("min", 0));

			let duration = $time.getDateIntervalDuration(baseInterval, new Date(value), firstDay, utc, timezone);
			if (timezone) {
				//value = $time.round(new Date(value + this.baseDuration() * 0.05), timeUnit, count, firstDay, utc, new Date(this.getPrivate("min", 0)), timezone).getTime();
				value = $time.roun(value + this._baseDuration * 0.05, timeUnit, count, this._root, this.getPrivate("min", 0));
				duration = $time.getDateIntervalDuration(baseInterval, new Date(value + duration * location), firstDay, utc, timezone);
			}

			return this.valueToPosition(value + duration * location);
		}
		return NaN;
	}

	/**
	 * Returns the text the axis tooltip shows at a position. Unless
	 * `adjustPosition` is `false`, the date is shifted by
	 * `tooltipIntervalOffset`.
	 *
	 * @param  position        Position on the axis (`0` to `1`)
	 * @param  adjustPosition  `false` to skip the shift
	 * @return                 Tooltip text
	 */
	public _summaryText(value: any, interval?: ITimeInterval): string {
		if ($type.isNumber(value)) {
			const baseInterval = interval || this.baseMainInterval();
			const format = baseInterval ? this.get("tooltipDateFormats")![baseInterval.timeUnit] : undefined;
			return this._root.dateFormatter.format(new Date(value), this.get("tooltipDateFormat", format));
		}
		return super._summaryText(value);
	}

	public getTooltipText(position: number, adjustPosition?: boolean): string | undefined {
		//@todo number formatter + tag
		if (this.getPrivate("min") != null) {
			let format = this.get("tooltipDateFormats")![this.getPrivate("baseInterval").timeUnit];
			let value = this.positionToValue(position);
			if ($type.isNumber(value)) {
				let date = new Date(value);

				let baseInterval = this.getPrivate("baseInterval");
				let duration = $time.getDateIntervalDuration(baseInterval, date, this._root.locale.firstDayOfWeek, this._root.utc, this._root.timezone);

				if (adjustPosition !== false) {
					date = new Date(value + this.get("tooltipIntervalOffset", -this.get("tooltipLocation", 0.5)) * duration)
				}

				return this._root.dateFormatter.format(date, this.get("tooltipDateFormat", format));
			}

		}
		return "";
	}

	/**
	 * Returns the series data item at a position on the axis: the one whose
	 * period contains it, or, with `snap` or the series' `snapTooltip`, the
	 * nearest one.
	 *
	 * @param   series    Series
	 * @param   position  Position on the axis (`0` to `1`)
	 * @param   location  Location within the period (`0` to `1`); `0.5` if not set
	 * @param   snap      Return the nearest data item even if no period contains the position
	 * @return            Data item
	 */
	public getSeriesItem(series: XYSeries, position: number, location?: number, snap?: boolean): DataItem<IXYSeriesDataItem> | undefined {
		let fieldName = <any>(this.getPrivate("name")! + this.get("renderer").getPrivate("letter")!);
		let value = this.positionToValue(position);

		if (location == null) {
			location = 0.5;
		}

		value = value - (location - 0.5) * this._baseDuration;

		const result = $array.getSortedIndex(series.dataItems, (dataItem) => {
			let diValue = 0;
			if (dataItem.open) {
				diValue = dataItem.open[fieldName];
			}

			return $order.compare(diValue, value);
		});

		// the last item that starts at `value` or before it
		const index = result.found ? result.index : result.index - 1;

		if (snap || series.get("snapTooltip")) {
			let first = series.dataItems[index];
			let second = series.dataItems[index + 1];

			if (first && second) {
				if (first.open && second.close) {
					let open = first.open[fieldName];
					let close = second.close[fieldName];

					if (Math.abs(value - open) > Math.abs(value - close)) {
						return second;
					}
				}
			}

			if (first) {
				return first;
			}

			if (second) {
				return second;
			}
		}
		else {
			const dataItem = series.dataItems[index];

			if (dataItem) {
				if (dataItem.open && dataItem.close) {
					let open = dataItem.open[fieldName];
					let close = dataItem.close[fieldName];

					if (value >= open && value <= close) {
						return dataItem;
					}
				}
			}
		}
	}

	/**
	 * @ignore
	 */
	public shouldGap(dataItem: DataItem<IXYSeriesDataItem>, nextItem: DataItem<IXYSeriesDataItem>, autoGapCount: number, fieldName: string): boolean {
		const value1 = dataItem.get(fieldName as any);
		const value2 = nextItem.get(fieldName as any);

		if (value2 - value1 > this._baseDuration * autoGapCount) {
			return true;
		}
		return false;
	}

	/**
	 * Zooms the axis to the range between two dates.
	 *
	 * @param  start     Start Date
	 * @param  end       End Date
	 * @param  duration  Animation duration in milliseconds
	 */
	public zoomToDates(start: Date, end: Date, duration?: number) {
		this.zoomToValues(start.getTime(), end.getTime(), duration);
	}

	/**
	 * Zooms the axis to the range between two timestamps, in milliseconds.
	 *
	 * @param  start     Start value
	 * @param  end       End value
	 * @param  duration  Animation duration in milliseconds
	 */
	public zoomToValues(start: number, end: number, duration?: number) {
		const min = this.getPrivate("minFinal", this.getPrivate("min", 0));
		const max = this.getPrivate("maxFinal", this.getPrivate("max", 0));

		if (this.getPrivate("min") != null && this.getPrivate("max") != null) {
			if (this.get("groupData")) {
				const futureGroupInterval = this.getGroupInterval(end - start);
				const baseInterval = this.baseMainInterval();

				let baseMin = this.getIntervalMin(baseInterval);
				let baseMax = this.getIntervalMax(baseInterval) - 1;
				baseMax = $time.roun(baseMax, futureGroupInterval.timeUnit, futureGroupInterval.count, this.root);
				baseMax += this._getM(futureGroupInterval.timeUnit) * $time.getIntervalDuration(futureGroupInterval);
				baseMax = $time.roun(baseMax, futureGroupInterval.timeUnit, futureGroupInterval.count, this.root);

				let futureMin = $time.roun(baseMin, futureGroupInterval.timeUnit, futureGroupInterval.count, this.root);
				let futureMax = $time.roun(baseMax, futureGroupInterval.timeUnit, futureGroupInterval.count, this.root);

				let s = (start - futureMin) / (futureMax - futureMin);
				let e = (end - futureMin) / (futureMax - futureMin);

				this.zoom(s, e, duration);
			}
			else {
				this.zoom((start - min) / (max - min), (end - min) / (max - min), duration);
			}
		}
	}


	/**
	 * Returns the date at a position on the axis (`0` to `1`, regardless of
	 * zoom).
	 *
	 * @param   position  Position
	 * @return            Date
	 */
	public positionToDate(position: number): Date {
		return new Date(this.positionToValue(position));
	}

	/**
	 * Returns the position of a date on the axis (`0` to `1`, regardless of
	 * zoom).
	 *
	 * @param   date  Date
	 * @return        Position
	 */
	public dateToPosition(date: Date): number {
		return this.valueToPosition(date.getTime());
	}

	/**
	 * Returns the distance between two grid lines as a share of the visible
	 * part of the axis.
	 *
	 * @since 5.2.30
	 * @return Distance (`0` to `1`)
	 */
	public getCellWidthPosition(): number {
		let max = this.getPrivate("selectionMax", this.getPrivate("max"));
		let min = this.getPrivate("selectionMin", this.getPrivate("min"));

		if ($type.isNumber(max) && $type.isNumber(min)) {
			return this._intervalDuration / (max - min);
		}
		return 0.05;
	}

	public nextPosition(count?: number) {
		if (count == null) {
			count = 1;
		}

		let dtime = this.get("tooltipLocation", 0.5) * this._baseDuration;
		if (this.get("renderer").getPrivate("letter") == "Y") {
			count *= -1;
		}

		let tooltipValue = this.positionToValue(this.getPrivate("tooltipPosition", 0));

		const baseInterval = this.getPrivate("baseInterval");
		let time = this._nextTime(tooltipValue, count, baseInterval);

		let selectionMin = this.getPrivate("selectionMin", 0);
		let selectionMax = this.getPrivate("selectionMax", 0);

		let min = $time.roun(selectionMin, baseInterval.timeUnit, baseInterval.count, this._root);
		let max = $time.roun(selectionMax, baseInterval.timeUnit, baseInterval.count, this._root);

		time += dtime;
		time = $math.fitToRange(time, min + dtime, max - dtime);

		return this.toGlobalPosition(this.valueToPosition(time));
	}

	protected _nextTime(time: number, count: number, baseInterval: ITimeInterval) {
		return $time.roun(time + count * this._baseDuration, baseInterval.timeUnit, baseInterval.count, this._root);
	}
}
