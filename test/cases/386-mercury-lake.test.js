'use strict';
const assert=require('node:assert/strict');
const {fresh,J}=require('./301-mornay-manifest.test');

function fixture() {
  const g=fresh();
  g.run('Math=Object.create(Math);Math.random=()=>.5');
  const view=()=>J(g,'sl2.getView()');
  const confirm=()=>g.press('Enter');
  function pages(){
    for(let i=0;view()?.dialogue;i++) {
      assert.ok(i<32);
      const before=view();
      g.renderFrame();g.frames(5);
      assert.deepEqual(view(),before,'dialogue suspends the course');
      confirm();
    }
  }
  function move(x) {
    const v=view(), dx=x-v.actors[v.active].x;
    const dir=dx>0?'ArrowRight':'ArrowLeft';
    g.hold(dir);g.frames(Math.round(Math.abs(dx)*60/104));g.release(dir);g.frames(2);
  }
  function jump(){g.press('ArrowUp');g.frames(52);}
  const swap=()=>g.press('x');
  const world=()=>g.run(`JSON.stringify({stats,party:persistentParty.serialize(),player,day,tick,
    flags:QUEST_FLAG_BINDINGS.map(b=>b.get()),statusEffects,location:snapshotLocationState(),
    save:localStorage.getItem('verdantVale_save'),trip:sl2.saveData()})`);
  return {g,view,confirm,pages,move,jump,swap,world};
}

function choice() {
  const g=fresh();
  assert.throws(()=>g.run('sl2Choice([])'));
  assert.throws(()=>g.run('sl2Choice([{id:1,playable:true},{id:1,playable:true}])'));
  g.run(`var selector=sl2Choice(['A','B','C','D'].map(id=>({id,label:id,playable:id!=='B'})))`);
  assert.deepEqual(J(g,'selector.view().labels'),['A','C','D']);
  g.run('selector.key("ArrowUp");selector.key(" ");selector.key("ArrowDown")');
  assert.equal(g.run('selector.view().index'),2);
  g.run('selector.key("Escape");selector.key("ArrowLeft");selector.key("Enter")');
  assert.equal(g.run('selector.key(" ").id'),'C');
  assert.equal(g.run('selector.key("Enter")'),null);
}

function rushLookout() {
  const {g,view,confirm}=fixture();
  assert.ok(g.run('storyCheckpointLab.apply("sl2_holiday")'));
  confirm();confirm();
  // First possible input, before the scene has drawn or simulated a frame.
  g.hold('ArrowRight');g.press('ArrowUp');
  const greeting=[];
  for(let f=1;f<=390;f++){
    g.frames();
    const v=view(),a=v.actors[0],reflection=v.reflections[0];
    assert.equal(v.dialogue,null);
    if(f<=84){
      assert.equal(a.pose,'wave');assert.equal(a.x,64);
      greeting.push([a.x,a.y,a.face,a.pose,a.age]);
    }else if(f<=101)assert.equal(a.pose,'turn');
    if(f===102)assert.ok(a.x>64 && a.pose==='jump','held move and buffered jump on handoff');
    if(f===250)g.press('ArrowUp');
    if(f===287)g.release('ArrowRight');
    if(f<241)assert.equal(reflection.pose,'idle');
    if(f>=241 && f<=324){
      assert.deepEqual([reflection.x,reflection.y,reflection.face,reflection.pose,reflection.age],greeting[f-241]);
      if(f===300){
        assert.equal(a.y,201,'rushed to the lookout while the wave is still on screen');
        g.renderFrame();
      }
    }
    if(f===325)assert.equal(reflection.pose,'turn');
  }
  g.frames();assert.ok(view().dialogue);
}

function replay() {
  const {g,view,confirm,pages,move,jump,swap,world}=fixture();
  g.run("localStorage.setItem('verdantVale_save','untouched')");
  const before=world();
  g.press('`');
  for(let i=0;i<13;i++)g.press('ArrowDown');
  confirm();g.press('ArrowUp');
  const list=J(g,'storyCheckpointLab.getView()');
  assert.equal(list.checkpoints[list.cursor].id,'sl2_holiday');
  confirm();confirm();
  assert.deepEqual(view().choice.labels,['Mercury Lake']);
  assert.equal(g.run('saveGame()||loadGame()||sl2.beginStory()'),false);
  g.hold('Enter');g.keydown('Enter',{repeat:true});g.release('Enter');
  assert.ok(view().choice.confirming);g.renderFrame();
  g.press('Escape');assert.equal(view().choice.confirming,false);
  confirm();confirm();
  g.frames(90);g.hold('ArrowLeft');g.frames(3);
  g.press('Escape');
  const paused=view();g.frames(240);g.renderFrame();
  assert.ok(paused.paused);assert.deepEqual(view(),paused);
  confirm();g.frames(1);g.release('ArrowLeft');
  assert.equal(view().actors[0].x,paused.actors[0].x);
  move(387);jump();g.frames(160);assert.ok(view().dialogue);pages();
  assert.equal(view().phase,'duet');
  g.frames(760);pages();
  const stage=(name)=>{
    assert.equal(view().phase,name);
    g.renderFrame();
  };
  const go=i=>{if(view().active!==i)swap();assert.equal(view().active,i);};
  function cross(next){
    const old=view();
    assert.ok(old.latched,old.phase+' secured');
    g.hold('ArrowRight');
    for(let i=0;i<700 && !g.run('!!sl2.getView().dialogue');i++)g.frames();
    g.release('ArrowRight');
    assert.ok(view().dialogue,old.phase+' leads into '+next);
    if(next!=='battle'){
      assert.ok(view().frame>old.frame,'history runs across stations');
      assert.ok(view().camera>=old.camera,'continuous scrolling');
    }
    pages();stage(next);
  }
  stage('bridge');
  for(let n=1;n<=4;n++){g.press('h');assert.equal(view().hint,n%4);g.renderFrame();}
  move(330);g.press('ArrowUp');move(473);g.frames(70);
  assert.ok(view().misses && view().actors[0].ground,'a running jump cannot skip the optics');
  g.press('r');assert.equal(view().frame,0);assert.equal(view().misses,0);
  move(170);jump();assert.equal(view().bridge,0);
  move(302);g.frames(185);
  assert.ok(view().bridge);assert.ok(view().reflections[0].x<230,'the blue image stays in world coordinates');
  cross('relay');
  go(0);move(760);jump();assert.ok(view().bridge);
  go(1);move(1143);assert.ok(view().camera>850);
  go(0);move(840);assert.equal(view().bridge,0);
  go(1);move(1190);jump();assert.ok(!view().latched);
  go(0);move(760);jump();assert.ok(view().latched);
  go(1);cross('crossing');
  go(1);move(1310);jump();go(0);
  move(1420);jump();g.frames(241);assert.deepEqual(view().memory,[false,false]);
  move(1540);g.frames(248);assert.ok(!view().bridge && view().memory[0]);
  move(1420);jump();g.frames(241);cross('shutter');
  go(0);move(1940);jump();go(1);move(2190);jump();
  go(0);move(2140);assert.ok(view().actors[0].x<2100,'left face of shutter');
  go(1);move(2000);assert.ok(view().actors[1].x>2100,'right face of shutter');
  g.press('r');stage('shutter');assert.equal(view().frame,0);
  assert.ok(view().actors.every(a=>a.x<2100));
  move(1940);jump();go(1);move(2190);jump();g.frames(242);
  go(0);move(2280);jump();assert.ok(!view().latched);
  go(1);move(2020);assert.ok(view().latched);
  cross('prism');
  move(2790);go(1);move(2910);jump();g.frames(244);
  assert.deepEqual(view().memory,[true,false]);
  go(0);jump();g.frames(242);
  assert.ok(!view().latched,'moving the fork cannot reuse a stationary image');
  go(1);jump();g.frames(244);cross('battle');
  g.run('sl2.finishBattle()');assert.equal(view().phase,'battle');
  for(let n=0;view().phase==='battle';n++) {
    assert.ok(n<100);g.run('update(0,1.6)');g.renderFrame();confirm();
  }
  pages();stage('quartet');
  go(0);move(3410);go(1);move(3530);jump();g.frames(241);
  assert.deepEqual(view().memory,[false,false],'wrong order does not unlock the arch');
  move(3650);g.frames(241);assert.deepEqual(view().memory,[false,false],'bell 1 needs L on the other step');
  move(3530);jump();move(3650);
  move(3530);jump();g.frames(150);assert.deepEqual(view().memory,[true,false],'return from a late arrival');
  g.frames(140);assert.ok(!view().latched,'wrong rail does not count');
  g.press('r');assert.deepEqual(view().memory,[false,false]);
  move(3410);go(1);move(3650);move(3530);jump();go(0);
  for(let i=0;!view().memory[0];i++){assert.ok(i<245);g.frames();}
  jump();g.frames(160);assert.ok(view().gateOpen);
  cross('tableau');
  go(0);move(3820);go(1);move(4180);g.frames(245);
  assert.deepEqual(view().lights,[true,true,false,false]);
  move(4060);jump();go(0);move(3940);jump();
  assert.deepEqual(view().lights,[true,true,true,true]);
  assert.deepEqual(view().actors.map(a=>a.pose),['finish','finish']);
  g.renderFrame();g.frames(180);assert.equal(view().phase,'prize');
  pages();g.frames(241);g.renderFrame();assert.equal(view().phase,'farewell');
  g.frames(320);
  assert.equal(g.run('sl2.isActive()||storyBattle.hasContext()'),false);
  assert.deepEqual(J(g,'storyCheckpointLab.getView()'),list);
  assert.equal(world(),before);
  confirm();confirm();confirm();confirm();
  assert.equal(view().phase,'intro');g.press('Escape');g.press('q');
  assert.equal(world(),before);
}

function alternatives(){
  function at(stage){
    const f=fixture();
    assert.ok(f.g.run("sl2.restore({route:'mercury',stage:'"+stage+"'})"));
    f.confirm();f.pages();
    return f;
  }
  {
    const {g,view,move,jump,swap}=at('relay');
    move(760);jump();swap();move(1020);swap();move(830);
    g.frames(80);
    assert.equal(view().misses,1,'a parked partner also falls when the span retracts');
    assert.ok(view().actors[1].ground && view().actors[1].x<930);
    move(760);jump();swap();move(1190);jump();assert.ok(view().latched);
  }
  {
    const {g,view,move,jump,swap}=at('prism');
    move(2790);jump();swap();move(2910);jump();g.frames(245);
    assert.deepEqual(view().memory,[false,true],'the upper lens also works first');
    swap();move(2720);g.frames(45);move(2790);swap();jump();g.frames(245);
    assert.ok(view().latched);
    g.press('r');move(0);g.frames(40);
    assert.equal(view().camera,0);assert.equal(view().actors[0].x,15);
    swap();g.frames(80);assert.ok(view().camera>2200,'find a distant partner');
    g.press('r');assert.deepEqual(view().memory,[false,false]);
    assert.ok(view().actors.every(a=>a.x>2500),'local retry restores both partners');
  }
  {
    const {g,view,move,jump,swap}=at('tableau');
    move(3820);swap();move(4400);g.frames(50);
    assert.equal(view().camera,4260-512);assert.equal(view().actors[1].x,4245);
    move(4180);g.frames(250);move(4060);jump();g.frames(245);swap();move(3940);jump();
    assert.equal(view().lights[1],false,'a late pair of feet misses the quartet');
    g.press('r');g.frames(241);
    assert.ok(view().lights.every(x=>!x),'stale recordings cannot solve the retry');
  }
}

function timing(){
  const g=fresh();
  assert.ok(g.run(`(()=>{
    const c=sl2Course.make('farewell');
    let frames=0;
    while(!c.done){
      sl2Course.tick(c,0);
      if(c.actors.every(a=>a.x>545) && c.echo.actors.every(a=>a.pose==='wave'))frames++;
    }
    return frames>=80 && c.echo.actors.every(a=>a.x>545);
  })()`));
  assert.ok(g.run(`(()=>{
    const c=sl2Course.make('intro'), history=[];
    for(let i=0;i<480;i++){
      if(i===117)sl2Course.action(c,'ArrowUp');
      sl2Course.tick(c,i<110?0:i<186?1:-1);
      if(i>=240 && JSON.stringify(c.echo)!==history[i-240])return false;
      history.push(JSON.stringify(c.history[c.frame%240]));
    }
    return true;
  })()`));
  function sample(hz){
    const {g,confirm,view}=fixture();
    assert.ok(g.run('sl2.beginStory()'));confirm();confirm();
    g.hold('ArrowRight');
    g.run('for(let i=0;i<'+hz*2+';i++)update(0,1/'+hz+')');
    return view();
  }
  assert.deepEqual(sample(30),sample(144));
}

function persistence() {
  const {g,confirm}=fixture();
  assert.ok(g.run('sl2.beginStory()'));confirm();confirm();
  assert.equal(g.run('saveGame()'),false);
  g.press('Escape');g.press('s');g.press('Escape');
  assert.equal(g.run("localStorage.getItem('verdantVale_save')"),null);
  g.press('s');confirm();confirm();
  const data=J(g,"JSON.parse(localStorage.getItem('verdantVale_save'))");
  assert.deepEqual(data.sl2Trip,{route:'mercury',stage:'intro'});
  const load=trip=>{
    const f=fixture();
    f.g.run('localStorage.setItem("verdantVale_save",'+JSON.stringify(JSON.stringify({...data,sl2Trip:trip}))+');menu.open=true');
    f.ok=f.g.run('loadGame()');
    return f;
  };
  const old=load(undefined);
  assert.ok(old.ok && old.g.run('!sl2.isActive() && !sl2.completed()'));
  for(const stage of ['intro','bridge','crossing','shutter','prism','battle','quartet','tableau']){
    const trip={route:'mercury',stage,ticks:1240};
    const f=load(trip);
    assert.ok(f.ok && f.view().paused && f.view().phase===stage,stage);
    assert.deepEqual(J(f.g,'sl2.saveData()'),trip);
    f.confirm();f.pages();f.g.frames(3);f.g.renderFrame();
    if(stage==='battle')assert.ok(f.g.run('!!sl2Battle.getView()'));
    else assert.equal(f.view().frame,3);
  }
  for(const trip of [{route:'other',stage:'intro'},{route:'mercury',stage:'unknown'},
    {...data.sl2Trip,ticks:-1},{...data.sl2Trip,preview:true},null]){
    const bad=load(trip);
    assert.ok(!bad.ok && !bad.g.run('sl2.isActive()'));
  }
  const next=load({...data.sl2Trip,stage:'relay',ticks:1800});
  assert.ok(next.ok && next.view().paused && !next.g.run('menu.open'));
  next.confirm();next.pages();next.g.frames(60);next.g.press('r');
  assert.equal(next.g.run('sl2.saveData().ticks'),1860);
  const end=load({...data.sl2Trip,stage:'prize',ticks:5400});
  assert.ok(end.ok);end.confirm();end.confirm();
  assert.match(end.view().dialogue[1],/1 minute, 30 seconds/);
  end.pages();end.g.frames(561);
  assert.ok(end.g.run('sl2.completed() && !sl2.isActive() && !sl2.beginStory() && saveGame()'));
  const done=load(J(end.g,"JSON.parse(localStorage.getItem('verdantVale_save')).sl2Trip"));
  assert.ok(done.ok && done.g.run('sl2.completed() && !sl2.beginStory()'));
  done.g.press('Escape'); // Ordinary completed saves leave the load menu up.
  assert.ok(done.g.run('storyCheckpointLab.apply("sl2_holiday")'));
  done.g.press('Escape');done.g.press('q');
  assert.ok(done.g.run('sl2.completed() && !sl2.isActive()'));
}

module.exports={name:'Mercury Lake from the Lab, recorded poses, fixed steps, ownership and saved route',
  run(){choice();rushLookout();replay();alternatives();timing();persistence();}};
