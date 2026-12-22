'use strict';
const assert=require('node:assert/strict');
const {fresh,J,dismiss,openService}=require('./301-mornay-manifest.test');
const {local,fight}=require('./333-struck-entry-expedition.test');
const fen='MAINLAND_CN6RN13_MAP';
const members=g=>J(g,'persistentParty.getView().members.map(m=>[m.hp,m.statuses])');
const sick=['sudden_spots'];
function walk(g,key,n){g.hold(key);try{g.frames(n);}finally{g.release(key);}}
const hut='FEN_LOGGERS_HUT_MAP';
function enter(g){
  local(g,fen,104,80);walk(g,'ArrowLeft',5);
  assert.equal(g.run('regionalActiveMapId()'),hut);
  assert.equal(g.run('dialogue.open||choice.open||canonicalPartyCombat.isActive()'),false);
}
function roll(g,selection=0.1){
  // Force only the ordinary cadence, formation draw, and non-23 roll.
  g.run(`debugMode=false;combat.cooldown=0;player.step=0;Math=Object.create(Math);
    Math.random=(()=>{const rolls=[0.01,${selection},0.9];return ()=>rolls.shift()??0.5})()`);
  walk(g,'ArrowUp',16);
  assert.equal(g.run('canonicalPartyCombat.getView().phase'),'awaiting_action');
}
function rats(g){enter(g);roll(g);}
module.exports={name:'Sudden Spots: hut encounters, contagious walking, inn, persistence and lethal defeat',run(){
  {
    // Approach under continuous controls from the neighbouring Willow Basin.
    const g=fresh();g.run('debugMode=true;MainQuest=5');local(g,'MAINLAND_CN5RN13_MAP',432,400);
    walk(g,'ArrowLeft',416);walk(g,'ArrowUp',160);walk(g,'ArrowLeft',10);
    assert.equal(g.run('regionalActiveMapId()'),hut);
    assert.equal(g.run('persistentParty.hasSpots()'),false);
  }
  for(const legacy of [false,true]){
    const g=fresh(legacy);enter(g);
    assert.equal(g.run('currentEncounterPool()===FEN_LOGGERS_HUT.pool'),true);
    assert.equal(g.run('locationName()'),'Abandoned Logger’s Hut');
    assert.ok(g.run('saveGame()&&loadGame()'));dismiss(g);
    walk(g,'ArrowDown',10);assert.equal(g.run('regionalActiveMapId()'),fen);
    assert.equal(g.run('currentEncounterPool()===GREAT_FEN_FORMATIONS'),true);
    assert.equal(g.run('persistentParty.hasSpots()'),false);
    g.run('stats.atk=100;stats.hp=stats.maxHp=400;persistentParty.joinEsla()');
    // Identical ordinary rats outside do not transmit.
    g.run("canonicalPartyCombat.enter({enemies:Array(3).fill(ENEMY_TEMPLATE_REGISTRY.enemy_marsh_rat),escape:'fastest_living'})");
    fight(g);assert.ok(g.run('stats.hp<400&&!persistentParty.hasSpots()'));
    g.run('persistentParty.recover()');rats(g);fight(g);
    assert.ok(members(g).every(([,s])=>s.join()==='sudden_spots'));
    assert.ok(g.run('saveGame()'));g.run('statusEffects=[]');assert.ok(g.run('loadGame()'));dismiss(g);
    assert.deepEqual(members(g)[0][1],sick);
    g.run('stats.gold=200');openService(g,'gate_inn');g.press('Enter');dismiss(g);
    const max=g.run('stats.maxHp');assert.deepEqual(members(g),[[max,sick],[30,sick]]);
    g.run('persistentParty.walkSpots(32)');assert.deepEqual(members(g),[[max-10,sick],[20,sick]]);
  }
  {
    const g=fresh();enter(g);
    g.run('stats.hp=stats.maxHp=600;stats.atk=100;');
    const groups=[];
    for(const selection of [0.85,0.95,0.65,0.15]){
      roll(g,selection);groups.push(J(g,'canonicalPartyCombat.getView().enemies.map(e=>e.id)'));
      fight(g);
      assert.equal(g.run('persistentParty.hasSpots()'),selection<0.8);
      assert.equal(g.run('regionalActiveMapId()'),hut);
    }
    assert.deepEqual(groups,[['enemy_lantern_moth','enemy_lantern_moth'],['enemy_fen_rootworm'],
      Array(2).fill('enemy_marsh_rat'),Array(3).fill('enemy_marsh_rat')]);
    assert.deepEqual(members(g)[0][1],sick,'repeat bites do not stack');
    assert.ok(g.run('stats.xp>0&&saveGame()&&loadGame()'));
    assert.deepEqual(members(g)[0][1],sick);
  }
  {
    const g=fresh();g.run('stats.hp=stats.maxHp=500;stats.spd=50;Math=Object.create(Math);Math.random=()=>0.5');
    rats(g);
    // Observe for a round so the rats land hits before a successful escape.
    for(const key of ['ArrowRight','ArrowRight','Enter','Enter','Enter'])g.press(key);
    for(let i=0;g.run("canonicalPartyCombat.getView().phase!=='awaiting_action'");i++){
      assert.ok(i<30);g.press('Enter');
    }
    fight(g,'escape');assert.ok(g.run('stats.hp<500'));assert.deepEqual(members(g)[0][1],sick);
    g.press('m');g.press('Enter');g.press('Enter');assert.ok(g.run("menu.slotPicker.confirming&&menu.slotPicker.no"));
    const labels=J(g,"(()=>{const a=[],old=ctx.fillText;try{ctx.fillText=t=>a.push(t);drawMenu();return a;}finally{ctx.fillText=old;}})()");
    assert.ok(labels.includes('Party infected with Sudden Spots')&&labels.includes('Save game?'));
    assert.ok(!labels.some(t=>/no cure/i.test(t)));
    g.press('Enter');assert.equal(g.run("localStorage.getItem('verdantVale_save')"),null);
  }
  {
    const g=fresh();g.run('stats.spd=60');rats(g);fight(g,'escape');
    assert.deepEqual(members(g),[[30,[]]],'unbitten escape');
    g.run('stats.spd=1');rats(g);fight(g,'defeat');assert.deepEqual(members(g),[[30,sick]]);
    local(g,fen,104,80);g.run('debugMode=true;stats.gold=60');
    const day=g.run('day');walk(g,'ArrowRight',32);assert.equal(g.run('stats.hp'),10);
    walk(g,'ArrowLeft',16);assert.ok(g.run('dialogue.open&&stats.gold===0'));
    assert.equal(g.run('day'),day+1);assert.deepEqual(members(g),[[30,sick]]);
  }
  {
    const g=fresh();local(g,fen,104,80);
    g.run(`debugMode=true;persistentParty.joinEsla();statusEffects=['sudden_spots'];
      Math=Object.create(Math);let spread=1/9;Math.random=()=>spread;`);
    walk(g,'ArrowRight',15);g.frames(90);assert.deepEqual(members(g),[[30,sick],[30,[]]]);
    walk(g,'ArrowRight',1);assert.deepEqual(members(g),[[20,sick],[30,[]]]);
    g.run('spread=1/9-1e-8');walk(g,'ArrowRight',16);assert.deepEqual(members(g),[[10,sick],[30,sick]]);
    walk(g,'ArrowLeft',16);assert.deepEqual(members(g),[[0,sick],[20,sick]]);
    walk(g,'ArrowLeft',16);assert.deepEqual(members(g),[[0,sick],[10,sick]]);
  }
  {
    const g=fresh();local(g,fen,104,80);
    g.run(`debugMode=true;persistentParty.joinEsla();statusEffects=['sudden_spots'];
      Math=Object.create(Math);Math.random=()=>0;
      const away={characterId:'esla',available:false,reason:'away',returnMapId:'${fen}'};
      persistentParty.applyAvailabilityChange(persistentParty.prepareAvailabilityChange(away));`);
    walk(g,'ArrowUp',80);assert.equal(g.run('stats.hp'),30,'blocked motion adds no distance');
    walk(g,'ArrowRight',16);
    g.run('persistentParty.applyAvailabilityChange(persistentParty.prepareAvailabilityChange({...away,available:true}))');
    assert.deepEqual(members(g),[[20,sick],[30,[]]]);
    g.run('stats.hp=10;Math.random=()=>0.5');walk(g,'ArrowLeft',16);
    g.run('Math.random=()=>0');walk(g,'ArrowRight',16);
    assert.deepEqual(members(g),[[0,sick],[30,[]]],'Fallen carrier no longer transmits');
  }
}};
