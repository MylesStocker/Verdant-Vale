'use strict';
// One-time reproducible authoring pass from the pre-expansion snapshot. Production
// uses the emitted inline grids, not this generator. Preserve all existing water.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'../../..'),before=require('./before.json');
const copy=JSON.parse(JSON.stringify(before.chunks)),at=new Map(copy.map(c=>[`${c.chunkX},${c.chunkY}`,c]));
const sha=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const cell=(x,y)=>{const c=at.get(`${Math.floor(x/16)},${Math.floor(y/15)}`);return c&&c.map[y-c.chunkY*15][x-c.chunkX*16];};
const originalAt=new Map(before.chunks.map(c=>[`${c.chunkX},${c.chunkY}`,c]));
const sourceCell=(x,y)=>{const c=originalAt.get(`${Math.floor(x/16)},${Math.floor(y/15)}`);return c.map[y-c.chunkY*15][x-c.chunkX*16];};
const water=t=>!!before.tiles[t]?.isWater;
// Continue the formerly capped upper western river within existing sealed scenery.
// No source, flow direction, highland or sea is established by this extension.
const knots=[[-240,-122],[-215,-120],[-192,-122],[-167,-119],[-145,-120],[-123,-122],[-105,-120],[-96,-119],[-86,-113],[-76,-104],[-66,-100.5]];
function centre(y){for(let i=1;i<knots.length;i++)if(y<=knots[i][0]){const [a,x]=knots[i-1],[b,z]=knots[i],t=(y-a)/(b-a),s=t*t*(3-2*t);return x+(z-x)*s;}return knots.at(-1)[1];}
for(let y=-225;y<=-66;y++){
 const cx=centre(y),half=y>=-75?1.1+(y+66)*-.09:2.5+.45*Math.sin(y/13);
 for(let x=Math.floor(cx-half-2);x<=Math.ceil(cx+half+2);x++){
  const c=at.get(`${Math.floor(x/16)},${Math.floor(y/15)}`);if(!c||c.playerAccessible!==false)throw Error('River touches protected terrain '+[x,y]);
  const row=y-c.chunkY*15,col=x-c.chunkX*16,old=c.map[row][col],dist=Math.abs(x-cx);
  if(water(old))continue;
  if(dist<=half)c.map[row][col]=1;
  else if(dist<=half+1.25)c.map[row][col]=(Math.sin(y*.37+x*.81)>.5?81:127);
  else if(old===3)c.map[row][col]=23;
 }
}
// Border landscapes are sampled as smoothly warped continuations of adjoining
// terrain. Exact inner-edge tile runs are retained. Broad water cuts are extruded
// separately so rivers/tributaries cannot turn back or be capped in this ring.
const added=[];
function source(x,y){
 let sx=x,sy=y;
 if(y< -225){const d=-226-y;sx=x+Math.round(Math.sin(x/24+d/8)*d*.21);sy=-225+Math.round(d*(.6+.2*Math.sin(x/35)));}
 else if(y>194){const d=y-195;sx=x+Math.round(Math.sin(x/26+d/9)*d*.21);sy=194-Math.round(d*(.65+.2*Math.sin(x/39)));}
 if(x< -128){const d=-129-x;sy+=Math.round(Math.sin(y/21+d/9)*d*.21);sx=-128+Math.round(d*(.65+.2*Math.sin(y/30)));}
 else if(x>495){const d=x-496;sy+=Math.round(Math.sin(y/22+d/8)*d*.21);sx=495-Math.round(d*(.6+.2*Math.sin(y/31)));}
 return sourceCell(clamp(sx,-128,495),clamp(sy,-225,194));
}
for(let cy=-16;cy<=13;cy++)for(let cx=-9;cx<=31;cx++){
 if(cx>=-8&&cx<=30&&cy>=-15&&cy<=12)continue;
 const neighbor=at.get(`${clamp(cx,-8,30)},${clamp(cy,-15,12)}`),tok=n=>n<0?'N'+(-n):''+n;
 const c={mapId:`MAINLAND_C${tok(cx)}R${tok(cy)}_MAP`,regionId:'overworld',chunkX:cx,chunkY:cy,displayName:neighbor.displayName,region:neighbor.region,contentKey:`mainland_${cx<0?'n'+(-cx):cx}_${cy<0?'n'+(-cy):cy}`,presentation:'continuous',encounterProfileId:neighbor.encounterProfileId,allowRandomEncounters:false,allowSave:false,playerAccessible:false,notes:'Terrain-only outer border; no content, access, encounters or persistent state.',map:Array.from({length:15},(_,r)=>Array.from({length:16},(_,k)=>source(cx*16+k,cy*15+r)))};
 added.push(c);
}
for(const c of added)at.set(`${c.chunkX},${c.chunkY}`,c);
function paint(x,y,t){const c=at.get(`${Math.floor(x/16)},${Math.floor(y/15)}`);if(c&&(c.chunkX===-9||c.chunkX===31||c.chunkY===-16||c.chunkY===13))c.map[y-c.chunkY*15][x-c.chunkX*16]=t;}
for(const side of ['north','south','west','east']){
 const horizontal=['north','south'].includes(side),lo=horizontal?-128:-225,hi=horizontal?495:194,depth=horizontal?15:16;
 const edgeTile=p=>side==='north'?cell(p,-225):side==='south'?cell(p,194):side==='west'?cell(-128,p):cell(495,p);
 for(let p=lo;p<=hi;p++)if(water(edgeTile(p)))for(let d=0;d<depth;d++){
  const shift=Math.round(Math.sin(p/31)*d*.14),q=p+shift;
  const x=horizontal?q:side==='west'?-129-d:496+d,y=!horizontal?q:side==='north'?-226-d:195+d;
  paint(x,y,d===0?edgeTile(p):1);
 }
}
// The new north-row river follows the same global curve as the pre-existing ring.
for(let y=-240;y<=-226;y++){const cx=centre(y),half=2.5+.45*Math.sin(y/13);for(let x=Math.floor(cx-half-2);x<=Math.ceil(cx+half+2);x++){const dist=Math.abs(x-cx);if(dist<=half)paint(x,y,1);else if(dist<=half+1.25&&!water(cell(x,y)))paint(x,y,127);else if(cell(x,y)===3)paint(x,y,23);}}
// Match old/new joins exactly. At new/new joins copy the lower-coordinate side,
// making patch continuity deterministic rather than relying on per-chunk noise.
for(const c of added){if(c.chunkY===-16&&c.chunkX>=-8&&c.chunkX<=30)c.map[14]=at.get(`${c.chunkX},-15`).map[0].slice();if(c.chunkY===13&&c.chunkX>=-8&&c.chunkX<=30)c.map[0]=at.get(`${c.chunkX},12`).map[14].slice();if(c.chunkX===-9&&c.chunkY>=-15&&c.chunkY<=12)c.map.forEach((r,i)=>r[15]=at.get(`-8,${c.chunkY}`).map[i][0]);if(c.chunkX===31&&c.chunkY>=-15&&c.chunkY<=12)c.map.forEach((r,i)=>r[0]=at.get(`30,${c.chunkY}`).map[i][15]);}
const ids=new Set(added.map(c=>c.mapId));
for(const c of added)for(const [dx,dy]of [[1,0],[0,1]]){const n=at.get(`${c.chunkX+dx},${c.chunkY+dy}`);if(!n||!ids.has(n.mapId))continue;if(dx)for(let i=1;i<14;i++)n.map[i][0]=c.map[i][15];else for(let i=1;i<15;i++)n.map[0][i]=c.map[14][i];}
// Ensure no accidental copied all-ground identity; identical open water is valid.
const hashes=new Set(copy.map(c=>sha(c.map)));for(const c of added){if(hashes.has(sha(c.map))&&!c.map.flat().every(t=>t===1)){for(let r=4;r<11;r++){const x=4+((c.chunkX*7+c.chunkY*3+r+10000)%8);if(!water(c.map[r][x])){c.map[r][x]=c.map[r][x]===3?0:3;if(!hashes.has(sha(c.map)))break;}}}hashes.add(sha(c.map));}
const oldById=new Map(before.chunks.map(c=>[c.mapId,c])),deltas=[];for(const c of copy){const b=oldById.get(c.mapId);for(let row=0;row<15;row++)for(let col=0;col<16;col++)if(c.map[row][col]!==b.map[row][col])deltas.push({mapId:c.mapId,row,col,fromTile:b.map[row][col],toTile:c.map[row][col]});}
const file=path.join(root,'content/maps/mainland-maps.js');let src=fs.readFileSync(file,'utf8');
if(src.includes('// Outer scenery border — 2026-11-07.'))src=src.slice(0,src.indexOf(',\n// Outer scenery border — 2026-11-07.'))+'\n];\n';
for(const id of new Set(deltas.map(d=>d.mapId))){const c=copy.find(c=>c.mapId===id),re=new RegExp('("mapId": "'+id+'"[\\s\\S]*?"map": )\\[[\\s\\S]*?\\n  \\]');if(!re.test(src))throw Error('Grid not found '+id);src=src.replace(re,(_,prefix)=>prefix+'[\n'+c.map.map(r=>'    '+JSON.stringify(r)).join(',\n')+'\n  ]');}
src=src.replace(/\n\];\s*$/,',\n// Outer scenery border — 2026-11-07. All additions remain inaccessible.\n'+added.map(c=>JSON.stringify(c,null,2).replace(/\[\n(?:\s+\d+,?\n)+\s+\]/g,s=>JSON.stringify(JSON.parse(s)))).join(',\n')+'\n];\n');fs.writeFileSync(file,src);
fs.writeFileSync(path.join(__dirname,'added-chunks.json'),JSON.stringify({bounds:{x:[-9,31],y:[-16,13]},addedChunks:added},null,2)+'\n');fs.writeFileSync(path.join(__dirname,'grid-deltas.json'),JSON.stringify(deltas,null,2)+'\n');console.log({added:added.length,existingGrids:new Set(deltas.map(d=>d.mapId)).size,existingCells:deltas.length});
