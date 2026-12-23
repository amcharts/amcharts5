import { cssURLs, sanitizeHTML } from "../../core/util/Utils";

/**
 * An address in a config that the page doesn't allow.
 */
export interface IOutsideUrl {

	/**
	 * Where it is in the config, such as `refs[0].s.settings.src`.
	 */
	at: string;

	/**
	 * The address.
	 */
	url: string;
}

// A string that is a whole address of a file or a page, also in the forms browsers accept
const LOADS = /^(?:(?:https?|ftp|wss?|file):|[\\/]{2})/i;

/**
 * A check for the addresses a chart may load pictures from and link to: the
 * page's own site, `data:` images, and what `allowed` lists. An entry is an
 * address that allowed ones start with, such as
 * `"https://cdn.example.com/flags/"`, or a scheme such as `"https:"`.
 *
 * @param   doc      The page's document
 * @param   allowed  Other addresses; `"*"` allows any
 * @return           The check, or `undefined` if any address is allowed
 */
export function urlCheck(doc: Document, allowed: Array<string> = []): ((url: string) => boolean) | undefined {
	if (allowed.indexOf("*") !== -1) {
		return undefined;
	}
	const base = doc.baseURI;
	const page = doc.location ? doc.location.href : base;
	// The page's own site, and its base URL's, which its relative addresses go to
	const own: Array<string> = [];
	[page, base].forEach((href) => {
		try {
			const origin = new URL(href).origin;
			if (origin !== "null" && own.indexOf(origin) === -1) {
				own.push(origin);
			}
		}
		catch (e) {
		}
	});
	const local = /^file:/i.test(page);

	const schemes: Array<string> = [];
	const prefixes: Array<{ origin: string, path: string }> = [];
	allowed.forEach((entry) => {
		if (/^[a-z][a-z0-9+.\-]*:$/i.test(entry)) {
			schemes.push(entry.toLowerCase());
			return;
		}
		try {
			const url = new URL(entry);
			if (url.origin !== "null") {
				prefixes.push({ origin: url.origin, path: url.pathname });
			}
		}
		catch (e) {
		}
	});

	return (value: string): boolean => {
		let url: URL;
		try {
			url = new URL(value, base);
		}
		catch (e) {
			return false;
		}
		const protocol = url.protocol;
		if (schemes.indexOf(protocol) !== -1) {
			return true;
		}
		if (protocol == "data:") {
			return /^data:image\//i.test(url.href);
		}
		if (protocol == "file:") {
			// a file on another computer is fetched over the network
			return local && url.host === "";
		}
		const origin = url.origin;
		if (origin === "null") {
			return false;
		}
		if (own.indexOf(origin) !== -1) {
			return true;
		}
		return prefixes.some((prefix) => prefix.origin === origin && (prefix.path === "/" || url.pathname === prefix.path || url.pathname.indexOf(prefix.path.replace(/\/?$/, "/")) === 0));
	};
}

/**
 * The addresses in a config that a check refuses: pictures (`src` and
 * `nightSrc`), strings that are a whole address, such as a link in a data
 * row, `url()` in a setting such as a cursor, and what HTML in the config
 * loads or links to.
 *
 * Runs in a browser: HTML is read with its parser.
 *
 * @param   config  Config
 * @param   check   A check from `urlCheck()`
 * @return          The refused addresses, each once
 */
export function outsideUrls(config: unknown, check: (url: string) => boolean): Array<IOutsideUrl> {
	const found: Array<IOutsideUrl> = [];
	const seen: { [url: string]: boolean } = {};
	const add = (at: string, url: string) => {
		if (!seen[url]) {
			seen[url] = true;
			found.push({ at: at.replace(/^\./, "") || "(top)", url });
		}
	};
	// Walked without recursion, as a config can nest deep
	const stack: Array<[unknown, string, string]> = [[config, "", ""]];
	while (stack.length) {
		const [value, at, key] = stack.pop()!;
		if (typeof value == "string") {
			// what the browser leaves out when it reads an address
			const plain = value.replace(/[\t\n\r]/g, "").replace(/^[\u0000- ]+|[\u0000- ]+$/g, "");
			if ((key == "src" || key == "nightSrc" || (LOADS.test(plain) && !/\s/.test(plain))) && !check(value)) {
				add(at, value);
			}
			else if (/url\s*\(|image-set\s*\(/i.test(value) && value.indexOf("<") === -1) {
				const urls = cssURLs(value);
				if (!urls) {
					add(at, value);
				}
				else {
					urls.forEach((url) => {
						if (!check(url)) {
							add(at, url);
						}
					});
				}
			}
			if (value.indexOf("<") !== -1) {
				let named = false;
				const checked = sanitizeHTML(value, (url) => {
					const ok = check(url);
					if (!ok) {
						add(at, url);
						named = true;
					}
					return ok;
				});
				// a style that can't be read safely is dropped without a URL to name
				if (!named && checked !== sanitizeHTML(value)) {
					add(at, value);
				}
			}
		}
		else if (Array.isArray(value)) {
			for (let i = value.length - 1; i >= 0; i--) {
				stack.push([value[i], `${at}[${i}]`, ""]);
			}
		}
		else if (value && typeof value == "object") {
			const keys = Object.keys(value);
			for (let i = keys.length - 1; i >= 0; i--) {
				stack.push([(value as any)[keys[i]], `${at}.${keys[i]}`, keys[i]]);
			}
		}
	}
	return found;
}
