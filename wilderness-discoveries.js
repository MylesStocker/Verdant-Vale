'use strict';

// Active-map-only optional discoveries. Existing pickup IDs persist completion;
// lock progress and choice receipts are session-only and cost nothing to retry.
const wildernessDiscoveries=(()=>{
 const here=()=>regionalActiveMapId();
 const local=()=>{const p=regionalPlayerWorldPoint();return p?regionWorldPxToLocal(p.regionId,p.worldPxX,p.worldPxY):null;};
 let serial=0;
 function available(i){
  const d=Number.isInteger(i)&&WILDERNESS_DISCOVERIES[i],p=local();
  return !!d&&!!(d.enemies||d.tradeItems||d.puzzle)&&here()===d.mapId&&!!p&&
   !PICKUP_REGISTRY[d.id].picked&&Math.hypot(p.localPxX-(d.col*32+16),p.localPxY-(d.row*32+16))<TALK_RADIUS;
 }
 // The combat receipt owner must only accept actual combat discoveries.
 const eligible=i=>available(i)&&!!WILDERNESS_DISCOVERIES[i].enemies;
 function start(i){
  if(!eligible(i)||canonicalPartyCombat.isActive()||combat.active)return false;
  return scriptedPartyEncounters.start('wilderness_discovery',i);
 }
 function inspect(){
  const i=WILDERNESS_DISCOVERIES.findIndex((d,i)=>available(i));if(i<0)return false;
  const d=WILDERNESS_DISCOVERIES[i],attempt=++serial,inventory=stats.items;
  const valid=()=>attempt===serial&&stats.items===inventory&&available(i)&&!canonicalPartyCombat.isActive()&&!combat.active;
  const collect=(name,text)=>{grantItem(name);PICKUP_REGISTRY[d.id].picked=true;openDialogue(d.title,[[text]]);};
  function offer(title,options,callbacks){
   if(!valid())return;
   let used=false;
   choice.title=title;choice.options=options;choice.cursor=0;
   choice.callbacks=callbacks.map(fn=>function take(){
    if(used||!valid()||!choice.callbacks.includes(take))return;
    used=true;fn();
   });
   choice.open=true;
  }
  function lock(step){
   offer('River lock: catch '+(step+1)+' of 3',[...d.puzzle.symbols,'Leave it alone'],[
    ...d.puzzle.symbols.map((_,n)=>()=>{
     if(n!==d.puzzle.order[step]){
      openDialogue(d.title,[['The catches spring back. Nothing is damaged. Read the scratched instruction and try again.']]);
     }else if(step===d.puzzle.order.length-1)collect(d.name,d.winText);
     else lock(step+1);
    }),()=>{}
   ]);
  }
  const showChoices=()=>{
   if(!valid())return;
   if(d.tradeItems){
    offer(d.title,['Offer Mushroom Wine','Leave it alone'],[()=>{
     // Prefer a cup; never take a case or an equipped gift bottle.
     const index=d.tradeItems.map(name=>stats.items.findIndex(it=>it.name===name)).find(n=>n>=0);
     if(index===undefined){openDialogue(d.title,[[d.missingText]]);return;}
     stats.items.splice(index,1);collect(d.name,d.winText);
    },()=>{}]);
   }else if(d.puzzle){
    offer(d.title,['Try the catches','Leave it alone'],[()=>lock(0),()=>{}]);
   }else{
    offer(d.title,[d.risk,...(d.safe?[d.safe]:[]),'Leave it alone'],[
     ()=>start(i),...(d.safe?[()=>collect(d.safeItem,d.safeText)]:[]),()=>{}
    ]);
   }
  };
  openDialogue(d.title,[[d.text]],[showChoices]);
  return true;
 }
 return Object.freeze({eligible,inspect,startNearby(){const i=WILDERNESS_DISCOVERIES.findIndex((d,i)=>eligible(i));return i>=0?start(i):false;}});
})();
