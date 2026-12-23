/**
 * Reads the generated schema (scripts/build-schema.mjs): the classes a config
 * can build, their settings and parts, and whether a value fits a setting.
 */

export type Schema = { [key: string]: any };

/**
 * A part an object's `properties` can configure.
 *
 * * `listTemplate`: a list of parts made from a template, configured with
 *   `{"properties": {"template": {...}}}` (a series' `columns`)
 * * `template`: a template, configured with `{"settings": {...}}`
 * * `object`: one object that exists, configured in place (a chart's `plotContainer`)
 * * `list`: a list to put objects in (a chart's `series`)
 * * `value`: anything else
 */
export interface IPart {
	kind: "listTemplate" | "template" | "object" | "list" | "value";
	/** The class of the part, or of the list's items */
	of?: string;
	/** All the classes a list's items can be, when there is a choice */
	ofAny?: string[];
}

const DEFS = "#/definitions/";
// The types the parser builds itself
export const VALUE_TYPES = ["Color", "Percent", "Template", "GeoRectangle", "GeoCircle"];

export const isObject = (v: unknown): v is { [key: string]: any } => v !== null && typeof v === "object" && !Array.isArray(v);
// Own keys only: "constructor" or "toString" is no class or setting
export const own = (o: unknown, k: string): boolean => o != null && Object.prototype.hasOwnProperty.call(o, k);

export class Model {
	readonly defs: { [name: string]: Schema };
	readonly classes: string[];

	private _settings: { [name: string]: string[] } = {};
	private _settingSchemas: { [name: string]: { [key: string]: Schema } } = {};
	private _parts: { [name: string]: { [key: string]: IPart } } = {};
	private _kinds: { [name: string]: string[] } = {};

	constructor(schema: Schema) {
		if (!isObject(schema) || !isObject(schema.definitions) || !isObject(schema.definitions.entity)) {
			throw new Error("This isn't the amCharts config schema: it has no definitions of chart objects.");
		}
		this.defs = schema.definitions;
		this.classes = Object.keys(this.defs).filter((k) => k.indexOf("C_") === 0).map((k) => k.slice(2));
	}

	hasClass(name: unknown): name is string {
		return typeof name === "string" && own(this.defs, "C_" + name);
	}

	private _resolve(node: Schema): Schema {
		while (node && node.$ref && node.$ref.indexOf(DEFS) === 0) {
			node = this.defs[node.$ref.slice(DEFS.length)];
		}
		return node;
	}

	private _settingsNode(name: string): Schema | undefined {
		return this.hasClass(name) ? this._resolve(this.defs["C_" + name].properties.settings) : undefined;
	}

	/** Every setting a class takes */
	settings(name: string): string[] {
		if (!own(this._settings, name)) {
			const names: string[] = [];
			const collect = (node: Schema | undefined): void => {
				node = node && this._resolve(node);
				if (!node) return;
				if (node.enum) names.push(...node.enum);
				if (node.anyOf) node.anyOf.forEach(collect);
			};
			collect(this._settingsNode(name)?.propertyNames);
			this._settings[name] = names;
		}
		return this._settings[name];
	}

	/** The schema of one of a class's settings */
	settingSchema(name: string, key: string): Schema | undefined {
		if (!own(this._settingSchemas, name)) {
			const out: { [key: string]: Schema } = {};
			const collect = (node: Schema | undefined): void => {
				node = node && this._resolve(node);
				if (!node) return;
				if (node.allOf) node.allOf.forEach(collect);
				if (node.properties) {
					for (const k of Object.keys(node.properties)) if (!own(out, k)) out[k] = node.properties[k];
				}
			};
			collect(this._settingsNode(name));
			this._settingSchemas[name] = out;
		}
		return own(this._settingSchemas[name], key) ? this._settingSchemas[name][key] : undefined;
	}

	/** The parts a class's `properties` can configure */
	parts(name: string): { [key: string]: IPart } {
		if (!own(this._parts, name)) {
			const out: { [key: string]: IPart } = {};
			const node = this.hasClass(name) ? this.defs["C_" + name].properties.properties : undefined;
			const add = (properties: Schema | undefined): void => {
				for (const key of Object.keys(properties || {})) if (!own(out, key)) out[key] = this._part(properties![key]);
			};
			if (node) {
				add(node.properties);
				for (const ref of node.allOf || []) add(this._resolve(ref).properties);
			}
			this._parts[name] = out;
		}
		return this._parts[name];
	}

	private _part(node: Schema): IPart {
		// The first class a schema names, also inside anyOf and allOf
		const classOf = (n: Schema | undefined): string | undefined => {
			if (!n) return undefined;
			const m = typeof n.$ref === "string" ? /^#\/definitions\/(?:C|is)_(\w+)$/.exec(n.$ref) : null;
			if (m) return m[1];
			for (const o of [...(n.anyOf || []), ...(n.allOf || [])]) {
				const found = classOf(o);
				if (found) return found;
			}
			return undefined;
		};
		const template = node.properties?.properties?.properties?.template;
		if (template) return { kind: "listTemplate", of: classOf(template) };
		if (node.title === "Template") return { kind: "template", of: classOf(node) };
		const options: Schema[] = node.anyOf || [node];
		const array = options.find((o) => o.type === "array");
		if (array) {
			const choice = (array.items?.anyOf || []).map((o: Schema) => classOf(o)).filter((c: string | undefined) => c);
			return choice.length > 1 ? { kind: "list", of: choice[0], ofAny: choice } : { kind: "list", of: classOf(array.items) };
		}
		const of = classOf(node);
		return of ? { kind: "object", of } : { kind: "value" };
	}

	/** A class and the classes that extend it */
	kinds(name: string): string[] {
		if (!own(this._kinds, name)) {
			const node = own(this.defs, "is_" + name) ? this.defs["is_" + name] : undefined;
			this._kinds[name] = node?.anyOf?.[0]?.allOf?.[1]?.properties?.type?.enum || [name];
		}
		return this._kinds[name];
	}

	isKindOf(name: string, base: string): boolean {
		return this.kinds(base).indexOf(name) !== -1;
	}

	/**
	 * What a value should have been, in words, when it doesn't fit the schema:
	 * "true or false", "a number or a Percent". Objects with a "type" in it are
	 * checked only for their class: their own settings are checked where they are.
	 */
	expected(node: Schema, value: unknown): string | undefined {
		return this._match(node, value) ? undefined : this.describe(node);
	}

	/**
	 * Where a value doesn't fit, as deep as it can be told: for `{"timeUnit":
	 * "days"}` that is "timeUnit", not the whole object. Undefined when it fits.
	 */
	mismatch(node: Schema, value: unknown): { path: string, node: Schema, value: unknown } | undefined {
		if (this._match(node, value)) return undefined;
		// An object to build is reported as a whole: its settings are checked where it is
		if (isObject(value) && typeof value.type === "string") return { path: "", node, value };
		const own = this._shape(node, value);
		if (own && isObject(value) && own.type === "object" && own.properties) {
			for (const key of Object.keys(value)) {
				if (own.properties[key] !== undefined) {
					const inner = this.mismatch(own.properties[key], value[key]);
					if (inner) return { ...inner, path: "." + key + inner.path };
				}
			}
		}
		if (own && Array.isArray(value) && own.type === "array" && own.items) {
			for (let i = 0; i < value.length; i++) {
				const inner = this.mismatch(own.items, value[i]);
				if (inner) return { ...inner, path: `[${i}]` + inner.path };
			}
		}
		return { path: "", node, value };
	}

	/**
	 * The first plain object in a value that holds what only a read object can:
	 * a ref, or an object with a "type", where the schema wants one. The parser
	 * reads no further into a plain object without "__parse": true.
	 */
	unread(node: Schema, value: unknown): { path: string, key: string } | undefined {
		const shape = this._shape(node, value);
		if (!shape) return undefined;
		if (Array.isArray(value) && shape.type === "array" && shape.items) {
			for (let i = 0; i < value.length; i++) {
				const inner = this.unread(shape.items, value[i]);
				if (inner) return { ...inner, path: `[${i}]` + inner.path };
			}
		}
		if (isObject(value) && shape.type === "object" && shape.properties && value.type === undefined && value.__parse === undefined) {
			for (const key of Object.keys(value)) {
				if (!own(shape.properties, key)) continue;
				const v = value[key];
				const ref = typeof v === "string" && /^[#@](?![#@])/.test(v) && !this._takesText(shape.properties[key]);
				if (ref || (isObject(v) && typeof v.type === "string")) return { path: "", key };
			}
		}
		return undefined;
	}

	// The one alternative of a schema in the value's own shape (object or list), without refs and the rest
	private _shape(node: Schema, value: unknown): Schema | undefined {
		const n = this._resolve(node);
		if (!n) return undefined;
		if (n.anyOf) {
			const fits = n.anyOf.map((o: Schema) => this._shape(o, value)).filter((o: Schema | undefined) => o && (isObject(value) ? o.type === "object" : Array.isArray(value) ? o.type === "array" : false));
			return fits.length === 1 ? fits[0] : undefined;
		}
		if (n.allOf) {
			const fits = n.allOf.map((o: Schema) => this._shape(o, value)).filter((o: Schema | undefined) => o && (o.type === "object" || o.type === "array"));
			return fits[0];
		}
		return n;
	}

	// Whether text is a value of its own there, so "#..." may be meant as text
	private _takesText(node: Schema): boolean {
		const n = this._resolve(node);
		return !!n && (n.type === "string" || (Array.isArray(n.anyOf) && n.anyOf.some((o: Schema) => this._takesText(o))));
	}

	/** Known values that aren't the only ones allowed, such as projection names */
	examples(node: Schema): string[] | undefined {
		return this._resolve(node)?.examples;
	}

	/** The words a value can be, when the schema lists them */
	words(node: Schema): string[] {
		const out: string[] = [];
		const collect = (n: Schema | undefined): void => {
			n = n && this._resolve(n);
			if (!n) return;
			if (n.enum) out.push(...n.enum.filter((x: unknown) => typeof x === "string"));
			if (typeof n.const === "string") out.push(n.const);
			if (n.anyOf) n.anyOf.forEach(collect);
		};
		collect(node);
		return out;
	}

	private _match(node: Schema | boolean | undefined, value: unknown): boolean {
		if (node === undefined || node === true) return true;
		if (node === false) return false;
		if (node.$ref) {
			const name = node.$ref.slice(DEFS.length);
			// Objects are checked where they are, by their own class
			if (name === "value") return true;
			if (name === "entity") return isObject(value) && typeof value.type === "string";
			if (name.indexOf("C_") === 0) return isObject(value);
			return this._match(this.defs[name], value);
		}
		if (node.if) {
			const branch = this._match(node.if, value) ? node.then : node.else;
			if (branch !== undefined && !this._match(branch, value)) return false;
		}
		if (node.type !== undefined) {
			const types: string[] = Array.isArray(node.type) ? node.type : [node.type];
			if (!types.some((t) => typeOf(value) === t || (t === "integer" && Number.isInteger(value)))) return false;
		}
		if (node.enum && !node.enum.some((x: unknown) => x === value)) return false;
		if (own(node, "const") && node.const !== value) return false;
		if (node.pattern && typeof value === "string" && !new RegExp(node.pattern).test(value)) return false;
		if (node.anyOf && !node.anyOf.some((n: Schema) => this._match(n, value))) return false;
		if (node.allOf && !node.allOf.every((n: Schema) => this._match(n, value))) return false;
		if (node.not && this._match(node.not, value)) return false;
		if (isObject(value)) {
			if (node.required && !node.required.every((k: string) => own(value, k))) return false;
			for (const key of Object.keys(value)) {
				if (node.properties && own(node.properties, key)) {
					if (!this._match(node.properties[key], value[key])) return false;
				} else if (node.additionalProperties !== undefined && !this._match(node.additionalProperties, value[key])) {
					return false;
				}
			}
		}
		if (Array.isArray(value) && node.items && !value.every((item) => this._match(node.items, item))) return false;
		return true;
	}

	/** A schema in words: "a number or a Percent" */
	describe(node: Schema, depth: number = 0): string {
		const options = this._options(node, depth);
		const unique = options.filter((o, i) => options.indexOf(o) === i);
		if (!unique.length) return "a value";
		return unique.length === 1 ? unique[0] : unique.slice(0, -1).join(", ") + " or " + unique[unique.length - 1];
	}

	private _options(node: Schema | undefined, depth: number): string[] {
		if (!node) return [];
		if (node.$ref) {
			const name = node.$ref.slice(DEFS.length);
			switch (name) {
				// Every value may be a ref: saying so each time says nothing
				case "ref": return [];
				case "number": return ["a number"];
				case "boolean": return ["true or false"];
				case "Color": return ["a Color, such as {\"type\": \"Color\", \"value\": \"#e05a47\"}"];
				case "Percent": return ["a Percent, such as {\"type\": \"Percent\", \"value\": 50}"];
				case "Template": return ["a Template"];
				case "entity": case "value": return ["an object with a \"type\""];
				case "fn": return ["a function, which a JSON config can't hold (a trusted config can refer to one with a \"#ref\")"];
				case "instance": return ["a \"#ref\" to an object the chart makes"];
				case "block": return [];
			}
			const m = /^(?:is|C)_(\w+)$/.exec(name);
			if (m) {
				const kinds = this.kinds(m[1]);
				return [`${an(m[1])}${kinds.length > 1 ? ` (or a class that extends it, such as ${kinds.filter((k) => k !== m[1]).slice(0, 3).join(", ")})` : ""}`];
			}
			return depth > 3 ? [] : this._options(this.defs[name], depth + 1);
		}
		if (node.anyOf) return ([] as string[]).concat(...node.anyOf.map((n: Schema) => this._options(n, depth + 1)));
		// The last part narrows the ones before it, such as heat rules to a list
		if (node.allOf) {
			for (let i = node.allOf.length - 1; i >= 0; i--) {
				const options = this._options(node.allOf[i], depth + 1);
				if (options.length) return options;
			}
			return [];
		}
		if (node.enum) {
			const words = node.enum.map((x: unknown) => JSON.stringify(x));
			return [words.length === 1 ? words[0] : `one of ${words.slice(0, 12).join(", ")}${words.length > 12 ? ", ..." : ""}`];
		}
		if (own(node, "const")) return [JSON.stringify(node.const)];
		const types: string[] = node.type === undefined ? [] : Array.isArray(node.type) ? node.type : [node.type];
		return types.map((t) => {
			switch (t) {
				case "string": return "text";
				case "number": case "integer": return "a number";
				case "boolean": return "true or false";
				case "null": return "null";
				case "array": {
					const items = node.items ? this.describe(node.items, depth + 1) : "";
					return items && items !== "a value" ? `a list of ${items.replace(/^an? /, "")}` : "a list";
				}
				case "object": {
					if (node.properties && node.properties.__parse && node.properties.__parse.const === true) return "an object with \"__parse\": true";
					const keys = Object.keys(node.properties || {});
					const names = keys.slice(0, 8).map((k) => `"${k}"`);
					return names.length ? `an object with ${names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0]}` : "an object";
				}
			}
			return t;
		});
	}
}

/** A class name with its article: "an AxisRenderer", "an XYSeries", "a Label" */
export function an(name: string): string {
	return (/^(?:[AEIOU]|X[A-Z])/.test(name) ? "an " : "a ") + name;
}

function typeOf(value: unknown): string {
	if (value === null) return "null";
	if (Array.isArray(value)) return "array";
	return typeof value;
}
