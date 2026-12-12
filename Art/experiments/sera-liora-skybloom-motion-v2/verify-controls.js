'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const context=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>k in o?o[k]:()=>{}});
const element=()=>({disabled:false,checked:false,addEventListener(k,f){this[k]=f}});
const elements={scene:{getContext:()=>context},play:element(),scrub:element(),time:{},renderer:{}};
for(const id of ['people','camera','seeds','close'])elements[id]=element();
elements.play.disabled=true;elements.people.checked=true;elements.close.checked=true;
let image,clock=1000,serial=0;const pending=new Map(),keyHandlers={};
const scope={document:{getElementById:id=>elements[id],addEventListener:(k,f)=>keyHandlers[k]=f},window:{createCharacterMotion:()=>({draw(){},diagnostics:{renderer:'test stub'}})},Image:class{constructor(){image=this;this.naturalWidth=1672;this.naturalHeight=941}set src(v){}},performance:{now:()=>clock},requestAnimationFrame:f=>{pending.set(++serial,f);return serial},cancelAnimationFrame:id=>pending.delete(id),Math};
vm.createContext(scope);vm.runInContext(fs.readFileSync(path.join(__dirname,'motion.js'),'utf8'),scope);
// All controls can be touched during loading without exceptions or rendering.
elements.scrub.value='36';elements.scrub.input();for(const id of ['people','camera','seeds','close'])elements[id].change();
image.onload();assert.equal(scope.window.motionStudy.ready,true);assert.equal(elements.play.disabled,false);
const study=scope.window.motionStudy;assert.equal(study.renderFrame(-1),0);assert.equal(study.renderFrame(100),71);
elements.play.click();assert.equal(elements.scrub.value,'0');assert.equal(pending.size,1);
elements.play.click();assert.equal(pending.size,0);
elements.play.click();elements.scrub.value='36';elements.scrub.input();assert.equal(pending.size,0);assert.equal(elements.time.textContent,'1.50 / 3s');
keyHandlers.keydown({code:'Space',preventDefault(){}});assert.equal(pending.size,1);
const tick=[...pending.values()][0];pending.clear();tick(2600);assert.equal(elements.scrub.value,'71');assert.equal(elements.play.textContent,'Replay');
for(let i=0;i<5;i++){elements.play.click();assert.equal(elements.scrub.value,'0');assert.equal(pending.size,1);const callback=[...pending.values()][0];pending.clear();callback(clock+3100);assert.equal(elements.scrub.value,'71');assert.equal(pending.size,0);clock+=4000;}
console.log('Controls pass: loading guard, frame bounds, play/pause, scrub cancellation, Space, end hold and repeated replay. Stubbed renderer; pixel behavior tested separately in Chrome.');
