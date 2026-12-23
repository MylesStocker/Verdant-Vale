'use strict';

// Read-only town dressing. Every solid fixture shares its authored tile with
// MORNAY_ROOM_FIXTURES. Exterior props sit on existing building massing;
// no new collision, transition or persistent-state authority lives here.
const MORNAY_STREET_DRESSING = Object.freeze({
  MORNAY_OLD_FORT_MAP: ['stone','watch'],
  MORNAY_NORTH_UPPER_WEST_MAP: ['kept','ledger'],
  MORNAY_NORTH_UPPER_EAST_MAP: ['kept','collegium'],
  MORNAY_NORTH_LOWER_WEST_MAP: ['nets','harbour'],
  MORNAY_NORTH_LOWER_EAST_MAP: ['rope','shipping'],
  MORNAY_MIDDLE_UPPER_WEST_MAP: ['cargo','scales'],
  MORNAY_MIDDLE_UPPER_CENTRAL_WEST_MAP: ['market','provisions'],
  MORNAY_MIDDLE_UPPER_CENTRAL_EAST_MAP: ['paper','office'],
  MORNAY_MIDDLE_UPPER_EAST_MAP: ['repair','survey'],
  MORNAY_MIDDLE_LOWER_WEST_MAP: ['cart','fish'],
  MORNAY_MIDDLE_LOWER_CENTRAL_WEST_MAP: ['tools','gear'],
  MORNAY_MIDDLE_LOWER_CENTRAL_EAST_MAP: ['tools','printing'],
  MORNAY_MIDDLE_LOWER_EAST_MAP: ['laundry','housing'],
  MORNAY_SOUTH_UPPER_WEST_MAP: ['laundry','care'],
  MORNAY_SOUTH_UPPER_EAST_MAP: ['stone','watch'],
  MORNAY_WEST_GATE_MAP: ['cart','lodging'],
  MORNAY_EAST_GATE_MAP: ['cart','hiring']
});
const MORNAY_DOOR_LABELS = Object.freeze({
  watchhouse:'WATCHHOUSE / JAIL',office:'REGIONAL IJC',infirmary:'INFIRMARY',provisioner:'PROVISIONS',apothecary:'APOTHECARY',
  workgear:'WORK GEAR',chandler:'CHANDLERY',gate_inn:"WOLD'S INN",commercial_inn:'LEDGER HOUSE',
  school:'WARD SCHOOL',harbour:'HARBOUR / CUSTOMS',warehouse:'FEN WAREHOUSE',workshop:'WORKSHOPS',
  laundry:'LAUNDRY',boarding:'BOARDING',court:'SHARED COURT'
});
// Coordinate-only adaptations of drawHouseFurniture, the Calwick office desks
// and both ward schools. Never invoke their map-gated wrappers or spoof state.
function drawMornayChair(x,y) {
  ctx.fillStyle='#4a2c18';ctx.fillRect(x-8,y-13,16,22);
  ctx.fillStyle='#95643b';ctx.fillRect(x-6,y-11,12,5);ctx.fillRect(x-7,y+1,14,5);
  ctx.fillStyle='#382416';ctx.fillRect(x-7,y+7,3,5);ctx.fillRect(x+4,y+7,3,5);
}
function drawMornayFixture(f) {
  const x=f.col*TILE,y=f.row*TILE;
  if(f.kind==='bars'||f.kind==='barredDoor'){
    const vertical=f.axis==='vertical';
    ctx.fillStyle='#343e3f';
    for(const rail of [5,24])ctx.fillRect(x+(vertical?rail:0),y+(vertical?0:rail),vertical?3:32,vertical?32:3);
    ctx.fillStyle='#777e75';
    for(let n=3;n<32;n+=7)ctx.fillRect(x+(vertical?5:n),y+(vertical?n:3),vertical?22:3,vertical?3:26);
    if(f.kind==='barredDoor'){
      ctx.fillStyle='#ad9060';ctx.fillRect(x+13,y+12,7,9);
      ctx.fillStyle='#272d2b';ctx.fillRect(x+16,y+15,2,4);
    }
    return;
  }
  if(f.kind==='privy'){
    ctx.fillStyle='#423b2d';ctx.fillRect(x+2,y+2,28,30);
    ctx.fillStyle='#71674d';ctx.fillRect(x+4,y+6,24,25);
    ctx.fillStyle='#2d3028';ctx.fillRect(x+10,y+12,12,19);
    ctx.fillStyle='#93856a';ctx.fillRect(x,y,32,6);ctx.fillRect(x+20,y+24,3,2);
    return;
  }
  if(f.kind==='bed'){drawInfirmaryBed(x,y,f.w||2);return;}
  if(f.kind==='table'){drawTable(x,y);return;}
  if(f.kind==='homebed'){
    ctx.fillStyle='#4b301e';ctx.fillRect(x+3,y+3,26,27);
    ctx.fillStyle='#d6c9ad';ctx.fillRect(x+5,y+5,22,23);
    ctx.fillStyle='#eee2c6';ctx.fillRect(x+6,y+6,20,6);
    ctx.fillStyle='#5f7790';ctx.fillRect(x+5,y+14,22,14);
    ctx.fillStyle='#8796a3';ctx.fillRect(x+5,y+14,22,3);
  }else if(f.kind==='desk'||f.kind==='studentdesk'||f.kind==='press'){
    const h=f.kind==='studentdesk'?10:13;
    ctx.fillStyle='#4b2c15';ctx.fillRect(x+5,y+14,3,15);ctx.fillRect(x+24,y+14,3,15);
    ctx.fillStyle='#7a4a20';ctx.fillRect(x+3,y+3,26,h);
    ctx.fillStyle='#9a6830';ctx.fillRect(x+3,y+3,26,3);
    ctx.fillStyle='#3a1e08';ctx.fillRect(x+3,y+3+h,26,3);
    ctx.fillStyle='#f0ecdc';ctx.fillRect(x+6,y+7,9,6);
    ctx.fillStyle='#b3a88c';ctx.fillRect(x+8,y+9,5,1);
    ctx.fillStyle='#181018';ctx.fillRect(x+23,y+7,3,4);
    if(f.kind==='press'){
      // Small screw hand-press on the existing solid desk footprint.
      ctx.fillStyle='#332d29';ctx.fillRect(x+4,y+1,4,20);ctx.fillRect(x+24,y+1,4,20);
      ctx.fillRect(x+4,y+1,24,4);ctx.fillRect(x+15,y+3,3,10);ctx.fillRect(x+9,y+11,16,3);
      ctx.fillStyle='#d4c6a1';ctx.fillRect(x+8,y+16,17,6);
      ctx.fillStyle='#49423a';ctx.fillRect(x+11,y+17,10,1);ctx.fillRect(x+11,y+19,8,1);
    }
  }else if(f.kind==='stove'){
    ctx.fillStyle='#303438';ctx.fillRect(x+5,y+7,22,20);ctx.fillRect(x+12,y,8,9);
    ctx.fillStyle='#161a1e';ctx.fillRect(x+8,y+10,6,3);ctx.fillRect(x+19,y+10,5,3);ctx.fillRect(x+9,y+18,14,6);
    ctx.fillStyle='#9e6942';ctx.fillRect(x+11,y+21,9,2);
    ctx.fillStyle='#202326';ctx.fillRect(x+6,y+27,3,4);ctx.fillRect(x+23,y+27,3,4);
  }else if(f.kind==='cabinet'||f.kind==='dresser'){
    ctx.fillStyle=f.kind==='cabinet'?'#555b59':'#69472c';ctx.fillRect(x+3,y+2,26,28);
    ctx.fillStyle=f.kind==='cabinet'?'#787d72':'#90693e';ctx.fillRect(x+4,y+2,24,3);
    for(let i=0;i<3;i++){
      ctx.fillStyle='#373c38';ctx.fillRect(x+5,y+11+i*7,22,1);
      ctx.fillStyle='#b4a476';ctx.fillRect(x+13,y+7+i*7,6,2);
    }
  }else if(f.kind==='supply'){
    ctx.fillStyle='#4f3422';ctx.fillRect(x+2,y+1,28,29);
    for(let i=0;i<2;i++){
      ctx.fillStyle='#a17a4c';ctx.fillRect(x+3,y+14+i*13,26,3);
      for(let j=0;j<3;j++){
        ctx.fillStyle=['#a7a88b','#777f72','#c3b493'][j];ctx.fillRect(x+5+j*8,y+5+i*13,5,9);
        ctx.fillStyle='#443d32';ctx.fillRect(x+6+j*8,y+3+i*13,3,2);
      }
    }
  }else if(f.kind==='tub'){
    ctx.fillStyle='#9a8a69';ctx.fillRect(x+3,y+4,26,24);
    ctx.fillStyle='#465d62';ctx.fillRect(x+6,y+6,20,17);
    ctx.fillStyle='#d0cbbc';ctx.fillRect(x+4,y+7,9,13);
    ctx.fillStyle='#453e36';ctx.fillRect(x+3,y+25,26,3);
  }else{
    ctx.fillStyle='#493426';ctx.fillRect(x+4,y+19,4,12);ctx.fillRect(x+24,y+19,4,12);
    ctx.fillStyle=f.kind==='cargo'?'#705838':'#786047';ctx.fillRect(x+2,y+5,28,18);
    ctx.fillStyle='#a18a62';ctx.fillRect(x+2,y+5,28,3);
    if(f.kind==='cargo'){
      ctx.fillStyle='#403927';ctx.fillRect(x+6,y+6,3,21);ctx.fillRect(x+23,y+6,3,21);
      ctx.fillStyle='#c6b98e';ctx.fillRect(x+12,y+13,7,5);
    }else if(f.kind==='bench'){
      ctx.fillStyle='#b2a996';ctx.fillRect(x+5,y+14,19,3);ctx.fillRect(x+19,y+9,5,11);
    }else{
      ctx.fillStyle='#d2c6a1';ctx.fillRect(x+6,y+10,10,8);
      ctx.fillStyle='#474852';ctx.fillRect(x+22,y+10,4,7);
    }
  }
}
// An opt-in pose adapter keeps existing town sprites unchanged. Chairs are
// occupied solid NPC anchors, not a second collision object or saved state.
function drawMornayResident(npc,rt) {
  const facing=rt?.facing||npc.facing||'down';
  const stepping=rt&&!rt.done&&!rt.frozen&&rt.moving&&rt.pauseLeft===0;
  const seated=npc.pose==='seated';
  if(seated)drawMornayChair(npc.x,npc.y);
  ctx.save();
  if(seated){ctx.translate(0,npc.y*.18);ctx.scale(1,.82);}
  if(npc.spriteType==='worker')drawWalkingWorker(npc,facing,rt?.step||0,!!stepping);
  else if(npc.spriteType==='patron')drawWalkingPatron(npc,facing,rt?.step||0,!!stepping);
  else {
    drawGenericNPC(npc);
    const child=npc.spriteType==='child',x=Math.round(npc.x),y=Math.round(npc.y);
    const ey=y-(child?11:15),skin=child?'#b88060':'#c09070';
    ctx.fillStyle=skin;ctx.fillRect(x-(child?2:3),ey,7,2);
    if(facing==='up'){
      ctx.fillStyle=npc.hairColor;ctx.fillRect(x-(child?4:5),y-(child?15:21),child?8:10,child?7:10);
    }else{
      const shift=facing==='left'?-1:facing==='right'?1:0;
      ctx.fillStyle='#181620';ctx.fillRect(x-(child?2:3)+shift,ey,2,2);ctx.fillRect(x+1+shift,ey,2,2);
    }
  }
  ctx.restore();
}
function drawMornayStreetProp(kind,x,y) {
  if(kind==='laundry'){
    ctx.fillStyle='#b2a991';ctx.fillRect(x,y,100,2);
    for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#9b9d8b':'#cdc9b0';ctx.fillRect(x+6+i*23,y+2,16,17+i%2*5);}
  }else if(kind==='nets'||kind==='rope'){
    ctx.strokeStyle='#9c8b66';ctx.lineWidth=2;
    for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(x+i*13,y);ctx.lineTo(x+i*13+16,y+26);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x,y+i*6);ctx.lineTo(x+70,y+i*6);ctx.stroke();}
  }else if(kind==='cart'){
    ctx.fillStyle='#302c28';ctx.fillRect(x+5,y+24,12,9);ctx.fillRect(x+52,y+24,12,9);
    ctx.fillStyle='#806343';ctx.fillRect(x,y,70,25);ctx.fillStyle='#ac8b59';
    for(let i=0;i<4;i++)ctx.fillRect(x+3,y+3+i*6,64,2);
    ctx.fillRect(x+69,y+9,23,4);
  }else if(kind==='market'){
    for(let i=0;i<3;i++){ctx.fillStyle='#6c5337';ctx.fillRect(x+i*27,y,23,23);
      ctx.fillStyle=['#a57a45','#74815c','#867e69'][i];ctx.fillRect(x+3+i*27,y+3,17,15);}
  }else if(kind==='tools'||kind==='repair'){
    ctx.fillStyle='#71583e';ctx.fillRect(x,y+8,86,18);ctx.fillStyle='#b3aaa0';
    ctx.fillRect(x+8,y+12,30,3);ctx.fillRect(x+33,y+7,5,13);ctx.fillRect(x+56,y+12,22,4);
  }else if(kind==='cargo'){
    for(let i=0;i<3;i++){ctx.fillStyle='#756045';ctx.fillRect(x+i*28,y,24,28);
      ctx.fillStyle='#403c33';ctx.fillRect(x+i*28,y+6,24,3);ctx.fillRect(x+i*28,y+21,24,3);}
  }else if(kind==='kept'){
    ctx.fillStyle='#71806a';ctx.fillRect(x,y,80,9);ctx.fillStyle='#9a9d83';ctx.fillRect(x+3,y+2,74,3);
  }else if(kind==='paper'){
    ctx.fillStyle='#d2c4a0';ctx.fillRect(x+8,y,26,23);ctx.fillRect(x+41,y+2,24,20);
  }else if(kind==='stone'){
    ctx.fillStyle='#444952';ctx.fillRect(x,y,80,3);ctx.fillRect(x+23,y,3,19);
  }
}
// Domestic wooden stairs use the established floor/palette and ordinary room
// transition tiles. Presentation does not introduce another movement authority.
function drawMornayStairs(col, row, up) {
  const x=col*TILE,y=row*TILE;
  drawInteriorFloor(x,y);
  ctx.fillStyle='#3c3028';ctx.fillRect(x+3,y+2,26,30);
  for(let step=0;step<5;step++){
    const inset=up?5-step:step+1,sy=y+4+step*5;
    ctx.fillStyle='#725236';ctx.fillRect(x+inset,sy,32-2*inset,5);
    ctx.fillStyle='#b29061';ctx.fillRect(x+inset,sy,32-2*inset,1);
  }
  ctx.fillStyle='#453225';ctx.fillRect(x+2,y+2,2,30);ctx.fillRect(x+28,y+2,2,30);
}

// Two reliefs set into the existing brickwork. The inspect point is at the sill.
function drawOldFortMemorial(notice) {
  const x=notice.x*TILE, y=notice.y*TILE;
  const cut=(dx,dy,w,h,colour)=>{
    ctx.fillStyle=colour;
    ctx.fillRect(x+dx,y+dy,w,h);
  };
  const shadow='#393937', dark='#545750', stone='#929183', light='#c2bba1';
  if(notice.memorial==='wreath'){
    // A stepped crest and two rolls of names flank a wreath of dried leaves.
    cut(-31,-25,62,28,shadow);
    cut(-29,-23,58,23,stone);
    cut(-31,-25,62,2,light);
    for(const left of [-27,12]){
      cut(left,-20,15,18,dark);
      for(const [i,w] of [9,11,7,10,8].entries()){
        cut(left+2,-18+i*3,w,1,'#d9d5bc');
        cut(left+4,-18+i*3,1,1,stone);
      }
    }
    cut(-12,-31,24,32,shadow);
    cut(-8,-35,16,5,shadow);
    cut(-5,-37,10,3,shadow);
    cut(-4,-35,8,3,light);
    cut(-7,-33,14,5,light);
    cut(-10,-30,20,30,light);
    cut(-8,-28,16,28,stone);
    cut(-8,-23,16,21,dark);
    cut(-2,-30,4,5,dark);
    cut(-4,-29,8,3,dark);
    cut(-2,-29,4,2,'#caa76c');
    for(const side of [-1,1]){
      for(const [dx,dy] of [[2,-20],[5,-18],[6,-15],[5,-12],[3,-10]]){
        cut(side*dx-1,dy,3,3,'#977143');
        cut(side*dx-1,dy,2,2,'#d2b36e');
      }
    }
    cut(-1,-9,3,4,'#a0573c');
    cut(-4,-6,2,3,'#ac6749');
    cut(3,-7,2,4,'#ac6749');
    cut(-33,-1,66,5,shadow);
    cut(-32,-1,64,2,light);
    cut(-30,1,60,2,stone);
    cut(22,-25,4,2,stone);
    cut(26,-25,2,4,dark);
    cut(23,-22,2,4,dark);
    cut(21,-18,2,2,stone);
    cut(-27,-20,3,4,stone);
    cut(-22,-10,5,1,stone);
    cut(-25,-1,3,2,dark);
  }else{
    // Water-stained stone, a chipped corner, and an empty band below the boat.
    cut(-22,-20,44,23,shadow);
    cut(-21,-19,41,20,'#78847a');
    cut(-23,-23,40,5,shadow);
    cut(-22,-22,38,3,stone);
    cut(-21,-22,31,1,light);
    cut(15,-20,4,3,stone);
    cut(-17,-16,34,13,'#66736b');
    cut(-13,-15,3,3,light);
    cut(10,-16,3,4,light);
    cut(-11,-13,22,2,light);
    cut(-9,-11,18,2,'#b2b198');
    cut(-6,-9,12,1,stone);
    for(const dx of [-13,-4,6])cut(dx,-6,7,1,'#87978a');
    for(const dx of [-2,4]){
      cut(dx,-16,2,3,dark);
      cut(dx-1,-13,2,2,dark);
      cut(dx-2,-11,2,2,dark);
      cut(dx-4,-9,3,2,dark);
    }
    cut(-20,-1,41,2,stone);
    for(const [dx,dy] of [[-21,-20],[-18,-17],[-14,-17],[13,-17],[16,-15],[14,-6],[-19,-3]]){
      cut(dx,dy,5,3,'#556245');
      cut(dx+1,dy,3,1,'#92975e');
    }
  }
  drawSpaceInteractionHint(x,y-16,!menu.open && nearPlayer(x,y,notice.radius));
}

function drawMornayContent() {
  if(!inTown||currentTownId!=='mornay')return;
  const id=mapIdForRef(activeMap),room=mornayRoomForMap(id);
  ctx.save();
  if(room){
    // Doors and stairs identify themselves; omit navigation captions in-world.
    const entrance=mornayInteriorEntrance(room);
    drawInteriorExit(entrance.col*TILE,entrance.exitRow*TILE,false);
    // The existing terrain remains visible; a light floor motif gives each kind
    // its own palette without painting over doors, actors or furniture.
    const colors={infirmary:'#626b63',school:'#716a51',office:'#63616a',warehouse:'#555044',laundry:'#53636a'};
    ctx.fillStyle=colors[room.kind]||'#685b4c';
    for(let row=2;row<14;row++)for(let col=1;col<15;col++)if(activeMap[row][col]===INTERIOR_FLOOR)
      ctx.fillRect(col*TILE+2,row*TILE+27,28,2);
    // TABLE supplies collision only; remove its default table art before drawing
    // each authored object so cabinets and beds do not stand on ghost tables.
    for(const f of MORNAY_ROOM_FIXTURES[room.id]){
      for(let dx=0;dx<(f.w||1);dx++)drawInteriorFloor((f.col+dx)*TILE,f.row*TILE);
      // Furniture and actors are drawn together by depth after this floor pass.
    }
    if(room.damp){
      // Persistent water damage, not a simulated rising tide or a collision patch.
      for(let row=0;row<15;row++)for(let col=0;col<16;col++){
        if(activeMap[row][col]===INTERIOR_WALL&&activeMap[row+1]?.[col]===INTERIOR_FLOOR){
          ctx.fillStyle='#4b625d';ctx.fillRect(col*TILE+2,row*TILE+22,28,3);
          ctx.fillStyle='#59685b';ctx.fillRect(col*TILE+6,row*TILE+25,5,7);
        }
      }
      for(const [col,row]of [[5,8],[10,9],[6,11],[11,12]])if(activeMap[row][col]===INTERIOR_FLOOR){
        ctx.fillStyle='#51696b';ctx.fillRect(col*TILE+5,row*TILE+14,20,5);ctx.fillRect(col*TILE+12,row*TILE+11,14,4);
        ctx.fillStyle='#7e8c82';ctx.fillRect(col*TILE+7,row*TILE+14,12,1);
      }
    }
    // The HUD map title owns room names; only functional markings remain here.
    ctx.textAlign='center';
    if(room.kind==='school'){
      ctx.fillStyle='#65472e';ctx.fillRect(76,34,344,27);
      ctx.fillStyle='#243c36';ctx.fillRect(80,37,336,20);
      ctx.fillStyle='#b6bc9c';ctx.font='11px "Courier New", monospace';
      ctx.fillText('READING       7 + 8 = 15       MEASURES',248,51);
      ctx.fillStyle='#a58b63';ctx.fillRect(76,59,344,3);
    }
    if(room.kind==='infirmary'){
      ctx.fillStyle='#303a3d';ctx.fillRect(48,37,416,20);
      ctx.fillStyle='#c8c0a3';ctx.font='10px "Courier New", monospace';ctx.fillText('ORDINARY CARE · REGISTERED HEALER ON STAFF',256,51);
    }
    if(room.kind==='watchhouse'){
      // Reuse the sluice's damp masonry vocabulary without importing its tile
      // semantics. These remain ordinary, encounter-free interior tiles.
      for(let row=0;row<15;row++)for(let col=0;col<16;col++){
        const tile=activeMap[row][col];
        if(tile===INTERIOR_WALL)drawSluiceWall(col*TILE,row*TILE);
        else if((tile===INTERIOR_FLOOR||tile===TABLE)&&!(row<5&&col<5))drawSluiceFloor(col*TILE,row*TILE);
      }
      // The yard is visible beyond the locked screen; its enclosure is authored
      // collision, while gravel, damp and windows are presentation only.
      for(let row=7;row<=13;row++)for(let col=12;col<=14;col++){
        ctx.fillStyle='#777465';ctx.fillRect(col*TILE,row*TILE,TILE,TILE);
        ctx.fillStyle='#5c6154';ctx.fillRect(col*TILE+5,row*TILE+8,3,2);ctx.fillRect(col*TILE+22,row*TILE+24,4,2);
      }
      for(const col of [2,4,8,10]){
        ctx.fillStyle='#263b39';ctx.fillRect(col*TILE+4,14*TILE+3,22,19);
        ctx.fillStyle='#7b8276';for(let dx=7;dx<27;dx+=7)ctx.fillRect(col*TILE+dx,14*TILE+3,2,19);
        ctx.fillStyle='#4c5c4b';ctx.fillRect(col*TILE,14*TILE+24,26,3);
      }
      ctx.fillStyle='#4d4536';ctx.fillRect(14*TILE+3,4*TILE+1,26,25);
      ctx.fillStyle='#c7b891';ctx.fillRect(14*TILE+6,4*TILE+3,20,20);
      ctx.fillStyle='#68604e';for(let i=0;i<4;i++)ctx.fillRect(14*TILE+9,4*TILE+7+i*4,14,1);
      // Patched desk and salt-damaged masonry, without extra collision.
      ctx.fillStyle='#6b7564';ctx.fillRect(32,100,5,23);ctx.fillRect(477,280,3,55);
    }
    if(room.kind==='attic'){
      // Pinned drying sheets and patched roof timbers: read-only room dressing.
      for(let col=3;col<=11;col+=4){
        ctx.fillStyle='#4a3729';ctx.fillRect(col*TILE,32,6,30);
      }
      for(let i=0;i<4;i++){
        const x=144+i*29,y=105;
        ctx.fillStyle='#cfbd95';ctx.fillRect(x,y,21,27);
        ctx.fillStyle='#5b5243';for(let line=0;line<4;line++)ctx.fillRect(x+3,y+5+line*5,15-(line%2)*3,1);
      }
    }
    if(room.connection==='stairs'||room.connection==='hatch'){
      const entrance=mornayInteriorEntrance(room);
      drawMornayStairs(entrance.col,entrance.exitRow,!!room.stairsDown);
    }
    for(const child of MORNAY_BUILDINGS.filter(b=>b.sourceMapId===id)){
      if(child.connection==='hatch'){
        // Disguised ceiling access: collision/transition stays with the ordinary door.
        const x=child.doorCol*TILE,y=child.doorRow*TILE;
        drawInteriorFloor(x,y);
        ctx.fillStyle='#514738';ctx.fillRect(x+5,y+4,22,2);ctx.fillRect(x+26,y+4,1,18);
        ctx.fillStyle='#aaa08a';ctx.fillRect(x+22,y+11,1,15);ctx.fillRect(x+20,y+25,5,2);
        continue;
      }
      if(child.connection==='stairs'){
        drawMornayStairs(child.doorCol,child.doorRow,!child.stairsDown);
        continue;
      }
      const x=(child.doorCol+.5)*TILE,y=child.doorRow*TILE-5,label=child.sign||'ROOMS';
      ctx.font='10px "Courier New", monospace';const w=ctx.measureText(label).width+8;
      ctx.fillStyle='#48483e';ctx.fillRect(x-w/2,y-9,w,12);
      ctx.fillStyle='#ddd0a9';ctx.fillText(label,x,y);
    }
  }else{
    if(mornayTownDefinition(id)?.district==='fleck')drawFleckWaterfront(id);
    const dressing=MORNAY_STREET_DRESSING[id];
    if(dressing){
      // The lower east building face is outside every mandatory road/berth.
      const west=['laundry','nets','rope','repair'].includes(dressing[0]);
      drawMornayStreetProp(dressing[0],(west?1:10)*TILE+12,(dressing[0]==='kept'?2:11)*TILE+4);
      if(dressing[1]==='fish'){
        drawMornayStreetProp('cargo',TILE+14,11*TILE+4);
        ctx.fillStyle='#b0ab94';for(let i=0;i<5;i++)ctx.fillRect(53+i*12,10*TILE+10,8,3);
      }
      if(dressing[1]==='scales'){
        ctx.fillStyle='#a09a83';ctx.fillRect(12*TILE,10*TILE,3,29);ctx.fillRect(11*TILE+13,10*TILE+4,38,3);
      }
      if(dressing[1]==='collegium'){
        ctx.fillStyle='#8a8a80';ctx.fillRect(10*TILE+4,6*TILE-4,5*TILE-8,12);
        ctx.fillStyle='#343c43';for(let i=0;i<12;i++)ctx.fillRect(10*TILE+8+i*12,6*TILE-12,3,24);
        ctx.fillStyle='#ddd0a9';ctx.font='bold 10px "Courier New", monospace';ctx.textAlign='center';
        ctx.fillText('CIVIC COLLEGIUM',12.5*TILE,3*TILE);ctx.font='9px "Courier New", monospace';ctx.fillText('FEES · ADMISSION BY APPOINTMENT',12.5*TILE,3*TILE+13);
      }
      if(dressing[1]==='survey'){
        ctx.fillStyle='#c7b99c';ctx.font='bold 10px "Courier New", monospace';ctx.textAlign='center';ctx.fillText('HYDROGRAPHIC OFFICE',12.5*TILE,3*TILE);
      }
    }
    for(const home of MORNAY_RESIDENTIAL_FACADES.filter(f=>f.mapId===id)){
      const x=home.col*TILE,y=home.row*TILE;
      ctx.fillStyle='#463a30';ctx.fillRect(x+7,y+7,18,25);
      ctx.fillStyle='#78624b';ctx.fillRect(x+9,y+9,14,23);
      ctx.fillStyle='#bea574';ctx.fillRect(x+19,y+21,2,2);
      drawMornayResidentialWindows(home.col,home.row,home.row>=8?'up':'down',home.units>1);

    }
    for(const b of MORNAY_BUILDINGS.filter(b=>b.sourceMapId===id)){
      if(b.kind==='watchhouse'){
        for(const col of [11,13]){
          const x=col*TILE,y=12*TILE;
          ctx.fillStyle='#293633';ctx.fillRect(x+5,y+3,22,21);
          ctx.fillStyle='#8a8e80';for(let dx=8;dx<27;dx+=7)ctx.fillRect(x+dx,y+3,2,21);
          ctx.fillStyle='#58604d';ctx.fillRect(x+3,y+26,26,3);
        }
      }
      if(['house','corridor','boarding'].includes(b.kind))drawMornayResidentialWindows(b.doorCol,b.doorRow,b.facing,b.kind!=='house');
      const text=MORNAY_DOOR_LABELS[b.key]||b.sign,x=(b.doorCol+.5)*TILE,y=b.doorRow*TILE+(b.facing==='up'?44:-9);
      ctx.font='bold 10px "Courier New", monospace';ctx.textAlign='center';
      const width=ctx.measureText(text).width+10;ctx.fillStyle='#363c3d';ctx.fillRect(x-width/2,y-10,width,14);
      ctx.fillStyle='#e0cca2';ctx.fillText(text,x,y);
    }
    for(const n of MORNAY_NOTICES.filter(n=>n.mapId===id)){
      if(n.memorial){drawOldFortMemorial(n);continue;}
      const x=n.x*TILE,y=n.y*TILE;ctx.fillStyle='#a59a7c';ctx.fillRect(x-6,y-9,12,14);
      ctx.fillStyle='#4f5051';ctx.fillRect(x-4,y-5,8,1);ctx.fillRect(x-4,y-2,6,1);
      if(n.id==='mornay_whitewash'||n.id==='mornay_back_stair'){
        ctx.fillStyle='#ada892';ctx.fillRect(x-18,y-7,15,10);ctx.fillStyle='#736e5e';ctx.fillRect(x-17,y-2,11,2);
      }
    }
  }
  ctx.restore();
}

function drawMornayResidentialWindows(col,row,facing,multiple) {
  const windowRow=row+(facing==='up'?2:-2);
  for(const dx of (multiple?[-1,0,1]:[-1,1])){
    const c=col+dx;
    if(activeMap[windowRow]?.[c]!==TOWN_BUILDING)continue;
    const x=c*TILE+7,y=windowRow*TILE+5;
    ctx.fillStyle='#524332';ctx.fillRect(x-2,y-2,22,25);
    ctx.fillStyle='#303d46';ctx.fillRect(x,y,18,20);
    ctx.fillStyle='#b3a278';ctx.fillRect(x+8,y,2,20);ctx.fillRect(x,y+9,18,2);
    ctx.fillStyle='#9a927c';ctx.fillRect(x,y,3,20);ctx.fillRect(x+15,y,3,20);
    ctx.fillStyle='#c0ac7b';ctx.fillRect(x-3,y+21,24,3);
  }
}
function isMornayRoomView() {
  return inTown && currentTownId==='mornay' && !!mornayRoomForMap(mapIdForRef(activeMap));
}
// A room-only painter's order: legs behind a desk disappear behind its front;
// an actor in front retains their head. Collision stays in the physical grid.
function drawMornayRoomActors() {
  const room=mornayRoomForMap(mapIdForRef(activeMap));
  if(!isMornayRoomView()||!room)return;
  const layers=MORNAY_ROOM_FIXTURES[room.id].map(f=>({depth:f.row*TILE+24,draw:()=>drawMornayFixture(f)}));
  for(const npc of [...MORNAY_NPCS,...FINE_NEEDLEWORK_NPCS,...TWO_JORANS_NPCS,...ESTATE_HEIR_NPCS].filter(n=>n.map===currentContentLocationKey()))
    layers.push({depth:npc.y+8,draw:()=>drawOneContentNPC(npc)});
  const companion=mornayReport.companion()||greybank.companion()||lanternHouse.companion();
  if(companion)layers.push({depth:companion.y+8,draw:()=>drawWalkingEslaFigure(companion,companion.facing,0)});
  layers.push({depth:player.y+8,draw:()=>drawPlayer()});
  layers.sort((a,b)=>a.depth-b.depth);
  for(const layer of layers)layer.draw();
}

// The Fleck uses existing terrain collision; props on water/walls are scenery.
function drawFleckWaterfront(id){
  const point=id==='MORNAY_FLECK_POINT_MAP';
  drawMornayStreetProp('nets',point?170:115,point?131:114);
  if(!point){drawMornayStreetProp('laundry',285,365);return;}
  // Smoking shed, stovepipe, fish racks and a raised sales shutter.
  ctx.fillStyle='#343b3d';ctx.fillRect(179,110,10,28);
  ctx.fillStyle='#96988d';ctx.fillRect(176,108,16,4);
  ctx.fillStyle='#252b28';ctx.fillRect(231,164,22,23);
  ctx.fillStyle='#a18456';ctx.fillRect(227,161,29,4);ctx.fillRect(227,187,29,3);
  ctx.font='9px "Courier New", monospace';ctx.fillStyle='#ead6a8';ctx.textAlign='center';ctx.fillText('SMOKED FISH',208,121);
  // Baskets lie beside the shed, away from the landing's walking line.
  for(let i=0;i<3;i++){
    const x=137+i*22,y=177;ctx.fillStyle='#836140';ctx.fillRect(x,y,19,13);
    ctx.fillStyle='#b29564';for(let n=0;n<3;n++)ctx.fillRect(x,y+2+n*4,19,1);
    ctx.fillStyle='#a7b6af';ctx.fillRect(x+4,y+2,10,3);
  }
  // Two tethered rowing boats float on unwalkable water, never transport triggers.
  for(const [x,y]of [[432,310],[418,382]]){
    ctx.strokeStyle='#a99a70';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(402,320);ctx.lineTo(x+8,y+12);ctx.stroke();
    ctx.fillStyle='#483b2b';ctx.beginPath();ctx.moveTo(x,y+12);ctx.lineTo(x+12,y);ctx.lineTo(x+48,y+5);ctx.lineTo(x+55,y+14);ctx.lineTo(x+43,y+23);ctx.lineTo(x+10,y+22);ctx.closePath();ctx.fill();
    ctx.fillStyle='#97764c';ctx.fillRect(x+14,y+6,29,11);ctx.fillStyle='#514332';ctx.fillRect(x+26,y+4,4,15);
    ctx.fillStyle='#b49e72';ctx.fillRect(x+8,y+10,39,2);
  }
  // Uneven stone treads overlay the ordinary walkable deck.
  for(const [col,row]of [[11,9],[12,9],[11,10],[12,10],[11,11]]){
    const x=col*TILE,y=row*TILE;ctx.fillStyle='#7b8279';ctx.fillRect(x+1,y+4,30,24);
    ctx.fillStyle='#a9a996';ctx.fillRect(x+1,y+4,30,3);ctx.fillStyle='#424f50';ctx.fillRect(x+4,y+19,27,3);
  }
  // Oswin's rod is annoyingly across the water beside the landing, not a blocker.
  ctx.strokeStyle='#b5a075';ctx.beginPath();ctx.moveTo(400,265);ctx.lineTo(431,296);ctx.stroke();
  ctx.strokeStyle='#bbc7bb';ctx.beginPath();ctx.moveTo(431,296);ctx.lineTo(438,344);ctx.stroke();
  const s=FLECK_FISHING_SPOT;ctx.fillStyle='#dbb86b';ctx.fillRect(s.x-3,s.y+18,6,3);
  if(Math.hypot(player.x-s.x,player.y-s.y)<TALK_RADIUS){ctx.font='10px "Courier New", monospace';ctx.textAlign='center';ctx.fillStyle='#f3e0aa';ctx.fillText('SPACE: CAST',s.x,s.y-16);}
}
