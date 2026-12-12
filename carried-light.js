'use strict';

let south_ruins_unexplained_light_seen=false;

// One exploration-party owner. No render/camera/cache values enter saves.
const CARRIED_LIGHT_SOURCES=Object.freeze({torch:Object.freeze({item:'Torch',fuel:250,radiusTiles:5,lowFraction:.2})});
const MAP_LIGHTING_PROFILES=Object.freeze({dark:Object.freeze({unlitRadiusTiles:1.5,softEdge:.35})});
const carriedLight=(()=>{
  let state={source:null,remainingFuel:0,lit:false};
  const serialize=()=>Object.freeze({...state});
  function prepareLoad(value) {
    if(value===undefined)return {source:null,remainingFuel:0,lit:false}; // pre-prototype v5 save
    if(!value||typeof value!=='object'||Array.isArray(value)||!['remainingFuel,source','lit,remainingFuel,source'].includes(Object.keys(value).sort().join(',')))throw Error('Invalid carried light');
    const {source,remainingFuel}=value;
    const lit=Object.hasOwn(value,'lit')?value.lit:source!==null; // existing v5 torches were implicitly lit
    if(typeof lit!=='boolean'||source===null&&lit)throw Error('Invalid lit state');
    if(!Number.isFinite(remainingFuel)||remainingFuel<0)throw Error('Invalid light fuel');
    if(source===null){if(remainingFuel!==0)throw Error('Fuel without a light source');}
    else if(typeof source!=='string'||!Object.hasOwn(CARRIED_LIGHT_SOURCES,source)||remainingFuel<=0||remainingFuel>CARRIED_LIGHT_SOURCES[source].fuel)throw Error('Invalid light source/fuel');
    return {source,remainingFuel,lit};
  }
  const reset=()=>{state={source:null,remainingFuel:0,lit:false};};
  const commitLoad=value=>{state=prepareLoad(value);};
  const profile=mapId=>MAP_LIGHTING_PROFILES[MAP_METADATA[mapId]?.lightingProfile]||null;
  const hasFuel=()=>state.source!==null&&state.remainingFuel>0;
  const usable=()=>hasFuel()&&state.lit;
  const fieldIdle=()=>!activityOwnership.conflicts(['menu']).length&&persistentParty.hasLivingMember();
  const sourceForItem=item=>Object.keys(CARRIED_LIGHT_SOURCES).find(id=>CARRIED_LIGHT_SOURCES[id].item===item);
  const canUse=item=>fieldIdle()&&(item==='Relight Torch'?hasFuel()&&!state.lit:
    !!sourceForItem(item)&&!hasFuel()&&stats.items.some(i=>i.name===item));
  function extinguish() {
    if(!usable())return false;
    state={...state,lit:false};return true;
  }
  function leaveDarkArea(fromId,toId) {
    if(profile(fromId)&&!profile(toId)&&extinguish())showWorldToast('Torch put out. Relight it from Items.');
  }
  function use(item) {
    if(!canUse(item))return false;
    if(item==='Relight Torch'){
      const remaining=state.remainingFuel-20;
      if(remaining<=0){reset();showWorldToast('Too little fuel remains. Light a fresh torch.');}
      else {state={...state,remainingFuel:remaining,lit:true};showWorldToast('Torch relit. Used 20 steps of fuel.');}
      return true;
    }
    const source=sourceForItem(item),index=stats.items.findIndex(i=>i.name===item);
    stats.items.splice(index,1);state={source,remainingFuel:CARRIED_LIGHT_SOURCES[source].fuel,lit:true};
    showWorldToast('Torch lit. Leaving darkness puts it out.');return true;
  }
  function walked(mapId,distancePx,litOnDeparture=state.lit) {
    if(!profile(mapId)||!hasFuel()||!litOnDeparture||activityOwnership.conflicts([]).length||!Number.isFinite(distancePx)||distancePx<=0)return;
    const before=state.remainingFuel,spec=CARRIED_LIGHT_SOURCES[state.source];
    const remaining=Math.max(0,before-distancePx/TILE);
    if(remaining===0){reset();showWorldToast('Torch burned out. Light another from Items.');}
    else {
      state={...state,remainingFuel:remaining};
      if(before>spec.fuel*spec.lowFraction&&remaining<=spec.fuel*spec.lowFraction)showWorldToast('Your torch is running low.');
    }
  }
  // Arrival is a simulation event, never a render/placement side effect. One
  // saved observation covers the entire lit horror branch, including deep rooms.
  function noticeArrival() {
    if(south_ruins_unexplained_light_seen ||
       MAP_METADATA[mapIdForRef(activeMap)]?.lightingArrivalNotice!=='south_ruins_unexplained' ||
       activityOwnership.conflicts([]).length)return false;
    south_ruins_unexplained_light_seen=true;
    openDialogue('',[
      ['There are no lamps here, and no cracks admitting daylight. Yet every surface is plainly visible.'],
      ['The room is inexplicably lit. You cannot tell where the light comes from.']
    ]);
    return true;
  }
  // Rendering returns early in combat/Labs; the owner check also protects direct
  // calls during temporary story contexts. Menus/dialogue still see the dark world.
  const visible=()=>!!profile(mapIdForRef(activeMap))&&!activityOwnership.conflicts(['menu','dialogue','choice','shop','debug','warp','atlas','accord']).length;
  function drawOverlay(point) {
    if(!visible())return;
    const p=profile(mapIdForRef(activeMap));
    const radius=(usable()?CARRIED_LIGHT_SOURCES[state.source].radiusTiles:p.unlitRadiusTiles)*TILE;
    // point is supplied by the renderer AFTER its actual world-to-screen transform.
    const x=Math.round(point.x),y=Math.round(point.y)-12;
    ctx.save();const gradient=ctx.createRadialGradient(x,y,radius*(1-p.softEdge),x,y,radius);
    gradient.addColorStop(0,'rgba(0,0,0,0)');gradient.addColorStop(1,'rgba(0,0,0,1)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.restore();
  }
  function drawIndicator() {
    if(!visible())return;
    ctx.save();ctx.fillStyle='rgba(8,12,18,.88)';ctx.fillRect(368,8,136,22);
    ctx.fillStyle=usable()?'#e9c98a':'#b5b5b5';ctx.font='12px "Courier New", monospace';
    ctx.fillText(usable()?'Torch: '+Math.ceil(state.remainingFuel)+' steps':hasFuel()?'Unlit: '+Math.ceil(state.remainingFuel)+' steps':'Unlit',376,23);ctx.restore();
  }
  return Object.freeze({serialize,prepareLoad,commitLoad,reset,profile,canUse,use,extinguish,leaveDarkArea,walked,noticeArrival,drawOverlay,drawIndicator});
})();
