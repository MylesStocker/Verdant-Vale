'use strict';
const assert=require('assert/strict');
const {J,fresh,dismiss}=require('./301-mornay-manifest.test');
const light=g=>J(g,'carriedLight.serialize()');
const walk=(g,keys,n)=>{keys.forEach(k=>g.hold(k));g.frames(n);keys.forEach(k=>g.release(k));};
function floor(g,col=7,row=7){assert.equal(g.run(`debugWarpToDestination('dungeon:f1',${col},${row}).success`),true);g.run('combat.cooldown=999999;');}
function torch(g){g.run("grantItem('Torch');grantItem('Torch');");assert.equal(g.run("carriedLight.use('Torch')"),true);}
module.exports={name:'Carried light: real input distance, ownership, inventory, persistence and read-only rendering',run(){
 const g=fresh();
 assert.ok(g.run("carriedLight.profile('DUNGEON_MAP')")); // Full rollout scope is asserted in suite 364.
 assert.equal(g.run('SAVE_VERSION'),5);assert.equal(g.run('validateGameData().errors'),0);
 floor(g);torch(g);const bag=g.run('stats.items.length');
 assert.equal(g.run("carriedLight.use('Torch')"),false);assert.equal(g.run('stats.items.length'),bag);
 walk(g,['ArrowRight'],5);assert.equal(light(g).remainingFuel,250-10/32,'actual fractional travel');
 const before=light(g).remainingFuel,x=g.run('player.x'),y=g.run('player.y');
 walk(g,['ArrowRight','ArrowDown'],3);
 assert.ok(Math.abs(light(g).remainingFuel-(before-Math.hypot(g.run('player.x')-x,g.run('player.y')-y)/32))<1e-10,'diagonal distance');
 floor(g,13,7);walk(g,['ArrowRight'],30);const blocked=light(g);walk(g,['ArrowRight'],30);assert.deepEqual(light(g),blocked,'blocked ticks spend no fuel');
 for(const [on,off]of [['menu.open=true','menu.open=false'],['dialogue.open=true','dialogue.open=false'],['choice.open=true','choice.open=false'],['combat.active=true','combat.active=false'],['seraLioraCutscene.active=true','seraLioraCutscene.active=false']]){
  floor(g);g.run(on);const paused=light(g);g.run("carriedLight.walked('DUNGEON_MAP',32)");assert.deepEqual(light(g),paused,'owner pause '+on);assert.equal(g.run("carriedLight.use('Torch')"),false);g.run(off);
 }
 floor(g);g.press('Escape');assert.equal(g.run('menu.open'),true);const paused=light(g);walk(g,['ArrowRight'],30);assert.deepEqual(light(g),paused);g.press('Escape');
 const warpBefore=light(g);g.run("debugWarpToDestination('dungeon:entrance')");walk(g,['ArrowDown'],3);assert.deepEqual(light(g),{...warpBefore,lit:false},'normal floor conserves fuel and extinguishes');floor(g);assert.deepEqual(light(g),{...warpBefore,lit:false},'reentry cannot relight');assert.equal(g.run("carriedLight.use('Relight Torch')"),true);assert.equal(light(g).remainingFuel,warpBefore.remainingFuel-20);
 // Walk onto the ordinary stairs: only the small departure distance is charged,
 // not the distant entrance-hall landing. Then walk back down normally.
 floor(g,7,12);const departure=light(g).remainingFuel;walk(g,['ArrowDown'],9);
 assert.equal(g.run('mapIdForRef(activeMap)'),'DUNGEON_ENTRANCE_MAP');assert.equal(light(g).remainingFuel,departure-16/32);
 const away=light(g);walk(g,['ArrowUp'],10);assert.equal(g.run('mapIdForRef(activeMap)'),'DUNGEON_MAP');assert.equal(light(g).remainingFuel,away.remainingFuel,'entry approach is normal lighting');
 assert.equal(light(g).lit,false);assert.equal(g.run("carriedLight.use('Relight Torch')"),true);
 floor(g);walk(g,['ArrowRight','ArrowDown'],1);const savedLight=light(g),savedBag=J(g,'stats.items');
 assert.equal(g.run('saveGame()'),true);const save=g.run("localStorage.getItem('verdantVale_save')");
 walk(g,['ArrowRight'],4);assert.equal(g.run('loadGame()'),true);dismiss(g);assert.deepEqual(light(g),savedLight);assert.deepEqual(J(g,'stats.items'),savedBag);
 const snapshot=g.run('JSON.stringify({stats,party:persistentParty.serialize(),location:{map:mapIdForRef(activeMap),x:player.x,y:player.y},light:carriedLight.serialize()})');
 for(const invalid of [null,{source:'torch',remainingFuel:251},{source:'torch',remainingFuel:-1},{source:'torch',remainingFuel:0},{source:null,remainingFuel:1},{source:'lantern',remainingFuel:20},{source:['torch'],remainingFuel:20},{source:'torch',remainingFuel:'20'},{source:'torch',remainingFuel:20,cache:1}]){
  g.run(`var invalidSave=JSON.parse(${JSON.stringify(save)});invalidSave.carriedLight=${JSON.stringify(invalid)};localStorage.setItem('verdantVale_save',JSON.stringify(invalidSave));`);
  assert.equal(g.run('loadGame()'),false);assert.equal(g.run('JSON.stringify({stats,party:persistentParty.serialize(),location:{map:mapIdForRef(activeMap),x:player.x,y:player.y},light:carriedLight.serialize()})'),snapshot,'atomic invalid light');
 }
 g.run(`var oldSave=JSON.parse(${JSON.stringify(save)});delete oldSave.carriedLight;localStorage.setItem('verdantVale_save',JSON.stringify(oldSave))`);
 assert.equal(g.run('loadGame()'),true);dismiss(g);assert.deepEqual(light(g),{source:null,remainingFuel:0,lit:false});
 floor(g);g.run("carriedLight.commitLoad({source:'torch',remainingFuel:50.0625});var lightWarnings=[];showWorldToast=s=>lightWarnings.push(s);");
 walk(g,['ArrowRight'],1);assert.equal(light(g).remainingFuel,50);walk(g,['ArrowRight'],2);assert.equal(J(g,'lightWarnings').length,1);
 g.run("carriedLight.commitLoad({source:'torch',remainingFuel:.0625})");walk(g,['ArrowRight'],1);assert.deepEqual(light(g),{source:null,remainingFuel:0,lit:false});assert.equal(J(g,'lightWarnings').length,2);
 const unlitX=g.run('player.x');walk(g,['ArrowRight'],3);assert.equal(g.run('player.x'),unlitX+6,'unlit movement');
 // Actual field input consumes one shared item and does not select a character.
 for(const pair of [false,true]){
  const m=fresh();if(pair)assert.equal(m.run("storyCheckpointLab.apply('mq5_mornay_report_ready')"),true);dismiss(m);floor(m);m.run("stats.items=[createItem('Torch'),createItem('Torch')]");
  m.press('Escape');m.run('menu.itemCursor=0');m.press('Enter');assert.equal(light(m).remainingFuel,250);assert.equal(m.run('stats.items.length'),1);assert.notEqual(m.run('menu.screen'),'partyTarget');m.press('Enter');assert.equal(m.run('stats.items.length'),1);
  assert.deepEqual(J(m,'battleItemGroups()'),[]);assert.equal(m.run("formationItemDefinition('Torch').effect"),'field');
 }
 // Existing normal purchase controller, including insufficient money.
 const s=fresh();s.run("stats.gold=5;Object.assign(shop,{open:true,screen:'buy',stock:MERCHANT_STOCK,cursor:MERCHANT_STOCK.findIndex(i=>i.name==='Torch')});");s.press('Enter');assert.equal(s.run('stats.gold'),0);assert.equal(s.run("stats.items.filter(i=>i.name==='Torch').length"),1);s.press('Enter');assert.equal(s.run("stats.items.filter(i=>i.name==='Torch').length"),1);
 // Existing Drenwick provision choice, at Oda's counter on a workday.
 const oda=fresh();oda.run("day=1;debugWarpToDestination('interior:drenwick_provision_store',7,6);stats.gold=5;");walk(oda,['ArrowUp'],4);oda.press('Enter');dismiss(oda);assert.equal(oda.run('choice.open'),true);oda.press('ArrowDown');oda.press('ArrowDown');oda.press('Enter');dismiss(oda);assert.equal(oda.run('stats.gold'),0);assert.equal(oda.run("stats.items.filter(i=>i.name==='Torch').length"),1);
 // A real Lab entry/exit may replace combat inventories but never the carried light.
 const lab=fresh();floor(lab);torch(lab);const held=light(lab);assert.ok(lab.run("partyCombatLab.enter('lely_esla_one')"));lab.run("carriedLight.walked('DUNGEON_MAP',320)");assert.deepEqual(light(lab),held);assert.equal(lab.run("carriedLight.use('Torch')"),false);assert.equal(lab.run('partyCombatLab.exit()'),true);assert.deepEqual(light(lab),held);
 lab.run("debugMenu.open=false;var lightStory=storyBattle.createContext({id:'torch_isolation',party:SERA_LIORA_OPENING_PROFILES.map(m=>({...m,statuses:[...m.statuses],equipment:{...m.equipment}})),inventory:[...SERA_LIORA_OPENING_INVENTORY]});storyBattle.begin(lightStory,{encounter:['enemy_marsh_wisp'],escape:'blocked',presentation:{label:'Light isolation'}});carriedLight.walked('DUNGEON_MAP',320)");assert.deepEqual(light(lab),held);assert.equal(lab.run("carriedLight.use('Torch')"),false);assert.equal(lab.run('storyBattle.discard(lightStory)'),true);assert.deepEqual(light(lab),held);
 lab.run('persistentParty.resetForNewGame()');assert.deepEqual(light(lab),{source:null,remainingFuel:0,lit:false});
 // Renderer receives the actual screen point, covers the world, keeps RNG/state pure.
 floor(g);g.run("var gradients=[];ctx.createRadialGradient=(...args)=>{gradients.push(args);return {addColorStop(){}}};");
 const stable=g.run('JSON.stringify({stats,party:persistentParty.serialize(),light:carriedLight.serialize(),player})');
 const random=Math.random;Math.random=()=>{throw Error('Rendering consumed gameplay RNG');};try{g.renderFrame();}finally{Math.random=random;}
 assert.equal(g.run('JSON.stringify({stats,party:persistentParty.serialize(),light:carriedLight.serialize(),player})'),stable);
 assert.ok(J(g,'gradients').some(v=>v[0]===g.run('player.x')&&v[1]===g.run('player.y')-12&&v[5]===48));
 g.run("gradients=[];carriedLight.drawOverlay({x:91,y:117})");assert.deepEqual(J(g,'gradients[0]'),[91,105,31.200000000000003,91,105,48]);
 assert.equal(g.run("storyCheckpointLab.apply('mq5_mornay_report_ready')"),true);assert.deepEqual(light(g),{source:null,remainingFuel:0,lit:false});
}};
