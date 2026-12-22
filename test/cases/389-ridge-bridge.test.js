'use strict';
const assert=require('node:assert/strict');
const {fresh,dismiss,J}=require('./301-mornay-manifest.test');
const {local}=require('./333-struck-entry-expedition.test');
const west='MAINLAND_C24R8_MAP',east='MAINLAND_C25R8_MAP';
function setup(legacy=false,party=false){
 const g=fresh(legacy);
 g.run(`MainQuest=5;debugMode=true;stats.items=[];grantItem('Potion');grantItem('Elixir');
   stats.hp=stats.maxHp;${party?'persistentParty.joinEsla();':''}`);
 local(g,west,432,48);
 return g;
}
function move(g,key,n){g.hold(key);try{g.frames(n);}finally{g.release(key);}}
function select(g){
 g.press('m');assert.equal(g.run('fieldInventoryGroups()[menu.itemCursor].name'),'Potion');
 g.press('Enter');
}
const count=g=>g.run("stats.items.filter(i=>i.name==='Potion').length");
const map=g=>g.run('regionalActiveMapId()');
const inspect=g=>{g.press(' ');assert.ok(g.run('dialogue.open'));const t=J(g,'dialogue.pages').flat().join(' ');dismiss(g);return t;};
module.exports={name:'Ridge bridge: optional clues, field Potion, physical gate and persistent crossing',run(){
 for(const legacy of [false,true])for(const party of [false,true]){
  const g=setup(legacy,party);
  assert.equal(g.run('continuousWorldViewActive()'),!legacy);
  // Start on the plate with full HP. No Torlin conversation or inspection.
  assert.ok(g.run('saveGame()'));const original=g.run('localStorage.getItem("verdantVale_save")');
  select(g);assert.ok(g.run('choice.open'));g.press('Escape');assert.equal(count(g),1);
  select(g);g.press('ArrowDown');g.press('Enter');assert.equal(count(g),1);
  const stale=g.run('choice.callbacks[0]');
  move(g,'ArrowRight',55);assert.equal(map(g),west);assert.equal(g.run('player.x'),470);
  stale();assert.equal(count(g),1);assert.equal(g.run('RIDGE_TOLL_CHEST.opened'),false);
  move(g,'ArrowLeft',19);select(g);
  const again=g.run('choice.callbacks[0]');g.press('Enter');dismiss(g);
  assert.equal(count(g),0);assert.ok(g.run('RIDGE_TOLL_CHEST.opened'));
  assert.deepEqual(J(g,'[MainQuest,mornay_ridge_hunt,stats.hp===stats.maxHp]'),[5,0,true]);
  g.run("grantItem('Potion')");again();assert.equal(count(g),1);
  assert.ok(g.run('saveGame()&&loadGame()'));dismiss(g);assert.ok(g.run('RIDGE_TOLL_CHEST.opened'));
  move(g,'ArrowRight',60);assert.equal(map(g),east);assert.equal(g.run('player.y'),48);
  move(g,'ArrowLeft',88);assert.equal(map(g),west);assert.ok(g.run('player.x<448'));
  assert.equal(count(g),1);
  g.run('localStorage.setItem("verdantVale_save",'+JSON.stringify(original)+')');
  assert.ok(g.run('loadGame()'));dismiss(g);assert.ok(!g.run('RIDGE_TOLL_CHEST.opened'));
  for(const y of [16,32,48]){
   local(g,west,432,y);move(g,'ArrowRight',65);assert.equal(map(g),west);
   assert.equal(g.run('player.x'),470);
  }
  local(g,west,464,112);move(g,'ArrowUp',32);move(g,'ArrowRight',64);assert.equal(map(g),west);
  local(g,east,176,48);move(g,'ArrowLeft',132);assert.equal(map(g),west,'old saves can walk home');
  assert.ok(g.run('player.x<448'));assert.equal(count(g),1);
  local(g,'MAINLAND_C21R7_MAP',48,432);move(g,'ArrowLeft',45);
  assert.equal(map(g),'MAINLAND_C20R7_MAP');move(g,'ArrowRight',55);
  assert.equal(map(g),'MAINLAND_C21R7_MAP');
 }
 const g=setup();
 g.run('stats.items=[]');assert.match(inspect(g),/slot/);assert.equal(count(g),0);
 for(const [id,x,y,hint] of [['MAINLAND_C21R7_MAP',144,400,/first-aid/],
  ['MAINLAND_C20R10_MAP',272,48,/full Potion/],['MAINLAND_C24R9_MAP',272,208,/prints/]]){
  local(g,id,x,y);g.renderFrame();assert.match(inspect(g),hint);
 }
 assert.equal(g.run('openedChestIdsForSave().length'),0);
 local(g,west,240,272);assert.match(inspect(g),/one Potion/);assert.equal(count(g),1);
 assert.ok(g.run('saveGame()&&loadGame()'));dismiss(g);assert.match(inspect(g),/shavings/);assert.equal(count(g),1);
 local(g,west,400,48);g.run('stats.hp=1');select(g);
 assert.ok(g.run('stats.hp>1&&!choice.open&&!RIDGE_TOLL_CHEST.opened'));assert.equal(count(g),0);
 const p=setup(false,true);
 p.press('m');p.press('ArrowRight');p.press('Enter');
 assert.ok(p.run('!choice.open&&!RIDGE_TOLL_CHEST.opened'));assert.equal(count(p),1);
}};
