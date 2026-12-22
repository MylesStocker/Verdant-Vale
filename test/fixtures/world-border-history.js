'use strict';
// Historical snapshots are detached. Verify the complete approved addition set
// and every new cell value before reversing only this terrain increment.
const assert=require('assert/strict');
const {beforeShingleChunks,beforeShingleMetadata}=require('./shingle-underpass-history');
const {sha}=require('../regional-atlas');
const manifest=require('../../Art/qa/world-border-expansion/added-chunks.json');
const deltas=require('../../Art/qa/world-border-expansion/grid-deltas.json');
const approved=require('./world-border-before.json');
const outsideNovember7Bounds = c => c.chunkX < -9 || c.chunkX > 31 || c.chunkY < -16 || c.chunkY > 13;
// The later Ridgeback approach changed only these eight cells and widened two
// reciprocal ranges. Verify every new value before recovering earlier snapshots.
function beforeRidgeChunks(chunks){
 const prior=new Map();
 for(const [id,row,start,end,current,old] of [
  ['MAINLAND_C20R7_MAP',13,15,15,0,3],
  ['MAINLAND_C24R8_MAP',1,14,15,58,1],
  ['MAINLAND_C25R8_MAP',1,0,4,58,1],
 ]){
  const matches=chunks.filter(c=>c.mapId===id);
  assert.equal(matches.length,1,id+' unique bridge record');
  const c=matches[0],map=c.map.map(r=>r.slice());
  for(let x=start;x<=end;x++){
   assert.equal(map[row][x],current,id+' reviewed bridge tile '+x+','+row);
   map[row][x]=old;
  }
  prior.set(id,{...c,map});
 }
 return chunks.map(c=>prior.get(c.mapId)||c);
}
const {beforeOpenCountry,beforeOpenEdges,opened,priorNames}=require('./open-country-history');
function beforeRidgeEdges(edges){
 const copy=beforeOpenEdges(edges);
 for(const [left,right,index,range,original] of [
  ['MAINLAND_C20R7_MAP','MAINLAND_C21R7_MAP',1,[13,14],[14,14]],
  ['MAINLAND_C24R8_MAP','MAINLAND_C25R8_MAP',0,[0,1],[0,0]],
 ]){
  for(const [from,dir,targetMap,targetEdge] of [[left,'east',right,'west'],[right,'west',left,'east']]){
   const segment=copy[from][dir][index];
   assert.deepEqual(segment,{targetMap,targetEdge,sourceRange:range},from+' reviewed bridge seam');
   segment.sourceRange=original.slice();
  }
 }
 return copy;
}
function beforeOuterBelt(current) {
 const chunks=beforeOpenCountry(current);
 const outside = c => c.chunkX < -12 || c.chunkX > 34 || c.chunkY < -19 || c.chunkY > 16;
 const belt=chunks.filter(outside);
 assert.equal(belt.length,838);
 assert.equal(sha(belt),'e9eed623b737c6aeef4179243b88958bbd966fde9cffcc241a0f21fd3452fced','55 by 46 outer terrain and metadata');
 return chunks.filter(c=>!outside(c));
}
function beforeThreeChunkExpansion(current) {
 const chunks=beforeOuterBelt(current);
 const additions = chunks.filter(outsideNovember7Bounds);
 assert.equal(additions.length,462);
 assert.equal(sha(additions),'0ff20de71dbac7d257aa8f8373f988100df137a8c129bf19a1b488ca2036ed6f','approved outer scenery records');
 return beforeRidgeChunks(chunks.filter(c => !outsideNovember7Bounds(c)));
}
function beforeWorldBorderChunks(chunks){
 assert.equal(sha(manifest.addedChunks),approved.additionsSha256,'approved border records');
 assert.equal(sha(deltas),approved.deltasSha256,'approved terrain delta set');
 const copy=beforeShingleChunks(beforeThreeChunkExpansion(chunks)),ids=new Set(manifest.addedChunks.map(c=>c.mapId));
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
// The later Chapter 1 playtest changes six enemy stat lines and one hidden
// reward. Recover those exact old values in a detached historical snapshot;
// retain the original hashes and every geographic/content assertion around them.
function beforeEarlyPlaytestTuning(metadata) {
 const copy=JSON.parse(JSON.stringify(metadata));
 const changes={
  enemy_marsh_wisp:[[20,11,1],[14,5,1]],
  enemy_briar_hound:[[24,13,0],[25,10,2]],
  enemy_marsh_wisp_early:[[18,10,0],[10,3,0]],
  enemy_briar_hound_early:[[21,12,1],[16,6,1]],
  enemy_marsh_wisp_sluice_top:[[18,10,0],[10,8,0]],
  enemy_sluice_slime:[[12,5,1],[12,8,1]],
 };
 for(const m of Object.values(copy)) if(Array.isArray(m.encounterPool)) {
  for(const e of m.encounterPool) {
   const role={enemy_bone_guard:'throw_bone',enemy_shade_wraith:'snuff'}[e.id];
   if(role){assert.equal(e.ruinsAction,role,'approved ruins action '+e.id);delete e.ruinsAction;}
   if(!changes[e.id])continue;
   const [now,old]=changes[e.id];
   assert.deepEqual([e.hp,e.atk,e.def],now,'approved playtest stats '+e.id);
   assert.equal(e.maxHp,e.hp);
   [e.hp,e.atk,e.def]=old;e.maxHp=e.hp;
  }
 }
 // These four existing items later gained one page of marginalia each.
 for (const [map,id,line] of [
  ['DUNGEON3_TL_MAP','pickup_dungeon3_tl_ancient_writing','I. Turn <i>east</i> when the halls divide.'],
  ['DUNGEON3_ML_MAP','pickup_dungeon3_ml_garrison_log','II. The roots drink <i>deeper</i> than the well.'],
  ['DUNGEON3_BL_MAP','pickup_dungeon3_bl_scratched_warning','III. At half its length the day bends <i>west</i>.'],
  ['DUNGEON7_MAP','pickup_dungeon7_burial_record','IV. Let the <i>wall</i> keep what the grave cannot.'],
 ]) {
  const pages=copy[map].items.find(item=>item.id===id).lore;
  assert.deepEqual(pages.pop(),[line],'approved additional inscription '+id);
 }
 const items=copy.MAP_N1.items;
 assert.equal(items.length,1);
 assert.deepEqual(items[0],{id:'pickup_map_n1_hollow_potion',name:'Sapper Charge',type:'throwable',damage:50,ignoresDef:true,battleOnly:true,price:200,x:432,y:48,picked:false,examine:true,examinePages:[['Something glints in the grass at the foot of the treeline.'],['Got Sapper Charge.']]});
 items[0]={id:'pickup_map_n1_hollow_potion',name:'Potion',type:'potion',heals:20,price:30,x:432,y:48,picked:false,examine:true,examinePages:[['Something glints in the grass at the foot of the treeline.'],['Got Potion.']]};
 return copy;
}
function beforeWorldBorderMetadata(metadata,chunks){
 const old=beforeWorldBorderChunks(chunks),byId=new Map(old.map(c=>[c.mapId,c]));
 const ids=new Set(manifest.addedChunks.map(c=>c.mapId));
 const copy=beforeShingleMetadata(beforeEarlyPlaytestTuning(metadata));
 // Validate the complete later hut record, including terrain and encounter
 // weights, before comparing the maps that existed at the border snapshot.
 assert.equal(sha(copy.FEN_LOGGERS_HUT_MAP),'7e6e60763f0b8f740decf94564702151d452f226f069d414c0247dd724f2740c','approved logger hut');
 delete copy.FEN_LOGGERS_HUT_MAP;
 // These seven discrete locations were added after the world-border snapshot.
 // Strip only those exact keys; all regional entries still participate in the
 // historical hash, including every pre-existing meadow and Wetwoods record.
 const currentRegionalIds=new Set(chunks.map(c=>c.mapId));
 for(const room of ['DRIVE','GALLERY','PARLOUR','DINING','KITCHEN','STUDY','CHIMNEY']){
  const id='ESTATE_'+room+'_MAP';
  assert.equal(copy[id]?.id,id,'approved estate addition '+id);
  assert.equal(copy[id].allowRandomEncounters,false);
  assert.ok(!currentRegionalIds.has(id),'estate room remains outside regional topology');
  delete copy[id];
 }

 for(const id of ids)delete copy[id];
 for(const c of chunks.filter(outsideNovember7Bounds))delete copy[c.mapId];
 const currentById=new Map(chunks.map(c=>[c.mapId,c]));
 for(const [id,c]of byId)if(copy[id]?.map){
  assert.deepEqual(copy[id].map,currentById.get(id).map,id+' metadata grid matches canonical grid');
  if(!opened(id)&&priorNames.has(id)){
   assert.equal(copy[id].displayName,currentById.get(id).displayName);
   copy[id].displayName=priorNames.get(id);
  }
  if(opened(id)){
   const live=currentById.get(id);
   assert.equal(copy[id].allowSave,true);
   assert.equal(copy[id].allowRandomEncounters,true);
   assert.equal(copy[id].displayName,live.displayName);
   assert.equal(copy[id].notes,live.notes);
   const pool=copy.MAINLAND_CN8R0_MAP.encounterPool;
   Object.assign(copy[id],{allowSave:false,allowRandomEncounters:false,displayName:c.displayName,notes:c.notes,encounterPool:pool});
  }
  copy[id].map=c.map;
 }
 return copy;
}
module.exports={beforeOuterBelt,beforeRidgeEdges,beforeThreeChunkExpansion,beforeWorldBorderChunks,beforeWorldBorderMetadata};
