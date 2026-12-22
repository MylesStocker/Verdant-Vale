'use strict';
const assert=require('node:assert/strict');
const {createContext}=require('../harness');
const {J,held,graph}=require('./317-mainland-navigation.test');
const {beforeShoreline,beforeShoreEdges,beforeRim,beforeRimEdges}=require('../fixtures/open-country-history');
const {sha}=require('../regional-atlas');
const fp=require('../fixtures/regional-grid-fingerprints').fingerprints;

module.exports={name:'Visible banks, complete same-side crossings, separate headwaters and fen landmarks',run(){
  const g=createContext();
  const d=J(g,'({chunks:_REGIONAL_CHUNK_DEFINITIONS,tiles:TILE_PROPERTIES,edges:EDGE_TRANSITIONS})');
  const old=beforeShoreline(d.chunks), previous=beforeShoreEdges(d.edges);
  const chunks=beforeRim(d.chunks), edges=beforeRimEdges(d.edges), tiles=d.tiles;
  const byPos=new Map(chunks.map(c=>[[c.chunkX,c.chunkY].join(),c]));
  const at=(x,y)=>byPos.get(x+','+y);
  const tile=(x,y)=>at(Math.floor(x/16),Math.floor(y/15))?.map[(y%15+15)%15][(x%16+16)%16];
  const usable=t=>tiles[t].walkable;
  const has=(table,id,way,k)=>table[id]?.[way]?.some(e=>k>=e.sourceRange[0]&&k<=e.sourceRange[1]);
  let cells=0, renamed=0, grids=0, added=0, basin=0;
  for(const [i,c] of chunks.entries()){
    const id=c.mapId, b=old[i];
    assert.equal(sha(d.chunks[i].map),fp[id],id);
    if(c.displayName!==b.displayName)renamed++;
    if(c.playerAccessible&&c.displayName==='Willow Basin')basin++;
    if(c.displayName.startsWith('CHAMBERI RIVER — '))assert(c.map.flat().some(t=>tiles[t].isWater),id);
    if(c.displayName==='Open Valmere')assert(c.map.flat().every(t=>tiles[t].isWater),id);
    if(sha(c.map)!==sha(b.map))grids++;
    for(let j=0;j<15;j++)for(let k=0;k<16;k++){
      const t=c.map[j][k], prior=b.map[j][k];
      if(t===prior)continue;
      cells++;
      if(c.playerAccessible===false)continue;
      assert.equal(usable(t),usable(prior),id+' previous footing');
      if(usable(t))assert.equal(tiles[t].encounterEligible,tiles[prior].encounterEligible,id);
    }
    if(c.playerAccessible===false)continue;
    for(const [dx,dy,way] of [[1,0,'east'],[0,1,'south'],[-1,0,'west'],[0,-1,'north']]){
      const n=at(c.chunkX+dx,c.chunkY+dy);
      if(!n)continue;
      for(let k=0;k<(dx?15:16);k++){
        const clear=r=>usable(c.map[dy?(dy>0?14-r:r):k][dx?(dx>0?15-r:r):k]) &&
          usable(n.map[dy?(dy>0?r:14-r):k][dx?(dx>0?r:15-r):k]);
        if(n.playerAccessible===false){assert(!clear(0),id+' false exit '+way+' '+k);continue;}
        if(has(previous,id,way,k))assert(has(edges,id,way,k),'retained '+id);
        else if(has(edges,id,way,k)){assert(clear(0)&&clear(1),id);added++;}
        else if(c.playerAccessible && n.playerAccessible)assert(!(clear(0)&&clear(1)),id+' omitted '+way+' '+k);
      }
    }
  }
  assert.deepEqual([cells,grids,renamed,added,basin],[1651,65,521,342,13]);
  const maw=J(g,'MORNAY_REMOVALS.find(v=>v.key==="mornay_peat_hunt")');
  assert(maw.directions.includes(chunks.find(c=>c.mapId===maw.mapId).displayName));
  const earlier=graph({chunks:old,edges:previous,tiles}), current=graph({chunks,edges,tiles});
  const cut=current.key('EASTERN_FENS_TRAVELLERS_RISE_MAP',10,7);
  for(const origin of [['MAP3',8,11],['EASTERN_BANK_MAP',5,8],['EASTERN_FENS_WIDE_WATER_MAP',1,8],['MAINLAND_C2R6_MAP',10,0]]){
    const pre=earlier.flood(...origin,cut), post=current.flood(...origin,cut);
    assert(post.every((v,i)=>v===pre[i]),origin[0]+' identical accessible cells');
  }
  const mouths=[-150,-33,94,160];
  for(const x of mouths){
    const seen=new Set(),q=[[x,-360]];
    for(const [u,v] of q){
      if(v> -286 || !tiles[tile(u,v)]?.isWater || seen.has(u+','+v))continue;
      seen.add(u+','+v);
      q.push([u-1,v],[u+1,v],[u,v-1],[u,v+1]);
    }
    assert(q.some(p=>p[1]===-285),'incoming water reaches '+x);
    assert.deepEqual(mouths.filter(k=>seen.has(k+',-360')),[x]);
  }
  const ridge=Array.from({length:90},(_,k)=>Array.from({length:9},(_,i)=>tile(189+i,75+k)).lastIndexOf(119));
  assert(new Set(ridge).size>=6 && Math.min(...ridge)<2 && Math.max(...ridge)>5, 'ridge crosses the old boundary in both directions');
  assert(Array.from({length:80},(_,k)=>tile(-80+k,-46)).filter(t=>t===1).length>10);
  for(const y of [-6,-4])assert(at(13,y).map.flat().filter(t=>t===128).length<10);
  const stands=J(g,'FEN_STANDS');
  for(const [key,patches] of Object.entries(stands))for(const [x,y,i,j] of patches){
    const c=at(x,y);assert.equal(c.region,'Great Fen');assert(c.playerAccessible);
    if(key==='snag')assert([3,120].includes(c.map[j][i]));
    if(key==='lily')assert.equal(c.map[j][i],1);
  }
  g.press('Enter');g.press('Enter');
  const active=()=>g.run('regionalActiveMapId()');
  for(const legacy of [false,true]){
    g.run('debugMode=true;forceLegacyRegionalView='+legacy);
    for(const [a,b,col] of [[13,-4,0],[10,7,15],[4,8,6],[10,-1,6]]){
      const id=at(a,b).mapId;
      const dest=at(a,b+1).mapId;
      assert(g.run('transitionToLocation('+JSON.stringify({mapId:id,x:col*32+16,y:400,cooldown:true})+')'),id);
      g.run('dialogue.open=false');
      if(a===10&&b===-1){
        assert(tiles[at(a,b+1).map[0][col]].isWater);
        g.hold('ArrowDown');g.frames(45);g.release('ArrowDown');
        assert.equal(active(),id);assert(g.run('player.y')>=448);
      }else{
        held(g,'ArrowDown',()=>active()===dest);
        held(g,'ArrowUp',()=>active()===id);
      }
      assert.deepEqual(J(g,'regionalInvariantErrors()'),[]);
    }
  }
  assert.equal(g.run('SAVE_VERSION'),5);
}};
