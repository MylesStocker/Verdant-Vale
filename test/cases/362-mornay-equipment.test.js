'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
const {record}=require('./149-formation-battle-rendering.test');
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
const goods=[
 ['Riveted Cutlass','workgear','weapon',11,420],
 ['Quilted Coat','workgear','armor',7,340],
 ['Braced Buckler','workgear','shield',5,280],
 ['Hauler’s Bangle','chandler','accessory',7,450],
];
function fresh(party=false){
 const g=createContext();g.press('Enter');g.press('Enter');
 g.run('dialogue.open=false;dialogue.callbacks=null;choice.open=false;menu.open=false;shop.open=false;');
 if(party)g.run('MainQuest=5;persistentParty.joinEsla({level:11});syncQuestFlagsToWindow();');
 return g;
}
function shop(g,key,name,gold){g.run(`stats.gold=${gold};shop.open=true;shop.screen='buy';shop.stock=MORNAY_SHOPS[${JSON.stringify(key)}].stock;shop.cursor=shop.stock.findIndex(i=>i.name===${JSON.stringify(name)});`);}
module.exports={name:'Mornay equipment: affordable upgrades, honest ward tradeoff, shop transactions and saved party equipment',run(){
 {
  const g=fresh();shop(g,'fleck_tavern','Mushroom Wine',16);g.press('Enter');g.press('Enter');
  assert.equal(g.run('stats.gold'),0);
  assert.equal(g.run("stats.items.filter(i=>i.name==='Mushroom Wine').length"),2);
  assert.equal(g.run("MORNAY_SHOPS.fleck_tavern.stock.some(i=>i.name==='Smoked Lake Fish')"),true);
 }
 for(const [name,key,type,bonus,price]of goods){
  const g=fresh();shop(g,key,name,price-1);g.press('Enter');
  assert.equal(g.run('stats.items.length'),0);assert.equal(g.run('stats.gold'),price-1);
  g.run('stats.gold++');g.press('Enter');assert.equal(g.run('stats.gold'),0);
  assert.deepEqual(J(g,'stats.items'),[{name,type,bonus,price}]);
  assert.equal(g.run(`itemStatLabel(stats.items[0])`),(type==='weapon'?'ATK':type==='accessory'?'SPD':'DEF')+' +'+bonus);
  g.run("shop.screen='sell';shop.cursor=0;");g.press('Enter');
  assert.equal(g.run('stats.gold'),Math.floor(price/2));assert.equal(g.run('stats.items.length'),0);
  assert.equal(g.run(`MORNAY_SHOPS[${JSON.stringify(key)}].stock.find(i=>i.name===${JSON.stringify(name)}).price`),price);
 }
 {
  const g=fresh(true);
  g.run("stats.weapon=createItem('Steel Sword');stats.armor=createItem('Fen Cowl');stats.shield=createItem('Iron Shield');stats.accessory=createItem('Swift Bangle');");
  const before=J(g,'persistentParty.getFieldView().members');
  for(const [name,,slot]of goods){
   const field=slot==='weapon'?'atk':slot==='accessory'?'spd':'def';
   assert.ok(g.run(`persistentParty.previewEquipment('lely',${JSON.stringify(name)}).effective.${field}`)>before[0].effective[field],name);
   const esla=g.run(`persistentParty.previewEquipment('esla',${JSON.stringify(name)}).effective.${field}`);
   assert.equal(esla>before[1].effective[field],slot==='accessory',name+' must not be an unconditional Esla upgrade');
   g.run(`grantItem(${JSON.stringify(name)});persistentParty.useFieldItem('lely',${JSON.stringify(name)});`);
  }
  assert.equal(g.run("persistentParty.getMember('esla').equipment.accessory"),'Charcoal Veil');
  const saved=J(g,'({party:persistentParty.serialize(),stats})');
  assert.equal(g.run('saveGame()'),true);
  g.run("persistentParty.unequipFieldEquipment('lely','weapon');stats.gold=3;");
  assert.equal(g.run('loadGame()'),true);assert.deepEqual(J(g,'({party:persistentParty.serialize(),stats})'),saved);
 }
 {
  const g=fresh(true);record(g);g.run("grantItem('Hauler’s Bangle');menu.open=true;menu.screen='main';menu.itemCursor=groupItems().findIndex(g=>g.name==='Hauler’s Bangle');");
  g.press('Enter');g.press('ArrowDown');
  assert.equal(g.run('partyFieldMenu.getView().selectedTargetId'),'esla');
  const before=J(g,'persistentParty.serialize()');g.run('paint=[];drawPartyFieldMenu()');
  const words=J(g,"paint.filter(p=>p.type==='text').map(p=>p.args[0])");
  assert.ok(words.some(s=>s.includes('SPD 16 → 18')));assert.ok(words.includes('Lose poison ward'));
  assert.deepEqual(J(g,'persistentParty.serialize()'),before,'comparison is read-only');
  g.press('Enter');assert.equal(g.run("persistentParty.getMember('esla').equipment.accessory"),'Hauler’s Bangle');
  assert.equal(g.run("stats.items.filter(i=>i.name==='Charcoal Veil').length"),1);
  assert.equal(g.run("persistentParty.getFieldView().members[1].effective.spd"),18);
  g.run('menu.open=false');assert.equal(g.run('saveGame()'),true);
  g.run("persistentParty.useFieldItem('esla','Charcoal Veil')");assert.equal(g.run('loadGame()'),true);
  assert.equal(g.run("persistentParty.getMember('esla').equipment.accessory"),'Hauler’s Bangle');
 }
 {
  const g=fresh();g.run("stats.accessory=createItem('Fen Mask');");
  assert.equal(g.run('triggerPoison()'),false);
  g.run("stats.accessory=createItem('Charcoal Veil');");
  assert.equal(g.run('triggerPoison()'),false);
  g.run("stats.accessory=createItem('Hauler’s Bangle');");
  assert.equal(g.run('triggerPoison()'),true);
  assert.equal(g.run("hasStatusEffect('poison')"),true);
 }
 console.log('  Mornay equipment transactions, comparisons, ward loss and save/load passed');
}};
