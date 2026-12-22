'use strict';
// Physical push state belongs to movement; collision queries and drawing are
// read-only. Rail stops make all three authored arrangements reversible.
// Both the rail carts and the estate furniture move a single tile after
// sustained, aligned pressure. Each room owns its stops and persisted offsets.
function railPushController() {
  let pressure=null;
  function reset(){pressure=null;}
  function update(objects,dx,dy,dt,commit){
    if(!Number.isFinite(dt)||dx&&dy||!dx&&!dy){reset();return;}
    const sx=Math.sign(dx),sy=Math.sign(dy);
    const object=objects.find(c=>railObjectOverlaps(c,player.x+dx,player.y+dy));
    if(!object||Math.abs(object.dx?player.y-object.y:player.x-object.x)>6||
       object.dx&&sy||object.dy&&sx){reset();return;}
    const key=[object.mapId,object.x,object.y,sx,sy].join('/');
    if(pressure?.key!==key)pressure={key,time:0};
    pressure.time+=Math.max(0,Math.min(dt,.05));
    if(pressure.time<.32)return pressure.time;
    reset();
    const next=object.offset+sx*object.dx+sy*object.dy;
    if(next<0||next>object.max)return;
    const x=object.x+sx*TILE,y=object.y+sy*TILE;
    if(!footprintCorners(x,y).every(([px,py])=>isTileWalkable(tileAt(px,py))))return;
    if(objects.some(other=>other!==object&&railObjectOverlaps(other,x,y)))return;
    commit(object,next);
  }
  return Object.freeze({update,reset});
}
function railObjectOverlaps(c,x,y){
  return !!c&&Math.abs(c.x-x)<14+COLLISION_RADIUS&&Math.abs(c.y-y)<14+COLLISION_RADIUS;
}

const shingleUnderpass=(()=>{
 const push=railPushController();
 const values=()=>({lantern_cart_a,lantern_cart_b,lantern_cart_c});
 const cart=(mapId=mapIdForRef(activeMap),flags=values())=>{
  const d=SHINGLE_CARTS.find(d=>d.mapId===mapId);if(!d)return null;
  const offset=flags[d.flag]??0;
  return {...d,offset,x:(d.col+d.dx*offset+.5)*TILE,y:(d.row+d.dy*offset+.5)*TILE};
 };
 function blocks(x,y){return railObjectOverlaps(cart(),x,y);}
 function update(dx,dy,dt=1/60){
  const c=cart();
  if(!c){push.reset();return;}
  const held=push.update([c],dx,dy,dt,(obj,next)=>{
   if(obj.flag==='lantern_cart_a')lantern_cart_a=next;
   else if(obj.flag==='lantern_cart_b')lantern_cart_b=next;
   else lantern_cart_c=next;
  });
  const step=Math.sign(c.dx?dx:dy);
  if(held && !worldToastTimer && c.offset+step>=0 && c.offset+step<=c.max)
   showWorldToast('The wheels scrape. Keep pushing.');
 }
 function placementValid(mapId,x,y,flags){return !railObjectOverlaps(cart(mapId,flags),x,y);}
 function invariantErrors(s){
  const v=s||{...values(),lantern_passage_started,lantern_passage_clear,lantern_cave_supplies,lantern_wins,lantern_stage},e=[];
  for(const d of SHINGLE_CARTS)if(!Number.isInteger(v[d.flag]??0)||(v[d.flag]??0)<0||(v[d.flag]??0)>d.max)e.push('Shingle Underpass: invalid cart position');
  for(const k of ['lantern_passage_started','lantern_passage_clear'])if(typeof(v[k]??false)!=='boolean')e.push('Shingle Underpass: invalid route state');
  const supplies=v.lantern_cave_supplies??0,w=v.lantern_wins??0;
  if(!Number.isInteger(supplies)||supplies<0||supplies>7)e.push('Shingle Underpass: invalid supplies');
  if(v.lantern_passage_started&&((v.lantern_stage??0)<5||(w&15)!==15)||
      (w&32)&&(!v.lantern_passage_started||(w&15)!==15)||v.lantern_passage_clear&&!(w&32))e.push('Shingle Underpass: inconsistent expedition');
  return e;
 }
 function drawEntry(col,row){
  const x=col*TILE,y=row*TILE;drawPath(x,y);
  ctx.fillStyle='#5d6260';ctx.fillRect(x-7,y-17,46,39);ctx.fillRect(x-2,y-24,36,7);
  ctx.fillStyle='#151e24';ctx.fillRect(x+3,y-8,26,34);ctx.fillRect(x+8,y-15,16,7);
  ctx.fillStyle='#afb0a0';ctx.fillRect(x-4,y-10,5,19);ctx.fillRect(x+32,y-5,4,20);
 }
 function draw(){
  const id=mapIdForRef(activeMap),m=SHINGLE_CAVE_MAPS.find(m=>m.id===id);if(!m)return;
  // Sparse deterministic bedding, roots, old sleepers and pale tide lines.
  for(let y=2;y<13;y++)for(let x=2;x<14;x++)if(m.map[y][x]===DUNGEON_FLOOR&&(x*13+y*7+m.number)%11===0){ctx.fillStyle=m.number<6?'#494e40':'#41494b';ctx.fillRect(x*TILE+6,y*TILE+20,12,2);ctx.fillRect(x*TILE+18,y*TILE+18,5,2);}
  for(const d of SHINGLE_CAVE_DOORS.filter(d=>d.source===id)){drawInteriorExit(d.col*TILE,d.row*TILE,false);}
  const c=cart();if(c){
   // Tracks are environmental art, never a text hint or interaction target.
   for(let i=0;i<=c.max;i++){const x=(c.col+c.dx*i)*TILE,y=(c.row+c.dy*i)*TILE;ctx.fillStyle='#777565';if(c.dx){ctx.fillRect(x,y+6,32,2);ctx.fillRect(x,y+25,32,2);}else{ctx.fillRect(x+6,y,2,32);ctx.fillRect(x+25,y,2,32);}}
   ctx.fillStyle='#1f2527';ctx.fillRect(c.x-15,c.y-15,30,30);ctx.fillStyle='#685642';ctx.fillRect(c.x-12,c.y-12,24,24);
   ctx.fillStyle='#a18a61';for(const y of [-9,-2,5])ctx.fillRect(c.x-10,c.y+y,20,3);
   ctx.fillStyle='#9b9b83';for(const x of [-14,10])for(const y of [-13,9])ctx.fillRect(c.x+x,c.y+y,4,5);
  }
  for(const s of SHINGLE_SUPPLIES)if(s.mapId===id){ctx.fillStyle='#544b35';ctx.fillRect(s.x*32-10,s.y*32-7,20,16);ctx.fillStyle='#baaa75';ctx.fillRect(s.x*32-11,s.y*32-8,22,4);drawNPCSpaceHint({x:s.x*32,y:s.y*32},s.x*32,s.y*32);}
 }
 return Object.freeze({blocks,update,placementValid,invariantErrors,draw,drawEntry,reset:push.reset});
})();
const SHINGLE_SUPPLIES=Object.freeze([
 {mapId:'LANTERN_CAVE_01_MAP',x:9.5,y:10.5,bit:1,items:['Torch','Torch','Torch','Torch'],text:'A dry oilskin roll beneath a stone: four usable torches. The rest has rotted.'},
 {mapId:'LANTERN_CAVE_15_MAP',x:9.5,y:6.5,bit:2,items:['Torch','Torch','Elixir','Reed Remedy'],text:'A carrier’s sealed tin: two torches, an Elixir and a Reed Remedy.'},
 {mapId:'LANTERN_CAVE_18_MAP',x:7.5,y:3.5,bit:4,items:['Elixir','Elixir','Reed Remedy','Wildseed Tonic'],text:'A dry provision box above the old tide line: two Elixirs, a Reed Remedy and a Wildseed Tonic. The tonic boosts one random combat stat by 1–5 points until the battle ends.'},
].map(Object.freeze));
