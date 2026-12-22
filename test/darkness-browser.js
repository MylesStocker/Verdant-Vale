/* Real Canvas + DOM keyboard expedition. Fixture setup is explicit; no production load. */
(async()=>{
 const result={checks:[],captures:[],errors:[]};window.requestAnimationFrame=()=>1;
 const check=(ok,name)=>{if(!ok)throw Error(name);result.checks.push(name);};
 window.addEventListener('error',e=>result.errors.push(e.message));
 try{
  const base=document.createElement('base');base.href='/';document.head.append(base);
  const html=await(await fetch('../index.html')).text();
  for(const m of html.matchAll(/<script\s+src="([^"]+\.js)"\s*>\s*<\/script>/g))await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='../'+m[1];s.onload=resolve;s.onerror=reject;document.body.append(s);});
  const key=(key,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key,bubbles:true}));
  const press=k=>{key(k,true);key(k,false);};
  const frames=n=>{for(let i=0;i<n;i++)update(1/60);};
  const hold=(k,n)=>{key(k,true);frames(n);key(k,false);};
  const capture=(name,scale)=>{render();const out=document.createElement('canvas');out.width=512*scale;out.height=480*scale;const c=out.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(canvas,0,0,out.width,out.height);result.captures.push({name:name+'-'+scale+'x',png:out.toDataURL()});};
  const dismiss=()=>{for(let i=0;dialogue.open;i++){check(i<60,'bounded dialogue');press('Enter');}};
  const fuel=()=>carriedLight.serialize().remainingFuel;
  const relight=()=>{
   const before=fuel();
   check(!carriedLight.serialize().lit && before>20,'Extinguished torch available');
   press('m');moveFieldCursor(menu,fieldInventoryGroups().findIndex(g=>g.name==='Relight Torch'),press);
   press('Enter');press('m');
   check(!menu.open && carriedLight.serialize().lit && fuel()===before-20,'Relighting costs 20 fuel via Items');
   return fuel();
  };
  const until=(k,map)=>{key(k,true);try{for(let n=0;mapIdForRef(activeMap)!==map;n++){check(n<250,'bounded stairs '+map+' from '+mapIdForRef(activeMap)+' '+player.x+','+player.y+' owners '+activityOwnership.active());frames(1);}}finally{key(k,false);}combat.cooldown=999999;};
  const fight=()=>{
   const view=()=>canonicalPartyCombat.getView();
   for(let n=0;view().active;n++){
    check(n<200,'bounded ordinary fight');
    const v=view();
    if(v.phase==='awaiting_action'&&v.selectedCommand!=='attack')press('ArrowRight');else press('Enter');
    frames(90);
   }
   dismiss();
  };
  for(const scale of [1,2]){
   check(storyCheckpointLab.apply('mq5_mornay_report_ready'),'coherent existing party checkpoint');dismiss();
   canvas.style.width=512*scale+'px';canvas.style.height=480*scale+'px';
   // Inventory test supplies; geometry, enemies and combat stats remain authored.
   grantItem('Torch');grantItem('Torch');
   check(debugWarpToDestination('dungeon:entrance',7,2).success,'existing entrance warp');combat.cooldown=999999;
   until('ArrowUp','DUNGEON_MAP');worldToastTimer=0;capture('entrance-unlit',scale);check(fuel()===0,'unlit entry');
   press('Escape');moveFieldCursor(menu,fieldInventoryGroups().findIndex(g=>g.name==='Torch'),press);press('Enter');check(fuel()===250,'field menu lights torch');capture('torch-items',scale);press('Escape');
   hold('ArrowUp',80);worldToastTimer=0;capture('central-floor-lit',scale);
   const pause=fuel();press('Escape');frames(180);capture('menu-pauses',scale);check(fuel()===pause,'menu conserves');press('Escape');
   // Reach the ordinary north stairs, then return: lower floor now continues darkness.
   hold('ArrowUp',80);hold('ArrowRight',16);until('ArrowUp','DUNGEON2_MAP');
   const lower=fuel();capture('lower-floor-dark',scale);until('ArrowUp','DUNGEON_MAP');check(fuel()===lower-18/32,'lower floor walks spend fuel, landing does not');
   hold('ArrowLeft',16);hold('ArrowDown',80);
   check(saveGame(),'save fractional fuel');const saved=fuel();hold('ArrowRight',5);check(loadGame(),'load fractional fuel');capture('load-dialogue',scale);dismiss();check(fuel()===saved,'exact saved fuel');
   // Ordinary random encounter while walking. Controlled RNG chooses a normal
   // floor encounter; combat commands below use keyboard and the shared engine.
   const random=Math.random;Math.random=()=>.01;combat.cooldown=0;
   key('ArrowRight',true);for(let i=0;!canonicalPartyCombat.isActive();i++){check(i<32,'walking encounter');frames(1);}key('ArrowRight',false);
   Math.random=()=>.5;capture('normal-combat',scale);const battleFuel=fuel();fight();Math.random=random;check(fuel()===battleFuel,'battle and return conserve');combat.cooldown=999999;
   // Burn the original full budget by accepted keyboard walking, not a state edit.
   // Existing debug placement centres the exercise and itself charges nothing.
   const beforeWarp=fuel();check(debugWarpToDestination('dungeon:f1',7,7).success,'exercise warp');check(fuel()===beforeWarp,'warp conserves');combat.cooldown=999999;
   for(let i=0;fuel()>0;i++){
    check(i<100,'finite 250-step endurance walk');hold('ArrowRight',80);hold('ArrowLeft',80);
    if(fuel()>0&&fuel()<=50&& !result.checks.includes('low capture '+scale)){capture('low-fuel',scale);result.checks.push('low capture '+scale);}
   }
   capture('burned-out',scale);const px=player.x;hold('ArrowLeft',8);check(player.x<px,'unlit can still walk');hold('ArrowRight',8);
   hold('ArrowLeft',52);press('Enter');check(dialogue.open&&dialogue.name==='Wen','nearby unlit interaction');capture('unlit-conversation',scale);frames(180);check(fuel()===0,'dialogue keeps exhausted light');dismiss();hold('ArrowRight',52);
   hold('ArrowDown',80);until('ArrowDown','DUNGEON_ENTRANCE_MAP');capture('retreated-unlit',scale);
   // A second light stays put away during hall movement and resumes underground.
   press('Escape');moveFieldCursor(menu,fieldInventoryGroups().findIndex(g=>g.name==='Torch'),press);press('Enter');press('Escape');check(fuel()===250,'replacement torch');hold('ArrowDown',16);hold('ArrowUp',16);check(fuel()===250,'daylit hall conserves');until('ArrowUp','DUNGEON_MAP');hold('ArrowUp',16);check(fuel()===249,'dark walking resumes');
   // Rollout review: lit Gallery stairhead -> dark inner room -> lit return.
   check(debugWarpToDestination('special:sunken_gallery',14,4).success,'Gallery fixture');combat.cooldown=999999;const hallFuel=fuel();capture('gallery-stairhead-lit',scale);
   until('ArrowRight','SUNKEN_GALLERY_R4C1');check(fuel()===hallFuel,'Gallery landing conserves');const galleryFuel=relight();
   hold('ArrowRight',4);check(fuel()===galleryFuel-8/TILE,'inner Gallery spends walking fuel');worldToastTimer=0;capture('gallery-inner-dark',scale);until('ArrowLeft','SUNKEN_GALLERY_MAP');
   // Existing cave entrance and return, through ordinary controls.
   check(debugWarpToDestination('outdoor:FEN_RUIN_RISE_MAP',8,5).success,'ruin fixture');const caveFuel=fuel();until('ArrowUp','FEN_CAVE_DESCENT_MAP');check(fuel()===caveFuel,'cave landing conserves');
   const relitFuel=relight();capture('cave-descent-dark',scale);until('ArrowDown','FEN_RUIN_RISE_MAP');
   check(fuel()<relitFuel&&!carriedLight.serialize().lit,'cave departure spends walking fuel and extinguishes');
   // The first horror threshold changes presentation without using torch fuel.
   check(debugWarpToDestination('dungeon:f8',1,7).success,'Drowned Chamber fixture');combat.cooldown=999999;worldToastTimer=0;capture('drowned-chamber-dark',scale);until('ArrowLeft','DUNGEON8_WEST_MAP');frames(1);
   check(dialogue.open&&south_ruins_unexplained_light_seen,'first horror arrival');capture('horror-unexplained-light',scale);const horrorFuel=fuel();dismiss();check(saveGame()&&loadGame(),'horror receipt save/load');dismiss();frames(1);check(!dialogue.open,'notice does not replay after load');capture('horror-room-lit',scale);until('ArrowRight','DUNGEON8_MAP');check(fuel()===horrorFuel,'horror walking conserves');until('ArrowLeft','DUNGEON8_WEST_MAP');frames(1);check(!dialogue.open,'notice does not replay on re-entry');
  }
  result.ok=!result.errors.length;
 }catch(e){result.ok=false;result.errors.push(e.stack||String(e));}
 document.getElementById('results').textContent=JSON.stringify(result);
})();
