'use strict';
const fs = require('fs');
const path = require('path');
const { createContext } = require('../../../test/harness.js');

const ctx = createContext();

const catalog = JSON.parse(ctx.run('JSON.stringify(REGIONAL_CHUNK_CATALOG)'));
const tileProps = JSON.parse(ctx.run('JSON.stringify(TILE_PROPERTIES)'));

const entries = Object.values(catalog);

let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
for (const e of entries) {
  minX = Math.min(minX, e.chunkX); maxX = Math.max(maxX, e.chunkX);
  minY = Math.min(minY, e.chunkY); maxY = Math.max(maxY, e.chunkY);
}
const CW = 16, CH = 15;
const gridW = (maxX - minX + 1) * CW;
const gridH = (maxY - minY + 1) * CH;

const flat = new Int16Array(gridW * gridH).fill(-1);
for (const e of entries) {
  const baseCol = (e.chunkX - minX) * CW;
  const baseRow = (e.chunkY - minY) * CH;
  for (let r = 0; r < CH; r++) {
    const row = e.map[r];
    for (let c = 0; c < CW; c++) {
      flat[(baseRow + r) * gridW + (baseCol + c)] = row[c];
    }
  }
}

// RLE encode
const rle = [];
{
  let i = 0;
  while (i < flat.length) {
    const v = flat[i];
    let j = i + 1;
    while (j < flat.length && flat[j] === v) j++;
    rle.push(v, j - i);
    i = j;
  }
}

// legend: only tile ids actually present in the grid
const usedIds = new Set();
for (let i = 0; i < flat.length; i++) if (flat[i] !== -1) usedIds.add(flat[i]);
const legend = [...usedIds].sort((a, b) => a - b).map(id => {
  const tp = tileProps[id];
  return { id, name: tp.name, debugName: tp.debugName, category: tp.category, walkable: tp.walkable };
});

const regionOrderExisting = [
  'Valmere', 'Great Fen', 'Southern Moraine', 'Wetwoods', 'Southern Countryside',
  'Eastern Fens', 'Eastern Mainland', 'Thornmere', 'North Basin', 'Eastern Shore',
  'Eastern Reaches', 'Drenwick', 'Drenwick Fens', 'Verdant Vale',
];
const allRegions = [...new Set(entries.map(e => e.region))];
const regionOrder = [...regionOrderExisting, ...allRegions.filter(r => !regionOrderExisting.includes(r))];

function noteFor(e) {
  const parts = [];
  if (!e.playerAccessible) {
    parts.push('Scenery-only; not player-accessible.');
  }
  if (e.playerAccessible && e.allowRandomEncounters === false) {
    parts.push('No random encounters.');
  }
  if (e.playerAccessible && e.allowSave === false) {
    parts.push('No save point.');
  }
  return parts.join(' ');
}

const chunks = entries.map(e => ({
  x: e.chunkX,
  y: e.chunkY,
  mapId: e.mapId,
  displayName: e.displayName,
  region: e.region,
  walkable: !!e.playerAccessible,
  enc: !!e.allowRandomEncounters,
  save: !!e.allowSave,
  notes: noteFor(e),
  col: (e.chunkX - minX) * CW,
  row: (e.chunkY - minY) * CH,
}));

const snapshotDate = new Date().toISOString().slice(0, 10);
const snapshotLabel = process.argv[2] || 'Live regenerate';

const data = {
  minX, maxX, minY, maxY, gridW, gridH, CW, CH,
  rle, legend, regionOrder, chunks,
  snapshotDate,
  snapshotLabel,
};

const outPath = path.join(__dirname, 'atlas-data.json');
fs.writeFileSync(outPath, JSON.stringify(data));
console.log(JSON.stringify({
  chunks: chunks.length,
  legendTypes: legend.length,
  minX, maxX, minY, maxY, gridW, gridH,
}, null, 2));
