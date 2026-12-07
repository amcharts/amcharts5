import type { Root } from "../../../core/Root";
import { DisposerClass, IDisposer } from "../../../core/util/Disposer";
import { StyleSheet } from "../../../core/util/Utils";

import * as $array from "../../../core/util/Array";
import * as $utils from "../../../core/util/Utils";

/**
 * Names of days and months for a [[DatePicker]].
 *
 * @ignore
 */
export interface IDatePickerLocale {
	weekdays: { shorthand: string[], longhand: string[] };
	months: { shorthand: string[], longhand: string[] };
	firstDayOfWeek: number;
}

/**
 * @ignore
 */
export type IDatePickerHook = (selectedDates: Date[], dateStr: string, picker: DatePicker) => void;

/**
 * @ignore
 */
export interface IDatePickerConfig {
	appendTo?: HTMLElement;
	allowInput: boolean;
	locale: IDatePickerLocale;
	disable: Array<(date: Date) => boolean>;
	minDate?: Date;
	maxDate?: Date;
	formatDate: (date: Date) => string;
	parseDate: (value: string) => Date;
	formatAriaDate: (date: Date) => string;
	ariaLabel?: string;
	monthAriaLabel?: string;
	yearAriaLabel?: string;
	onChange: IDatePickerHook[];
	onMonthChange: IDatePickerHook[];
	onYearChange: IDatePickerHook[];
}

const ARROW_PREV = "<svg version='1.1' xmlns='http://www.w3.org/2000/svg' viewBox='0 0 17 17'><path d='M5.207 8.471l7.146 7.147-0.707 0.707-7.853-7.854 7.854-7.853 0.707 0.707-7.147 7.146z' /></svg>";
const ARROW_NEXT = "<svg version='1.1' xmlns='http://www.w3.org/2000/svg' viewBox='0 0 17 17'><path d='M13.207 8.472l-7.854 7.854-0.707-0.707 7.146-7.146-7.146-7.148 0.707-0.707 7.854 7.854z' /></svg>";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
	const element = document.createElement(tag);
	element.className = className;
	if (parent) {
		parent.appendChild(element);
	}
	return element;
}

function toggle(element: HTMLElement, on: boolean, ...classNames: string[]): void {
	$array.each(classNames, (className) => {
		if (on) {
			element.classList.add(className);
		}
		else {
			element.classList.remove(className);
		}
	});
}

function day(date: Date): number {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * An inline calendar for a text field, which picks one day.
 *
 * Works with browser-local dates. Elements carry `am5-datepicker-*` classes,
 * and also the class names and structure of Flatpickr's inline calendar, so
 * CSS written for Flatpickr keeps working.
 *
 * Keyboard: the days are one TAB stop. Arrow keys move a day or a week,
 * Home and End to the start and end of the week, Page Up and Page Down a month
 * (with SHIFT a year), ENTER or SPACE picks the day.
 *
 * @ignore
 */
export class DatePicker extends DisposerClass {
	public config: IDatePickerConfig;
	public input: HTMLInputElement;
	public calendarContainer!: HTMLDivElement;
	public monthsDropdownContainer!: HTMLSelectElement;
	public currentYearElement!: HTMLInputElement;
	public prevMonthNav!: HTMLSpanElement;
	public nextMonthNav!: HTMLSpanElement;
	public days!: HTMLDivElement;
	public selectedDates: Date[] = [];
	public currentYear: number;
	public currentMonth: number;
	public now: Date = new Date();

	protected _dayElements: HTMLSpanElement[] = [];
	protected _dayDates: Date[] = [];
	protected _focusDate?: Date;
	protected _disposers: IDisposer[] = [];

	constructor(input: HTMLInputElement, config: Partial<IDatePickerConfig> & Pick<IDatePickerConfig, "locale" | "formatDate" | "parseDate">) {
		super();
		this.input = input;
		this.config = {
			allowInput: true,
			disable: [],
			formatAriaDate: (date) => date.toDateString(),
			onChange: [],
			onMonthChange: [],
			onYearChange: [],
			...config
		};

		const now = this._clamp(this.now);
		this.currentYear = now.getFullYear();
		this.currentMonth = now.getMonth();

		this._build();
		this._updateInput();
		this.redraw();
	}

	protected _build(): void {
		const config = this.config;
		const input = this.input;
		input.classList.add("am5-datepicker-input", "flatpickr-input");

		const calendar = this.calendarContainer = el("div", "am5-datepicker flatpickr-calendar animate inline");
		calendar.setAttribute("role", "group");
		if (config.ariaLabel) {
			calendar.setAttribute("aria-label", config.ariaLabel);
		}

		// Month and year
		const months = el("div", "am5-datepicker-months flatpickr-months", calendar);

		const prev = this.prevMonthNav = el("span", "am5-datepicker-prev-month flatpickr-prev-month", months);
		prev.innerHTML = ARROW_PREV;
		prev.setAttribute("aria-hidden", "true");

		const month = el("div", "am5-datepicker-month flatpickr-month", months);
		const current = el("div", "am5-datepicker-current-month flatpickr-current-month", month);

		const select = this.monthsDropdownContainer = el("select", "am5-datepicker-month-select flatpickr-monthDropdown-months", current);
		if (config.monthAriaLabel) {
			select.setAttribute("aria-label", config.monthAriaLabel);
		}

		const yearWrapper = el("div", "am5-datepicker-num-wrapper numInputWrapper", current);
		const year = this.currentYearElement = el("input", "am5-datepicker-num am5-datepicker-year numInput cur-year", yearWrapper);
		year.type = "number";
		if (config.yearAriaLabel) {
			year.setAttribute("aria-label", config.yearAriaLabel);
		}
		const yearUp = el("span", "am5-datepicker-arrow-up arrowUp", yearWrapper);
		const yearDown = el("span", "am5-datepicker-arrow-down arrowDown", yearWrapper);
		yearUp.setAttribute("aria-hidden", "true");
		yearDown.setAttribute("aria-hidden", "true");

		const next = this.nextMonthNav = el("span", "am5-datepicker-next-month flatpickr-next-month", months);
		next.innerHTML = ARROW_NEXT;
		next.setAttribute("aria-hidden", "true");

		// Days
		const inner = el("div", "am5-datepicker-inner flatpickr-innerContainer", calendar);
		const rContainer = el("div", "am5-datepicker-r-container flatpickr-rContainer", inner);

		const weekdays = el("div", "am5-datepicker-weekdays flatpickr-weekdays", rContainer);
		weekdays.setAttribute("aria-hidden", "true");
		const weekdayContainer = el("div", "am5-datepicker-weekday-container flatpickr-weekdaycontainer", weekdays);
		for (let i = 0; i < 7; i++) {
			el("span", "am5-datepicker-weekday flatpickr-weekday", weekdayContainer).textContent = config.locale.weekdays.shorthand[(i + config.locale.firstDayOfWeek) % 7];
		}

		const days = el("div", "am5-datepicker-days flatpickr-days", rContainer);
		const dayContainer = this.days = el("div", "am5-datepicker-day-container dayContainer", days);
		// screen readers' browse mode would take the arrow keys
		dayContainer.setAttribute("role", "application");
		if (config.ariaLabel) {
			dayContainer.setAttribute("aria-label", config.ariaLabel);
		}
		for (let i = 0; i < 42; i++) {
			const dayElement = el("span", "am5-datepicker-day flatpickr-day", dayContainer);
			dayElement.setAttribute("role", "button");
			this._dayElements.push(dayElement);
		}

		if (config.appendTo) {
			config.appendTo.appendChild(calendar);
		}
		else if (input.parentNode) {
			input.parentNode.insertBefore(calendar, input.nextSibling);
		}

		// Events
		const on = (target: EventTarget, type: string, listener: (ev: any) => void) => {
			this._disposers.push($utils.addEventListener(target, type, listener));
		};

		on(prev, "click", () => this.changeMonth(-1));
		on(next, "click", () => this.changeMonth(1));
		on(yearUp, "click", () => this.changeYear(this.currentYear + 1));
		on(yearDown, "click", () => this.changeYear(this.currentYear - 1));

		on(select, "change", () => {
			this.changeMonth(parseInt(select.value, 10), false);
		});

		on(year, "input", () => {
			if (year.value.length >= 4) {
				this.changeYear(parseInt(year.value, 10));
			}
		});
		on(year, "change", () => {
			this.changeYear(parseInt(year.value, 10));
		});

		on(dayContainer, "click", (ev: MouseEvent) => {
			const index = this._dayElements.indexOf(ev.target as HTMLSpanElement);
			if (index != -1) {
				this._pick(this._dayDates[index]);
			}
		});

		on(dayContainer, "keydown", (ev: KeyboardEvent) => this._handleDayKey(ev));

		if (config.allowInput) {
			const typed = () => {
				if (input.value.trim() !== this._formatSelected()) {
					const date = config.parseDate(input.value);
					if (date && !isNaN(date.getTime())) {
						this.setDate(date, true);
					}
				}
			};
			on(input, "blur", typed);
			on(input, "keydown", (ev: KeyboardEvent) => {
				if ($utils.getEventKey(ev) == "Enter") {
					typed();
				}
			});
		}
		else {
			input.setAttribute("readonly", "readonly");
			// arrow keys move from the field into the days
			on(input, "keydown", (ev: KeyboardEvent) => {
				const key = $utils.getEventKey(ev);
				if (key == "ArrowDown" || key == "ArrowUp" || key == "ArrowLeft" || key == "ArrowRight") {
					ev.preventDefault();
					this._focusDay();
				}
			});
		}
	}

	/**
	 * Is the day pickable?
	 */
	public isEnabled(date: Date): boolean {
		const config = this.config;
		const time = day(date);
		if (config.minDate && time < day(config.minDate)) {
			return false;
		}
		if (config.maxDate && time > day(config.maxDate)) {
			return false;
		}
		return !$array.find(config.disable, (fn) => fn(date));
	}

	/**
	 * Changes an option, or several with an object.
	 */
	public set(option: keyof IDatePickerConfig | Partial<IDatePickerConfig>, value?: any): void {
		if (typeof option == "string") {
			(this.config as any)[option] = value;
		}
		else {
			Object.assign(this.config, option);
		}
		this.jumpToDate();
	}

	/**
	 * Selects a date (a `Date`, a string in the field's format, or an array
	 * with one of them), and shows its month.
	 */
	public setDate(date: Date | string | Array<Date | string> | undefined, triggerChange?: boolean): void {
		if (Array.isArray(date)) {
			date = date[0];
		}
		if (typeof date == "string") {
			date = this.config.parseDate(date);
		}
		if (date && !isNaN(date.getTime())) {
			this.selectedDates = [date];
			this._focusDate = date;
		}
		else {
			this.selectedDates = [];
		}
		this._updateInput();
		this.jumpToDate();
		if (triggerChange) {
			this._trigger("onChange");
		}
	}

	/**
	 * Clears the selection and the field.
	 */
	public clear(): void {
		this.setDate(undefined, true);
	}

	/**
	 * Shows the month of the date, or of the selected date (today if none).
	 */
	public jumpToDate(date?: Date): void {
		const target = date || this.selectedDates[0] || this.now;
		this._setView(target.getFullYear(), target.getMonth());
	}

	/**
	 * Shows another month: `value` months away, or with `isOffset` `false`
	 * the month `value` (0-11) of the current year.
	 */
	public changeMonth(value: number, isOffset: boolean = true): void {
		const month = isOffset ? this.currentMonth + value : value;
		this._setView(this.currentYear, month, true);
	}

	/**
	 * Shows the current month of another year.
	 */
	public changeYear(year: number): void {
		if (isNaN(year)) {
			this.redraw();
			return;
		}
		this._setView(year, this.currentMonth, true);
	}

	/**
	 * Updates the calendar.
	 */
	public redraw(): void {
		const config = this.config;
		const locale = config.locale;
		const year = this.currentYear;
		const month = this.currentMonth;
		const minDate = config.minDate;
		const maxDate = config.maxDate;

		// Month and year
		const select = this.monthsDropdownContainer;
		select.innerHTML = "";
		for (let i = 0; i < 12; i++) {
			if (this._inRange(year, i)) {
				const option = el("option", "am5-datepicker-month-option flatpickr-monthDropdown-month", select);
				option.value = "" + i;
				option.textContent = locale.months.longhand[i];
				option.selected = i == month;
			}
		}

		const yearElement = this.currentYearElement;
		yearElement.value = "" + year;
		// without it, screen readers read the year as a percentage of min-max
		yearElement.setAttribute("aria-valuetext", "" + year);
		yearElement.min = minDate ? "" + minDate.getFullYear() : "";
		yearElement.max = maxDate ? "" + maxDate.getFullYear() : "";
		yearElement.disabled = !!minDate && !!maxDate && minDate.getFullYear() == maxDate.getFullYear();

		toggle(this.prevMonthNav, !this._inRange(year, month - 1), "am5-datepicker-disabled", "flatpickr-disabled");
		toggle(this.nextMonthNav, !this._inRange(year, month + 1), "am5-datepicker-disabled", "flatpickr-disabled");

		// Days
		const first = (new Date(year, month, 1).getDay() - locale.firstDayOfWeek + 7) % 7;
		const today = day(this.now);
		const selected = this.selectedDates[0] ? day(this.selectedDates[0]) : undefined;
		const focusDate = this._getFocusDate();
		const focus = focusDate ? day(focusDate) : undefined;

		$array.each(this._dayElements, (dayElement, i) => {
			const date = new Date(year, month, 1 - first + i);
			const time = day(date);
			const enabled = this.isEnabled(date);
			this._dayDates[i] = date;

			dayElement.textContent = "" + date.getDate();
			dayElement.setAttribute("aria-label", config.formatAriaDate(date));
			dayElement.tabIndex = time === focus ? 0 : -1;

			toggle(dayElement, i < first, "am5-datepicker-prev-month-day", "prevMonthDay");
			toggle(dayElement, i >= first && date.getMonth() != month, "am5-datepicker-next-month-day", "nextMonthDay");
			toggle(dayElement, time === today, "am5-datepicker-today", "today");
			toggle(dayElement, time === selected, "am5-datepicker-selected", "selected");
			toggle(dayElement, !enabled, "am5-datepicker-disabled", "flatpickr-disabled");

			if (time === today) {
				dayElement.setAttribute("aria-current", "date");
			}
			else {
				dayElement.removeAttribute("aria-current");
			}
			dayElement.setAttribute("aria-pressed", time === selected ? "true" : "false");
			if (enabled) {
				dayElement.removeAttribute("aria-disabled");
			}
			else {
				dayElement.setAttribute("aria-disabled", "true");
			}
		});
	}

	/**
	 * Removes the calendar.
	 */
	public destroy(): void {
		this.dispose();
	}

	protected _dispose(): void {
		$array.each(this._disposers, (disposer) => disposer.dispose());
		this._disposers = [];
		const calendar = this.calendarContainer;
		if (calendar.parentNode) {
			calendar.parentNode.removeChild(calendar);
		}
	}

	// Is the month (can be out of 0-11) within minDate and maxDate?
	protected _inRange(year: number, month: number): boolean {
		const config = this.config;
		const start = new Date(year, month, 1);
		const end = new Date(year, month + 1, 0);
		return !(config.minDate && day(end) < day(config.minDate)) && !(config.maxDate && day(start) > day(config.maxDate));
	}

	protected _clamp(date: Date): Date {
		const config = this.config;
		if (config.minDate && day(date) < day(config.minDate)) {
			return config.minDate;
		}
		if (config.maxDate && day(date) > day(config.maxDate)) {
			return config.maxDate;
		}
		return date;
	}

	protected _setView(year: number, month: number, triggerChange?: boolean): void {
		const target = new Date(year, month, 1);
		const config = this.config;
		if (!this._inRange(target.getFullYear(), target.getMonth())) {
			const clamped = config.minDate && day(target) < day(config.minDate) ? config.minDate : config.maxDate!;
			target.setFullYear(clamped.getFullYear(), clamped.getMonth(), 1);
		}
		const oldYear = this.currentYear;
		const oldMonth = this.currentMonth;
		this.currentYear = target.getFullYear();
		this.currentMonth = target.getMonth();
		this.redraw();
		if (triggerChange) {
			if (this.currentYear !== oldYear) {
				this._trigger("onYearChange");
			}
			if (this.currentYear !== oldYear || this.currentMonth !== oldMonth) {
				this._trigger("onMonthChange");
			}
		}
	}

	// The day that is the TAB stop: the last one focused, the selected one,
	// today or the first pickable one, in the month shown
	protected _getFocusDate(): Date | undefined {
		const candidates = [this._focusDate, this.selectedDates[0], this.now];
		const date = $array.find(candidates, (date) => !!date && date.getFullYear() == this.currentYear && date.getMonth() == this.currentMonth && this.isEnabled(date));
		if (date) {
			return date;
		}
		const days = new Date(this.currentYear, this.currentMonth + 1, 0).getDate();
		for (let i = 1; i <= days; i++) {
			const date = new Date(this.currentYear, this.currentMonth, i);
			if (this.isEnabled(date)) {
				return date;
			}
		}
		return undefined;
	}

	protected _focusDay(): void {
		const element = $array.find(this._dayElements, (dayElement) => dayElement.tabIndex === 0);
		if (element) {
			$utils.focus(element);
		}
	}

	protected _pick(date: Date): void {
		if (!this.isEnabled(date)) {
			return;
		}
		const focused = this._dayElements.indexOf(document.activeElement as HTMLSpanElement) != -1;
		this.setDate(date, true);
		if (focused) {
			this._focusDay();
		}
	}

	protected _handleDayKey(ev: KeyboardEvent): void {
		const index = this._dayElements.indexOf(ev.target as HTMLSpanElement);
		if (index == -1) {
			return;
		}
		const current = this._dayDates[index];
		const key = $utils.getEventKey(ev);
		const firstDayOfWeek = this.config.locale.firstDayOfWeek;
		const weekday = (current.getDay() - firstDayOfWeek + 7) % 7;

		let target: Date | undefined;
		let step = 1;
		const offset = (days: number) => new Date(current.getFullYear(), current.getMonth(), current.getDate() + days);
		const offsetMonths = (months: number) => {
			const date = new Date(current.getFullYear(), current.getMonth() + months, 1);
			const length = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
			date.setDate(Math.min(current.getDate(), length));
			return date;
		};

		switch (key) {
			case "ArrowLeft": target = offset(-1); step = -1; break;
			case "ArrowRight": target = offset(1); break;
			case "ArrowUp": target = offset(-7); step = -1; break;
			case "ArrowDown": target = offset(7); break;
			case "Home": target = offset(-weekday); step = -1; break;
			case "End": target = offset(6 - weekday); break;
			case "PageUp": target = offsetMonths(ev.shiftKey ? -12 : -1); step = -1; break;
			case "PageDown": target = offsetMonths(ev.shiftKey ? 12 : 1); break;
			case "Enter":
			case " ":
				ev.preventDefault();
				ev.stopPropagation();
				this._pick(current);
				return;
		}

		if (!target) {
			return;
		}
		ev.preventDefault();
		ev.stopPropagation();

		// Skip days that can't be picked, but not past minDate or maxDate
		const config = this.config;
		for (let i = 0; i < 366 && !this.isEnabled(target); i++) {
			if ((config.minDate && day(target) < day(config.minDate)) || (config.maxDate && day(target) > day(config.maxDate))) {
				return;
			}
			target = new Date(target.getFullYear(), target.getMonth(), target.getDate() + step);
		}
		if (!this.isEnabled(target)) {
			return;
		}

		this._focusDate = target;
		if (target.getFullYear() != this.currentYear || target.getMonth() != this.currentMonth) {
			this._setView(target.getFullYear(), target.getMonth(), true);
		}
		else {
			this.redraw();
		}
		this._focusDay();
	}

	protected _formatSelected(): string {
		const date = this.selectedDates[0];
		return date ? this.config.formatDate(date) : "";
	}

	protected _updateInput(): void {
		this.input.value = this._formatSelected();
	}

	protected _trigger(hook: "onChange" | "onMonthChange" | "onYearChange"): void {
		const dateStr = this._formatSelected();
		$array.each(this.config[hook], (fn) => fn(this.selectedDates, dateStr, this));
	}
}

/**
 * Loads the default CSS of [[DatePicker]] calendars, in the root's interface
 * colors.
 *
 * @ignore
 */
export function datePickerCSS(root: Root): IDisposer {
	const ic = root.interfaceColors;
	const primary = ic.get("primaryButton")!.toCSS();
	const primary2 = ic.get("primaryButtonHover")!.toCSS();
	const text = ic.get("text")!.toCSS();
	const bg = ic.get("background")!.toCSS();

	return new StyleSheet(null, `
.am5-datepicker {
  display: block;
  position: relative;
  top: 2px;
  opacity: 1;
  visibility: visible;
  max-height: 640px;
  text-align: center;
  padding: 0;
  direction: ltr;
  border: 0;
  font-size: 12px;
  line-height: 24px;
  border-radius: 5px;
  width: 200px;
  box-sizing: border-box;
  touch-action: manipulation;
  background: ${bg};
  margin-top: 0.5em;
}
.am5-datepicker-months {
  display: flex;
}
.am5-datepicker-months .am5-datepicker-month {
  background: transparent;
  color: ${text};
  fill: ${text};
  height: 34px;
  line-height: 1;
  text-align: center;
  position: relative;
  user-select: none;
  overflow: hidden;
  flex: 1;
}
.am5-datepicker-months .am5-datepicker-prev-month,
.am5-datepicker-months .am5-datepicker-next-month {
  text-decoration: none;
  cursor: pointer;
  position: absolute;
  top: 0;
  height: 34px;
  padding: 10px;
  z-index: 3;
  color: ${text};
  fill: ${text};
}
.am5-datepicker-months .am5-datepicker-prev-month {
  left: 0;
}
.am5-datepicker-months .am5-datepicker-next-month {
  right: 0;
}
.am5-datepicker-months .am5-datepicker-prev-month.am5-datepicker-disabled,
.am5-datepicker-months .am5-datepicker-next-month.am5-datepicker-disabled {
  display: none;
}
.am5-datepicker-months .am5-datepicker-prev-month:hover,
.am5-datepicker-months .am5-datepicker-next-month:hover {
  color: ${primary2};
}
.am5-datepicker-months .am5-datepicker-prev-month:hover svg,
.am5-datepicker-months .am5-datepicker-next-month:hover svg {
  fill: ${primary2};
}
.am5-datepicker-months .am5-datepicker-prev-month svg,
.am5-datepicker-months .am5-datepicker-next-month svg {
  width: 14px;
  height: 14px;
}
.am5-datepicker-months .am5-datepicker-prev-month svg path,
.am5-datepicker-months .am5-datepicker-next-month svg path {
  transition: fill 0.1s;
  fill: inherit;
}
.am5-datepicker-num-wrapper {
  position: relative;
  height: auto;
}
.am5-datepicker-num-wrapper input,
.am5-datepicker-num-wrapper span {
  display: inline-block;
}
.am5-datepicker-num-wrapper input {
  width: 100%;
}
.am5-datepicker-num-wrapper input::-webkit-outer-spin-button,
.am5-datepicker-num-wrapper input::-webkit-inner-spin-button {
  margin: 0;
  -webkit-appearance: none;
}
.am5-datepicker-num-wrapper span {
  position: absolute;
  right: 0;
  width: 14px;
  padding: 0 4px 0 2px;
  height: 50%;
  line-height: 50%;
  opacity: 0;
  cursor: pointer;
  border: 1px solid rgba(64,72,72,0.15);
  box-sizing: border-box;
}
.am5-datepicker-num-wrapper span:hover {
  background: rgba(0,0,0,0.1);
}
.am5-datepicker-num-wrapper span:active {
  background: rgba(0,0,0,0.2);
}
.am5-datepicker-num-wrapper span:after {
  display: block;
  content: "";
  position: absolute;
}
.am5-datepicker-num-wrapper span.am5-datepicker-arrow-up {
  top: 0;
  border-bottom: 0;
}
.am5-datepicker-num-wrapper span.am5-datepicker-arrow-up:after {
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-bottom: 4px solid ${text};
  top: 26%;
}
.am5-datepicker-num-wrapper span.am5-datepicker-arrow-down {
  top: 50%;
}
.am5-datepicker-num-wrapper span.am5-datepicker-arrow-down:after {
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-top: 4px solid ${text};
  top: 40%;
}
.am5-datepicker-num-wrapper:hover {
  background: rgba(0,0,0,0.05);
}
.am5-datepicker-num-wrapper:hover span {
  opacity: 1;
}
.am5-datepicker-current-month {
  margin-top: 1px;
  font-size: 125%;
  font-weight: 300;
  color: inherit;
  position: absolute;
  width: 75%;
  left: 12.5%;
  padding: 7.48px 0 0 0;
  line-height: 1;
  height: 34px;
  display: inline-block;
  text-align: center;
  transform: translate3d(0px, 0px, 0px);
}
.am5-datepicker-current-month .am5-datepicker-num-wrapper {
  width: 6ch;
  display: inline-block;
}
.am5-datepicker-current-month input.am5-datepicker-year {
  background: transparent;
  box-sizing: border-box;
  color: inherit;
  cursor: text;
  padding: 0 0 0 0.5ch;
  margin: 0;
  display: inline-block;
  font-size: inherit;
  font-family: inherit;
  font-weight: 300;
  line-height: inherit;
  height: auto;
  border: 0;
  border-radius: 0;
  vertical-align: initial;
  -webkit-appearance: textfield;
  -moz-appearance: textfield;
  appearance: textfield;
}
.am5-datepicker-current-month input.am5-datepicker-year[disabled],
.am5-datepicker-current-month input.am5-datepicker-year[disabled]:hover {
  font-size: 100%;
  color: rgba(60,63,64,0.5);
  background: transparent;
  pointer-events: none;
}
.am5-datepicker-current-month .am5-datepicker-month-select {
  appearance: menulist;
  background: transparent;
  border: none;
  border-radius: 0;
  box-sizing: border-box;
  color: inherit;
  cursor: pointer;
  font-size: inherit;
  font-family: inherit;
  font-weight: 300;
  height: auto;
  line-height: inherit;
  margin: -1px 0 0 0;
  padding: 0 0 0 0.5ch;
  position: relative;
  vertical-align: initial;
  width: auto;
  max-width: 93px;
}
.am5-datepicker-current-month .am5-datepicker-month-select:hover {
  background: rgba(0,0,0,0.05);
}
.am5-datepicker-current-month .am5-datepicker-month-select .am5-datepicker-month-option {
  background-color: ${bg};
  outline: none;
  padding: 0;
}
.am5-datepicker-weekdays {
  background: transparent;
  text-align: center;
  overflow: hidden;
  width: 100%;
  display: flex;
  align-items: center;
  height: 28px;
}
.am5-datepicker-weekdays .am5-datepicker-weekday-container {
  display: flex;
  flex: 1;
}
span.am5-datepicker-weekday {
  cursor: default;
  font-size: 90%;
  background: transparent;
  color: ${text};
  line-height: 1;
  margin: 0;
  text-align: center;
  display: block;
  flex: 1;
  font-weight: bolder;
}
.am5-datepicker-inner {
  display: flex;
  box-sizing: border-box;
  overflow: hidden;
}
.am5-datepicker-r-container {
  display: inline-block;
  padding: 0;
  box-sizing: border-box;
}
.am5-datepicker-days {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: flex-start;
  width: 200px;
}
.am5-datepicker-day-container {
  padding: 0;
  outline: 0;
  text-align: left;
  width: 200px;
  min-width: 200px;
  max-width: 200px;
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-around;
  transform: translate3d(0px, 0px, 0px);
  opacity: 1;
  border-right: 0;
}
.am5-datepicker-day {
  background: none;
  border: 1px solid transparent;
  box-sizing: border-box;
  color: ${text};
  cursor: pointer;
  font-weight: 400;
  width: 14.2857143%;
  flex-basis: 14.2857143%;
  height: 32px;
  line-height: 30px;
  margin: 0;
  display: inline-block;
  position: relative;
  justify-content: center;
  text-align: center;
}
.am5-datepicker-day:hover,
.am5-datepicker-day.am5-datepicker-prev-month-day:hover,
.am5-datepicker-day.am5-datepicker-next-month-day:hover,
.am5-datepicker-day:focus,
.am5-datepicker-day.am5-datepicker-prev-month-day:focus,
.am5-datepicker-day.am5-datepicker-next-month-day:focus {
  cursor: pointer;
  background: ${primary2};
  border-color: ${primary2};
}
.am5-datepicker-day:focus {
  outline: 0;
}
.am5-datepicker-day:focus-visible {
  outline: 2px solid ${text};
  outline-offset: -2px;
  z-index: 3;
}
.am5-datepicker-day.am5-datepicker-today {
  border-color: ${primary2};
}
.am5-datepicker-day.am5-datepicker-today:hover,
.am5-datepicker-day.am5-datepicker-today:focus {
  border-color: ${primary2};
  background: ${primary2};
  color: ${bg};
}
.am5-datepicker-day.am5-datepicker-selected,
.am5-datepicker-day.am5-datepicker-selected:focus,
.am5-datepicker-day.am5-datepicker-selected:hover,
.am5-datepicker-day.am5-datepicker-selected.am5-datepicker-prev-month-day,
.am5-datepicker-day.am5-datepicker-selected.am5-datepicker-next-month-day {
  background: ${primary};
  box-shadow: none;
  color: ${bg};
  border-color: ${primary};
}
.am5-datepicker-day.am5-datepicker-disabled,
.am5-datepicker-day.am5-datepicker-disabled:hover,
.am5-datepicker-day.am5-datepicker-prev-month-day,
.am5-datepicker-day.am5-datepicker-next-month-day {
  color: rgba(64,72,72,0.3);
  background: transparent;
  cursor: default;
}
.am5-datepicker-day.am5-datepicker-disabled,
.am5-datepicker-day.am5-datepicker-disabled:hover {
  cursor: not-allowed;
  color: rgba(64,72,72,0.1);
}
span.am5-datepicker-day,
span.am5-datepicker-day.am5-datepicker-prev-month-day,
span.am5-datepicker-day.am5-datepicker-next-month-day {
  border-radius: 0 !important;
  border: 1px solid ${primary2};
  max-width: none;
  border-right-color: transparent;
}
span.am5-datepicker-day:nth-child(n+8),
span.am5-datepicker-day.am5-datepicker-prev-month-day:nth-child(n+8),
span.am5-datepicker-day.am5-datepicker-next-month-day:nth-child(n+8) {
  border-top-color: transparent;
}
span.am5-datepicker-day:nth-child(7n-6),
span.am5-datepicker-day.am5-datepicker-prev-month-day:nth-child(7n-6),
span.am5-datepicker-day.am5-datepicker-next-month-day:nth-child(7n-6) {
  border-left: 0;
}
span.am5-datepicker-day:nth-child(n+36),
span.am5-datepicker-day.am5-datepicker-prev-month-day:nth-child(n+36),
span.am5-datepicker-day.am5-datepicker-next-month-day:nth-child(n+36) {
  border-bottom: 0;
}
span.am5-datepicker-day.am5-datepicker-today:not(.am5-datepicker-selected),
span.am5-datepicker-day.am5-datepicker-prev-month-day.am5-datepicker-today:not(.am5-datepicker-selected),
span.am5-datepicker-day.am5-datepicker-next-month-day.am5-datepicker-today:not(.am5-datepicker-selected) {
  border-color: ${primary2};
  border-right-color: transparent;
  border-top-color: transparent;
  border-bottom-color: ${primary2};
}
span.am5-datepicker-day.am5-datepicker-today:not(.am5-datepicker-selected):hover,
span.am5-datepicker-day.am5-datepicker-prev-month-day.am5-datepicker-today:not(.am5-datepicker-selected):hover,
span.am5-datepicker-day.am5-datepicker-next-month-day.am5-datepicker-today:not(.am5-datepicker-selected):hover {
  border: 1px solid ${primary2};
}
span.am5-datepicker-day.am5-datepicker-today,
span.am5-datepicker-day.am5-datepicker-selected {
  z-index: 2;
}
.am5-datepicker-input[readonly] {
  cursor: pointer;
}
`, root.nonce);
}
