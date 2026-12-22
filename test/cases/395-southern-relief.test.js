'use strict';
const assert = require('node:assert/strict');
const {snapshot, sha} = require('../regional-atlas');
const {beforeSouthern,beforeWaterways} = require('../fixtures/open-country-history');
const rim = require('../fixtures/rim-before.json');

module.exports = {name:'Pasture Hollows pools and Kettle Country spurs preserve all playable footing and crossings', run(){
  const {chunks, tiles, edges} = snapshot();
  const prior = beforeSouthern(chunks);
  const southern = beforeWaterways(chunks);
  assert.equal(sha(edges), rim.edges);
  const at = new Map(chunks.map(c => [[c.chunkX,c.chunkY].join(),c]));
  const tile = (x,y) => at.get([Math.floor(x/16),Math.floor(y/15)].join()).map[y%15][(x+256)%16];
  const totals = [0,0];
  let playable = 0;
  for (const [i,c] of southern.entries()) {
    for (let y=0;y<15;y++) for (let x=0;x<16;x++) {
      const a = prior[i].map[y][x], b = c.map[y][x];
      if (a === b) continue;
      const X = c.chunkX*16+x, Y = c.chunkY*15+y;
      const woods = X>=-16 && X<=2 && Y>=180;
      assert(woods || (X>=192 && X<=215 && Y>=165), c.mapId);
      assert((woods ? [1,3,23,120] : [3,119]).includes(b));
      totals[woods ? 0 : 1]++;
      if (c.playerAccessible !== false) {
        playable++;
        assert(!tiles[a].walkable && !tiles[b].walkable && !tiles[b].encounterEligible);
      }
    }
  }
  assert.deepEqual([...totals,playable],[935,593,512]);
  for (const [x,start,t] of [[0,180,3],[208,165,119]]) {
    let run=0;
    for (let y=start;y<330;y++) {
      assert(!tiles[tile(x,y)].walkable);
      run = tile(x,y) === t ? run+1 : 0;
      assert(run<45,'long straight screen boundary at '+[x,y]);
      if (x===208) {
        let width=0;
        for (let i=-15;i<=7;i++) if (tile(x+i,y)===119) width++;
        if (y>=264 && y<=268) assert.equal(width,0,'wooded saddle');
        else assert(width>=2,'pinched ridge at '+y);
      }
    }
  }
}};
