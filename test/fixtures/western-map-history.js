'use strict';
// Normalize only the explicitly recorded later western scenery changes for
// earlier whole-world audits. Assert the approved current values first and keep
// every historical expected hash intact. Never mutate live production grids.
const assert=require('assert/strict');
const {sha}=require('../regional-atlas');
const deltas=require('../../Art/qa/western-map-refinement/grid-deltas.json');
const before=require('./western-map-before.json');
function beforeWesternChunks(chunks){
 const copy=JSON.parse(JSON.stringify(chunks)),byId=new Map(copy.map(c=>[c.mapId,c]));
 for(const [id,metadata]of Object.entries(before.metadata)){
  const {map,...current}=byId.get(id);assert.deepEqual(current,metadata,id+' unchanged scenery metadata');
 }
 for(const d of deltas){const c=byId.get(d.mapId);assert.equal(c.playerAccessible,false);assert.equal(c.map[d.row][d.col],d.toTile,'approved western scenery delta');c.map[d.row][d.col]=d.fromTile;}
 for(const [id,fp]of Object.entries(before.fingerprints))assert.equal(sha(byId.get(id).map),fp,id+' exact original grid');
 const outfall=byId.get('DRENWICK_WEST_OUTFALL_MAP');
 assert.equal(outfall.notes,'Scenery-only canal settling ground; the canal enters a boat-scale tunnel through the western hill ridge, re-emerges in chunk (-2,3), and joins the western river in chunk (-3,3). Inaccessible: no seam/border/transition, fail-closed at the shared placement authority. No items, NPCs, encounters, or interactions.');
 outfall.notes='Scenery-only canal settling ground; the canal enters a boat-scale tunnel through the western hill ridge and continues underground toward the coast. Inaccessible: no seam/border/transition, fail-closed at the shared placement authority. No items, NPCs, encounters, or interactions.';
 return copy;
}
module.exports={beforeWesternChunks};
