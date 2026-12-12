'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
function start(){const g=createContext();g.press('Enter');g.press('Enter');return g;}
function finish(g){for(let i=0;g.run('dialogue.open');i++){assert.ok(i<60);g.press('Enter');}}
module.exports={name:'Chapter 1 playtest: solid domestic furniture, first-visit concern, starter combat and hidden reward',run(){
 const g=start();
 // Real held-key movement into each missing overlay, then an open aisle.
 for(const [enter,bounds]of [['enterHollisFarmhouse()','HOLLIS_FARMHOUSE_FURNITURE'],['enterWrennaCottage()','WRENNA_COTTAGE_FURNITURE']]){
  g.run(`dialogue.open=false;choice.open=false;${enter};`);
  for(const f of J(g,`Object.values(${bounds})`)){
   const left=f.x+f.left,top=f.y+f.top,cy=top+f.height/2;
   g.run(`player.x=${left-25};player.y=${cy};`);
   assert.equal(g.run('canWalk(player.x,player.y)'),true);
   g.hold('ArrowRight');g.frames(25);g.release('ArrowRight');
   assert.ok(g.run('player.x')>left-25,'movement actually advances');
   assert.ok(g.run('player.x')<=left-9,'cannot penetrate table/bed');
   assert.equal(g.run(`canWalk(${left+f.width/2},${cy})`),false);
   assert.equal(g.run(`canWalk(${left+f.width/2},${top+f.height+10})`),true,'can pass below furniture');
  }
  g.run(`${enter};`);const y=g.run('player.y');g.hold('ArrowUp');g.frames(15);g.release('ArrowUp');
  assert.ok(g.run('player.y')<y,'central aisle remains open');
  g.run('saveGame();player.x=50;');assert.equal(g.run('loadGame()'),true);
  assert.equal(g.run('canWalk(player.x,player.y)'),true,'saved aisle is still valid');
  g.hold('ArrowDown');g.frames(70);g.release('ArrowDown');
  assert.equal(g.run('activeMap===MAP'),true,'ordinary controls still leave the house');
 }
 for(const [enter,x,y]of [['enterLorraHouse()',5.5,7.5],['enterAbandonedFarmhouse()',5.5,6.5]]){
  g.run(enter);assert.equal(g.run(`canWalk(${x}*TILE,${y}*TILE)`),false,'existing tile-based table still solid');
 }
 g.run("transitionToLocation({mapId:'DRENWICK_OFFICE_MAP',x:128,y:308,facing:'up',state:{inTown:true,currentTownId:'drenwick',townBuilding:'office'}});dialogue.open=false;choice.open=false;");
 assert.equal(g.run('canWalk(player.x,player.y)'),true);
 g.hold('ArrowUp');g.frames(25);g.release('ArrowUp');
 assert.ok(g.run('player.y')>=292,'reference desk blocks walking');
 assert.ok(g.run('player.y')<308,'approach really moves');g.press('Enter');
 assert.equal(g.run('dialogue.name'),'Reference Desk');
 assert.match(g.run("dialogue.pages.flat().join(' ')"),/Classification of Monsters/);finish(g);
 // Concern leads both weekday and Dayoff visits, before any quest assignment.
 for(const day of [1,5])for(const id of ['district_officer','drenwick_clerk','thread_officer']){
  g.run(`day=${day};reservoir_quest_started=false;window.gallery_body_found=true;reservoir_report_filed=false;`);
  const first=g.run(`NPC_REGISTRY['${id}'].dialogue[0].join(' ')`);
  assert.match(first,/Garrick/);assert.match(first,/Dreyfuss/);assert.match(first,/six/i);
  assert.doesNotMatch(first,/dead|deceased|death/,'private discovery is not office knowledge');
 }
 g.run("day=1;dispatch_quest_started=true;dispatch_delivered=false;stats.items=[];grantItem('Dispatch Letter');player.x=NPC_REGISTRY.district_officer.x;player.y=NPC_REGISTRY.district_officer.y+24;interactDrenwickOffice();");
 assert.match(g.run("dialogue.pages[0].join(' ')"),/Garrick.*Dreyfuss/);
 assert.equal(g.run('dispatch_delivered'),false);finish(g);assert.equal(g.run('dispatch_delivered'),true,'letter still files on completion');
 // Use the actual equipment and unchanged shared damage arithmetic. Ranges
 // concern ordinary landed hits; misses, criticals and defensive actions vary.
 const balance=J(g,`(()=>{const starter={atk:8,def:2,weapon:ITEM_REGISTRY['Bronze Knife'],armor:ITEM_REGISTRY['Leather Armor']};
  return [...EARLY_ENEMY_TEMPLATES,...ENEMY_TEMPLATES.filter(e=>['Marsh Wisp','Briar Hound','Stone Crawler'].includes(e.name)),...SLUICE_TOP_ENEMY_TEMPLATES].map(e=>({id:e.id,name:e.name,hp:e.hp,
   hits:[.8,1,1.2].map(v=>Math.ceil(e.hp/attackDamageNumbers(effectiveAtk(starter),e.def,v,false).dmg)),
   damage:[.8,1,1.2].map(v=>attackDamageNumbers(e.atk,playerIncomingMitigation(e.atk,effectiveDef(starter,[],0),false),v,false).dmg)}));})()`);
 for(const e of balance.filter(e=>['Marsh Wisp','Briar Hound'].includes(e.name))){
  assert.ok(e.hits.every(h=>h>=2&&h<=3),e.id+' takes 2–3 ordinary hits');
  assert.ok(e.damage.every(d=>d>1),e.id+' clears starter armour');
 }
 assert.equal(balance.find(e=>e.name==='Sluice Slime').damage[1],1);
 for(const suffix of ['', '_early']){
  const w=balance.find(e=>e.id==='enemy_marsh_wisp'+suffix),h=balance.find(e=>e.id==='enemy_briar_hound'+suffix),c=balance.find(e=>e.name==='Stone Crawler');
  assert.ok(h.damage[1]>w.damage[1]&&h.hits[1]>=w.hits[1]);
  assert.ok(c.hits[1]>h.hits[1]&&c.damage[1]>=h.damage[1]);
 }
 // Hidden sparkle grants the registered throwable once and retains its old
 // save-facing identity, so previously collected saves cannot farm it again.
 g.run("resetLocationState();stats.items=[];MAP_N1_ITEMS[0].picked=false;placeAtLocation('MAP_N1',MAP_N1_ITEMS[0].x,MAP_N1_ITEMS[0].y);dialogue.open=false;choice.open=false;");
 assert.equal(g.run('MAP_N1_ITEMS[0].id'),'pickup_map_n1_hollow_potion');g.press('Enter');
 assert.equal(g.run("stats.items.filter(i=>i.name==='Sapper Charge').length"),1);
 assert.equal(g.run('stats.items[0].damage'),50);finish(g);
 g.run('saveGame();MAP_N1_ITEMS[0].picked=false;stats.items=[];');assert.equal(g.run('loadGame()'),true);
 assert.equal(g.run('MAP_N1_ITEMS[0].picked'),true);g.press('Enter');
 assert.equal(g.run("stats.items.filter(i=>i.name==='Sapper Charge').length"),1);
 assert.equal(g.run('SAVE_VERSION'),5);
}};
