'use strict';
const fs = require('fs');
const path = require('path');
const dataJson = fs.readFileSync(path.join(__dirname, 'atlas-data.json'), 'utf8');

// One hex color per TILE_PROPERTIES debugName. Add an entry here whenever
// generate-data.js reports a legend debugName with no palette match (the
// build below falls back to a visible grey placeholder, '#555555', rather
// than failing, so a missing entry is silent unless you check the render).
const PALETTE = {
  GRASS: '#4a7c3f', WATER: '#1f4d6b', PATH: '#b8935a', TREE: '#2b4422',
  DUNGEON_ENTRANCE: '#c45fb0', TOWN_BUILDING: '#8a7a6a', TOWN_ENTRANCE: '#c45fb0',
  REEDS: '#5a8f5a', MAP2_EXIT: '#c45fb0', MAP2_ENTRANCE: '#c45fb0',
  NORTH_EXIT: '#c45fb0', NORTH_ENTRANCE: '#c45fb0', GUARD_POST: '#c45fb0',
  FARM_HOUSE: '#c45fb0', MIRE_ENTRANCE: '#c45fb0', BRIDGE_GATE: '#c45fb0',
  BRIDGE_DECK: '#a67c52', WORLD_HOLLOW: '#1f6b6b', BASIN_MUD: '#6b5a3f',
  EXPOSED_STONE: '#8a8a82', FENCE_POST: '#b89968', TRAPPER_HUT: '#5a4530',
  MEADOW_HIDDEN_ENTRANCE: '#c45fb0', CHAMBER_DOOR: '#c45fb0', SUNKEN_STAIR: '#c45fb0',
  RODDON_SILT: '#7a7a4a', HILLS: '#786450', TREE_IN_WATER: '#24403a',
  ROCKS_IN_WATER: '#4a5a66', LIGHTHOUSE: '#e8d890', DEEP_REEDS: '#3f6f52',
  GRAVEL_BAR: '#a89a82', DRIFTWOOD: '#7a6a52', STRANDED_BOAT: '#8a6030',
  TOWN_ROOFS: '#9c5a42', TOWN_FORT: '#5a5248', TOWN_HARBOUR: '#6a7262',
  RUIN_FLOOR: '#8f8268', RUIN_WALL: '#4f4738', RUIN_STAIRS_DOWN: '#c45fb0',
  ROCKY_BEACH: '#9c9488', INTERIOR_EXIT: '#c45fb0',
};
const VOID_COLOR = '#17121d';

const html = `<title>Verdant Vale — Overworld Atlas</title>
<style>
:root{
  --bg:#10161c; --panel:#182230; --panel2:#1c2838; --border:#2a3a4a;
  --text:#dfe6ea; --muted:#85949f; --accent:#5fae6a; --accent-water:#4a90b0;
  --amber:#d9a441; --cyan:#49c2c2; --void:#9a6a52;
  --mono: ui-monospace, 'SF Mono', 'Cascadia Code', 'Roboto Mono', Consolas, monospace;
  --sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
}
*{box-sizing:border-box;}
html,body{margin:0;padding:0;background:var(--bg);color:var(--text);font-family:var(--sans);height:100%;overflow:hidden;}
body{display:flex;flex-direction:column;height:100vh;}

header{
  display:flex;align-items:baseline;gap:16px;flex-wrap:wrap;
  padding:14px 20px;border-bottom:1px solid var(--border);background:var(--panel);
  flex-shrink:0;
}
header h1{
  font-family:var(--mono);font-size:15px;font-weight:700;letter-spacing:0.08em;
  text-transform:uppercase;color:var(--accent);margin:0;text-wrap:balance;
}
header .meta{font-size:12px;color:var(--muted);font-family:var(--mono);}
header .stats{margin-left:auto;display:flex;gap:18px;font-family:var(--mono);font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums;}
header .stats b{color:var(--text);font-weight:600;}

main{flex:1;display:flex;min-height:0;}

.viewport-wrap{flex:1;position:relative;background:#0a0e12;min-width:0;}
#atlasCanvas{display:block;width:100%;height:100%;cursor:grab;image-rendering:pixelated;}
#atlasCanvas.dragging{cursor:grabbing;}

.controls{
  position:absolute;top:12px;left:12px;display:flex;flex-direction:column;gap:6px;
}
.controls button{
  width:30px;height:30px;border-radius:6px;border:1px solid var(--border);
  background:var(--panel2);color:var(--text);font-family:var(--mono);font-size:15px;
  cursor:pointer;display:flex;align-items:center;justify-content:center;
}
.controls button:hover{background:var(--border);}
.controls .divider{height:1px;background:var(--border);margin:2px 0;}

.status{
  position:absolute;bottom:10px;left:12px;font-family:var(--mono);font-size:11px;
  color:var(--muted);background:rgba(16,22,28,0.75);padding:4px 8px;border-radius:5px;
  pointer-events:none;
}
.hint{
  position:absolute;bottom:10px;right:12px;font-family:var(--sans);font-size:11.5px;
  color:var(--muted);background:rgba(16,22,28,0.75);padding:4px 10px;border-radius:5px;
  pointer-events:none;
}

aside{
  width:320px;flex-shrink:0;border-left:1px solid var(--border);background:var(--panel);
  display:flex;flex-direction:column;overflow:hidden;
}
.panel-section{border-bottom:1px solid var(--border);padding:14px 16px;}
.panel-section h2{
  font-family:var(--mono);font-size:10.5px;letter-spacing:0.1em;text-transform:uppercase;
  color:var(--muted);margin:0 0 10px 0;
}

#info .mapid{font-family:var(--mono);font-size:11px;color:var(--accent-water);word-break:break-all;}
#info .displayname{font-size:15px;font-weight:600;margin:4px 0 2px 0;text-wrap:balance;}
#info .region{font-size:12px;color:var(--muted);margin-bottom:10px;}
#info .coords{font-family:var(--mono);font-size:11px;color:var(--muted);margin-bottom:10px;}
#info .pills{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;}
.pill{
  font-family:var(--mono);font-size:10px;padding:3px 8px;border-radius:10px;
  border:1px solid var(--border);color:var(--muted);letter-spacing:0.03em;
}
.pill.on.walk{color:#0e1812;background:var(--accent);border-color:var(--accent);}
.pill.on.enc{color:#1a1206;background:var(--amber);border-color:var(--amber);}
.pill.on.save{color:#06181a;background:var(--cyan);border-color:var(--cyan);}
#info .notes{font-size:12.5px;line-height:1.5;color:#c3cdd4;max-height:180px;overflow-y:auto;padding-right:4px;}
#info .placeholder{font-size:12.5px;color:var(--muted);line-height:1.6;}
#info .void-note{font-size:12.5px;color:var(--void);line-height:1.6;}

#legend{overflow-y:auto;}
.legend-grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;}
.legend-row{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted);}
.swatch{width:11px;height:11px;border-radius:2px;flex-shrink:0;border:1px solid rgba(255,255,255,0.08);}
.legend-row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}

#regions{overflow-y:auto;flex:1;}
.region-row{
  display:flex;justify-content:space-between;align-items:center;width:100%;
  background:none;border:none;color:var(--text);font-family:var(--sans);font-size:12.5px;
  padding:7px 0;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.04);text-align:left;
}
.region-row:hover{color:var(--accent);}
.region-row b{font-variant-numeric:tabular-nums;color:var(--muted);font-family:var(--mono);font-size:11px;}
.region-row:hover b{color:var(--accent);}

#atlasCanvas:focus-visible, .controls button:focus-visible, .region-row:focus-visible{
  outline:2px solid var(--accent-water);outline-offset:2px;
}
</style>

<header>
  <h1>Verdant Vale · Overworld Atlas</h1>
  <span class="meta" id="snapshotMeta"></span>
  <div class="stats" id="statsLine"></div>
</header>

<main>
  <div class="viewport-wrap">
    <canvas id="atlasCanvas" tabindex="0"></canvas>
    <div class="controls">
      <button id="zoomIn" title="Zoom in" aria-label="Zoom in">+</button>
      <button id="zoomOut" title="Zoom out" aria-label="Zoom out">−</button>
      <div class="divider"></div>
      <button id="fitAll" title="Fit whole map" aria-label="Fit whole map">⤢</button>
    </div>
    <div class="status" id="statusLine">—</div>
    <div class="hint">Drag to pan · Scroll to zoom · Click a chunk</div>
  </div>
  <aside>
    <div class="panel-section" id="info">
      <h2>Selected chunk</h2>
      <div class="placeholder">Hover or click a tile to inspect its chunk — map ID, region, and the authored notes for that grid.</div>
    </div>
    <div class="panel-section" id="legend">
      <h2>Terrain legend (<span id="legendCount"></span> tile types in view)</h2>
      <div class="legend-grid" id="legendGrid"></div>
    </div>
    <div class="panel-section" id="regions" style="flex:1;display:flex;flex-direction:column;">
      <h2 style="flex-shrink:0;">Regions — click to jump</h2>
      <div id="regionList" style="overflow-y:auto;flex:1;"></div>
    </div>
  </aside>
</main>

<script>
const DATA = ${dataJson};
const PALETTE = ${JSON.stringify(PALETTE)};
const VOID_COLOR = ${JSON.stringify(VOID_COLOR)};

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n>>16)&255, (n>>8)&255, n&255];
}

const total = DATA.gridW * DATA.gridH;
const flat = new Int16Array(total);
{
  let p = 0;
  for (let i = 0; i < DATA.rle.length; i += 2) {
    const val = DATA.rle[i], run = DATA.rle[i+1];
    flat.fill(val, p, p + run);
    p += run;
  }
}

const idToDebug = {};
for (const entry of DATA.legend) idToDebug[entry.id] = entry.debugName;

const native = document.createElement('canvas');
native.width = DATA.gridW; native.height = DATA.gridH;
{
  const nctx = native.getContext('2d');
  const img = nctx.createImageData(DATA.gridW, DATA.gridH);
  const px = img.data;
  const colorCache = {};
  for (let i = 0; i < total; i++) {
    const id = flat[i];
    let rgb;
    if (id === -1) { rgb = colorCache.__void || (colorCache.__void = hexToRgb(VOID_COLOR)); }
    else {
      const debugName = idToDebug[id];
      const hex = PALETTE[debugName] || '#555555';
      rgb = colorCache[hex] || (colorCache[hex] = hexToRgb(hex));
    }
    const o = i * 4;
    px[o] = rgb[0]; px[o+1] = rgb[1]; px[o+2] = rgb[2]; px[o+3] = 255;
  }
  nctx.putImageData(img, 0, 0);
}

const chunkByXY = {};
for (const c of DATA.chunks) chunkByXY[c.x + ',' + c.y] = c;

const regionBBox = {};
for (const c of DATA.chunks) {
  const b = regionBBox[c.region] || (regionBBox[c.region] = {minC: Infinity, minR: Infinity, maxC: -Infinity, maxR: -Infinity});
  b.minC = Math.min(b.minC, c.col); b.minR = Math.min(b.minR, c.row);
  b.maxC = Math.max(b.maxC, c.col + DATA.CW); b.maxR = Math.max(b.maxR, c.row + DATA.CH);
}
const regionCounts = {};
for (const c of DATA.chunks) regionCounts[c.region] = (regionCounts[c.region] || 0) + 1;

const canvas = document.getElementById('atlasCanvas');
const ctx = canvas.getContext('2d');
let scale = 2, offsetX = 0, offsetY = 0;
let pinned = null;

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width));
  canvas.height = Math.max(1, Math.floor(rect.height));
}

function fitAll() {
  resizeCanvas();
  const pad = 1.06;
  scale = Math.min(canvas.width / (DATA.gridW * pad), canvas.height / (DATA.gridH * pad));
  offsetX = (DATA.gridW - canvas.width / scale) / 2;
  offsetY = (DATA.gridH - canvas.height / scale) / 2;
  draw();
}

function clampScale(s) { return Math.max(0.3, Math.min(40, s)); }

function draw() {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-offsetX, -offsetY);
  ctx.drawImage(native, 0, 0);

  if (scale >= 3) {
    ctx.lineWidth = 1 / scale;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    const startCol = Math.max(0, Math.floor(offsetX / DATA.CW) * DATA.CW);
    const endCol = Math.min(DATA.gridW, offsetX + canvas.width / scale + DATA.CW);
    for (let x = startCol; x <= endCol; x += DATA.CW) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, DATA.gridH); ctx.stroke();
    }
    const startRow = Math.max(0, Math.floor(offsetY / DATA.CH) * DATA.CH);
    const endRow = Math.min(DATA.gridH, offsetY + canvas.height / scale + DATA.CH);
    for (let y = startRow; y <= endRow; y += DATA.CH) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(DATA.gridW, y); ctx.stroke();
    }
  }

  if (scale >= 2.2) {
    for (const c of DATA.chunks) {
      if (!c.enc && !c.save) continue;
      const cx = c.col + DATA.CW - 1.6, cy = c.row + 1.0;
      if (c.enc) { ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(cx, cy, 0.9, 0, 7); ctx.fill(); }
      if (c.save) { ctx.fillStyle = '#49c2c2'; ctx.beginPath(); ctx.arc(cx, cy + 2.1, 0.9, 0, 7); ctx.fill(); }
    }
  }

  if (pinned) {
    const c = chunkByXY[pinned.x + ',' + pinned.y];
    if (c) {
      ctx.lineWidth = Math.max(0.5, 1.6 / scale);
      ctx.strokeStyle = '#5fae6a';
      ctx.strokeRect(c.col, c.row, DATA.CW, DATA.CH);
    }
  }
  ctx.restore();
}

function screenToNative(cssX, cssY) {
  return { x: offsetX + cssX / scale, y: offsetY + cssY / scale };
}

function chunkAtNative(nx, ny) {
  const col = Math.floor(nx), row = Math.floor(ny);
  if (col < 0 || row < 0 || col >= DATA.gridW || row >= DATA.gridH) return null;
  const cx = DATA.minX + Math.floor(col / DATA.CW);
  const cy = DATA.minY + Math.floor(row / DATA.CH);
  return { x: cx, y: cy, chunk: chunkByXY[cx + ',' + cy] || null };
}

function renderInfo(hit) {
  const el = document.getElementById('info');
  if (!hit) {
    el.innerHTML = '<h2>Selected chunk</h2><div class="placeholder">Hover or click a tile to inspect its chunk — map ID, region, and the authored notes for that grid.</div>';
    return;
  }
  if (!hit.chunk) {
    el.innerHTML = '<h2>Selected chunk</h2>' +
      '<div class="coords">chunk (' + hit.x + ', ' + hit.y + ')</div>' +
      '<div class="void-note">Unplaced — outside the authored window at this coordinate.</div>';
    return;
  }
  const c = hit.chunk;
  el.innerHTML =
    '<h2>Selected chunk</h2>' +
    '<div class="mapid">' + c.mapId + '</div>' +
    '<div class="displayname">' + c.displayName + '</div>' +
    '<div class="region">' + c.region + '</div>' +
    '<div class="coords">chunk (' + c.x + ', ' + c.y + ')</div>' +
    '<div class="pills">' +
      '<span class="pill ' + (c.walkable ? 'on walk' : '') + '">' + (c.walkable ? 'walkable' : 'scenery only') + '</span>' +
      '<span class="pill ' + (c.enc ? 'on enc' : '') + '">' + (c.enc ? 'encounters' : 'no encounters') + '</span>' +
      '<span class="pill ' + (c.save ? 'on save' : '') + '">' + (c.save ? 'save point' : 'no save') + '</span>' +
    '</div>' +
    (c.notes ? '<div class="notes">' + c.notes.replace(/</g,'&lt;') + '</div>' : '<div class="placeholder">No authored notes for this chunk.</div>');
}

let dragging = false, dragStart = null;

canvas.addEventListener('mousedown', (e) => {
  dragging = true; canvas.classList.add('dragging');
  dragStart = { cssX: e.clientX, cssY: e.clientY, offsetX, offsetY, moved: false };
});
window.addEventListener('mouseup', () => { dragging = false; canvas.classList.remove('dragging'); });
canvas.addEventListener('mouseleave', () => { document.getElementById('statusLine').textContent = '—'; });

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const cssX = e.clientX - rect.left, cssY = e.clientY - rect.top;
  if (dragging) {
    const dx = e.clientX - dragStart.cssX, dy = e.clientY - dragStart.cssY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragStart.moved = true;
    offsetX = dragStart.offsetX - dx / scale;
    offsetY = dragStart.offsetY - dy / scale;
    draw();
  }
  const nat = screenToNative(cssX, cssY);
  const hit = chunkAtNative(nat.x, nat.y);
  document.getElementById('statusLine').textContent =
    'tile (' + Math.floor(nat.x) + ', ' + Math.floor(nat.y) + ')' +
    (hit && hit.chunk ? '  ·  ' + hit.chunk.mapId : hit ? '  ·  void' : '') +
    '  ·  zoom ' + scale.toFixed(1) + '×';
  if (!pinned) renderInfo(hit);
});

canvas.addEventListener('click', (e) => {
  if (dragStart && dragStart.moved) return;
  const rect = canvas.getBoundingClientRect();
  const nat = screenToNative(e.clientX - rect.left, e.clientY - rect.top);
  const hit = chunkAtNative(nat.x, nat.y);
  if (hit && pinned && hit.x === pinned.x && hit.y === pinned.y) { pinned = null; }
  else if (hit) { pinned = { x: hit.x, y: hit.y }; }
  renderInfo(hit);
  draw();
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const cssX = e.clientX - rect.left, cssY = e.clientY - rect.top;
  const before = screenToNative(cssX, cssY);
  scale = clampScale(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
  offsetX = before.x - cssX / scale;
  offsetY = before.y - cssY / scale;
  draw();
}, { passive: false });

document.getElementById('zoomIn').addEventListener('click', () => {
  scale = clampScale(scale * 1.3); draw();
});
document.getElementById('zoomOut').addEventListener('click', () => {
  scale = clampScale(scale / 1.3); draw();
});
document.getElementById('fitAll').addEventListener('click', fitAll);

window.addEventListener('resize', () => { resizeCanvas(); draw(); });

{
  const grid = document.getElementById('legendGrid');
  const sorted = DATA.legend.slice().sort((a, b) => a.name.localeCompare(b.name));
  grid.innerHTML = sorted.map(e => {
    const hex = PALETTE[e.debugName] || '#555555';
    return '<div class="legend-row"><span class="swatch" style="background:' + hex + '"></span><span title="' + e.name + '">' + e.name + '</span></div>';
  }).join('');
  document.getElementById('legendCount').textContent = DATA.legend.length;
}

{
  const list = document.getElementById('regionList');
  list.innerHTML = DATA.regionOrder.filter(r => regionCounts[r]).map(r =>
    '<button class="region-row" data-region="' + r + '"><span>' + r + '</span><b>' + regionCounts[r] + '</b></button>'
  ).join('');
  list.querySelectorAll('.region-row').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = btn.getAttribute('data-region');
      const b = regionBBox[r];
      const pad = 1.25;
      const w = (b.maxC - b.minC) * pad, h = (b.maxR - b.minR) * pad;
      resizeCanvas();
      scale = clampScale(Math.min(canvas.width / w, canvas.height / h));
      offsetX = b.minC - ((canvas.width / scale) - (b.maxC - b.minC)) / 2;
      offsetY = b.minR - ((canvas.height / scale) - (b.maxR - b.minR)) / 2;
      draw();
    });
  });
}

document.getElementById('snapshotMeta').textContent = 'snapshot ' + DATA.snapshotDate + ' · ' + DATA.snapshotLabel;
{
  const walkable = DATA.chunks.filter(c => c.walkable).length;
  const enc = DATA.chunks.filter(c => c.enc).length;
  document.getElementById('statsLine').innerHTML =
    '<span><b>' + DATA.chunks.length + '</b> chunks</span>' +
    '<span><b>' + walkable + '</b> walkable</span>' +
    '<span><b>' + enc + '</b> with encounters</span>' +
    '<span><b>' + DATA.gridW + '×' + DATA.gridH + '</b> tiles</span>';
}

fitAll();
</script>
`;

const outPath = path.join(__dirname, 'overworld-atlas.html');
fs.writeFileSync(outPath, html);
console.log('wrote', html.length, 'bytes to', outPath);
