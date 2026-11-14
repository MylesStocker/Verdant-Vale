/* Read-only production Canvas review; no player relocation into scenery. */
(async()=>{
 const result={checks:[],captures:[],errors:[]};window.requestAnimationFrame=()=>1;
 const check=(ok,name)=>{if(!ok)throw Error(name);result.checks.push(name);};
 window.addEventListener('error',e=>result.errors.push(e.message));
 try{
  const base=document.createElement('base');base.href='/';document.head.append(base);
  const html=await(await fetch('../index.html')).text();
  for(const m of html.matchAll(/<script\s+src="([^"]+\.js)"\s*>\s*<\/script>/g))await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='../'+m[1];s.onload=resolve;s.onerror=reject;document.body.append(s);});
  check(storyCheckpointLab.apply('mq5_assignment_ready'),'MQ5 checkpoint');dialogue.open=false;tick=0;
  const manifest=await(await fetch('../Art/qa/world-map-infill/added-chunks.json')).json(),ids=new Set(manifest.addedChunks.map(c=>c.mapId));
  const original=JSON.stringify({world:regionalWorldPosition(),x:player.x,y:player.y,map:mapIdForRef(activeMap)});
  function capture(name,x,y,w,h,scale,before=false){
   canvas.width=w*32*scale;canvas.height=h*32*scale;ctx.setTransform(scale,0,0,scale,-x*32*scale,-y*32*scale);ctx.fillStyle='#162630';ctx.fillRect(x*32,y*32,w*32,h*32);
   for(const c of Object.values(REGIONAL_CHUNK_CATALOG))if((!before||!ids.has(c.mapId))&&c.chunkX*16<x+w&&(c.chunkX+1)*16>x&&c.chunkY*15<y+h&&(c.chunkY+1)*15>y){drawMapTiles(c.map,c.chunkX*512,c.chunkY*480);ctx.save();ctx.translate(c.chunkX*512,c.chunkY*480);drawNeighbourOutdoorContent({mapId:c.mapId,isActiveChunk:false});ctx.restore();}
   ctx.setTransform(1,0,0,1,0,0);result.captures.push({name,png:canvas.toDataURL()});
  }
  capture('world-before',-128,-225,624,420,.09375,true);
  capture('world-after',-128,-225,624,420,.09375);
  capture('reservoir-before',-16,-70,64,65,.5,true);
  capture('reservoir-after',-16,-70,64,65,.5);
  capture('reservoir-fen-native',-3,-50,39,27,1);
  capture('reservoir-fen-2x',-3,-50,39,27,2);
  capture('northwestern-fen',-128,-225,48,40,.5);
  capture('northern-sedge',0,-225,64,35,.5);
  capture('western-wetland-woods',-128,-110,52,55,.5);
  capture('eastern-lakeshore',464,-30,32,45,.5);
  capture('eastern-hills-channel',464,45,32,60,.5);
  capture('southern-pastures',-16,150,80,45,.5);
  capture('southern-moraine',144,135,128,60,.25);
  capture('southeastern-valley',336,150,160,45,.25);
  check(Object.keys(REGIONAL_CHUNK_CATALOG).length===1230,'complete 41 by 30 rectangle');
  check(JSON.stringify({world:regionalWorldPosition(),x:player.x,y:player.y,map:mapIdForRef(activeMap)})===original,'scenery renders preserve canonical state');
  for(const legacy of [false,true]){forceLegacyRegionalView=legacy;render();check(JSON.stringify({world:regionalWorldPosition(),x:player.x,y:player.y,map:mapIdForRef(activeMap)})===original,'normal render preserves state in '+(legacy?'legacy':'continuous')+' mode');}
  check(validateGameData().errors===0,'game-data validation');check(result.errors.length===0,'no browser errors');result.ok=true;
 }catch(e){result.ok=false;result.errors.push(e.stack||String(e));}
 document.getElementById('results').textContent=JSON.stringify(result);
})();
