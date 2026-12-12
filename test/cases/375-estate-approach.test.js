'use strict';
const assert = require('node:assert/strict');
const {createContext} = require('../harness');
const {graph, J} = require('./317-mainland-navigation.test');

const fen = 'GREAT_FEN_ENVELOPE_C0RN5_MAP';
const gateMap = 'MAINLAND_CN3RN5_MAP';
const here = game => game.run('mapIdForRef(activeMap)');

// Walk the five ordinary seams around the wooded ridge. A single physical
// starting placement suffices; walking and the normal gateways own the rest.
function followMeadowTrail(game) {
  function hold(key, reached) {
    game.hold(key);
    try {
      for (let frame=0; frame<320; frame++) {
        if (reached()) return;
        game.frames();
      }
      assert.fail(key+' stalled at '+JSON.stringify(J(game,'[mapIdForRef(activeMap),player.x,player.y]')));
    } finally { game.release(key); }
  }
  function axis(name, target) {
    const get = () => game.run('player.'+name);
    if (get()===target) return;
    const dir = Math.sign(target-get());
    hold(name==='x'?(dir<0?'ArrowLeft':'ArrowRight'):(dir<0?'ArrowUp':'ArrowDown'),
      () => dir*(get()-target)>=0);
    assert.equal(get(),target);
  }
  function x(col) { axis('x',col*32+16); }
  function y(row) { axis('y',row*32+16); }
  function cross(key, id) { hold(key, () => here(game)===id); }

  cross('ArrowLeft','MAINLAND_CN1RN5_MAP');
  x(4); y(5); x(3);
  cross('ArrowUp','MAINLAND_CN1RN6_MAP');
  y(13); x(2); y(11); x(1); y(3);
  cross('ArrowLeft','MAINLAND_CN2RN6_MAP');
  x(14); y(1);
  cross('ArrowLeft','MAINLAND_CN3RN6_MAP');
  x(10);
  cross('ArrowDown',gateMap);
  y(4); x(12); y(5); x(13); y(10);
}

module.exports = {name:'Terms of the Will: physical meadow approach in both presentations, contract gate and closed return', run() {
  const source=createContext();
  const geography=J(source,'({chunks:_REGIONAL_CHUNK_DEFINITIONS,edges:EDGE_TRANSITIONS,tiles:TILE_PROPERTIES})');
  const network=graph(geography), gate=network.key(gateMap,13,11);
  assert.equal(network.flood('EASTERN_FENS_MORNAY_THRESHOLD_MAP',8,10)[gate],1,'Mornay and the estate gate share a walkable route');
  assert.equal(network.flood('MAP3',8,11)[gate],0,'early Calwick cannot bypass the ferry to reach the gate');
  const doors=J(source,'ESTATE_DOORS');
  assert.deepEqual(doors.filter(d=>!d.source.startsWith('ESTATE_')).map(d=>d.source),[gateMap]);
  assert.deepEqual(doors.filter(d=>!d.target.startsWith('ESTATE_')).map(d=>d.target),[gateMap]);
  for (const legacy of [false,true]) {
    const game=createContext();
    game.run("storyCheckpointLab.apply('terms_of_the_will_ready')");
    game.run('forceLegacyRegionalView='+legacy+';Math=Object.create(Math);Math.random=()=>.99;');
    assert.equal(game.run("transitionToLocation({mapId:'"+fen+"',x:272,y:272})"),true);
    followMeadowTrail(game);
    game.hold('ArrowDown');game.frames(16);game.release('ArrowDown');
    assert.equal(here(game),gateMap,'unaccepted gate stays closed during ordinary movement');
    game.hold('ArrowUp');game.frames(16);game.release('ArrowUp');
    assert.equal(game.run('toast_stage'),0);
    game.run('toast_stage=1'); // gate fixture; the offer is driven in suite 372
    game.hold('ArrowDown');
    try { for(let i=0;i<24&&here(game)===gateMap;i++)game.frames(); }
    finally { game.release('ArrowDown'); }
    assert.equal(here(game),'ESTATE_DRIVE_MAP');
    assert.deepEqual(J(game,'[player.x,player.y]'),[240,400]);
    game.frames(40);
    game.hold('ArrowDown');
    try { for(let i=0;i<48&&here(game)==='ESTATE_DRIVE_MAP';i++)game.frames(); }
    finally {game.release('ArrowDown');}
    assert.equal(here(game),gateMap);
    assert.deepEqual(J(game,'[player.x,player.y,player.facing]'),[432,336,'up']);
    assert.deepEqual(J(game,'regionalInvariantErrors()'),[]);
  }
}};
