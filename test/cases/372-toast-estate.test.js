'use strict';
const assert = require('node:assert/strict');
const {createContext} = require('../harness');
const {J, place, dismiss} = require('./301-mornay-manifest.test');
const {local} = require('./333-struck-entry-expedition.test');

const checkpoint = 'terms_of_the_will_ready';
const clue = 'A toast to the host who boasts the most roast.';
const objects = [
  ['Estate Cup', 'ESTATE_PARLOUR_MAP', 3, 4],
  ['Estate Knife', 'ESTATE_DINING_MAP', 4, 4],
  ['Estate Fork', 'ESTATE_STUDY_MAP', 12, 8],
  ['Estate Spoon', 'ESTATE_KITCHEN_MAP', 11, 4],
];
const copy = g => g.run('localStorage.getItem("verdantVale_save")');
const count = (g, name) => g.run('stats.items.filter(i=>i.name===' + JSON.stringify(name) + ').length');
const pages = g => J(g, 'dialogue.pages').flat().join(' ');
function fresh() {
  const g = createContext();
  g.run('localStorage.setItem("verdantVale_save","player save sentinel")');
  assert.equal(g.run('storyCheckpointLab.apply(' + JSON.stringify(checkpoint) + ')'), true);
  assert.equal(copy(g), 'player save sentinel');
  assert.deepEqual(J(g, '[MainQuest,lantern_stage,toast_stage]'), [7,8,0]);
  assert.deepEqual(J(g, '[inTown,currentTownId,townBuilding,currentContentLocationKey()]'),
    [true,'mornay',null,'mornay:mornay_south_upper_east_map']);
  g.run('debugMode=true; Math=Object.create(Math); Math.random=()=>.5');
  return g;
}
function save(g) {
  assert.equal(g.run('saveGame()'), true, 'save at this milestone');
  const before = J(g, '[toast_stage,toast_clue_seen,toast_vision_seen,toast_battle_wins,stats.items.map(i=>i.name),stats.gold,persistentParty.serialize()]');
  assert.equal(g.run('loadGame()'), true, 'load same milestone');
  assert.deepEqual(J(g, '[toast_stage,toast_clue_seen,toast_vision_seen,toast_battle_wins,stats.items.map(i=>i.name),stats.gold,persistentParty.serialize()]'), before);
  dismiss(g);
}
function select(g, option) {
  assert.equal(g.run('choice.open'), true, 'expected choice for ' + option);
  const options = J(g, 'choice.options');
  const index = typeof option === 'number' ? option : options.findIndex(s => option.test(s));
  assert.ok(index >= 0 && index < options.length, String(option) + ' in ' + JSON.stringify(options));
  const diff = index - g.run('choice.cursor');
  for (let i = 0; i < Math.abs(diff); i++) g.press(diff < 0 ? 'ArrowUp' : 'ArrowDown');
  g.press('Enter');
}
function nephew(g) {
  place(g, 'MORNAY_GATE_INN_MAP', 432, 388);
  g.press('Enter');
  assert.equal(g.run('dialogue.open'), true, 'nephew reachable at Gate Inn');
}
function accept(g) {
  nephew(g);
  dismiss(g);
  select(g, 0);
  dismiss(g);
  assert.equal(g.run('toast_stage'), 1);
}
function stand(g, id, col, row) {
  local(g, id, (col + .5) * 32, (row + 1.5) * 32);
  assert.equal(g.run('canWalk(player.x,player.y)'), true, 'walkable inspection tile ' + [id,col,row]);
  g.run("player.facing='up'");
}
function collect(g) {
  for (const [name, map, col, row] of objects) {
    stand(g, map, col, row);
    for (let repeat = 0; repeat < 2; repeat++) {
      g.press('Enter'); dismiss(g);
      assert.equal(count(g, name), 1, name + ' is a unique recoverable object');
    }
    assert.equal(g.run('groupItems().some(entry=>entry.item.name===' + JSON.stringify(name) + ')'), false, 'outside the shop/consumable list');
  }
}
function solo(g) {
  place(g, 'MORNAY_GATE_INN_MAP');
  assert.equal(g.run('fineNeedlework.accept()'), true, 'legitimate temporary Esla absence');
  dismiss(g);
  assert.equal(g.run("persistentParty.isAvailable('esla')"), false);
}
function startPortrait(g, portrait) {
  stand(g, 'ESTATE_GALLERY_MAP', portrait.col, portrait.row);
  g.press('Enter');
  dismiss(g);
  assert.equal(g.run('choice.open'), true, 'gallery interaction at ' + portrait.id);
}
function attempt(g, portrait, object) {
  startPortrait(g, portrait);
  select(g, /use/i);
  select(g, new RegExp(object.split(' ')[1], 'i'));
  dismiss(g);
  assert.equal(g.run('canonicalPartyCombat.isActive()'), false, 'selecting an object is not an attempt');
  select(g, /use/i);
}
function finishRaise(g) {
  for (let tick = 0; tick < 300 && g.run('toast_stage') === 1; tick++) {
    if (g.run('dialogue.open')) g.press('Enter');
    g.frames(1);
  }
  dismiss(g);
  assert.equal(g.run('toast_stage'), 2);
}
function board(g) {
  place(g, 'MORNAY_SOUTH_UPPER_EAST_MAP', 240, 192);
  g.press('Enter');
  const text = pages(g);
  dismiss(g);
  if (g.run('choice.open')) g.press('Escape'); // Existing Meat Paw posting.
  return text;
}
function lifecycle() {
  const g = fresh();
  g.press('Enter'); // No fixture teleport after the actual Story Checkpoint.
  assert.match(pages(g), /Terms of the Will/);
  dismiss(g); if (g.run('choice.open')) g.press('Escape');
  g.run('lantern_stage=7');
  assert.doesNotMatch(board(g), /Terms of the Will|Vennick/i);
  g.run('lantern_stage=8; var authenticEstateWins=lantern_wins; lantern_wins=0');
  assert.doesNotMatch(board(g), /Terms of the Will|Vennick/i,'stage without authenticated MQ7 victories');
  g.run('lantern_wins=authenticEstateWins');
  const notice = board(g);
  assert.match(notice, /Vennick|Tavish/);
  assert.doesNotMatch(notice, /toast to the host|largest roast|raise the cup/i);
  assert.equal(g.run('toast_stage'), 0, 'notice directs the player to the actual giver');
  nephew(g);
  assert.match(pages(g), /2,?500/);
  assert.ok(J(g,'dialogue.pageSpeakers').includes('esla'), 'available Esla speaks with her assigned color');
  dismiss(g);
  select(g, 1); dismiss(g);
  assert.equal(g.run('toast_stage'), 0);
  save(g);
  solo(g);
  const party = J(g, 'persistentParty.serialize()');
  nephew(g);
  assert.ok(!J(g,'dialogue.pageSpeakers').includes('esla'));
  dismiss(g); select(g,0); dismiss(g);
  assert.equal(g.run('toast_stage'),1); save(g);
  collect(g); save(g);
  assert.equal(g.run('toast_clue_seen'), false);
  assert.doesNotMatch(JSON.stringify(J(g, 'getActiveQuestNotes()')), /A toast to the host/);
  const winner = J(g, "ESTATE_PORTRAITS.find(p=>p.id==='estate_roast_4')");
  attempt(g, winner, 'Estate Cup');
  assert.equal(g.run('toastEstate.cupRaised()'),true);
  for (let frame=0; frame<3; frame++) { g.frames(1); g.renderFrame(); }
  assert.equal(g.run('toastEstate.cupRaised()'),true,'cup remains raised across dialogue pagination and redraw');
  finishRaise(g);
  assert.equal(g.run('toastEstate.cupRaised()'),false);
  assert.equal(g.run('toast_clue_seen'), false, 'an early deduction stands');
  const cuff = J(g, 'stats.items').find(i => /Toastmaster/i.test(i.name));
  assert.ok(cuff && cuff.type === 'accessory', 'wearable reward');
  assert.equal(cuff.bonus,8); assert.equal(cuff.preventsCursed,true);
  assert.equal(count(g, 'Vennick Codicil'), 1);
  save(g);
  stand(g, 'ESTATE_GALLERY_MAP', winner.col, winner.row);
  g.press('Enter'); dismiss(g);
  assert.equal(g.run('choice.open || canonicalPartyCombat.isActive()'), false);
  assert.equal(count(g, cuff.name), 1);
  const gold = g.run('stats.gold');
  nephew(g);
  const stale = g.run('dialogue.callbacks && dialogue.callbacks[0]');
  dismiss(g);
  if (typeof stale === 'function') stale();
  assert.deepEqual(J(g, '[toast_stage,stats.gold,MainQuest,lantern_stage]'), [3,gold + 2500,7,8]);
  save(g);
  nephew(g); dismiss(g);
  assert.deepEqual(J(g, '[toast_stage,stats.gold,toast_vision_seen]'), [3,gold + 2500,false]);
  stand(g, 'ESTATE_GALLERY_MAP', winner.col, winner.row);
  g.press('Enter'); dismiss(g);
  assert.equal(g.run('choice.open || canonicalPartyCombat.isActive()'), false,'a paid visit only inspects');
  assert.equal(count(g,cuff.name),1);
  assert.equal(count(g,'Vennick Codicil'),0,'proof remains delivered');
  party.rewards.push({id:'job_estate',xp:2500,gold:2500,items:[]});
  assert.deepEqual(J(g, 'persistentParty.serialize()'), party, 'no silent reunion, healing or change of roster');
}
// Solve with just the cup and with the desk moved, leaving the exposed clue unread.
function retiredExamination() {
  const g = fresh(); accept(g);
  function push(col,row,key) {
    local(g,'ESTATE_STUDY_MAP',(col+.5)*32,(row+.5)*32);
    g.hold(key); try {g.frames(48);} finally {g.release(key);}
    g.frames(1);
  }
  push(6,3,'ArrowDown'); push(8,3,'ArrowDown'); push(6,4,'ArrowRight');
  assert.equal(g.run('estate_furniture'),7);
  assert.equal(g.run('toast_clue_seen'),false);
  stand(g,...objects[0].slice(1));
  g.press('Enter');dismiss(g);
  const winner=J(g,"ESTATE_PORTRAITS.find(p=>p.id==='estate_roast_4')");
  attempt(g,winner,'Estate Cup');finishRaise(g);

  for (const stage of [2,3]) {
    if (stage===3) {nephew(g);dismiss(g);}
    assert.equal(g.run('toast_stage'),stage);
    for (const reload of [false,true]) {
      if (reload) save(g);
      const snapshot=()=>J(g,'[toast_stage,stats.items,stats.gold,toast_clue_seen,toast_battle_wins,toast_vision_seen,estate_furniture]');
      const before=snapshot();
      for (const [name,map,col,row] of objects.slice(1)) {
        stand(g,map,col,row); g.press('Enter');
        assert.ok(g.run('dialogue.open'),'observation at '+name);
        dismiss(g); assert.equal(count(g,name),0);
      }
      stand(g,'ESTATE_STUDY_MAP',7,3);g.press('Enter');
      assert.ok(g.run('dialogue.open'));assert.ok(!pages(g).includes(clue));
      dismiss(g);
      assert.ok(!JSON.stringify(J(g,'getActiveQuestNotes()')).includes(clue));
      stand(g,'ESTATE_STUDY_MAP',2,9);g.press('Enter');dismiss(g);
      assert.equal(g.run('choice.open'),false,'reset bell cannot offer a reset');
      push(6,6,'ArrowUp'); // A legal return push during the examination.
      push(9,4,'ArrowLeft'); // Clear destination to the left of the parked desk.
      assert.deepEqual(snapshot(),before,'solved visits preserve all puzzle and reward state');
    }

    // A v5 save may already have a clue receipt from before the examination closed.
    const old=JSON.parse(copy(g));old.toast_clue_seen=true;
    const v=createContext();v.run('localStorage.setItem("verdantVale_save",'+JSON.stringify(JSON.stringify(old))+')');
    assert.equal(v.run('loadGame()'),true); dismiss(v);
    assert.ok(JSON.stringify(J(v,'getActiveQuestNotes()')).includes(clue));
    stand(v,'ESTATE_STUDY_MAP',7,3);v.press('Enter');assert.ok(pages(v).includes(clue));dismiss(v);
    local(v,'ESTATE_CHIMNEY_MAP',240,257);
    v.hold('ArrowUp');try {v.frames(1);} finally {v.release('ArrowUp');}
    assert.equal(v.run('activeMap===DREAM_MAP'),true,'a later visit can still discover the optional vision');
  }
}
function saveBoundaries() {
  const g = fresh(); save(g);
  const original = JSON.parse(copy(g));
  assert.equal(original.version,5);
  // Simulate a pre-estate v5 save with the same authentic MQ7 completion.
  for (const key of ['toast_stage','toast_clue_seen','toast_vision_seen','toast_battle_wins','estate_furniture'])
    delete original[key];
  const loadData = data => {
    g.run('localStorage.setItem("verdantVale_save",'+JSON.stringify(JSON.stringify(data))+')');
    return g.run('loadGame()');
  };
  assert.equal(loadData(original),true); dismiss(g);
  assert.deepEqual(J(g,'[toast_stage,toast_clue_seen,toast_vision_seen,toast_battle_wins,estate_furniture]'),[0,false,false,0,0]);
  original.party.characters[0].hp = 0;
  assert.equal(loadData(original),true); dismiss(g);
  nephew(g);
  assert.ok(!J(g,'dialogue.pageSpeakers').includes('esla'),'Fallen Esla cannot provide commentary');
  dismiss(g); select(g,0); dismiss(g);
  collect(g); save(g);
  const accepted = JSON.parse(copy(g));
  for (const change of [
    d => { d.toast_stage = 2; }, // Claimed solution without proof.
    d => { d.toast_vision_seen = 1; },
    d => { d.estate_furniture = 4; }, // Desk parked through an unmoved stool.
    d => { d.toast_battle_wins = 8; },
    d => { d.lantern_stage = 7; },
    d => { d.stats.items.push(d.stats.items.find(i=>i.name==='Estate Fork')); },
  ]) {
    const candidate = JSON.parse(JSON.stringify(accepted)); change(candidate);
    const snapshot = () => J(g,'[stats,player,toast_stage,toast_clue_seen,toast_vision_seen,toast_battle_wins,estate_furniture,persistentParty.serialize()]');
    const before = snapshot();
    assert.equal(loadData(candidate),false,'malformed estate candidate');
    assert.deepEqual(snapshot(),before);
    assert.equal(copy(g),JSON.stringify(candidate),'failed load leaves save intact');
  }
}
function paintingMatrix() {
  const g = fresh(); accept(g); collect(g); save(g);
  const raw = copy(g);
  const portraits = J(g, 'ESTATE_PORTRAITS');
  assert.equal(portraits.length, 16);
  for (const field of ['id','description']) assert.equal(new Set(portraits.map(p=>p[field])).size,16,field);
  const rows = [...new Set(portraits.map(p=>p.group))];
  assert.equal(rows.length, 4);
  for (const group of rows) {
    const row = portraits.filter(p=>p.group===group);
    assert.deepEqual(row.map(p=>p.size).sort(), [1,2,3,4]);
    assert.equal(new Set(row.map(p=>p.row)).size,1);
    assert.equal(new Set(row.map(p=>p.col)).size,4);
  }
  let successes = 0, fights = 0;
  for (const portrait of portraits) for (const [name] of objects) {
    // An isolated VM starts each trial from the same genuine pre-attempt save.
    const v = createContext();
    v.run('localStorage.setItem("verdantVale_save",' + JSON.stringify(raw) + ')');
    assert.equal(v.run('loadGame()'), true);
    dismiss(v);
    attempt(v, portrait, name);
    if (portrait.id === 'estate_roast_4' && name === 'Estate Cup') {
      finishRaise(v); successes++;
      assert.equal(v.run('canonicalPartyCombat.isActive()'),false);
    } else {
      dismiss(v);
      assert.equal(v.run('canonicalPartyCombat.isActive()'),true,portrait.id + ' + ' + name);
      assert.equal(v.run('toast_stage'),1);
      fights++;
    }
    assert.equal(count(v, name),1);
  }
  assert.deepEqual([successes,fights],[1,63]);
}
module.exports = {
  name: 'Terms of the Will — board, refusal, solo lifecycle, rewards, saves and all 64 confirmed gallery uses',
  fresh, save, select, accept, solo, collect, stand, startPortrait, objects, clue,
  run() { lifecycle(); retiredExamination(); saveBoundaries(); paintingMatrix(); },
};
