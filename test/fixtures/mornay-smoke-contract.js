/* Test-only identity contracts, shared by the browser smoke and VM regressions. */
'use strict';
const mornaySmokeContract=(()=>{
  function sameIds(actual,expected,label) {
    for(const [kind,ids] of [['actual',actual],['expected',expected]]) {
      if(!Array.isArray(ids)||!ids.length||ids.some(id=>typeof id!=='string'||!id))throw Error(label+': empty or invalid '+kind+' identities');
      if(new Set(ids).size!==ids.length)throw Error(label+': duplicate '+kind+' identities');
    }
    const missing=expected.filter(id=>!actual.includes(id)),unexpected=actual.filter(id=>!expected.includes(id));
    if(missing.length||unexpected.length)throw Error(label+': missing ['+missing.join(', ')+']; unexpected ['+unexpected.join(', ')+']');
    return true;
  }
  function readPlan(text) {
    const section=text.split('## Complete roster\n')[1]?.split('\n## ')[0];
    if(!section)throw Error('Mornay plan: missing complete roster section');
    const residents=section.split('\n').filter(line=>/^\| `mornay_/.test(line)).map(line=>{
      const cells=line.split('|').slice(1,-1).map(cell=>cell.trim().replace(/`/g,''));
      return {id:cells[0],name:cells[1],mapId:cells[2],locations:cells.slice(2,5).join(' ').match(/MORNAY_[A-Z_0-9]+_MAP/g)||[]};
    });
    sameIds(residents.map(r=>r.id),residents.map(r=>r.id),'Mornay plan roster');
    const roomMaps=Array.from(text.matchAll(/^\| `mornay_[a-z_0-9]+` \/ `(MORNAY_[A-Z_0-9]+_MAP)` \|/gm),m=>m[1]);
    if(!roomMaps.length)throw Error('Mornay plan: missing interior matrix');
    return {residents,roomMaps};
  }
  function expectedRoomMaps(plan,exteriorIds) {
    return [...new Set([...plan.roomMaps,...plan.residents.flatMap(r=>r.locations)])].filter(id=>!exteriorIds.includes(id));
  }
  return {sameIds,readPlan,expectedRoomMaps};
})();
if(typeof module!=='undefined')module.exports=mornaySmokeContract;
