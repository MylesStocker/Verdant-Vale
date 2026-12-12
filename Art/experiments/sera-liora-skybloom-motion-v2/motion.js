'use strict';
// Deterministic presentation only. No game scripts, state, network, or randomness.
const canvas=document.getElementById('scene'),ctx=canvas.getContext('2d',{willReadFrequently:true});
const W=1280,H=720,FPS=24,FRAMES=72;
const art=new Image();
let characterMotion;
let currentFrame=0,playing=false,startTime=0,animationRequest=0;
const play=document.getElementById('play'),scrub=document.getElementById('scrub');
const seeds=Array.from({length:26},(_,i)=>({
 x:640+((i*173+43)%640),y:180+((i*127+71)%590),
 size:i%8===0?2.6:0.65+(i%5)*0.23,
 speed:15+(i%6)*4,phase:i*2.39996,drift:4+(i%4)*2
}));
function drawSeed(seed,t){
 const x=seed.x+Math.sin(t*.65+seed.phase)*seed.drift+t*2;
 const y=seed.y-t*seed.speed;
 const edge=Math.max(0,Math.min(1,(H-y)/65,(y-55)/80));
 const alpha=(.38+.13*Math.sin(t*.9+seed.phase))*edge;
 ctx.save();ctx.translate(x,y);ctx.rotate(.12*Math.sin(seed.phase+t*.5));
 const s=seed.size;
 const glow=ctx.createRadialGradient(0,0,0,0,0,s*8);
 glow.addColorStop(0,`rgba(255,235,185,${alpha*.5})`);glow.addColorStop(1,'rgba(255,235,185,0)');
 ctx.fillStyle=glow;ctx.fillRect(-s*8,-s*8,s*16,s*16);
 ctx.strokeStyle=`rgba(255,244,215,${alpha})`;ctx.lineWidth=.55;
 for(let j=0;j<7;j++){
  const angle=-Math.PI+j*Math.PI/6;
  ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(Math.cos(angle)*s*1.8,-s*1.5,Math.cos(angle)*s*3.6,Math.sin(angle)*s*2.4-s*.7);ctx.stroke();
 }
 ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(s*.3,s*2.4,-s*.3,s*4);ctx.stroke();
 ctx.fillStyle=`rgba(255,245,218,${Math.min(.9,alpha*1.8)})`;ctx.beginPath();ctx.ellipse(0,0,s*.5,s*.75,0,0,Math.PI*2);ctx.fill();
 ctx.restore();
}
function renderFrame(frame){
 currentFrame=Math.max(0,Math.min(FRAMES-1,Math.round(frame)));
 if(!characterMotion)return currentFrame;
 const t=currentFrame/FPS,p=currentFrame/(FRAMES-1);
 const close=document.getElementById('close').checked;
 const base=close?W/760:Math.max(W/art.naturalWidth,H/art.naturalHeight);
 const zoom=document.getElementById('camera').checked?1+.038*p:1;
 const dw=art.naturalWidth*base*zoom,dh=art.naturalHeight*base*zoom;
 const x=close?-260*base-(dw-art.naturalWidth*base)*.36:(W-dw)*.36;
 const y=close?-55*base-(dh-art.naturalHeight*base)*.18:(H-dh)*.38;
 ctx.clearRect(0,0,W,H);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 characterMotion.draw(ctx,x,y,dw,dh,t,document.getElementById('people').checked?1:0);
 if(document.getElementById('seeds').checked)for(const seed of seeds)drawSeed(seed,t);
 scrub.value=String(currentFrame);
 document.getElementById('time').textContent=(currentFrame/FPS).toFixed(2)+' / 3s';
 return currentFrame;
}
function tick(now){
 if(!playing)return;
 const frame=Math.floor((now-startTime)*FPS/1000);
 if(frame>=FRAMES){playing=false;renderFrame(FRAMES-1);play.textContent='Replay';return;}
 if(frame!==currentFrame)renderFrame(frame);
 animationRequest=requestAnimationFrame(tick);
}
function toggle(){
 if(playing){playing=false;cancelAnimationFrame(animationRequest);play.textContent='Play';return;}
 if(currentFrame===FRAMES-1)renderFrame(0);
 playing=true;startTime=performance.now()-currentFrame*1000/FPS;play.textContent='Pause';animationRequest=requestAnimationFrame(tick);
}
play.addEventListener('click',toggle);
scrub.addEventListener('input',()=>{playing=false;cancelAnimationFrame(animationRequest);play.textContent='Play';renderFrame(Number(scrub.value));});
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!play.disabled){e.preventDefault();toggle();}});
for(const id of ['people','camera','seeds','close'])document.getElementById(id).addEventListener('change',()=>renderFrame(currentFrame));
window.motionStudy={renderFrame,frames:FRAMES,fps:FPS,ready:false};
art.onload=()=>{
 try{
  characterMotion=window.createCharacterMotion(art);
  window.motionStudy.diagnostics=characterMotion.diagnostics;
  document.getElementById('renderer').textContent=characterMotion.diagnostics.renderer;
  renderFrame(0);play.disabled=false;play.textContent='Play';window.motionStudy.ready=true;
 }catch(error){window.motionStudy.error=String(error);document.getElementById('renderer').textContent=String(error);}
};
art.onerror=()=>{play.textContent='Image unavailable';};
art.src='approved-wide.png';
