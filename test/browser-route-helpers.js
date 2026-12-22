'use strict';
// Browser fixtures only. Move through the two-column field menu with
// ordinary input, including the short last row and optional Relight action.
function moveFieldCursor(menu, target, press) {
  if (!menu.open || menu.screen !== 'main' || !Number.isInteger(target) || target < 0) {
    throw Error('Field menu option unavailable: ' + target);
  }
  const visited = new Set();
  while (menu.itemCursor !== target) {
    const from = menu.itemCursor;
    if (visited.has(from)) throw Error('Field cursor stuck at ' + from + ' on the way to ' + target);
    visited.add(from);
    const sameRow = Math.floor(from / 2) === Math.floor(target / 2);
    press(sameRow ? (from < target ? 'ArrowRight' : 'ArrowLeft') :
      (from < target ? 'ArrowDown' : 'ArrowUp'));
  }
}

// Spend the checkpoint's actual inventory. Focus a vulnerable enemy first,
// protect the wounded ally and reserve piercing charges for armour.
function chooseRouteAction(view, press, chargeTarget) {
  const v = view();
  const target = v.enemies.filter(e=>e.hp>0).sort((a,b)=>a.hp-b.hp)[0];
  const hurt = v.party.find(m=>m.hp>0 && m.hp<=30);
  const heal = hurt && v.currentAlly.characterId==='lely' && v.inventory.includes('Elixir');
  const reserved = v.reservedInventory.find(i=>i.itemId==='Sapper Charge')?.quantity ?? 0;
  const charge = target.id===chargeTarget && v.inventory.filter(i=>i==='Sapper Charge').length>reserved;
  const item = heal ? 'Elixir' : charge ? 'Sapper Charge' : null;
  const command = item ? 'item' : 'attack';
  for(let n=0;view().selectedCommand!==command;n++) {
    if(n>=v.commands.length) throw Error('Command unavailable: '+command);
    press('ArrowRight');
  }
  press('Enter');
  if(item) {
    const index = view().items.findIndex(i=>i.itemId===item && i.usable);
    if(index<0) throw Error('Item unavailable: '+item);
    for(let n=0;view().itemCursor!==index;n++) {
      if(n>=view().items.length) throw Error('Cannot select '+item);
      press(view().itemCursor<index?'ArrowDown':'ArrowUp');
    }
    press('Enter');
  }
  if(view().phase==='targeting') {
    const id=(heal?hurt:target).instanceId;
    for(let n=0;view().selectedTargetInstanceId!==id;n++) {
      if(n>=view().validTargetIds.length) throw Error('Battle target unavailable: '+id);
      press('ArrowRight');
    }
    press('Enter');
  }
}

function healRouteParty(press) {
  for(const who of ['lely','esla']) {
    const member=()=>persistentParty.getFieldView().members.find(m=>m.characterId===who);
    while(member().hp>0 && member().hp<member().maxHp) {
      const before=member().hp;
      const groups=fieldInventoryGroups();
      const potion=groups.findIndex(g=>g.name==='Potion');
      const index=potion>=0?potion:groups.findIndex(g=>g.name==='Elixir');
      if(index<0) throw Error('No remaining healing item for '+who);
      press('m');
      moveFieldCursor(menu,index,press);
      press('Enter');
      if(menu.screen!=='partyTarget') throw Error('Field item did not open party targeting');
      if(partyFieldMenu.getView().selectedTargetId!==who) press('ArrowDown');
      if(partyFieldMenu.getView().selectedTargetId!==who) throw Error('Missing party target '+who);
      press('Enter');press('m');
      if(member().hp<=before) throw Error('No healing for '+who);
    }
  }
}
