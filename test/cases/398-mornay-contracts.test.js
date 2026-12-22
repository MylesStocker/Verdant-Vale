'use strict';
const assert=require('node:assert/strict');
const {J,fresh,place,dismiss,talk,seed}=require('./301-mornay-manifest.test');
const {local,fight}=require('./333-struck-entry-expedition.test');
const fen=require('./341-great-fen-tactics.test');
const checkpoint=g=>{
 assert.ok(g.run("storyCheckpointLab.apply('mq7_lantern_house_ready')"));
 g.run('worldToastTimer=0;stats.atk=500;stats.def=90;stats.spd=100;stats.hp=stats.maxHp=600;');
};
function npc(g,name){
 const id='mornay_'+name;
 place(g,g.run(`MORNAY_RESIDENTS.find(n=>n.id==='${id}').mapId`));
 talk(g,id);
 const callback=g.run('dialogue.callbacks?.[0]');
 dismiss(g);
 return callback;
}
function choose(g,n=0){
 assert.ok(g.run('choice.open'));while(n-->0)g.press('ArrowDown');
 g.press('Enter');dismiss(g);
}
function inspect(g,map,col,row){
 const x=col*32+16,y=row*32+16;
 if(map.startsWith('MORNAY_'))place(g,map,x,y);else local(g,map,x,y);
 g.press('Enter');const line=g.run('dialogue.open?dialogue.pages.flat().join(" "):""');dismiss(g);return line;
}
const rope=(g,col)=>inspect(g,'MORNAY_FLECK_CELLAR_MAP',col,12);
const tracks=(g,col=12)=>inspect(g,'EASTERN_FENS_MORNAY_THRESHOLD_MAP',col,10);
const reload=g=>{assert.ok(g.run('saveGame()&&loadGame()'));dismiss(g);};
const xp=g=>J(g,'persistentParty.getView().members.map(m=>m.xp)');
function fee(g,name,gold,amount){
 const before=xp(g),purse=g.run('stats.gold');
 const stale=npc(g,name);stale();reload(g);stale();npc(g,name);
 assert.equal(g.run('stats.gold'),purse+gold);
 assert.deepEqual(xp(g),before.map(n=>n+amount));
}
function encounters(){
 const supplies='stats.atk=1000;stats.spd=100;grantItem("Throwing Knife");grantItem("Bait");';
 const turn=(g,...args)=>{const r=fen.round(g,...args);fen.ack(g);return r;};
 const lines=r=>r.events.filter(e=>e.type==='fen_effect').flatMap(e=>e.messages).join(' ');
 for(const id of ['reedbinder','blackbriar_hound']){
  const plant=id==='reedbinder';
  const g=fen.fresh([id],false,supplies);
  for(let i=0;i<4;i++){
   const r=turn(g);
   assert.equal(r.outcome,'ongoing');
   assert.equal(r.after.enemies[0].hp,plant?110:150);
  }
  // Reading the clue, even twice, never changes the defence.
  for(let i=0;i<2;i++){
   const seen=turn(g,'observe').events.find(e=>e.type==='observe');
   const clue=seen.lines.join(' ');
   assert.match(clue,plant?/knot.*reeds thin.*point/i:/scent.*anglers.*thorns/i);
   assert.doesNotMatch(clue,/\b(?:bait|knife|dart)\b/i);
   const hit=turn(g);
   assert.equal(hit.after.enemies[0].hp,plant?110:150);
   assert.equal(hit.outcome,'ongoing');
  }
  if(plant)assert.equal(turn(g,'item',0,'Throwing Knife').outcome,'victory');
  else {
   turn(g,'item',0,'Bait');
   for(let i=0;fen.view(g).enemies[0].unusual.fen.lure!=='open';i++){
    assert.ok(i<4);turn(g);
   }
   assert.equal(turn(g).outcome,'victory');
  }
 }
 // No Observe. One scent reaches a pack. They still have to lunge before
 // leaving cover and cannot renew the stun by repeatedly showing the bait.
 const pack=fen.fresh(['blackbriar_hound','blackbriar_hound'],false,supplies);
 const scent=turn(pack,'item',0,'Bait');
 assert.ok(scent.after.enemies.every(e=>e.unusual.fen.lure==='scent'&&!e.observeCount));
 const chase=turn(pack);
 assert.equal(chase.after.enemies[0].hp,150,'faster attacker still hits thorns before the lunge');
 assert.ok(chase.after.enemies.every(e=>e.unusual.fen.lure==='open'));
 assert.equal(chase.before.party[0].hp,chase.after.party[0].hp);
 assert.match(lines(chase),/misses/);
 turn(pack,'item',0,'Bait');
 assert.ok(fen.view(pack).inventory.includes('Bait'));
 assert.equal(turn(pack,'attack',1).after.enemies[1].hp,0);
 assert.match(lines(turn(pack,'item',0,'Bait')),/Hamstring/);
 assert.equal(turn(pack).outcome,'victory');
 // A hit crossing two-thirds reveals the knot. Only a subsequent pin kills.
 const edge=fen.fresh(['reedbinder'],false,supplies+'stats.atk=61;grantItem("Throwing Knife");');
 assert.equal(turn(edge).after.enemies[0].hp,111);
 const reveal=turn(edge,'item',0,'Throwing Knife');
 assert.equal(reveal.after.enemies[0].hp,110);
 assert.match(lines(reveal),/knot is bare/);
 assert.equal(turn(edge,'item',0,'Throwing Knife').outcome,'victory');
 // A knife thrown early hits stalks. It must hit the bare knot itself.
 const reeds=fen.fresh(['reedbinder','reedbinder'],false,supplies+'grantItem("Throwing Knife");');
 const early=turn(reeds,'item',0,'Throwing Knife');
 assert.equal(early.after.enemies[0].hp,142);
 assert.match(lines(early),/knot is still covered/);
 assert.equal(turn(reeds).after.enemies[0].hp,110);
 const cut=turn(reeds,'item',0,'Throwing Knife');
 assert.deepEqual(cut.after.enemies.map(m=>m.hp),[0,165]);
 assert.ok(!fen.view(reeds).inventory.includes('Throwing Knife'));
 assert.ok(cut.after.enemies.every(m=>!m.observeCount));
 // Esla alone can perform both counters even when Lély has fallen.
 const alone=fen.fresh(['reedbinder'],true,'stats.hp=0;grantItem("Dart Seed");');
 for(let i=0;fen.view(alone).enemies[0].hp>110;i++){assert.ok(i<10);turn(alone);}
 fen.command(alone,'resonance');
 if(fen.view(alone).selectedTechniqueId!=='seed_dart')fen.input(alone,'down');
 assert.equal(fen.view(alone).selectedTechniqueId,'seed_dart');
 fen.input(alone,'confirm');
 if(fen.view(alone).phase==='targeting')fen.input(alone,'confirm');
 const dart=fen.resolve(alone);
 assert.equal(dart.outcome,'victory');assert.match(lines(dart),/pins the root/);
 const last=fen.fresh(['blackbriar_hound'],true,'stats.hp=0;grantItem("Bait");');
 turn(last,'item',0,'Bait');turn(last);
 assert.equal(fen.view(last).enemies[0].unusual.fen.lure,'open');
}
module.exports={name:'Two post-Greybank jobs, clue-led counters, retries and one-time payment',run(){
 encounters();
 const g=fresh(),board=()=>inspect(g,'MORNAY_SOUTH_UPPER_EAST_MAP',7,5.5);
 g.run('MainQuest=7');assert.doesNotMatch(board(),/Third Knock|One Bell Short/);
 npc(g,'mavis_tern');assert.ok(!g.run('choice.open'));
 checkpoint(g);
 assert.match(board(),/Third Knock.*One Bell Short/);
 seed(g,'delete mornayFixture.mornay_bell;delete mornayFixture.mornay_knock;');
 assert.deepEqual(J(g,'[mornay_bell,mornay_knock]'),[0,0]);
 const count=name=>g.run(`stats.items.filter(i=>i.name==='${name}').length`);
 const knives=count('Throwing Knife'),bait=count('Bait');
 npc(g,'mavis_tern');choose(g,1);assert.equal(count('Throwing Knife'),knives);assert.equal(g.run('mornay_knock'),0);
 npc(g,'mavis_tern');choose(g);npc(g,'mavis_tern');assert.equal(count('Throwing Knife'),knives+1);
 npc(g,'ulric_moss');npc(g,'elsie_marr');npc(g,'orrin_dell');
 assert.match(g.run('JSON.stringify(getActiveQuestNotes())'),/East before west/);
 assert.match(rope(g,4),/drop/);rope(g,10);reload(g);assert.equal(g.run('mornay_knock'),5);
 rope(g,7);assert.equal(g.run('mornay_knock'),4);
 for(const x of [10,4,7])rope(g,x);
 rope(g,7);choose(g,1);assert.equal(g.run('mornay_knock'),7);
 const before=xp(g);rope(g,7);choose(g);fight(g,'escape');assert.deepEqual(xp(g),before);
 rope(g,7);choose(g);fight(g);dismiss(g);reload(g);assert.deepEqual(xp(g),before.map(n=>n+1280));
 assert.equal(g.run("scriptedPartyEncounters.start('mornay_contract',0)"),false);
 fee(g,'mavis_tern',800,2600);
 npc(g,'porrin_beck');choose(g);npc(g,'porrin_beck');assert.equal(count('Bait'),bait+1);
 npc(g,'vilda_thorn');npc(g,'hilda_vane');
 assert.match(inspect(g,'EASTERN_FENS_MORNAY_APPROACH_M_MAP',4,5),/BUTTON/);
 assert.match(tracks(g,3),/whole/);reload(g);
 const prior=xp(g);tracks(g);choose(g);fight(g);dismiss(g);reload(g);
 assert.deepEqual(xp(g),prior.map(n=>n+1378));
 assert.equal(count('Bait'),bait+1);
 tracks(g);choose(g);assert.equal(g.run('mornay_bell'),5);
 tracks(g);choose(g,1);npc(g,'hilda_vane');fee(g,'porrin_beck',900,2800);
 assert.deepEqual(J(g,'[MainQuest,greybank_stage,lantern_stage,mornay_knock,mornay_bell]'),[6,4,0,9,8]);
 assert.match(board(),/Third Knock — paid.*One Bell Short — paid/);
 assert.ok(g.run('saveGame()'));
 for(const change of ['s.mornay_bell=4','s.mornay_knock=-1','s.greybank_stage=3','s.mornay_bell=null']){
  assert.equal(g.run(`(()=>{const original=localStorage.getItem("verdantVale_save"),s=JSON.parse(original);${change};localStorage.setItem("verdantVale_save",JSON.stringify(s));try{return loadGame()}finally{localStorage.setItem("verdantVale_save",original)}})()`),false);
 }
 checkpoint(g);assert.deepEqual(J(g,'[mornay_bell,mornay_knock]'),[0,0]);
 // A legitimate solo commission on Dayoff cannot restore or reward Esla.
 place(g,'MORNAY_GATE_INN_MAP');
 assert.ok(g.run("day=10;fineNeedlework.accept()"));
 const absentXP=g.run('persistentParty.serialize().characters[0].xp');
 place(g,'MORNAY_FLECK_HOUSE_MAP');talk(g,'mornay_mavis_tern');
 assert.ok(!J(g,'dialogue.pageSpeakers').includes('esla'));dismiss(g);choose(g);
 npc(g,'ulric_moss');npc(g,'elsie_marr');npc(g,'orrin_dell');
 for(const col of [10,4,7,7])rope(g,col);
 choose(g);assert.equal(fen.view(g).party.length,1);fight(g);dismiss(g);npc(g,'mavis_tern');reload(g);
 assert.equal(g.run('mornay_knock'),9);
 assert.equal(g.run('persistentParty.serialize().characters[0].xp'),absentXP);
 assert.ok(!g.run("persistentParty.isAvailable('esla')"));
 checkpoint(g);
 // An unprepared party loses without consuming the trail or earning a fee.
 g.run('mornay_bell=4;stats.hp=1;stats.def=0;stats.spd=1;');
 seed(g,'mornayFixture.party.characters[0].hp=0');
 tracks(g);choose(g);fight(g,'defeat');
 assert.equal(g.run('mornay_bell'),4);
 assert.ok(g.run('loadGame()'));dismiss(g);tracks(g);choose(g);
 assert.ok(fen.view(g).active);
}};
