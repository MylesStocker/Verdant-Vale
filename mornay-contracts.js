'use strict';

// Two local commissions. The stage is the only inventory for attached ropes,
// tracks and the mule's bell. Only a scripted victory advances a fight stage.
const MORNAY_CONTRACT_BATTLES=Object.freeze([
 Object.freeze({enemies:Object.freeze(['enemy_reedbinder','enemy_silt_leech']),lead:Object.freeze({hp:210,atk:35,def:11}),clearXp:1100}),
 Object.freeze({enemies:Object.freeze(['enemy_blackbriar_hound','enemy_fen_rootworm']),lead:Object.freeze({hp:215,atk:39,def:11}),clearXp:1200})
]);

function createMornayContracts({say,choose,offer,here,near,nearby}){
 const cellar='MORNAY_FLECK_CELLAR_MAP',bend='EASTERN_FENS_MORNAY_APPROACH_M_MAP',fork='EASTERN_FENS_MORNAY_THRESHOLD_MAP';
 const jobs=[
  {key:'knock',title:'The Third Knock',giver:'mornay_mavis_tern',fee:800,xp:2600,fight:7,
   notice:'Mavis Tern, Fleck House on Net Lane, north of North Upper East. Trouble under the lower rooms.',
   pitch:'Something’s knocking under the floor. I asked for a carpenter. The owner sent a priest. Clear the drain and I’ll pay you the carpenter’s 800 gold.',
   thanks:'Ulric says the water’s going down. The owner asked whether the lower rooms might now be worth six gold. I told him the knocking had started again. Here’s your 800.',
   hints:['','Take the stairs on the right down in Fleck House. Ask Ulric on the lower landing about the drain.',
    'Speak to Elsie in Lower Room 1, left door on the lower landing.',
    'East before west. Ask Orrin in Lower Room 2, right door on the landing.',
    'Pull the three ropes near the stairs on the lower landing. East before west. The middle gives the last knock.',
    'East caught. West comes after east. The middle gives the last knock.',
    'Both outer ropes caught. Pull the middle rope last.',
    'Lift the middle grille on the lower landing. Venn Chandlery sells spare Throwing Knives.',
    'Tell Mavis upstairs in Fleck House what was knocking. Collect 800 gold.',
    'The lower rooms are dry. Mavis paid 800 gold.']},
  {key:'bell',title:'One Bell Short',giver:'mornay_porrin_beck',fee:900,xp:2800,fight:4,
   notice:'Porrin Beck at West Gate. A pack mule missing on the road out of town.',
   pitch:'A hound split up the pack train. All but one came in. I’d have sworn I heard six bells. I counted them twice. The carriers will pay 900 gold to get Button home.',
   thanks:'Button is in her stall. Hilda says I heard six bells because the little fool next to her had two on. Here. Nine hundred gold. I’ve counted it with my eyes.',
   hints:['','Ask Vilda at the north end of West Gate who saw Button last.',
    'Ask Hilda, just north of the delivery driver at East Gate, how to recognise Button’s tracks.',
    'Leave West Gate south. Follow the road past the neck to the first eastward bend. Look just west of the road for a bell. Button has a broken right shoe.',
    'From the bend go east, then south to Mornay Threshold. Search the tracks along the south verge of the crossroads. Look for a chipped right print. Kelm sells spare Bait.',
    'Call Button at the torn pack by the east tracks. Hilda whistles twice for supper.',
    'Button followed the road home. Check with Hilda at East Gate.',
    'Report to Porrin at West Gate for the carriers’ 900 gold.',
    'Button came home for supper. Porrin paid 900 gold.']}
 ];
 const stage=i=>i===0?mornay_knock:mornay_bell;
 function set(i,s){
  if(i===0)mornay_knock=s;else mornay_bell=s;
  syncQuestFlagsToWindow();
 }
 const unlocked=s=>(s?s.greybank_stage:greybank_stage)===4&&!greybank.invariantErrors(s).length;
 function invariantErrors(s){
  const errors=[];
  jobs.forEach((j,i)=>{
   const key='mornay_'+j.key;
   const n=s?(Object.hasOwn(s,key)?s[key]:0):stage(i);
   if(!Number.isInteger(n)||n<0||n>=j.hints.length||n&&!unlocked(s))errors.push(j.title+' — invalid progress');
   // A stale pre-payment stage could otherwise respawn the authored fight.
   if(s){
    const receipt=s.party?.rewards?.find(r=>r.id==='job_'+j.key);
    if(!!receipt!==(n===j.hints.length-1)||receipt&&(receipt.gold!==j.fee||receipt.xp!==j.xp||receipt.items.length))
     errors.push(j.title+' — inconsistent fee');
   }
  });
  return errors;
 }
 const ready=()=>unlocked()&&!invariantErrors().length;
 function board(paid){
  const pages=[];
  if(ready())jobs.forEach((j,i)=>{
   if(stage(i)===j.hints.length-1)paid.push([null,j.title+' — paid. '+j.fee+' gold.']);
   else pages.push([null,j.title+' — '+j.fee+' gold. '+(stage(i)?j.hints[stage(i)]:j.notice)]);
  });
  return pages;
 }
 function notes(){
  const pages=[];
  jobs.forEach((j,i)=>{if(stage(i))pages.push({title:j.title,body:j.hints[stage(i)]});});
  return pages;
 }
 const leads=[
  [0,1,'ulric_moss','The three ropes lift the grille. Get them wrong and the weights drop back. Elsie in the left room used to work them with her sister.'],
  [0,2,'elsie_marr','My sister took the east rope and I took the west. I had to wait for her knock before I pulled. Ask Orrin next door about the little one.'],
  [0,3,'orrin_dell','My daughter did the middle. Always the last knock. She used to wake me for it. Last night we were both in bed when it went.'],
  [1,1,'vilda_thorn','I saw her lose a bell on the bend. Then three more mules went past me going the other way. Hilda at East Gate shod her. She’ll know which prints to follow.'],
  [1,2,'hilda_vane','A chip out of the right shoe. You’ll see the gap in the mud. If she hides, whistle twice. That means supper. Ring a bell and she’ll think you’ve found her some work.'],
  [1,6,'hilda_vane','She was waiting at the yard when I got back. You promised her supper, I gather. Tell Porrin she’s safe. I’ll keep your half of the bargain.']
 ];
 function interact(n){
  if(!ready())return false;
  const i=jobs.findIndex(j=>j.giver===n.id);
  if(i!==-1){
   const j=jobs[i],s=stage(i),last=j.hints.length-1;
   if(!s)offer(n,j.title,[[n.id,j.pitch],['esla',i?'How many mules did you count?':'Was the priest any good?'],[n.id,i?'Only five mules in the yard, though.': 'Nice man, the priest. Didn’t bring a bucket.']],()=>{
    if(!nearby(n)||!ready()||stage(i))return;
    set(i,1);
    grantItem(i?'Bait':'Throwing Knife');
    say(n.name,[[n.id,i?'Take this Bait. I’d sooner smell it on you than in my coat.':
     'Take this Throwing Knife. It’s mine. The owner would charge you by the throw.'],[null,j.hints[1]]]);
   });
   else if(s===last-1)say(n.name,[[n.id,j.thanks]],()=>{
    if(!nearby(n)||!ready()||stage(i)!==s)return;
    payChapterTwoJob(j.key,j.fee,j.xp);set(i,last);
   });
   else say(n.name,[[n.id,s===last?(i?'I count noses now.':'Three gold below. Still.'):j.hints[s]]]);
   return true;
  }
  const lead=leads.find(([k,s,id])=>n.id==='mornay_'+id&&stage(k)===s);
  if(!lead)return false;
  const [k,s,,line]=lead;
  say(n.name,[[n.id,line],[null,jobs[k].hints[s+1]]],()=>{
   if(nearby(n)&&ready()&&stage(k)===s)set(k,s+1);
  });
  return true;
 }
 const ropes=[10.5,4.5,7.5];
 const at=(map,x,y)=>here()===map&&near(x,y,44);
 function eligible(i){
  return (i===0||i===1)&&stage(i)===jobs[i].fight&&ready()&&
   (i===0?at(cellar,7.5,11.5):at(fork,12.5,11.5));
 }
 function challenge(i){
  const line=i?'A chipped right print. A torn pack. The briars move against the wind. A long muzzle tests the air.':
   'A fist of reeds is knocking the weight against the grille. Fresh shoots curl over the cut ends.';
  say(jobs[i].title,[[null,line]],()=>{
   if(eligible(i))choose(jobs[i].title,i?'Drive it off':'Lift the grille',()=>{
    if(eligible(i))scriptedPartyEncounters.start('mornay_contract',i);
   });
  });
 }
 function inspect(){
  if((!mornay_knock&&!mornay_bell)||!ready())return false;
  const a=mornay_knock,b=mornay_bell;
  if(a>=4&&a<=7&&here()===cellar){
   const i=ropes.findIndex(x=>at(cellar,x,11.5));
   if(i<0)return false;
   if(a===7&&i===2)challenge(0);
   else if(i<a-4)say(jobs[0].title,[[null,'The rope is already taut.']]);
   else {
    const correct=i===a-4;
    set(0,correct?a+1:4);
    say(jobs[0].title,[[null,correct?['One knock. The east weight holds.','Two. Water trickles between the bars.','Three. Something knocks back. Inspect the middle grille.'][i]:'Clatter. The weights drop. Start again.']]);
   }
   return true;
  }
  if(b===3&&at(bend,4.5,4.5)){
   set(1,4);say(jobs[1].title,[[null,'A split leather collar. A little bell stamped BUTTON. Hoofprints run east with the road, then turn south.'],['esla','One of them has been walking in my footprints. I hope she knows where I’m going.']]);return true;
  }
  if(b===4&&at(fork,3.5,11.5)){
   say(jobs[1].title,[[null,'Both shoes whole. Another set of prints runs along the verge to the east.']]);return true;
  }
  if(b===4&&eligible(1)){challenge(1);return true;}
  if(b!==5||!at(fork,12.5,11.5))return false;
  const call=answer=>()=>{
   if(mornay_bell!==5||!ready()||!at(fork,12.5,11.5))return;
   if(answer)set(1,6);
   say(jobs[1].title,[[null,answer?'Two notes. A grey muzzle tests your pocket, finds it empty and sets off briskly for town. Check with Hilda at East Gate.':'Two ears disappear into the reeds. Try again.']]);
  };
  choice.title='Two ears above the grass';
  choice.options=['Ring the bell','Whistle twice','Leave'];
  choice.cursor=0;choice.callbacks=[call(false),call(true),()=>{}];choice.open=true;return true;
 }
 function draw(){
  if(!mornay_knock&&!mornay_bell)return;
  function mark(x,y,paint){
   const X=x*TILE,Y=y*TILE;
   ctx.save();ctx.translate(X,Y);
   paint((c,l,t,w,h)=>{ctx.fillStyle=c;ctx.fillRect(l,t,w,h);});
   ctx.restore();drawNPCSpaceHint({x:X,y:Y},X,Y);
  }
  const ink='#392931',gold='#f7cb67',wood='#98603b';
  if(here()===cellar&&mornay_knock>=4&&mornay_knock<=7)ropes.forEach((x,i)=>mark(x,11.5,r=>{
   const caught=i<mornay_knock-4;
   r(ink,-13,-10,26,20);r('#806d5b',-12,-9,24,2);
   for(let j=-10;j<=10;j+=5)r('#586475',j,-6,2,15);
   r(wood,-2,-13,5,17);r(gold,-1,-12,2,16);
   const y=caught?5:-2;
   r(ink,-9,y,19,7);r(caught?'#71deb2':gold,-8,y+1,17,4);
  }));
  if(here()===bend&&mornay_bell===3)mark(4.5,4.5,r=>{
   r(wood,-12,3,24,5);r(ink,-6,-7,12,14);r(gold,-4,-6,8,11);
   r(ink,-9,3,18,5);r(gold,-8,4,16,3);r(gold,-2,8,4,3);r('#fff6cb',-2,-11,4,5);
  });
  if(here()===fork&&(mornay_bell===4||mornay_bell===5)){
   for(const x of mornay_bell===4?[3.5,12.5]:[12.5])mark(x,11.5,r=>{
    if(mornay_bell===5){
     // Button watches from behind the grass until called.
     for(const l of [-10,5]){
      r(ink,l,-18,5,13);r('#d39783',l+1,-16,3,9);
     }
     r(ink,-9,-9,18,17);r('#9f9da4',-8,-8,16,15);
     r('#544c55',-4,-11,8,5);r('#f7e5c6',-6,1,12,7);
     for(const l of [-6,4]){r(ink,l,-5,2,4);r(ink,l*.5,3,2,2);}
     for(let l=-14;l<13;l+=4){r('#264332',l,6,3,8);r('#9aac50',l+1,4+l%3,1,8);}
     return;
    }
    for(const [l,t]of [[-11,0],[3,-9]]){
     r(ink,l,t,9,3);r(ink,l,t+3,3,6);r(ink,l+6,t+3,3,l>0&&x>10?2:6);
     r(gold,l+1,t,6,1);
    }
    if(x>10){r(ink,0,3,16,11);r(wood,1,4,14,9);r(gold,5,4,3,6);}
   });
  }
 }
 return Object.freeze({board,notes,interact,inspect,eligible,draw,invariantErrors});
}
