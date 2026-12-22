'use strict';

const suddenSpots=(()=>{
  const hut=FEN_LOGGERS_HUT;
  function tryDoor(){
    const id=regionalActiveMapId();
    if(id!==hut.outside&&id!==hut.id)return false;
    const p=regionalContext();
    if(!p)return false;
    const door=hut.doors.find(d=>d.source===p.mapId&&d.col===Math.floor(p.localPxX/TILE)&&d.row===Math.floor(p.localPxY/TILE));
    return !!door&&transitionToLocation({mapId:door.target,x:door.x,y:door.y,facing:door.facing,cooldown:true});
  }
  function report(){
    const names=persistentParty.getView().members.filter(m=>m.statuses.includes('sudden_spots')).map(m=>m.name);
    if(!names.length)return;
    const pages=[['Red spots spread from the bites.','Sudden Spots — '+names.join(', ')],
      ['Each step costs 10 HP and can spread the sickness to a companion. Even a night at the inn won’t cure it.']];
    if(dialogue.open)dialogue.pages.push(...pages);
    else openDialogue('Sudden Spots',pages);
  }

  const box=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  function drawCabin(){
    // Tucked under the trees. The worn step is the only entrance.
    ctx.save();ctx.translate(hut.doors[0].col*TILE,hut.doors[0].row*TILE);
    box('#1c261b',-24,-32,78,40);
    for(let i=0;i<6;i++){
      box(i%2?'#735035':'#62432e',-20,-30+i*6,72,5);
      box('#95734d',-19,-30+i*6,70,1);
    }
    for(let i=0;i<7;i++){
      const x=-27+4*i,y=-28-4*i,w=86-8*i;
      box('#222922',x,y,w,5);box('#47503a',x+1,y,w-2,3);
      for(let j=4;j<w-4;j+=11)box('#657049',x+j,y,5,2);
    }
    box('#363229',31,-55,9,18);box('#63614e',30,-56,11,3);
    box('#b28d5a',4,-24,24,30);box('#141813',7,-21,18,27);
    box('#987853',-15,-20,13,12);box('#25281c',-13,-18,9,8);
    box('#94734a',-16,-15,15,3);box('#59422d',2,6,28,6);box('#b09365',3,6,26,2);
    box('#a78b64',5,13,22,3);box('#746342',7,18,18,2);
    ctx.restore();
  }
  function drawRoom(){
    // Uneven timber boards over the encounter floor. Furniture footprints
    // come from the same list that sets collision on the physical map.
    for(let y=1;y<14;y++)for(let x=1;x<15;x++){
      const px=x*TILE,py=y*TILE;
      box('#37291f',px,py,32,32);
      for(let i=0;i<4;i++){
        const v=(x*5+y*7+i*11)%17;
        box(['#73533a','#694c35','#634730','#77573d'][v%4],px,py+i*8,32,7);
        box('#896847',px,py+i*8,32,1);box('#513924',px+v,py+i*8+4,10,1);
        if(v%3===0)box('#38291f',px+v,py+i*8,1,7);
      }
    }
    for(const x of [112,368]){
      box('#342d23',x,3,36,28);box('#948369',x+2,4,32,24);
      for(const off of [4,19]){
        box('#334c43',x+off,6,13,20);box('#73806a',x+off,6,13,7);
      }
      box('#473c2d',x-2,16,40,4);box('#a28a61',x-1,16,38,1);
    }
    for(const [kind,c,r] of hut.fixtures){
      ctx.save();ctx.translate(c*TILE,r*TILE);
      box('#403022',1,4,31,28);
      if(kind==='logs'){
        for(let i=0;i<3;i++){
          const y=1+9*i;
          box('#382318',1,y,30,10);box('#875736',3,y+1,26,7);box('#bd8851',4,y+2,22,2);
          box('#c9a36c',23,y+1,7,7);box('#876137',25,y+3,3,3);
        }
      }else if(kind==='cot'){
        box('#37291f',0,0,32,32);box('#918568',3,0,26,32);
        if(r===2)box('#d0ba8f',5,4,22,12);
        if(r>2){box('#395149',4,0,24,32);box('#526858',5,3,20,2);box('#203a30',7,10,2,14);}
      }else if(kind==='bench'){
        box('#412617',2,12,5,18);box('#412617',23,12,5,18);
        box('#ad7741',0,2,32,18);box('#6d4727',0,20,32,5);box('#e3b36b',0,3,32,2);
        if(c===7){box('#392a22',0,8,8,9);box('#a5b7ac',8,9,24,6);for(let j=9;j<32;j+=4)box('#a5b7ac',j,15,2,2);}
      }else if(kind==='stump'){
        box('#573a22',4,10,24,18);box('#99703c',5,10,20,15);box('#deb071',4,6,24,10);
        box('#654529',13,-9,4,20);box('#b6c0b2',9,-2,16,9);box('#747870',21,-4,5,13);
        for(let i=0;i<9;i++)box('#bc9569',i*5-6,28+i*7%11,3,2);
      }else{
        box('#a37749',2,2,28,26);box('#644024',5,5,22,20);
        for(let i=0;i<10;i++)box('#b88750',4+i*2,5+i*2,6,3);
      }
      ctx.restore();
    }
    for(const x of [30,450])for(let i=0;i<6;i++){
      box('#363321',x+i*4,442-i*2,3,6);box('#5f623c',x+i*4,441-i*2,2,3);
    }
    box('#9a8053',225,438,30,3);box('#9a8053',229,433,22,2);
  }
  function drawHut(){
    const id=regionalActiveMapId();
    if(id===hut.outside)drawCabin();
    if(id===hut.id){ctx.save();drawRoom();ctx.restore();}
  }
  function drawWarning(){
    if(!persistentParty.hasSpots()||menu.open||dialogue.open||choice.open||shop.open||debugMenu.open||warpMenu.open)return;
    const sick=persistentParty.getView().members.filter(m=>m.statuses.includes('sudden_spots'));
    if(!sick.length)return;
    ctx.save();ctx.font='bold 12px "Courier New", monospace';ctx.textAlign='left';
    const line='Sudden Spots   '+sick.map(m=>m.name+' '+(m.hp?m.hp+' HP':'Fallen')).join('   ');
    ctx.fillStyle='#230f19';ctx.fillRect(8,449,Math.min(496,ctx.measureText(line).width+18),22);
    ctx.fillStyle='#ffac9a';ctx.fillText(line,17,464,476);ctx.restore();
  }
  return Object.freeze({tryDoor,report,drawHut,drawWarning});
})();
