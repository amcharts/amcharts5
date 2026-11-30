import type { Annotator, IAnnotatorItem } from "../Annotator";
import type { IAnnotation, AnnotationTool, AnnotationCap, IAnnotatorIcon } from "./AnnotationTypes";
import type { IPoint } from "../../../core/util/IPoint";
import type { IDisposer } from "../../../core/util/Disposer";
import type { ISpritePointerEvent, Sprite } from "../../../core/render/Sprite";
import type { IGraphics } from "../../../core/render/backend/Renderer";

import { Container } from "../../../core/render/Container";
import { Rectangle } from "../../../core/render/Rectangle";
import { RoundedRectangle } from "../../../core/render/RoundedRectangle";
import { Button } from "../../../core/render/Button";
import { Graphics } from "../../../core/render/Graphics";
import { Circle } from "../../../core/render/Circle";
import { Label } from "../../../core/render/Label";
import { EditableLabel } from "../../../core/render/EditableLabel";
import { Tooltip } from "../../../core/render/Tooltip";
import { p50, p100 } from "../../../core/util/Percent";
import { Color } from "../../../core/util/Color";
import { Layout, eachChildren } from "../../../core/render/Layout";
import { ColorPicker } from "../../colorPicker/ColorPicker";
import { ColorPickerButton } from "../../colorPicker/ColorPickerButton";
import { ANNOTATOR_ICONS, ANNOTATOR_DEFAULT_ICONS, AnnotatorEditorTheme } from "./AnnotatorEditorTheme";
import { cornersBox, isBox } from "./AnnotationElement";
import { parseColor, TOOL_NAMES, ORDER_TOOLBAR, ORDER_STYLE } from "./Utils";
import { pickPin } from "./AnnotationPins";
import { findTargets } from "./AnnotationTargets";
import { warnOnce } from "../Annotator";

import * as $array from "../../../core/util/Array";
import * as $math from "../../../core/util/Math";
import * as $type from "../../../core/util/Type";
import * as $utils from "../../../core/util/Utils";
import * as $object from "../../../core/util/Object";

type Tool = AnnotationTool | "select";

// 8 swatches of 22px to a row, as in the stock chart's toolbar
const SWATCHES_WIDTH = 8 * 22 + 7 * 3;

// screen reader names of the default dash patterns
const DASH_NAMES: { [pattern: string]: string } = { "": "Solid", "3,3": "Dotted", "12,3": "Dashed", "9,6,3,6": "Dash-dot" };

// screen reader names of the line end choices, in their order
const CAP_NAMES = ["No arrows", "Arrow at the end", "Arrow at the start", "Arrows at both ends", "Ticks at both ends"];

type StyleControl = "stroke" | "fill" | "textColor" | "strokeWidth" | "dash" | "opacity" | "blur" | "caps" | "font" | "fontSize" | "icon";

// an icon's fill, as the stock chart's
const ICON_FILL_OPACITY = 0.2;

// 5 icons to a row
const ICONS_WIDTH = 5 * 28 + 4 * 3;

const BLUR_STEPS = [0, 0.25, 0.5, 0.75, 1];

interface IHandle {
	kind: "point" | "corner" | "scale" | "font" | "rotate";
	index: number;
	position: IPoint;
}

interface IDrag {
	kind: "create" | "move" | "handle";
	item: IAnnotatorItem;
	start: IPoint;
	startPoints: Array<IPoint>;
	handle?: IHandle;
	before: string;
	moved: boolean;
	startFontSize?: number;
	startRotation?: number;
}

const SHAPE_OF: { [tool: string]: IAnnotation["shape"] } = {
	rectangle: "rectangle", ellipse: "ellipse", highlight: "rectangle", cover: "rectangle",
	line: "line", arrow: "line", measure: "line", curve: "curve", polyline: "polyline", freehand: "freehand",
	text: "text", callout: "callout", caption: "caption", icon: "icon"
};


/**
 * Tools that share a toolbar button. Its other tools are in a fly-out.
 */
const TOOL_GROUPS: Array<{ name: string, tools: Array<AnnotationTool> }> = [
	{ name: "Shapes", tools: ["rectangle", "ellipse", "cover"] },
	{ name: "Lines", tools: ["line", "arrow", "curve", "measure", "polyline"] },
	{ name: "Draw", tools: ["freehand", "highlight"] },
	{ name: "Text", tools: ["text", "callout", "caption"] }
];

interface IToolGroup {
	name: string;
	tools: Array<Tool>;
	shown: Tool;
	button: Button;
}

function toolOf(annotation: IAnnotation): AnnotationTool {
	if (annotation.tool) {
		return annotation.tool;
	}
	if (annotation.shape == "line") {
		if (annotation.startCap == "tick" && annotation.endCap == "tick") {
			return "measure";
		}
		if (annotation.startCap == "arrow" || annotation.endCap == "arrow") {
			return "arrow";
		}
	}
	return annotation.shape as AnnotationTool;
}

function controlsFor(tool: AnnotationTool): Array<StyleControl> {
	switch (tool) {
		case "rectangle":
		case "ellipse":
			return ["stroke", "fill", "strokeWidth", "dash", "opacity"];
		case "highlight":
			return ["fill", "opacity"];
		case "cover":
			return ["fill", "blur", "opacity"];
		case "line":
		case "arrow":
		case "curve":
		case "measure":
			return ["stroke", "strokeWidth", "dash", "caps", "opacity"];
		case "freehand":
			return ["stroke", "strokeWidth", "dash", "opacity"];
		case "polyline":
			return ["stroke", "fill", "strokeWidth", "dash", "opacity"];
		case "text":
			return ["textColor", "font", "fontSize", "opacity"];
		case "callout":
			return ["textColor", "fill", "stroke", "font", "fontSize", "opacity"];
		case "caption":
			return ["stroke", "fill", "textColor", "strokeWidth", "font", "fontSize", "opacity"];
		case "icon":
			return ["icon", "fill", "stroke", "strokeWidth", "opacity"];
	}
	return [];
}

function css(color: Color | undefined): string | undefined {
	return color ? color.toCSSHex() : undefined;
}

function rotateAround(point: IPoint, center: IPoint, angle: number): IPoint {
	const dx = point.x - center.x;
	const dy = point.y - center.y;
	return {
		x: center.x + dx * $math.cos(angle) - dy * $math.sin(angle),
		y: center.y + dx * $math.sin(angle) + dy * $math.cos(angle)
	};
}

/**
 * Places children in rows, starting a new row when one is full, or with
 * `vertical`, in columns. Unlike [[GridLayout]], children keep their own
 * widths and margins.
 *
 * @ignore
 */
export class AnnotatorFlowLayout extends Layout {
	public static className: string = "AnnotatorFlowLayout";
	public static classNames: Array<string> = Layout.classNames.concat([AnnotatorFlowLayout.className]);

	// in columns instead of rows
	public vertical: boolean = false;

	// where a row (or column) is full; the container's inner width if not set
	public wrapAt?: number;

	// space between children, and between rows (or columns)
	public gap: number = 0;

	public updateContainer(container: Container): void {
		const vertical = this.vertical;
		const start = vertical ? container.get("paddingTop", 0) : container.get("paddingLeft", 0);
		const end = start + ($type.isNumber(this.wrapAt) ? this.wrapAt : (vertical ? container.innerHeight() : container.innerWidth()));
		let along = start;
		let across = vertical ? container.get("paddingLeft", 0) : container.get("paddingTop", 0);
		let lineSize = 0;

		eachChildren(container, (child) => {
			if (child.get("position") == "relative" && child.isVisible()) {
				const bounds = child.adjustedLocalBounds();
				const marginLeft = child.get("marginLeft", 0);
				const marginTop = child.get("marginTop", 0);
				const width = bounds.right - bounds.left + marginLeft + child.get("marginRight", 0);
				const height = bounds.bottom - bounds.top + marginTop + child.get("marginBottom", 0);
				// the margin before a child sets it apart from the one before: not
				// at the start of a line
				const lead = vertical ? marginTop : marginLeft;
				const size = (vertical ? height : width) - lead;
				if (along > start && along + lead + size > end) {
					along = start;
					across += lineSize + this.gap;
					lineSize = 0;
				}
				const skip = along > start ? lead : 0;
				const x = vertical ? across : along + skip;
				const y = vertical ? along + skip : across;
				child.setPrivate("x", x + (vertical ? marginLeft : 0) - bounds.left);
				child.setPrivate("y", y + (vertical ? 0 : marginTop) - bounds.top);
				along += skip + size + this.gap;
				lineSize = Math.max(lineSize, vertical ? width : height);
			}
		});
	}
}

/**
 * The annotation mode of an [[Annotator]]: its toolbar, and drawing, picking
 * and changing annotations. Loaded when annotation mode first opens.
 *
 * @ignore
 */
export class AnnotatorEditor {
	public annotator: Annotator;

	public surface!: Rectangle;
	public handlesContainer!: Container;
	public toolbar!: Container;
	public grip!: Container;
	public body!: Container;
	public toolsContainer!: Container;
	public styleContainer!: Container;
	public colorPicker!: ColorPicker;
	public outline!: Graphics;

	// the button each tool is on: tools in a group share one
	public toolButtons: { [tool: string]: Button } = {};
	public pinButton!: Button;
	public undoButton!: Button;
	public redoButton!: Button;
	public deleteButton!: Button;
	public clearButton!: Button;
	public okButton!: Button;
	public cancelButton!: Button;
	public layoutButton!: Button;

	public tool: Tool = "select";
	public selected?: IAnnotatorItem;
	public pinTo: "chart" | "screen" = "chart";

	protected _built: boolean = false;
	protected _drag?: IDrag;
	// a line or polyline placed click by click: its last point follows the
	// pointer
	protected _placing?: { item: IAnnotatorItem, before: string, last?: { point: IPoint, time: number } };
	protected _undo: Array<string> = [];
	protected _redo: Array<string> = [];
	protected _toolStyles: { [tool: string]: Partial<IAnnotation> } = {};
	protected _handles: Array<IHandle> = [];
	protected _handleSprites: Array<Circle> = [];
	protected _popup?: Container;
	protected _popupFor?: Sprite;
	protected _colorTarget?: { key: "stroke" | "fill" | "textColor" };
	// what the color picker reads the color from and writes it to
	protected _pickerButton!: ColorPickerButton;
	protected _textEditor?: EditableLabel;
	protected _openDisposers: Array<IDisposer> = [];
	protected _disposers: Array<IDisposer> = [];
	protected _inside: boolean = true;

	// the toolbar: laid out in a column, collapsed to its grip, and where the
	// user put it (kept inside the chart)
	protected _vertical: boolean = false;
	protected _collapsed: boolean = false;
	protected _toolbarSet: boolean = false;
	protected _toolbarPosition?: IPoint;
	protected _toolsLayout!: AnnotatorFlowLayout;
	protected _styleLayout!: AnnotatorFlowLayout;
	protected _gripDrag?: { start: IPoint, position: IPoint };
	protected _gripMoved: boolean = false;
	protected _groups: Array<IToolGroup> = [];
	// the tool each group shows, kept while the toolbar is rebuilt
	protected _groupShown: { [name: string]: Tool } = {};
	protected _pressTimer?: number;
	protected _pressed?: IToolGroup;
	// this click closed a pop-up
	protected _closingClick: boolean = false;
	// no tool or annotation to show the style of
	protected _styleEmpty: boolean = true;

	constructor(annotator: Annotator) {
		this.annotator = annotator;
	}

	protected get _root() {
		return this.annotator.root;
	}

	protected _tooltip?: Tooltip;

	// The root's tooltips are drawn below the annotations' layer: this one is above
	protected _getTooltip(): Tooltip {
		if (!this._tooltip || this._tooltip.isDisposed()) {
			this._tooltip = Tooltip.new(this._root, {
				themeTags: ["system"],
				// over the toolbar, its pop-ups and the color picker
				layer: this.annotator.get("layer", 1000) + 30
			});
		}
		return this._tooltip;
	}

	// A sprite disposes its tooltip with it: the shared one is let go of first
	protected _disposeKeepingTooltip(sprite: Sprite): void {
		const release = (sprite: any) => {
			if (sprite.get("tooltip") === this._tooltip) {
				sprite.setRaw("tooltip", undefined);
			}
			if (sprite.children) {
				sprite.children.each(release);
			}
		};
		release(sprite);
		sprite.dispose();
	}

	protected _translate(text: string): string {
		return this._root.language.translateAny(text);
	}

	protected _build(): void {
		if (this._built) {
			return;
		}
		this._built = true;

		const root = this._root;
		const annotator = this.annotator;
		const container = annotator.container;
		container._defaultThemes.push(AnnotatorEditorTheme.new(root));

		this.surface = container.children.unshift(Rectangle.new(root, {
			themeTags: ["annotator", "surface"],
			width: container.width(),
			height: container.height(),
			visible: false
		}));

		this._disposers.push(root.container.events.on("boundschanged", () => {
			this.surface.setAll({ width: root.container.width(), height: root.container.height() });
			this._layoutToolbar();
		}));

		this.handlesContainer = container.children.push(Container.new(root, {
			themeTagsSelf: ["annotator", "handles"],
			visible: false
		}));

		this.outline = this.handlesContainer.children.push(Graphics.new(root, {
			themeTags: ["annotator", "outline"]
		}));

		this.toolbar = container.children.push(Container.new(root, {
			themeTagsSelf: ["annotator", "toolbar"],
			visible: false,
			background: RoundedRectangle.new(root, {
				themeTags: ["annotator", "toolbar", "background"]
			})
		}));
		this.toolbar.events.on("boundschanged", () => {
			this._placeToolbar();
		});

		// moves the toolbar; a click collapses it
		this.grip = this.toolbar.children.push(Container.new(root, {
			themeTagsSelf: ["annotator", "grip"],
			background: RoundedRectangle.new(root, { themeTags: ["annotator", "grip", "background"] }),
			tooltip: this._getTooltip()
		}));
		this.grip.children.push(Graphics.new(root, {
			themeTags: ["annotator", "grip", "dots"],
			draw: (display) => {
				// two rows of three dots, along the grip
				for (let i = 0; i < 3; i++) {
					for (let j = 0; j < 2; j++) {
						const along = (i - 1) * 5;
						const across = (j - 0.5) * 5;
						display.drawCircle(this._vertical ? along : across, this._vertical ? across : along, 1.2);
					}
				}
			}
		}));
		this.grip.events.on("pointerdown", (event) => {
			const original: any = event.originalEvent;
			if (original && original.button > 0) {
				return;
			}
			this._closePopup();
			this._gripMoved = false;
			this._gripDrag = { start: event.point, position: { x: this.toolbar.x(), y: this.toolbar.y() } };
		});
		this.grip.events.on("click", () => {
			if (!this._gripMoved) {
				this._setCollapsed(!this._collapsed);
			}
			this._gripMoved = false;
		});

		this.body = this.toolbar.children.push(Container.new(root, { themeTagsSelf: ["annotator", "toolbarbody"] }));
		this.body.events.on("boundschanged", () => {
			this._placeToolbar();
		});
		this._toolsLayout = AnnotatorFlowLayout.new(root, {});
		this._styleLayout = AnnotatorFlowLayout.new(root, {});
		this._toolsLayout.gap = 3;
		this._styleLayout.gap = 3;
		this.toolsContainer = this.body.children.push(Container.new(root, { themeTagsSelf: ["annotator", "toolbartools"], layout: this._toolsLayout }));
		this.styleContainer = this.body.children.push(Container.new(root, {
			themeTagsSelf: ["annotator", "toolbarstyle"],
			layout: this._styleLayout,
			background: RoundedRectangle.new(root, { themeTags: ["annotator", "toolbarstyle", "background"] })
		}));

		this._buildTools();


		this.colorPicker = container.children.push(ColorPicker.new(root, { visible: false }));
		// it puts its gradients on the bottom layer, under the annotations: lift them
		{
			const layer = annotator.get("layer", 1000) + 20;
			const picker = this.colorPicker;
			$array.each([picker, picker.colorGradientsContainer, picker.slider.get("background"), picker.opacitySlider.get("background")], (sprite: any) => {
				if (sprite) {
					sprite.set("layer", layer);
				}
			});
			picker.targetCircle.set("layer", layer + 1);
		}
		this._pickerButton = container.children.push(ColorPickerButton.new(root, { forceHidden: true }));
		this.colorPicker.events.on("colorchanged", (event) => {
			const target = this._colorTarget;
			if (target) {
				const patch: any = {};
				patch[target.key] = css(event.color);
				if (target.key == "fill" && event.color && $type.isNumber(event.colorOpacity) && event.colorOpacity < 1) {
					patch.fillOpacity = event.colorOpacity;
				}
				else if (target.key == "fill") {
					patch.fillOpacity = undefined;
				}
				this._applyStyle(patch);
			}
			this._colorTarget = undefined;
		});

		// Drawing, and picking annotations
		this.surface.events.on("pointerdown", (event) => {
			this._pointerDown(event, undefined);
		});

		container.events.on("globalpointermove", (event) => {
			if (this._gripDrag) {
				this._dragToolbar(event.point);
			}
			else {
				this._pointerMove(event);
			}
		});

		container.events.on("globalpointerup", (event) => {
			if (this._gripDrag) {
				this._gripDrag = undefined;
				this._placeTooltips();
			}
			else {
				this._pointerUp(event);
			}
		});
	}

	protected _makeButton(name: string, icon: string | ((display: IGraphics) => void), tooltip?: string): Button {
		const root = this._root;
		const settings: any = {
			themeTags: ["annotator", "fixedwidth", name],
			tooltip: this._getTooltip(),
			// a drawn icon strokes itself: the icon's own stroke would draw over it solid
			icon: Graphics.new(root, $type.isString(icon) ? { themeTags: ["icon"], svgPath: icon } : { themeTags: ["icon"], draw: icon, strokeOpacity: 0 })
		};
		if (tooltip) {
			settings.tooltipText = tooltip;
			settings.ariaLabel = tooltip;
		}
		return Button.new(root, settings);
	}

	protected _buildTools(): void {
		const root = this._root;
		const tools = this.toolsContainer;

		$array.each(tools.children.values.slice(), (child) => {
			this._disposeKeepingTooltip(child);
		});
		tools.children.clear();
		this.toolButtons = {};
		this._groups = [];

		const add = (name: string, groupTools: Array<Tool>) => {
			const shown = this._groupShown[name];
			const group: IToolGroup = {
				name,
				tools: groupTools,
				shown: shown && groupTools.indexOf(shown) !== -1 ? shown : groupTools[0],
				button: tools.children.push(this._makeButton("tool", ANNOTATOR_ICONS[groupTools[0]]))
			};
			this._groups.push(group);
			$array.each(groupTools, (tool) => {
				this.toolButtons[tool] = group.button;
			});
			this._showInGroup(group, group.shown);
			const button = group.button;
			if (groupTools.length > 1) {
				// more in a fly-out: a mark in the corner, as in drawing apps
				button.children.push(Graphics.new(root, {
					themeTags: ["annotator", "flyoutmark"],
					position: "absolute",
					draw: (display) => {
						display.moveTo(-3, -8);
						display.lineTo(-3, -3);
						display.lineTo(-8, -3);
						display.closePath();
					}
				}));
				// press and hold for the fly-out
				button.events.on("pointerdown", () => {
					this._cancelPress();
					this._pressTimer = window.setTimeout(() => {
						this._pressTimer = undefined;
						this._pressed = group;
						this._openFlyout(group);
					}, 400);
				});
			}
			button.events.on("click", (event) => {
				this._cancelPress();
				if (this._pressed === group) {
					this._pressed = undefined;
					return;
				}
				// a click picks the tool shown; on an active group, opens the fly-out
				if (groupTools.length > 1 && groupTools.indexOf(this.tool) !== -1) {
					this._openFlyout(group);
				}
				else {
					this.setTool(group.shown);
					// by keyboard: an annotation is added, to move with the arrow keys
					if (event.simulated) {
						this._createByKey(group.shown);
					}
				}
			});
		};

		add("Select", ["select"]);

		this.pinButton = tools.children.push(this._makeButton("pin", ANNOTATOR_ICONS.pin));
		this.pinButton.events.on("click", () => {
			this._setPinTo(this.pinTo == "chart" ? "screen" : "chart");
		});

		const named: Array<Tool> = [];
		$array.each(this.annotator.get("tools", []), (tool) => {
			if (ANNOTATOR_ICONS[tool]) {
				named.push(tool);
			}
			else {
				warnOnce("unknown tool \"" + tool + "\".");
			}
		});
		const done: { [tool: string]: boolean } = {};
		$array.each(named, (tool) => {
			if (done[tool]) {
				return;
			}
			const group = $array.find(TOOL_GROUPS, (group) => group.tools.indexOf(tool as AnnotationTool) !== -1);
			// the group's tools that are in the toolbar, in the toolbar's order
			const groupTools = group ? named.filter((other) => group.tools.indexOf(other as AnnotationTool) !== -1) : [tool];
			$array.each(groupTools, (other) => {
				done[other] = true;
			});
			add(group ? group.name : tool, groupTools);
		});

		this.undoButton = tools.children.push(this._makeButton("undo", ANNOTATOR_ICONS.undo, this._translate("Undo")));
		this.undoButton.events.on("click", () => {
			this.undo();
		});

		this.redoButton = tools.children.push(this._makeButton("redo", ANNOTATOR_ICONS.redo, this._translate("Redo")));
		this.redoButton.events.on("click", () => {
			this.redo();
		});

		this.deleteButton = tools.children.push(this._makeButton("delete", ANNOTATOR_ICONS.delete, this._translate("Delete")));
		this.deleteButton.events.on("click", () => {
			this.deleteSelected();
		});

		// asks first, in a pop-up: ESC or a click elsewhere cancels
		this.clearButton = tools.children.push(this._makeButton("clear", ANNOTATOR_ICONS.clear, this._translate("Clear all")));
		this.clearButton.events.on("click", () => {
			this._openPopup(this.clearButton, (popup) => {
				const action = (tags: Array<string>, icon: string, text: string, click: () => void) => {
					const button = popup.children.push(Button.new(root, {
						themeTags: ["annotator", "popupaction"].concat(tags),
						icon: Graphics.new(root, { themeTags: ["icon"], svgPath: icon }),
						label: Label.new(root, { text: this._translate(text) }),
						ariaLabel: this._translate(text)
					}));
					button.events.on("click", () => {
						this._closePopup();
						click();
					});
				};
				action(["danger"], ANNOTATOR_ICONS.clear, "Clear all", () => this.clear());
				action([], ANNOTATOR_ICONS.cancel, "Cancel", () => { });
			});
		});

		this.layoutButton = tools.children.push(this._makeButton("layout", ANNOTATOR_ICONS.layoutColumn));
		this.layoutButton.events.on("click", () => {
			this._setVertical(!this._vertical);
		});

		this.okButton = tools.children.push(this._makeButton("ok", ANNOTATOR_ICONS.ok, this._translate("Done")));
		this.okButton.events.on("click", () => {
			this.annotator.close();
		});

		this.cancelButton = tools.children.push(this._makeButton("cancel", ANNOTATOR_ICONS.cancel, this._translate("Cancel")));
		this.cancelButton.events.on("click", () => {
			this.annotator.cancel();
		});

		// after the chart's own keyboard stops; the grip first
		this.grip.set("tabindexOrder", ORDER_TOOLBAR);
		tools.children.each((child) => {
			child.set("tabindexOrder", ORDER_TOOLBAR);
		});
		// Clear all asks in a pop-up
		this.clearButton.set("ariaExpanded", false);

		this._layoutToolbar();
	}

	protected _cancelPress(): void {
		if (this._pressTimer) {
			window.clearTimeout(this._pressTimer);
			this._pressTimer = undefined;
		}
	}

	// The group's button shows `tool`
	protected _showInGroup(group: IToolGroup, tool: Tool): void {
		group.shown = tool;
		this._groupShown[group.name] = tool;
		const button = group.button;
		(button.get("icon") as Graphics).set("svgPath", ANNOTATOR_ICONS[tool]);
		let tip = this._translate(TOOL_NAMES[tool]);
		if (group.tools.length > 1) {
			tip += " (" + this._translate("click again for more") + ")";
		}
		button.setAll({ tooltipText: tip, ariaLabel: this._translate(TOOL_NAMES[tool]) });
	}

	// The group's tools, beside the toolbar
	protected _openFlyout(group: IToolGroup): void {
		const root = this._root;
		this._openPopup(group.button, (popup) => {
			$array.each(group.tools, (tool) => {
				const button = popup.children.push(Button.new(root, {
					themeTags: ["annotator", "flyoutitem"],
					icon: Graphics.new(root, { themeTags: ["icon"], svgPath: ANNOTATOR_ICONS[tool] }),
					label: Label.new(root, { text: this._translate(TOOL_NAMES[tool]) }),
					ariaLabel: this._translate(TOOL_NAMES[tool])
				}));
				this._setPressed(button, tool == this.tool);
				button.events.on("click", (event) => {
					this.setTool(tool);
					if (event.simulated) {
						this._createByKey(tool);
					}
				});
			});
		});
	}

	// Toolbar

	protected _setVertical(vertical: boolean): void {
		this._closePopup();
		this._vertical = vertical;
		this._layoutToolbar();
	}

	protected _setCollapsed(collapsed: boolean): void {
		this._closePopup();
		this._collapsed = collapsed;
		this._updateVisibility();
		this._layoutToolbar();
	}

	// Lays the toolbar out in a column or in rows, no larger than the chart
	protected _layoutToolbar(): void {
		if (!this._built || !this.okButton || this.okButton.isDisposed()) {
			return;
		}
		const root = this._root;
		const vertical = this._vertical;
		const toolbar = this.toolbar;
		const grip = this.grip;
		const margin = 6;
		const gap = 4;

		toolbar.set("layout", vertical ? root.verticalLayout : root.horizontalLayout);
		this.body.set("layout", vertical ? root.horizontalLayout : root.verticalLayout);
		this.styleContainer.setAll(vertical ? { marginTop: 0, marginLeft: gap } : { marginTop: gap, marginLeft: 0 });
		this._spaceGroups();

		const gripSize = 12;
		let wrapAt: number;
		if (vertical) {
			grip.setAll({ height: gripSize, marginBottom: gap, marginRight: 0 });
			wrapAt = root.container.height() - 2 * margin - toolbar.get("paddingTop", 0) - toolbar.get("paddingBottom", 0) - gripSize - gap;
		}
		else {
			grip.setAll({ width: gripSize, marginRight: gap, marginBottom: 0 });
			wrapAt = root.container.width() - 2 * margin - toolbar.get("paddingLeft", 0) - toolbar.get("paddingRight", 0) - gripSize - gap;
		}
		$array.each([this._toolsLayout, this._styleLayout], (layout) => {
			layout.vertical = vertical;
		});
		this._toolsLayout.wrapAt = Math.max(40, wrapAt);
		const style = this.styleContainer;
		const stylePadding = vertical ? style.get("paddingTop", 0) + style.get("paddingBottom", 0) : style.get("paddingLeft", 0) + style.get("paddingRight", 0);
		this._styleLayout.wrapAt = Math.max(40, wrapAt - stylePadding);
		this.toolsContainer._markDirtyLayout();
		this.styleContainer._markDirtyLayout();

		const gripTip = this._collapsed ? this._translate("Drag to move, click to expand") : this._translate("Drag to move, click to collapse");
		grip.setAll({
			tooltipText: gripTip,
			ariaLabel: this._translate("Toolbar: use arrow keys to move it"),
			ariaValueText: this._collapsed ? this._translate("Enter to expand") : this._translate("Enter to collapse")
		});
		const layoutTip = vertical ? this._translate("Lay out in rows") : this._translate("Lay out in a column");
		this.layoutButton.setAll({ tooltipText: layoutTip, ariaLabel: layoutTip });
		const icon = this.layoutButton.get("icon") as Graphics;
		icon.set("svgPath", vertical ? ANNOTATOR_ICONS.layoutRows : ANNOTATOR_ICONS.layoutColumn);
		grip.children.getIndex(0)!.markDirty();

		this._placeTooltips();
	}

	// The grip spans the toolbar, and the toolbar stays inside the chart
	protected _placeToolbar(): void {
		const toolbar = this.toolbar;
		const body = this.body;
		const grip = this.grip;
		if (this._vertical) {
			const width = Math.max(body.width(), 20);
			if (grip.get("width") !== width) {
				grip.set("width", width);
			}
		}
		else {
			const height = Math.max(body.height(), 20);
			if (grip.get("height") !== height) {
				grip.set("height", height);
			}
		}

		const margin = 6;
		const root = this._root;
		const position = this._toolbarPosition || { x: margin, y: margin };
		const x = Math.max(margin, Math.min(position.x, root.container.width() - toolbar.width() - margin));
		const y = Math.max(margin, Math.min(position.y, root.container.height() - toolbar.height() - margin));
		if (toolbar.x() !== x || toolbar.y() !== y) {
			toolbar.setAll({ x, y });
		}
	}

	protected _dragToolbar(point: IPoint): void {
		const drag = this._gripDrag!;
		const dx = point.x - drag.start.x;
		const dy = point.y - drag.start.y;
		if (!this._gripMoved && Math.hypot(dx, dy) < 3) {
			return;
		}
		this._gripMoved = true;
		this._toolbarPosition = { x: drag.position.x + dx, y: drag.position.y + dy };
		this._placeToolbar();
		// where it is, inside the chart
		this._toolbarPosition = { x: this.toolbar.x(), y: this.toolbar.y() };
	}

	// Tooltips show beside the buttons, on the side of the chart with more room
	protected _placeTooltips(): void {
		if (!this._built) {
			return;
		}
		const vertical = this._vertical;
		const root = this._root;
		const toolbar = this.toolbar;
		let settings: any;
		let orientation: "left" | "right" | "up" | "down";
		if (vertical) {
			const right = toolbar.x() + toolbar.width() / 2 > root.container.width() / 2;
			settings = { tooltipX: right ? 0 : p100, tooltipY: p50 };
			orientation = right ? "right" : "left";
		}
		else {
			const below = toolbar.y() + toolbar.height() / 2 > root.container.height() / 2;
			settings = { tooltipX: p50, tooltipY: below ? 0 : p100 };
			orientation = below ? "down" : "up";
		}
		this._getTooltip().set("pointerOrientation", orientation);
		const place = (sprite: Sprite) => {
			sprite.setAll(settings);
		};
		place(this.grip);
		this.toolsContainer.children.each(place);
		this.styleContainer.children.each(place);
	}

	// Groups of buttons are set apart: select and pin; drawing tools; changes
	// and layout; done and cancel. The first one shown in a group is.
	protected _spaceGroups(): void {
		if (!this.okButton) {
			return;
		}
		const vertical = this._vertical;
		const groups: Array<Array<Sprite>> = [
			$array.map(this._groups.slice(1), (group) => group.button),
			[this.undoButton, this.redoButton, this.deleteButton, this.clearButton, this.layoutButton],
			[this.okButton, this.cancelButton]
		];
		$array.each(groups, (group) => {
			let first = true;
			$array.each(group, (button) => {
				const apart = first && !button.get("forceHidden");
				if (apart) {
					first = false;
				}
				const margin = apart ? 8 : 0;
				button.setAll(vertical ? { marginTop: margin, marginLeft: 0 } : { marginTop: 0, marginLeft: margin });
			});
		});
	}

	// Collapsed, the toolbar keeps its grip, Done and Cancel; marker.js style
	// settings can hide some buttons
	protected _buttonsByName(): { [name: string]: Sprite } {
		return {
			pin: this.pinButton, undo: this.undoButton, redo: this.redoButton, delete: this.deleteButton,
			clear: this.clearButton, layout: this.layoutButton, done: this.okButton, cancel: this.cancelButton
		};
	}

	protected _updateVisibility(): void {
		const annotator = this.annotator;
		const style: any = annotator.get("markerStyleSettings", {});
		const collapsed = this._collapsed;
		const shown: Array<string> = annotator.get("buttons", []);
		const buttons = this._buttonsByName();
		this.toolsContainer.children.each((child) => {
			child.set("forceHidden", collapsed && child !== this.okButton && child !== this.cancelButton);
		});
		$object.each(buttons, (name, button) => {
			if (shown.indexOf("" + name) == -1) {
				button.set("forceHidden", true);
			}
		});
		const hidden = (button: Sprite, value: any) => {
			if (value === false) {
				button.set("forceHidden", true);
			}
		};
		hidden(this.undoButton, style.undoButtonVisible);
		hidden(this.redoButton, style.redoButtonVisible);
		hidden(this.clearButton, style.clearButtonVisible);
		this._spaceGroups();
		this.toolsContainer.set("forceHidden", style.hideToolbar === true && !collapsed);
		this.styleContainer.set("forceHidden", collapsed || this._styleEmpty || style.hideToolbox === true);
	}

	/**
	 * Shows the toolbar and starts annotation mode.
	 */
	public open(): void {
		this._build();
		const annotator = this.annotator;
		const root = this._root;

		this._buildTools();
		this._applyStyleSettings();

		// focus comes back here on close
		this._returnFocus = document.activeElement as HTMLElement | null;
		this.pinTo = annotator.get("pinTo", "chart");
		if (!this._toolbarSet) {
			this._toolbarSet = true;
			const layout = annotator.get("toolbarLayout", "auto");
			this._vertical = layout == "auto" ? root.container.height() > root.container.width() : layout == "vertical";
			this._layoutToolbar();
		}
		this._undo = [];
		this._redo = [];
		this._toolStyles = {};
		this._inside = true;

		annotator.container.set("forceInactive", false);
		this._hideChartControls();
		this.surface.setAll({ width: root.container.width(), height: root.container.height() });
		this.surface.show(0);
		this.toolbar.show(0);
		this.handlesContainer.show(0);

		this._attachItems();
		this.setTool("select");
		this._updateButtons();

		if ($utils.supports("keyboardevents")) {
			this._openDisposers.push($utils.addEventListener(document, "keydown", (event: KeyboardEvent) => {
				this._keyDown(event);
			}));
			// arrow keys on a focused annotation move it, before the chart's own
			// handling (which would drag it a pointer's way)
			this._openDisposers.push($utils.addEventListener(document, "keydown", (event: KeyboardEvent) => {
				this._annotationKeyDown(event);
			}, true));
			this._openDisposers.push($utils.addEventListener(document, "keyup", (event: KeyboardEvent) => {
				this._annotationKeyUp(event);
			}, true));
		}

		// keyboard focus goes to the toolbar
		if ((this._keyboardFocusIn() || this._keyboardOnPage()) && this._groups.length) {
			this._root._focusSprite(this._groups[0].button);
		}

		this._openDisposers.push($utils.addEventListener(root.dom, "contextmenu", (event: MouseEvent) => {
			if (this._placing) {
				event.preventDefault();
				this._finishPlacing(false);
			}
		}));

		this._openDisposers.push($utils.addEventListener(document, "pointerdown", (event: PointerEvent) => {
			this._inside = root.dom.contains(event.target as Node);
			this._closingClick = false;
			// a click outside a pop-up closes it, and does nothing else; its own
			// button toggles it
			const popup = this._popup;
			if (popup) {
				const point = root.documentPointToRoot({ x: event.clientX, y: event.clientY });
				const within = (sprite: Sprite | undefined) => {
					const bounds = sprite && sprite.globalBounds();
					return bounds && point.x >= bounds.left && point.x <= bounds.right && point.y >= bounds.top && point.y <= bounds.bottom;
				};
				if (!this._inside || (!within(popup) && !within(this._popupFor))) {
					this._closePopup();
					this._closingClick = true;
				}
			}
		}, true));
	}

	/**
	 * Hides the toolbar and ends annotation mode.
	 */
	public close(): void {
		if (!this._built) {
			return;
		}
		this._finishText();
		this._finishPlacing(false);
		this._closePopup();
		this.colorPicker.cancel();
		this._drag = undefined;
		this._gripDrag = undefined;
		this.select(undefined);
		this._finishKeyMove();
		const focusInside = this._keyboardFocusIn();
		this.annotator.container.set("forceInactive", true);
		this._restoreChartControls();
		this.surface.hide(0);
		this.toolbar.hide(0);
		this.handlesContainer.hide(0);

		// focus goes back where it was before (such as the export menu's button)
		const back = this._returnFocus;
		this._returnFocus = undefined;
		if (focusInside && back && back !== document.body && document.contains(back) && back.focus) {
			back.focus();
		}

		$array.each(this._openDisposers, (disposer) => {
			disposer.dispose();
		});
		this._openDisposers = [];
	}

	public dispose(): void {
		this.close();
		if (this._tooltip) {
			this._tooltip.dispose();
		}
		$array.each(this._disposers, (disposer) => {
			disposer.dispose();
		});
		this._disposers = [];
	}

	// The export menu and XY cursors are out of the way while editing
	protected _hiddenMenus: Array<HTMLElement> = [];
	protected _hiddenCursors: Array<Sprite> = [];

	protected _hideChartControls(): void {
		const root = this._root;
		const inner: HTMLElement | undefined = (root as any)._inner;
		if (inner) {
			$array.each(inner.querySelectorAll(".am5exporting-menu"), (element: any) => {
				if (element.style.display != "none") {
					element.style.display = "none";
					this._hiddenMenus.push(element);
				}
			});
		}
		$array.each(findTargets(this.annotator._getScope()), (target: any) => {
			const cursor = target.isType("XYChart") ? target.get("cursor") : undefined;
			if (cursor && cursor.getPrivate("visible")) {
				// the cursor follows the pointer only while this is on
				cursor.setPrivate("visible", false);
				this._hiddenCursors.push(cursor);
				target.series.each((series: any) => {
					const tooltip = series.get("tooltip");
					if (tooltip) {
						tooltip.hide(0);
					}
				});
			}
		});
	}

	protected _restoreChartControls(): void {
		$array.each(this._hiddenMenus, (element) => {
			element.style.display = "";
		});
		this._hiddenMenus = [];
		$array.each(this._hiddenCursors, (cursor) => {
			if (!cursor.isDisposed()) {
				cursor.setPrivate("visible", true);
			}
		});
		this._hiddenCursors = [];
	}

	// marker.js style settings that are still meaningful
	protected _applyStyleSettings(): void {
		const style: any = this.annotator.get("markerStyleSettings", {});
		const color = (value: any) => {
			const parsed = parseColor(value);
			return parsed ? parsed.color : undefined;
		};

		const bg = this.toolbar.get("background");
		if (bg && style.toolbarBackgroundColor) {
			bg.set("fill", color(style.toolbarBackgroundColor));
		}

		const buttons: Array<Button> = [];
		this.toolsContainer.children.each((child: any) => buttons.push(child));
		$array.each(buttons, (button) => {
			const icon = button.get("icon");
			const background = button.get("background");
			if (icon && style.toolbarColor) {
				icon.set("stroke", color(style.toolbarColor));
			}
			if (background && style.toolbarBackgroundColor) {
				background.set("fill", color(style.toolbarBackgroundColor));
			}
			if (background && style.toolbarBackgroundHoverColor) {
				background.states.create("hover", { fill: color(style.toolbarBackgroundHoverColor), fillOpacity: 1 });
			}
		});

		if (style.toolboxAccentColor) {
			$array.each(buttons, (button) => {
				const background = button.get("background");
				if (background) {
					background.states.create("active", { fill: color(style.toolboxAccentColor), fillOpacity: 0.3 });
				}
			});
		}

		this._updateVisibility();
	}

	protected _attachItems(): void {
		$array.each(this.annotator._items, (item) => {
			this._attachItem(item);
		});
	}

	public _attachItem(item: IAnnotatorItem): void {
		const element: any = item.element;
		if (element._editorAttached) {
			return;
		}
		element._editorAttached = true;
		element.setAll({ interactive: true, cursorOverStyle: "move" });
		$array.each([element.graphics, element.hit, element.caps], (sprite: Sprite) => {
			sprite.set("interactive", true);
		});
		element.events.on("pointerdown", (event: ISpritePointerEvent) => {
			if (this.annotator.isOpen()) {
				this._pointerDown(event, item);
			}
		});
		element.events.on("dblclick", () => {
			if (this.annotator.isOpen()) {
				this._editText(item);
			}
		});
		// focused by keyboard: selected, as a click would
		element.events.on("focus", () => {
			if (this.annotator.isOpen() && this.selected !== item && !this._drag && !this._placing) {
				if (this.tool != "select") {
					this.setTool(toolOf(item.annotation), true);
				}
				this.select(item);
			}
		});
	}

	/**
	 * Picks the tool used for the next annotation.
	 */
	public setTool(tool: Tool, keepSelection?: boolean): void {
		this._finishText();
		this._finishPlacing(false);
		this._closePopup();
		this.tool = tool;
		if (tool != "select" && !keepSelection) {
			this.select(undefined);
		}
		$array.each(this._groups, (group) => {
			const inGroup = group.tools.indexOf(tool) !== -1;
			if (inGroup) {
				this._showInGroup(group, tool);
			}
			this._setPressed(group.button, inGroup);
		});
		this.surface.set("cursorOverStyle", tool == "select" ? "default" : "crosshair");
		this._updateStyleBar();
	}

	/**
	 * Selects an annotation, showing its grips.
	 */
	public select(item: IAnnotatorItem | undefined): void {
		if (this.selected !== item) {
			this._finishText();
		}
		this.selected = item;
		this._updateHandles();
		this._updateButtons();
		this._updateStyleBar();
	}

	protected _setPinTo(pinTo: "chart" | "screen"): void {
		this.pinTo = pinTo;
		const item = this.selected;
		if (item) {
			const before = this._snapshot();
			const globals = item.element.points.slice();
			if (globals.length) {
				const annotation = item.annotation;
				let pin = undefined;
				if (pinTo == "chart") {
					const line = this._isLine(annotation.shape);
					pin = pickPin(findTargets(this.annotator._getScope()), line ? globals[0] : this._centerOf(globals), line);
				}
				annotation.pin = pin;
				if (!pin) {
					delete annotation.pin;
				}
				item.resolver = pin ? this.annotator._resolve(pin) : undefined;
				if (pin && !item.resolver) {
					delete annotation.pin;
				}
				annotation.points = $array.map(globals, (point) => this.annotator._toPoint(item, point));
				this._pinEnds(item);
				this._rerender(item);
				this._pushUndo(before);
				this._changed();
			}
		}
		this._updateButtons();
	}

	protected _updateButtons(): void {
		if (!this._built) {
			return;
		}
		const pinned = this.selected ? !!this.selected.annotation.pin : this.pinTo == "chart";
		this._setPressed(this.pinButton, pinned);
		const tooltip = pinned ? this._translate("Pinned to the chart") : this._translate("Pinned to the screen");
		this.pinButton.setAll({ tooltipText: tooltip, ariaLabel: tooltip });
		this._setDisabled(this.undoButton, !this._undo.length);
		this._setDisabled(this.redoButton, !this._redo.length);
		this._setDisabled(this.deleteButton, !this.selected);
		this._setDisabled(this.clearButton, !this.annotator._items.length);
	}

	// Style

	protected _currentStyle(): IAnnotation {
		if (this.selected) {
			return this.selected.annotation;
		}
		return this._newAnnotation(this.tool == "select" ? "rectangle" : this.tool);
	}

	protected _updateStyleBar(): void {
		if (!this._built) {
			return;
		}
		const container = this.styleContainer;
		// a style button with focus is made again: the new one gets it
		const focused: Sprite | undefined = (this._root as any)._focusedSprite;
		const hadFocus = focused ? this._controlOf(focused) : undefined;
		$array.each(container.children.values.slice(), (child) => {
			this._disposeKeepingTooltip(child);
		});
		container.children.clear();
		this._controlButtons = {};

		const tool = this.selected ? toolOf(this.selected.annotation) : (this.tool == "select" ? undefined : this.tool);
		this._styleEmpty = !tool;
		this._updateVisibility();
		if (!tool) {
			// a style button had focus: it goes to the tools, not the page
			if (hadFocus && this._groups.length) {
				this._refocus(this._groups[0].button);
			}
			return;
		}

		const style = this._currentStyle();
		$array.each(controlsFor(tool), (control) => {
			const count = container.children.length;
			this._makeControl(control, style);
			const button = container.children.getIndex(count);
			if (button) {
				this._controlButtons[control] = button;
				button.set("tabindexOrder", ORDER_STYLE);
				// all but blur open a pop-up
				if (control != "blur") {
					button.set("ariaExpanded", false);
				}
			}
		});
		this._placeTooltips();
		// the new button, or the first tool if there's none
		const refocus = hadFocus ? this._controlButtons[hadFocus] || (this._groups.length ? this._groups[0].button : undefined) : undefined;
		if (refocus) {
			this._refocus(refocus, hadFocus);
		}
	}

	protected _makeControl(control: StyleControl, style: IAnnotation): void {
		const root = this._root;
		const container = this.styleContainer;
		const annotator = this.annotator;

		if (control == "stroke" || control == "fill" || control == "textColor") {
			const glyphs = { stroke: ANNOTATOR_ICONS.strokecolor, fill: ANNOTATOR_ICONS.fillcolor, textColor: ANNOTATOR_ICONS.textcolor };
			const tooltips = { stroke: "Line color", fill: "Fill color", textColor: "Text color" };
			const value = parseColor(style[control]);
			const ic = root.interfaceColors;
			// the color behind a glyph of what it is for
			const icon = Container.new(root, {
				themeTags: ["annotator", "colorswatch"],
				background: RoundedRectangle.new(root, {
					themeTags: ["annotator", "colorswatch", "background"],
					fill: value ? value.color : undefined,
					fillOpacity: value ? 1 : 0
				})
			});
			if (!value) {
				icon.children.push(Graphics.new(root, { themeTags: ["annotator", "nocolor"], svgPath: "M 0 20 L 20 0" }));
			}
			icon.children.push(Graphics.new(root, {
				themeTags: ["annotator", "colorglyph"],
				svgPath: glyphs[control],
				stroke: value ? Color.alternative(value.color, ic.get("alternativeText"), ic.get("text")) : ic.get("secondaryButtonText")
			}));
			const button = container.children.push(Button.new(root, {
				themeTags: ["annotator", "fixedwidth", "color"],
				tooltip: this._getTooltip(),
				tooltipText: this._translate(tooltips[control]),
				ariaLabel: this._translate(tooltips[control])
			}));
			this._fillButton(button, icon);
			button.events.on("click", () => {
				this._openPopup(button, (popup) => {
					const pick = (color: Color | undefined) => {
						const patch: any = {};
						patch[control] = css(color);
						if (control == "fill") {
							// an icon keeps its light fill
							patch.fillOpacity = style.shape == "icon" && color ? ICON_FILL_OPACITY : undefined;
						}
						this._applyStyle(patch);
						this._closePopup();
					};

					if (control == "fill") {
						const none = popup.children.push(Button.new(root, {
							themeTags: ["annotator", "popupwide"],
							label: Label.new(root, { text: this._translate("No color") }),
							ariaLabel: this._translate("No color")
						}));
						this._setPressed(none, !value);
						none.events.on("click", () => pick(undefined));
					}

					const grid = AnnotatorFlowLayout.new(root, {});
					grid.gap = 3;
					grid.wrapAt = SWATCHES_WIDTH;
					const swatches = popup.children.push(Container.new(root, {
						themeTagsSelf: ["annotator", "popup", "swatches"],
						layout: grid
					}));
					const current = value ? value.color.hex : undefined;
					$array.each(annotator.get("colors", []) as Array<Color>, (color) => {
						const item = swatches.children.push(Container.new(root, {
							themeTags: ["annotator", "swatchitem"],
							background: RoundedRectangle.new(root, { themeTags: ["annotator", "swatch"], fill: color }),
							ariaLabel: color.toCSSHex(),
							tooltip: this._getTooltip(),
							tooltipText: color.toCSSHex()
						}));
						this._setPressed(item, current === color.hex);
						item.events.on("click", () => pick(color));
					});

					const more = popup.children.push(Button.new(root, {
						themeTags: ["annotator", "popupwide"],
						label: Label.new(root, { text: this._translate("More colors") }),
						ariaLabel: this._translate("More colors")
					}));
					more.events.on("click", () => {
						this._closePopup();
						this._colorTarget = { key: control };
						const picker = this._pickerButton;
						picker.setAll({
							color: value ? value.color : undefined,
							colorOpacity: control == "fill" && $type.isNumber(style.fillOpacity) ? style.fillOpacity : 1,
							disableOpacity: control != "fill"
						});
						this.colorPicker._setCAll({ colorButton: picker });
						this.annotator.container.children.moveValue(this.colorPicker);
					});
				});
			});
		}
		else if (control == "strokeWidth") {
			const width = $type.isNumber(style.strokeWidth) ? style.strokeWidth : annotator.get("strokeWidth", 3);
			const button = container.children.push(this._makeButton("strokewidth", this._lineIcon(width, []), this._translate("Line width")));
			button.events.on("click", () => {
				this._openChoices(button, annotator.get("strokeWidths", []), width, (value) => this._lineIcon(value, [], 40), (value) => {
					this._applyStyle({ strokeWidth: value });
				}, (value) => value + "px");
			});
		}
		else if (control == "dash") {
			const dash = style.strokeDasharray || [];
			const button = container.children.push(this._makeButton("dash", this._lineIcon(2, dash), this._translate("Line style")));
			button.events.on("click", () => {
				const options = annotator.get("strokeDasharrays", []);
				const current = $array.find(options, (option) => option.join(",") == dash.join(","));
				this._openChoices(button, options, current, (value) => this._lineIcon(2, value, 40), (value) => {
					this._applyStyle({ strokeDasharray: value.length ? value : undefined });
				}, (value, index) => {
					const name = DASH_NAMES[value.join(",")];
					return name ? this._translate(name) : this._translate("Line style") + " " + (index + 1);
				});
			});
		}
		else if (control == "opacity") {
			const opacity = $type.isNumber(style.opacity) ? style.opacity : 1;
			const tip = this._translate("Opacity") + ": " + Math.round(opacity * 100) + "%";
			const button = container.children.push(Button.new(root, {
				themeTags: ["annotator", "fixedwidth", "opacity"],
				tooltip: this._getTooltip(),
				tooltipText: tip,
				ariaLabel: tip
			}));
			this._fillButton(button, this._opacitySwatch(style, opacity));
			button.events.on("click", () => {
				this._openChoices(button, annotator.get("opacitySteps", []), opacity, (value) => Math.round(value * 100) + "%", (value) => {
					this._applyStyle({ opacity: value < 1 ? value : undefined });
				});
			});
		}
		else if (control == "blur") {
			const blur = $type.isNumber(style.blur) ? style.blur : 0;
			const button = container.children.push(this._makeButton("blur", ANNOTATOR_ICONS.blur, this._translate("Blur") + ": " + (blur > 0 ? Math.round(blur * 100) + "%" : this._translate("Off"))));
			button.set("active", blur > 0);
			button.events.on("click", () => {
				this._openChoices(button, BLUR_STEPS, blur, (value) => value > 0 ? Math.round(value * 100) + "%" : this._translate("Off"), (value) => {
					this._applyStyle({ blur: value > 0 ? value : undefined });
				});
			});
		}
		else if (control == "icon") {
			const icons = this._icons();
			const current = style.icon || icons[0].svgPath;
			const button = container.children.push(this._makeButton("iconpicker", current, this._translate("Icon")));
			this._styleIcon(button.get("icon") as Graphics, this._iconOf(current));
			button.events.on("click", () => {
				this._openPopup(button, (popup) => {
					const grid = AnnotatorFlowLayout.new(root, {});
					grid.gap = 3;
					grid.wrapAt = ICONS_WIDTH;
					const list = popup.children.push(Container.new(root, { themeTagsSelf: ["annotator", "popup", "icons"], layout: grid }));
					$array.each(icons, (icon) => {
						const item = list.children.push(this._makeButton("iconitem", icon.svgPath));
						item.set("ariaLabel", this._translate("Icon"));
						this._styleIcon(item.get("icon") as Graphics, icon);
						this._setPressed(item, icon.svgPath == current);
						item.events.on("click", () => {
							// an outline icon has no fill; a filled one is filled with its line color
							const patch: Partial<IAnnotation> = { icon: icon.svgPath };
							if (icon.fillDisabled) {
								patch.fill = undefined;
							}
							else if (!style.fill) {
								patch.fill = style.stroke || css(annotator.get("stroke"));
								patch.fillOpacity = ICON_FILL_OPACITY;
							}
							this._applyStyle(patch);
							this._closePopup();
						});
					});
				});
			});
		}
		else if (control == "caps") {
			const options: Array<[AnnotationCap, AnnotationCap]> = [["none", "none"], ["none", "arrow"], ["arrow", "none"], ["arrow", "arrow"], ["tick", "tick"]];
			const current = $array.find(options, (option) => option[0] == (style.startCap || "none") && option[1] == (style.endCap || "none"));
			const button = container.children.push(this._makeButton("caps", this._capsIcon(current || options[0]), this._translate("Line ends")));
			button.events.on("click", () => {
				this._openChoices(button, options, current, (value) => this._capsIcon(value), (value) => {
					this._applyStyle({ startCap: value[0] == "none" ? undefined : value[0], endCap: value[1] == "none" ? undefined : value[1] });
				}, (_value, index) => this._translate(CAP_NAMES[index]));
			});
		}
		else if (control == "font") {
			// no family: the chart's
			const family = style.fontFamily || annotator.get("fontFamily");
			const tip = this._translate("Font") + ": " + (family ? this._fontName(family) : this._translate("Default"));
			const button = container.children.push(Button.new(root, {
				themeTags: ["annotator", "fixedwidth", "font"],
				tooltip: this._getTooltip(),
				tooltipText: tip,
				ariaLabel: tip,
				label: Label.new(root, { text: "Aa", fontFamily: family || this._chartFont() })
			}));
			button.events.on("click", () => {
				const options = annotator.get("fontFamilies", []).slice();
				if (!annotator.get("fontFamily")) {
					options.unshift("");
				}
				const look = (value: string) => value ? { text: this._fontName(value), fontFamily: value } : { text: this._translate("Default"), fontFamily: this._chartFont() };
				this._openChoices(button, options, family || "", look, (value) => {
					this._applyStyle({ fontFamily: value || undefined });
				});
			});
		}
		else if (control == "fontSize") {
			const size = $type.isNumber(style.fontSize) ? style.fontSize : annotator.get("fontSize", 16);
			const tip = this._translate("Font size") + ": " + Math.round(size) + "px";
			const button = container.children.push(Button.new(root, {
				themeTags: ["annotator", "fixedwidth", "fontsize"],
				tooltip: this._getTooltip(),
				tooltipText: tip,
				ariaLabel: tip,
				label: Label.new(root, { text: "" + Math.round(size) })
			}));
			button.events.on("click", () => {
				this._openChoices(button, annotator.get("fontSizes", []), size, (value) => value + "px", (value) => {
					this._applyStyle({ fontSize: value });
				});
			});
		}
	}

	// The annotation's color, as opaque as it is, over checkers; the opacity
	// glyph on it
	// A color swatch fills its button, in the button's shape: its corners are
	// the button's, whatever the theme makes them
	protected _fillButton(button: Button, swatch: Container): void {
		const width = button.get("width");
		const height = button.get("height");
		// half a pixel wider all round: the outline is not cut
		const mask = RoundedRectangle.new(this._root, {
			x: -0.5,
			y: -0.5,
			width: ($type.isNumber(width) ? width : 28) + 1,
			height: ($type.isNumber(height) ? height : 28) + 1
		});
		const shapes: Array<any> = [swatch.get("background"), mask];
		swatch.children.each((child) => {
			if (child.isType("RoundedRectangle")) {
				shapes.push(child);
			}
		});
		$array.each(shapes, (shape) => {
			if (shape) {
				$array.each(["cornerRadiusTL", "cornerRadiusTR", "cornerRadiusBL", "cornerRadiusBR"], (key: any) => {
					shape.adapters.add(key, (value: any) => {
						const background: any = button.get("background");
						const own = background ? background.get(key) : undefined;
						return own !== undefined ? own : value;
					});
				});
			}
		});
		swatch.set("mask", mask);
		button.children.push(swatch);
	}

	protected _opacitySwatch(style: IAnnotation, opacity: number): Container {
		const root = this._root;
		const ic = root.interfaceColors;
		const tool = style.tool || style.shape;
		const keys: Array<"fill" | "stroke" | "textColor"> = tool == "highlight" || tool == "cover" ? ["fill"] : tool == "text" ? ["textColor"] : ["stroke", "fill", "textColor"];
		let value: { color: Color, alpha: number } | undefined;
		for (let i = 0; i < keys.length && !value; i++) {
			value = parseColor(style[keys[i]]);
		}
		const color = value ? value.color : this.annotator.get("stroke", ic.get("text")!);
		const swatch = Container.new(root, {
			themeTags: ["annotator", "colorswatch"],
			background: RoundedRectangle.new(root, {
				themeTags: ["annotator", "colorswatch", "background"],
				fill: ic.get("background"),
				fillOpacity: 1
			})
		});
		// 4px squares, light in the corners; cut to the button's shape
		swatch.children.push(Graphics.new(root, {
			themeTags: ["annotator", "checkers"],
			draw: (display, target) => {
				const parent = target.parent;
				const w = parent ? parent.width() : 28;
				const h = parent ? parent.height() : 28;
				display.beginFill(ic.get("alternativeBackground"), 0.25);
				for (let i = 0; i * 4 < w; i++) {
					for (let j = 0; j * 4 < h; j++) {
						if ((i + j) % 2) {
							display.drawRect(i * 4, j * 4, Math.min(4, w - i * 4), Math.min(4, h - j * 4));
						}
					}
				}
				display.endFill();
			}
		}));
		swatch.children.push(RoundedRectangle.new(root, {
			themeTags: ["annotator", "colorswatch", "background"],
			width: p100,
			height: p100,
			fill: color,
			fillOpacity: opacity * (value ? value.alpha : 1),
			strokeOpacity: 0
		}));
		swatch.children.push(Graphics.new(root, {
			themeTags: ["annotator", "colorglyph"],
			svgPath: ANNOTATOR_ICONS.opacity,
			stroke: opacity >= 0.5 ? Color.alternative(color, ic.get("alternativeText"), ic.get("text")) : ic.get("secondaryButtonText")
		}));
		return swatch;
	}

	protected _chartFontCache?: string;

	// The font of the chart's labels: of annotations with no font family
	protected _chartFont(): string | undefined {
		const root = this._root;
		if (root.settings.fontFamily) {
			return root.settings.fontFamily;
		}
		if (this._chartFontCache === undefined) {
			const label = this.annotator.container.children.push(Label.new(root, { forceHidden: true, themeTags: ["annotation", "text"] }));
			this._chartFontCache = label.get("fontFamily") || "";
			label.dispose();
		}
		return this._chartFontCache || undefined;
	}

	// The icon tool's icons
	protected _icons(): Array<IAnnotatorIcon> {
		const icons = this.annotator.get("icons");
		return icons && icons.length ? icons : ANNOTATOR_DEFAULT_ICONS;
	}

	protected _iconOf(path: string | undefined): IAnnotatorIcon | undefined {
		return $array.find(this._icons(), (icon) => icon.svgPath == path);
	}

	// An icon's 50 by 50 path in a button
	protected _styleIcon(graphics: Graphics, icon: IAnnotatorIcon | undefined): void {
		graphics.setAll({
			scale: 0.36,
			strokeWidth: 4,
			fill: this._root.interfaceColors.get("secondaryButtonText"),
			fillOpacity: icon && icon.fillDisabled ? 0 : ICON_FILL_OPACITY,
			// filled, it would take the pointer from the button
			forceInactive: true
		});
	}

	// "Times, \"Times New Roman\", serif" is shown as "Times"
	protected _fontName(family: string | undefined): string {
		const name = (family || "").split(",")[0].replace(/["']/g, "").trim();
		return name ? name.charAt(0).toUpperCase() + name.substr(1) : "Aa";
	}

	// A line `length` long; dashes drawn larger, so that their patterns can be
	// told apart at this size
	protected _lineIcon(width: number, dash: Array<number>, length: number = 22) {
		const scale = length > 22 ? 2 : 1.5;
		return (display: IGraphics) => {
			display.lineStyle(Math.min(width, 8), this._root.interfaceColors.get("secondaryButtonText"), 1, "round", "butt");
			display.setLineDash(dash.length ? $array.map(dash, (value) => value * scale) : undefined);
			display.moveTo(0, 0);
			display.lineTo(length, 0);
			display.endStroke();
			display.setLineDash(undefined);
		};
	}

	protected _capsIcon(caps: [AnnotationCap, AnnotationCap]) {
		return (display: IGraphics) => {
			const color = this._root.interfaceColors.get("secondaryButtonText");
			display.lineStyle(1.5, color, 1, "round", "round");
			display.moveTo(0, 0);
			display.lineTo(22, 0);
			const cap = (cap: AnnotationCap, x: number, dir: number) => {
				if (cap == "arrow") {
					display.moveTo(x - dir * 6, -4);
					display.lineTo(x, 0);
					display.lineTo(x - dir * 6, 4);
				}
				else if (cap == "tick") {
					display.moveTo(x, -5);
					display.lineTo(x, 5);
				}
			};
			cap(caps[0], 0, -1);
			cap(caps[1], 22, 1);
			display.endStroke();
		};
	}

	protected _openChoices<T>(anchor: Sprite, options: Array<T>, current: T | undefined, look: (value: T) => string | ((display: IGraphics) => void) | { text: string, fontFamily?: string }, choose: (value: T) => void, name?: (value: T, index: number) => string): void {
		const root = this._root;
		this._openPopup(anchor, (popup) => {
			$array.each(options, (option, index) => {
				const shown = look(option);
				let button: Button;
				if ($type.isString(shown)) {
					button = Button.new(root, { themeTags: ["annotator", "choice"], label: Label.new(root, { text: shown }) });
				}
				else if ($type.isObject(shown)) {
					button = Button.new(root, { themeTags: ["annotator", "fontchoice"], label: Label.new(root, { text: (shown as any).text, fontFamily: (shown as any).fontFamily }) });
				}
				else {
					button = Button.new(root, { themeTags: ["annotator"], icon: Graphics.new(root, { themeTags: ["icon"], draw: shown as any, strokeOpacity: 0 }) });
				}
				popup.children.push(button);
				// what screen readers say: the text shown, or a name of its own
				button.set("ariaLabel", name ? name(option, index) : $type.isString(shown) ? shown : $type.isObject(shown) ? (shown as any).text : "");
				this._setPressed(button, JSON.stringify(option) == JSON.stringify(current));
				button.events.on("click", () => {
					choose(option);
					this._closePopup();
				});
			});
		});
	}

	protected _openPopup(anchor: Sprite, build: (popup: Container) => void): void {
		const wasFor = this._popupFor;
		this._closePopup();
		if (wasFor === anchor) {
			return;
		}
		const root = this._root;
		const layout = AnnotatorFlowLayout.new(root, {});
		layout.vertical = true;
		layout.gap = 3;
		layout.wrapAt = 100000;
		const popup = this.annotator.container.children.push(Container.new(root, {
			themeTagsSelf: ["annotator", "popup"],
			layout,
			// over the toolbar's tooltips
			layer: this.annotator.get("layer", 1000) + 15,
			background: RoundedRectangle.new(root, { themeTags: ["annotator", "popup", "background"] })
		}));
		build(popup);
		anchor.set("ariaExpanded", true);
		// a choice made rebuilds the style buttons: focus goes to the new one
		this._popupControl = this._controlOf(anchor);
		// keyboard order: right after its button
		const order = anchor.get("tabindexOrder", 0) + 0.5;
		const focusables: Array<Sprite> = [];
		const walk = (container: Container) => {
			container.children.each((child: any) => {
				if (child.get("focusable")) {
					child.set("tabindexOrder", order);
					focusables.push(child);
				}
				else if (child.children) {
					walk(child);
				}
			});
		};
		walk(popup);
		// focus goes in: to the choice in use, or the first; ESC brings it back
		const first = $array.find(focusables, (sprite) => !!sprite.getPrivate("ariaPressed")) || focusables[0];
		if (first && this._keyboardFocusIn()) {
			this._root._focusSprite(first);
		}
		// next to its button: beside a column, below a row; on the other side if
		// there's no room
		const place = () => {
			const bounds = anchor.globalBounds();
			const width = popup.width();
			const height = popup.height();
			const maxX = root.container.width() - width - 4;
			const maxY = root.container.height() - height - 4;
			let x: number;
			let y: number;
			if (this._vertical) {
				x = bounds.right + 4;
				if (x > maxX) {
					x = bounds.left - width - 4;
				}
				y = bounds.top;
			}
			else {
				y = bounds.bottom + 4;
				if (y > maxY) {
					y = bounds.top - height - 4;
				}
				x = bounds.left;
			}
			popup.setAll({ x: Math.max(4, Math.min(x, maxX)), y: Math.max(4, Math.min(y, maxY)) });
		};
		place();
		popup.events.on("boundschanged", place);
		if (this._tooltip) {
			this._tooltip.hide(0);
		}
		this._popup = popup;
		this._popupFor = anchor;
	}

	protected _closePopup(): void {
		const popup = this._popup;
		if (popup) {
			const anchor = this._popupFor;
			// focus in it goes back to its button
			const focused: Sprite | undefined = (this._root as any)._focusedSprite;
			let inside = false;
			let parent: Sprite | undefined = focused;
			while (parent) {
				if (parent === popup) {
					inside = true;
					break;
				}
				parent = parent.parent;
			}
			const control = this._popupControl;
			this._disposeKeepingTooltip(popup);
			this._popup = undefined;
			this._popupFor = undefined;
			this._popupControl = undefined;
			if (anchor && !anchor.isDisposed()) {
				anchor.set("ariaExpanded", this._isToolButton(anchor) ? undefined : false);
			}
			if (inside && anchor) {
				this._refocus(anchor, control);
			}
		}
	}

	// A tool's button: pressed when its tool is in use, rather than expanded
	protected _isToolButton(sprite: Sprite): boolean {
		return !!$array.find(this._groups, (group) => group.button === sprite);
	}

	// Pressed (on) or not, for screen readers too
	protected _setPressed(button: Sprite, on: boolean): void {
		button.set("active", on);
		button.setPrivate("ariaPressed", on);
	}

	// Disabled, for screen readers too: no TAB stop, unless it has focus
	protected _setDisabled(button: Sprite, disabled: boolean): void {
		button.set("disabled", disabled);
		button.setPrivate("focusDisabled", disabled);
	}

	// Is keyboard focus in the chart (or nowhere): focus is moved only then
	protected _keyboardFocusIn(): boolean {
		const active = document.activeElement;
		return !active || active === document.body || this._root.dom.contains(active);
	}

	// a button or link outside the chart (one that opens annotation mode) has
	// keyboard focus; a field being typed in keeps it
	protected _keyboardOnPage(): boolean {
		const active = document.activeElement as HTMLElement | null;
		if (!active || active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) {
			return false;
		}
		try {
			return active.matches(":focus-visible");
		}
		catch (e) {
			return false;
		}
	}

	/**
	 * Focus moves to `sprite`, or, if that is made again in the meantime (a
	 * style button after a style change), to what took its place.
	 */
	protected _refocus(sprite: Sprite, control?: string): void {
		control = control || this._controlOf(sprite);
		this._root.events.once("frameended", () => {
			let target: Sprite | undefined = sprite;
			if (sprite.isDisposed() && control) {
				target = this._controlButtons[control];
			}
			// gone, and nothing in its place: the first tool
			if ((!target || target.isDisposed()) && this._groups.length) {
				target = this._groups[0].button;
			}
			// not away from a text being typed
			if (target && !target.isDisposed() && this.annotator.isOpen() && !this._textEditor) {
				// drawn by now: no need to wait for another frame
				const element = target.getPrivate("focusElement");
				if (element) {
					$utils.focus(element.dom);
				}
				else {
					this._root._focusSprite(target);
				}
			}
		});
	}

	protected _popupControl?: string;

	// Style buttons, by their control
	protected _controlButtons: { [control: string]: Sprite } = {};

	protected _controlOf(sprite: Sprite): string | undefined {
		return $array.find(Object.keys(this._controlButtons), (key) => this._controlButtons[key] === sprite);
	}

	protected _applyStyle(patch: Partial<IAnnotation>): void {
		// `undefined` removes a key
		const apply = (target: any) => {
			$array.each(Object.keys(patch), (key) => {
				const value = (patch as any)[key];
				if (value === undefined) {
					delete target[key];
				}
				else {
					target[key] = $type.isArray(value) ? value.slice() : value;
				}
			});
		};

		const item = this.selected;
		const tool = item ? toolOf(item.annotation) : (this.tool == "select" ? undefined : this.tool);
		if (tool) {
			if (!this._toolStyles[tool]) {
				this._toolStyles[tool] = {};
			}
			$array.each(Object.keys(patch), (key) => {
				(this._toolStyles[tool] as any)[key] = (patch as any)[key];
			});
		}

		if (item) {
			const before = this._snapshot();
			apply(item.annotation);
			this._rerender(item);
			this._pushUndo(before);
			this._changed();
		}
		this._updateStyleBar();
	}

	/**
	 * A new annotation for `tool`, with the styles in use.
	 */
	protected _newAnnotation(tool: AnnotationTool): IAnnotation {
		const a = this.annotator;
		const strokeStyle: Partial<IAnnotation> = {
			stroke: css(a.get("stroke")),
			strokeWidth: a.get("strokeWidth", 3)
		};
		const dash = a.get("strokeDasharray");
		if (dash && dash.length) {
			strokeStyle.strokeDasharray = dash.slice();
		}
		const textStyle: Partial<IAnnotation> = {
			textColor: css(a.get("textColor")),
			fontSize: a.get("fontSize", 16)
		};
		// without one, the chart's
		const family = a.get("fontFamily");
		if (family) {
			textStyle.fontFamily = family;
		}

		let annotation: IAnnotation;
		switch (tool) {
			case "highlight":
				annotation = { shape: "rectangle", tool: "highlight", points: [], fill: css(a.get("highlightColor")), opacity: a.get("highlightOpacity", 0.5) };
				break;
			case "cover":
				annotation = { shape: "rectangle", tool: "cover", points: [], fill: "#000000" };
				break;
			case "arrow":
				annotation = { shape: "line", tool: "arrow", points: [], ...strokeStyle, endCap: "arrow" };
				break;
			case "measure":
				annotation = { shape: "line", tool: "measure", points: [], ...strokeStyle, startCap: "tick", endCap: "tick" };
				break;
			case "text":
				annotation = { shape: "text", points: [], text: a.get("defaultText", ""), ...textStyle };
				break;
			case "callout":
				annotation = { shape: "callout", points: [], text: a.get("defaultText", ""), fill: css(a.get("fill")), stroke: css(a.get("stroke")), strokeWidth: 1, ...textStyle };
				break;
			case "caption":
				annotation = { shape: "caption", points: [], text: a.get("captionText", ""), ...strokeStyle, ...textStyle, textColor: "#FFFFFF" };
				break;
			case "icon": {
				const icon = this._icons()[0];
				const color = css(a.get("stroke"));
				// as the stock chart draws them: a light fill, so that the lines in an
				// icon (a face's eyes and mouth) show
				annotation = { shape: "icon", points: [], icon: icon.svgPath, stroke: color, strokeWidth: 2, fill: icon.fillDisabled ? undefined : color, fillOpacity: icon.fillDisabled ? undefined : ICON_FILL_OPACITY };
				break;
			}
			default:
				annotation = { shape: SHAPE_OF[tool], points: [], ...strokeStyle };
		}

		const style = this._toolStyles[tool];
		if (style) {
			$array.each(Object.keys(style), (key) => {
				const value = (style as any)[key];
				if (value === undefined) {
					delete (annotation as any)[key];
				}
				else {
					(annotation as any)[key] = $type.isArray(value) ? value.slice() : value;
				}
			});
		}

		$array.each(Object.keys(annotation), (key) => {
			if ((annotation as any)[key] === undefined) {
				delete (annotation as any)[key];
			}
		});

		return annotation;
	}

	// Pointer

	protected _pointerDown(event: ISpritePointerEvent, item: IAnnotatorItem | undefined): void {
		const original: any = event.originalEvent;
		if (original && original.button > 0) {
			return;
		}
		if (this._closingClick) {
			this._closingClick = false;
			return;
		}
		this._closePopup();
		this._inside = true;
		const point = event.point;

		if (this._placing) {
			this._placeClick(point, !!(original && original.shiftKey));
			return;
		}

		if (this.tool != "select" && !item) {
			// the first click unselects what was just drawn, the next draws
			if (this.selected) {
				this.select(undefined);
			}
			else {
				this._startCreate(point);
			}
			return;
		}

		if (item) {
			if (this._textEditor) {
				this._finishText();
			}
			this.select(item);
			if (this.tool != "select") {
				this.setTool(toolOf(item.annotation), true);
			}
			this._drag = {
				kind: "move",
				item: item,
				start: point,
				startPoints: item.element.points.slice(),
				before: this._snapshot(),
				moved: false
			};
		}
		else {
			this.select(undefined);
		}
	}

	protected _startCreate(point: IPoint): void {
		this._finishText();
		const before = this._snapshot();
		const annotator = this.annotator;
		const tool = this.tool as AnnotationTool;
		const annotation = this._newAnnotation(tool);

		if (this.pinTo == "chart") {
			const pin = pickPin(findTargets(annotator._getScope()), point, this._isLine(annotation.shape));
			if (pin) {
				annotation.pin = pin;
			}
		}

		const item = annotator._addItem(annotation);
		if (annotation.pin && !item.resolver) {
			delete annotation.pin;
		}
		this._attachItem(item);

		const p = annotator._toPoint(item, point);
		if (annotation.shape == "polyline") {
			// placed click by click; the last point follows the pointer
			annotation.points = [p, $object.copy(p)];
			this._placing = { item, before, last: { point, time: Date.now() } };
			this._rerender(item);
			return;
		}
		switch (annotation.shape) {
			case "curve":
				annotation.points = [p, $object.copy(p), $object.copy(p)];
				break;
			case "text":
			case "freehand":
				annotation.points = [p];
				break;
			default:
				annotation.points = [p, $object.copy(p)];
		}

		this._drag = { kind: "create", item, start: point, startPoints: [point], before, moved: false };
		this._rerender(item);
	}

	protected _pointerMove(event: ISpritePointerEvent): void {
		const drag = this._drag;
		if (!drag) {
			if (this._placing) {
				this._placeMove(event.point, !!(event.originalEvent as any).shiftKey);
			}
			return;
		}
		const annotator = this.annotator;
		const item = drag.item;
		const annotation = item.annotation;
		let point = event.point;
		const shift = !!(event.originalEvent as any).shiftKey;

		if (!drag.moved && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < 3) {
			return;
		}
		drag.moved = true;

		if (drag.kind == "create") {
			const start = drag.start;
			switch (annotation.shape) {
				case "freehand": {
					const last = item.element.points[item.element.points.length - 1];
					if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= 2) {
						annotation.points.push(annotator._toPoint(item, point));
					}
					break;
				}
				case "text":
					annotation.points[0] = annotator._toPoint(item, point);
					break;
				case "callout":
					annotation.points[1] = annotator._toPoint(item, point);
					break;
				case "line":
				case "curve":
					if (shift) {
						point = this._snapAngle(start, point);
					}
					annotation.points[1] = annotator._toPoint(item, point);
					if (annotation.shape == "curve") {
						annotation.points[2] = annotator._toPoint(item, { x: (start.x + point.x) / 2, y: (start.y + point.y) / 2 });
					}
					break;
				default:
					if (shift) {
						const size = Math.max(Math.abs(point.x - start.x), Math.abs(point.y - start.y));
						point = { x: start.x + (point.x < start.x ? -size : size), y: start.y + (point.y < start.y ? -size : size) };
					}
					annotation.points[1] = annotator._toPoint(item, point);
			}
		}
		else if (drag.kind == "move") {
			const dx = point.x - drag.start.x;
			const dy = point.y - drag.start.y;
			annotation.points = $array.map(drag.startPoints, (p, i) => annotator._toPoint(item, { x: p.x + dx, y: p.y + dy }, i));
		}
		else if (drag.kind == "handle" && drag.handle) {
			this._dragHandle(drag, point, shift);
		}

		this._rerender(item);
	}

	protected _pointerUp(_event: ISpritePointerEvent): void {
		const drag = this._drag;
		if (!drag) {
			return;
		}
		this._drag = undefined;
		const annotator = this.annotator;
		const item = drag.item;
		const annotation = item.annotation;

		if (drag.kind == "create") {
			const start = drag.start;
			if (!drag.moved) {
				// A click: an annotation of the usual size
				switch (annotation.shape) {
					case "freehand":
						annotator._removeItem(item);
						return;
					case "text":
						break;
					case "callout":
						annotation.points[1] = annotator._toPoint(item, { x: start.x + 40, y: start.y - 50 });
						break;
					case "icon": {
						// its own size, its center (as the icon says) on the spot
						const icon = this._iconOf(annotation.icon);
						const left = start.x - 50 * (icon && $type.isNumber(icon.centerX) ? icon.centerX : 0.5);
						const top = start.y - 50 * (icon && $type.isNumber(icon.centerY) ? icon.centerY : 0.5);
						annotation.points[0] = annotator._toPoint(item, { x: left, y: top });
						annotation.points[1] = annotator._toPoint(item, { x: left + 50, y: top + 50 });
						break;
					}
					case "line":
					case "curve":
						// the next click places the end
						this._placing = { item, before: drag.before, last: { point: start, time: Date.now() } };
						return;
					default:
						annotation.points[1] = annotator._toPoint(item, { x: start.x + 100, y: start.y + 60 });
				}
			}
			this._repin(item);
			this._rerender(item);
			this._pushUndo(drag.before);
			this._changed();
			// the tool stays on; freehand strokes follow one another
			if (this.tool != "freehand") {
				this.select(item);
			}
			if (annotation.shape == "text" || annotation.shape == "callout") {
				this._editText(item);
			}
		}
		else if (drag.moved) {
			this._repin(item);
			this._pushUndo(drag.before);
			this._changed();
		}
		this._updateHandles();
	}

	// The point being placed follows the pointer
	protected _placeMove(point: IPoint, shift: boolean): void {
		const placing = this._placing!;
		const item = placing.item;
		const annotation = item.annotation;
		const points = item.element.points;
		const index = annotation.shape == "polyline" ? annotation.points.length - 1 : 1;
		const from = points[index - 1];
		if (shift && from) {
			point = this._snapAngle(from, point);
		}
		annotation.points[index] = this.annotator._toPoint(item, point);
		if (annotation.shape == "curve") {
			// bent a little, to show it is a curve
			const start = points[0];
			const dx = point.x - start.x;
			const dy = point.y - start.y;
			annotation.points[2] = this.annotator._toPoint(item, { x: start.x + dx / 2 + dy / 4, y: start.y + dy / 2 - dx / 4 });
		}
		this._rerender(item);
	}

	// A click places a line's end, or a polyline's next point. A double click
	// closes a polyline.
	protected _placeClick(point: IPoint, shift: boolean): void {
		const placing = this._placing!;
		const annotation = placing.item.annotation;
		const last = placing.last;
		const now = Date.now();
		const near = last && Math.hypot(point.x - last.point.x, point.y - last.point.y) < 5;
		placing.last = { point, time: now };
		if (annotation.shape == "polyline") {
			if (near && now - last!.time < 400) {
				this._finishPlacing(false, true);
				return;
			}
			if (near) {
				return;
			}
			this._placeMove(point, shift);
			annotation.points.push($object.copy(annotation.points[annotation.points.length - 1]));
			this._rerender(placing.item);
		}
		else if (!near) {
			this._placeMove(point, shift);
			this._finishPlacing(false);
		}
	}

	// Done placing: `cancel` drops what is being placed
	protected _finishPlacing(cancel: boolean, close?: boolean): void {
		const placing = this._placing;
		if (!placing) {
			return;
		}
		this._placing = undefined;
		const item = placing.item;
		const annotation = item.annotation;
		if (annotation.shape == "polyline") {
			// the point that followed the pointer
			annotation.points.pop();
			if (annotation.points.length < 2) {
				cancel = true;
			}
			else if (close && annotation.points.length > 2) {
				annotation.closed = true;
			}
		}
		if (cancel) {
			this.annotator._removeItem(item);
			return;
		}
		this._repin(item);
		this._rerender(item);
		this._pushUndo(placing.before);
		this._changed();
		this.select(item);
	}

	// Pinned again to what the annotation is on now: for a line, its start;
	// otherwise its middle (a callout's tip, a text's point). An annotation
	// pinned to the screen stays so.
	protected _repin(item: IAnnotatorItem): void {
		const annotator = this.annotator;
		const annotation = item.annotation;
		if (annotation.pin) {
			const globals: Array<IPoint> = [];
			$array.each(annotation.points, (_point, i) => {
				const global = this._drawnAt(item, i);
				if (global) {
					globals.push(global);
				}
			});
			if (globals.length && globals.length == annotation.points.length) {
				const shape = annotation.shape;
				const at = shape == "line" || shape == "curve" || shape == "polyline" || shape == "callout" || shape == "text" ? globals[0] : this._centerOf(globals);
				const pin = pickPin(findTargets(annotator._getScope()), at, this._isLine(shape));
				if (pin && JSON.stringify(pin) != JSON.stringify(annotation.pin)) {
					const resolver = annotator._resolve(pin);
					if (resolver) {
						const old = annotation.points;
						annotation.pin = pin;
						item.resolver = resolver;
						item.retryAt = undefined;
						// points with their own pins keep them
						annotation.points = $array.map(globals, (global, i) => old[i].pin ? old[i] : resolver.toPin(global));
					}
				}
			}
		}
		this._pinEnds(item);
		this._rerender(item);
	}

	// A line's ends, and a polyline's points, are pinned to what they are on: a
	// line can connect two nodes, slices or places. A point on what the line is
	// pinned to, or on nothing, goes with the line's pin.
	protected _pinEnds(item: IAnnotatorItem): void {
		const annotator = this.annotator;
		const annotation = item.annotation;
		const shape = annotation.shape;
		if ((shape != "line" && shape != "curve" && shape != "polyline") || !annotation.pin || !item.resolver) {
			return;
		}
		const indexes = shape == "polyline" ? $array.map(annotation.points, (_p, i) => i) : [0, 1];
		const targets = findTargets(annotator._getScope());
		const main = JSON.stringify(annotation.pin);
		let changed = false;
		$array.each(indexes, (index) => {
			const point = annotation.points[index];
			const global = point ? this._drawnAt(item, index) : undefined;
			if (!global) {
				return;
			}
			const pin = pickPin(targets, global, true);
			const own = pin && JSON.stringify(pin) != main ? pin : undefined;
			if (JSON.stringify(own) === JSON.stringify(point.pin)) {
				return;
			}
			const resolver = own ? annotator._pointResolver(item, own) : item.resolver;
			if (resolver) {
				const result = resolver.toPin(global);
				if (own) {
					result.pin = own;
				}
				annotation.points[index] = result;
				changed = true;
			}
		});
		if (changed) {
			this._rerender(item);
		}
	}

	protected _isLine(shape: string): boolean {
		return shape == "line" || shape == "curve" || shape == "polyline";
	}

	// Where a point is drawn: a line's end on a round node is turned towards
	// the other end
	protected _drawnAt(item: IAnnotatorItem, index: number): IPoint | undefined {
		const points = item.element.points;
		if (points.length == item.annotation.points.length && points[index]) {
			return points[index];
		}
		return this.annotator._toGlobal(item, item.annotation.points[index]);
	}

	/**
	 * Is `item` being drawn or dragged: its points go where the pointer is.
	 *
	 * @ignore
	 */
	public _isFree(item: IAnnotatorItem): boolean {
		return (!!this._drag && this._drag.item === item) || (!!this._placing && this._placing.item === item);
	}

	protected _snapAngle(start: IPoint, point: IPoint): IPoint {
		const angle = Math.round($math.getAngle(start, point) / 45) * 45;
		const distance = Math.hypot(point.x - start.x, point.y - start.y);
		return { x: start.x + distance * $math.cos(angle), y: start.y + distance * $math.sin(angle) };
	}

	protected _centerOf(points: Array<IPoint>): IPoint {
		let x = 0;
		let y = 0;
		$array.each(points, (p) => {
			x += p.x;
			y += p.y;
		});
		return { x: x / (points.length || 1), y: y / (points.length || 1) };
	}

	// Grips

	// Corners of the box of an annotation, unrotated, and its center
	protected _box(item: IAnnotatorItem): { center: IPoint, w: number, h: number } | undefined {
		const points = item.element.points;
		const annotation = item.annotation;
		if (!points.length) {
			return;
		}
		if (annotation.shape == "text" || annotation.shape == "callout") {
			const label = item.element.label;
			const center = annotation.shape == "text" ? points[0] : points[1];
			if (!label || !center) {
				return;
			}
			return { center, w: label.width(), h: label.height() };
		}
		let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
		$array.each(points, (p) => {
			left = Math.min(left, p.x);
			top = Math.min(top, p.y);
			right = Math.max(right, p.x);
			bottom = Math.max(bottom, p.y);
		});
		return { center: { x: (left + right) / 2, y: (top + bottom) / 2 }, w: right - left, h: bottom - top };
	}

	protected _computeHandles(item: IAnnotatorItem): Array<IHandle> {
		const handles: Array<IHandle> = [];
		const annotation = item.annotation;
		const points = item.element.points;
		const box = this._box(item);
		if (!box || !points.length) {
			return handles;
		}
		const rotation = annotation.rotation || 0;
		const corner = (sx: number, sy: number) => rotateAround({ x: box.center.x + sx * box.w / 2, y: box.center.y + sy * box.h / 2 }, box.center, isBox(annotation) ? rotation : 0);
		const rotatable = isBox(annotation) && !this.annotator.get("disableRotation");

		switch (annotation.shape) {
			case "line":
				handles.push({ kind: "point", index: 0, position: points[0] }, { kind: "point", index: 1, position: points[1] });
				break;
			case "curve":
				handles.push({ kind: "point", index: 0, position: points[0] }, { kind: "point", index: 1, position: points[1] }, { kind: "point", index: 2, position: points[2] });
				break;
			case "polyline":
				$array.each(points, (position, index) => {
					handles.push({ kind: "point", index, position });
				});
				break;
			case "text":
				handles.push({ kind: "font", index: 0, position: corner(1, 1) });
				break;
			case "callout":
				handles.push({ kind: "point", index: 0, position: points[0] }, { kind: "font", index: 0, position: corner(1, 1) });
				break;
			case "freehand":
				if (!annotation.image) {
					handles.push(
						{ kind: "scale", index: 0, position: corner(-1, -1) },
						{ kind: "scale", index: 1, position: corner(1, -1) },
						{ kind: "scale", index: 2, position: corner(1, 1) },
						{ kind: "scale", index: 3, position: corner(-1, 1) }
					);
					break;
				}
			// falls through: an image of a hand-drawn line is a box
			default:
				handles.push(
					{ kind: "corner", index: 0, position: corner(-1, -1) },
					{ kind: "corner", index: 1, position: corner(1, -1) },
					{ kind: "corner", index: 2, position: corner(1, 1) },
					{ kind: "corner", index: 3, position: corner(-1, 1) }
				);
		}

		if (rotatable) {
			const top = rotateAround({ x: box.center.x, y: box.center.y - box.h / 2 - 20 }, box.center, rotation);
			handles.push({ kind: "rotate", index: 0, position: top });
		}
		return handles;
	}

	protected _updateHandles(): void {
		if (!this._built) {
			return;
		}
		const item = this.selected;
		const handles = item && !item.element.get("forceHidden") ? this._computeHandles(item) : [];
		this._handles = handles;

		while (this._handleSprites.length > handles.length) {
			this._handleSprites.pop()!.dispose();
		}
		while (this._handleSprites.length < handles.length) {
			const index = this._handleSprites.length;
			const circle = this.handlesContainer.children.push(Circle.new(this._root, { themeTags: ["annotator", "handle"] }));
			circle.events.on("pointerdown", (event) => {
				this._startHandle(index, event);
			});
			this._handleSprites.push(circle);
		}

		$array.each(handles, (handle, i) => {
			const circle = this._handleSprites[i];
			circle.setAll({ x: handle.position.x, y: handle.position.y });
			if (handle.kind == "rotate") {
				circle.addTag("rotate");
			}
			else {
				circle.removeTag("rotate");
			}
			circle.set("cursorOverStyle", handle.kind == "rotate" ? "grab" : handle.kind == "point" ? "move" : "nwse-resize");
		});

		// outline of the selection
		const box = item ? this._box(item) : undefined;
		if (item && box && !item.element.get("forceHidden")) {
			const annotation = item.annotation;
			const rotation = isBox(annotation) ? (annotation.rotation || 0) : 0;
			const lines = annotation.shape == "line" || annotation.shape == "curve" || annotation.shape == "polyline";
			const pad = lines ? 0 : 4;
			const corners = $array.map([[-1, -1], [1, -1], [1, 1], [-1, 1]], (c) => rotateAround({ x: box.center.x + c[0] * (box.w / 2 + pad), y: box.center.y + c[1] * (box.h / 2 + pad) }, box.center, rotation));
			const rotate = $array.find(handles, (handle) => handle.kind == "rotate");
			const showBox = !lines;
			this.outline.set("draw", (display: IGraphics) => {
				if (showBox) {
					display.moveTo(corners[0].x, corners[0].y);
					$array.each(corners, (c) => display.lineTo(c.x, c.y));
					display.closePath();
				}
				if (rotate) {
					const top = rotateAround({ x: box.center.x, y: box.center.y - box.h / 2 - pad }, box.center, rotation);
					display.moveTo(top.x, top.y);
					display.lineTo(rotate.position.x, rotate.position.y);
				}
				if (annotation.shape == "curve") {
					const p = item.element.points;
					display.moveTo(p[0].x, p[0].y);
					display.lineTo(p[2].x, p[2].y);
					display.lineTo(p[1].x, p[1].y);
				}
			});
			this.outline.set("visible", true);
		}
		else {
			this.outline.set("visible", false);
		}
	}

	protected _startHandle(index: number, event: ISpritePointerEvent): void {
		const item = this.selected;
		const handle = this._handles[index];
		if (!item || !handle) {
			return;
		}
		this._finishText();
		this._drag = {
			kind: "handle",
			item,
			handle,
			start: event.point,
			startPoints: item.element.points.slice(),
			before: this._snapshot(),
			moved: false,
			startFontSize: $type.isNumber(item.annotation.fontSize) ? item.annotation.fontSize : this.annotator.get("fontSize", 16),
			startRotation: item.annotation.rotation || 0
		};
	}

	protected _dragHandle(drag: IDrag, point: IPoint, shift: boolean): void {
		const annotator = this.annotator;
		const item = drag.item;
		const annotation = item.annotation;
		const handle = drag.handle!;
		const startPoints = drag.startPoints;

		if (handle.kind == "point") {
			if (shift && annotation.shape == "line") {
				point = this._snapAngle(startPoints[1 - handle.index], point);
			}
			annotation.points[handle.index] = annotator._toPoint(item, point, handle.index);
		}
		else if (handle.kind == "corner") {
			// The opposite corner stays where it is
			const box = cornersBox(startPoints[0], startPoints[1]);
			const center = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
			const rotation = annotation.rotation || 0;
			const corners = [{ x: box.left, y: box.top }, { x: box.right, y: box.top }, { x: box.right, y: box.bottom }, { x: box.left, y: box.bottom }];
			const opposite = rotateAround(corners[(handle.index + 2) % 4], center, rotation);
			if (shift) {
				// keep the shape
				const w = box.right - box.left;
				const h = box.bottom - box.top;
				const local = rotateAround(point, opposite, -rotation);
				const dx = local.x - opposite.x;
				const dy = local.y - opposite.y;
				const scale = Math.max(Math.abs(dx) / (w || 1), Math.abs(dy) / (h || 1));
				point = rotateAround({ x: opposite.x + Math.sign(dx || 1) * w * scale, y: opposite.y + Math.sign(dy || 1) * h * scale }, opposite, rotation);
			}
			const newCenter = { x: (opposite.x + point.x) / 2, y: (opposite.y + point.y) / 2 };
			const a = rotateAround(opposite, newCenter, -rotation);
			const b = rotateAround(point, newCenter, -rotation);
			annotation.points[0] = annotator._toPoint(item, a);
			annotation.points[1] = annotator._toPoint(item, b);
		}
		else if (handle.kind == "scale") {
			let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
			$array.each(startPoints, (p) => {
				left = Math.min(left, p.x);
				top = Math.min(top, p.y);
				right = Math.max(right, p.x);
				bottom = Math.max(bottom, p.y);
			});
			const corners = [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }];
			const opposite = corners[(handle.index + 2) % 4];
			const from = corners[handle.index];
			const sx = from.x != opposite.x ? (point.x - opposite.x) / (from.x - opposite.x) : 1;
			const sy = from.y != opposite.y ? (point.y - opposite.y) / (from.y - opposite.y) : 1;
			annotation.points = $array.map(startPoints, (p) => annotator._toPoint(item, {
				x: opposite.x + (p.x - opposite.x) * sx,
				y: opposite.y + (p.y - opposite.y) * sy
			}));
		}
		else if (handle.kind == "font") {
			const center = annotation.shape == "text" ? startPoints[0] : startPoints[1];
			const from = Math.hypot(drag.start.x - center.x, drag.start.y - center.y) || 1;
			const to = Math.hypot(point.x - center.x, point.y - center.y);
			annotation.fontSize = Math.max(6, Math.min(300, Math.round(drag.startFontSize! * to / from)));
		}
		else if (handle.kind == "rotate") {
			const box = this._box(item);
			if (box) {
				let angle = $math.getAngle(box.center, point) + 90;
				angle = shift ? Math.round(angle / 15) * 15 : Math.round(angle);
				angle = ((angle % 360) + 360) % 360;
				if (angle > 180) {
					angle -= 360;
				}
				if (angle) {
					annotation.rotation = angle;
				}
				else {
					delete annotation.rotation;
				}
			}
		}
	}

	/**
	 * Called after every frame, as annotations may have moved with the chart.
	 */
	public _afterFrame(): void {
		if (this.selected && this.annotator.isOpen()) {
			this._updateHandles();
		}
	}

	protected _rerender(item: IAnnotatorItem): void {
		item.dirty = true;
		this.annotator._renderItem(item);
		if (item === this.selected) {
			this._updateHandles();
		}
	}

	// Text

	protected _editText(item: IAnnotatorItem): void {
		const annotation = item.annotation;
		const label = item.element.label;
		if (!label || (annotation.shape != "text" && annotation.shape != "callout" && annotation.shape != "caption")) {
			return;
		}
		this._finishText();
		this.select(item);

		// a label just drawn or moved is measured in the next frame
		if (item.dirty || !label.width()) {
			this._root.events.once("frameended", () => {
				if (this.annotator.isOpen() && this.annotator._items.indexOf(item) !== -1) {
					this._editText(item);
				}
			});
			return;
		}
		this._editText2(item, label);
	}

	protected _editText2(item: IAnnotatorItem, label: Label): void {
		const annotation = item.annotation;
		const root = this._root;
		// where the label is now: its last drawn bounds may be from before the
		// annotation was moved or made
		const points = item.element.points;
		const w = label.width();
		const h = label.height();
		let left: number;
		let top: number;
		if (annotation.shape == "caption") {
			const box = cornersBox(points[0], points[1] || points[0]);
			left = box.left;
			top = box.top;
		}
		else {
			const center = points[annotation.shape == "callout" ? 1 : 0];
			left = center.x - w / 2;
			top = center.y - h / 2;
		}
		const textColor = parseColor(annotation.textColor);
		const before = this._snapshot();

		const editor = this.annotator.container.children.push(EditableLabel.new(root, {
			themeTags: ["annotator"],
			text: annotation.text || "",
			x: left,
			y: top,
			fontSize: label.get("fontSize"),
			// the font the label is drawn with, a theme's if not its own
			fontFamily: label.get("fontFamily") || (label as any)._text.get("fontFamily"),
			fill: textColor ? textColor.color : undefined,
			paddingTop: label.get("paddingTop"),
			paddingBottom: label.get("paddingBottom"),
			paddingLeft: label.get("paddingLeft"),
			paddingRight: label.get("paddingRight"),
			minWidth: Math.max(40, w),
			maxWidth: $type.isNumber(annotation.width) ? annotation.width : undefined,
			oversizedBehavior: $type.isNumber(annotation.width) ? "wrap" : "none",
			// placed by its left edge: centered text would be moved left by half its width
			textAlign: "start"
		}));
		// the text only: a callout's or caption's box stays
		const shown: Sprite = (label as any)._text;
		shown.set("opacity", 0);
		this._textEditor = editor;

		const finish = () => {
			if (this._textEditor !== editor) {
				return;
			}
			this._textEditor = undefined;
			const text = editor.get("text", "");
			shown.set("opacity", 1);
			// typed with focus in it: focus goes back to the annotation
			const textarea: HTMLElement | undefined = editor.getPrivate("textarea" as any);
			const typed = !!textarea && document.activeElement === textarea;
			// focus moves before the text field goes, so it doesn't fall to the
			// page on the way (screen readers then say "document")
			const focusElement = item.element.getPrivate("focusElement");
			if (typed && focusElement && this.annotator._items.indexOf(item) !== -1) {
				const label = annotation.text;
				annotation.text = text;
				this.annotator._updateA11y(item);
				annotation.text = label;
				$utils.focus(focusElement.dom);
			}
			editor.dispose();
			if (typed && this.annotator._items.indexOf(item) !== -1) {
				this._refocus(item.element);
			}
			if (text !== (annotation.text || "")) {
				annotation.text = text;
				this._rerender(item);
				this._pushUndo(before);
				this._changed();
			}
			this._updateHandles();
		};

		editor.on("active", (active) => {
			if (!active) {
				finish();
			}
		});
		(editor as any)._finish = finish;
		editor.set("active", true);

		// the text field goes in with the chart's focus elements (before it gets focus): when
		// focus leaves it from outside, NVDA says "document", not the annotation
		const moveIn = () => {
			const textarea: HTMLElement | undefined = editor.getPrivate("textarea" as any);
			const from: HTMLElement | undefined = (root as any)._htmlElementContainer;
			const to: HTMLElement | undefined = (root as any)._focusElementContainer;
			let el: HTMLElement | null = textarea || null;
			while (el && el.parentNode !== from) {
				el = el.parentElement;
			}
			if (el && to) {
				to.appendChild(el);
			}
		};
		if (editor.getPrivate("textarea" as any)) {
			moveIn();
		}
		else {
			editor.events.once("inited" as any, moveIn);
		}

		// a placeholder is selected, so typing replaces it
		const a = this.annotator;
		const text = annotation.text || "";
		if (text !== "" && (text === a.get("defaultText") || text === a.get("captionText"))) {
			const select = () => {
				const textarea: HTMLTextAreaElement | undefined = editor.getPrivate("textarea" as any);
				if (textarea) {
					$utils.addEventListener(textarea, "focus", () => {
						textarea.select();
					});
				}
			};
			if (editor.getPrivate("textarea" as any)) {
				select();
			}
			else {
				editor.events.once("inited" as any, select);
			}
		}
	}

	protected _finishText(): void {
		const editor: any = this._textEditor;
		if (editor) {
			const textarea = editor.getPrivate("textarea");
			if (textarea) {
				editor.set("text", textarea.value);
			}
			editor._finish();
		}
	}

	// Keyboard

	protected _returnFocus?: HTMLElement | null;
	protected _keyMove?: { item: IAnnotatorItem, before: string };

	protected _focusedItem(): IAnnotatorItem | undefined {
		const focused = (this._root as any)._focusedSprite;
		return focused ? $array.find(this.annotator._items, (item) => item.element === focused) : undefined;
	}

	// The point SHIFT + arrow keys move: a line's end, a box's corner, a
	// callout's tip
	protected _keyPointIndex(item: IAnnotatorItem): number {
		const annotation = item.annotation;
		switch (annotation.shape) {
			case "text":
			case "freehand":
				return -1;
			case "callout":
				return 0;
			case "polyline":
				return annotation.points.length - 1;
		}
		return 1;
	}

	// Arrow keys move a focused annotation; with SHIFT, its end or corner
	protected _annotationKeyDown(event: KeyboardEvent): void {
		const key = $utils.getEventKey(event);
		// TAB in a text being typed ends it, back on its annotation
		const editor = this._textEditor;
		if (editor) {
			if (key == "Tab" && event.target === editor.getPrivate("textarea" as any)) {
				event.preventDefault();
				event.stopPropagation();
				this._finishText();
			}
			return;
		}
		if (this._drag || this._placing) {
			return;
		}
		const dx = key == "ArrowLeft" ? -1 : key == "ArrowRight" ? 1 : 0;
		const dy = key == "ArrowUp" ? -1 : key == "ArrowDown" ? 1 : 0;
		const turn = key == "PageUp" ? -1 : key == "PageDown" ? 1 : 0;
		if (turn) {
			this._keyRotate(event, turn);
			return;
		}
		if (!dx && !dy) {
			return;
		}
		// the toolbar's grip: arrow keys move the toolbar
		if ((this._root as any)._focusedSprite === this.grip) {
			event.preventDefault();
			event.stopPropagation();
			this._toolbarPosition = { x: this.toolbar.x() + dx * 10, y: this.toolbar.y() + dy * 10 };
			this._placeToolbar();
			this._toolbarPosition = { x: this.toolbar.x(), y: this.toolbar.y() };
			this._placeTooltips();
			return;
		}
		const item = this._focusedItem();
		if (!item) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		const step = 5;
		const annotator = this.annotator;
		const annotation = item.annotation;
		if (!this._keyMove || this._keyMove.item !== item) {
			this._finishKeyMove();
			this._keyMove = { item, before: this._snapshot() };
		}
		const points = item.element.points.slice();
		if (event.shiftKey) {
			const index = this._keyPointIndex(item);
			if (index < 0 || !points[index]) {
				return;
			}
			annotation.points[index] = annotator._toPoint(item, { x: points[index].x + dx * step, y: points[index].y + dy * step }, index);
		}
		else {
			annotation.points = $array.map(points, (p, i) => annotator._toPoint(item, { x: p.x + dx * step, y: p.y + dy * step }, i));
		}
		this._rerender(item);
	}

	// PAGE UP and PAGE DOWN turn a focused box or text by 15 degrees, as the
	// rotation grip does with SHIFT
	protected _keyRotate(event: KeyboardEvent, turn: number): void {
		const item = this._focusedItem();
		if (!item || !isBox(item.annotation) || this.annotator.get("disableRotation")) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		const annotation = item.annotation;
		if (!this._keyMove || this._keyMove.item !== item) {
			this._finishKeyMove();
			this._keyMove = { item, before: this._snapshot() };
		}
		let angle = Math.round(((annotation.rotation || 0) + turn * 15) / 15) * 15;
		angle = ((angle % 360) + 360) % 360;
		if (angle > 180) {
			angle -= 360;
		}
		if (angle) {
			annotation.rotation = angle;
		}
		else {
			delete annotation.rotation;
		}
		this._rerender(item);
	}

	protected _annotationKeyUp(event: KeyboardEvent): void {
		const key = $utils.getEventKey(event);
		if (this._keyMove && (key == "ArrowLeft" || key == "ArrowRight" || key == "ArrowUp" || key == "ArrowDown" || key == "PageUp" || key == "PageDown")) {
			event.stopPropagation();
			this._finishKeyMove();
		}
	}

	// A move made with keys is done: pinned to what it is on now, and undoable
	protected _finishKeyMove(): void {
		const move = this._keyMove;
		if (move) {
			this._keyMove = undefined;
			if (this.annotator._items.indexOf(move.item) !== -1) {
				this._repin(move.item);
				this._pushUndo(move.before);
				this._changed();
			}
		}
	}

	// Where an annotation made by keyboard goes: on what was last focused in
	// the chart (a column, a slice), or the middle of the plot area
	protected _keySpot(): IPoint {
		const root = this._root;
		const within = (point: IPoint) => ({
			x: $math.fitToRange(point.x, 20, Math.max(20, root.container.width() - 20)),
			y: $math.fitToRange(point.y, 20, Math.max(20, root.container.height() - 20))
		});
		const last: any = this.annotator._lastChartFocus;
		if (last && !last.isDisposed() && last.isVisibleDeep()) {
			if (last.isType("Slice")) {
				// half way along a slice, half way across it
				const angle = last.get("startAngle", 0) + last.get("arc", 0) / 2;
				const radius = (last.get("radius", 0) + last.get("innerRadius", 0)) / 2;
				return within(last.toGlobal({ x: radius * $math.cos(angle), y: radius * $math.sin(angle) }));
			}
			const b = last._focusBounds();
			if (b.right > b.left || b.bottom > b.top) {
				return within({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 });
			}
		}
		const target: any = findTargets(this.annotator._getScope())[0];
		if (target) {
			const chart = target.chart || target;
			const area = chart.plotContainer || chart.chartContainer || chart;
			const b = area.globalBounds();
			return within({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 });
		}
		return { x: root.container.width() / 2, y: root.container.height() / 2 };
	}

	/**
	 * A new annotation made with `tool` by keyboard, at the usual size, on what
	 * was last focused in the chart. It gets focus (text, its text box), to
	 * be moved with the arrow keys. Freehand and polylines are drawn with a
	 * pointer.
	 */
	protected _createByKey(tool: Tool): void {
		if (tool == "select" || tool == "freehand" || tool == "polyline" || !this.annotator.isOpen()) {
			return;
		}
		const spot = this._keySpot();
		const shape = SHAPE_OF[tool];
		let start = spot;
		if (tool == "arrow") {
			// pointing at it
			start = { x: spot.x - 80, y: spot.y - 60 };
		}
		else if (shape == "rectangle" || shape == "ellipse" || shape == "caption") {
			// around it
			start = { x: spot.x - 50, y: spot.y - 30 };
		}
		this.select(undefined);
		this._startCreate(start);
		const drag = this._drag;
		if (!drag) {
			return;
		}
		const item = drag.item;
		const annotation = item.annotation;
		if (shape == "line" || shape == "curve") {
			const end = tool == "arrow" ? spot : { x: spot.x + 100, y: spot.y };
			annotation.points[1] = this.annotator._toPoint(item, end);
			if (shape == "curve") {
				annotation.points[2] = this.annotator._toPoint(item, { x: (start.x + end.x) / 2, y: start.y - 30 });
			}
			drag.moved = true;
		}
		this._pointerUp(undefined as any);
		if (shape != "text" && shape != "callout" && this.annotator._items.indexOf(item) !== -1) {
			this.select(item);
			this._refocus(item.element);
		}
	}

	// Commands

	public deleteSelected(): void {
		const item = this.selected;
		if (item) {
			const before = this._snapshot();
			const items = this.annotator._items;
			const index = items.indexOf(item);
			const focused = (this._root as any)._focusedSprite === item.element;
			this.select(undefined);
			this.annotator._removeItem(item);
			this._pushUndo(before);
			this._changed();
			// a deleted annotation's focus goes to the next one, or the toolbar
			if (focused) {
				const next = items[Math.min(index, items.length - 1)];
				this._refocus(next ? next.element : this._groups[0].button);
			}
		}
	}

	public clear(): void {
		this._finishPlacing(true);
		if (!this.annotator._items.length) {
			return;
		}
		const before = this._snapshot();
		this.select(undefined);
		this.annotator._setItems([]);
		this._pushUndo(before);
		this._changed();
	}

	protected _snapshot(): string {
		return JSON.stringify(this.annotator._currentAnnotations());
	}

	protected _pushUndo(before: string): void {
		if (before === this._snapshot()) {
			return;
		}
		this._undo.push(before);
		if (this._undo.length > 100) {
			this._undo.shift();
		}
		this._redo = [];
		this._updateButtons();
	}

	protected _restore(snapshot: string): void {
		this._finishText();
		this._finishPlacing(true);
		this._finishKeyMove();
		const focused = (this._root as any)._focusedSprite;
		const index = $array.findIndex(this.annotator._items, (item) => item.element === focused);
		this.select(undefined);
		this.annotator._setItems(JSON.parse(snapshot));
		this._attachItems();
		this._updateButtons();
		// an annotation with focus is made again: focus goes to the new one
		if (index !== -1) {
			const items = this.annotator._items;
			const next = items[Math.min(index, items.length - 1)];
			this._refocus(next ? next.element : this._groups[0].button);
		}
	}

	public undo(): void {
		const snapshot = this._undo.pop();
		if (snapshot !== undefined) {
			this._redo.push(this._snapshot());
			this._restore(snapshot);
			this._changed();
		}
	}

	public redo(): void {
		const snapshot = this._redo.pop();
		if (snapshot !== undefined) {
			this._undo.push(this._snapshot());
			this._restore(snapshot);
			this._changed();
		}
	}

	protected _changed(): void {
		this._updateButtons();
		const annotator = this.annotator;
		if (annotator.events.isEnabled("annotationschanged")) {
			annotator.events.dispatch("annotationschanged", { type: "annotationschanged", target: annotator });
		}
	}

	protected _keyDown(event: KeyboardEvent): void {
		if (this._popup && $utils.getEventKey(event) == "Escape") {
			event.preventDefault();
			this._closePopup();
			return;
		}
		if (!this._inside || this._textEditor) {
			return;
		}
		const target: any = event.target;
		if (target && (target.tagName == "INPUT" || target.tagName == "TEXTAREA" || target.isContentEditable)) {
			return;
		}
		// keys typed elsewhere on the page are theirs
		if (target && target !== document.body && target !== document.documentElement && !this._root.dom.contains(target)) {
			return;
		}
		const key = $utils.getEventKey(event);
		const ctrl = event.ctrlKey || event.metaKey;

		if ((key == "Delete" || key == "Backspace") && this.selected) {
			event.preventDefault();
			this.deleteSelected();
		}
		else if (this._placing && (key == "Escape" || key == "Enter")) {
			// a polyline ends where it is; a line not placed yet is dropped
			event.preventDefault();
			this._finishPlacing(key == "Escape" && this._placing.item.annotation.shape != "polyline");
		}
		else if (key == "Escape") {
			// the color picker closes itself
			if (this.colorPicker.isVisible()) {
				return;
			}
			// on a focused annotation (a keyboard user), ESC closes at once:
			// screen readers take the first ESC for themselves
			const focusElement = this.selected && this.selected.element.getPrivate("focusElement");
			const onItem = !!focusElement && target === focusElement.dom;
			if (this.selected && !onItem) {
				this.select(undefined);
			}
			else {
				const action = this.annotator.get("escapeAction", "save");
				if (action == "save") {
					this.annotator.close();
				}
				else if (action == "cancel") {
					this.annotator.cancel();
				}
			}
		}
		else if (ctrl && (key == "z" || key == "Z") && !event.shiftKey) {
			event.preventDefault();
			this.undo();
		}
		else if (ctrl && (key == "y" || key == "Y" || ((key == "z" || key == "Z") && event.shiftKey))) {
			event.preventDefault();
			this.redo();
		}
		else if (key == "Enter" && this.selected) {
			// not on a toolbar button: that is its own
			const focusElement = this.selected.element.getPrivate("focusElement");
			const onOther = target && target.closest && target.closest(".am5-focus-container") && !(focusElement && target === focusElement.dom);
			if (!onOther) {
				this._editText(this.selected);
			}
		}
	}
}
