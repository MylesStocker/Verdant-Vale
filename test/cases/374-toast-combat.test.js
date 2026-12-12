'use strict';
const assert = require('node:assert/strict');
const {J, dismiss, place} = require('./301-mornay-manifest.test');
const {local, fight} = require('./333-struck-entry-expedition.test');
const {view, input, command, acknowledge} = require('./340-peat-maw-swallow.test');
const {fresh, accept, solo, stand, startPortrait, select} = require('./372-toast-estate.test');

function accepted(alone=false) {
  const g = fresh();
  if (alone) solo(g);
  accept(g);
  return g;
}
function cup(g) {
  stand(g,'ESTATE_PARLOUR_MAP',3,4);
  g.press('Enter'); dismiss(g);
  assert.equal(g.run("stats.items.filter(i=>i.name==='Estate Cup').length"),1);
}
function mistake(g) {
  startPortrait(g,J(g,"ESTATE_PORTRAITS.find(p=>p.id==='estate_fish_1')"));
  select(g,/use/i); select(g,/cup/i); select(g,/use/i);
}
function strengthen(g) {
  g.run('stats.hp=stats.maxHp=500;stats.def=80;stats.atk=1000;stats.spd=100');
}
function spoils(g) {
  return J(g,'[stats.gold,stats.xp,stats.items.map(i=>i.name),persistentParty.serialize().characters.map(m=>m.xp)]');
}
function atSite(g,id) {
  const site=J(g,'ESTATE_BATTLES['+id+']');
  local(g,site.mapId,(site.col+.5)*32,(site.row+.5)*32);
  assert.equal(g.run('canWalk(player.x,player.y)'),true);
  return site;
}
function openSite(g,id) {
  atSite(g,id);g.press('Enter');dismiss(g);
  assert.equal(g.run('choice.open'),true,'encounter is reachable by ordinary interaction');
  select(g,/clear/i);
  assert.equal(view(g).active,true);
}
function reachVictory(g) {
  for(let rounds=0;view(g).phase!=='victory';rounds++){
    assert.ok(rounds<15);
    while(view(g).phase==='awaiting_action') command(g,'attack');
    assert.equal(view(g).phase,'ready');
    input(g,'confirm'); acknowledge(g);
  }
}
function zeroRewardAndRetry() {
  for (const alone of [false,true]) {
    const g=accepted(alone);cup(g);strengthen(g);
    const before=spoils(g);
    assert.equal(g.run("scriptedPartyEncounters.start('estate_gallery')"),false);
    for(const outcome of ['escape','victory','victory']){
      mistake(g);
      assert.equal(view(g).party.length,alone?1:2);
      const position=J(g,'[mapIdForRef(activeMap),player.x,player.y]');
      if(outcome==='escape') fight(g,'escape');
      else {
        reachVictory(g);
        // An ordinary victory would now draw gold, then attempt a Potion drop.
        g.run("Math.random=()=>{throw Error('rewardless battle rolled for spoils')}");
        input(g,'confirm');g.run('Math.random=()=>.5');
      }
      const receipt=J(g,'canonicalPartyCombat.getReceipt()');
      assert.equal(receipt.outcome,outcome);assert.equal(receipt.rewards,null);
      assert.deepEqual(spoils(g),before);
      assert.deepEqual(J(g,'[mapIdForRef(activeMap),player.x,player.y]'),position);
      assert.equal(g.run('canonicalPartyCombat.finish()'),false);
      assert.equal(g.run('toast_battle_wins'),0);
      assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);
    }
  }
}
function badEntryAndDefeat() {
  const g=accepted(true);cup(g);
  const p=J(g,"ESTATE_PORTRAITS.find(p=>p.id==='estate_fish_1')");
  startPortrait(g,p);select(g,/use/i);select(g,/cup/i);
  const before=spoils(g);
  // A malformed canonical enemy is an entry-preflight failure, before any
  // party resource, object, receipt or quest stage may change.
  g.run('var priorBatAtk=ENEMY_TEMPLATE_REGISTRY.enemy_glasswing_bat.atk;ENEMY_TEMPLATE_REGISTRY.enemy_glasswing_bat.atk=NaN');
  select(g,/use/i);
  assert.equal(view(g).active,false);assert.equal(g.run('toast_stage'),1);
  assert.deepEqual(spoils(g),before);
  g.run('ENEMY_TEMPLATE_REGISTRY.enemy_glasswing_bat.atk=priorBatAtk');dismiss(g);
  g.run('stats.hp=1;stats.def=0;stats.spd=1;stats.armor=null;stats.shield=null');
  mistake(g);fight(g,'defeat');assert.equal(g.run('toast_battle_wins'),0);
  assert.equal(g.run('toast_stage'),1);assert.equal(g.run("persistentParty.isAvailable('esla')"),false);
  assert.equal(g.run("stats.items.filter(i=>i.name==='Estate Cup').length"),1);
  assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);
  strengthen(g);mistake(g);fight(g,'victory');
}
function ordinaryClears() {
  for(const alone of [false,true]){
    const g=accepted(alone);strengthen(g);
    let wins=0;
    for(const id of [1,0,2]){
      const expected=[815,958,1186][id];
      atSite(g,id);g.press('Enter');dismiss(g);select(g,/leave/i);
      assert.equal(view(g).active,false);
      openSite(g,id);fight(g,'escape');assert.equal(g.run('toast_battle_wins'),wins);
      const before=spoils(g);
      openSite(g,id);reachVictory(g);
      // Force every ordinary drop and choose minimum gold.
      g.run('Math.random=()=>0');input(g,'confirm');g.run('Math.random=()=>.5');dismiss(g);
      const rewards=J(g,'canonicalPartyCombat.getReceipt().rewards');
      assert.equal(rewards.xp,expected);
      assert.equal(rewards.gold,[16,22,42][id]);
      assert.deepEqual(rewards.items,['Potion','Potion','Potion']);
      assert.equal(g.run('stats.xp'),before[1]+expected);
      assert.equal(g.run('stats.gold'),before[0]+rewards.gold);
      wins |= 1 << id;
      assert.equal(g.run('toast_battle_wins'),wins);
      assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);
      assert.equal(g.run("scriptedPartyEncounters.start('estate_room',"+id+")"),false);
      assert.equal(g.run('toast_battle_wins'),wins);
    }
  }
}
function partialEscapeRetries() {
  const g=accepted(true);strengthen(g);
  const original=spoils(g);
  const previousRewards=J(g,'persistentParty.serialize().rewards');
  // In these authored formations no enemy can depart. The canonical mixed
  // dead/departed exception therefore cannot turn a partial kill into spoils.
  assert.equal(g.run('ESTATE_BATTLES.every(s=>s.enemies.every(id=>!canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[id]).steal_and_flee))'),true);
  for(let attempt=0;attempt<2;attempt++){
    const entryHp=g.run('stats.hp');
    openSite(g,0);
    const initial=view(g);
    assert.equal(initial.party[0].hp,entryHp);
    assert.deepEqual(initial.enemies.map(e=>e.id),['enemy_lantern_moth','enemy_lantern_moth','enemy_glasswing_bat']);
    assert.ok(initial.enemies.every(e=>e.hp===e.maxHp),'previous enemy damage does not persist across attempts');
    command(g,'attack');input(g,'confirm');acknowledge(g);
    assert.equal(view(g).phase,'awaiting_action');
    assert.deepEqual(view(g).enemies.map(e=>e.hp===0),[true,false,false]);
    command(g,'run');input(g,'confirm');acknowledge(g);
    const escaped=view(g);
    assert.equal(escaped.phase,'escape');
    assert.ok(escaped.enemies.some(e=>e.hp>0&&!e.unusual?.departed));
    assert.ok(escaped.party[0].hp<entryHp,'fighting the first slot costs HP');
    g.run("Math.random=()=>{throw Error('partial escape attempted to roll spoils')}");
    input(g,'confirm');g.run('Math.random=()=>.5');
    assert.equal(g.run('canonicalPartyCombat.getReceipt().rewards'),null);
    assert.deepEqual(J(g,'persistentParty.serialize().rewards'),previousRewards);
    assert.equal(g.run('toast_battle_wins'),0);
    assert.deepEqual(spoils(g),original);
    assert.equal(g.run('stats.hp'),escaped.party[0].hp);
    assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);
  }
  openSite(g,0);fight(g,'victory');
  const receipt=J(g,'canonicalPartyCombat.getReceipt().rewards');
  assert.deepEqual([receipt.xp,receipt.gold,receipt.items],[815,27,[]]);
  assert.equal(g.run('stats.xp'),original[1]+815);
  assert.equal(g.run('stats.gold'),original[0]+receipt.gold);
  assert.equal(g.run('toast_battle_wins'),1);
  assert.deepEqual(J(g,'persistentParty.serialize().rewards').filter(r=>r.id===receipt.id),[receipt]);
  assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);
  const after=spoils(g);
  atSite(g,0);g.press('Enter');
  assert.equal(g.run('choice.open||canonicalPartyCombat.isActive()'),false);
  assert.equal(g.run("scriptedPartyEncounters.start('estate_room',0)"),false);
  assert.deepEqual(spoils(g),after);
}
function paidReturn() {
  const g=accepted();cup(g);strengthen(g);
  openSite(g,0);fight(g,'victory');
  const painting=J(g,"ESTATE_PORTRAITS.find(p=>p.id==='estate_roast_4')");
  startPortrait(g,painting);select(g,/use/i);select(g,/cup/i);select(g,/use/i);dismiss(g);
  assert.equal(g.run('toast_stage'),2);
  place(g,'MORNAY_GATE_INN_MAP',432,388);
  const beforeFee=g.run('stats.gold');
  g.press('Enter');dismiss(g);
  assert.deepEqual(J(g,'[toast_stage,stats.gold,toast_battle_wins]'),[3,beforeFee+2500,1]);
  assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);

  stand(g,'ESTATE_GALLERY_MAP',painting.col,painting.row);g.press('Enter');dismiss(g);
  assert.equal(g.run('choice.open||canonicalPartyCombat.isActive()'),false);
  atSite(g,0);assert.equal(g.run("scriptedPartyEncounters.start('estate_room',0)"),false);
  const xp=g.run('stats.xp');
  openSite(g,1);fight(g,'victory');
  assert.deepEqual(J(g,'[toast_stage,toast_battle_wins,stats.xp]'),[3,3,xp+958]);
  assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);
  assert.equal(g.run("scriptedPartyEncounters.start('estate_room',1)"),false);
}
function fallenGallery() {
  for (const fallen of ['lely','esla']) {
    const g=accepted();cup(g);
    if(fallen==='lely') g.run('stats.hp=0');
    else {
      strengthen(g);assert.equal(g.run('saveGame()'),true);
      g.run('var saved=JSON.parse(localStorage.getItem("verdantVale_save"));saved.party.characters[0].hp=0;localStorage.setItem("verdantVale_save",JSON.stringify(saved))');
      assert.equal(g.run('loadGame()'),true);dismiss(g);
    }
    mistake(g);
    const actor=view(g).party.find(m=>m.characterId===fallen);
    assert.equal(actor.hp,0);
    assert.equal(view(g).currentAlly.characterId,fallen==='lely'?'esla':'lely');
    fight(g,'victory');
    assert.equal(g.run(fallen==='lely'?'stats.hp':"persistentParty.getActiveMember('esla').hp"),0);
    assert.equal(g.run('canonicalPartyCombat.getReceipt().rewards'),null);
  }
}
function fallenAndDefeat() {
  const g=accepted();assert.equal(g.run('saveGame()'),true);
  g.run('var saved=JSON.parse(localStorage.getItem("verdantVale_save"));saved.party.characters[0].hp=0;localStorage.setItem("verdantVale_save",JSON.stringify(saved))');
  assert.equal(g.run('loadGame()'),true);dismiss(g);
  g.run('stats.hp=1;stats.def=0;stats.spd=1;stats.armor=null;stats.shield=null');
  openSite(g,0);fight(g,'defeat');
  assert.equal(g.run('toast_battle_wins'),0);
  strengthen(g);openSite(g,0);fight(g,'victory');
  assert.equal(g.run('toast_battle_wins'),1);
}
module.exports={name:'Terms of the Will — encounter-local spoils, canonical party outcomes and retry',
  run(){zeroRewardAndRetry();badEntryAndDefeat();ordinaryClears();partialEscapeRetries();paidReturn();fallenGallery();fallenAndDefeat();}};
