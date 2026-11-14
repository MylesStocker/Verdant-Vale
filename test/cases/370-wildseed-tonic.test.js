 'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
const H=require('./170-party-command-rounds.test');
const {J,dismiss}=require('./301-mornay-manifest.test');
const {fresh,save}=require('./354-lantern-house.test');
const {local,fight}=require('./333-struck-entry-expedition.test');
function input(g,key){return g.run(`partyBattleQuickbloomAnimation.update(canonicalPartyCombat.getView(),10);canonicalPartyCombat.handleInput(${JSON.stringify(key)})`);}
function command(g,name){for(let i=0;J(g,'canonicalPartyCombat.getView()').selectedCommand!==name;i++){assert.ok(i<8);input(g,'right');}input(g,'confirm');if(g.run("canonicalPartyCombat.getView().phase==='targeting'"))input(g,'confirm');}
const checks=[],test=(name,run)=>checks.push({name,run});
const base=g=>J(g,"['lely','esla'].map(id=>persistentParty.getMember(id)).map(m=>({id:m.characterId,atk:m.atk,def:m.def,spd:m.spd,maxHp:m.maxHp}))");
function replay(g){g.run('Math.random=()=>{throw Error("replay RNG")};var reel=combatPlayerState.createRoundPlayback(result);for(let i=0;i<reel.frameCount;i++)combatPlayerState.projectRoundPlaybackFrame(reel,i)');}
function tonic(g,target='esla'){
 for(let i=0;J(g,'canonicalPartyCombat.getView()').selectedCommand!=='item';i++){assert.ok(i<8);input(g,'right');}
 input(g,'confirm');for(let i=0;J(g,'canonicalPartyCombat.getView()').selectedItemId!=='Wildseed Tonic';i++){assert.ok(i<40);input(g,'down');}
 input(g,'confirm');const v=J(g,'canonicalPartyCombat.getView()'),id=v.party.find(m=>m.characterId===target).instanceId;
 for(let i=0;J(g,'canonicalPartyCombat.getView()').selectedTargetInstanceId!==id;i++){assert.ok(i<3);input(g,'right');}input(g,'confirm');
}
function finishRound(g){if(g.run("canonicalPartyCombat.getView().phase==='ready'"))input(g,'confirm');for(let i=0;g.run("canonicalPartyCombat.getView().phase==='playback'");i++){assert.ok(i<160);input(g,'confirm');}if(g.run("canonicalPartyCombat.getView().phase==='playback_complete'"))input(g,'confirm');}
test('all 30 recipient/stat/amount combinations are battle-local, replayable and consume one bottle',()=>{
 for(let target=0;target<2;target++)for(let stat=0;stat<3;stat++)for(let amount=1;amount<=5;amount++){
  const g=H.fresh({inventory:['Wildseed Tonic']}),world=H.canonical(g),key=['atk','def','spd'][stat];
  const r=H.resolve(g,H.command(g,[['item',0,'a'+target,'Wildseed Tonic'],['observe',1,0]]),null,[(stat+.1)/3,(amount-.5)/5,...H.HIT,...H.HIT]);
  assert.equal(r.after.party[target].effective[key],r.before.party[target].effective[key]+amount);assert.equal(r.after.party[1-target].effective[key],r.before.party[1-target].effective[key]);
  assert.equal(r.after.party[target][key],r.before.party[target][key]);assert.deepEqual(r.after.inventory,[]);assert.equal(H.canonical(g),world);replay(g);assert.equal(H.canonical(g),world);
 }
});
test('multiple doses stack and remain on later rounds; forged outcomes cannot replay',()=>{
 const g=H.fresh({inventory:['Wildseed Tonic','Wildseed Tonic']});
 let r=H.resolve(g,H.command(g,[['item',0,'a1','Wildseed Tonic'],['item',1,'a1','Wildseed Tonic']]),null,[0,.99,0,.99,...H.HIT,...H.HIT]);assert.equal(r.after.party[1].effective.atk,20);replay(g);
 g.run('var forged=JSON.parse(JSON.stringify(result));forged.events.find(e=>e.type==="item").growth.amount=1');assert.throws(()=>g.run('combatPlayerState.createRoundPlayback(forged)'));
 r=H.resolve(g,H.command(g));assert.equal(r.before.party[1].effective.atk,20);assert.equal(r.after.party[1].effective.atk,20);replay(g);
});
test('field use and invalid combat targets fail without consuming or rolling',()=>{
 const g=fresh();g.run("dialogue.open=false;grantItem('Wildseed Tonic');Math=Object.create(Math);Math.random=()=>{throw Error('unexpected RNG')}");
 const before=g.run('JSON.stringify({stats,party:persistentParty.serialize()})');assert.throws(()=>g.run("persistentParty.useFieldItem('esla','Wildseed Tonic')"));assert.equal(g.run('JSON.stringify({stats,party:persistentParty.serialize()})'),before);
 g.run("menu.open=true;menu.screen='main';menu.itemCursor=groupItems().findIndex(x=>x.name==='Wildseed Tonic')");g.press('Enter');assert.equal(g.run('JSON.stringify({stats,party:persistentParty.serialize()})'),before);
 const h=H.fresh({inventory:['Wildseed Tonic']});H.rejects(h,'combatPlayerState.resolveRound('+JSON.stringify(H.command(h,[['item',0,0,'Wildseed Tonic'],['observe',1,0]]))+')');
 for(const values of ['NaN,0','0,1','-1,0'])assert.throws(()=>h.run('battleTonicOutcome('+values+')'));
});
test('production battle targeting can cancel without RNG or consumption',()=>{
 const g=fresh();g.run("dialogue.open=false;grantItem('Wildseed Tonic');canonicalPartyCombat.enter({enemies:['enemy_marsh_wisp'],escape:'fastest_living'});Math=Object.create(Math);Math.random=()=>{throw Error('unexpected RNG')}");
 while(J(g,'canonicalPartyCombat.getView()').selectedCommand!=='item')input(g,'right');input(g,'confirm');while(J(g,'canonicalPartyCombat.getView()').selectedItemId!=='Wildseed Tonic')input(g,'down');input(g,'confirm');
 assert.equal(g.run('canonicalPartyCombat.getView().targetSide'),'ally');g.run('render();render()');input(g,'cancel');assert.equal(g.run('canonicalPartyCombat.getView().phase'),'item');assert.equal(g.run("stats.items.filter(i=>i.name==='Wildseed Tonic').length"),1);
});
test('victory, escape and defeat remove bonuses; save/load and the next battle start clean',()=>{
 for(const outcome of ['victory','escape','defeat']){
  const g=fresh();g.run('dialogue.open=false');
  if(outcome==='defeat'){save(g);g.run("var d=JSON.parse(localStorage.getItem('verdantVale_save'));d.party.characters[0].hp=0;localStorage.setItem('verdantVale_save',JSON.stringify(d));loadGame();dialogue.open=false;stats.hp=1");}
  const before=base(g);g.run("grantItem('Wildseed Tonic');canonicalPartyCombat.enter({enemies:"+JSON.stringify(outcome==='escape'?['enemy_marsh_wisp','enemy_marsh_wisp']:[outcome==='victory'?'enemy_marsh_wisp':'enemy_hollowback'])+",escape:'fastest_living'});Math=Object.create(Math);Math.random=()=>0");
  tonic(g,outcome==='defeat'?'lely':'esla');if(outcome!=='defeat')command(g,'attack');finishRound(g);
  if(outcome==='escape')g.run('Math.random=()=>0');
  if(outcome==='escape'){while(g.run("canonicalPartyCombat.getView().phase==='awaiting_action'"))command(g,'run');finishRound(g);assert.equal(g.run('canonicalPartyCombat.getView().phase'),'escape');input(g,'confirm');dismiss(g);}else fight(g,outcome);assert.deepEqual(base(g),before);assert.equal(g.run("stats.items.filter(i=>i.name==='Wildseed Tonic').length"),0);
  save(g);assert.deepEqual(base(g),before);g.run("dialogue.open=false;stats.hp=stats.maxHp;canonicalPartyCombat.enter({enemies:['enemy_marsh_wisp'],escape:'fastest_living'})");assert.ok(J(g,'canonicalPartyCombat.getView().effects').every(f=>!f.tonic));
 }
});
test('legacy singleton and formation boosts stay transient and reset with combat',()=>{
 for(const formation of [false,true]){
  const g=createContext();g.run("dialogue.open=false;menu.open=false;stats.hp=100;stats.maxHp=100;stats.atk=8;stats.def=2;stats.spd=7;stats.weapon=stats.armor=stats.shield=stats.accessory=null;stats.items=[];grantItem('Wildseed Tonic');Math=Object.create(Math);Math.random=()=>0");
  if(formation)g.run("initializeFormationState([{enemyId:'enemy_marsh_wisp',slot:0},{enemyId:'enemy_marsh_wisp',slot:1}],{escape:'blocked'});var r=resolveFormationRound({type:'item',itemId:'Wildseed Tonic'});var reel=createFormationRoundPlayback(r);for(let i=0;i<reel.frameCount;i++)projectFormationPlaybackFrame(reel,i)");
  else g.run("combat.enemy={...ENEMY_TEMPLATE_REGISTRY.enemy_marsh_wisp};combat.active=true;combat.phase='item';combat.itemCursor=0;handleCombatAction()");
  assert.equal(g.run('combat.tonicAtk'),1);assert.equal(g.run('stats.atk'),8);assert.equal(g.run('effectiveAtk()'),9);assert.equal(g.run('stats.items.length'),0);g.run('endCombat()');assert.equal(g.run('effectiveAtk()'),8);assert.equal(g.run('combat.tonicAtk+combat.tonicDef+combat.tonicSpd'),0);
 }
});
test('a fallen recipient cancels the dose without consuming or rolling',()=>{
 const g=H.fresh({inventory:['Wildseed Tonic'],party:[{},{hp:1}],enemy:[{atk:40},{atk:40}]});
 const r=H.resolve(g,H.command(g,[['item',0,'a1','Wildseed Tonic'],['observe',1,0]]),['e1','a0','a1','e0'],[...H.HIT,...H.HIT]);
 assert.ok(r.events.some(e=>e.type==='cancel'&&e.reason==='target_dead'));assert.deepEqual(r.after.inventory,['Wildseed Tonic']);assert.ok(r.after.effects.every(f=>!f.tonic));replay(g);

});
test('mud penalties coexist with every tonic stat and do not erase its next-round bonus',()=>{
 for(let k=0;k<3;k++){
  const g=H.fresh({inventory:['Wildseed Tonic'],party:[{},{statuses:['muddied']}]});
  const r=H.resolve(g,H.command(g,[['item',0,'a1','Wildseed Tonic'],['observe',1,0]]),null,[(k+.1)/3,.99,...H.HIT,...H.HIT]);const stat=['atk','def','spd'][k];assert.equal(r.after.party[1].effective[stat],r.before.party[1].effective[stat]+5);replay(g);H.resolve(g,H.command(g));replay(g);
 }
});
test('legacy permanent-bonus saves still load, but the corrected item never writes new permanent bonuses',()=>{
 const g=fresh();save(g);g.run("var d=JSON.parse(localStorage.getItem('verdantVale_save'));d.party.characters[0].statBoosts={maxHp:0,atk:3,def:0,spd:0};d.party.characters[0].atk+=3;localStorage.setItem('verdantVale_save',JSON.stringify(d))");assert.equal(g.run('loadGame()'),true);g.run('dialogue.open=false');
 const level=g.run("persistentParty.getMember('esla').level");g.run("Math=Object.create(Math);Math.random=()=>.5;persistentParty.awardExperience('legacy_tonic_compat',XP_THRESHOLDS[persistentParty.getMember('esla').level])");assert.ok(g.run("persistentParty.getMember('esla').level")>level);assert.equal(g.run("persistentParty.getMember('esla').atk"),g.run("6+persistentParty.getMember('esla').level-1+3"));save(g);
 const raw=g.run("localStorage.getItem('verdantVale_save')"),before=g.run('JSON.stringify(persistentParty.serialize())');g.run('var bad='+raw+";bad.party.characters[0].statBoosts.atk=-1;localStorage.setItem('verdantVale_save',JSON.stringify(bad))");assert.equal(g.run('loadGame()'),false);assert.equal(g.run('JSON.stringify(persistentParty.serialize())'),before);
});
test('three authored rewards contain one tonic each and remain one-time with existing receipts',()=>{
 const g=fresh();g.run('greybank_cache_taken=false;greybank_wins=31');local(g,'GREYBANK_STORE_MAP',400,368);g.press('Enter');dismiss(g);assert.equal(g.run('stats.items.filter(i=>i.name==="Wildseed Tonic").length'),1);g.press('Enter');dismiss(g);assert.equal(g.run('stats.items.filter(i=>i.name==="Wildseed Tonic").length'),1);
 const c=J(g,"SOUTH_DEPTH_CHESTS.find(c=>c.id==='chest_south_depth_6')");local(g,c.mapId,c.x,c.y+24);g.press('Enter');dismiss(g);assert.equal(g.run('stats.items.filter(i=>i.name==="Wildseed Tonic").length'),2);g.press('Enter');dismiss(g);assert.equal(g.run('stats.items.filter(i=>i.name==="Wildseed Tonic").length'),2);
 const s=J(g,'SHINGLE_SUPPLIES[2]');local(g,s.mapId,s.x*32,s.y*32+24);g.press('Enter');dismiss(g);assert.equal(g.run('stats.items.filter(i=>i.name==="Wildseed Tonic").length'),3);save(g);g.press('Enter');dismiss(g);assert.equal(g.run('stats.items.filter(i=>i.name==="Wildseed Tonic").length'),3);
 assert.equal(g.run('validateGameData().errors'),0);assert.equal(g.run('SAVE_VERSION'),5);
});
module.exports={name:'Wildseed Tonic: temporary battle stats, targeting, replay, cleanup and three rewards',checks,run(){for(const c of checks){try{c.run();console.log('  '+c.name);}catch(e){e.message=c.name+': '+e.message;throw e;}}}};
