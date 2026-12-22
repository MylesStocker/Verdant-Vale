'use strict';

// The Flashkip chases specular glints, including those in a portable mirror.
// Use the Ridgeback's ordinary stat line and the SL1 command session unchanged.
// Distraction is a local win condition. Never write HP, equipment or Strain.
const sl2Battle = (() => {
  const goal = 240, limit = 6;
  const rainbow = ['#ff5462','#ff973f','#ffe666','#7cf988','#5bf0ff','#7298ff','#cb89ff'];
  let state = null;
  function close() {
    if (state) storyBattle.discard(state.token);
    state = null;
  }
  function start() {
    if (state) return false;
    const token = storyBattle.createHolidayContext();
    try {
      const view = storyBattle.begin(token, {encounter:['enemy_ridgeback_snapper'], escape:'blocked',
        presentation:{label:'Mercury Lake — Flashkip'}});
      state = {token, view, time:0, age:0, score:0, round:1, result:null,
        previous:[], hits:[], echoTime:0, flash:0};
      return true;
    } catch (e) { storyBattle.discard(token); throw e; }
  }
  const screened = s => s.round%2 === 0;
  const totalEcho = list => list.reduce((n,h)=>n+h.reply,0);
  function getView() {
    const s = state;
    if (!s) return null;
    return copyFormationData({...s.view, phase:s.result || s.view.phase, round:s.round,
      distracted:s.score, mirror:screened(s), echo:s.previous, echoTime:s.echoTime, hits:s.hits});
  }
  function update(dt) {
    const s = state;
    if (!s || !Number.isFinite(dt) || dt<=0) return;
    s.time+=dt;
    s.age+=dt;
    if(s.echoTime>0){
      const remaining=s.echoTime;
      s.echoTime=Math.max(0,remaining-dt);
      if(s.echoTime>0)return;
      // Let the first live action play in full after the last echo.
      record(s);
      dt-=remaining;
    }
    s.flash=Math.max(0,s.flash-dt);
  }
  // Enter each historical event exactly once. Echoes never enter this path.
  function record(s) {
    const e = s.view.playbackFrame?.currentEvent;
    if (!e || !['attack','resonance_damage','resonance_damage_all','item','run'].includes(e.type)) return;
    const who = s.view.party.findIndex(m=>m.instanceId===e.actorId);
    const kind = e.techniqueId || e.type;
    s.flash = kind==='eclipse' ? 1.35 : e.techniqueId ? .6 : .26;
    if (who<0) return;
    const hit = {who,kind, name:e.techniqueName || e.itemId || (kind==='run'?'Run':'Attack'),
      amount:e.hits?.[0]?.appliedDamage ?? e.appliedDamage ?? 0};
    // One ordinary engine target absorbs the strike, represented on even
    // rounds by its image. Only the local light score splits at the glass.
    hit.now=screened(s)?Math.ceil(hit.amount/2):hit.amount;
    hit.reply=screened(s)?hit.amount-hit.now:hit.amount;
    s.hits.push(hit);
    s.score+=hit.now;
  }
  function act(s,...args) {
    const action = args[0];
    const next = storyBattle.act(s.token,...args);
    if (!next) return;
    s.view = next;
    s.age = 0;
    if (action==='commitRound' && s.previous.length) {
      s.echoTime = .65*s.previous.length;
      s.score+=totalEcho(s.previous);
      return;
    }
    if (action==='advancePlayback' || action==='commitRound') record(s);
    if (action!=='acknowledgePlayback') return;
    const terminal = next.terminalOutcome;
    if (terminal) storyBattle.complete(s.token);
    if (terminal==='defeat') s.result='defeat';
    else if (terminal==='victory' || s.score>=goal) s.result='victory';
    else if (s.round>=limit) s.result='defeat';
    else { s.previous=s.hits; s.hits=[]; s.round++; }
  }
  function key(k) {
    const s = state;
    if (!s || s.flash>0 || s.echoTime>0) return;
    const v = s.view, ok = k===' ' || k==='Enter';
    if (s.result) {
      if (!ok) return;
      if (s.result==='victory') sl2.finishBattle();
      else {close();start();}
      return;
    }
    if (['Backspace','b','B','Escape'].includes(k)) {
      if (['technique','item','targeting','ready'].includes(v.phase) ||
          v.phase==='awaiting_action' && v.allyActions.length) act(s,'backtrack');
      return;
    }
    if (ok) {
      const method = {awaiting_action:'confirmCommand',technique:'confirmTechnique',item:'confirmItem',
        targeting:'confirmTarget',ready:'commitRound',playback:'advancePlayback',
        playback_complete:'acknowledgePlayback'}[v.phase];
      if (method) act(s,method);
      return;
    }
    const method = {awaiting_action:'moveCommand',technique:'moveTechnique',item:'moveItem',targeting:'moveTarget'}[v.phase];
    if (!method) return;
    if (['ArrowLeft','ArrowUp','a','w'].includes(k)) act(s,method,'previous');
    if (['ArrowRight','ArrowDown','d','s'].includes(k)) act(s,method,'next');
  }

  function oval(c,x,y,w,h,col) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fillStyle=col; c.fill();
  }
  function shape(c,col,...points) {
    c.beginPath();
    for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath(); c.fillStyle=col; c.fill();
  }
  function bird(c,t,dash) {
    const gold='#ffc552', dark='#232045', teal='#148d9a', mint='#7bffe3';
    c.save();
    c.translate(0,Math.sin(t*5)*3);
    for (let i=0;i<3;i++) {
      c.save(); c.translate(18,0); c.rotate(-.44+i*.24+.08*Math.cos(t*5+i));
      shape(c,dark,0,-7,55,-5,69,4,45,9,0,7);
      shape(c,i===1?gold:teal,2,-4,55,-2,62,3,41,6,0,5);
      c.restore();
    }
    for(const x of [-12,7]) shape(c,gold,x,16,x+5,16,x+1,29,x-9,29,x-1,25);
    oval(c,0,0,34,28,dark); oval(c,-1,0,30,25,teal); oval(c,-9,5,19,19,'#ffedba');
    c.save(); c.translate(5,-6); c.rotate(-.52+.36*Math.sin(9*t)-dash);
    shape(c,dark,-5,-8,47,-14,31,10,5,14,-6,4);
    shape(c,'#35d5bf',-3,-6,40,-11,28,7,6,10,-4,3);
    shape(c,mint,-2,-6,37,-10,9,-1);
    shape(c,teal,11,7,32,-6,22,6);
    c.restore();
    c.translate(-20,-20+Math.sin(t*3)*3); c.rotate(.16*Math.sin(t*4));
    for(let i=0;i<3;i++) shape(c,i===1?gold:mint,-8+i*6,-14,3+i*9,-38+i*4,5+i*6,-15);
    oval(c,0,0,25,22,dark); oval(c,0,-1,22,18,teal);
    shape(c,dark,-19,-4,-40,9,-19,13); shape(c,gold,-20,0,-36,8,-19,9);
    oval(c,-8,0,13,14,'#fff9dd'); oval(c,-11,1,9,10,dark);
    oval(c,-14,-2,4,4,'#fff'); oval(c,-9,6,2,2,mint);
    shape(c,gold,5,6,19,1,12,9);
    c.restore();
  }
  function burst(c,kind,p) {
    c.save(); c.translate(367,169);
    const eclipse=kind==='eclipse', radius=Math.sin(Math.PI*p)*(eclipse?82:39);
    if (eclipse) {
      c.fillStyle='rgba(20,7,53,'+(.69*Math.sin(Math.PI*p))+')'; c.fillRect(-367,-169,512,297);
      for(let i=0;i<42;i++) {
        c.rotate(Math.PI/21);
        shape(c,rainbow[i%7],0,0,radius,-4,radius*(1.1+.57*Math.sin(i*41+p*7)),0,radius,3);
      }
    }
    for (let i=0;i<7;i++) {
      c.strokeStyle=kind==='null'?'#c8b4ff':rainbow[i]; c.lineWidth=3;
      c.beginPath(); c.arc(0,0,radius*(.82+.045*i),p*5+i*.91,p*5+i*.91+1.72); c.stroke();
    }
    if (eclipse || kind==='null') {
      oval(c,0,0,radius*.8,radius*.8,'#fff8c9'); oval(c,radius*(p-.5),0,radius*.76,radius*.76,'#120b2b');
    }
    c.restore();
  }
  function draw(c) {
    const s=state;
    if (!s) return;
    const v=s.view, e=v.playbackFrame?.currentEvent, hidden=screened(s);
    const echo=s.echoTime>0 ? s.previous[s.previous.length-Math.ceil(s.echoTime/.65)] : null;
    const progress=echo ? 1-(s.echoTime-.65*(Math.ceil(s.echoTime/.65)-1))/.65 :
      1-s.flash/(e?.techniqueId==='eclipse'?1.35:e?.techniqueId ? .6:.26);
    const who=echo?.who ?? v.party.findIndex(m=>m.instanceId===e?.actorId);
    const kind=echo?.kind || e?.techniqueId || e?.type;
    const pulse=(echo || s.flash>0)?Math.sin(Math.PI*progress):0;
    const text=(str,x,y,color='#e0efeb',size=13,width=468)=>{
      c.fillStyle=color;c.font='bold '+size+'px "Courier New", monospace';c.fillText(str,x,y,width);
    };
    c.save();
    c.textAlign='left';c.textBaseline='alphabetic';
    sl2Gallery.draw(c,s.time,'battle');
    c.save();c.beginPath();c.rect(0,0,512,297);c.clip();
    sl2Gallery.platform(c,0,264,228,false,s.time);
    sl2Gallery.platform(c,275,230,237,false,s.time);
    // A hinged silver screen, independent of the lake.
    const mx=hidden?367:478;
    c.save();c.translate(mx,161);
    if (!hidden) c.scale(.23,1);
    c.fillStyle='#382339';c.fillRect(-77,-67,154,136);
    c.fillStyle='#ebb15f';c.fillRect(-73,-63,146,125);
    const gleam=c.createLinearGradient(-68,-57,68,60);
    for(const [n,color] of [[0,'#56789e'],[.4,'#e1fcf8'],[.5,'#fff'],[1,'#75a6be']])gleam.addColorStop(n,color);
    c.fillStyle=gleam;c.fillRect(-68,-58,136,115);
    if (hidden) {
      c.beginPath();c.rect(-68,-58,136,115);c.clip();c.globalAlpha=.73;c.translate(0,8);c.scale(-.82,.82);bird(c,s.time,0);
      shape(c,'#d9ffff8a',-52,-61,-35,-61,58,55,41,55);
    }
    c.restore();
    if (!hidden) {
      const leap=who<0?pulse:0;
      c.save();c.translate(362-120*leap,199-24*leap-(s.result==='victory'?Math.min(83,s.age*90):0));
      bird(c,s.time,leap);c.restore();
    }
    v.party.forEach((member,i)=>{
      const cast=(who===i || kind==='eclipse')&&pulse>0;
      const x=72+86*i+(cast?pulse*20:0);
      oval(c,x,264,24,4,'#17113088');
      c.save();c.translate(x,264);c.scale(1.48,1.48);
      if (!member.hp || echo && cast) c.globalAlpha=.55;
      sl2Actors.draw(c,{id:member.characterId,x:0,y:0,face:1,
        pose:!member.hp?'land':cast?kind==='eclipse'?'finish':'wave':'idle',age:s.age},s.time);
      c.restore();
      if (v.selectedTargetInstanceId===member.instanceId) drawPartyCombatTargetCursor(x,138);
    });
    if (v.phase==='targeting'&&v.targetSide==='enemy')drawPartyCombatTargetCursor(367,88);
    if (pulse>0 && (who>=0 || kind==='eclipse')) {
      if (kind==='attack') {
        const x=94+86*who+(367-94-86*who)*progress;
        shape(c,echo?'#9bffff':'#ffd56d',x-45,180,x+21,158,x-25,182);
        oval(c,x,166,6,6,'white');
      } else if (['eclipse','rainbow','null'].includes(kind)) burst(c,kind,progress);
    }
    c.restore();
    c.fillStyle='#08121eee'; c.fillRect(0,0,512,64);
    text('FLASHKIP   '+s.round+' / '+limit,14,20,'#ffe4a5',14);
    text('DISTRACTION   '+Math.min(s.score,goal)+' / '+goal,300,20,'#95f8ef',13);
    c.fillStyle='#375367';c.fillRect(300,26,194,5);
    c.fillStyle='#66f1e1';c.fillRect(300,26,194*Math.min(s.score/goal,1),5);
    text(hidden?'Mirror! Full echoes. New hits split now and next round.':
      'Open! Hits count in full and echo in the mirror next round.',14,51);
    c.fillStyle='#08121e'; c.fillRect(0,282,512,198);
    c.strokeStyle='#74bdca';c.strokeRect(8,292,496,179);
    const names=s.previous.map(h=>h.name+' +'+h.reply).join('   ');
    text(s.round===1?'The Flashkip is trying to catch your glint.':
      (s.echoTime || v.phase==='playback' || v.phase==='playback_complete' || s.result?'Echo   ':'Echo ready   ')+names,22,312,'#edc880',12);
    const rename=hidden?'the image':'Flashkip';
    let msg=formatPartyBattleEvent({...v,enemies:v.enemies.map(m=>({...m,name:rename}))});
    if (s.result==='victory') msg='It catches the glint. It is immensely pleased.';
    else if (s.result==='defeat') msg='It takes the mirror home. Try again?';
    else if (echo) msg=echo.name+' echo   +'+echo.reply+' distraction';
    else if (hidden && who>=0 && s.hits.at(-1)?.amount && ['attack','resonance_damage','resonance_damage_all'].includes(e?.type)){
      const hit=s.hits.at(-1);
      msg=v.party[who].name+' • '+hit.name+' on glass   +'+hit.now+' now   +'+hit.reply+' next round';
    }
    else if (v.phase==='ready') msg='Confirm both actions?';
    else if (v.phase==='targeting' && v.targetSide==='enemy') msg='Confirm '+rename+' as target?';
    text(msg,22,335,'#eef5ff',13);
    v.party.forEach((m,i)=>drawPartyCombatStatusRow(m,i,v.effects[i],m.instanceId===v.nextActorId,
      v.resonance.find(r=>r.actorId===m.instanceId)));
    if (s.result) text(s.result==='victory'?'ENTER   Continue':'ENTER   Retry now',22,436,'#ffd669',15);
    else if (v.phase==='item') drawPartyCombatItems(v);
    else if (v.phase==='technique') drawPartyCombatTechniques(v);
    else if (['awaiting_action','targeting'].includes(v.phase)) drawPartyCombatCommands(v);
    else text('ENTER   Continue',22,434,'#a1cbd6');
    text('Arrows  Select     Space  Confirm     B  Back',22,465,'#87aebf',11);
    c.restore();
  }
  return Object.freeze({start,update,key,draw,getView,close});
})();
