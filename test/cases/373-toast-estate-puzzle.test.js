'use strict';
const assert = require('node:assert/strict');
const {J, until, dismiss} = require('./301-mornay-manifest.test');
const {walk} = require('./311-mornay-furnished-door-walks.test');
const {local} = require('./333-struck-entry-expedition.test');
const {fresh, save, select, accept, solo, collect, startPortrait, clue} = require('./372-toast-estate.test');

const cell = n => (n + .5) * 32;
function hold(g, key, frames) {
  g.hold(key);
  try { g.frames(frames); } finally { g.release(key); }
  g.frames(1);
}
function resetFurniture(g) {
  walk(g,cell(2),cell(10),'study reset bell');
  g.run("player.facing='up'");
  g.press('Enter'); dismiss(g);
  if (g.run('choice.open')) { select(g, /reset|restore|straighten|ring|return/i); dismiss(g); }
  assert.equal(g.run('estate_furniture'),0);
}
function heldSolution() {
  const g = fresh(); accept(g); collect(g);
  const snapshot = () => J(g,'[stats.items.map(i=>i.name),stats.gold,toast_battle_wins,toast_stage,toast_vision_seen]');
  const before = snapshot();
  local(g,'ESTATE_STUDY_MAP',cell(7),cell(12));
  walk(g,cell(6),cell(3),'left stool from study entrance');
  hold(g,'ArrowDown',6);
  assert.equal(g.run('estate_furniture'),0,'a tap does not move heavy furniture');
  hold(g,'ArrowDown',40);
  assert.equal(g.run('estate_furniture'),1);
  resetFurniture(g);
  assert.deepEqual(snapshot(),before,'local reset affects furniture only');
  for (const [col,flags] of [[8,2],[6,3]]) {
    walk(g,cell(col),cell(3),'stand north of stool '+col);
    hold(g,'ArrowDown',40);
    assert.equal(g.run('estate_furniture'),flags);
  }
  save(g);
  assert.equal(g.run('estate_furniture'),3,'furniture survives reload');
  walk(g,cell(6),cell(4),'newly cleared side of desk');
  hold(g,'ArrowRight',40);
  assert.equal(g.run('estate_furniture'),7);
  walk(g,cell(7),cell(4),'recess behind the shifted desk');
  g.run("player.facing='up'");
  g.press('Enter');
  assert.ok(J(g,'dialogue.pages').flat().join(' ').includes(clue));
  dismiss(g);
  assert.equal(g.run('toast_clue_seen'),true);
  save(g);
  assert.ok(JSON.stringify(J(g,'getActiveQuestNotes()')).includes(clue));
  walk(g,cell(6),cell(6),'south side of the left stool');
  hold(g,'ArrowUp',40);
  assert.equal(g.run('estate_furniture'),6,'left stool can return once desk is parked');
  save(g);
  assert.equal(g.run('estateFurniture.recessOpen()'),true);
  walk(g,cell(8),cell(6),'south side of the right stool');
  hold(g,'ArrowUp',40);
  assert.equal(g.run('estate_furniture'),6,'desk blocks the right stool from returning');
  resetFurniture(g);
  assert.deepEqual(snapshot(),before);
  assert.equal(g.run('toast_clue_seen'),true,'discovered clue remains readable');
}
function choices() {
  const g = fresh(); accept(g); collect(g);
  const p = J(g,'ESTATE_PORTRAITS[0]');
  const before = J(g,'[stats,toast_stage,toast_battle_wins]');
  startPortrait(g,p); select(g,/inspect/i);
  assert.equal(J(g,'dialogue.pages').flat().join(' ').includes(p.description),true);
  dismiss(g); if (g.run('choice.open')) g.press('Escape');
  startPortrait(g,p); select(g,/use/i);
  g.hold('Enter'); // Select the cup and keep the key held over its confirmation.
  for (let i=0; i<5; i++) g.keydown('Enter',{repeat:true});
  assert.equal(g.run('choice.open'),true);
  assert.match(g.run('choice.title'),/cup/i);
  assert.equal(g.run('canonicalPartyCombat.isActive()'),false,'holding Enter cannot confirm the new prompt');
  g.release('Enter'); g.press('Escape');
  for (let depth = 0; depth < 3; depth++) {
    startPortrait(g,p);
    if (depth >= 1) select(g,/use/i);
    if (depth >= 2) { select(g,/cup/i); dismiss(g); }
    const stale = g.run('choice.callbacks[0]');
    g.press('Escape');
    for (let n=0; g.run('choice.open'); n++) {
      assert.ok(n<3,'Escape leaves chooser'); g.press('Escape');
    }
    stale();
    dismiss(g);
    assert.deepEqual(J(g,'[stats,toast_stage,toast_battle_wins]'),before);
    assert.equal(g.run('canonicalPartyCombat.isActive()'),false);
  }
}
function vision() {
  for (const absent of [false,true]) {
    const g = fresh(); if (absent) solo(g); accept(g);
    local(g,'ESTATE_CHIMNEY_MAP',240,257);
    save(g);
    const stored = g.run('localStorage.getItem("verdantVale_save")');
    const resources = () => J(g,'[stats,persistentParty.serialize(),toast_stage,toast_clue_seen,toast_battle_wins,MainQuest,day]');
    const before = resources();
    g.frames(2);
    assert.equal(g.run('activeMap===DREAM_MAP'),false);
    hold(g,'ArrowUp',1);
    assert.equal(g.run('activeMap===DREAM_MAP'),true,'upward tile crossing owns the vision');
    const origin = J(g,'[_dreamReturn.x,_dreamReturn.y,_dreamReturn.facing,_dreamReturn.state]');
    assert.equal(g.run('toast_vision_seen'),false);
    assert.equal(g.run('saveGame() || loadGame()'),false,'scene owns the world and storage');
    assert.equal(g.run('localStorage.getItem("verdantVale_save")'),stored);
    const white = J(g,'[player.x,player.y]');
    hold(g,'ArrowRight',25); assert.deepEqual(J(g,'[player.x,player.y]'),white);
    g.press('m'); assert.equal(g.run('menu.open'),false);
    const stale = g.run('dialogue.callbacks && dialogue.callbacks[0]');
    const boxes = J(g,'dialogue.pages');
    assert.ok(boxes.length >= 2 && boxes.length <= 3);
    for(let i=0; g.run('activeMap===DREAM_MAP'); i++) {
      assert.ok(i<8,'private vision ends'); g.press('Enter');
    }
    assert.equal(g.run('dialogue.open && dialogue.pageSpeakers.includes("esla")'),!absent,'only a present companion reacts after return');
    dismiss(g);
    assert.equal(g.run('mapIdForRef(activeMap)'),'ESTATE_CHIMNEY_MAP');
    assert.deepEqual(J(g,'[player.x,player.y,player.facing,snapshotLocationState()]'),origin);
    assert.equal(g.run('canWalk(player.x,player.y)'),true);
    assert.deepEqual(resources(),before);
    assert.equal(g.run('toast_vision_seen'),true);
    if (typeof stale === 'function') stale();
    assert.equal(g.run('activeMap===DREAM_MAP'),false);
    save(g);
    local(g,'ESTATE_CHIMNEY_MAP',240,257);
    hold(g,'ArrowUp',1);
    assert.equal(g.run('activeMap===DREAM_MAP'),false);
  }
}
function doors() {
  for (const legacy of [false,true]) {
    const g = fresh(); g.run('forceLegacyRegionalView='+legacy);
    const ds = J(g,'ESTATE_DOORS');
    const external = ds.find(d=>!d.source.startsWith('ESTATE_'));
    const reverse = d => ds.find(r=>r.source===d.target && r.target===d.source);
    const gallery = 'ESTATE_GALLERY_MAP';
    const grid = J(g,'MAP_CATALOG.ESTATE_GALLERY_MAP.map');
    const [wall, floor, exit] = J(g,'[INTERIOR_WALL, INTERIOR_FLOOR, INTERIOR_EXIT]');
    for (const [room, col, inner, facing] of [
      ['ESTATE_PARLOUR_MAP', 0, 1, 'right'],
      ['ESTATE_DINING_MAP', 15, 14, 'left'],
    ]) {
      const door = ds.find(d => d.source === gallery && d.target === room);
      assert.deepEqual([door.col, door.row], [col, 6], room+' opens in the gallery wall');
      assert.deepEqual([grid[5][col], grid[6][col], grid[7][col]], [wall, exit, wall]);
      assert.equal(grid[6][inner], floor);
      const back = reverse(door);
      assert.deepEqual([back.x, back.y, back.facing], [cell(inner), cell(6), facing]);
    }
    const south = ds.find(d => d.source === gallery && d.target === 'ESTATE_DRIVE_MAP');
    assert.deepEqual([south.col, south.row], [7, 14]);
    assert.deepEqual(grid[14].slice(6,9), [wall, exit, wall]);
    assert.equal(grid[13][7], floor, 'former south door is an ordinary floor tile');
    const entry = reverse(south);
    assert.deepEqual([entry.x, entry.y, entry.facing], [cell(7), cell(13), 'up']);
    assert.deepEqual([south.x, south.y, south.facing], [cell(7), cell(6), 'down']);
    function approach(d) {
      const here = reverse(d);
      assert.ok(here,'reverse of '+d.source+' to '+d.target);
      local(g,d.source,here.x,here.y);
      return {up:'ArrowDown',down:'ArrowUp',left:'ArrowRight',right:'ArrowLeft'}[here.facing];
    }
    hold(g,approach(external),50);
    assert.equal(g.run('mapIdForRef(activeMap)'),external.source,'lawful access requires acceptance');
    dismiss(g); accept(g);
    // Walk in from Alder Drive and turn around from the actual gallery landing.
    local(g, south.target, south.x, south.y);
    for (const [door, key] of [[entry,'ArrowUp'], [south,'ArrowDown']]) {
      until(g, key, () => {
        assert.ok(g.run('canWalk(player.x, player.y) && footprintCorners(player.x, player.y).every(([x,y]) => x >= 0 && x < COLS*TILE && y >= 0 && y < ROWS*TILE)'));
        return g.run('mapIdForRef(activeMap)') === door.target;
      });
      g.frames(g.run('ENCOUNTER_COOLDOWN') + 1);
      assert.equal(g.run('combat.cooldown'), 0);
      assert.deepEqual(J(g,'[mapIdForRef(activeMap),player.x,player.y,player.facing]'),
        [door.target,door.x,door.y,door.facing], 'remains at the inward landing after cooldown');
    }
    for (const d of ds) {
      until(g,approach(d),()=>g.run('mapIdForRef(activeMap)')===d.target);
      assert.deepEqual(J(g,'[player.x,player.y,player.facing]'),[d.x,d.y,d.facing],d.source+' to '+d.target);
      assert.equal(g.run('canWalk(player.x,player.y)'),true,'safe arrival '+d.target);
    }
  }
}
module.exports = {
  name: 'Terms of the Will — walking, local furniture reset, clue rereading, cancellation, chimney and all doors',
  run() { doors(); heldSolution(); choices(); vision(); },
};
