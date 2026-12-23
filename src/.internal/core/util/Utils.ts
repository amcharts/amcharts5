import type { Percent } from "./Percent";
import type { IPointerEvent } from "../render/backend/Renderer";
import type { Sprite } from "../render/Sprite";

import * as $type from "./Type";
import * as $array from "./Array";
import * as $object from "./Object";
import type { IBounds } from "./IBounds";

import { Disposer, DisposerClass, IDisposer } from "./Disposer";
import { utcTime } from "./Timezone";

/**
 * ============================================================================
 * DOM FUNCTIONS
 * ============================================================================
 * @hidden
 */

/**
 * Calls `f` when the DOM is ready, or right away if it already is.
 *
 * @since 5.0.2
 * @param  f  Callback
 */
export function ready(f: () => void): void {
	if (document.readyState !== "loading") {
		f();

	} else {
		const listener = () => {
			if (document.readyState !== "loading") {
				document.removeEventListener("readystatechange", listener);
				f();
			}
		};

		document.addEventListener("readystatechange", listener);
	}
}

/**
 * Removes a DOM element.
 * @param  el  Target element
 */
export function removeElement(el: HTMLElement): void {
	if (el.parentNode) {
		el.parentNode.removeChild(el);
	}
}

/**
 * Function that adds a disposable event listener directly to a DOM element.
 *
 * @ignore Exclude from docs
 * @param dom       A DOM element to add event to
 * @param type      Event type
 * @param listener  Event listener
 * @returns Disposable event
 */
export function addEventListener<E extends Event>(dom: EventTarget, type: string, listener: (event: E) => void, options?: any): IDisposer {
	//@todo proper type check for options: EventListenerOptions | boolean (TS for some reason gives error on passive parameter)
	dom.addEventListener(type, <EventListener>listener, options || false);

	return new Disposer(() => {
		dom.removeEventListener(type, <EventListener>listener, options || false);
	});
}

/**
 * Calls `listener` when the window is resized, which also happens when the
 * browser's zoom changes.
 *
 * @param listener  Event listener
 * @returns Disposable event
 */
export function onZoom(listener: () => void): IDisposer {
	// TODO use matchMedia instead ?
	return addEventListener(window, "resize", (_ev) => {
		listener();
	});
}

/**
 * @ignore
 */
export function supports(cap: "touchevents" | "pointerevents" | "mouseevents" | "wheelevents" | "keyboardevents"): boolean {
	switch (cap) {
		case "touchevents":
			//return "ontouchstart" in document.documentElement;
			return window.hasOwnProperty("TouchEvent");

		case "pointerevents":
			return window.hasOwnProperty("PointerEvent");

		case "mouseevents":
			return window.hasOwnProperty("MouseEvent");

		case "wheelevents":
			return window.hasOwnProperty("WheelEvent");

		case "keyboardevents":
			return window.hasOwnProperty("KeyboardEvent");
	}
	return false;
}

/**
 * @ignore
 */
export function getPointerId(event: IPointerEvent) {
	let id = (<any>event).pointerId || 0;
	return id;
}

/**
 * Removes focus from any element by shifting focus to body.
 *
 * @ignore
 */
export function blur(): void {
	if (document.activeElement && document.activeElement != document.body) {
		if ((<any>document.activeElement).blur) {
			(<any>document.activeElement).blur();
		}
		else {
			let input = document.createElement("button");
			input.style.position = "fixed";
			input.style.top = "0px";
			input.style.left = "-10000px";
			document.body.appendChild(input);
			input.focus();
			input.blur();
			document.body.removeChild(input);
		}
	}
}

/**
 * Focuses element.
 *
 * @ignore
 */
export function focus(el: HTMLElement): void {
	if (el) {
		el.focus();
	}
}

/**
 * @ignore
 */
export function getRendererEvent(key: string): string {
	if (supports("pointerevents")) {
		return key;
	}
	else if (supports("touchevents")) {
		switch (key) {
			case "pointerover": return "touchstart";
			case "pointerout": return "touchend";
			case "pointerleave": return "touchend";
			case "pointerdown": return "touchstart";
			case "pointermove": return "touchmove";
			case "pointerup": return "touchend";
			case "click": return "click";
			case "dblclick": return "dblclick";

		}
	}
	else if (supports("mouseevents")) {
		switch (key) {
			case "pointerover": return "mouseover";
			case "pointerout": return "mouseout";
			case "pointerleave": return "mouseleave";
			case "pointerdown": return "mousedown";
			case "pointermove": return "mousemove";
			case "pointerup": return "mouseup";
			case "click": return "click";
			case "dblclick": return "dblclick";

		}
	}
	return key;
}

/**
 * Returns `true` if the event came from touch or a pen, `false` if from a
 * mouse.
 *
 * @param ev  Original event
 * @return Touch pointer?
 */
export function isTouchEvent(ev: MouseEvent | Touch): boolean {
	if (typeof Touch !== "undefined" && ev instanceof Touch) {
		return true;
	}
	else if (typeof PointerEvent !== "undefined" && ev instanceof PointerEvent && (<any>ev).pointerType != null) {
		switch ((<any>ev).pointerType) {
			case "touch":
			case "pen":
			case 2:
				return true;
			case "mouse":
			case 4:
				return false;
			default:
				return !(ev instanceof MouseEvent);
		}
	}
	else if ((<any>ev).type != null) {
		if ((<any>ev).type.match(/^mouse/)) {
			return false;
		}
	}
	return true;
}

/**
 * Sets style property on DOM element.
 *
 * @ignore Exclude from docs
 */
export function setStyle(dom: HTMLElement, property: string, value: string | undefined): void {
	(<any>dom.style)[property] = value;
}

/**
 * Gets style property value on a DOM element.
 *
 * @ignore Exclude from docs
 */
export function getStyle(dom: HTMLElement, property: string): string | undefined {
	return (<any>dom.style)[property];
}

/**
 * Gets the target of the event, works for shadow DOM too.
 */
export function getEventTarget(event: Event | Touch): Node | null {
	if ((event as any).composedPath) {
		const path = (event as Event).composedPath();

		if (path.length === 0) {
			return null;

		} else {
			return path[0] as Node;
		}

	} else {
		return event.target as Node | null;
	}
}

/**
 * Checks if element `a` contains element `b`, or is `b`. Looks across shadow
 * DOM boundaries too.
 *
 * @param a  Alleged ancestor
 * @param b  Alleged descendant
 * @return Contains?
 */
export function contains(a: Element, b: Element): boolean {
	let cursor: Node = b;

	while (true) {
		if (a === cursor) {
			return true;

		} else if (cursor.parentNode === null) {
			// TODO better ShadowRoot detection
			if ((<ShadowRoot>cursor).host == null) {
				return false;

			} else {
				cursor = (<ShadowRoot>cursor).host;
			}

		} else {
			cursor = cursor.parentNode;
		}
	}
}

/**
 * Returns `true` if pointer event originated on an element within Root.
 *
 * @since 5.2.8
 * @param  event   Event
 * @param  target  Any element of the [[Root]] to check
 */
export function isLocalEvent(event: IPointerEvent, target: Sprite) {
	return event.target && contains(target.root.dom, <Element>event.target);
}

/**
 * Disables or enables interactivity of a DOM element.
 *
 * @param  target       Target element
 * @param  interactive  Interactive?
 */
export function setInteractive(target: HTMLElement, interactive: boolean): void {
	if (interactive) {
		target.style.pointerEvents = "auto";
	}
	else {
		target.style.pointerEvents = "none";
	}
}

/**
 * Returns a normalized key name from a keyboard event.
 *
 * @ignore
 */
export function getEventKey(event: KeyboardEvent): string {
	if (event.key !== undefined) {
		return event.key;
	}
	switch (event.keyCode) {
		case 9: return "Tab";
		case 13: return "Enter";
		case 16: return "Shift";
		case 17: return "Control";
		case 27: return "Escape";
		case 32: return " ";
		case 37: return "ArrowLeft";
		case 38: return "ArrowUp";
		case 39: return "ArrowRight";
		case 40: return "ArrowDown";
		case 46: return "Delete";
	}
	return "" + event.keyCode;
}

/**
 * Returns the shadow root the node is in, or `null` if it is not in one.
 *
 * @param a  Node
 * @return Root
 */
export function getShadowRoot(a: Node): ShadowRoot | null {
	let cursor: Node = a;

	while (true) {
		if (cursor.parentNode === null) {
			// TODO better ShadowRoot detection
			if ((<ShadowRoot>cursor).host != null) {
				return <ShadowRoot>cursor;

			} else {
				return null;
			}

		} else {
			cursor = cursor.parentNode;
		}
	}
}

/**
 * @ignore
 */
let rootStylesheet: $type.Optional<CSSStyleSheet>;

/**
 * @ignore Exclude from docs
 */
function createStylesheet(element: ShadowRoot | null, text: string, nonce: string = ""): HTMLStyleElement {
	// TODO use createElementNS ?
	const e = document.createElement("style");
	e.type = "text/css";
	if (nonce != "") {
		e.setAttribute("nonce", nonce)
	}
	e.textContent = text;

	if (element === null) {
		document.head.appendChild(e);
	} else {
		element.appendChild(e);
	}

	return e;
}

/**
 * @ignore
 */
function getStylesheet(element: ShadowRoot | null, nonce: string = ""): CSSStyleSheet {
	if (element === null) {
		if (rootStylesheet == null) {
			// TODO use createElementNS ?
			const e = document.createElement("style");
			e.type = "text/css";
			if (nonce != "") {
				e.setAttribute("nonce", nonce)
			}
			document.head.appendChild(e);
			rootStylesheet = e.sheet as CSSStyleSheet;
		}

		return rootStylesheet;

	} else {
		// TODO use createElementNS ?
		const e = document.createElement("style");
		e.type = "text/css";
		if (nonce != "") {
			e.setAttribute("nonce", nonce)
		}
		element.appendChild(e);
		return e.sheet as CSSStyleSheet;
	}
}

/**
 * @ignore
 */
function appendStylesheet(root: CSSStyleSheet, selector: string): CSSStyleRule {
	const index = root.cssRules.length;
	root.insertRule(selector + "{}", index);

	return root.cssRules[index] as CSSStyleRule;
}

/**
 * Defines a class for a CSS rule.
 *
 * Can be used to dynamically add CSS to the document.
 */
export class StyleRule extends DisposerClass {
	private _root: CSSStyleSheet;

	/**
	 * CSS rule.
	 */
	private _rule: CSSStyleRule;

	/**
	 * A CSS selector text.
	 *
	 * E.g.: `.myClass p`
	 *
	 * @param selector  CSS selector
	 */
	public set selector(selector: string) {
		this._rule.selectorText = selector;
	}

	/**
	 * @return CSS selector
	 */
	public get selector(): string {
		return this._rule.selectorText;
	}

	/**
	 * Constructor.
	 *
	 * @param element   Shadow root to add the rule to, or `null` for the document
	 * @param selector  CSS selector
	 * @param styles    An object of style attribute - value pairs
	 * @param nonce     Nonce for the `<style>` element, for a Content Security Policy
	 */
	constructor(element: ShadowRoot | null, selector: string, styles: { [name: string]: string }, nonce: string = "") {
		super();

		this._root = getStylesheet(element, nonce);

		try {
			this._rule = appendStylesheet(this._root, selector);
		}
		catch (err) {
			// Create an empty rule on failed selectors
			this._rule = appendStylesheet(this._root, ":not(*)");
		}

		$object.each(styles, (key, value) => {
			this.setStyle(<string>key, value);
		});
	}

	// TODO test this
	protected _dispose(): void {
		// TODO a bit hacky
		const index = $array.indexOf(this._root.cssRules, this._rule);

		if (index === -1) {
			throw new Error("Could not dispose StyleRule");

		} else {
			// TODO if it's empty remove it from the DOM ?
			this._root.deleteRule(index);
		}
	}

	/**
	 * Sets the same style properties with browser-specific prefixes.
	 *
	 * @param name   Attribute name
	 * @param value  Attribute value
	 */
	private _setVendorPrefixName(name: string, value: string): void {
		const style = this._rule.style;
		style.setProperty("-webkit-" + name, value, "");
		style.setProperty("-moz-" + name, value, "");
		style.setProperty("-ms-" + name, value, "");
		style.setProperty("-o-" + name, value, "");
		style.setProperty(name, value, "");
	}

	/**
	 * Sets a value for specific style attribute.
	 *
	 * @param name   Attribute
	 * @param value  Value
	 */
	public setStyle(name: string, value: string): void {
		if (name === "transition") {
			this._setVendorPrefixName(name, value);

		} else {
			this._rule.style.setProperty(name, value, "");
		}
	}
}

/**
 * Defines a class for an entire CSS style sheet.
 *
 * Can be used to dynamically add CSS to the document.
 */
export class StyleSheet extends DisposerClass {
	private _element: HTMLStyleElement;

	/**
	 * Constructor.
	 *
	 * @param element  Shadow root to add the style sheet to, or `null` for the document
	 * @param text     CSS stylesheet
	 * @param nonce    Nonce for the `<style>` element, for a Content Security Policy
	 */
	constructor(element: ShadowRoot | null, text: string, nonce: string = "") {
		super();
		this._element = createStylesheet(element, text, nonce);
	}

	protected _dispose(): void {
		if (this._element.parentNode) {
			this._element.parentNode.removeChild(this._element);
		}
	}
}


/**
 * Adds a class name to an HTML or SVG element.
 *
 * @ignore Exclude from docs
 * @param element    Element
 * @param className  Class name to add
 */
export function addClass(element: HTMLElement | SVGElement, className: string): void {
	if (!element) {
		return;
	}
	if (element.classList) {
		const classes = className.split(" ");
		$array.each(classes, (name) => {
			element.classList.add(name);
		});
	}
	else {
		let currentClassName = element.getAttribute("class");
		if (currentClassName) {
			element.setAttribute("class", currentClassName.split(" ").filter((item) => {
				return item !== className;
			}).join(" ") + " " + className);
		}
		else {
			element.setAttribute("class", className);
		}
	}
}

/**
 * Removes a class name from an HTML or SVG element.
 *
 * @ignore Exclude from docs
 * @param element    Element
 * @param className  Class name to remove
 */
export function removeClass(element: HTMLElement, className: string): void {
	if (!element) {
		return;
	}
	if (element.classList) {
		element.classList.remove(className);
	}
	else {
		let currentClassName = element.getAttribute("class");
		if (currentClassName) {
			element.setAttribute("class", currentClassName.split(" ").filter((item) => {
				return item !== className;
			}).join(" "));
		}
	}
}

// /**
//  * Applies a set of styles to an element. Stores the original styles so they
//  * can be restored later.
//  *
//  * @ignore
//  * @param io      Element
//   */
// export function prepElementForDrag(dom: HTMLElement): void {

// 	// @todo: save current values

// 	// Define possible props
// 	let props = [
// 		"touchAction", "webkitTouchAction", "MozTouchAction", "MSTouchAction", "msTouchAction", "oTouchAction",
// 		"userSelect", "webkitUserSelect", "MozUserSelect", "MSUserSelect", "msUserSelect", "oUserSelect",
// 		"touchSelect", "webkitTouchSelect", "MozTouchSelect", "MSTouchSelect", "msTouchSelect", "oTouchSelect",
// 		"touchCallout", "webkitTouchCallout", "MozTouchCallout", "MSTouchCallout", "msTouchCallout", "oTouchCallout",
// 		"contentZooming", "webkitContentZooming", "MozContentZooming", "MSContentZooming", "msContentZooming", "oContentZooming",
// 		"userDrag", "webkitUserDrag", "MozUserDrag", "MSUserDrag", "msUserDrag", "oUserDrag"
// 	];
// 	for (let i = 0; i < props.length; i++) {
// 		if (props[i] in dom.style) {
// 			setStyle(dom, props[i], "none");
// 		}
// 	}

// 	// Remove iOS-specific selection;
// 	setStyle(dom, "tapHighlightColor", "rgba(0, 0, 0, 0)");

// }

// /**
//  * Restores replaced styles
//  *
//  * @ignore
//  * @param  io  Element
//  */
// export function unprepElementForDrag(dom: HTMLElement): void {

// 	// Define possible props
// 	let props = [
// 		"touchAction", "webkitTouchAction", "MozTouchAction", "MSTouchAction", "msTouchAction", "oTouchAction",
// 		"userSelect", "webkitUserSelect", "MozUserSelect", "MSUserSelect", "msUserSelect", "oUserSelect",
// 		"touchSelect", "webkitTouchSelect", "MozTouchSelect", "MSTouchSelect", "msTouchSelect", "oTouchSelect",
// 		"touchCallout", "webkitTouchCallout", "MozTouchCallout", "MSTouchCallout", "msTouchCallout", "oTouchCallout",
// 		"contentZooming", "webkitContentZooming", "MozContentZooming", "MSContentZooming", "msContentZooming", "oContentZooming",
// 		"userDrag", "webkitUserDrag", "MozUserDrag", "MSUserDrag", "msUserDrag", "oUserDrag"
// 	];
// 	for (let i = 0; i < props.length; i++) {
// 		if (props[i] in dom.style) {
// 			setStyle(dom, props[i], "");
// 		}
// 	}

// 	// Remove iOS-specific selection;
// 	setStyle(dom, "tapHighlightColor", "");

// }

/**
 * Returns `true` if the current device is running iOS.
 *
 * @return Is iOS?
 */
export function iOS(): boolean {
	return /apple/i.test(navigator.vendor) && "ontouchend" in document;
}

/**
 * Returns a safe canvas resolution for the current device.
 * Returns `1` on iOS to avoid memory issues, `undefined` otherwise.
 *
 * @return Resolution or undefined
 */
export function getSafeResolution(): number | undefined {
	return iOS() ? 1 : undefined;
}

/**
 * Converts a value that can be a number or [[Percent]] to an absolute number
 * relative to the given full value.
 *
 * @param percent  Input value (number or Percent)
 * @param full     Full reference value
 * @return Absolute value
 */
export function relativeToValue(percent: number | Percent | undefined | null, full: number): number {
	if ($type.isNumber(percent)) {
		return percent;
	} else if (percent != null && $type.isNumber(percent.value) && $type.isNumber(full)) {
		return full * percent.value;

	} else {
		return 0;
	}
}



/**
 * Returns number of decimals
 *
 * @ignore Exclude from docs
 * @param number  Input number
 * @return Number of decimals
 */
export function decimalPlaces(number: number): number {
	let match = ('' + number).match(/(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/);
	if (!match) { return 0; }
	return Math.max(0, (match[1] ? match[1].length : 0) - (match[2] ? +match[2] : 0));
}


/**
 * ============================================================================
 * STRING FORMATTING FUNCTIONS
 * ============================================================================
 * @hidden
 */

/**
 * Pads a string with additional characters to certain length.
 *
 * @param value  A numeric value
 * @param len    Result string length in characters
 * @param char   A character to use for padding
 * @return Padded value as string
 */
export function padString(value: any, len: number = 0, char: string = "0"): string {
	if (typeof value !== "string") {
		value = value.toString();
	}

	return len > value.length ? Array(len - value.length + 1).join(char) + value : value;
}

/**
 * Removes whitespace from the beginning of a string.
 *
 * @param text  Source string
 * @return Trimmed string
 */
export function trimLeft(text: string): string {
	return text.replace(/^[\s]*/, "");
}

/**
 * Removes whitespace from the end of a string.
 *
 * @param text  Source string
 * @return Trimmed string
 */
export function trimRight(text: string): string {
	return text.replace(/[\s]*$/, "");
}

/**
 * Removes whitespace from both ends of a string.
 *
 * @param text  Source string
 * @return Trimmed string
 */
export function trim(text: string): string {
	return trimLeft(trimRight(text));
}

/**
 * Truncates a string to a maximum length, appending an ellipsis.
 *
 * @param text        Source string
 * @param maxLength   Maximum character length
 * @param breakWords  Allow breaking mid-word?
 * @param ellipsis    Ellipsis string to append
 * @return Truncated string
 */
export function truncateTextWithEllipsis(text: string, maxLength: number, breakWords: boolean = false, ellipsis: string = "...") {
	if (text.length > maxLength) {
		// Find the last non-alphanumeric character before maxLength
		let lastNonAlphanumericIndex = maxLength - 1;
		while (lastNonAlphanumericIndex >= 0 && text.charAt(lastNonAlphanumericIndex).match(/\w/)) {
			lastNonAlphanumericIndex--;
		}

		if (lastNonAlphanumericIndex >= 0 && breakWords == false) {
			return text.substring(0, lastNonAlphanumericIndex + 1) + ellipsis;
		} else {
			// If no non-alphanumeric character found, truncate without breaking words
			return text.substring(0, maxLength) + ellipsis;
		}
	} else {
		return text;
	}
}

/**
 * Tries to determine format type.
 *
 * @ignore Exclude from docs
 * @param format  Format string
 * @return Format type ("string" | "number" | "date" | "duration")
 */
export function getFormat(format: string): string {

	// Undefined?
	if (typeof format === "undefined") {
		return "string";
	}

	// Cleanup and lowercase format
	format = format.toLowerCase().replace(/^\[[^\]]*\]/, "");

	// Remove style tags
	format = format.replace(/\[[^\]]+\]/, "");

	// Trim
	format = format.trim();

	// Check for any explicit format hints (i.e. /Date)
	let hints: RegExpMatchArray | null = format.match(/\/(date|number|duration)$/);

	if (hints) {
		return hints[1];
	}

	// Check for explicit hints
	if (format === "number") {
		return "number";
	}

	if (format === "date") {
		return "date";
	}

	if (format === "duration") {
		return "duration";
	}

	// Detect number formatting symbols
	if (format.match(/[#0]/)) {
		return "number";
	}

	// Detect date formatting symbols
	if (format.match(/[ymwdhnsqaxkzgtei]/)) {
		return "date";
	}

	// Nothing? Let's display as string
	return "string";
}

/**
 * Cleans up format:
 * * Strips out formatter hints
 *
 * @ignore Exclude from docs
 * @param format  Format
 * @return Cleaned format
 */
export function cleanFormat(format: string): string {
	return format.replace(/\/(date|number|duration)$/i, "");
}

/**
 * Strips all tags from the string.
 *
 * @param text  Source string
 * @return String without tags
 */
export function stripTags(text: string): string {
	return text ? text.replace(/<[^>]*>/g, "") : text;
}

/**
 * Returns the text of an HTML string: tags removed, entities such as `&amp;`
 * turned into characters. For attributes like `title` that do not parse HTML.
 *
 * @ignore
 * @param html  Source string
 * @return Plain text
 */
export function htmlToText(html: string): string {
	if (!html || (html.indexOf("<") == -1 && html.indexOf("&") == -1)) {
		return html;
	}
	// Parsed into a detached document: nothing in it runs or loads
	return new DOMParser().parseFromString(html, "text/html").documentElement.textContent || "";
}

/**
 * Strips inline formatting tags (square brackets) from the string.
 *
 * @param text  Source string
 * @return String without tags
 */
export function stripFormatTags(text: string): string {
	return text ? text.replace(/\[[^\]]*\]/g, "") : text;
}

/**
 * Replaces line breaks in a string with `". "` and removes HTML tags.
 *
 * @param text  String to convert
 * @return Converted string
 */
export function plainText(text: string): string {
	return text ? stripTags(("" + text).replace(/[\n\r]+/g, ". ")) : text;
}

/**
 * Elements that [[sanitizeHTML]] removes together with their content: they run
 * script, load other documents, restyle the whole page, or keep their content
 * as raw text that can turn into markup when the result is parsed again.
 *
 * @ignore
 */
const blockedHTMLElements: { [name: string]: boolean } = {};
$array.each(["script", "iframe", "frame", "frameset", "object", "embed", "applet", "portal", "noscript", "template", "link", "meta", "base", "form", "style", "xmp", "noembed", "noframes", "plaintext", "math", "handler", "listener"], (name) => {
	blockedHTMLElements[name] = true;
});

/**
 * SVG animation elements: removed when they animate a link or an event handler.
 *
 * @ignore
 */
const animationElements: { [name: string]: boolean } = { animate: true, set: true, animatemotion: true, animatetransform: true, animatecolor: true };

/**
 * Attributes holding a URL, checked by [[sanitizeHTML]].
 *
 * @ignore
 */
const urlAttributes: { [name: string]: boolean } = {};
$array.each(["href", "src", "action", "formaction", "data", "background", "poster", "ping", "codebase", "cite", "longdesc", "lowsrc", "dynsrc", "usemap", "manifest", "icon", "archive", "profile", "classid"], (name) => {
	urlAttributes[name] = true;
});

/**
 * URL protocols that cannot run script.
 *
 * @ignore
 */
const safeProtocols: { [name: string]: boolean } = {};
$array.each(["http", "https", "mailto", "tel", "sms", "callto", "ftp", "sftp", "file", "skype", "whatsapp", "viber", "geo", "maps", "sip", "sips", "xmpp", "matrix", "webcal"], (name) => {
	safeProtocols[name] = true;
});

/**
 * Attributes that tie a button or input to a form elsewhere on the page.
 *
 * @ignore
 */
const formAttributes: { [name: string]: boolean } = { form: true, formaction: true, formmethod: true, formtarget: true, formenctype: true, formnovalidate: true };

function safeURL(value: string, attribute: string, element: string): boolean {
	// The browser ignores control characters and whitespace when it reads the protocol
	const url = value.replace(/[\u0000- \u007F- ]/g, "").toLowerCase();
	const protocol = /^([a-z][a-z0-9+.\-]*):/.exec(url);
	if (!protocol || safeProtocols[protocol[1]]) {
		return true;
	}
	if (attribute == "src" || attribute == "poster" || attribute == "background" || element == "image" || element == "feimage") {
		// An image may also come from a blob or a data URL
		return protocol[1] == "blob" || /^data:image\/[a-z0-9.+\-]+[;,]/.test(url);
	}
	return false;
}

// The values an SVG animation sets
const animatedValues: { [name: string]: boolean } = { values: true, to: true, from: true, by: true };

// Attributes read as CSS, where url() loads a file
const cssAttributes: { [name: string]: boolean } = { style: true, fill: true, stroke: true, filter: true, mask: true, "clip-path": true, "marker-start": true, "marker-mid": true, "marker-end": true, cursor: true, values: true, to: true, from: true, by: true };

/**
 * The URLs a CSS value loads: in `url()`, and the strings of `image-set()`
 * and similar functions. `undefined` when that can't be told for sure.
 *
 * @ignore
 * @param   value  CSS value or declarations
 * @return         URLs
 */
export function cssURLs(value: string): Array<string> | undefined {
	if (value.indexOf("(") === -1) {
		return [];
	}
	// an escape or a comment can hide url(, and a line break can end a string early
	if (/\\|\/\*/.test(value) || (/[\n\r\f]/.test(value) && /["']/.test(value))) {
		return undefined;
	}
	const strings = /(?:image-set|image|cross-fade|src)\s*\(/i.test(value);
	const urls: Array<string> = [];
	value.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s"')]+))|"([^"]*)"|'([^']*)'/gi, (_match, a, b, c, d, e) => {
		if (a != null || b != null || c != null) {
			urls.push(a ?? b ?? c);
		}
		else if (strings) {
			urls.push(d ?? e);
		}
		return "";
	});
	return urls;
}

// Each URL an attribute loads or links to; undefined when that can't be told
function attributeURLs(key: string, value: string): Array<string> | undefined {
	if (key == "srcset" || key == "imagesrcset") {
		return $array.map(value.split(","), (part) => part.trim().split(/\s+/)[0]);
	}
	if (key == "ping" || key == "archive" || key == "attributionsrc") {
		return value.split(/[\s,]+/);
	}
	if (urlAttributes[key]) {
		return [value];
	}
	if (cssAttributes[key]) {
		return cssURLs(value);
	}
	return [];
}

// Cleans the attributes; false when the element has to go
function cleanAttributes(element: Element, name: string, allowURL?: (url: string) => boolean): boolean {
	const attributes = element.attributes;
	if (attributes.length > 200) {
		return false;
	}
	for (let i = attributes.length - 1; i >= 0; i--) {
		const attribute = attributes[i];
		const key = attribute.localName.toLowerCase();
		const value = attribute.value;
		let remove = key.indexOf("on") === 0 || key == "srcdoc" || formAttributes[key]
			// a name or id the document already has would replace it, e.g. `document.createElement`
			|| ((key == "id" || key == "name") && value in document)
			|| (key == "style" && /expression\s*\(|javascript:|vbscript:|(?:^|[;\s{])behavior\s*:|-moz-binding/i.test(value));
		if (!remove && animatedValues[key]) {
			// what an animation sets, whatever attribute it names
			$array.each(value.split(";"), (part) => {
				if (!safeURL(part, key, name)) {
					remove = true;
				}
			});
		}
		// a URL the page doesn't allow, when it limits them
		let refused = false;
		if (!remove && allowURL) {
			const urls = attributeURLs(key, value);
			refused = !urls;
			$array.each(urls || [], (url) => {
				if (!allowURL(url)) {
					refused = true;
				}
			});
		}
		if (!remove && ((urlAttributes[key] && !safeURL(value, key, name)) || refused)) {
			if (key == "href") {
				attribute.value = "#";
			}
			else {
				remove = true;
			}
		}
		if (remove) {
			element.removeAttributeNode(attribute);
		}
	}
	return true;
}

function cleanNode(parent: Node, allowURL?: (url: string) => boolean): void {
	// A form's own properties can be replaced by its fields, so nothing is read from one
	const nodes = Array.prototype.slice.call(parent.childNodes) as Array<Node>;
	$array.each(nodes, (node) => {
		if (node instanceof HTMLFormElement) {
			parent.removeChild(node);
		}
		else if (node.nodeType === 1) {
			const element = node as Element;
			const name = element.localName.toLowerCase();
			const target = (element.getAttribute("attributeName") || "").replace(/\s+/g, "").toLowerCase();
			if (blockedHTMLElements[name] || (animationElements[name] && (/href$/.test(target) || target.indexOf("on") === 0)) || !cleanAttributes(element, name, allowURL)) {
				parent.removeChild(element);
			}
			else {
				cleanNode(element, allowURL);
			}
		}
		else if (node.nodeType !== 3) {
			// comments and anything else that is not text
			parent.removeChild(node);
		}
	});
}

// A document without a window: nothing parsed into it loads or runs
let inertDocument: Document | undefined;

function sanitizeOnce(html: string, allowURL?: (url: string) => boolean): string {
	if (!inertDocument) {
		inertDocument = document.implementation.createHTMLDocument("");
	}
	// Parsed in a div, as the HTML goes into one on the page
	const holder = inertDocument.createElement("div");
	holder.innerHTML = html;
	cleanNode(holder, allowURL);
	return holder.innerHTML;
}

function sanitizeStable(html: string, allowURL?: (url: string) => boolean): string {
	let result = sanitizeOnce(html, allowURL);
	if (result === html) {
		// Already what parsing gives, so parsing it again gives the same
		return result;
	}
	// Parsing the result again must give the same: a change means the markup
	// would mean something else on the page, so it is cleaned again
	for (let i = 0; i < 3; i++) {
		const again = sanitizeOnce(result, allowURL);
		if (again === result) {
			return result;
		}
		result = again;
	}
	return result.replace(/</g, "&lt;");
}

// Recent results, as the same tooltip or label HTML is set again and again;
// a set of its own for each URL check
const sanitizedHTML: Map<string, string> = new Map();
const checkedHTML: WeakMap<(url: string) => boolean, Map<string, string>> = new WeakMap();

/**
 * Removes the parts of an HTML string that can run script or take over the
 * page, leaving legitimate markup intact. The string is parsed by the browser
 * into an inert document and the result is cleaned element by element:
 *
 * * `<script>`, `<iframe>`, `<object>`, `<embed>`, `<form>`, `<style>`,
 *   `<noscript>`, `<math>` and similar elements are removed together with
 *   their content;
 * * SVG `<animate>` and `<set>` elements that animate a link or an event
 *   handler are removed;
 * * event handler attributes (`onerror`, `onload`, `onclick`, ...) are removed,
 *   whatever separates them from the rest of the tag, and so are attributes
 *   that tie a button to a form elsewhere on the page;
 * * URLs are checked after the browser has decoded them: a URL with a
 *   protocol that can run script (`javascript:`, `vbscript:`, `data:` except
 *   images, ...) is removed, and a link's becomes `#`;
 * * an `id` or `name` that would replace a property of `document` is removed;
 * * inline styles that smuggle in scripts via `expression()`, `javascript:`,
 *   `behavior`, or `-moz-binding` are removed, and so are comments.
 *
 * With `allowURL`, each URL the HTML loads or links to (`src`, `srcset`,
 * `href`, `url()` in styles...) goes to it, as the browser decoded it. One it
 * refuses is removed, and a link's becomes `#`; so is a style with an escape,
 * as what it loads can't be told.
 *
 * [[Root]] applies it to the HTML it puts on the page (`html` and `labelHTML`
 * settings, HTML tooltips, modals, export menu labels, stock toolbar labels),
 * unless its `sanitizeHTML` setting is `false`.
 *
 * @since 5.19.0
 * @param   html      Source HTML
 * @param   allowURL  Whether a URL may stay
 * @return            Sanitized HTML
 */
export function sanitizeHTML(html: string, allowURL?: (url: string) => boolean): string {
	if (html == null || html === "") {
		return html;
	}
	html = "" + html;
	if (html.indexOf("<") === -1) {
		// Without a tag, entities only ever give text
		return html;
	}
	if (typeof document === "undefined") {
		return html.replace(/</g, "&lt;");
	}
	let cache = sanitizedHTML;
	if (allowURL) {
		cache = checkedHTML.get(allowURL)!;
		if (!cache) {
			cache = new Map();
			checkedHTML.set(allowURL, cache);
		}
	}
	const cached = cache.get(html);
	if (cached !== undefined) {
		return cached;
	}
	let result: string;
	try {
		result = sanitizeStable(html, allowURL);
	}
	catch (e) {
		// Markup that breaks the cleaning is shown as text
		result = html.replace(/</g, "&lt;");
	}
	if (html.length < 10000) {
		if (cache.size >= 200) {
			cache.delete(cache.keys().next().value!);
		}
		cache.set(html, result);
	}
	return result;
}

/**
 * Escapes string so it can safely be used in a Regex.
 *
 * @param value  Unescaped string
 * @return Escaped string
 */
export function escapeForRgex(value: string): string {
	return value.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}

/**
 * Adds a space before each uppercase letter, except the first character.
 * Characters without case, such as digits and spaces, count as uppercase.
 *
 * @param   str Input string
 * @return      Output string
 */
export function addSpacing(str: string): string {
	let result = "";
	for (let i = 0; i < str.length; i++) {
		const char = str.charAt(i);
		if (char.toUpperCase() == char && i != 0) {
			result += " ";
		}
		result += char;
	}
	return result;
}

/**
 * Splits the string into separate characters. Keeps RTL words non-split.
 *
 * @param   source  Input
 * @return          Split text
 */
export function splitString(source: string): string[] {
	// Regular expression to identify RTL characters
	const rtlChar = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

	// Regular expression to capture segments ending with specific Arabic characters
	const splitPattern = /([^اأدذرزو]*[اأدذرزو])/gi;

	// Split input string into array of words or characters, including whitespace
	let segments = source.split(/(\s+)/); // Split by whitespace, capturing it

	let result: string[] = [];
	segments.forEach(segment => {
		if (segment.match(/^\s+$/)) {
			// If the segment is purely whitespace
			if (segment === " ") {
				segment = "  ";
			}
			result.push(segment);
		} else if (rtlChar.test(segment)) {
			// If the segment contains RTL characters, handle special splits
			let parts = segment.split(splitPattern).filter(part => part !== '');
			// Concatenate parts processed by the split pattern directly to result
			result = result.concat(parts);
		} else {
			// Treat this segment as LTR: split into characters
			result = result.concat([...segment]);
		}
	});

	return result;
}

/**
 * ============================================================================
 * DATE-RELATED FUNCTIONS
 * ============================================================================
 * @hidden
 */

/**
 * Returns the day of the year, `1` being January 1.
 *
 * @param date  Date
 * @param utc   Read the date's UTC fields
 * @return Year day
 */
export function getYearDay(date: Date, utc: boolean = false): number {
	if (utc) {
		return Math.floor((date.getTime() - utcTime(date.getUTCFullYear(), 0, 0, 0, 0, 0, 0)) / 86400000);
	}
	const start = new Date(date.getFullYear(), 0, 0);
	const diff = (date.getTime() - start.getTime()) + ((start.getTimezoneOffset() - date.getTimezoneOffset()) * 60 * 1000);
	const oneDay = 1000 * 60 * 60 * 24;
	return Math.floor(diff / oneDay);
}

/**
 * Returns the ISO 8601 week number of a date: weeks start on Monday, and
 * week 1 is the one with the year's first Thursday.
 *
 * @param date  Date
 * @param utc   Read the date's UTC fields
 * @return Week number
 */
export function getWeek(date: Date, utc: boolean = false): number {
	const d = utc ? new Date(utcTime(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0)) : new Date(utcTime(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0));
	const day = d.getUTCDay() || 7;
	d.setUTCDate(d.getUTCDate() + 4 - day);
	const firstDay = new Date(utcTime(d.getUTCFullYear(), 0, 1, 0, 0, 0, 0));
	return Math.ceil((((d.getTime() - firstDay.getTime()) / 86400000) + 1) / 7);
}

/**
 * Returns the year that the ISO 8601 week of the date belongs to. Around
 * January 1 it can differ from the calendar year.
 *
 * @param date  Date
 * @param utc   Read the date's UTC fields
 * @return Year of week
 * @since 5.3.0
 */
export function getWeekYear(date: Date, utc: boolean = false): number {
	const d = utc ? new Date(utcTime(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0)) : new Date(utcTime(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0));
	const day = d.getUTCDay() || 7;
	d.setUTCDate(d.getUTCDate() + 4 - day);
	return d.getUTCFullYear();
}

/**
 * Returns a week number in the month.
 *
 * @param date  Source Date
 * @param utc   Assume UTC dates?
 * @return Week number in month
 */
export function getMonthWeek(date: Date, utc: boolean = false): number {
	const firstWeek = getWeek(utc ? new Date(utcTime(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0)) : new Date(date.getFullYear(), date.getMonth(), 1), utc);
	let currentWeek = getWeek(date, utc);
	if (currentWeek == 1) {
		currentWeek = 53;
	}
	return currentWeek - firstWeek + 1;
}

/**
 * Returns a year day out of the given week number.
 *
 * @param week     Week
 * @param year     Year
 * @param weekday  Weekday
 * @param utc      Assume UTC dates
 * @return Day in a year
 */
export function getDayFromWeek(week: number, year: number, weekday: number = 1, utc: boolean = false): number {
	let date = new Date(year, 0, 4, 0, 0, 0, 0);
	if (utc) {
		date.setUTCFullYear(year);
	}
	let day = week * 7 + weekday - ((date.getDay() || 7) + 3);
	return day;
}

/**
 * Returns 12-hour representation out of the 24-hour hours.
 *
 * @param hours  24-hour number
 * @param base   Number the hours start from: `1` (default) gives 1-12, `0` gives 0-11
 * @return 12-hour number
 */
export function get12Hours(hours: number, base?: number): number {
	if (hours > 12) {
		hours -= 12;
	}
	else if (hours === 0) {
		hours = 12;
	}
	return base != null ? hours + (base - 1) : hours;
}

/**
 * Returns a string name of the time zone.
 *
 * @param date      Date object
 * @param long      Should return long ("Pacific Standard Time") or short abbreviation ("PST")
 * @param savings   Include information if it's in daylight savings mode
 * @param utc       Assume UTC dates
 * @param timezone  IANA time zone name to use instead of the browser's
 * @return Time zone name
 */
export function getTimeZone(date: Date, long: boolean = false, savings: boolean = false, utc: boolean = false, timezone?: string): string {
	if (utc) {
		return long ? "Coordinated Universal Time" : "UTC";
	}
	else if (timezone) {
		const d1 = date.toLocaleString("en-US", { timeZone: timezone });
		const d2 = date.toLocaleString("en-US", { timeZone: timezone, timeZoneName: long ? "long" : "short" });
		return trim(d2.substr(d1.length));
	}
	let wotz = date.toLocaleString("UTC");
	let wtz = date.toLocaleString("UTC", { timeZoneName: long ? "long" : "short" }).substr(wotz.length);
	//wtz = wtz.replace(/[+-]+[0-9]+$/, "");
	if (savings === false) {
		wtz = wtz.replace(/ (standard|daylight|summer|winter) /i, " ");
	}
	return trim(wtz);
}

/**
 * Returns the UTC offset in minutes for a given timezone, positive west of
 * UTC, as with `Date.getTimezoneOffset()`.
 *
 * @param timezone    IANA timezone identifier
 * @param targetDate  Date to check offset for; January 1, 2012 if not set
 * @return Offset in minutes
 */
export function getTimezoneOffset(timezone: string, targetDate?: Date): number {
	const date = targetDate || new Date(Date.UTC(2012, 0, 1, 0, 0, 0, 0));
	const utcDate = new Date(date.toLocaleString("en-US", { timeZone: "UTC" }));
	const tzDate = new Date(date.toLocaleString("en-US", { timeZone: timezone }));
	return (tzDate.getTime() - utcDate.getTime()) / 6e4 * -1;
}


/**
 * Capitalizes the first letter of a string.
 *
 * @param text  Source string
 * @return Capitalized string
 */
export function capitalizeFirst(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}


/**
 * ============================================================================
 * COLOR UTILS
 * ============================================================================
 */


/**
 * Represents an interface for an object that represents an RGB color.
 */
export interface iRGB {
	r: number;
	g: number;
	b: number;
	a?: number;
}

/**
 * Represents an interface for an object that represents an HSL color.
 */
export interface iHSL {
	h: number;
	s: number;
	l: number;
	a?: number;
}

/**
 * Represents an interface for an object that represents an HSV color.
 */
export interface iHSV {
	h: number;
	s: number;
	v: number;
	a?: number;
}

/**
 * The functions below are taken and adapted from Garry Tan's blog post:
 * http://axonflux.com/handy-rgb-to-hsl-and-rgb-to-hsv-color-model-c
 *
 * The further attributions go mjijackson.com, which now seems to be defunct.
 */


/**
 * Converts an HSL color to RGB: `h`, `s` and `l` from `0` to `1` in, `r`, `g`
 * and `b` from `0` to `255` out. Alpha is not carried over.
 *
 * Function adapted from:
 * http://axonflux.com/handy-rgb-to-hsl-and-rgb-to-hsv-color-model-c
 *
 * @param color  HSL color
 * @return The RGB representation
 */
export function hslToRgb(color: iHSL): iRGB {
	let r, g, b;
	let h = color.h;
	let s = color.s;
	let l = color.l;

	if (s == 0) {
		r = g = b = l; // achromatic
	} else {
		let hue2rgb = function hue2rgb(p: number, q: number, t: number) {
			if (t < 0) { t += 1; }
			if (t > 1) { t -= 1; }
			if (t < 1 / 6) { return p + (q - p) * 6 * t; }
			if (t < 1 / 2) { return q; }
			if (t < 2 / 3) { return p + (q - p) * (2 / 3 - t) * 6; }
			return p;
		}

		let q = l < 0.5 ? l * (1 + s) : l + s - l * s;
		let p = 2 * l - q;
		r = hue2rgb(p, q, h + 1 / 3);
		g = hue2rgb(p, q, h);
		b = hue2rgb(p, q, h - 1 / 3);
	}

	return {
		r: Math.round(r * 255),
		g: Math.round(g * 255),
		b: Math.round(b * 255)
	};
}

/**
 * Converts an RGB color to HSL: `r`, `g` and `b` from `0` to `255` in, `h`,
 * `s` and `l` from `0` to `1` out. Alpha is not carried over.
 *
 * Function adapted from:
 * http://axonflux.com/handy-rgb-to-hsl-and-rgb-to-hsv-color-model-c
 *
 * @param color  RGB color
 * @return The HSL representation
 */
export function rgbToHsl(color: iRGB): iHSL {
	let r = color.r / 255;
	let g = color.g / 255;
	let b = color.b / 255;
	let max = Math.max(r, g, b);
	let min = Math.min(r, g, b);
	let h = 0;
	let s = 0;
	let l = (max + min) / 2;

	if (max === min) {
		h = s = 0; // achromatic

	} else {
		let d = max - min;

		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

		switch (max) {
			case r: h = (g - b) / d + (g < b ? 6 : 0); break;
			case g: h = (b - r) / d + 2; break;
			case b: h = (r - g) / d + 4; break;
		}

		h /= 6;
	}

	return {
		h: h,
		s: s,
		l: l,
	};
}


/**
 * Converts HSV to HSL.
 *
 * https://en.wikipedia.org/wiki/HSL_and_HSV#HSV_to_HSL
 */
export function hsvToHsl(hsv: iHSV): iHSL {
	const l = hsv.v * (1 - (hsv.s / 2));

	const s =
		(l === 0 || l === 1
			? 0
			: (hsv.v - l) / Math.min(l, 1 - l));

	return {
		h: hsv.h,
		s,
		l,
		a: hsv.a,
	};
}


/**
 * Converts HSL to HSV.
 *
 * https://en.wikipedia.org/wiki/HSL_and_HSV#HSL_to_HSV
 */
export function hslToHsv(hsl: iHSL): iHSV {
	const v = hsl.l + (hsl.s * Math.min(hsl.l, 1 - hsl.l));

	const s =
		(v === 0
			? 0
			: 2 * (1 - (hsl.l / v)));

	return {
		h: hsl.h,
		s,
		v,
		a: hsl.a,
	};
}


/**
 * Returns a color lightened by `percent`, from `-1` to `1`: `0.2` moves each
 * channel 20% of the way to `255`. A negative value darkens it toward `0`.
 *
 * @param rgb      Reference color
 * @param percent  Amount, from `-1` to `1`
 * @return New color
 */
export function lighten(rgb: $type.Optional<iRGB>, percent: number): $type.Optional<iRGB> {
	if (rgb) {
		return {
			r: Math.max(0, Math.min(255, rgb.r + getLightnessStep(rgb.r, percent))),
			g: Math.max(0, Math.min(255, rgb.g + getLightnessStep(rgb.g, percent))),
			b: Math.max(0, Math.min(255, rgb.b + getLightnessStep(rgb.b, percent))),
			a: rgb.a
		};

	} else {
		// TODO is this correct ?
		return rgb;
	}
};

/**
 * Gets lightness step.
 *
 * @param value    Value
 * @param percent  Percent
 * @return Step
 */
export function getLightnessStep(value: number, percent: number): number {
	let base = percent > 0 ? 255 - value : value;
	return Math.round(base * percent);
}

/**
 * Returns a color brightened by `percent`, from `-1` to `1`. Unlike
 * `lighten()`, it adds the same amount to every channel.
 *
 * @param rgb      Source color
 * @param percent  Amount, from `-1` to `1`
 * @return New color
 */
export function brighten(rgb: $type.Optional<iRGB>, percent: number): $type.Optional<iRGB> {
	if (rgb) {
		let base = Math.min(Math.max(rgb.r, rgb.g, rgb.b), 230);
		//let base = Math.max(rgb.r, rgb.g, rgb.b);
		let step = getLightnessStep(base, percent);
		return {
			r: Math.max(0, Math.min(255, Math.round(rgb.r + step))),
			g: Math.max(0, Math.min(255, Math.round(rgb.g + step))),
			b: Math.max(0, Math.min(255, Math.round(rgb.b + step))),
			a: rgb.a
		};

	} else {
		// TODO is this correct ?
		return rgb;
	}
};

/**
 * Returns brightness step.
 *
 * @ignore Exclude from docs
 * @param value    Value
 * @param percent  Percent
 * @return Step
 */
export function getBrightnessStep(_value: number, percent: number): number {
	let base = 255; //percent > 0 ? 255 - value : value;
	return Math.round(base * percent);
}

/**
 * Returns `true` if color is "light", for example to pick dark text to go on
 * it.
 *
 * @param color  Source color
 * @return Light?
 */
export function isLight(color: iRGB): boolean {
	return ((color.r * 299) + (color.g * 587) + (color.b * 114)) / 1000 >= 128;
}

/**
 * Returns `rgb` with its saturation set to `saturation`, from `0` (grey) to
 * `1`. The value replaces the color's saturation; `1` returns `rgb`
 * unchanged.
 *
 * @param rgb         Base color
 * @param saturation  Saturation (0-1)
 * @return New color
 */
export function saturate(rgb: $type.Optional<iRGB>, saturation: number): $type.Optional<iRGB> {
	if (rgb === undefined || saturation == 1) {
		return rgb;
	}

	let hsl = rgbToHsl(rgb);
	hsl.s = saturation;
	return hslToRgb(hsl);
}

/**
 * Returns `lightAlternative` or `darkAlternative`, whichever contrasts more
 * with `color`.
 *
 * @param  color             Base color
 * @param  lightAlternative  Light option
 * @param  darkAlternative   Dark option
 * @return New color
 */
export function alternativeColor(color: iRGB, lightAlternative: iRGB = { r: 255, g: 255, b: 255 }, darkAlternative: iRGB = { r: 0, g: 0, b: 0 }): iRGB {
	let light = lightAlternative;
	let dark = darkAlternative;
	if (isLight(darkAlternative)) {
		light = darkAlternative;
		dark = lightAlternative;
	}
	return isLight(color) ? dark : light;
}

/**
 * @ignore
 */
export function mergeTags(tags1: string[] | undefined, tags2: string[]): string[] {
	if (!tags1) {
		tags1 = [];
	}
	return [...tags1, ...tags2].filter((value, index, self) => {
		return self.indexOf(value) === index;
	});
}

/**
 * @ignore
 */
export function sameBounds(a: IBounds, b?: IBounds): boolean {
	if (!b) {
		return false;
	}
	if (a.left != b.left) {
		return false
	}
	if (a.right != b.right) {
		return false
	}
	if (a.top != b.top) {
		return false
	}
	if (a.bottom != b.bottom) {
		return false
	}
	return true;
}

/**
 * A class name as words, e.g. "PieSeries" as "Pie series".
 *
 * @ignore
 */
export function classNameWords(className: string): string {
	const words = className.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
	return words.charAt(0).toUpperCase() + words.slice(1);
}
