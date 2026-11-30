import type { Entity } from "../../../core/util/Entity";
import type { Sprite } from "../../../core/render/Sprite";
import type { IPoint } from "../../../core/util/IPoint";
import type { IBounds } from "../../../core/util/IBounds";
import type { IAnnotationPin, IAnnotationPoint } from "./AnnotationTypes";

import { findIn, refOf, targetRef, getTarget } from "./AnnotationTargets";

import * as $math from "../../../core/util/Math";
import * as $type from "../../../core/util/Type";
import * as $array from "../../../core/util/Array";

/**
 * Turns points of an annotation into positions on the chart (relative to
 * [[Root]]) and back.
 *
 * @ignore
 */
export interface IPinResolver {
	toGlobal(point: IAnnotationPoint): IPoint | undefined;
	toPin(point: IPoint): IAnnotationPoint;
	clip(): IBounds | undefined;
	isVisible(): boolean;
	// what it points at was disposed: it has to be looked up again
	stale(): boolean;
	// for a point that goes round a node: the node's center
	center?(): IPoint;
}

interface IPinItem {
	key: number | string | Array<number>;
	// what it is on: a shape, or a data point without one
	sprite?: Sprite;
	// the shape now, if it can be replaced by another
	current?: () => Sprite | undefined;
	point?: () => IPoint | undefined;
	// the series of a data point
	series?: Sprite;
	// for its name
	dataItem?: any;
}

// Radar and timeline charts: their axes are not straight
function isCurved(target: any): boolean {
	return target.isType("RadarChart") || target.isType("CurveChart");
}

function inRange(axis: any, position: number): boolean {
	return position >= axis.get("start", 0) && position <= axis.get("end", 1);
}

// Where a data item's value is on the chart, if in the zoomed range
function dataPoint(series: any, dataItem: any): IPoint | undefined {
	const xAxis = series.get("xAxis");
	const yAxis = series.get("yAxis");
	if (!xAxis || !yAxis || dataItem.isDisposed()) {
		return;
	}
	const x = xAxis.getDataItemPositionX(dataItem, series._xField, dataItem.get("locationX", series.get("locationX", 0.5)), series.get("vcx", 1));
	const y = yAxis.getDataItemPositionY(dataItem, series._yField, dataItem.get("locationY", series.get("locationY", 0.5)), series.get("vcy", 1));
	if (!$type.isNumber(x) || !$type.isNumber(y) || isNaN(x) || isNaN(y) || !inRange(xAxis, x) || !inRange(yAxis, y)) {
		return;
	}
	const point = series.getPoint(x, y);
	return point && isFinite(point.x) && isFinite(point.y) ? series.toGlobal(point) : undefined;
}


function sameKey(a: any, b: any): boolean {
	if ($type.isArray(a) || $type.isArray(b)) {
		return $type.isArray(a) && $type.isArray(b) && a.join(".") === b.join(".");
	}
	return a === b;
}

function shapeOf(dataItem: any): Sprite | undefined {
	return dataItem.get("slice") || dataItem.get("rectangle") || dataItem.get("circle") || dataItem.get("node");
}

function getItems(target: any): Array<IPinItem> {
	const items: Array<IPinItem> = [];
	if (target.isType("PercentSeries")) {
		$array.each(target.dataItems, (dataItem: any, index: number) => {
			const sprite = dataItem.get("slice");
			const category = dataItem.get("category");
			if (sprite) {
				items.push({ key: category != null ? category : index, sprite, dataItem });
			}
		});
	}
	else if (target.isType("Hierarchy")) {
		const walk = (dataItems: Array<any>, path: Array<number>) => {
			$array.each(dataItems, (dataItem: any, index: number) => {
				const itemPath = path.concat([index]);
				const sprite = shapeOf(dataItem);
				const id = dataItem.get("id");
				if (sprite) {
					items.push({ key: id != null ? id : itemPath, sprite, dataItem });
				}
				const children = dataItem.get("children");
				if (children) {
					walk(children, itemPath);
				}
			});
		};
		walk(target.dataItems, []);
	}
	else if (target.isType("Venn") || target.isType("WordCloud")) {
		// a Venn's circles and their overlaps; a cloud's words
		$array.each(target.dataItems, (dataItem: any, index: number) => {
			const sprite = dataItem.get("slice") || dataItem.get("label");
			const category = dataItem.get("category");
			if (sprite) {
				items.push({ key: category != null ? category : index, sprite, dataItem });
			}
		});
	}
	else if (isCurved(target)) {
		// a column, or a series' data point, by series and data item index
		$array.each(target.series.values, (series: any, seriesIndex: number) => {
			if (!series.getPoint) {
				return;
			}
			// a column series' columns may not be made yet
			const columns = series.isType("BaseColumnSeries");
			$array.each(series.dataItems, (dataItem: any, index: number) => {
				const key = [seriesIndex, index];
				if (columns) {
					const sprite = dataItem.get("graphics");
					if (sprite) {
						items.push({ key, sprite, dataItem, current: () => dataItem.isDisposed() ? undefined : dataItem.get("graphics") });
					}
				}
				else {
					items.push({ key, series, dataItem, point: () => dataPoint(series, dataItem) });
				}
			});
		});
	}
	else if (target.isType("Flow")) {
		$array.each(target.nodes.dataItems, (dataItem: any, index: number) => {
			const sprite = shapeOf(dataItem);
			const id = dataItem.get("id");
			if (sprite) {
				items.push({ key: id != null ? id : index, sprite, dataItem });
			}
		});
	}
	return items;
}

// Where `point` is on a slice: share of its arc and of its thickness
function toPolar(slice: Sprite, point: IPoint): IAnnotationPoint {
	const local = slice.toLocal(point);
	const start = slice.get("startAngle" as any, 0);
	const arc = slice.get("arc" as any, 0);
	const radius = slice.get("radius" as any, 0);
	const innerRadius = slice.get("innerRadius" as any, 0);
	const sign = arc < 0 ? -1 : 1;
	const size = Math.abs(arc);
	let angle = (((sign * ($math.getAngle({ x: 0, y: 0 }, local) - start)) % 360) + 360) % 360;
	// the nearer end, for a point outside the slice
	if (angle > size + (360 - size) / 2) {
		angle -= 360;
	}
	const distance = Math.hypot(local.x, local.y);
	return {
		x: size ? angle / size : 0,
		y: radius != innerRadius ? (distance - innerRadius) / (radius - innerRadius) : 0
	};
}

function fromPolar(slice: Sprite, point: IAnnotationPoint): IPoint {
	const start = slice.get("startAngle" as any, 0);
	const arc = slice.get("arc" as any, 0);
	const radius = slice.get("radius" as any, 0);
	const innerRadius = slice.get("innerRadius" as any, 0);
	const angle = start + (point.x as number) * arc;
	const distance = innerRadius + (point.y as number) * (radius - innerRadius);
	return slice.toGlobal({ x: distance * $math.cos(angle), y: distance * $math.sin(angle) });
}

function toBox(sprite: Sprite, point: IPoint): IAnnotationPoint {
	const b = sprite.globalBounds();
	const w = b.right - b.left;
	const h = b.bottom - b.top;
	return {
		x: w ? (point.x - b.left) / w : 0,
		y: h ? (point.y - b.top) / h : 0
	};
}

function fromBox(sprite: Sprite, point: IAnnotationPoint): IPoint {
	const b = sprite.globalBounds();
	return {
		x: b.left + (point.x as number) * (b.right - b.left),
		y: b.top + (point.y as number) * (b.bottom - b.top)
	};
}

function boxCenter(b: IBounds): IPoint {
	return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
}

// Where `point` is around a round node: its distance from the center, in
// radii, and its angle
function toRadial(sprite: Sprite, point: IPoint): IAnnotationPoint {
	const b = sprite.globalBounds();
	const center = boxCenter(b);
	const radius = (b.right - b.left) / 2;
	return {
		x: radius ? Math.hypot(point.x - center.x, point.y - center.y) / radius : 0,
		y: $math.getAngle(center, point)
	};
}

function fromRadial(sprite: Sprite, point: IAnnotationPoint): IPoint {
	const b = sprite.globalBounds();
	const center = boxCenter(b);
	const distance = (point.x as number) * (b.right - b.left) / 2;
	return { x: center.x + distance * $math.cos(point.y as number), y: center.y + distance * $math.sin(point.y as number) };
}

function contains(b: IBounds, point: IPoint): boolean {
	return point.x >= b.left && point.x <= b.right && point.y >= b.top && point.y <= b.bottom;
}

function axisToCoordinate(axis: any, value: number | string, location: number | undefined): number | undefined {
	let position: number;
	if (axis.isType("CategoryAxis")) {
		const index = axis.categoryToIndex(value);
		if (!$type.isNumber(index) || isNaN(index)) {
			return;
		}
		position = axis.indexToPosition(index, $type.isNumber(location) ? location : 0.5);
	}
	else if ($type.isNumber(value) && axis.valueToPosition) {
		position = axis.valueToPosition(value);
	}
	else {
		return;
	}
	const coordinate = axis.get("renderer").positionToCoordinate(position);
	return $type.isNumber(coordinate) && isFinite(coordinate) ? coordinate : undefined;
}

function coordinateToAxis(axis: any, coordinate: number): { value: number | string, location?: number } {
	const position = axis.coordinateToPosition(coordinate);
	if (axis.isType("CategoryAxis")) {
		const index = axis.axisPositionToIndex(position);
		const dataItem = axis.dataItems[index];
		if (dataItem) {
			const start = axis.indexToPosition(index, 0);
			const end = axis.indexToPosition(index, 1);
			return { value: dataItem.get("category"), location: end != start ? (position - start) / (end - start) : 0.5 };
		}
		return { value: "" };
	}
	return { value: axis.positionToValue(position) };
}

function xyResolver(chart: any, pin: IAnnotationPin): IPinResolver | undefined {
	const xAxis = findIn(chart.xAxes.values, pin.xAxis);
	const yAxis = findIn(chart.yAxes.values, pin.yAxis);
	if (!xAxis || !yAxis) {
		return;
	}
	const plot = chart.plotContainer;
	return {
		toGlobal: (point) => {
			const x = axisToCoordinate(xAxis, point.x, point.xl);
			const y = axisToCoordinate(yAxis, point.y, point.yl);
			if (x === undefined || y === undefined) {
				return;
			}
			return plot.toGlobal({ x, y });
		},
		toPin: (global) => {
			const local = plot.toLocal(global);
			const x = coordinateToAxis(xAxis, local.x);
			const y = coordinateToAxis(yAxis, local.y);
			const result: IAnnotationPoint = { x: x.value, y: y.value };
			if (x.location !== undefined) {
				result.xl = x.location;
			}
			if (y.location !== undefined) {
				result.yl = y.location;
			}
			return result;
		},
		clip: () => plot.globalBounds(),
		isVisible: () => chart.isVisibleDeep(),
		stale: () => chart.isDisposed() || xAxis.isDisposed() || yAxis.isDisposed()
	};
}

function geoResolver(chart: any): IPinResolver {
	const container = chart.seriesContainer;
	return {
		toGlobal: (point) => {
			const local = chart.convert({ longitude: point.x, latitude: point.y });
			if (!local || !isFinite(local.x) || !isFinite(local.y)) {
				return;
			}
			return container.toGlobal(local);
		},
		toPin: (global) => {
			const geo = chart.invert(container.toLocal(global));
			return { x: geo.longitude, y: geo.latitude };
		},
		clip: () => chart.chartContainer.globalBounds(),
		isVisible: () => chart.isVisibleDeep(),
		stale: () => chart.isDisposed()
	};
}

function itemResolver(target: any, pin: IAnnotationPin): IPinResolver | undefined {
	const item = $array.find(getItems(target), (item) => sameKey(item.key, pin.item));
	// a data point, or a shape, as the pin says
	if (!item || (pin.space === "point") != !!item.point) {
		return;
	}
	if (item.point) {
		// how far from the data point
		const point = item.point;
		const series = item.series;
		return {
			toGlobal: (offset) => {
				const p = point();
				return p ? { x: p.x + (offset.x as number), y: p.y + (offset.y as number) } : undefined;
			},
			toPin: (global) => {
				const p = point() || global;
				return { x: global.x - p.x, y: global.y - p.y };
			},
			clip: () => undefined,
			isVisible: () => !!series && series.isVisibleDeep() && !!point(),
			stale: () => target.isDisposed() || !series || series.isDisposed()
		};
	}
	const sprite = item.sprite!;
	const polar = pin.space === "polar";
	const current = item.current;
	// a column can be replaced with a new one: it is looked up again
	const gone = () => target.isDisposed() || sprite.isDisposed() || (!!current && current() !== sprite);
	if (pin.space === "radial") {
		return {
			toGlobal: (point) => fromRadial(sprite, point),
			toPin: (global) => toRadial(sprite, global),
			clip: () => undefined,
			isVisible: () => sprite.isVisibleDeep(),
			stale: gone,
			center: () => boxCenter(sprite.globalBounds())
		};
	}
	return {
		toGlobal: (point) => polar ? fromPolar(sprite, point) : fromBox(sprite, point),
		toPin: (global) => polar ? toPolar(sprite, global) : toBox(sprite, global),
		clip: () => undefined,
		isVisible: () => sprite.isVisibleDeep() && (!polar || sprite.get("arc" as any, 0) != 0),
		stale: gone
	};
}

/**
 * What `pin` is on, by name (a slice's category, a node's name, a data item's
 * category), for screen readers. Nothing for axis values or coordinates.
 *
 * @ignore
 */
export function pinName(targets: Array<Entity>, pin: IAnnotationPin): string | undefined {
	if (pin.kind != "item") {
		return;
	}
	const target: any = getTarget(targets, pin.target);
	if (!target || target.isDisposed()) {
		return;
	}
	const item = $array.find(getItems(target), (item) => sameKey(item.key, pin.item));
	const dataItem = item ? item.dataItem : undefined;
	if (!dataItem) {
		return;
	}
	let name = dataItem.get("category");
	if (name == null) {
		name = dataItem.get("name");
	}
	if (name == null) {
		name = dataItem.get("categoryX");
	}
	if (name == null) {
		name = dataItem.get("categoryY");
	}
	if (name == null && item!.series) {
		// a date or a value on the X axis, as its tooltip says it
		const xAxis: any = (item!.series as any).get("xAxis");
		const value = dataItem.get("valueX");
		if (xAxis && $type.isNumber(value) && xAxis.valueToPosition && xAxis.getTooltipText) {
			name = xAxis.getTooltipText(xAxis.valueToPosition(value), false);
		}
	}
	return name != null && name !== "" ? "" + name : undefined;
}

/**
 * Finds what `pin` points at. Returns nothing if it is not on the chart.
 *
 * @ignore
 */
export function resolvePin(targets: Array<Entity>, pin: IAnnotationPin): IPinResolver | undefined {
	const target: any = getTarget(targets, pin.target);
	if (!target || target.isDisposed()) {
		return;
	}
	if (pin.kind == "xy" && target.isType("XYChart")) {
		return xyResolver(target, pin);
	}
	if (pin.kind == "geo" && target.isType("MapChart")) {
		return geoResolver(target);
	}
	if (pin.kind == "item") {
		return itemResolver(target, pin);
	}
}


/**
 * What an annotation at `point` is pinned to: the smallest item it is on;
 * else the item whose center is nearest, in a chart it is in; else an XY
 * chart's plot area or a map it is in.
 *
 * A line's end (`end`) on a round node goes round it: it is drawn on the
 * side facing the line's other end.
 *
 * @ignore
 */
export function pickPin(targets: Array<Entity>, point: IPoint, end?: boolean): IAnnotationPin | undefined {
	let best: IAnnotationPin | undefined;
	let bestArea = Infinity;
	// failing that, the item whose center is nearest, in a chart the point is in
	let nearest: IAnnotationPin | undefined;
	let nearestDistance = Infinity;

	$array.each(targets, (target: any) => {
		if (!target.isVisibleDeep()) {
			return;
		}
		// a series is in its chart
		const area = target.chart || target;
		const inArea = contains(area.globalBounds(), point);
		$array.each(getItems(target), (item) => {
			if (item.point) {
				// a data point: only ever the nearest
				const center = inArea && item.series!.isVisibleDeep() ? item.point() : undefined;
				if (center) {
					const distance = Math.hypot(center.x - point.x, center.y - point.y);
					if (distance < nearestDistance) {
						nearestDistance = distance;
						nearest = { kind: "item", target: targetRef(targets, target), item: item.key, space: "point" };
					}
				}
				return;
			}
			const sprite: any = item.sprite;
			if (sprite.isDisposed() || !sprite.isVisibleDeep()) {
				return;
			}
			const space: "box" | "polar" | "radial" = sprite.isType("Slice") ? "polar" : end && sprite.isType("Circle") ? "radial" : "box";
			if (inArea) {
				const center = space == "polar" ? fromPolar(sprite, { x: 0.5, y: 0.5 }) : boxCenter(sprite.globalBounds());
				const distance = Math.hypot(center.x - point.x, center.y - point.y);
				if (distance < nearestDistance) {
					nearestDistance = distance;
					nearest = { kind: "item", target: targetRef(targets, target), item: item.key, space };
				}
			}
			let area: number;
			if (space == "polar") {
				const p = toPolar(sprite, point);
				if ((p.x as number) < 0 || (p.x as number) > 1 || (p.y as number) < 0 || (p.y as number) > 1) {
					return;
				}
				const r = sprite.get("radius", 0);
				const ir = sprite.get("innerRadius", 0);
				area = Math.abs(sprite.get("arc", 0)) / 360 * Math.PI * Math.abs(r * r - ir * ir);
			}
			else {
				const b = sprite.globalBounds();
				if (!contains(b, point)) {
					return;
				}
				area = (b.right - b.left) * (b.bottom - b.top);
			}
			if (area < bestArea) {
				bestArea = area;
				best = { kind: "item", target: targetRef(targets, target), item: item.key, space };
			}
		});
	});

	if (best) {
		return best;
	}
	if (nearest) {
		return nearest;
	}

	$array.eachContinue(targets, (target: any) => {
		if (!target.isVisibleDeep()) {
			return true;
		}
		if (target.isType("XYChart") && !isCurved(target) && contains(target.plotContainer.globalBounds(), point)) {
			const xAxis = $array.find(target.xAxes.values, (axis: any) => axis.isVisibleDeep()) || target.xAxes.getIndex(0);
			const yAxis = $array.find(target.yAxes.values, (axis: any) => axis.isVisibleDeep()) || target.yAxes.getIndex(0);
			if (xAxis && yAxis) {
				best = {
					kind: "xy",
					target: targetRef(targets, target),
					xAxis: refOf(target.xAxes.values, xAxis),
					yAxis: refOf(target.yAxes.values, yAxis)
				};
				return false;
			}
		}
		if (target.isType("MapChart") && contains(target.chartContainer.globalBounds(), point)) {
			best = { kind: "geo", target: targetRef(targets, target) };
			return false;
		}
		return true;
	});

	return best;
}
