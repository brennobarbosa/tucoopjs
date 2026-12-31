import {
  CanvasVizPlayer,
  parseAnimationSpec,
  deriveAnalysis,
  summarizeAnalysis,
  formatAnalysisSummary,
} from "./dist/index.js?v=dev";

const canvas = document.getElementById("canvas");
const statusEl = document.getElementById("status");
const inputModeEl = document.getElementById("inputMode");
const presetControlsEl = document.getElementById("presetControls");
const urlControlsEl = document.getElementById("urlControls");
const pasteControlsEl = document.getElementById("pasteControls");
const demoSelect = document.getElementById("demoSelect");
const seriesSelect = document.getElementById("seriesSelect");
const playPauseBtn = document.getElementById("playPause");
const tooltipEl = document.getElementById("tooltip");
const showBlockingRegionEl = document.getElementById("showBlockingRegion");
const summaryEl = document.getElementById("summary");
const legendEl = document.getElementById("legend");
const hoverBoxEl = document.getElementById("hoverBox");
const optShowImputationEl = document.getElementById("optShowImputation");
const optShowCoreEl = document.getElementById("optShowCore");
const optShowSolutionsEl = document.getElementById("optShowSolutions");
const optShowSeriesPointEl = document.getElementById("optShowSeriesPoint");
const optDepthCueEl = document.getElementById("optDepthCue");
const specUrlEl = document.getElementById("specUrl");
const loadUrlBtn = document.getElementById("loadUrl");
const specJsonEl = document.getElementById("specJson");
const builderNEl = document.getElementById("builderN");
const builderLabelsEl = document.getElementById("builderLabels");
const builderCFTableEl = document.getElementById("builderCFTable");
const builderApplyBtn = document.getElementById("builderApply");
const builderResetBtn = document.getElementById("builderReset");
const builderCopyJsonBtn = document.getElementById("builderCopyJson");
const builderFromCurrentBtn = document.getElementById("builderFromCurrent");
const builderStatusEl = document.getElementById("builderStatus");
const loadJsonBtn = document.getElementById("loadJson");

const DEMO_BUILD_ID = "dev-20260206-1";
const titleEl = document.querySelector("header .title");
if (titleEl) titleEl.textContent = `${titleEl.textContent} (${DEMO_BUILD_ID})`;

let playing = true;
let startMs = performance.now();
let spec = null;
let viz = null; // CanvasVizPlayer
let hoverInfo = null;
let builderApplyCount = 0;

function syncDrawFromUI() {
  if (!viz) return;
  viz.setDrawOptions({
    showImputation: optShowImputationEl ? optShowImputationEl.checked : true,
    showCore: optShowCoreEl ? optShowCoreEl.checked : true,
    showSolutions: optShowSolutionsEl ? optShowSolutionsEl.checked : true,
    showSeriesPoint: optShowSeriesPointEl ? optShowSeriesPointEl.checked : true,
    depthCue: optDepthCueEl ? optDepthCueEl.checked : true,
  });
}

let _viewControlsBound = false;
function bindViewControlsOnce() {
  if (_viewControlsBound) return;
  _viewControlsBound = true;
  const bind = (el) => {
    if (!el) return;
    el.addEventListener("change", syncDrawFromUI);
  };
  bind(optShowImputationEl);
  bind(optShowCoreEl);
  bind(optShowSolutionsEl);
  bind(optShowSeriesPointEl);
  bind(optDepthCueEl);
}

const demos = [
  { id: "2p", label: "2 players (segment)", url: "./specs/demo_2p.json" },
  { id: "3p", label: "3 players (triangle)", url: "./specs/demo_3p.json" },
  { id: "4p", label: "4 players (tetra projection)", url: "./specs/demo_4p.json" },
  { id: "3p-core", label: "3 players (shapley+core demo)", url: "./specs/shapley_core_demo.json" },
];

function setStatus(msg) {
  statusEl.textContent = msg;
}

function renderLegend() {
  if (!legendEl) return;
  legendEl.innerHTML = "";
  const items = [
    { color: "#00ffaa", label: "Série (frame atual)" },
    { color: "#ffcc00", label: "Soluções (analysis.solutions)" },
    { color: "#00aaff", label: "Vértices do núcleo" },
    { color: "rgba(255, 80, 80, 0.65)", label: "Região de bloqueio (hover)" },
  ];
  for (const it of items) {
    const row = document.createElement("div");
    row.className = "legend-item";
    const sw = document.createElement("span");
    sw.className = "legend-swatch";
    sw.style.background = it.color;
    row.appendChild(sw);
    const txt = document.createElement("span");
    txt.textContent = it.label;
    row.appendChild(txt);
    legendEl.appendChild(row);
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function positionTooltip(clientX, clientY) {
  if (!tooltipEl) return;
  const stage = document.getElementById("stage");
  if (!stage) return;
  const r = stage.getBoundingClientRect();
  const pad = 12;
  const x = clientX - r.left + pad;
  const y = clientY - r.top + pad;
  // Place and clamp inside stage (accounting for tooltip box size).
  const tw = tooltipEl.offsetWidth || 0;
  const th = tooltipEl.offsetHeight || 0;
  const maxX = r.width - pad - tw;
  const maxY = r.height - pad - th;
  tooltipEl.style.left = `${clamp(x, pad, Math.max(pad, maxX))}px`;
  tooltipEl.style.top = `${clamp(y, pad, Math.max(pad, maxY))}px`;
}

function formatHoverInfo(info) {
  const stable = info.maxExcess <= 1e-9;
  const showBlock = !!showBlockingRegionEl && showBlockingRegionEl.checked;

  let title = `${info.kind}: ${info.id}`;
  if (info.kind === "core_vertex") title = `core: ${info.id}`;
  if (info.kind === "solution") title = `solution: ${info.id}`;
  if (info.kind === "frame") title = `frame`;
  if (info.kind === "cursor") title = `cursor`;

  const alloc = `x=[${info.allocation.map((v) => v.toFixed(3)).join(", ")}]`;
  const blockerLine =
    !showBlock
      ? ""
      : stable
        ? "stable (max excess <= 0)\n"
        : `blocking coalition ${info.blockingCoalitionLabel}\n`;

  return (
    `${title}\n` +
    `${alloc}\n` +
    blockerLine +
    `max_excess=${info.maxExcess.toFixed(6)}  v(S)=${info.vS.toFixed(6)}  x(S)=${info.xS.toFixed(6)}`
  );
}

function clearCanvas() {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#0b0b0b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function destroyViz() {
  if (viz) {
    viz.destroy();
    viz = null;
  }
  hoverInfo = null;
  if (tooltipEl) tooltipEl.classList.add("hidden");
  if (hoverBoxEl) hoverBoxEl.textContent = "";
  // Always clear the canvas when tearing down the player; this prevents any
  // stale overlay from sticking around when paused or when a load fails.
  clearCanvas();
}

function applyLoadedSpec(loadedSpec) {
  // Always tear down any previous instance; otherwise multiple CanvasVizPlayers
  // keep drawing to the same canvas on hover/resize, which looks like flickering
  // (especially when paused).
  destroyViz();

  // When the user edits/pastes a spec, `analysis` can easily become stale relative to `game`.
  // We recompute the "lightweight" derived analysis for small n (imputation/core/weber + basic solutions)
  // to keep the visualization consistent with the characteristic function currently on screen.
  spec = deriveAnalysis(loadedSpec, { overwrite: true });

  if (summaryEl) {
    const summary = summarizeAnalysis(spec);
    summaryEl.textContent = formatAnalysisSummary(summary);
  }

  viz = new CanvasVizPlayer(canvas, spec, {
    loop: true,
    draw: { padding: 48, depthCue: true, corePointColor: "#00aaff" },
    enableBlockingRegionOverlay: showBlockingRegionEl ? showBlockingRegionEl.checked : true,
    onHover: (info) => {
      if (!tooltipEl) return;
      if (!info) {
        hoverInfo = null;
        tooltipEl.classList.add("hidden");
        if (hoverBoxEl) hoverBoxEl.textContent = "";
        return;
      }
      hoverInfo = info;
      tooltipEl.classList.remove("hidden");
      tooltipEl.textContent = formatHoverInfo(info);
      if (hoverBoxEl) hoverBoxEl.textContent = formatHoverInfo(info);
    },
  });
  renderLegend();

  bindViewControlsOnce();
  // Apply once to ensure explicit values (instead of relying on defaults).
  syncDrawFromUI();

  // Reset any old UI state associated with the previous demo/spec.
  if (tooltipEl) tooltipEl.classList.add("hidden");
  if (hoverBoxEl) hoverBoxEl.textContent = "";
  hoverInfo = null;
  startMs = performance.now();
  viz.renderFrame(0);

  seriesSelect.innerHTML = "";
  for (const id of viz.getSeriesIds()) {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = id;
    seriesSelect.appendChild(opt);
  }
  setStatus(`Loaded spec v${spec.schema_version} (n=${spec.game.n_players})`);
}

async function loadSpecByUrl(url) {
  setStatus("Loading...");

  const specUrl = new URL(url, import.meta.url);
  const res = await fetch(specUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status} ao carregar ${specUrl}`);
  const raw = await res.json();
  const parsed = parseAnimationSpec(raw);
  applyLoadedSpec(parsed);
}

function loadSpecFromJsonText(text) {
  setStatus("Loading...");

  let raw;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new Error(`JSON inválido: ${e?.message ?? String(e)}`);
  }
  const parsed = parseAnimationSpec(raw);
  applyLoadedSpec(parsed);
}

function drawAtTime(tSec) {
  if (!viz) return;
  viz.renderFrame(tSec);
}

function tick(nowMs) {
  if (playing) {
    const tSec = (nowMs - startMs) / 1000;
    drawAtTime(tSec);
  }
  requestAnimationFrame(tick);
}

canvas.addEventListener("pointermove", (evt) => {
  if (!tooltipEl || !hoverInfo || tooltipEl.classList.contains("hidden")) return;
  positionTooltip(evt.clientX, evt.clientY);
});

seriesSelect.addEventListener("change", () => {
  if (!viz) return;
  viz.setSeries(seriesSelect.value);
  startMs = performance.now();
});

demoSelect.addEventListener("change", async () => {
  const id = demoSelect.value;
  const d = demos.find((x) => x.id === id);
  if (!d) return;
  playing = false;
  playPauseBtn.textContent = "Play";
  try {
    await loadSpecByUrl(d.url);
  } catch (e) {
    setStatus(`Erro: ${e?.message ?? String(e)}`);
  }
});

function setMode(mode) {
  const isPreset = mode === "preset";
  const isUrl = mode === "url";
  const isPaste = mode === "paste";
  if (presetControlsEl) presetControlsEl.classList.toggle("hidden", !isPreset);
  if (urlControlsEl) urlControlsEl.classList.toggle("hidden", !isUrl);
  if (pasteControlsEl) pasteControlsEl.classList.toggle("hidden", !isPaste);
}

if (inputModeEl) {
  inputModeEl.addEventListener("change", () => {
    setMode(inputModeEl.value);
  });
}
setMode(inputModeEl ? inputModeEl.value : "preset");

if (loadUrlBtn && specUrlEl) {
  loadUrlBtn.addEventListener("click", async () => {
    const url = specUrlEl.value?.trim();
    if (!url) {
      setStatus("Informe uma URL.");
      return;
    }
    playing = false;
    playPauseBtn.textContent = "Play";
    try {
      await loadSpecByUrl(url);
    } catch (e) {
      setStatus(`Erro: ${e?.message ?? String(e)}`);
    }
  });
}

if (loadJsonBtn && specJsonEl) {
  loadJsonBtn.addEventListener("click", () => {
    const text = specJsonEl.value ?? "";
    playing = false;
    playPauseBtn.textContent = "Play";
    try {
      loadSpecFromJsonText(text);
    } catch (e) {
      setStatus(`Erro: ${e?.message ?? String(e)}`);
    }
  });
}

if (showBlockingRegionEl) {
  showBlockingRegionEl.addEventListener("change", () => {
    if (!viz) return;
    viz.setBlockingRegionOverlayEnabled(showBlockingRegionEl.checked);
    // Re-render tooltip text to reflect toggle (hide/show blocker line).
    if (tooltipEl && hoverInfo) tooltipEl.textContent = formatHoverInfo(hoverInfo);
  });
}

playPauseBtn.addEventListener("click", () => {
  playing = !playing;
  playPauseBtn.textContent = playing ? "Pause" : "Play";
  // Resume from the frame on screen instead of restarting.
  if (playing) startMs = performance.now() - (viz ? viz.getCurrentTime() * 1000 : 0);
});


// ----------------------------
// Game builder (left sidebar)
// ----------------------------

function setBuilderStatus(msg) {
  if (!builderStatusEl) return;
  builderStatusEl.textContent = msg;
}

function defaultPlayerLabels(n) {
  return Array.from({ length: n }, (_, i) => `P${i + 1}`);
}

function coalitionLabel(mask, labels) {
  if (mask === 0) return "∅";
  const parts = [];
  for (let i = 0; i < labels.length; i++) {
    if (mask & (1 << i)) parts.push(labels[i]);
  }
  return `{${parts.join(", ")}}`;
}

function getBuilderN() {
  const n = builderNEl ? parseInt(builderNEl.value, 10) : 3;
  return Number.isFinite(n) ? n : 3;
}

function readBuilderLabels(n) {
  if (!builderLabelsEl) return defaultPlayerLabels(n);
  const inputs = Array.from(builderLabelsEl.querySelectorAll("input"));
  const out = [];
  for (let i = 0; i < n; i++) {
    const v = inputs[i] ? String(inputs[i].value ?? "").trim() : "";
    out.push(v.length ? v : `P${i + 1}`);
  }
  return out;
}

function writeBuilderLabels(labels) {
  if (!builderLabelsEl) return;
  builderLabelsEl.innerHTML = "";
  for (let i = 0; i < labels.length; i++) {
    const lab = document.createElement("label");
    lab.className = "col";
    const span = document.createElement("span");
    span.className = "muted small";
    span.textContent = `Player ${i + 1}`;
    const inp = document.createElement("input");
    inp.type = "text";
    inp.value = labels[i] ?? `P${i + 1}`;
    inp.addEventListener("input", () => {
      // Update coalition labels in the table as the user types.
      renderBuilderCFTable();
    });
    lab.appendChild(span);
    lab.appendChild(inp);
    builderLabelsEl.appendChild(lab);
  }
}

function readBuilderCharacteristicFunction(n) {
  // Reads current inputs; returns entries for masks 0..N.
  if (!builderCFTableEl) return [];
  const inputs = Array.from(builderCFTableEl.querySelectorAll("input[data-mask]"));
  const byMask = new Map();
  for (const inp of inputs) {
    const m = parseInt(inp.getAttribute("data-mask") ?? "", 10);
    if (!Number.isFinite(m)) continue;
    const x = parseFloat(String(inp.value ?? "0"));
    byMask.set(m, Number.isFinite(x) ? x : 0.0);
  }

  const N = (1 << n) - 1;
  const out = [];
  for (let mask = 0; mask <= N; mask++) {
    const v = byMask.get(mask) ?? 0.0;
    out.push({ coalition_mask: mask, value: v });
  }
  return out;
}

function writeBuilderCharacteristicFunction(n, entries) {
  // Persist values in the table. If the table is not yet rendered, it will be picked up on render.
  if (!builderCFTableEl) return;
  const map = new Map();
  for (const e of entries ?? []) {
    if (!e || typeof e.coalition_mask !== "number") continue;
    map.set(e.coalition_mask, typeof e.value === "number" && Number.isFinite(e.value) ? e.value : 0.0);
  }
  for (const inp of Array.from(builderCFTableEl.querySelectorAll("input[data-mask]"))) {
    const m = parseInt(inp.getAttribute("data-mask") ?? "", 10);
    if (!Number.isFinite(m)) continue;
    if (map.has(m)) inp.value = String(map.get(m));
  }
}

function renderBuilderCFTable() {
  if (!builderCFTableEl) return;
  const n = getBuilderN();
  const labels = readBuilderLabels(n);
  const existing = readBuilderCharacteristicFunction(n);
  const map = new Map(existing.map((e) => [e.coalition_mask, e.value]));

  const N = (1 << n) - 1;
  builderCFTableEl.innerHTML = "";

  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  for (const h of ["mask", "S", "v(S)"]) {
    const th = document.createElement("th");
    th.textContent = h;
    hr.appendChild(th);
  }
  thead.appendChild(hr);
  builderCFTableEl.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (let mask = 0; mask <= N; mask++) {
    const tr = document.createElement("tr");

    const tdMask = document.createElement("td");
    tdMask.textContent = String(mask);
    tr.appendChild(tdMask);

    const tdS = document.createElement("td");
    tdS.textContent = coalitionLabel(mask, labels);
    tr.appendChild(tdS);

    const tdV = document.createElement("td");
    const inp = document.createElement("input");
    inp.type = "text";
    inp.inputMode = "decimal";
    inp.spellcheck = false;
    inp.setAttribute("data-mask", String(mask));
    inp.value = String(map.get(mask) ?? 0.0);
    if (mask === 0) {
      inp.disabled = true;
      inp.value = "0.0";
    }
    tdV.appendChild(inp);
    tr.appendChild(tdV);

    tbody.appendChild(tr);
  }
  builderCFTableEl.appendChild(tbody);
}

function buildRawSpecFromBuilder() {
  const n = getBuilderN();
  const labels = readBuilderLabels(n);
  const cf = readBuilderCharacteristicFunction(n);

  // Keep the JSON minimal: series is optional (parseAnimationSpec will synthesize one).
  return {
    schema_version: "0.2.0",
    game: {
      n_players: n,
      player_labels: labels,
      characteristic_function: cf,
    },
    series: [],
  };
}

function applyBuilderSpec() {
  builderApplyCount += 1;
  setBuilderStatus(`Applying builder spec (#${builderApplyCount})...`);
  setStatus(`Builder: applying spec (#${builderApplyCount})...`);
  try {
    const raw = buildRawSpecFromBuilder();
    const parsed = parseAnimationSpec(raw);
    playing = false;
    playPauseBtn.textContent = "Play";
    applyLoadedSpec(parsed);
    setBuilderStatus("Loaded into the player.");
  } catch (e) {
    setBuilderStatus(`Error: ${e?.message ?? String(e)}`);
    setStatus(`Erro: ${e?.message ?? String(e)}`);
  }
}

async function copyBuilderJson() {
  const raw = buildRawSpecFromBuilder();
  const text = JSON.stringify(raw, null, 2);
  try {
    await navigator.clipboard.writeText(text);
    setBuilderStatus("Copied JSON to clipboard.");
  } catch {
    // Fallback: put into the paste textarea and focus it.
    if (specJsonEl) {
      specJsonEl.value = text;
      specJsonEl.focus();
      setBuilderStatus("Clipboard blocked; JSON was placed in the Paste box.");
    }
  }
}

function resetBuilder(n) {
  const nn = n ?? getBuilderN();
  writeBuilderLabels(defaultPlayerLabels(nn));
  renderBuilderCFTable();
  setBuilderStatus("Ready.");
}

function populateBuilderFromSpec(s) {
  if (!s || !s.game) return;
  const n = s.game.n_players;
  if (builderNEl) builderNEl.value = String(n);
  writeBuilderLabels(Array.isArray(s.game.player_labels) ? s.game.player_labels : defaultPlayerLabels(n));
  renderBuilderCFTable();
  writeBuilderCharacteristicFunction(n, s.game.characteristic_function);
  setBuilderStatus("Populated from current spec.");
}

if (builderNEl) {
  builderNEl.addEventListener("change", () => {
    const n = getBuilderN();
    writeBuilderLabels(defaultPlayerLabels(n));
    renderBuilderCFTable();
  });
}
if (builderApplyBtn) builderApplyBtn.addEventListener("click", applyBuilderSpec);
if (builderResetBtn) builderResetBtn.addEventListener("click", () => resetBuilder());
if (builderCopyJsonBtn) builderCopyJsonBtn.addEventListener("click", () => copyBuilderJson());
if (builderFromCurrentBtn) builderFromCurrentBtn.addEventListener("click", () => populateBuilderFromSpec(spec));

// Initial builder render (defaults to n=3).
resetBuilder(getBuilderN());
demoSelect.innerHTML = "";
for (const d of demos) {
  const opt = document.createElement("option");
  opt.value = d.id;
  opt.textContent = d.label;
  demoSelect.appendChild(opt);
}

await loadSpecByUrl(demos[0].url);
requestAnimationFrame(tick);
