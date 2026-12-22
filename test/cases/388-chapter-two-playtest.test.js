'use strict';
const assert = require('node:assert/strict');
const {createContext} = require('../harness');
const {J,place,dismiss,openService} = require('./301-mornay-manifest.test');
const {local} = require('./333-struck-entry-expedition.test');
const {command,input,acknowledge,view} = require('./340-peat-maw-swallow.test');

module.exports = {
 name:'Chapter 2 playtest follow-up: live notes, board, supplies, bear forecast and cleared floors',
 run(){
  const g=createContext(), r=s=>g.run(s);
  const note=title=>J(g,'getActiveQuestNotes()').find(n=>n.title?.includes(title))?.body;
  assert.ok(r("storyCheckpointLab.apply('chapter_two_departure')"));
  assert.match(note('Weight Discrepancy'),/Heddra/);
  local(g,'EAST_CAUSEWAY_MAP',272,240);g.press('Enter');
  assert.match(r("dialogue.pages.flat().join(' ')"),/weakest.*10 Dart Seeds/);
  assert.ok(J(g,'dialogue.pageSpeakers').includes('esla'));dismiss(g);
  g.press('ArrowDown');g.press('Enter');
  r('mq5_report_delivered=true');
  assert.match(note('Request for Assistance'),/Ask Voss/);
  r('greybank_stage=4;MainQuest=6');
  assert.doesNotMatch(note('Request for Assistance'),/Ask Voss/);
  assert.match(note('Greybank Mill'),/Press Voss/);
  r('lantern_stage=5;MainQuest=7;lantern_wins=3');
  assert.doesNotMatch(note('Greybank Mill'),/Press Voss/);
  assert.match(note('Missing Practitioner'),/intake.*Orren/);
  r('lantern_wins=15;lantern_passage_started=true;lantern_passage_clear=true');
  assert.match(note('Missing Practitioner'),/Return to Neris/);
  r('mornay_hoist_errand=5;mornay_dayoff_music=4');
  place(g,'MORNAY_SOUTH_UPPER_EAST_MAP',240,192);g.press('Enter');
  const text=r("dialogue.pages.flat().join(' ')");
  assert.match(text,/A Copy of a Copy — paid/);assert.match(text,/Floor Can Bear — paid/);
  assert.doesNotMatch(text,/help wanted|Ask Gessa/);
  assert.ok(text.indexOf('Last Rope Basket')<text.indexOf('Seed Trays'));
  assert.match(text,/Six rounds.*explosives/);dismiss(g);
  const rate=id=>r('southRuinsDepths.encounterChance('+JSON.stringify(id)+',1)');
  assert.equal(rate('SOUTH_DEPTH_1_0_MAP'),1);
  r('SOUTH_DEPTH_CHESTS[0].opened=true');
  assert.equal(rate('SOUTH_DEPTH_2_2_MAP'),1/3);
  assert.equal(rate('SOUTH_DEPTH_3_0_MAP'),1);
  r('SOUTH_DEPTH_CHESTS[1].opened=true');
  assert.equal(rate('SOUTH_DEPTH_6_0_MAP'),2/3);
  r('SOUTH_DEPTH_CHESTS[2].opened=true');
  assert.equal(rate('SOUTH_DEPTH_6_0_MAP'),1/3);
  assert.equal(rate('DUNGEON8_WEST_LOWER2_MAP'),1);
  assert.equal(rate('MAINLAND_C27R3_MAP'),1);

  const b=createContext();
  assert.ok(b.run("storyCheckpointLab.apply('terms_of_the_will_ready')"));
  b.run('stats.gold=4000');
  for(const [service,name,cost] of [['workgear','Dock Sabre',1050],['chandler','Pilot’s Bangle',900],['chandler','Bullet Time',150]]){
   openService(b,service);b.press('Enter');
   const idx=J(b,'shop.stock.map(x=>x.name)').indexOf(name);assert.ok(idx>=0);
   for(let k=0;k<idx;k++)b.press('ArrowDown');
   const before=b.run('stats.gold');b.renderFrame();b.press('Enter');assert.equal(b.run('stats.gold'),before-cost);
   b.press('Escape');b.press('Escape');
  }
  b.run("persistentParty.useFieldItem('lely','Dock Sabre');persistentParty.useFieldItem('lely','Pilot’s Bangle')");
  assert.ok(b.run("saveGame()&&loadGame()"));dismiss(b);
  assert.equal(b.run("persistentParty.getMember('lely').equipment.weapon"),'Dock Sabre');
  assert.equal(b.run("persistentParty.getMember('lely').equipment.accessory"),'Pilot’s Bangle');
  place(b,'MORNAY_SOUTH_UPPER_EAST_MAP',240,192);b.press('Enter');dismiss(b);b.press('Enter');dismiss(b);
  local(b,'MAINLAND_C27R3_MAP',48,368);
  b.run("Math=Object.create(Math);var draws=0;Math.random=()=>{draws++;return .9}");
  assert.ok(b.run("scriptedPartyEncounters.start('meat_paw')"));
  const before=b.run('draws');
  assert.equal(view(b).bearIntent,'Pounce');assert.equal(view(b).enemies[0].hp,720);
  for(let k=0;k<3;k++){b.renderFrame();assert.equal(view(b).bearIntent,'Pounce');}
  assert.equal(b.run('draws'),before);
  b.run('Math.random=()=>.4');
  while(view(b).phase==='awaiting_action')command(b,'attack');
  input(b,'confirm');
  let strike=null;
  for(let i=0;view(b).phase==='playback'&&i<200;i++){
   const e=view(b).playbackFrame.currentEvent;
   if(e?.type==='vital_strike')strike=e.attackName;
   input(b,'confirm');
  }
  assert.equal(strike,'Pounce');
  acknowledge(b);assert.equal(view(b).bearIntent,'Claw');
  assert.equal(b.run('SAVE_VERSION'),5);
 }
};
