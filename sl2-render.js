'use strict';

const sl2Render=(()=>{
  const gold='#ffe28b', ice='#89faff', white='#fff7e9', ink='#151830';
  const instructions={
    intro:['The high gallery','Try the lookout on the right.','Look up for a star.','The step has no underside.','Jump from underneath the gold star.'],
    bridge:['I   /   First light','Wake the blue eye.','Look below the hanging step.','Blue sees feet four seconds late.','Jump onto S. Its image locks the bridge.'],
    relay:['II   /   The long catch','Fasten both gold ends.','Gold sees the real pair of shoes.','The second plate is across the gap.','Hold S here. Send L to the far gold step.'],
    crossing:['III   /   Backwards bells','Ring 1 then 2 with the bells wound.','Whose feet can wind the bells?','Blue only rings on arrival. Check the numbers.','Hold L. Walk S under 2 to 1, then jump back onto 2.'],
    shutter:['IV   /   Changing places','Trade sides. Light both stars and the blue eye.','Each side has a different door handle.','One handle works even after its owner leaves.','S holds left. L waits on blue. S goes right, L returns left.'],
    prism:['V   /   The fork','Send a fresh flash to each lens.','Watch the fork when an image arrives.','Each landing sends one flash. Staying put sends no more.','Park S low, land L on blue. Repeat with S high.'],
    quartet:['VI   /   Counterpoint','Wind 1 on the star. Route 1 low, then 2 high.','Can Liora be in two places at once?','L on the star as her image reaches 1. Watch S’s rail.','S low. L goes from 1 to 2. Jump S after the first flash.'],
    tableau:['Finale   /   Four places','Four places. One pose.','Which pair belongs in the silver?','Leave two images on the outside marks.','Wait on both edges. Jump each girl onto her inner step.'],
  };
  function draw(c,s){
    const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    const text=(message,x,y,size=13,color=white,align='center')=>{
      c.textAlign=align;c.fillStyle=color;c.font='bold '+size+'px "Courier New", monospace';
      c.fillText(message,x,y);
    };
    function panel(y,h){
      box(12,y,488,h,'#10162df5');box(12,y,488,2,ice);box(12,y+h-2,488,2,'#477493');
    }
    const t=s.course, room=s.phase;
    function badge(x,y,label,lit,color){
      c.beginPath();c.arc(x,y,10,0,2*Math.PI);
      c.fillStyle=lit?color:ink;c.fill();c.strokeStyle=color;c.lineWidth=2;c.stroke();
      text(label,x,y+4,13,lit?ink:color);
    }
    const reflect=y=>Math.round(286+(238-y)*.82);
    function promenade(){
      const site=sl2Course.route[room],cam=t.camera;
      const lead=t.actors[t.active],other=t.actors[1-t.active];
      const lens=room==='prism'||room==='quartet';
      const onScreen=(x,w=0)=>x+w>cam-42 && x<cam+554;
      const label=([i,,,past,num])=>(i?'L':'S')+(num||'');
      const signal=(x,y,str,lit,col)=>{
        const r=str.length>1?15:11;
        box(x-r,y-9,r*2,19,ink);box(x-r+1,y-8,r*2-2,17,col);
        if(!lit)box(x-r+3,y-6,r*2-6,13,ink);
        text(str,x,y+5,12,lit?ink:col);
      };
      sl2Gallery.promenade(c,t.time,cam);
      c.save();c.translate(-cam,0);
      sl2Gallery.gardens(c,t.time,cam);
      for(const [l,r] of sl2Course.gaps){
        if(!onScreen(l,r-l))continue;
        sl2Gallery.net(c,l,270,r-l);
        if(sl2Course.solid(t,l))sl2Gallery.platform(c,l,238,r-l,true,t.time);
        for(const x of [l,r])badge(x,248,sl2Course.solid(t,l)?'✓':'◇',sl2Course.solid(t,l),ice);
      }
      for(const [x,y,w] of t.floors)if(onScreen(x,w))sl2Gallery.platform(c,x,y,w,false,t.time);
      for(const name of sl2Course.rooms){
        const loc=sl2Course.route[name],past=loc.start<site.start;
        if(loc.gate && onScreen(loc.gate)){
          const x=loc.gate,open=past||name===room&&t.gateOpen;
          box(x-15,65,30,11,ink);box(x-13,66,26,4,gold);
          box(x-10,76,20,open?12:162,ink);
          for(let j=77;j<(open?86:237);j+=10){
            box(x-8,j,16,7,open?ice:'#cf5965');box(x-8,j,16,2,open?white:'#ffb566');
          }
          badge(x,93,open?'✓':'×',open,open?ice:'#ff9187');
        }
        if(name!==room)continue;
        for(const [n,p] of loc.pads.entries()){
          const [i,x,y,delayed]=p;
          const lit=t.latched||t.lights[n],col=delayed?ice:gold;
          if(!onScreen(x))continue;
          const mark=label(p);
          box(x-26,y-3,52,5,ink);box(x-25,y-2,50,lit?4:2,col);
          if(delayed){
            const ry=reflect(y);
            box(x-26,ry,52,4,ink);box(x-25,ry+1,50,2,ice);
            signal(x,ry-11,mark,lit,ice);
            for(let k=y+22;k<ry-22;k+=7)box(x-1,k+Math.floor(t.frame/4)%7,3,3,lit?ice:'#285272');
          }
          signal(x,y+11,mark,lit,col);
          if(room==='shutter' && n>=2)badge(x+24,y+11,'★',lit,gold);
          if(room==='quartet' && n===3)badge(x+26,y+11,'★',sl2Course.starHeld(t),gold);
          if(lens && n<2){
            const selected=t.lights[n],px=x-48,py=y+9;
            box(px,py-1,37,3,selected?gold:ink);
            badge(px,py,room==='quartet'?String(n+1):n?'↑':'↓',t.memory[n],ice);
          }
        }
      }
      castActors(false);
      if(!t.done && !s.pages){
        const x=Math.round(lead.x);
        text('▼',x,lead.y-79,16,ink);text('▼',x,lead.y-81,14,gold);
        for(const a of [other,lead]){
          const left=a.x<cam+12,right=a.x>cam+500;
          if(left||right)signal(cam+(left?22:490),a===lead?118:155,
            (left?'‹':'')+(a.id==='liora'?'L':'S')+(right?'›':''),true,a===lead?gold:ice);
        }
      }
      c.restore();
      if(t.done){panel(31,42);text('✦   FOUR IN UNISON   ✦',256,58,18,gold);return;}
      if(s.pages)return;
      const lines=instructions[room];
      box(0,0,512,47,'#0c152cf5');
      text(lines[0],12,18,14,white,'left');
      text(t.active?'Liora':'Sera',500,18,14,gold,'right');
      const task=t.latched?'Locked! Walk right together.':lines[1+s.hint];
      text(t.signal?t.notice:task,256,38,13,s.hint?ice:gold);
      const status=room==='crossing'?t.memory[0]?'1 ✓   2 …':'1 → 2':
        room==='shutter'?t.gateOpen?'OPEN':'SHUT':
        lens?(t.memory[0]?'LOW ✓':'LOW ○')+' '+(t.memory[1]?'HIGH ✓':'HIGH ○'):
        t.bridge?'OPEN':'';
      text(t.latched?'LOCKED ›':status,324,18,12,ice);
      panel(431,46);
      if(t.latched){
        text('Together   ›',67,450,12,ice);
        box(145,442,337,5,'#384669');box(145,442,Math.round(337*lead.x/sl2Course.width),5,gold);
      }else{
        text('Now',23,449,11,ice,'left');
        box(53,439,240,11,'#334665');
        for(let j=0;j<240;j++){
          const moment=t.history[(t.frame+j+1)%240];
          if(!moment)continue;
          for(const [i,x,y,past,num] of t.pads){
            const a=moment.actors[i];
            if(past && a.ground && a.y===y && Math.abs(a.x-x)<=25)
              box(53+j,439+(num==='2'||(!num&&i)?6:0),1,5,num==='2'?'#bfa9ff':ice);
          }
        }
        text('◀ 4s',298,449,11,ice,'left');
        t.pads.forEach((p,n)=>signal(480-(t.pads.length-n-1)*41,444,label(p),t.lights[n],p[3]?ice:gold));
      }
      text('← → Move   ↑ Jump   X Swap   R Reset   H '+(s.hint?s.hint+'/3 ':'Hint')+'   Esc Pause',256,469,12);
    }
    function castActors(cast){
      const vey={id:'vey',x:371,y:238,face:-1,pose:'idle',age:0};
      c.save();c.beginPath();c.rect(t.camera,273,512,207);c.clip();
      c.translate(0,reflect(0));c.scale(1,-.82);c.globalAlpha=.75;
      for(const actor of t.echo.actors)sl2Actors.draw(c,actor,t.echo.time);
      if(cast)sl2Actors.draw(c,vey,t.echo.time);
      c.restore();
      for(const i of [1-t.active,t.active])sl2Actors.draw(c,t.actors[i],t.time);
      if(cast)sl2Actors.draw(c,vey,t.time);
    }
    function gallery(){
      if(sl2Course.route[room])return promenade();
      sl2Gallery.draw(c,t.time,room);
      t.floors.forEach(([x,y,w])=>sl2Gallery.platform(c,x,y,w,false,t.time));
      const active=room==='intro' && !t.done && !s.pages && !sl2Course.opening(t);
      if(active)badge(387,188,'★',true,gold);
      castActors(room==='vey'||room==='prize');
      if(room==='prize'){
        box(164,37,184,48,ink);
        for(let i=0;i<4;i++){
          c.save();c.translate(196+i*40,61);if(i>=2)c.rotate(Math.PI);
          badge(0,0,'▲',true,i%2?ice:gold);c.restore();
        }
      }
      if(!active)return;
      const a=t.actors[0],x=Math.round(a.x);
      text('▼',x,a.y-79,16,ink);text('▼',x,a.y-81,14,gold);
      box(0,0,512,46,'#0c152ce8');
      text(instructions.intro[0],12,22,14,white,'left');
      text('Sera',499,22,14,gold,'right');
      text(instructions.intro[1+s.hint],256,39,13,gold);
      panel(443,32);
      text('← → Move   ↑ Jump   R Reset   H Hint   Esc Pause',256,464,12);
    }
    function talk(){
      const [who,line]=s.pages[s.page];panel(359,113);
      text(who,28,379,14,gold,'left');
      let y=403;
      for(const paragraph of line.split('\n')){
        let row='';
        for(const word of paragraph.split(' ')){
          if(row.length+word.length>52){text(row,28,y,14,white,'left');y+=19;row='';}
          row+=(row?' ':'')+word;
        }
        text(row,28,y,14,white,'left');y+=19;
      }
      text('▼',481,459,12,ice);
    }
    c.save();
    try {
      if(room==='choose'){
        box(0,0,512,480,'#000');
        const {labels,index,confirming}=s.choice.view();
        text(confirming?'Go to '+labels[index]+'?':'Where shall we go?',256,170,19,'white');
        if(confirming)text('Enter   Yes       Esc   Back',256,246,14,'white');
        else labels.forEach((name,i)=>text((index===i?'›  ':'   ')+name,256,231+i*31,16,'white'));
      }else if(room==='battle'){
        if(s.paused || s.pages)box(0,0,512,480,ink);
        else sl2Battle.draw(c);
      }
      else gallery();
      if(s.pages)talk();
      if(s.paused){
        box(0,0,512,480,'#080b1fb8');
        if(s.slotPicker)drawManualSlots(c,s.slotPicker,true);
        else{
          panel(163,150);
          text('Paused',256,201,18,gold);
          text('Enter   Resume',256,238,14);
          text(s.message||(s.preview?'Q   Return to the Story Checkpoint Lab':sl2.canSave()?'S   Save this gallery':''),256,279,13,ice);
        }
      }
    }finally{c.restore();}
  }
  function galleryName(stage){
    return instructions[stage]?.[0] || (stage==='battle'?'Flashkip':'Prize');
  }
  return Object.freeze({draw,galleryName});
})();
