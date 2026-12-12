'use strict';

// All sixteen canvases follow one scale. The size order changes between walls.
const ESTATE_PORTRAITS = (() => {
  const rows = [
    ['fish', [2,4,1,3], [
      'A silver sprat rests on a saucer beside one seed of fennel.',
      'A trout fills the oval green dish. Its tail just clears the painted rim.',
      'A broad pike runs the length of a blue platter between two butter boats.',
      'The sturgeon hangs over both ends of a board supported on a pair of chairs.'
    ]],
    ['roast', [3,1,4,2], [
      'One browned quail sits on a pink plate. The little folded wings nearly touch.',
      'A joint tied with dark twine fills a blue serving dish; onions ring the edge.',
      'A rib roast takes up a broad pewter platter, the white bones turned toward the light.',
      'An entire roast hog stretches from one end of the table to the other. The board bows under it.'
    ]],
    ['dessert', [4,2,3,1], [
      'A solitary jam tart has a pastry leaf scarcely larger than the turquoise saucer beneath it.',
      'A little iced cake fills a red plate. Three cherries interrupt a neat line of cream.',
      'A tiered almond cake spreads across a broad violet stand, with an apricot at each corner.',
      'A sugar palace occupies the table from end to end. Its pink towers throw shadows across the cloth.'
    ]],
    ['letters', [1,3,2,4], [
      'A single brass curl stands on an ivory saucer. It looks almost like a letter.',
      'Three hooked characters sit on a blue plate. The middle one is upside down, possibly.',
      'A bronze tangle of strokes sprawls over a wide pewter tray. None quite forms a readable word.',
      'An enormous lattice of gilt lettering fills the whole table. There is hardly space for the plates.'
    ]]
  ];
  return Object.freeze(rows.flatMap(([group, sizes, captions], r) =>
    sizes.map((size, c) => Object.freeze({
      id: 'estate_' + group + '_' + size, group, size, col: 3+c*3, row: 2+r*3,
      description: captions[size-1]
    }))));
})();

const ESTATE_FIXTURES = {
  PARLOUR: [['dresser',3,4],['table',10,4],['desk',3,9],['bench',12,8],['homebed',2,2],['bench',10,8],['table',11,8]],
  DINING: [['dresser',4,4],['cabinet',11,4],['table',6,7],['table',7,7],['table',8,7],['bench',7,6],['bench',7,8],['dresser',11,10]],
  KITCHEN: [['stove',3,3],['supply',2,6],['cargo',3,6],['supply',11,4],['tub',12,4],['table',9,8],['table',10,8],['cargo',12,10]],
  STUDY: [['cabinet',3,2],['cabinet',4,2],['cabinet',11,2],['dresser',12,8],['bench',2,11],['table',2,9],['desk',11,10]],
};
const ESTATE_MAPS = (() => {
  const names = {DRIVE:'Alder Drive', GALLERY:'Picture Gallery', PARLOUR:'Parlour', DINING:'Dining Room', KITCHEN:'Kitchen', STUDY:'Study', CHIMNEY:'Kitchen Chimney'};
  return Object.freeze(Object.entries(names).map(([key,name]) => {
    const drive=key==='DRIVE', chimney=key==='CHIMNEY';
    const map=Array.from({length:15},(_,y)=>Array.from({length:16},(_,x)=>{
      if(drive) return x<2||x>13||y===0||y===14?TREE:GRASS;
      if(chimney) return x<7||x>8||y<2||y===14?DUNGEON_WALL:DUNGEON_FLOOR;
      return x===0||x===15||y===0||y===14?INTERIOR_WALL:INTERIOR_FLOOR;
    }));
    if(drive){
      for(let y=2;y<=5;y++)for(let x=4;x<=11;x++)map[y][x]=TOWN_BUILDING;
      for(let y=6;y<=13;y++)map[y][7]=PATH;
      for(const [x,y] of [[3,7],[11,7],[3,10],[11,10],[4,12],[12,12]])map[y][x]=TREE;
    }
    if(key==='GALLERY')for(const p of ESTATE_PORTRAITS)map[p.row][p.col]=INTERIOR_WALL;
    if(key==='STUDY'){
      // A paneled book alcove projects from the north wall. Both aisles
      // beside its narrow end remain open for moving the two stools.
      for(const row of [1,2])for(const col of [6,7,8])map[row][col]=INTERIOR_WALL;
      map[3][7]=INTERIOR_WALL;
    }
    if(key==='DINING')for(const x of [10,12,13,14])map[7][x]=INTERIOR_WALL;
    for(const [,x,y] of ESTATE_FIXTURES[key]||[])map[y][x]=TABLE;
    return Object.freeze({key,id:'ESTATE_'+key+'_MAP',name:'Vennick House — '+name,map,contentKey:'estate_'+key.toLowerCase()});
  }));
})();
const ESTATE_CONTENT_KEYS=Object.freeze(Object.fromEntries(ESTATE_MAPS.map(m=>[m.id,m.contentKey])));
const ESTATE_GATE=Object.freeze({source:'MAINLAND_CN3RN5_MAP',col:13,row:11});
const ESTATE_DOORS=(()=>{
  const doors=[];
  // Each pair lands one tile inward, clear of the reciprocal trigger.
  const directions={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
  function link(a,b){
    for(const [src,dst] of [[a,b],[b,a]]){
      const [source,col,row]=src,[target,tc,tr,facing]=dst,[dx,dy]=directions[facing];
      doors.push(Object.freeze({source,col,row,target,x:(tc+dx+.5)*32,y:(tr+dy+.5)*32,facing}));
    }
  }
  const room=(key,c,r,f)=>['ESTATE_'+key+'_MAP',c,r,f];
  link([ESTATE_GATE.source,ESTATE_GATE.col,ESTATE_GATE.row,'up'],room('DRIVE',7,13,'up'));
  link(room('DRIVE',7,5,'down'),room('GALLERY',7,14,'up'));
  link(room('GALLERY',0,6,'right'),room('PARLOUR',14,6,'left'));
  link(room('GALLERY',15,6,'left'),room('DINING',1,6,'right'));
  link(room('PARLOUR',7,1,'down'),room('STUDY',7,13,'up'));
  link(room('DINING',7,1,'down'),room('KITCHEN',7,13,'up'));
  link(room('KITCHEN',7,2,'down'),room('CHIMNEY',7,13,'up'));
  for(const d of doors){
    const m=ESTATE_MAPS.find(m=>m.id===d.source);
    if(m)m.map[d.row][d.col]=INTERIOR_EXIT;
  }
  return Object.freeze(doors);
})();
