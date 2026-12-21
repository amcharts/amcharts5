import { StockControl, IStockControlSettings, IStockControlPrivate, IStockControlEvents } from "./StockControl";
import { Dropdown } from "./Dropdown";
import { StockIcons } from "./StockIcons";
import { DatePicker, IDatePickerLocale, datePickerCSS } from "./DatePicker";

import * as $utils from "../../../core/util/Utils";
import * as $time from "../../../core/util/Time";
import { utcTime } from "../../../core/util/Timezone";
import * as $type from "../../../core/util/Type";

export interface IDateRangeSelectorSettings extends IStockControlSettings {

	/**
	 * Date format of the input fields and the button label, such as
	 * `"yyyy-MM-dd"`. Uses the format of the root's date formatter if not set.
	 */
	dateFormat?: string;

	/**
	 * Loads the default CSS of the date pickers. Without it, they need CSS of
	 * your own.
	 *
	 * @default true
	 * @since 5.2.4
	 */
	useDefaultCSS?: boolean;

	/**
	 * Earliest date that can be picked: a `Date`, `"auto"` for the first date
	 * of the data, or `null` for no limit.
	 *
	 * @default "auto"
	 * @since 5.3.7
	 */
	minDate?: Date | "auto" | null;

	/**
	 * Latest date that can be picked: a `Date`, `"auto"` for the last date of
	 * the data, or `null` for no limit.
	 *
	 * @default "auto"
	 * @since 5.3.7
	 */
	maxDate?: Date | "auto" | null;

	/**
	 * Days of the week that can't be picked: `0` is Sunday, `1` Monday, and so
	 * on.
	 *
	 * @default []
	 * @since 5.11.1
	 */
	disableWeekDays?: number[];

	/**
	 * Lets the user type dates into the fields. When `false`, a day can only
	 * be picked in the calendar.
	 *
	 * @default true
	 * @since 5.12.3
	 */
	allowInput?: boolean;

}

export interface IDateRangeSelectorPrivate extends IStockControlPrivate {
	dropdown: Dropdown;

	fromField: HTMLInputElement;
	fromPicker: DatePicker;
	fromDate?: Date;

	toField: HTMLInputElement;
	toPicker: DatePicker;
	toDate?: Date;
}

export interface IDateRangeSelectorEvents extends IStockControlEvents {
	/**
	 * A date range was applied with the control's Apply button.
	 *
	 * @since 5.8.5
	 */
	rangeselected: {
		fromDate: Date;
		toDate: Date;
	}
}

/**
 * A [[StockToolbar]] control with two date pickers that zoom the chart to the
 * picked date range.
 *
 * @see {@link https://docs.amcharts.com/v5/charts/stock/toolbar/date-range-selector/} for more info
 */
export class DateRangeSelector extends StockControl {
	public static className: string = "DateRangeSelector";
	public static classNames: Array<string> = StockControl.classNames.concat([DateRangeSelector.className]);

	declare public _settings: IDateRangeSelectorSettings;
	declare public _privateSettings: IDateRangeSelectorPrivate;
	declare public _events: IDateRangeSelectorEvents;

	protected _afterNew() {

		// Do parent stuff
		super._afterNew();

		// Create list of tools
		const dropdown = Dropdown.new(this._root, {
			control: this,
			parent: this.getPrivate("button")
		});
		this.setPrivate("dropdown", dropdown);

		dropdown.events.on("opened", (_ev) => {
			this.set("active", true);
			this._updateInputs();
		});

		dropdown.events.on("closed", (_ev) => {
			this.set("active", false);
		});

		this.on("active", (active) => {
			if (active) {
				this.setTimeout(() => {
					dropdown.show();
				}, 10);
			}
			else {
				dropdown.hide();
			}
		});

		const button = this.getPrivate("button")!;
		button.className = button.className + " am5stock-control-dropdown";

		if (this.get("useDefaultCSS", true)) {
			this._loadDefaultCSS();
		}
		this._initDropdown();
	}

	protected _initDropdown(): void {
		const dropdown = this.getPrivate("dropdown");
		const container = dropdown.getPrivate("container")!;
		const allowInput = this.get("allowInput", true);

		const content = document.createElement("div")
		content.className = "am5stock-row";
		container.appendChild(content);

		// From fields
		const fromColumn = document.createElement("div")
		fromColumn.className = "am5stock-column";
		content.appendChild(fromColumn);

		const fromGroup = document.createElement("div");
		fromGroup.className = "am5stock-group";
		fromColumn.appendChild(fromGroup);

		const fromLabel = document.createElement("div");
		fromLabel.className = "am5stock-small";
		fromLabel.innerHTML = this._root._sanitizeHTML(this._root.language.translate("From %1", undefined, ""));
		fromGroup.appendChild(fromLabel);

		const fromField = document.createElement("input");
		fromField.type = "text";
		if (allowInput) {
			fromField.setAttribute("aria-label", this._root.language.translateAny("From date"));
		}
		else {
			fromField.setAttribute("aria-label", this._root.language.translateAny("From date") + "; " + this._root.language.translateAny("Use arrow keys and ENTER to select a date"));
		}
		fromGroup.appendChild(fromField);
		this.setPrivate("fromField", fromField);

		// To fields
		const toColumn = document.createElement("div")
		toColumn.className = "am5stock-column";
		content.appendChild(toColumn);

		const toGroup = document.createElement("div");
		toGroup.className = "am5stock-group";
		toColumn.appendChild(toGroup);

		const toLabel = document.createElement("div");
		toLabel.className = "am5stock-small";
		toLabel.innerHTML = this._root._sanitizeHTML(this._root.language.translate("To %1", undefined, ""));
		toGroup.appendChild(toLabel);

		const toField = document.createElement("input");
		toField.type = "text";
		if (allowInput) {
			toField.setAttribute("aria-label", this._root.language.translateAny("To date"));
		}
		else {
			toField.setAttribute("aria-label", this._root.language.translateAny("To date") + "; " + this._root.language.translateAny("Use arrow keys and ENTER to select a date"));
		}
		toGroup.appendChild(toField);
		this.setPrivate("toField", toField);

		// Date pickers
		const pickerLocale = this._getPickerLocale();

		// Disable weekends?
		const disableWeekDays: number[] = this.get("disableWeekDays", []);
		const disable = disableWeekDays.length ? [
			function(date: Date) {
				return (disableWeekDays.indexOf(date.getDay()) !== -1);
			}
		] : [];

		const language = this._root.language;
		const createPicker = (field: HTMLInputElement, column: HTMLElement, label: string) => {
			const picker = new DatePicker(field, {
				appendTo: column,
				allowInput: allowInput,
				locale: pickerLocale,
				disable: disable,
				formatDate: (date) => this._formatDate(date),
				parseDate: (date) => this._parseDate(date),
				formatAriaDate: (date) => this._root.dateFormatter.format(date, "MMMM d, yyyy", true),
				ariaLabel: language.translateAny(label),
				monthAriaLabel: language.translateAny("Month"),
				yearAriaLabel: language.translateAny("Year")
			});
			this._disposers.push(picker);
			return picker;
		};

		this.setPrivate("fromPicker", createPicker(fromField, fromColumn, "From date"));
		this.setPrivate("toPicker", createPicker(toField, toColumn, "To date"));


		// Buttons
		const buttons = document.createElement("div")
		buttons.className = "am5stock-row";
		container.appendChild(buttons);

		const buttonsColumn = document.createElement("div")
		buttonsColumn.className = "am5stock-column";
		container.appendChild(buttonsColumn);

		const saveButton = document.createElement("input");
		saveButton.type = "button";
		saveButton.value = this._root.language.translateAny("Apply");
		saveButton.className = "am5-modal-button am5-modal-primary";
		buttonsColumn.appendChild(saveButton);

		const xAxis = this._getAxis();

		xAxis.onPrivate("selectionMin", () => {
			if (this.getPrivate("fromDate")) {
				this._updateInputs();
				this._updateLabel();
			}
		});

		xAxis.onPrivate("selectionMax", () => {
			if (this.getPrivate("toDate")) {
				this._updateInputs();
				this._updateLabel();
			}
		});

		xAxis.onPrivate("minFinal", () => {
			this._updatePickers();
		});

		xAxis.onPrivate("maxFinal", () => {
			this._updatePickers();
		});

		this._disposers.push($utils.addEventListener(saveButton, "click", () => {
			const from = this._fromPickerDate(this._parseDate(fromField.value));
			const to = this._fromPickerDate(this._parseDate(toField.value), true);
			this.setPrivate("fromDate", from);
			this.setPrivate("toDate", to);
			xAxis.zoomToDates(from, to);
			this._updateLabel();
			this.set("active", false);

			const type = "rangeselected";
			if (this.events.isEnabled(type)) {
				this.events.dispatch(type, {
					type: type,
					target: this,
					fromDate: from,
					toDate: to
				});
			}
		}));

		const cancelButton = document.createElement("input");
		cancelButton.type = "button";
		cancelButton.value = this._root.language.translate("Cancel");
		cancelButton.className = "am5-modal-button am5-modal-scondary";
		buttonsColumn.appendChild(cancelButton);

		this._disposers.push($utils.addEventListener(cancelButton, "click", () => {
			this.set("active", false);
		}));

	}

	protected _getDefaultIcon(): SVGElement {
		return StockIcons.getIcon("Calendar");
	}

	public _afterChanged() {
		super._afterChanged();
	}

	protected _updateInputs(): void {
		const xAxis = this._getAxis();
		const min = xAxis.getPrivate("selectionMin", 0);
		const max = xAxis.getPrivate("selectionMax", 0);

		if (!min || !max) {
			return;
		}

		const from = new Date(min + 1);
		const to = new Date(max - 1);

		this.setPrivate("fromDate", from);
		this.setPrivate("toDate", to);

		const fromDay = this._toPickerDate(from.getTime());
		const toDay = this._toPickerDate(to.getTime());

		this.getPrivate("fromField").value = this._formatDate(fromDay);
		this.getPrivate("toField").value = this._formatDate(toDay);

		const fromPicker = this.getPrivate("fromPicker");
		const minDate = fromPicker.config.minDate;
		if (!minDate || (minDate <= fromDay)) {
			fromPicker.setDate(fromDay);
		}
		else {
			fromPicker.setDate(minDate);
		}

		const toPicker = this.getPrivate("toPicker");
		const maxDate = toPicker.config.maxDate;
		if (!maxDate || (maxDate >= toDay)) {
			toPicker.setDate(toDay);
		}
		else {
			toPicker.setDate(maxDate);
		}
	}

	protected _updatePickers(): void {
		const xAxis = this._getAxis();

		const minDate = this.get("minDate");
		const maxDate = this.get("maxDate");
		const toPicker = this.getPrivate("toPicker");
		const fromPicker = this.getPrivate("fromPicker");

		if (minDate == "auto") {
			const min = xAxis.getPrivate("minFinal");
			if (min) {
				fromPicker.set("minDate", this._toPickerDate(min + 1));
				toPicker.set("minDate", this._toPickerDate(min + 1));
			}
		}
		else if (minDate instanceof Date) {
			fromPicker.set("minDate", minDate);
			toPicker.set("minDate", minDate);
		}
		else {
			fromPicker.set("minDate", undefined);
			toPicker.set("minDate", undefined);
		}

		if (maxDate == "auto") {
			const max = xAxis.getPrivate("maxFinal") - 1;
			if (max) {
				fromPicker.set("maxDate", this._toPickerDate(max));
				toPicker.set("maxDate", this._toPickerDate(max));
			}
		}
		else if (maxDate instanceof Date) {
			fromPicker.set("maxDate", maxDate);
			toPicker.set("maxDate", maxDate);
		}
		else {
			fromPicker.set("maxDate", undefined);
			toPicker.set("maxDate", undefined);
		}
	}

	protected _updateLabel(): void {
		const from = this.getPrivate("fromDate");
		const to = this.getPrivate("toDate");
		let label = "";
		if (from && to) {
			label = this._formatDate(this._toPickerDate(from.getTime())) + " -- " + this._formatDate(this._toPickerDate(to.getTime()));
		}
		else {
			label = this._root.language.translateAny("Date Range");
		}
		this.set("name", label);
	}

	/**
	 * The pickers and the fields work with browser-local dates: this returns one
	 * that reads as the date and time of `time` in the chart's timezone.
	 */
	protected _toPickerDate(time: number): Date {
		const date = new Date(time);
		const timezone = this._root.timezone;
		if (this._root.utc) {
			return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds());
		}
		else if (timezone) {
			const parts = timezone.parseDate(date);
			return new Date(parts.year, parts.month, parts.day, parts.hour, parts.minute, parts.second);
		}
		return date;
	}

	/**
	 * The start of the picked day in the chart's timezone, or with `end` the
	 * last millisecond of it.
	 */
	protected _fromPickerDate(date: Date, end?: boolean): Date {
		if (isNaN(date.getTime())) {
			return date;
		}
		const root = this._root;
		const timezone = root.timezone;
		const utc = root.utc;
		// Noon, as midnight can fall in a DST gap
		let time: number;
		if (utc) {
			time = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
		}
		else if (timezone) {
			const noon = utcTime(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
			time = noon + Math.round(timezone.offsetUTC(new Date(noon)) * 60000);
		}
		else {
			time = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).getTime();
		}
		const day = $time.round(new Date(time), "day", 1, root.locale.firstDayOfWeek, utc, undefined, timezone);
		if (end) {
			$time.add(day, "day", 1, utc, timezone);
			day.setTime(day.getTime() - 1);
		}
		return day;
	}

	protected _formatDate(date: Date): string {
		return this._root.dateFormatter.format(date, this._getDateFormat(), true);
	}

	protected _parseDate(date: string): Date {
		return this._root.dateFormatter.parse(date, this._getDateFormat(), false);
	}

	protected _getDateFormat(): string {
		const format = this.get("dateFormat", this._root.dateFormatter.get("dateFormat"));
		return $type.isString(format) ? format : "MM/dd/yyyy";
	}

	protected _getAxis(): any {
		const stockChart = this.get("stockChart");
		const chart = stockChart.panels.getIndex(0)!;
		const xAxis: any = chart.xAxes.getIndex(0)!;
		return xAxis;
	}

	protected _getPickerLocale(): IDatePickerLocale {
		const l = this._root.language;
		return {
			weekdays: {
				shorthand: [
					l.translate("Sun"),
					l.translate("Mon"),
					l.translate("Tue"),
					l.translate("Wed"),
					l.translate("Thu"),
					l.translate("Fri"),
					l.translate("Sat")
				],
				longhand: [
					l.translate("Sunday"),
					l.translate("Monday"),
					l.translate("Tuesday"),
					l.translate("Wednesday"),
					l.translate("Thursday"),
					l.translate("Friday"),
					l.translate("Saturday"),
				],
			},
			months: {
				shorthand: [
					l.translate("Jan"),
					l.translate("Feb"),
					l.translate("Mar"),
					l.translate("Apr"),
					l.translate("May(short)"),
					l.translate("Jun"),
					l.translate("Jul"),
					l.translate("Aug"),
					l.translate("Sep"),
					l.translate("Oct"),
					l.translate("Nov"),
					l.translate("Dec"),
				],
				longhand: [
					l.translate("January"),
					l.translate("February"),
					l.translate("March"),
					l.translate("April"),
					l.translate("May"),
					l.translate("June"),
					l.translate("July"),
					l.translate("August"),
					l.translate("September"),
					l.translate("October"),
					l.translate("November"),
					l.translate("December"),
				],
			},
			firstDayOfWeek: this._root.locale.firstDayOfWeek !== undefined ? this._root.locale.firstDayOfWeek : 1
		};
	}

	/**
	 * Loads the default CSS.
	 *
	 * @ignore Exclude from docs
	 */
	protected _loadDefaultCSS(): void {
		this._disposers.push(datePickerCSS(this._root));
	}

}
