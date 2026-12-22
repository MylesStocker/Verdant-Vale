'use strict';
const assert = require('node:assert/strict');
const {createContext} = require('../harness');

function fresh() {
  const g = createContext();
  g.press('Enter'); g.press('Enter');
  g.run('Math=Object.create(Math); Math.random=()=>0.5; debugMode=true');
  return g;
}
function tap(g,...keys) { for (const k of keys) g.press(k); }
function walk(g,key,n) { g.hold(key); try { g.frames(n); } finally { g.release(key); } }
function dismiss(g) {
  for (let i=0;g.run('dialogue.open');i++) { assert.ok(i<30); g.press('Enter'); }
}

function movers() {
  for (const id of ['tomas','mornay_merra_keld']) {
    const g=fresh();
    if (id==='tomas') {
      g.run(`resetLocationState(); inTown=true; currentTownId='calwick'; townBuilding='west';
        activeMap=WEST_TOWN_MAP; player.x=80; player.y=272; enterHouse('esla_house');`);
    } else {
      assert.ok(g.run("storyCheckpointLab.apply('mq5_mornay_report_ready')"));
      assert.ok(g.run(`transitionToLocation({mapId:'MORNAY_NORTH_LOWER_WEST_MAP',x:240,y:336,
        state:{inTown:true,currentTownId:'mornay',townBuilding:null}})`));
    }
    g.run(`dialogue.open=false; const mover=NPC_REGISTRY['${id}'], home=MOVEMENT_HOMES[mover.id];`);
    for(let n=0;!g.run('canWalk(home.x,home.y)');n++) { assert.ok(n<500,id); g.frames(); }
    g.run('player.x=home.x; player.y=home.y');
    assert.ok(g.run('canWalk(player.x,player.y) && saveGame()'));
    const bytes=g.run('localStorage.getItem("verdantVale_save")');
    for(let i=0;i<2;i++) {
      assert.ok(g.run('loadGame()'));
      assert.ok(g.run('player.x===home.x && player.y===home.y && canWalk(player.x,player.y)'),id);
      assert.ok(g.run('npcRouteCanOccupy(mover,mover.x,mover.y)'),id);
      assert.equal(g.run('localStorage.getItem("verdantVale_save")'),bytes);
      dismiss(g); walk(g,'ArrowRight',12);
      assert.ok(g.run('player.x>home.x && !!NPC_ROUTES[mover.id]'),id);
    }
  }
}

function battleItems() {
  for (const bag of [[], ['Dart Seed','Torch'], ['Potion','Elixir']]) {
    const g=fresh();
    g.run(`storyCheckpointLab.apply('mq5_mornay_report_ready'); dialogue.open=false;
      stats.items=${JSON.stringify(bag)}.map(createItem);
      canonicalPartyCombat.enter({enemies:['enemy_marsh_rat'],escape:'fastest_living'});
      const view=()=>canonicalPartyCombat.getView(); let rolls=0; Math.random=()=>{rolls++;return .5};`);
    tap(g,'ArrowRight','Enter');
    const reserved=bag[0]==='Potion';
    if (reserved) {
      tap(g,'Enter','Enter','ArrowRight','ArrowRight','Enter');
      assert.ok(g.run('view().items[0].available===0 && view().allyActions.length===1'));
    } else assert.equal(g.run('view().items.length'),0);
    const before=g.run('JSON.stringify(view())');
    tap(g,'Enter',' ');
    assert.equal(g.run('view().phase'),'item');
    assert.equal(g.run('JSON.stringify(view())'),before);
    assert.equal(g.run('rolls'),0);
    g.press('Escape');
    assert.equal(g.run('view().phase'),'awaiting_action');
    if (reserved) {
      tap(g,'Escape','Escape');
      assert.ok(g.run('view().items[0].usable && !view().allyActions.length'));
      tap(g,'Enter','Enter','Enter','Enter','Enter');
      assert.equal(g.run('view().phase'),'playback');
      for(let i=0;g.run('view().phase==="playback"');i++) { assert.ok(i<50); g.press('Enter'); }
      assert.equal(g.run('view().phase'),'playback_complete');
      g.press('Enter');
      assert.ok(g.run("['awaiting_action','victory'].includes(view().phase)"));
    }
  }
}

function storyItems() {
  const g=fresh();
  assert.ok(g.run("sl2.restore({route:'mercury',stage:'battle'})"));
  g.press('Enter');
  const key=k=>{ g.run('sl2Battle.update(2)'); g.press(k); };
  const selectRemedy=()=>{
    for(let n=0;g.run('sl2Battle.getView().selectedCommand')!=='item';n++){assert.ok(n<5);key('ArrowRight');}
    key('Enter');
    for(let n=0;g.run('sl2Battle.getView().selectedItemId')!=='Reed Remedy';n++){assert.ok(n<10);key('ArrowDown');}
    key('Enter');
  };
  selectRemedy(); key('Enter'); selectRemedy();
  assert.equal(g.run('sl2Battle.getView().phase'),'item');
  key('b'); // Escape opens the holiday pause screen.
  assert.equal(g.run('sl2Battle.getView().phase'),'awaiting_action');
}

function soloCursor() {
  for (const bag of [['Potion','Torch','Dart Seed'],['Torch']]) {
    const g=fresh();
    g.run(`stats.items=${JSON.stringify(bag)}.map(createItem); startBossCombat()`);
    g.frames(90); tap(g,'ArrowRight','Enter','ArrowDown','ArrowDown','ArrowDown');
    assert.equal(g.run('combat.phase'),'item');
    assert.equal(g.run('combat.itemCursor'),g.run('battleItemGroups().length'));
    g.press('Enter');
    assert.equal(g.run('combat.phase'),'choose');
  }
}

function wine() {
  const box='Case of Mushroom Wine', bottle='Bottle of Mushroom Wine';
  for (const items of [[box,box],[bottle,bottle],[bottle,box]]) {
    const g=fresh();
    g.run(`enterHouse('drenwick_apt_b2_u1'); player.x=240; player.y=230;
      wine_quest_started=true; syncQuestFlagsToWindow(); stats.items=${JSON.stringify(items)}.map(createItem)`);
    g.press('Enter');
    assert.equal(g.run('dialogue.name'),'Sael');
    const again=g.run('dialogue.callbacks[0]');
    dismiss(g); again();
    assert.equal(g.run('wine_quest_gift'),items.includes(box)?'case':'bottle');
    assert.deepEqual(JSON.parse(g.run('JSON.stringify(stats.items.map(i=>i.name))')),[items[0],'Thank-You Note']);
  }
}

function paymentNotes() {
  const g=fresh();
  g.run(`dispatch_quest_started=dispatch_delivered=dispatch_pay_ticket_ready=true;
    sluice_job_started=sluice_fixed=sluice_pay_ticket_ready=true;
    fort_quest_stage=6; fort_pay_ticket_ready=true; syncQuestFlagsToWindow();
    const directions=()=>getActiveQuestNotes().filter(n=>n.body.includes('Petra'));`);
  for (const day of [5,6]) {
    g.run('day='+day);
    assert.equal(g.run('directions().length'),3);
    assert.ok(g.run("directions().every(n=>n.body.includes('Calwick office') && n.body.includes('tomorrow')===isDayOff())"));
  }
  g.run(`enterTown('calwick');enterBuilding('office');player.x=NPC_REGISTRY.petra.x;player.y=NPC_REGISTRY.petra.y+24`);
  for(let i=0;i<3;i++) {g.press('Enter');assert.equal(g.run('dialogue.name'),'Petra');dismiss(g);}
  assert.equal(g.run('directions().length'),0);
}

function discovery() {
  const g=fresh();
  assert.ok(g.run("transitionToLocation({mapId:'NORTH_BASIN_NW_MAP',x:144,y:336,facing:'up'}) && saveGame()"));
  for(let i=0;i<2;i++) {
    if(i) {assert.ok(g.run('loadGame()'));dismiss(g);}
    assert.ok(g.run('!window.sunken_gallery_seen'));
    walk(g,'ArrowUp',11);
    assert.ok(g.run('dialogue.open && window.sunken_gallery_seen'));
    dismiss(g);
  }
  walk(g,'ArrowLeft',2);
  assert.ok(!g.run('dialogue.open'));
}

function loadFeedback() {
  const g=fresh();
  g.run('const labels=[];ctx.fillText=t=>labels.push(t);console=Object.create(console);console.warn=()=>{}');
  assert.ok(g.run('saveGame()'));
  const bytes=g.run('localStorage.getItem("verdantVale_save")');
  for (const [raw,status,message] of [
    [null,'nosave','No Save Found'],['','invalid','Invalid save data'],['{','invalid','Invalid save data'],
    ['null','invalid','Invalid save data'],['{"version":4}','incompatible','Incompatible save version'],
    ['{"version":6}','incompatible','Incompatible save version'],
    [JSON.stringify({...JSON.parse(bytes),day:-1}),'invalid','Invalid save data'],
    [bytes,'loaded','Game Loaded'],
  ]) {
    g.run(raw===null?'localStorage.removeItem("verdantVale_save")':'localStorage.setItem("verdantVale_save",'+JSON.stringify(raw)+')');
    const before=g.run('JSON.stringify({stats,player,day})');
    assert.equal(g.run('loadGame()'),status==='loaded');
    g.run("menu.open=true;manualSlotPicker.openField('load');labels.length=0");
    g.press('Enter');if (status==='loaded') g.press('Enter');g.renderFrame();
    assert.equal(g.run('menu.loadStatus'),status);
    assert.ok(g.run('labels.includes('+JSON.stringify(message)+')'),message);
    if (status!=='loaded')assert.equal(g.run('JSON.stringify({stats,player,day})'),before);
    assert.equal(g.run('localStorage.getItem("verdantVale_save")'),raw);
  }
}

module.exports = {
  name:'Player recovery after reload, unavailable battle actions, quest handoffs and load feedback',
  run() { movers(); battleItems(); storyItems(); soloCursor(); wine(); paymentNotes(); discovery(); loadFeedback(); },
};
