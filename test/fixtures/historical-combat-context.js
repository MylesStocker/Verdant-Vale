'use strict';
const harness=require('../harness');
// Recorded Formation/Party-Lab arithmetic predates the Chapter 1 balance pass.
// Keep its original opponents explicit, preserving exact RNG tapes, HP history,
// ordering and failure-atomicity assertions. Live starter balance is tested with
// the unmodified harness in 378-chapter-one-playtest.test.js.
function createContext(){
 const g=harness.createContext();
 g.run(`
  Object.assign(ENEMY_TEMPLATE_REGISTRY.enemy_marsh_wisp,{hp:14,maxHp:14,atk:5,def:1});
  Object.assign(ENEMY_TEMPLATE_REGISTRY.enemy_briar_hound,{hp:25,maxHp:25,atk:10,def:2});
  Object.assign(ENEMY_TEMPLATE_REGISTRY.enemy_sluice_slime,{hp:12,maxHp:12,atk:8,def:1});
 `);
 return g;
}
module.exports={...harness,createContext};
