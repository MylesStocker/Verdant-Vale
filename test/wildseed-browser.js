/* Isolated real keyboard and Canvas review; never loaded by production. */
(async()=>{
 const result={checks:[],captures:[],errors:[]};window.requestAnimationFrame=()=>1;
 const check=(ok,name)=>{if(!ok)throw Error(name);result.checks.push(name);};
 window.addEventListener('error',e=>result.errors.push(e.message));
 try{
  const base=document.createElement('base');base.href='/';document.head.append(base);
  const html=await(await fetch('../index.html')).text();
  for(const m of html.matchAll(/<script\s+src="([^"]+\.js)"\s*>\s*<\/script>/g))await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='../'+m[1];s.onload=resolve;s.onerror=reject;document.body.append(s);});
  const key=k=>{window.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{key:k,bubbles:true}));};
  const capture=(name,scale)=>{render();const out=document.createElement('canvas');out.width=512*scale;out.height=480*scale;const c=out.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(canvas,0,0,out.width,out.height);result.captures.push({name:name+'-'+scale+'x',png:out.toDataURL()});};
  const close=()=>{for(let i=0;dialogue.open;i++){check(i<30,'bounded dialogue');render();ctx.font='14px "Courier New", monospace';check(dialogue.pages[dialogue.page].every(s=>ctx.measureText(s).width<=464),'result text fits');key('Enter');}};
  const v=()=>canonicalPartyCombat.getView();
  const press=k=>{partyBattleQuickbloomAnimation.update(v(),10);key(k);};
  const choose=name=>{for(let i=0;v().selectedCommand!==name;i++){check(i<8,'bounded command selection');press('ArrowRight');}press('Enter');};
  for(const scale of [1,2]){
   check(storyCheckpointLab.apply('mq7_lantern_house_ready'),'MQ7 checkpoint');dialogue.open=false;
   grantItem('Wildseed Tonic');let draws=0;Math.random=()=>{draws++;return 0;};
   const before=persistentParty.getMember('esla').atk;
   key('Escape');menu.itemCursor=groupItems().findIndex(g=>g.name==='Wildseed Tonic');key('Enter');
   check(stats.items.some(i=>i.name==='Wildseed Tonic'),'field use leaves bottle');check(persistentParty.getMember('esla').atk===before,'field use does not change stats');capture('field-battle-only',scale);key('Escape');close();menu.open=false;
   canonicalPartyCombat.enter({enemies:['enemy_marsh_wisp'],escape:'fastest_living'});
   const effectiveBefore=v().party[1].effective.atk;
   choose('item');for(let i=0;v().selectedItemId!=='Wildseed Tonic';i++){check(i<40,'bounded item selection');press('ArrowDown');}capture('battle-item',scale);press('Enter');
   check(v().phase==='targeting'&&v().targetSide==='ally','battle ally targeting');press('ArrowRight');check(v().party.find(m=>m.instanceId===v().selectedTargetInstanceId).characterId==='esla','Esla selected');capture('choose-esla',scale);
   check(draws===0,'selection and rendering do not roll');press('Escape');check(draws===0&&stats.items.some(i=>i.name==='Wildseed Tonic'),'cancel preserves bottle and RNG');press('Enter');while(v().party.find(m=>m.instanceId===v().selectedTargetInstanceId).characterId!=='esla')press('ArrowRight');press('Enter');
   choose('attack');press('Enter');check(v().phase==='ready','both actions ready');press('Enter');
   let sawResult=false;
   for(let i=0;v().phase==='playback';i++){
    check(i<100,'bounded replay');const event=v().playbackFrame?.currentEvent;
    if(event?.type==='item'&&event.effect==='growth'){
     check(event.growth.stat==='atk'&&event.growth.amount===1,'exact random result');
     check(v().party[1].effective.atk===effectiveBefore+1,'Esla temporary Attack +1');capture('esla-battle-result',scale);sawResult=true;
    }
    press('Enter');
   }
   check(sawResult,'visible tonic result');check(v().phase==='playback_complete','round acknowledged');press('Enter');Math.random=()=>.5;for(let round=0;v().phase==='awaiting_action';round++){check(round<5,'bounded cleanup fight');while(v().phase==='awaiting_action'){choose('attack');press('Enter');}press('Enter');for(let i=0;v().phase==='playback';i++){check(i<100,'bounded cleanup replay');press('Enter');}if(v().phase==='playback_complete')press('Enter');}check(v().phase==='victory','victory');press('Enter');close();
   check(!canonicalPartyCombat.isActive(),'battle ended');check(persistentParty.getMember('esla').atk===before,'base Attack unchanged');check(!stats.items.some(i=>i.name==='Wildseed Tonic'),'bottle consumed');check(saveGame()&&loadGame(),'save/load after battle');dialogue.open=false;check(persistentParty.getMember('esla').atk===before,'no saved boost');
   canonicalPartyCombat.enter({enemies:['enemy_marsh_wisp'],escape:'fastest_living'});check(v().effects.every(f=>!f.tonic),'next battle has no tonic effects');capture('next-battle-clean',scale);
   for(let round=0;v().phase==='awaiting_action';round++){check(round<5,'bounded second fight');while(v().phase==='awaiting_action'){choose('attack');press('Enter');}press('Enter');for(let i=0;v().phase==='playback';i++){check(i<100,'bounded second replay');press('Enter');}if(v().phase==='playback_complete')press('Enter');}check(v().phase==='victory','second victory');press('Enter');close();
  }
  result.ok=!result.errors.length;
 }catch(e){result.ok=false;result.errors.push(e.stack||String(e));}
 document.getElementById('results').textContent=JSON.stringify(result);
})();
