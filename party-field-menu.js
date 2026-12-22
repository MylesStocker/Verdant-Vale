'use strict';

// Shared two-column field inventory. Offsets are flat indices aligned to rows;
// deriving a viewport is read-only, while input owns cursor reconciliation.
const fieldInventoryGrid = (() => {
  const columns=2, visible=8;
  const view=(total,cursor=menu.itemCursor,offset=menu.scrollOffset)=>{
    cursor=Math.max(0,Math.min(cursor,total-1));
    const maxOffset=Math.max(0,Math.ceil(total/columns)*columns-visible);
    offset=Math.max(0,Math.min(Math.floor(offset/columns)*columns,maxOffset));
    if(cursor<offset)offset=Math.floor(cursor/columns)*columns;
    if(cursor>=offset+visible)offset=Math.floor(cursor/columns)*columns-visible+columns;
    return {cursor,offset};
  };
  const reconcile=total=>{
    const v=view(total);menu.itemCursor=v.cursor;menu.scrollOffset=v.offset;
  };
  const move=(key,total)=>{
    const direction={ArrowUp:'up',w:'up',W:'up',ArrowDown:'down',s:'down',S:'down',
      ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right'}[key];
    if(!direction)return false;
    reconcile(total);
    let cursor=menu.itemCursor;
    if(direction==='up'&&cursor>=columns)cursor-=columns;
    if(direction==='down'&&Math.floor(cursor/columns)<Math.floor((total-1)/columns))cursor=Math.min(total-1,cursor+columns);
    if(direction==='left'&&cursor%columns)cursor--;
    if(direction==='right'&&cursor%columns===0&&cursor+1<total)cursor++;
    menu.itemCursor=cursor;reconcile(total);return true;
  };
  return Object.freeze({view,reconcile,move});
})();

// A carried, extinguished torch is not a second inventory item. This field-only
// action reuses its remaining fuel; shops and combat keep the real grouped bag.
function fieldInventoryGroups() {
  const groups=groupItems(),light=carriedLight.serialize();
  if(light.source&&light.remainingFuel>0&&!light.lit)groups.push({name:'Relight Torch',item:{name:'Relight Torch',type:'field'},count:1});
  return groups;
}

// Shared cell rendering keeps quantities separate and shows the complete
// selected name/stat description beneath the grid, rather than in its neighbour.
function drawFieldInventoryGrid(entries,firstY,detailY) {
  const v=fieldInventoryGrid.view(entries.length),x0=62,cellWidth=194;
  const fit=(s,width)=>{
    s=String(s);if(ctx.measureText(s).width<=width)return s;
    while(s.length&&ctx.measureText(s+'…').width>width)s=s.slice(0,-1);
    return s+'…';
  };
  entries.slice(v.offset,v.offset+8).forEach((entry,i)=>{
    const x=x0+(i%2)*cellWidth,y=firstY+Math.floor(i/2)*20,chosen=v.offset+i===v.cursor;
    if(chosen){ctx.fillStyle='#102c38';ctx.fillRect(x-2,y-14,cellWidth-6,18);}
    ctx.font=(chosen?'bold ':'')+'12px "Courier New", monospace';
    ctx.fillStyle=entry.enabled===false?'#53646a':chosen?'#e0f0e8':'#d8e4d0';
    if(chosen)ctx.fillText('▶',x,y);
    const quantity=entry.count>1?'×'+entry.count:'';
    const quantityWidth=quantity?ctx.measureText(quantity).width+6:0;
    ctx.fillText(fit(entry.label,cellWidth-24-quantityWidth),x+14,y);
    if(quantity)ctx.fillText(quantity,x+cellWidth-10-ctx.measureText(quantity).width,y);
  });
  ctx.font='10px "Courier New", monospace';ctx.fillStyle='#4a8898';
  if(v.offset>0)ctx.fillText('▲',424,firstY-20);
  if(v.offset+8<entries.length)ctx.fillText('▼',440,firstY-20);
  const current=entries[v.cursor];
  if(current){ctx.font='11px "Courier New", monospace';ctx.fillStyle='#8aacaa';
    ctx.fillText(fit(current.detail||current.label,388),x0,detailY);}
}

// Navigation only. Persistent character records, inventory and equipment never
// live here; every read/mutation goes through persistentParty.
const partyFieldMenu = (() => {
  let selectedId='lely', pendingItem=null, targetId=null, unequipCursor=0;
  const memberScreens=['partyTarget','partyUnequip','partyStatus'];
  const equipmentSlots=Object.freeze([
    Object.freeze({id:'weapon',label:'Weapon'}),Object.freeze({id:'armor',label:'Armor'}),
    Object.freeze({id:'shield',label:'Shield'}),Object.freeze({id:'accessory',label:'Accessory'}),
  ]);
  const rowCount=()=>fieldInventoryGroups().length+4;
  const clampMain=()=>fieldInventoryGrid.reconcile(rowCount());
  const reset=()=>{selectedId='lely';pendingItem=null;targetId=null;unequipCursor=0;};
  const targets=()=>pendingItem ? persistentParty.fieldItemTargets(pendingItem) : [];
  const selected=members=>members.find(m=>m.characterId===selectedId)||members.find(m=>m.characterId==='lely')||members[0];
  const reconcile=members=>{selectedId=selected(members).characterId;};
  const moveId=(current,members,delta,valid=members.map(m=>m.characterId))=>{
    const ids=members.filter(m=>valid.includes(m.characterId)).map(m=>m.characterId);
    if(!ids.length)return current;
    const at=ids.indexOf(current);
    return ids[((at<0?0:at)+delta+ids.length)%ids.length];
  };
  const getView=()=>{
    const party=persistentParty.getFieldView(),current=selected(party.members);
    return Object.freeze({...party,screen:menu.screen,selectedId:current.characterId,pendingItem,selectedTargetId:targetId,
      validTargets:Object.freeze(menu.screen==='partyTarget'?targets():[]),
      unequipCursor,
      unequipSlots:Object.freeze(equipmentSlots.map(slot=>Object.freeze({...slot,itemId:current.equipment[slot.id],enabled:current.equipment[slot.id]!==null})))});
  };
  const handleInput=e=>{
    const party=persistentParty.getView();
    if(!menu.open||party.members.length<2)return false;
    if(activityOwnership.combatPreparationConflicts(false).length)return true;
    // Reuse the outer physical-key latch; native repeats also fail closed.
    if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return true;
    if(dialogue.open||choice.open||shop.open||seraLioraCutscene.active||combat.active||
        combatPlayerState.hasParty()||persistentParty.isCombatPending()||fishing.active||
        galleryReceiverEncounter.isLocked()||continentMap.open||accordPanel.open)return true;
    if(!['main',...memberScreens].includes(menu.screen))return false; // original save/notebook handlers
    reconcile(party.members);
    const key=e.key,confirm=key==='Enter'||key===' ',cancel=['Escape','b','B','m','M'].includes(key);
    const up=key==='ArrowUp'||key==='w',down=key==='ArrowDown'||key==='s';
    const left=key==='ArrowLeft'||key==='a',right=key==='ArrowRight'||key==='d';
    const previous=key==='l'||key==='L',next=key==='r'||key==='R';
    if(confirm||cancel||up||down||left||right||previous||next)e.preventDefault();
    if(menu.screen==='main'){
      clampMain();
      if(fieldInventoryGrid.move(key,rowCount()))e.preventDefault();
      else if(previous||next)selectedId=moveId(selectedId,party.members,next?1:-1);
      else if(cancel)toggleMenu();
      else if(key==='n'||key==='N'){e.preventDefault();menu.screen='notebook';menu.notebookOffset=0;menu.notebookCursor=0;}
      else if(confirm){
        const groups=fieldInventoryGroups(),entry=groups[menu.itemCursor],extra=menu.itemCursor-groups.length;
        if(entry && mornayJobs.offerDeposit(entry.name))return true;
        if(entry && entry.item.type==='field'){
          carriedLight.use(entry.name);clampMain();
        }else if(entry){
          const valid=persistentParty.fieldItemTargets(entry.name);
          if(valid.length){pendingItem=entry.name;targetId=valid[0];menu.screen='partyTarget';}
        }else if(extra===0)manualSlotPicker.openField('save');
        else if(extra===1)manualSlotPicker.openField('load');
        else if(extra===2){menu.screen='partyUnequip';unequipCursor=0;}
        else if(extra===3)menu.screen='partyStatus';
      }
    }else if(menu.screen==='partyTarget'){
      if(cancel){menu.screen='main';pendingItem=null;targetId=null;}
      else if(up||down||left||right)targetId=moveId(targetId,party.members,down||right?1:-1,targets());
      else if(confirm && targets().includes(targetId) && groupItems().some(g=>g.name===pendingItem)){
        persistentParty.useFieldItem(targetId,pendingItem);pendingItem=null;targetId=null;menu.screen='main';clampMain();
      }
    }else if(menu.screen==='partyStatus'){
      if(previous||next)selectedId=moveId(selectedId,party.members,next?1:-1);
      else if(cancel)menu.screen='main';
    }else if(menu.screen==='partyUnequip'){
      if(cancel)menu.screen='main';
      else if(previous||next)selectedId=moveId(selectedId,party.members,next?1:-1);
      else if(up||down)unequipCursor=Math.max(0,Math.min(equipmentSlots.length-1,unequipCursor+(down?1:-1)));
      else if(confirm&&selected(party.members).equipment[equipmentSlots[unequipCursor].id]!==null)
        persistentParty.unequipFieldEquipment(selectedId,equipmentSlots[unequipCursor].id);
    }
    return true;
  };
  return Object.freeze({reset,getView,handleInput});
})();

// Draw only the inside of drawMenu's unchanged frame. Save/load overlays and
// Notebook retain their established renderer. No UI owns mutable member copies.
function drawPartyFieldMenu() {
  const v=partyFieldMenu.getView(),CX=62,W=388;
  if(!menu.open||v.members.length<2)return;
  const text=(s,x,y,color='#d8e4d0',size=13,bold=false)=>{
    ctx.fillStyle=color;ctx.font=(bold?'bold ':'')+size+'px "Courier New", monospace';ctx.fillText(s,x,y);
  };
  const rule=y=>{ctx.fillStyle='#1e3040';ctx.fillRect(CX,y,W,1);};
  const label=(s,y)=>text(s,CX,y,'#5a8898',11,true);
  const status=m=>[...(m.hp===0?['Fallen']:[]),...m.statuses.map(s=>({poison:'Poison',muddied:'Muddied',slither:'Slither',cursed:'Curse',burn:'Burn',dazzled:'Dazzle',sudden_spots:'Sudden Spots'})[s]||s)].join(' · ')||'Normal';
  const fit=(value,max)=>{const s=String(value);return s.length>max?s.slice(0,max-1)+'…':s;};
  const row=(m,y,highlight=false,valid=true)=>{
    if(highlight){ctx.fillStyle='#102c38';ctx.fillRect(CX-4,y-18,W+8,48);}
    text(m.name,CX+14,y,valid?'#e0e8e0':'#53646a',15,true);
    if(highlight)text('▶',CX,y,'#8ac8d8',12,true);
    text('Lv. '+m.level,CX+124,y,'#6abcac',12,true);
    text(fit(status(m),26),CX+194,y,m.hp===0?'#d07050':'#c8a840',11);
    text('HP',CX+14,y+20,'#8aacaa',11,true);
    const filled=Math.round(15*m.hp/m.maxHp);
    for(let i=0;i<15;i++){ctx.fillStyle=i>=filled?'#112820':m.hp/m.maxHp<=.25?'#a06820':'#4a9a62';ctx.fillRect(CX+42+i*9,y+11,7,9);}
    text(m.hp+' / '+m.maxHp,CX+192,y+20,'#9ab8aa',12);
  };
  const hint=s=>text(s,CX,452,'#3a6878',10,true);
  const selected=v.members.find(m=>m.characterId===v.selectedId),selectedIndex=v.members.indexOf(selected);
  if(['partyUnequip','partyStatus'].includes(v.screen)){
    label(v.screen==='partyUnequip'?'UNEQUIP':'STATUS',76);rule(81);row(selected,106);
    const progress=selected.progression;
    text(progress.nextLevelXp===null?'XP '+selected.xp+' MAX':'XP '+selected.xp+' · NEXT '+progress.progress+'/'+progress.required,CX+14,151,'#6a9ab8',11);
    ['atk','def','spd'].forEach((key,i)=>{
      text(key.toUpperCase()+' '+selected.effective[key],CX+i*125,177,'#d8e4d0',13,true);
    });
    rule(190);
    v.unequipSlots.forEach((slot,i)=>{
      const y=211+i*22,chosen=v.screen==='partyUnequip'&&i===v.unequipCursor;
      if(chosen)text('▶',CX,y,'#8ac8d8',13,true);
      text(slot.label,CX+(chosen?16:0),y,slot.enabled?'#6a9898':'#53646a',12,chosen);
      text(fit(slot.itemId||'Empty',34),CX+110,y,slot.enabled?'#d8e4d0':'#53646a',12);
    });
    if(v.screen==='partyUnequip'){
      rule(301);text('Returns the selected item to shared inventory.',CX,324,'#6a9898',11);
      hint('↑↓ slot · ENTER unequip · L/R member · B back');
    }else{
      rule(301);text('Base ATK '+selected.atk+'  DEF '+selected.def+'  SPD '+selected.spd,CX,324,'#6a9898',12);
      text(fit(status(selected),42),CX,348,selected.hp===0?'#d07050':'#9ab8aa',12);
      hint('L/R member · B / ESC back');
    }
    return;
  }
  const targeting=v.screen==='partyTarget';
  if(targeting){
    label('USE '+v.pendingItem,76);rule(81);
    v.members.forEach((m,i)=>row(m,108+i*54,m.characterId===v.selectedTargetId,v.validTargets.includes(m.characterId)));
    text('Select a character.',CX,302,'#8aacaa',13);
    text('In bag: '+v.inventory.filter(id=>id===v.pendingItem).length,CX,328,'#6a9898',12);
    const item=ITEM_REGISTRY[v.pendingItem],target=v.members.find(m=>m.characterId===v.selectedTargetId);
    if(target&&['weapon','armor','shield','accessory'].includes(item?.type)){
      const preview=persistentParty.previewEquipment(target.characterId,v.pendingItem);
      text(['atk','def','spd'].map(k=>k.toUpperCase()+' '+target.effective[k]+' → '+preview.effective[k]).join('  '),CX,354,'#9ab8aa',11);
      const old=ITEM_REGISTRY[target.equipment[item.type]],changes=[];
      for(const [property,label]of [['preventsPoison','poison'],['preventsCursed','curse']]){
        if(!!old?.[property]!==!!item[property])changes.push((item[property]?'Gain ':'Lose ')+label+' ward');
      }
      if(changes.length)text(changes.join(' · '),CX,378,'#c8a840',11);
    }
    hint('↑↓ select · ENTER confirm · B / ESC back');return;
  }
  text(selected.name.toUpperCase()+' '+(selectedIndex+1)+'/'+v.members.length,CX,76,'#e0e8e0',15,true);
  text('L/R member',CX+292,76,'#3a6878',10,true);rule(84);
  text('Lv. '+selected.level,CX,104,'#6abcac',12,true);text('Status  '+fit(status(selected),33),CX+92,104,selected.hp===0?'#d07050':'#c8a840',11);
  text('HP',CX,128,'#8aacaa',11,true);
  const hpFilled=Math.round(15*selected.hp/selected.maxHp);
  for(let i=0;i<15;i++){ctx.fillStyle=i>=hpFilled?'#112820':selected.hp/selected.maxHp<=.25?'#a06820':'#4a9a62';ctx.fillRect(CX+28+i*9,117,7,9);}
  text(selected.hp+' / '+selected.maxHp,CX+176,128,'#9ab8aa',11);
  text('XP',CX,151,'#5a8898',11,true);
  const prog=selected.progression,progLabel=prog.nextLevelXp===null?'XP '+selected.xp+' · MAX':'XP '+selected.xp+' · NEXT '+prog.progress+'/'+prog.required;
  const xpFraction=prog.nextLevelXp===null?1:Math.min(1,prog.progress/prog.required);
  ctx.fillStyle='#0a1a24';ctx.fillRect(CX+28,140,135,8);ctx.fillStyle=prog.nextLevelXp===null?'#5a8a6a':'#4878a8';ctx.fillRect(CX+28,140,Math.round(135*xpFraction),8);
  text(progLabel,CX+176,151,'#6a9ab8',10);
  ['atk','def','spd'].forEach((key,i)=>text(key.toUpperCase()+' '+selected.effective[key],CX+i*126,176,'#d8e4d0',13,true));
  rule(187);label('EQUIPMENT',202);
  Object.entries(selected.equipment).forEach(([slot,id],i)=>{
    text(slot[0].toUpperCase()+slot.slice(1),CX,221+i*18,'#6a9898',11);
    text(fit(id||'[ empty ]',34),CX+94,221+i*18,id?'#d8e4d0':'#2e5252',11);
  });
  text('● '+v.gold+' g',CX,296,'#c8a830',11,true);text('Day '+day,CX+260,296,'#8a9aac',11);
  rule(304);label('ITEMS',320);
  const groups=fieldInventoryGroups(),extras=['[ Save Game ]','[ Load Game ]','[ Unequip ]','[ Status ]'];
  const entries=[...groups.map(g=>({label:g.name,count:g.count,detail:g.name+' '+itemStatParen(g.item),enabled:g.item.type==='field'?carriedLight.canUse(g.name):persistentParty.fieldItemTargets(g.name).length>0})),...extras.map(label=>({label,enabled:true}))];
  drawFieldInventoryGrid(entries,341,427);
  hint('↑↓←→ items · ENTER use · N notebook · L/R member');
  text('[ M / ESC ]',CX+300,468,'#3a6878',10,true);
}
