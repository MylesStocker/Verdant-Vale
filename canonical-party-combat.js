'use strict';

function requireSingletonEncounter(name, remaining) {
  if(canonicalPartyCombat.hasMultipleMembers())
    return scriptedPartyEncounters.validate(name,remaining);
  return scriptedCombatEntry.preflight(name, remaining);
}

// World encounter ownership. Resolver/session state is transient; canonical
// resource ownership and the authenticated writeback remain in persistentParty.
const canonicalPartyCombat = (() => {
  let battle=null,lastReceipt=null,pendingHandoff=null;
  const splitFactory=canonicalEnemyRecords.claimSplitFactory();
  const copy=copyFormationData;
  const fail=message=>{throw Error('Canonical party encounter: '+message);};
  // Recruited parties retain the shared engine during a temporary solo trip.
  // The owner supplies only available actors; this is the historical routing gate.
  const multiple=()=>persistentParty.getRosterView().members.length>1;
  const safe=n=>Number.isSafeInteger(n)&&n>=0;
  const data=(value,keys)=>{
    if(!value||typeof value!=='object'||Array.isArray(value)||
        ![Object.prototype,Object.getPrototypeOf({})].includes(Object.getPrototypeOf(value)))fail('expected plain encounter data');
    const fields=Object.getOwnPropertyDescriptors(value);
    if(Reflect.ownKeys(fields).length!==keys.length||keys.some(k=>!Object.hasOwn(fields[k]||{},'value')))
      fail('unknown field or accessor');
    return Object.fromEntries(keys.map(k=>[k,fields[k].value]));
  };
  const location=()=>JSON.stringify({location:snapshotLocationState(),regional:regionalWorldPosition(),
    mapId:mapIdForRef(activeMap),x:player.x,y:player.y,day,defeatWakeAtHome});
  const preflight=(request,permit=null,scriptedToken=null)=>{
    const ownDialogue=permit!==null&&canonicalPartyCombat.permitsHandoff(permit)||
      scriptedToken!==null&&canonicalPartyCombat.permitsScriptedPreparation(scriptedToken);
    const conflicts=activityOwnership.combatPreparationConflicts(ownDialogue);
    if(conflicts.length)fail('input owned by '+conflicts.join(', '));
    if(pendingHandoff&&permit!==pendingHandoff)fail('pending authenticated follow-up');
    if(typeof scriptedPartyEncounters!=='undefined'&&scriptedPartyEncounters.hasPending()&&
        !scriptedPartyEncounters.permitsPending(scriptedToken))fail('pending authenticated scripted follow-up');
    if(battle)fail('requires an idle canonical party');
    const spec=data(request,['enemies','escape']);
    if(!['blocked','fastest_living','ignore_boss','observe_gated'].includes(spec.escape))fail('unsupported escape policy');
    if(['ignore_boss','observe_gated'].includes(spec.escape)&&!scriptedToken)fail('scripted escape policy owner is required');
    const enemySide=preparePartyEnemyFormation(spec.enemies),{templates,ids}=enemySide;
    const lifecycle=[...new Set(templates.flatMap(template=>enemyCapabilityMetadata(ENEMY_TEMPLATE_REGISTRY[template.id]).capabilities)
      .filter(capability=>CANONICAL_SCRIPTED_LIFECYCLE_CAPABILITIES.includes(capability)))];
    if((lifecycle.length||scriptedToken)&&!scriptedPartyEncounters.authorize(scriptedToken,ids,lifecycle,spec.escape))
      fail('scripted lifecycle owner is required');
    if(regionalInvariantErrors().length||!safe(day)||!safe(day+1))fail('world cleanup is not ready');
    for(const [owner,keys]of [[combat,['cooldown','enemies']], [dialogue,['name','pages','open','page','callbacks']]])
      for(const key of keys){const field=Object.getOwnPropertyDescriptor(owner,key);
        if(!Object.hasOwn(field||{},'value')||field.writable!==true)fail('cleanup field is not writable: '+key);}
    if(defeatWakeAtHome&&!validatePlacement({mapId:'HOUSE_INTERIOR_MAP',x:9.5*TILE,y:3.5*TILE,facing:'down'}).ok)
      fail('defeat destination is not ready');
    // Only authenticated scripted definitions may change spoils for this occurrence.
    const rewards=(scriptedToken&&scriptedPartyEncounters.rewardPolicy(scriptedToken))||{mode:'ordinary',clearXp:0};
    const ordinary=rewards.mode==='ordinary',party=persistentParty.getView();
    const xp=ordinary?templates.reduce((n,e)=>n+e.xp+(e.fenTactic==='false_lights'?Math.floor(e.xp/2):0),rewards.clearXp):0;
    const gold=ordinary?templates.reduce((n,e)=>n+e.goldMax,0):0;
    if(!safe(xp)||!safe(gold)||!safe(party.gold+gold)||!safe(stats.items.length+templates.length)||
        party.members.some(m=>![m.xp+xp,m.maxHp+MAX_LEVEL*10,m.hp+MAX_LEVEL*10,
          m.atk+MAX_LEVEL*3,m.def+MAX_LEVEL*3,m.spd+MAX_LEVEL].every(safe)))fail('reward arithmetic overflow');
    const composed=persistentParty.validateCombat(templates,{escape:spec.escape},permit,scriptedToken);
    const rewardId=persistentParty.nextCanonicalRewardId();
    return Object.freeze({...copy({ids,playerSide:composed.player,enemySide,escape:spec.escape,origin:location(),xp,rewards,
      rewardId,memberIds:party.members.map(m=>m.characterId)}),templates,scriptedToken});
  };
  const view=()=>{
    if(!battle)return copy({active:false,phase:null,receipt:lastReceipt});
    if(battle.failure)return copy({active:true,phase:'fault',error:battle.failure.message,diagnostic:battle.failure});
    return copy({...combatPlayerState.session.getView(),active:true,label:'Battle'});
  };
  const fault=(error,stage)=>{
    partyBattleQuickbloomAnimation.reset();partyBattleSwallowAnimation.reset();
    let session=null;try{session=combatPlayerState.session.getView();}catch(_){}
    if(!battle)battle={rewardId:lastReceipt?.rewards?.id||null};
    battle.failure=copy({stage,message:String(error?.message||error),rewardId:battle.rewardId,
      session,writeback:battle.writeback||null});
    console.error('[Canonical party encounter]',battle.failure);
  };
  const finish=()=>{
    if(!battle||battle.failure||battle.completing)return false;
    let session;
    try{session=combatPlayerState.session.getView();}catch(error){fault(error,'terminal_validation');throw error;}
    if(!['victory','defeat','escape'].includes(session?.phase))return false;
    battle.completing=true;let stage='writeback';
    try{
      if(location()!==battle.origin)fail('origin changed during battle');
      battle.writeback=persistentParty.commitCombat();
      // Flight is not victory. The explicitly approved mixed-formation
      // exception rewards only defeated slots once every enemy is resolved.
      const cleared=session.enemies.every(e=>e.hp===0||e.unusual?.departed),
        rewardSlots=session.phase==='victory'||session.phase==='escape'&&cleared?session.enemies.filter(e=>e.hp===0).map(e=>e.slot):[];
      let rewards=null,progression=null;
      if(rewardSlots.length&&battle.rewards.mode==='ordinary'){
        stage='rewards';let gold=0;const items=[];
        const roll=()=>{const n=Math.random();if(!Number.isFinite(n)||n<0||n>=1)fail('invalid reward RNG');return n;};
        for(const slot of rewardSlots){const enemy=battle.templates[slot];
          gold+=enemy.goldMin+Math.floor(roll()*(enemy.goldMax-enemy.goldMin+1));
          const guaranteed=canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[enemy.id]).guaranteed_drop;
          if(guaranteed)items.push(guaranteed.itemId);else if(roll()<0.12)items.push('Potion');
        }
        rewards={id:battle.rewardId,xp:rewardSlots.reduce((sum,slot)=>sum+battle.templates[slot].xp+(session.enemies[slot].unusual?.fen?.observed?Math.floor(battle.templates[slot].xp/2):0),session.phase==='victory'?battle.rewards.clearXp:0),gold,items};
        progression=persistentParty.awardRewards(rewards);
      }else if(session.phase==='defeat'){
        stage='recovery';persistentParty.recover();
        if(!applyCombatDefeatWorldRecovery())fail('defeat recovery did not reach its destination');
      }
      const receipt=copy({outcome:session.phase,members:battle.memberIds,writeback:battle.writeback,rewards,progression});
      if(battle.scriptedToken){stage='scripted_finalization';scriptedPartyEncounters.finalize(battle.scriptedToken,
        {outcome:session.phase,enemies:session.enemies,rewards,receipt});}
      if(battle.bites?.size)suddenSpots.report();
      stage='cleanup';combat.cooldown=ENCOUNTER_COOLDOWN;
      lastReceipt=receipt;
      const successors=session.phase!=='defeat'&&cleared?[...(battle.tail||[]),...rewardSlots.map(slot=>battle.templates[slot])
        .filter(t=>canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[t.id]).split_followup&&!canonicalEnemyRecords.origin(t))
        .map(splitFactory)]:[];
      const wasSplit=battle.templates.some(t=>canonicalEnemyRecords.origin(t)?.kind==='split');
      const policy=battle.escape;battle=null;partyBattleQuickbloomAnimation.reset();partyBattleSwallowAnimation.reset();reconcileFormationLabKeys();
      if(successors.length){
        const token={enemies:[successors[0]],tail:successors.slice(1),escape:policy,origin:location()};pendingHandoff=token;
        dialogue.name='';dialogue.pages=[['The Seep bursts apart — but the pieces are still moving.']];
        token.callback=()=>{
          if(pendingHandoff!==token)return false;
          if(location()!==token.origin)fail('follow-up origin changed');
          const prepared=preflight({enemies:token.enemies,escape:token.escape},token);
          if(dialogue.open||dialogue.callbacks?.length!==0)fail('follow-up callback is not being acknowledged');
          const result=install(prepared,token.tail,token);pendingHandoff=null;return result;
        };dialogue.callbacks=[token.callback];dialogue.open=true;dialogue.page=0;
      }else if(wasSplit&&session.phase==='victory'){
        dialogue.name='';dialogue.pages=[['The last of the Seep slumps and stops moving.']];dialogue.callbacks=null;dialogue.open=true;dialogue.page=0;
      }
      if(progression?.pages.length){
        const aftermath=dialogue.open?dialogue.pages:[];
        dialogue.pages=[...progression.pages.map(lines=>[...lines]),...aftermath];
        dialogue.open=true;dialogue.page=0;
      }
      return lastReceipt;
    }catch(error){fault(error,stage);throw error;}
  };
  const operate=(method,...args)=>{
    if(!battle||battle.failure||battle.completing)return false;
    try{
      const result=combatPlayerState.session[method](...args);
      // Only the real world encounter owner applies this exploration effect.
      // Detached resolution, replay, Labs and Sera/Liora never touch the torch.
      const event=result?.playbackFrame?.currentEvent;
      // Only a landed hit on the live reel can transmit Sudden Spots.
      if(battle.rats&&method==='advancePlayback'&&event?.type==='attack'&&event.appliedDamage>0&&
            battle.rats.has(event.actorId))battle.bites.add(event.targetId);
      if(event?.type==='ruins_action'&&event.role==='snuff')carriedLight.extinguish();
      return result;
    }catch(error){fault(error,method);throw error;}
  };
  const install=(prepared,tail,handoff=null)=>{
    partyBattleQuickbloomAnimation.reset();partyBattleSwallowAnimation.reset();partyBattleRuinsAnimation.reset();battle={...prepared,tail};lastReceipt=null;
    try{
      persistentParty.beginCombat(prepared.templates,{escape:prepared.escape},handoff,prepared.scriptedToken);
      reconcileFormationLabKeys();
      const initial=view();
      if(!prepared.scriptedToken&&activeMap===FEN_LOGGERS_HUT.map){
        battle.rats=new Set(initial.enemies.filter(e=>e.id==='enemy_marsh_rat').map(e=>e.instanceId));
        battle.bites=new Set();
      }
      return initial;
    }
    catch(error){fault(error,'entry');throw error;}
  };
  return Object.freeze({
    bittenByRat(id){return !!(battle?.completing&&battle.bites?.has(id));},
    hasPendingHandoff(){return pendingHandoff!==null||typeof scriptedPartyEncounters!=='undefined'&&scriptedPartyEncounters.hasPending();},
    resetForStoryCheckpoint(){partyBattleQuickbloomAnimation.reset();partyBattleSwallowAnimation.reset();partyBattleRuinsAnimation.reset();battle=null;lastReceipt=null;pendingHandoff=null;return true;},
    permitsHandoff(token){
      return token===pendingHandoff&&token!==null&&Array.isArray(dialogue.callbacks)&&
        (dialogue.callbacks.length===1&&dialogue.callbacks[0]===token.callback||dialogue.callbacks.length===0&&!dialogue.open);
    },
    permitsScripted(token,ids,lifecycle,escape){
      return typeof scriptedPartyEncounters!=='undefined'&&scriptedPartyEncounters.authorize(token,ids,lifecycle,escape);
    },
    permitsScriptedPreparation(token){
      return typeof scriptedPartyEncounters!=='undefined'&&scriptedPartyEncounters.permitsPreparation(token);
    },
    checkHandoffCallback(callback){
      const token=pendingHandoff;if(!token||callback!==token.callback)return true;
      if(location()!==token.origin)fail('follow-up origin changed');
      preflight({enemies:token.enemies,escape:token.escape},token);return true;
    },
    hasMultipleMembers:multiple,
    isActive(){return battle!==null;},
    getView:view,
    getReceipt(){return lastReceipt;},
    preparePlayerSide(policy){if(arguments.length!==1)fail('requires one player policy');return persistentParty.prepareCombat(policy);},
    prepareEnemySide(value){if(arguments.length!==1)fail('requires one enemy descriptor');return preparePartyEnemyFormation(value);},
    prepare(request){if(arguments.length!==1)fail('requires one encounter descriptor');return preflight(request);},
    validate(request){if(arguments.length!==1)fail('requires one encounter descriptor');preflight(request);return true;},
    validateScripted(request,token){if(arguments.length!==2)fail('requires scripted encounter authority');preflight(request,null,token);return true;},
    enter(request){
      if(arguments.length!==1)fail('requires one encounter descriptor');
      return install(preflight(request),[]);
    },
    enterScripted(request,token){
      if(arguments.length!==2)fail('requires scripted encounter authority');
      return install(preflight(request,null,token),[]);
    },
    finish,
    handleInput(command){
      if(!battle||battle.failure||battle.completing)return false;
      let v;try{v=view();}catch(error){fault(error,'input_validation');throw error;}
      if(['victory','defeat','escape'].includes(v.phase))return command==='confirm'?finish():false;
      const direction=command==='left'||command==='up'?'previous':'next';
      if(v.phase==='awaiting_action'){
        if(['left','right'].includes(command))return operate('moveCommand',direction);
        if(command==='confirm')return operate('confirmCommand');
        if(command==='cancel'&&v.allyActions.length)return operate('backtrack');
      }
      for(const [phase,move,confirm,cancel,arrows] of [
        ['technique','moveTechnique','confirmTechnique','cancelTechnique',['up','down']],
        ['item','moveItem','confirmItem','cancelItem',['up','down']],
        ['targeting','moveTarget','confirmTarget','cancelTargeting',['left','right']],
      ])if(v.phase===phase){
        if(arrows.includes(command))return operate(move,direction);
        if(command==='confirm' && phase==='item' && !canConfirmPartyItem(v))return false;
        if(command==='confirm')return operate(confirm);
        if(command==='cancel')return operate(cancel);
      }
      if(v.phase==='ready'){
        if(command==='confirm')return operate('commitRound');
        if(command==='cancel')return operate('backtrack');
      }
      if(v.phase==='playback'&&command==='confirm'){
        if(partyBattleQuickbloomAnimation.blocksAdvance(v)||partyBattleSwallowAnimation.blocksAdvance(v))return false;
        partyBattleQuickbloomAnimation.reset();partyBattleSwallowAnimation.reset();return operate('advancePlayback');
      }
      if(v.phase==='playback_complete'&&command==='confirm')return operate('acknowledgePlayback');
      return false;
    },
  });
})();
