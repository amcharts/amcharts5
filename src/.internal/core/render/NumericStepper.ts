import { Container, IContainerPrivate, IContainerSettings } from "../../core/render/Container";
import { EditableLabel } from "../../core/render/EditableLabel";
import { Rectangle } from "../../core/render/Rectangle";
import { Triangle } from "../../core/render/Triangle";
import { color } from "../../core/util/Color";

export interface INumericStepperSettings extends IContainerSettings {
	/**
	 * The number shown. The arrows step it by 1, and the down arrow stops at
	 * `0`. A number typed in is a whole number, `0` or more.
	 */
	value?: number;
}

export interface INumericStepperPrivate extends IContainerPrivate {
}

/**
 * A number field with up and down arrows. The number can also be typed in.
 *
 * @important
 * @since 5.14.0
 */
export class NumericStepper extends Container {

	/**
	 * The editable label that shows the number.
	 */
	public label: EditableLabel = this.children.push(EditableLabel.new(this._root, {}));
	/**
	 * The container of the up and down arrows, shown while the pointer is over
	 * the stepper.
	 */
	public buttonsContainer: Container = this.children.push(Container.new(this._root, { themeTags: ["buttons"] }));
	/**
	 * The arrow that increases the value.
	 */
	public upButton: Triangle = this.buttonsContainer.children.push(Triangle.new(this._root, { themeTags: ["upbutton"] }));
	/**
	 * The arrow that decreases the value.
	 */
	public downButton: Triangle = this.buttonsContainer.children.push(Triangle.new(this._root, { themeTags: ["downbutton"] }));

	declare public _settings: INumericStepperSettings;
	declare public _privateSettings: INumericStepperPrivate;

	public static className: string = "NumericStepper";
	public static classNames: Array<string> = Container.classNames.concat([NumericStepper.className]);


	protected _afterNew() {
		this.addTag("numericstepper");

		this._setC("layout", this._root.horizontalLayout);

		this.label.adapters.add("text", (text) => {
			if (text === "") {
				text = "0";
			}

			return text;
		})

		this._setC("background", Rectangle.new(this._root, {
			fillOpacity: 0,
			fill: color(0xffffff)
		})._markC("fillOpacity", "fill"));

		this.buttonsContainer.states._createC("hidden", {
			opacity: 0,
			visible: true
		});

		this.events.on("pointerover", () => {
			this.buttonsContainer.set("active", true);
		})
		this.events.on("pointerout", () => {
			this.buttonsContainer.set("active", false);
		});

		this.label.on("text", (text) => {
			// the same as `value`: not typed, and it may have a fraction (e.g. a task of 1.5 days)
			if (text && text !== this._valueText()) {
				const value = parseInt(text, 10);
				if (!isNaN(value)) {
					this.set("value", Math.max(0, value));
				}
				// what is left of it is shown once typing ends
				if (!this.label.get("active")) {
					this.label._setC("text", this._valueText());
				}
			}
		});

		this.label.on("active", (active) => {
			if (!active) {
				this.label._setC("text", this._valueText());
			}
		});

		this.upButton.events.on("click", () => {
			this.set("value", this.get("value", 0) + 1);
		});

		this.downButton.events.on("click", () => {
			this.set("value", Math.max(0, this.get("value", 0) - 1));
		});

		super._afterNew();
	}

	protected _valueText(): string {
		return this.get("value", 0).toString();
	}

	public _updateChildren(): void {
		super._updateChildren();

		if (this.isDirty("value")) {
			this.label._setC("text", this._valueText());
		}

		if (this.isDirty("disabled")) {
			const disabled = this.get("disabled", false);

			this.set("interactive", !disabled);
			this.upButton.set("interactive", !disabled);
			this.downButton.set("interactive", !disabled);

			if (disabled) {
				this.label.set("editOn", "none")
				this.buttonsContainer.hide(0);

			} else {
				this.label.set("editOn", "click");
				this.buttonsContainer.show(0);
			}
		}
	}
}
