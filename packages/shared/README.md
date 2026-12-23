# amCharts 5

JavaScript and TypeScript charts and maps for the web: line, column, area and
candlestick charts, pies and funnels, geographic maps, stock charts, Gantt
charts, treemaps and other hierarchies, Sankey and chord diagrams, radars and
gauges, timelines, word clouds and Venn diagrams.

<p>
<a href="https://github.com/amcharts/amcharts5/tree/master/examples/shared/stock-chart"><img src="https://raw.githubusercontent.com/amcharts/amcharts5/master/examples/thumbs/stock-chart.webp" width="24%" alt="Stock chart with volume and a toolbar"></a>
<a href="https://github.com/amcharts/amcharts5/tree/master/examples/shared/map-satellite-globe"><img src="https://raw.githubusercontent.com/amcharts/amcharts5/master/examples/thumbs/map-satellite-globe.webp" width="24%" alt="Globe with satellite imagery"></a>
<a href="https://github.com/amcharts/amcharts5/tree/master/examples/shared/hierarchy-sunburst"><img src="https://raw.githubusercontent.com/amcharts/amcharts5/master/examples/thumbs/hierarchy-sunburst.webp" width="24%" alt="Sunburst"></a>
<a href="https://github.com/amcharts/amcharts5/tree/master/examples/shared/flow-sankey"><img src="https://raw.githubusercontent.com/amcharts/amcharts5/master/examples/thumbs/flow-sankey.webp" width="24%" alt="Sankey diagram"></a>
<a href="https://github.com/amcharts/amcharts5/tree/master/examples/shared/gantt-multilevel"><img src="https://raw.githubusercontent.com/amcharts/amcharts5/master/examples/thumbs/gantt-multilevel.webp" width="24%" alt="Gantt chart"></a>
<a href="https://github.com/amcharts/amcharts5/tree/master/examples/shared/map-pixel-map"><img src="https://raw.githubusercontent.com/amcharts/amcharts5/master/examples/thumbs/map-pixel-map.webp" width="24%" alt="Pixel map"></a>
<a href="https://github.com/amcharts/amcharts5/tree/master/examples/shared/gauge-bands"><img src="https://raw.githubusercontent.com/amcharts/amcharts5/master/examples/thumbs/gauge-bands.webp" width="24%" alt="Gauge with colored bands"></a>
<a href="https://github.com/amcharts/amcharts5/tree/master/examples/shared/xy-stacked-column"><img src="https://raw.githubusercontent.com/amcharts/amcharts5/master/examples/thumbs/xy-stacked-column.webp" width="24%" alt="Stacked column chart"></a>
</p>

Each picture links to its example's code.

[Demos](https://www.amcharts.com/demos/) |
[Documentation](https://docs.amcharts.com/v5/) |
[Class reference](https://docs.amcharts.com/v5/reference/) |
[Changelog](https://github.com/amcharts/amcharts5/blob/master/packages/shared/CHANGELOG.md) |
[Download](https://www.amcharts.com/download/)


## Install

With npm, for a project that uses a bundler:

```
npm install @amcharts/amcharts5
```

The type definitions come with it, and need TypeScript 5.0 or later. When you
bundle it yourself, keep code splitting on. The export plugin loads its PDF,
Excel and annotation code only when needed, and so do the parts that can reach
it: the stock toolbar's drawing and indicator controls, `<am5-chart>` and the
JSON plugin. A single-file bundle with any of them, or with the whole stock
module kept (e.g. assigned to `window`), takes that code in up front, about
1 MB more gzipped; a stock chart without those controls does not.

Maps need map files (geodata), which are a separate package:
[npm](https://www.npmjs.com/package/@amcharts/amcharts5-geodata),
[GitHub](https://github.com/amcharts/amcharts5-geodata),
[zip](https://www.amcharts.com/download/).


## Plain HTML, no bundler

With script tags, from the amCharts CDN or from the files in the
[zip download](https://www.amcharts.com/download/):

```html
<script src="https://cdn.amcharts.com/lib/5/index.js"></script>
<script src="https://cdn.amcharts.com/lib/5/xy.js"></script>
<script src="https://cdn.amcharts.com/lib/5/themes/Animated.js"></script>
<script src="https://cdn.amcharts.com/lib/5/themes/ResponsiveMax.js"></script>
```

The npm package has the same files in `dist/`, so a page can also load them
from `node_modules/@amcharts/amcharts5/dist/` or from an npm CDN such as
jsDelivr or unpkg:

```html
<script src="https://cdn.jsdelivr.net/npm/@amcharts/amcharts5@5.26.0/dist/index.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@amcharts/amcharts5@5.26.0/dist/xy.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@amcharts/amcharts5@5.26.0/dist/themes/Animated.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@amcharts/amcharts5@5.26.0/dist/themes/ResponsiveMax.js"></script>
```

Load every file from the same version, with plain script tags (not
`type="module"`). The parts loaded on first use, such as the export plugin's
PDF and Excel code, come from the `deps/` folder beside `index.js`, wherever it
is served from. `dist/geodata/worldLow.js` is the world map
(`am5geodata_worldLow`); other maps are in the geodata package's `dist/`, on
unpkg (jsDelivr does not serve a package that large).


## A first chart

The page needs an element with a height:

```html
<div id="chartdiv" style="width: 100%; height: 500px;"></div>
```

```js
import * as am5 from "@amcharts/amcharts5";
import * as am5xy from "@amcharts/amcharts5/xy";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";
import am5themes_ResponsiveMax from "@amcharts/amcharts5/themes/ResponsiveMax";

const root = am5.Root.new("chartdiv");

root.setThemes([
  am5themes_Animated.new(root),
  am5themes_ResponsiveMax.new(root)
]);

const chart = root.container.children.push(am5xy.XYChart.new(root, {}));

const xAxis = chart.xAxes.push(am5xy.CategoryAxis.new(root, {
  categoryField: "country",
  renderer: am5xy.AxisRendererX.new(root, {})
}));

const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, {
  renderer: am5xy.AxisRendererY.new(root, {})
}));

const series = chart.series.push(am5xy.ColumnSeries.new(root, {
  xAxis: xAxis,
  yAxis: yAxis,
  categoryXField: "country",
  valueYField: "visits"
}));

const data = [
  { country: "France", visits: 1114 },
  { country: "Germany", visits: 1322 },
  { country: "Spain", visits: 711 },
  { country: "Italy", visits: 984 }
];

xAxis.data.setAll(data);
series.data.setAll(data);
```

With script tags the code is the same without the four `import` lines: each
file makes its module a global of the same name (`am5`, `am5xy`,
`am5themes_Animated`, `am5themes_ResponsiveMax`). ResponsiveMax fits the chart
to the space it gets, down to a phone.


## React, Vue, Angular and Svelte

Each has a package. It creates the chart with the component and disposes it
with it, works with server rendering (Next.js, Nuxt, SvelteKit, Angular SSR)
because it loads the library in the browser only, and takes a chart written in
code or a JSON config:

| Framework | Package | A chart in code | A chart from a JSON config |
|---|---|---|---|
| React | [`@amcharts/amcharts5-react`](https://github.com/amcharts/amcharts5/tree/master/integrations/react) | `useAmChart(setup, deps)` | `<AmChart config={config} />` |
| Vue | [`@amcharts/amcharts5-vue`](https://github.com/amcharts/amcharts5/tree/master/integrations/vue) | `useAmChart(templateRef, setup)` | `<AmChart :config="config" />` |
| Angular | [`@amcharts/amcharts5-angular`](https://github.com/amcharts/amcharts5/tree/master/integrations/angular) | `<div [amChart]="setup">` | `<am5-chart [config]="config">` |
| Svelte | [`@amcharts/amcharts5-svelte`](https://github.com/amcharts/amcharts5/tree/master/integrations/svelte) | `<div {@attach attachAmChart(setup)}>` | `<am5-chart {@attach attachAmChartConfig({ config })}>` |

For React Native, [`@amcharts/amcharts5-react-native`](https://github.com/amcharts/amcharts5/tree/master/integrations/react-native)
draws the chart in a WebView, from a JSON config (`<AmChart config={config} />`)
or from chart code given as a string (`<AmChart code={code} data={data} />`).

Each package's README has a full example. Without a package, create the chart
when the component is mounted and call `root.dispose()` when it is removed;
there are guides for
[React](https://docs.amcharts.com/v5/getting-started/integrations/react/),
[Angular](https://docs.amcharts.com/v5/getting-started/integrations/angular/),
[Vue](https://docs.amcharts.com/v5/getting-started/integrations/vue/),
[Next.js](https://docs.amcharts.com/v5/getting-started/integrations/next-js/)
and [others](https://docs.amcharts.com/v5/getting-started/integrations/).


## Chart types

| Charts | Module | Script file |
|---|---|---|
| [XY](https://docs.amcharts.com/v5/charts/xy-chart/): line, area, column, bar, scatter, candlestick | `@amcharts/amcharts5/xy` | `xy.js` |
| [Pie and sliced](https://docs.amcharts.com/v5/charts/percent-charts/): pie, donut, funnel, pyramid | `@amcharts/amcharts5/percent` | `percent.js` |
| [Map](https://docs.amcharts.com/v5/charts/map-chart/) | `@amcharts/amcharts5/map` | `map.js` |
| [Stock](https://docs.amcharts.com/v5/charts/stock/) | `@amcharts/amcharts5/stock` | `stock.js` |
| [Gantt](https://docs.amcharts.com/v5/charts/gantt/) | `@amcharts/amcharts5/gantt` | `gantt.js` |
| [Hierarchy](https://docs.amcharts.com/v5/charts/hierarchy/): treemap, sunburst, force-directed, tree, pack | `@amcharts/amcharts5/hierarchy` | `hierarchy.js` |
| [Flow](https://docs.amcharts.com/v5/charts/flow-charts/): Sankey, chord, arc diagram | `@amcharts/amcharts5/flow` | `flow.js` |
| [Radar and gauges](https://docs.amcharts.com/v5/charts/radar-chart/) | `@amcharts/amcharts5/radar` | `radar.js` |
| [Timeline](https://docs.amcharts.com/v5/charts/timeline/): serpentine, spiral, curve | `@amcharts/amcharts5/timeline` | `timeline.js` |
| [Word cloud](https://docs.amcharts.com/v5/charts/word-cloud/) | `@amcharts/amcharts5/wc` | `wc.js` |
| [Venn](https://docs.amcharts.com/v5/charts/venn/) | `@amcharts/amcharts5/venn` | `venn.js` |

Stock, Gantt, radar and timeline charts are built on XY charts: with script
tags, load `xy.js` before them. Gantt also needs `plugins/colorPicker.js`.

Also in the library:

* Maps: globes and flat maps, satellite images with day and night, pixel maps,
  and map files for the world, continents, countries and their regions.
* Stock charts: over 30 indicators, drawing tools, comparing stocks and period
  selectors.
* [Export](https://docs.amcharts.com/v5/concepts/exporting/): PNG, JPG,
  SVG, PDF, CSV, XLSX, JSON and HTML, and printing.
* [31 themes](https://docs.amcharts.com/v5/concepts/themes/), among them
  dark, colorblind-friendly and responsive ones.
* [Accessibility](https://docs.amcharts.com/v5/concepts/accessibility/):
  keyboard navigation and screen reader support.


## Examples

About 80 examples come with the library, one small chart each.

* In the zip download, open `examples/index.html`: a gallery where every
  example runs above its source.
* In the npm package they are sources: `examples/<name>/index.ts`, indexed in
  `examples/README.md` and `examples/examples.json`.
* More, and bigger ones, are in the [demos](https://www.amcharts.com/demos/)
  on the website.


## Charts from JSON, and SVG

A chart can be described as [a JSON config](https://docs.amcharts.com/v5/concepts/serializing/)
and built with `JsonParser`, and a running chart can be saved as one. Most
examples come with their config.

A config is read as data, so one from users or another site cannot run script
on the page. A config of your own that reaches further needs `trusted: true`
in the parse settings.

The `<am5-chart>` element builds a chart from a config with no chart code at
all, which suits plain pages, frameworks and tools that only take HTML:

```html
<script src="https://cdn.amcharts.com/lib/5/index.js"></script>
<script src="https://cdn.amcharts.com/lib/5/plugins/json.js"></script>
<script src="https://cdn.amcharts.com/lib/5/element.js"></script>
<script src="https://cdn.amcharts.com/lib/5/percent.js"></script>
<script src="https://cdn.amcharts.com/lib/5/themes/Animated.js"></script>
<script src="https://cdn.amcharts.com/lib/5/themes/ResponsiveMax.js"></script>

<am5-chart themes="Animated ResponsiveMax" style="height: 400px" src="chart.json"></am5-chart>
```

The config comes from `src`, from a `config` attribute, or from the `config`
property. With script tags, load `plugins/json.js` before `element.js`, and
the file of every chart type the config uses; with npm, `import "@amcharts/amcharts5/element";` defines the element,
the chart types load by themselves, and themes are given as classes:
`element.themes = [am5themes_Animated, am5themes_ResponsiveMax]`. A theme with settings is a pair,
`[am5themes_Adaptive, { baseColor: "#4150a0" }]` (in the attribute, JSON:
`themes='["Animated", ["Adaptive", { "baseColor": "#4150a0" }]]'`). A config
names its geodata and locale (`"geoJSON": "am5geodata_worldLow"`), which are
globals with script tags; with npm, give them in `resources`:
`element.resources = { am5geodata_worldLow }`. Once the chart is built,
`element.root` and `element.chart` hold it; `element.whenReady()` returns a
promise of it, and the element dispatches `ready` (or `error`).

Charts are drawn on canvas. To draw one as SVG instead, create its root with
`am5.Root.new("chartdiv", { renderer: am5.SVGRenderer })`.


## Using amCharts with AI coding agents

This section is about agents that write your code. For an AI assistant inside
your own product, see [the next section](#charts-from-your-own-ai-assistant).

The library carries what an agent needs, so that it works from these files and
not from what it remembers:

* `AGENTS.md`: the rules that are most often broken, and where to look.
* `docs/`: a reference for every chart type.
* `examples/`: working code to start from.

To make an agent use them, add this to your project's `AGENTS.md` or
`CLAUDE.md`:

```md
## amCharts 5

This project uses amCharts 5 (`@amcharts/amcharts5`). Its API is not the
amCharts 4 API, and it may be newer than what you remember.

Before writing chart code, read `node_modules/@amcharts/amcharts5/AGENTS.md`
and follow it.
```

With the script files, point it at the `AGENTS.md` in the amCharts folder
instead.

amCharts also runs a hosted [MCP server](https://docs.amcharts.com/v5/ai/mcp/)
with the docs, the API reference, 290+ working examples and the map files, at
`https://mcp.amcharts.com/mcp`. No account or key is needed:

* Claude (claude.ai, the Desktop app and Claude Code): install the
  [amCharts 5 plugin](https://claude.ai/customize/plugins/id/88417dfb-479c-409d-8571-796c3a299aac%40anthropic-plugin-directory), which adds
  this server and a short skill that uses it. In Claude Code:
  `/plugin install amcharts-5@anthropic-plugin-directory`.
* The server alone: in Claude, add [amCharts 5 from the Connectors Directory](https://claude.ai/directory/amcharts);
  in Claude Code, `claude mcp add --transport http amcharts5 https://mcp.amcharts.com/mcp`.
* Cursor, VS Code, Windsurf and other MCP clients: add the URL above, or run
  it locally with `npx -y @amcharts/amcharts5-mcp`.

There is also a [skill](https://github.com/amcharts/amcharts5-skill) for
coding agents, amCharts 5 is on [Context7](https://context7.com/amcharts/amcharts5),
and there is [more about amCharts and AI](https://docs.amcharts.com/v5/ai/).


## Charts from your own AI assistant

If your product has an AI assistant, the amCharts AI Kit
(`@amcharts/amcharts5/plugins/ai`) lets it make and change charts for your
users. It is part of the library at no extra cost, under the same license: the
logo rule is the same as for any chart.

It gives the model its tools and instructions, checks what the model writes and
tells it the mistakes in plain words, and draws the chart with undo. Charts are
built as data, not code: a config can't run script, and loads pictures and
links only from your own site unless you allow others.

The kit calls no AI service and sends nothing anywhere. Your server talks to
the model provider you choose. Tool definitions come in the formats of the
Claude API, the OpenAI APIs and MCP; we test with Claude.

This is not the MCP server above: that one helps coding agents write amCharts
code. The kit runs inside your product.

See "An AI assistant that makes charts" in `AGENTS.md`, and
[`examples/ai-chat`](https://github.com/amcharts/amcharts5/tree/master/examples/ai-chat),
a working chat with Claude. It needs Node.js and an Anthropic API key, and is
not in the npm package.


## License

If you have a commercial amCharts 5 license, this software is covered by your
license, which supersedes any other license bundled with this package.

If you don't have a commercial license, the use of this software is covered by
a freeware license. See the included LICENSE file. The license is also
[available online](https://github.com/amcharts/amcharts5/blob/master/packages/shared/LICENSE).

In short: the free license allows use in any project, commercial ones
included, as long as the amCharts logo stays on the charts and the LICENSE file
stays with the files. It does not allow selling the library or distributing it
on its own. The LICENSE file has the exact terms, and
[commercial licenses](https://www.amcharts.com/pricing/) cover what it
does not.


## Support

Found a bug, or have a question? Open an
[issue on GitHub](https://github.com/amcharts/amcharts5/issues): anyone can,
and the amCharts team monitors them.

Guaranteed support comes with the amPlus subscription.
[Getting support](https://www.amcharts.com/support/support-info/get-support/)
explains how to contact us with a subscription, and where else to ask without
one.

Anything else: contact@amcharts.com.


## More

* [amCharts 5 changelog](https://github.com/amcharts/amcharts5/blob/master/packages/shared/CHANGELOG.md),
  also in this package as `CHANGELOG.md`
* [Documentation changelog](https://docs.amcharts.com/v5/changelog/)
* [Creating translations](https://docs.amcharts.com/v5/concepts/locales/creating-translations/)
* [Source code on GitHub](https://github.com/amcharts/amcharts5)
