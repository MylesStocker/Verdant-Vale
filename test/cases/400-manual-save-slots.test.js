'use strict';
const assert = require('node:assert/strict');
const { createContext } = require('../harness');

function press(g, ...keys) { for (const key of keys) g.press(key); }
function fresh() {
  const g = createContext();
  press(g, 'Enter', 'Enter');
  g.run('var writes = [], put = localStorage.setItem; localStorage.setItem = (k,v) => { writes.push(k); put(k,v); };');
  return g;
}
const bytes = g => JSON.parse(g.run('JSON.stringify(MANUAL_SAVE_KEYS.map(k => localStorage.getItem(k)))'));
const state = g => g.run('JSON.stringify([day,stats,statusEffects,player,persistentParty.serialize(),MainQuest])');

function saveAndLoad() {
  const g = fresh();
  // A pre-picker file is already Slot 1. No copying or saving on inspection.
  assert.ok(g.run('stats.gold=71; saveGame()'));
  const legacy = g.run('localStorage.getItem("verdantVale_save")');
  assert.deepEqual(bytes(g), [legacy, null, null, null, null]);
  const before = state(g);
  press(g,'m','Enter');
  assert.equal(g.run('menu.slotPicker.rows.length'),5);
  assert.equal(g.run('menu.slotPicker.rows[0].gold'),71);
  g.run('var read = localStorage.getItem, reads = 0; localStorage.getItem = k => {reads++; return read(k);};');
  g.renderFrame(); g.renderFrame();
  assert.equal(g.run('reads'),0,'drawing does not touch storage');
  press(g,'Enter');
  assert.ok(g.run('menu.slotPicker.confirming && menu.slotPicker.no'));
  press(g,'Enter','Escape','Escape');
  assert.equal(state(g),before);
  assert.equal(g.run('writes.length'),1);
  assert.equal(bytes(g)[0],legacy);

  // Open the actual field commands from both solo and party menus.
  for (let n=2; n<=5; n++) {
    if (n===3) g.run('persistentParty.joinEsla()');
    g.run('day='+n+';stats.gold='+n*100+';stats.hp='+n);
    press(g,'m','Enter','ArrowDown');
    assert.equal(g.run('menu.slotPicker.slot'),n);
    if (n===5) press(g,'ArrowDown');
    press(g,'Enter');
    assert.ok(g.run('menu.slotPicker.confirming && !menu.slotPicker.no'));
    assert.equal(bytes(g)[n-1],null);
    press(g,'Enter','Escape');
    const data=JSON.parse(bytes(g)[n-1]);
    assert.equal(data.version,5);
    assert.deepEqual(Object.keys(data),Object.keys(JSON.parse(legacy)));
    assert.equal(data.stats.gold,n*100);
    assert.equal(bytes(g)[0],legacy);
  }
  assert.deepEqual(JSON.parse(g.run('JSON.stringify(writes)')),[
    'verdantVale_save','verdantVale_save_02','verdantVale_save_03','verdantVale_save_04','verdantVale_save_05',
  ]);
  const saved = bytes(g);
  press(g,'m','ArrowRight','Enter');
  assert.equal(g.run('menu.slotPicker.slot'),5);
  assert.equal(g.run('menu.slotPicker.rows[4].party[1].name'),'Esla');
  for (let n=5; n>=1; n--) {
    press(g,'Enter','Enter');
    assert.equal(g.run('menu.loadStatus'),'loaded');
    assert.equal(g.run('stats.gold'),n===1 ? 71 : n*100);
    assert.equal(g.run('day'),n);
    assert.equal(g.run('persistentParty.getView().members.length'),n>=3 ? 2 : 1);
    if (n>1) press(g,'Enter','ArrowUp');
  }
  assert.deepEqual(bytes(g),saved);
  g.run('stats.gold=1234');
  press(g,'ArrowLeft','Enter','s','s','Enter','ArrowLeft','Escape','Enter');
  assert.ok(g.run('menu.slotPicker.no'),'cancelled overwrite should default to No again');
  assert.deepEqual(bytes(g),saved);
  press(g,'a','Enter');
  assert.equal(JSON.parse(bytes(g)[2]).stats.gold,1234);
  assert.equal(g.run('writes.length'),6);
  assert.deepEqual(bytes(g).filter((_,i)=>i!==2),saved.filter((_,i)=>i!==2));
  assert.equal(g.run('loadGame() && stats.gold'),71,'direct calls still default to Slot 1');
}

function badFilesAndStorage() {
  const g = fresh();
  g.run('saveGame(5);put("verdantVale_save","{");put("verdantVale_save_02",JSON.stringify({version:6}));stats.gold=80');
  const original = bytes(g), before = state(g);
  assert.ok(g.run('[null,0,-1,6,2.5,"2",NaN,Infinity].every(n => !saveGame(n) && !loadGame(n))'));
  press(g,'m','ArrowRight','Enter');
  assert.equal(g.run('menu.slotPicker.slot'),5,'first loadable slot when Slot 1 is damaged');
  assert.equal(g.run('menu.slotPicker.rows.map(r=>r.status).join()'),'invalid,incompatible,nosave,nosave,ready');
  press(g,'w','w','Enter');
  assert.equal(g.run('menu.slotPicker.notice'),'No Save Found');
  press(g,'w','Enter');
  assert.equal(g.run('menu.slotPicker.notice'),'Incompatible save version');
  press(g,'w','Enter');
  assert.equal(g.run('menu.slotPicker.notice'),'Invalid save data');
  assert.equal(state(g),before);
  press(g,'b','ArrowLeft','Enter','Enter');
  assert.ok(g.run('menu.slotPicker.no'),'malformed files are occupied');
  press(g,'Enter','s','Enter');
  assert.ok(g.run('menu.slotPicker.no'),'unsupported versions are occupied');
  press(g,'Enter','b');
  assert.deepEqual(bytes(g),original);

  g.run('var get = localStorage.getItem; localStorage.getItem = k => {if(k==="verdantVale_save_03")throw Error("SecurityError");return get(k);};');
  press(g,'Enter','s','s','Enter','Enter');
  assert.equal(g.run('menu.slotPicker.notice'),'Save storage unavailable');
  assert.ok(g.run('!menu.slotPicker.confirming && menu.slotPicker.rows[4].status==="ready"'));
  press(g,'b');
  g.run('localStorage.getItem=get;localStorage.setItem=()=>{throw Error("QuotaExceededError")};console=Object.create(console);console.warn=()=>{};');
  press(g,'Enter','s','s','s','s','Enter','a','Enter');
  assert.equal(g.run('menu.saveStatus'),'failed');
  assert.deepEqual(bytes(g),original);
  assert.equal(state(g),before);
}

function staleConfirmation() {
  const g = fresh();
  g.run('stats.gold=42;saveGame()');
  press(g,'m','Enter','ArrowDown','Enter');
  assert.ok(g.run('menu.slotPicker.confirming && !menu.slotPicker.no'));
  g.run('put("verdantVale_save_02",localStorage.getItem("verdantVale_save"));stats.gold=99');
  const changed = bytes(g);
  press(g,'Enter');
  assert.ok(g.run('!menu.slotPicker.confirming && menu.slotPicker.notice.includes("changed")'));
  press(g,'Enter');
  assert.ok(g.run('menu.slotPicker.no'));
  press(g,'b','b','ArrowRight','Enter','ArrowDown','Enter');
  g.run('localStorage.removeItem("verdantVale_save_02")');
  press(g,'Enter');
  assert.equal(g.run('stats.gold'),99);
  assert.equal(g.run('writes.length'),1);
  assert.equal(bytes(g)[0],changed[0]);
}

function gallery() {
  const g = fresh();
  assert.ok(g.run('saveGame() && sl2.beginStory()'));
  const prior = bytes(g)[0];
  press(g,'Enter','Enter','Escape','s','ArrowDown','ArrowDown','Enter');
  g.renderFrame();
  assert.equal(bytes(g)[2],null);
  press(g,'Enter');
  assert.ok(g.run('sl2.getView().paused'));
  assert.equal(bytes(g)[0],prior);
  const trip = bytes(g)[2];
  assert.equal(JSON.parse(trip).sl2Trip.stage,'intro');
  const h = fresh();
  h.run('put("verdantVale_save_03",'+JSON.stringify(trip)+')');
  press(h,'m','ArrowRight','Enter');
  assert.match(h.run('menu.slotPicker.rows[2].location'),/^Mercury Lake/);
  press(h,'Enter','Enter');
  assert.ok(h.run('sl2.getView().paused && !menu.open && !menu.slotPicker'));
  assert.equal(h.run('writes.length'),0);
}

module.exports = {
  name: 'Five manual slots, legacy file, overwrites, failure isolation and Mercury Lake',
  run() { saveAndLoad(); badFilesAndStorage(); staleConfirmation(); gallery(); },
};
