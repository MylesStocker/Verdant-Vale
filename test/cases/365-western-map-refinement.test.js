'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
const {sha}=require('../regional-atlas');
const {beforeWorldBorderChunks}=require('../fixtures/world-border-history');
const before=require('../fixtures/western-map-before.json');
const deltas=require('../../Art/qa/western-map-refinement/grid-deltas.json');
module.exports={name:'Western map: blended scenery, river-connected row-3 canal exit and unchanged placement/state contracts',run(){
 const g=createContext(),J=s=>JSON.parse(g.run('JSON.stringify('+s+')'));
 const defs=beforeWorldBorderChunks(J('_REGIONAL_CHUNK_DEFINITIONS')),byId=new Map(defs.map(c=>[c.mapId,c])),tiles=J('TILE_PROPERTIES');
 // The old terrain must be tested against the matching pre-opening graph.
 const {beforeOpenEdges,opened}=require('../fixtures/open-country-history');
 const live=J('EDGE_TRANSITIONS'),previous=beforeOpenEdges(live);
 const original=new Map(defs.map(c=>[c.mapId,c.map.map(r=>r.slice())]));
 for(const d of deltas){
  const c=byId.get(d.mapId);assert.equal(c.playerAccessible,false,'only scenery changes');
  assert.equal(c.map[d.row][d.col],d.toTile,'exact approved cell '+JSON.stringify(d));
  original.get(d.mapId)[d.row][d.col]=d.fromTile;
 }
 for(const [id,fp]of Object.entries(before.fingerprints)){
  assert.equal(sha(original.get(id)),fp,id+' complete original grid recovered');
  const {map,...metadata}=byId.get(id);assert.deepEqual(metadata,before.metadata[id],id+' metadata unchanged');
  assert.ok(!previous[id],'no new structural entrance in the historical pass');
  assert.equal(!!live[id],opened(id),id+' only the reviewed fen openings have live exits');
 }
 // Original channels and every playable map are retained; the new surface canal
 // lies wholly within the three sealed row-3 scenery chunks.
 for(const c of defs)for(let y=0;y<15;y++)for(let x=0;x<16;x++){
  const old=original.get(c.mapId)[y][x],now=c.map[y][x];
  if(c.playerAccessible!==false)assert.equal(now,old,c.mapId+' protected playable terrain');
  if(tiles[old].isWater)assert.equal(tiles[now].isWater,true,c.mapId+' existing water footprint retained');
 }
 const at=new Map(defs.map(c=>[c.chunkX+','+c.chunkY,c]));
 const tile=(x,y)=>at.get(Math.floor(x/16)+','+Math.floor(y/15))?.map[y-Math.floor(y/15)*15][x-Math.floor(x/16)*16];
 const seen=new Set(['-20,50']),q=[[-20,50]];
 for(let i=0;i<q.length;i++)for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
  const x=q[i][0]+dx,y=q[i][1]+dy,key=x+','+y;
  if(seen.has(key)||!tiles[tile(x,y)]?.isWater)continue;seen.add(key);q.push([x,y]);
 }
 assert.ok(seen.has('-46,45')&&seen.has('-44,59'),'portal channel joins both directions of western river');
 assert.equal(tile(-19,50),119,'hill immediately behind portal');assert.equal(tile(-20,50),1,'water reaches portal face');
 assert.equal(tile(-1,50),original.get('MAINLAND_CN1R3_MAP')[5][15],'eastern barrier preserved');
 // The treeline crosses the old horizontal chunk boundary at varied depths.
 const fronts=[];
 for(let x=-78;x<-18;x++){
  let first=null;for(let y=-58;y<-33;y++)if(tile(x,y)===3){first=y;break;}
  if(first!==null)fronts.push(first);
 }
 assert.ok(new Set(fronts).size>=10,'irregular treeline across chunk rows');
 for(const legacy of [false,true]){
  g.run('storyCheckpointLab.apply("mq5_assignment_ready");dialogue.open=false;forceLegacyRegionalView='+legacy);
  const state=g.run('JSON.stringify({world:regionalWorldPosition(),map:mapIdForRef(activeMap),x:player.x,y:player.y})');
  assert.equal(g.run('transitionToLocation({mapId:"MAINLAND_CN2R3_MAP",x:272,y:304,facing:"down"})'),false,'scenery remains inaccessible');
  assert.equal(g.run('JSON.stringify({world:regionalWorldPosition(),map:mapIdForRef(activeMap),x:player.x,y:player.y})'),state,'rejected placement is atomic');
  assert.equal(g.run('saveGame()&&loadGame()'),true,'existing save round trip');
 }
 assert.equal(g.run('typeof OUTDOOR_MAP_DECOR.MAINLAND_CN2R3_MAP'),'function');
 const state=g.run('JSON.stringify({world:regionalWorldPosition(),map:mapIdForRef(activeMap),x:player.x,y:player.y})');
 g.run('(()=>{const random=Math.random;try{Math.random=()=>{throw Error("render RNG")};drawNeighbourOutdoorContent({mapId:"MAINLAND_CN2R3_MAP",isActiveChunk:false})}finally{Math.random=random}})()');
 assert.equal(g.run('JSON.stringify({world:regionalWorldPosition(),map:mapIdForRef(activeMap),x:player.x,y:player.y})'),state,'deterministic decoration preserves state');
 assert.equal(g.run('SAVE_VERSION'),5);assert.equal(g.run('validateGameData().errors'),0);
}};
