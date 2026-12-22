'use strict';

// All coordinates are feet in world pixels. The camera only affects drawing. Nothing in this
// simulation is an overworld player, collision tile, or combatant.
const sl2Course = (() => {
  const delay = 240; // four seconds of fixed 60 Hz simulation
  const waveEnd=84, turnEnd=101;
  const opening=s=>s.room==='intro' && s.frame<turnEnd;
  const floor = [0,238,512];
  // World pixels throughout, including the four-second recording.
  const width=4260;
  const route={
    bridge:{start:80,end:600,gap:[340,510],pads:[[0,170,198,true]]},
    relay:{start:600,end:1230,gap:[930,1100],pads:[[0,760,196,false],[1,1190,200,false]]},
    crossing:{start:1230,end:1850,gap:[1585,1755],pads:[
      [1,1310,198,false],[0,1540,238,true,'1'],[0,1420,196,true,'2']]},
    shutter:{start:1850,end:2610,gap:[2350,2520],gate:2100,pads:[
      [0,1940,198,false],[1,2190,198,true],[0,2280,198,false],[1,2020,238,false]]},
    prism:{start:2610,end:3270,gap:[3010,3180],pads:[
      [0,2790,238,false],[0,2790,196,false],[1,2910,198,true]]},
    quartet:{start:3270,end:3790,gate:3730,pads:[
      [0,3410,238,false],[0,3410,196,false],[1,3650,238,true,'1'],[1,3530,196,true,'2']]},
    tableau:{start:3790,end:width,pads:[
      [0,3820,238,true],[1,4180,238,true],[0,3940,200,false],[1,4060,200,false]]},
  };
  const rooms=Object.keys(route);
  const gaps=rooms.filter(k=>route[k].gap).map(k=>route[k].gap);
  const ledges=rooms.flatMap(k=>route[k].pads.filter(p=>p[2]<238).map(([,x,y])=>[x-36,y,72]));
  const base=gaps.map(([edge],i)=>{const left=i?gaps[i-1][1]:0;return [left,238,edge-left];});
  const lastBank=gaps.at(-1)[1];
  base.push([lastBank,238,width-lastBank]);
  const floors=base.concat(ledges);
  const filmFloors={intro:[floor,[353,201,68]]};
  const people = (x,z) => [x,z].map((x,i)=>({
    id:i?'liora':'sera', x,y:238,face:i?-1:1,pose:'idle',age:0,vy:0,land:0,ground:true,
    safe:x,coyote:6,jump:0,catch:0,
  }));
  function pose(a,name,face=a.face) {
    if (a.pose!==name || a.face!==face) a.age=0;
    a.face=face;a.pose=name;
  }
  function sample(s) {
    return {time:s.time, actors:s.actors.map(({id,x,y,face,pose,age,ground})=>({id,x,y,face,pose,age,ground}))};
  }
  function make(room) {
    const positions={intro:[64,264],duet:[90,305],vey:[116,222],prize:[122,223],farewell:[262,355]};
    const station=route[room], start=station?.start;
    const s={room,time:0,frame:0,active:0,camera:0,
      actors:people(...(station?[start,start-55]:positions[room])),
      pads:[],floors:filmFloors[room]||[floor],lights:[],latched:false,bridge:0,
      misses:0,signal:0,notice:'',done:false};
    if(station){
      s.floors=floors;
      approach(s,room);
      s.camera=targetCamera(s);
    }
    if(room==='intro')pose(s.actors[0],'wave',-1);
    if(room==='vey'||room==='prize')s.actors[1].face=1;
    if(room==='farewell')s.actors.forEach(a=>pose(a,'idle',1));
    s.echo=sample(s);
    for(const actor of s.echo.actors)actor.pose='idle';
    s.history=Array(delay).fill(null);
    return s;
  }
  function notify(s,message) {s.notice=message;s.signal=125;}
  function inside(a,[x,y,width]) {return a.x>=x-3 && a.x<=x+width+3;}
  function targetCamera(s) {
    const x=s.actors[s.active].x;
    const focus=s.room==='tableau'?x-62:x-207;
    return Math.max(0,Math.min(width-512,Math.round(focus)));
  }
  function approach(s,room){
    const station=route[room];
    Object.assign(s,{room,pads:station.pads,lights:station.pads.map(()=>false),
      latched:false,bridge:0,gateOpen:false,passed:false,signal:0,notice:'',
      memory:[false,false],done:false,active:room==='crossing'?1:0});
  }
  function solid(s,left){
    const here=route[s.room];
    return left<here.start || (here.gap?.[0]===left && !!s.bridge);
  }
  function move(s,a,dx,joining=false) {
    if(a.catch>0){
      if(!--a.catch)Object.assign(a,{x:a.safe,y:238,ground:true,vy:0,land:7,jump:0});
      return;
    }
    if (a.ground) a.coyote=6;
    else if(a.coyote) a.coyote--;
    if(a.jump>0 && a.coyote) {
      a.vy=-290;a.coyote=0;a.jump=0;a.ground=false;
    }
    if(a.jump>0)a.jump--;
    const station=route[s.room];
    const limit=station?Math.min(width-15,station.end+24):497;
    const prev=a.x;
    a.x=Math.max(15,Math.min(limit,a.x+dx*(joining?158:104)/60));
    if(station?.gate && !s.gateOpen){
      const x=station.gate;
      a.x=prev<x?Math.min(x-14,a.x):Math.max(x+14,a.x);
    }
    const old=a.y;
    a.vy+=760/60;
    a.y+=a.vy/60;
    let landed=false;
    const edges=station?s.floors.concat(gaps.filter(([left])=>solid(s,left)).map(([l,r])=>[l,238,r-l])):s.floors;
    for(const edge of edges){
      if(a.vy>=0 && inside(a,edge) && old<=edge[1] && a.y>=edge[1]){
        a.y=edge[1];a.vy=0;landed=true;
        if(!a.ground)a.land=6;
        if(station && a.y===238 && base.includes(edge)){
          a.safe=Math.min(edge[0]+edge[2]-30,Math.max(edge[0]+30,a.x));
        }
      }
    }
    a.ground=landed;
    if(a.y>=270) {
      a.y=270;a.catch=32;a.vy=0;s.misses++;
      notify(s,'The net holds. Back to the nearest bank.');
    }
    pose(a,a.catch?'land':!landed?(a.vy<0?'jump':'fall'):a.land?'land':dx?'walk':'idle',dx||a.face);
    if(a.land)a.land--;
  }
  const on=(a,x,y)=>a.ground && a.y===y && Math.abs(a.x-x)<=25;
  function starHeld(s){
    const [i,x,y]=s.pads[3];
    return on(s.actors[i],x,y);
  }
  function optics(s) {
    const old=s.lights;
    const live=s.lights=s.pads.map(([i,x,y,past])=>on((past?s.echo.actors:s.actors)[i],x,y));
    const edge=n=>live[n]&&!old[n];
    const [a,b]=s.actors;
    const site=route[s.room];
    if(s.room==='tableau'){
      if(live.every(Boolean)){
        s.done=true;
        s.camera=width-512;
        s.actors.forEach((actor,i)=>pose(actor,'finish',i?-1:1));
      }
      return;
    }
    if(!s.latched){
      switch(s.room){
        case 'bridge':
          s.latched=live[0];
          break;
        case 'relay':
          s.bridge=live[0]?1:0;
          s.latched=live[0] && live[1];
          break;
        case 'crossing':
          if(edge(1) && live[0]){
            s.memory[0]=true;notify(s,'One! The first bell holds its note.');
          }
          if(edge(2) && live[0] && s.memory[0])s.latched=true;
          else if(edge(2) && live[0])notify(s,'Two rang first. Try the other way.');
          if((edge(1)||edge(2)) && !live[0])notify(s,'The bells need a pair of feet on gold.');
          break;
        case 'shutter':
          s.gateOpen=live[0] || live[1];
          s.latched=live[1] && live[2] && live[3];
          break;
        case 'prism':
        case 'quartet': {
          // Only a fresh arrival sends light. One stationary image cannot
          // charge both lenses by moving the live selector underneath it.
          const ordered=s.room==='quartet';
          const rail=live[0]?0:live[1]?1:-1;
          if(edge(2) || (ordered && edge(3))){
            const first=edge(2);
            // At the arch, Liora winds the first bell from the second.
            // Waiting at the first mark cannot complete this circuit.
            if(ordered && first && !starHeld(s))notify(s,'Bell 1 needs Liora on the gold star when it rings.');
            else if(rail<0)notify(s,'Light lost. No one at the fork.');
            else if(ordered && (first?rail!==0:rail!==1 || !s.memory[0])) {
              notify(s,!first&&!s.memory[0]?'One before two.':'That bell needs the other rail.');
            }else if(s.memory[rail])notify(s,'Already lit. Try the other rail.');
            else {
              s.memory[rail]=true;
              notify(s,rail?'Upper lens lit.':'Lower lens lit.');
            }
          }
          s.latched=s.memory.every(Boolean);
          break;
        }
      }
      if(s.latched)notify(s,'Locked! Walk right together.');
    }
    if(s.latched){
      s.bridge=1;s.gateOpen=true;
      const lead=Math.max(a.x,b.x);
      if(lead>=site.end && Math.min(a.x,b.x)>=site.end-78 && a.ground && b.ground)s.passed=true;
    }
  }
  function tick(s,dir) {
    const [a,b]=s.actors;
    s.frame++;s.time=s.frame/60;
    const f=s.frame;
    s.actors.forEach(a=>a.age+=1/60);
    if(s.signal)s.signal--;
    if(s.room==='duet'){
      // Repeat the whole phrase so the second dance meets its exact mirror.
      const beat=(f-1)%240;
      if(f<=96){b.x=305+beat*.65;pose(b,'backstep');}
      else if(f<=240)pose(b,'idle');
      else if(f<=720){
        if(beat===0)b.age=0;
        pose(b,'dance');
        if(f>480)pose(a,'dance');
      }else {pose(a,'idle');pose(b,'idle');}
      s.done=f>=759;
    }else if(s.room==='farewell'){
      for(const actor of s.actors){
        if(f<31 || f>=150){pose(actor,'walk',1);actor.x+=104/60;}
        else if(f<46)pose(actor,'turn',-1);
        else if(f<134)pose(actor,'wave',-1);
        else pose(actor,'turn',1);
      }
      s.done=f>=560;
    }else if(route[s.room] || s.room==='intro'){
      const gap=route[s.room]?.gap;
      s.actors.forEach((actor,i)=>{
        // Dropping a temporary span also removes an idle partner’s footing.
        const unsupported=gap && !s.bridge && actor.y===238 && actor.x>gap[0]+3 && actor.x<gap[1]-3;
        // Record the entire greeting before handing over control. Movement
        // and a buffered jump take effect together on the first free step.
        if(s.room==='intro' && !i && f<=turnEnd){
          if(f<=waveEnd)pose(actor,'wave',-1);
          else pose(actor,'turn',1);
        }else if(s.room==='tableau' && on(actor,i?4180:3820,238) && (i!==s.active || (!dir && !actor.jump))){
          pose(actor,'finish',i?-1:1);
        }else if(s.latched && i!==s.active && actor.x<s.actors[s.active].x-48){
          move(s,actor,1,true);
        }else if(i===s.active || !actor.ground || actor.catch || unsupported)move(s,actor,i===s.active?dir:0);
        else if(actor.pose!=='idle')pose(actor,'idle');
      });
      if(s.room==='intro'){
        // Linger long enough to see the first wave come back.
        s.done=f>=390 && on(a,387,201);
      }
    }
    if(s.room==='tableau')s.actors.forEach((actor,i)=>{
      if(on(actor,i?4180:3820,238))pose(actor,'finish',i?-1:1);
    });
    const slot=f%delay;
    s.echo=s.history[slot]||s.echo;
    s.history[slot]=sample(s);
    if(route[s.room]){
      optics(s);
      if(!s.done){
        const dx=targetCamera(s)-s.camera;
        s.camera+=Math.sign(dx)*Math.min(Math.abs(dx),Math.max(3,Math.ceil(Math.abs(dx)*.1)));
      }
    }
  }
  function action(s,key) {
    const a=s.actors[s.active];
    if(['ArrowUp',' ','w','W'].includes(key))a.jump=8;
    if(['Tab','x','X'].includes(key) && route[s.room]){
      if(!a.ground) {notify(s,'Land before switching.');return;}
      a.jump=0;s.active=1-s.active;
    }
  }
  return Object.freeze({make,tick,action,opening,rooms,route,gaps,solid,width,approach,starHeld});
})();
