'use strict';
// Installed Chrome only. Usage: node export-frames.js /fresh/output [close|wide]
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os');
const {spawn}=require('child_process');
async function main(){
 const out=process.argv[2],mode=process.argv[3]||'close';
 if(!out||!path.isAbsolute(out)||!['close','wide'].includes(mode))throw Error('Provide absolute empty output directory and close|wide');
 fs.mkdirSync(out,{recursive:true});if(fs.readdirSync(out).length)throw Error('Output directory must be empty');
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'vv-character-chrome-'));
 const chrome=process.env.VV_BROWSER||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
 const html=fs.readFileSync(path.join(__dirname,'preview.html'),'utf8');
 const exporter=`<script>(async()=>{
 const check=(ok,message)=>{if(!ok)throw Error(message)};
 const post=async(url,body)=>{const r=await fetch(url,{method:'POST',body});check(r.ok,'Export HTTP '+r.status)};
 while(!window.motionStudy.ready){if(window.motionStudy.error)throw Error(window.motionStudy.error);await new Promise(r=>setTimeout(r,10));}
 const study=window.motionStudy,c=document.getElementById('scene'),ctx=c.getContext('2d');
 check(study.diagnostics.renderer==='webgl inverse displacement','Character renderer unavailable: '+study.diagnostics.renderer);
 const controls={};for(const id of ['people','camera','seeds','close'])controls[id]=document.getElementById(id);
 function options(close,people,camera=false,seeds=false){controls.close.checked=close;controls.people.checked=people;controls.camera.checked=camera;controls.seeds.checked=seeds;}
 const pixels=f=>{study.renderFrame(f);return ctx.getImageData(0,0,1280,720).data;};
 const hash=a=>{let h=2166136261;for(let i=0;i<a.length;i++)h=Math.imul(h^a[i],16777619);return h>>>0};
 options(false,true);const zero=pixels(0),firstHash=hash(zero);
 function delta(a,b,box,close=false){const scale=close?1280/760:1280/1672,ox=close?260:0,oy=close?55:0,x0=Math.max(0,Math.ceil((box[0]-ox)*scale)),y0=Math.max(0,Math.ceil((box[1]-oy)*scale)),x1=Math.min(1280,Math.floor((box[2]-ox)*scale)),y1=Math.min(720,Math.floor((box[3]-oy)*scale));let changed=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*1280+x)*4;if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])changed++;}return changed;}
 const protectedAreas={linkedHands:[484,330,513,355],railHand:[742,420,788,435],architecture:[900,215,1000,290],canopyLeft:[443,66,467,84],canopyRight:[600,58,625,71],feet:[395,830,635,913]};
 const samples=[],framesWithHeadMotion=[];
 for(const f of [18,36,54,71]){const next=pixels(f),fixed={};for(const [name,box] of Object.entries(protectedAreas)){fixed[name]=delta(zero,next,box);check(fixed[name]===0,'Protected region moved: '+name+' frame '+f);}
  const torso=delta(zero,next,[390,255,450,320])+delta(zero,next,[580,255,625,320]),hair=delta(zero,next,[650,215,690,280]);const face=delta(zero,next,[435,123,478,186])+delta(zero,next,[568,104,609,174]);check(face>100&&torso>300&&hair>100,'Missing visible character motion at '+f);framesWithHeadMotion.push({frame:f,changedFacePixels:face});samples.push({frame:f,protectedChangedPixels:fixed,torsoChangedPixels:torso,hairChangedPixels:hair});}
 options(false,false);for(const f of [0,18,36,54,71])check(hash(pixels(f))===firstHash,'Disabled character motion changed plate');
 options(false,true);const hashes=[];for(let f=0;f<72;f++)hashes.push(hash(pixels(f)));for(let f=71;f>=0;f--)check(hash(pixels(f))===hashes[f],'Frame-order dependency '+f);
 options(true,true);const closeZero=pixels(0);for(const f of [18,36,54,71]){const next=pixels(f);for(const name of ['linkedHands','railHand','architecture','canopyLeft','canopyRight'])check(delta(closeZero,next,protectedAreas[name],true)===0,'Close view protected region moved: '+name);check(delta(closeZero,next,[390,255,450,320],true)+delta(closeZero,next,[580,255,625,320],true)>0,'Missing close breathing');check(delta(closeZero,next,[650,215,690,280],true)>0,'Missing close hair');}
 const report={mode:${JSON.stringify(mode)},renderer:study.diagnostics,frames:72,fps:24,checks:'Protected anchors unchanged in wide and close views; torso/hair actually move; disabled motion static; all 72 reverse-order renders deterministic',samples,framesWithHeadMotion,distinctCharacterOnlyFrames:new Set(hashes).size};
 await post('/checks',JSON.stringify(report));
 options(${mode==='close'},true,${mode==='wide'},${mode==='wide'});
 for(let f=0;f<72;f++){study.renderFrame(f);const blob=await new Promise(r=>c.toBlob(r,'image/png'));await post('/frame/'+f,blob);}
 check(study.diagnostics.renderer==='webgl inverse displacement','Renderer lost during export');await post('/done','');
 })().catch(e=>fetch('/error',{method:'POST',body:String(e)}));</script>`;
 let finish,reject;const done=new Promise((a,b)=>{finish=a;reject=b;});
 const received=new Set();
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(req.method==='POST'){
   const parts=[];req.on('data',b=>parts.push(b));req.on('end',()=>{
    const data=Buffer.concat(parts);
    if(url.pathname==='/done'){res.end('ok');finish();return;}
    if(url.pathname==='/error'){res.end();reject(Error(data.toString()));return;}
    if(url.pathname==='/checks'){fs.writeFileSync(path.join(out,'checks.json'),data);res.end('ok');return;}
    const match=url.pathname.match(/^\/frame\/(\d+)$/),f=match?Number(match[1]):-1;
    if(f<0||f>=72||received.has(f)||data.length<24||data.toString('hex',0,8)!=='89504e470d0a1a0a'||data.readUInt32BE(16)!==1280||data.readUInt32BE(20)!==720){res.writeHead(400);res.end();return;}
    fs.writeFileSync(path.join(out,`frame-${String(f).padStart(3,'0')}.png`),data);received.add(f);res.end('ok');
   });return;
  }
  if(url.pathname==='/'){res.setHeader('Content-Type','text/html');res.end(html+exporter);return;}
  const name=url.pathname.slice(1);
  if(!['motion.js','character-motion.js','approved-wide.png'].includes(name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':'image/png');res.end(fs.readFileSync(path.join(__dirname,name)));
 });
 let child,timer,exited;
 server.on('error',reject);
 try{
  await new Promise((resolve,error)=>{server.once('error',error);server.listen(0,'127.0.0.1',resolve)});
  child=spawn(chrome,['--headless','--no-first-run','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
  exited=new Promise(resolve=>child.once('close',code=>{if(received.size!==72)reject(Error('Chrome exited early: '+code));resolve()}));
  child.on('error',reject);timer=setTimeout(()=>reject(Error('Frame export timed out')),60000);
  await done;if(received.size!==72)throw Error('Expected 72 unique frames; got '+received.size);
  console.log('Exported 72 verified '+mode+' frames with character motion and invariance/determinism checks.');
 }finally{
  clearTimeout(timer);if(child&&child.exitCode===null&&child.signalCode===null)child.kill();if(exited)await exited;
  server.close();fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
