import type { IPoint } from "../../../core/util/IPoint";
import type { IBounds } from "../../../core/util/IBounds";
import type { IGraphics } from "../../../core/render/backend/Renderer";
import type { IAnnotation, AnnotationCap } from "./AnnotationTypes";

import { Container, IContainerSettings, IContainerPrivate, IContainerEvents } from "../../../core/render/Container";
import { Graphics } from "../../../core/render/Graphics";
import { Label } from "../../../core/render/Label";
import { Picture } from "../../../core/render/Picture";
import { PointedRectangle } from "../../../core/render/PointedRectangle";
import { RoundedRectangle } from "../../../core/render/RoundedRectangle";
import { Color } from "../../../core/util/Color";
import { parseColor } from "./Utils";
import { p50 } from "../../../core/util/Percent";

import * as $math from "../../../core/util/Math";
import * as $type from "../../../core/util/Type";
import * as $array from "../../../core/util/Array";

// how much a fill shows over a blur
const BLUR_TINT = 0.3;

/**
 * Box of the points of a two-corner annotation.
 *
 * @ignore
 */
export function cornersBox(a: IPoint, b: IPoint): IBounds {
	return {
		left: Math.min(a.x, b.x),
		top: Math.min(a.y, b.y),
		right: Math.max(a.x, b.x),
		bottom: Math.max(a.y, b.y)
	};
}

/**
 * Size of an arrow head or tick for a line this wide.
 *
 * @ignore
 */
export function capSize(strokeWidth: number): number {
	return 8 + strokeWidth * 2;
}

/**
 * Whether an annotation of this shape is a box that can be rotated.
 *
 * @ignore
 */
export function isBox(annotation: IAnnotation): boolean {
	const shape = annotation.shape;
	return shape == "rectangle" || shape == "ellipse" || shape == "caption" || shape == "text" || shape == "icon" || (shape == "freehand" && !!annotation.image);
}

export interface IAnnotationElementSettings extends IContainerSettings {
}

export interface IAnnotationElementPrivate extends IContainerPrivate {
}

export interface IAnnotationElementEvents extends IContainerEvents {
}

/**
 * Draws one annotation of an [[Annotator]].
 *
 * @ignore
 */
export class AnnotationElement extends Container {
	public static className: string = "AnnotationElement";
	public static classNames: Array<string> = Container.classNames.concat([AnnotationElement.className]);

	declare public _settings: IAnnotationElementSettings;
	declare public _privateSettings: IAnnotationElementPrivate;
	declare public _events: IAnnotationElementEvents;

	/**
	 * The annotation drawn.
	 */
	public annotation!: IAnnotation;

	/**
	 * Where its points are now, relative to the [[Root]].
	 */
	public points: Array<IPoint> = [];

	/**
	 * Holds the shapes. It is moved and rotated for box shapes.
	 */
	public readonly body: Container = this.children.push(Container.new(this._root, {}));

	/**
	 * The shape itself.
	 */
	public readonly graphics: Graphics = this.body.children.push(Graphics.new(this._root, {
		themeTags: ["annotation", "shape"],
		interactive: true,
		lineJoin: "round",
		lineCap: "round"
	}));

	/**
	 * Arrow heads and ticks.
	 */
	public readonly caps: Graphics = this.body.children.push(Graphics.new(this._root, {
		themeTags: ["annotation", "caps"],
		interactive: true,
		lineJoin: "round",
		lineCap: "round"
	}));

	/**
	 * A wider, invisible copy of a line, so it is easier to pick.
	 */
	public readonly hit: Graphics = this.body.children.push(Graphics.new(this._root, {
		themeTags: ["annotation", "hit"],
		interactive: true,
		exportable: false,
		strokeOpacity: 0,
		fillOpacity: 0,
		lineCap: "round",
		lineJoin: "round"
	}));

	protected _label?: Label;
	// the label's font from the theme, for annotations with none of their own
	protected _themeFont?: string;
	protected _picture?: Picture;
	protected _maskGraphics?: Graphics;
	protected _blur?: { container: Container, picture: Picture, mask: Graphics, canvas: HTMLCanvasElement, box?: IBounds };
	protected _icon?: Graphics;

	/**
	 * Label of a text, callout or caption, if it has one.
	 */
	public get label(): Label | undefined {
		return this._label;
	}

	protected _getLabel(): Label {
		if (!this._label) {
			this._label = this.body.children.push(Label.new(this._root, {
				themeTags: ["annotation", "text"],
				populateText: false,
				interactive: true
			}));
			this._themeFont = this._label.get("fontFamily");
			this._label.events.on("boundschanged", () => {
				if (this.annotation && this.annotation.shape == "callout") {
					this._updatePointer();
				}
			});
		}
		return this._label;
	}

	protected _getPicture(): Picture {
		if (!this._picture) {
			this._picture = this.body.children.unshift(Picture.new(this._root, {
				themeTags: ["annotation", "image"],
				interactive: true
			}));
		}
		return this._picture;
	}

	/**
	 * Where its focus element goes: around what it draws. A part that draws
	 * nothing (no line ends) has empty bounds, which would make it huge.
	 *
	 * @ignore
	 */
	public _focusBounds(): IBounds {
		let bounds: IBounds | undefined;
		const add = (sprite: any) => {
			if (!sprite.isVisibleDeep()) {
				return;
			}
			if (sprite.children && !sprite.isType("Label")) {
				sprite.children.each(add);
				return;
			}
			const b = sprite.globalBounds();
			if (b.right >= b.left && b.bottom >= b.top && b.right - b.left < 1e6 && b.bottom - b.top < 1e6) {
				bounds = bounds ? {
					left: Math.min(bounds.left, b.left),
					top: Math.min(bounds.top, b.top),
					right: Math.max(bounds.right, b.right),
					bottom: Math.max(bounds.bottom, b.bottom)
				} : b;
			}
		};
		this.children.each(add);
		if (!bounds) {
			return super._focusBounds();
		}
		// a straight line across or down: a few pixels around it
		const pad = (from: number, to: number) => Math.max(0, 4 - (to - from) / 2);
		const px = pad(bounds.left, bounds.right);
		const py = pad(bounds.top, bounds.bottom);
		return { left: bounds.left - px, top: bounds.top - py, right: bounds.right + px, bottom: bounds.bottom + py };
	}

	protected _dispose(): void {
		super._dispose();
		// masks are not children: not disposed with them
		if (this._maskGraphics) {
			this._maskGraphics.dispose();
		}
		if (this._blur) {
			this._blur.mask.dispose();
		}
	}

	/**
	 * Whether the annotation blurs what is under it.
	 */
	public get blurred(): boolean {
		return !!this._blur && !this._blur.container.get("forceHidden");
	}

	protected _getBlur() {
		if (!this._blur) {
			const mask = Graphics.new(this._root, {});
			const container = this.children.unshift(Container.new(this._root, { mask }));
			const picture = container.children.push(Picture.new(this._root, {}));
			this._blur = { container, picture, mask, canvas: document.createElement("canvas") };
		}
		return this._blur;
	}

	// Blurs the rotated box around (cx, cy)
	protected _renderBlur(cx: number, cy: number, w: number, h: number, rotation: number): void {
		const blur = this._getBlur();
		const corners = $array.map([[-1, -1], [1, -1], [1, 1], [-1, 1]], (corner) => {
			const x = corner[0] * w / 2;
			const y = corner[1] * h / 2;
			return { x: cx + x * $math.cos(rotation) - y * $math.sin(rotation), y: cy + x * $math.sin(rotation) + y * $math.cos(rotation) };
		});
		blur.mask.set("draw", (display: IGraphics) => {
			display.moveTo(corners[0].x, corners[0].y);
			for (let i = 1; i < 4; i++) {
				display.lineTo(corners[i].x, corners[i].y);
			}
			display.closePath();
		});
		blur.box = {
			left: Math.floor(Math.min(...$array.map(corners, (c) => c.x))),
			top: Math.floor(Math.min(...$array.map(corners, (c) => c.y))),
			right: Math.ceil(Math.max(...$array.map(corners, (c) => c.x))),
			bottom: Math.ceil(Math.max(...$array.map(corners, (c) => c.y)))
		};
		blur.container.set("forceHidden", false);
		this.refreshBlur();
	}

	/**
	 * Copies what is under a blurring annotation again: the chart's layers
	 * below the annotations' one, scaled down and back up.
	 */
	public refreshBlur(): void {
		const blur = this._blur;
		if (!blur || !blur.box || blur.container.get("forceHidden")) {
			return;
		}
		const renderer: any = this._root._renderer;
		const layers: Array<any> = renderer.layers;
		if (!layers) {
			return;
		}
		let parent: any = this;
		while (parent && !$type.isNumber(parent.get("layer"))) {
			parent = parent.parent;
		}
		const below = parent ? parent.get("layer") : 0;
		const resolution = renderer.resolution || 1;

		const box = blur.box;
		const w = Math.max(1, box.right - box.left);
		const h = Math.max(1, box.bottom - box.top);
		const amount = Math.max(0, Math.min(1, this.annotation.blur || 0));
		const factor = 1 + amount * 23;

		// halved step by step, so that the scaling down averages the pixels
		let canvas = document.createElement("canvas");
		let cw = Math.max(1, Math.round(w * resolution));
		let ch = Math.max(1, Math.round(h * resolution));
		canvas.width = cw;
		canvas.height = ch;
		const context = canvas.getContext("2d")!;
		// the layers are see-through where nothing is drawn: the copy is opaque,
		// so that it hides what it blurs
		context.fillStyle = this._root.interfaceColors.get("background", Color.fromHex(0xffffff))!.toCSS();
		context.fillRect(0, 0, cw, ch);
		$array.each(layers, (layer) => {
			if (layer && layer.visible && layer.order < below && layer.view) {
				const margin = layer.margin;
				const sx = (box.left + (margin ? margin.left || 0 : 0)) * resolution;
				const sy = (box.top + (margin ? margin.top || 0 : 0)) * resolution;
				context.drawImage(layer.view, sx, sy, cw, ch, 0, 0, cw, ch);
			}
		});
		const tw = Math.max(1, Math.round(w / factor));
		const th = Math.max(1, Math.round(h / factor));
		while (cw > tw || ch > th) {
			const nw = Math.max(tw, Math.ceil(cw / 2));
			const nh = Math.max(th, Math.ceil(ch / 2));
			const next = cw == nw && ch == nh ? undefined : document.createElement("canvas");
			if (!next) {
				break;
			}
			next.width = nw;
			next.height = nh;
			const nextContext = next.getContext("2d")!;
			nextContext.imageSmoothingEnabled = true;
			nextContext.drawImage(canvas, 0, 0, cw, ch, 0, 0, nw, nh);
			canvas = next;
			cw = nw;
			ch = nh;
		}
		blur.canvas = canvas;

		const picture = blur.picture;
		(picture as any)._display.image = canvas;
		picture.setAll({ x: box.left, y: box.top, width: w, height: h });
		picture.markDirty();
	}

	/**
	 * Clips the annotation to `bounds`, or stops clipping it.
	 */
	public setClip(bounds: IBounds | undefined): void {
		if (bounds) {
			if (!this._maskGraphics) {
				this._maskGraphics = Graphics.new(this._root, {});
				this.set("mask", this._maskGraphics);
			}
			const b = bounds;
			this._maskGraphics.set("draw", (display: IGraphics) => {
				display.drawRect(b.left, b.top, b.right - b.left, b.bottom - b.top);
			});
		}
		else if (this._maskGraphics) {
			this.set("mask", undefined);
			this._maskGraphics.dispose();
			this._maskGraphics = undefined;
		}
	}

	/**
	 * Draws the annotation with its points at `points`.
	 */
	public render(points: Array<IPoint>): void {
		this.points = points;
		const a = this.annotation;
		const body = this.body;

		const stroke = parseColor(a.stroke);
		// a fill tints a blur
		const blurred = a.shape == "rectangle" && $type.isNumber(a.blur) && a.blur > 0;
		const fill = parseColor(a.fill);
		const strokeWidth = $type.isNumber(a.strokeWidth) ? a.strokeWidth : 3;

		this.set("opacity", $type.isNumber(a.opacity) ? a.opacity : 1);

		this.graphics.setAll({
			stroke: stroke ? stroke.color : undefined,
			strokeOpacity: stroke ? stroke.alpha : 0,
			strokeWidth: strokeWidth,
			strokeDasharray: a.strokeDasharray && a.strokeDasharray.length ? a.strokeDasharray : undefined,
			fill: fill ? fill.color : undefined,
			fillOpacity: fill ? fill.alpha * ($type.isNumber(a.fillOpacity) ? a.fillOpacity : 1) * (blurred ? BLUR_TINT : 1) : 0
		});

		this.caps.setAll({
			fill: stroke ? stroke.color : undefined,
			fillOpacity: stroke ? stroke.alpha : 0,
			stroke: stroke ? stroke.color : undefined,
			strokeOpacity: stroke ? stroke.alpha : 0,
			strokeWidth: strokeWidth
		});

		this.hit.setAll({
			strokeWidth: Math.max(strokeWidth, 12),
			stroke: Color.fromHex(0),
			fill: Color.fromHex(0)
		});

		if (this._label) {
			this._label.set("forceHidden", true);
		}
		if (this._picture) {
			this._picture.set("forceHidden", true);
		}
		if (this._blur) {
			this._blur.container.set("forceHidden", true);
		}
		if (this._icon) {
			this._icon.set("forceHidden", true);
		}

		const shape = a.shape;
		const p0 = points[0];
		const p1 = points[1] || p0;

		if (!p0) {
			this.graphics.set("draw", () => { });
			this.caps.set("draw", () => { });
			this.hit.set("draw", () => { });
			return;
		}

		if (isBox(a)) {
			// Drawn around the center, so that it rotates around it
			let w = 0;
			let h = 0;
			let cx = p0.x;
			let cy = p0.y;
			if (shape != "text") {
				const box = cornersBox(p0, p1);
				w = box.right - box.left;
				h = box.bottom - box.top;
				cx = box.left + w / 2;
				cy = box.top + h / 2;
			}

			body.setAll({ x: cx, y: cy, rotation: a.rotation || 0 });

			if (blurred) {
				this._renderBlur(cx, cy, w, h, a.rotation || 0);
			}

			this.caps.set("draw", () => { });

			if (shape == "ellipse") {
				const draw = (display: IGraphics) => {
					display.drawEllipse(0, 0, w / 2, h / 2);
				};
				this.graphics.set("draw", draw);
				this.hit.set("draw", draw);
			}
			else if (shape == "icon") {
				// the path's 50 by 50 box fitted in the annotation's
				this.graphics.set("draw", () => { });
				this.hit.set("draw", (display: IGraphics) => {
					display.drawRect(-w / 2, -h / 2, w, h);
				});
				const scale = Math.max(0.01, Math.min(w, h) / 50);
				if (!this._icon) {
					this._icon = body.children.push(Graphics.new(this._root, {}));
				}
				this._icon.setAll({
					forceHidden: false,
					svgPath: a.icon || "",
					scale: scale,
					x: -25 * scale,
					y: -25 * scale,
					stroke: stroke ? stroke.color : undefined,
					strokeOpacity: stroke ? stroke.alpha : 0,
					strokeWidth: strokeWidth / scale,
					strokeDasharray: a.strokeDasharray && a.strokeDasharray.length ? $array.map(a.strokeDasharray, (value) => value / scale) : undefined,
					fill: fill ? fill.color : undefined,
					fillOpacity: fill ? fill.alpha * ($type.isNumber(a.fillOpacity) ? a.fillOpacity : 1) : 0
				});
			}
			else if (shape == "text") {
				this.graphics.set("draw", () => { });
				this.hit.set("draw", () => { });
				const label = this._getLabel();
				label.setAll({
					forceHidden: false,
					text: a.text || "",
					x: 0,
					y: 0,
					centerX: p50,
					centerY: p50,
					textAlign: "center",
					paddingTop: 5,
					paddingBottom: 5,
					paddingLeft: 5,
					paddingRight: 5,
					width: $type.isNumber(a.width) ? a.width : undefined,
					maxWidth: $type.isNumber(a.width) ? a.width : undefined,
					oversizedBehavior: $type.isNumber(a.width) ? "wrap" : "none",
					background: this._labelBackground(label, false)
				});
				this._styleText(label);
			}
			else {
				const draw = (display: IGraphics) => {
					display.drawRect(-w / 2, -h / 2, w, h);
				};
				this.graphics.set("draw", draw);
				this.hit.set("draw", draw);

				if (shape == "freehand" && a.image) {
					this.graphics.set("draw", () => { });
					this._getPicture().setAll({
						forceHidden: false,
						src: a.image,
						x: -w / 2,
						y: -h / 2,
						width: w,
						height: h
					});
				}

				if (shape == "caption") {
					const label = this._getLabel();
					label.setAll({
						forceHidden: false,
						text: a.text || "",
						x: -w / 2,
						y: -h / 2,
						centerX: 0,
						centerY: 0,
						textAlign: "start",
						width: w,
						maxWidth: w,
						paddingTop: 4,
						paddingBottom: 4,
						paddingLeft: 10,
						paddingRight: 10,
						oversizedBehavior: "truncate",
						background: this._labelBackground(label, true)
					});
					const bg = label.get("background")!;
					bg.setAll({
						fill: stroke ? stroke.color : Color.fromHex(0xffffff),
						fillOpacity: stroke ? stroke.alpha : 0
					});
					this._styleText(label);
				}
			}
			return;
		}

		body.setAll({ x: 0, y: 0, rotation: 0 });

		if (shape == "line" || shape == "curve") {
			const control = shape == "curve" ? (points[2] || { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }) : undefined;
			const size = capSize(strokeWidth);
			const startCap = a.startCap || "none";
			const endCap = a.endCap || "none";
			// Where the line meets each end, coming in
			const startFrom = control || p1;
			const endFrom = control || p0;
			// An arrow head ends in a point: the line stops at its base
			const start = startCap == "arrow" ? this._towards(p0, startFrom, size * 0.8) : p0;
			const end = endCap == "arrow" ? this._towards(p1, endFrom, size * 0.8) : p1;

			const draw = (display: IGraphics) => {
				display.moveTo(start.x, start.y);
				if (control) {
					display.quadraticCurveTo(control.x, control.y, end.x, end.y);
				}
				else {
					display.lineTo(end.x, end.y);
				}
			};
			this.graphics.setAll({ draw: draw, fillOpacity: 0 });
			// only the line itself can be picked, not what it goes around
			this.hit.setAll({ draw: draw, fill: undefined });

			this.caps.set("draw", (display: IGraphics) => {
				this._drawCap(display, startCap, p0, startFrom, size);
				this._drawCap(display, endCap, p1, endFrom, size);
			});
		}
		else if (shape == "freehand") {
			const draw = (display: IGraphics) => {
				$array.each(points, (p, i) => {
					if (i == 0) {
						display.moveTo(p.x, p.y);
					}
					else {
						display.lineTo(p.x, p.y);
					}
				});
				if (points.length == 1) {
					display.lineTo(p0.x + 0.1, p0.y);
				}
			};
			this.graphics.setAll({ draw: draw, fillOpacity: 0 });
			// only the line itself can be picked, not what it goes around
			this.hit.setAll({ draw: draw, fill: undefined });
			this.caps.set("draw", () => { });
		}
		else if (shape == "polyline") {
			const closed = !!a.closed && points.length > 2;
			const draw = (display: IGraphics) => {
				$array.each(points, (p, i) => {
					if (i == 0) {
						display.moveTo(p.x, p.y);
					}
					else {
						display.lineTo(p.x, p.y);
					}
				});
				if (closed) {
					display.closePath();
				}
			};
			// filled only when closed
			const filled = closed && !!fill;
			this.graphics.setAll({ draw: draw, fillOpacity: filled ? fill!.alpha * ($type.isNumber(a.fillOpacity) ? a.fillOpacity : 1) : 0 });
			this.hit.setAll({ draw: draw, fill: filled ? Color.fromHex(0) : undefined });
			this.caps.set("draw", () => { });
		}
		else if (shape == "callout") {
			this.graphics.set("draw", () => { });
			this.caps.set("draw", () => { });
			this.hit.set("draw", () => { });
			body.setAll({ x: p1.x, y: p1.y, rotation: 0 });
			const label = this._getLabel();
			label.setAll({
				forceHidden: false,
				text: a.text || "",
				x: 0,
				y: 0,
				centerX: p50,
				centerY: p50,
				textAlign: "center",
				paddingTop: 8,
				paddingBottom: 8,
				paddingLeft: 10,
				paddingRight: 10,
				width: $type.isNumber(a.width) ? a.width : undefined,
				maxWidth: $type.isNumber(a.width) ? a.width : undefined,
				oversizedBehavior: $type.isNumber(a.width) ? "wrap" : "none",
				background: this._calloutBackground(label)
			});
			const bg = label.get("background")!;
			bg.setAll({
				fill: fill ? fill.color : Color.fromHex(0xffffff),
				fillOpacity: fill ? fill.alpha * ($type.isNumber(a.fillOpacity) ? a.fillOpacity : 1) : 0,
				stroke: stroke ? stroke.color : undefined,
				strokeOpacity: stroke ? stroke.alpha : 0,
				strokeWidth: stroke ? Math.min(strokeWidth, 3) : 0
			});
			this._styleText(label);
			this._updatePointer();
		}
	}

	protected _styleText(label: Label): void {
		const a = this.annotation;
		const textColor = parseColor(a.textColor);
		label.setAll({
			fill: textColor ? textColor.color : undefined,
			fillOpacity: textColor ? textColor.alpha : 1,
			fontSize: $type.isNumber(a.fontSize) ? a.fontSize : 16,
			// without one, the chart's
			fontFamily: a.fontFamily || this._root.settings.fontFamily || this._themeFont
		});
	}

	protected _labelBackground(label: Label, filled: boolean) {
		let bg = label.get("background");
		if (!bg || bg instanceof PointedRectangle) {
			bg = RoundedRectangle.new(this._root, {
				themeTags: ["annotation", "background"],
				interactive: true,
				fill: Color.fromHex(0xffffff),
				fillOpacity: 0,
				strokeOpacity: 0,
				cornerRadiusTL: 0,
				cornerRadiusTR: 0,
				cornerRadiusBL: 0,
				cornerRadiusBR: 0
			});
		}
		if (!filled) {
			bg.setAll({ fillOpacity: 0, strokeOpacity: 0 });
		}
		return bg;
	}

	protected _calloutBackground(label: Label) {
		const bg = label.get("background");
		if (bg instanceof PointedRectangle) {
			return bg;
		}
		return PointedRectangle.new(this._root, {
			themeTags: ["annotation", "callout"],
			interactive: true,
			cornerRadius: 4,
			pointerBaseWidth: 16,
			pointerLength: 0
		});
	}

	// Points the callout's box at its first point
	protected _updatePointer(): void {
		const label = this._label;
		const tip = this.points[0];
		const center = this.points[1];
		if (!label || !tip || !center) {
			return;
		}
		const bg = label.get("background");
		if (bg instanceof PointedRectangle) {
			bg.setAll({
				pointerX: tip.x - center.x + label.width() / 2,
				pointerY: tip.y - center.y + label.height() / 2
			});
		}
	}

	protected _towards(point: IPoint, from: IPoint, distance: number): IPoint {
		const dx = from.x - point.x;
		const dy = from.y - point.y;
		const length = Math.hypot(dx, dy);
		if (!length) {
			return point;
		}
		const d = Math.min(distance, length);
		return { x: point.x + dx / length * d, y: point.y + dy / length * d };
	}

	protected _drawCap(display: IGraphics, cap: AnnotationCap, point: IPoint, from: IPoint, size: number): void {
		if (cap == "none") {
			return;
		}
		const angle = $math.getAngle(from, point);
		const rotate = (dx: number, dy: number) => {
			return {
				x: point.x + dx * $math.cos(angle) - dy * $math.sin(angle),
				y: point.y + dx * $math.sin(angle) + dy * $math.cos(angle)
			};
		};
		if (cap == "arrow") {
			const a = rotate(-size, -size / 2);
			const b = rotate(-size, size / 2);
			display.moveTo(point.x, point.y);
			display.lineTo(a.x, a.y);
			display.lineTo(b.x, b.y);
			display.closePath();
		}
		else if (cap == "tick") {
			const a = rotate(0, -size / 2);
			const b = rotate(0, size / 2);
			display.moveTo(a.x, a.y);
			display.lineTo(b.x, b.y);
		}
	}
}
