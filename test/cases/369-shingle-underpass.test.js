'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
const {J,dismiss,until}=require('./301-mornay-manifest.test');
const {walk}=require('./311-mornay-furnished-door-walks.test');
const {local,fight}=require('./333-struck-entry-expedition.test');
const {fresh,accept,talk,battle,save}=require('./354-lantern-house.test');
const checks=[],test=(name,run)=>checks.push({name,run});
function expedition(){const g=fresh();accept(g);g.run('lantern_stage=5;lantern_wins=15;Math.random=()=>.99');talk(g,'lantern_orren');dismiss(g);assert.equal(g.run('lantern_passage_started'),true);return g;}
function push(g,key,frames=40){g.hold(key);g.frames(frames);g.release(key);g.frames(1);}
function solve(g,n){
 const id=`LANTERN_CAVE_${String(n).padStart(2,'0')}_MAP`;
 walk(g,n===7?240:208,n===7?208:240,'cart approach '+n);
 push(g,n===7?'ArrowDown':'ArrowRight');
 assert.equal(g.run(n===7?'lantern_cart_b':n===2?'lantern_cart_a':'lantern_cart_c'),1);
}
test('twenty dark rooms, every floor connected, unique silhouettes, three registered fauna and a scripted boss',()=>{
 const g=createContext(),defs=J(g,'SHINGLE_CAVE_MAPS'),tiles=J(g,'TILE_PROPERTIES');assert.equal(defs.length,20);assert.equal(new Set(defs.map(m=>JSON.stringify(m.map))).size,20);
 for(const m of defs){
  assert.equal(m.map.length,15);assert.ok(m.map.every(r=>r.length===16));
  const q=[[7,11]],seen=new Set(['7,11']);for(let i=0;i<q.length;i++)for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const x=q[i][0]+dx,y=q[i][1]+dy,k=x+','+y;if(tiles[m.map[y]?.[x]]?.walkable&&!seen.has(k)){seen.add(k);q.push([x,y]);}}
  assert.equal(seen.size,m.map.flat().filter(t=>tiles[t].walkable).length,m.id);
  assert.equal(g.run(`MAP_CATALOG['${m.id}'].lightingProfile`),'dark');
  for(const d of J(g,`SHINGLE_CAVE_DOORS.filter(d=>d.source==='${m.id}')`))assert.ok(seen.has(d.col+','+d.row));
 }
 assert.equal(J(g,'SHINGLE_ENEMY_TEMPLATES').length,3);assert.equal(g.run('SHINGLE_ENEMY_TEMPLATES.every(t=>canonicalEnemyCompatibility(t).compatible)'),true);
 assert.equal(g.run('ENEMY_TEMPLATE_POOLS.some(p=>p.templates.includes(HOLLOWBACK_TEMPLATE))'),false);
 assert.equal(g.run('validateGameData().errors'),0);
});
test('holding movement discovers pushing; queries/render/interaction never push; save and reverse every rail position',()=>{
 for(const [n,flag,key,back]of [[2,'lantern_cart_a','ArrowRight','ArrowLeft'],[7,'lantern_cart_b','ArrowDown','ArrowUp'],[18,'lantern_cart_c','ArrowRight','ArrowLeft']]){
  const g=expedition(),id=`LANTERN_CAVE_${String(n).padStart(2,'0')}_MAP`;
  local(g,id,n===7?240:208,n===7?208:240);
  const before=g.run(flag);g.run('for(let i=0;i<20;i++){canWalk(player.x+2,player.y);shingleUnderpass.draw();}');assert.equal(g.run(flag),before);
  g.press('Enter');assert.equal(g.run('dialogue.open||choice.open'),false,'cart has no interaction');
  push(g,key,8);assert.equal(g.run(flag),0,'brief bump does not shove');
  // A modal breaks consecutive pressure; no delayed shove on return.
  g.run('menu.open=true');push(g,key,30);g.run('menu.open=false');assert.equal(g.run(flag),0);
  push(g,key,40);assert.equal(g.run(flag),1);
  save(g);assert.equal(g.run(flag),1);g.run('dialogue.open=false');
  for(let offset=2;offset<=3;offset++){push(g,key,40);assert.equal(g.run(flag),offset);}
  push(g,key,80);assert.equal(g.run(flag),3,'bounded at safe stop');
  walk(g,n===7?240:368,n===7?368:240,'reachable far side of cart');
  for(let offset=2;offset>=0;offset--){push(g,back,40);assert.equal(g.run(flag),offset);}
  assert.equal(g.run('canWalk(player.x,player.y)'),true);
 }
});
test('ordinary held-input route through both mandatory cart throats and every cave door; no return traps',()=>{
 for(const legacy of [false,true]){
  const g=expedition();g.run(`forceLegacyRegionalView=${legacy};stats.maxHp=stats.hp=500;stats.atk=1000;stats.def=90;stats.spd=50`);
  local(g,'MAINLAND_C21R0_MAP',336,176);until(g,'ArrowUp',()=>g.run('mapIdForRef(activeMap)')==='LANTERN_CAVE_01_MAP');
  for(let n=1;n<14;n++){
   if(n===2||n===7)solve(g,n);
   if(n===12){walk(g,240,208,'boss approach');g.press('Enter');dismiss(g);g.press('Enter');assert.equal(g.run('canonicalPartyCombat.isActive()'),true);fight(g,'victory');assert.equal(g.run('lantern_wins&32'),32);}
   const d=J(g,`SHINGLE_CAVE_DOORS.find(d=>d.source===mapIdForRef(activeMap)&&d.target==='LANTERN_CAVE_${String(n+1).padStart(2,'0')}_MAP')`);
   walk(g,(d.col+.5)*32,(d.row+1.5)*32,'room '+n+' onward');until(g,'ArrowUp',()=>g.run('mapIdForRef(activeMap)')===d.target);
   save(g);
  }
  walk(g,240,112,'far mouth');until(g,'ArrowUp',()=>g.run('mapIdForRef(activeMap)')==='MAINLAND_C22R0_MAP');assert.equal(g.run('lantern_passage_clear'),true);save(g);
  // Dedicated complete door sweep with reversible carts shifted clear.
  g.run('lantern_cart_c=1;lantern_cave_vision_seen=true'); // Vision lifecycle is tested separately below.
  for(const d of J(g,'SHINGLE_CAVE_DOORS')){
   const reverse=J(g,`SHINGLE_CAVE_DOORS.find(d=>d.source===${JSON.stringify(d.target)}&&d.target===${JSON.stringify(d.source)})`);
   local(g,d.source,reverse.x,reverse.y);
   const x=(d.col+.5)*32,y=(d.row+.5)*32;
   const approach=[[x,y+32,'ArrowUp'],[x,y-32,'ArrowDown'],[x+32,y,'ArrowLeft'],[x-32,y,'ArrowRight']].find(([x,y])=>g.run(`canWalk(${x},${y})&&!TILE_PROPERTIES[tileAt(${x},${y})]?.isTransition`));
   assert.ok(approach,d.source);walk(g,approach[0],approach[1],d.source);until(g,approach[2],()=>g.run('mapIdForRef(activeMap)')===d.target);
   assert.equal(g.run('canWalk(player.x,player.y)'),true,d.target);save(g);
  }
 }
});
test('walking selects all three cave fauna; quiet cart rooms suppress rolls; absent Esla cannot start the boss',()=>{
 for(const [roll,id]of [[.1,'enemy_blindstone_crawler'],[.5,'enemy_glasswing_bat'],[.9,'enemy_silt_leech']]){
  const g=expedition();local(g,'LANTERN_CAVE_03_MAP',240,368);g.run(`debugMode=false;combat.cooldown=0;player.step=0;var caveRolls=[0,${roll}];Math.random=()=>caveRolls.length?caveRolls.shift():.5;`);
  push(g,'ArrowRight',16);assert.deepEqual(J(g,'canonicalPartyCombat.getView().enemies.map(e=>e.id)'),[id]);
 }
 const quiet=expedition();local(quiet,'LANTERN_CAVE_02_MAP',208,304);quiet.run('debugMode=false;combat.cooldown=0;Math.random=()=>{throw Error("puzzle must not roll encounters")};');push(quiet,'ArrowRight',16);assert.equal(quiet.run('canonicalPartyCombat.isActive()'),false);
 const g=expedition();g.run("transitionToLocation({mapId:'MORNAY_GATE_INN_MAP',x:240,y:432,state:{inTown:true,currentTownId:'mornay',townBuilding:'mornay_gate_inn'}});fineNeedlework.accept()");dismiss(g);local(g,'LANTERN_CAVE_12_MAP',240,208);
 assert.equal(g.run("persistentParty.isAvailable('esla')"),false);assert.equal(g.run("scriptedPartyEncounters.start('lantern_house',5)"),false);g.press('Enter');assert.match(J(g,'dialogue.pages').flat().join(' '),/Esla needs to be here/);dismiss(g);assert.equal(g.run('lantern_wins'),15);
});
test('new midpoint cannot skip expedition; one-time supplies, closed saves, old completed saves and safe main passage',()=>{
 const g=expedition();talk(g,'lantern_neris');dismiss(g);assert.equal(g.run('lantern_stage'),5);assert.equal(g.run('choice.open'),false);
 const count=g.run('stats.items.length');talk(g,'lantern_orren');dismiss(g);assert.equal(g.run('stats.items.length'),count);
 for(const s of J(g,'SHINGLE_SUPPLIES')){
  local(g,s.mapId,s.x*32,s.y*32+32);const old=g.run('stats.items.length');g.press('Enter');const cb=g.run('dialogue.callbacks[0]');dismiss(g);cb();assert.equal(g.run('stats.items.length'),old+s.items.length);save(g);g.press('Enter');dismiss(g);assert.equal(g.run('stats.items.length'),old+s.items.length);
 }
 local(g,'LANTERN_CAVE_02_MAP',208,240);save(g);const raw=g.run('localStorage.getItem("verdantVale_save")');
 for(const patch of ['d.lantern_cart_a=4','d.lantern_cart_a=-1','d.lantern_cart_a=1.5','d.lantern_cave_supplies=8','d.lantern_passage_clear=true','d.location.localPxX=240;d.location.localPxY=240']){
  g.run('var d='+raw+';'+patch+';localStorage.setItem("verdantVale_save",JSON.stringify(d))');const before=g.run('JSON.stringify([stats,player,lantern_cart_a,lantern_passage_clear])');assert.equal(g.run('loadGame()'),false,patch);assert.equal(g.run('JSON.stringify([stats,player,lantern_cart_a,lantern_passage_clear])'),before);
 }
 g.run('localStorage.setItem("verdantVale_save",'+JSON.stringify(raw)+')');assert.equal(g.run('loadGame()'),true);g.run('dialogue.open=false;lantern_stage=8;lantern_wins=15;lantern_passage_started=false;lantern_cave_supplies=0');save(g);
 g.run('var d=JSON.parse(localStorage.getItem("verdantVale_save"));for(const k of ["lantern_cart_a","lantern_cart_b","lantern_cart_c","lantern_passage_started","lantern_passage_clear","lantern_cave_supplies"])delete d[k];localStorage.setItem("verdantVale_save",JSON.stringify(d))');assert.equal(g.run('loadGame()'),true);assert.equal(g.run('lantern_stage'),8);assert.equal(g.run('SAVE_VERSION'),5);
 g.run('dialogue.open=false;lantern_passage_started=true;lantern_wins=47;lantern_passage_clear=true');
 for(const n of [3,16]){local(g,`LANTERN_CAVE_${String(n).padStart(2,'0')}_MAP`,240,368);assert.equal(g.run('currentLocationAllowsRandomEncounters()'),n===16);}
});
test('boss is authenticated, presence gated and retryable; closed/open shell has readable shared-engine effects',()=>{
 for(const outcome of ['defeat','victory']){
  const g=expedition();g.run('stats.maxHp=stats.hp=500;stats.atk=1000;stats.def=90;stats.spd=50');
  if(outcome==='defeat'){g.run('stats.hp=1;stats.def=0;stats.spd=1;stats.armor=null;stats.shield=null');assert.equal(g.run('saveGame()'),true);g.run('var d=JSON.parse(localStorage.getItem("verdantVale_save"));d.party.characters[0].hp=0;localStorage.setItem("verdantVale_save",JSON.stringify(d))');assert.equal(g.run('loadGame()'),true);g.run('dialogue.open=false');}
  battle(g,5,outcome);assert.equal(g.run('!!(lantern_wins&32)'),outcome==='victory');assert.equal(g.run('lantern_passage_clear'),false);
 }
 const g=expedition();local(g,'LANTERN_CAVE_12_MAP',240,208);g.run('lantern_passage_started=false');assert.equal(g.run("scriptedPartyEncounters.start('lantern_house',5)"),false);
 // Exercise the production pure reducer, which also authenticates combat playback.
 g.run(`var sample={enemies:[{instanceId:'h',name:'Hollowback',hp:300,maxHp:420,atk:30,fenTactic:'shell_cycle',observeCount:0,unusual:{fen:fenCombat.seed()}}],party:[],equipment:{},effects:{}};
 var closed=fenCombat.step(sample,'action','h',1,{});var open=fenCombat.step(closed.state,'action','h',2,{});`);
 assert.equal(g.run('closed.state.enemies[0].unusual.fen.mode'),'charge');assert.equal(g.run('open.state.enemies[0].unusual.fen.mode'),'rest');
 for(const phase of ['closed','open']){g.run(`var hurt=fenCombat.clone(${phase}.state);hurt.enemies[0].hp-=40;var effect=fenCombat.step(hurt,'after',null,2,{previous:${phase}.state});`);assert.equal(g.run('effect.state.enemies[0].hp'),phase==='closed'?280:240);}
});
test('Root Well vision: walking-only, white space, exact return, frozen resources and independent one-time receipt',()=>{
 for(const withEsla of [true,false]){
  const g=expedition();
  if(!withEsla){g.run("transitionToLocation({mapId:'MORNAY_GATE_INN_MAP',x:240,y:432,state:{inTown:true,currentTownId:'mornay',townBuilding:'mornay_gate_inn'}});fineNeedlework.accept()");dismiss(g);}
  local(g,'LANTERN_CAVE_16_MAP',240,289);
  save(g);const stored=g.run('localStorage.getItem("verdantVale_save")');
  const state=()=>g.run('JSON.stringify({stats,party:persistentParty.serialize(),day,lantern_stage,lantern_wins,lantern_passage_clear})');
  const before=state();g.frames(3);assert.equal(g.run('lanternHouse.isActive()'),false,'standing on adjacent tile does not trigger');
  g.run('debugMode=false;player.step=15;combat.cooldown=0;Math.random=()=>{throw Error("vision precedes random encounters")};');
  push(g,'ArrowUp',1);assert.equal(g.run('activeMap===DREAM_MAP&&lanternHouse.phase()==="vision"'),true);
  const back=J(g,'({x:_dreamReturn.x,y:_dreamReturn.y,facing:_dreamReturn.facing,state:_dreamReturn.state})');
  assert.equal(g.run('lantern_cave_vision_seen'),false,'receipt waits for exact return');
  assert.equal(g.run('saveGame()||loadGame()'),false);assert.equal(g.run('localStorage.getItem("verdantVale_save")'),stored);
  const white=J(g,'[player.x,player.y,carriedLight.serialize()]');push(g,'ArrowRight',60);assert.deepEqual(J(g,'[player.x,player.y,carriedLight.serialize()]'),white);
  const cb=g.run('dialogue.callbacks[0]');for(let i=0;i<5;i++)g.press('Enter');
  assert.equal(g.run('mapIdForRef(activeMap)'),'LANTERN_CAVE_16_MAP');assert.equal(g.run('lantern_cave_vision_seen'),true);
  assert.deepEqual(J(g,'({x:player.x,y:player.y,facing:player.facing,state:snapshotLocationState()})'),back);
  assert.equal(state(),before,'no healing, payment, time or quest progress');
  const text=J(g,'dialogue.pages').flat().join(' ');assert.equal(/stopped answering/.test(text),withEsla);
  cb();assert.equal(g.run('mapIdForRef(activeMap)'),'LANTERN_CAVE_16_MAP','stale callback cannot re-enter or overwrite aftermath');
  dismiss(g);g.run('Math.random=()=>.99');save(g);assert.equal(g.run('lantern_cave_vision_seen'),true);
  local(g,'LANTERN_CAVE_16_MAP',240,289);push(g,'ArrowUp',1);assert.equal(g.run('lanternHouse.isActive()'),false,'no repeat after reload');
 }
 const g=expedition();local(g,'LANTERN_CAVE_16_MAP',240,272);g.frames(4);push(g,'ArrowUp',1);assert.equal(g.run('lanternHouse.isActive()'),false,'loading directly on site is inert');
 local(g,'LANTERN_CAVE_16_MAP',240,289);push(g,'ArrowUp',1);const cb=g.run('dialogue.callbacks[0]');g.run('lanternHouse.reset();dialogue.open=false;dialogue.callbacks=null');cb();assert.equal(g.run('mapIdForRef(activeMap)'),'LANTERN_CAVE_16_MAP');assert.equal(g.run('lantern_cave_vision_seen'),false,'interrupted vision remains unseen');
 save(g);g.run('var old=JSON.parse(localStorage.getItem("verdantVale_save"));delete old.lantern_cave_vision_seen;localStorage.setItem("verdantVale_save",JSON.stringify(old));lantern_cave_vision_seen=true');assert.equal(g.run('loadGame()'),true);assert.equal(g.run('lantern_cave_vision_seen'),false);
 g.run('dialogue.open=false;old.lantern_cave_vision_seen="yes";localStorage.setItem("verdantVale_save",JSON.stringify(old))');assert.equal(g.run('loadGame()'),false);assert.equal(g.run('lantern_cave_vision_seen'),false);assert.equal(g.run('SAVE_VERSION'),5);
});
test('Voss underpayment is challenged by Esla and still pays exactly the agreed fee once',()=>{
 const g=fresh();accept(g);g.run('lantern_stage=7;lantern_wins=47;lantern_passage_started=true;lantern_passage_clear=true');
 g.run("transitionToLocation({mapId:'MORNAY_OFFICE_MAP',x:136,y:80,state:{inTown:true,currentTownId:'mornay',townBuilding:'mornay_office'}})");g.press('Enter');const pages=J(g,'dialogue.pages'),speakers=J(g,'dialogue.pageSpeakers'),text=pages.flat().join(' ');
 assert.match(text,/One hundred and seventy-five/);assert.match(text,/At our discretion/);assert.match(text,/very expensive mistake/);
 for(let i=0;i<pages.length;i++)if(/One hundred|expensive mistake/.test(pages[i].join(' ')))assert.equal(speakers[i],'esla');
 const gold=g.run('stats.gold'),cb=g.run('dialogue.callbacks[0]');dismiss(g);cb();assert.equal(g.run('stats.gold'),gold+175);assert.equal(g.run('lantern_stage'),8);
});
module.exports={name:'MQ7 Shingle Underpass: twenty rooms, physical pushing, route, saves and cave fauna',checks,run(){for(const c of checks){try{c.run();console.log('  '+c.name);}catch(e){e.message=c.name+': '+e.message;throw e;}}}};
