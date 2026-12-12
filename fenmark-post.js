'use strict';

// One saved stage owns this optional case. Paper inventory is checked against
// that stage; only the authenticated scripted-combat owner recovers the bag.
const FENMARK_MAIL_SITE=Object.freeze({mapId:'MAP_N1',col:13,row:8,
  enemies:Object.freeze(['enemy_fen_lurker','enemy_fen_lurker'])});
const FENMARK_PAPERS=Object.freeze(['Fenmark Mailbag','Fenmark Sealed Letter','Fenmark Delivery Receipt']);
const fenmarkPost=(()=>{
  const directions='Northern Road, between Calwick and Drenwick: east of the road, on the east bank of the eastern pond. Two Fen Lurkers are rooting around the mailbag. You can retreat and try again.';
  const address='Ariana’s envelope reads: “The herb-keeper, Reedbank Rooms, Calwick.” The seal is intact. Merrin suggests asking Merta at Hollis Farmstead, south of Calwick.';
  function invariantErrors(source){
    const stage=source?source.fenmark_post_stage??0:fenmark_post_stage,items=source?source.stats?.items:stats.items;
    const errors=[];
    if(!Number.isInteger(stage)||stage<0||stage>7)errors.push('Fenmark: invalid quest stage');
    const expected=stage===3?0:stage===4||stage===5?1:stage===6?2:-1;
    if(!Array.isArray(items)||FENMARK_PAPERS.some((name,i)=>items.filter(item=>item?.name===name).length!==(i===expected?1:0)))errors.push('Fenmark: papers do not match quest stage');
    return errors;
  }
  const valid=()=>!invariantErrors().length;
  const nearby=n=>!!n&&n.map===currentContentLocationKey()&&Math.hypot(player.x-n.x,player.y-n.y)<TALK_RADIUS;
  function atSite(){
    if(regionalActiveMapId()!==FENMARK_MAIL_SITE.mapId)return false;
    const p=regionalPlayerWorldPoint(),local=p&&regionWorldPxToLocal(p.regionId,p.worldPxX,p.worldPxY);
    return !!local&&Math.hypot(local.localPxX-(FENMARK_MAIL_SITE.col+.5)*TILE,local.localPxY-(FENMARK_MAIL_SITE.row+.5)*TILE)<TALK_RADIUS;
  }
  const eligible=()=>valid()&&fenmark_post_stage===2&&atSite();
  function say(name,pages,done){
    dialogue.name=name;
    setSpeakerDialoguePages(pages.filter(([id])=>id!=='esla'||persistentParty.isAvailable('esla')).map(([speakerId,line])=>({speakerId,lines:[line]})));
    dialogue.page=0;dialogue.callbacks=done?[done]:null;dialogue.open=true;
  }
  function advance(stage,next){
    if(fenmark_post_stage!==stage||!valid())return false;
    const old=stage===3?0:stage===4||stage===5?1:stage===6?2:-1;
    const target=next===3?0:next===4||next===5?1:next===6?2:-1;
    const item=target!==old&&target>=0?createItem(FENMARK_PAPERS[target]):null;
    if(target!==old&&old>=0)stats.items.splice(stats.items.findIndex(i=>i.name===FENMARK_PAPERS[old]),1);
    if(item)stats.items.push(item);
    fenmark_post_stage=next;syncQuestFlagsToWindow();return true;
  }
  function deliver(n,stage,next,pages){
    say(n.name,pages,()=>{if(nearby(n))advance(stage,next);});return true;
  }
  function interact(n){
    if(!nearby(n)||!valid())return false;
    const s=fenmark_post_stage,id=n.id;
    if(id==='post_office_proprietor'){
      if(s===0){
        say(n.name,[[id,'Fenmark Post Company. Private post, sealed letters. Our courier got home with a torn coat and without the southbound bag. He is safe; the post is still out there.'],
          [id,'Jost, the fisherman at Drenwick’s canal docks, saw where he stopped. If Jost is away, our relay clerk has his written report.'],
          [id,'Ariana here put a letter in that bag. Bring the post back and see her letter the rest of the way to Calwick. One hundred and fifty gold on delivery.'],
          [null,'Beside the counter, a woman is picking dried mud out of the hinge of a folding rule.']],()=>{
          if(!nearby(n)||fenmark_post_stage!==0||!valid())return;
          choice.title='The Last Collection';choice.options=['Take the job — 150g','About Fenmark','Not now'];choice.cursor=0;
          choice.callbacks=[()=>{if(!nearby(n)||!advance(0,1))return;
            const pages=[['ariana','Ariana. Archaeologist. Thank you for taking my letter. I owe the herb-keeper at Reedbank Rooms a reply.'],
              ['ariana','Three months of drought and the fens can still pull a boot clean off. I went back for mine. A Fen Lurker had its snout in it. It can keep the boot.']];
            if(persistentParty.getActiveMember('esla'))pages.push(
              ['esla','What were you measuring out there?'],
              ['ariana','A stone with eleven names cut into it. I spent half the morning looking for eleven graves.'],
              ['esla','My neighbours would have wondered what you were digging for. Where the ground won’t hold a grave, the family keeps the name on shore.'],
              ['ariana','Ah. Then I may have drawn a very fine plan of eleven graves that aren’t there. I’ll take my drawing round to the families before I ink it.']);
            pages.push([id,'Jost at the canal docks can point you to the bag. Our relay clerk has his report too. Bring it back here so I can sort the post.']);
            say(n.name,pages);},
            ()=>{if(nearby(n))openDialogue(n.name,n.dialogue);},()=>{}];choice.open=true;
        });return true;
      }
      if(s===1){say(n.name,[[id,'Ask Jost at the canal docks where the courier stopped. Our relay clerk keeps his report when he is away.']]);return true;}
      if(s===2){say(n.name,[[id,directions],[id,'Bring the whole bag back. The letters are not ours to read.']]);return true;}
      if(s===3)return deliver(n,3,4,[[null,'Merrin opens the carrying bag and sorts the closed envelopes by address. She checks the seals, not the letters.'],
        [id,'All accounted for. Most go straight onto the next run. Ariana’s says “the herb-keeper, Reedbank Rooms, Calwick.” Those rooms have been stores for years.'],
        [id,'Merta at Hollis Farmstead knows the old households. Ask her, or deliver it directly if you know the recipient. Take care of that seal.'],
        ['esla','We can ask about the address without reading somebody’s private affairs. A distinction certain offices could stand to learn.']]);
      if(s===4||s===5){say(n.name,[[id,s===4?address:'Wrenna’s cottage is south of Calwick, southwest of Hollis Farmstead. Get her mark on the delivery receipt.']]);return true;}
      if(s===6){say(n.name,[[id,'Wrenna. New address entered. Next time the letter goes to her door, not on a tour of the district.'],
        [id,'One hundred and fifty gold, as agreed. We make our living by getting things there. Thank you for making that true today.']],()=>{
          if(nearby(n)&&advance(6,7))stats.gold+=150;
        });return true;}
      return false;
    }
    if((id==='jost_fisher'||id==='post_relay_clerk')&&(s===1||s===2)){
      const report=id==='jost_fisher'?'He stopped by the eastern pond on the Northern Road to tighten a strap. Two Fen Lurkers came up through the reeds. He dropped the bag and ran. Sensible, if expensive.':'Jost left a report: the eastern pond on the Northern Road. The courier put his bag down to tighten a strap; two Fen Lurkers drove him off. He made it home.';
      return deliver(n,s,2,[[id,report],[id,directions]]);
    }
    if(id==='post_relay_clerk'&&(s===4||s===5)){say(n.name,[[id,address]]);return true;}
    if(id==='merta'&&s===4)return deliver(n,4,5,[[id,'The herb-keeper at the old reedbank rooms? Wrenna. She moved into the little cottage southwest of here years ago.'],
      [id,'Post still goes to the old address when people copy an old envelope. She keeps telling them. Go down our lane and west to her cottage.'],
      ['esla','The Empire keeps three copies of an address. None of them ever seems to be the one people live at.']]);
    if(id==='wrenna'&&(s===4||s===5))return deliver(n,s,6,[[id,'For the herb-keeper? That is me. Reedbank Rooms, goodness. They have copied an old envelope again.'],
      [null,'Wrenna checks the handwriting, signs the delivery slip, and puts the still-sealed letter beside her chair.'],
      [id,'Ariana! I wondered when she’d write back. I’ll read it with my tea. Thank you for bringing it all this way. Some things are worth sitting down for.'],
      ['esla','We will leave you to it. Even an investigator can manage that much.']]);
    return false;
  }
  function inspect(){
    if(!atSite()||fenmark_post_stage<1||fenmark_post_stage>2||!valid())return false;
    if(fenmark_post_stage===1){say('Fenmark Mailbag',[[null,'A strapped mailbag lies beyond two Fen Lurkers. Confirm that this is Fenmark’s missing bag with Jost or the relay clerk before taking it.']]);return true;}
    say('Fenmark Mailbag',[[null,'Two Fen Lurkers root through the reeds beside a strapped mailbag. A Fenmark tag hangs from its buckle. There is room to withdraw.']],()=>{
      if(!eligible())return;
      choice.title='Recover the mailbag';choice.options=['Drive off the lurkers','Withdraw'];choice.cursor=0;
      choice.callbacks=[()=>{if(eligible())scriptedPartyEncounters.start('fenmark_mail');},()=>{}];choice.open=true;
    });return true;
  }
  function notes(){
    const body=[null,'Ask Jost at Drenwick’s canal docks about the missing bag. If he is away, ask Fenmark’s relay clerk. Fee: 150g; no deadline.',directions,
      'Return the recovered mailbag to Merrin at Fenmark Post Company, off Drenwick Market’s east lane. Leave the envelopes sealed.',address,
      'Deliver Ariana’s sealed letter to Wrenna in her cottage southwest of Hollis Farmstead, south of Calwick.',
      'Return Wrenna’s delivery receipt to Merrin at Fenmark Post Company in Drenwick. Fee: 150g.',
      'Recovered the post and delivered Ariana’s letter to Wrenna without breaking its seal. Merrin updated the address and paid 150g.'][fenmark_post_stage];
    return body?[{title:'The Last Collection',body}]:[];
  }
  function draw(){
    if(regionalActiveMapId()!==FENMARK_MAIL_SITE.mapId||fenmark_post_stage<1||fenmark_post_stage>2)return;
    const x=(FENMARK_MAIL_SITE.col+.5)*TILE,y=(FENMARK_MAIL_SITE.row+.5)*TILE;
    ctx.fillStyle='#343426';ctx.fillRect(x-10,y-5,20,15);ctx.fillStyle='#8b7150';ctx.fillRect(x-9,y-7,18,14);
    ctx.fillStyle='#4b3a28';ctx.fillRect(x-3,y-7,4,16);ctx.fillStyle='#d3c3a1';ctx.fillRect(x+3,y-5,5,4);
    for(const dx of [-28,28]){ctx.save();ctx.translate(x+dx,y+3);ctx.scale(.45,.45);ENEMY_SPRITE_DISPATCH.enemy_fen_lurker.draw(0,0);ctx.restore();}
    drawNPCSpaceHint({x,y},x,y);
  }
  return Object.freeze({interact,inspect,eligible,invariantErrors,notes,draw});
})();
