/** Each color, in light and in dark pages. */
const colors = {
  ink: ["#191919", "#efefef"],
  "ink-2": ["#666", "#a3a3a3"],
  line: ["#d5d5d5", "#444"],
  field: ["#f1f1f1", "#2a2a2a"],
  surface: ["#fff", "#191919"],
  s1: ["#257de0", "#338ced"],
  s2: ["#f47230", "#e76624"],
  core: ["#00b894", "#00a888"],
  bad: ["#d03b3b", "#eb6263"],
  good: ["#008a17", "#0aac23"],
};

/** The colors as CSS variables, for files that do not belong to a page. */
export const palette = (isDark: boolean): string =>
  Object.entries(colors)
    .map(([name, pair]) => `--${name}:${pair[Number(isDark)]};`)
    .join("");

/** The same variables, but following the `color-scheme` of the element. */
const adaptivePalette = Object.entries(colors)
  .map(([name, [light, dark]]) => `--${name}:light-dark(${light},${dark});`)
  .join("");

/** Rules for the drawing. They are also embedded in the exported SVG. */
export const drawingCss = `
text{font:13px system-ui,sans-serif;fill:var(--ink)}
.name{font-weight:600;font-size:15px}
.sub{fill:var(--ink-2);font-size:12px}
.triangle{fill:var(--field);stroke:var(--line);stroke-width:1.5}
.border{stroke:var(--ink-2);stroke-width:1;stroke-dasharray:3 4;fill:none;opacity:.6}
.core{fill:var(--core);fill-opacity:.25;stroke:var(--core);stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}
.possible{fill:var(--core);fill-opacity:.1;stroke:var(--core);stroke-width:1.5;stroke-dasharray:5 5;stroke-linejoin:round}
.zone{fill:var(--bad);fill-opacity:.13}
.region{fill:var(--s1);fill-opacity:.3;stroke:var(--s1);stroke-width:2.5;stroke-linejoin:round}
.region.thin{fill:none;stroke-width:7;stroke-linecap:round}
.limit{stroke:var(--s2);stroke-width:2.5;fill:none}
.trail{stroke:var(--ink-2);stroke-width:2;fill:none;stroke-linejoin:round}
.edge{fill:none;stroke:var(--ink-2);stroke-width:1.5;stroke-linejoin:round}.edge.hidden{stroke-dasharray:3 4;opacity:.6}
.plane{fill:var(--s1);fill-opacity:.12;stroke:var(--s1);stroke-width:1.5;stroke-linejoin:round}
.facet,.slice{fill:var(--core);stroke:var(--core);stroke-linejoin:round;stroke-linecap:round}
.facet.back{fill-opacity:.1;stroke-opacity:.35}.slice{fill-opacity:.5;stroke-width:2.5}
.halo{paint-order:stroke;stroke:var(--surface);stroke-width:4px;stroke-linejoin:round}
.order{fill:var(--s2)}
.mark{stroke:var(--surface);stroke-width:2}
.rim{fill:none;stroke:var(--surface);stroke-width:7}
.knob{fill:none;stroke:var(--ink);stroke-width:3.5}
.ring{fill:none;stroke:var(--ink);stroke-width:1.5;opacity:.35}`;

export const pageCss = (theme: "auto" | "light" | "dark") => `
:host{display:block;${theme === "auto" ? "" : `color-scheme:${theme};`}${adaptivePalette}}
*{box-sizing:border-box}
.root{display:grid;grid-template-columns:minmax(300px,1.35fr) minmax(250px,1fr);gap:8px 28px;font:14px/1.45 system-ui,sans-serif;color:var(--ink);align-items:start}
.root.plain{grid-template-columns:1fr}
.root.four{grid-template-columns:1fr 1fr}.root.four>*{min-width:0}.across{grid-column:1/-1}
.four h3{margin-top:0}.choice>span{align-self:center}
.solid{touch-action:pan-y;cursor:grab;border-radius:6px}.solid:active{cursor:grabbing}.solid:focus{outline:none}.solid:focus-visible{outline:2px solid var(--s1)}
.amount{margin:0 0 6px;font-weight:600}
.reach{position:relative;height:5px;margin:0 8px}.reach div{position:absolute;height:100%;min-width:3px;border-radius:3px;background:var(--core)}
.figure{min-width:0}
svg{display:block;width:100%;height:auto;touch-action:none;user-select:none;-webkit-user-select:none;overflow:visible}
${drawingCss}
.handle{cursor:grab;outline:none}.handle:active{cursor:grabbing}
.handle:focus-visible .ring{opacity:1;stroke-width:2.5}
.status{display:flex;gap:8px;min-height:3em;margin:4px 0 0}
.icon{flex:none;width:20px;height:20px;border-radius:50%;color:var(--surface);background:var(--good);display:grid;place-items:center;font-size:12px;font-weight:700}
.bad .icon{background:var(--bad)}.doubt .icon{background:var(--s2)}
.legend{display:flex;flex-wrap:wrap;gap:4px 16px;margin:6px 0 0;padding:0;list-style:none;color:var(--ink-2);font-size:13px}
.legend li{display:flex;align-items:center;gap:6px}
.key{width:11px;height:11px;border-radius:50%}
.key.diamond{border-radius:1px;transform:rotate(45deg) scale(.85)}
.key.ring{background:none!important;border:3px solid var(--ink)}
.key.area{border-radius:3px;opacity:.6}.key.possible{opacity:.25}
h3{font-size:13px;font-weight:600;margin:14px 0 6px}.side>h3:first-child{margin-top:0}
.row{display:grid;grid-template-columns:minmax(64px,auto) 1fr 64px;gap:10px;align-items:center;min-height:32px}
.values{display:grid;grid-template-columns:auto 1fr 64px;gap:2px 10px;align-items:center}
.names{overflow-wrap:anywhere}
.values.incomplete{grid-template-columns:auto 1fr 64px 84px}
.values .unknown{text-align:right;color:var(--ink-2);font-size:13px;white-space:nowrap;font-variant-numeric:tabular-nums}
.values button{margin:0;padding:4px 8px}
.choice{display:flex;flex-wrap:wrap;gap:6px}.choice button{margin:0}
button[aria-pressed=true]{background:var(--ink);color:var(--surface)}
input[type=range]{width:100%;min-width:0;height:24px;accent-color:var(--ink-2);margin:0}
input[type=number]{width:64px;font:inherit;font-variant-numeric:tabular-nums;text-align:right;color:inherit;background:var(--field);border:1px solid transparent;border-radius:6px;padding:3px 6px}
input[type=number]:focus-visible{outline:2px solid var(--s1)}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
td,th{padding:4px 0 4px 10px;text-align:right;font-weight:400}
th{color:var(--ink-2);font-size:12px}
td:first-child,th:first-child{text-align:left;padding-left:0}
.wide{width:50%;padding-left:14px}
.excess{display:grid;grid-template-columns:1fr 44px;gap:8px;align-items:center}
.track{position:relative;height:12px;min-width:50px}
.bar{position:absolute;top:0;bottom:0;border-radius:2px;background:var(--ink-2);opacity:.55;min-width:3px;margin-left:-1.5px}
.bar.bad{background:var(--bad);opacity:1}.bar.active{background:var(--s2);opacity:1}.bar.range{background:var(--s1);opacity:.45}.bar.fixed{background:var(--s1);opacity:1;min-width:8px;margin-left:-4px;border-radius:4px;z-index:1}
.zero{position:absolute;top:-4px;bottom:-4px;width:1px;background:var(--ink-2)}
.limit-line{position:absolute;top:-6px;bottom:-6px;width:2px;margin-left:-1px;background:var(--s2)}
.ranges{display:grid;grid-template-columns:auto 1fr 84px;gap:9px 12px;align-items:center;font-variant-numeric:tabular-nums}
.ranges>span:nth-child(3n){text-align:right;color:var(--ink-2);font-size:13px;white-space:nowrap}
.ranges.tall{grid-template-columns:1fr 84px;gap:2px 12px}.ranges.tall>span:nth-child(3n+1){grid-column:1/-1}.ranges.tall>:nth-child(3n){margin-bottom:6px}
.ranges.threats{grid-template-columns:auto 1fr 60px;gap:5px 12px}.threats>:nth-child(6n+1):not(:first-child){margin-top:8px}
.objections{display:grid;gap:4px}
.objections button{display:flex;justify-content:space-between;gap:12px;margin:0;text-align:left}
.objections span{opacity:.75}.objections .bad span{color:var(--bad);opacity:1;font-weight:600}.objections .bad[aria-pressed=true] span{color:inherit}
.dialogue{margin-top:6px}.dialogue li{border:0;padding:3px 0}
tr.bad td{color:var(--bad)}tr.bad td:first-child::before{content:"\\2715\\00a0"}
button{font:inherit;font-size:13px;color:inherit;background:var(--field);border:0;border-radius:6px;padding:5px 12px;margin-top:10px;cursor:pointer}
.controls{display:flex;gap:8px;align-items:center;margin-top:4px}
.controls button{margin:0;white-space:nowrap}.controls button:disabled{opacity:.45;cursor:default}
.controls input{flex:1}
.primary{background:var(--ink);color:var(--surface)}
.caption{display:flex;justify-content:space-between;gap:12px;color:var(--ink-2);font-size:13px;min-height:1.5em}
.caption b{color:var(--ink);font-size:18px;font-variant-numeric:tabular-nums}
.note{min-height:6em;margin:10px 0 0}
.orders td:first-child{font-size:13px}
.orders .later{opacity:.45}.orders .current{background:var(--field)}
.orders .current td:first-child{box-shadow:-4px 0 0 var(--field)}
.orders .total td{border-top:1px solid var(--ink-2);font-weight:600}
ol{list-style:none;margin:0;padding:0}
ol li{padding:8px 0;border-top:1px solid var(--line)}ol li.later{opacity:.35}
ol strong{font-weight:600}ol span{color:var(--ink-2)}ol div{font-variant-numeric:tabular-nums}
button:focus-visible{outline:2px solid var(--s1)}
.hint{color:var(--ink-2);font-size:12px;margin:4px 0 0}
@container (max-width:600px){.root,.root.four{grid-template-columns:1fr}}
.wrap{container-type:inline-size}`;
