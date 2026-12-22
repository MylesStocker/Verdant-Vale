'use strict';
const assert=require('node:assert/strict');
const {createContext}=require('../harness');
const {J,graph,held}=require('./317-mainland-navigation.test');
const {beforeWaterways,beforeSouthern,beforeRim,beforeRimEdges}=require('../fixtures/open-country-history');
const delta=require('../fixtures/rim-before.json');
const {sha}=require('../regional-atlas');
const fp=require('../fixtures/regional-grid-fingerprints').fingerprints;

module.exports={name:'Narrow banks in both cameras, safe landings, western pools and meadow tongues',run(){
  const g=createContext(),d=J(g,'({chunks:_REGIONAL_CHUNK_DEFINITIONS,edges:EDGE_TRANSITIONS,tiles:TILE_PROPERTIES})');
  const {chunks,edges,tiles}=d;
  const old=beforeRim(chunks), western=beforeSouthern(chunks), prev=beforeRimEdges(edges);
  const at=new Map(chunks.map(c=>[[c.chunkX,c.chunkY].join(),c]));
  const tile=(x,y)=>at.get([Math.floor(x/16),Math.floor(y/15)].join()).map[(y+360)%15][(x+256)%16];
  // Compare reachability before the later gravel bars. Movement below still
  // runs on live grids, including every narrow-bank crossing in both views.
  const net=graph({...d,chunks:beforeWaterways(chunks)}), earlier=graph({chunks:old,edges:prev,tiles});
  const extra=new Set(), trips=[];
  let changed=0;
  for(const [i,c] of chunks.entries()){
    const id=c.mapId;
    assert.equal(sha(c.map),fp[id]);
    for(let y=0;y<15;y++)for(let x=0;x<16;x++){
      const a=old[i].map[y][x],b=western[i].map[y][x];
      if(a===b)continue;
      changed++;
      const X=16*c.chunkX+x,Y=15*c.chunkY+y;
      assert(X<=-252&&Y<-70 || X<-80&&Y>=-65&&Y<=-48,id);
      if(a===1)assert.equal(b,1,'existing open water retained');
      if(c.playerAccessible===false)continue;
      assert(!tiles[a].walkable,'no old save footing changed');
      if(tiles[b].walkable){
        assert(tiles[b].encounterEligible && [23,127].includes(b));
        extra.add(net.key(id,x,y));
      }
    }
    if(c.playerAccessible===false)continue;
    for(const [dx,dy,way] of [[0,1,'south'],[1,0,'east'],[0,-1,'north'],[-1,0,'west']]){
      const b=at.get([c.chunkX+dx,c.chunkY+dy].join());
      if(!b)continue;
      for(let k=0;k<(dx?15:16);k++){
        const get=table=>table[id]?.[way]?.find(e=>e.sourceRange[0]<=k&&k<=e.sourceRange[1]);
        const seg=get(edges), prior=get(prev);
        const x=dx?(dx>0?15:0):k, y=dy?(dy>0?14:0):k;
        const u=dx?15-x:x,v=dy?14-y:y;
        const open=tiles[c.map[y][x]].walkable && tiles[b.map[v][u]].walkable;
        if(b.playerAccessible===false)assert(!open,id+' false scenery exit');
        if(prior){assert.equal(seg?.targetMap,prior.targetMap,id);continue;}
        if(!seg){if(c.playerAccessible && b.playerAccessible)assert(!open,id+' missing '+way+' '+k);continue;}
        assert(open && b.playerAccessible && c.playerAccessible && seg.targetMap===b.mapId);
        const inset=tiles[b.map[v+dy][u+dx]].walkable;
        assert(!inset || !tiles[c.map[y-dy][x-dx]].walkable);
        trips.push({id,way,k,x,y,to:b.mapId,tx:inset?u+dx:u,ty:inset?v+dy:v,inset});
      }
    }
  }
  assert.deepEqual([Object.keys(delta.grids).length,changed,extra.size,trips.length,trips.filter(t=>!t.inset).length],[38,2008,42,2538,1288]);
  const cut=net.key('EASTERN_FENS_TRAVELLERS_RISE_MAP',10,7);
  for(const origin of [['MAP3',8,11],['EASTERN_BANK_MAP',5,8],['EASTERN_FENS_WIDE_WATER_MAP',1,8],['MAINLAND_C2R6_MAP',10,0]]){
    const pre=earlier.flood(...origin,cut), post=net.flood(...origin,cut);
    assert(post.every((v,k)=>v===pre[k] || origin[0]==='EASTERN_BANK_MAP' && extra.has(k)),origin[0]);
    if(origin[0]==='EASTERN_BANK_MAP')for(const k of extra)assert(post[k]);
  }
  const rim=Array.from({length:288},(_,i)=>tiles[tile(-256,-358+i)].isWater?'w':'t').join('');
  assert(!/w{25}|t{25}/.test(rim));
  const edge=Array.from({length:176},(_,i)=>tiles[tile(-256+i,-61)].walkable?'r':'b').join('');
  assert.equal(edge.match(/r+/g).length,7);
  const facing={north:'ArrowUp',south:'ArrowDown',east:'ArrowRight',west:'ArrowLeft'};
  g.press('Enter');g.press('Enter');
  for(const legacy of [false,true]){
    g.run('debugMode=true;forceLegacyRegionalView='+legacy);
    for(const t of trips){
      assert(g.run('transitionToLocation('+JSON.stringify({mapId:t.id,x:t.x*32+16,y:t.y*32+16,cooldown:true})+')'),t.id);
      g.run('dialogue.open=false');
      held(g,facing[t.way],()=>g.run('regionalActiveMapId()')===t.to);
      if(legacy){
        assert.equal(g.run('player.x'),t.tx*32+16,t.to);
        assert.equal(g.run('player.y'),t.ty*32+16,t.to);
      }
    }
    assert(g.run('transitionToLocation({mapId:"VALMERE_EXPANSE_C13RN1_MAP",x:16,y:304,cooldown:true})'));
    held(g,'ArrowLeft',()=>g.run('regionalActiveMapId()')==='VALMERE_EXPANSE_ENVELOPE_C12RN1_MAP');
    g.frames(12);
    assert(g.run('saveGame()&&loadGame()'));
    assert.equal(g.run('regionalActiveMapId()'),'VALMERE_EXPANSE_ENVELOPE_C12RN1_MAP');
    g.run('dialogue.open=false');
    held(g,'ArrowRight',()=>g.run('regionalActiveMapId()')==='VALMERE_EXPANSE_C13RN1_MAP');
    assert.deepEqual(J(g,'regionalInvariantErrors()'),[]);
  }
  assert.equal(g.run('SAVE_VERSION'),5);
}};
