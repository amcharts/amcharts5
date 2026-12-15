import { Entity, IEntitySettings, IEntityPrivate, IEntityEvents } from "./Entity"
import { Color } from "./Color"
import * as $type from "./Type"
import * as $object from "./Object"
import * as $array from "./Array"


export interface IDataProcessorSettings extends IEntitySettings {

	/**
	 * Format of the string dates in `dateFields`, such as `"yyyy-MM-dd"`.
	 * Without it, strings are read by the browser's `Date`, which takes a
	 * date-only string such as `"2024-03-15"` as midnight UTC.
	 *
	 * The strings are read as local time of the browser, or as UTC if the
	 * root's `utc` is on. The root's `timezone` is not used: for dates of
	 * another time zone, use timestamps, or strings with their own UTC offset,
	 * such as `"2024-03-15T10:00:00+09:00"` (format `"i"`).
	 */
	dateFormat?: string;

	/**
	 * Data fields to convert to timestamps. A nested field is written as a
	 * path, such as `"values.date"`.
	 */
	dateFields?: string[];

	/**
	 * Data fields to convert to numbers. A nested field is written as a path,
	 * such as `"values.value"`.
	 */
	numericFields?: string[];

	/**
	 * Data fields to convert to [[Color]] objects. A nested field is written as
	 * a path, such as `"values.color"`.
	 */
	colorFields?: string[];

	/**
	 * Replaces empty values (`null`, `undefined` or `""`) in any field with
	 * this value.
	 */
	emptyAs?: any;

}

export interface IDataProcessorPrivate extends IEntityPrivate {

	/**
	 * @ignore
	 */
	deepFields?: string[];
}

export interface IDataProcessorEvents extends IEntityEvents {
}

/**
 * Converts data values, such as string dates and numbers, as data is added to
 * a component.
 *
 * @see {@link https://docs.amcharts.com/v5/concepts/data/#pre-processing-data} for more info
 * @important
 */
export class DataProcessor extends Entity {
	declare public _settings: IDataProcessorSettings;
	declare public _privateSettings: IDataProcessorPrivate;

	protected _checkDates: boolean = false;
	protected _checkNumbers: boolean = false;
	protected _checkColors: boolean = false;
	protected _checkEmpty: boolean = false;
	protected _checkDeep: boolean = false;

	protected _afterNew() {
		super._afterNew();
		this._checkFeatures();
		this.on("dateFields", () => this._checkFeatures());
		this.on("dateFormat", () => this._checkFeatures());
		this.on("numericFields", () => this._checkFeatures());
		this.on("colorFields", () => this._checkFeatures());
		this.on("emptyAs", () => this._checkFeatures());
	}

	protected _checkFeatures(): void {
		if (this.isDirty("dateFields") || this.isDirty("dateFormat")) {
			this._checkDates = this.get("dateFields") && (this.get("dateFields")!.length > 0);
		}
		if (this.isDirty("numericFields")) {
			this._checkNumbers = this.get("numericFields") && (this.get("numericFields")!.length > 0);
		}
		if (this.isDirty("colorFields")) {
			this._checkColors = this.get("colorFields") && (this.get("colorFields")!.length > 0);
		}
		if (this.isDirty("emptyAs")) {
			this._checkEmpty = this.get("emptyAs") != null;
		}
		this._checkDeepFeatures();
	}

	protected _checkDeepFeatures(): void {
		const deepFields: string[] = [];
		$array.each(["dateFields", "numericFields", "colorFields"], (where: any) => {
			$array.each(this.get(where, []), (field) => {
				const steps = (<string>field).split(".");
				steps.pop();
				while (steps.length > 0) {
					deepFields.push(steps.join("."));
					steps.pop();
				}
			});
		})
		this._checkDeep = deepFields.length > 0;
		this.setPrivate("deepFields", deepFields);
	}

	/**
	 * Processes every row of `data`. Changes the objects in place.
	 *
	 * @param  data  Data rows
	 */
	public processMany(data: { [index: string]: any }[]): void {
		if ($type.isArray(data) && (this._checkDates || this._checkNumbers || this._checkColors || this._checkEmpty)) {
			$array.each(data, (row) => {
				this.processRow(row);
			})
		}
	}

	/**
	 * Processes one row (object) of data. Changes the object in place.
	 *
	 * @param  row     Data row
	 * @param  prefix  Path of the row inside a parent row, used for nested fields
	 */
	public processRow(row: { [index: string]: any }, prefix: string = ""): void {
		$object.each(row, (key: any, _value) => {
			const lookupKey: string = prefix + key;
			if (this._checkEmpty) {
				row[key] = this._maybeToEmpty(row[key]);
			}
			if (this._checkNumbers) {
				row[key] = this._maybeToNumber(lookupKey, row[key]);
			}
			if (this._checkDates) {
				row[key] = this._maybeToDate(lookupKey, row[key]);
			}
			if (this._checkColors) {
				row[key] = this._maybeToColor(lookupKey, row[key]);
			}
			if (this._checkDeep && (<any>this).getPrivate("deepFields", []).indexOf(lookupKey) !== -1 && $type.isObject(row[key])) {
				this.processRow(row[key], lookupKey + ".");
			}
		});
	}

	protected _maybeToNumber(field: string, value: any): any {
		if (this.get("numericFields")!.indexOf(field) !== -1) {
			return $type.toNumber(value);
		}
		return value;
	}

	protected _maybeToDate(field: string, value: any): any {
		if (this.get("dateFields")!.indexOf(field) !== -1) {
			return this._root.dateFormatter.parse(value, this.get("dateFormat", "")).getTime();
		}
		return value;
	}

	protected _maybeToEmpty(value: any): any {
		if ((value == null || value === "") && this.get("emptyAs") != null) {
			return this.get("emptyAs");
		}
		return value;
	}

	protected _maybeToColor(field: string, value: any): any {
		if (this.get("colorFields")!.indexOf(field) !== -1) {
			return Color.fromAny(value);
		}
		return value;
	}

}
