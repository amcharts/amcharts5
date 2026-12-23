/**
 * Checks an amCharts JSON config the way the JSON plugin reads it, without
 * building it, and says what is wrong in plain words, for a person or an AI
 * to correct.
 */
import { Model, VALUE_TYPES, an, isObject, own } from "./Model";
import type { Schema } from "./Model";
import { schema as builtIn } from "./Schema";

export interface ICheckOptions {
	/** The schema to check against; the one built with this package if left out */
	schema?: Schema;
	/**
	 * How many errors, and how many warnings, to report at most.
	 *
	 * @default 40
	 */
	maxProblems?: number;
}

export interface ICheckResult {
	/** What stops the chart from building or drawing right */
	errors: string[];
	/** What the parser ignores or does differently from what was meant */
	warnings: string[];
	/** The classes the config builds */
	classes: string[];
	/** The geodata packs it names, such as "am5geodata_worldLow" */
	geodata: string[];
}

// Keys a typed object may have
const OBJECT_KEYS = ["type", "settings", "properties", "children", "refs", "states", "adapters", "index", "__parse"];
// Built-in "@" refs
const AT_REFS = ["root", "colors", "series", "axis", "self"];
// The keys of a data row that the parser reads as it reads an object's
const ROW_KEYS = ["refs", "settings", "properties", "children", "states", "adapters"];
const RANGE_IN_REFS = `an axis range goes in "refs", in a group after the one with its axis: it adds itself to the axis. Here the chart fails.`;
// Names models write for classes amCharts calls something else: [class, what to write]
const XY = `an XYChart, with axes in "xAxes" and "yAxes" and the series in "series"`;
const BARS = `bars are a ColumnSeries; for horizontal bars, put the CategoryAxis in "yAxes" and use "categoryYField" and "valueXField".`;
const POINTS = `points are a LineSeries with its line hidden, "strokes": {"properties": {"template": {"settings": {"visible": false}}}}, and a Circle in its "bullets": [{"type": "Bullet", "settings": {"sprite": {"type": "Circle", "settings": {"radius": 5}}}}].`;
const DONUT = `a donut is a PieChart with "innerRadius": {"type": "Percent", "value": 50} in its settings, and a PieSeries.`;
const OTHER_NAMES: { [name: string]: [string, string] } = {
	barseries: ["ColumnSeries", BARS], horizontalbarseries: ["ColumnSeries", BARS],
	stackedcolumnseries: ["ColumnSeries", `stacked columns are ColumnSeries with "stacked": true.`], stackedbarseries: ["ColumnSeries", `stacked bars are ColumnSeries with "stacked": true.`],
	barchart: ["XYChart", `a bar chart is ${XY}.`], columnchart: ["XYChart", `a column chart is ${XY}.`], linechart: ["XYChart", `a line chart is ${XY}.`],
	areachart: ["XYChart", `an area chart is ${XY}.`], scatterchart: ["XYChart", `a scatter chart is ${XY}.`], bubblechart: ["XYChart", `a bubble chart is ${XY}.`],
	candlestickchart: ["XYChart", `a candlestick chart is ${XY}, with a CandlestickSeries.`], heatmapchart: ["XYChart", `a heat map is ${XY}, with a ColumnSeries colored by "heatRules".`],
	areaseries: ["LineSeries", `an area is a LineSeries with its fills shown: "fills": {"properties": {"template": {"settings": {"visible": true, "fillOpacity": 0.5}}}} in its "properties".`],
	scatterseries: ["LineSeries", POINTS], bubbleseries: ["LineSeries", POINTS], pointseries: ["LineSeries", POINTS],
	donutchart: ["PieChart", DONUT], doughnutchart: ["PieChart", DONUT], donutseries: ["PieSeries", DONUT], doughnutseries: ["PieSeries", DONUT],
	funnelchart: ["SlicedChart", `a funnel is a SlicedChart with a FunnelSeries.`], pyramidchart: ["SlicedChart", `a pyramid is a SlicedChart with a PyramidSeries.`],
	gaugechart: ["RadarChart", `a gauge is a RadarChart with a ValueAxis on an AxisRendererCircular; its hand is a ClockHand, the sprite of an AxisBullet in an axis range.`],
	gauge: ["RadarChart", `a gauge is a RadarChart with a ValueAxis on an AxisRendererCircular; its hand is a ClockHand, the sprite of an AxisBullet in an axis range.`],
	sankeychart: ["Sankey", `a Sankey diagram is a "Sankey" series, in a Container's "children".`], sankeydiagram: ["Sankey", `a Sankey diagram is a "Sankey" series, in a Container's "children".`],
	chordchart: ["Chord", `a chord diagram is a "Chord" series, in a Container's "children".`], chorddiagram: ["Chord", `a chord diagram is a "Chord" series, in a Container's "children".`],
	treemapchart: ["Treemap", `a treemap is a "Treemap" series, in a Container's "children".`], sunburstchart: ["Sunburst", `a sunburst is a "Sunburst" series, in a Container's "children".`],
	wordcloudchart: ["WordCloud", `a word cloud is a "WordCloud" series, in a Container's "children".`], wordcloudseries: ["WordCloud", `a word cloud is a "WordCloud" series, in a Container's "children".`],
	tagcloud: ["WordCloud", `a word cloud is a "WordCloud" series, in a Container's "children".`],
	forcedirectedchart: ["ForceDirected", `a force-directed tree is a "ForceDirected" series, in a Container's "children".`], forcedirectedtree: ["ForceDirected", `a force-directed tree is a "ForceDirected" series, in a Container's "children".`],
	venndiagram: ["Venn", `a Venn diagram is a "Venn" series, in a Container's "children".`], vennchart: ["Venn", `a Venn diagram is a "Venn" series, in a Container's "children".`],
	ganttchart: ["Gantt", `a Gantt chart is a "Gantt".`],
	title: ["Label", `a title is a Label in the chart's "children", with "index": 0.`], textlabel: ["Label", `text is a Label.`],
};
// What "@root.<name>" leads to
const ROOT_PARTS: { [name: string]: string } = { interfaceColors: "InterfaceColors", container: "Container", tooltipContainer: "Container" };
// What "root" may not set in "settings": the page decides these (the parser refuses them)
const PAGE_ROOT_SETTINGS = ["tooltipContainerBounds", "calculateSize", "renderer"];
// What "root" may set in "properties" (the parser refuses the rest)
const ROOT_PROPERTIES = ["locale", "utc", "fps", "tabindex", "numberFormatter", "dateFormatter", "durationFormatter", "interfaceColors"];
// Settings that name a data column, and those whose column holds numbers
const CORE_FIELDS = /^(valueX|valueY|categoryX|categoryY|value|category|openValueX|openValueY|lowValueX|lowValueY|highValueX|highValueY|sourceId|targetId)Field$/;
const NUMBER_FIELDS = /^(valueX|valueY|value|openValueX|openValueY|lowValueX|lowValueY|highValueX|highValueY)Field$/;
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
// A ref step that reads a setting, as the JSON plugin reads it
const GET_STEP = /^get\((["'])([^"']*)\1\)$/;
// Keys the parser never reads into: a map's shapes
const OPAQUE_KEYS = ["geoJSON", "geometry"];
// What is expected at the top
const TOP = /Chart$|^SerialChartContainer$|^Gantt$|^Sankey$|^Chord|^ArcDiagram$|^Treemap$|^Sunburst$|^ForceDirected$|^Pack$|^Partition$|^Tree$|^VoronoiTreemap$|^WordCloud$|^Venn$|^Container$/;

let defaultModel: Model | undefined;
const models = new WeakMap<Schema, Model>();
function modelOf(schema?: Schema): Model {
	if (!schema) return defaultModel || (defaultModel = new Model(builtIn));
	let model = models.get(schema);
	if (!model) models.set(schema, model = new Model(schema));
	return model;
}

/** A close name, for "did you mean" */
export function closest(name: string, names: string[]): string | null {
	const lower = name.toLowerCase();
	let best: string | null = null;
	let score = Infinity;
	for (const n of names) {
		const d = distance(lower, n.toLowerCase());
		if (d < score) { score = d; best = n; }
	}
	return best && score <= Math.max(2, Math.floor(name.length / 4)) ? best : null;
}

function distance(a: string, b: string): number {
	if (Math.abs(a.length - b.length) > 3) return 99;
	const row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		let prev = row[0];
		row[0] = i;
		for (let j = 1; j <= b.length; j++) {
			const tmp = row[j];
			row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
			prev = tmp;
		}
	}
	return row[b.length];
}

// A value in a message
function show(v: unknown): string {
	if (typeof v === "string") return JSON.stringify(v.length > 40 ? v.slice(0, 40) + "..." : v);
	if (Array.isArray(v)) return "a list";
	if (isObject(v)) return typeof v.type === "string" ? an(v.type) : "an object";
	return String(v);
}

// An object to build without its settings: its class is checked where it is used, the rest where it is
function outline(v: unknown): unknown {
	if (Array.isArray(v)) return v.map(outline);
	if (!isObject(v) || v.__parse === false) return v;
	if (typeof v.type === "string") {
		switch (v.type) {
			case "Color": return { type: "Color", value: "#000000" };
			case "Percent": return { type: "Percent", value: 0 };
			default: return { type: v.type };
		}
	}
	const out: { [key: string]: unknown } = {};
	for (const k of Object.keys(v)) out[k] = OPAQUE_KEYS.indexOf(k) === -1 ? outline(v[k]) : v[k];
	return out;
}

// Where an axis range goes instead
function axisRangeHelp(series: boolean): string {
	return series
		? `A series' axis ranges can't be made in "properties". Put each in "refs", in a group after the one with the series: {"below": {"__parseLogic": "seriesAxisRange", "series": "#s", "axis": "#y", "settings": {"value": 0, "endValue": -100000}, "strokes": {"stroke": {"type": "Color", "value": "#e05a47"}}, "fills": {"fill": {"type": "Color", "value": "#e05a47"}}}}; on a column series, "columns": {"fill": ...} in place of "strokes" and "fills". "axis" is the axis the range's values are on.`
		: `Axis ranges can't be made in "properties". Put each in "refs", in a group after the one with its axis: {"target": {"__parseLogic": "axisRange", "axis": "#y", "settings": {"value": 130, "grid": {"type": "Grid", "settings": {"stroke": {"type": "Color", "value": "#e05a47"}, "strokeOpacity": 1, "strokeDasharray": [4, 4]}}, "label": {"type": "AxisLabel", "settings": {"text": "Target", "fill": {"type": "Color", "value": "#ffffff"}, "background": {"type": "RoundedRectangle", "settings": {"fill": {"type": "Color", "value": "#e05a47"}}}}}}}}. For a band, add "endValue" and "axisFill": {"type": "Graphics", "settings": {"visible": true, "fill": ..., "fillOpacity": 0.2}}.`;
}

const isBlock = (v: unknown): boolean => isObject(v) && v.type === undefined && v.__parse === undefined && (own(v, "settings") || own(v, "properties") || own(v, "states"));

/**
 * Checks a JSON config before it is built, in a page or in Node. It finds
 * mistakes; it doesn't make a config safe: [[LiveChart]] and the JSON
 * plugin's safe mode do that.
 *
 * ```TypeScript
 * const { errors, warnings } = checkConfig(config);
 * // ["refs[3].series-0.settings: \"valueYfield\" isn't a setting of ColumnSeries; it does nothing. Did you mean \"valueYField\"?"]
 * ```
 *
 * @param   config   Config
 * @param   options  Options
 * @return           Errors, warnings, and the classes and geodata the config names
 * @since 5.26.0
 */
export function checkConfig(config: unknown, options: ICheckOptions = {}): ICheckResult {
	const model = modelOf(options.schema);
	const max = options.maxProblems ?? 40;
	const errors: string[] = [];
	const warnings: string[] = [];
	const classes = new Set<string>();
	const geodata = new Set<string>();
	const say = (list: string[], path: string, text: string): void => {
		if (list.length < max) list.push(`${path.replace(/^\./, "") || "(top)"}: ${text}`);
	};
	const full = (list: string[]): boolean => list.length >= max;
	// Where "@series" and "@axis" exist: in a series' bullets, and in an axis's bullet
	let seriesScope = 0;
	let axisScope = 0;
	// Inside an object's own settings, where "@self" is that object
	let selfScope = 0;
	// The class of the series whose bullets are being checked
	const seriesTypes: string[] = [];
	// "usable" for "root": it is applied before any refs exist
	const ROOT = new Set<string>();

	if (!isObject(config)) {
		errors.push("The config must be a JSON object with a top-level \"type\", such as {\"type\": \"PieChart\", ...}.");
		return { errors, warnings, classes: [], geodata: [] };
	}

	try {

		// Every ref name, with what it holds
		const defined = new Map<string, unknown>();
		(function collect(value: unknown): void {
			if (Array.isArray(value)) return value.forEach(collect);
			if (!isObject(value) || value.__parse === true || value.__parse === false) return;
			if (value.refs !== undefined) {
				const groups = Array.isArray(value.refs) ? value.refs : [value.refs];
				groups.forEach((g: unknown) => {
					if (isObject(g)) for (const k of Object.keys(g)) if (!defined.has(k)) defined.set(k, g[k]);
				});
			}
			for (const v of Object.values(value)) collect(v);
		})(config);

		const isClass = (t: unknown): boolean => model.hasClass(t) || (typeof t === "string" && VALUE_TYPES.indexOf(t) !== -1);

		// A row stays as it is written, but the parser still reads the keys an
		// object has (and a "ref" in a row in "children"), and fails on a "#ref"
		// there that doesn't exist
		function rowRefs(rows: unknown[], path: string): void {
			const missing = (s: string): boolean => /^#(?!#)/.test(s) ? !defined.has(s.slice(1).split(".")[0]) : /^@(?!@)/.test(s) && AT_REFS.indexOf(s.slice(1).split(".")[0]) === -1;
			const strings = (v: unknown, at: string, column: string, depth: number): void => {
				if (depth > 50 || full(errors)) return;
				if (typeof v === "string") {
					if (missing(v)) say(errors, at, `the parser reads a row's "${column}" as it reads a chart object's, so "${v}" is taken for a ref that doesn't exist and the chart fails: rename the "${column}" column.`);
				}
				else if (Array.isArray(v)) v.forEach((x, i) => strings(x, `${at}[${i}]`, column, depth + 1));
				else if (isObject(v)) for (const [k, x] of Object.entries(v)) strings(x, `${at}.${k}`, column, depth + 1);
			};
			const row = (r: unknown, at: string, depth: number): void => {
				if (depth > 50 || !isObject(r) || r.__parse !== undefined || typeof r.type === "string") return;
				for (const k of ROW_KEYS) {
					if (!own(r, k)) continue;
					if (k === "children" && Array.isArray(r.children)) {
						r.children.forEach((c: unknown, i: number) => {
							if (isObject(c) && c.ref != null) strings(c.ref, `${at}.children[${i}].ref`, "ref", 0);
							else if (typeof c === "string") strings(c, `${at}.children[${i}]`, "children", 0);
							else row(c, `${at}.children[${i}]`, depth + 1);
						});
					}
					else strings(r[k], `${at}.${k}`, k, 0);
				}
			};
			for (let i = 0; i < rows.length && i < 2000; i++) row(rows[i], `${path}[${i}]`, 0);
		}

		// Data rows: the parser takes a "type" in them for a class, at any depth,
		// unless the top row has "__parse": false
		function rowsTypeColumn(rows: unknown[], path: string): void {
			for (let i = 0; i < rows.length && i < 2000; i++) {
				const row = rows[i];
				if (!isObject(row) || row.__parse === false) continue;
				let found: unknown = null;
				(function walk(v: unknown): void {
					if (found !== null) return;
					if (Array.isArray(v)) return v.forEach(walk);
					if (!isObject(v) || v.__parse === false) return;
					// "__parse": true marks data, where "type" is a column
					if (typeof v.type === "string" && v.__parse !== true && !isClass(v.type)) found = v.type;
					for (const [k, item] of Object.entries(v)) if (k !== "type" && OPAQUE_KEYS.indexOf(k) === -1) walk(item);
				})(row);
				if (found !== null) {
					say(errors, `${path}[${i}]`, `this row has a column named "type" (${JSON.stringify(found)}), which the parser takes for a class name. Put "__parse": false on each top row, or rename the column.`);
					return;
				}
			}
		}

		// A plain object: the parser loads every "type" in it, at any depth, as a
		// class (but none in an object marked "__parse": false)
		function plainTypes(v: unknown, path: string): void {
			let found: unknown = null;
			(function walk(x: unknown, top: boolean): void {
				if (found !== null) return;
				if (Array.isArray(x)) return x.forEach((item) => walk(item, false));
				if (!isObject(x) || x.__parse === false) return;
				if (typeof x.type === "string" && !top && x.__parse !== true) {
					if (!isClass(x.type)) { found = x.type; return; }
					if (model.hasClass(x.type)) classes.add(x.type);
				}
				for (const [k, item] of Object.entries(x)) if (k !== "type" && OPAQUE_KEYS.indexOf(k) === -1) walk(item, false);
			})(v, true);
			if (found !== null) say(errors, path, `a "type" inside this object (${JSON.stringify(found)}) is read as a class name, and there is no such class. Put "__parse": false on the object if it is data.`);
		}

		// Data rows are kept as written: a Color or Percent in one is read only
		// when the row and every object around it has "__parse": true
		function dataColors(rows: unknown[], path: string): void {
			let found: { at: string, type: string } | null = null;
			const walk = (x: unknown, at: string, read: boolean, depth: number): void => {
				if (found || depth > 20) return;
				if (Array.isArray(x)) return x.forEach((item, j) => walk(item, `${at}[${j}]`, read, depth + 1));
				if (!isObject(x) || x.__parse === false) return;
				if ((x.type === "Color" || x.type === "Percent") && !read) { found = { at, type: x.type }; return; }
				const typedObject = depth > 0 && typeof x.type === "string";
				const inside = read && (x.__parse === true || typedObject);
				for (const [k, item] of Object.entries(x)) {
					if (k === "__parse" || OPAQUE_KEYS.indexOf(k) !== -1) continue;
					// A class's own settings and properties are read without a marker
					if (inside && typedObject && (k === "settings" || k === "properties") && isObject(item)) {
						for (const [k2, item2] of Object.entries(item)) if (k2 !== "__parse") walk(item2, `${at}.${k}.${k2}`, true, depth + 2);
					}
					else walk(item, `${at}.${k}`, inside, depth + 1);
				}
			};
			for (let i = 0; i < rows.length && i < 2000 && !found; i++) walk(rows[i], `${path}[${i}]`, true, 0);
			if (found) {
				const f = found as { at: string, type: string };
				say(errors, f.at, `this ${f.type} stays a plain object${f.type === "Color" ? ", so it draws black" : ""}: rows are read only where they say so. Put "__parse": true on the row and on each object around it that has no "type": {"name": "Feb", "__parse": true, "columnSettings": {"__parse": true, "fill": {"type": "Color", "value": "#d04a3a"}}}.`);
			}
		}

		// The rows "data" gives: inline, or a "#name" ref to them
		function rowsOf(data: unknown): unknown[] | null {
			if (Array.isArray(data)) return data;
			if (typeof data === "string" && data.indexOf("#") === 0 && data.indexOf("##") !== 0) {
				const r = defined.get(data.slice(1));
				if (Array.isArray(r)) return r;
			}
			return null;
		}

		// An object's column settings against its rows
		function fields(v: { [key: string]: any }, path: string, name: string): void {
			const rows = rowsOf(v.properties?.data);
			if (!rows || !rows.some(isObject) || !isObject(v.settings)) return;
			const keys = new Set<string>();
			(function walk(list: unknown[], depth: number): void {
				for (const row of list.slice(0, 2000)) {
					if (!isObject(row)) continue;
					for (const [k, item] of Object.entries(row)) {
						keys.add(k);
						if (Array.isArray(item) && depth < 20) walk(item, depth + 1);
					}
				}
			})(rows, 0);
			for (const [key, col] of Object.entries(v.settings)) {
				if (!/Field$/.test(key) || typeof col !== "string") continue;
				if (!keys.has(col)) {
					const have = [...keys].filter((k) => k !== "__parse").slice(0, 12).join(", ");
					say(CORE_FIELDS.test(key) ? errors : warnings, `${path}.settings.${key}`, `no row has a "${col}" column, so ${name} ${CORE_FIELDS.test(key) ? "draws nothing" : "doesn't use it"}. The rows have: ${have}.`);
					continue;
				}
				if (NUMBER_FIELDS.test(key)) {
					const text = (t: unknown): t is string => typeof t === "string";
					const numeric = (t: string): boolean => /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(t);
					const i = rows.findIndex((row) => isObject(row) && text(row[col]) && !numeric(row[col]));
					const j = rows.findIndex((row) => isObject(row) && text(row[col]));
					if (i !== -1) say(errors, `${path}.settings.${key}`, `the "${col}" column holds numbers, but row ${i} has ${JSON.stringify((rows[i] as any)[col])}. Write numbers without quotes, and dates as timestamps in milliseconds (2024-01-01 is 1704067200000).`);
					else if (j !== -1) say(warnings, `${path}.settings.${key}`, `row ${j} has the number ${JSON.stringify((rows[j] as any)[col])} as text: write numbers without quotes.`);
				}
			}
		}

		// A bullet's own settings win over what its "templateField" takes from the
		// rows, so a key set in both always comes from the setting
		function templateFields(v: { [key: string]: any }, path: string): void {
			const rows = rowsOf(v.properties.data);
			if (!rows) return;
			v.properties.bullets.forEach((b: unknown, i: number) => {
				const sprite = isObject(b) && isObject(b.settings) ? b.settings.sprite : undefined;
				if (!isObject(sprite) || !isObject(sprite.settings) || typeof sprite.settings.templateField !== "string") return;
				const field = sprite.settings.templateField;
				const keys = new Set<string>();
				for (const row of rows.slice(0, 2000)) if (isObject(row) && isObject(row[field])) Object.keys(row[field]).forEach((k) => keys.add(k));
				for (const k of Object.keys(sprite.settings)) {
					if (k !== "templateField" && keys.has(k)) say(warnings, `${path}.properties.bullets[${i}].settings.sprite.settings.${k}`, `"${k}" is set here and in the rows' "${field}": this setting wins, so the rows' values do nothing. Leave it out here.`);
				}
			});
		}

		// A string the parser reads: "#name..." must be a ref, "@name..." a built-in
		function checkString(s: string, path: string, usable: Set<string> | null): void {
			if (s.indexOf("##") === 0 || s.indexOf("@@") === 0) return;
			if (s[0] === "#" || s[0] === "@") {
				const key = privateStep(s);
				if (key !== undefined) {
					say(errors, path, `"${s}" reads "${key}", which a config can't reach: a ref goes only through the settings and parts of chart objects.`);
					return;
				}
			}
			if (s.indexOf("#") === 0) {
				const name = s.slice(1).split(".")[0];
				if (usable === ROOT && !HEX.test(s)) {
					say(errors, path, `"root" is applied before any refs are built, so "${s}" can't be a ref there: write the value itself. If it is text, write "#${s}".`);
				} else if (HEX.test(s) && !defined.has(name)) {
					say(errors, path, `"${s}" is read as a ref. A color is {"type": "Color", "value": "${s}"}.`);
				} else if (!defined.has(name)) {
					say(errors, path, `ref "${s}" isn't defined in any "refs". Text that starts with "#" is written "#${s}".`);
				} else if (usable && !usable.has(name)) {
					say(errors, path, `ref "${s}" is defined in the same or a later "refs" group. A ref can use only refs from earlier groups: put "${name}" in a group before this one.`);
				}
			} else if (s.indexOf("@") === 0) {
				const name = s.slice(1).split(".")[0];
				if (AT_REFS.indexOf(name) === -1) say(errors, path, `"${s}" isn't a built-in ref (@root, @colors, @series, @axis, @self), so the chart can't draw. Text that starts with "@" is written "@${s}".`);
				else if (name === "series" && !seriesScope) say(errors, path, `"@series" exists only in a series' "bullets" (and its "clusteredBullet"), where it is the series the bullet is for.`);
				else if (name === "axis" && !axisScope) say(errors, path, `"@axis" exists only in an axis's "bullet", where it is that axis.`);
				else if (name === "self" && !selfScope) say(errors, path, `"@self" exists only in the "settings" of an object with a "type", where it is that object: here the parser can't find it and the chart fails.`);
				else if (name === "series") refPath(s, seriesTypes[seriesTypes.length - 1], path);
				else if (name === "root" || name === "colors") refPath(s, undefined, path);
			}
			if (s.indexOf("#") === 0 && !HEX.test(s)) {
				const held = defined.get(s.slice(1).split(".")[0]);
				if (isObject(held)) refPath(s, held.type, path);
			}
		}

		// A step of a ref that the parser refuses: one that reads a private key,
		// directly or through get()
		function privateStep(s: string): string | undefined {
			for (const step of s.split(".").slice(1)) {
				const got = GET_STEP.exec(step);
				const key = got ? got[2] : (/^getIndex\(\d+\)$/.test(step) ? "" : step);
				if (key[0] === "_" || key === "constructor" || key === "prototype") return key;
			}
			return undefined;
		}

		// A ref's path, step by step from the class it starts at: "get('x')" must
		// name a setting, and a setting read as a property comes out empty. A
		// class known only by its base, such as an axis's renderer, stands for
		// every class that extends it.
		function refPath(s: string, type: unknown, path: string): void {
			const steps = s.split(".");
			let i = 1;
			let classes: string[] = model.hasClass(type) ? [type] : [];
			if (steps[0] === "@colors") classes = ["ColorSet"];
			if (steps[0] === "@root") {
				const root = own(ROOT_PARTS, steps[1]) ? ROOT_PARTS[steps[1]] : undefined;
				if (!root) return;
				classes = [root];
				i = 2;
			}
			for (; i < steps.length && classes.length; i++) {
				const step = steps[i];
				const settings: string[] = [];
				classes.forEach((c) => settings.push(...model.settings(c)));
				const got = GET_STEP.exec(step);
				if (got) {
					if (settings.indexOf(got[2]) === -1) {
						const hint = closest(got[2], settings);
						say(errors, path, `"${s}" is empty: ${classes[0]} has no setting "${got[2]}".${hint ? ` Did you mean "${hint}"?` : ""}`);
						return;
					}
					const base = baseClass(classes.map((c) => model.settingSchema(c, got[2])).find(Boolean));
					classes = base ? model.kinds(base).filter((c) => model.hasClass(c)) : [];
					continue;
				}
				const part = classes.map((c) => model.parts(c)).find((parts) => own(parts, step));
				if (part) {
					const of = part[step].of;
					classes = of ? model.kinds(of).filter((c) => model.hasClass(c)) : [];
					continue;
				}
				if (settings.indexOf(step) !== -1) {
					say(errors, path, `"${s}" reads "${step}" as a property, so it is empty: "${step}" is a setting of ${classes[0]}. Write "${steps.slice(0, i).concat(`get('${step}')`, steps.slice(i + 1)).join(".")}".`);
				}
				// Anything else (dataItems, template, getIndex(3)) isn't followed
				return;
			}
		}

		// The class a setting holds, from its schema: "#/definitions/is_AxisRenderer"
		function baseClass(node: { [key: string]: any } | undefined): string | undefined {
			const refs: string[] = [];
			(function collect(n: any, depth: number): void {
				if (!n || depth > 4) return;
				if (typeof n.$ref === "string") refs.push(n.$ref);
				(n.anyOf || []).concat(n.allOf || []).forEach((x: any) => collect(x, depth + 1));
			})(node, 0);
			const found = refs.map((r) => /^#\/definitions\/is_(\w+)$/.exec(r)).find(Boolean);
			return found ? found[1] : undefined;
		}

		// Any value the parser reads
		function value(v: unknown, path: string, usable: Set<string> | null): void {
			if (typeof v === "string") return checkString(v, path, usable);
			if (Array.isArray(v)) return v.forEach((item, i) => value(item, `${path}[${i}]`, usable));
			if (!isObject(v)) return;
			if (v.__parse === false) return;
			if (v.__parse === true) {
				// A data row the parser reads: only its strings and objects
				for (const [k, item] of Object.entries(v)) if (k !== "__parse" && k !== "type") value(item, `${path}.${k}`, usable);
				return;
			}
			if (typeof v.type === "string") return typed(v, path, usable);
			if (v.type !== undefined && (own(v, "settings") || own(v, "properties"))) say(errors, path, `"type" must be a class name.`);
			// An axis range in refs: its settings are the axis data item's, and its
			// fills, strokes and graphics are settings objects
			else if (own(v, "__parseLogic")) {
				if (v.__parseLogic === "axisRange" || v.__parseLogic === "seriesAxisRange") {
					if (typeof v.axis !== "string") say(errors, path, `an axis range needs "axis": the "#name" of the axis it is on.`);
					if (!isObject(v.settings)) say(errors, path, `an axis range needs "settings", such as {"value": 130}, or {"value": 100, "endValue": 150} for a band.`);
				}
				// What the range of this series has: a line series fills and strokes, a column series columns
				const series = typeof v.series === "string" ? defined.get(v.series.slice(1)) : undefined;
				const kind = isObject(series) && typeof series.type === "string" && model.hasClass(series.type) ? series.type : null;
				const has = !kind ? null : model.isKindOf(kind, "BaseColumnSeries") ? ["columns"] : model.isKindOf(kind, "LineSeries") ? ["fills", "strokes"] : null;
				for (const [k, item] of Object.entries(v)) {
					if (k === "settings") settings(item, `${path}.settings`, null, usable);
					else if (["fills", "strokes", "graphics", "columns"].indexOf(k) !== -1 && isObject(item)) {
						if (has && has.indexOf(k) === -1) say(errors, `${path}.${k}`, `the range of ${an(kind!)} has no "${k}": style it with ${has.map((h) => `"${h}"`).join(" and ")}, such as "${has[0]}": {"${has[0] === "strokes" ? "stroke" : "fill"}": {"type": "Color", "value": "#e05a47"}}.`);
						settings(item, `${path}.${k}`, null, usable);
					}
					else value(item, `${path}.${k}`, usable);
				}
			}
			// A plain value, such as baseInterval: the parser passes it as it is and
			// reads none of its strings. With "settings" in it, its "type" is missing.
			else if (own(v, "settings") || own(v, "properties") || own(v, "children")) say(errors, path, `an object with "settings", "properties" or "children" needs a "type" naming the class to build: without one the parser keeps it as a plain object.`);
			else plainTypes(v, path);
		}

		// An object with a "type"
		function typed(v: { [key: string]: any }, path: string, usable: Set<string> | null): void {
			const name: string = v.type;
			if (name === "Color") {
				if (typeof v.value !== "string" && typeof v.value !== "number") say(errors, path, `a Color needs "value", such as {"type": "Color", "value": "#e05a47"}.`);
				return;
			}
			if (name === "Percent") {
				if (typeof v.value !== "number") say(errors, path, `a Percent needs a number "value", such as {"type": "Percent", "value": 50}.`);
				return;
			}
			// A shape's arguments (north, east...) are plain numbers
			if (name === "GeoRectangle" || name === "GeoCircle") return;
			if (name === "Template") return block(v, path, null, usable);
			if (name === "DataItem") {
				say(errors, path, `a DataItem can't be built from a config. ${axisRangeHelp(false)}`);
				return;
			}
			if (/^am5\w*\./.test(name)) {
				say(errors, path, `"type": "${name}": write the class name without its namespace, "${name.replace(/^am5\w*\./, "")}".`);
				return;
			}
			if (!model.hasClass(name)) {
				const lower = String(name).toLowerCase();
				const other = own(OTHER_NAMES, lower) ? OTHER_NAMES[lower] : null;
				if (other && model.hasClass(other[0])) say(errors, path, `unknown type "${name}": ${other[1]}`);
				else {
					const hint = full(errors) ? null : closest(name, model.classes);
					say(errors, path, `unknown type "${name}".${hint ? ` Did you mean "${hint}"?` : ""}`);
				}
				return;
			}
			classes.add(name);
			// An axis draws nothing without its renderer
			if (/Axis$/.test(name) && model.settings(name).indexOf("renderer") !== -1 && !(isObject(v.settings) && own(v.settings, "renderer"))) {
				say(errors, path, `a ${name} needs "renderer" in its "settings": {"type": "AxisRendererX"} on an x axis, {"type": "AxisRendererY"} on a y axis (in a RadarChart, AxisRendererCircular and AxisRendererRadial).`);
			}
			block(v, path, name, usable);
			if (isObject(v.properties) && v.properties.data !== undefined) fields(v, path, name);
			if (isObject(v.properties) && Array.isArray(v.properties.bullets)) templateFields(v, path);
			// A Label made here shows {placeholders} as they are written; outside a bullet, braces may be meant
			if (model.isKindOf(name, "Label") && isObject(v.settings) && typeof v.settings.text === "string" && /\{[^{}]+\}/.test(v.settings.text) && v.settings.populateText !== true) {
				if (/\.sprite$/.test(path)) say(errors, `${path}.settings.text`, `the text has {placeholders}, but a ${name} made in a config shows them as they are written: add "populateText": true to its "settings".`);
				else say(warnings, `${path}.settings.text`, `the text's {placeholders} are shown as they are written: add "populateText": true to its "settings" if they should be filled in.`);
			}
			if (model.isKindOf(name, "MapChart") && isObject(v.settings) && (own(v.settings, "homeZoomLevel") || own(v.settings, "homeGeoPoint")) && v.settings.autoHome !== true) {
				say(warnings, `${path}.settings`, `"homeZoomLevel" and "homeGeoPoint" only set where the home button goes: add "autoHome": true for the map to start there.`);
			}
		}

		// The keys of an object, typed or a part that already exists (name may be
		// null). "existing": the object configures a part the chart already has.
		function block(v: { [key: string]: any }, path: string, name: string | null, usable: Set<string> | null, existing?: boolean): void {
			const known = name ? model.settings(name) : [];
			for (const key of Object.keys(v)) {
				if (OBJECT_KEYS.indexOf(key) !== -1) continue;
				if (key === "data") say(errors, path, `"data" beside "type" is ignored: put the rows in "properties": {"data": [...]}.`);
				else if (key === "themes") say(errors, path, `a config holds no "themes": the page applies them.`);
				else if ((key === "root" || key === "plugins") && path === "") continue;
				else if (known.indexOf(key) !== -1) say(errors, path, `"${key}" beside "type" is ignored: put it in "settings".`);
				else say(warnings, path, `"${key}" isn't a key an object takes (type, settings, properties, children, refs, states, adapters, index); the parser ignores it.`);
			}
			if (v.refs !== undefined) refs(v.refs, `${path}.refs`, usable);
			if (v.settings !== undefined) settings(v.settings, `${path}.settings`, name, usable, existing, !existing && name !== null);
			// Applied after the refs are all built, so any ref can be used there
			if (v.properties !== undefined) properties(v.properties, `${path}.properties`, name);
			if (v.children !== undefined) {
				if (!Array.isArray(v.children)) say(errors, `${path}.children`, `"children" is an array.`);
				else {
					const parts = name ? model.parts(name) : {};
					v.children.forEach((c: unknown, i: number) => {
						// A chart's series and axes in "children" are only placed, not drawn as such
						const t = isObject(c) && typeof c.type === "string" ? c.type : "";
						if (parts.series?.kind === "list" && /Series$/.test(t)) say(errors, `${path}.children[${i}]`, `a "${t}" in "children" isn't one of the chart's series, so it draws nothing: put it in "properties": {"series": [ ... ]}.`);
						else if (parts.xAxes?.kind === "list" && /Axis$/.test(t)) say(errors, `${path}.children[${i}]`, `a "${t}" in "children" isn't one of the chart's axes: put it in "properties": {"xAxes": [ ... ]} or {"yAxes": [ ... ]}.`);
						if (typeof c === "string" && !/^#(?!#)/.test(c)) {
							say(errors, `${path}.children[${i}]`, `a child is an object with a "type", or a "#ref" to one.`);
							return;
						}
						if (isObject(c) && own(c, "__parseLogic")) {
							say(errors, `${path}.children[${i}]`, RANGE_IN_REFS);
							return;
						}
						// A child given as {"ref": "#name", "index": 0}
						if (isObject(c) && c.type === undefined && c.ref != null) {
							if (typeof c.ref === "string") checkString(c.ref, `${path}.children[${i}].ref`, null);
							else say(errors, `${path}.children[${i}].ref`, `"ref" is a "#name" string.`);
							return;
						}
						value(c, `${path}.children[${i}]`, null);
					});
				}
			}
			if (v.states !== undefined) {
				if (!Array.isArray(v.states)) say(errors, `${path}.states`, `"states" is an array: [{"key": "hover", "settings": {...}}].`);
				else v.states.forEach((s: unknown, i: number) => {
					if (!isObject(s) || typeof s.key !== "string") say(errors, `${path}.states[${i}]`, `a state is {"key": "hover", "settings": {...}}.`);
					else if (s.settings !== undefined) settings(s.settings, `${path}.states[${i}].settings`, name, usable);
				});
			}
			if (v.adapters !== undefined && !Array.isArray(v.adapters)) say(errors, `${path}.adapters`, `"adapters" is an array: [{"key": "fill", "callback": "#fn"}].`);
			else if (Array.isArray(v.adapters)) v.adapters.forEach((a: unknown, i: number) => {
				if (isObject(a) && typeof a.callback === "string") checkString(a.callback, `${path}.adapters[${i}].callback`, usable);
			});
		}

		// "deferred": the object's own settings, which the parser sets after the
		// rest is built when they use a ref further down
		function settings(s: unknown, path: string, name: string | null, usable: Set<string> | null, existing?: boolean, deferred?: boolean): void {
			if (!isObject(s)) { say(errors, path, `"settings" is an object.`); return; }
			// The parser resolves "@self" in an object's own settings, not in a state's or a range's
			const self = deferred || existing ? 1 : 0;
			selfScope += self;
			try { ownSettings(s, path, name, usable, existing, deferred); }
			finally { selfScope -= self; }
		}

		function ownSettings(s: { [key: string]: any }, path: string, name: string | null, usable: Set<string> | null, existing?: boolean, deferred?: boolean): void {
			const known = name ? model.settings(name) : null;
			for (const [key, v] of Object.entries(s)) {
				const at = `${path}.${key}`;
				if (key === "__proto__") continue;
				// Except a series' axes: the chart reads them as soon as the series is added
				const order = deferred && key !== "xAxis" && key !== "yAxis" ? null : usable;
				if (known && known.indexOf(key) === -1) {
					const hint = full(warnings) ? null : closest(key, known);
					if (key === "data") say(errors, path, `"data" in "settings" is ignored: put the rows in "properties": {"data": [...]}.`);
					else say(warnings, path, `"${key}" isn't a setting of ${name}; it does nothing.${hint ? ` Did you mean "${hint}"?` : ""}`);
				}
				if (key === "geoJSON") {
					if (typeof v === "string") {
						// a pack, or GeoJSON the page passes in its resources under any name
						if (!v) say(errors, at, `"geoJSON" names a geodata pack, such as "am5geodata_worldLow", or holds the GeoJSON itself.`);
						else geodata.add(v);
					} else if (!isObject(v)) say(errors, at, `"geoJSON" names a geodata pack, such as "am5geodata_worldLow", or holds the GeoJSON itself.`);
					continue;
				}
				// A map shape: GeoJSON, which the parser doesn't read into
				if (key === "geometry") continue;
				if (key === "projection") { say(errors, at, `a projection is named in "projectionName", such as "geoNaturalEarth1".`); continue; }
				if (/^(number|date|duration)Formatter$/.test(key) && name && model.isKindOf(name, "Chart")) {
					const format = key.replace("Formatter", "Format");
					say(warnings, at, `a chart's "${key}" isn't used by its axes, series or labels. For the whole chart, set it in the config's "root" section: {"root": {"properties": {"${key}": {"settings": {"${format}": ...}}}}}. For one axis, use "${format}" in the axis's settings.`);
				}
				if (key === "heatRules" && isObject(v)) {
					say(errors, at, `"heatRules" is a list of rules, each with "__parse": true: [{"__parse": true, "target": "#s.mapPolygons.template", "dataField": "value", "key": "fill", "min": {"type": "Color", "value": "#a8d5ff"}, "max": {"type": "Color", "value": "#08306b"}}].`);
					continue;
				}
				const schema = name && known && known.indexOf(key) !== -1 ? model.settingSchema(name, key) : undefined;
				// An axis' "bullet" is a function; a range's "bullet" is the AxisBullet itself
				if (key === "bullet" && isObject(v) && typeof v.type === "string" && JSON.stringify(schema || {}).indexOf("#/definitions/fn") !== -1) {
					say(errors, at, `"bullet" in "settings" takes a function: put the ${v.type} in "properties": {"bullet": {...}}, where the parser makes the function.`);
					continue;
				}
				if (schema) valueType(schema, v, at, key);
				// Gradient stops and animations are lists of plain objects whose values the parser reads
				if ((key === "stops" || key === "animations") && Array.isArray(v)) {
					v.forEach((item, i) => {
						if (isObject(item)) for (const [k, x] of Object.entries(item)) value(x, `${at}[${i}].${k}`, order);
						else value(item, `${at}[${i}]`, order);
					});
					continue;
				}
				if (key === "layout" && ["horizontal", "vertical", "grid"].indexOf(v as string) !== -1) continue;
				// In a part that exists, {"settings": {...}} without a type changes the
				// setting's own object (such as an axis's renderer) instead of replacing it
				if (existing && isBlock(v)) {
					block(v as { [key: string]: any }, at, null, order, true);
					continue;
				}
				if (key === "clusteredBullet") { seriesScope++; seriesTypes.push(name || ""); }
				value(v, at, order);
				if (key === "clusteredBullet") { seriesScope--; seriesTypes.pop(); }
			}
		}

		// A setting's value against its type in the schema
		function valueType(schema: Schema, v: unknown, at: string, key: string): void {
			// A block without a type, or an unknown class, is reported where it is read
			if (isBlock(v) || (typeof v === "string" && /^[#@](?![#@])/.test(v)) || (isObject(v) && typeof v.type === "string" && !isClass(v.type))) return;
			// Gradient stops and animations are read by the parser (parseStops)
			const unread = key === "stops" || key === "animations" ? undefined : model.unread(schema, v);
			if (unread) {
				say(errors, at + unread.path, `the parser doesn't read inside a plain object, so its "${unread.key}" stays as it is written: add "__parse": true to the object.`);
				return;
			}
			const wrong = model.mismatch(schema, outline(v));
			if (wrong && v === null) {
				say(warnings, at, `"${key}" doesn't take null: leave the setting out instead.`);
				return;
			}
			if (wrong) {
				const hint = typeof wrong.value === "string" ? closest(wrong.value, model.words(wrong.node)) : null;
				say(errors, at + wrong.path, `"${key}${wrong.path}" takes ${model.describe(wrong.node)}, not ${show(wrong.value)}.${hint ? ` Did you mean "${hint}"?` : ""}`);
				return;
			}
			const examples = model.examples(schema);
			if (examples && typeof v === "string" && examples.indexOf(v) === -1) {
				const hint = closest(v, examples);
				say(warnings, at, `"${v}" isn't one of the ${examples.join(", ")}; it works only if it is registered.${hint ? ` Did you mean "${hint}"?` : ""}`);
			}
		}

		function properties(p: unknown, path: string, name: string | null): void {
			if (!isObject(p)) { say(errors, path, `"properties" is an object.`); return; }
			const parts = name ? model.parts(name) : null;
			const known = name ? model.settings(name) : [];
			for (const [key, v] of Object.entries(p)) {
				const at = `${path}.${key}`;
				const part = parts && own(parts, key) ? parts[key] : undefined;
				if (key === "axisRanges" && name && (model.isKindOf(name, "Axis") || model.isKindOf(name, "Series"))) {
					say(errors, at, axisRangeHelp(model.isKindOf(name, "Series")));
					continue;
				}
				if ((isObject(v) && own(v, "__parseLogic")) || (Array.isArray(v) && v.some((x) => isObject(x) && own(x, "__parseLogic")))) {
					say(errors, at, RANGE_IN_REFS);
					continue;
				}
				if (key === "bullets" && part && !Array.isArray(v) && typeof v !== "string") {
					say(errors, at, `"bullets" is a list: [{"type": "Bullet", "settings": {"sprite": {...}}}].`);
					continue;
				}
				// A list template's items are made from its template
				if (part?.kind === "listTemplate" && !isObject(v)) {
					say(errors, at, `"${key}" aren't listed: they're made from a template. Write "${key}": {"properties": {"template": {"settings": {...}}}}.`);
					continue;
				}
				if (part?.kind === "template" && !isObject(v) && typeof v !== "string") {
					say(errors, at, `"${key}" is a template: {"settings": {...}}.`);
					continue;
				}
				// The template an object is made from takes a Template; a plain block breaks the chart
				if (key === "template" && name && part?.kind !== "listTemplate" && part?.kind !== "template" && isObject(v) && v.type !== "Template") {
					say(errors, at, `"template" can't be set on ${an(name)}: the chart breaks. Put these in its "settings"${model.parts(name).strokes ? `, or style its lines with "strokes": {"properties": {"template": {"settings": {...}}}}` : ""}.`);
					continue;
				}
				if (name && !part && key === "bullets") {
					say(errors, path, `${an(name)} has no "bullets": the parser fails on it.`);
				}
				else if (name && !part && known.indexOf(key) === -1 && key !== "bullet") {
					const hint = full(warnings) ? null : closest(key, Object.keys(parts || {}));
					say(warnings, path, `"${key}" isn't a part of ${name}; the parser leaves it out.${hint ? ` Did you mean "${hint}"?` : ""}`);
				}
				// A setting named here works only as a block that configures the object
				// the setting already holds (an axis's renderer), or as an axis's
				// "bullet", which the parser sets from here; it makes any other value
				// (heatRules, a number, a new object) a plain property
				else if (name && !part && key !== "bullet" && !isBlock(v)) {
					say(warnings, path, `"${key}" is a setting of ${name}: put it in "settings". From "properties" the parser doesn't set it.`);
				}
				if (key === "data") {
					if (typeof v === "string") {
						checkString(v, at, null);
						const name = /^#([^.#@[\]]+)$/.exec(v);
						const held = name ? defined.get(name[1]) : undefined;
						if (isObject(held) && typeof held.type !== "string") say(errors, at, `"${v}" holds an object, but "data" takes a list of rows: make "${name![1]}" the list itself, [{...}, {...}].`);
					}
					else if (!Array.isArray(v)) say(errors, at, `"data" is an array of rows or a "#ref" to one.`);
					else {
						v.forEach((row, i) => { if (typeof row === "string" || (isObject(row) && row.__parse === true)) value(row, `${at}[${i}]`, null); });
						rowsTypeColumn(v, at);
						rowRefs(v, at);
						dataColors(v, at);
					}
					continue;
				}
				// Objects of the wrong class in a part, or plain values: the parser leaves those out
				if (part?.of && (part.kind === "list" || part.kind === "object")) {
					const items = part.kind === "list" && Array.isArray(v) ? v : [v];
					const of = part.ofAny || [part.of!];
					const held = () => of.length > 1 ? { anyOf: of.map((c) => ({ $ref: "#/definitions/is_" + c })) } : { $ref: "#/definitions/is_" + of[0] };
					items.forEach((item, i) => {
						const itemAt = part.kind === "list" && Array.isArray(v) ? `${at}[${i}]` : at;
						if (item === null || (typeof item !== "object" && typeof item !== "string")) {
							say(errors, itemAt, `"${key}" holds ${model.describe(held())}, not ${JSON.stringify(item)}.`);
							return;
						}
						// A "#ref" to an object in refs is checked as that object
						if (typeof item === "string" && /^#[^#.]+$/.test(item)) item = defined.get(item.slice(1));
						if (isObject(item) && model.hasClass(item.type) && !of.some((c) => model.isKindOf(item.type, c))) {
							say(errors, itemAt, `"${key}" holds ${model.describe(held())}, not ${an(item.type)}.`);
						}
					});
				}
				// A template is configured, not replaced; blocks in its settings aren't merged
				const template = (t: unknown, tPath: string): void => {
					if (typeof t === "string") return checkString(t, tPath, null);
					if (!isObject(t)) return;
					if (t.type !== undefined) say(errors, tPath, `a "type" here makes a new object in place of the template, so the ${key} keep none of its settings: leave "type" out.`);
					// A line series copies its own fill and stroke into these templates
					if (name && model.isKindOf(name, "LineSeries") && isObject(t.settings) && (key === "fills" || key === "strokes")) {
						for (const own of key === "fills" ? ["fill", "fillPattern"] : ["stroke"]) {
							if (own in t.settings) say(warnings, `${tPath}.settings.${own}`, `the series sets its own "${own}" here, so this does nothing: set "${own}" in the series' "settings" instead.`);
						}
					}
					block(t, tPath, part!.of || null, null, false);
				};
				if (part?.kind === "template" && isObject(v)) { template(v, at); continue; }
				if (key === "bullets" && Array.isArray(v)) { seriesScope++; seriesTypes.push(name || ""); }
				if (key === "bullet") axisScope++;
				if (Array.isArray(v) || typeof v === "string" || (isObject(v) && typeof v.type === "string")) {
					value(v, at, null);
					if (key === "bullets" && Array.isArray(v)) { seriesScope--; seriesTypes.pop(); }
					if (key === "bullet") axisScope--;
					continue;
				}
				if (key === "bullet") axisScope--;
				if (isObject(v)) {
					// A part that already exists: a list template's settings are its class's
					if (part?.kind === "listTemplate") {
						for (const k of Object.keys(v)) if (k !== "properties") say(warnings, at, `"${k}" here does nothing: write "${key}": {"properties": {"template": {"settings": {...}}}}.`);
						template(v.properties?.template, `${at}.properties.template`);
					} else {
						block(v, at, part?.kind === "object" ? part.of || null : null, null, true);
					}
					continue;
				}
				value(v, at, null);
			}
		}

		function refs(r: unknown, path: string, outer: Set<string> | null): void {
			const groups = Array.isArray(r) ? r : [r];
			if (!Array.isArray(r)) say(warnings, path, `"refs" is an array of groups, one ref per group in the order they use each other. As one object, a ref can't use the others in it.`);
			// Nested in a part or a child, which is built after every enclosing ref
			const mine = new Set<string>();
			groups.forEach((g: unknown) => { if (isObject(g)) Object.keys(g).forEach((k) => mine.add(k)); });
			const usable = new Set<string>(outer || [...defined.keys()].filter((k) => !mine.has(k)));
			groups.forEach((g: unknown, i: number) => {
				if (!isObject(g)) { say(errors, `${path}[${i}]`, `each refs group is an object of name: value.`); return; }
				for (const [k, v] of Object.entries(g)) {
					if (v === null) { say(errors, `${path}[${i}].${k}`, `a ref can't be null: leave it out.`); continue; }
					// Rows: the parser reads only a "type" in them (and rows marked "__parse": true)
					if (Array.isArray(v) && v.length && v.every(isObject) && !v.every((row) => isClass(row.type))) {
						rowsTypeColumn(v, `${path}[${i}].${k}`);
						rowRefs(v, `${path}[${i}].${k}`);
						dataColors(v, `${path}[${i}].${k}`);
						v.forEach((row, j) => { if (row.__parse === true) value(row, `${path}[${i}].${k}[${j}]`, usable); });
						continue;
					}
					value(v, `${path}[${i}].${k}`, usable);
				}
				for (const k of Object.keys(g)) usable.add(k);
			});
			// What the object's own settings and properties can use: every group
			if (outer) for (const k of usable) outer.add(k);
		}

		// The top level
		if (typeof config.type !== "string") {
			errors.push(`The config needs a top-level "type": the chart (XYChart, PieChart, MapChart, Gantt...) or, for flow and hierarchy charts, the series (Sankey, Treemap...). Wrap the rest in it: {"type": "PieChart", "properties": {"series": [...]}}.`);
		} else {
			const top = new Set<string>();
			// Refs at the top are usable in its own settings and properties
			typed(config, "", top);
			if (model.hasClass(config.type) && !TOP.test(config.type)) {
				if (model.isKindOf(config.type, "Axis") || model.isKindOf(config.type, "Series")) {
					say(errors, "", `${an(config.type)} can't be at the top: it needs a chart to be in, and without one the page fails as it draws. Put it in a chart's "properties", such as {"type": "XYChart", "properties": {"${model.isKindOf(config.type, "Axis") ? "xAxes" : "series"}": [...]}}.`);
				}
				else say(warnings, "", `"${config.type}" at the top: a chart (XYChart, PieChart, MapChart, Gantt...) or a flow or hierarchy series is expected there.`);
			}
		}
		// "__parse": true reads an object as plain data, so its "type" builds nothing
		(function plainTyped(v: unknown, at: string, depth: number): void {
			if (depth > 200 || full(errors)) return;
			if (Array.isArray(v)) return v.forEach((x, i) => plainTyped(x, `${at}[${i}]`, depth + 1));
			if (!isObject(v)) return;
			const color = v.type === "Color" || v.type === "Percent";
			if (v.__parse === true && (color ? own(v, "value") : (model.hasClass(v.type) || v.type === "Template") && (own(v, "settings") || own(v, "properties")))) {
				say(errors, at, `"__parse": true makes this a plain object, so "type": "${v.type}" is only a key and no ${v.type} is made. Leave "__parse" out of an object that has a "type".`);
			}
			for (const [k, x] of Object.entries(v)) if (OPAQUE_KEYS.indexOf(k) === -1) plainTyped(x, at ? `${at}.${k}` : k, depth + 1);
		})(config, "", 0);

		if (config.root !== undefined && !isObject(config.root)) errors.push(`"root" is {"settings": {...}, "properties": {...}}.`);
		else if (isObject(config.root)) {
			const r = config.root;
			for (const k of Object.keys(r)) if (k !== "settings" && k !== "properties") say(warnings, "root", `"${k}" isn't read: "root" takes "settings" and "properties".`);
			if (isObject(r.settings)) {
				const rest = { ...r.settings };
				for (const k of PAGE_ROOT_SETTINGS) {
					if (own(rest, k)) { say(warnings, "root.settings", `"${k}" isn't set: the page decides it, not a config.`); delete rest[k]; }
				}
				if (own(rest, "sanitizeHTML") && rest.sanitizeHTML !== true) {
					say(warnings, "root.settings", `"sanitizeHTML" isn't set: a config can't turn HTML sanitizing off.`);
					delete rest.sanitizeHTML;
				}
				settings(rest, "root.settings", null, ROOT);
			}
			else if (r.settings !== undefined) settings(r.settings, "root.settings", null, ROOT);
			if (isObject(r.properties)) {
				for (const [k, v] of Object.entries(r.properties)) {
					if (ROOT_PROPERTIES.indexOf(k) === -1) say(warnings, "root.properties", `"${k}" isn't set: "root" takes only ${ROOT_PROPERTIES.join(", ")}.`);
					else if (k === "locale") continue;
					// The formatters and interfaceColors exist: {"settings": {...}} changes them
					else if (isObject(v) && v.type === undefined && (own(v, "settings") || own(v, "properties"))) block(v, `root.properties.${k}`, null, ROOT, true);
					else value(v, `root.properties.${k}`, ROOT);
				}
			} else if (r.properties !== undefined) say(errors, "root.properties", `"properties" is an object.`);
		}
		// Plugins are built after the chart; one whose class doesn't load is left out
		if (config.plugins !== undefined) {
			if (!Array.isArray(config.plugins)) errors.push(`"plugins" is an array of plugin objects, such as [{"type": "SliceGrouper", "settings": {...}}].`);
			else config.plugins.forEach((p: unknown, i: number) => {
				if (!isObject(p) || typeof p.type !== "string") say(warnings, `plugins[${i}]`, `a plugin is an object with a "type"; the parser leaves this one out.`);
				else typed(p, `plugins[${i}]`, null);
			});
		}

		// A series or axis made in refs but used nowhere isn't on the chart, and the
		// chart throws while it draws
		const used = new Set<string>();
		// Those in a chart's series and axes lists; a legend's "#s.dataItems" doesn't put a series on the chart
		const placed = new Set<string>();
		const place = (v: unknown): void => {
			if (typeof v === "string" && /^#[^#.]+$/.test(v)) {
				placed.add(v.slice(1));
				const held = defined.get(v.slice(1));
				if (Array.isArray(held)) held.forEach(place);
			}
			else if (Array.isArray(v)) v.forEach(place);
		};
		(function walk(v: unknown): void {
			if (typeof v === "string") {
				if (v.indexOf("#") === 0 && v.indexOf("##") !== 0) used.add(v.slice(1).split(".")[0]);
				return;
			}
			if (Array.isArray(v)) return v.forEach(walk);
			if (isObject(v)) {
				for (const [k, item] of Object.entries(v)) {
					if ((k === "series" || k === "xAxes" || k === "yAxes") && (Array.isArray(item) || own(v, "__parseLogic") === false)) place(item);
					walk(item);
				}
			}
		})(config);
		for (const [name, v] of defined) {
			const kind = isObject(v) && typeof v.type === "string" && /(Series|Axis)$/.test(v.type) && model.hasClass(v.type) ? v.type : null;
			const where = kind && /Axis$/.test(kind) ? "{\"xAxes\": [ ... ]} or {\"yAxes\": [ ... ]}" : "{\"series\": [ ... ]}";
			if (kind && !used.has(name)) {
				errors.push(`refs: "${name}" is a ${kind} that nothing uses, so it isn't on the chart. Add "#${name}" to the chart's "properties": ${where}.`);
			}
			else if (kind && !placed.has(name)) {
				errors.push(`refs: "${name}" is a ${kind} in none of the chart's lists, so it isn't drawn. Add "#${name}" to the chart's "properties": ${where}.`);
			}
			// Any other object nothing uses (data rows aside, and an axis range,
			// which adds itself to its axis), such as a heat rule left in "refs"
			else if (!used.has(name) && isObject(v) && !own(v, "__parseLogic")) {
				say(warnings, "refs", `"${name}" is never used: nothing refers to "#${name}", so it isn't part of the chart.${v.__parse === true && own(v, "dataField") ? ` A heat rule goes in the series' "heatRules": [...].` : ""}`);
			}
		}

		// A Gantt task belongs to the row whose id it has: a task with no id, or with
		// an id that no row has (a typo), is left off the chart without a word
		const setting = (o: unknown, k: string): string | null => (isObject(o) && isObject(o.settings) && typeof o.settings[k] === "string" ? o.settings[k] : null);
		(function gantts(v: unknown): void {
			if (Array.isArray(v)) return v.forEach(gantts);
			if (!isObject(v) || v.__parse === false) return;
			const p = v.properties;
			if (v.type === "Gantt" && isObject(p) && isObject(p.yAxis) && isObject(p.series)) {
				const rows = rowsOf(p.yAxis.properties?.data);
				const tasks = rowsOf(p.series.properties?.data);
				const rowKey = setting(p.yAxis, "categoryField") || "id";
				const taskKey = setting(p.series, "categoryYField") || "id";
				if (rows && tasks) {
					const ids = new Set(rows.filter(isObject).map((r) => r[rowKey]));
					const noId = tasks.filter((t) => isObject(t) && t[taskKey] === undefined).length;
					if (noId) errors.push(`Gantt: ${noId === 1 ? "a task has" : `${noId} tasks have`} no "${taskKey}". Each task's "${taskKey}" must match a row's "${rowKey}" in the "yAxis" data.`);
					const lost = tasks.filter((t) => isObject(t) && t[taskKey] !== undefined && !ids.has(t[taskKey])).map((t) => JSON.stringify((t as any)[taskKey]));
					if (lost.length) errors.push(`Gantt: ${lost.length === 1 ? "the task" : "the tasks"} ${lost.slice(0, 5).join(", ")}${lost.length > 5 ? " and more" : ""} ${lost.length === 1 ? "has" : "have"} an "${taskKey}" that no row of the "yAxis" data has. Each task's "${taskKey}" must match a row's "${rowKey}".`);
				}
			}
			for (const item of Object.values(v)) gantts(item);
		})(config);

		// A series' tooltip opens only from the chart's cursor, or a "tooltipText" on the series, its columns or its line;
		// a bullet's opens a plain tooltip of its own
		const deref = (v: unknown): unknown => (typeof v === "string" && /^#[^#.]+$/.test(v) ? defined.get(v.slice(1)) : v);
		const opens = (v: unknown): boolean => Array.isArray(v) ? v.some(opens)
			: isObject(v) && Object.keys(v).some((k) => ((k === "tooltipText" || k === "tooltipHTML") && !!v[k]) || opens(v[k]));
		const told = new Set<unknown>();
		(function xys(v: unknown): void {
			if (Array.isArray(v)) return v.forEach(xys);
			if (!isObject(v) || v.__parse === false) return;
			if (model.hasClass(v.type) && model.isKindOf(v.type, "XYChart") && !(isObject(v.settings) && v.settings.cursor) && isObject(v.properties)) {
				const list = deref(v.properties.series);
				(Array.isArray(list) ? list : [list]).forEach((s: unknown) => {
					const series = deref(s);
					if (!isObject(series) || told.has(series) || !isObject(series.settings)) return;
					const tip = series.settings.tooltip;
					if (!isObject(tip) || !isObject(tip.settings) || !(tip.settings.labelText || tip.settings.labelHTML)) return;
					const parts = isObject(series.properties) ? series.properties : {};
					if (series.settings.tooltipText || series.settings.tooltipHTML || opens(parts.columns) || opens(parts.strokes)) return;
					told.add(series);
					const name = typeof s === "string" ? s.slice(1) : typeof series.settings.name === "string" ? series.settings.name : "";
					const columns = typeof series.type === "string" && model.hasClass(series.type) && model.isKindOf(series.type, "BaseColumnSeries");
					say(warnings, "series", `the tooltip of ${name ? `the series "${name}"` : "a series"} never opens: add "cursor": {"type": "XYCursor"} to the chart's settings${columns ? `, or "tooltipText" to the template of its columns` : ""}.`);
				});
			}
			for (const item of Object.values(v)) xys(item);
		})(config);

	} catch (e) {
		if (!(e instanceof RangeError)) throw e;
		errors.push("The config is nested too deeply to check (or to build): flatten it.");
	}

	return { errors, warnings, classes: [...classes].sort(), geodata: [...geodata].sort() };
}
