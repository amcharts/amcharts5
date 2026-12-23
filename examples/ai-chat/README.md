# Chart chat: amCharts 5 with Claude

A page with a chart and a chat box. Ask for a chart of your numbers, then for
changes: "make the bars green", "add a legend", "show it as a pie". Claude
writes the chart as an amCharts JSON config and changes it with small edits;
the page checks each one for mistakes before drawing it.

It uses the amCharts AI Kit (`@amcharts/amcharts5/plugins/ai`):

- `plugins/ai-server.mjs` on the server: the tool definitions and the
  instructions for the model.
- `plugins/ai.js` in the page: `LiveChart`, which draws the configs and applies
  the changes with undo, and `runTool`, which runs each tool Claude calls.

The kit also gives its tool definitions in the formats of the OpenAI APIs and
MCP (`getTools("openai")`); this example and our tests use Claude.

## Run it

It needs Node.js and amCharts 5.26.0 or later.

```
npm install
ANTHROPIC_API_KEY=... npm start
```

In PowerShell, set the key with `$env:ANTHROPIC_API_KEY="..."`, then run
`npm start`.

Then open http://localhost:8080. Instead of the key you can sign in once with
Anthropic's CLI, `ant auth login`. The API is paid by the token; the server
prints the tokens of each request.

## How it works

1. The page sends the conversation to the server (`POST /chat`).
2. The server adds the instructions and the tools, and sends it to Claude
   (`server.mjs`). It keeps no state.
3. When Claude calls a tool, such as `create_chart` or `update_chart`, the page
   runs it on the chart with `runTool` and sends the answer back. If the
   checker finds a mistake, nothing is drawn: the answer lists the mistakes,
   and Claude fixes them and calls the tool again.
4. When Claude answers with text only, the turn is over.

The conversation keeps Claude's replies exactly as they came back, including
their thinking blocks: the API needs them unchanged.

## Before using it in a product

- Keep the conversation on your server, tied to the signed-in user, instead
  of taking it from the page. This example takes it from the page to stay
  short, and listens only on this computer.
- This server refuses requests from other sites and other host names, takes
  only the kinds of message the page sends, and runs one request at a time.
  A product also needs sign-in and a limit on how much each user can send.
- Treat what the model writes as untrusted: text it reads (your data, a
  user's message, a web page) can steer it. `LiveChart` builds configs in the
  JSON plugin's safe mode, so they can't run script, and refuses very large or
  deeply nested ones. Pictures, map images and links may come only from the
  page's own site, so the model can't send data elsewhere through them; list
  other sites in `LiveChart`'s `allowedUrls` setting, such as a map tile
  server. HTML from a config stays inside the chart, where it can still show
  any text. Give the page a Content Security Policy as well, allowing images and connections only from your own
  sites (`img-src`, `connect-src`). The checker finds mistakes; it isn't a
  security control.
- The page loads the chart types the model is likely to use. Load the ones
  your product needs; a config that names a type that isn't loaded gets an
  error, which goes back to the model.
- Your data goes to the model in the conversation. Send it only where your
  users have agreed to that. The AI Kit itself sends nothing: only your server
  talks to the model provider.
