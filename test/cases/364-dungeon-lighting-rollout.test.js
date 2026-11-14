'use strict';
const assert=require('assert/strict');
const {J,fresh,dismiss}=require('./301-mornay-manifest.test');
const darkRuins=['DUNGEON_MAP','DUNGEON2_MAP','DUNGEON3_MAP',...['TL','TR','ML','MC','MR','BL','BC','BR'].map(s=>'DUNGEON3_'+s+'_MAP'),...['4','5','6','7','8'].map(n=>'DUNGEON'+n+'_MAP')];
const gallery=[];for(let r=0;r<5;r++)for(let c=0;c<5;c++)if(r!==4||c!==0)gallery.push('SUNKEN_GALLERY_R'+r+'C'+c);
const caves=['FEN_CAVE_DESCENT_MAP','FEN_CAVE_POOL_MAP','FEN_CAVE_ROOTS_MAP'];
const horrors=['DUNGEON8_WEST_MAP','DUNGEON8_EAST_MAP','DUNGEON8_WEST_LOWER_MAP','DUNGEON8_EAST_LOWER_MAP','DUNGEON8_WEST_LOWER2_MAP','DUNGEON8_EAST_LOWER2_MAP','DUNGEON8_EAST_SECRET_MAP'];
const fuel=g=>g.run('carriedLight.serialize().remainingFuel');
const walk=(g,key,n)=>{g.hold(key);g.frames(n);g.release(key);};
function until(g,key,map){g.hold(key);try{for(let i=0;g.run('mapIdForRef(activeMap)')!==map;i++){assert.ok(i<150,'reachable '+map);g.frames();}}finally{g.release(key);}}
const world=g=>g.run('JSON.stringify({stats,party:persistentParty.serialize(),MainQuest,light:carriedLight.serialize(),flag:south_ruins_unexplained_light_seen})');
module.exports={name:'Dungeon lighting rollout: exact opt-ins, horror arrival once, saved receipt, modal isolation and boundary fuel',run(){
 const g=fresh();assert.deepEqual(J(g,'Object.keys(MAP_CATALOG).filter(id=>carriedLight.profile(id)).sort()'),[...darkRuins,...gallery,...caves,...Array.from({length:20},(_,i)=>'LANTERN_CAVE_'+String(i+1).padStart(2,'0')+'_MAP')].sort());
 const unnatural=[...horrors,...J(g,'SOUTH_DEPTH_MAPS.map(m=>m.id)')];assert.equal(unnatural.length,43);
 assert.deepEqual(J(g,'Object.keys(MAP_CATALOG).filter(id=>MAP_CATALOG[id].lightingArrivalNotice).sort()'),unnatural.sort());
 for(const id of ['DUNGEON_ENTRANCE_MAP','SUNKEN_GALLERY_MAP','BASIN_CHAMBER_MAP','DREAM_MAP',...unnatural])assert.equal(g.run(`carriedLight.profile('${id}')`),null,id+' stays lit');
 for(const legacy of [false,true])for(const side of ['west','east']){
  const h=fresh();h.run(`forceLegacyRegionalView=${legacy};grantItem('Torch');carriedLight.use('Torch');debugWarpToDestination('dungeon:f8',${side==='west'?1:14},7);combat.cooldown=999999;`);
  const target=side==='west'?'DUNGEON8_WEST_MAP':'DUNGEON8_EAST_MAP';until(h,side==='west'?'ArrowLeft':'ArrowRight',target);
  assert.equal(h.run('south_ruins_unexplained_light_seen'),false,'placement has no narrative side effects');
  const entry=fuel(h);assert.ok(entry<250&&entry>249,'only actual dark departure walking is spent');h.frames();
  assert.equal(h.run('dialogue.open&&south_ruins_unexplained_light_seen'),true);assert.match(J(h,'dialogue.pages').flat().join(' '),/inexplicably lit/);
  const before=world(h),x=h.run('player.x');walk(h,'ArrowDown',20);assert.equal(h.run('player.x'),x);assert.equal(world(h),before,'message changes no resources or quest progress');dismiss(h);
  walk(h,'ArrowDown',3);assert.equal(fuel(h),entry,'horror walking conserves');
  assert.equal(h.run('saveGame()&&loadGame()'),true);dismiss(h);h.frames();assert.equal(h.run('dialogue.open'),false,'saved receipt prevents replay');
  h.run(`debugWarpToDestination('dungeon:f8_${side==='west'?'east':'west'}')`);h.frames();assert.equal(h.run('dialogue.open'),false,'one receipt spans both branches');
 }
 // Render, debug placement and temporary contexts must not mark the observation.
 g.run("debugWarpToDestination('dungeon:f8_west');grantItem('Torch');carriedLight.use('Torch');");const before=world(g);g.renderFrame();assert.equal(world(g),before);
 g.run('menu.open=true');g.frames();assert.equal(g.run('south_ruins_unexplained_light_seen'),false);g.run('menu.open=false');
 g.run("var lightToken=storyBattle.createContext({id:'lighting_notice_isolation',party:SERA_LIORA_OPENING_PROFILES.map(m=>({...m,statuses:[...m.statuses],equipment:{...m.equipment}})),inventory:[...SERA_LIORA_OPENING_INVENTORY]});");g.frames();assert.equal(g.run('carriedLight.noticeArrival()'),false);assert.equal(world(g),before);g.run('storyBattle.discard(lightToken)');
 g.frames();assert.equal(g.run('south_ruins_unexplained_light_seen'),true);dismiss(g);assert.equal(g.run('saveGame()'),true);
 const saved=g.run("localStorage.getItem('verdantVale_save')"),live=world(g);
 for(const bad of [0,1,'true',null]){g.run(`var s=JSON.parse(${JSON.stringify(saved)});s.south_ruins_unexplained_light_seen=${JSON.stringify(bad)};localStorage.setItem('verdantVale_save',JSON.stringify(s))`);assert.equal(g.run('loadGame()'),false);assert.equal(world(g),live);}
 g.run(`var s=JSON.parse(${JSON.stringify(saved)});delete s.south_ruins_unexplained_light_seen;localStorage.setItem('verdantVale_save',JSON.stringify(s))`);assert.equal(g.run('loadGame()'),true);dismiss(g);assert.equal(g.run('south_ruins_unexplained_light_seen'),false);g.frames();assert.equal(g.run('dialogue.open'),true);dismiss(g);
 assert.equal(g.run("storyCheckpointLab.apply('mq5_mornay_report_ready')"),true);assert.equal(g.run('south_ruins_unexplained_light_seen'),false);
 // Gallery entrance is the R4C0 room. Cross its eastern threshold and return
 // with actual keys; no new save permission is granted anywhere in the Gallery.
 for(const legacy of [false,true]){
  const h=fresh();h.run(`forceLegacyRegionalView=${legacy};grantItem('Torch');carriedLight.use('Torch');debugWarpToDestination('special:sunken_gallery',14,4);combat.cooldown=999999`);
  until(h,'ArrowRight','SUNKEN_GALLERY_R4C1');assert.equal(fuel(h),250,'lit entrance conserves');h.run('combat.cooldown=999999');walk(h,'ArrowRight',4);assert.ok(fuel(h)<250);assert.equal(h.run('canSaveHere()'),false);until(h,'ArrowLeft','SUNKEN_GALLERY_MAP');const remaining=fuel(h);h.frames(10);assert.equal(fuel(h),remaining,'no landing charge');
 }
 for(const id of caves){
  const h=fresh();h.run(`grantItem('Torch');carriedLight.use('Torch');debugWarpToDestination('fen-cave:${id}');`);const start=J(h,'[player.x,player.y]');
  // Select one actually walkable axis from the live collision map.
  const direction=[['ArrowRight',2,0],['ArrowLeft',-2,0],['ArrowDown',0,2],['ArrowUp',0,-2]].find(([,dx,dy])=>h.run(`canWalk(player.x+${dx},player.y+${dy})`));assert.ok(direction);walk(h,direction[0],1);assert.equal(fuel(h),249.9375);assert.equal(h.run('saveGame()&&loadGame()'),true);dismiss(h);assert.equal(fuel(h),249.9375,id+' fuel survives save');assert.notDeepEqual(J(h,'[player.x,player.y]'),start);
 }
 assert.equal(g.run('SAVE_VERSION'),5);assert.equal(g.run('validateGameData().errors'),0);
}};
