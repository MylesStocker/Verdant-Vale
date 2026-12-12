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
  const baseline=await(await fetch('../Art/qa/world-border-expansion/before.json')).json();
  const ids=new Set(baseline.chunks.map(c=>c.mapId));
  const original=JSON.stringify({world:regionalWorldPosition(),x:player.x,y:player.y,map:mapIdForRef(activeMap)});
  function capture(name,x,y,w,h,scale,before=false){
   canvas.width=w*32*scale;canvas.height=h*32*scale;ctx.setTransform(scale,0,0,scale,-x*32*scale,-y*32*scale);ctx.fillStyle='#162630';ctx.fillRect(x*32,y*32,w*32,h*32);
   for(const c of (before?baseline.chunks:Object.values(REGIONAL_CHUNK_CATALOG)))if(true&&c.chunkX*16<x+w&&(c.chunkX+1)*16>x&&c.chunkY*15<y+h&&(c.chunkY+1)*15>y){drawMapTiles(c.map,c.chunkX*512,c.chunkY*480);ctx.save();ctx.translate(c.chunkX*512,c.chunkY*480);drawNeighbourOutdoorContent({mapId:c.mapId,isActiveChunk:false});ctx.restore();}
   ctx.setTransform(1,0,0,1,0,0);result.captures.push({name,png:canvas.toDataURL()});
  }
  capture('world-before',-144,-240,656,450,.0625,true);
  capture('world-after',-192,-285,752,540,.0625);
  capture('extended-north-river',-145,-285,55,62,.5);
  capture('extended-south-river',-100,195,85,60,.5);
  capture('extended-east-shore',493,-45,67,65,.5);
  capture('northwest-border',-144,-240,96,75,.5);
  capture('northern-fen-border',-64,-240,208,40,.25);
  capture('river-northern-run',-136,-240,42,190,.25);
  capture('river-former-head',-132,-112,54,64,.5);
  capture('river-north-exit',-137,-240,43,35,1);
  capture('western-border',-144,-90,42,285,.125);
  capture('river-southern-exit',-96,165,64,45,.5);
  capture('eastern-lakeshore',464,-45,48,75,.5);
  capture('eastern-tributary',464,45,48,45,.5);
  capture('southern-pastures',-16,165,208,45,.25);
  capture('southern-moraine',192,165,160,45,.25);
  capture('southeastern-valley',352,165,160,45,.25);
  check(Object.keys(REGIONAL_CHUNK_CATALOG).length===1692,'complete 47 by 36 rectangle');
  check(JSON.stringify({world:regionalWorldPosition(),x:player.x,y:player.y,map:mapIdForRef(activeMap)})===original,'scenery renders preserve canonical state');
  for(const legacy of [false,true]){forceLegacyRegionalView=legacy;render();check(JSON.stringify({world:regionalWorldPosition(),x:player.x,y:player.y,map:mapIdForRef(activeMap)})===original,'normal render preserves state in '+(legacy?'legacy':'continuous')+' mode');}
  check(validateGameData().errors===0,'game-data validation');check(result.errors.length===0,'no browser errors');result.ok=true;
 }catch(e){result.ok=false;result.errors.push(e.stack||String(e));}
 document.getElementById('results').textContent=JSON.stringify(result);
})();
