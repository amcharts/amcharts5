// Builds the JSON Schema of amCharts JSON configs from the library source:
// every class the JSON plugin can build (its registry, Classes.ts), its
// settings with their types, defaults and descriptions, and its parts.
//
// Writes src/.internal/plugins/ai/Schema.ts, the schema as a module for the
// AI plugin's checker, and tmp/ai/amcharts5.schema.json.
//
// Settings are defined once per settings interface and combined per class, so
// a setting shared by every sprite is written once.
const { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } = require("fs");
const { dirname, join } = require("path");

// The newest change time of the .ts files under a folder
function newest(dir, skip) {
	let time = 0;
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) {
			time = Math.max(time, newest(path, skip));
		}
		else if (entry.name.endsWith(".ts") && path !== skip) {
			time = Math.max(time, statSync(path).mtimeMs);
		}
	}
	return time;
}

module.exports = async (state, options = {}) => {
	const PUBLIC = state.cwd;
	const SRC = join(PUBLIC, "src");
	const ts = require(join(PUBLIC, "node_modules/typescript"));
	const descriptions = options.descriptions !== false;
	const moduleFile = state.path("src", ".internal", "plugins", "ai", "Schema.ts");
	const json = state.path("tmp", "ai", "amcharts5.schema.json");
	if (!state.clean && existsSync(moduleFile) && existsSync(json) && statSync(moduleFile).mtimeMs > Math.max(newest(SRC, moduleFile), statSync(__filename).mtimeMs)) {
		return;
	}

	// The registry: class name > the entry module it is exported from
	const registry = {};
	const classesTs = readFileSync(join(SRC, ".internal/plugins/json/Classes.ts"), "utf8");
	for (const m of classesTs.matchAll(/import type \{ (\w+) \} from "\.\/\.\.\/\.\.\/\.\.\/([\w/]+)";/g)) registry[m[1]] = m[2];
	if (Object.keys(registry).length < 200) throw new Error(`Only ${Object.keys(registry).length} classes read from Classes.ts: has its format changed?`);

	const entries = [...new Set(Object.values(registry))].map((e) => join(SRC, `${e}.ts`));
	const program = ts.createProgram(entries, {
		strict: true, noEmit: true, skipLibCheck: true, types: [],
		target: ts.ScriptTarget.ES2015, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.NodeJs,
		lib: ["lib.es2020.d.ts", "lib.dom.d.ts"], downlevelIteration: true, esModuleInterop: true,
	});
	const checker = program.getTypeChecker();

	const defs = {};
	const doc = (sym) => {
		if (!descriptions || !sym) return {};
		const tags = sym.getJsDocTags();
		if (tags.some((t) => t.name === "ignore")) return {};
		const out = {};
		const text = ts.displayPartsToString(sym.getDocumentationComment(checker)).trim();
		// First paragraph only: the rest is examples and links for the docs
		const first = text.split(/\n\s*\n/)[0].replace(/\s+/g, " ").replace(/\[\[(\w+)\]\]/g, "$1");
		if (first) out.description = first;
		const def = tags.find((t) => t.name === "default");
		if (def && def.text) {
			const raw = ts.displayPartsToString(def.text).trim();
			try { out.default = JSON.parse(raw); } catch { /* not plain JSON, such as a call */ }
		}
		if (tags.some((t) => t.name === "deprecated")) out.deprecated = true;
		return out;
	};

	// Classes and what extends them, for "a Tooltip or any subclass"
	const classTypes = {};
	for (const [name, entry] of Object.entries(registry)) {
		const sf = program.getSourceFile(join(SRC, `${entry}.ts`));
		const mod = sf && checker.getSymbolAtLocation(sf);
		const sym = mod && checker.getExportsOfModule(mod).find((s) => s.name === name);
		if (!sym) { console.warn(`Not exported from ${entry}: ${name}`); continue; }
		const target = sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym;
		if (!target.declarations?.some((d) => ts.isClassDeclaration(d))) continue;
		classTypes[name] = checker.getDeclaredTypeOfSymbol(target);
	}
	// Base types of a class or interface, also when it's a generic in use
	const basesOf = (t) => {
		const target = t && t.objectFlags & ts.ObjectFlags.Reference ? t.target : t;
		return target && target.objectFlags & ts.ObjectFlags.ClassOrInterface ? checker.getBaseTypes(target) : [];
	};
	const chainOf = (type) => {
		const chain = [];
		for (let t = type; t; t = basesOf(t)[0] || null) chain.push(t);
		return chain;
	};
	const subclasses = {};
	for (const [name, type] of Object.entries(classTypes)) {
		for (const t of chainOf(type)) {
			const base = t.symbol?.name;
			if (base && classTypes[base]) (subclasses[base] ||= new Set()).add(name);
		}
	}

	// A value a setting may hold, as a schema. Every value may also be a ref
	const REF = { $ref: "#/definitions/ref" };
	let named = 0;
	const share = (title, schema) => {
		const key = JSON.stringify(schema);
		if (key.length < 48) return schema;
		for (const [name, def] of Object.entries(defs)) if (def.__key === key) return { $ref: `#/definitions/${name}` };
		const name = "t" + (++named) + "_" + title.replace(/[^\w]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);
		defs[name] = { ...schema, __key: key };
		return { $ref: `#/definitions/${name}` };
	};
	const FN = { $ref: "#/definitions/fn" };
	const INSTANCE = { $ref: "#/definitions/instance" };
	// Whether a schema already takes a ref
	const REF_DEFS = /^#\/definitions\/(?:ref|number|boolean|Color|Percent|Template|value|fn|instance|is_\w+)$/;
	function takesRef(s) {
		if (s.type === "string" || REF_DEFS.test(s.$ref || "")) return true;
		const def = s.$ref && defs[s.$ref.slice("#/definitions/".length)];
		return !!(def && def.anyOf && def.anyOf.some(takesRef));
	}

	function valueSchema(type, depth = 0) {
		const text = checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation);
		// Anything: the parser still builds the objects with a "type" in it
		if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return { $ref: "#/definitions/value" };
		// A generic setting, such as an axis' renderer: what it must extend
		if (type.flags & ts.TypeFlags.TypeParameter) {
			const constraint = checker.getBaseConstraintOfType(type);
			return constraint && constraint !== type ? valueSchema(constraint, depth) : {};
		}
		if (type.isUnion()) {
			const parts = type.types.filter((t) => !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void)));
			// null is a value of its own, such as a picture's cors; undefined is leaving it out
			const nullable = type.types.some((t) => t.flags & ts.TypeFlags.Null);
			const strings = parts.filter((t) => t.isStringLiteral()).map((t) => t.value);
			const numbers = parts.filter((t) => t.isNumberLiteral()).map((t) => t.value);
			const booleans = parts.filter((t) => t.flags & ts.TypeFlags.BooleanLiteral);
			const rest = parts.filter((t) => !t.isStringLiteral() && !t.isNumberLiteral() && !(t.flags & ts.TypeFlags.BooleanLiteral));
			const any = [];
			if (strings.length) any.push({ enum: strings });
			if (numbers.length) any.push({ enum: numbers });
			if (booleans.length) any.push({ $ref: "#/definitions/boolean" });
			if (nullable) any.push({ type: "null" });
			for (const t of rest) any.push(valueSchema(t, depth));
			const flat = any.flatMap((s) => (s.anyOf && Object.keys(s).length === 1 ? s.anyOf : [s]));
			const unique = [...new Map(flat.map((s) => [JSON.stringify(s), s])).values()];
			// Any value can be a ref, also a true/false or a word from a list
			if (!unique.some(takesRef)) unique.push(REF);
			return unique.length === 1 ? unique[0] : share(text, { anyOf: unique });
		}
		if (type.flags & ts.TypeFlags.StringLike) return type.isStringLiteral() ? { const: type.value } : { type: "string" };
		if (type.flags & ts.TypeFlags.NumberLike) return type.isNumberLiteral() ? { const: type.value } : { $ref: "#/definitions/number" };
		if (type.flags & ts.TypeFlags.BooleanLike) return { $ref: "#/definitions/boolean" };
		if (checker.isArrayType(type) || checker.isTupleType(type)) {
			const item = checker.getTypeArguments(type)[0];
			return share(text, { anyOf: [{ type: "array", items: item ? valueSchema(item, depth + 1) : {} }, REF] });
		}
		const name = type.symbol?.name || type.aliasSymbol?.name;
		if (name === "Color") return { $ref: "#/definitions/Color" };
		if (name === "Percent") return { $ref: "#/definitions/Percent" };
		if (name === "Date") return { $ref: "#/definitions/number" };
		if (name === "Template" || name === "ListTemplate") return { $ref: "#/definitions/Template" };
		// A class by what it is, not its name: GeoJSON has a "Polygon" too
		for (const t of chainOf(type)) {
			const n = t.symbol?.name;
			if (n && classTypes[n] && classTypes[n].symbol === t.symbol) return { $ref: `#/definitions/is_${n}` };
		}
		// Functions can't be in a config: only a ref to one, in trusted configs
		if (type.getCallSignatures().length && !type.getProperties().length) return FN;
		// Library objects that aren't in the registry: only reachable by a ref
		if (type.getProperties().some((p) => p.name === "_settings" || p.name === "uid")) return INSTANCE;
		if (type.flags & ts.TypeFlags.Object) {
			const props = type.getProperties().filter((p) => !p.name.startsWith("_"));
			if (depth > 1 || !props.length || props.length > 16 || type.getStringIndexType()) return share(text, { anyOf: [{ type: "object" }, REF] });
			const properties = {};
			for (const p of props) {
				const decl = p.valueDeclaration || p.declarations?.[0];
				if (!decl) continue;
				properties[p.name] = { ...valueSchema(checker.getTypeOfSymbolAtLocation(p, decl), depth + 1), ...doc(p) };
			}
			return share(text, { anyOf: [{ type: "object", properties }, REF] });
		}
		return {};
	}

	// Settings the parser reads in its own way (Json.ts, parseSetting)
	// The projections am5map registers, for MapChart's projectionName (others can be registered)
	const projections = [...readFileSync(join(SRC, "map.ts"), "utf8").matchAll(/registerProjection\("(\w+)"/g)].map((m) => m[1]);
	if (!projections.length) throw new Error("No projections found in src/map.ts: has registerProjection changed?");
	const SPECIAL_SETTINGS = {
		projectionName: (schema) => ({ ...schema, examples: projections }),
		// A geodata pack by name, such as "am5geodata_worldLow"
		geoJSON: () => ({ anyOf: [{ type: "object" }, { type: "string" }] }),
		layout: (schema) => ({ anyOf: [schema, { enum: ["horizontal", "vertical", "grid"] }] }),
		// The bullet to build, not a function
		clusteredBullet: () => ({ $ref: "#/definitions/is_Bullet" }),
		// Plain objects, so each needs "__parse": true for its target and colors to be read
		heatRules: (schema) => ({ allOf: [schema, { anyOf: [{ type: "array", items: { anyOf: [{ type: "object", required: ["__parse"], properties: { __parse: { const: true } } }, REF] } }, REF] }] }),
	};

	// Settings: one schema per settings interface, with its own settings only
	const settingsDefs = new Map();
	function settingsInterface(type) {
		const name = type.symbol?.name;
		if (!name || settingsDefs.has(name)) return;
		settingsDefs.set(name, null);
		const properties = {};
		type.symbol.members?.forEach((member, key) => {
			if (!(member.flags & ts.SymbolFlags.Property)) return;
			const decl = member.valueDeclaration || member.declarations?.[0];
			if (!decl) return;
			const schema = valueSchema(checker.getTypeOfSymbolAtLocation(member, decl));
			properties[key] = { ...(SPECIAL_SETTINGS[key] ? SPECIAL_SETTINGS[key](schema) : schema), ...doc(member) };
		});
		const own = Object.keys(properties).sort();
		settingsDefs.set(name, own);
		if (own.length) {
			defs[`S_${name}`] = { type: "object", properties };
			defs[`N_${name}`] = { enum: own };
		}
		const bases = basesOf(type).filter((b) => b.symbol?.name);
		for (const base of bases) settingsInterface(base);
		// The interface with everything it extends: A_ checks the values, M_ the names
		const names = bases.map((b) => b.symbol.name);
		const values = [...(own.length ? [`S_${name}`] : []), ...names.map((n) => `A_${n}`)];
		const keys = [...(own.length ? [`N_${name}`] : []), ...names.map((n) => `M_${n}`)];
		defs[`A_${name}`] = values.length === 1 ? { $ref: `#/definitions/${values[0]}` } : { allOf: values.map((v) => ({ $ref: `#/definitions/${v}` })) };
		defs[`M_${name}`] = keys.length === 1 ? { $ref: `#/definitions/${keys[0]}` } : keys.length ? { anyOf: keys.map((k) => ({ $ref: `#/definitions/${k}` })) } : { not: {} };
	}
	// The settings interfaces of a class, without the ones they already extend
	function settingsOf(classType) {
		const tops = [];
		const below = new Set();
		const visit = (t) => {
			for (const base of basesOf(t)) {
				if (base.symbol?.name && !below.has(base.symbol.name)) { below.add(base.symbol.name); visit(base); }
			}
		};
		for (const c of chainOf(classType)) {
			const own = c.getProperty("_settings");
			const at = own?.valueDeclaration || own?.declarations?.[0];
			const t = own && at && checker.getTypeOfSymbolAtLocation(own, at);
			// Skips the empty literal of the base Settings class
			if (!t?.symbol?.name || t.symbol.name.startsWith("__") || tops.includes(t.symbol.name)) continue;
			settingsInterface(t);
			tops.push(t.symbol.name);
			visit(t);
		}
		return tops.filter((n) => !below.has(n));
	}
	// The settings of a class: shared by every class with the same interfaces
	function settingsRef(interfaces) {
		if (!interfaces.length) return { type: "object" };
		const key = "X_" + interfaces.join("_");
		defs[key] ||= interfaces.length === 1
			? { type: "object", allOf: [{ $ref: `#/definitions/A_${interfaces[0]}` }], propertyNames: { $ref: `#/definitions/M_${interfaces[0]}` } }
			: { type: "object", allOf: interfaces.map((i) => ({ $ref: `#/definitions/A_${i}` })), propertyNames: { anyOf: interfaces.map((i) => ({ $ref: `#/definitions/M_${i}` })) } };
		return { $ref: `#/definitions/${key}` };
	}

	// Parts a config can reach through "properties"
	const isPublic = (sym) => {
		const decl = sym.valueDeclaration || sym.declarations?.[0];
		if (!decl || sym.name.startsWith("_")) return false;
		// @ignore parts still work, such as ChordNodes' rectangles: they're kept, undescribed
		return !(ts.getCombinedModifierFlags(decl) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected));
	};
	const isMethod = (sym) => !!(sym.flags & ts.SymbolFlags.Method) || (sym.declarations || []).some((d) => ts.isMethodDeclaration(d) || ts.isMethodSignature(d));
	// A getter with no setter can't be set, only configured when it holds a chart object, list or template
	const isReadOnly = (sym) => !!(sym.flags & ts.SymbolFlags.GetAccessor) && !(sym.flags & ts.SymbolFlags.SetAccessor);
	// What an object works with, which the parser doesn't let a config replace (Json.ts, parseProperties)
	const isInner = (text) => /^(?:\w*EventDispatcher|States|Adapters|Root)\b/.test(text);
	// Lists that hold more than their type says: CurveChart types its series as
	// CurveColumnSeries, but a CurveLineSeries works too
	const WIDER_ITEMS = { CurveColumnSeries: "XYSeries" };
	function partSchema(type, name) {
		// The bullets to build for each data item, not functions (Json.ts, parseProperties)
		if (name === "bullets") return { type: "array", items: { $ref: "#/definitions/is_Bullet" } };
		const text = checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation);
		let m;
		if ((m = /^(?:ListTemplate|Template)<(\w+)>$/.exec(text)) && classTypes[m[1]]) {
			// A template is configured, not replaced: a "type" would replace it
			const template = { anyOf: [{ allOf: [{ $ref: `#/definitions/C_${m[1]}` }, { not: { required: ["type"] } }] }, REF] };
			return text.startsWith("List")
				? { type: "object", properties: { properties: { type: "object", properties: { template }, additionalProperties: false } }, additionalProperties: false }
				: { ...template, title: "Template" };
		}
		if ((m = /^(?:List|ListAutoDispose|Children|ListData)<(.*)>$/.exec(text))) {
			// One class, or a choice of them: a RadarChart's series
			const names = m[1].split(" | ").map((n) => WIDER_ITEMS[n] || n);
			const refs = names.every((n) => /^\w+$/.test(n) && classTypes[n]) ? names.map((n) => ({ $ref: `#/definitions/is_${n}` })) : null;
			const item = !refs ? { $ref: "#/definitions/value" } : refs.length === 1 ? refs[0] : { anyOf: refs };
			return { anyOf: [{ type: "array", items: item }, REF] };
		}
		if (/^\w+$/.test(text) && classTypes[text]) return { anyOf: [{ $ref: `#/definitions/C_${text}` }, REF] };
		return {};
	}

	// The keys every object may have, besides type, settings, properties and states
	const sharedKey = (key) => ({ $ref: `#/definitions/${key}` });
	const objectKeys = (name, settings, parts) => ({
		type: { const: name },
		settings,
		properties: parts,
		children: sharedKey("children"),
		refs: sharedKey("refs"),
		states: { type: "array", items: { type: "object", required: ["key"], properties: { key: { type: "string" }, settings }, additionalProperties: false } },
		adapters: sharedKey("adapters"),
		index: { type: "number" },
		root: sharedKey("root"),
		plugins: sharedKey("plugins"),
	});

	// Parts, by the class that declares them; plain values only by name
	function partsOf(type) {
		const groups = new Map();
		const decl = type.symbol.valueDeclaration || type.symbol.declarations[0];
		for (const p of checker.getPropertiesOfType(type)) {
			if (!isPublic(p) || isMethod(p)) continue;
			const partType = checker.getTypeOfSymbolAtLocation(p, decl);
			if (isInner(checker.typeToString(partType, undefined, ts.TypeFormatFlags.NoTruncation))) continue;
			const part = partSchema(partType, p.name);
			if (isReadOnly(p) && !Object.keys(part).length) continue;
			const owner = (p.valueDeclaration || p.declarations[0]).parent?.name?.text || "";
			if (!groups.has(owner)) groups.set(owner, {});
			groups.get(owner)[p.name] = Object.keys(part).length ? { ...part, ...doc(p) } : {};
		}
		return groups;
	}
	// A declaring class's own parts as seen from that class
	const ownParts = new Map();
	function ownPartsOf(className, classType) {
		if (!ownParts.has(className)) ownParts.set(className, (classType && partsOf(classType).get(className)) || null);
		return ownParts.get(className);
	}
	const declaredTypes = new Map();
	for (const t of Object.values(classTypes)) for (const c of chainOf(t)) if (c.symbol?.name) declaredTypes.set(c.symbol.name, c.target || c);

	const typeNames = [];
	for (const [name, type] of Object.entries(classTypes)) {
		// A base class's parts are shared when they read the same from this class
		const inline = {};
		const sharedParts = [];
		for (const [owner, group] of partsOf(type)) {
			const own = ownPartsOf(owner, declaredTypes.get(owner));
			if (own && JSON.stringify(own) === JSON.stringify(group)) {
				defs[`P_${owner}`] ||= { type: "object", properties: own };
				sharedParts.push({ $ref: `#/definitions/P_${owner}` });
			} else Object.assign(inline, group);
		}
		const parts = { type: "object", properties: inline, ...(sharedParts.length ? { allOf: sharedParts } : {}) };
		defs[`C_${name}`] = { type: "object", properties: objectKeys(name, settingsRef(settingsOf(type)), parts), additionalProperties: false, ...doc(type.symbol) };
		const kinds = [...(subclasses[name] || [name])].sort();
		defs[`is_${name}`] = { anyOf: [
			{ allOf: [{ $ref: "#/definitions/entity" }, { properties: { type: { enum: kinds } } }] },
			// Without a type, it configures the object that is there (in a part that exists)
			{ allOf: [{ $ref: `#/definitions/C_${name}` }, { $ref: "#/definitions/block" }] },
			REF,
		] };
		typeNames.push(name);
	}

	for (const def of Object.values(defs)) delete def.__key;
	const schema = {
		$schema: "http://json-schema.org/draft-07/schema#",
		$id: "https://cdn.amcharts.com/lib/5/amcharts5.schema.json",
		title: "amCharts 5 JSON config",
		description: "A chart as the amCharts 5 JSON plugin builds it: every object has a \"type\" (a class name), \"settings\" (what .new() takes in code) and \"properties\" (its parts and lists).",
		$ref: "#/definitions/entity",
		definitions: {
			ref: { type: "string", pattern: "^[#@](?![#@])", description: "A ref: \"#name\" for an object in \"refs\", or \"@root\", \"@colors\", \"@series\", \"@axis\", \"@self\"." },
			number: { anyOf: [{ type: "number" }, REF] },
			fn: { allOf: [REF], description: "A function: a JSON config can't hold one, only a ref to one in a trusted config." },
			instance: { allOf: [REF], description: "An object the chart makes: a config can only refer to one." },
			block: { type: "object", not: { required: ["type"] }, anyOf: [{ required: ["settings"] }, { required: ["properties"] }, { required: ["states"] }], description: "Settings for an object that is already there, such as an axis's renderer." },
			boolean: { anyOf: [{ type: "boolean" }, REF] },
			Color: { anyOf: [{ type: "object", required: ["type", "value"], properties: { type: { const: "Color" }, value: { type: ["string", "number"] } }, additionalProperties: false }, REF] },
			Percent: { anyOf: [{ type: "object", required: ["type", "value"], properties: { type: { const: "Percent" }, value: { type: "number" } }, additionalProperties: false }, REF] },
			Template: { anyOf: [{ type: "object", required: ["type"], properties: { type: { const: "Template" }, settings: { type: "object" }, states: { type: "array" } } }, REF] },
			refs: { type: "array", items: { type: "object", additionalProperties: { $ref: "#/definitions/value" } }, description: "Groups of named objects, each group able to use the ones before it." },
			// What the parser does with a value: an object with a "type" is built, at any
			// depth, unless "__parse": false marks it as data; a map's shapes aren't read
			value: {
				if: { type: "object", required: ["__parse"], properties: { __parse: { const: false } } },
				then: {},
				else: {
					if: { type: "object", required: ["type"], properties: { type: { type: "string" }, __parse: { not: { const: true } } } },
					then: { $ref: "#/definitions/entity" },
					else: {
						if: { type: "object" },
						then: { properties: { geoJSON: {}, geometry: {} }, additionalProperties: { $ref: "#/definitions/value" } },
						else: { if: { type: "array" }, then: { items: { $ref: "#/definitions/value" } } },
					},
				},
			},
			root: { type: "object", properties: { settings: { type: "object" }, properties: { type: "object" } }, additionalProperties: false },
			children: { type: "array", items: { anyOf: [{ $ref: "#/definitions/entity" }, REF] } },
			adapters: { type: "array", items: { type: "object", properties: { key: { type: "string" }, callback: REF } } },
			plugins: { type: "array", items: { $ref: "#/definitions/entity" } },
			entity: {
				type: "object",
				required: ["type"],
				properties: { type: { enum: [...typeNames, "Color", "Percent", "Template", "GeoRectangle", "GeoCircle"].sort() } },
				allOf: typeNames.map((n) => ({ if: { properties: { type: { const: n } } }, then: { $ref: `#/definitions/C_${n}` } })),
			},
			...defs,
		},
	};

	const text = JSON.stringify(schema);
	mkdirSync(dirname(json), { recursive: true });
	writeFileSync(json, text);
	// The checker reads no descriptions, so the module leaves them out: amcharts5.schema.json has them
	const lean = JSON.stringify(schema, (key, value) => key === "description" && typeof value === "string" ? undefined : value);
	// JSON.parse of a string loads faster than an object literal
	writeFileSync(moduleFile, `// Generated by build/tasks/generate-ai-schema.js: don't edit\n// The schema without its descriptions; amcharts5.schema.json has them\nexport const schema: { [key: string]: any } = JSON.parse(${JSON.stringify(lean)});\n`);
	const settingCount = [...settingsDefs.values()].filter(Boolean).reduce((n, list) => n + list.length, 0);
	console.log(`AI schema: ${typeNames.length} classes, ${settingsDefs.size} settings interfaces, ${settingCount} settings, ${Object.keys(defs).filter((k) => /^t\d/.test(k)).length} shared value types, ${Math.round(text.length / 1024)} KB`);
};
