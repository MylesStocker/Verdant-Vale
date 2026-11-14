'use strict';
// Twenty discrete rooms below the headland's tidal cleft. Existing regional
// shores remain intact; the only surface edits are two interior marker cells.
const SHINGLE_CAVE_MAPS=(()=>{
 const names=['Salt Mouth','Abandoned Haul','Root Fork','Hanging Roots','Seep Spring','Split Ledge','Crosscut','Dry Cistern','Carriers’ Hall','Flood Gallery','Broken Store','Hollowback Den','Wind Chimney','Eastern Mouth','Oil Recess','Root Well','Blind Run','Abandoned Siding','Bone Shelf','Black Pool'];
 // Main course 1–14, two returning side loops and one optional deep spur.
 const optional=new Set([15,16,17,18,19,20]);
 const shapes=[
  [[5,10],[3,12],[2,13],[2,13],[3,12],[3,12],[2,13],[2,13],[3,12],[4,11],[5,10]],
  [[4,11],[3,12],[3,12],[2,13],[2,13],[2,13],[2,13],[3,12],[3,12],[4,11],[5,10]],
  [[5,10],[5,11],[4,12],[3,12],[2,13],[2,13],[3,12],[4,12],[4,11],[5,10],[5,10]],
  [[5,10],[4,11],[3,12],[3,12],[2,13],[2,13],[2,13],[3,12],[3,12],[4,11],[5,10]],
 ];
 const defs=names.map((name,i)=>{
  const n=i+1,map=Array.from({length:15},()=>Array(16).fill(DUNGEON_WALL));
  shapes[i%shapes.length].forEach(([a,b],j)=>{for(let x=a;x<=b;x++)map[j+2][x]=DUNGEON_FLOOR;});
  return {number:n,id:'LANTERN_CAVE_'+String(n).padStart(2,'0')+'_MAP',contentKey:'lantern_cave_'+n,name:'Shingle Underpass — '+name,map,optional:optional.has(n),quiet:[1,2,5,7,12,14,15,18].includes(n)};
 });
 const g=n=>defs[n-1].map;
 const fill=(n,x,y,w,h,t)=>{for(let r=y;r<y+h;r++)for(let c=x;c<x+w;c++)g(n)[r][c]=t;};
 // Each landmark alters circulation as well as its silhouette.
 fill(3,7,5,2,4,DUNGEON_WALL);fill(4,5,5,2,4,DRIFTWOOD);fill(4,10,7,1,3,DRIFTWOOD);
 fill(5,9,5,3,4,WATER);fill(6,5,5,6,3,WATER);fill(6,7,5,1,3,BRIDGE_DECK);
 fill(8,5,5,6,4,BASIN_MUD);fill(8,7,6,2,2,WATER);
 fill(9,4,5,1,5,RUIN_WALL);fill(9,11,5,1,5,RUIN_WALL);
 fill(10,3,5,8,3,WATER);fill(10,5,5,1,3,BRIDGE_DECK);fill(10,10,5,1,3,BRIDGE_DECK);
 fill(11,4,5,2,2,RUIN_WALL);fill(11,10,9,2,2,DRIFTWOOD);
 fill(12,3,4,2,4,WATER);fill(12,11,5,2,4,WATER);fill(12,13,5,1,4,DUNGEON_WALL);
 fill(13,4,5,3,4,DUNGEON_WALL);fill(13,10,8,2,2,DUNGEON_WALL);
 fill(16,8,5,3,4,WATER);fill(17,7,5,3,5,DUNGEON_WALL);
 fill(19,5,6,2,3,DUNGEON_WALL);fill(20,5,4,6,6,WATER);fill(20,5,7,6,1,BRIDGE_DECK);
 // Handcart rooms: a narrow throat and a perpendicular siding. Both ends of
 // every rail remain reachable; the carts can always be pushed back.
 for(const n of [2,18]){
  for(let x=1;x<15;x++)g(n)[6][x]=DUNGEON_WALL;
  g(n)[6][7]=DUNGEON_FLOOR;
  fill(n,5,7,8,2,DUNGEON_FLOOR);
 }
 for(let y=1;y<14;y++)g(7)[y][8]=DUNGEON_WALL;
 g(7)[7][8]=DUNGEON_FLOOR;fill(7,6,5,2,8,DUNGEON_FLOOR);
 return Object.freeze(defs.map(Object.freeze));
})();
const SHINGLE_CARTS=Object.freeze([
 {mapId:'LANTERN_CAVE_02_MAP',flag:'lantern_cart_a',col:7,row:7,dx:1,dy:0,max:3},
 {mapId:'LANTERN_CAVE_07_MAP',flag:'lantern_cart_b',col:7,row:7,dx:0,dy:1,max:3},
 {mapId:'LANTERN_CAVE_18_MAP',flag:'lantern_cart_c',col:7,row:7,dx:1,dy:0,max:3},
].map(Object.freeze));
const SHINGLE_CAVE_DOORS=(()=>{
 const doors=[],id=n=>SHINGLE_CAVE_MAPS[n-1].id;
 const link=(a,c,r,b,bc,br,gate={})=>{
  // Every mouth sits one tile away from its reciprocal landing.
  doors.push({source:id(a),col:c,row:r,target:id(b),x:(bc+.5)*32,y:(br===2?br+1.5:br-.5)*32,facing:br===2?'down':'up',...gate});
  doors.push({source:id(b),col:bc,row:br,target:id(a),x:(c+.5)*32,y:(r===2?r+1.5:r-.5)*32,facing:r===2?'down':'up',...gate});
 };
 for(let n=1;n<14;n++)link(n,7,2,n+1,7,12,n===12?{wins:32}:{});
 // Crosscut runs west-to-east, across the cart's throat, rather than around it.
 Object.assign(doors.find(d=>d.source===id(7)&&d.target===id(6)),{col:4,row:12});
 Object.assign(doors.find(d=>d.source===id(6)&&d.target===id(7)),{x:144,y:368});
 Object.assign(doors.find(d=>d.source===id(7)&&d.target===id(8)),{col:11,row:2});
 Object.assign(doors.find(d=>d.source===id(8)&&d.target===id(7)),{x:368,y:112});
 link(3,3,9,15,7,12);link(15,7,2,16,7,12);link(16,7,2,5,4,3);
 link(8,12,9,17,7,12);link(17,7,2,18,7,12);
 link(10,12,9,19,7,12);link(19,7,2,20,7,12);link(20,7,2,11,4,3);
 link(3,12,9,10,4,11,{wins:32}); // latched service return, after the den is safe
 doors.push({source:'MAINLAND_C21R0_MAP',col:10,row:4,target:id(1),x:240,y:368,facing:'up'});
 doors.push({source:id(1),col:7,row:12,target:'MAINLAND_C21R0_MAP',x:336,y:176,facing:'down'});
 doors.push({source:id(14),col:7,row:2,target:'MAINLAND_C22R0_MAP',x:304,y:208,facing:'down',wins:32});
 doors.push({source:'MAINLAND_C22R0_MAP',col:9,row:5,target:id(14),x:240,y:112,facing:'down',wins:32});
 for(const d of doors){const room=SHINGLE_CAVE_MAPS.find(m=>m.id===d.source);if(room){room.map[d.row][d.col]=INTERIOR_EXIT;}}
 // Widen side-door bays without touching the puzzle barriers.
 for(const d of doors){const room=SHINGLE_CAVE_MAPS.find(m=>m.id===d.target);if(room)room.map[Math.floor(d.y/32)][Math.floor(d.x/32)]=DUNGEON_FLOOR;}
 return Object.freeze(doors.map(Object.freeze));
})();
