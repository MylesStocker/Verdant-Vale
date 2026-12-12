'use strict';

const estateFurniture = (() => {
  const study='ESTATE_STUDY_MAP', push=railPushController();
  const pieces=[
    {id:'left',col:6,row:4,dx:0,dy:1,bit:1},
    {id:'right',col:8,row:4,dx:0,dy:1,bit:2},
    {id:'desk',col:7,row:4,dx:1,dy:0,bit:4}
  ];
  function positions(mask=estate_furniture){
    return pieces.map(p=>{
      const offset=(mask&p.bit)?1:0;
      const col=p.col+p.dx*offset,row=p.row+p.dy*offset;
      return {...p,mapId:study,max:1,offset,col,row,x:(col+.5)*TILE,y:(row+.5)*TILE};
    });
  }
  function placementValid(mapId,x,y,state){
    if(mapId!==study)return true;
    const mask=typeof state==='number'?state:state?.estate_furniture??0;
    return positions(mask).every(obj=>!railObjectOverlaps(obj,x,y));
  }
  function update(dx,dy,dt=1/60){
    if(activeMap!==MAP_CATALOG[study].map||!toastEstate.examining()){push.reset();return;}
    push.update(positions(),dx,dy,dt,(p,next)=>{
      estate_furniture=next?estate_furniture|p.bit:estate_furniture&~p.bit;
    });
  }
  function resetRoom(){
    if(regionalActiveMapId()!==study||!toastEstate.examining()||!placementValid(study,player.x,player.y,0))return false;
    estate_furniture=0;
    push.reset();
    return true;
  }
  return Object.freeze({positions,placementValid,update,resetRoom,resetPressure:push.reset,
    blocks:(x,y)=>activeMap===MAP_CATALOG[study].map&&!placementValid(study,x,y,estate_furniture),
    recessOpen:()=>!!(estate_furniture&4)});
})();

const estateHouse=(()=>{
  const byMap=Object.fromEntries([...new Set(ESTATE_DOORS.map(d=>d.source))].map(id=>[id,ESTATE_DOORS.filter(d=>d.source===id)]));
  function tryDoor(){
    const loc=regionalContext(),doors=loc&&byMap[loc.mapId];
    if(!doors)return false;
    const col=Math.floor(loc.localPxX/TILE),row=Math.floor(loc.localPxY/TILE);
    const d=doors.find(d=>d.col===col&&d.row===row);
    if(!d||d.source===ESTATE_GATE.source&&!toastEstate.canEnter())return false;
    estateFurniture.resetPressure();
    return transitionToLocation({mapId:d.target,x:d.x,y:d.y,facing:d.facing,cooldown:true});
  }
  function rect(color,x,y,w,h){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  // Portable little still lifes. Frames, cloth, plate and lighting are shared
  // throughout the series, with the food itself painted at four comparable sizes.
  // Pixel silhouettes keep the small sprat, tail forks and irregular metal
  // lettering legible at the native 512×480 canvas resolution.
  const motifs={
    fish:[
      ['h..f....','thbssso.','.tsseseh','th.wws..','h.......'],
      ['.......ff......','h.....fss......','ht..hssbbss....','.htsbsssssssh..','..tssswssewssh.','.ht.wwwwsswwshh','ht....wwwww....','h........f.....'],
      ['.............ff.........','hh........hffss.........','thh....hssbbssssss......','.thh.hsbssssbbsssss.....','..tttssbbssssbbssssswh..','...ttssssswswssbssswewsh','..thhsswwwwwwwwwwwwssssh','.thh..wwwwwwwwwss.......','hh...........ssf........','h.............f.........'],
      ['..................ff..............','................ffsf..............','hh............ffsbss..............','.hh........hssbsssssss............','.thh....hsbssbssbssbssss..........','..thh.hsbssbssbssbssbsssss........','...tttsssbssbssbssbssssssss.......','....ttssssssssssssssssssssswsh....','...tthsswwsswwsswwsswwssswewssssh.','..thh...wwwwwwwwwwwwwwwwwwssssh...','.thh.......wwwwwwwsswwww..........','hh...............ssf..............','h................ff...............']
    ],
    letters:[
      ['..HHH..','..H..H.','...H.H.','.H..HH.','H.HH...','H......','.HHHH..'],
      ['.HHH.....H.....','H...H...H.H....','...HH...H..H...','..H......HH....','.HHH....H......','.H..H..HHHHH...','.....HH...H.H..','....H......H...'],
      ['..HHH...........H.......','.H...H....HH...H.HH.....','.H...H...H..H.H....H....','...HH....H..H.H...H.....','..H......HHH...H..HHH...','.HHHH..H.H....H.H....H..','....H..HH...HH...HH..H..','.....HH..H..H......HH...','..HH.....H.HH.......H...'],
      ['....HHHH.......H..........HHH.....','...H....H.....H.H....HH..H...H....','.......HH....H...H...H.H..HHH.....','..HH..H......H..H....H..H.H.......','.H..HH....HHH..H...HH....HHHHH....','.H...H...H...HH...H.....H....H....','..HHH....H....H.H..HH...H..HH.....','....H.....HH.HHHH....H.HH....H....','...HHHH.....H..H.H..H.H..HHH..HH..','.......HHH.H....H.HH.H.....H.H..H.','....HH....H.HH......H.....H..H..H.','...H..HHH.....H.....HHHHHH....HH..']
    ]
  };
  const fishPaint={h:'#274249',t:'#60988e',f:'#528f8e',b:'#3e777b',s:'#8fc8bb',w:'#dae2c9',e:'#182f35',o:'#293336'};
  function motif(group,size,cx,bottom){
    const rows=motifs[group][size-1],left=cx-Math.floor(rows[0].length/2);
    rows.forEach((line,i)=>{
      const y=bottom-rows.length+i;
      for(let j=0;j<line.length;){
        const pixel=line[j];let end=j+1;
        while(end<line.length&&line[end]===pixel)end++;
        if(pixel!=='.'){
          if(group==='letters'){
            rect('#49372d',left+j+1,y+1,end-j,2);
            rect(i%4===0?'#fae2a1':'#d9b971',left+j,y,end-j,2);
          }else rect(fishPaint[pixel],left+j,y,end-j,1);
        }
        j=end;
      }
    });
  }
  function paintPortrait(p,opened=false){
    const cx=(p.col+.5)*TILE,top=p.row*TILE-6;
    const size=p.size,width=[0,8,15,24,34][size],left=cx-Math.floor(width/2);
    // Individual oak picture stands leave the cross-aisles visibly open.
    for(const off of [-15,12]){
      rect('#423424',cx+off,top+29,4,13);rect('#a17e50',cx+off,top+36,1,5);
      rect('#57442f',cx+off-2,top+41,8,2);
    }
    rect('#483727',cx-26,top+2,53,37);
    rect('#8a603b',cx-26,top,52,36);
    rect('#d1a763',cx-25,top+1,50,2);
    rect('#b78b4d',cx-25,top+2,2,32);
    rect('#291e1c',cx-23,top+3,46,30);
    const walls=['','#53606a','#59604d','#694e4c','#565465'];
    rect(walls[size],cx-21,top+5,42,16);
    rect('#443831',cx-21,top+19,42,12);
    rect('#91765a',cx-21,top+20,42,4);
    const cloth=['','#c4ab88','#9aa9a4','#bca091','#c0ae84'][size];
    rect(cloth,cx-17,top+20,34,8);
    rect('#6d5750',cx-17,top+26,34,2);
    rect('#e1cba4',cx-16,top+22,32,2);
    for(const offset of [-18,16]){rect('#d2c2a5',cx+offset,top+16,2,5);rect('#e9d7b1',cx+offset-1,top+15,4,2);}
    rect('#55515a',left-2,top+20,width+4,3);
    rect('#ded2ab',left-2,top+19,width+4,2);
    if(p.group==='fish'){
      motif('fish',size,cx,top+20);
    }else if(p.group==='roast'){
      const h=size+3;
      rect('#6b3929',left,top+19-h+2,width,h-2);
      rect('#b86f3c',left+2,top+19-h,width-4,h-1);
      rect('#da9b56',left+3,top+19-h,width-6,2);
      if(size===1)rect('#dbba8a',left+6,top+15,3,2);
      if(size===2)for(const off of [4,9])rect('#e1be87',left+off,top+14,2,5);
      if(size===3)for(let i=4;i<22;i+=4)rect('#f0d1a1',left+i,top+10,2,6);
      if(size===4){
        rect('#b87945',left+25,top+9,6,7);rect('#bb814e',left+30,top+13,4,4);
        rect('#e1a86d',left+26,top+7,3,4);rect('#362d2c',left+29,top+11,1,1);
        rect('#c48b54',left-1,top+13,3,4);
      }
    }else if(p.group==='dessert'){
      rect('#a26a44',left,top+15,width,4);rect('#d49285',left+1,top+14,width-2,3);
      for(let n=1;n<size;n++){
        rect('#b77a74',left+n*3,top+14-n*3,width-6*n,4);
        rect('#efe0ba',left+n*3,top+13-n*3,width-6*n,2);
      }
      rect('#943e44',cx-1,top+11-(size-1)*3,3,3);
    }else{
      motif('letters',size,cx,top+19);
    }
    // The opened picture rests on its hinge. A shadow and brass catch remain.
    if(opened){
      rect('#2b2221',cx+26,top+4,6,29);rect('#b58a4e',cx+31,top+5,2,28);
      rect('#a38251',cx+25,top+9,2,4);rect('#a38251',cx+25,top+23,2,4);
    }
  }
  function drawEntry(){
    const x=ESTATE_GATE.col*TILE,y=ESTATE_GATE.row*TILE;
    for(const off of [2,27]){rect('#4c4036',x+off,y+8,4,21);rect('#b19c76',x+off-1,y+6,6,4);}
    for(const off of [5,11,17,23])rect('#634735',x+off,y+13,3,12);
    rect('#ac8659',x+4,y+13,24,3);rect('#896b49',x+4,y+22,24,3);
    rect('#d5c7a6',x+12,y+14,8,5);rect('#5c5145',x+14,y+16,4,1);
  }
  function drive(){
    const x=4*TILE,y=2*TILE;
    rect('#a39779',x,y+28,8*TILE,3*TILE);
    // Limewash and exposed corner stones under a steep, weathered hip roof.
    for(let r=0;r<6;r++)for(let c=0;c<8;c++){
      const tx=x+c*TILE+((r+c)%3)*4,ty=y+35+r*13;
      rect('#aea183',tx+2,ty,12,2);rect('#988c73',tx+8,ty+7,6,1);
    }
    for(const dx of [0,8*TILE-11])for(let n=0;n<8;n++)
      rect(n%2?'#857c68':'#9b9077',x+dx,y+34+n*11,11-(n%2)*3,9);
    for(let r=0;r<8;r++){
      const inset=(7-r)*5,py=y-13+r*7;
      rect('#514946',x-8+inset,py,8*TILE+16-inset*2,8);
      rect('#71625a',x-6+inset,py,8*TILE+12-inset*2,5);
      for(let xx=x+inset+(r%2)*8;xx<x+8*TILE-inset;xx+=17)rect('#63564f',xx,py,2,5);
    }
    rect('#443e36',x-9,y+43,8*TILE+18,4);
    rect('#7b6250',x+25,y-34,16,30);rect('#9b806c',x+26,y-20,9,3);
    rect('#544742',x+22,y-38,22,6);
    for(const col of [4,6,9,11]){
      const wx=col*TILE+6,wy=4*TILE;
      for(const side of [-7,19]){
        rect('#526359',wx+side,wy,6,23);
        for(let k=0;k<4;k++)rect('#758076',wx+side,wy+3+k*5,6,1);
      }
      rect('#493f35',wx-2,wy-3,22,27);rect('#8aaba7',wx,wy,18,19);
      rect('#b7c9b6',wx+1,wy+1,6,6);rect('#d6c6a4',wx+8,wy,2,19);
      rect('#d6c6a4',wx,wy+8,18,2);rect('#716352',wx-4,wy+21,26,3);
    }
    const doorX=7*TILE,doorY=5*TILE;
    rect('#604e3e',doorX-3,doorY-9,38,39);rect('#40392f',doorX+2,doorY-6,28,36);
    rect('#74573b',doorX+5,doorY-4,22,32);rect('#97764d',doorX+7,doorY-2,18,12);
    rect('#9cbdad',doorX+9,doorY,14,8);rect('#6b6151',doorX+15,doorY,2,8);
    rect('#564431',doorX+7,doorY+15,17,8);rect('#ceb37d',doorX+21,doorY+13,3,3);
    rect('#8e8069',doorX-3,doorY+28,38,4);
    // The two beds flank the walk. The lane still returns only to the meadow.
    for(const cx of [5,9])for(let j=0;j<14;j++){
      const fx=cx*TILE+(j*7)%40,fy=7*TILE+(j*11)%20;
      rect('#526846',fx,fy,3,4);rect(j%3?'#c7ac82':'#a47781',fx,fy-1,3,2);
    }
    drawPath(7*TILE,13*TILE);
  }
  function fireplace(){
    const x=7*TILE,y=2*TILE;
    rect('#7d6a5b',x-12,y-14,56,44);
    for(let r=0;r<5;r++)for(let c=0;c<4;c++)rect('#998674',x-11+c*14+(r%2)*2,y-13+r*8,11,6);
    rect('#4a3b35',x+1,y+2,30,28);rect('#272526',x+5,y+6,22,23);
    rect('#6c5241',x-15,y-16,62,6);rect('#ad8d6a',x-15,y-17,62,2);
    rect('#958779',x+7,y+25,16,3);rect('#5f5953',x+9,y+16,4,9);
  }
  function drawStudy(){
    const x=7*TILE,y=4*TILE;
    for(const col of [6,8]){
      const lx=col*TILE,ly=2*TILE;
      rect('#594332',lx,ly,32,32);
      for(let shelf=0;shelf<2;shelf++){
        for(let book=0;book<6;book++){
          const dy=(book*2+shelf)%4;
          rect(['#877660','#95695b','#647672','#b5a482'][(book+shelf)%4],
            lx+3+book*4,ly+3+shelf*14+dy,3,9-dy);
        }
        rect('#9a7851',lx+1,ly+12+shelf*14,30,3);
      }
    }
    rect('#997b56',x,3*TILE+4,2,24);rect('#997b56',x+30,3*TILE+4,2,24);
    rect('#3c3028',x+3,y-6,26,10);
    if(toastEstate.examining()||toast_clue_seen)rect('#bbab8d',x+13,y-4,12,5);
    for(const dy of [2,24])for(const dx of [1,22,41])rect('#af885b',x+dx,y+dy,12,2);
    for(const p of estateFurniture.positions()){
      if(p.id==='desk'){
        rect('#4c3527',p.col*TILE+1,p.row*TILE-5,30,11);
        rect('#997445',p.col*TILE+2,p.row*TILE-4,28,3);
        drawMornayFixture({kind:'desk',col:p.col,row:p.row});
      }else{
        rect('#4c382b',p.x-8,p.y-1,4,11);rect('#4c382b',p.x+4,p.y-1,4,11);
        rect('#785a39',p.x-10,p.y-8,20,11);rect('#ad895c',p.x-9,p.y-8,18,3);
      }
    }
    const bx=2*TILE+16,by=9*TILE+9;
    rect('#514636',bx-6,by+4,12,3);rect('#cbb681',bx-4,by,8,5);rect('#e3cca2',bx-1,by-3,2,4);
  }
  function parlour(){
    for(const [i,colors] of [['#7c443b','#c96b60'],['#505d80','#899ece'],['#627453','#9eb67c'],['#a1804d','#e3c172']].entries()){
      const x=10*TILE+2+i*7,y=4*TILE+9;
      rect(colors[0],x,y,7,7);rect('#3c3632',x+1,y+1,5,5);rect(colors[1],x+2,y+1,4,4);
    }
    rect('#b49762',10*TILE+26,4*TILE+1,2,8);rect('#d3bf83',10*TILE+21,4*TILE+1,7,3);
    const x=3*TILE,y=9*TILE;
    rect('#d1c3a2',x+8,y+5,15,10);for(let i=0;i<3;i++)rect('#73695e',x+10,y+7+i*2,8-i,1);
    rect('#525451',x+23,y+4,3,16);rect('#98978a',x+19,y+3,7,3);
    for(let i=0;i<3;i++)rect('#d3ac78',x+20+i*3,y+16+i*2,2,5);
  }
  function openDoor(){
    const x=11*TILE,y=7*TILE;
    drawInteriorFloor(x,y);
    rect('#4e3b2f',x+2,y,5,32);rect('#956c44',x+10,y+2,15,24);
    rect('#b0895a',x+11,y+3,3,24);rect('#e1bb68',x+21,y+15,9,3);
    rect('#e1bb68',x+27,y+13,4,6);rect('#644c36',x+28,y+15,2,2);
  }
  function chimney(){
    for(let y=2;y<=13;y++){
      const py=y*TILE;
      rect('#4b403c',7*TILE,py,64,32);
      for(let i=0;i<3;i++){
        rect('#63524a',7*TILE+2+i*21+(y%2)*2,py+1,16,5);
        rect('#57483f',7*TILE+i*21,py+16,14,4);
      }
      for(const off of [9,45])rect('#342d2b',7*TILE+off,py,4,TILE);
      rect('#968676',7*TILE+10,py+11,39,4);
    }
    rect('#b7b7a2',7*TILE+5,2*TILE,54,5);
    rect('#282428',7*TILE+2,13*TILE+22,60,10);
  }
  function draw(){
    const m=ESTATE_MAPS.find(m=>m.map===activeMap);if(!m)return;
    if(m.key==='DRIVE'){drive();return;}
    if(m.key==='CHIMNEY'){chimney();return;}
    for(const [kind,col,row] of ESTATE_FIXTURES[m.key]||[]){
      drawInteriorFloor(col*TILE,row*TILE);drawMornayFixture({kind,col,row});
    }
    for(const d of byMap[m.id])drawInteriorExit(d.col*TILE,d.row*TILE,false);
    if(m.key==='GALLERY')for(const p of ESTATE_PORTRAITS)paintPortrait(p,toast_stage>=2&&toastEstate.isCorrect(p.id,'cup'));
    if(m.key==='PARLOUR')parlour();
    if(m.key==='DINING')openDoor();
    if(m.key==='STUDY')drawStudy();
    if(m.key==='KITCHEN')fireplace();
    if(toastEstate.examining())drawTableware(m.key);
    toastEstateCombat.draw();
  }
  function drawTableware(room){
    for(const obj of ESTATE_TABLEWARE){
      if(obj.room!==room||stats.items.some(i=>i.name===obj.name))continue;
      const x=obj.col*TILE+17,y=obj.row*TILE+8;
      if(obj.id==='cup'){rect('#ded4b4',x-3,y-2,6,6);rect('#e4dabb',x+3,y,3,2);}
      else{rect('#d3d1bd',x,y,2,9);if(obj.id==='spoon')rect('#d3d1bd',x-1,y-2,4,4);
        if(obj.id==='fork'){rect('#d3d1bd',x-2,y-3,1,5);rect('#d3d1bd',x+2,y-3,1,5);rect('#d3d1bd',x-2,y+1,5,1);}
        if(obj.id==='knife')rect('#e4dabb',x-2,y-5,4,7);}
    }
  }
  function drawRaisedCup(){
    if(!toastEstate.cupRaised())return;
    const x=Math.round(player.x),y=Math.round(player.y);
    rect('#384268',x+5,y-5,7,6);rect('#cb9868',x+10,y-11,4,10);
    rect('#e6ba84',x+11,y-14,4,6);rect('#c8ad7e',x+10,y-21,8,8);
    rect('#f1d898',x+10,y-22,9,3);rect('#dbc18b',x+18,y-20,3,5);
    rect('#c9a56d',x+12,y-14,3,4);
  }
  return Object.freeze({tryDoor,draw,drawEntry,drawRaisedCup,paintPortrait});
})();
