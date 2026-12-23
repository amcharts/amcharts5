import type { Root } from "../../core/Root";
import type { Container } from "../../core/render/Container";
import type { Sprite } from "../../core/render/Sprite";
import type { IDisposer } from "../../core/util/Disposer";
import type { IPatchOperation } from "./Patch";

import { JsonParser } from "../json/Json";
import { Entity } from "../../core/util/Entity";
import { checkConfig } from "./Check";
import { inspectChart, rendered } from "./Inspect";
import { applyPatch, mergePatch } from "./Patch";
import { outsideUrls, urlCheck } from "./Urls";

/**
 * Settings of [[LiveChart]]. Each `LiveChart` should have a [[Root]] of its
 * own: its rules for links, pictures and HTML apply to everything on it.
 *
 * @since 5.26.0
 */
export interface ILiveChartSettings {

	/**
	 * Container the chart goes in.
	 *
	 * @default root.container
	 */
	parent?: Container;

	/**
	 * Geodata packs and locales the configs name, as in [[JsonParser]]'s
	 * `resources`, e.g. `{ am5geodata_worldLow }`.
	 */
	resources?: { [name: string]: unknown };

	/**
	 * Checks each config with `checkConfig()` before building it, and the
	 * built chart with `inspectChart()`. A config with errors changes nothing;
	 * what the inspection finds comes back as warnings.
	 *
	 * @default true
	 */
	check?: boolean;

	/**
	 * Keeps what the viewer did on the chart when it is rebuilt: axis zoom,
	 * hidden series and slices, and a map's zoom, position and rotation.
	 * What the new config sets itself wins.
	 *
	 * @default true
	 */
	keepView?: boolean;

	/**
	 * How many configs undo can go back.
	 *
	 * @default 50
	 */
	maxUndo?: number;

	/**
	 * Called after every change, undo and redo.
	 */
	onChange?: (live: LiveChart) => void;

	/**
	 * The largest config, in characters of JSON, that a load or change may
	 * leave. A bigger one is refused, so that one tool call can't freeze the
	 * page.
	 *
	 * @default 5000000
	 */
	maxSize?: number;

	/**
	 * How deep a config or a change may nest. Charts need about 10 levels.
	 *
	 * @default 64
	 */
	maxDepth?: number;

	/**
	 * Other sites a config may show pictures and map images from, and link
	 * to: addresses that allowed ones start with, such as
	 * `"https://cdn.example.com/flags/"`, or a scheme such as `"https:"`.
	 * `"*"` allows any address.
	 *
	 * Otherwise a config may use only addresses on the page's own site, and
	 * `data:` images. A config with another one is refused, also when `check`
	 * is `false`. An address that data fills in later, such as
	 * `<img src="{flag}">`, is left out when the chart shows it: in all HTML,
	 * pictures and links of the `Root`, while the chart is on it.
	 *
	 * Whatever this setting is, while the chart is on the `Root`, its HTML is
	 * sanitized also if the `Root`'s `sanitizeHTML` is `false`, and stays
	 * inside the chart: `position: fixed` can't take it over the page.
	 *
	 * @default []
	 */
	allowedUrls?: Array<string>;
}

export interface ILiveChartResult {

	/**
	 * `true` if the chart now shows the config.
	 */
	ok: boolean;

	/**
	 * Why the chart wasn't changed, in plain words.
	 */
	errors: Array<string>;

	/**
	 * What in the config does nothing, in plain words.
	 */
	warnings: Array<string>;
}

// One thing the viewer can change on a chart: an axis's zoom, whether a
// series and its slices are hidden, a map's view
interface IViewItem {
	key: string;
	entity: any;
	state: string;
}

const MAP_VIEW = ["zoomLevel", "translateX", "translateY", "rotationX", "rotationY", "rotationZ"];

// What work started before dispose() answers
function disposed(): ILiveChartResult {
	return { ok: false, errors: ["Nothing changed: the chart was disposed."], warnings: [] };
}

function copy<T>(value: T): T {
	return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

// Whether a value nests deeper than the limit, counted without recursion
function deeper(value: unknown, limit: number): boolean {
	const stack: Array<[unknown, number]> = [[value, 1]];
	while (stack.length) {
		const [item, depth] = stack.pop()!;
		if (item !== null && typeof item === "object") {
			if (depth > limit) {
				return true;
			}
			for (const key of Object.keys(item as object)) {
				stack.push([(item as any)[key], depth + 1]);
			}
		}
	}
	return false;
}

function view(top: Sprite): Array<IViewItem> {
	const items: Array<IViewItem> = [];
	const counts: { [key: string]: number } = {};
	const add = (entity: any, state: unknown, name?: unknown) => {
		const base = entity.className + (name != null ? ":" + name : "");
		counts[base] = (counts[base] || 0) + 1;
		items.push({ key: base + "#" + counts[base], entity, state: JSON.stringify(state) });
	};
	const walk = (entity: any): void => {
		if (entity.isType("Axis")) {
			add(entity, [entity.get("start", 0), entity.get("end", 1)]);
			return;
		}
		if (entity.isType("Series")) {
			const hidden: Array<unknown> = [];
			if (entity.dataItems.length < 1000) {
				entity.dataItems.forEach((dataItem: any, i: number) => {
					if (dataItem.isHidden && dataItem.isHidden()) {
						hidden.push(dataItem.get("category") ?? i);
					}
				});
			}
			add(entity, [entity.isHidden(), hidden], entity.get("name"));
			return;
		}
		if (entity.isType("MapChart")) {
			add(entity, MAP_VIEW.map((key) => entity.get(key)));
		}
		if (entity.children) {
			entity.children.each(walk);
		}
	};
	walk(top);
	return items;
}

// A map goes to its home view in its first frames, so its view is compared
// only once it has drawn
function settles(item: IViewItem): boolean {
	return item.entity.isType("MapChart");
}

// Puts the viewer's changes on the new chart, where the config left them as
// they were
function restore(fresh: Array<IViewItem>, before: { [key: string]: string }, now: Array<IViewItem>, settled: boolean): void {
	const newItems: { [key: string]: IViewItem } = {};
	fresh.forEach((item) => newItems[item.key] = item);

	now.forEach((item) => {
		const target = newItems[item.key];
		if (!target || settles(item) !== settled || before[item.key] !== target.state || before[item.key] === item.state) {
			return;
		}
		const entity = target.entity;
		const state = JSON.parse(item.state);
		if (entity.isType("Axis")) {
			entity.zoom(state[0], state[1], 0);
		}
		else if (entity.isType("Series")) {
			if (state[0]) {
				entity.hide(0);
			}
			if (state[1].length) {
				entity.events.once("datavalidated", () => {
					entity.dataItems.forEach((dataItem: any, i: number) => {
						if (state[1].indexOf(dataItem.get("category") ?? i) !== -1) {
							entity.hideDataItem(dataItem, 0);
						}
					});
				});
			}
		}
		else if (entity.isType("MapChart")) {
			MAP_VIEW.forEach((key, i) => {
				if (state[i] != null) {
					entity.set(key, state[i]);
				}
			});
		}
	});
}

// What a config's "root" section changes on the root, besides its settings
const ROOT_VALUES = ["locale", "utc", "fps", "tabindex", "numberFormatter", "dateFormatter", "durationFormatter", "interfaceColors"];

interface IRootState {
	// The settings it holds, all of them when undefined
	keys: Array<string> | undefined;
	settings: { [key: string]: unknown };
	computed: { [key: string]: unknown };
	values: { [key: string]: unknown };
	// The settings of the formatters and interface colors
	entities: { [key: string]: { [key: string]: unknown } };
}

const has = (object: object, key: string): boolean => Object.prototype.hasOwnProperty.call(object, key);
const isObject = (value: unknown): value is { [key: string]: unknown } => !!value && typeof value === "object" && !Array.isArray(value);

// The root's state, or only what a config's "root" section names
function rootState(root: Root, section?: { [key: string]: unknown }): IRootState {
	const r = root as any;
	const keys = section ? (isObject(section.settings) ? Object.keys(section.settings) : []) : undefined;
	const pick = (from: { [key: string]: unknown }) => {
		const out: { [key: string]: unknown } = {};
		Object.keys(from).forEach((key) => {
			if (!keys || keys.indexOf(key) !== -1) {
				out[key] = from[key];
			}
		});
		return out;
	};
	const values: { [key: string]: unknown } = {};
	const entities: { [key: string]: { [key: string]: unknown } } = {};
	ROOT_VALUES.forEach((key) => {
		if (!section || (isObject(section.properties) && has(section.properties, key))) {
			values[key] = r[key];
			if (r[key] instanceof Entity) {
				entities[key] = { ...r[key]._settings };
			}
		}
	});
	return { keys, settings: pick(r._settings), computed: pick(r._computedSettings), values, entities };
}

function setRootState(root: Root, state: IRootState): void {
	const r = root as any;
	if (root.isDisposed()) {
		return;
	}
	Object.keys(state.values).forEach((key) => {
		r[key] = state.values[key];
		const entity = r[key];
		const saved = state.entities[key];
		if (entity instanceof Entity && saved) {
			Object.keys(entity._settings).forEach((k) => {
				if (!has(saved, k)) {
					entity.remove(k as any);
				}
			});
			entity.setAll(saved);
		}
	});
	[[r._settings, state.settings], [r._computedSettings, state.computed]].forEach(([now, saved]) => {
		(state.keys || Object.keys(now).concat(Object.keys(saved))).forEach((key) => {
			if (has(saved, key)) {
				now[key] = saved[key];
			} else {
				delete now[key];
			}
		});
	});
	r._reapplySettings();
}

/**
 * Keeps a chart in step with a JSON config that changes, such as one an AI
 * writes: each change is checked, then the chart is rebuilt from the new
 * config in the same frame, keeping what the viewer did on it (zoom, hidden
 * series). Changes can be undone and redone. What a config's `root` section
 * changes (number formats, `fps`...) lasts while that config is shown: undo,
 * the next config and `dispose()` put it back as the page had it.
 *
 * ```TypeScript
 * const live = am5plugins_ai.LiveChart.new(root);
 * await live.load(config);
 * await live.update([{ op: "replace", path: "/settings/paddingTop", value: 40 }]);
 * await live.undo();
 * ```
 *
 * A config that can't be used doesn't reject the promise: the result has
 * `ok: false` and says why in `errors`. Calls run one after another.
 *
 * @since 5.26.0
 */
export class LiveChart {
	protected _root: Root;
	protected _settings: ILiveChartSettings;
	protected _chart: Sprite | undefined;
	protected _baseline: { [key: string]: string } = {};
	protected _history: Array<unknown> = [];
	protected _at: number = -1;
	protected _queue: Promise<unknown> = Promise.resolve();
	protected _urlCheck: ((url: string) => boolean) | undefined;
	protected _guardDisposer: IDisposer | undefined;
	// The root as the page has it, while the config's "root" section changes it
	protected _pageRoot: IRootState | undefined;
	// Goes up on dispose(), so work started before it stops
	protected _generation: number = 0;

	/**
	 * IMPORTANT! Do not instantiate this class via `new Class()` syntax.
	 *
	 * Use static method `Class.new()` instead.
	 *
	 * @see {@link https://docs.amcharts.com/v5/getting-started/#new-element-syntax} for more info
	 * @ignore
	 */
	constructor(root: Root, settings: ILiveChartSettings, isReal: boolean) {
		if (!isReal) {
			throw new Error("You cannot use `new Class()`, instead use `Class.new()`");
		}
		this._root = root;
		this._settings = settings;
		this._urlCheck = urlCheck(root.dom.ownerDocument, settings.allowedUrls);
	}

	/**
	 * Use this method to create an instance of this class.
	 *
	 * @see {@link https://docs.amcharts.com/v5/getting-started/#new-element-syntax} for more info
	 * @param   root      Root element
	 * @param   settings  Settings
	 * @return            Instantiated object
	 */
	static new(root: Root, settings: ILiveChartSettings = {}): LiveChart {
		return new LiveChart(root, settings, true);
	}

	/**
	 * The chart built from the current config.
	 */
	public get chart(): Sprite | undefined {
		return this._chart;
	}

	/**
	 * A copy of the current config.
	 */
	public get config(): any {
		return copy(this._history[this._at]);
	}

	/**
	 * Whether there is a change to undo.
	 */
	public get canUndo(): boolean {
		return this._at > 0;
	}

	/**
	 * Whether there is an undone change to redo.
	 */
	public get canRedo(): boolean {
		return this._at < this._history.length - 1;
	}

	/**
	 * Builds the chart from a whole config, in place of the one shown.
	 *
	 * @param   config  Config
	 * @return          Whether it was built, and what to fix if not
	 */
	public load(config: unknown): Promise<ILiveChartResult> {
		return this._run(() => this._tooDeep(config) || this._apply(copy(config)));
	}

	/**
	 * Changes the chart: JSON Patch operations, or a JSON Merge Patch object,
	 * applied to the current config.
	 *
	 * @param   change  JSON Patch operations, or a merge patch
	 * @return          Whether the chart changed, and what to fix if not
	 */
	public update(change: Array<IPatchOperation> | { [key: string]: unknown }): Promise<ILiveChartResult> {
		return this._run(() => {
			if (this._at < 0) {
				return { ok: false, errors: ["There is no chart to change yet: load a config first."], warnings: [] };
			}
			const tooDeep = this._tooDeep(change);
			if (tooDeep) {
				return tooDeep;
			}
			let ops: Array<IPatchOperation> | undefined;
			if (Array.isArray(change)) {
				ops = change;
			}
			else if (!change || typeof change != "object") {
				return { ok: false, errors: [`Nothing changed: the changes are a list of JSON Patch operations, such as [{"op": "replace", "path": "/settings/paddingTop", "value": 40}].`], warnings: [] };
			}
			else if (typeof change.op == "string" && typeof change.path == "string") {
				// one operation, not in a list
				ops = [change as any];
			}
			if (ops && !ops.length) {
				return { ok: false, errors: ["Nothing changed: the list of changes is empty."], warnings: [] };
			}
			const current = this._history[this._at];
			let config: unknown;
			try {
				config = ops ? applyPatch(current, ops) : mergePatch(current, change);
			}
			catch (e) {
				return { ok: false, errors: [`Nothing changed. ${(e as Error).message}`], warnings: [] };
			}
			if (JSON.stringify(config) === JSON.stringify(current)) {
				return { ok: false, errors: ["Nothing changed: these changes leave the config as it was."], warnings: [] };
			}
			return this._apply(config);
		});
	}

	/**
	 * Goes back to the config before the last change.
	 *
	 * @return  Whether the chart changed
	 */
	public undo(): Promise<ILiveChartResult> {
		return this._run(() => this._go(this._at - 1));
	}

	/**
	 * Goes forward again to an undone change.
	 *
	 * @return  Whether the chart changed
	 */
	public redo(): Promise<ILiveChartResult> {
		return this._run(() => this._go(this._at + 1));
	}

	/**
	 * Disposes the chart and forgets the configs.
	 */
	public dispose(): void {
		this._generation++;
		if (this._chart) {
			this._chart.dispose();
			this._chart = undefined;
		}
		if (this._guardDisposer) {
			this._guardDisposer.dispose();
			this._guardDisposer = undefined;
		}
		if (this._pageRoot) {
			setRootState(this._root, this._pageRoot);
			this._pageRoot = undefined;
		}
		this._history = [];
		this._at = -1;
	}

	// One change at a time, in the order they were asked for
	protected _run(work: () => ILiveChartResult | Promise<ILiveChartResult>): Promise<ILiveChartResult> {
		const generation = this._generation;
		const result = this._queue.then(() => generation === this._generation ? work() : disposed());
		this._queue = result.catch(() => undefined);
		return result;
	}

	protected async _go(at: number): Promise<ILiveChartResult> {
		if (at < 0 || at >= this._history.length) {
			return { ok: false, errors: [at < 0 ? "There is nothing to undo." : "There is nothing to redo."], warnings: [] };
		}
		const generation = this._generation;
		const error = await this._build(this._history[at], []);
		if (generation !== this._generation) {
			return disposed();
		}
		if (error) {
			return { ok: false, errors: [error], warnings: [] };
		}
		this._at = at;
		this._changed();
		return { ok: true, errors: [], warnings: [] };
	}

	// A config or change that nests deeper than maxDepth, refused before it is copied
	protected _tooDeep(value: unknown): ILiveChartResult | undefined {
		const max = this._settings.maxDepth ?? 64;
		return deeper(value, max) ? { ok: false, errors: [`Nothing changed: the config nests more than ${max} levels deep.`], warnings: [] } : undefined;
	}

	protected async _apply(config: unknown): Promise<ILiveChartResult> {
		const size = JSON.stringify(config ?? null).length;
		const maxSize = this._settings.maxSize ?? 5e6;
		if (size > maxSize) {
			return { ok: false, errors: [`Nothing changed: the config is ${size} characters long, and the most this page takes is ${maxSize}.`], warnings: [] };
		}
		const outside = this._outside(config);
		if (outside) {
			return outside;
		}
		let warnings: Array<string> = [];
		if (this._settings.check !== false) {
			const checked = checkConfig(config);
			warnings = checked.warnings;
			const resources = this._settings.resources || {};
			const missing = checked.geodata.filter((name) => !(name in resources) && !(name in (globalThis as any)));
			const errors = checked.errors.concat(missing.map((name) => {
				const pack = "am5geodata_" + name;
				const hint = name.indexOf("am5geodata_") !== 0 && (pack in resources || pack in (globalThis as any)) ? ` Did you mean "${pack}"?` : "";
				return `"${name}" isn't loaded in this page, so this map can't be drawn: use another map, or ask for it to be added.${hint}`;
			}));
			if (errors.length) {
				return { ok: false, errors, warnings };
			}
		}
		const parsed: Array<string> = [];
		const generation = this._generation;
		const error = await this._build(config, parsed);
		if (generation !== this._generation) {
			return disposed();
		}
		if (error) {
			return { ok: false, errors: [error], warnings };
		}
		// What the checker can't see: refs that came out empty, types that built nothing
		if (this._settings.check !== false && this._chart) {
			if (!this._chart.isDisposed()) {
				warnings = warnings.concat(parsed, inspectChart(this._chart));
			}
		}
		this._history.splice(this._at + 1);
		this._history.push(config);
		const max = Math.max(1, this._settings.maxUndo ?? 50);
		if (this._history.length > max + 1) {
			this._history.splice(0, this._history.length - max - 1);
		}
		this._at = this._history.length - 1;
		this._changed();
		return { ok: true, errors: [], warnings };
	}

	// Addresses the page doesn't allow, refused whatever `check` is
	protected _outside(config: unknown): ILiveChartResult | undefined {
		const found = this._urlCheck ? outsideUrls(config, this._urlCheck) : [];
		if (!found.length) {
			return undefined;
		}
		const allowed = this._settings.allowedUrls || [];
		const also = allowed.length ? ` and from ${allowed.join(", ")}` : "";
		const errors = found.slice(0, 10).map(({ at, url }) => `${at}: "${url.length > 200 ? url.slice(0, 200) + "..." : url}" isn't allowed: this page shows pictures and opens links only from its own site${also}. Leave it out.`);
		return { ok: false, errors, warnings: [] };
	}

	// Builds the chart from a config in place of the old one, in one frame.
	// Returns what went wrong, if anything; the old chart then stays. The
	// parser's warnings go to `parsed`, also those of bullets made later.
	protected async _build(config: unknown, parsed: Array<string>): Promise<string | undefined> {
		const parent = this._settings.parent || this._root.container;
		// also with "*": the root then sanitizes the chart's HTML and keeps it inside the chart
		if (!this._guardDisposer) {
			this._guardDisposer = this._root._addGuard(this._urlCheck);
		}
		const old = this._chart;
		const before = parent.children.values.slice();
		const generation = this._generation;
		// A config's "root" section lasts as long as the config: what it names is
		// put back as the page has it before the next one
		const rootBefore = rootState(this._root);
		if (this._pageRoot) {
			setRootState(this._root, this._pageRoot);
		}
		const section = isObject(config) && isObject(config.root) ? config.root : undefined;
		const pageRoot = section ? rootState(this._root, section) : undefined;
		let chart: Sprite;
		try {
			// A copy: the chart writes into its data rows, such as a map's shapes
			chart = await JsonParser.new(this._root).parse<Sprite>(copy(config), { parent, resources: this._settings.resources, onWarning: (message) => parsed.push(message) });
		}
		catch (e) {
			// Whatever the parser got to add before it stopped goes
			parent.children.values.slice().forEach((child) => {
				if (before.indexOf(child) === -1) {
					child.dispose();
				}
			});
			// The old chart stays, with its config's root
			setRootState(this._root, rootBefore);
			// with no chart, the root's guard waits for one
			if (!this._chart && this._guardDisposer) {
				this._guardDisposer.dispose();
				this._guardDisposer = undefined;
			}
			return `The chart couldn't be built from this config: ${(e as Error).message}`;
		}
		if (generation !== this._generation) {
			chart.dispose();
			if (pageRoot) {
				setRootState(this._root, pageRoot);
			}
			return undefined;
		}
		this._pageRoot = pageRoot;

		const fresh = view(chart);
		const keep = old && this._settings.keepView !== false;
		const given = this._baseline;
		const now = keep ? view(old!) : [];
		if (old) {
			if (keep) {
				restore(fresh, given, now, false);
			}
			const index = parent.children.indexOf(old);
			old.dispose();
			if (index !== -1) {
				parent.children.moveValue(chart, index);
			}
		}
		this._chart = chart;
		// What the config gives, taken before the viewer's changes go back on
		const baseline: { [key: string]: string } = {};
		fresh.forEach((item) => {
			if (!settles(item)) {
				baseline[item.key] = item.state;
			}
		});
		this._baseline = baseline;

		await rendered(this._root);
		if (this._chart === chart && !chart.isDisposed()) {
			const drawn = view(chart);
			drawn.forEach((item) => {
				if (settles(item)) {
					baseline[item.key] = item.state;
				}
			});
			if (keep) {
				restore(drawn, given, now, true);
			}
		}
		return undefined;
	}

	protected _changed(): void {
		if (this._settings.onChange) {
			this._settings.onChange(this);
		}
	}
}
