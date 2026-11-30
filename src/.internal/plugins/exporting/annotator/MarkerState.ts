import type { IPoint } from "../../../core/util/IPoint";
import type { IBounds } from "../../../core/util/IBounds";
import type { IAnnotation, AnnotationCap } from "./AnnotationTypes";

import { cornersBox } from "./AnnotationElement";
import { parseColor } from "./Utils";

import * as $type from "../../../core/util/Type";
import * as $array from "../../../core/util/Array";

/**
 * Annotations as saved by marker.js 2, which earlier versions of the
 * [[Annotator]] used.
 */
export interface IMarkerState {
	width: number;
	height: number;
	markers: Array<{ typeName: string, [key: string]: any }>;
}

function dash(value: any): Array<number> | undefined {
	if (!$type.isString(value) || value.trim() === "") {
		return;
	}
	const parts = $array.map(value.trim().split(/[\s,]+/), (part) => parseFloat(part));
	return parts.some((part) => isNaN(part)) ? undefined : parts;
}

function dashString(value: Array<number> | undefined): string {
	return value && value.length ? value.join(" ") : "";
}

function fontSize(value: any): number | undefined {
	if ($type.isNumber(value)) {
		return value;
	}
	if ($type.isString(value)) {
		const number = parseFloat(value);
		if (!isNaN(number)) {
			return /r?em$/.test(value) ? number * 16 : number;
		}
	}
}

// marker.js fits text into its box: a font size that does about the same
function fitFontSize(text: string, width: number, height: number, padding: number): number {
	const lines = text.split(/\r?\n/);
	let longest = 1;
	$array.each(lines, (line) => {
		longest = Math.max(longest, line.length);
	});
	const w = Math.max(1, width - padding * 2);
	const h = Math.max(1, height - padding * 2);
	return Math.max(6, Math.min(200, Math.round(Math.min(h / (lines.length * 1.2), w / (longest * 0.55)))));
}

function color(value: any): string | undefined {
	if (!$type.isString(value) || value === "" || value == "transparent") {
		return;
	}
	return value;
}

/**
 * Turns annotations saved by marker.js 2 into [[IAnnotation]] objects, not
 * pinned to anything.
 *
 * @ignore
 */
export function fromMarkerState(state: IMarkerState): Array<IAnnotation> {
	const result: Array<IAnnotation> = [];
	if (!state || !$type.isArray(state.markers)) {
		return result;
	}
	const width = state.width || 1;
	const height = state.height || 1;
	const point = (x: number, y: number) => ({ x: (x || 0) / width, y: (y || 0) / height });

	$array.each(state.markers, (m: any) => {
		if (!m) {
			return;
		}
		let annotation: IAnnotation | undefined;
		const left = m.left || 0;
		const top = m.top || 0;
		const corners = [point(left, top), point(left + (m.width || 0), top + (m.height || 0))];
		const center = point(left + (m.width || 0) / 2, top + (m.height || 0) / 2);
		const line = [point(m.x1, m.y1), point(m.x2, m.y2)];
		const strokeStyle = {
			stroke: color(m.strokeColor),
			strokeWidth: $type.isNumber(m.strokeWidth) ? m.strokeWidth : undefined,
			strokeDasharray: dash(m.strokeDasharray)
		};

		switch (m.typeName) {
			case "FrameMarker":
				annotation = { shape: "rectangle", points: corners, fill: color(m.fillColor), ...strokeStyle };
				break;
			case "CoverMarker":
				annotation = { shape: "rectangle", tool: "cover", points: corners, fill: color(m.fillColor) || "#000000" };
				break;
			case "HighlightMarker":
				annotation = { shape: "rectangle", tool: "highlight", points: corners, fill: color(m.fillColor) || "#FFFF00" };
				break;
			case "EllipseFrameMarker":
				annotation = { shape: "ellipse", points: corners, ...strokeStyle };
				break;
			case "EllipseMarker":
				annotation = { shape: "ellipse", points: corners, fill: color(m.fillColor), ...strokeStyle };
				break;
			case "CaptionFrameMarker":
				annotation = {
					shape: "caption",
					points: corners,
					fill: color(m.fillColor),
					...strokeStyle,
					text: m.captionText,
					textColor: color(m.textColor),
					fontFamily: m.fontFamily,
					fontSize: fontSize(m.fontSize)
				};
				break;
			case "LineMarker":
				annotation = { shape: "line", points: line, ...strokeStyle };
				break;
			case "ArrowMarker": {
				const type = m.arrowType || "end";
				annotation = {
					shape: "line",
					tool: "arrow",
					points: line,
					...strokeStyle,
					startCap: type == "start" || type == "both" ? "arrow" : "none",
					endCap: type == "end" || type == "both" ? "arrow" : "none"
				};
				break;
			}
			case "MeasurementMarker":
				annotation = { shape: "line", tool: "measure", points: line, ...strokeStyle, startCap: "tick", endCap: "tick" };
				break;
			case "CurveMarker":
				annotation = { shape: "curve", points: line.concat([point(m.curveX, m.curveY)]), ...strokeStyle };
				break;
			case "FreehandMarker":
				annotation = { shape: "freehand", points: corners, image: m.drawingImgUrl };
				break;
			case "TextMarker": {
				const text = m.text || "";
				const padding = $type.isNumber(m.padding) ? m.padding : 5;
				const size = fitFontSize(text, m.width || 0, m.height || 0, padding);
				let position = center;
				if (!m.wrapText) {
					// marker.js starts the text at the box's top-left corner
					const lines = text.split(/\r?\n/);
					let longest = 1;
					$array.each(lines, (line: string) => {
						longest = Math.max(longest, line.length);
					});
					position = point(left + padding + longest * 0.55 * size / 2, top + padding + lines.length * 1.2 * size / 2);
				}
				annotation = {
					shape: "text",
					points: [position],
					text: text,
					textColor: color(m.color),
					fontFamily: m.fontFamily,
					fontSize: size,
					width: m.wrapText ? m.width : undefined
				};
				break;
			}
			case "CalloutMarker": {
				const text = m.text || "";
				const padding = $type.isNumber(m.padding) ? m.padding : 5;
				const tip = m.tipPosition || { x: 0, y: 0 };
				annotation = {
					shape: "callout",
					points: [point(left + tip.x, top + tip.y), center],
					text: text,
					textColor: color(m.color),
					fill: color(m.bgColor),
					fontFamily: m.fontFamily,
					fontSize: Math.min(16, fitFontSize(text, m.width || 0, m.height || 0, padding)),
					// the box keeps its width
					width: m.width
				};
				break;
			}
		}

		if (annotation) {
			if (m.rotationAngle) {
				annotation.rotation = m.rotationAngle;
			}
			if ($type.isNumber(m.opacity) && m.opacity < 1) {
				annotation.opacity = m.opacity;
			}
			if (m.notes) {
				annotation.notes = m.notes;
			}
			// leave unset values out, as the rest of the annotations do
			$array.each(Object.keys(annotation), (key) => {
				if ((annotation as any)[key] === undefined) {
					delete (annotation as any)[key];
				}
			});
			result.push(annotation);
		}
	});

	return result;
}

function arrowType(start: AnnotationCap | undefined, end: AnnotationCap | undefined): string {
	const s = start == "arrow";
	const e = end == "arrow";
	return s && e ? "both" : s ? "start" : e ? "end" : "none";
}

function box(bounds: IBounds) {
	return {
		left: bounds.left,
		top: bounds.top,
		width: bounds.right - bounds.left,
		height: bounds.bottom - bounds.top
	};
}

// A hand-drawn line as an image, the way marker.js stored one
function freehandImage(points: Array<IPoint>, bounds: IBounds, stroke: string, strokeWidth: number, dashArray: Array<number> | undefined): string {
	if (typeof document === "undefined") {
		return "";
	}
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.ceil(bounds.right - bounds.left));
	canvas.height = Math.max(1, Math.ceil(bounds.bottom - bounds.top));
	const context = canvas.getContext("2d");
	if (!context) {
		return "";
	}
	context.strokeStyle = stroke;
	context.lineWidth = strokeWidth;
	context.lineCap = "round";
	context.lineJoin = "round";
	if (dashArray) {
		context.setLineDash(dashArray);
	}
	context.beginPath();
	$array.each(points, (p, i) => {
		if (i == 0) {
			context.moveTo(p.x - bounds.left, p.y - bounds.top);
		}
		else {
			context.lineTo(p.x - bounds.left, p.y - bounds.top);
		}
	});
	context.stroke();
	return canvas.toDataURL("image/png");
}

/**
 * Writes annotations in the format marker.js 2 saved them in, for setups that
 * store `markerState`. Positions are where the annotations are now.
 *
 * @ignore
 */
export function toMarkerState(items: Array<{ annotation: IAnnotation, points: Array<IPoint>, label?: IBounds }>, width: number, height: number): IMarkerState {
	const markers: Array<any> = [];

	$array.each(items, (item) => {
		const a = item.annotation;
		const p = item.points;
		if (!p.length) {
			return;
		}
		const p0 = p[0];
		const p1 = p[1] || p0;
		const common: any = { state: "select" };
		if (a.notes) {
			common.notes = a.notes;
		}
		const stroke = a.stroke || "transparent";
		const strokeWidth = $type.isNumber(a.strokeWidth) ? a.strokeWidth : 3;
		const strokeDasharray = dashString(a.strokeDasharray);
		const opacity = $type.isNumber(a.opacity) ? a.opacity : 1;
		const rotationAngle = a.rotation || 0;

		switch (a.shape) {
			case "rectangle": {
				const b = box(cornersBox(p0, p1));
				if (a.tool == "cover") {
					markers.push({ typeName: "CoverMarker", ...common, ...b, rotationAngle, fillColor: a.fill || "#000000" });
				}
				else if (a.tool == "highlight") {
					markers.push({ typeName: "HighlightMarker", ...common, ...b, rotationAngle, fillColor: a.fill || "#FFFF00", opacity });
				}
				else {
					markers.push({ typeName: "FrameMarker", ...common, ...b, rotationAngle, strokeColor: stroke, fillColor: a.fill || "transparent", strokeWidth, strokeDasharray, opacity });
				}
				break;
			}
			case "ellipse": {
				const b = box(cornersBox(p0, p1));
				markers.push({ typeName: a.fill ? "EllipseMarker" : "EllipseFrameMarker", ...common, ...b, rotationAngle, strokeColor: stroke, fillColor: a.fill || "transparent", strokeWidth, strokeDasharray, opacity });
				break;
			}
			case "caption": {
				const b = box(cornersBox(p0, p1));
				markers.push({
					typeName: "CaptionFrameMarker", ...common, ...b, rotationAngle,
					strokeColor: stroke, fillColor: a.fill || "transparent", strokeWidth, strokeDasharray, opacity,
					textColor: a.textColor || "#FFFFFF", fontFamily: a.fontFamily || "Helvetica, Arial, sans-serif",
					fontSize: ($type.isNumber(a.fontSize) ? a.fontSize : 16) + "px", captionText: a.text || ""
				});
				break;
			}
			case "line": {
				const ends = { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, strokeColor: stroke, strokeWidth, strokeDasharray };
				if (a.startCap == "tick" && a.endCap == "tick") {
					markers.push({ typeName: "MeasurementMarker", ...common, ...ends });
				}
				else if (a.startCap == "arrow" || a.endCap == "arrow") {
					markers.push({ typeName: "ArrowMarker", ...common, ...ends, arrowType: arrowType(a.startCap, a.endCap) });
				}
				else {
					markers.push({ typeName: "LineMarker", ...common, ...ends });
				}
				break;
			}
			case "curve": {
				const control = p[2] || { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
				markers.push({ typeName: "CurveMarker", ...common, x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, curveX: control.x, curveY: control.y, strokeColor: stroke, strokeWidth, strokeDasharray });
				break;
			}
			case "polyline":
			case "freehand": {
				if (a.shape == "polyline" && a.closed && p.length > 2) {
					p.push(p0);
				}
				if (a.image) {
					markers.push({ typeName: "FreehandMarker", ...common, ...box(cornersBox(p0, p1)), rotationAngle, drawingImgUrl: a.image });
				}
				else {
					let bounds: IBounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
					$array.each(p, (point) => {
						bounds.left = Math.min(bounds.left, point.x);
						bounds.top = Math.min(bounds.top, point.y);
						bounds.right = Math.max(bounds.right, point.x);
						bounds.bottom = Math.max(bounds.bottom, point.y);
					});
					const pad = strokeWidth;
					bounds = { left: bounds.left - pad, top: bounds.top - pad, right: bounds.right + pad, bottom: bounds.bottom + pad };
					const css = parseColor(stroke);
					markers.push({
						typeName: "FreehandMarker", ...common, ...box(bounds), rotationAngle: 0,
						drawingImgUrl: freehandImage(p, bounds, css ? css.color.toCSS(css.alpha) : "#000000", strokeWidth, a.strokeDasharray)
					});
				}
				break;
			}
			case "text":
			case "callout": {
				const label = item.label || { left: p0.x, top: p0.y, right: p0.x, bottom: p0.y };
				const b = box(label);
				const text = {
					...common, ...b, rotationAngle,
					color: a.textColor || "#000000",
					fontFamily: a.fontFamily || "Helvetica, Arial, sans-serif",
					padding: 5,
					text: a.text || ""
				};
				if (a.shape == "text") {
					markers.push({ typeName: "TextMarker", ...text });
				}
				else {
					markers.push({ typeName: "CalloutMarker", ...text, bgColor: a.fill || "#FFFFFF", tipPosition: { x: p0.x - b.left, y: p0.y - b.top } });
				}
				break;
			}
		}
	});

	return { width: width, height: height, markers: markers };
}
