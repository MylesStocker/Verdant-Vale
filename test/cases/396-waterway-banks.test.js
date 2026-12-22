'use strict';
const assert = require('node:assert/strict');
const {snapshot,sha} = require('../regional-atlas');
const {beforeWaterways} = require('../fixtures/open-country-history');
const {graph} = require('./317-mainland-navigation.test');
const {createContext} = require('../harness');

module.exports = {name:'Three shaped banks retain old footing, open channels, Mornay and story barriers', run(){
  const d=snapshot(), {chunks,tiles,edges}=d;
  const old=beforeWaterways(chunks);
  assert.equal(sha(edges),require('../fixtures/rim-before.json').edges);
  const coords=new Map(chunks.map(c=>[[c.chunkX,c.chunkY].join(),c]));
  const at=(x,y)=>coords.get([Math.floor(x/16),Math.floor(y/15)].join());
  const tile=(x,y)=>at(x,y).map[y%15][x%16];
  const wet=(x,y)=>!!tiles[tile(x,y)].isWater;
  const net=graph(d), prior=graph({...d,chunks:old});
  const gains=new Set(), counts=[0,0,0];
  for(const [i,c] of chunks.entries()) {
    for(let y=0;y<15;y++) for(let x=0;x<16;x++){
      const a=old[i].map[y][x], b=c.map[y][x];
      if(a===b)continue;
      const X=16*c.chunkX+x,Y=15*c.chunkY+y;
      if(X>=266 && X<=283 && Y>=30 && Y<=89) counts[0]++;
      else if(X>=82 && X<=88 && Y>=153 && Y<=204) counts[1]++;
      else if(X>=410 && X<=448 && Y>=87 && Y<=93) counts[2]++;
      else assert.fail('Unexpected change outside three banks at '+[X,Y]);
      if(c.playerAccessible===false)continue;
      if(tiles[a].walkable) {
        assert(tiles[b].walkable);
        assert.equal(tiles[b].encounterEligible,tiles[a].encounterEligible);
      } else if(tiles[b].walkable) {
        assert(a===1 && [23,81,128].includes(b) && tiles[b].encounterEligible);
        gains.add(net.key(c.mapId,x,y));
      }
    }
  }
  assert.deepEqual(counts,[190,91,117]);
  assert.equal(gains.size,50);
  const cut=net.key('EASTERN_FENS_TRAVELLERS_RISE_MAP',10,7);
  for(const [id,x,y,n] of [['MAP3',8,11,0],['EASTERN_BANK_MAP',5,8,12],
    ['EASTERN_FENS_WIDE_WATER_MAP',1,8,25],['MAINLAND_C2R6_MAP',10,0,13]]){
    const pre=prior.flood(id,x,y,cut), post=net.flood(id,x,y,cut);
    assert(post.every((v,k)=>v===pre[k] || (v && gains.has(k))),id+' old routes intact');
    const here=[...gains].filter(k=>post[k]);
    assert.equal(here.length,n);
    here.forEach(k=>gains.delete(k));
  }
  assert.equal(gains.size,0,'no islands or shared banks');
  const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const woods=range(46,i=>range(12,j=>wet(80+j,153+i)).filter(Boolean).length);
  assert.deepEqual([Math.min(...woods),Math.max(...woods)],[4,7]);
  assert(woods.every((_,i)=>wet(85,153+i)||wet(86,153+i)));
  const upper=range(39,i=>[89,90,91].filter(y=>wet(410+i,y)).length);
  assert(upper.every((v,i)=>v>=2 && tile(410+i,90)===1));
  assert(upper.includes(2)&&upper.includes(3));
  for(const x of [271,272]) {
    const bank=range(60,i=>wet(x,30+i)?'w':'d').join('');
    assert(!/w{24}|d{24}/.test(bank));
  }
  const g=createContext();
  g.press('Enter');g.press('Enter');
  for(const legacy of [false,true])for(const [x,y] of [[86,175],[83,202],[428,89],[436,91]]){
    const dest={mapId:at(x,y).mapId,x:x%16*32+16,y:y%15*32+16,cooldown:true};
    assert(g.run('debugMode=true;forceLegacyRegionalView='+legacy+';transitionToLocation('+JSON.stringify(dest)+')'));
    g.run('dialogue.open=false');g.frames(12);
    assert(g.run('saveGame()&&loadGame()'));
    assert.equal(g.run('regionalActiveMapId()'),dest.mapId);
    assert.equal(g.run('player.x'),dest.x);
    assert.equal(g.run('player.y'),dest.y);
  }
  assert.equal(g.run('SAVE_VERSION'),5);
}};
