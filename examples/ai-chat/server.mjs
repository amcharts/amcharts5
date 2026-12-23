// A chat that builds and changes an amCharts chart with Claude.
//
// The server holds the API key and talks to Claude. The page holds the chart
// and runs the tools Claude calls on it (see index.html).
//
//   ANTHROPIC_API_KEY=... node server.mjs   then open http://localhost:8080
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { getTools, instructions } from "@amcharts/amcharts5/plugins/ai-server.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;

// The library's script files, served to the page at /amcharts5/
const LIB = resolve(process.env.AMCHARTS_DIR || join(HERE, "node_modules", "@amcharts", "amcharts5", "dist"));

// The page this server sends is its only client: requests from other sites,
// or for another host name (DNS rebinding), are refused
const HOSTS = ["localhost", "127.0.0.1", `localhost:${PORT}`, `127.0.0.1:${PORT}`];
const ORIGINS = HOSTS.map((host) => `http://${host}`);

// What a conversation from the page may hold
const MAX_BODY = 5e6;
const MAX_MESSAGES = 200;
const BLOCKS = {
	user: ["text", "tool_result"],
	assistant: ["text", "thinking", "redacted_thinking", "tool_use"],
};

const client = new Anthropic();
const tools = getTools("anthropic");

// One request to Claude. The page sends the whole conversation each time and
// runs the tools itself, so this server keeps no state.
async function chat(messages) {
	const response = await client.beta.messages.create({
		model: "claude-opus-5-5",
		max_tokens: 16000,
		thinking: { type: "adaptive" },
		output_config: { effort: "medium" },
		// If Claude declines a request, the API retries it on another model
		betas: ["server-side-fallback-2026-07-01"],
		fallbacks: "default",
		// Caches the instructions, tools and earlier turns between requests
		cache_control: { type: "ephemeral" },
		system: instructions,
		tools,
		messages,
	});
	const usage = response.usage;
	console.log(`Tokens: ${usage.input_tokens} in, ${usage.cache_read_input_tokens || 0} read from cache, ${usage.cache_creation_input_tokens || 0} cached, ${usage.output_tokens} out`);
	return { content: response.content, stop_reason: response.stop_reason, usage };
}

// Only what the page itself sends: text from the person and tool results from
// the page, and Claude's own replies
function checkMessages(messages) {
	if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES) {
		throw new Error(`Send 1 to ${MAX_MESSAGES} messages.`);
	}
	for (const message of messages) {
		const blocks = message && BLOCKS[message.role];
		if (!Array.isArray(blocks)) {
			throw new Error(`A message's role is "user" or "assistant".`);
		}
		if (typeof message.content === "string") {
			continue;
		}
		if (!Array.isArray(message.content) || !message.content.every((block) => block && blocks.includes(block.type) && textOnly(block))) {
			throw new Error(`A ${message.role} message holds only ${blocks.join(", ")} blocks.`);
		}
	}
}

function textOnly(block) {
	return block.type !== "tool_result" || block.content === undefined || typeof block.content === "string"
		|| (Array.isArray(block.content) && block.content.every((part) => part && part.type === "text"));
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };

async function readBody(req) {
	let size = 0;
	const chunks = [];
	for await (const chunk of req) {
		size += chunk.length;
		if (size > MAX_BODY) {
			throw new Error("The conversation is too long.");
		}
		chunks.push(chunk);
	}
	return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function sendFile(res, path) {
	try {
		const body = await readFile(path);
		res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" });
		res.end(body);
	}
	catch {
		res.writeHead(404);
		res.end();
	}
}

function send(res, status, body) {
	res.writeHead(status, { "content-type": "application/json" });
	res.end(JSON.stringify(body));
}

// One request to Claude at a time
let busy = false;

async function handle(req, res) {
	if (!HOSTS.includes(req.headers.host)) {
		return send(res, 403, { error: "Open the page at http://localhost:" + PORT });
	}
	const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);

	if (req.method === "POST" && path === "/chat") {
		// A page on another site can't send JSON here without asking first, and
		// this server never says yes
		if (!ORIGINS.includes(req.headers.origin) || !/^application\/json\b/.test(req.headers["content-type"] || "")) {
			return send(res, 403, { error: "Only the chat page can send messages." });
		}
		if (busy) {
			return send(res, 429, { error: "Wait for the answer to the last message." });
		}
		busy = true;
		try {
			const { messages } = await readBody(req);
			checkMessages(messages);
			send(res, 200, await chat(messages));
		}
		catch (error) {
			send(res, error instanceof Anthropic.APIError ? 502 : 400, { error: error.message });
		}
		finally {
			busy = false;
		}
	}
	else if (path === "/") {
		await sendFile(res, join(HERE, "index.html"));
	}
	else if (path.startsWith("/amcharts5/")) {
		const file = resolve(LIB, "." + path.slice("/amcharts5".length));
		if (file.startsWith(LIB + sep)) {
			await sendFile(res, file);
		}
		else {
			res.writeHead(404);
			res.end();
		}
	}
	else {
		res.writeHead(404);
		res.end();
	}
}

const server = createServer(async (req, res) => {
	try {
		await handle(req, res);
	}
	catch {
		// A malformed request, such as an address that can't be decoded
		if (!res.headersSent) {
			res.writeHead(400);
		}
		res.end();
	}
});

// Only this computer can reach the example
server.listen(PORT, "127.0.0.1", () => {
	console.log(`Open http://localhost:${PORT}`);
});
