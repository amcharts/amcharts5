/**
 * A write-only XLSX module for data export.
 *
 * It follows the SheetJS API and workbook object, so code written for
 * `event.xlsx` and `getXLSXLib()` keeps working. Reading, other file formats
 * and some workbook features aren't supported: using them logs a console
 * warning instead.
 *
 * Written from the Office Open XML specification (ECMA-376).
 *
 * @ignore
 */

export interface ICellAddress {
	r: number;
	c: number;
}

export interface IRange {
	s: ICellAddress;
	e: ICellAddress;
}

export interface ICell {
	v?: any;
	t?: "n" | "s" | "b" | "d" | "e" | "z";
	w?: string;
	z?: string | number;
	f?: string;
	l?: { Target: string, Tooltip?: string };
	[key: string]: any;
}

export interface IWorkSheet {
	"!ref"?: string;
	"!cols"?: Array<{ wch?: number, wpx?: number, width?: number, hidden?: boolean } | null | undefined>;
	"!rows"?: Array<{ hpt?: number, hpx?: number, hidden?: boolean } | null | undefined>;
	"!merges"?: IRange[];
	[key: string]: any;
}

export interface IWorkBook {
	SheetNames: string[];
	Sheets: { [name: string]: IWorkSheet };
	Props?: { [key: string]: any };
	[key: string]: any;
}

export interface ISheetOptions {
	origin?: number | string | ICellAddress;
	dateNF?: string;
	cellDates?: boolean;
	sheetStubs?: boolean;
	nullError?: boolean;
	UTC?: boolean;
	header?: string[];
	skipHeader?: boolean;
	[key: string]: any;
}

export interface IWriteOptions {
	type?: "base64" | "binary" | "string" | "buffer" | "array" | "file";
	bookType?: string;
	file?: string;
	Props?: { [key: string]: any };
	[key: string]: any;
}

export const version = "amcharts";

const warned: { [message: string]: boolean } = {};

function warn(message: string): void {
	if (!warned[message]) {
		warned[message] = true;
		console.warn("amCharts XLSX: " + message);
	}
}

function unsupported<T>(name: string, result: (...args: any[]) => T): (...args: any[]) => T {
	return function(...args: any[]) {
		warn(name + "() isn't supported and does nothing.");
		return result(...args);
	};
}

function unsupportedObject(name: string): any {
	return new Proxy({}, {
		get(_target, key) {
			// Keys that inspecting or awaiting the object reads
			if (typeof key != "string" || ["then", "toJSON", "constructor", "valueOf", "toString", "$$typeof", "nodeType"].indexOf(key) != -1) {
				return undefined;
			}
			warn(name + "." + key + " isn't supported.");
			return () => undefined;
		}
	});
}

function setOwn(target: any, key: string, value: any): void {
	// A plain assignment to "__proto__" would replace the prototype
	Object.defineProperty(target, key, { value: value, writable: true, enumerable: true, configurable: true });
}


/**
 * ==========================================================================
 * Cell addresses
 * ==========================================================================
 */

function encode_col(col: number): string {
	let s = "";
	for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) {
		s = String.fromCharCode(65 + (n - 1) % 26) + s;
	}
	return s;
}

function encode_row(row: number): string {
	return "" + (row + 1);
}

function encode_cell(cell: ICellAddress): string {
	return encode_col(cell.c) + encode_row(cell.r);
}

function encode_range(s: ICellAddress | IRange, e?: ICellAddress): string {
	if (e === undefined) {
		const range = s as IRange;
		s = range.s;
		e = range.e;
	}
	const start = encode_cell(s as ICellAddress);
	const end = encode_cell(e);
	return start == end ? start : start + ":" + end;
}

function decode_col(col: string): number {
	const s = col.replace(/\$/g, "").toUpperCase();
	let n = 0;
	for (let i = 0; i < s.length; i++) {
		n = n * 26 + s.charCodeAt(i) - 64;
	}
	return n - 1;
}

function decode_row(row: string): number {
	return parseInt(row.replace(/\$/g, ""), 10) - 1;
}

function split_cell(cell: string): string[] {
	const m = /^(\$?[A-Za-z]*)(\$?\d*)/.exec(cell)!;
	return [m[1], m[2]];
}

function decode_cell(cell: string): ICellAddress {
	const parts = split_cell(cell);
	return { c: decode_col(parts[0]), r: decode_row(parts[1]) };
}

function decode_range(range: string): IRange {
	const i = range.indexOf(":");
	if (i == -1) {
		return { s: decode_cell(range), e: decode_cell(range) };
	}
	return { s: decode_cell(range.slice(0, i)), e: decode_cell(range.slice(i + 1)) };
}


/**
 * ==========================================================================
 * Dates and number formats
 * ==========================================================================
 */

const DAY = 86400000;
const EPOCH = Date.UTC(1899, 11, 30);

/**
 * Excel's serial number for a time whose UTC parts are the wall-clock time.
 */
function serial(time: number): number {
	let n = (time - EPOCH) / DAY;
	// Excel counts 29 February 1900, which didn't exist
	if (n < 61) {
		n -= 1;
	}
	return n;
}

/**
 * A local date as a date whose UTC parts are its wall-clock time.
 */
function localToUTC(date: Date): Date {
	const utc = new Date(Date.UTC(2000, date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()));
	utc.setUTCFullYear(date.getFullYear());
	return utc;
}

/**
 * Formats built into Excel (ECMA-376 Part 1, 18.8.30)
 */
const builtInFormats: { [id: number]: string } = {
	0: "General", 1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 9: "0%", 10: "0.00%", 11: "0.00E+00",
	12: "# ?/?", 13: "# ??/??", 14: "m/d/yy", 15: "d-mmm-yy", 16: "d-mmm", 17: "mmm-yy", 18: "h:mm AM/PM",
	19: "h:mm:ss AM/PM", 20: "h:mm", 21: "h:mm:ss", 22: "m/d/yy h:mm", 37: "#,##0 ;(#,##0)",
	38: "#,##0 ;[Red](#,##0)", 39: "#,##0.00;(#,##0.00)", 40: "#,##0.00;[Red](#,##0.00)", 45: "mm:ss",
	46: "[h]:mm:ss", 47: "mmss.0", 48: "##0.0E+0", 49: "@"
};

const builtInFormatIds: { [format: string]: number } = { "mm-dd-yy": 14 };
for (const id in builtInFormats) {
	builtInFormatIds[builtInFormats[id]] = +id;
}


/**
 * ==========================================================================
 * Building sheets
 * ==========================================================================
 */

function sheet_new(options?: ISheetOptions): IWorkSheet {
	if (options && options.dense) {
		warn("dense sheets aren't supported, a regular sheet is used.");
	}
	return {};
}

function makeCell(value: any, options: ISheetOptions): ICell | undefined {
	if (value === undefined) {
		return undefined;
	}
	if (value === null) {
		if (options.nullError) {
			return { t: "e", v: 0 };
		}
		return options.sheetStubs ? { t: "z", v: null } : undefined;
	}
	if (value instanceof Date) {
		const date = options.UTC ? value : localToUTC(value);
		const z = options.dateNF || builtInFormats[14];
		if (options.cellDates) {
			return { t: "d", v: date, z: z };
		}
		return { t: "n", v: serial(date.getTime()), z: z };
	}
	switch (typeof value) {
		case "number":
			return { t: "n", v: value };
		case "boolean":
			return { t: "b", v: value };
		case "string":
			return { t: "s", v: value };
		case "object":
			// Already a cell object
			return value;
	}
	return { t: "s", v: "" + value };
}

function resolveOrigin(ws: IWorkSheet, origin: ISheetOptions["origin"]): ICellAddress {
	if (origin == null) {
		return { r: 0, c: 0 };
	}
	if (typeof origin == "number") {
		if (origin == -1) {
			return { r: ws["!ref"] ? decode_range(ws["!ref"]).e.r + 1 : 0, c: 0 };
		}
		return { r: origin, c: 0 };
	}
	if (typeof origin == "string") {
		return decode_cell(origin);
	}
	return { r: origin.r, c: origin.c };
}

function sheet_add_aoa(ws: IWorkSheet | null | undefined, data: any[][], options?: ISheetOptions): IWorkSheet {
	const o = options || {};
	const sheet: IWorkSheet = ws || sheet_new(o);
	const origin = resolveOrigin(sheet, o.origin);
	// As in SheetJS, a new sheet's range starts at A1, and null values extend
	// it even when they don't make a cell
	let changed = !!sheet["!ref"];
	const range: IRange = changed ? decode_range(sheet["!ref"]!) : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };

	for (let r = 0; r < data.length; r++) {
		const row = data[r];
		if (!row) {
			continue;
		}
		for (let c = 0; c < row.length; c++) {
			const value = row[c];
			if (value === undefined) {
				continue;
			}
			const address = { r: origin.r + r, c: origin.c + c };
			range.s.r = Math.min(range.s.r, address.r);
			range.s.c = Math.min(range.s.c, address.c);
			range.e.r = Math.max(range.e.r, address.r);
			range.e.c = Math.max(range.e.c, address.c);
			changed = true;
			const cell = makeCell(value, o);
			if (cell) {
				setOwn(sheet, encode_cell(address), cell);
			}
		}
	}

	if (changed) {
		sheet["!ref"] = encode_range(range);
	}
	return sheet;
}

function aoa_to_sheet(data: any[][], options?: ISheetOptions): IWorkSheet {
	return sheet_add_aoa(null, data, options);
}

function sheet_add_json(ws: IWorkSheet | null | undefined, data: any[], options?: ISheetOptions): IWorkSheet {
	const o = options || {};
	const header: string[] = (o.header || []).slice();
	const known: { [key: string]: boolean } = Object.create(null);
	header.forEach((key) => known[key] = true);

	const rows: any[][] = [];
	data.forEach((item) => {
		const row: any[] = [];
		Object.keys(item || {}).forEach((key) => {
			if (!known[key]) {
				known[key] = true;
				header.push(key);
			}
		});
		header.forEach((key, i) => {
			if (item && Object.prototype.hasOwnProperty.call(item, key)) {
				const value = item[key];
				// SheetJS keeps null object values as empty cells
				row[i] = value === null && !o.nullError ? { t: "z", v: null } : value;
			}
		});
		rows.push(row);
	});

	if (!o.skipHeader) {
		rows.unshift(header);
	}

	// Gaps in a row skip cells, as for arrays
	return sheet_add_aoa(ws, rows, o);
}

function json_to_sheet(data: any[], options?: ISheetOptions): IWorkSheet {
	return sheet_add_json(null, data, options);
}

function sheet_get_cell(ws: IWorkSheet, address: string | ICellAddress): ICell {
	const ref = typeof address == "string" ? address : encode_cell(address);
	if (!Object.prototype.hasOwnProperty.call(ws, ref)) {
		setOwn(ws, ref, { t: "z" });
	}
	return ws[ref];
}


/**
 * ==========================================================================
 * Workbooks and cells
 * ==========================================================================
 */

function checkSheetName(name: string): void {
	if (name.length > 31) {
		throw new Error("Sheet name cannot exceed 31 chars");
	}
	if (name.charAt(0) == "'" || name.charAt(name.length - 1) == "'") {
		throw new Error("Sheet name cannot start or end with apostrophe (')");
	}
	if (name.toLowerCase() == "history") {
		throw new Error("Sheet name cannot be 'History'");
	}
	if (/[:\\\/?*\[\]]/.test(name)) {
		throw new Error("Sheet name cannot contain : \\ / ? * [ ]");
	}
	if (name == "") {
		throw new Error("Sheet name cannot be blank");
	}
}

function hasSheet(wb: IWorkBook, name: string): boolean {
	const lower = name.toLowerCase();
	return wb.SheetNames.some((existing) => existing.toLowerCase() == lower);
}

function book_new(ws?: IWorkSheet, name?: string): IWorkBook {
	const wb: IWorkBook = { SheetNames: [], Sheets: {} };
	if (ws) {
		book_append_sheet(wb, ws, name);
	}
	return wb;
}

function book_append_sheet(wb: IWorkBook, ws: IWorkSheet, name?: string, roll?: boolean): string {
	let sheetName = name;
	if (sheetName == null || (roll && hasSheet(wb, sheetName))) {
		const m = /^(.*?)(\d*)$/.exec(sheetName == null ? "Sheet" : sheetName)!;
		const base = m[1];
		let n = m[2] ? +m[2] : 0;
		do {
			sheetName = base + (++n);
		} while (hasSheet(wb, sheetName));
	}
	checkSheetName(sheetName);
	if (hasSheet(wb, sheetName)) {
		throw new Error("Worksheet with name |" + sheetName + "| already exists!");
	}
	wb.SheetNames.push(sheetName);
	setOwn(wb.Sheets, sheetName, ws);
	return sheetName;
}

function cell_set_number_format(cell: ICell, format: string | number): ICell {
	cell.z = format;
	return cell;
}

function cell_set_hyperlink(cell: ICell, target?: string, tooltip?: string): ICell {
	if (!target) {
		delete cell.l;
	}
	else {
		cell.l = { Target: target };
		if (tooltip) {
			cell.l.Tooltip = tooltip;
		}
	}
	return cell;
}

function cell_set_internal_link(cell: ICell, range: string, tooltip?: string): ICell {
	return cell_set_hyperlink(cell, "#" + range, tooltip);
}


/**
 * ==========================================================================
 * XML
 * ==========================================================================
 */

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const NS_PKG_REL = "http://schemas.openxmlformats.org/package/2006/relationships";
const CT = "application/vnd.openxmlformats-";

function xmlChars(value: string): string {
	return value
		// Unpaired surrogates aren't allowed in XML
		.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, (m) => m.length == 2 ? m : "\uFFFD")
		.replace(/[&<>"]/g, (c) => c == "&" ? "&amp;" : c == "<" ? "&lt;" : c == ">" ? "&gt;" : "&quot;");
}

/**
 * Escapes cell text. Characters XML can't hold are written the way Excel
 * writes them, as _xHHHH_, so text that already looks like that is escaped too.
 */
function escapeText(value: string): string {
	return xmlChars(value
		.replace(/_[xX][0-9A-Fa-f]{4}_/g, (m) => "_x005F" + m)
		.replace(/[\u0000-\u0008\u000B\u000C\u000D\u000E-\u001F\uFFFE\uFFFF]/g, (c) => "_x" + ("000" + c.charCodeAt(0).toString(16).toUpperCase()).slice(-4) + "_"));
}

function escapeAttr(value: any): string {
	return xmlChars(("" + value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ""))
		.replace(/[\t\n\r]/g, (c) => "&#" + c.charCodeAt(0) + ";");
}

function escapeXml(value: any): string {
	return xmlChars(("" + value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ""));
}

const errorCodes: { [code: number]: string } = {
	0x00: "#NULL!", 0x07: "#DIV/0!", 0x0F: "#VALUE!", 0x17: "#REF!", 0x1D: "#NAME?", 0x24: "#NUM!", 0x2A: "#N/A", 0x2B: "#GETTING_DATA"
};

class Styles {
	public formats: { [format: string]: number } = {};
	public custom: string[] = [];
	public xfs: number[] = [0];

	public index(format: string | number | undefined): number {
		if (format == null || format === "" || format === 0 || format == "General") {
			return 0;
		}
		const key = "" + format;
		if (this.formats[key] === undefined) {
			let id: number;
			if (typeof format == "number") {
				id = format;
			}
			else if (builtInFormatIds[format] !== undefined) {
				id = builtInFormatIds[format];
			}
			else {
				id = 164 + this.custom.length;
				this.custom.push(format);
			}
			this.formats[key] = this.xfs.length;
			this.xfs.push(id);
		}
		return this.formats[key];
	}

	public xml(): string {
		const numFmts = this.custom.length ? '<numFmts count="' + this.custom.length + '">' + this.custom.map((format, i) => '<numFmt numFmtId="' + (164 + i) + '" formatCode="' + escapeAttr(format) + '"/>').join("") + "</numFmts>" : "";
		return XML + '<styleSheet xmlns="' + NS_MAIN + '">' + numFmts +
			'<fonts count="1"><font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font></fonts>' +
			'<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
			'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
			'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
			'<cellXfs count="' + this.xfs.length + '">' + this.xfs.map((id, i) => '<xf numFmtId="' + id + '" fontId="0" fillId="0" borderId="0" xfId="0"' + (i ? ' applyNumberFormat="1"' : "") + "/>").join("") + "</cellXfs>" +
			'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
	}
}

class SharedStrings {
	public list: string[] = [];
	public indexes: { [value: string]: number } = Object.create(null);
	public count = 0;

	public index(value: string): number {
		this.count++;
		let i = this.indexes[value];
		if (i === undefined) {
			i = this.indexes[value] = this.list.length;
			this.list.push(value);
		}
		return i;
	}

	public xml(): string {
		return XML + '<sst xmlns="' + NS_MAIN + '" count="' + this.count + '" uniqueCount="' + this.list.length + '">' +
			this.list.map((value) => '<si><t xml:space="preserve">' + escapeText(value) + "</t></si>").join("") + "</sst>";
	}
}

function toDate(value: any): Date | undefined {
	const date = value instanceof Date ? value : new Date(value);
	return isNaN(date.getTime()) ? undefined : date;
}

/**
 * Column width in Excel's units, for Calibri 11 (7 pixels a digit)
 */
function columnWidth(col: { wch?: number, wpx?: number, width?: number }): number | undefined {
	if (col.width != null) {
		return col.width;
	}
	let chars = col.wch;
	if (chars == null && col.wpx != null) {
		chars = Math.floor((col.wpx - 5) / 7 * 100 + 0.5) / 100;
	}
	if (chars == null) {
		return undefined;
	}
	return Math.floor((chars * 7 + 5) / 7 * 256) / 256;
}

function cellXml(ref: string, cell: ICell, styles: Styles, strings: SharedStrings): string {
	let value = cell.v;
	let type = cell.t;
	if (type === undefined) {
		type = value instanceof Date ? "d" : typeof value == "number" ? "n" : typeof value == "boolean" ? "b" : value == null ? "z" : "s";
	}

	if (cell.F || cell.D) {
		warn("array formulas (F, D) aren't supported, a regular formula is written.");
	}
	if (cell.c) {
		warn("comments (c) aren't supported and are left out.");
	}

	let formula = "";
	if (cell.f != null && cell.f !== "") {
		formula = "<f>" + escapeXml(("" + cell.f).replace(/^=/, "")) + "</f>";
	}

	let format = cell.z;
	let attrs = "";
	let content = "";

	switch (type) {
		case "z":
			break;
		case "b":
			attrs = ' t="b"';
			content = "<v>" + (value ? 1 : 0) + "</v>";
			break;
		case "e": {
			const text = typeof value == "string" ? value : (errorCodes[value] || "#N/A");
			attrs = ' t="e"';
			content = "<v>" + escapeXml(text) + "</v>";
			break;
		}
		case "d": {
			const date = toDate(value);
			if (date) {
				content = "<v>" + serial(date.getTime()) + "</v>";
				if (format == null) {
					format = 14;
				}
			}
			break;
		}
		case "n": {
			const n = +value;
			if (value == null || value === "") {
				break;
			}
			if (isNaN(n)) {
				attrs = ' t="e"';
				content = "<v>#NUM!</v>";
			}
			else if (!isFinite(n)) {
				attrs = ' t="e"';
				content = "<v>#DIV/0!</v>";
			}
			else {
				content = "<v>" + n + "</v>";
			}
			break;
		}
		default:
			if (value != null) {
				if (formula) {
					// A formula's cached text result
					attrs = ' t="str"';
					content = "<v>" + escapeText("" + value) + "</v>";
				}
				else {
					attrs = ' t="s"';
					content = "<v>" + strings.index("" + value) + "</v>";
				}
			}
	}

	if (!formula && !content) {
		return "";
	}

	const style = styles.index(format);
	return '<c r="' + ref + '"' + (style ? ' s="' + style + '"' : "") + attrs + ">" + formula + content + "</c>";
}

interface ISheetPart {
	xml: string;
	rels?: string;
}

function sheetXml(ws: IWorkSheet, styles: Styles, strings: SharedStrings): ISheetPart {
	if (ws["!autofilter"]) {
		warn("!autofilter isn't supported and is left out.");
	}
	if (ws["!protect"]) {
		warn("!protect isn't supported and is left out.");
	}
	if (ws["!margins"]) {
		warn("!margins aren't supported and are left out.");
	}

	const range = ws["!ref"] ? decode_range(ws["!ref"]) : undefined;
	const rows: { [row: number]: Array<[number, string, ICell]> } = {};
	const links: string[] = [];
	const rels: string[] = [];

	if (range) {
		Object.keys(ws).forEach((ref) => {
			const m = /^([A-Z]+)(\d+)$/.exec(ref);
			const cell = ws[ref];
			if (!m || !cell || typeof cell != "object") {
				return;
			}
			const r = +m[2] - 1;
			const c = decode_col(m[1]);
			// Like SheetJS, only cells within !ref are written
			if (r < range.s.r || r > range.e.r || c < range.s.c || c > range.e.c) {
				return;
			}
			(rows[r] = rows[r] || []).push([c, ref, cell]);
		});
	}

	const rowProps = ws["!rows"] || [];
	const rowIndexes: { [row: number]: boolean } = {};
	Object.keys(rows).forEach((r) => rowIndexes[+r] = true);
	rowProps.forEach((props, r) => {
		if (props) {
			rowIndexes[r] = true;
		}
	});

	const body = Object.keys(rowIndexes).map(Number).sort((a, b) => a - b).map((r) => {
		const cells = (rows[r] || []).sort((a, b) => a[0] - b[0]).map(([, ref, cell]) => {
			const xml = cellXml(ref, cell, styles, strings);
			if (xml && cell.l && cell.l.Target) {
				const target = "" + cell.l.Target;
				const tooltip = cell.l.Tooltip ? ' tooltip="' + escapeAttr(cell.l.Tooltip) + '"' : "";
				if (target.charAt(0) == "#") {
					links.push('<hyperlink ref="' + ref + '" location="' + escapeAttr(target.slice(1)) + '"' + tooltip + "/>");
				}
				else {
					const id = "rId" + (rels.length + 1);
					rels.push('<Relationship Id="' + id + '" Type="' + NS_REL + '/hyperlink" Target="' + escapeAttr(target) + '" TargetMode="External"/>');
					links.push('<hyperlink ref="' + ref + '" r:id="' + id + '"' + tooltip + "/>");
				}
			}
			return xml;
		}).join("");

		let attrs = "";
		const props = rowProps[r];
		if (props) {
			const height = props.hpt != null ? props.hpt : props.hpx != null ? props.hpx * 0.75 : undefined;
			if (height != null) {
				attrs += ' ht="' + height + '" customHeight="1"';
			}
			if (props.hidden) {
				attrs += ' hidden="1"';
			}
		}
		return '<row r="' + (r + 1) + '"' + attrs + ">" + cells + "</row>";
	}).join("");

	let cols = "";
	(ws["!cols"] || []).forEach((col, i) => {
		if (!col) {
			return;
		}
		const width = columnWidth(col);
		if (width == null && !col.hidden) {
			return;
		}
		cols += '<col min="' + (i + 1) + '" max="' + (i + 1) + '"' + (width != null ? ' width="' + width + '" customWidth="1"' : "") + (col.hidden ? ' hidden="1"' : "") + "/>";
	});

	const merges = (ws["!merges"] || []).map((merge) => '<mergeCell ref="' + encode_range(merge) + '"/>');

	const xml = XML + '<worksheet xmlns="' + NS_MAIN + '" xmlns:r="' + NS_REL + '">' +
		'<dimension ref="' + (range ? encode_range(range) : "A1") + '"/>' +
		'<sheetViews><sheetView workbookViewId="0"/></sheetViews>' +
		(cols ? "<cols>" + cols + "</cols>" : "") +
		(body ? "<sheetData>" + body + "</sheetData>" : "<sheetData/>") +
		(merges.length ? '<mergeCells count="' + merges.length + '">' + merges.join("") + "</mergeCells>" : "") +
		(links.length ? "<hyperlinks>" + links.join("") + "</hyperlinks>" : "") +
		// No "number stored as text" markers on cells like "1,234"
		(range ? '<ignoredErrors><ignoredError numberStoredAsText="1" sqref="' + encode_range(range) + '"/></ignoredErrors>' : "") +
		"</worksheet>";

	return {
		xml: xml,
		rels: rels.length ? XML + '<Relationships xmlns="' + NS_PKG_REL + '">' + rels.join("") + "</Relationships>" : undefined
	};
}

function isoDate(value: any): string | undefined {
	const date = toDate(value);
	return date ? date.toISOString().replace(/\.\d{3}Z$/, "Z") : undefined;
}

function corePropsXml(props: { [key: string]: any }): string {
	const parts: string[] = [];
	const text = (tag: string, value: any) => {
		if (value != null && value !== "") {
			parts.push("<" + tag + ">" + escapeXml(value) + "</" + tag + ">");
		}
	};
	const date = (tag: string, value: any) => {
		const iso = value != null ? isoDate(value) : undefined;
		if (iso) {
			parts.push("<" + tag + ' xsi:type="dcterms:W3CDTF">' + iso + "</" + tag + ">");
		}
	};
	text("dc:title", props.Title);
	text("dc:subject", props.Subject);
	text("dc:creator", props.Author);
	text("cp:keywords", props.Keywords);
	text("dc:description", props.Comments);
	text("cp:lastModifiedBy", props.LastAuthor);
	text("cp:category", props.Category);
	date("dcterms:created", props.CreatedDate);
	date("dcterms:modified", props.ModifiedDate);
	return XML + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' + parts.join("") + "</cp:coreProperties>";
}

function appPropsXml(props: { [key: string]: any }): string {
	let parts = "";
	if (props.Manager) {
		parts += "<Manager>" + escapeXml(props.Manager) + "</Manager>";
	}
	if (props.Company) {
		parts += "<Company>" + escapeXml(props.Company) + "</Company>";
	}
	return XML + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' + parts + "</Properties>";
}


/**
 * ==========================================================================
 * ZIP
 * ==========================================================================
 */

let crcTable: Int32Array | undefined;

function crc32(bytes: Uint8Array): number {
	if (!crcTable) {
		crcTable = new Int32Array(256);
		for (let n = 0; n < 256; n++) {
			let c = n;
			for (let k = 0; k < 8; k++) {
				c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
			}
			crcTable[n] = c;
		}
	}
	let crc = -1;
	for (let i = 0; i < bytes.length; i++) {
		crc = crcTable[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
	}
	return ~crc >>> 0;
}

function utf8(value: string): Uint8Array {
	return new TextEncoder().encode(value);
}

/**
 * An uncompressed ZIP archive, as SheetJS writes by default
 */
function zip(files: Array<[string, string]>): Uint8Array {
	const entries = files.map(([name, content]) => {
		const data = utf8(content);
		return { name: utf8(name), data: data, crc: crc32(data) };
	});

	let size = 22;
	entries.forEach((entry) => size += 30 + 46 + entry.name.length * 2 + entry.data.length);

	const out = new Uint8Array(size);
	const view = new DataView(out.buffer);
	let pos = 0;
	const offsets: number[] = [];

	// 1 January 1980, the earliest date ZIP can hold
	const header = (signature: number, entry: typeof entries[0], central: boolean) => {
		view.setUint32(pos, signature, true); pos += 4;
		if (central) {
			view.setUint16(pos, 20, true); pos += 2;
		}
		view.setUint16(pos, 20, true);
		view.setUint16(pos + 2, 0x0800, true);
		view.setUint16(pos + 4, 0, true);
		view.setUint16(pos + 6, 0, true);
		view.setUint16(pos + 8, 0x21, true);
		view.setUint32(pos + 10, entry.crc, true);
		view.setUint32(pos + 14, entry.data.length, true);
		view.setUint32(pos + 18, entry.data.length, true);
		view.setUint16(pos + 22, entry.name.length, true);
		view.setUint16(pos + 24, 0, true);
		pos += 26;
	};

	entries.forEach((entry) => {
		offsets.push(pos);
		header(0x04034b50, entry, false);
		out.set(entry.name, pos); pos += entry.name.length;
		out.set(entry.data, pos); pos += entry.data.length;
	});

	const centralStart = pos;
	entries.forEach((entry, i) => {
		header(0x02014b50, entry, true);
		// Comment length, disk, internal and external attributes, offset
		view.setUint16(pos, 0, true);
		view.setUint16(pos + 2, 0, true);
		view.setUint16(pos + 4, 0, true);
		view.setUint32(pos + 6, 0, true);
		view.setUint32(pos + 10, offsets[i], true);
		pos += 14;
		out.set(entry.name, pos); pos += entry.name.length;
	});

	view.setUint32(pos, 0x06054b50, true);
	view.setUint16(pos + 8, entries.length, true);
	view.setUint16(pos + 10, entries.length, true);
	view.setUint32(pos + 12, pos - centralStart, true);
	view.setUint32(pos + 16, centralStart, true);

	return out;
}


/**
 * ==========================================================================
 * Writing
 * ==========================================================================
 */

function checkWriteOptions(wb: IWorkBook, o: IWriteOptions): void {
	if (o.bookType && o.bookType != "xlsx") {
		warn('bookType "' + o.bookType + '" isn\'t supported, XLSX is written.');
	}
	if (o.compression) {
		warn("compression isn't supported, the file is written uncompressed.");
	}
	["codepage", "numbers", "themeXLSX"].forEach((key) => {
		if (o[key] != null) {
			warn(key + " isn't supported and is ignored.");
		}
	});
	if (wb.vbaraw) {
		warn("macros (vbaraw) aren't supported and are left out.");
	}
	if (wb.Custprops) {
		warn("Custprops aren't supported and are left out.");
	}
	if (wb.Workbook) {
		warn("Workbook (defined names, views, sheet visibility, date1904) isn't supported and is left out.");
	}
}

function writeBytes(wb: IWorkBook, o: IWriteOptions): Uint8Array {
	if (!wb || !wb.SheetNames || !wb.SheetNames.length) {
		throw new Error("Workbook is empty");
	}
	checkWriteOptions(wb, o);

	const seen: { [name: string]: boolean } = Object.create(null);
	wb.SheetNames.forEach((name) => {
		checkSheetName(name);
		const lower = name.toLowerCase();
		if (seen[lower]) {
			throw new Error("Duplicate Sheet Name: " + name);
		}
		seen[lower] = true;
		if (!wb.Sheets || !Object.prototype.hasOwnProperty.call(wb.Sheets, name)) {
			throw new Error("Sheet not found: " + name);
		}
	});

	const styles = new Styles();
	const strings = new SharedStrings();
	const files: Array<[string, string]> = [];
	const overrides: string[] = [];
	const override = (part: string, type: string) => overrides.push('<Override PartName="/' + part + '" ContentType="' + type + '"/>');

	const sheets = wb.SheetNames.map((name) => sheetXml(wb.Sheets[name], styles, strings));

	const props: { [key: string]: any } = {};
	[wb.Props, o.Props].forEach((source) => {
		if (source) {
			Object.keys(source).forEach((key) => props[key] = source[key]);
		}
	});
	const hasApp = !!(props.Company || props.Manager);

	const rootRels = '<Relationship Id="rId1" Type="' + NS_REL + '/officeDocument" Target="xl/workbook.xml"/>' +
		'<Relationship Id="rId2" Type="' + NS_PKG_REL + '/metadata/core-properties" Target="docProps/core.xml"/>' +
		(hasApp ? '<Relationship Id="rId3" Type="' + NS_REL + '/extended-properties" Target="docProps/app.xml"/>' : "");

	const n = sheets.length;
	const workbookRels = wb.SheetNames.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + NS_REL + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("") +
		'<Relationship Id="rId' + (n + 1) + '" Type="' + NS_REL + '/styles" Target="styles.xml"/>' +
		(strings.list.length ? '<Relationship Id="rId' + (n + 2) + '" Type="' + NS_REL + '/sharedStrings" Target="sharedStrings.xml"/>' : "");

	files.push(["_rels/.rels", XML + '<Relationships xmlns="' + NS_PKG_REL + '">' + rootRels + "</Relationships>"]);
	files.push(["docProps/core.xml", corePropsXml(props)]);
	override("docProps/core.xml", CT + "package.core-properties+xml");
	if (hasApp) {
		files.push(["docProps/app.xml", appPropsXml(props)]);
		override("docProps/app.xml", CT + "officedocument.extended-properties+xml");
	}

	files.push(["xl/workbook.xml", XML + '<workbook xmlns="' + NS_MAIN + '" xmlns:r="' + NS_REL + '"><bookViews><workbookView/></bookViews><sheets>' +
		wb.SheetNames.map((name, i) => '<sheet name="' + escapeAttr(name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join("") + "</sheets></workbook>"]);
	override("xl/workbook.xml", CT + "officedocument.spreadsheetml.sheet.main+xml");
	files.push(["xl/_rels/workbook.xml.rels", XML + '<Relationships xmlns="' + NS_PKG_REL + '">' + workbookRels + "</Relationships>"]);

	sheets.forEach((sheet, i) => {
		const part = "xl/worksheets/sheet" + (i + 1) + ".xml";
		files.push([part, sheet.xml]);
		override(part, CT + "officedocument.spreadsheetml.worksheet+xml");
		if (sheet.rels) {
			files.push(["xl/worksheets/_rels/sheet" + (i + 1) + ".xml.rels", sheet.rels]);
		}
	});

	files.push(["xl/styles.xml", styles.xml()]);
	override("xl/styles.xml", CT + "officedocument.spreadsheetml.styles+xml");
	if (strings.list.length) {
		files.push(["xl/sharedStrings.xml", strings.xml()]);
		override("xl/sharedStrings.xml", CT + "officedocument.spreadsheetml.sharedStrings+xml");
	}

	files.unshift(["[Content_Types].xml", XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
		'<Default Extension="rels" ContentType="' + CT + 'package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
		overrides.join("") + "</Types>"]);

	return zip(files);
}

function binaryString(bytes: Uint8Array): string {
	let s = "";
	for (let i = 0; i < bytes.length; i += 0x8000) {
		s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000) as any);
	}
	return s;
}

function base64(bytes: Uint8Array): string {
	const B: any = (globalThis as any).Buffer;
	if (typeof btoa == "undefined" && B) {
		return B.from(bytes).toString("base64");
	}
	return btoa(binaryString(bytes));
}

function write(wb: IWorkBook, options?: IWriteOptions): any {
	const o = options || {};
	if (o.type == "file") {
		return writeFile(wb, o.file || "SheetJS.xlsx", o);
	}
	const bytes = writeBytes(wb, o);
	switch (o.type) {
		case "array":
			return bytes.buffer;
		case "buffer": {
			const B: any = (globalThis as any).Buffer;
			return B ? B.from(bytes.buffer) : bytes;
		}
		case "binary":
		case "string":
			return binaryString(bytes);
		default:
			return base64(bytes);
	}
}

function writeFile(wb: IWorkBook, filename: string, options?: IWriteOptions): void {
	const o: IWriteOptions = {};
	Object.keys(options || {}).forEach((key) => o[key] = options![key]);
	const ext = (/\.([^.]+)$/.exec(filename) || [])[1];
	if (!o.bookType && ext && ext.toLowerCase() != "xlsx") {
		o.bookType = ext.toLowerCase();
	}
	const bytes = writeBytes(wb, o);

	if (typeof document == "undefined" || typeof URL == "undefined" || !URL.createObjectURL) {
		warn("writeFile() needs a browser; use write() instead.");
		return;
	}
	const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	setTimeout(() => URL.revokeObjectURL(url), 60000);
}


/**
 * ==========================================================================
 * The module
 * ==========================================================================
 */

const toEmptyArray = () => [];
const toEmptyString = () => "";
const toNothing = () => undefined;
const toFirst = (first: any) => first;

export const utils = {
	encode_col, encode_row, encode_cell, encode_range,
	decode_col, decode_row, decode_cell, decode_range, split_cell,
	sheet_new, sheet_add_aoa, sheet_add_json, aoa_to_sheet, json_to_sheet, sheet_get_cell,
	book_new, book_append_sheet,
	cell_set_number_format, cell_set_hyperlink, cell_set_internal_link,
	consts: { SHEET_VISIBLE: 0, SHEET_HIDDEN: 1, SHEET_VERY_HIDDEN: 2 },

	format_cell: unsupported("utils.format_cell", (cell?: ICell) => cell ? (cell.w != null ? cell.w : cell.v != null ? "" + cell.v : "") : ""),
	sheet_add_dom: unsupported("utils.sheet_add_dom", toFirst),
	table_to_sheet: unsupported("utils.table_to_sheet", () => sheet_new()),
	table_to_book: unsupported("utils.table_to_book", () => book_new()),
	sheet_to_csv: unsupported("utils.sheet_to_csv", toEmptyString),
	sheet_to_txt: unsupported("utils.sheet_to_txt", toEmptyString),
	sheet_to_json: unsupported("utils.sheet_to_json", toEmptyArray),
	sheet_to_html: unsupported("utils.sheet_to_html", toEmptyString),
	sheet_to_formulae: unsupported("utils.sheet_to_formulae", toEmptyArray),
	sheet_to_row_object_array: unsupported("utils.sheet_to_row_object_array", toEmptyArray),
	book_set_sheet_visibility: unsupported("utils.book_set_sheet_visibility", toNothing),
	cell_add_comment: unsupported("utils.cell_add_comment", toNothing),
	sheet_set_array_formula: unsupported("utils.sheet_set_array_formula", toFirst)
};

export const writeXLSX = write;
export const writeFileXLSX = writeFile;
export const writeFileSync = writeFile;
export { write, writeFile };

export const writeFileAsync = unsupported("writeFileAsync", toNothing);
export const read = unsupported("read", () => book_new());
export const readFile = unsupported("readFile", () => book_new());
export const readFileSync = readFile;
export const set_cptable = unsupported("set_cptable", toNothing);
export const set_fs = unsupported("set_fs", toNothing);
export const SSF = unsupportedObject("SSF");
export const CFB = unsupportedObject("CFB");
export const stream = unsupportedObject("stream");

export default {
	version, utils, write, writeXLSX, writeFile, writeFileXLSX, writeFileSync, writeFileAsync,
	read, readFile, readFileSync, set_cptable, set_fs, SSF, CFB, stream
};
