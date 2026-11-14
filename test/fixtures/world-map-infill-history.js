'use strict';
// Verify this approved addition set before removing it from detached historical
// snapshots. Old expected hashes remain unchanged; live definitions are untouched.
const assert=require('assert/strict');
const {sha}=require('../regional-atlas');
const {beforeWorldBorderChunks}=require('./world-border-history');
const manifest=require('../../Art/qa/world-map-infill/added-chunks.json');
function beforeWorldFillChunks(chunks){
 const additions=manifest.addedChunks;
 assert.equal(additions.length,33,'reviewed rectangle infill count');
 const ids=new Set(additions.map(c=>c.mapId));
 assert.equal(ids.size,33,'unique reviewed infill IDs');
 assert.equal(new Set(additions.map(c=>c.regionId+':'+c.chunkX+','+c.chunkY)).size,33,'unique reviewed infill placements');
 const copy=beforeWorldBorderChunks(chunks);
 for(const expected of additions){
  const matches=copy.filter(c=>c.mapId===expected.mapId);
  assert.equal(matches.length,1,expected.mapId+' appears exactly once');
  const {map,...metadata}=matches[0],{sha256,waterCells,...expectedMetadata}=expected;
  assert.deepEqual(metadata,expectedMetadata,expected.mapId+' reviewed metadata');
  assert.equal(sha(map),sha256,expected.mapId+' reviewed grid');
  assert.equal(metadata.playerAccessible,false,expected.mapId+' scenery only');
  assert.equal(metadata.allowRandomEncounters,false);
  assert.equal(metadata.allowSave,false);
 }
 return copy.filter(c=>!ids.has(c.mapId));
}
module.exports={beforeWorldFillChunks};
