'use strict';
const assert=require('assert/strict');
const deltas=require('../../Art/qa/shingle-underpass/grid-deltas.json');
const added=require('../../Art/qa/shingle-underpass/added-metadata.json');
function beforeShingleChunks(chunks){
 const copy=JSON.parse(JSON.stringify(chunks));
 for(const d of deltas){const c=copy.find(c=>c.mapId===d.mapId);assert.equal(c.map[d.row][d.col],d.toTile,'approved cave mouth '+d.mapId);c.map[d.row][d.col]=d.fromTile;}
 return copy;
}
function beforeShingleMetadata(metadata){
 const copy=JSON.parse(JSON.stringify(metadata));
 for(const [id,expected]of Object.entries(added)){assert.deepEqual(copy[id],expected,'exact new cave metadata '+id);delete copy[id];}
 return copy;
}
module.exports={beforeShingleChunks,beforeShingleMetadata};
