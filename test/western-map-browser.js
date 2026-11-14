/* Read-only production Canvas review of inaccessible scenery. */
(async()=>{
 const result={checks:[],captures:[],errors:[]};window.requestAnimationFrame=()=>1;
 const check=(ok,name)=>{if(!ok)throw Error(name);result.checks.push(name);};
 window.addEventListener('error',e=>result.errors.push(e.message));
 try{
  const base=document.createElement('base');base.href='/';document.head.append(base);
  const html=await(await fetch('../index.html')).text();
  for(const m of html.matchAll(/<script\s+src="([^"]+\.js)"\s*>\s*<\/script>/g))await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='../'+m[1];s.onload=resolve;s.onerror=reject;document.body.append(s);});
  check(storyCheckpointLab.apply('mq5_assignment_ready'),'MQ5 checkpoint');dialogue.open=false;debugMode=true;tick=0;
  const deltas=await(await fetch('../Art/qa/western-map-refinement/grid-deltas.json')).json();
  const previous=new Map(Object.values(REGIONAL_CHUNK_CATALOG).map(c=>[c.mapId,c.map.map(r=>r.slice())]));
  for(const d of deltas)previous.get(d.mapId)[d.row][d.col]=d.fromTile;
  const original=JSON.stringify({world:regionalWorldPosition(),x:player.x,y:player.y,map:mapIdForRef(activeMap)});
  function capture(name,x,y,w,h,scale,before=false){
   canvas.width=w*32*scale;canvas.height=h*32*scale;ctx.setTransform(scale,0,0,scale,-x*32*scale,-y*32*scale);ctx.fillStyle='#162630';ctx.fillRect(x*32,y*32,w*32,h*32);
   for(const c of Object.values(REGIONAL_CHUNK_CATALOG))if(c.chunkX*16<x+w&&(c.chunkX+1)*16>x&&c.chunkY*15<y+h&&(c.chunkY+1)*15>y){drawMapTiles(before?previous.get(c.mapId):c.map,c.chunkX*512,c.chunkY*480);ctx.save();ctx.translate(c.chunkX*512,c.chunkY*480);if(!before||c.mapId!=='MAINLAND_CN2R3_MAP')drawNeighbourOutdoorContent({mapId:c.mapId,isActiveChunk:false});ctx.restore();}
   ctx.setTransform(1,0,0,1,0,0);result.captures.push({name,png:canvas.toDataURL()});
  }
  capture('meadow-woods-before',-128,-83,128,65,.25,true);
  capture('canal-river-before',-55,43,45,15,.5,true);
  capture('meadow-woods-overview',-128,-83,128,65,.25);
  capture('meadow-woods-native',-80,-57,32,23,1);
  capture('meadow-woods-2x',-80,-57,32,23,2);
  capture('canal-river-overview',-55,43,45,15,.5);
  capture('canal-exit-native',-36,46,22,10,1);
  capture('canal-exit-2x',-36,46,22,10,2);
  check(JSON.stringify({world:regionalWorldPosition(),x:player.x,y:player.y,map:mapIdForRef(activeMap)})===original,'scenery rendering preserves canonical state');
  check(validateGameData().errors===0,'game-data validation');check(result.errors.length===0,'no browser errors');result.ok=true;
 }catch(e){result.ok=false;result.errors.push(e.stack||String(e));}
 document.getElementById('results').textContent=JSON.stringify(result);
})();
