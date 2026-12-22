'use strict';

const ESTATE_TABLEWARE = Object.freeze([
  { id:'cup', name:'Estate Cup', room:'PARLOUR', col:3, row:4, description:'One silver cup rests upside down on a folded napkin. There is a bright ring where its rim kept the dust off.' },
  { id:'knife', name:'Estate Knife', room:'DINING', col:4, row:4, description:'The carving knife lies beside a whetstone. Someone has tied a cork over its point for the journey to table.' },
  { id:'fork', name:'Estate Fork', room:'STUDY', col:12, row:8, description:'A dinner fork holds a sheaf of curling bills flat. A perfectly good paperweight sits beside it.' },
  { id:'spoon', name:'Estate Spoon', room:'KITCHEN', col:11, row:4, description:'A long silver spoon hangs by its bowl in a wooden rack. The cook pencilled its outline underneath.' },
].map(Object.freeze));
const ESTATE_CLUE = 'A toast to the host who boasts the most roast.';
const ESTATE_CUFF = 'Toastmaster’s Cuff';
const ESTATE_PROOF = 'Vennick Codicil';

const toastEstate = (() => {
  const title = 'Terms of the Will';
  const directions = 'From Great Fen Bog Woodland (0,-5), go west one square, then north to (-1,-6). Follow the ridge west to (-3,-6), then south into the Western Wet Meadow (-3,-5). The gate is at the end of the southern grass spur.';
  const nephew = 'mornay_tavish_vennick';
  const roomId = name => 'ESTATE_' + name + '_MAP';
  const here = () => mapIdForRef(activeMap);
  const authenticated = () => lantern_stage === 8 && !lanternHouse.invariantErrors().length;
  const canEnter = () => toast_stage > 0 && authenticated();
  const examining = () => toast_stage === 1 && authenticated();
  const owns = name => stats.items.some(item => item.name === name);
  const sites = Object.freeze([
    {room:'PARLOUR',col:10,row:4,name:'Stone tray',text:'Four stones sit in four shallow cups: red in the red cup, blue in the blue. Beside the tray a little brass flag stands up and reads WELL DONE.'},
    {room:'DINING',col:11,row:7,name:'Open door',text:'The door stands open. The key is still turned in the lock. A tag tied to its bow reads KEY FOR THIS DOOR.'},
    {room:'PARLOUR',col:3,row:9,name:'Loose papers',text:'“Stones: follow the colours. Door: try key.” Under “Supper” Tavish has filled two sheets, then pressed so hard his pencil tore the third. Two crescent dents in the skirting are exactly a crowbar’s breadth apart.'},
  ]);
  let raiseCue = null;
  let menuToken = null;
  let speechToken = null;

  function cancelChoice() {
    menuToken = null;
  }
  function reset() {
    cancelChoice();
    speechToken = null;
    raiseCue = null;
  }

  function facingSite(room, col, row) {
    return here() === roomId(room) && player.facing === 'up' &&
      Math.floor(player.x/TILE) === col && Math.floor(player.y/TILE) === row + 1;
  }
  function nearNephew(npc) {
    return npc?.id === nephew && npc.map === currentContentLocationKey() &&
      Math.hypot(player.x - npc.x, player.y - npc.y) < TALK_RADIUS;
  }
  function say(records, after) {
    dialogue.name = '';
    setSpeakerDialoguePages(records.filter(([speaker]) => speaker !== 'esla' ||
      (persistentParty.isAvailable('esla') && persistentParty.getMember('esla')?.hp > 0)).map(([speakerId, text]) => ({speakerId, lines:[text]})));
    dialogue.page = 0;
    const token = {};
    speechToken = token;
    dialogue.callbacks = after ? [() => {
      if (speechToken !== token || dialogue.open) return;
      speechToken = null;
      after();
    }] : null;
    dialogue.open = true;
  }
  function choose(label, options) {
    const token = {};
    menuToken = token;
    choice.title = label;
    choice.cursor = 0;
    choice.options = options.map(([text]) => text);
    const callbacks = options.map(([,fn]) => () => {
      if (menuToken !== token || choice.callbacks !== callbacks || choice.open) return;
      cancelChoice();
      if (fn) fn();
    });
    choice.callbacks = callbacks;
    choice.open = true;
  }
  function boardPage() {
    if (!authenticated()) return null;
    if (toast_stage === 3) return [null,'Terms of the Will. Across the notice, in a tidy hand: “Fee paid in full. T. Vennick.”'];
    return [null,'Terms of the Will. Help wanted with a condition in a private will. Fixed fee: 2,500 gold. Ask for Tavish Vennick at Wold’s Gate Inn, Mornay West Gate. Please bring your own pencil.'];
  }
  function interact(npc) {
    if (!nearNephew(npc) || !authenticated()) return false;
    const atStage = stage => toast_stage === stage && nearNephew(npc) && authenticated();
    if (toast_stage === 0) {
      say([
        [nephew,'When Uncle Aldred died, he left me the estate if I solve his final riddle and bring the executor a sealed codicil. He put it somewhere in the house.'],
        [nephew,'I followed the stones, found the key and opened the door. Part of the skirting was loose when I arrived. I should like that understood.'],
        ['lely','And what is the part you want me to do?'],
        [nephew,'Supper. Sixteen paintings of it. I have run out of paper. The executor allows me to hire help. Bring me the codicil and I pay you 2,500 gold. A fixed fee.'],
        ['esla','Good. I should hate to bill by the course.'],
      ], () => {
        if (!atStage(0)) return;
        choose(title, [['Accept for 2,500 gold', () => {
          if (!atStage(0)) return;
          toast_stage = 1;
          say([[nephew,'Here is my signed authority to enter and examine the house. '+directions+' Take what you need for the search.']]);
        }], ['Decline for now', () => say([[nephew,'I shall be here. My rooms include paper, up to a point.']])]]);
      });
    } else if (toast_stage === 1) {
      say([[nephew,directions+' I am looking for an envelope bearing Uncle Aldred’s seal. Please leave the seal intact.']]);
    } else if (toast_stage === 2) {
      say([[nephew,'His seal. There ought to be a direction for me on the back.'],
        [null,'In Aldred’s hand: “If you employed someone competent, pay them before congratulating yourself.”']], () => {
        if (!atStage(2) || !owns(ESTATE_PROOF) || !Number.isSafeInteger(stats.gold + 2500)) return;
        payChapterTwoJob('estate',2500,2500);
        stats.items.splice(stats.items.findIndex(item => item.name === ESTATE_PROOF),1);
        toast_stage = 3;
        say([[nephew,'Two thousand five hundred. Count it. The executor has the rest put by for me.'],
          ['lely','Congratulations, then.'],[nephew,'Thank you. I did do the stones.']]);
      });
    } else {
      say([[nephew,'The executor accepted the codicil. I have inherited sixteen paintings of dinner and disposed of the crowbar.']]);
    }
    return true;
  }
  function portraitHere() {
    if (here() !== roomId('GALLERY')) return null;
    return ESTATE_PORTRAITS.find(p => facingSite('GALLERY',p.col,p.row)) || null;
  }
  function canAttempt(portraitId, objectId) {
    const item = ESTATE_TABLEWARE.find(obj => obj.id === objectId);
    return examining() && portraitHere()?.id === portraitId &&
      !!item && owns(item.name);
  }
  function isCorrect(portraitId, objectId) {
    const portrait = ESTATE_PORTRAITS.find(p => p.id === portraitId);
    return objectId === 'cup' && portrait?.group === 'roast' && portrait.size === 4;
  }
  function confirmUse(portrait, item) {
    if (!canAttempt(portrait.id,item.id)) return;
    choose('Use the '+item.id+' here?', [['Use it', () => {
      if (!canAttempt(portrait.id,item.id)) return;
      if (!isCorrect(portrait.id,item.id)) {
        if (!toastEstateCombat.punish(portrait.id,item.id)) {
          say([[null,'Nothing stirs behind the frame. You lower the '+item.id+'.']]);
        }
        return;
      }
      const rewards = [createItem(ESTATE_PROOF),createItem(ESTATE_CUFF)];
      stats.items.push(...rewards);
      toast_stage = 2;
      say([['lely','To the host.'],[null,'A catch snaps. The largest roast swings out on brass hinges. Inside lie Aldred’s sealed codicil and a silver cuff, polished at the wrist from long use.'],
        [null,'Received the Vennick Codicil and the Toastmaster’s Cuff.']], () => {raiseCue = null;});
      // The renderer paginates the authored text in place. The completion
      // callback identifies this gesture across every rendered frame.
      raiseCue = dialogue.callbacks;
    }],['Put it away']]);
  }
  function chooseObject(portrait) {
    if (!examining() || portraitHere()?.id !== portrait.id) return;
    const options = ESTATE_TABLEWARE.filter(item => owns(item.name))
      .map(item => [item.name.slice(7), () => confirmUse(portrait,item)]);
    if (!options.length) {say([[null,'Your hands are empty. The house has several rooms set aside for serving dinner.']]);return;}
    choose('Which estate object?', [...options,['Leave']]);
  }
  function inspect() {
    if (!Object.hasOwn(ESTATE_CONTENT_KEYS,here()) || !canEnter()) return false;
    const portrait = portraitHere();
    if (portrait) {
      const inspectPicture = () => say([[null,portrait.description]]);
      if (toast_stage !== 1) inspectPicture();
      else choose('Dinner portrait', [['Inspect',inspectPicture],['Use an object',() => chooseObject(portrait)],['Leave']]);
      return true;
    }
    const item = ESTATE_TABLEWARE.find(o => facingSite(o.room,o.col,o.row));
    if (item) {
      if (!examining()) say([[null,'The tableware has been put away.']]);
      else if (owns(item.name)) say([[null,'A clean patch marks the place where the '+item.id+' lay.']]);
      else {
        grantItem(item.name);
        say([[null,item.description],[null,'Took the '+item.name+'.']]);
      }
      return true;
    }
    if (facingSite('STUDY',7,3) && estateFurniture.recessOpen()) {
      if (examining()) toast_clue_seen = true;
      if (toast_clue_seen) say([[null,'There is one slip of paper in the shallow recess.'],[null,ESTATE_CLUE]]);
      else say([[null,'The recess behind the desk is empty.']]);
      return true;
    }
    if (facingSite('STUDY',2,9)) {
      if (!examining()) {
        say([[null,'The little brass bell is quiet.']]);
        return true;
      }
      choose('Restore the study furniture?', [['Reset this room',() => {
        if (facingSite('STUDY',2,9)) estateFurniture.resetRoom();
      }],['Leave it']]);
      return true;
    }
    const site = sites.find(s => facingSite(s.room,s.col,s.row));
    if (site) {openDialogue(site.name,[[site.text]]);return true;}
    return false;
  }
  function note() {
    if (!toast_stage) return null;
    let body = toast_stage === 3 ? 'Tavish delivered the codicil to the executor. Fee paid: 2,500 gold.' :
      toast_stage === 2 ? 'Return the sealed Vennick Codicil to Tavish at Wold’s Gate Inn, Mornay West Gate for the agreed 2,500 gold.' :
      'Tavish authorized you to search his uncle’s house for a sealed codicil. '+directions+' Fee: 2,500 gold. Tableware found: '+(ESTATE_TABLEWARE.filter(o=>owns(o.name)).map(o=>o.id).join(', ')||'none')+'.';
    if (toast_clue_seen) body += ' Study recess: “'+ESTATE_CLUE+'”';
    return {title,body};
  }
  function invariantErrors(source) {
    const v = source || {toast_stage,toast_clue_seen,toast_vision_seen,toast_battle_wins,estate_furniture,lantern_stage,stats};
    const stage = v.toast_stage ?? 0, wins = v.toast_battle_wins ?? 0, furniture = v.estate_furniture ?? 0;
    const clue = v.toast_clue_seen ?? false, vision = v.toast_vision_seen ?? false;
    const items = v.stats?.items;
    const errors = [];
    if (!Number.isInteger(stage)||stage<0||stage>3||stage>0&&v.lantern_stage!==8) errors.push('Toast: invalid stage or missing MQ7 completion');
    if (!Number.isInteger(wins)||wins<0||wins>7||!Number.isInteger(furniture)||furniture<0||furniture>7||
        (furniture&4)&&!(furniture&2)||typeof clue!=='boolean'||typeof vision!=='boolean'||
        !stage&&(wins||furniture||clue||vision)) errors.push('Toast: invalid estate exploration');
    if (!Array.isArray(items)) errors.push('Toast: missing inventory');
    else {
      const count = name => items.filter(item => item?.name===name).length;
      if (count(ESTATE_PROOF)!==(stage===2?1:0) || ESTATE_TABLEWARE.some(o=>count(o.name)>(stage>0?1:0)) ||
          stage>=2&&!count('Estate Cup')) errors.push('Toast: invalid estate objects or proof');
    }
    return errors;
  }
  return Object.freeze({reset,cancelChoice,canEnter,examining,boardPage,interact,inspect,canAttempt,isCorrect,note,invariantErrors,
    cupRaised:()=>toast_stage===2&&here()===roomId('GALLERY')&&dialogue.open&&dialogue.page===0&&raiseCue!==null&&dialogue.callbacks===raiseCue});
})();
