'use strict';
const {opened:nowOpen}=require('../fixtures/open-country-history');
const {beforeRidgeEdges}=require('../fixtures/world-border-history');
const assert=require('assert/strict');
const {createContext}=require('../harness');
const {sha}=require('../regional-atlas');
const {beforeWorldFillChunks}=require('../fixtures/world-map-infill-history');
const {beforeWorldBorderChunks,beforeWorldBorderMetadata}=require('../fixtures/world-border-history');
const before=require('../fixtures/world-map-infill-before.json');
const manifest=require('../../Art/qa/world-map-infill/added-chunks.json');
const expectedCoords=[[-8,-15],[-7,-15],[-6,-15],[1,-15],[2,-15],[-8,-14],[-8,-6],[-8,-5],[-7,-5],[0,-3],[0,-2],[1,-2],[30,-1],[30,4],[30,5],[12,10],[30,10],[12,11],[13,11],[30,11],[0,12],[1,12],[2,12],[10,12],[11,12],[12,12],[13,12],[14,12],[15,12],[22,12],[23,12],[29,12],[30,12]];
module.exports={name:'World map infill: all 33 voids, scenery-only access, continuous reservoir and byte-identical existing world',run(){
 const g=createContext(),J=s=>JSON.parse(g.run('JSON.stringify('+s+')'));
 const d=J('({chunks:_REGIONAL_CHUNK_DEFINITIONS,edges:EDGE_TRANSITIONS,tiles:TILE_PROPERTIES,metadata:MAP_METADATA})');
 const liveChunks=d.chunks;d.metadata=beforeWorldBorderMetadata(d.metadata,liveChunks);d.chunks=beforeWorldBorderChunks(liveChunks);
 const ids=new Set(manifest.addedChunks.map(c=>c.mapId)),old=beforeWorldFillChunks(liveChunks),added=d.chunks.filter(c=>ids.has(c.mapId));
 assert.equal(sha(old),before.chunkRecordsSha256,'every original record, including grid and metadata, is byte-identical');
 assert.equal(sha(beforeRidgeEdges(d.edges)),before.edgesSha256,'no structural transition changes');
 assert.equal(sha(d.tiles),before.tilesSha256,'no tile properties or IDs changed');
 assert.equal(sha(Object.fromEntries(Object.entries(d.metadata).filter(([id])=>!ids.has(id)))),before.oldMapMetadataSha256,'every existing map metadata entry unchanged');
 assert.deepEqual(added.map(c=>[c.chunkX,c.chunkY]),expectedCoords,'only the precise 33 formerly missing coordinates');
 assert.equal(d.chunks.length,39*28);
 const at=new Map(d.chunks.map(c=>[c.chunkX+','+c.chunkY,c]));assert.equal(at.size,d.chunks.length);
 for(let y=-15;y<=12;y++)for(let x=-8;x<=30;x++)assert.ok(at.has(x+','+y),'no void at '+[x,y]);
 const palette=new Set([0,1,3,23,81,88,120,127,128,134]);
 for(const c of added){
  assert.equal(c.map.length,15);assert.ok(c.map.every(r=>r.length===16&&r.every(t=>palette.has(t))),'existing scenery terrain only');
  assert.equal(c.playerAccessible,false);assert.equal(c.allowRandomEncounters,false);assert.equal(c.allowSave,false);
  assert.equal(c.itemSetId,undefined);assert.equal(g.run(`mapEntryForId('${c.mapId}').items.length`),0);
  assert.equal(g.run(`typeof window['${c.mapId}']`),'undefined','no compatibility export');
  assert.equal(g.run(`typeof OUTDOOR_MAP_DECOR['${c.mapId}']`),'undefined','no landmark/decoration content');
  assert.equal(g.run(`typeof MAP_FEATURES['${c.mapId}']`),'undefined','no inspectable/trigger content');
  assert.equal(g.run(`SIMPLE_NPCS.some(n=>n.location==='${c.contentKey}'||n.mapId==='${c.mapId}'||physicalMapIdForNpc(n)==='${c.mapId}')`),false,'no NPC ownership');
  assert.equal(g.run(`debugDestinationById('outdoor:${c.mapId}').disabled`),nowOpen(c.mapId)?undefined:true);
  if(!nowOpen(c.mapId)){
  assert.ok(!d.edges[c.mapId]);
  assert.equal(g.run(`continuousSeamEntries().some(e=>e.from==='${c.mapId}'||e.to==='${c.mapId}')`),false);
  }
  // Match every adjoining pre-existing edge cell exactly, except an unavoidable
  // corner shared by two old neighbors that disagree; that corner matches one.
  for(let r=0;r<15;r++)for(let x=0;x<16;x++)if(r===0||r===14||x===0||x===15){
   const neighbours=[];
   for(const [dx,dy,eligible]of [[-1,0,x===0],[1,0,x===15],[0,-1,r===0],[0,1,r===14]]){
    if(!eligible)continue;const n=at.get((c.chunkX+dx)+','+(c.chunkY+dy));if(!n||ids.has(n.mapId))continue;
    neighbours.push(dx===-1?n.map[r][15]:dx===1?n.map[r][0]:dy===-1?n.map[14][x]:n.map[0][x]);
   }
   if(neighbours.length)assert.ok(neighbours.includes(c.map[r][x]),'adjoining old terrain is continued at '+c.mapId+':'+[x,r]);
  }
 }
 // Adjacent additions continue the same contours: at least two-thirds of each
 // shared edge matches exactly; remaining steps are ordinary terrain boundaries.
 for(const c of added)for(const [dx,dy]of [[1,0],[0,1]]){
  const n=at.get((c.chunkX+dx)+','+(c.chunkY+dy));if(!n||!ids.has(n.mapId))continue;
  const pairs=dx?c.map.map((r,i)=>[r[15],n.map[i][0]]):c.map[14].map((t,i)=>[t,n.map[0][i]]);
  assert.ok(pairs.filter(([a,b])=>a===b).length>=Math.floor(pairs.length*2/3),'no wholesale terrain change across new chunk edge '+c.mapId+' to '+n.mapId);
  for(const [a,b]of pairs)if(!!d.tiles[a].isWater!==!!d.tiles[b].isWater)assert.ok([0,23,127].includes(d.tiles[a].isWater?b:a),'water meets ordinary shoreline terrain');
 }
 const tile=(x,y)=>at.get(Math.floor(x/16)+','+Math.floor(y/15))?.map[y-Math.floor(y/15)*15][x-Math.floor(x/16)*16];
 const seen=new Set(['8,-10']),q=[[8,-10]];
 for(let i=0;i<q.length;i++)for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const x=q[i][0]+dx,y=q[i][1]+dy,k=x+','+y;if(x<0||x>31||y<-45||y>-1||seen.has(k)||!d.tiles[tile(x,y)]?.isWater)continue;seen.add(k);q.push([x,y]);}
 for(const coord of [[0,-3],[0,-2],[1,-2]]){
  const c=at.get(coord.join(',')),water=c.map.flat().filter(t=>d.tiles[t].isWater).length;
  assert.ok(water>=144,c.mapId+' is at least 60% water');
  for(let y=0;y<15;y++)for(let x=0;x<16;x++)if(d.tiles[c.map[y][x]].isWater)assert.ok(seen.has((c.chunkX*16+x)+','+(c.chunkY*15+y)),'all reservoir water joins existing North Basin, not isolated ponds');
 }
 for(const legacy of [false,true]){
  g.run(`storyCheckpointLab.apply('mq5_assignment_ready');dialogue.open=false;forceLegacyRegionalView=${legacy};saveGame()`);
  const original=g.run('JSON.stringify({world:regionalWorldPosition(),map:mapIdForRef(activeMap),x:player.x,y:player.y,facing:player.facing})'),goodSave=g.run("localStorage.getItem('verdantVale_save')");
  // Live scenery still rejects placement. Suite 392 exercises the promoted screens.
  for(const c of added.filter(c=>!nowOpen(c.mapId))){
   const p=c.map.flat().findIndex(t=>d.tiles[t].walkable);assert.ok(p>=0,'each addition has shoreline or scenic ground for capability test');
   const x=(p%16)*32+16,y=Math.floor(p/16)*32+16,wx=c.chunkX*512+x,wy=c.chunkY*480+y;
   assert.equal(g.run(`placeAtLocation('${c.mapId}',${x},${y})`),false);
   assert.equal(g.run(`commitRegionalWorldPosition('overworld',${wx},${wy})`),false);
   assert.equal(g.run(`transitionToLocation({mapId:'${c.mapId}',x:${x},y:${y},facing:'down'})`),false);
   assert.equal(g.run(`validatePlacement({mapId:'${c.mapId}',x:${x},y:${y}}).ok`),false);
   assert.equal(g.run(`debugWarpToDestination('outdoor:${c.mapId}').success`),false);
   g.run(`localStorage.setItem('verdantVale_save',${JSON.stringify(goodSave)});(function(){const s=JSON.parse(localStorage.getItem('verdantVale_save'));s.location={kind:'regional',regionId:'overworld',worldPxX:${wx},worldPxY:${wy}};localStorage.setItem('verdantVale_save',JSON.stringify(s));})()`);
   const bad=g.run("localStorage.getItem('verdantVale_save')");assert.equal(g.run('loadGame()'),false);assert.equal(g.run("localStorage.getItem('verdantVale_save')"),bad);
   assert.equal(g.run('JSON.stringify({world:regionalWorldPosition(),map:mapIdForRef(activeMap),x:player.x,y:player.y,facing:player.facing})'),original,'all rejected placements/loads are atomic');
  }
  g.run(`localStorage.setItem('verdantVale_save',${JSON.stringify(goodSave)})`);assert.equal(g.run('loadGame()'),true,'old valid save still loads');
 }
 assert.equal(g.run('SAVE_VERSION'),before.saveVersion);assert.equal(g.run('validateGameData().errors'),0);
}};
