'use strict';
// Uses an already installed Chrome; no npm dependencies. Temporary PNGs/profile
// live outside the project. Run: node export-frames.js /absolute/output/folder
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os');
const {spawn}=require('child_process');
async function main(){
 const out=process.argv[2];if(!out||!path.isAbsolute(out))throw Error('Provide absolute output directory');
 fs.mkdirSync(out,{recursive:true});
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'vv-motion-chrome-'));
 const chrome=process.env.VV_BROWSER||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
 const html=fs.readFileSync(path.join(__dirname,'preview.html'),'utf8');
 const exporter=`<script>(async()=>{while(!window.motionStudy.ready)await new Promise(r=>setTimeout(r,10));for(let f=0;f<72;f++){window.motionStudy.renderFrame(f);const blob=await new Promise(r=>document.querySelector('canvas').toBlob(r,'image/png'));await fetch('/frame/'+f,{method:'POST',body:blob});}await fetch('/done',{method:'POST'});})().catch(e=>fetch('/error',{method:'POST',body:String(e)}));</script>`;
 let finish,reject;const done=new Promise((a,b)=>{finish=a;reject=b;});
 let count=0;
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(req.method==='POST'){
   const parts=[];req.on('data',b=>parts.push(b));req.on('end',()=>{
    const data=Buffer.concat(parts);
    if(url.pathname==='/done'){res.end('ok');finish();return;}
    if(url.pathname==='/error'){res.end();reject(Error(data.toString()));return;}
    const match=url.pathname.match(/^\/frame\/(\d+)$/);
    if(!match||Number(match[1])>=72){res.writeHead(400);res.end();return;}
    fs.writeFileSync(path.join(out,`frame-${String(match[1]).padStart(3,'0')}.png`),data);count++;res.end('ok');
   });return;
  }
  if(url.pathname==='/'){res.setHeader('Content-Type','text/html');res.end(html+exporter);return;}
  const name=url.pathname.slice(1);
  if(!['motion.js','approved-wide.png'].includes(name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':'image/png');res.end(fs.readFileSync(path.join(__dirname,name)));
 });
 let child,timer;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  child=spawn(chrome,['--headless','--disable-gpu','--no-first-run','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
  child.on('error',reject);timer=setTimeout(()=>reject(Error('Frame export timed out')),60000);
  await done;if(count!==72)throw Error('Expected 72 frames; got '+count);
  console.log('Exported 72 deterministic Canvas frames at 1280×720.');
 }finally{
  clearTimeout(timer);if(child){const exited=new Promise(r=>child.once('close',r));child.kill();await exited;}
  server.close();fs.rmSync(profile,{recursive:true,force:true});
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
