'use strict';
// Verify the live increment before projecting the earlier 55 x 46 catalogue.
// The compact deltas contain only prior values, indexed by row * 16 + column.
const assert = require('node:assert/strict');
const {sha} = require('../regional-atlas');
const change = require('./open-country-before.json');
const shore = require('./shoreline-before.json');
const rim = require('./rim-before.json');
const southern = require('./southern-before.json');
const waterways = require('./waterways-before.json');
const priorNames = new Map(Object.entries(shore.names).flatMap(([name,ids]) => ids.map(id=>[id,name])));
const opened = id => Object.hasOwn(change.promoted,id);
function restoreGrids(current,delta,prior,label) {
  assert.equal(sha(current),delta.chunks,label);
  const chunks=current.map(c=>{
    const cells=delta.grids[c.mapId];
    if(!cells)return c;
    const map=c.map.map(row=>row.slice());
    for(let i=0;i<cells.length;i+=2){
      const k=cells[i];
      map[Math.floor(k/16)][k%16]=cells[i+1];
    }
    return {...c,map};
  });
  assert.equal(sha(chunks),prior.chunks,label+' prior records recovered');
  return chunks;
}
function beforeWaterways(current) {
  return restoreGrids(current,waterways,southern,'three river and fen banks');
}
function beforeSouthern(current) {
  return restoreGrids(beforeWaterways(current),southern,rim,'southern woodland and moraine');
}
function beforeRim(current) {
  return restoreGrids(beforeSouthern(current),rim,shore,'reviewed western terrain');
}
function beforeRimEdges(current) {
  assert.equal(sha(current),rim.edges,'reviewed narrow bank crossings');
  const edges=structuredClone(current);
  for(const [id,sides] of Object.entries(rim.sides))for(const [side,ranges] of Object.entries(sides)){
    const {targetMap,targetEdge}=edges[id][side][0];
    if(ranges.length)edges[id][side]=ranges.map(sourceRange=>({targetMap,targetEdge,sourceRange:sourceRange.slice()}));
    else delete edges[id][side];
  }
  assert.equal(sha(edges),shore.edges,'all pre-rim ranges recovered');
  return edges;
}
// Reverse only the visible-bank, shore and wayfinding edits. Retain
// both complete catalogue hashes so neither snapshot can silently drift.
function beforeShoreline(current) {
  const chunks=beforeRim(current);
  assert.equal(sha(chunks),shore.chunks,'reviewed shore terrain and names');
  const previous=chunks.map(c=>{
    const cells=shore.grids[c.mapId], name=priorNames.get(c.mapId);
    if(!cells&&!name)return c;
    const b={...c};
    if(name)b.displayName=name;
    if(cells){
      b.map=c.map.map(r=>r.slice());
      for(let i=0;i<cells.length;i+=2){
        const k=cells[i];
        b.map[Math.floor(k/16)][k%16]=cells[i+1];
      }
    }
    return b;
  });
  assert.equal(sha(previous),change.newChunks,'approved terrain, metadata and stable IDs');
  return previous;
}
function beforeOpenCountry(current) {
  const chunks=beforeShoreline(current);
  const prior = chunks.map(c => {
    const cells = change.changes[c.mapId], fields = change.promoted[c.mapId];
    if (!cells && !fields) return c;
    const previous = {...c};
    if (cells) {
      previous.map = c.map.map(r=>r.slice());
      for (let i=0;i<cells.length;i+=2) {
        const k=cells[i];
        previous.map[Math.floor(k/16)][k%16]=cells[i+1];
      }
    }
    if (fields) Object.assign(previous, {
      displayName:change.names[fields[0]], notes:change.notes[fields[1]],
      playerAccessible:false,allowSave:false,allowRandomEncounters:false,encounterProfileId:'far'
    });
    return previous;
  });
  assert.equal(sha(prior),change.oldChunks,'all 2,530 prior records recovered');
  return prior;
}
function beforeShoreEdges(current) {
  const edges=beforeRimEdges(current);
  assert.equal(sha(edges),shore.edges,'complete open ranges');
  const prior = JSON.parse(JSON.stringify(edges));
  for(const [id,sides] of Object.entries(shore.sides))for(const [side,old] of Object.entries(sides)){
    if(old.length)prior[id][side]=structuredClone(old);
    else delete prior[id][side];
  }
  assert.equal(sha(prior),change.newEdges,'reviewed reciprocal crossings');
  return prior;
}
function beforeOpenEdges(edges) {
  const prior=beforeShoreEdges(edges);
  for (const [id,sides] of Object.entries(change.addedEdges)) {
    for (const side of sides) delete prior[id][side];
    if (opened(id)) {
      assert.deepEqual(prior[id],{});
      delete prior[id];
    }
  }
  assert.equal(sha(prior),change.oldEdges,'all existing structural ranges preserved');
  return prior;
}
module.exports={beforeOpenCountry,beforeOpenEdges,opened,beforeShoreline,beforeShoreEdges,priorNames,beforeRim,beforeRimEdges,beforeSouthern,beforeWaterways};
