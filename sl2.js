'use strict';

// Each destination owns its entry checkpoint. Only finished trips appear in
// the holiday list. The selection object never owns a world or a save.
function sl2Choice(trips) {
  const routes = trips.filter(t=>t.playable);
  if (!routes.length || new Set(routes.map(t=>t.id)).size!==routes.length) throw Error('Invalid SL2 routes');
  let index=0, confirming=false, accepted=null;
  return {
    view:()=>({labels:routes.map(t=>t.label),index,confirming}),
    key(key){
      if(accepted)return null;
      if(key==='Escape' || key==='Backspace')confirming=false;
      if(!confirming && ['ArrowDown','ArrowRight','ArrowUp','ArrowLeft'].includes(key)){
        const by=key==='ArrowDown'||key==='ArrowRight'?1:-1;
        index=(index+routes.length+by)%routes.length;
      }
      if(key==='Enter'||key===' '){
        if(confirming){accepted=routes[index];return accepted;}
        confirming=true;
      }
      return null;
    },
  };
}

const sl2 = (() => {
  const trips=[{id:'mercury',label:'Mercury Lake',playable:true,first:'intro'}];
  const checkpoints=['intro',...sl2Course.rooms,'battle','prize','complete'];
  const confirm=k=>k==='Enter'||k===' ';
  const play=['intro',...sl2Course.rooms];
  const script={
    duet:[
      ['Sera','She took her time about it.'],
      ['Liora','Four seconds. Here, watch my feet.'],
    ],
    vey:[
      ['Sera','Oh, I want another go. I was watching you.'],
      ['Liora','There’s a better floor past that railing.'],
      ['Shift board  /  Lower gallery','Eight hours. Four hours. Two hours. One hour.\nCLOSED. Use the upper walk.'],
      ['Sera','Did the crews keep getting ill?'],
      ['Vey','They changed the crews three times. In the end they moved the path.'],
      ['Vey','I got the entire upper gallery. And made a sport of it.'],
      ['Vey','Vey, designer, judge and, as of this morning, sole spectator. Four people in the finishing pose win four enamel pins.'],
      ['Sera','Would it be cheating if we came back with two more people?'],
      ['Vey','You’d have eight. I should have to order more pins.'],
      ['Liora','What’s that name in gold?'],
      ['Vey','Double Entry. My sister and her wife. Three minutes, eight seconds. They’ve had the top line in my book for a year.'],
      ['Vey','I’ve just sharpened my pencil. Please.'],
    ],
    bridge:[
      ['Vey','Gold watches your feet. Blue watches the silver below. The bridge stays out once its little teeth catch.'],
      ['Liora','I’ll come along once I hear the click.'],
    ],
    relay:[
      ['Vey','And a magnificent crossing to a thunderous round of applause!'],
      ['Sera','You’ve got a pencil in one hand.'],
      ['Vey','I’m doing my best. This one has a catch on the far bank. Mind who you send.'],
    ],
    crossing:[
      ['Sera','How do you fit two names on that little line?'],
      ['Vey','One performance in perfect unison, one person. They pick a name. I write it in.'],
      ['Liora','And if Double Entry comes back next year?'],
      ['Vey','Different person. I will not have my sister defending her title against herself.'],
      ['Vey','Gold winds the bells. Blue rings them. The first holds its note for you.'],
    ],
    shutter:[
      ['Sera','We’re to change places through a door that shuts if I move?'],
      ['Liora','Look at the second handle. It’s down there.'],
    ],
    prism:[
      ['Vey','My favourite. One flash as an image arrives. Where it goes depends on the fork at that very instant.'],
      ['Sera','How much of the morning did you spend polishing that?'],
      ['Vey','I missed breakfast.'],
    ],
    battle:[
      ['Liora','Something’s following the sun spot from your buckle.'],
      ['Vey','Flashkip! That’s my spare mirror. Put it down.'],
      ['Sera','I think it likes the shiny bits. Shall we give it a few more?'],
      ['Vey','Every other round it ducks behind the glass. Your last hits catch its image. New glints split in two.'],
    ],
    quartet:[
      ['Liora','It’s chasing its own tail now.'],
      ['Sera','At least it won’t catch it four seconds ago.'],
      ['Vey','The last arch! A pair of bells and a fork. I shall need both hands for the applause.'],
      ['Liora','The star that winds the first bell is on the second one.'],
      ['Vey','I’m especially proud of that.'],
    ],
    tableau:[
      ['Vey','The finish! Four places, one pose. Two on the high steps, two in the silver below.'],
      ['Liora','If we hold the pose out at the edges first, we can leave it there for a little while.'],
    ],
    farewell:[
      ['Liora','One last wave?'],
      ['Sera','If we hurry, we can miss it.'],
    ],
  };

  let saved, session;
  const validSave=v=>!!v && typeof v==='object' && !Array.isArray(v) &&
    Object.keys(v).every(k=>['route','stage','ticks'].includes(k)) &&
    (!Object.hasOwn(v,'ticks') || (Number.isSafeInteger(v.ticks) && v.ticks>=0)) &&
    Object.hasOwn(v,'route') && Object.hasOwn(v,'stage') &&
    v.route==='mercury' && checkpoints.includes(v.stage);
  const canSave=()=>!!session && !session.preview && !!saved && session.paused && session.phase!=='battle';
  const saveData=()=>saved && {...saved};
  function clear(){
    session.keys.clear();
    reconcileFormationLabKeys();
    if(session.course)for(const a of session.course.actors)a.jump=0;
  }
  function say(lines,next){
    clear();session.pages=lines;session.page=0;session.after=next;
  }
  function prize(){
    const seconds=Math.floor(session.score/60);
    const count=(n,unit)=>n+' '+unit+(n===1?'':'s');
    const time=(seconds>=60?count(Math.floor(seconds/60),'minute')+', ':'')+count(seconds%60,'second');
    const result=seconds<188?'A record! Oh, what a lovely sharp pencil.':'A place in the book. My sister lives to gloat another day.';
    return [
      ['Vey','A FOUR-WAY FINISH!'],
      ['Vey',time+' on the walks. '+result],
      ['Vey','And who, precisely, am I entering?'],
      ['Liora','We were a bit late.'],
      ['Sera','Only half of us.'],
      ['Vey','Half of Us. Capital H, capital U. Welcome to the book.'],
      ['Sera','Thank you. These are lovely. Two of them are upside down.'],
      ['Vey','Those are for the other two.'],
      ['Liora','We’ll wear them that way.'],
    ];
  }
  function enter(phase,quiet=false,walk=null){
    clear();
    const s=session;
    s.phase=phase;s.elapsed=0;s.hint=0;s.pages=null;s.after=null;
    if(phase==='battle')s.beforeFight=s.course;
    if(walk)sl2Course.approach(walk,phase);
    s.course=walk || (phase==='battle'?null:sl2Course.make(phase));
    if(!s.preview && checkpoints.includes(phase))saved={route:'mercury',stage:phase,...(s.score?{ticks:s.score}:{})};
    if(phase==='battle'){
      try{
        if(!sl2Battle.start())throw Error('Could not prepare encounter');
      }catch(error){
        console.warn('[Mercury Lake]',error);
        sl2Battle.close();
        say([['Vey','A moment. The screen’s stuck. Let me try again.']],()=>enter('battle'));
      }
    }else if(phase==='prize')say(prize(),()=>say(script.farewell,()=>enter('farewell')));
    else if(!quiet && (phase==='vey' || sl2Course.route[phase])){
      say(script[phase],phase==='vey'?()=>enter('bridge'):null);
    }
  }
  function open(preview,back){
    if(session || activityOwnership.conflicts([]).length || (!preview && saved))return false;
    session={phase:'choose',preview,back,choice:sl2Choice(trips),course:null,
      page:0,paused:false,score:0,keys:new Set(),elapsed:0,acc:0};
    clear();return true;
  }
  function close(){
    const s=session;
    if(s.phase==='battle')sl2Battle.close();
    clear();sl2Music.stop();session=null;
    if(!s.preview)saved={route:'mercury',stage:'complete'};
    if(s.back)s.back();
    canvas.focus();
  }
  function finishBattle(){
    if(session?.phase!=='battle' || sl2Battle.getView()?.phase!=='victory')return;
    sl2Battle.close();enter('quartet',false,session.beforeFight);session.beforeFight=null;
  }
  function resume(){
    clear();session.paused=false;session.message='';session.slotPicker=null;
    if(session.phase==='battle' && !session.pages && !sl2Battle.getView())enter('battle');
    if(session.phase!=='choose')sl2Music.start();
  }
  function pause(){
    if(!session || session.paused)return;
    clear();session.paused=true;sl2Music.pause(true);
  }
  function key(k){
    const s=session;
    if(!s)return;
    if(s.paused){
      if(s.slotPicker){
        const result=manualSlotPicker.key(s.slotPicker,k);
        if(!result)return;
        const slot=s.slotPicker.slot;
        s.slotPicker=null;
        if(result==='cancelled')return;
        menu.saveMessage=0; // the pause screen owns feedback for this save
        s.message=result==='saved' ? 'Slot '+slot+' saved at the start of this gallery.'
          : 'Unable to save. Your previous save is safe.';
      }else if(confirm(k)||k==='Escape')resume();
      else if(s.preview && ['q','Q'].includes(k))close();
      else if(canSave() && ['s','S'].includes(k)){
        s.message='';
        s.slotPicker=manualSlotPicker.open('save');
      }
      return;
    }
    if(k==='Escape' && !(s.phase==='choose' && s.choice.view().confirming)){pause();return;}
    if(s.phase==='choose'){
      const trip=s.choice.key(k);
      if(trip){sl2Music.start();enter(trip.first);}
      return;
    }
    if(s.pages){
      if(confirm(k) && ++s.page>=s.pages.length){
        const after=s.after;
        s.pages=null;s.after=null;clear();
        if(after)after();
      }
      return;
    }
    if(s.phase==='battle'){sl2Battle.key(k);return;}
    if(!play.includes(s.phase) || s.course.done)return;
    if(['r','R'].includes(k)){enter(s.phase,true);return;}
    if(['h','H'].includes(k)){s.hint=(s.hint+1)%4;s.course.signal=0;return;}
    if(['ArrowLeft','ArrowRight','a','d','A','D'].includes(k))s.keys.add(k.toLowerCase());
    else sl2Course.action(s.course,k);
  }
  function simulate(){
    const s=session,c=s.course;
    if(c.done){
      s.elapsed++;
      if(s.phase==='tableau'){
        c.actors.forEach(a=>a.age+=1/60);
        if(s.elapsed>=180)enter('prize');
      }else if(s.phase==='intro')say(script.duet,()=>enter('duet'));
      else if(s.phase==='duet')enter('vey');
      else if(s.phase==='farewell')close();
      return;
    }
    if(play.includes(s.phase) && s.phase!=='intro')s.score++;
    const dir=Number(s.keys.has('arrowright')||s.keys.has('d'))-Number(s.keys.has('arrowleft')||s.keys.has('a'));
    sl2Course.tick(c,dir);
    if(c.passed){
      if(s.phase==='prism')say(script.battle,()=>enter('battle'));
      else enter(sl2Course.rooms[sl2Course.rooms.indexOf(s.phase)+1],false,c);
    }else if(c.done)clear();
  }
  function update(dt=1/60){
    const s=session;
    if(!s || s.paused || s.pages || s.phase==='choose' || !Number.isFinite(dt) || dt<0)return;
    if(s.phase==='battle'){sl2Battle.update(dt);return;}
    s.acc+=dt*60;
    while(s.acc>=1-1e-8 && session===s && !s.pages && s.phase!=='battle'){
      s.acc--;simulate();
    }
  }
  // Future Chapter 2 handoff. The next chapter polls the durable completion
  // receipt too, since a function callback cannot survive save and reload.
  function restore(data){
    if(session || (data!==undefined&&!validSave(data)))return false;
    saved=data && {...data};
    if(saved && saved.stage!=='complete'){
      const {stage,ticks=0}=saved;
      saved=undefined;
      // Restore is called only after the load transaction has committed.
      session={phase:'resume',preview:false,course:null,paused:true,page:0,
        keys:new Set(),score:ticks,elapsed:0,acc:0};
      // A loaded trip takes ownership from the load menu. Wait for the
      // resume gesture before claiming the transient encounter and audio.
      menu.open=false;
      if(stage==='battle') {
        saved={...data};
        session.phase=stage;
      }else enter(stage);
    }
    return true;
  }
  const getView=()=>session && ({phase:session.phase,paused:session.paused,
    preview:session.preview,dialogue:session.pages?.[session.page]||null,
    choice:session.choice?.view(),frame:session.course?.frame,active:session.course?.active,
    actors:session.course?.actors.map(a=>({...a})),lights:session.course?.lights.slice(),
    reflections:session.course?.echo.actors.map(a=>({...a})),
    camera:session.course?.camera,hint:session.hint,gateOpen:session.course?.gateOpen,
    memory:session.course?.memory?.slice(),bridge:session.course?.bridge,latched:session.course?.latched,misses:session.course?.misses});
  return Object.freeze({isActive:()=>!!session,preview:back=>open(true,back),beginStory:()=>open(false),
    completed:()=>saved?.stage==='complete',saveData,validSave,canSave,restore,finishBattle,
    key,release:k=>session?.keys.delete(k.toLowerCase()),pause,update,getView,
    draw:ctx=>sl2Render.draw(ctx,session)});
})();
