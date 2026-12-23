/**
 * Changes to a chart config: JSON Patch (RFC 6902), which an AI writes best
 * as it names each place it changes, and JSON Merge Patch (RFC 7396).
 */
import { isObject, own } from "./Model";

/**
 * One JSON Patch operation, such as
 * `{ op: "replace", path: "/settings/paddingTop", value: 20 }`.
 */
export interface IPatchOperation {
	op: "add" | "remove" | "replace" | "move" | "copy" | "test";
	path: string;
	value?: unknown;
	from?: string;
}

/**
 * A change that can't be applied; its message says which one and why.
 */
export class PatchError extends Error {
}

function copy<T>(value: T): T {
	return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

// Equal as JSON, whatever the order of an object's keys (RFC 6902, 4.6)
function same(a: unknown, b: unknown): boolean {
	const stack: Array<[unknown, unknown]> = [[a, b]];
	while (stack.length) {
		const [x, y] = stack.pop()!;
		if (x === y) {
			continue;
		}
		if (!x || !y || typeof x != "object" || typeof y != "object" || Array.isArray(x) !== Array.isArray(y)) {
			return false;
		}
		const keys = Object.keys(x as object);
		if (keys.length !== Object.keys(y as object).length) {
			return false;
		}
		for (const key of keys) {
			if (!Object.prototype.hasOwnProperty.call(y, key)) {
				return false;
			}
			stack.push([(x as any)[key], (y as any)[key]]);
		}
	}
	return true;
}

// Keys that would reach an object's prototype instead of a key of the config
function prototypeKey(key: string): boolean {
	return key === "__proto__" || key === "constructor" || key === "prototype";
}

function pointer(path: unknown, label: string): string[] {
	if (typeof path !== "string" || (path !== "" && path[0] !== "/")) {
		throw new PatchError(`${label}: a path starts with "/", such as "/settings/paddingTop".`);
	}
	const parts = path === "" ? [] : path.slice(1).split("/").map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"));
	const bad = parts.find(prototypeKey);
	if (bad !== undefined) {
		throw new PatchError(`${label}: "${bad}" isn't a key a config has.`);
	}
	return parts;
}

// How much a list of changes may copy, so that copies of copies can't fill the memory
const MAX_COPIED = 5e6;

function show(parts: string[]): string {
	return parts.length ? "/" + parts.map((part) => part.replace(/~/g, "~0").replace(/\//g, "~1")).join("/") : "the config";
}

// The array index a part names, or an error that says what the array holds
function index(list: unknown[], part: string, parts: string[], label: string, end: boolean): number {
	if (end && part === "-") {
		return list.length;
	}
	const i = /^(0|[1-9][0-9]*)$/.test(part) ? +part : NaN;
	if (!(i <= list.length - (end ? 0 : 1))) {
		throw new PatchError(`${label}: ${show(parts)} has ${list.length} item${list.length === 1 ? "" : "s"}, so "${part}" isn't one of them${end ? ` (add one at the end with "-")` : ""}.`);
	}
	return i;
}

// The object or array that holds the last part of a path
function parent(doc: unknown, parts: string[], label: string): any {
	let at: any = doc;
	for (let n = 0; n < parts.length - 1; n++) {
		const part = parts[n];
		if (Array.isArray(at)) {
			at = at[index(at, part, parts.slice(0, n), label, false)];
		}
		else if (isObject(at) && own(at, part)) {
			at = at[part];
		}
		else {
			throw new PatchError(`${label}: there is nothing at ${show(parts.slice(0, n + 1))}.`);
		}
	}
	if (!Array.isArray(at) && !isObject(at)) {
		throw new PatchError(`${label}: ${show(parts.slice(0, -1))} isn't an object or a list, so nothing can be put in it.`);
	}
	return at;
}

function get(doc: unknown, parts: string[], label: string): unknown {
	if (!parts.length) {
		return doc;
	}
	const holder = parent(doc, parts, label);
	const last = parts[parts.length - 1];
	if (Array.isArray(holder)) {
		return holder[index(holder, last, parts.slice(0, -1), label, false)];
	}
	if (!own(holder, last)) {
		throw new PatchError(`${label}: there is nothing at ${show(parts)}.`);
	}
	return holder[last];
}

function add(doc: unknown, parts: string[], value: unknown, label: string): unknown {
	if (!parts.length) {
		return value;
	}
	const holder = parent(doc, parts, label);
	const last = parts[parts.length - 1];
	if (Array.isArray(holder)) {
		holder.splice(index(holder, last, parts.slice(0, -1), label, true), 0, value);
	}
	else {
		holder[last] = value;
	}
	return doc;
}

function remove(doc: unknown, parts: string[], label: string): unknown {
	if (!parts.length) {
		throw new PatchError(`${label}: the whole config can't be removed; replace it instead.`);
	}
	const holder = parent(doc, parts, label);
	const last = parts[parts.length - 1];
	if (Array.isArray(holder)) {
		holder.splice(index(holder, last, parts.slice(0, -1), label, false), 1);
	}
	else if (own(holder, last)) {
		delete holder[last];
	}
	else {
		throw new PatchError(`${label}: there is nothing at ${show(parts)} to remove.`);
	}
	return doc;
}

/**
 * Applies JSON Patch operations to a copy of a config, and returns the copy.
 * The config itself is left as it is. Throws a [[PatchError]] that says
 * which operation failed and why, and then no operation is applied.
 *
 * @param   config      Config
 * @param   operations  JSON Patch operations
 * @return              Changed copy of the config
 */
export function applyPatch(config: unknown, operations: Array<IPatchOperation>): any {
	if (!Array.isArray(operations)) {
		throw new PatchError(`The changes are a list of operations, such as [{"op": "replace", "path": "/settings/paddingTop", "value": 20}].`);
	}
	let doc: unknown = copy(config);
	let copied = 0;
	operations.forEach((operation: any, n) => {
		if (!isObject(operation) || typeof operation.op !== "string") {
			throw new PatchError(`Change ${n + 1}: each change is an object with "op" and "path", such as {"op": "replace", "path": "/settings/paddingTop", "value": 20}.`);
		}
		const label = `Change ${n + 1} (${operation.op} ${operation.path})`;
		const parts = pointer(operation.path, label);
		const needsValue = operation.op === "add" || operation.op === "replace" || operation.op === "test";
		if (needsValue && !own(operation, "value")) {
			throw new PatchError(`${label}: "${operation.op}" needs a "value".`);
		}
		switch (operation.op) {
			case "add":
				doc = add(doc, parts, copy(operation.value), label);
				break;
			case "remove":
				doc = remove(doc, parts, label);
				break;
			case "replace":
				get(doc, parts, label);
				doc = parts.length ? add(remove(doc, parts, label), parts, copy(operation.value), label) : copy(operation.value);
				break;
			case "move":
			case "copy": {
				const from = pointer(operation.from, label);
				const json = JSON.stringify(get(doc, from, label));
				copied += json === undefined ? 0 : json.length;
				if (copied > MAX_COPIED) {
					throw new PatchError(`${label}: the changes copy too much. Write the values instead.`);
				}
				const value = json === undefined ? undefined : JSON.parse(json);
				if (operation.op === "move") {
					if (from.length < parts.length && same(from, parts.slice(0, from.length))) {
						throw new PatchError(`${label}: an object can't be moved into itself.`);
					}
					doc = remove(doc, from, label);
				}
				doc = add(doc, parts, value, label);
				break;
			}
			case "test":
				if (!same(get(doc, parts, label), operation.value)) {
					throw new PatchError(`${label}: the value at ${show(parts)} isn't ${JSON.stringify(operation.value)}.`);
				}
				break;
			default:
				throw new PatchError(`${label}: "op" is one of "add", "remove", "replace", "move", "copy" and "test".`);
		}
	});
	return doc;
}

/**
 * Applies a JSON Merge Patch to a copy of a config, and returns the copy: the
 * patch's objects are merged in, `null` removes a key, and anything else
 * (lists included) replaces what is there.
 *
 * @param   config  Config
 * @param   patch   Merge patch
 * @return          Changed copy of the config
 */
export function mergePatch(config: unknown, patch: unknown): any {
	if (!isObject(patch)) {
		return copy(patch);
	}
	const result: any = isObject(config) ? copy(config) : {};
	Object.keys(patch).forEach((key) => {
		if (prototypeKey(key)) {
			throw new PatchError(`"${key}" isn't a key a config has.`);
		}
		const value = patch[key];
		if (value === null) {
			delete result[key];
		}
		else {
			result[key] = mergePatch(result[key], value);
		}
	});
	return result;
}
