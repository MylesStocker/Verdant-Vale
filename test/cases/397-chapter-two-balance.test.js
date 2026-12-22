'use strict';
const assert=require('node:assert/strict');
const mill=require('./351-greybank-mill.test');
const {fight}=require('./333-struck-entry-expedition.test');
const {J,dismiss}=require('./301-mornay-manifest.test');

module.exports={name:'Chapter two budgets, local leaders, victory XP and active-member payments',run(){
  const g=mill.fresh();
  const old=J(g,"ENEMY_TEMPLATE_REGISTRY.enemy_mudwrack_snapper");
  assert.deepEqual([old.maxHp,old.atk,old.def],[115,27,20]);
  assert.deepEqual(J(g,'GREYBANK_BATTLES.map(b=>b.clearXp)'),[700,1000,1600,3500,1200]);
  assert.deepEqual(J(g,'LANTERN_BATTLES.map(b=>b.clearXp)'),[1200,1600,2500,3200,1800,5200]);
  assert.deepEqual(J(g,'MORNAY_REMOVALS.map(b=>b.reward)'),[1750,2050]);
  mill.accept(g);mill.unlock(g);mill.vision(g);
  g.run('stats.atk=1000;stats.spd=65;stats.maxHp=stats.hp=500;stats.def=80');
  const xp=()=>J(g,'persistentParty.getView().members.map(m=>m.xp)');
  for(let i=0;i<4;i++){
    const before=xp();
    const gain=g.run(`GREYBANK_BATTLES[${i}].enemies.reduce((x,k)=>x+ENEMY_TEMPLATE_REGISTRY[k].xp,GREYBANK_BATTLES[${i}].clearXp)`);
    if(i===3){
      mill.encounter(g,i);
      assert.deepEqual(J(g,'canonicalPartyCombat.getView().enemies.map(e=>[e.maxHp,e.atk,e.def])[0]'),[180,39,22]);
      fight(g,'escape');assert.deepEqual(xp(),before);assert.equal(g.run('greybank_wins'),7);
    }
    mill.encounter(g,i);fight(g);
    assert.deepEqual(xp(),before.map(n=>n+gain));
    assert.ok(g.run("saveGame()&&loadGame()"));dismiss(g);
    assert.deepEqual(xp(),before.map(n=>n+gain));
    assert.equal(g.run(`scriptedPartyEncounters.start('greybank',${i})`),false);
  }
  assert.deepEqual(J(g,"ENEMY_TEMPLATE_REGISTRY.enemy_mudwrack_snapper"),old);
  // Use the ordinary save loader to make Esla Fallen just before the report.
  assert.ok(g.run(`saveGame();var invoice=JSON.parse(localStorage.getItem("verdantVale_save"));
    invoice.party.characters[0].hp=0;localStorage.setItem("verdantVale_save",JSON.stringify(invoice));loadGame()`));
  dismiss(g);mill.office(g);
  const before=xp(),gold=g.run('stats.gold');
  mill.talkVoss(g);const stale=g.run('dialogue.callbacks[0]');dismiss(g);stale();
  assert.ok(g.run('saveGame()&&loadGame()'));dismiss(g);stale();
  assert.deepEqual(xp(),[before[0]+4000,before[1]]);
  assert.equal(g.run("persistentParty.getMember('esla').hp"),0);
  assert.equal(g.run("stats.gold"),gold+150);
  assert.equal(g.run('SAVE_VERSION'),5);
}};
