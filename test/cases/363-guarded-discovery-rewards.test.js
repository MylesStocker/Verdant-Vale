'use strict';
const assert=require('assert/strict');
const {fresh,dismiss,J}=require('./301-mornay-manifest.test');
const {local}=require('./333-struck-entry-expedition.test');
const count=(g,name)=>g.run(`stats.items.filter(i=>i.name===${JSON.stringify(name)}).length`);
const picked=(g,d)=>g.run(`PICKUP_REGISTRY[${JSON.stringify(d.id)}].picked`);
const visit=(g,d)=>local(g,d.mapId,d.col*32+16,d.row*32+16);
function choose(g,n){assert.equal(g.run('choice.open'),true);for(let i=0;i<n;i++)g.press('ArrowDown');g.press('Enter');}
function inspect(g,d){visit(g,d);g.press(' ');assert.equal(g.run('dialogue.open'),true);dismiss(g);assert.equal(g.run('choice.open'),true);}
function setup(legacy=false,party=false){const g=fresh(legacy);g.run('debugMode=true');if(party)g.run('persistentParty.joinEsla()');return g;}
function solve(g,d){inspect(g,d);choose(g,0);for(const n of [2,0,1])choose(g,n);dismiss(g);}
module.exports={name:'Guarded discoveries: wine consumption/replacement, lock retries, stale actions and old/new save compatibility',run(){
 const catalog=setup(),defs=J(catalog,'WILDERNESS_DISCOVERIES'),trade=defs.find(d=>d.tradeItems),puzzle=defs.find(d=>d.puzzle);
 assert.ok(trade&&puzzle);assert.equal(new Set(defs.filter(d=>d.enemies).map(d=>d.name)).size,3,'each combat cache has a different reward');
 for(const legacy of [false,true])for(const party of [false,true]){
  const g=setup(legacy,party),before=J(g,'({MainQuest,day,flags:QUEST_FLAG_BINDINGS.map(b=>[b.key,b.get()])})');
  visit(g,trade);g.frames(5);assert.equal(picked(g,trade),false,'walking over trade does not collect');
  assert.equal(g.run(`wildernessDiscoveries.eligible(${defs.indexOf(trade)})`),false,'trade cannot enter combat');
  assert.equal(g.run(`scriptedPartyEncounters.start('wilderness_discovery',${defs.indexOf(trade)})`),false);
  inspect(g,trade);choose(g,0);assert.match(J(g,'dialogue.pages').flat().join(' '),/Crooked Oar/);dismiss(g);
  assert.equal(picked(g,trade),false,'empty-handed offer remains retryable');assert.equal(count(g,trade.name),0);
  g.run("grantItem('Case of Mushroom Wine')");inspect(g,trade);choose(g,0);dismiss(g);
  assert.equal(count(g,'Case of Mushroom Wine'),1,'never consumes a twelve-bottle case');assert.equal(picked(g,trade),false);
  g.run("grantItem('Bottle of Mushroom Wine');grantItem('Mushroom Wine');grantItem('Mushroom Wine')");
  inspect(g,trade);choose(g,1);assert.equal(count(g,'Mushroom Wine'),2,'leave costs nothing');
  inspect(g,trade);const stale=g.run('choice.callbacks[0]');choose(g,0);dismiss(g);stale();
  assert.equal(count(g,'Mushroom Wine'),1,'one cup consumed');assert.equal(count(g,'Bottle of Mushroom Wine'),1,'prefers a cup over a bottle');
  assert.equal(count(g,trade.name),1);assert.equal(picked(g,trade),true);
  assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);visit(g,trade);g.press(' ');dismiss(g);stale();
  assert.equal(count(g,trade.name),1,'repeat interaction/save reload/callback cannot duplicate');
  solve(g,puzzle);assert.equal(count(g,puzzle.name),1);assert.equal(picked(g,puzzle),true);
  assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);visit(g,puzzle);g.press(' ');dismiss(g);
  assert.equal(count(g,puzzle.name),1,'puzzle reward persists once');
  assert.deepEqual(J(g,'({MainQuest,day,flags:QUEST_FLAG_BINDINGS.map(b=>[b.key,b.get()])})'),before,'optional rewards do not alter quests/day/flags');
 }
 // A carried bottle also works, but a cup used elsewhere cannot be handed over.
 const b=setup();b.run("grantItem('Bottle of Mushroom Wine')");inspect(b,trade);choose(b,0);dismiss(b);assert.equal(count(b,'Bottle of Mushroom Wine'),0);assert.equal(count(b,trade.name),1);
 const spent=setup();spent.run("grantItem('Mushroom Wine')");inspect(spent,trade);spent.run("stats.items.splice(stats.items.findIndex(i=>i.name==='Mushroom Wine'),1)");choose(spent,0);dismiss(spent);
 assert.equal(picked(spent,trade),false);assert.equal(count(spent,trade.name),0,'rechecks inventory at exchange');
 assert.equal(spent.run('saveGame()&&loadGame()'),true);dismiss(spent);spent.run("grantItem('Mushroom Wine')");inspect(spent,trade);choose(spent,0);dismiss(spent);assert.equal(count(spent,trade.name),1,'replacement wine still completes exchange');
 // Each complete permutation either opens the lock or resets safely; failed
 // attempts never charge inventory/health, and all can retry successfully.
 for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,1,0],[2,0,1]]){
  const g=setup();inspect(g,puzzle);choose(g,0);
  const resources=J(g,'({gold:stats.gold,hp:stats.hp,items:stats.items})');
  for(const n of order){if(!g.run('choice.open'))break;choose(g,n);}
  dismiss(g);const correct=order.join()==='2,0,1';assert.equal(picked(g,puzzle),correct);
  if(!correct){assert.deepEqual(J(g,'({gold:stats.gold,hp:stats.hp,items:stats.items})'),resources);solve(g,puzzle);}
  assert.equal(count(g,puzzle.name),1);
 }
 // Escape after every prefix, save and reload into a fresh session. Partial
 // button presses are deliberately not persistent; the clue remains available.
 for(let prefix=0;prefix<3;prefix++){
  const g=setup();inspect(g,puzzle);choose(g,0);for(const n of [2,0,1].slice(0,prefix))choose(g,n);
  g.press('Escape');assert.equal(picked(g,puzzle),false);assert.equal(g.run('saveGame()'),true);
  const raw=g.run('localStorage.getItem("verdantVale_save")'),reloaded=setup();
  reloaded.run(`localStorage.setItem('verdantVale_save',${JSON.stringify(raw)})`);assert.equal(reloaded.run('loadGame()'),true);dismiss(reloaded);
  inspect(reloaded,puzzle);choose(reloaded,0);assert.match(reloaded.run('choice.title'),/catch 1/);for(const n of [2,0,1])choose(reloaded,n);dismiss(reloaded);assert.equal(count(reloaded,puzzle.name),1);
 }
 // Stale choices cannot collect remotely, after a newer interaction or load.
 for(const d of [trade,puzzle]){
  const g=setup();g.run("grantItem('Mushroom Wine')");inspect(g,d);if(d.puzzle){choose(g,0);choose(g,2);choose(g,0);}
  const cb=g.run(`choice.callbacks[${d.puzzle?1:0}]`);g.press('Escape');local(g,'MAINLAND_C26R1_MAP',400,208);cb();assert.equal(picked(g,d),false);
  inspect(g,d);cb();assert.equal(picked(g,d),false,'new attempt invalidates old menu');g.press('Escape');
  assert.equal(g.run('saveGame()&&loadGame()'),true);dismiss(g);cb();assert.equal(picked(g,d),false,'load invalidates old inventory receipt');
 }
 // Old saves which already collected these IDs keep their original medicine;
 // no conversion, second reward, additional persistent flag or version bump.
 const old=setup();for(const d of [trade,puzzle])old.run(`PICKUP_REGISTRY['${d.id}'].picked=true`);
 old.run("grantItem('Elixir');grantItem('Potion')");assert.equal(old.run('saveGame()&&loadGame()'),true);dismiss(old);
 for(const d of [trade,puzzle]){visit(old,d);old.press(' ');dismiss(old);assert.equal(old.run('choice.open'),false);assert.equal(count(old,d.name),0);}
 assert.equal(count(old,'Elixir'),1);assert.equal(count(old,'Potion'),1);assert.equal(old.run('SAVE_VERSION'),5);
 assert.equal(old.run('validateGameData().errors'),0);
}};
