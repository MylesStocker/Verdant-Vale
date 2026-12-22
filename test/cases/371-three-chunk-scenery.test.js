'use strict';
const {opened:nowOpen}=require('../fixtures/open-country-history');
const assert = require('node:assert/strict');
const {createContext} = require('../harness');
const {sha} = require('../regional-atlas');
const {beforeThreeChunkExpansion,beforeOuterBelt} = require('../fixtures/world-border-history');

module.exports = {name: 'Three-chunk scenery extension preserves old terrain, river branches and access', run() {
  const game = createContext();
  const current = JSON.parse(game.run('JSON.stringify(_REGIONAL_CHUNK_DEFINITIONS)'));
  const chunks = beforeOuterBelt(current);
  const original = beforeThreeChunkExpansion(current);
  assert.equal(sha(original), 'ed723822294b3ef47dece6972fec9930df743fc2a08c3cef1aabf9651f18e9d2');
  const byPosition = new Map(chunks.map(c => [[c.chunkX, c.chunkY].join(','), c]));
  assert.equal(byPosition.size, 47 * 36);
  const originalIds = new Set(original.map(c => c.mapId));
  for (let y = -19; y <= 16; y++) for (let x = -12; x <= 34; x++) {
    const c = byPosition.get([x, y].join(','));
    assert.ok(c, 'filled chunk at ' + [x, y]);
    if (originalIds.has(c.mapId)) continue;
    assert.equal(c.playerAccessible, false);
    assert.equal(c.allowSave, false);
    assert.equal(c.allowRandomEncounters, false);
    if (nowOpen(c.mapId)) { assert.ok(game.run('mapPlayerAccessible('+JSON.stringify(c.mapId)+')')); continue; }
    const id = JSON.stringify(c.mapId);
    assert.ok(game.run('!EDGE_TRANSITIONS[' + id + '] && mapEntryForId(' + id + ').items.length === 0'));
    assert.ok(game.run('!validatePlacement({mapId:' + id + ',x:240,y:240}).ok'));
  }
  function tile(x, y) {
    const cx = Math.floor(x / 16), cy = Math.floor(y / 15);
    return byPosition.get([cx, cy].join(','))?.map[y - cy * 15][x - cx * 16];
  }
  for (let x = -144; x <= 511; x++) {
    assert.equal(tile(x, -241), tile(x, -240));
    assert.equal(tile(x, 210), tile(x, 209));
  }
  for (let y = -240; y <= 209; y++) {
    assert.equal(tile(-145, y), tile(-144, y));
    assert.equal(tile(512, y), tile(511, y));
  }
  const water = new Set(JSON.parse(game.run('JSON.stringify(Object.keys(TILE_PROPERTIES).filter(id => TILE_PROPERTIES[id].isWater).map(Number))')));
  const river = new Set(['-20,50']), queue = [[-20, 50]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const next = [x + dx, y + dy], key = next.join(',');
      if (river.has(key) || !water.has(tile(...next))) continue;
      river.add(key);
      queue.push(next);
    }
  }
  assert.ok(queue.some(([, y]) => y === -285), 'river reaches northern edge');
  assert.ok(queue.some(([, y]) => y === 254), 'river reaches southern edge');
  for (const other of ['-79,209', '-20,-240', '8,-10']) assert.ok(!river.has(other), 'separate water at ' + other);
}};
