'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
const {record}=require('./149-formation-battle-rendering.test');
const J=(g,e)=>JSON.parse(g.run('JSON.stringify('+e+')'));
function fresh(){const g=createContext();record(g);g.run('tick=32;dialogue.open=false');return g;}
function draw(g,page=0){g.run('dialogue.page='+page+';paint=[];drawDialogue()');return J(g,'paint.filter(c=>c.type==="text"&&c.args[2]>=410&&c.args[2]<=456).map(c=>({text:c.args[0],color:c.style.fillStyle,x:c.args[1],y:c.args[2]}))');}
const tones=rows=>rows.map(r=>[r.text,r.color]);
function open(g,name,pages){g.run('openDialogue('+JSON.stringify(name)+','+JSON.stringify(pages)+')');}
module.exports={name:'Dialogue narration: distinct readable colours, quote continuity, legacy speech and presentation isolation',run(){
 const g=fresh();
 open(g,'Clerk',[['He closes the book. “Come back tomorrow.” He yawns.']]);
 assert.deepEqual(tones(draw(g)),[['He closes the book. ','#92999f'],['“Come back tomorrow.”','#ccd8cc'],[' He yawns.','#92999f']]);
 open(g,'Guard',[['‘Don’t move.’ He watches the doorway.']]);
 assert.deepEqual(tones(draw(g)),[['‘Don’t move.’','#ccd8cc'],[' He watches the doorway.','#92999f']]);
 open(g,'Clerk',[['"Wait." He lifts one finger.']]);
 assert.deepEqual(tones(draw(g)),[['"Wait."','#ccd8cc'],[' He lifts one finger.','#92999f']]);
 // Unquoted old-town speech is not guessed to be an action from its wording.
 open(g,'Dessa',[['Dessa.','Canal trade for most of my working life.']]);
 assert.ok(draw(g).every(r=>r.color==='#ccd8cc'));
 open(g,'',[['You set the parcel on the counter.']]);assert.ok(draw(g).every(r=>r.color==='#92999f'));
 // Legacy narration-only source pages belong to the same quoted conversation.
 open(g,'Clerk',[['“One moment.”'],['He turns the page.'],['“There it is.”']]);
 assert.ok(draw(g,1).every(r=>r.color==='#92999f'));assert.ok(draw(g,2).every(r=>r.color==='#ccd8cc'));
 // Wraps and height pagination carry speech, then resume narration exactly.
 const long='“'+Array(85).fill('steady').join(' ');
 open(g,'Clerk',[[long],['and stop.” He lowers his hand.']]);draw(g);
 let found=false;for(let i=0;i<g.run('dialogue.pages.length');i++)for(const r of draw(g,i)){
  if(r.text.includes('He lowers')){assert.equal(r.color,'#92999f');found=true;}else assert.equal(r.color,'#ccd8cc');
 }assert.ok(found);
 // Explicit narration remains narration even when quoting a label. Names and
 // speaker colours do not leak across the subsequent page or next conversation.
 g.run(`openDialogue('',[[]]);setSpeakerDialoguePages([
  {speakerId:'esla',lines:['“No.” She shuts the folder.']},
  {speakerId:null,lines:['The drawer is labelled “urgent”.']},
  {speakerId:'sera',lines:['“After you.” She steps aside.']},
  {speakerId:'supervisor',lines:['Unquoted speech.']}]);`);
 assert.deepEqual(tones(draw(g)),[['“No.”','#a8e89c'],[' She shuts the folder.','#92999f']]);
 assert.ok(draw(g,1).every(r=>r.color==='#92999f'));
 assert.deepEqual(tones(draw(g,2)),[['“After you.”','#40243f'],[' She steps aside.','#6c6669']]);
 assert.ok(draw(g,3).every(r=>r.color==='#ccd8cc'));
 const before=g.run('JSON.stringify({dialogue,day,player,party:persistentParty.serialize(),flags:QUEST_FLAG_BINDINGS.map(b=>b.get())})');
 draw(g,3);assert.equal(g.run('JSON.stringify({dialogue,day,player,party:persistentParty.serialize(),flags:QUEST_FLAG_BINDINGS.map(b=>b.get())})'),before);
 open(g,'New',[['“Ready.”']]);assert.ok(draw(g).every(r=>r.color==='#ccd8cc'));
 // Closing the final page fires its callback once, regardless of derived runs.
 g.run(`var completed=0;openDialogue('Clerk',[['He nods. “Done.”']],[()=>{completed++}]);`);draw(g);g.press('Enter');assert.equal(g.run('completed'),1);assert.equal(g.run('dialogue.open'),false);
 // Retain the separate unboxed white-field presentation.
 g.run(`openDialogue('',[['Wake up.']],null,{styleId:SERA_DIALOGUE_STYLE_ID,presentation:'white_field'});paint=[];drawDialogue()`);
 assert.equal(g.run('paint.find(c=>c.type==="text"&&c.args[0]==="Wake up.").style.fillStyle'),'#40243f');
 // New paragraphs can reopen a continuing quotation without nesting it.
 open(g,'Clerk',[['“Still speaking'],['“another paragraph.” He stops.']]);draw(g);
 assert.deepEqual(tones(draw(g,1)),[['“another paragraph.”','#ccd8cc'],[' He stops.','#92999f']]);
 console.log('  Speech/narration runs, typography, wrapping, callbacks and read-only redraw passed');
}};
