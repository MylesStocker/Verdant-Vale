'use strict';

// Canonical roster, not a second player record. Only non-Lely state lives here.
// Esla's linear progression is provisional: level 5 anchors the approved Lab
// scale (50 HP / 10 ATK / 4 DEF / 8 SPD). MQ5 recruits through this authority.
const PERSISTENT_CHARACTER_DEFINITIONS = Object.freeze({
  lely:Object.freeze({id:'lely',slot:0,name:'Lély',rareBorn:false,affinity:null}),
  esla:Object.freeze({id:'esla',slot:1,name:'Esla',speakerId:'esla',rareBorn:true,affinity:'bloommarked',knownTechniques:Object.freeze(['quickbloom','wildspore']),learnset:Object.freeze([Object.freeze({techniqueId:'seed_dart',level:11})]),provisional:true,
    progression:Object.freeze({hpBase:30,hpPerLevel:5,atkBase:6,atkPerLevel:1,
      defBase:2,defEveryLevels:2,spdBase:6,spdEveryLevels:2})}),
});

const persistentParty = (() => {
  const bridge=combatPlayerState.claimPersistentBridge();
  const slots=['weapon','armor','shield','accessory'];
  const eslaRecruitmentEquipment=Object.freeze({weapon:'Reed Sabre',armor:'Waxed Field Coat',
    shield:'Willow Buckler',accessory:'Charcoal Veil'});
  const scalarKeys=['hp','maxHp','atk','def','spd','level','xp'];
  // Read compatibility for saves from the brief permanent-tonic build.
  // New tonics never write permanent bonuses.
  const growthKeys=['maxHp','atk','def','spd'];
  let order=['lely'], characters=[], rewards=[], absences=[], revision=0, battle=null, rewardFailure=null;
  const loads=new WeakMap(),overnightRests=new WeakMap(),availabilityChanges=new WeakMap();
  const fail=()=>{throw new Error('Invalid persistent party state or lifecycle operation');};
  // JSON.parse/Object helpers may belong to the harness host realm. Accept
  // only either ordinary Object/Array prototype; still reject custom classes.
  const plain=v=>[Object.prototype,Object.getPrototypeOf({})].includes(Object.getPrototypeOf(v));
  const listProto=v=>[Array.prototype,Object.getPrototypeOf([])].includes(Object.getPrototypeOf(v));
  const from=pairs=>{const out={};for(const [k,v]of pairs)out[k]=v;return out;};
  const copy=value=>{
    if(value===null||['string','boolean'].includes(typeof value)||typeof value==='number'&&Number.isFinite(value))return value;
    if(!value||typeof value!=='object')fail();
    if(Array.isArray(value))return Object.freeze(array(value).map(copy));
    if(!plain(value))fail();
    const out={};for(const [key,d]of Object.entries(Object.getOwnPropertyDescriptors(value))){
      if(!Object.hasOwn(d,'value'))fail();out[key]=copy(d.value);
    }return Object.freeze(out);
  };
  const safe=n=>Number.isSafeInteger(n)&&n>=0;
  const record=(v,keys)=>{
    if(!v||typeof v!=='object'||Array.isArray(v)||!plain(v))fail();
    const d=Object.getOwnPropertyDescriptors(v);
    if(Reflect.ownKeys(d).length!==keys.length||keys.some(k=>!d[k]||!Object.hasOwn(d[k],'value')))fail();
    return from(keys.map(k=>[k,d[k].value]));
  };
  const array=v=>{
    if(!Array.isArray(v)||!listProto(v))fail();
    const d=Object.getOwnPropertyDescriptors(v),n=d.length.value;
    if(Reflect.ownKeys(d).length!==n+1)fail();
    const out=[];for(let i=0;i<n;i++){if(!d[i]||!Object.hasOwn(d[i],'value'))fail();out.push(d[i].value);}return out;
  };
  const statusList=v=>{
    const a=array(v);if(new Set(a).size!==a.length||a.some(x=>!FORMATION_PLAYER_STATUSES.includes(x)))fail();return a;
  };
  const item=id=>{
    if(typeof id!=='string'||!Object.hasOwn(ITEM_REGISTRY,id))fail();return ITEM_REGISTRY[id];
  };
  const equipment=v=>{
    const gear=record(v,slots);
    for(const slot of slots)if(gear[slot]!==null){const def=item(gear[slot]);if(def.keyItem||def.type!==slot)fail();}
    return gear;
  };
  const validateStats=m=>{
    if(!scalarKeys.every(k=>safe(m[k]))||m.level<1||m.level>MAX_LEVEL||!m.maxHp||m.hp>m.maxHp)fail();
  };
  const speed=value=>{
    if(!Number.isSafeInteger(value)||value<1||value>20)fail();
    return value;
  };
  const progression=(level,id='esla')=>{
    if(!Number.isSafeInteger(level)||level<1||level>MAX_LEVEL)fail();
    const p=PERSISTENT_CHARACTER_DEFINITIONS[id]?.progression,n=level-1;
    if(!p)fail();
    return {maxHp:p.hpBase+n*p.hpPerLevel,atk:p.atkBase+n*p.atkPerLevel,
      def:p.defBase+Math.floor(n/p.defEveryLevels),spd:p.spdBase+Math.floor(n/p.spdEveryLevels)};
  };
  const lely=()=>({characterId:'lely',slot:0,name:stats.name,
    ...from(scalarKeys.map(k=>[k,stats[k]])),statuses:statusEffects.slice(),
    equipment:from(slots.map(k=>[k,stats[k]?.name||null])),slitherSpeed:slitherSpd});
  const memberView=(m,slot)=>({...m,slot,name:PERSISTENT_CHARACTER_DEFINITIONS[m.characterId].name});
  const available=id=>order.includes(id)&&!absences.some(a=>a.characterId===id);
  const activeCharacters=()=>characters.filter(m=>available(m.characterId));
  const hasSpots=(includeAbsent=false)=>statusEffects.includes('sudden_spots')||
    characters.some(m=>(includeAbsent||available(m.characterId))&&m.statuses.includes('sudden_spots'));
  let spotsDistance=0; // fractional walking only, never a saved timer
  const roster=()=>[lely(),...characters.map((m,i)=>memberView(m,i+1))];
  const snapshot=()=>copy({members:roster().filter(m=>available(m.characterId)).map((m,slot)=>({...m,slot})),
    inventory:stats.items.map(i=>i.name),gold:stats.gold,defeated:[stats,...activeCharacters()].every(m=>m.hp===0)});
  const idle=()=>{
    if(activityOwnership.has('water_travel')||activityOwnership.has('story_battle')||rewardFailure||battle||combat.active||combat.mode!==null||combatPlayerState.hasParty()||
        combatPlayerState.session.getView()||formationCombatLab.isOpen()||partyCombatLab.isActive()||
        galleryReceiverEncounter.isLocked())fail();
  };
  const validateCharacter=v=>{
    const m=record(v,['characterId',...scalarKeys,'statuses','equipment','slitherSpeed',...(v&&Object.hasOwn(v,'statBoosts')?['statBoosts']:[])]);
    if(m.characterId==='lely'||!Object.hasOwn(PERSISTENT_CHARACTER_DEFINITIONS,m.characterId))fail();validateStats(m);
    const authored=progression(m.level,m.characterId);
    if(Object.hasOwn(m,'statBoosts')){m.statBoosts=record(m.statBoosts,growthKeys);if(!growthKeys.every(k=>safe(m.statBoosts[k])))fail();}
    if(Object.keys(authored).some(k=>!safe(authored[k]+(m.statBoosts?.[k]||0))||m[k]!==authored[k]+(m.statBoosts?.[k]||0)))fail();
    m.statuses=statusList(m.statuses);m.equipment=equipment(m.equipment);speed(m.slitherSpeed,m.statuses);
    return m;
  };
  const validateReward=v=>{
    const r=record(v,['id','xp','gold','items']);
    if(typeof r.id!=='string'||!r.id.trim()||r.id.length>160||!safe(r.xp)||!safe(r.gold))fail();
    r.items=array(r.items);r.items.forEach(item);return r;
  };
  const canonicalOrdinal = id => {
    const match = /^canonical_encounter_([1-9][0-9]*)$/.exec(id);
    if (!match) return 0;
    const value = Number(match[1]);
    if (!safe(value)) fail();
    return value;
  };
  const compactRewards = receipts => {
    const latest = receipts.reduce((high, receipt) => Math.max(high, canonicalOrdinal(receipt.id)), 0);
    return receipts.filter(receipt => !canonicalOrdinal(receipt.id) || canonicalOrdinal(receipt.id) === latest);
  };
  const latestCanonicalOrdinal = () => rewards.reduce((high, receipt) => Math.max(high, canonicalOrdinal(receipt.id)), 0);
  const payload=()=>copy({order,characters,rewards,...(absences.length?{absences}: {})});
  const validatePayload=v=>{
    const p=record(v,['order','characters','rewards',...(v&&Object.hasOwn(v,'absences')?['absences']:[])]);
    p.order=array(p.order);p.characters=array(p.characters).map(validateCharacter);p.rewards=array(p.rewards).map(validateReward);
    if(p.order.length<1||p.order.length>3||p.order[0]!=='lely'||new Set(p.order).size!==p.order.length||
        p.characters.length!==p.order.length-1||p.order.some((id,slot)=>
          !Object.hasOwn(PERSISTENT_CHARACTER_DEFINITIONS,id)||PERSISTENT_CHARACTER_DEFINITIONS[id].slot!==slot)||
        p.characters.some((m,i)=>m.characterId!==p.order[i+1])||new Set(p.rewards.map(r=>r.id)).size!==p.rewards.length)fail();
    p.absences=array(Object.hasOwn(p,'absences')?p.absences:[]).map(value=>{
      const a=record(value,['characterId','reason','returnMapId']);
      if(a.characterId==='lely'||!p.order.includes(a.characterId)||
          typeof a.reason!=='string'||!/^[a-z][a-z0-9_]{0,79}$/.test(a.reason)||
          typeof a.returnMapId!=='string'||!mapRefForId(a.returnMapId)||!mapPlayerAccessible(a.returnMapId))fail();
      return a;
    });
    if(new Set(p.absences.map(a=>a.characterId)).size!==p.absences.length)fail();
    p.rewards=compactRewards(p.rewards);
    return p;
  };
  const canonicalValid=()=>{
    for(const key of [...scalarKeys,'gold','items',...slots]) {
      const d=Object.getOwnPropertyDescriptor(stats,key);
      if(!d||!Object.hasOwn(d,'value')||d.writable!==true)fail();
    }
    validateStats(stats);statusList(statusEffects);speed(slitherSpd,statusEffects);
    if(!safe(stats.gold))fail();array(stats.items).forEach(i=>{if(!i||typeof i!=='object'||typeof i.name!=='string')fail();item(i.name);});
    equipment(from(slots.map(k=>[k,stats[k]?.name||null])));
    validatePayload(payload());
  };
  // Includes all canonical resource metadata, not just names/quantities.
  const seal=()=>JSON.stringify({revision,party:payload(),stats,statusEffects,slitherSpd});
  const prepare=()=>{
    canonicalValid();
    const view=snapshot();
    if(view.defeated)fail();
    for(const slot of slots){const gear=stats[slot];if(gear&&JSON.stringify(Object.entries(gear).sort())!==JSON.stringify(Object.entries(item(gear.name)).sort()))fail();}
    for(const gear of stats.items)if(JSON.stringify(Object.entries(gear).sort())!==JSON.stringify(Object.entries(item(gear.name)).sort()))fail();
    const request={members:view.members.map(m=>({characterId:m.characterId,slot:m.slot,name:m.name,
      hp:m.hp,maxHp:m.maxHp,atk:m.atk,def:m.def,spd:m.spd,statuses:m.statuses})),
      inventory:view.inventory.filter(id=>!item(id).keyItem),equipment:view.members.map(m=>m.equipment),escape:'fastest_living'};
    const slither=view.members.filter(m=>m.statuses.includes('slither')).map(m=>({slot:m.slot,speed:m.slitherSpeed}));
    if(slither.length)request.slither=slither;
    return copy(request);
  };
  const writeMember=(member,data)=>{
    member.hp=data.hp;
    if(member===stats){statusEffects=data.statuses;slitherSpd=data.slitherSpeed;for(const k of slots)stats[k]=data.equipment[k]===null?null:{...item(data.equipment[k])};}
    else {member.statuses=data.statuses;member.slitherSpeed=data.slitherSpeed;member.equipment=data.equipment;}
  };
  const encounterRequest=policy=>{
    const request=prepare(),p=record(policy,['escape']);
    if(!['blocked','fastest_living','ignore_boss','observe_gated'].includes(p.escape))fail();
    return copy({...request,gold:stats.gold,escape:p.escape,resonance:request.members.map(({characterId,slot})=>({characterId,slot,...(PERSISTENT_CHARACTER_DEFINITIONS[characterId].learnset?{level:snapshot().members[slot].level}:{})}))});
  };
  // Field views adapt the same persistent members. Only IDs/cursors belong to
  // the menu; canonical item exchanges and HP/status writes stay in this closure.
  const fieldMember = m => {
    const equipped={...m,...from(slots.map(k=>[k,m.equipment[k]===null?null:item(m.equipment[k])]))};
    const effective={atk:effectiveAtk(equipped),def:effectiveDef(equipped,m.statuses,0),
      spd:effectiveSpd(equipped,m.statuses,m.slitherSpeed)};
    if(!Object.values(effective).every(safe))fail();
    const levelFloor=XP_THRESHOLDS[m.level-1];
    const nextLevelXp=m.level<MAX_LEVEL?XP_THRESHOLDS[m.level]:null;
    const progression=nextLevelXp===null
      ? {nextLevelXp:null,progress:null,required:null}
      : {nextLevelXp,progress:Math.max(0,Math.min(m.xp,nextLevelXp)-levelFloor),required:nextLevelXp-levelFloor};
    return {...m,effective,progression};
  };
  const fieldTargets = id => {
    const def=item(id),members=snapshot().members;
    if(def.keyItem||def.battleOnly)return [];
    if(slots.includes(def.type))return members.map(m=>m.characterId);
    if(isStatusCureItem(def))return members.map(m=>m.characterId);
    if(def.type==='potion')return members.filter(m=>m.hp>0).map(m=>m.characterId);
    return [];
  };
  return Object.freeze({
    hasSpots,
    walkSpots(distance){
      if(!hasSpots()){spotsDistance=0;return false;}
      if(!(distance>0))return false;
      spotsDistance+=distance;
      if(spotsDistance<TILE)return false;
      spotsDistance-=TILE;
      idle();canonicalValid();
      // Resolve simultaneously. A healthy companion rolls once, regardless
      // of carrier count, and first takes damage on the following step.
      const living=[stats,...activeCharacters()].filter(m=>m.hp>0);
      const conditions=m=>m===stats?statusEffects:m.statuses;
      const sick=living.filter(m=>conditions(m).includes('sudden_spots'));
      if(!sick.length){spotsDistance=0;return false;}
      const newly=living.filter(m=>!sick.includes(m)&&Math.random()<1/9);
      for(const m of newly)conditions(m).push('sudden_spots');
      for(const m of sick)m.hp=Math.max(0,m.hp-10);
      revision++;
      if(!living.some(m=>m.hp>0)){
        spotsDistance=0;
        this.recover();
        applyCombatDefeatWorldRecovery();
        dialogue.pages.unshift(['Sudden Spots has brought the whole party down.']);
        return true;
      }
      if(newly.length)showWorldToast('Sudden Spots spreads to '+newly.map(m=>m===stats?stats.name:PERSISTENT_CHARACTER_DEFINITIONS[m.characterId].name).join(', ')+'.');
      else if(sick.some(m=>!m.hp))showWorldToast('Sudden Spots — a party member has fallen.');
      return false;
    },
    getFieldView(){if(arguments.length)fail();const v=snapshot();return copy({...v,members:v.members.map(fieldMember)});},
    fieldItemTargets(id){if(arguments.length!==1)fail();return copy(fieldTargets(id));},
    previewEquipment(characterId,itemId){
      if(arguments.length!==2)fail();const m=snapshot().members.find(m=>m.characterId===characterId),def=item(itemId);
      if(!m||def.keyItem||def.battleOnly||!slots.includes(def.type))fail();
      return copy(fieldMember({...m,equipment:{...m.equipment,[def.type]:itemId}}));
    },
    unequipFieldEquipment(characterId,equipmentSlot){
      if(arguments.length!==2||typeof characterId!=='string'||!slots.includes(equipmentSlot))fail();
      idle();prepare();
      if(dialogue.open||choice.open||shop.open||seraLioraCutscene.active||fishing.active||
          continentMap.open||accordPanel.open)fail();
      const memberSlot=order.indexOf(characterId);
      if(memberSlot<0||!available(characterId))fail();
      const m=snapshot().members.find(m=>m.characterId===characterId),itemId=m.equipment[equipmentSlot];
      if(itemId===null)fail();
      const def=item(itemId);
      if(def.keyItem||def.battleOnly||def.type!==equipmentSlot||!safe(stats.items.length+1))fail();
      const nextEquipment={...m.equipment,[equipmentSlot]:null};
      const result=copy(fieldMember({...m,equipment:nextEquipment}));
      const returned=memberSlot===0?stats[equipmentSlot]:createItem(itemId);
      const inventory=stats.items.slice();inventory.push(returned);
      // prepare() authenticated every inventory/equipment instance before this
      // single commit. The returned object is the exact Lely instance or a new
      // registered copy for a companion; no template or sibling slot mutates.
      if(memberSlot===0)stats[equipmentSlot]=null;
      else characters[memberSlot-1].equipment=nextEquipment;
      stats.items=inventory;revision++;
      return result;
    },
    useFieldItem(characterId,itemId){
      if(arguments.length!==2)fail();idle();canonicalValid();
      if(dialogue.open||choice.open||shop.open||seraLioraCutscene.active||fishing.active||
          continentMap.open||accordPanel.open)fail();
      const def=item(itemId),index=stats.items.findIndex(i=>i.name===itemId),slot=order.indexOf(characterId);
      if(index<0||slot<0||!fieldTargets(itemId).includes(characterId))fail();
      const m=snapshot().members.find(m=>m.characterId===characterId),inventory=stats.items.slice();
      const next={hp:m.hp,statuses:m.statuses.slice(),equipment:{...m.equipment},slitherSpeed:m.slitherSpeed};
      if(slots.includes(def.type)){
        next.equipment[def.type]=itemId;fieldMember({...m,equipment:next.equipment});
        if(m.equipment[def.type]!==null)inventory.push(slot===0?stats[def.type]:createItem(m.equipment[def.type]));
      }else if(isStatusCureItem(def)){
        // Preserve the field cure contract: no matching status still consumes.
        const cured=itemCuredStatuses(def);next.statuses=next.statuses.filter(s=>!cured.includes(s));
        if(cured.includes('slither'))next.slitherSpeed=1;
      }else{
        const amount=healingItemAmount(def,m.hp,m.maxHp);
        if(!safe(amount)||!safe(m.hp+amount))fail();next.hp+=amount;
        // Field Ember Root historically heals only; its battle-only side effect
        // is not imported into the field menu.
      }
      const result=copy(fieldMember({...m,...next}));
      const equippedInstance=inventory[index];inventory.splice(index,1);
      // All rejection precedes mutation. Only the intended fields change; a
      // potion must not replace unrelated equipped objects or status containers.
      const owner=slot===0?stats:characters[slot-1];
      if(slots.includes(def.type)){
        if(slot===0)stats[def.type]=equippedInstance;
        else owner.equipment=next.equipment;
      }else if(isStatusCureItem(def)){
        if(slot===0){statusEffects=next.statuses;slitherSpd=next.slitherSpeed;}
        else{owner.statuses=next.statuses;owner.slitherSpeed=next.slitherSpeed;}
      }else owner.hp=next.hp;
      stats.items=inventory;revision++;
      return result;
    },
    getView(){if(arguments.length)fail();return snapshot();},
    hasLivingMember(){if(arguments.length)fail();return stats.hp>0||activeCharacters().some(m=>m.hp>0);},
    getMember(id){if(arguments.length!==1||typeof id!=='string')fail();return copy(roster().find(m=>m.characterId===id)||null);},
    getRosterView(){if(arguments.length)fail();return copy({members:roster()});},
    getActiveMember(id){if(arguments.length!==1||typeof id!=='string')fail();return snapshot().members.find(m=>m.characterId===id)||null;},
    isAvailable(id){if(arguments.length!==1||typeof id!=='string')fail();return available(id);},
    getAbsence(id){if(arguments.length!==1||typeof id!=='string')fail();return copy(absences.find(a=>a.characterId===id)||null);},
    // A private receipt keeps availability changes atomic and rejects stale
    // transactions. Character records and recruitment history never move.
    prepareAvailabilityChange(value){
      if(arguments.length!==1)fail();idle();canonicalValid();
      const change=record(value,['characterId','available','reason','returnMapId']);
      if(typeof change.available!=='boolean'||change.characterId==='lely'||!order.includes(change.characterId))fail();
      const old=absences.find(a=>a.characterId===change.characterId);
      let next;
      if(change.available){
        if(!old||old.reason!==change.reason||old.returnMapId!==change.returnMapId)fail();
        next=absences.filter(a=>a!==old);
      }else{
        if(old)fail();
        next=[...absences,{characterId:change.characterId,reason:change.reason,returnMapId:change.returnMapId}];
      }
      validatePayload({...payload(),absences:next});
      if(!roster().some(m=>m.hp>0&&!next.some(a=>a.characterId===m.characterId)))fail();
      const token=Object.freeze({});availabilityChanges.set(token,{before:seal(),next});return token;
    },
    validateAvailabilityChange(token){
      if(arguments.length!==1)fail();idle();canonicalValid();
      const receipt=availabilityChanges.get(token);if(!receipt||receipt.before!==seal())fail();return true;
    },
    applyAvailabilityChange(token){
      this.validateAvailabilityChange(token);
      const receipt=availabilityChanges.get(token);availabilityChanges.delete(token);
      absences=receipt.next;revision++;return snapshot();
    },
    eslaRecruitmentProfile(level){
      if(arguments.length!==1)fail();const base=progression(level);
      return copy(validateCharacter({characterId:'esla',level,xp:XP_THRESHOLDS[level-1],hp:base.maxHp,
        ...base,statuses:[],equipment:{...eslaRecruitmentEquipment},slitherSpeed:1}));
    },
    joinEsla(options){
      if(arguments.length>1)fail();
      const authoredRecruitment=arguments.length===1;
      const level=authoredRecruitment?record(options,['level']).level:stats.level;
      progression(level);
      idle();canonicalValid();
      if(order.includes('esla'))return snapshot();
      if(order.length!==1)fail();
      const profile=this.eslaRecruitmentProfile(level);
      characters=[{...profile,statuses:[],equipment:authoredRecruitment?{...profile.equipment}:from(slots.map(k=>[k,null]))}];order=['lely','esla'];revision++;
      return snapshot();
    },
    resetForNewGame(){if(arguments.length)fail();idle();carriedLight.reset();spotsDistance=0;order=['lely'];characters=[];rewards=[];absences=[];revision++;return snapshot();},
    resetForStoryCheckpoint(){
      if(arguments.length)fail();spotsDistance=0;order=['lely'];characters=[];rewards=[];absences=[];battle=null;rewardFailure=null;revision++;
      return snapshot();
    },
    nextCanonicalRewardId(){
      if(arguments.length)fail();const next=latestCanonicalOrdinal()+1;if(!safe(next))fail();
      return 'canonical_encounter_'+next;
    },
    awardExperience(id,xp){if(arguments.length!==2)fail();return this.awardRewards({id,xp,gold:0,items:[]});},
    awardRewards(value){
      if(arguments.length!==1)fail();idle();canonicalValid();const r=validateReward(value),previous=rewards.find(x=>x.id===r.id);
      if(previous){if(JSON.stringify(previous)!==JSON.stringify(r))fail();return copy({applied:false,members:[]});}
      const ordinal=canonicalOrdinal(r.id);
      if(ordinal&&ordinal<=latestCanonicalOrdinal())fail(); // compacted receipt: never retry an old transaction
      if(!safe(stats.gold+r.gold)||!safe(stats.items.length+r.items.length))fail();
      const before=snapshot(),next=characters.map(m=>({...m,statuses:m.statuses.slice(),equipment:{...m.equipment}}));
      for(const m of [stats,...next]){
        if(!safe(m.xp+r.xp)||!safe(m.maxHp+MAX_LEVEL*10)||!safe(m.hp+MAX_LEVEL*10)||
            !safe(m.atk+MAX_LEVEL*3)||!safe(m.def+MAX_LEVEL*3)||!safe(m.spd+MAX_LEVEL))fail();
      }
      for(const m of next){if(m.hp===0||!available(m.characterId))continue;m.xp+=r.xp;while(m.level<MAX_LEVEL&&m.xp>=XP_THRESHOLDS[m.level]){
        const hp=m.hp,oldMax=m.maxHp;m.level++;for(const [k,v]of Object.entries(progression(m.level,m.characterId)))m[k]=v+(m.statBoosts?.[k]||0);m.hp=hp===0?0:Math.min(m.maxHp,hp+m.maxHp-oldMax);
      }}
      // The original Lely level-up authority keeps its exact three-roll growth.
      // Eligibility comes from the authenticated HP already committed above.
      // Keep presentation detached from progression so acknowledgement cannot
      // repeat growth or its RNG.
      const messages=[];let stage="shared_rewards";
      // A failed host RNG must not make an uncertain reward retryable.
      // Retain evidence and the original authority's partial changes; no rollback.
      try {
        stats.gold+=r.gold;stats.items.push(...r.items.map(id=>({...item(id)})));
        if(stats.hp>0){stage="lely_level_up";stats.xp+=r.xp;checkLevelUp(messages);}
        characters=next;rewards=compactRewards([...rewards,r]);revision++;
      }catch(error){rewardFailure=copy({id:r.id,stage,reward:r});throw error;}
      const after=snapshot();
      const members=after.members.map((m,i)=>({characterId:m.characterId,before:before.members[i],after:m}));
      const pages=[];
      for(const [i,m]of after.members.entries()){
        if(before.members[i].hp===0||m.level===before.members[i].level)continue;
        for(let level=before.members[i].level+1;level<=m.level;level++){
          const index=level-before.members[i].level-1;
          const lines=index===0?[`${m.name} gained ${r.xp} XP! (Total: ${m.xp})`]:[];
          if(i===0)lines.push(...messages.slice(index*2,index*2+2).map(message=>`${m.name}: ${message}`));
          else lines.push(`${m.name} reached Lv. ${level}!`);
          pages.push(lines);
        }
      }
      return copy({applied:true,members,pages});
    },
    // Ordinary paid care follows the established one-gold-per-HP convention.
    // Selection is by stable party identity; this owner alone writes companion HP.
    // No status, day, inventory, progression or additional saved authority changes.
    treatMember(characterId){
      if(arguments.length!==1||typeof characterId!=='string')fail();
      idle();canonicalValid();
      const slot=order.indexOf(characterId);if(slot<0||!available(characterId))fail();
      const member=slot===0?stats:characters[slot-1];
      const restored=Math.min(member.maxHp-member.hp,stats.gold);
      if(restored>0){member.hp+=restored;stats.gold-=restored;revision++;}
      return copy({characterId,restored,paid:restored,hp:member.hp,maxHp:member.maxHp});
    },
    prepareOvernightRest(){
      if(arguments.length)fail();idle();canonicalValid();
      if(!safe(day)||day<1||!safe(day+1)||stats.hp===0&&activeCharacters().every(m=>m.hp===0))fail();
      // Ordinary beds and inns clear exactly these four statuses. Unlike defeat
      // recovery they preserve burn/dazzled and the stored Slither sample.
      const cleared=['poison','muddied','slither','cursed'];
      const next=characters.map(m=>available(m.characterId)?({...m,hp:m.maxHp,statuses:m.statuses.filter(s=>!cleared.includes(s))}):m);
      next.forEach(validateCharacter);
      const token=Object.freeze({});overnightRests.set(token,{before:seal(),day,next,
        statuses:statusEffects.filter(s=>!cleared.includes(s))});return token;
    },
    validateOvernightRest(token){
      if(arguments.length!==1)fail();idle();canonicalValid();
      const r=overnightRests.get(token);
      if(!r||r.before!==seal()||r.day!==day||!safe(day+1))fail();return true;
    },
    applyOvernightRest(token){
      this.validateOvernightRest(token);
      const r=overnightRests.get(token);overnightRests.delete(token);
      // All numbers, owners and writable Lely fields have been checked. Consume
      // the private receipt before writing so an unexpected host fault cannot retry.
      stats.hp=stats.maxHp;statusEffects=r.statuses;characters=r.next;advanceWorldDay();revision++;
      return snapshot();
    },
    recover(){
      if(arguments.length)fail();idle();canonicalValid();
      const removable=['poison','muddied','slither','cursed','burn','dazzled'];
      for(const m of [stats,...activeCharacters()]){m.hp=m.maxHp;if(m!==stats){m.statuses=m.statuses.filter(s=>!removable.includes(s));m.slitherSpeed=1;}}
      statusEffects=statusEffects.filter(s=>!removable.includes(s));slitherSpd=1;revision++;return snapshot();
    },
    combatSnapshot(){if(arguments.length)fail();idle();return prepare();},
    prepareCombat(policy){
      if(arguments.length!==1)fail();idle();return bridge.preparePlayer(encounterRequest(policy));
    },
    validateCombat(enemyIds,policy,handoff=null,scriptedToken=null){
      if(arguments.length<2||arguments.length>4||handoff!==null&&!canonicalPartyCombat.permitsHandoff(handoff))fail();idle();return bridge.begin(encounterRequest(policy),array(enemyIds),true,handoff,scriptedToken);
    },
    beginCombat(enemyIds,policy,handoff=null,scriptedToken=null){
      if(arguments.length<1||arguments.length>4||handoff!==null&&!canonicalPartyCombat.permitsHandoff(handoff))fail();idle();let request=prepare();const before=seal();
      if(policy!==undefined){
        request=encounterRequest(policy);
      }
      const ids=array(enemyIds),ticket=bridge.begin(request,ids,false,handoff,scriptedToken);
      battle={ticket,before,characterIds:request.members.map(m=>m.characterId),memberIds:combatPlayerState.getView().members.map(m=>m.instanceId)};
      return combatPlayerState.session.getView();
    },
    commitCombat(){
      if(arguments.length||!battle)fail();
      canonicalValid();if(seal()!==battle.before)fail();
      const result=bridge.completed(battle.ticket),end=result.snapshot;
      if(end.party.length!==battle.characterIds.length||end.party.some((m,i)=>m.characterId!==battle.characterIds[i]||m.slot!==i||m.instanceId!==battle.memberIds[i]))fail();
      const updates=end.party.map((m,i)=>{
        const gear=end.equipment[i],effect=end.effects[i];
        if(gear.actorId!==m.instanceId||effect.actorId!==m.instanceId)fail();
        const hp=m.hp;
        const statuses=statusList(m.statuses).filter(s=>!['burn','dazzled'].includes(s));
        if(canonicalPartyCombat.bittenByRat(m.instanceId)&&
            !statuses.includes('sudden_spots'))statuses.push('sudden_spots');
        return {hp,statuses,
          equipment:equipment(from(slots.map(k=>[k,gear[k]]))),slitherSpeed:effect.slither?.speed||1};
      });
      if(Object.hasOwn(end,'gold')&&!safe(end.gold))fail();
      const remaining=array(end.inventory);remaining.forEach(item);
      // Keep unselectable quest items, including their exact canonical objects.
      let cursor=0;const inventory=[];
      for(const old of stats.items){if(old.keyItem)inventory.push(old);else if(cursor<remaining.length)inventory.push({...item(remaining[cursor++])});}
      while(cursor<remaining.length)inventory.push({...item(remaining[cursor++])});
      const receipt=copy({outcome:result.outcome,completedRounds:result.completedRounds,
        members:updates.map((m,i)=>({characterId:battle.characterIds[i],...m})),inventory:inventory.map(i=>i.name)});
      // No supplied result is trusted: the private owner verifies the exact
      // session, membership, acknowledged reel and live final snapshot again.
      bridge.finish(battle.ticket);
      updates.forEach((m,i)=>writeMember(battle.characterIds[i]==='lely'?stats:characters.find(c=>c.characterId===battle.characterIds[i]),m));stats.items=inventory;
      if(Object.hasOwn(end,'gold'))stats.gold=end.gold;
      battle=null;revision++;return receipt;
    },
    isCombatPending(){return battle!==null;},
    getCombatDiagnostic(){return rewardFailure|| (battle?copy({pending:true,round:combatPlayerState.getRoundView()}):null);},
    serialize(){if(arguments.length||battle||rewardFailure)fail();return payload();},
    prepareLoad(value,lelyState,lelyStatuses,sampledSpeed){
      if(arguments.length!==4||battle)fail();
      const p=validatePayload(value);
      // Candidate validation precedes all existing load writers, even flag mirrors.
      lelyState=record(lelyState,[...scalarKeys,'gold',...slots,'items']);
      copy(lelyState); // Reject nested getters/callbacks/prototypes before any writer.
      validateStats(lelyState);if(!safe(lelyState.gold))fail();statusList(lelyStatuses);speed(sampledSpeed,lelyStatuses);
      if(lelyState.hp===0&&p.characters.filter(m=>!p.absences.some(a=>a.characterId===m.characterId)).every(m=>m.hp===0))fail();
      array(lelyState.items).forEach(rehydrateItem);
      for(const slot of slots)if(lelyState[slot]!==null){
        const definition=rehydrateItem(lelyState[slot]);
        if(savedEquipmentDisposition(definition)==='equipped'&&definition.type!==slot)fail();
      }
      const token=Object.freeze({});loads.set(token,{p,sampledSpeed,revision});return token;
    },
    commitLoad(token){
      const data=loads.get(token);if(!data||battle||data.revision!==revision)fail();loads.delete(token);
      spotsDistance=0;order=data.p.order;characters=data.p.characters;rewards=data.p.rewards;absences=data.p.absences;rewardFailure=null;slitherSpd=data.sampledSpeed;revision++;
    },
  });
})();
