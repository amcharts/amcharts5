# Hierarchy Charts — Treemap, Sunburst, Force-Directed

> **As a JSON config:** see `references/json.md`. The settings below go into each object's `"settings"` there.


## Required imports

### ES modules
```ts
import * as am5 from "@amcharts/amcharts5";
import * as am5hierarchy from "@amcharts/amcharts5/hierarchy";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";
import am5themes_ResponsiveMax from "@amcharts/amcharts5/themes/ResponsiveMax";
```

### CDN
```html
<script src="https://cdn.amcharts.com/lib/5/index.js"></script>
<script src="https://cdn.amcharts.com/lib/5/hierarchy.js"></script>
<script src="https://cdn.amcharts.com/lib/5/themes/Animated.js"></script>
<script src="https://cdn.amcharts.com/lib/5/themes/ResponsiveMax.js"></script>
```

From an npm CDN (AI sandboxes, strict CSPs), the same files are under `https://cdn.jsdelivr.net/npm/@amcharts/amcharts5@5.25.1/dist/`, one pinned version for all: see index.md "Plain HTML, no bundler".

## Data structure (shared by all hierarchy types)

```js
var data = [{
  name: "Root",
  children: [{
    name: "Category A",
    children: [
      { name: "Item A1", value: 100 },
      { name: "Item A2", value: 80 }
    ]
  }, {
    name: "Category B",
    children: [
      { name: "Item B1", value: 60 },
      { name: "Item B2", value: 40 }
    ]
  }]
}];

// Set on series:
series.data.setAll(data);
```

## Series types

| Class | Use for | Module |
|-------|---------|--------|
| `am5hierarchy.Treemap` | Nested rectangles showing proportions | hierarchy |
| `am5hierarchy.ForceDirected` | Force-directed bubble/node graph | hierarchy |
| `am5hierarchy.Sunburst` | Concentric ring chart (hierarchical pie) | hierarchy |
| `am5hierarchy.Pack` | Packed circles (bubble chart) | hierarchy |
| `am5hierarchy.Partition` | Rectangular partition layout | hierarchy |
| `am5hierarchy.Tree` | Traditional tree layout (org charts) | hierarchy |
| `am5hierarchy.VoronoiTreemap` | Voronoi-based treemap | hierarchy |

## Treemap

```js
const root = am5.Root.new("chartdiv");
root.setThemes([am5themes_Animated.new(root), am5themes_ResponsiveMax.new(root)]);

const container = root.container.children.push(am5.Container.new(root, {
  width: am5.percent(100),
  height: am5.percent(100),
  layout: root.verticalLayout
}));

const series = container.children.push(am5hierarchy.Treemap.new(root, {
  valueField: "value",
  categoryField: "name",
  childDataField: "children",
  initialDepth: 2,           // levels opened below topDepth on load: here depths 1–3
  topDepth: 1,               // hide root node (start from first children)
  layoutAlgorithm: "squarify",  // "squarify" | "binary" | "slice" | "dice" | "sliceDice"
  nodePaddingOuter: 4,
  nodePaddingInner: 4
}));

// Configure rectangle appearance
series.rectangles.template.setAll({
  strokeWidth: 2,
  stroke: am5.color(0xffffff),
  cornerRadiusTL: 4,
  cornerRadiusTR: 4,
  cornerRadiusBL: 4,
  cornerRadiusBR: 4
});

// Tooltip
series.nodes.template.set("tooltipText", "{category}: [bold]{sum}[/]");

// Labels
series.labels.template.setAll({
  text: "{category}",
  fontSize: 14
});

series.data.setAll(data);
series.set("selectedDataItem", series.dataItems[0]);  // after the data: the BreadcrumbBar shows the root, topDepth hides it
series.appear(1000);
```

### Group headers (parent labels above the children)

`nodePaddingTop` is room inside every parent tile above its children, so it can hold the group's name. A parent's label is centred by default, behind its children. Move a tile's label into the band while that tile's children are showing. This keeps a named band on the tile you drilled into, and centred labels on collapsed tiles. Add it before `series.data.setAll()`: template adapters reach only the labels made after them.

```js
series.set("nodePaddingTop", 20);   // header band in every parent tile; drop nodePaddingOuter from the block above, it overrides this

function isOpen(label) {            // the tile's children are showing
  var di = label.dataItem;
  return !!(di && di.get("children") && !di.get("disabled"));
}
series.labels.template.adapters.add("y", function (y, label) { return isOpen(label) ? 0 : y; });
series.labels.template.adapters.add("centerY", function (cy, label) { return isOpen(label) ? 0 : cy; });
```

Drilled views scale the band with the zoom. With `topDepth: 1`, the hidden root's own band stays as an empty strip above the top level. `nodePaddingOuter` overrides `nodePaddingTop`. Docs: https://docs.amcharts.com/v5/charts/hierarchy/treemap/#parent-node-headers.

## Force-Directed Tree

```js
const series = container.children.push(am5hierarchy.ForceDirected.new(root, {
  valueField: "value",
  categoryField: "name",
  childDataField: "children",
  idField: "name",               // for cross-linking
  linkWithField: "linkWith",     // optional: cross-link nodes
  minRadius: 20,
  maxRadius: 80,
  initialFrames: 200,            // frames of physics simulation
  centerStrength: 0.5,
  manyBodyStrength: -15,
  topDepth: 1
}));

// Circle appearance
series.circles.template.setAll({
  fillOpacity: 0.8,
  strokeWidth: 2,
  stroke: am5.color(0xffffff)
});

// Labels
series.labels.template.setAll({
  text: "{category}",
  fill: am5.color(0xffffff),
  fontSize: 12
});

// Links between nodes
series.links.template.setAll({
  strokeWidth: 1,
  strokeOpacity: 0.5
});

// Outer circles (parent nodes indicator)
series.outerCircles.template.setAll({
  strokeWidth: 2,
  strokeDasharray: [4, 4]
});

series.data.setAll(data);
```

On `ForceDirected`, `nodePadding` (default `0`) is room in pixels kept free around each node (its collision radius is its radius + `nodePadding`), so neighbours stay at least twice that apart. It is not the `Sankey` `nodePadding`, which is a real gap between nodes.

Changing `manyBodyStrength`, `centerStrength`, or a link's `distance`/`strength` takes effect after the layout has settled — no need to re-set the data to apply new forces.

## Sunburst

```js
const series = container.children.push(am5hierarchy.Sunburst.new(root, {
  valueField: "value",
  categoryField: "name",
  childDataField: "children",
  radius: am5.percent(95),
  innerRadius: am5.percent(20),   // hole in center
  // startAngle: -90,              // default: -90
  // endAngle: 270                 // default: 270 (full circle)
}));

series.nodes.template.set("tooltipText", "{category}: [bold]{sum}[/]");
series.labels.template.set("forceHidden", true);  // hide labels if crowded

series.data.setAll(data);
```

`Sunburst` ignores `singleBranchOnly` — drilling down always collapses the other branches (they would overlap the zoomed one), so don't set it.

## Pack (Packed Circles)

```js
const series = container.children.push(am5hierarchy.Pack.new(root, {
  valueField: "value",
  categoryField: "name",
  childDataField: "children",
  nodePadding: 5
}));

series.circles.template.setAll({
  fillOpacity: 0.7,
  strokeWidth: 2,
  stroke: am5.color(0xffffff)
});

series.data.setAll(data);
```

## Tree

```js
const series = container.children.push(am5hierarchy.Tree.new(root, {
  valueField: "value",
  categoryField: "name",
  childDataField: "children",
  orientation: "horizontal",   // "horizontal" | "vertical"
  topDepth: 0
}));

series.circles.template.setAll({
  radius: 15,
  fillOpacity: 0.9
});

series.links.template.setAll({
  strokeWidth: 2,
  strokeOpacity: 0.5
});

series.labels.template.setAll({
  text: "{category}",
  fontSize: 12
});

series.data.setAll(data);
```

## Partition

```js
const series = container.children.push(am5hierarchy.Partition.new(root, {
  valueField: "value",
  categoryField: "name",
  childDataField: "children",
  orientation: "horizontal",   // "horizontal" | "vertical"
  initialDepth: 3
}));

series.rectangles.template.setAll({
  strokeWidth: 1,
  stroke: am5.color(0xffffff)
});

series.data.setAll(data);
```

## VoronoiTreemap

**Note:** VoronoiTreemap has NO `.rectangles` property. Unlike `Treemap` (which has `series.rectangles.template`), VoronoiTreemap renders organic polygon cells. Style via `series.nodes.template` and its children.

```js
const series = container.children.push(am5hierarchy.VoronoiTreemap.new(root, {
  valueField: "value",
  categoryField: "name",
  childDataField: "children",
  initialDepth: 2,
  topDepth: 1
}));

series.data.setAll(data);
```

## Flat data with parentField (database-friendly)

Instead of nested `children` arrays, use flat data with `id` and `parentId` fields:

```js
const series = container.children.push(am5hierarchy.Treemap.new(root, {
  valueField: "value",
  categoryField: "name",
  childDataField: "children",  // still required
  parentIdField: "parentId",   // enables flat data
  idField: "id"
}));

// Flat data (e.g., from a database query)
series.data.setAll([
  { id: "root", name: "Root", children: [] },
  { id: "a", name: "Group A", parentId: "root", children: [] },
  { id: "b", name: "Group B", parentId: "root", children: [] },
  { id: "a1", name: "Item A1", parentId: "a", value: 100 },
  { id: "a2", name: "Item A2", parentId: "a", value: 60 },
  { id: "b1", name: "Item B1", parentId: "b", value: 80 }
]);
```

## Common configuration

### Node colors
```js
// From color set (automatic)
series.get("colors").set("colors", [
  am5.color(0x095256), am5.color(0x087f8c),
  am5.color(0x5aaa95), am5.color(0x86a873)
]);

// Per-node via data + templateField
// { name: "A", value: 100, nodeSettings: { fill: am5.color(0xff0000) } }
// series.nodes.template.set("templateField", "nodeSettings");
```

### Drill-down (built-in for Treemap, Sunburst)
Clicking a node zooms into its children. Configure with:
```js
series.set("topDepth", 1);       // hide root
series.set("initialDepth", 2);   // levels opened below topDepth on load
series.set("downDepth", 1);      // how many levels to reveal on drill-down
```

`initialDepth` counts the levels opened below `topDepth`: with `topDepth: 1`, `initialDepth: 1` draws depths 1 and 2, and `initialDepth: 2` draws depths 1–3. On a Treemap the deepest drawn level covers its parents, so only its tiles show. `initialDepth` works without `selectedDataItem`, but still call `series.set("selectedDataItem", series.dataItems[0])` after `data.setAll()`. Without it a `BreadcrumbBar` stays empty, and `topDepth` doesn't hide the root node. Docs: https://docs.amcharts.com/v5/charts/hierarchy/#tree-depth.

A click selects the clicked node itself. On a Treemap that shows nested levels, a click on an inner tile drills straight to that tile, two levels from the top view. `downDepth` and `upDepth` don't change which node is selected. For one level per click, replace the built-in click:

```js
series.nodes.template.set("toggleKey", "none");   // turn off the built-in click
series.nodes.template.events.on("click", function (ev) {
  var selected = series.get("selectedDataItem");
  var di = ev.target.dataItem;
  if (di === selected) {                           // the open node's own header band: up a level
    if (di.get("parent")) series.selectDataItem(di);   // selecting the open node again opens its parent
    return;
  }
  while (di && di.get("parent") !== selected) di = di.get("parent");   // climb to a child of the open node
  if (di && di.get("children")) series.selectDataItem(di);
});
```

Add it before `series.data.setAll()` (template events reach only the nodes made after them), and set `selectedDataItem` after the data (see above). The way back up is a click on the open tile's header band, so give it one (`nodePaddingTop`, "Group headers"). Docs: https://docs.amcharts.com/v5/charts/hierarchy/hierarchy-drill-down/#drilling-one-level-per-click.

### Breadcrumbs (for navigation)

amCharts 5 provides a built-in `BreadcrumbBar` component for hierarchy navigation:

```js
// unshift: before the series in the container's vertical layout, so above the chart
const breadcrumbs = container.children.unshift(am5hierarchy.BreadcrumbBar.new(root, {
  series: series
}));
```

### Events on hierarchy nodes

```js
// Node click
series.nodes.template.events.on("click", function(ev) {
  var data = ev.target.dataItem.dataContext;
  console.log("Clicked:", data.name);
});

// Data validated (after render)
series.events.on("datavalidated", function() {
  console.log("Hierarchy rendered");
});
```

**Keyboard:** focusable nodes in a `focusableGroup` are one TAB stop; arrow keys move between them even though nodes are draggable, and SHIFT + arrow keys drag them. Nodes with children get `aria-expanded` (the `ariaExpanded` setting).

## Zoomable / pannable hierarchy — `SerialChartContainer`

`am5.SerialChartContainer` (exported from the **`am5` root module**, not `am5hierarchy`) is a directly usable `SerialChart` whose `seriesContainer` sits inside a `ZoomableContainer`, so a large `ForceDirected`, `Tree` or `Pack` can be wheel-zoomed and dragged. Prefer it over hand-wrapping the chart in `am5.ZoomableContainer` — it round-trips through `ChartSerializer` with its `zoomTools` wired up. A manual `ZoomableContainer`'s `contents` are saved, but a `ZoomTools` added to it comes back pointing at a copy and must be re-targeted after `parse()`.

```js
const chart = root.container.children.push(am5.SerialChartContainer.new(root, {
  zoomTools: am5.ZoomTools.new(root, {})      // optional +/−/home buttons, target is wired automatically
}));

const series = chart.series.push(am5hierarchy.ForceDirected.new(root, {
  valueField: "value",
  categoryField: "name",
  childDataField: "children"
}));
series.data.setAll(data);

chart.zoomableContainer.setAll({ maxZoomLevel: 8 });   // the ZoomableContainer holding the series
```

Bullets on series inside a `SerialChartContainer` are drawn, and flow-chart (`Sankey`/`Chord`/`ArcDiagram`) bullets are placed correctly inside one.

## Disposal

In a React, Vue, Angular, Svelte or React Native app, use amCharts' framework package, which disposes the root with the component (index.md, "Frameworks"). Otherwise dispose the root when the component goes away:

```js
root.dispose();
```


---

# amCharts 5 Hierarchy Charts — Working Examples

## Example 1: Treemap

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Treemap</title>
  <script src="https://cdn.amcharts.com/lib/5/index.js"></script>
  <script src="https://cdn.amcharts.com/lib/5/hierarchy.js"></script>
  <script src="https://cdn.amcharts.com/lib/5/themes/Animated.js"></script>
  <script src="https://cdn.amcharts.com/lib/5/themes/ResponsiveMax.js"></script>
  <style>#chartdiv { width: 100%; height: 500px; }</style>
</head>
<body>
  <div id="chartdiv"></div>
  <script>
    var root = am5.Root.new("chartdiv");
    root.setThemes([am5themes_Animated.new(root), am5themes_ResponsiveMax.new(root)]);

    var container = root.container.children.push(am5.Container.new(root, {
      width: am5.percent(100),
      height: am5.percent(100),
      layout: root.verticalLayout
    }));

    var series = container.children.push(am5hierarchy.Treemap.new(root, {
      valueField: "value",
      categoryField: "name",
      childDataField: "children",
      initialDepth: 2,
      topDepth: 1,
      layoutAlgorithm: "squarify",
      nodePaddingOuter: 4,
      nodePaddingInner: 2
    }));

    series.rectangles.template.setAll({
      strokeWidth: 2,
      stroke: am5.color(0xffffff),
      cornerRadiusTL: 3, cornerRadiusTR: 3,
      cornerRadiusBL: 3, cornerRadiusBR: 3
    });

    series.nodes.template.set("tooltipText", "{category}: {sum}");
    series.labels.template.setAll({ text: "{category}", fontSize: 13 });

    series.data.setAll([{
      name: "Root",
      children: [{
        name: "Technology",
        children: [
          { name: "Smartphones", value: 500 },
          { name: "Laptops", value: 380 },
          { name: "Tablets", value: 220 },
          { name: "Wearables", value: 150 }
        ]
      }, {
        name: "Media",
        children: [
          { name: "Streaming", value: 350 },
          { name: "Gaming", value: 280 },
          { name: "Music", value: 180 },
          { name: "News", value: 90 }
        ]
      }, {
        name: "Finance",
        children: [
          { name: "Banking", value: 300 },
          { name: "Insurance", value: 200 },
          { name: "Investing", value: 250 }
        ]
      }]
    }]);

    series.appear(1000);
  </script>
</body>
</html>
```

## Example 2: Force-directed tree

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Force-Directed Tree</title>
  <script src="https://cdn.amcharts.com/lib/5/index.js"></script>
  <script src="https://cdn.amcharts.com/lib/5/hierarchy.js"></script>
  <script src="https://cdn.amcharts.com/lib/5/themes/Animated.js"></script>
  <script src="https://cdn.amcharts.com/lib/5/themes/ResponsiveMax.js"></script>
  <style>#chartdiv { width: 100%; height: 600px; }</style>
</head>
<body>
  <div id="chartdiv"></div>
  <script>
    var root = am5.Root.new("chartdiv");
    root.setThemes([am5themes_Animated.new(root), am5themes_ResponsiveMax.new(root)]);

    var container = root.container.children.push(am5.Container.new(root, {
      width: am5.percent(100),
      height: am5.percent(100),
      layout: root.verticalLayout
    }));

    var series = container.children.push(am5hierarchy.ForceDirected.new(root, {
      valueField: "value",
      categoryField: "name",
      childDataField: "children",
      minRadius: 15,
      maxRadius: 60,
      initialFrames: 200,
      topDepth: 1,
      centerStrength: 0.3,
      manyBodyStrength: -10
    }));

    series.circles.template.setAll({
      fillOpacity: 0.85,
      strokeWidth: 2,
      stroke: am5.color(0xffffff)
    });

    series.labels.template.setAll({
      text: "{category}",
      fill: am5.color(0xffffff),
      fontSize: 11,
      oversizedBehavior: "truncate",
      maxWidth: 80
    });

    series.outerCircles.template.setAll({
      strokeDasharray: [3, 3],
      strokeOpacity: 0.3
    });

    series.nodes.template.set("tooltipText", "{category}: {value}");

    series.data.setAll([{
      name: "Team", value: 0,
      children: [{
        name: "Engineering", value: 0,
        children: [
          { name: "Frontend", value: 8 },
          { name: "Backend", value: 12 },
          { name: "DevOps", value: 5 },
          { name: "QA", value: 4 }
        ]
      }, {
        name: "Product", value: 0,
        children: [
          { name: "Design", value: 6 },
          { name: "Research", value: 3 },
          { name: "PM", value: 4 }
        ]
      }, {
        name: "Business", value: 0,
        children: [
          { name: "Sales", value: 10 },
          { name: "Marketing", value: 7 },
          { name: "Support", value: 8 }
        ]
      }]
    }]);

    series.appear(1000);
  </script>
</body>
</html>
```

## Example 3: Sunburst chart

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Sunburst</title>
  <script src="https://cdn.amcharts.com/lib/5/index.js"></script>
  <script src="https://cdn.amcharts.com/lib/5/hierarchy.js"></script>
  <script src="https://cdn.amcharts.com/lib/5/themes/Animated.js"></script>
  <script src="https://cdn.amcharts.com/lib/5/themes/ResponsiveMax.js"></script>
  <style>#chartdiv { width: 100%; height: 600px; }</style>
</head>
<body>
  <div id="chartdiv"></div>
  <script>
    var root = am5.Root.new("chartdiv");
    root.setThemes([am5themes_Animated.new(root), am5themes_ResponsiveMax.new(root)]);

    var container = root.container.children.push(am5.Container.new(root, {
      width: am5.percent(100),
      height: am5.percent(100)
    }));

    var series = container.children.push(am5hierarchy.Sunburst.new(root, {
      valueField: "value",
      categoryField: "name",
      childDataField: "children",
      radius: am5.percent(95),
      innerRadius: am5.percent(15)
    }));

    series.nodes.template.set("tooltipText", "{category}: {sum}");
    series.labels.template.set("forceHidden", true);

    series.data.setAll([{
      name: "Revenue",
      children: [{
        name: "Products",
        children: [
          { name: "SaaS", value: 450 },
          { name: "On-Premise", value: 120 },
          { name: "Mobile", value: 200 }
        ]
      }, {
        name: "Services",
        children: [
          { name: "Consulting", value: 180 },
          { name: "Training", value: 80 },
          { name: "Support", value: 160 }
        ]
      }, {
        name: "Licensing",
        children: [
          { name: "Enterprise", value: 300 },
          { name: "SMB", value: 150 }
        ]
      }]
    }]);

    series.appear(1000);
  </script>
</body>
</html>
```
