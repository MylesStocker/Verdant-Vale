'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');
const {createContext} = require('../harness');

// Enter from the real checkpoint restore path. Only the fragile defeat test
// substitutes starting HP in the opening profiles.
function scenario(fragile=false) {
  const read=fs.readFileSync;
  let g;
  try {
    fs.readFileSync=function(file,...args) {
      const source=read.call(this,file,...args);
      if (fragile && String(file).endsWith('/sera-liora-battle-profiles.js'))
        return source.replace('hp:220,maxHp:220','hp:1,maxHp:220').replace('hp:290,maxHp:290','hp:1,maxHp:290');
      return source;
    };
    g=createContext();
  } finally {fs.readFileSync=read;}
  g.press('Enter');g.press('Enter');
  g.run('Math=Object.create(Math);Math.random=()=>.5;dialogue.open=false');
  const world=()=>g.run('JSON.stringify({stats,party:persistentParty.serialize(),player,day,statusEffects,flags:QUEST_FLAG_BINDINGS.map(b=>b.get())})');
  const before=world();
  assert.throws(()=>g.run('sl2Battle.start()'),/holiday/);
  assert.equal(g.run("sl2.restore({route:'mercury',stage:'battle'})"),true);
  g.press('Enter');
  assert.equal(g.run("sl2Battle.getView().phase"),'awaiting_action');
  assert.equal(g.run('sl2Battle.start()'),false);
  const view=()=>JSON.parse(g.run('JSON.stringify(sl2Battle.getView())'));
  const key=(k='Enter')=>{g.run('sl2Battle.update(2)');g.press(k);g.run('sl2Battle.draw(ctx)');};
  const command=name=>{
    for(let n=0;view().selectedCommand!==name;n++) { assert.ok(n<5);key('ArrowRight'); }
    key();
  };
  const play=()=>{
    for(let n=0;['playback','playback_complete'].includes(view().phase);n++) { assert.ok(n<25);key(); }
    assert.equal(world(),before);
  };
  const attack=()=>{
    while(view().phase==='awaiting_action') {command('attack');key();}
    assert.equal(view().phase,'ready');key();
  };
  const clear=()=>{
    g.run('sl2Battle.close();sl2Battle.close()');
    assert.equal(world(),before);
    assert.equal(g.run('storyBattle.hasContext()||combatPlayerState.hasParty()||!!combat.mode'),false);
  };
  return {g,view,key,command,play,attack,clear};
}

module.exports = {
  name:'Mercury Lake — authentic shared Eclipse, mirror playback, strikes, defeat and reset',
  run(){
    {
      const {g,view,key,play,attack,clear}=scenario();
      assert.deepEqual(view().party.map(m=>m.hp),[220,290]);
      attack();play();
      assert.equal(view().distracted,68);
      assert.equal(view().enemies[0].hp,262);
      attack();
      assert.equal(view().distracted,136,'open hits echo for full value at the mirror');
      assert.deepEqual(view().hits,[],'live playback waits for the echo');
      play();
      assert.equal(view().enemies[0].hp,194,'only live attacks debit the engine target');
      assert.equal(view().distracted,170,'only half of the new glint shows through glass');
      assert.deepEqual(view().echo.map(h=>[h.amount,h.now,h.reply]),[[32,16,16],[36,18,18]]);
      attack();
      assert.equal(view().distracted,204,'remaining light returns when the screen opens');
      play();
      assert.equal(view().enemies[0].hp,126);
      assert.equal(view().distracted,272);
      assert.equal(view().phase,'victory');
      assert.equal(view().round,3);
      key();key();
      assert.equal(g.run('sl2.getView().phase'),'quartet');
      assert.equal(g.run('sl2Battle.getView()'),null);
      clear();
    }
    {
      const {g,key,view,command,play,attack,clear}=scenario();
      command('resonance');key('ArrowDown');key();key();
      assert.equal(view().phase,'awaiting_action');
      assert.equal(view().allyActions.length,1);
      assert.equal(view().selectedCommand,'resonance');
      key();
      assert.equal(view().selectedTechniqueId,'eclipse');
      key();key();key();key();
      assert.equal(view().playbackFrame.currentEvent.techniqueId,'eclipse');
      g.run('sl2Battle.update(.6);sl2Battle.draw(ctx)');
      g.press('Enter');
      assert.equal(view().playbackFrame.currentEvent.techniqueId,'eclipse','burst holds playback');
      play();
      const first=view();
      assert.equal(first.mirror,true);
      assert.deepEqual(first.resonance.map(c=>c.strain),[1,1]);
      assert.deepEqual(first.echo.map(h=>h.kind),['eclipse']);
      assert.equal(first.distracted,106);
      attack();
      assert.equal(view().distracted,212);
      assert.ok(view().echoTime>0);
      g.run('sl2Battle.update(.25);sl2Battle.draw(ctx);sl2Battle.draw(ctx)');
      assert.equal(view().distracted,212);
      play();
      assert.equal(view().phase,'victory');
      assert.deepEqual(view().resonance.map(c=>c.strain),[0,0]);
      assert.deepEqual(view().inventory,first.inventory);
      clear();
    }
    {
      const {g,view,key,command,play,attack,clear}=scenario();
      attack();play();
      command('item'); key();key();
      command('attack');key();key();play();
      assert.equal(view().inventory.filter(id=>id==='Elixir').length,1);
      assert.ok(view().echo.some(h=>h.kind==='item' && h.amount===0));
      attack();
      g.run('sl2Battle.update(1.3)');
      assert.equal(view().inventory.filter(id=>id==='Elixir').length,1);
      clear();
    }
    {
      const {view,key,command,play,clear}=scenario();
      for(let round=1;round<=6;round++){
        command('run');command('run');key();play();
      }
      assert.equal(view().phase,'defeat');
      key();
      assert.equal(view().round,1);
      assert.deepEqual(view().echo,[]);
      assert.equal(view().distracted,0);
      assert.deepEqual(view().party.map(m=>m.hp),[220,290]);
      clear();
    }
    {
      const {view,attack,play,key,clear}=scenario(true);
      for(let i=0;view().phase!=='defeat';i++){assert.ok(i<3);attack();play();}
      assert.deepEqual(view().party.map(m=>m.hp),[0,0]);
      key();
      assert.deepEqual(view().party.map(m=>m.hp),[1,1]);
      clear();
    }
  }
};
