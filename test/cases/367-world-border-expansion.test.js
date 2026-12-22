'use strict';
const {opened:nowOpen}=require('../fixtures/open-country-history');
const {beforeRidgeEdges}=require('../fixtures/world-border-history');
const assert=require('assert/strict');
const {createContext}=require('../harness');
const {sha}=require('../regional-atlas');
const {beforeThreeChunkExpansion,beforeWorldBorderChunks,beforeWorldBorderMetadata}=require('../fixtures/world-border-history');
const before=require('../fixtures/world-border-before.json');
const {beforeShingleChunks}=require('../fixtures/shingle-underpass-history');
const manifest=require('../../Art/qa/world-border-expansion/added-chunks.json');
const deltas=require('../../Art/qa/world-border-expansion/grid-deltas.json');
module.exports={name:'World border: exact 41 by 30 scenery ring, preserved world contracts and continuous western river',run(){
 const g=createContext(),J=s=>JSON.parse(g.run('JSON.stringify('+s+')'));
 const d=J('({chunks:_REGIONAL_CHUNK_DEFINITIONS,edges:EDGE_TRANSITIONS,tiles:TILE_PROPERTIES,metadata:MAP_METADATA})');
 const detachedBefore=JSON.stringify(d.chunks),old=beforeWorldBorderChunks(d.chunks);
 const wrongAddition=JSON.parse(detachedBefore);const altered=wrongAddition.find(c=>c.mapId===manifest.addedChunks[0].mapId);altered.allowSave=!altered.allowSave;
 assert.throws(()=>beforeWorldBorderChunks(wrongAddition),'historical normalization rejects altered addition');
 const wrongDelta=JSON.parse(detachedBefore),firstDelta=deltas[0];
 assert.ok(firstDelta,'river extension changes existing scenery');
 const alteredRow=wrongDelta.find(c=>c.mapId===firstDelta.mapId).map[firstDelta.row];
 alteredRow[firstDelta.col]=alteredRow[firstDelta.col]===firstDelta.fromTile?firstDelta.toTile:firstDelta.fromTile;
 assert.throws(()=>beforeWorldBorderChunks(wrongDelta),'historical normalization rejects missing/altered approved delta');
 assert.equal(JSON.stringify(d.chunks),detachedBefore,'normalization never mutates live or supplied records');
 assert.equal(sha(old),before.chunkRecordsSha256,'all prior grids and metadata recovered exactly');
 assert.equal(sha(beforeRidgeEdges(d.edges)),before.edgesSha256,'structural graph unchanged');
 assert.equal(sha(d.tiles),before.tilesSha256,'tile properties and IDs unchanged');
 assert.equal(sha(beforeWorldBorderMetadata(d.metadata,d.chunks)),before.metadataSha256,'all preexisting runtime metadata unchanged');
 d.chunks=beforeThreeChunkExpansion(d.chunks);
 const oldById=new Map(old.map(c=>[c.mapId,c])),added=d.chunks.filter(c=>!oldById.has(c.mapId));
 assert.equal(old.length,1092);assert.equal(added.length,138);assert.equal(d.chunks.length,1230);
 assert.equal(J('Object.keys(MAP_CATALOG).length'),2817);
 assert.equal(d.chunks.filter(c=>c.playerAccessible!==false).length,489);
 assert.equal(d.chunks.filter(c=>c.allowRandomEncounters!==false).length,469);
 const at=new Map(d.chunks.map(c=>[c.chunkX+','+c.chunkY,c]));assert.equal(at.size,1230);
 for(let y=-16;y<=13;y++)for(let x=-9;x<=31;x++)assert.ok(at.has(x+','+y),'filled rectangle '+[x,y]);
 const palette=new Set([0,1,3,23,81,88,119,120,127,128,134]);
 const addedIds=new Set(added.map(c=>c.mapId));
 for(const c of added){
  assert.ok(c.chunkX===-9||c.chunkX===31||c.chunkY===-16||c.chunkY===13,'only outer ring additions');
  if(c.chunkX===-9)assert.equal(c.map.flat().filter(t=>d.tiles[t].isWater).length,0,'western border must not reflect a duplicate river');
  assert.equal(c.map.length,15);assert.ok(c.map.every(r=>r.length===16&&r.every(t=>d.tiles[t]&&palette.has(t))));
  assert.equal(c.playerAccessible,false);assert.equal(c.allowRandomEncounters,false);assert.equal(c.allowSave,false);
  assert.equal(c.itemSetId,undefined);assert.equal(g.run(`mapEntryForId('${c.mapId}').items.length`),0);
  assert.equal(g.run(`typeof window['${c.mapId}']`),'undefined','no compatibility export');
  assert.equal(g.run(`typeof OUTDOOR_MAP_DECOR['${c.mapId}']`),'undefined');
  assert.equal(g.run(`typeof MAP_FEATURES['${c.mapId}']`),'undefined');
  assert.equal(g.run(`SIMPLE_NPCS.some(n=>n.location==='${c.contentKey}'||n.mapId==='${c.mapId}'||physicalMapIdForNpc(n)==='${c.mapId}')`),false);
  assert.equal(g.run(`debugDestinationById('outdoor:${c.mapId}').disabled`),nowOpen(c.mapId)?undefined:true);
  if(!nowOpen(c.mapId)){
  assert.ok(!d.edges[c.mapId]);
  assert.equal(g.run(`continuousSeamEntries().some(e=>e.from==='${c.mapId}'||e.to==='${c.mapId}')`),false);
  }
 }
 // The border inherits adjacent old terrain without a new seam or abrupt strip.
 for(const c of added)for(const [dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]]){
  const n=at.get((c.chunkX+dx)+','+(c.chunkY+dy));if(!n)continue;
  const pairs=dx?c.map.map((r,i)=>[r[dx===1?15:0],n.map[i][dx===1?0:15]]):c.map[dy===1?14:0].map((t,i)=>[t,n.map[dy===1?0:14][i]]);
  const matches=pairs.filter(([a,b])=>a===b).length;
  if(!addedIds.has(n.mapId))assert.equal(matches,pairs.length,'exact adjoining original edge '+c.mapId+' to '+n.mapId);
  else assert.ok(matches>=Math.ceil(pairs.length*2/3),'new border edges continue terrain '+c.mapId+' to '+n.mapId);
 }
 const deltaKeys=new Set(deltas.map(c=>c.mapId+':'+c.row+','+c.col));let changed=0;
 for(const c of beforeShingleChunks(d.chunks)){
  const prior=oldById.get(c.mapId);if(!prior)continue;
  for(let y=0;y<15;y++)for(let x=0;x<16;x++){
   if(c.playerAccessible!==false)assert.equal(c.map[y][x],prior.map[y][x],'playable grid remains unchanged');
   if(d.tiles[prior.map[y][x]].isWater)assert.ok(d.tiles[c.map[y][x]].isWater,'old water footprint preserved');
   if(c.map[y][x]!==prior.map[y][x]){changed++;assert.ok(deltaKeys.has(c.mapId+':'+y+','+x));}
  }
 }
 assert.equal(changed,deltas.length,'only explicitly recorded cell changes');
 const tile=(x,y)=>at.get(Math.floor(x/16)+','+Math.floor(y/15))?.map[y-Math.floor(y/15)*15][x-Math.floor(x/16)*16];
 assert.ok(d.tiles[tile(-20,50)].isWater,'existing canal face is water');
 const seen=new Set(['-20,50']),q=[[-20,50]];
 for(let i=0;i<q.length;i++)for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
  const x=q[i][0]+dx,y=q[i][1]+dy,k=x+','+y;
  if(seen.has(k)||!d.tiles[tile(x,y)]?.isWater)continue;seen.add(k);q.push([x,y]);
 }
 assert.ok(d.tiles[tile(8,-10)].isWater,'reservoir sample remains water');
 assert.ok(!seen.has('8,-10'),'western river does not accidentally join North Basin reservoir');
 for(const [x,y]of [[-16,-225],[-78,194]]){
  assert.ok(d.tiles[tile(x,y)].isWater,'separate natural channel remains water at '+[x,y]);
  assert.ok(!seen.has(x+','+y),'western river does not capture separate fen/woodland channel '+[x,y]);
 }
 assert.ok(q.some(([x,y])=>y===-240),'western river reaches north map edge');
 assert.ok(q.some(([x,y])=>y===209),'western river reaches south map edge');
 assert.ok(seen.has('-46,45')&&seen.has('-44,59'),'old canal stays joined to both river directions');
 assert.equal(tile(-19,50),119,'canal portal hill remains unchanged');
 for(const legacy of [false,true]){
  g.run(`storyCheckpointLab.apply('mq5_assignment_ready');dialogue.open=false;forceLegacyRegionalView=${legacy};saveGame()`);
  const original=g.run('JSON.stringify({world:regionalWorldPosition(),map:mapIdForRef(activeMap),x:player.x,y:player.y,facing:player.facing})'),goodSave=g.run("localStorage.getItem('verdantVale_save')");
  // Live scenery still rejects placement. Suite 392 exercises the promoted screens.
  for(const c of added.filter(c=>!nowOpen(c.mapId))){
   const p=Math.max(0,c.map.flat().findIndex(t=>d.tiles[t].walkable));
   const x=(p%16)*32+16,y=Math.floor(p/16)*32+16,wx=c.chunkX*512+x,wy=c.chunkY*480+y;
   assert.equal(g.run(`placeAtLocation('${c.mapId}',${x},${y})`),false);
   assert.equal(g.run(`commitRegionalWorldPosition('overworld',${wx},${wy})`),false);
   assert.equal(g.run(`transitionToLocation({mapId:'${c.mapId}',x:${x},y:${y},facing:'down'})`),false);
   assert.equal(g.run(`validatePlacement({mapId:'${c.mapId}',x:${x},y:${y}}).ok`),false);
   assert.equal(g.run(`debugWarpToDestination('outdoor:${c.mapId}').success`),false);
   g.run(`localStorage.setItem('verdantVale_save',${JSON.stringify(goodSave)});(function(){const s=JSON.parse(localStorage.getItem('verdantVale_save'));s.location={kind:'regional',regionId:'overworld',worldPxX:${wx},worldPxY:${wy}};localStorage.setItem('verdantVale_save',JSON.stringify(s));})()`);
   const bad=g.run("localStorage.getItem('verdantVale_save')");assert.equal(g.run('loadGame()'),false);assert.equal(g.run("localStorage.getItem('verdantVale_save')"),bad);
   assert.equal(g.run(`(function(){const previous=activeMap;try{activeMap=mapRefForId('${c.mapId}');return !canSaveHere()&&saveGame()===false;}finally{activeMap=previous;}})()`),true,'even forced scenery projections cannot save');
   assert.equal(g.run("localStorage.getItem('verdantVale_save')"),bad,'refused save preserves stored bytes');
   assert.equal(g.run('JSON.stringify({world:regionalWorldPosition(),map:mapIdForRef(activeMap),x:player.x,y:player.y,facing:player.facing})'),original,'all rejected placements/loads are atomic');
  }
  g.run(`localStorage.setItem('verdantVale_save',${JSON.stringify(goodSave)})`);assert.equal(g.run('loadGame()'),true,'old valid save still loads');
 }
 assert.equal(g.run('SAVE_VERSION'),before.saveVersion);assert.equal(g.run('validateGameData().errors'),0);
}};
