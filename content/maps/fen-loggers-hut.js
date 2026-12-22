'use strict';

// A discrete dead end off Willow Basin. The little stone threshold is safe.
// Only the worn floor beyond it participates in ordinary encounter rolls.
const FEN_LOGGERS_HUT=(()=>{
  const id='FEN_LOGGERS_HUT_MAP',outside='MAINLAND_CN6RN13_MAP';
  const map=Array.from({length:15},(_,y)=>Array.from({length:16},(_,x)=>
    !x||x===15||!y||y===14?INTERIOR_WALL:DUNGEON_FLOOR));
  const fixtures=[
    ['cot',2,2],['cot',2,3],['cot',2,4],
    ['logs',10,2],['logs',11,2],['logs',12,2],['logs',13,2],['logs',13,3],
    ['bench',6,6],['bench',7,6],['bench',8,6],['stump',10,7],
    ['logs',2,10],['logs',3,10],['logs',2,11],['logs',3,11],
    ['crate',12,10],['crate',13,10],['crate',13,11]
  ];
  for(const [,x,y] of fixtures)map[y][x]=TABLE;
  map[13][7]=INTERIOR_FLOOR;map[14][7]=INTERIOR_EXIT;
  const doors=[
    {source:outside,col:2,row:2,target:id,x:7.5*TILE,y:13.5*TILE,facing:'up'},
    {source:id,col:7,row:14,target:outside,x:3.5*TILE,y:2.5*TILE,facing:'right'}
  ];
  const pool=Object.freeze([
    ['rat_pack',['marsh_rat','marsh_rat','marsh_rat'],5],
    ['rat_pair',['marsh_rat','marsh_rat'],3],
    ['moths',['lantern_moth','lantern_moth'],1],
    ['rootworm',['fen_rootworm'],1]
  ].map(([key,enemies,weight])=>Object.freeze({id:'formation_loggers_'+key,
    enemies:Object.freeze(enemies.map(e=>'enemy_'+e)),weight})));
  return Object.freeze({id,outside,map,doors,fixtures,pool});
})();
