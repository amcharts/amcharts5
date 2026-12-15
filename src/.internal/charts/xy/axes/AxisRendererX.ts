import type { IPoint } from "../../../core/util/IPoint";
import type { AxisLabel } from "./AxisLabel";
import type { Grid } from "./Grid";
import type { AxisTick } from "./AxisTick";
import type { Graphics } from "../../../core/render/Graphics";
import type { Tooltip } from "../../../core/render/Tooltip";
import type { Template } from "../../../core/util/Template";
import type { AxisBullet } from "./AxisBullet";
import type { Axis } from "./Axis";
import type { CategoryAxis } from "./CategoryAxis";
import type { IDisposer } from "../../../core/util/Disposer";

import { AxisRenderer, IAxisRendererSettings, IAxisRendererPrivate } from "./AxisRenderer";
import { p100 } from "../../../core/util/Percent";
import { Rectangle } from "../../../core/render/Rectangle";

import { setFit } from "../../../core/util/Fit";
import * as $math from "../../../core/util/Math";
import * as $type from "../../../core/util/Type";
import * as $utils from "../../../core/util/Utils";

export interface IAxisRendererXSettings extends IAxisRendererSettings {

	/**
	 * Puts the axis above the plot area instead of below it.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/#axis-position} for more info
	 * @default false
	 */
	opposite?: boolean;

	/**
	 * Draws the axis's labels and ticks inside the plot area.
	 *
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/#labelsticks-inside-plot-area} for more info
	 * @default false
	 */
	inside?: boolean;

	/**
	 * What `autoLabels` does when there is no room for all labels side by side:
	 *
	 * * `"hide"` - hides some of the labels.
	 * * `"rotate"` - rotates the labels by `autoLabelRotation`.
	 * * `"stagger"` - moves every other label to a second row, by
	 *   `autoLabelStaggerShift`. Its tick, if ticks are visible, gets longer by
	 *   as much.
	 * * `"wrap"` - wraps the labels to the width of their category, without
	 *   breaking words. If `oversizedBehavior` is set on the labels, that is
	 *   applied to them at this width instead.
	 *
	 * Labels that still don't fit are hidden. Labels go back to a single line
	 * once they fit again. While the axis is being zoomed or panned, they change
	 * only when it stops.
	 *
	 * Works only on a [[CategoryAxis]] with `autoLabels` set to `true`. Does
	 * nothing for labels inside the plot area, labels with their own `rotation`,
	 * and labels of axis ranges.
	 *
	 * @default "hide"
	 * @since 5.25.2
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/#rotating-staggering-or-wrapping-labels} for more info
	 */
	autoLabelBehavior?: "hide" | "rotate" | "stagger" | "wrap";

	/**
	 * Angle in degrees for labels rotated by `autoLabelBehavior: "rotate"`.
	 *
	 * @default -45
	 * @since 5.25.2
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/#rotating-staggering-or-wrapping-labels} for more info
	 */
	autoLabelRotation?: number;

	/**
	 * How far, in pixels, `autoLabelBehavior: "stagger"` moves labels to the
	 * second row, and how much longer it makes their ticks. If not set, the
	 * height of the tallest label in view.
	 *
	 * @since 5.25.2
	 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/axes/#rotating-staggering-or-wrapping-labels} for more info
	 */
	autoLabelStaggerShift?: number;
}

export interface IAxisRendererXPrivate extends IAxisRendererPrivate {
}

/**
 * Renderer for a horizontal (X) axis.
 *
 * @see {@link https://docs.amcharts.com/v5/charts/xy-chart/#axis-renderer} for more info
 * @important
 */
export class AxisRendererX extends AxisRenderer {

	public static className: string = "AxisRendererX";
	public static classNames: Array<string> = AxisRenderer.classNames.concat([AxisRendererX.className]);

	declare public _settings: IAxisRendererXSettings;
	declare public _privateSettings: IAxisRendererXPrivate;

	declare public readonly labelTemplate: Template<AxisLabel>;

	public thumb: Rectangle = Rectangle.new(this._root, { width: p100, isMeasured: false, themeTags: ["axis", "x", "thumb", "zoomgrip"] })._markC("width", "isMeasured", "themeTags");

	public _afterNew() {
		this._settings.themeTags = $utils.mergeTags(this._settings.themeTags, ["renderer", "x"]);

		super._afterNew();
		this.setPrivateRaw("letter", "X");

		const gridTemplate = this.grid.template;
		gridTemplate._setC("height", p100);
		gridTemplate._setC("width", 0);
		gridTemplate._setC("draw", (display, graphics) => {
			display.moveTo(0, 0);
			display.lineTo(0, graphics.height());
		});

		this.set("draw", (display, graphics) => {
			display.moveTo(0, 0);
			display.lineTo(graphics.width(), 0);
		});
	}

	// `autoLabelBehavior`: labels were rotated or staggered at least once
	protected _labelsPlaced: boolean = false;
	// the zoom the label mode was chosen at, the last zoom seen, and when it changed
	protected _labelModeView?: string;
	protected _labelView?: string;
	protected _labelViewMoved: number = 0;
	protected _labelModeTimer?: IDisposer;
	protected _labelShift: number = 0;
	// the tallest label when flat
	protected _labelTallest: number = 0;
	// the width labels are wrapped to, and the axis length it was chosen at
	protected _labelWrap: number = 0;
	protected _labelWrapLength: number = 0;

	public _beforeChanged() {
		super._beforeChanged();
		const placing = this.isDirty("autoLabelBehavior") || this.isDirty("autoLabelRotation") || this.isDirty("autoLabelStaggerShift");
		if (placing || this.isDirty("autoLabels") || this.isDirty("inside")) {
			this._labelModeKnown = false;
			this._labelExtentKey = undefined;
			if (!this.get("autoLabels") && this._labelMode && this.axis) {
				this._setLabelMode(undefined, this.axis);
			}
			if (placing) {
				this.root.events.once("frameended", () => {
					if (this.axis && !this.isDisposed()) {
						this.axis.markDirtySize();
					}
				});
			}
		}
	}

	// What `autoLabelBehavior` may do to the labels, if anything
	protected _labelBehavior(axis: Axis<this>): "rotate" | "stagger" | "wrap" | undefined {
		const behavior = this.get("autoLabelBehavior", "hide");
		const ghost = axis.ghostLabel;
		if (behavior == "hide" || !ghost || !axis.isType("CategoryAxis") || ghost.get("inside", this.get("inside", false))) {
			return undefined;
		}
		// labels with a rotation of their own are left alone
		const own = this.labels.template.get("rotation", ghost.isComputedSetting("rotation") ? 0 : ghost.get("rotation", 0));
		if (own % 360 != 0 || (behavior == "rotate" && this.get("autoLabelRotation", -45) % 180 == 0)) {
			return undefined;
		}
		return behavior;
	}

	protected _measureLabels(axis: Axis<this>) {
		if (!this._chooseLabelMode(axis)) {
			super._measureLabels(axis);
		}
	}

	// Rotates or staggers labels that don't fit side by side, and puts them back when they
	// do. Returns whether that changed.
	protected _chooseLabelMode(axis: Axis<this>): boolean {
		const behavior = this._labelBehavior(axis);
		if (!behavior) {
			if (this._labelMode) {
				this._setLabelMode(undefined, axis);
				this._labelExtentKey = undefined;
				return true;
			}
			return false;
		}

		// while the view moves, the labels stay as they are
		const view = axis.get("start", 0) + "|" + axis.get("end", 1);
		const now = Date.now();
		if (view !== this._labelView) {
			this._labelView = view;
			this._labelViewMoved = now;
		}
		const wait = this._labelViewMoved + 300 - now;
		if (this._labelModeKnown && view !== this._labelModeView && wait > 0) {
			if (!this._labelModeTimer) {
				this._labelModeTimer = this.setTimeout(() => {
					this._labelModeTimer = undefined;
					this.markDirty();
				}, wait);
			}
			return false;
		}

		if (behavior == "wrap") {
			return this._chooseLabelWrap(axis, view);
		}
		if (this._labelMode == "wrap") {
			// measured once they are not wrapped anymore
			this._setLabelMode(undefined, axis);
			this._labelExtentKey = undefined;
			return true;
		}

		let flat = 0;
		let turned = 0;
		let tallest = 0;
		let padding = 0;
		this._eachSpacedLabel(axis, (label) => {
			flat = Math.max(flat, this._labelSpace(label, axis, 0));
			if (behavior == "rotate") {
				turned = Math.max(turned, this._labelSpace(label, axis, this.get("autoLabelRotation", -45)));
			}
			const height = this._flatHeight(label);
			if (height > tallest) {
				tallest = height;
				padding = Math.min(label.get("paddingTop", 0), label.get("paddingBottom", 0));
			}
		});
		if (!(flat > 0)) {
			return false;
		}

		// going back in the same view needs some room to spare: the axis gets shorter or
		// taller with it, which can change the width of the plot
		const spare = this._labelMode && this._labelModeKnown && view === this._labelModeView ? 20 : 0;
		const fits = (axis as any as CategoryAxis<this>)._frequencyAt(flat, this.axisLength() - spare) == 1;
		const mode = fits || (behavior == "rotate" && turned >= flat) ? undefined : behavior;
		this._labelModeKnown = true;
		this._labelModeView = view;

		const shift = mode == "stagger" ? this.get("autoLabelStaggerShift", tallest - padding) : 0;
		if (mode === this._labelMode && Math.abs(shift - this._labelShift) < 0.5) {
			return false;
		}
		this._labelShift = shift;
		this._labelTallest = tallest;
		this._setLabelMode(mode, axis);
		this._labelExtent = mode == "rotate" ? turned : mode == "stagger" ? flat / 2 : flat;
		this._labelExtentKey = undefined;
		return true;
	}

	// Wraps labels to the width of a category. Returns whether that width changed.
	protected _chooseLabelWrap(axis: Axis<this>, view: string): boolean {
		const length = this.axisLength();
		const width = (axis as any as CategoryAxis<this>)._categoryWidth(length);
		if (!(width > 0)) {
			return false;
		}
		// in the same view the width grows only with some room to spare: taller labels can
		// make the plot a bit wider, which would wrap them differently again
		const same = this._labelMode == "wrap" && this._labelModeKnown && view === this._labelModeView;
		if (same && width > this._labelWrap - 0.01 && length < this._labelWrapLength + 20) {
			return false;
		}
		this.labels.each((label) => {
			label._wrapLeast = undefined;
		});
		const changed = this._labelMode != "wrap" || Math.abs(width - this._labelWrap) > 0.01;
		this._labelModeKnown = true;
		this._labelModeView = view;
		this._labelWrapLength = length;
		if (changed) {
			this._labelWrap = width;
			this._setLabelMode("wrap", axis);
			this._labelExtentKey = undefined;
		}
		return changed;
	}

	protected _setLabelMode(mode: "rotate" | "stagger" | "wrap" | undefined, axis: Axis<this>) {
		this._labelMode = mode;
		if (mode) {
			this._labelsPlaced = true;
		}
		// room for both rows, also while no label of the second one is in view
		setFit(axis.labelsContainer, "minHeight", mode == "stagger" ? this._labelTallest + Math.max(0, this._labelShift) : undefined);
		if (this._labelFit) {
			// these were hidden where they were before
			this._labelFit.out = {};
		}
		axis.markDirtySize();
	}

	// A label's height before it is turned
	protected _flatHeight(label: AxisLabel): number {
		const bounds = label.localBounds();
		return bounds.bottom - bounds.top;
	}

	// How far a staggered label or tick is moved
	protected _rowShift(element: AxisLabel | AxisTick): number {
		const dataItem: any = element.dataItem;
		return this._labelMode == "stagger" && dataItem && !dataItem.get("isRange") && this._labelRows[dataItem.get("index")] == 1 ? this._labelShift : 0;
	}

	// `maxWidth` of a wrapped label: its category's width, its padding being the gap to the next label
	protected _wrapWidth(label: AxisLabel): number {
		const padding = label.get("paddingLeft", 0) + label.get("paddingRight", 0);
		const width = Math.max(this._labelWrap - Math.max(0, 4 - padding), padding + 1);
		const own = this.labels.template.get("maxWidth");
		return Math.max($type.isNumber(own) ? Math.min(width, own) : width, label._wrapLeast || 0);
	}

	protected _labelSpace(label: AxisLabel, axis: Axis<AxisRenderer>, degrees: number): number {
		const size = super._labelSpace(label, axis, degrees);
		if (this._labelMode != "wrap") {
			return size;
		}
		const left = label.get("paddingLeft", 0);
		const right = label.get("paddingRight", 0);
		const gap = Math.max(4, left + right);
		const element = label.getPrivate("htmlElement");
		if (element && element.scrollWidth > element.clientWidth + 1) {
			// HTML that can't wrap runs past the label's box: the box is made as wide, so the label is centered
			label._wrapLeast = element.scrollWidth + right;
			setFit(label, "maxWidth", this._wrapWidth(label));
			return element.scrollWidth - left + gap;
		}
		return size + gap;
	}

	protected _placeLabel(label: AxisLabel) {
		const dataItem: any = label.dataItem;
		if (dataItem && dataItem.get("isRange")) {
			return;
		}
		const template = this.labels.template;
		const opposite = this.get("opposite", false);

		const rotate = this._labelMode == "rotate";
		const angle = this.get("autoLabelRotation", -45);
		label._keepMaxSize = rotate;
		setFit(label, "rotation", rotate ? angle : undefined);
		// the end of the text closest to the axis points to the category: the label turns around its
		// corner there, so it stays on its side of the axis, and moves by half its height to the middle of the text
		const turn = rotate && template.get("centerX") == null && template.get("centerY") == null;
		const end = ($math.sin(angle) < 0) != opposite;
		const offset = (this._flatHeight(label) || this._labelTallest) / 2 * Math.abs($math.sin(angle));
		setFit(label, "centerX", turn ? (end ? p100 : 0) : undefined);
		setFit(label, "dx", turn ? template.get("dx", 0) + (end ? -offset : offset) : undefined);

		const wrap = this._labelMode == "wrap";
		const oversized = template.get("oversizedBehavior", "none");
		setFit(label, "oversizedBehavior", wrap && oversized == "none" ? "wrap-no-break" : undefined);
		setFit(label, "textAlign", wrap && template.get("textAlign") == null ? "center" : undefined);
		setFit(label, "maxWidth", wrap ? this._wrapWidth(label) : undefined);

		// below the axis, the second row is set with `y`
		const shift = opposite ? this._rowShift(label) : 0;
		setFit(label, "dy", shift ? template.get("dy", 0) - shift : undefined);
	}

	public _changed() {
		super._changed();

		const axis = this.axis;
		const ghostLabel = axis.ghostLabel;
		if (ghostLabel) {
			ghostLabel.setPrivate("visible", !this.get("inside"));
			ghostLabel._setC("x", -1000);
		}

		const opposite = "opposite"
		const inside = "inside";

		if (this.isDirty(opposite) || this.isDirty(inside)) {
			const chart = this.chart;
			const axisChildren = axis.children;

			if (this.get(inside)) {
				axis.addTag(inside);
			}
			else {
				axis.removeTag(inside);
			}

			if (chart) {
				if (this.get(opposite)) {
					const children = chart.topAxesContainer.children;
					if (children.indexOf(axis) == -1) {
						children.insertIndex(0, axis);
					}
					axis.addTag(opposite);
					axisChildren.moveValue(this);

				}
				else {
					const children = chart.bottomAxesContainer.children;
					if (children.indexOf(axis) == -1) {
						children.moveValue(axis);
					}
					axis.removeTag(opposite);

					axisChildren.moveValue(this, 0);

				}

				chart._keepScrollbarsInPlace();

				axis.ghostLabel?._applyThemes();
				this.labels.each((label) => {
					label._applyThemes();
				})
				this.root._markDirtyRedraw();
			}
			axis.markDirtySize();
		}

		this.thumb.setPrivate("height", axis.labelsContainer.height());
	}


	protected _getPan(point1: IPoint, point2: IPoint): number {
		return (point2.x - point1.x) / this.width();
	}

	/**
	 * @ignore
	 */
	public toAxisPosition(position: number): number {
		const start = this._start || 0;
		const end = this._end || 1;

		position -= this._ls;

		position = position * (end - start) / this._lc;
		if (!this.get("inversed")) {
			position = start + position;
		}
		else {
			position = end - position;
		}

		return position;
	}

	/**
	 * @ignore
	 */
	public toGlobalPosition(position: number): number {
		const start = this._start || 0;
		const end = this._end || 1;

		if (!this.get("inversed")) {
			position = position - start;
		}
		else {
			position = end - position;
		}

		position = position / (end - start) * this._lc

		position += this._ls;

		return position;
	}

	/**
	 * @ignore
	 */
	public _updateLC() {
		const axis = this.axis;
		const parent = axis.parent;
		if (parent) {
			const w = parent.innerWidth();
			this._lc = this.axisLength() / w;
			this._ls = (axis.x() - parent.get("paddingLeft", 0)) / w;
		}
	}

	/**
	 * @ignore
	 */
	public _updatePositions() {
		const axis = this.axis;
		const x = axis.x() - $utils.relativeToValue(axis.get("centerX", 0), axis.width()) - axis.parent!.get("paddingLeft", 0);
		axis.gridContainer._setC("x", x);
		axis.topGridContainer._setC("x", x);
		axis.bulletsContainer._setC("y", this.y());

		const chart = axis.chart;
		if (chart) {
			const plotContainer = chart.plotContainer;
			const axisHeader = axis.axisHeader;
			let width = axis.get("marginLeft", 0);

			let x = axis.x() - width;

			const parent = axis.parent;
			if (parent) {
				x -= parent.get("paddingLeft", 0);
			}

			if (axisHeader.children.length > 0) {
				// The width set while the header was empty would keep it at zero, so
				// the axis never makes room for what was put there later
				if (axisHeader.isComputedSetting("width")) {
					axisHeader.remove("width");
				}
				width = axis.axisHeader.width();
				axis._setC("marginLeft", width + 1);
			}
			else {
				axisHeader._setC("width", width);
			}
			axisHeader._setCAll({ x: x, y: -1, height: plotContainer.height() + 2 });
		}
	}

	/**
	 * @ignore
	 */
	public processAxis() {
		super.processAxis();
		const axis = this.axis;
		if (axis.get("width") == null) {
			axis._setC("width", p100);
		};
		const verticalLayout = this._root.verticalLayout;
		axis._setC("layout", verticalLayout);
		axis.labelsContainer.set("width", p100);
		axis.axisHeader._setC("layout", verticalLayout);
	}

	/**
	 * @ignore
	 */
	public axisLength(): number {
		return this.axis.width();
	}

	/**
	 * Converts a position on the axis (`0` to `1`) to a point in pixels,
	 * relative to the axis.
	 *
	 * @param   position  Position
	 * @return            Point
	 */
	public positionToPoint(position: number): IPoint {
		return { x: this.positionToCoordinate(position), y: 0 };
	}

	/**
	 * @ignore
	 */
	public updateTick(tick?: AxisTick, position?: number, endPosition?: number, count?: number) {
		if (tick) {
			if (!$type.isNumber(position)) {
				position = 0;
			}

			let location = 0.5;
			if ($type.isNumber(count) && count > 1) {
				location = tick.get("multiLocation", location)
			}
			else {
				location = tick.get("location", location)
			}

			if ($type.isNumber(endPosition) && endPosition != position) {
				position = position + (endPosition - position) * location;
			}

			tick._setC("x", this.positionToCoordinate(position));

			let length = tick.get("length", 0);
			const inside = tick.get("inside", this.get("inside", false));
			if (!inside) {
				length += this._rowShift(tick);
			}

			if (this.get("opposite")) {
				tick._setC("y", p100);
				if (!inside) {
					length *= -1
				}
			}
			else {
				tick._setC("y", 0);
				if (inside) {
					length *= -1
				}
			}
			tick.set("draw", (display) => {
				display.moveTo(0, 0);
				display.lineTo(0, length);
			})

			this.toggleVisibility(tick, position, tick.get("minPosition", 0), tick.get("maxPosition", 1));
		}
	}

	/**
	 * @ignore
	 */
	public updateLabel(label?: AxisLabel, position?: number, endPosition?: number, count?: number) {
		if (label) {
			let location = 0.5;
			if ($type.isNumber(count) && count > 1) {
				location = label.get("multiLocation", location)
			}
			else {
				location = label.get("location", location)
			}

			if (!$type.isNumber(position)) {
				position = 0;
			}

			if (this._labelsPlaced) {
				this._placeLabel(label);
			}

			const inside = label.get("inside", this.get("inside", false));

			const opposite = this.get("opposite");
			if (opposite) {
				if (!inside) {
					label._setC("position", "relative");
					label._setC("y", p100);
				}
				else {
					label._setC("position", "absolute");
					label._setC("y", 0)
				}
			}
			else {
				if (!inside) {
					// a number also when back in the first row: with no `y`, the axis can be measured with the
					// label still where it was last drawn, and stay too tall
					label._setC("y", this._labelsPlaced ? this.axis.labelsContainer.get("paddingTop", 0) + this._rowShift(label) : undefined);
					label._setC("position", "relative");
				}
				else {
					label._setC("y", 0)
					label._setC("position", "absolute");
				}
			}

			let kept: number | null | undefined = null;
			if ($type.isNumber(endPosition) && endPosition != position) {
				const start = position;
				position = position + (endPosition - position) * location;
				kept = this._keepInView(label, position, start, endPosition, location);
			}
			if (kept === undefined) {
				label.setPrivate("visible", false);
				return;
			}
			if (kept !== null) {
				position = kept;
			}

			label._setC("x", this.positionToCoordinate(position));
			this.toggleVisibility(label, position, label.get("minPosition", 0), label.get("maxPosition", 1));
		}
	}

	/**
	 * @ignore
	 */
	public updateGrid(grid?: Grid, position?: number, endPosition?: number) {
		if (grid) {
			if (!$type.isNumber(position)) {
				position = 0;
			}

			let location = grid.get("location", 0.5);
			if ($type.isNumber(endPosition) && endPosition != position) {
				position = position + (endPosition - position) * location;
			}

			grid._setC("x", this.positionToCoordinate(position));

			this.toggleVisibility(grid, position, 0, 1);
		}
	}

	/**
	 * @ignore
	 */
	public updateBullet(bullet?: AxisBullet, position?: number, endPosition?: number) {
		if (bullet) {

			const sprite = bullet.get("sprite");
			if (sprite) {
				if (!$type.isNumber(position)) {
					position = 0;
				}

				let location = bullet.get("location", 0.5);

				if ($type.isNumber(endPosition) && endPosition != position) {
					position = position + (endPosition - position) * location;
				}

				let bulletPosition = this.axis.roundAxisPosition(position, location);
				let previousBullet = this.axis._bullets[bulletPosition];
				let d = -1;
				if (this.get("opposite")) {
					d = 1;
				}

				if (bullet.get("stacked")) {
					if (previousBullet) {
						let previousSprite = previousBullet.get("sprite");
						if (previousSprite) {
							sprite._setC("y", previousSprite.y() + previousSprite.height() * d);
						}
					}
					else {
						sprite._setC("y", 0);
					}
				}
				else if (sprite.get("y") == null) {
					// An absolute sprite with no `y` ignores `dy`
					sprite._setC("y", 0);
				}

				this.axis._bullets[bulletPosition] = bullet;
				sprite._setC("x", this.positionToCoordinate(position));
				this.toggleVisibility(sprite, position, 0, 1);
			}
		}
	}

	/**
	 * @ignore
	 */
	public updateFill(fill?: Graphics, position?: number, endPosition?: number) {
		if (fill) {
			if (!$type.isNumber(position)) {
				position = 0;
			}
			if (!$type.isNumber(endPosition)) {
				endPosition = 1;
			}

			let x0 = this.positionToCoordinate(position);
			let x1 = this.positionToCoordinate(endPosition);

			this.fillDrawMethod(fill, x0, x1);
		}
	}

	protected fillDrawMethod(fill: Graphics, x0: number, x1: number) {
		fill.set("draw", (display) => {
			//display.drawRect(x0, 0, x1 - x0, this.axis!.gridContainer.height());
			// using for holes, so can not be rectangle
			const h = this.axis!.gridContainer.height();
			const w = this.width();

			if (x1 < x0) {
				[x1, x0] = [x0, x1];
			}
			if (x0 > w || x1 < 0) {
				return;
			}

			/*
			const limit = 10000;

			x0 = Math.max(-limit, x0);
			x1 = Math.min(limit, x1);
			*/

			display.moveTo(x0, 0);
			display.lineTo(x1, 0);
			display.lineTo(x1, h);
			display.lineTo(x0, h);
			display.lineTo(x0, 0);
		})
	}

	/**
	 * @ignore
	 */
	public positionTooltip(tooltip: Tooltip, position: number) {
		this._positionTooltip(tooltip, { x: this.positionToCoordinate(position), y: 0 })
	}

	/**
	 * @ignore
	 */
	public updateTooltipBounds(tooltip: Tooltip) {
		const inside = this.get("inside");
		const num = 100000;

		let global = this._display.toGlobal({ x: 0, y: 0 });
		let x = global.x;
		let y = 0;
		let w = this.axisLength();
		let h = num;

		let pointerOrientation: "up" | "down" = "up";

		if (this.get("opposite")) {
			if (inside) {
				pointerOrientation = "up";
				y = global.y;
				h = num;
			}
			else {
				pointerOrientation = "down";
				y = global.y - num;
				h = num;
			}
		}
		else {
			if (inside) {
				pointerOrientation = "down";
				y = global.y - num;
				h = num;
			}
			else {
				pointerOrientation = "up";
				y = global.y;
				h = num;
			}
		}

		const bounds = { left: x, right: x + w, top: y, bottom: y + h };
		const oldBounds = tooltip.get("bounds");

		if (!$utils.sameBounds(bounds, oldBounds)) {
			tooltip.set("bounds", bounds);
			tooltip._setC("pointerOrientation", pointerOrientation);
		}
	}
}
