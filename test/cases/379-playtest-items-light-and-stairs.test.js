'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
function fresh(){const g=createContext();g.press('Enter');g.press('Enter');return g;}
function finish(g){for(let i=0;g.run('dialogue.open');i++){assert.ok(i<100);g.press('Enter');}}
function walk(g,key,frames){g.hold(key);g.frames(frames);g.release(key);}
module.exports={name:'Playtest: voluntary Esla item advice, qualitative damage labels, relighting cost and non-secret sluice return',run(){
 const g=fresh();
 for(const name of ['Sapper Charge','Bomb','Throwing Knife','Void Shard']){
  const text=g.run(`itemStatLabel(ITEM_REGISTRY[${JSON.stringify(name)}])`);
  assert.equal(text,name==='Void Shard'?'Damages all enemies · Null':`Damages 1 enemy · ${name==='Throwing Knife'?'Physical':'Piercing'}`);
  assert.doesNotMatch(text,/DMG|50|60|80|30|fuse/);
 }
 g.run("day=2;enterTown('calwick');enterBuilding('office');player.x=ESLA.x;player.y=ESLA.y+24;stats.items=[];grantItem('Fen Mask');fort_quest_stage=6;smugglers_dead=true;smugglers_execution_day=0;esla_said_polwick_dead=false;");
 g.press('Enter');assert.deepEqual(J(g,'choice.options'),['Talk','Ask About Item','Never mind']);
 assert.equal(g.run('esla_said_polwick_dead'),false);g.press('ArrowDown');g.press('Enter');
 assert.equal(g.run('choice.options[0]'),'Fen Mask');g.press('Enter');
 assert.match(g.run("dialogue.pages.flat().join(' ')"),/Fen Mask wards off poison/);
 assert.ok(g.run("dialogue.pageSpeakers.every(s=>s==='esla')"));finish(g);
 assert.equal(g.run('esla_said_polwick_dead'),false,'asking about an item never consumes story commentary');
 g.press('Enter');g.press('Enter');
 assert.match(g.run("dialogue.pages.flat().join(' ')"),/Polwick/);
 assert.doesNotMatch(g.run("dialogue.pages.flat().join(' ')"),/Fen Mask/);finish(g);
 assert.equal(g.run('esla_said_polwick_dead'),true);
 g.run('schilling_quest_started=true;schilling_returned=false;');assert.ok(J(g,'getActiveQuestNotes()').some(n=>n.title==='Missing “Person”'));
 g.run('fort_quest_stage=0;fort_quest_started=false;sluice_job_started=true;dispatch_quest_started=true;dispatch_delivered=true;dispatch_rewarded=true;dispatch_pay_ticket_ready=false;sluice_fixed=true;sluice_reward_given=true;dialogue.open=false;interactSupervisor();');
 const fort=g.run("dialogue.pages.flat().join(' ')");
 assert.match(fort,/old fort.*activity|activity.*old fort/);assert.match(fort,/fires.*night/);assert.match(fort,/Shipments.*missing/);
 assert.doesNotMatch(fort,/post.*can.t account|No station number|built not to be seen/);finish(g);
 // Fresh torch, ordinary exit/re-entry, then relight through the real field menu.
 for(const pair of [false,true]){
  const h=fresh();if(pair)h.run('persistentParty.joinEsla()');
  h.run("debugWarpToDestination('dungeon:f1',7,12);stats.items=[];grantItem('Torch');carriedLight.use('Torch');combat.cooldown=999999;");
  walk(h,'ArrowDown',9);assert.equal(h.run('mapIdForRef(activeMap)'),'DUNGEON_ENTRANCE_MAP');
  const fuel=h.run('carriedLight.serialize().remainingFuel');assert.equal(fuel,249.5);assert.equal(h.run('carriedLight.serialize().lit'),false);
  walk(h,'ArrowUp',10);assert.equal(h.run('mapIdForRef(activeMap)'),'DUNGEON_MAP');assert.equal(h.run('carriedLight.serialize().lit'),false);
  h.press('Escape');h.run("menu.itemCursor=fieldInventoryGroups().findIndex(g=>g.name==='Relight Torch')");h.press('Enter');
  assert.equal(h.run('carriedLight.serialize().remainingFuel'),fuel-20);assert.equal(h.run('carriedLight.serialize().lit'),true);
  assert.equal(h.run('stats.items.length'),0,'relighting reuses the carried torch, not a new inventory item');h.press('Escape');
  h.run('carriedLight.extinguish();saveGame();carriedLight.reset();');assert.equal(h.run('loadGame()'),true);finish(h);
  assert.equal(h.run('carriedLight.serialize().lit'),false);assert.equal(h.run('carriedLight.serialize().remainingFuel'),fuel-20);
  h.run("carriedLight.commitLoad({source:'torch',remainingFuel:10,lit:false});");assert.equal(h.run("carriedLight.use('Relight Torch')"),true);
  assert.deepEqual(J(h,'carriedLight.serialize()'),{source:null,remainingFuel:0,lit:false},'insufficient remainder burns out without free light');
  assert.deepEqual(J(h,"carriedLight.prepareLoad({source:'torch',remainingFuel:123})"),{source:'torch',remainingFuel:123,lit:true},'old v5 torch record remains readable');
  for(const bad of [{source:'torch',remainingFuel:12,lit:1},{source:null,remainingFuel:0,lit:true}])assert.throws(()=>h.run(`carriedLight.prepareLoad(${JSON.stringify(bad)})`));
 }
 // Ascend via the actual stair tile, clear the trigger, and reach the ordinary
 // west aisle. The secret chest remains unopened behind its false wall.
 for(const legacy of [false,true]){
  const h=fresh();h.run(`forceLegacyRegionalView=${legacy};descendToSluice3();combat.cooldown=999999;`);h.hold('ArrowUp');for(let i=0;h.run('sluiceFloor')===3;i++){assert.ok(i<30);h.frames();}h.release('ArrowUp');
  assert.equal(h.run('mapIdForRef(activeMap)'),'SLUICE_LEVEL2_MAP');assert.deepEqual(J(h,'[player.x,player.y,player.facing]'),[400,368,'down']);
  assert.equal(h.run('canWalk(player.x,player.y)'),true);assert.equal(h.run('SLUICE_SECRET_CHEST.opened'),false);
  walk(h,'ArrowLeft',32);assert.equal(h.run('player.x'),336);assert.equal(h.run('sluiceFloor'),2);
  h.run('saveGame()');assert.equal(h.run('loadGame()'),true);finish(h);
  assert.equal(h.run('canWalk(player.x,player.y)'),true);assert.equal(h.run('SLUICE_SECRET_CHEST.opened'),false);
 }
 assert.equal(g.run('SAVE_VERSION'),5);
}};
