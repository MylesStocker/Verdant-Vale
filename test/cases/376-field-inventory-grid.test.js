'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
const {record}=require('./149-formation-battle-rendering.test');
const bag=['Potion','Elixir','Iron Sword','Bait','Reed Remedy','Amethyst Dust','Iron Shield','Fen Mask','Steel Sword'];
function fresh(multi,items=bag){
 const g=createContext();g.run('dialogue.open=false;stats.items='+JSON.stringify(items)+'.map(createItem);'+(multi?'persistentParty.joinEsla();':''));g.press('m');return g;
}
const pos=g=>[g.run('menu.itemCursor'),g.run('menu.scrollOffset')];
module.exports={name:'Field inventory grid: actual keys, row scrolling, removal, member pages and cell bounds',run(){
 for(const multi of [false,true]){
  const g=fresh(multi);
  g.press('ArrowLeft');g.press('ArrowUp');assert.deepEqual(pos(g),[0,0]);
  g.press('ArrowRight');assert.deepEqual(pos(g),[1,0]);g.press('ArrowRight');assert.deepEqual(pos(g),[1,0]);
  g.press('ArrowDown');assert.deepEqual(pos(g),[3,0]);g.press('ArrowLeft');assert.deepEqual(pos(g),[2,0]);
  for(let i=0;i<3;i++)g.press('ArrowDown');assert.deepEqual(pos(g),[8,2]);
  g.press('ArrowDown');assert.deepEqual(pos(g),[10,4]);
  if(!multi){g.press('ArrowRight');g.press('ArrowDown');assert.deepEqual(pos(g),[10,4]);}
  for(let i=0;i<10;i++)g.press('ArrowUp');assert.deepEqual(pos(g),[0,0]);
  g.press('D');g.press('S');assert.deepEqual(pos(g),[3,0]);
  if(multi){
   assert.equal(g.run('partyFieldMenu.getView().selectedId'),'lely');
   g.press('r');assert.equal(g.run('partyFieldMenu.getView().selectedId'),'esla');assert.deepEqual(pos(g),[3,0]);
   g.press('L');assert.equal(g.run('partyFieldMenu.getView().selectedId'),'lely');
   g.press('R');assert.equal(g.run('partyFieldMenu.getView().selectedId'),'esla');
   // Viewing Esla must not silently select her as an item recipient.
   g.press('ArrowUp');g.press('ArrowLeft');g.press('Enter');
   assert.equal(g.run('partyFieldMenu.getView().selectedTargetId'),'lely');
   g.press('ArrowRight');assert.equal(g.run('partyFieldMenu.getView().selectedTargetId'),'esla');g.press('b');
  }
  // Repeated use removes the final stack without leaving a hidden cursor.
  const h=fresh(multi,['Potion','Potion']);h.run('stats.hp=1');
  for(let i=0;i<2;i++){h.press('Enter');if(multi)h.press('Enter');}
  assert.equal(h.run('groupItems().length'),0);assert.deepEqual(pos(h),[0,0]);
  h.press('ArrowRight');h.press('Enter');assert.equal(h.run('menu.screen'),'loadConfirm');h.press('b');
  h.press('ArrowLeft');h.press('Enter');assert.equal(h.run('menu.screen'),'saveConfirm');
  const scrolled=fresh(multi,[...bag.slice(1),'Potion']);
  for(let i=0;i<4;i++)scrolled.press('ArrowDown');assert.deepEqual(pos(scrolled),[8,2]);
  scrolled.press('Enter');if(multi)scrolled.press('Enter');
  assert.equal(scrolled.run('groupItems().some(g=>g.name==="Potion")'),false);
  assert.deepEqual(pos(scrolled),[8,2]);scrolled.press('Enter');assert.equal(scrolled.run('menu.screen'),'saveConfirm');
  // All inventory entries and trailing commands can be reached using controls.
  const k=fresh(multi);const seen=new Set([0]);
  for(let i=0;i<7;i++){k.press('ArrowRight');seen.add(pos(k)[0]);k.press('ArrowLeft');k.press('ArrowDown');seen.add(pos(k)[0]);}
  assert.deepEqual([...seen].sort((a,b)=>a-b),Array.from({length:bag.length+(multi?4:2)},(_,i)=>i));
 }
 // Long names/quantities never paint into adjacent cells; deriving the layout
 // must not repair stale scroll state during rendering.
 for(const multi of [false,true]){
  const g=fresh(multi,['Amethyst Bangle','Potion','Potion','Iron Shield','Reed Remedy','Elixir','Bait','Fen Mask','Steel Sword']);
  record(g);g.run('menu.scrollOffset=3;var navBefore=JSON.stringify(menu);paint=[];drawMenu()');
  assert.equal(g.run('JSON.stringify(menu)'),g.run('navBefore'));
  const calls=JSON.parse(g.run('JSON.stringify(paint)'));
  const first=multi?341:362;
  const cells=calls.filter(c=>c.type==='text'&&c.args[2]>=first&&c.args[2]<=first+60);
  assert.ok(cells.some(c=>c.args[1]>=256));assert.ok(cells.some(c=>c.args[0]==='×2'));
  for(const c of cells)if(c.bounds){const edge=c.args[1]<256?250:444;assert.ok(c.bounds[2]<=edge,JSON.stringify(c));}
 }
 console.log('  Grid input, target isolation, empty/shrinking inventory and render bounds passed');
}};
