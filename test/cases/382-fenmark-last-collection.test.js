'use strict';
const assert=require('assert/strict');
const {fresh,J,dismiss}=require('./301-mornay-manifest.test');
const {walk}=require('./311-mornay-furnished-door-walks.test');
const {speak,fight}=require('./333-struck-entry-expedition.test');
function setup(party=false,legacy=false){const g=fresh(legacy);g.run('day=1;combat.cooldown=999999;stats.maxHp=stats.hp=400;stats.atk=1000;stats.def=40;stats.spd=80;');if(party)g.run('persistentParty.joinEsla()');return g;}
function place(g,id){
 const target={merrin:'interior:drenwick_post_office',clerk:'interior:drenwick_post_office',merta:'interior:hollis_farmhouse',wrenna:'interior:wrenna_cottage'}[id];
 if(target)assert.equal(g.run(`debugWarpToDestination('${target}').success`),true);
 else assert.equal(g.run("transitionToLocation({mapId:'DRENWICK_CANAL_DOCKS_MAP',x:240,y:400,state:{inTown:true,currentTownId:'drenwick',townBuilding:null}})"),true);
 g.run('dialogue.open=false;choice.open=false;menu.open=false;combat.cooldown=999999;');
}
const ids={merrin:'post_office_proprietor',clerk:'post_relay_clerk',jost:'jost_fisher',merta:'merta',wrenna:'wrenna'};
function visit(g,id){place(g,id);return speak(g,ids[id]);}
function accept(g){visit(g,'merrin');dismiss(g);g.press('Enter');
 const speakers=J(g,'dialogue.pageSpeakers'),lines=J(g,'dialogue.pages').flat().join(' '),party=g.run("!!persistentParty.getActiveMember('esla')");
 assert.match(lines,/Archaeologist/);assert.match(lines,/drought/);assert.ok(speakers.includes('ariana'));
 assert.equal(speakers.includes('esla'),party);assert.equal(lines.includes('eleven names'),party);assert.equal(lines.includes('before I ink it'),party);
 dismiss(g);assert.equal(g.run('fenmark_post_stage'),1);}
function clue(g,id='jost'){visit(g,id);dismiss(g);assert.equal(g.run('fenmark_post_stage'),2);}
function site(g){assert.equal(g.run("transitionToLocation({mapId:'MAP_N1',x:240,y:304,cooldown:true})"),true);g.run('dialogue.open=false;choice.open=false;combat.cooldown=999999');walk(g,432,296,'mailbag approach from the ordinary road');}
function encounter(g){site(g);g.press(' ');dismiss(g);assert.equal(g.run('choice.open'),true);g.press('Enter');assert.equal(g.run('canonicalPartyCombat.isActive()'),true);assert.deepEqual(J(g,'canonicalPartyCombat.getView().enemies.map(e=>e.id)'),['enemy_fen_lurker','enemy_fen_lurker']);}
const snapshot=g=>g.run('JSON.stringify({stats,party:persistentParty.serialize(),flags:QUEST_FLAG_BINDINGS.map(b=>b.get()),location:snapshotLocationState(),regional:regionalWorldPosition()})');
const papers=g=>J(g,'stats.items.filter(i=>FENMARK_PAPERS.includes(i.name)).map(i=>i.name)');
function saved(g){assert.equal(g.run('saveGame()'),true);const before=snapshot(g);assert.equal(g.run('loadGame()'),true);assert.equal(snapshot(g),before);g.run('menu.open=false');}
module.exports={name:'Fenmark: real quest input, privacy, canonical battle outcomes, dated witness fallback, papers/save isolation and one payment',run(){
 for(const party of [false,true])for(const legacy of [false,true]){
  const g=setup(party,legacy),mq=g.run('MainQuest');
  site(g);assert.equal(g.run('fenmarkPost.inspect()'),false,'unaccepted site is inert');assert.equal(g.run("scriptedPartyEncounters.start('fenmark_mail')"),false);
  const offer=visit(g,'merrin');assert.match(offer,/private|Private/);assert.match(offer,/hundred and fifty/);assert.equal(J(g,'dialogue.pageSpeakers').includes('esla'),false);dismiss(g);
  g.run('choice.cursor=2');g.press('Enter');assert.equal(g.run('fenmark_post_stage'),0,'decline never starts quest');
  accept(g);saved(g);
  if(legacy){g.run('day=5');assert.equal(g.run("SIMPLE_NPCS.find(n=>n.id==='jost_fisher').map"),null);clue(g,'clerk');}
  else clue(g);
  saved(g);assert.equal(g.run("scriptedPartyEncounters.start('fenmark_mail')"),false,'remote combat is rejected');
  site(g);const before=snapshot(g);g.renderFrame();assert.equal(snapshot(g),before,'presentation is read-only');
  g.press(' ');dismiss(g);g.run('choice.cursor=1');g.press('Enter');assert.equal(g.run('canonicalPartyCombat.isActive()'),false,'withdraw is safe');
  encounter(g);assert.throws(()=>g.run("scriptedPartyEncounters.finalize({}, {outcome:'victory',enemies:[]})"));fight(g);
  assert.equal(g.run('fenmark_post_stage'),3);assert.deepEqual(papers(g),['Fenmark Mailbag']);saved(g);
  assert.equal(g.run("scriptedPartyEncounters.start('fenmark_mail')"),false,'recovered site cannot be farmed');
  visit(g,'merrin');const sort=g.run('dialogue.callbacks[0]');dismiss(g);sort();assert.equal(g.run('fenmark_post_stage'),4);assert.deepEqual(papers(g),['Fenmark Sealed Letter']);saved(g);
  assert.ok(g.run("getActiveQuestNotes().some(n=>n.title==='Fenmark Sealed Letter'&&n.body.includes('envelope'))"),'sealed exterior is in Special Items');
  if(!legacy){assert.match(visit(g,'merta'),/Wrenna/);dismiss(g);assert.equal(g.run('fenmark_post_stage'),5);saved(g);}
  assert.match(visit(g,'wrenna'),/still-sealed/);const delivery=g.run('dialogue.callbacks[0]');dismiss(g);delivery();assert.equal(g.run('fenmark_post_stage'),6);assert.deepEqual(papers(g),['Fenmark Delivery Receipt']);saved(g);
  const gold=g.run('stats.gold');visit(g,'merrin');const pay=g.run('dialogue.callbacks[0]');dismiss(g);pay();assert.equal(g.run('stats.gold'),gold+150);assert.equal(g.run('fenmark_post_stage'),7);assert.deepEqual(papers(g),[]);saved(g);
  visit(g,'merrin');dismiss(g);pay();assert.equal(g.run('stats.gold'),gold+150);assert.equal(g.run('MainQuest'),mq);
  assert.match(g.run('fenmarkPost.notes()[0].body'),/without breaking its seal/);assert.equal(g.run('fenmarkPost.invariantErrors().length'),0);
 }
 for(const outcome of ['escape','defeat']){
  const g=setup();accept(g);clue(g);g.run(outcome==='escape'?'stats.spd=100':'stats.hp=1;stats.def=0');encounter(g);fight(g,outcome);
  assert.equal(g.run('fenmark_post_stage'),2);assert.deepEqual(papers(g),[]);saved(g);g.run('stats.hp=stats.maxHp;stats.atk=1000;stats.def=40');encounter(g);fight(g);assert.equal(g.run('fenmark_post_stage'),3);
 }
 const stale=setup();visit(stale,'merrin');const show=stale.run('dialogue.callbacks[0]');place(stale,'jost');show();assert.equal(stale.run('choice.open'),false);
 accept(stale);visit(stale,'jost');const cb=stale.run('dialogue.callbacks[0]');place(stale,'merrin');cb();assert.equal(stale.run('fenmark_post_stage'),1,'remote clue callback cannot advance');
 // Every item is non-equippable, non-saleable and excluded from ordinary Items.
 for(const name of ['Fenmark Mailbag','Fenmark Sealed Letter','Fenmark Delivery Receipt']){
  assert.equal(stale.run(`ITEM_REGISTRY['${name}'].keyItem`),true);assert.equal(stale.run(`ITEM_REGISTRY['${name}'].price`),0);
 }
 const old=setup();saved(old);old.run("var oldSave=JSON.parse(localStorage.getItem('verdantVale_save'));delete oldSave.fenmark_post_stage;localStorage.setItem('verdantVale_save',JSON.stringify(oldSave));fenmark_post_stage=2;");assert.equal(old.run('loadGame()'),true);assert.equal(old.run('fenmark_post_stage'),0);
 const raw=old.run("localStorage.getItem('verdantVale_save')");
 for(const edit of ["d.fenmark_post_stage=8","d.fenmark_post_stage=1.5","d.fenmark_post_stage=null","d.fenmark_post_stage=3","d.stats.items.push(createItem('Fenmark Sealed Letter'))"]){
  old.run('var d='+raw+';'+edit+";localStorage.setItem('verdantVale_save',JSON.stringify(d))");const before=snapshot(old),storage=old.run("localStorage.getItem('verdantVale_save')");assert.equal(old.run('loadGame()'),false);assert.equal(snapshot(old),before);assert.equal(old.run("localStorage.getItem('verdantVale_save')"),storage);
 }
 const checkpoint=setup();checkpoint.run("fenmark_post_stage=4;stats.items.push(createItem('Fenmark Sealed Letter'));syncQuestFlagsToWindow()");
 assert.equal(checkpoint.run("storyCheckpointLab.apply('mq5_assignment_ready')"),true);
 assert.equal(checkpoint.run('fenmark_post_stage'),0);assert.deepEqual(papers(checkpoint),[]);assert.equal(checkpoint.run('fenmarkPost.invariantErrors().length'),0);
 assert.equal(old.run('SAVE_VERSION'),5);
 console.log('  Fenmark solo/party, continuous/legacy, optional witness, repeat-safe delivery, escape/defeat and save checks passed');
}};
