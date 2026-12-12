'use strict';
const assert=require('assert/strict');
const {createContext}=require('../harness');
module.exports={name:'Chapter 1 XP pacing, threshold crossings and existing-save continuity',run(){
 const g=createContext();g.run('dialogue.open=false;Math=Object.create(Math);Math.random=()=>.5');
 const thresholds=Array.from(g.run('XP_THRESHOLDS'));
 const gaps=thresholds.slice(1).map((xp,i)=>xp-thresholds[i]);
 assert.deepEqual(thresholds.slice(0,8),[0,100,200,400,800,1600,3200,6400]);
 assert.equal(thresholds.length,20);
 for(let i=7;i<gaps.length;i++)assert.equal(gaps[i],Math.round(gaps[i-1]*1.5));
 assert.deepEqual(gaps.slice(7,11),[4800,7200,10800,16200]);
 // A single late-Chapter-1 enemy can carry Lély over the threshold.
 const needed=thresholds[9];
 g.run(`stats.level=9;stats.xp=${needed-1};var messages=[];checkLevelUp(messages)`);
 assert.equal(g.run('stats.level'),9);
 g.run("stats.xp+=MAP_METADATA.SUNKEN_GALLERY_MAP.encounterPool[0].xp;checkLevelUp(messages)");
 assert.equal(g.run('stats.level'),10);assert.match(g.run("messages.join(' ')"),/LEVEL UP/);
 // An old v5 save with banked XP retains the exact saved stats on load.
 // The next ordinary award resolves every earned level exactly once.
 g.run("stats.level=9;stats.xp=25599;persistentParty.joinEsla({level:11})");
 const before=g.run('JSON.stringify(stats)');assert.equal(g.run('saveGame()'),true);
 g.run('stats.xp=0');assert.equal(g.run('loadGame()'),true);assert.equal(g.run('JSON.stringify(stats)'),before);
 const award=()=>g.run("persistentParty.awardExperience('existing-save-award',1)");
 award();
 assert.equal(g.run('stats.xp'),25600);assert.equal(g.run('stats.level'),thresholds.filter(x=>x<=25600).length);
 assert.equal(g.run("persistentParty.getMember('esla').level"),11);assert.equal(g.run("persistentParty.getMember('esla').xp"),29201);
 const settled=g.run('JSON.stringify(stats)');award();assert.equal(g.run('JSON.stringify(stats)'),settled);
 // Both party members cross level 11→12 with the same total, independently.
 g.run("stats.level=11;stats.xp=29201");
 g.run("persistentParty.awardExperience('shared-boundary',16198)");
 assert.deepEqual(Array.from(g.run('persistentParty.getFieldView().members.map(m=>m.level)')),[11,11]);
 const views=Array.from(g.run('persistentParty.getFieldView().members.map(m=>m.progression.nextLevelXp)'));
 assert.deepEqual(views,[45400,45400]);
 g.run("persistentParty.awardExperience('shared-boundary-last-point',1)");
 assert.deepEqual(Array.from(g.run('persistentParty.getFieldView().members.map(m=>m.level)')),[12,12]);
 // An advanced legacy save may sit below the new XP floor. Keep the earned level.
 g.run('stats.level=18;stats.xp=285000');
 assert.equal(g.run('saveGame()&&loadGame()'),true);
 assert.equal(g.run('persistentParty.getFieldView().members[0].progression.progress'),0);
 g.run("persistentParty.awardExperience('old-high-level',1)");
 assert.equal(g.run('stats.level'),18);assert.equal(g.run('stats.xp'),285001);
 assert.equal(g.run('SAVE_VERSION'),5);
}};
