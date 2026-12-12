'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
function fresh(){const g=createContext();g.press('Enter');g.press('Enter');g.run('dialogue.open=false;choice.open=false;menu.open=false;Math.random=()=>.99;');return g;}
function dismiss(g){for(let i=0;g.run('dialogue.open');i++){assert.ok(i<100);g.press('Enter');}}
const text=g=>g.run("dialogue.pages.flat().join(' ')");
const count=(g,name)=>g.run(`stats.items.filter(i=>i.name===${JSON.stringify(name)}).length`);
function town(g,id,building){g.run(`resetLocationState();enterTownAt('${id}','south');${building?`enterBuilding('${building}');`:''}`);}
function approach(g,id){g.run(`var subject=SIMPLE_NPCS.find(n=>n.id==='${id}');player.x=subject.x;player.y=subject.y+24;`);}
module.exports={name:'Playtest 21–30: Dayoff contract, repeat quantity purchases, hidden lamp and daily Sentry recovery',run(){
 const board=fresh();town(board,'calwick');board.run('day=4;refreshJobBoard();advanceWorldDay();player.x=NOTICE_BOARD_X;player.y=NOTICE_BOARD_Y+24');
 board.press('Enter');assert.match(text(board),/Mault.*Calwick Inn.*Dayoff/,'first board read after the day changes shows the new contract without another quest event');dismiss(board);
 const m=fresh();town(m,'calwick','inn');
 for(const day of [1,4,5,6,10]){
  m.run(`day=${day};refreshJobBoard();`);
  assert.equal(m.run("SIMPLE_NPCS.find(n=>n.id==='overseer_mault').map"),day%5===0?'inn':null);
  assert.equal(m.run("JOB_BOARD_NOTICES.some(n=>n.includes('Overseer Mault'))"),day>=5);
 }
 m.run('day=5;refreshJobBoard();');
 assert.match(m.run("JOB_BOARD_NOTICES.find(n=>n.includes('Overseer Mault'))"),/Calwick Inn.*Dayoff.*full-time travelling/);
 approach(m,'overseer_mault');assert.equal(m.run('canWalk(player.x,player.y)'),true);
 m.press('Enter');assert.match(text(m),/Briar Warden/);dismiss(m);m.press('Enter');dismiss(m);
 assert.equal(m.run('warden_quest_started'),true);
 m.run('warden_quest_defeated=true;stats.gold=0;');m.press('Enter');dismiss(m);
 assert.equal(m.run('stats.gold'),120);m.press('Enter');dismiss(m);assert.equal(m.run('stats.gold'),120);
 m.run('refreshJobBoard()');assert.equal(m.run("JOB_BOARD_NOTICES.some(n=>n.includes('Overseer Mault'))"),false);

 const n=fresh();town(n,'drenwick');n.run('activeMap=DRENWICK_MARKET_MAP;stats.gold=10000;stats.items=[];');approach(n,'nora_market');
 n.press('Enter');assert.match(text(n),/how many/);dismiss(n);
 for(const [index,name]of [[0,'Henbane Sprig'],[1,'Jackbane Vial'],[2,'Trollbane']]){
  n.run(`choice.cursor=${index}`);n.press('Enter');assert.match(n.run('choice.options[0]'),/^Buy 1 —/);
  n.press('ArrowLeft');assert.match(n.run('choice.options[0]'),/^Buy 1 —/);
  n.press('ArrowRight');n.press('ArrowRight');assert.match(n.run('choice.options[0]'),/^Buy 3 —/);
  const gold=n.run('stats.gold'),price=n.run(`ITEM_REGISTRY['${name}'].price`);
  n.run('var oldBuy=choice.callbacks[0]');n.press('Enter');assert.equal(count(n,name),3);assert.equal(n.run('stats.gold'),gold-3*price);
  n.run('oldBuy()');assert.equal(count(n,name),3,'consumed purchase cannot replay');dismiss(n);
  assert.equal(n.run('choice.open'),true,'receipt returns directly to stock');assert.equal(n.run('dialogue.open'),false);
 }
 n.press('Enter');n.run('var cancelledBuy=choice.callbacks[0]');n.press('Escape');n.run('cancelledBuy()');assert.equal(count(n,'Henbane Sprig'),3);
 n.press('Enter');dismiss(n);n.press('Enter');n.run('stats.gold=0');n.press('Enter');assert.match(text(n),/short of coin/);assert.equal(count(n,'Henbane Sprig'),3);dismiss(n);n.press('Escape');
 assert.equal(n.run('saveGame()'),true);n.run('stats.items=[]');assert.equal(n.run('loadGame()'),true);assert.equal(count(n,'Trollbane'),3);

 const lamp=fresh();lamp.run('resetLocationState();clearRegionalPosition();activeMap=LIGHTHOUSE_LANDING_1_MAP;inLighthouse=true;player.x=8.5*TILE;player.y=7.5*TILE;combat.cooldown=999;stats.items=[];');
 lamp.hold('ArrowUp');lamp.frames(16);lamp.release('ArrowUp');assert.equal(lamp.run('player.y'),6.5*32);
 assert.equal(lamp.run('canWalk(player.x,player.y)'),true);lamp.press('Enter');assert.match(text(lamp),/wick.*brass|brass.*wick/);assert.equal(count(lamp,'Sapper Charge'),1);dismiss(lamp);
 assert.equal(lamp.run('saveGame()'),true);lamp.run('lighthouse_drawer_looted=false;stats.items=[]');assert.equal(lamp.run('loadGame()'),true);lamp.run('menu.open=false');lamp.press('Enter');assert.match(text(lamp),/empty recess/);assert.equal(count(lamp,'Sapper Charge'),1);

 for(const townId of ['calwick','drenwick'])for(const withEsla of [false,true]){
  const inn=fresh();town(inn,townId,'inn');inn.run(`day=4;sentry_quest_started=true;sentry_quest_done=false;pale_sentry_hp=200;stats.gold=1000;${withEsla?'persistentParty.joinEsla();':''}var keeper=${townId==='calwick'?'INNKEEPER':'DRENWICK_INNKEEPER'};player.x=keeper.x;player.y=keeper.y+24;`);
  inn.press('Enter');dismiss(inn);assert.equal(inn.run('choice.open'),true);inn.press('Enter');dismiss(inn);
  assert.equal(inn.run('day'),5);assert.equal(inn.run('pale_sentry_hp'),230,'actual inn rest heals Sentry once, with or without Esla');
  inn.run('stats.gold=0');inn.press('Enter');dismiss(inn);inn.press('Enter');dismiss(inn);assert.equal(inn.run('day'),5);assert.equal(inn.run('pale_sentry_hp'),230,'failed purchase of a night cannot heal Sentry');
 }
 const s=fresh();s.run('sentry_quest_started=true;sentry_quest_done=false;pale_sentry_hp=401;');
 for(let i=1;i<=4;i++){s.run('var rest=persistentParty.prepareOvernightRest();persistentParty.applyOvernightRest(rest)');assert.equal(s.run('pale_sentry_hp'),Math.min(500,401+30*i));assert.throws(()=>s.run('persistentParty.applyOvernightRest(rest)'));}
 s.run('pale_sentry_hp=90');assert.equal(s.run('saveGame()'),true);s.run('pale_sentry_hp=450');assert.equal(s.run('loadGame()'),true);assert.equal(s.run('pale_sentry_hp'),90,'restoring day is not passing a day');
 s.run('persistentParty.joinEsla();var rest=persistentParty.prepareOvernightRest();persistentParty.applyOvernightRest(rest)');assert.equal(s.run('pale_sentry_hp'),120,'party rest also heals exactly once');
 for(const setup of ['sentry_quest_done=true;pale_sentry_hp=0','sentry_quest_started=false;pale_sentry_hp=200']){s.run(setup);const hp=s.run('pale_sentry_hp');s.run('advanceWorldDay()');assert.equal(s.run('pale_sentry_hp'),hp);}

 const d=fresh();town(d,'drenwick');d.run('activeMap=DRENWICK_MARKET_MAP;drama_stage=3');approach(d,'davan');d.press('Enter');assert.doesNotMatch(text(d),/player/i);assert.match(text(d),/quietly.*letter/);dismiss(d);assert.equal(d.run('drama_stage'),4);
 town(d,'drenwick','inn');approach(d,'drenwick_inn_1');d.press('Enter');assert.match(text(d),/Thornbacks/);assert.match(text(d),/knife.*charge/);dismiss(d);
 d.run('struck_entry_stage=1');const note=d.run('struckEntry.note().body');assert.ok(note.length<110);assert.match(note,/Heddra/);assert.match(note,/Iswen.*Mornay/);
 const woman=d.run("SIMPLE_NPCS.find(n=>n.id==='mirethyst')");assert.equal(woman.spriteType,'old_woman');
 d.run("SIMPLE_NPCS.find(n=>n.id==='mirethyst').action()");assert.match(text(d),/silt hags.*no trouble/);assert.doesNotMatch(text(d),/walls.*hum|nothing.*laid a finger/i);
 const before=d.run('JSON.stringify([stats,day,window.mirethyst_rewarded])');d.run("drawGenericNPC(SIMPLE_NPCS.find(n=>n.id==='mirethyst'))");assert.equal(d.run('JSON.stringify([stats,day,window.mirethyst_rewarded])'),before,'sprite rendering is read-only');
}};
