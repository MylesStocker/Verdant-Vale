'use strict';

// Optional local contracts. Progress uses defaulted v5 quest bindings;
// combat outcomes are committed only by scriptedPartyEncounters' receipt owner.
const MORNAY_REMOVALS=Object.freeze([
 Object.freeze({key:'mornay_peat_hunt',title:'The Peat-Bed Maw',giver:'mornay_iset_brill',name:'Iset',
  giverPlace:'Middle Lower West, at the peat stall',mapId:'MAINLAND_CN3RN8_MAP',x:8.5,y:6.5,enemy:'enemy_peat_bed_maw',reward:1750,
  directions:'In the Southern Reed Beds of the Great Fen, northwest of Calwick. Look for torn peat beside the gravel shelf. Survey square (-3,-8), centre clearing.',
  offer:'The western cutters have stopped going to their peat beds. There is a mouth in the peat, wide enough to take a cart. The ground around it is part of the jaw. Their fuel pays our winter rent. We have put together 1750 gold to clear it.',
  warning:'The pale ridges are teeth. A giant mouth opens in the peat, and the whole clearing heaves. Defeat it within six full rounds or Swallow takes the entire party. Prepare your hardest attacks; you can still retreat.',
  thanks:'The cutters can use the beds again. That is what we paid for. Here: 1750 gold, counted twice by people who could ill afford it.'}),
 Object.freeze({key:'mornay_ridge_hunt',title:'The Ridgeback Snapper',giver:'mornay_torlin_hesk',name:'Torlin',
  giverPlace:'Rusk Workshop Court, on Middle Lower Central East',mapId:'MAINLAND_C28R6_MAP',x:11.5,y:6.5,enemy:'enemy_ridgeback_snapper',reward:2050,
  directions:'From Greybank (21,7), take the southwest path. Turn east at (17,10), then north to the timber bridge (24,8). Watch for crew notes. The gravel shelf is beyond it in Upper River Valley (28,6).',
  offer:'The eastern timber crews have abandoned their stacking ground. A great snapper is breaking axles and dragging the wood into the shallows. Clear it and I can pay 2050 gold from the crews’ removal fund.',
  warning:'Splintered axle ends lie on the gravel. A broad-backed snapper waits among them. There is room to retreat; it has not cornered you.',
  thanks:'Good. Sound timber, sound wheels, fewer men trying to carry a cart home. Your 2050 gold is here. The crews can judge the ground before they return.'}),
]);
const MORNAY_JOB_BOARD=Object.freeze({mapId:'MORNAY_SOUTH_UPPER_EAST_MAP',x:7.5,y:5.5});
const mornayJobs=(()=>{
 const packet='Hoist Inspection Packet';
 const progress=i=>i===0?mornay_peat_hunt:mornay_ridge_hunt;
 const setProgress=(i,s)=>{if(i===0)mornay_peat_hunt=s;else mornay_ridge_hunt=s;syncQuestFlagsToWindow();};
 const here=()=>mapIdForRef(activeMap);
 const near=(x,y,r=TALK_RADIUS)=>Math.hypot(player.x-x*TILE,player.y-y*TILE)<r;
 const nearby=n=>n&&n.map===currentContentLocationKey()&&near(n.x/TILE,n.y/TILE);
 const contracts=createMornayContracts({say,choose,offer,here,near,nearby});
 function invariantErrors(source){
  const a=source?(source.mornay_peat_hunt??0):mornay_peat_hunt,b=source?(source.mornay_ridge_hunt??0):mornay_ridge_hunt,e=source?(source.mornay_hoist_errand??0):mornay_hoist_errand;
  const errors=contracts.invariantErrors(source);
  if(!Number.isInteger(a)||a<0||a>3||!Number.isInteger(b)||b<0||b>3)errors.push('Mornay removal: invalid stage');
  if(!Number.isInteger(e)||e<0||e>5)errors.push('Mornay errand: invalid stage');
  const items=source?source.stats?.items:stats.items;
  if(!Array.isArray(items)||items.filter(i=>i.name===packet).length!==(e>0&&e<5?1:0))errors.push('Mornay errand: packet does not match stage');
  return errors;
 }
 const valid=()=>!invariantErrors().length;
 function say(name,entries,callback){
  dialogue.name=name;setSpeakerDialoguePages(entries.filter(([id])=>id!=='esla'||persistentParty.isAvailable('esla')).map(([speakerId,line])=>({speakerId,lines:[line]})));
  dialogue.page=0;dialogue.callbacks=callback?[callback]:null;dialogue.open=true;
 }
 function choose(title,accept,callback){choice.title=title;choice.options=[accept,'Not now'];choice.cursor=0;choice.callbacks=[callback,()=>{}];choice.open=true;}
 const available=()=>MainQuest>=5&&valid();
 function offer(n,title,entries,callback){say(n.name,entries,()=>{if(nearby(n)&&available())choose(title,'Accept the job',callback);});}
 function interact(n){
  if(!nearby(n)||!available())return false;
  if(contracts.interact(n))return true;
  const i=MORNAY_REMOVALS.findIndex(b=>b.giver===n.id);
  if(i>=0){
   const b=MORNAY_REMOVALS[i],s=progress(i);
   if(s===0){offer(n,b.title,[[n.id,b.offer],[n.id,b.directions],['esla',i===0?'That whole clearing is a jaw. Once we engage, we have six rounds before it swallows us. Both of us. Bring damage items and your best weapons; this is no time to save supplies.':'A removal contract, not a race. Take supplies, leave yourself a route out, and come back if it is too much.']],()=>{
    if(!nearby(n)||!available()||progress(i)!==0)return;setProgress(i,1);say(n.name,[[n.id,'Agreed. I have marked the location and fee in your notebook. Come back to me when the ground is clear.']]);
   });return true;}
   if(s===1){say(n.name,[[n.id,b.directions],[n.id,'The fee is for clearing that particular ground. Ordinary creatures along the way do not count.']]);return true;}
   if(s===2){say(n.name,[[n.id,b.thanks]],()=>{if(!nearby(n)||!available()||progress(i)!==2)return;payChapterTwoJob(b.key,b.reward,6500);setProgress(i,3);});return true;}
   return false;
  }
  const gessa='mornay_gessa_tarn',arlis='mornay_arlis_rook',maura='mornay_maura_dell',s=mornay_hoist_errand;
  if(n.id===gessa&&s===0){offer(n,'A Copy of a Copy',[[gessa,'Arlis wants the hoist inspection copied before he will acknowledge the original. Bring it back with his mark and I will pay you 350 gold. The rope is still condemned. Nobody is to lift a load on a promise.']],()=>{
    if(!nearby(n)||!available()||mornay_hoist_errand!==0)return;
    const item=createItem(packet);stats.items.push(item);mornay_hoist_errand=1;syncQuestFlagsToWindow();say(n.name,[[gessa,'Received: Hoist Inspection Packet. Take it to Arlis in the Regional IJC Office.']]);
   });return true;}
  const turns={
   1:{id:arlis,next:2,lines:[[arlis,'This is the inspection. I asked for the covering request. Take it back to Gessa for a statement that she wants me to read it.'],['esla','She paid someone to carry it here. Consider that a clue.']]},
   2:{id:gessa,next:3,lines:[[gessa,'There. “Please read the attached inspection.” I have signed it. Now Maura at the harbour public room must acknowledge that the hoist stands on a quay.'],['esla','We should charge the paper rent. It has visited half the town.']]},
   3:{id:maura,next:4,lines:[[maura,'It does stand on a quay. I can confirm that much. This stamp accepts no responsibility for ropes, loads or Imperial contractors. Return the packet to Gessa.']]},
   4:{id:gessa,next:5,lines:[[gessa,'A marked copy, at last. I will keep it with the condemned rope so nobody can say they never saw either. Received: 350 gold.'],['esla','We have proved that a quay is a quay. A productive afternoon by regional standards.']]},
  };
  const t=turns[s];
  if(t&&n.id===t.id){say(n.name,t.lines,()=>{
    if(!nearby(n)||!available()||mornay_hoist_errand!==s)return;
    if(t.next===5){payChapterTwoJob('hoist',350,2000);stats.items.splice(stats.items.findIndex(i=>i.name===packet),1);}
    mornay_hoist_errand=t.next;syncQuestFlagsToWindow();
   });return true;}
  if(n.id===gessa&&s>0&&s<5){say(n.name,[[gessa,errandNote()]]);return true;}
  return false;
 }
 function eligible(i){const b=MORNAY_REMOVALS[i];return Number.isInteger(i)&&!!b&&available()&&progress(i)===1&&here()===b.mapId&&near(b.x,b.y,56);}
 // The notes are scenery. Only the open collection chest persists.
 const scraps=[
  {mapId:'MAINLAND_C21R7_MAP',x:144,y:400,title:'Freight docket',
   line:'Upper bridge, square (24,8). One contribution to the first-aid chest per crossing party. Coins returned. The men have tried.'},
  {mapId:'MAINLAND_C20R10_MAP',x:272,y:48,title:'Packing slip',
   line:'Bridge scale tested with one full Potion. An empty bottle weighs too little. An Elixir jams the chute. Again.'},
  {mapId:'MAINLAND_C24R9_MAP',x:272,y:208,title:'A pencilled sketch',
   line:'Two brass boot prints beside a chest. Underneath, in a different hand: “Stand in the prints FIRST. Then use it from your pack.”'}
 ];
 const toll=RIDGE_TOLL_CHEST,spare=RIDGE_SUPPLY_CHEST;
 const plate={x:toll.x-TILE,y:toll.y+TILE};
 function onPlate(){
  const p=regionalDerivedLocation();
  return p?.mapId===toll.mapId&&regionalInvariantsHold()&&
   p.localPxX>=plate.x-TILE/2&&p.localPxX<plate.x+TILE/2&&
   p.localPxY>=plate.y-TILE/2&&p.localPxY<plate.y+TILE/2;
 }
 // The arm lies wholly inside the approach, before either kind of seam
 // can engage. The back swings freely for old saves on the far bank.
 function bridgeBlocks(x,y){
  if(toll.opened||x<=15*TILE-COLLISION_RADIUS||x>=15*TILE+COLLISION_RADIUS||y>=2*TILE+COLLISION_RADIUS)return false;
  const p=regionalDerivedLocation();
  return p?.mapId===toll.mapId&&p.localPxX<=15*TILE-COLLISION_RADIUS;
 }
 function offerDeposit(name){
  if(name!=='Potion'||!menu.open||menu.screen!=='main'||toll.opened||!onPlate())return false;
  toggleMenu();
  if(menu.open)return true;
  choose('Bridge collection chest','Leave one Potion',()=>{
   const index=stats.items.findIndex(item=>item.name==='Potion');
   if(index<0||toll.opened||!onPlate())return;
   stats.items.splice(index,1);
   toll.opened=true;
   say('Bridge collection chest',[[null,'The bottle settles into the padded tray. The lid swings up, drawing the barrier with it.'],
    ['esla','A toll that goes where they say it goes. How refreshing.']]);
  });
  return true;
 }
 function inspectBridge(){
  const id=regionalActiveMapId();
  const close=o=>o.mapId===id&&near(o.x/TILE,o.y/TILE);
  const scrap=scraps.find(close);
  if(scrap){say(scrap.title,[[null,scrap.line]]);return true;}
  if(id!==toll.mapId)return false;
  if(close(spare)){
   if(spare.opened)say('Tool chest',[[null,'Only a nest of wood shavings remains.']]);
   else{
    grantItem('Potion');spare.opened=true;
    say('Tool chest',[[null,'A sealed bottle lies among the wood shavings. Found one Potion.']]);
   }
   return true;
  }
  if(!near(plate.x/TILE,plate.y/TILE,60)&&!near(toll.x/TILE,toll.y/TILE,56))return false;
  say('Bridge collection chest',[[null,toll.opened?'The lid is up. The arm is locked clear of the deck.':
   onPlate()?'The brass soles sink under your boots. A narrow slot slides open in the lid.':
   'A chain runs from the striped arm to a small chest. Two boot prints shine on the boards beside it.']]);
  return true;
 }
 function drawBridge(){
  const id=regionalActiveMapId();
  for(const s of scraps)if(s.mapId===id){
   ctx.save();ctx.translate(s.x,s.y);
   ctx.fillStyle='#513327';ctx.fillRect(-3,-10,6,20);ctx.fillRect(-10,-13,20,16);
   ctx.fillStyle='#fbe6a2';ctx.fillRect(-8,-12,16,12);
   ctx.fillStyle='#774729';ctx.fillRect(-5,-9,10,2);ctx.fillRect(-5,-5,7,2);
   ctx.fillStyle='#b33922';ctx.fillRect(4,-4,5,5);ctx.restore();
   drawNPCSpaceHint(s,s.x,s.y);
  }
  if(id!==toll.mapId)return;
  if(!spare.opened)drawChest(spare);
  drawNPCSpaceHint(spare,spare.x,spare.y);
  ctx.save();ctx.translate(plate.x,plate.y);
  ctx.fillStyle='#503523';ctx.fillRect(-14,-14,28,28);
  ctx.fillStyle='#967049';ctx.fillRect(-12,-12,24,24);
  for(const side of [-1,1]){
   const x=side*6-4,y=side*2;
   ctx.fillStyle='#3d281e';ctx.fillRect(x-1,y-9,10,18);
   ctx.fillStyle=toll.opened?'#98d6ae':'#ffcf59';
   ctx.fillRect(x+1,y-9,6,2);ctx.fillRect(x,y-7,8,7);
   ctx.fillRect(x+(side===1?2:0),y,6,2);ctx.fillRect(x+1,y+4,6,4);
  }
  ctx.restore();
  ctx.save();ctx.translate(toll.x,toll.y);
  ctx.fillStyle='#452c21';ctx.fillRect(-13,-10,26,22);ctx.fillRect(10,-12,10,12);
  ctx.fillStyle='#ad5b32';ctx.fillRect(-11,-8,22,18);
  ctx.fillStyle='#e5ac48';ctx.fillRect(-11,2,22,2);ctx.fillRect(-3,0,6,7);
  ctx.fillStyle='#302021';ctx.fillRect(toll.opened?-10:-6,-6,toll.opened?20:12,toll.opened?7:3);
  if(toll.opened){ctx.translate(10,-21);ctx.rotate(Math.PI/2);}
  ctx.fillStyle='#40251d';ctx.fillRect(10,-7,11,60);
  for(let i=0;i<7;i++){ctx.fillStyle=i%2?'#f8deb2':'#bc4330';ctx.fillRect(12,-5+i*8,7,8);}
  ctx.restore();
  drawSpaceInteractionHint(plate.x,toll.y+8,near(plate.x/TILE,plate.y/TILE,60));
 }
 function inspect(){
  if(contracts.inspect()||inspectBridge())return true;
  const board=MORNAY_JOB_BOARD;
  if(here()===board.mapId&&near(board.x,board.y)){
   const later=[],paid=[],pages=mornayCalendar.boardPages(later);
   pages.unshift(...contracts.board(paid));
   if(mornay_hoist_errand===5)paid.push([null,'A Copy of a Copy — paid. 350 gold.']);
   else pages.push([null,mornay_hoist_errand?'A Copy of a Copy — in progress. Check your notebook.':
     'A Copy of a Copy. 350 gold for carrying inspection papers. Ask Gessa, the unloading forewoman on Middle Upper West. No wilderness travel required.']);
   if(two_jorans_stage>=2)paid.push([null,'Two Jorans — paid. 500 gold.']);
   else pages.push([null,two_jorans_stage?'Two Jorans — in progress. Check your notebook.':
     'Two Jorans. The watch offers 500 gold to separate two sets of statements. Ask Anric at the South Mornay Watchhouse, north of the East Gate.']);
   for(const i of [1,0]){
    const b=MORNAY_REMOVALS[i],stage=progress(i);
    if(stage===3){paid.push([null,`${b.title} — paid. ${b.reward} gold.`]);continue;}
    const warning=i===0?'Six rounds before Swallow. Bring explosives. Ask about the supply box at the Old Fort.':'Dangerous removal work. You can retreat.';
    pages.push([null,`${b.title}. ${b.reward} gold. ${stage===2?'Collect from':'Ask'} ${b.name} at ${b.giverPlace}. ${stage===2?'Ground cleared.':warning}`]);
   }
   const will=toastEstate.boardPage();if(will)(toast_stage===3?paid:pages).push(will);
   pages.push(...later,...paid); // Keep the actionable bear notice next to its choice.
   const bear=meatPaw.boardPage();if(bear)pages.push(bear);
   say('Mornay Job Board',pages,bear?()=>meatPaw.boardAction():null);return true;
  }
  const i=MORNAY_REMOVALS.findIndex(b=>here()===b.mapId&&near(b.x,b.y,56));
  if(i<0||progress(i)>=2)return false;
  const b=MORNAY_REMOVALS[i];
  say(b.title,[[null,b.warning]],()=>{
   if(eligible(i))choose(b.title,'Confront the creature',()=>{if(eligible(i))scriptedPartyEncounters.start('mornay_removal',i);});
   else if(here()===b.mapId&&near(b.x,b.y,56))say(b.title,[[null,`A removal notice in Mornay names ${b.name}, at ${b.giverPlace}, as the contact. Agree the job before tackling this creature.`]]);
  });return true;
 }
 function errandNote(){return [null,'Take the Hoist Inspection Packet to Arlis in Mornay Regional IJC Office.','Return to Gessa on Middle Upper West for the covering request.','Take the signed packet to Maura in the Harbour Office public room.','Return the stamped packet to Gessa on Middle Upper West. Fee: 350 gold.','Delivered the marked inspection packet to Gessa. Paid 350 gold. The hoist remains condemned pending proper repairs.'][mornay_hoist_errand];}
 function notes(){
  const result=MORNAY_REMOVALS.flatMap((b,i)=>{const s=progress(i);return s?[{title:b.title,body:s===3?`Removal complete. ${b.name} paid ${b.reward} gold.`:s===2?`Ground cleared. Return to ${b.name} at ${b.giverPlace} for ${b.reward} gold.`:b.directions+` Return to ${b.name} for ${b.reward} gold. ${i===0?'Six full rounds before Swallow defeats the entire party. Bring Sapper Charges. Joran Beck knows about the supply box at the Old Fort. ':''}Prepare for a boss-level fight; retreat is allowed.`}]:[];});
  if(mornay_hoist_errand)result.push({title:'A Copy of a Copy',body:errandNote()});
  return result.concat(contracts.notes());
 }
 function draw(){
  contracts.draw();
  drawBridge();
  const board=MORNAY_JOB_BOARD;
  if(here()===board.mapId){drawNoticeBoardTile((board.x-.5)*TILE,(board.y-.5)*TILE);drawNPCSpaceHint({x:board.x*TILE,y:board.y*TILE},board.x*TILE,board.y*TILE);}
  for(let i=0;i<MORNAY_REMOVALS.length;i++){
   const b=MORNAY_REMOVALS[i];if(here()!==b.mapId||progress(i)>=2)continue;
   ctx.save();ctx.translate(b.x*TILE,b.y*TILE);
   ctx.fillStyle='#75604b';for(const [x,y,w]of [[-34,17,20],[-10,23,26],[22,8,17]])ctx.fillRect(x,y,w,4);
   ctx.scale(.5,.5);ENEMY_SPRITE_DISPATCH[b.enemy].draw(0,0);ctx.restore();
   drawNPCSpaceHint({x:b.x*TILE,y:b.y*TILE},b.x*TILE,b.y*TILE);
  }
 }
 return Object.freeze({contracts,interact,inspect,eligible,notes,invariantErrors,draw,bridgeBlocks,offerDeposit});
})();
