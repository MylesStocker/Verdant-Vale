'use strict';
// Historical snapshots are detached. Verify the complete approved addition set
// and every new cell value before reversing only this terrain increment.
const assert=require('assert/strict');
const {beforeShingleChunks,beforeShingleMetadata}=require('./shingle-underpass-history');
const {sha}=require('../regional-atlas');
const manifest=require('../../Art/qa/world-border-expansion/added-chunks.json');
const deltas=require('../../Art/qa/world-border-expansion/grid-deltas.json');
const approved=require('./world-border-before.json');
function beforeWorldBorderChunks(chunks){
 assert.equal(sha(manifest.addedChunks),approved.additionsSha256,'approved border records');
 assert.equal(sha(deltas),approved.deltasSha256,'approved terrain delta set');
 const copy=beforeShingleChunks(chunks),ids=new Set(manifest.addedChunks.map(c=>c.mapId));
 assert.equal(ids.size,138);assert.equal(manifest.addedChunks.length,138);
 for(const expected of manifest.addedChunks){
  const matches=copy.filter(c=>c.mapId===expected.mapId);
  assert.equal(matches.length,1,expected.mapId+' unique border addition');
  assert.deepEqual(matches[0],expected,expected.mapId+' approved complete record');
 }
 const byId=new Map(copy.map(c=>[c.mapId,c])),seen=new Set();
 for(const d of deltas){
  const key=d.mapId+':'+d.row+','+d.col;assert.ok(!seen.has(key),'unique delta '+key);seen.add(key);
  const c=byId.get(d.mapId);assert.ok(c&&!ids.has(c.mapId));assert.equal(c.playerAccessible,false);
  assert.equal(c.map[d.row][d.col],d.toTile,'approved new value '+key);
  assert.notEqual(d.fromTile,d.toTile);c.map[d.row][d.col]=d.fromTile;
 }
 return copy.filter(c=>!ids.has(c.mapId));
}
function beforeWorldBorderMetadata(metadata,chunks){
 const old=beforeWorldBorderChunks(chunks),byId=new Map(old.map(c=>[c.mapId,c]));
 const ids=new Set(manifest.addedChunks.map(c=>c.mapId));
 const copy=beforeShingleMetadata(metadata);
 for(const id of ids)delete copy[id];
 const currentById=new Map(chunks.map(c=>[c.mapId,c]));
 for(const [id,c]of byId)if(copy[id]?.map){
  assert.deepEqual(copy[id].map,currentById.get(id).map,id+' metadata grid matches canonical grid');
  copy[id].map=c.map;
 }
 return copy;
}
module.exports={beforeWorldBorderChunks,beforeWorldBorderMetadata};
