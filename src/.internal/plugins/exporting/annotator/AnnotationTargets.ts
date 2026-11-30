import type { Entity } from "../../../core/util/Entity";
import type { Container } from "../../../core/render/Container";

import * as $type from "../../../core/util/Type";
import * as $array from "../../../core/util/Array";

/**
 * Chart parts are recognized by class name, so the exporting plugin does not
 * pull in any of the charts.
 */
const TARGET_TYPES = ["XYChart", "MapChart", "PercentSeries", "Hierarchy", "Flow", "Venn", "WordCloud"];

/**
 * Charts and series inside `scope` that annotations can be pinned to, in the
 * order they are drawn.
 *
 * @ignore
 */
export function findTargets(scope: Container): Array<Entity> {
	const result: Array<Entity> = [];
	const walk = (entity: any) => {
		if (!entity || entity.isDisposed()) {
			return;
		}
		for (let i = 0; i < TARGET_TYPES.length; i++) {
			if (entity.isType(TARGET_TYPES[i])) {
				result.push(entity);
				return;
			}
		}
		if (entity.children) {
			entity.children.each(walk);
		}
	};
	walk(scope);
	return result;
}

/**
 * The item `ref` refers to: its `id`, or its index in `list`.
 *
 * @ignore
 */
export function findIn(list: Array<any>, ref: number | string | undefined): any {
	if ($type.isString(ref)) {
		return $array.find(list, (item) => item.get("id") === ref);
	}
	return list[ref || 0];
}

/**
 * How to refer to `item`: its `id`, or its index in `list`.
 *
 * @ignore
 */
export function refOf(list: Array<any>, item: any): number | string {
	const id = item.get("id");
	if ($type.isString(id) && id !== "") {
		return id;
	}
	return list.indexOf(item);
}

/**
 * The target a pin points at.
 *
 * @ignore
 */
export function getTarget(targets: Array<Entity>, ref: number | string): Entity | undefined {
	return findIn(targets, ref);
}

/**
 * How a pin refers to `target`.
 *
 * @ignore
 */
export function targetRef(targets: Array<Entity>, target: Entity): number | string {
	return refOf(targets, target);
}

