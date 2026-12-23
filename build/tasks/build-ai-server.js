// Writes plugins/ai-server.mjs: the AI plugin's checker, changes, tool
// definitions and instructions as plain ES modules that Node and other
// servers load without a bundler. LiveChart stays out: it needs a page.
const { mkdirSync, readFileSync, writeFileSync } = require("fs");
const { join } = require("path");

const FILES = ["Model", "Schema", "Check", "Patch", "Tools"];

const ENTRY = `export { checkConfig, closest } from "./ai-server/Check.mjs";
export { Model } from "./ai-server/Model.mjs";
export { schema } from "./ai-server/Schema.mjs";
export { applyPatch, mergePatch, PatchError } from "./ai-server/Patch.mjs";
export { getTools, toolDefinitions, instructions } from "./ai-server/Tools.mjs";
`;

const TYPES = `export { checkConfig, closest, Model, schema, applyPatch, mergePatch, PatchError, getTools, toolDefinitions, instructions } from "./ai.js";
export type { ICheckOptions, ICheckResult, IPart, Schema, IPatchOperation, IToolDefinition, ToolFormat } from "./ai.js";
`;

module.exports = async (state, output) => {
	const ts = require("typescript");
	const input = state.path("src", ".internal", "plugins", "ai");
	const dir = join(output, "plugins", "ai-server");

	mkdirSync(dir, { recursive: true });

	for (const name of FILES) {
		const source = readFileSync(join(input, name + ".ts"), "utf8");
		const { outputText } = ts.transpileModule(source, {
			fileName: name + ".ts",
			compilerOptions: {
				module: ts.ModuleKind.ESNext,
				target: ts.ScriptTarget.ES2018,
				importHelpers: false,
			},
		});
		// Node needs the file extension in relative imports
		const code = outputText.replace(/(from\s+["']\.\/[A-Za-z]+)(["'])/g, "$1.mjs$2");
		writeFileSync(join(dir, name + ".mjs"), code);
	}

	writeFileSync(join(output, "plugins", "ai-server.mjs"), ENTRY);
	writeFileSync(join(output, "plugins", "ai-server.d.mts"), TYPES);
};
