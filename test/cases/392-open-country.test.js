'use strict';

const assert = require('node:assert/strict');
const {createContext} = require('../harness');
const {graph,J,held} = require('./317-mainland-navigation.test');
const {sha} = require('../regional-atlas');
const {beforeOpenCountry,beforeOpenEdges,opened,beforeShoreline} = require('../fixtures/open-country-history');
const fingerprints = require('../fixtures/regional-grid-fingerprints').fingerprints;

module.exports = {name:'Open country: playable fen, shore and uplands, real crossings, same story gates',run(){
  const g=createContext();
  const d=J(g,'({chunks:_REGIONAL_CHUNK_DEFINITIONS,tiles:TILE_PROPERTIES,edges:EDGE_TRANSITIONS})');
  const old=beforeOpenCountry(d.chunks);
  const originalPass=beforeShoreline(d.chunks);
  beforeOpenEdges(d.edges);
  const net=graph(d), key=net.key;
  const rise=key('EASTERN_FENS_TRAVELLERS_RISE_MAP',10,7);
  const west=net.flood('MAP3',8,11,rise);
  const pre=net.flood('EASTERN_BANK_MAP',5,8,rise);
  const post=net.flood('EASTERN_FENS_WIDE_WATER_MAP',1,8,rise);
  const reserve=net.flood('MAINLAND_C2R6_MAP',10,0);
  const counts={pre:0,post:0,sealed:0};
  let cells=0, fen=0, marsh=0, spans=0, changed=0;
  for(const [i,c] of d.chunks.entries()){
    const id=c.mapId, b=old[i], initial=originalPass[i];
    assert.equal(sha(c.map),fingerprints[id],id);
    assert.equal(id,b.mapId);
    if(b.playerAccessible!==false){
      // Old valid save locations, named features and every walkable tile survive.
      for(let y=0;y<15;y++)for(let x=0;x<16;x++)if(b.map[y][x]!==initial.map[y][x]){
        assert.equal(b.map[y][x],3,id);
        changed++;
      }
    }
    if(!opened(id))continue;
    assert.equal(b.playerAccessible,false);
    assert.ok(c.playerAccessible && c.allowRandomEncounters && c.allowSave);
    assert.ok(Object.keys(d.edges[id]).length>0,id);
    const isFen=c.region==='Great Fen';
    assert.equal(c.encounterProfileId,isFen?'great_fen':'eastern_fens_mornay_hard');
    if(isFen)fen++;
    let a=0,z=0,s=0;
    for(let y=0;y<15;y++)for(let x=0;x<16;x++){
      const t=c.map[y][x], p=key(id,x,y);
      if(isFen&&[23,81,120,127].includes(initial.map[y][x]))marsh++;
      if(t===58){assert.ok(isFen&&d.tiles[b.map[y][x]].isWater);spans++;}
      if(!d.tiles[t].walkable)continue;
      assert.equal(west[p],0,'no chapter one access '+id);
      assert.equal(pre[p]+post[p]+reserve[p],1,'unique return side '+id+' '+x+','+y);
      if(isFen)assert.equal(pre[p],1,'all new fen ground accessible before the Rise');
      a+=pre[p];z+=post[p];s+=reserve[p];
      if(d.tiles[initial.map[y][x]].walkable)cells++; // Count the original increment only.
    }
    assert.ok(a+z+s>0,id+' has reachable land');
    counts[a?'pre':z?'post':'sealed']++;
  }
  assert.deepEqual(counts,{pre:448,post:409,sealed:56});
  assert.deepEqual([cells,fen,marsh,spans,changed],[173981,359,59426,18,2920]);
  assert.equal(pre[key('EASTERN_FENS_MORNAY_THRESHOLD_MAP',8,10)],0);
  assert.equal(west[key('EASTERN_BANK_MAP',5,8)],0);
  const target=key('MAINLAND_C28R6_MAP',11,6);
  assert.equal(post[target],1,'Ridgeback shelf remains reachable');
  // Remove the outward deck on the detached graph, modelling the closed arm.
  d.edges.MAINLAND_C24R8_MAP.east=[];
  assert.equal(net.flood('EASTERN_FENS_WIDE_WATER_MAP',1,8)[target],0,'cannot circle around the toll');

  const trips=[
    ['MAINLAND_C2RN13_MAP',208,48,'Up','Down','MAINLAND_C2RN14_MAP'],
    ['MAINLAND_CN7RN9_MAP',48,208,'Left','Right','MAINLAND_CN8RN9_MAP'],
    ['VALMERE_EXPANSE_C13RN4_MAP',48,112,'Left','Right','VALMERE_EXPANSE_ENVELOPE_C12RN4_MAP'],
    ['MAINLAND_C28R2_MAP',464,208,'Right','Left','MAINLAND_C29R2_MAP'],
    ['MAINLAND_C21R10_MAP',144,432,'Down','Up','MAINLAND_C21R11_MAP'],
    ['MAINLAND_C10R8_MAP',464,272,'Right','Left','MAINLAND_C11R8_MAP'],
  ];
  g.press('Enter');g.press('Enter');
  const active=()=>g.run('regionalActiveMapId()');
  const place=(id,x,y)=>{
    assert.equal(g.run('transitionToLocation('+JSON.stringify({mapId:id,x,y,cooldown:true})+')'),true,id);
    g.run('dialogue.open=false');
  };
  for(const legacy of [false,true]){
    g.run('debugMode=true;forceLegacyRegionalView='+legacy);
    for(const [id,x,y,out,back,dest] of trips){
      place(id,x,y);
      held(g,'Arrow'+out,()=>active()===dest);
      held(g,'Arrow'+back,()=>active()===id);
      assert.deepEqual(J(g,'regionalInvariantErrors()'),[]);
    }
    for(const [row,y] of [[14,336],[12,368]]){
      const start='MAINLAND_CN8RN'+row+'_MAP', end='MAINLAND_CN9RN'+row+'_MAP';
      place(start,400,y);
      held(g,'ArrowLeft',()=>g.run('tileAt(player.x,player.y)===BRIDGE_DECK'));
      assert.equal(g.run('saveGame()&&loadGame()'),true);
      assert.equal(active(),start);
      g.run('dialogue.open=false');
      held(g,'ArrowLeft',()=>active()===end);
      held(g,'ArrowRight',()=>active()===start&&g.run('player.x')>=400);
    }
  }
  // No animation RNG. Camera scrolling and fallback use the same fen clumps.
  const render=J(g,`(()=>{
    const map=mapRefForId('MAINLAND_CN8RN14_MAP'), old=ctx.fillRect, rnd=Math.random;
    const samples=[];
    try{
      Math.random=()=>{throw Error('rendering RNG');};
      for(const [x,y] of [[0,0],[-8*512,-14*480]]){
        const rows=[];
        ctx.fillRect=(a,b,w,h)=>rows.push([ctx.fillStyle,a-x,b-y,w,h]);
        drawMapTiles(map,x,y,{startCol:0,endCol:3,startRow:10,endRow:11});
        samples.push(rows);
      }
    } finally {ctx.fillRect=old;Math.random=rnd;}
    return samples;
  })()`);
  assert.ok(render[0].length>20);
  assert.deepEqual(render[0],render[1]);
}};
