'use strict';
const assert=require('assert/strict');
const {fresh,J,dismiss}=require('./301-mornay-manifest.test');
const {speak}=require('./333-struck-entry-expedition.test');
module.exports={name:'South Ruins marginalia, Pek’s clearance and a reachable Dayoff inspector',run(){
  const g=fresh();
  // Paint every reading through the real renderer. Only the four route words
  // should use italic type; neither tags nor undiscovered words reach the notebook.
  g.run(`var writings=[DUNGEON3_TL_ITEMS,DUNGEON3_ML_ITEMS,DUNGEON3_BL_ITEMS,DUNGEON7_ITEMS].flat().filter(i=>i.type==='inscription'),
    drawn=[],paint=ctx.fillText;ctx.fillText=function(text,...rest){drawn.push([text,this.font]);return paint.call(this,text,...rest)}`);
  assert.equal(g.run('getActiveQuestNotes().some(n=>n.title==="Ruins marginalia")'),false);
  const words=[];
  for(let i=0;i<4;i++){
    g.run(`dialogue.name='';dialogue.pages=writings[${i}].lore;dialogue.open=true;dialogue.page=0;drawDialogue();dialogue.page=dialogue.pages.length-1;drawn=[];drawDialogue();writings[${i}].picked=true`);
    const runs=J(g,'drawn');assert.ok(runs.every(([t])=>!/<\/?i>/.test(t)));
    words.push(...runs.filter(([,font])=>font.startsWith('italic')).map(([t])=>t));
  }
  assert.deepEqual(words,['east','deeper','west','wall']);
  assert.equal(g.run('DUNGEON8_EAST_LOWER2_MAP[8][1]'),g.run('HORROR_SECRET_ENTRANCE'));
  assert.match(g.run('getActiveQuestNotes().find(n=>n.title==="Ruins marginalia").body'),/EAST.*DEEPER.*WEST.*WALL/);
  dismiss(g);g.run("day=15;den_wraith_quest_started=true;enterTown();var pek=SIMPLE_NPCS.find(n=>n.id==='pek')");
  assert.equal(g.run('DEN_WRAITH_TEMPLATE.maxHp'),210);assert.equal(g.run('pek.map'),null);
  g.run('den_wraith_defeated=true');assert.equal(g.run('pek.map'),null,'Pek stays away until the clearance is reported');
  const gold=g.run('stats.gold');assert.match(speak(g,'morden'),/200 gold/);dismiss(g);
  assert.equal(g.run('stats.gold'),gold+200);assert.equal(g.run('pek.map'),'house:west_i');
}};
