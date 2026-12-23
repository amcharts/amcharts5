import type { Root } from "../../core/Root";
import type { Sprite } from "../../core/render/Sprite";

import { Entity } from "../../core/util/Entity";
import { Container } from "../../core/render/Container";

// Keys whose plain objects are data, such as GeoJSON with "type": "Polygon"
const DATA_KEYS = ["geoJSON", "geometry", "userData", "data"];

// How many objects a chart is searched through at most
const MAX_OBJECTS = 50000;

function isPlainObject(value: unknown): value is { [key: string]: unknown } {
	return value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;
}

// A plain object that was meant to be built: a class with its settings, or a
// Color or Percent with its value
function unbuiltType(value: unknown): string | undefined {
	if (!isPlainObject(value) || typeof value.type !== "string") {
		return undefined;
	}
	const type = value.type;
	if (type === "Color" || type === "Percent") {
		return "value" in value ? type : undefined;
	}
	return /^[A-Z][A-Za-z0-9]*$/.test(type) && ("settings" in value || "properties" in value) ? type : undefined;
}

// The series an object belongs to, by name, to help find it in the config
function seriesOf(entity: Entity): string | undefined {
	const dataItem = (entity as any).dataItem;
	const component = dataItem && dataItem.component;
	const name = component && typeof component.get === "function" ? component.get("name") : undefined;
	return typeof name === "string" && name !== "" ? name : undefined;
}

/**
 * Looks through a built chart for objects with a `"type"` that stayed plain
 * data and built nothing, such as a pattern marked `"__parse": true`, or a
 * color in a data row that isn't read, which draws black. (Refs that lead
 * to nothing are reported by the parser, through `onWarning`.)
 *
 * Bullets and columns exist only once the chart has drawn: call it after
 * [[rendered]].
 *
 * @param   chart  Chart
 * @return         What went wrong, in plain words, once per kind
 */
export function inspectChart(chart: Sprite): Array<string> {
	const found: { [key: string]: string } = {};
	const seen: { [uid: number]: boolean } = {};
	const queue: Array<Entity> = [chart];
	let count = 0;

	while (queue.length && count < MAX_OBJECTS) {
		const entity = queue.pop()!;
		if (seen[entity.uid] || entity.isDisposed()) {
			continue;
		}
		seen[entity.uid] = true;
		count++;

		const settings = entity._settings as { [key: string]: unknown };
		for (const key in settings) {
			const value = settings[key];
			if (value instanceof Entity) {
				queue.push(value);
				continue;
			}
			if (DATA_KEYS.indexOf(key) !== -1) {
				continue;
			}
			const type = unbuiltType(value);
			if (type) {
				const id = `${entity.className}|${key}|${type}`;
				if (!found[id]) {
					const where = seriesOf(entity);
					const what = `a ${entity.className}'s "${key}"${where ? ` (series "${where}")` : ""}`;
					found[id] = `${what} holds {"type": "${type}", ...} as plain data, so no ${type} was made${type === "Color" ? " and it draws black" : ""}. An object with a "type" is built when it isn't marked "__parse": true and the row or object around it is read.`;
				}
			}
		}

		if (entity instanceof Container) {
			entity.children.each((child) => queue.push(child));
		}
	}

	return Object.keys(found).map((id) => found[id]);
}

/**
 * Resolves once the chart has drawn `count` frames, or after half a second.
 *
 * @param   root   Root element
 * @param   count  Frames
 */
export function rendered(root: Root, count: number = 2): Promise<void> {
	return new Promise((resolve) => {
		let left = count;
		let finished = false;
		const finish = () => {
			if (!finished) {
				finished = true;
				clearTimeout(timer);
				listener.dispose();
				resolve();
			}
		};
		const timer = setTimeout(finish, 500);
		const listener = root.events.on("frameended", () => {
			if (--left <= 0) {
				finish();
			}
		});
	});
}
