'use strict';
const assert=require('assert/strict'),fs=require('fs');
const {createContext}=require('../harness');
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
function fresh(){
 const read=fs.readFileSync;let g;
 try{fs.readFileSync=function(file,...args){let s=read.call(this,file,...args);if(String(file).endsWith('/combat.js'))s=s.replace("stage='playback';const playback=combatPlayerState.createRoundPlayback(result)","stage='playback';window.__ruinsResult=result;const playback=combatPlayerState.createRoundPlayback(result)");return s;};g=createContext();}finally{fs.readFileSync=read;}
 g.press('Enter');g.press('Enter');g.run('stats.hp=stats.maxHp=300;stats.atk=8;stats.def=100;Math=Object.create(Math);');return g;
}
const view=g=>J(g,'canonicalPartyCombat.getView()');
const input=(g,k)=>g.run(`canonicalPartyCombat.handleInput('${k}')`);
function draft(g,command='observe'){
 for(let limit=0;view(g).phase!=='ready';limit++){
  assert.ok(limit<30);const v=view(g);
  if(v.phase==='awaiting_action'){const desired=command==='observe'&&!v.commands.includes(command)?'attack':command;if(v.selectedCommand!==desired)input(g,'right');else input(g,'confirm');}
  else if(v.phase==='targeting')input(g,'confirm');else throw Error(v.phase);
 }
}
function resolve(g,roll=.1,extra={}){
 g.run(`var ruinsRolls=0;Math.random=()=>{const i=ruinsRolls++;return i===0?${roll}:Object.hasOwn(${JSON.stringify(extra)},i)?${JSON.stringify(extra)}[i]:.99;};`);
 input(g,'confirm');return J(g,'__ruinsResult');
}
function play(g){for(let i=0;view(g).phase==='playback';i++){assert.ok(i<100);input(g,'confirm');}}
module.exports={name:'Ruins special actions: 15% choice, piercing/evasion, authenticated history, Snuff isolation and procedural effects',run(){
 for(const [armor,evade]of [[0,false],[500,false],[500,true]]){
  const g=fresh();g.run(`stats.def=${armor};stats.accessory=${evade?"createItem('EvadeAll')":'null'};canonicalPartyCombat.enter({enemies:['enemy_bone_guard'],escape:'blocked'});`);draft(g);
  const r=resolve(g),e=r.events.find(e=>e.type==='ruins_action');
  assert.equal(r.command.enemyActions[0].ruins.chance,.15);assert.equal(e.role,'throw_bone');
  assert.equal(e.attemptedDamage,20);assert.equal(e.appliedDamage,evade?0:20,'armour cannot reduce Throw Bone; evasion still works');assert.equal(e.evaded,evade);
  const before=g.run('JSON.stringify([stats,carriedLight.serialize(),combatPlayerState.getView()])'),rolls=g.run('ruinsRolls');
  g.run('combatPlayerState.createRoundPlayback(__ruinsResult)');assert.equal(g.run('ruinsRolls'),rolls);assert.equal(g.run('JSON.stringify([stats,carriedLight.serialize(),combatPlayerState.getView()])'),before);
  for(const mutation of ["e.attemptedDamage=21","e.damageRoll=1","e.role='snuff'","e.chance=0","e.hpAfter++"]){
   g.run(`var forged=JSON.parse(JSON.stringify(__ruinsResult));var e=forged.events.find(e=>e.type==='ruins_action');${mutation};`);
   assert.throws(()=>g.run('combatPlayerState.createRoundPlayback(forged)'));
  }
  assert.equal(g.run('JSON.stringify([stats,carriedLight.serialize(),combatPlayerState.getView()])'),before,'forged playback cannot write state');
  for(let i=0;view(g).playbackFrame?.currentEvent?.type!=='ruins_action';i++){assert.ok(i<50);input(g,'confirm');}
  const bonePaint=()=>J(g,`(()=>{const out=[],old=ctx.translate;ctx.translate=(...args)=>out.push(args);try{drawRuinsEnemyAction(canonicalPartyCombat.getView(),partyBattleLayout(canonicalPartyCombat.getView()));}finally{ctx.translate=old;}return out;})()`);
  g.frames(4);const first=bonePaint();assert.equal(first.length,1);assert.ok(first.flat().every(Number.isFinite),'bone coordinates are finite');assert.ok(first[0][0]>100&&first[0][0]<400&&first[0][1]>70&&first[0][1]<280,'bone stays between the actual combatant anchors');g.frames(20);assert.notDeepEqual(bonePaint(),first,'bone travels across the arena');
 }
 const minimum=fresh();minimum.run("canonicalPartyCombat.enter({enemies:['enemy_bone_guard'],escape:'blocked'})");draft(minimum);
 assert.equal(resolve(minimum,.1,{2:0}).events.find(e=>e.type==='ruins_action').attemptedDamage,10,'inclusive lower damage endpoint');
 for(const [roll,special]of [[.149999,true],[.15,false]]){
  const g=fresh();g.run("canonicalPartyCombat.enter({enemies:['enemy_bone_guard'],escape:'blocked'})");draft(g);
  assert.equal(resolve(g,roll).events.some(e=>e.type==='ruins_action'),special,'exact 15% boundary');
 }
 const brace=fresh();brace.run("canonicalPartyCombat.enter({enemies:['enemy_bone_guard'],escape:'blocked'})");draft(brace,'attack');
 const br=resolve(brace,.15,{1:0});assert.equal(br.command.enemyActions[0].brace.selected,true);assert.equal(br.events.some(e=>e.type==='ruins_action'),false,'ordinary bracing remains');
 for(const count of [1,2]){
  const g=fresh();g.run(`debugWarpToDestination('dungeon:f1',7,7);grantItem('Torch');carriedLight.use('Torch');${count===2?'persistentParty.joinEsla();':''}canonicalPartyCombat.enter({enemies:['enemy_shade_wraith'],escape:'fastest_living'});`);
  draft(g);const r=resolve(g),e=r.events.find(e=>e.type==='ruins_action');
  assert.equal(e.role,'snuff');assert.equal(e.appliedDamage,0);assert.equal(e.hpBefore,e.hpAfter);
  assert.equal(g.run('carriedLight.serialize().lit'),true,'detached resolution does not extinguish world light');
  g.run('combatPlayerState.createRoundPlayback(__ruinsResult)');assert.equal(g.run('carriedLight.serialize().lit'),true,'replay remains read-only');
  for(let i=0;view(g).playbackFrame?.currentEvent?.type!=='ruins_action';i++){assert.ok(i<50);input(g,'confirm');}
  assert.equal(g.run('carriedLight.serialize().lit'),false,'authentic world playback applies Snuff');assert.equal(g.run('carriedLight.serialize().remainingFuel'),250);
  const before=g.run('JSON.stringify([stats,carriedLight.serialize(),combatPlayerState.getView()])');
  const paints=()=>J(g,`(()=>{const out=[],old=ctx.fillRect;ctx.fillRect=(...args)=>out.push([ctx.fillStyle,...args]);try{drawRuinsEnemyAction(canonicalPartyCombat.getView(),partyBattleLayout(canonicalPartyCombat.getView()));}finally{ctx.fillRect=old;}return out;})()`);
  g.frames(4);const a=paints();assert.ok(a.length>0&&a.every(p=>p.slice(1).every(Number.isFinite)),'gust has finite screen coordinates');g.frames(20);assert.notDeepEqual(paints(),a,'gust animation changes across frames');
  assert.equal(g.run('JSON.stringify([stats,carriedLight.serialize(),combatPlayerState.getView()])'),before,'animation cannot change gameplay');
  play(g);input(g,'confirm');
  for(let i=0;!['escape','victory'].includes(view(g).phase);i++){
   assert.ok(i<5);draft(g,'run');g.run('Math.random=()=>0;');input(g,'confirm');play(g);input(g,'confirm');
  }
  g.run('Math.random=()=>.99');input(g,'confirm');assert.equal(g.run('canonicalPartyCombat.isActive()'),false);
  assert.equal(g.run("carriedLight.use('Relight Torch')"),true);assert.equal(g.run('carriedLight.serialize().remainingFuel'),230);
 }
 // Temporary story playback must never extinguish the exploration party's light.
 const story=fresh();story.run(`debugWarpToDestination('dungeon:f1',7,7);grantItem('Torch');carriedLight.use('Torch');
   ENEMY_TEMPLATE_REGISTRY.enemy_shade_wraith.hp=ENEMY_TEMPLATE_REGISTRY.enemy_shade_wraith.maxHp=10000;
   var token=storyBattle.createContext({id:'snuff_isolation',party:SERA_LIORA_OPENING_PROFILES.map(m=>({...m,statuses:[...m.statuses],equipment:{...m.equipment}})),inventory:[...SERA_LIORA_OPENING_INVENTORY]});
   storyBattle.begin(token,{encounter:['enemy_shade_wraith'],escape:'blocked',presentation:{label:'Snuff isolation'}});`);
 const storyView=()=>J(story,'storyBattle.getView(token)');
 while(storyView().phase==='awaiting_action'){
   const v=storyView();story.run(`storyBattle.act(token,'submitAttack',{actorId:${JSON.stringify(v.nextActorId)},targetId:${JSON.stringify(v.enemies[0].instanceId)}})`);
 }
 story.run("var snuffRolls=0;Math.random=()=>snuffRolls++===0?.1:.99;storyBattle.act(token,'commitRound')");
 let sawSnuff=false;
 for(let i=0;storyView().phase==='playback';i++){
   assert.ok(i<100);if(storyView().playbackFrame?.currentEvent?.role==='snuff')sawSnuff=true;
   story.run("storyBattle.act(token,'advancePlayback')");assert.equal(story.run('carriedLight.serialize().lit'),true);
 }
 assert.equal(sawSnuff,true);story.run('storyBattle.discard(token)');assert.equal(story.run('carriedLight.serialize().lit'),true);
 // Actual solo geography dispatch reaches this same engine, not an old
 // singleton path that silently omits the authored special actions.
 const route=fresh();route.run("debugWarpToDestination('dungeon:f1',7,7);Math.random=()=>.99;startCombat();");assert.equal(route.run('canonicalPartyCombat.isActive()'),true);
}};
