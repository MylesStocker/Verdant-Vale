'use strict';
const {opened:nowOpen}=require('../fixtures/open-country-history');
const assert=require('node:assert/strict');
const {createContext}=require('../harness');
const {sha}=require('../regional-atlas');
const {beforeOuterBelt}=require('../fixtures/world-border-history');
const fp=require('../fixtures/regional-grid-fingerprints').fingerprints;

module.exports={name:'55 by 46 mainland: unchanged old grids, closed scenery, continuous rivers and separate channels',run(){
 const g=createContext();
 const {chunks,tiles}=JSON.parse(g.run('JSON.stringify({chunks:_REGIONAL_CHUNK_DEFINITIONS,tiles:TILE_PROPERTIES})'));
 const old=beforeOuterBelt(chunks);
 assert.equal(sha(old),'b6385f120b5f8eac1cf92afb60f2ffb01bb2be092ca16c7d2c2364fead19e7a0','original 47 by 36 records');
 const original=new Set(old.map(c=>c.mapId));
 for(const c of chunks)assert.equal(sha(c.map),fp[c.mapId]);
 const at=new Map(require('../fixtures/open-country-history').beforeOpenCountry(chunks).map(c=>[[c.chunkX,c.chunkY].join(),c]));
 assert.equal(at.size,55*46);assert.equal(chunks.length,at.size);
 for(let y=-24;y<=21;y++)for(let x=-16;x<=38;x++){
  const c=at.get([x,y].join());assert.ok(c,'filled '+[x,y]);
  if(original.has(c.mapId))continue;
  assert.deepEqual([c.playerAccessible,c.allowSave,c.allowRandomEncounters],[false,false,false]);
  assert.equal(c.map.length,15);assert.ok(c.map.every(r=>r.length===16&&r.every(t=>tiles[t])));
  const id=JSON.stringify(c.mapId);
  if(nowOpen(c.mapId)){assert.ok(g.run(`mapPlayerAccessible(${id})`));continue;}
  assert.ok(g.run(`!EDGE_TRANSITIONS[${id}]&&!mapEntryForId(${id}).items.length&&!validatePlacement({mapId:${id},x:240,y:240}).ok`),c.mapId);
 }
 function tile(x,y){
  const cx=Math.floor(x/16),cy=Math.floor(y/15);
  return at.get([cx,cy].join())?.map[y-cy*15][x-cx*16];
 }
 for(let x=-192;x<=559;x++){
  assert.equal(tile(x,-286),tile(x,-285));assert.equal(tile(x,255),tile(x,254));
 }
 for(let y=-285;y<=254;y++){
  assert.equal(tile(-193,y),tile(-192,y));assert.equal(tile(560,y),tile(559,y));
 }
 // Trace physical water only in the newly authored belt. Each outlet should
 // connect to its own incoming reach without joining its neighbour.
 function trace(x,y){
  const seen=new Set(),queue=[[x,y]];
  for(const [i,j] of queue){
   if(i>=-192&&i<=559&&j>=-285&&j<=254)continue;
   const key=i+','+j;if(seen.has(key)||!tiles[tile(i,j)]?.isWater)continue;
   seen.add(key);queue.push([i+1,j],[i-1,j],[i,j+1],[i,j-1]);
  }
  return seen;
 }
 for(const [x,y,ex,ey] of [[-131,-286,-150,-360],[-25,-286,-33,-360],[102,-286,94,-360],
   [-80,255,-87,329],[-60,255,-60,329],[92,255,84,329],[440,255,451,329],[560,75,623,64]]){
  assert.ok(trace(x,y).has(ex+','+ey),'water reaches outer edge from '+[x,y]);
 }
 assert.ok(!trace(-80,255).has('-60,255'),'woodland channel stays separate');
 assert.ok(!trace(102,-286).has('122,-286'),'peat creek stays separate from open Valmere');
}};
