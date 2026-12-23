/**
 * Tools an AI model calls to build and change a chart, in the formats of the
 * common AI APIs, and the instructions that teach it the config format.
 */
import type { LiveChart, ILiveChartResult } from "./LiveChart";
import type { Schema } from "./Model";

import { checkConfig } from "./Check";
import { isObject } from "./Model";

/**
 * A tool, as a name, what it does, and a JSON Schema of its input.
 */
export interface IToolDefinition {
	name: string;
	description: string;
	parameters: Schema;
}

/**
 * What a tool call returns: text for the model, and whether it failed.
 */
export interface IToolResult {
	text: string;
	isError: boolean;
}

/**
 * The formats [[getTools]] writes tool definitions in.
 */
export type ToolFormat = "json" | "anthropic" | "openai" | "openai-responses" | "mcp";

const CONFIG = {
	type: "object",
	description: "An amCharts 5 JSON config: an object with a top-level \"type\", such as \"XYChart\", \"PieChart\" or \"MapChart\".",
};

/**
 * The tools, in a neutral format; [[getTools]] gives them in the format of an
 * AI API.
 */
export const toolDefinitions: Array<IToolDefinition> = [
	{
		name: "create_chart",
		description: "Draws a new chart from a whole amCharts 5 JSON config, in place of the chart shown. The config is checked first: if the answer lists errors, nothing changed, so fix them and call it again.",
		parameters: { type: "object", properties: { config: CONFIG }, required: ["config"] },
	},
	{
		name: "update_chart",
		description: "Changes the chart shown with JSON Patch operations (RFC 6902) on its config, such as {\"op\": \"replace\", \"path\": \"/properties/series/0/settings/fill\", \"value\": {\"type\": \"Color\", \"value\": \"#d04a3a\"}}. Paths are in the config get_chart_config returns. If the answer lists errors, nothing changed.",
		parameters: {
			type: "object",
			properties: {
				changes: {
					type: "array",
					description: "JSON Patch operations, applied in order.",
					items: {
						type: "object",
						properties: {
							op: { type: "string", enum: ["add", "remove", "replace", "move", "copy", "test"] },
							path: { type: "string", description: "JSON Pointer to the place to change, such as \"/settings/paddingTop\". \"-\" at the end of a list adds to it." },
							value: { description: "The new value, for add, replace and test." },
							from: { type: "string", description: "Where to take the value from, for move and copy." },
						},
						required: ["op", "path"],
					},
				},
			},
			required: ["changes"],
		},
	},
	{
		name: "get_chart_config",
		description: "Returns the JSON config of the chart shown, to read before changing it with update_chart. Long data lists are shortened in it; their rows are all still in the chart.",
		parameters: { type: "object", properties: {} },
	},
	{
		name: "check_chart_config",
		description: "Checks an amCharts 5 JSON config without drawing it, and lists what to fix.",
		parameters: { type: "object", properties: { config: CONFIG }, required: ["config"] },
	},
	{
		name: "undo_chart_change",
		description: "Takes back the last change to the chart, when the person asks to undo it.",
		parameters: { type: "object", properties: {} },
	},
];

/**
 * The tool definitions in the format of an AI API:
 *
 * * `"anthropic"` - Claude Messages API: `{ name, description, input_schema }`
 * * `"openai"` - OpenAI Chat Completions: `{ type: "function", function: { name, description, parameters } }`
 * * `"openai-responses"` - OpenAI Responses API: `{ type: "function", name, description, parameters }`
 * * `"mcp"` - Model Context Protocol: `{ name, description, inputSchema }`
 * * `"json"` - `{ name, description, parameters }`, for other APIs
 *
 * Only the Claude format is tested against a live model; the others follow
 * each API's documented shape.
 *
 * @param   format  Format
 * @return          Tool definitions
 * @since 5.26.0
 */
export function getTools(format: ToolFormat = "json"): Array<any> {
	return toolDefinitions.map(({ name, description, parameters }) => {
		switch (format) {
			case "anthropic": return { name, description, input_schema: parameters };
			case "openai": return { type: "function", function: { name, description, parameters } };
			case "openai-responses": return { type: "function", name, description, parameters };
			case "mcp": return { name, description, inputSchema: parameters };
			default: return { name, description, parameters };
		}
	});
}

// Lists of more than this many rows are shortened in get_chart_config
const ROWS = 20;

// The colors series are drawn in, also those the chart picked itself, which
// the config doesn't hold
function drawnColors(top: any): string {
	const found: Array<string> = [];
	const hex = (color: any) => color && color.toCSSHex ? color.toCSSHex() : undefined;
	const walk = (entity: any): void => {
		if (found.length >= 20) return;
		if (entity.isType("Series")) {
			const name = entity.get("name") ? `"${entity.get("name")}"` : `${entity.className} ${found.length + 1}`;
			if (entity.isType("PercentSeries")) {
				const slices = entity.dataItems.slice(0, 12).map((d: any) => `${d.get("category")} ${hex(d.get("slice") && d.get("slice").get("fill"))}`);
				found.push(`${name}: ${slices.join(", ")}`);
			}
			else {
				const fill = hex(entity.get("fill"));
				const stroke = hex(entity.get("stroke"));
				found.push(`${name}: ${fill && stroke && fill !== stroke ? `fill ${fill}, stroke ${stroke}` : fill || stroke || "none"}`);
			}
			return;
		}
		if (entity.children) entity.children.each(walk);
	};
	walk(top);
	return found.length ? `\n\nColors as drawn: ${found.join("; ")}.` : "";
}

function shorten(value: unknown, path: string, notes: Array<string>): unknown {
	if (Array.isArray(value)) {
		const rows = value.length > ROWS && value.every(isObject);
		if (rows) {
			notes.push(`${path} has ${value.length} rows; the first ${ROWS} are shown.`);
		}
		return (rows ? value.slice(0, ROWS) : value).map((item, i) => shorten(item, `${path}/${i}`, notes));
	}
	if (isObject(value)) {
		const result: { [key: string]: unknown } = {};
		Object.keys(value).forEach((key) => result[key] = shorten(value[key], `${path}/${key.replace(/~/g, "~0").replace(/\//g, "~1")}`, notes));
		return result;
	}
	return value;
}

function answer(result: ILiveChartResult, done: string, again: string): IToolResult {
	const warnings = result.warnings.length ? `\n\nAlso, these do nothing:\n- ${result.warnings.join("\n- ")}` : "";
	if (result.ok) {
		return { text: done + warnings, isError: false };
	}
	return { text: `${again}\n- ${result.errors.join("\n- ")}${warnings}`, isError: true };
}

/**
 * Runs a tool call from a model on a [[LiveChart]], and returns the text to
 * send back to the model.
 *
 * ```TypeScript
 * const result = await am5plugins_ai.runTool(live, call.name, call.input);
 * // send result.text back as the tool's result; result.isError says if it failed
 * ```
 *
 * @param   live   The chart the tools act on
 * @param   name   Tool name
 * @param   input  Tool input, as an object or a JSON string
 * @return         Text for the model, and whether the call failed
 * @since 5.26.0
 */
export async function runTool(live: LiveChart, name: string, input: unknown): Promise<IToolResult> {
	let args: any = input;
	if (typeof args === "string") {
		try {
			args = JSON.parse(args || "{}");
		}
		catch (e) {
			return { text: `The tool input isn't valid JSON: ${(e as Error).message}`, isError: true };
		}
	}
	if (!isObject(args)) {
		args = {};
	}
	// Some models send a config or a list of changes as JSON text
	for (const key of ["config", "changes"]) {
		if (typeof args[key] === "string") {
			try {
				args[key] = JSON.parse(args[key]);
			}
			catch (e) {
				return { text: `"${key}" isn't valid JSON: ${(e as Error).message}. Send it as an object, not as text.`, isError: true };
			}
		}
	}

	try {
		return await runParsed(live, name, args);
	}
	catch (e) {
		// A tool answers with an error and never throws, so the model can try again
		return { text: `The tool failed: ${(e as Error).message}`, isError: true };
	}
}

async function runParsed(live: LiveChart, name: string, args: any): Promise<IToolResult> {
	switch (name) {
		case "create_chart":
			return answer(await live.load(args.config), "The chart is drawn.", "The chart wasn't drawn. Fix these in the config and call create_chart again:");

		case "update_chart":
			return answer(await live.update(args.changes), "The chart is changed.", "The chart wasn't changed. Fix these and call update_chart again:");

		case "get_chart_config": {
			const config = live.config;
			if (config === undefined) {
				return { text: "There is no chart yet: draw one with create_chart.", isError: true };
			}
			const notes: Array<string> = [];
			const text = JSON.stringify(shorten(config, "", notes));
			const colors = live.chart ? drawnColors(live.chart) : "";
			return { text: (notes.length ? `${text}\n\nShortened: ${notes.join(" ")}` : text) + colors, isError: false };
		}

		case "check_chart_config": {
			const { errors, warnings } = checkConfig(args.config);
			if (!errors.length && !warnings.length) {
				return { text: "The config is fine.", isError: false };
			}
			const parts: Array<string> = [];
			if (errors.length) {
				parts.push(`Fix these:\n- ${errors.join("\n- ")}`);
			}
			if (warnings.length) {
				parts.push(`These do nothing:\n- ${warnings.join("\n- ")}`);
			}
			return { text: parts.join("\n\n"), isError: errors.length > 0 };
		}

		case "undo_chart_change":
			return answer(await live.undo(), "The last change is taken back.", "Nothing was taken back:");

		default:
			return { text: `There is no tool "${name}". The tools are ${toolDefinitions.map((tool) => tool.name).join(", ")}.`, isError: true };
	}
}

/**
 * Instructions for the model: how to write amCharts 5 JSON configs, and how
 * to use the tools. Put them in the system prompt, with anything about your
 * own data. They are a few thousand tokens long and go with every request,
 * so cache them if your provider can.
 *
 * @since 5.26.0
 */
export const instructions = `You make and change amCharts 5 charts for the person you talk to, by writing JSON configs that the page draws.

Tools:
- create_chart draws a chart from a whole config, in place of the one shown.
- update_chart changes the chart shown with JSON Patch operations on its config. Read the config with get_chart_config first if you don't have it.
- get_chart_config returns the config of the chart shown.
- check_chart_config checks a config without drawing it.
- undo_chart_change takes back the last change.
Every config is checked first. If a tool answers with errors, nothing changed: fix them and call it again.

How a config is written:
- Every object the chart builds has a "type" with its class name, its settings in "settings", its parts in "properties" and what it contains in "children": {"type": "XYChart", "settings": {...}, "properties": {...}}. A renderer or a tooltip too: {"type": "AxisRendererY", "settings": {"inversed": true}}.
- Data rows go in "properties": {"data": [...]} of the series, and of a CategoryAxis too. Write numbers without quotes, and dates as timestamps in milliseconds.
- Data rows are used as they are written. A color in a row, for "templateField", needs "__parse": true on the row and on the object around the color: {"month": "Feb", "sales": -15, "__parse": true, "columnSettings": {"__parse": true, "fill": {"type": "Color", "value": "#d04a3a"}}}, with "templateField": "columnSettings" in the columns' template. An object's own settings win over its "templateField": leave out of them what the rows set. Something for one item only, such as one slice pulled out ("shiftRadius": 20), goes in that row this way: in the template it applies to every item.
- Colors are {"type": "Color", "value": "#3366cc"}; percents are {"type": "Percent", "value": 50}.
- Stripes: "fillPattern": {"type": "LinePattern", "settings": {"color": {"type": "Color", "value": "#ffffff"}, "rotation": 45, "gap": 6}}. A pattern is drawn over the fill, so give it a color that stands out from the fill.
- A template sets how every column, slice or label looks, with no "type": "properties": {"columns": {"properties": {"template": {"settings": {"cornerRadiusTL": 4}}}}}.
- "refs" is a list of groups of named objects, and "#name" uses one. Use names from earlier groups, so put axes in a group before the series that use them. A series' "heatRules" are the exception: they name the series itself, as in the map below.
- Bullets go in a series' "properties": {"bullets": [{"type": "Bullet", "settings": {"sprite": {"type": "Circle", "settings": {"radius": 4}}}}]}. In them, "@series" is the series, and "@series.get('fill')" its color: a setting is read with get. A Label made in a config, in a bullet or a title, shows {placeholders} such as {valueY} only with "populateText": true in its settings.
- A plain object, with no "type", is used as it is written. One that holds refs or typed values, such as a heat rule, needs "__parse": true.
- In settings, text that starts with "#" or "@" is written with it twice, as in a number format: "numberFormat": "##,###.00". Data is used as written: "#1 seller" stays "#1 seller".
- A config is data: no functions, no code and no themes.
- Pictures, map images and links come only from the page's own site, unless the page allows others: an address on another site is refused.

A column chart:
{"type": "XYChart", "settings": {"cursor": {"type": "XYCursor"}}, "properties": {"xAxes": ["#x"], "yAxes": ["#y"], "series": ["#s"]}, "refs": [
 {"data": [{"month": "Jan", "sales": 120}, {"month": "Feb", "sales": 145}]},
 {"x": {"type": "CategoryAxis", "settings": {"categoryField": "month", "renderer": {"type": "AxisRendererX", "settings": {"minGridDistance": 30}}}, "properties": {"data": "#data"}},
  "y": {"type": "ValueAxis", "settings": {"min": 0, "renderer": {"type": "AxisRendererY"}}}},
 {"s": {"type": "ColumnSeries", "settings": {"name": "Sales", "xAxis": "#x", "yAxis": "#y", "categoryXField": "month", "valueYField": "sales", "tooltip": {"type": "Tooltip", "settings": {"labelText": "{valueY}"}}}, "properties": {"data": "#data"}}}
]}

Columns and bars start at 0: give their value axis "min": 0, unless a value is negative. "minGridDistance": 30 gives every category its label. The "cursor" opens the series' "tooltip" where the pointer is; without a cursor, it opens only when the series, or its columns' template, has "tooltipText". A bullet's "tooltipText" opens a plain tooltip of its own.

A world map with countries colored by their values, grey where there is no value:
{"type": "MapChart", "settings": {"projectionName": "geoMercator"}, "properties": {"series": ["#s"]}, "refs": [
 {"s": {"type": "MapPolygonSeries", "settings": {"geoJSON": "am5geodata_worldLow", "exclude": ["AQ"], "valueField": "value", "calculateAggregates": true,
   "heatRules": [{"__parse": true, "target": "#s.mapPolygons.template", "dataField": "value", "key": "fill", "min": {"type": "Color", "value": "#a8d5ff"}, "max": {"type": "Color", "value": "#08306b"}}]},
  "properties": {"data": [{"id": "US", "value": 500}, {"id": "DE", "value": 300}],
   "mapPolygons": {"properties": {"template": {"settings": {"fill": {"type": "Color", "value": "#d9d9d9"}, "tooltipText": "{name}: {value}"}}}}}}}
]}
Countries are blue unless the template gives them a fill, so give them one, like the grey above, whenever some are highlighted.
To start the map on a place, add "homeGeoPoint": {"longitude": 12, "latitude": 52}, "homeZoomLevel": 4 and "autoHome": true to the chart's settings.

Other common charts:
- Lines over time: a DateAxis with "baseInterval": {"timeUnit": "day", "count": 1} and LineSeries with "valueXField" (timestamps) and "valueYField". Their tooltips need the chart's "cursor".
- Pie or donut: a PieChart with a PieSeries ("valueField", "categoryField"); "innerRadius": {"type": "Percent", "value": 50} on the chart makes a donut.
- A legend: {"type": "Legend", "settings": {"centerX": {"type": "Percent", "value": 50}, "x": {"type": "Percent", "value": 50}}, "properties": {"data": ["#s"]}} in the chart's "children", listing the series it names; for a pie, "data": "#s.dataItems" lists the slices. Give the chart "layout": "vertical" in its settings, or the legend covers the plot. A chart with two or more series needs one.
- A target line or a band: an axis range, in "refs", in a group after the one with its axis: {"target": {"__parseLogic": "axisRange", "axis": "#y", "settings": {"value": 130, "grid": {"type": "Grid", "settings": {"stroke": {"type": "Color", "value": "#e05a47"}, "strokeOpacity": 1, "strokeDasharray": [4, 4]}}, "label": {"type": "AxisLabel", "settings": {"text": "Target", "fill": {"type": "Color", "value": "#ffffff"}, "background": {"type": "RoundedRectangle", "settings": {"fill": {"type": "Color", "value": "#e05a47"}}}}}}}}. The label's background covers the axis's own label at that value, so the two don't overlap. A band adds "endValue" and "axisFill": {"type": "Graphics", "settings": {"visible": true, "fill": {...}, "fillOpacity": 0.2}}. A part of a series in another color, such as below zero: {"__parseLogic": "seriesAxisRange", "series": "#s", "axis": "#y", "settings": {"value": 0, "endValue": -100000}, "strokes": {"stroke": {...}}, "fills": {"fill": {...}}}; on a column series, "columns": {"fill": {...}} instead. Never "axisRanges" in "properties": the parser fails on it.
- Number formats: "numberFormat" in an axis's settings, or {valueY.formatNumber('#,###.00')} in a text (it doesn't start with "#", so one is enough). For the whole chart: "root": {"properties": {"numberFormatter": {"settings": {"numberFormat": "##,###"}}}} at the top of the config. A chart's own "numberFormatter" is used by nothing.
- A title above the chart: {"type": "Label", "index": 0, "settings": {"text": "Sales", "fontSize": 18, "x": {"type": "Percent", "value": 50}, "centerX": {"type": "Percent", "value": 50}}} in the chart's "children", with "layout": "vertical". Without "index": 0 it goes under the plot. Keep a title to a few words: a long one is cut off in a narrow chart, such as on a phone.

Copy the person's numbers exactly. Keep a change to what was asked, and say in a sentence what you changed.`;
