'use strict';

// combat.js — equip helpers, choice-box/shop state,
// the combat state object, all startXCombat() encounter starters, and the
// turn-resolution logic (combatOptions, applyEnemyHitEffects, observe text,
// handleCombatAction).

// Shared canonical-party terminal precedence, also used by historical validators.
// Singleton and Receiver Formation keep their existing outcome authorities.
function partyTerminalOutcome(party,enemies,hp=actor=>actor.hp,available=actor=>hp(actor)>0&&!actor.unusual?.departed) {
  if(!party.some(actor=>hp(actor)>0))return 'defeat';
  if(enemies.every(actor=>hp(actor)===0))return 'victory';
  if(enemies.every(actor=>!available(actor)))return 'escape';
  return 'ongoing';
}

// ─── Equipment helpers ────────────────────────────────────────────────────────
// Maps item type to the stats slot it occupies.
function slotForType(type) {
  if (type === 'weapon')    return 'weapon';
  if (type === 'armor')     return 'armor';
  if (type === 'shield')    return 'shield';
  if (type === 'accessory') return 'accessory';
  return null;
}

function battleTonicOutcome(statRoll,amountRoll){
  if(![statRoll,amountRoll].every(n=>Number.isFinite(n)&&n>=0&&n<1))throw Error('Invalid tonic roll');
  return {stat:['atk','def','spd'][Math.floor(statRoll*3)],amount:1+Math.floor(amountRoll*5),statRoll,amountRoll};
}
function battleTonicValid(g){
  return !!g&&Object.keys(g).length===4&&['stat','amount','statRoll','amountRoll'].every(k=>Object.hasOwn(g,k))&&
    [g.statRoll,g.amountRoll].every(n=>Number.isFinite(n)&&n>=0&&n<1)&&
    g.stat===['atk','def','spd'][Math.floor(g.statRoll*3)]&&g.amount===1+Math.floor(g.amountRoll*5);
}
function battleTonicLabel(stat){return {atk:'Attack',def:'Defence',spd:'Speed'}[stat];}
function effectiveAtk(playerStats = stats) {
  return playerStats.atk + (playerStats.weapon ? playerStats.weapon.bonus : 0) + (playerStats===stats?combat.tonicAtk:0);
}

function effectiveDef(playerStats = stats, statuses = statusEffects, corrosion = combat.corrosion || 0) {
  return Math.max(0,
    playerStats.def + (playerStats===stats?combat.tonicDef:0)
    + (playerStats.armor  ? playerStats.armor.bonus  : 0)
    + (playerStats.shield ? playerStats.shield.bonus : 0)
    - (statuses.includes('muddied') ? 1 : 0)
    - corrosion   // Dripping Maw acid — combat-only, cleared on endCombat
  );
}

// Pure mitigation rule: ordinary effective DEF stops at 80% of the enemy's
// live combat ATK. A validated armor capability may opt into legacy uncapped
// behavior; Cat Armor is the sole authored user of that secret exception.
function playerIncomingMitigation(enemyAtk, effectivePlayerDef, defenseCapBypass) {
  if (defenseCapBypass === true) return effectivePlayerDef;
  return Math.min(effectivePlayerDef, Math.floor(enemyAtk * 0.80));
}

// One runtime adapter supplies the current effective DEF and equipped-armor
// capability to the pure rule. Every enemy-to-player attack path calls this.
function effectivePlayerIncomingMitigation(enemyAtk) {
  return playerIncomingMitigation(
    enemyAtk,
    effectiveDef(),
    !!(stats.armor && stats.armor.defenseCapBypass === true)
  );
}

// Accessories contribute a speed bonus; callers that need effective SPD use this.
function effectiveSpd(playerStats = stats, statuses = statusEffects, sampledSpeed = slitherSpd) {
  if (statuses.includes('slither')) return sampledSpeed;
  return Math.max(1,
    playerStats.spd + (playerStats===stats?combat.tonicSpd:0)
    + (playerStats.accessory ? playerStats.accessory.bonus : 0)
    - (statuses.includes('muddied') ? 2 : 0)
  );
}

// Probability that a combatant with speed `own` beats one with speed `other`
// in a speed contest. Used for BOTH turn order and flee attempts, so neither
// is deterministic: equal speed is a coin flip, the faster side is favoured,
// and the outcome is never guaranteed either way (clamped to [0.1, 0.9] so
// even a large speed gap leaves a real chance of the slower side winning).
function speedWinChance(own, other) {
  const a = Math.max(1, own), b = Math.max(1, other);
  return Math.min(0.9, Math.max(0.1, a / (a + b)));
}

// Shared damage roll for EVERY attack in combat, player and enemy alike, so no
// hit lands the same flat number twice. Base is (atk - def); the attack takes a
// ±20% variance swing, and there's a CRIT_CHANCE for a harder CRIT_MULT hit.
// Never below 1. Returns { dmg, crit } so callers can flag a critical.
const CRIT_CHANCE = 0.10;
const CRIT_MULT   = 1.5;
const ATTACK_VARIANCE_MIN = 0.8;
const ATTACK_VARIANCE_SPAN = 0.4;

// Pure arithmetic shared by real rolls and formation numeric preflight. Keep
// each operation (including critical-before-rounding) in its original order.
// Fractional intermediates are intentional; the recorded damage is an integer.
function attackDamageNumbers(atk, def, variance, crit) {
  const variedAtk = atk * variance;
  const mitigated = variedAtk - def;
  let unroundedDamage = mitigated;
  if (crit) unroundedDamage *= CRIT_MULT;
  return { variedAtk, mitigated, unroundedDamage,
    dmg: Math.max(1, Math.round(unroundedDamage)) };
}

function rollAttackDamage(atk, def) {
  assertSinglePlayerExecution();
  const variance = ATTACK_VARIANCE_MIN + Math.random() * ATTACK_VARIANCE_SPAN;
  const crit = Math.random() < CRIT_CHANCE;
  return { dmg: attackDamageNumbers(atk, def, variance, crit).dmg, crit };
}

function equipItem(item) {
  assertSinglePlayerExecution();
  const slot = slotForType(item.type);
  if (!slot) return;                        // non-equippable type (e.g. potion)
  if (stats[slot]) stats.items.push(stats[slot]);  // bump old item to inventory
  stats[slot] = item;
  const idx = stats.items.indexOf(item);
  if (idx !== -1) stats.items.splice(idx, 1);
}

// Arithmetic shared by singleton use and formation use. Timing/consumption is
// owned by the caller, not by an item name or a second set of item definitions.
function healingItemAmount(item, hp, maxHp) {
  return Math.min(item.heals || 0, maxHp - hp);
}
function offensiveItemDamage(item, enemy) {
  if (item.minDamage !== undefined) return Math.max(item.minDamage, Math.min(item.damage, item.damage - enemy.def));
  return item.ignoresDef ? item.damage : Math.max(1, item.damage - enemy.def);
}

// ─── Choice box ───────────────────────────────────────────────────────────────
// Generic two-option prompt. Open by setting title/options/callbacks, then choice.open = true.
const choice = { open: false, cursor: 0, title: '', options: [], callbacks: [] };

// ─── Shop state ───────────────────────────────────────────────────────────────
const shop = { open: false, screen: 'main', cursor: 0, title: 'MERCHANT', stock: MERCHANT_STOCK };

// \u2500\u2500\u2500 Status-cure contract (one authoritative path) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
// Maps each status-cure item PROPERTY to the runtime status id it clears and its
// existing successful-use confirmation. Every status-restoring item MUST have its
// `curesX` property registered here \u2014 validateGameData() (validation.js) flags an
// unregistered one, and any future cure item routes through this shared path
// automatically (no per-item combat/menu branch). Item DISPLAYS never surface the
// cured status (itemStatLabel returns '' for these); only this contract knows the
// mapping. Characters/authored dialogue may still hint at an item's purpose.
const STATUS_CURE_PROPERTIES = {
  curesPoison: { status: 'poison', success: (name) => `Used ${name} \u2014 poison cured!` },
  curesCursed: { status: 'cursed', success: (name) => `Used ${name} \u2014 the curse lifts!` },
};
if (typeof window !== 'undefined') window.STATUS_CURE_PROPERTIES = STATUS_CURE_PROPERTIES;

// The status ids this item can cure (from its registered curesX properties).
function itemCuredStatuses(item) {
  const out = [];
  if (item) for (const prop of Object.keys(STATUS_CURE_PROPERTIES)) {
    if (item[prop]) out.push(STATUS_CURE_PROPERTIES[prop].status);
  }
  return out;
}
// True if the item cures any status at all.
function isStatusCureItem(item) { return itemCuredStatuses(item).length > 0; }

// The one place a status-cure item is resolved when USED. Removes any currently
// active statuses the item cures; if at least one was active, reports success
// with the item's existing confirmation message, otherwise returns the generic
// "nothing happens" result. Never touches HP, the item stack, the turn, or any
// unrelated status \u2014 the caller consumes the item and spends the turn as usual.
function applyStatusCure(item) {
  assertSinglePlayerExecution();
  let successMessage = null;
  for (const prop of Object.keys(STATUS_CURE_PROPERTIES)) {
    if (!item[prop]) continue;
    const spec = STATUS_CURE_PROPERTIES[prop];
    if (hasStatusEffect(spec.status)) {
      removeStatusEffect(spec.status);
      if (!successMessage) successMessage = spec.success(item.name);
    }
  }
  return successMessage
    ? { cured: true, message: successMessage }
    : { cured: false, message: `Used ${item.name} \u2014 nothing happens.` };
}
if (typeof window !== 'undefined') {
  window.itemCuredStatuses = itemCuredStatuses;
  window.isStatusCureItem  = isStatusCureItem;
  window.applyStatusCure   = applyStatusCure;
}

// Returns the short stat label shown next to an item in menus
function itemStatLabel(item) {
  if(item.randomStatBoost)return 'Random stat +1–5 (battle)';
  if(item.type==='field')return item.name==='Relight Torch'?'Costs 20 steps of light':'Field light';
  // Sex-bane reagents (the toad-banes) deliberately show NO stat label \u2014 the
  // display must never reveal what the item does. The knowledge (which bane
  // matches which toad, and to run otherwise) comes from an NPC, not the UI.
  if (item.sexBane)                                return '';
  // Status-cure items deliberately show NO stat label \u2014 a display must never
  // reveal which status an item cures (a character can mention it instead).
  if (isStatusCureItem(item))                      return '';
  if (item.escapeEnemyId) return 'Escape Fen Zolom';
  if (item.type === 'buff' && item.evadeRate)      return `Evade ${Math.round(item.evadeRate * 100)}% \u00b7 ${item.evadeTurns}t`;
  if (item.type === 'throwable') {
    const kind=item.name==='Void Shard'?'Null':item.ignoresDef?'Piercing':'Physical';
    return `Damages ${item.targetsAll?'all enemies':'1 enemy'} · ${kind}`;
  }
  if (MUDSLITHER_INFLICTABLE && item.causesMuddied && item.type === 'potion') return `HP  +${item.heals} \u2022 muddies`;
  if (item.questItem && item.type === 'potion')    return `HP  +${item.heals} \u2022 quest`;
  if (item.type === 'weapon')    return `ATK +${item.bonus}`;
  if (item.type === 'armor')     return `DEF +${item.bonus}`;
  if (item.type === 'shield')    return `DEF +${item.bonus}`;
  if (item.type === 'accessory' && item.evadeAll) return 'Evade 100%';
  if (item.type === 'accessory' && item.preventsCursed) return `SPD +${item.bonus} · wards curses`;
  if (item.type === 'accessory') return `SPD +${item.bonus}`;
  if (item.type === 'potion')    return `HP  +${item.heals}`;
  return '';
}

// itemStatLabel wrapped in parentheses, or '' when there is no label (so an
// item with no displayed stat — e.g. Amethyst Dust — doesn't render empty "()").
function itemStatParen(item) {
  const label = itemStatLabel(item);
  return label ? '(' + label + ')' : '';
}

// ─── Combat state ─────────────────────────────────────────────────────────────
// Session-only identity; template ids still own all data/sprite/behavior dispatch.
let combatEnemyInstanceSequence = 0;
// Immutable encounter-time boss evidence, outside legacy enumerable snapshots.
const combatEnemyBossAtCreation = new WeakMap();
const combatCanonicalEnemySources = new WeakMap();
// Private story preparation capability; never exported or saved.
const storyCombatPreparationPermits = new WeakMap();
let combatMode = null;
let combatActive = false;
// Provenance only, not another outcome authority. Issued after the ordinary
// victory acknowledgement has finished all its work; never issued by an abort,
// defeat, escape, or a scripted victory that still owns dialogue/handoffs.
let completedSingleVictoryReceipt = null;

const combat = {
  get mode() { return combatMode; },
  get active() { return combatActive; },
  set active(value) {
    if (value) assertSinglePlayerExecution();
    if (value && combatMode === 'formation' && !galleryReceiverEncounter.ownsCombat()) {
      throw new Error('Formation state cannot activate combat');
    }
    combatActive = value;
  },
  phase:          'choose',  // 'choose' | 'item' | 'message' | 'victory' | 'defeat'
  cursor:         0,
  itemCursor:     0,
  enemies:        Object.freeze([]), // sole enemy storage; fixed initialized membership
  get enemy() {
    if (combatMode === 'formation') throw new Error('Formation state has no singleton enemy');
    if (!Array.isArray(combat.enemies) || combat.enemies.length > 1) {
      throw new Error('Singleton combat requires zero or one enemy');
    }
    return combat.enemies.length === 0 ? null : combat.enemies[0];
  },
  set enemy(value) { setSingleCombatEnemy(value); },
  messageQueue:   [],
  message:        '',
  pendingVictory: false,
  pendingDefeat:  false,
  pendingEscape:  false,
  flashTimer:     0,
  fireCastTimer:  0,         // frames remaining on Polwick's fire-cast animation
  polwickHasCast: false,     // true once Polwick has cast fire this fight (first hit always casts)
  cooldown:       0,
  isBoss:         false, // legacy Wrongteeth lifecycle, not registry boss classification
  isWarden:       false,
  isFortGuard:    false,
  isFortPolwick:  false,
  isFortEssa:     false,
  isMulholland:      false,
  isPaleSentry:      false,
  isRainfish:        false,
  rainfishRemaining: 0,     // fights left in the current rainfish chain (0 = last fight)
  isMireToadSpawn:   false,
  mireToadRemaining: 0,     // fights left in the spawning-site chain (0 = last fight)
  isDenWraith:       false,
  isSailorBrawl:     false,
  isTakomo:          false,
  is23:              false,
  isLenswebSpider:   false, // the Abandoned Lighthouse lens boss (scripted event)
  // Battle/event-local ONLY — never serialized (the combat object is not part of
  // the save payload). The route quest item the player grabbed through the web,
  // held pending until victory or a successful Observe-gated escape finalizes it.
  pendingLighthouseObjective: null,
  // Legacy test/smoke-fixture projections only; Observe and Run use their
  // explicit enemy. No value is stored here, including while combat is empty.
  get escapeUnlocked() {
    const enemy = combat.enemy;
    return enemy ? enemy.escapeUnlocked : false;
  },
  set escapeUnlocked(value) {
    const enemy = combat.enemy;
    if (enemy) enemy.escapeUnlocked = value;
  },
  get observeCount() {
    const enemy = combat.enemy;
    return enemy ? enemy.observeCount : 0;
  },
  set observeCount(value) {
    const enemy = combat.enemy;
    if (enemy) enemy.observeCount = value;
  },
  tonicAtk:0, tonicDef:0, tonicSpd:0, // Wildseed: transient combat bonuses only
  evadeTurns:        0,     // remaining turns of Bullet Time's heightened evade (0 = none)
  // ── Per-fight enemy-mechanic state (battle-local ONLY; reset by endCombat) ──
  enemyStunTurns:    0,     // Trollbane battle-local heal-lock marker (0 = clear, 1 = rest of combat)
  corrosion:         0,     // Dripping Maw acid: accumulated combat-only DEF loss (0 = none)
  isSeepSplit:       false, // The Seep divides on defeat into a sequential follow-up
  seepSplitRemaining: 0,    // Seep follow-up fights still to come (0 = last/only)
  gullStole:         false, // Basin Gull grace-flee state: false | 'armed' | 'flee' | 'gone'
  gullStolenAmount:  0,     // gold the gull snatched (returned if it is killed in time)
  bombFuse:          0,     // Bomb: player-turns left until it detonates (0 = none armed)
  bombDamage:        0,     // damage the armed Bomb will deal when it goes off
  bombIgnoresDef:    false, // whether that detonation ignores the target's DEF
  bombTargetInstanceId: null, // session-only identity of the single armed Bomb's target
  bombJustArmed:     false, // true only on the turn a Bomb is primed (that turn doesn't count)
};

// Transient, headless player-side preparation. No production caller installs a
// pair. Enemy mode remains independent; live Lely is always the canonical stats
// object plus the existing global status/effect authorities, never a clone.
const combatPlayerState = (() => {
  let members = null;
  let sequence = 0;
  let roundState = null; // party-only boundary; enemy round accounting stays untouched
  let sessionState = null; // gated headless controller; no canonical gameplay caller
  let commandBattle = null; // separate, explicit headless command preparation
  const fail = () => { throw new Error('Invalid player-party preparation or member state'); };
  const fields = ['characterId','slot','name','hp','maxHp','atk','def','spd','statuses'];
  const record = value => {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        ![Object.getPrototypeOf({}),null].includes(Object.getPrototypeOf(value))) fail();
    const props = Object.getOwnPropertyDescriptors(value);
    if (Reflect.ownKeys(props).length !== fields.length ||
        fields.some(key => !props[key] || !Object.hasOwn(props[key],'value'))) fail();
    return Object.fromEntries(fields.map(key => [key,props[key].value]));
  };
  const array = value => {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Object.getPrototypeOf([])) fail();
    const props = Object.getOwnPropertyDescriptors(value), length = props.length.value;
    if (Reflect.ownKeys(props).length !== length + 1) fail();
    const copy = [];
    for (let i=0; i<length; i++) {
      if (!props[i] || !Object.hasOwn(props[i],'value')) fail();
      copy.push(props[i].value);
    }
    return copy;
  };
  const statuses = value => {
    const copy = array(value);
    if (copy.some(id => !FORMATION_PLAYER_STATUSES.includes(id)) || new Set(copy).size !== copy.length) fail();
    return copy;
  };
  const view = member => Object.freeze({...member.definition, instanceId:member.instanceId,
    hp:member.hp, statuses:Object.freeze(member.statuses.slice())});
  const exactMember = instanceId => {
    if (typeof instanceId !== 'string') return null;
    return members?.find(member => member.instanceId === instanceId) || null;
  };
  const editable = instanceId => {
    if (combat.active !== false || roundState?.phase === 'resolving' || sessionState || commandBattle) fail();
    const member = exactMember(instanceId);
    if (!member) fail();
    return member;
  };
  const rejectAttack=()=>{throw new Error('Unsupported party Attack round');};
  // Shallow data-only validation: reject nonprimitive action fields without
  // recursively traversing arbitrary or cyclic caller-owned objects.
  const attackRecord = (value, keys) => {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        ![Object.getPrototypeOf({}),null].includes(Object.getPrototypeOf(value))) rejectAttack();
    const fields=Object.getOwnPropertyDescriptors(value);
    if (Reflect.ownKeys(fields).length !== keys.length ||
        keys.some(key=>!Object.hasOwn(fields[key] || {},'value'))) rejectAttack();
    return {...Object.fromEntries(keys.map(key=>[key,fields[key].value]))};
  };
  const inspectAttackState=(allowTerminal=false)=>{
    if (commandBattle) rejectAttack(); // generalized state never enters legacy playback/session
    if (!members || (roundState && (roundState.enemies!==combat.enemies ||
        (allowTerminal ? !['ready','complete'].includes(roundState.phase) :
          roundState.phase!=='ready' || roundState.outcome!=='ongoing' || roundState.completed>=Number.MAX_SAFE_INTEGER)))) rejectAttack();
    validateInactiveCombatPreparation();
    if (galleryReceiverEncounter.isLocked() || formationCombatLab.isOpen() || debugMenu.open) rejectAttack();
    const combatFields = Object.getOwnPropertyDescriptors(combat);
    if (completedSingleVictoryReceipt !== null ||
        Object.entries(FORMATION_NEUTRAL_COMBAT_STATE).some(([key,value]) => combatFields[key]?.value !== value) ||
        array(combatFields.messageQueue?.value).length ||
        Reflect.ownKeys(combatFields).some(key => ![...Object.keys(FORMATION_NEUTRAL_COMBAT_STATE),
          'mode','active','enemy','enemies','observeCount','escapeUnlocked','messageQueue','cursor','itemCursor','cooldown'].includes(key))) rejectAttack();
    const enemyMembers = combat.enemies, enemyCopies = array(enemyMembers);
    if (!Object.isFrozen(enemyMembers) || (combat.mode === 'single' ? enemyCopies.length !== 1 :
        combat.mode !== 'formation' || ![2,3].includes(enemyCopies.length))) rejectAttack();
    const enemyRound = formationRounds.getView();
    if (combat.mode === 'formation' ? !enemyRound || enemyRound.completedRounds !== 0 ||
        enemyRound.awaitingPlayback || enemyRound.outcome !== 'ongoing' || formationRounds.coordination() !== null : enemyRound !== null) rejectAttack();
    const enemyData = enemyCopies.map((enemy,slot) => {
      const data = attackRecord(enemy,[...FORMATION_STATE_DATA_FIELDS,'instanceId','slot','observeCount','escapeUnlocked']);
      const registeredTemplate=ENEMY_TEMPLATE_REGISTRY[data.id];
      if (!canonicalEnemyIsCompatible(registeredTemplate)) rejectAttack();
      const template = attackRecord(registeredTemplate,FORMATION_STATE_DATA_FIELDS);
      const fields = Object.getOwnPropertyDescriptors(enemy);
      if (template.id !== data.id || !formationBasicStatsValid(template) || !formationBasicStatsValid(data) ||
          [template,data].some(d => typeof d.name !== 'string' ||
            ['xp','goldMin','goldMax'].some(key => !Number.isSafeInteger(d[key]) || d[key] < 0)) ||
          data.slot !== slot || typeof data.instanceId !== 'string' || !/^combat_enemy_[1-9]\d*$/.test(data.instanceId) ||
          fields.hp.writable !== true || fields.instanceId.writable !== false || fields.instanceId.configurable !== false ||
          fields.slot.writable !== false || fields.slot.configurable !== false ||
          !Number.isSafeInteger(data.observeCount) || data.observeCount < 0 || data.escapeUnlocked !== false) rejectAttack();
      return data;
    });
    const partyData = members.map(view);
    if (partyData.some(member => !formationBasicStatsValid(member) || member.statuses.length) ||
        (!allowTerminal && (!partyData.some(member => member.hp > 0) || !enemyData.some(member => member.hp > 0)))) rejectAttack();
    const allIds = [...partyData,...enemyData].map(actor => actor.instanceId);
    if (new Set(allIds).size !== allIds.length) rejectAttack();
    return {enemyMembers,enemyData,partyData};
  };
  const prepareAttackRound=request=>{
    const {enemyMembers,enemyData,partyData}=inspectAttackState();
    const command = attackRecord(request,['type','allyActions','enemyActions']);
    if (command.type !== 'attack-round') rejectAttack();
    const normalize = (actions, actors, targets) => {
      const supplied = array(actions).map(action => attackRecord(action,['actorId','targetId']));
      const living = actors.filter(actor => actor.hp > 0);
      if (supplied.length !== living.length || new Set(supplied.map(a=>a.actorId)).size !== supplied.length ||
          supplied.some(a => typeof a.actorId !== 'string' || typeof a.targetId !== 'string' ||
            !living.some(actor => actor.instanceId === a.actorId) ||
            !targets.some(target => target.instanceId === a.targetId && target.hp > 0))) rejectAttack();
      return living.map(actor => supplied.find(a => a.actorId === actor.instanceId));
    };
    const allyActions = normalize(command.allyActions,partyData,enemyData);
    const enemyActions = normalize(command.enemyActions,enemyData,partyData);
    const planActors = [...allyActions.map(action => {
      const actor=partyData.find(m=>m.instanceId===action.actorId);
      return {...action,side:'ally',slot:actor.slot,spd:Math.max(1,actor.spd)};
    }), ...enemyActions.map(action => {
      const actor=enemyData.find(m=>m.instanceId===action.actorId);
      return {...action,side:'enemy',slot:actor.slot,spd:actor.spd};
    })];
    const dataFor = id => [...partyData,...enemyData].find(actor => actor.instanceId === id);
    // Check every committed attack and the complete initiative weight sum
    // before the first roll. Neither slots nor targets are inferred.
    for (const action of planActors) {
      const actor=dataFor(action.actorId), target=dataFor(action.targetId);
      const defense=action.side==='enemy' ? playerIncomingMitigation(actor.atk,target.def,false) : target.def;
      if (!attackNumbersAreSafe(actor.atk,defense)) rejectAttack();
    }
    partyInitiativeWeights(planActors);
    return {enemyMembers,enemyData,partyData,allyActions,enemyActions,planActors};
  };
  const prepareMembers = (descriptors, minimum, maximum, persistent = false, handoff = null) => {
    if (members) fail();
    validateInactiveCombatPreparation(handoff);
    if (galleryReceiverEncounter.isLocked() || formationCombatLab.isOpen() || debugMenu.open ||
        (!storyCombatPreparationPermits.has(handoff) &&
          (!Number.isFinite(stats.hp) || (persistent ? stats.hp < 0 : stats.hp <= 0)))) fail();
    // Only an empty enemy side or an untouched inactive preparation is
    // eligible. Dead/ambiguous membership may represent an unresolved outcome.
    if (!Object.isFrozen(combat.enemies) ||
        (combat.mode === null ? combat.enemies.length !== 0 :
          combat.mode === 'single' ? combat.enemies.length !== 1 :
          combat.mode !== 'formation' || ![2,3].includes(combat.enemies.length)) ||
        combat.enemies.some((enemy,slot) => !formationBasicStatsValid(enemy) || enemy.hp === 0 ||
          enemy.slot !== slot || typeof enemy.instanceId !== 'string')) fail();
    const state = Object.getOwnPropertyDescriptors(combat);
    if (!partyPreparationBookkeepingIsNeutral(state,persistent,handoff) ||
        array(state.messageQueue?.value).length) fail();
    const round = formationRounds.getView();
    if (round && (round.completedRounds || round.awaitingPlayback || round.outcome !== 'ongoing')) fail();
    const candidates = array(descriptors).map(record);
    if (candidates.length < minimum || candidates.length > maximum || sequence > Number.MAX_SAFE_INTEGER-candidates.length) fail();
    for (const [slot, member] of candidates.entries()) {
      if (member.slot !== slot || typeof member.characterId !== 'string' ||
          !/^[a-z][a-z0-9_]*$/.test(member.characterId) || member.characterId === 'player' ||
          typeof member.name !== 'string' || !member.name.trim() ||
          !['hp','maxHp','atk','def','spd'].every(key => Number.isSafeInteger(member[key]) && member[key] >= 0) ||
          member.maxHp === 0 || member.hp > member.maxHp) fail();
      member.statuses = statuses(member.statuses);
    }
    if (new Set(candidates.map(member => member.characterId)).size !== candidates.length) fail();
    return candidates;
  };
  const installMembers = candidates => {
    const installed = candidates.map(({hp,statuses,...definition},slot) => ({
      definition:Object.freeze(definition),instanceId:'combat_party_'+(sequence+slot+1),hp,statuses,
    }));
    members = Object.freeze(installed);
    sequence += installed.length;
    return Object.freeze({shape:'party',members:Object.freeze(members.map(view))});
  };
  // Explicit-only generalized preparation. The standard session below owns
  // its sole headless execution permit; the visible Lab stays Attack-only.
  const commandRounds = (() => {
    const invalid = () => { throw new Error('Unsupported party command state or round'); };
    const safe = n => Number.isSafeInteger(n) && n >= 0;
    const slots = ['weapon','armor','shield','accessory'];
    const dataRecord = (v,keys) => attackRecord(v,keys);
    const supportedStatuses = v => statuses(v);
    const slitherSpeedValid = n => Number.isSafeInteger(n) && n>=1 && n<=20;
    const validateSlither = (member,effect) => {
      if(!member.statuses.includes('slither')) {
        if(Object.hasOwn(effect,'slither'))invalid();
        return;
      }
      const sample=dataRecord(effect.slither,['speed','round','roll','source']);
      if(!slitherSpeedValid(sample.speed) || !safe(sample.round) || sample.round>(roundState?.completed||0) ||
          (sample.source==='prepared' ? sample.round!==0||sample.roll!==null :
            !['attack','observe','inflicted'].includes(sample.source)||sample.round===0||
            !Number.isFinite(sample.roll)||sample.roll<0||sample.roll>=1||Math.floor(sample.roll*20)+1!==sample.speed))invalid();
    };
    const itemSpec = id => {
      const spec=formationItemDefinition(id), item=spec.item;
      for(const key of ['bonus','heals','damage','minDamage','fuse','evadeTurns','stunTurns'])
        if(Object.hasOwn(item,key) && !safe(item[key])) invalid();
      if(spec.effect==='evade' && (item.evadeRate!==BULLET_TIME_EVADE_RATE || !item.evadeTurns)) invalid();
      return spec;
    };
    const enemies = () => {
      const list=array(combat.enemies);
      if(!Object.isFrozen(combat.enemies) || (combat.mode==='single' ? list.length!==1 :
          combat.mode!=='formation' || ![2,3].includes(list.length))) invalid();
      const round=formationRounds.getView();
      if(combat.mode==='formation' ? !round || round.completedRounds || round.awaitingPlayback ||
          round.outcome!=='ongoing' || formationRounds.coordination()!==null : round!==null) invalid();
      return list.map((enemy,slot)=>{
        const keys=[...FORMATION_STATE_DATA_FIELDS,'instanceId','slot','observeCount','escapeUnlocked'];
        if(Object.hasOwn(enemy,'isBoss'))keys.push('isBoss');
        const registeredTemplate=ENEMY_TEMPLATE_REGISTRY[enemy.id],source=combatCanonicalEnemySources.get(enemy)||registeredTemplate;
        const mechanicFields=Object.keys(ENEMY_TEMPLATE_FIELD_CAPABILITIES).filter(key=>
          Object.hasOwn(source||{},key)&&ENEMY_CAPABILITY_DEFINITIONS[ENEMY_TEMPLATE_FIELD_CAPABILITIES[key]].canonical);
        keys.push(...mechanicFields);
        const d=dataRecord(enemy,keys), p=Object.getOwnPropertyDescriptors(enemy);
        if(!canonicalEnemyIsCompatible(registeredTemplate) || !formationBasicStatsValid(d) || d.slot!==slot ||
            typeof d.name!=='string' || !/^combat_enemy_[1-9]\d*$/.test(d.instanceId) ||
            !['xp','goldMin','goldMax','observeCount'].every(k=>safe(d[k])) || d.escapeUnlocked!==false ||
            p.hp.writable!==true || p.observeCount.writable!==true || p.instanceId.writable!==false ||
            p.instanceId.configurable!==false || p.slot.writable!==false || p.slot.configurable!==false ||
            (Object.hasOwn(d,'isBoss') && typeof d.isBoss!=='boolean') || !combatEnemyBossAtCreation.has(enemy)) invalid();
        // Mechanic fields must match the exact capability-validated template.
        const template=source;
        const templateKeys=[...FORMATION_STATE_DATA_FIELDS];
        if(template && Object.hasOwn(template,'isBoss'))templateKeys.push('isBoss');
        templateKeys.push(...mechanicFields);
        const t=dataRecord(template,templateKeys);
        if(!formationBasicStatsValid(t)||mechanicFields.some(key=>d[key]!==t[key]))invalid();
        const origin=canonicalEnemyRecords.origin(source);
        return {...d,isBoss:combatEnemyBossAtCreation.get(enemy),...(origin?{origin}:{})};
      });
    };
    const neutral = (allowSession=false,persistent=false,handoff=null) => {
      validateInactiveCombatPreparation(handoff||commandBattle?.handoff);
      if((sessionState&&(!allowSession||sessionState.commandSet!=='standard')) || galleryReceiverEncounter.isLocked() || formationCombatLab.isOpen() ||
          (partyCombatLab.isActive()&&!(allowSession&&sessionState?.commandSet==='standard')) ||
          debugMenu.open)invalid();
      const fields=Object.getOwnPropertyDescriptors(combat);
      if(!partyPreparationBookkeepingIsNeutral(fields,persistent,handoff) ||
          array(fields.messageQueue?.value).length || Reflect.ownKeys(fields).some(k=>
            ![...Object.keys(FORMATION_NEUTRAL_COMBAT_STATE),'mode','active','enemy','enemies','observeCount',
              'escapeUnlocked','messageQueue','cursor','itemCursor','cooldown'].includes(k)))invalid();
    };
    const equipment = (s,slot) => Object.fromEntries(slots.map(k=>[k,s.loadouts[slot][k]===null?null:itemSpec(s.loadouts[slot][k]).item]));
    const effective = (member,gear,statusList=member.statuses,prospective=0) => {
      const boost=commandBattle?.effects[member.definition.slot]?.tonic||{atk:0,def:0,spd:0};
      const base={...member.definition,atk:member.definition.atk+boost.atk+prospective,def:member.definition.def+boost.def+prospective,spd:member.definition.spd+boost.spd+prospective};
      const atk=effectiveAtk({...base,...gear});
      const rawDef=base.def+(gear.armor?.bonus||0)+(gear.shield?.bonus||0);
      const rawSpd=base.spd+(gear.accessory?.bonus||0);
      const corrosion=commandBattle?.effects[base.slot]?.corrosion||0;
      if(![atk,rawDef,rawSpd].every(safe))invalid();
      return {atk,def:Math.max(0,rawDef-(statusList.includes('muddied')?1:0)-corrosion),
        spd:fenCombat.speed((commandBattle?.enemies||[]).map(e=>({...e,unusual:commandBattle.unusual.get(e.instanceId)})),member.instanceId,
          statusList.includes('slither') ? commandBattle.effects[base.slot].slither.speed : Math.max(1,rawSpd-(statusList.includes('muddied')?2:0))),
        defenseCapBypass:gear.armor?.defenseCapBypass===true,evadeAll:gear.accessory?.evadeAll===true};
    };
    const snapshot = () => {
      const s=commandBattle;
      return copyFormationData({party:members.map(m=>({...view(m),side:'ally',effective:effective(m,equipment(s,m.definition.slot))})),
        enemies:enemies().map(e=>({...e,side:'enemy',...(Object.hasOwn(e,'defendChance')?{braced:s.braced.has(e.instanceId)}:{}),
          ...(s.unusual.has(e.instanceId)?{unusual:s.unusual.get(e.instanceId)}:{}),
          ...(s.accuracyEffects.has(e.instanceId)?{accuracyEffect:s.accuracyEffects.get(e.instanceId)}:{})})),inventory:s.inventory,...(s.gold!==null?{gold:s.gold}:{}),
        equipment:s.loadouts.map((gear,slot)=>({actorId:members[slot].instanceId,...gear})),
        effects:s.effects.map((effect,slot)=>({actorId:members[slot].instanceId,...effect})),
        escapePolicy:s.escape,bossLocked:s.bossLocked,...(s.resonance?{resonance:s.resonance}:{} )});
    };
    const inspect = (allowTerminal=false,allowSession=false) => {
      const s=commandBattle;
      if(!s || s.roster!==members || s.enemies!==combat.enemies ||
          (roundState && (roundState.enemies!==s.enemies || (allowTerminal?!['ready','complete'].includes(roundState.phase):
            roundState.phase!=='ready'||roundState.outcome!=='ongoing'||roundState.completed>=Number.MAX_SAFE_INTEGER))))invalid();
      neutral(allowSession);const enemyData=enemies();
      if(!allowTerminal&&(!members.some(m=>m.hp>0)||!enemyData.some(e=>e.hp>0)))invalid();
      for(const m of members){
        if(!formationBasicStatsValid(view(m)))invalid();
        supportedStatuses(m.statuses);validateSlither(m,s.effects[m.definition.slot]);
      }
      if(s.resonance)for(const [slot,cap]of s.resonance.entries()){
        dataRecord(cap,['actorId','characterId','rareBorn','affinity','strain','appliedRound',...(Object.hasOwn(cap,'source')?['source']:[]),...(Object.hasOwn(cap,'level')?['level']:[])]);
        if(cap.actorId!==members[slot].instanceId||!safe(cap.strain)||!safe(cap.appliedRound)||
            cap.appliedRound>(roundState?.completed||0)||(!cap.strain)!==(!cap.appliedRound)||
            !cap.rareBorn&&cap.strain)invalid();
      }
      // Reject external enemy replacement/stat/HP/observation edits between rounds.
      if(JSON.stringify(enemyData)!==s.enemySeal)invalid();
      return {s,enemyData};
    };
    const prepare = (request,allowSession=false,preview=false,partial=false) => {
      const {s,enemyData}=inspect(false,allowSession),command=dataRecord(request,['type','allyActions','enemyActions']);
      if(command.type!=='party-round')invalid();
      const supplied=array(command.allyActions).map(a=>{
        const type=Object.getOwnPropertyDescriptor(a||{},'type')?.value;
        const spec=type==='item'?itemSpec(Object.getOwnPropertyDescriptor(a,'itemId')?.value):null;
        const keys=type==='resonance'?['type','actorId','techniqueId',resonanceTechnique(Object.getOwnPropertyDescriptor(a,'techniqueId')?.value).target==='all_living_enemies'?'targetIds':'targetId','participantIds']:type==='run'?['type','actorId']:type==='item'?['type','actorId','itemId',...(spec.effect==='damage_all'?[]:['targetId'])]:
          ['attack','observe'].includes(type)?['type','actorId','targetId']:null;
        if(!keys||['component','field'].includes(spec?.effect))invalid();return dataRecord(a,keys);
      });
      const living=members.filter(m=>m.hp>0);
      if(!supplied.length || new Set(supplied.map(a=>a.actorId)).size!==supplied.length ||
          supplied.some(a=>typeof a.actorId!=='string'||!living.some(m=>m.instanceId===a.actorId)))invalid();
      const partyData=members.map(view),covered=new Set();
      for(const a of supplied){
        let ids=[a.actorId];
        if(a.type==='resonance'){
          const tech=resonanceTechnique(a.techniqueId),participants=resonanceParticipants(tech,partyData,s.resonance);
          ids=array(a.participantIds);
          if(ids.some(id=>typeof id!=='string')||!s.resonance||participants.some(m=>!m||!partyActorCanAct(m,partyData))||
              JSON.stringify(ids)!==JSON.stringify(participants.map(m=>m.instanceId))||
              !ids.includes(a.actorId)||
              ids.some(id=>s.resonance.find(c=>c.actorId===id).strain>0))invalid();
          const side=resonanceTargetSide(tech),target=(side==='ally'?partyData:enemyData).find(m=>m.instanceId===a.targetId);
          if(tech.target==='all_living_enemies'){
            a.targetIds=array(a.targetIds);
            const targets=enemyData.filter(e=>e.hp>0&&!s.unusual.get(e.instanceId)?.departed);
            if(a.targetIds.some(id=>typeof id!=='string')||!targets.length||JSON.stringify(a.targetIds)!==JSON.stringify(targets.map(e=>e.instanceId)))invalid();
            for(const enemy of targets)resonanceDamageAmount(tech.power,enemy.def);
          }else{
            if(!resonanceTargetEligible(tech,target,side)||side==='enemy'&&s.unusual.get(target.instanceId)?.departed)invalid();
            if(tech.effect==='damage')resonanceDamageAmount(tech.power,target.def);
          }
          a.participantIds=ids;
        }
        if(covered.has(a.actorId))invalid();covered.add(a.actorId);
      }
      if(!partial&&(covered.size!==living.length||living.some(m=>!covered.has(m.instanceId))))invalid();
      validateResonanceConsents(supplied,partial);
      const allyActions=living.map(m=>supplied.find(a=>a.actorId===m.instanceId)).filter(Boolean);
      const actionFor=id=>allyActions.find(a=>a.actorId===id);
      const reserved=new Map(),observed=new Map();
      for(const a of allyActions) {
        const actor=exactMember(a.actorId);
        const cost=resonanceActionCost(a,s.resonance);
        if(cost)reserved.set(cost.itemId,(reserved.get(cost.itemId)||0)+cost.quantity);
        if(a.type==='run'||a.type==='resonance')continue;
        const target=members.find(m=>m.instanceId===a.targetId)||enemyData.find(e=>e.instanceId===a.targetId);
        const spec=a.type==='item'?itemSpec(a.itemId):null;
        if(!spec || spec.effect!=='damage_all') {
          if(typeof a.targetId!=='string'||!target||target.hp===0||s.unusual.get(target.instanceId)?.departed)invalid();
          const allyTarget=members.includes(target);
          if(spec ? ['heal','cure','evade','growth','equip','nothing'].includes(spec.effect)!==allyTarget : allyTarget)invalid();
          if(spec && ['equip','nothing'].includes(spec.effect) && target!==actor)invalid();
        }
        if(a.type==='observe') {
          const count=(observed.get(a.targetId)||0)+1;observed.set(a.targetId,count);
          if(!safe(target.observeCount+count))invalid();
          const lines=copyFormationData(getObservationText(target,target.observeCount+count-1));
          if(!Array.isArray(lines)||lines.some(line=>typeof line!=='string'))invalid();
        }

      }
      for(const [id,count]of reserved)if(s.inventory.filter(item=>item===id).length<count)invalid();
      const suppliedEnemies=array(command.enemyActions).map(a=>dataRecord(a,['actorId','targetId',...(Object.hasOwn(a||{},'brace')?['brace']:[]),...(Object.hasOwn(a||{},'ruins')?['ruins']:[])]));
      const livingEnemies=enemyData.filter(e=>e.hp>0&&!s.unusual.get(e.instanceId)?.departed);
      if(suppliedEnemies.length!==livingEnemies.length || new Set(suppliedEnemies.map(a=>a.actorId)).size!==suppliedEnemies.length ||
          suppliedEnemies.some(a=>typeof a.actorId!=='string'||!livingEnemies.some(e=>e.instanceId===a.actorId)))invalid();
      const enemyActions=livingEnemies.map(e=>suppliedEnemies.find(a=>a.actorId===e.instanceId));
      for(const a of enemyActions){
        const e=livingEnemies.find(e=>e.instanceId===a.actorId),ruins=s.mechanics.get(e.instanceId)?.ruins_action;
        if(Object.hasOwn(a,'ruins')!==(!preview&&!!ruins))invalid();
        if(a.ruins){
          const r=dataRecord(a.ruins,['chance','roll','selected']);
          if(r.chance!==ruins.chance||!Number.isFinite(r.roll)||r.roll<0||r.roll>=1||r.selected!==(r.roll<r.chance))invalid();
          a.ruins=r;
        }
        const eligible=!a.ruins?.selected&&e.defendChance>0&&allyActions.some(c=>c.type==='attack'&&c.targetId===a.actorId);
        if(Object.hasOwn(a,'brace')!==(!preview&&eligible))invalid();
        if(a.brace){
          const b=dataRecord(a.brace,['chance','roll','selected']);
          if(b.chance!==e.defendChance||!Number.isFinite(b.roll)||b.roll<0||b.roll>=1||b.selected!==(b.roll<b.chance))invalid();
          a.brace=b;
        }
        if(a.brace?.selected?a.targetId!==null:typeof a.targetId!=='string'||!living.some(m=>m.instanceId===a.targetId))invalid();
      }
      const speedParty=partyData.map((m,slot)=>({...m,effective:effective(members[slot],equipment(s,slot))}));
      const planActors=[...allyActions.filter(a=>resonancePlansActor(a,s.resonance)).map(a=>({actorId:a.actorId,targetId:a.targetId??null,side:'ally',
        slot:exactMember(a.actorId).definition.slot,spd:resonancePlanSpeed(a,speedParty),commandType:a.type})),
        ...enemyActions.map(a=>{const e=enemyData.find(e=>e.instanceId===a.actorId);return {actorId:a.actorId,targetId:a.targetId,side:'enemy',slot:e.slot,spd:e.spd,commandType:a.brace?.selected?'brace':'attack'};})];
      if(enemyData.some(e=>e.fenTactic))planActors.splice(0,planActors.length,...fenCombat.plan(planActors,snapshot()));
      partyInitiativeWeights(planActors);
      // A sample may increase a Slither actor's weight to 20. Validate that
      // whole prospective sum now, before any status/initiative draw or write.
      partyInitiativeWeights(planActors.map(a=>({...a,spd:a.side==='ally' &&
        exactMember(a.actorId).statuses.includes('slither') && ['attack','observe'].includes(a.commandType)?20:a.spd})));
      const prospectiveGrowth=id=>allyActions.filter(a=>a.type==='item'&&a.targetId===id&&itemSpec(a.itemId).effect==='growth').length*5;
      partyInitiativeWeights(planActors.map(a=>({...a,spd:a.spd+(a.side==='ally'?prospectiveGrowth(a.actorId):0)})));
      // Cover all possible equipment and mud/cure states before initiative.
      // Effects may change mitigation within this round; no unsafe endpoint is
      // hidden by a minimum-damage clamp or a likely initiative order.
      for(const member of living) {
        const gears=[equipment(s,member.definition.slot)],action=allyActions.find(a=>a.actorId===member.instanceId);
        if(action?.type==='item') {const spec=itemSpec(action.itemId);if(spec.effect==='equip')gears.push({...gears[0],[slotForType(spec.item.type)]:spec.item});}
        for(const gear of gears)for(const statusList of [member.statuses,[],['muddied']]) {
          const p=effective(member,gear,statusList,prospectiveGrowth(member.instanceId));
          for(const enemy of livingEnemies) {
            if(!safe(Math.max(1,p.spd)+Math.max(1,enemy.spd)) || !safe(enemy.def+(enemy.meleeArmor||0)) || !attackNumbersAreSafe(p.atk,enemy.def+(enemy.meleeArmor||0)) ||
                !attackNumbersAreSafe(enemy.atk,playerIncomingMitigation(enemy.atk,p.def,p.defenseCapBypass)))invalid();
          }
        }
      }
      for(const id of reserved.keys()) {
        const spec=itemSpec(id);
        if(['damage','damage_all','bomb'].includes(spec.effect) && livingEnemies.some(e=>!safe(offensiveItemDamage(spec.item,e))))invalid();
      }
      for(const effect of s.effects)if(effect.bomb && enemyData.some(e=>e.instanceId===effect.bomb.targetId&&!safe(offensiveItemDamage(effect.bomb,e))))invalid();
      const before=snapshot();
      return {s,enemyData,allyActions,enemyActions,planActors,before,actionFor};
    };
    const seed = (request,persistent=false,handoff=null) => {
        if(members||commandBattle||roundState||sessionState)invalid();
        const data=dataRecord(request,['members','inventory','escape',...(Object.hasOwn(request||{},'gold')?['gold']:[]),...(Object.hasOwn(request||{},'resonance')?['resonance']:[]),...(Object.hasOwn(request||{},'slither')?['slither']:[]),...(Object.hasOwn(request||{},'equipment')?['equipment']:[])]);
        if(!['blocked','fastest_living','ignore_boss','observe_gated'].includes(data.escape)||Object.hasOwn(data,'gold')&&!safe(data.gold))invalid();
        neutral(false,persistent,handoff);
        const candidates=prepareMembers(data.members,1,3,persistent,handoff);
        if(!candidates.some(m=>m.hp>0))invalid();
        candidates.forEach(m=>supportedStatuses(m.statuses));
        const inventory=array(data.inventory);
        inventory.forEach(id=>itemSpec(id));
        const loadouts=Object.hasOwn(data,'equipment') ? array(data.equipment).map(v=>dataRecord(v,slots)) :
          candidates.map(()=>({weapon:null,armor:null,shield:null,accessory:null}));
        if(loadouts.length!==candidates.length)invalid();
        for(const gear of loadouts)for(const slot of slots)if(gear[slot]!==null) {
          const spec=itemSpec(gear[slot]);if(spec.effect!=='equip'||spec.item.type!==slot)invalid();
        }
        const effects=candidates.map(()=>({evadeTurns:0,evadeAppliedRound:0,bomb:null}));
        // This seed represents an already-applied status (including its
        // existing sample), not a new application or a hidden initialization
        // roll. Ordinary callers retain the original closed request schema.
        const seeds=Object.hasOwn(data,'slither')?array(data.slither).map(v=>dataRecord(v,['slot','speed'])):[];
        const affected=candidates.filter(m=>m.statuses.includes('slither'));
        if(seeds.length!==affected.length || seeds.some((v,i)=>v.slot!==affected[i].slot||!slitherSpeedValid(v.speed)) ||
            (Object.hasOwn(data,'slither')&&!affected.length))invalid();
        for(const seed of seeds)effects[seed.slot].slither={speed:seed.speed,round:0,roll:null,source:'prepared'};
        let resonance=null;
        if(Object.hasOwn(data,'resonance')){
          const bindings=array(data.resonance).map(v=>dataRecord(v,['slot','characterId',...(Object.hasOwn(v||{},'source')?['source']:[]),...(Object.hasOwn(v||{},'level')?['level']:[])]));
          if(bindings.length!==candidates.length||new Set(bindings.map(v=>v.characterId)).size!==bindings.length)invalid();
          resonance=bindings.map((binding,slot)=>resonanceCapabilityBinding(candidates[slot],binding,slot,storyCombatPreparationPermits.has(handoff)));
        }
        return {data,candidates,inventory,loadouts,effects,resonance,handoff};
    };
    const install = (prepared,enemyData,scripted=false) => {
        const {data,candidates,inventory,loadouts,effects,resonance}=prepared;
        const bossLocked=combat.enemies.some(e=>combatEnemyBossAtCreation.get(e));
        const escape=combat.mode==='formation'&&formationRounds.getView().escapePolicy==='blocked'?'blocked':data.escape;
        // Only the authenticated bounty forecasts a strike. Generic entry stays RNG-free.
        const bear=scripted && enemyData.length===1 && enemyData[0].id==='enemy_meat_paw';
        const bearRoll=bear?Math.random():null;
        if(bear&&(!Number.isFinite(bearRoll)||bearRoll<0||bearRoll>=1))invalid();
        const view=installMembers(candidates);
        commandBattle={bearRoll,handoff:prepared.handoff,roster:members,enemies:combat.enemies,inventory,loadouts,effects,bossLocked,escape,enemySeal:JSON.stringify(enemyData),braced:new Set(),accuracyEffects:new Map(),
          mechanics:new Map(enemyData.map(e=>[e.instanceId,canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[e.id])])),
          unusual:new Map(enemyData.map(e=>[e.instanceId,canonicalUnusualEnemySeed(ENEMY_TEMPLATE_REGISTRY[e.id])]).filter(([,state])=>state!==null)),
          gold:enemyData.some(e=>e.stealAndFlee)?(data.gold||0):null,
          statusApplications:candidates.map(()=>Object.create(null)),
          resonance:resonance?resonance.map((v,i)=>({actorId:members[i].instanceId,...v})):null};
        return view;
    };
    return Object.freeze({
      seed, install,
      enemyData:enemies,
      initialize(request) {
        const prepared=seed(request),enemyData=enemies();
        return install(prepared,enemyData);
      },
      getView() { return commandBattle ? snapshot() : null; },
      // Private controller-only read gates; never exported as gameplay APIs.
      inspectSession(allowTerminal=false) { inspect(allowTerminal,true); return snapshot(); },
      prepareSession(request,partial=false) { return prepare(request,true,true,partial); },
      itemInfo(id) { return itemSpec(id); },
      resolve(request,allowSession=false) {
        const {s,enemyData,allyActions,enemyActions,planActors,before,actionFor}=prepare(request,allowSession);
        const roster=members,enemyMembers=combat.enemies,events=[],tape=[];
        const exact=()=>{if(members!==roster||combat.enemies!==enemyMembers||combat.active!==false)throw Error('Party command membership changed during execution');};
        const roll=()=>{const n=Math.random();exact();if(!Number.isFinite(n)||n<0||n>=1)throw Error('Invalid party command RNG');return n;};
        const live=id=>roster.find(m=>m.instanceId===id)||enemyMembers.find(e=>e.instanceId===id);
        const ally=m=>roster.includes(m);
        const activeStatuses=m=>m.statuses.filter(id=>s.statusApplications[m.definition.slot][id]!==round);
        const values=m=>ally(m)?effective(m,equipment(s,m.definition.slot),activeStatuses(m)):m;
        const available=m=>m.hp>0&&!s.unusual.get(m.instanceId)?.departed;
        const terminal=()=>partyTerminalOutcome(roster,enemyMembers,m=>m.hp,available);
        const recoverGold=()=>{for(const enemy of enemyMembers){const state=s.unusual.get(enemy.instanceId);
          if(enemy.hp===0&&state?.stolenGold>0){const before=state.stolenGold,goldBefore=s.gold;s.gold+=before;state.stolenGold=0;
            events.push({type:'gold_recovered',actorId:enemy.instanceId,amount:before,goldBefore,goldAfter:s.gold});}}};
        roundState={completed:roundState?.completed||0,enemies:enemyMembers,phase:'resolving',outcome:'ongoing',failure:null};
        const round=roundState.completed+1,hasFen=enemyData.some(e=>e.fenTactic),fenPairs=hasFen?fenCombat.pairs(before):[];
        const fenStep=(phase,actorId=null,context={})=>{
          if(!hasFen)return false;
          const result=fenCombat.step(snapshot(),phase,actorId,round,context);if(!result)return false;
          for(const m of result.state.party){const liveMember=live(m.instanceId),old=[...liveMember.statuses];
            liveMember.hp=m.hp;liveMember.statuses=[...m.statuses];
            for(const status of m.statuses)if(!old.includes(status))s.statusApplications[m.slot][status]=round;
          }
          for(const e of result.state.enemies){live(e.instanceId).hp=e.hp;if(e.unusual)s.unusual.set(e.instanceId,fenCombat.clone(e.unusual));}
          events.push(result.event);return phase==='action'?result.handled:true;
        };
        try {
          // Legacy Brace is an exchange-wide decision, not an initiative-timed
          // buff. Only committed melee targets roll; items/Observe/Run do not.
          for(const action of enemyActions)if(action.ruins)events.push({type:'ruins_action_check',actorId:action.actorId,...action.ruins});
          for(const action of enemyActions)if(action.brace){
            if(action.brace.selected)s.braced.add(action.actorId);
            events.push({type:'brace_check',actorId:action.actorId,...action.brace,before:false,after:action.brace.selected});
          }
          // Singleton/Formation timing: Attack and Observe resample; Item,
          // Run and Item retain the sample from application/a prior
          // turn. Slot order is deterministic; no enemy supports Slither.
          for(const planned of planActors.filter(a=>a.side==='ally')) {
            const actor=live(planned.actorId);
            if(!actor.statuses.includes('slither') || !['attack','observe'].includes(planned.commandType))continue;
            const effect=s.effects[planned.slot],speedBefore=effect.slither.speed,draw=roll(),speedAfter=Math.floor(draw*20)+1;
            effect.slither={speed:speedAfter,round,roll:draw,source:planned.commandType};
            planned.spd=fenCombat.speed(snapshot().enemies,actor.instanceId,speedAfter);
            events.push({type:'slither_sample',actorId:actor.instanceId,side:'ally',slot:planned.slot,status:'slither',
              round,commandType:planned.commandType,roll:draw,speedBefore,speedAfter});
          }
          let plan=planPartyAttackOrder(planActors,tape);
          while(!plan.complete){tape.push(roll());plan=planPartyAttackOrder(planActors,tape);}
          let outcome='ongoing';
          for(const planned of plan.order) {
            exact();const actor=live(planned.actorId),target=planned.targetId===null?null:live(planned.targetId);
            if(!actor||(planned.targetId!==null&&!target))throw Error('Party command lost exact identity');
            const action=planned.side==='ally'?actionFor(planned.actorId):{type:planned.commandType};
            const tech=action.type==='resonance'?resonanceTechnique(action.techniqueId):null;
            const fenBefore=hasFen?snapshot():null,fenPair=fenPairs.find(p=>p.actorId===actor.instanceId);
            if(!ally(actor)&&actor.fenTactic&&(fenPair||partyActorCanAct(actor,roster.map(view)))){
              if(fenStep('action',actor.instanceId,{targetId:planned.targetId,pair:fenPair})){
                fenStep('after',actor.instanceId,{previous:fenBefore});recoverGold();outcome=terminal();if(outcome!=='ongoing')break;continue;
              }
            }
            const partyNow=roster.map(view);
            if(tech?.kind==='combined'){
              const unavailable=action.participantIds.map(id=>partyNow.find(m=>m.instanceId===id)).find(m=>!partyActorCanAct(m,partyNow));
              if(unavailable||target?.hp===0){
                events.push({type:'resonance_cancel',...planned,techniqueId:tech.id,participantIds:action.participantIds,
                  reason:unavailable?(unavailable.hp===0?'participant_dead':'participant_disabled'):'target_dead',
                  unavailableId:unavailable?.instanceId||target.instanceId});continue;
              }
            }
            if(!partyActorCanAct(ally(actor)?view(actor):actor,partyNow)){
              events.push({type:'skip',...planned,reason:actor.hp===0?'actor_dead':'actor_disabled'});continue;
            }
            if(target?.hp===0){events.push({type:'cancel',...planned,reason:'target_dead'});continue;}
            if(tech?.target==='living_enemy'&&!available(target)){events.push({type:'cancel',...planned,reason:'target_departed'});continue;}
            if(!ally(actor)&&s.unusual.get(actor.instanceId)?.suppressedRound===round){
              events.push({type:'skip',...planned,reason:'trollbane'});continue;}
            if(!ally(actor)&&enemyActions.find(a=>a.actorId===actor.instanceId)?.ruins?.selected){
              const role=s.mechanics.get(actor.instanceId).ruins_action.role,t=values(target),hpBefore=target.hp,
                damageRoll=role==='throw_bone'?roll():null,evasionRoll=role==='throw_bone'?roll():null,
                chance=role==='throw_bone'?resonanceAccuracyEvasion(t.evadeAll?1:Math.max(evadeChance(actor.spd,t.spd,false),
                  s.effects[target.definition.slot].evadeTurns>0?BULLET_TIME_EVADE_RATE:0),s.accuracyEffects.get(actor.instanceId)):0,
                attemptedDamage=role==='throw_bone'?10+Math.floor(damageRoll*11):0,evaded=role==='throw_bone'&&evasionRoll<chance;
              target.hp=Math.max(0,hpBefore-(evaded?0:attemptedDamage));
              events.push({type:'ruins_action',...planned,role,damageRoll,evasionRoll,chance,attemptedDamage,evaded,
                hpBefore,hpAfter:target.hp,appliedDamage:hpBefore-target.hp});
              fenStep('after',actor.instanceId,{previous:fenBefore});recoverGold();outcome=terminal();if(outcome!=='ongoing')break;continue;
            }
            if(!ally(actor)&&s.mechanics.get(actor.instanceId)?.vital_strikes){
              const strikeRoll=s.bearRoll??roll(),evasionRoll=roll(),t=values(target),
                chance=resonanceAccuracyEvasion(t.evadeAll?1:Math.max(evadeChance(actor.spd,t.spd,false),
                  s.effects[target.definition.slot].evadeTurns>0?BULLET_TIME_EVADE_RATE:0),s.accuracyEffects.get(actor.instanceId)),
                move=Math.floor(strikeRoll*3),attackName=['Paw','Claw','Pounce'][move],hpBefore=target.hp,
                attemptedDamage=move===2?hpBefore:Math.max(move===0?50:100,Math.floor(target.definition.maxHp/(move===0?3:2))),
                evaded=evasionRoll<chance;
              target.hp=Math.max(0,hpBefore-(evaded?0:attemptedDamage));
              events.push({type:'vital_strike',...planned,attackName,strikeRoll,evasionRoll,chance,attemptedDamage,
                evaded,hpBefore,hpAfter:target.hp,appliedDamage:hpBefore-target.hp});
              fenStep('after',actor.instanceId,{previous:fenBefore});recoverGold();outcome=terminal();if(outcome!=='ongoing')break;continue;
            }
            if(tech){
              const cost=tech.reagentCost,consumption=cost?{reagent:{...cost,inventoryBefore:s.inventory.slice()}}:{};
              if(cost){for(let n=0;n<cost.quantity;n++){
                const at=s.inventory.indexOf(cost.itemId);if(at<0)invalid();s.inventory.splice(at,1);
              }consumption.reagent.inventoryAfter=s.inventory.slice();}
              const hpBefore=target?.hp;
              if(tech.effect==='accuracy_down'){
                const before=s.accuracyEffects.get(target.instanceId)||null,
                  after={techniqueId:tech.id,appliedRound:round,expiresRound:resonanceAccuracyExpiry(tech,round,plan.order,actor.instanceId,target.instanceId)};
                s.accuracyEffects.set(target.instanceId,after);
                events.push({type:'resonance_accuracy',...planned,...consumption,techniqueId:tech.id,techniqueName:tech.name,participantIds:action.participantIds,before,after});
              }else if(tech.target==='all_living_enemies'){
                const hits=action.targetIds.map(live).filter(available).map(enemy=>{
                  const attemptedDamage=resonanceDamageAmount(tech.power,enemy.def),hpBefore=enemy.hp,hpAfter=Math.max(0,hpBefore-attemptedDamage);
                  return {targetId:enemy.instanceId,defense:enemy.def,attemptedDamage,appliedDamage:hpBefore-hpAfter,hpBefore,hpAfter};
                });
                for(const hit of hits)live(hit.targetId).hp=hit.hpAfter;
                events.push({type:'resonance_damage_all',...planned,...consumption,techniqueId:tech.id,techniqueName:tech.name,
                  participantIds:action.participantIds,elements:tech.elements,power:tech.power,targetIds:action.targetIds,hits});
              }else if(tech.effect==='damage'){
                const attemptedDamage=resonanceDamageAmount(tech.power,target.def);
                target.hp=Math.max(0,hpBefore-attemptedDamage);
                events.push({type:'resonance_damage',...planned,...consumption,techniqueId:tech.id,techniqueName:tech.name,
                  participantIds:action.participantIds,elements:tech.elements,power:tech.power,defense:target.def,
                  attemptedDamage,appliedDamage:hpBefore-target.hp,hpBefore,hpAfter:target.hp});
              }else{
                const attemptedHealing=Math.max(1,Math.floor(target.definition.maxHp/5));
                target.hp+=Math.min(attemptedHealing,target.definition.maxHp-target.hp);
                events.push({type:'resonance',...planned,...consumption,techniqueId:tech.id,techniqueName:tech.name,participantIds:action.participantIds,
                  attemptedHealing,appliedHealing:target.hp-hpBefore,hpBefore,hpAfter:target.hp});
              }
              for(const [i,id]of action.participantIds.entries()){
                const cap=s.resonance.find(c=>c.actorId===id),before=cap.strain,appliedRoundBefore=cap.appliedRound;
                cap.strain=tech.participants[i].strain;cap.appliedRound=round;
                events.push({type:'strain',actorId:id,before,after:cap.strain,appliedRoundBefore,appliedRoundAfter:round,reason:'application'});
              }
            } else if(action.type==='brace') {
              events.push({type:'brace',...planned,active:s.braced.has(actor.instanceId)});
            } else if(action.type==='attack') {
              const a=values(actor),t=values(target),hpBefore=target.hp;
              const armor=!ally(target)?(s.mechanics.get(target.instanceId)?.melee_armor?.defense||0):0;
              const defense=ally(target)?playerIncomingMitigation(a.atk,t.def,t.defenseCapBypass):t.def+armor;
              // Explicitly approved party-only rule: Curse first. A fumble
              // deals one damage without unused variance/crit/evasion rolls.
              // Legacy singleton/Formation ordering remains unchanged.
              let fumbled=false;
              const braced=s.braced.has(target.instanceId);
              if(!braced&&ally(actor)&&activeStatuses(actor).includes('cursed')) {
                const draw=roll();fumbled=draw<0.25;
                events.push({type:'curse_check',actorId:actor.instanceId,targetId:target.instanceId,side:'ally',
                  slot:planned.slot,status:'cursed',round,chance:0.25,roll:draw,fumbled});
              }
              let critical=false,attemptedDamage=1,evaded=false,brace=null;const armorRolls=[];let accuracy=null;
              const attackSpd=a.spd-(ally(actor)&&activeStatuses(actor).includes('dazzled')?DAZZLE_ACC_PENALTY:0);
              const accuracyEffect=s.accuracyEffects.get(actor.instanceId),
                chance=resonanceAccuracyEvasion(ally(target)&&t.evadeAll?1:Math.max(evadeChance(attackSpd,t.spd,false),
                ally(target)&&s.effects[target.definition.slot].evadeTurns>0?BULLET_TIME_EVADE_RATE:0),accuracyEffect);
              if(!fumbled) {
                const varianceRoll=roll(),criticalRoll=roll();if(armor)armorRolls.push(varianceRoll,criticalRoll);
                const variance=ATTACK_VARIANCE_MIN+varianceRoll*ATTACK_VARIANCE_SPAN;
                critical=criticalRoll<CRIT_CHANCE;
                attemptedDamage=attackDamageNumbers(a.atk,defense,variance,critical).dmg;
                if(braced){
                  brace={before:true,after:true,unmodifiedDamage:attemptedDamage,rolledCritical:critical};
                  attemptedDamage=Math.max(1,Math.floor(attemptedDamage/2));critical=false;
                }else {const evasionRoll=roll();if(armor)armorRolls.push(evasionRoll);evaded=evasionRoll<chance;if(accuracyEffect)accuracy={roll:evasionRoll,chance};}
              }
              if(target.hp!==hpBefore)throw Error('Party target HP changed during RNG');
              target.hp=Math.max(0,hpBefore-(evaded?0:attemptedDamage));
              events.push({type:'attack',...planned,attemptedDamage,appliedDamage:hpBefore-target.hp,critical,evaded,hpBefore,hpAfter:target.hp,...(accuracy?{accuracy}:{}),...(brace?{brace}:{}),...(armor?{armor:{defense,bonus:armor,rolls:armorRolls,fumbled}}:{})});
              if(!ally(actor)&&!evaded&&hpBefore-target.hp>0&&target.hp>0){
                const mechanics=s.mechanics.get(actor.instanceId)||{},gear=equipment(s,target.definition.slot);
                for(const capability of ['slither_on_hit','poison_spell','poison_on_hit','curse_on_hit','void_shard_burst','dazzle_on_hit','acid_corrosion']){
                  const mechanic=mechanics[capability];if(!mechanic||target.hp===0)continue;
                  const status={slither_on_hit:'slither',poison_spell:'poison',poison_on_hit:'poison',curse_on_hit:'cursed',dazzle_on_hit:'dazzled'}[capability];
                  const effect=s.effects[target.definition.slot];
                  if(status&&target.statuses.includes(status)||capability==='acid_corrosion'&&(effect.corrosion||0)>=mechanic.cap)continue;
                  const decision=roll(),triggered=decision<mechanic.chance;
                  events.push({type:'enemy_effect_check',actorId:actor.instanceId,targetId:target.instanceId,capability,
                    chance:mechanic.chance,roll:decision,triggered});
                  if(!triggered)continue;
                  if(capability==='void_shard_burst'){
                    const warded=s.inventory.includes(mechanic.wardItem),damageRoll=warded?null:roll(),
                      attemptedDamage=warded?0:mechanic.minDamage+Math.floor(damageRoll*(mechanic.maxDamage-mechanic.minDamage+1)),
                      beforeHp=target.hp;
                    target.hp=Math.max(0,target.hp-attemptedDamage);
                    events.push({type:'enemy_shard_burst',actorId:actor.instanceId,targetId:target.instanceId,capability,
                      wardItem:mechanic.wardItem,warded,damageRoll,attemptedDamage,appliedDamage:beforeHp-target.hp,hpBefore:beforeHp,hpAfter:target.hp});
                    continue;
                  }
                  if(capability==='acid_corrosion'){
                    const before=effect.corrosion||0,after=Math.min(mechanic.cap,before+1);effect.corrosion=after;
                    events.push({type:'enemy_corrosion',actorId:actor.instanceId,targetId:target.instanceId,capability,before,after,cap:mechanic.cap});
                    continue;
                  }
                  const blocked=['poison_spell','poison_on_hit'].includes(capability)?gear.accessory?.preventsPoison===true:
                    capability==='curse_on_hit'?gear.accessory?.preventsCursed===true:false;
                  const statusesBefore=[...target.statuses];
                  if(!blocked){target.statuses.push(status);s.statusApplications[target.definition.slot][status]=round;}
                  let slither=null;
                  if(capability==='slither_on_hit'&&!blocked){
                    const speedRoll=roll(),speedAfter=Math.floor(speedRoll*20)+1;
                    effect.slither={speed:speedAfter,round,roll:speedRoll,source:'inflicted'};
                    slither={round,roll:speedRoll,speedAfter};
                  }
                  events.push({type:'enemy_status',actorId:actor.instanceId,targetId:target.instanceId,capability,status,
                    blocked,blocker:blocked?gear.accessory.name:null,statusesBefore,statusesAfter:[...target.statuses],...(slither?{slither}:{})});
                }
              }
              // Approved party reaction: immediately after each committed
              // melee attempt, tied to that exact attacker, including misses.
              if(ally(actor)&&target.hp>0&&actor.hp>0&&terminal()==='ongoing'&&s.mechanics.get(target.instanceId)?.counterattack?.chance>0){
                const chance=s.mechanics.get(target.instanceId).counterattack.chance,decision=roll(),triggered=decision<chance;
                events.push({type:'counter_check',actorId:target.instanceId,targetId:actor.instanceId,chance,roll:decision,triggered});
                if(triggered){const v=values(actor),rolls=[roll(),roll(),roll()],hpBefore=actor.hp,
                  defense=playerIncomingMitigation(target.atk,v.def,v.defenseCapBypass),critical=rolls[1]<CRIT_CHANCE,
                  attemptedDamage=attackDamageNumbers(target.atk,defense,ATTACK_VARIANCE_MIN+rolls[0]*ATTACK_VARIANCE_SPAN,critical).dmg,
                  evasionChance=resonanceAccuracyEvasion(v.evadeAll?1:Math.max(evadeChance(target.spd,v.spd,false),s.effects[actor.definition.slot].evadeTurns>0?BULLET_TIME_EVADE_RATE:0),s.accuracyEffects.get(target.instanceId)),
                  evaded=rolls[2]<evasionChance;
                  actor.hp=Math.max(0,hpBefore-(evaded?0:attemptedDamage));
                  events.push({type:'counterattack',actorId:target.instanceId,targetId:actor.instanceId,rolls,defense,critical,evasionChance,evaded,
                    attemptedDamage,appliedDamage:hpBefore-actor.hp,hpBefore,hpAfter:actor.hp});
                }
              }
              if(!ally(actor)&&!evaded&&hpBefore-target.hp>0&&target.hp>0&&s.mechanics.get(actor.instanceId)?.steal_and_flee){
                const state=s.unusual.get(actor.instanceId);
                if(state.stolenRound===0){const draw=roll(),attemptedGold=20+Math.floor(draw*31),goldBefore=s.gold,amount=Math.min(goldBefore,attemptedGold);
                  s.gold-=amount;state.stolenGold=amount;state.stolenRound=round;
                  events.push({type:'theft',actorId:actor.instanceId,targetId:target.instanceId,round,roll:draw,attemptedGold,amount,goldBefore,goldAfter:s.gold});}
              }
            } else if(action.type==='observe') {
              const countBefore=target.observeCount,lines=[...getObservationText(target,countBefore)];
              target.observeCount++;
              events.push({type:'observe',...planned,countBefore,countAfter:target.observeCount,
                escapeBefore:target.escapeUnlocked,escapeAfter:target.escapeUnlocked,lines});
            } else if(action.type==='run') {
              const fastest=enemyMembers.filter(available).reduce((a,b)=>b.spd>a.spd?b:a);
              const gated=s.escape==='observe_gated',gate=gated&&enemyMembers.find(e=>
                available(e)&&s.mechanics.get(e.instanceId)?.observe_run_lock?.mode==='observe_gated');
              const allowed=s.escape==='ignore_boss'||s.escape==='fastest_living'&&!s.bossLocked||gated&&!!gate&&gate.observeCount>0;
              const chance=gated?(allowed?1:0):allowed?speedWinChance(values(actor).spd,fastest.spd):0;
              const draw=allowed&&!gated?roll():null,success=allowed&&(gated||draw<chance);
              events.push({type:'run',...planned,allowed,opponentId:fastest.instanceId,chance,roll:draw,success});
              if(success){outcome='escape';break;}
            } else {
              const {item,effect}=itemSpec(action.itemId),itemBefore=snapshot(),at=s.inventory.indexOf(action.itemId);
              if(at<0)throw Error('Party committed inventory changed during execution');
              const consumed=!['equip','nothing'].includes(effect);let growth=null;
              if(effect==='heal') {
                target.hp+=healingItemAmount(item,target.hp,target.definition.maxHp);
                if(MUDSLITHER_INFLICTABLE&&item.causesMuddied&&!target.statuses.includes('muddied'))target.statuses.push('muddied');
              } else if(effect==='cure') {
                const cured=itemCuredStatuses(item);target.statuses=target.statuses.filter(id=>!cured.includes(id));
                cured.forEach(id=>delete s.statusApplications[target.definition.slot][id]);
                if(!target.statuses.includes('slither'))delete s.effects[target.definition.slot].slither;
              }
              else if(effect==='growth'){
                growth=battleTonicOutcome(roll(),roll());
                const f=s.effects[target.definition.slot];f.tonic={atk:0,def:0,spd:0,...f.tonic};f.tonic[growth.stat]+=growth.amount;
              }
              else if(effect==='evade') {s.effects[target.definition.slot].evadeTurns=item.evadeTurns;s.effects[target.definition.slot].evadeAppliedRound=round;}
              else if(effect==='damage')target.hp=Math.max(0,target.hp-offensiveItemDamage(item,target));
              else if(effect==='damage_all')for(const enemy of enemyMembers.filter(available))enemy.hp=Math.max(0,enemy.hp-offensiveItemDamage(item,enemy));
              else if(effect==='bomb')s.effects[actor.definition.slot].bomb={targetId:target.instanceId,fuse:item.fuse,damage:item.damage,ignoresDef:!!item.ignoresDef,appliedRound:round};
              else if(effect==='equip') {
                const gear=s.loadouts[actor.definition.slot],slot=slotForType(item.type),old=gear[slot];
                s.inventory.splice(at,1);if(old!==null)s.inventory.push(old);gear[slot]=action.itemId;
              }
              else if(effect==='reagent'&&s.mechanics.get(target.instanceId)?.mire_toad_reagent_observation?.sex===item.sexBane)target.hp=0;
              else if(effect==='stun'&&s.mechanics.get(target.instanceId)?.regeneration){
                const state=s.unusual.get(target.instanceId);state.healingSuppressed=true;state.suppressedRound=round;
              }
              // Bait stays in hand. Its scent is resolved by the Fen reaction below.
              if(consumed)s.inventory.splice(at,1);
              const itemAfter=snapshot();
              events.push({type:effect==='equip'?'equipment':'item',...planned,itemId:action.itemId,effect,consumed,before:itemBefore,after:itemAfter,...(growth?{growth}:{})});
              if(effect==='escape'&&itemAllowsEncounterEscape(action.itemId,enemyMembers)){outcome='escape';break;}
              for(const member of roster) {
                const b=itemBefore.party[member.definition.slot],a=itemAfter.party[member.definition.slot];
                if(JSON.stringify(b.statuses)!==JSON.stringify(a.statuses))events.push({type:'status',targetId:member.instanceId,
                  statusesBefore:b.statuses,statusesAfter:a.statuses,sourceId:actor.instanceId,itemId:action.itemId});
              }
              if(['evade','bomb'].includes(effect))events.push({type:'effect',sourceId:actor.instanceId,targetId:target.instanceId,
                itemId:action.itemId,effectsBefore:itemBefore.effects,effectsAfter:itemAfter.effects});
            }
            fenStep('after',actor.instanceId,{previous:fenBefore,action});
            recoverGold();outcome=terminal();if(outcome!=='ongoing')break;
          }
          // End-of-round damage runs only after an ongoing action sequence,
          // matching formation terminal truncation. Each owner ticks once.
          if(outcome==='ongoing')for(const member of roster.filter(m=>m.hp>0&&m.statuses.includes('burn'))) {
            const hpBefore=member.hp,attemptedDamage=Math.floor(roll()*21);
            member.hp=Math.max(0,hpBefore-attemptedDamage);
            events.push({type:'delayed_effect_tick',effect:'burn',ownerId:member.instanceId,targetId:member.instanceId,
              before:null,after:null,attemptedDamage,appliedDamage:hpBefore-member.hp,hpBefore,hpAfter:member.hp});
            outcome=terminal();if(outcome!=='ongoing')break;
          }
          if(outcome==='ongoing')for(const [slot,effect]of s.effects.entries()) {
            const bomb=effect.bomb;if(!bomb||bomb.appliedRound===round)continue;
            const fenBefore=hasFen?snapshot():null,bombBefore={...bomb},target=live(bomb.targetId),hpBefore=target.hp;
            bomb.fuse--;
            const damage=available(target)&&bomb.fuse===0?offensiveItemDamage(bomb,target):0;
            target.hp=Math.max(0,target.hp-damage);
            if(!bomb.fuse||!target.hp)effect.bomb=null;
            events.push({type:'delayed_effect_tick',effect:'bomb',ownerId:roster[slot].instanceId,targetId:target.instanceId,
              before:bombBefore,after:effect.bomb?{...effect.bomb}:null,attemptedDamage:damage,appliedDamage:hpBefore-target.hp,hpBefore,hpAfter:target.hp});
            fenStep('after',roster[slot].instanceId,{previous:fenBefore});
            recoverGold();outcome=terminal();if(outcome!=='ongoing')break;
          }
          if(outcome==='ongoing'){fenStep('boundary');outcome=terminal();}
          if(outcome!=='ongoing')fenStep('cleanup');
          // A surviving deadline creature consumes the party only after every
          // action and delayed damage in its final allowed round. No RNG,
          // evasion, stun extension or persistent countdown authority.
          if(outcome==='ongoing')for(const enemy of enemyMembers.filter(available)){
            const deadline=s.mechanics.get(enemy.instanceId)?.swallow_deadline;
            if(!deadline||round<deadline.rounds)continue;
            const hits=roster.filter(m=>m.hp>0).map(m=>{const hpBefore=m.hp;m.hp=0;
              return {targetId:m.instanceId,hpBefore,hpAfter:0,appliedDamage:hpBefore};});
            events.push({type:'swallow',actorId:enemy.instanceId,round,deadline:deadline.rounds,hits});
            outcome=terminal();break;
          }
          // Approved party timing: inspect surviving Trolls after the full
          // round. Run-only rounds retain the legacy absence of regeneration.
          if(outcome==='ongoing'&&allyActions.some(a=>a.type!=='run'))for(const enemy of enemyMembers.filter(available)){
            const mechanic=s.mechanics.get(enemy.instanceId)?.regeneration;if(!mechanic)continue;
            const state=s.unusual.get(enemy.instanceId),before={...state},hpBefore=enemy.hp;
            if(!state.healingSuppressed)enemy.hp+=Math.min(mechanic.amount,enemy.maxHp-enemy.hp);
            events.push({type:'regeneration',actorId:enemy.instanceId,round,amount:mechanic.amount,hpBefore,hpAfter:enemy.hp,before,after:{...state}});
          }
          if(outcome==='ongoing')for(const enemy of enemyMembers.filter(available)){
            const state=s.unusual.get(enemy.instanceId);
            if(state?.stolenRound>0&&state.stolenRound<round){state.departed=true;
              events.push({type:'departure',actorId:enemy.instanceId,round,stolenRound:state.stolenRound,stolenGold:state.stolenGold});}
          }
          if(outcome==='ongoing')outcome=terminal();
          for(const actorId of s.braced){
            s.braced.delete(actorId);
            events.push({type:'brace_end',actorId,before:true,after:false,reason:outcome==='ongoing'?'round_end':'cleanup'});
          }
          for(const [actorId,before]of s.accuracyEffects)if(outcome!=='ongoing'||!available(live(actorId))||round>=before.expiresRound){
            s.accuracyEffects.delete(actorId);events.push({type:'resonance_accuracy_end',actorId,before,reason:outcome!=='ongoing'?'cleanup':!available(live(actorId))?'unavailable':'expired'});
          }
          for(const cap of s.resonance||[])if(cap.strain>0&&(outcome!=='ongoing'||cap.appliedRound!==round)){
            const before=cap.strain,appliedRoundBefore=cap.appliedRound;
            cap.strain=outcome==='ongoing'?cap.strain-1:0;if(cap.strain===0)cap.appliedRound=0;
            events.push({type:'strain',actorId:cap.actorId,before,after:cap.strain,appliedRoundBefore,
              appliedRoundAfter:cap.appliedRound,reason:outcome==='ongoing'?'recovery':'cleanup'});
          }
          const effectsBefore=copyFormationData(snapshot().effects);
          for(const effect of s.effects)if(effect.evadeTurns>0&&effect.evadeAppliedRound!==round)effect.evadeTurns--;
          events.push({type:'outcome',outcome});
          events.push({type:'round_end',roundBefore:round-1,roundAfter:round,outcome,effectsBefore,effectsAfter:snapshot().effects});
          const after=snapshot();
          const result=copyFormationData({round,command:{type:'party-round',allyActions,enemyActions},initiative:plan.initiative,
            order:plan.order,events,outcome,before,after,party:after.party,enemies:after.enemies});
          if(s.bearRoll!==null && outcome==='ongoing')s.bearRoll=roll();
          roundState.completed=round;roundState.phase=outcome==='ongoing'?'ready':'complete';roundState.outcome=outcome;
          s.enemySeal=JSON.stringify(enemies());
          return result;
        } catch(error) {
          roundState.phase='fault';roundState.failure=Object.freeze({round,completedEvents:events.length,initiativeRolls:tape.length});
          throw error;
        }
      },
    });
  })();
  // The controller owns only transient commands, exact bindings and immutable
  // playback. Authoritative HP remains exclusively in the existing member state.
  const session=(() => {
    const invalid=()=>{throw new Error('Invalid party session operation or stale state');};
    // Normalize key order for comparisons; authored enemy property order is not
    // identity and differs from the detached resolver/playback field order.
    const snapshot=prepared=>copyFormationData({
      party:prepared.partyData.map(m=>attackRecord(m,[...fields,'instanceId'])),
      enemies:prepared.enemyData.map(m=>attackRecord(m,[...FORMATION_STATE_DATA_FIELDS,'instanceId','slot','observeCount','escapeUnlocked'])),
    });
    const prepare=()=>{
      const prepared=inspectAttackState();
      const allies=prepared.partyData.filter(m=>m.hp>0),enemies=prepared.enemyData.filter(m=>m.hp>0);
      // Every possible target must be numerically safe before target RNG, not
      // merely whichever target the planner happens to select.
      for(const ally of allies)for(const enemy of enemies) {
        if(!attackNumbersAreSafe(ally.atk,enemy.def) ||
            !attackNumbersAreSafe(enemy.atk,playerIncomingMitigation(enemy.atk,ally.def,false))) rejectAttack();
      }
      partyInitiativeWeights([...allies,...enemies]);
      return prepared;
    };
    const bound=()=>{
      const s=sessionState;
      if(!s || members!==s.roster || combat.enemies!==s.enemies || roundState!==s.roundState)invalid();
      const current=s.commandSet==='standard'?commandRounds.inspectSession(true):snapshot(inspectAttackState(true));
      if(s.commandSet==='standard'&&itemSeal(current)!==s.itemSeal)invalid();
      if(JSON.stringify(current)!==JSON.stringify(s.snapshot))invalid();
      return s;
    };
    const phase=allowed=>{
      if(!sessionState || !allowed.includes(sessionState.phase))invalid();
      return bound();
    };
    const livingAllies=s=>s.snapshot.party.filter(m=>m.hp>0);
    // Standard commands use this same sessionState/roster. These helpers own
    // navigation and drafts only; commandRounds retains every combat mutation.
    const commandMenu=Object.freeze(['attack','item','observe','run']);
    const rarebornCommandMenu=Object.freeze(['attack','resonance','item','run']);
    const menuFor=s=>s.snapshot.resonance?.find(c=>c.actorId===currentAlly(s)?.instanceId)?.rareBorn===true
      ?rarebornCommandMenu:commandMenu;
    const blankSelection=()=>({commandCursor:0,itemCursor:0,itemScroll:0,techniqueCursor:0,techniqueId:null,pendingType:null,itemId:null,enemyTarget:null,allyTarget:null,targetSide:null});
    const standardPhase=allowed=>{if(sessionState?.commandSet!=='standard')invalid();return phase(allowed);};
    const direction=value=>{if(!['previous','next'].includes(value))invalid();return value==='next'?1:-1;};
    const committedIds=s=>s.allyActions.map(a=>a.actorId);
    const currentAlly=s=>livingAllies(s).find(m=>!committedIds(s).includes(m.instanceId))||null;
    const pendingConsent=(s,actor=currentAlly(s))=>s.allyActions.find(a=>a.type==='resonance'&&
      resonanceTechnique(a.techniqueId).kind==='combined'&&a.participantIds.includes(actor?.instanceId));
    const reagentAvailable=(s,tech,actor)=>!tech.reagentCost||pendingConsent(s,actor)?.techniqueId===tech.id||
      s.snapshot.inventory.filter(id=>id===tech.reagentCost.itemId).length-
        (reserved(s).find(r=>r.itemId===tech.reagentCost.itemId)?.quantity||0)>=tech.reagentCost.quantity;
    const resonanceReason=(s,actor)=>{
      const caps=s.snapshot.resonance,cap=caps?.find(c=>c.actorId===actor?.instanceId);
      if(!actor||!cap?.rareBorn)return null;
      if(actor.hp===0)return actor.name+' is Fallen';
      if(cap.strain>0)return 'Strained';
      const techniques=Object.values(RESONANCE_TECHNIQUES).filter(tech=>tech.participants.some(p=>p.characterId===cap.characterId)&&
        reagentAvailable(s,tech,actor));
      if(!techniques.length)return 'No authored technique';
      const committed=committedIds(s);
      if(!techniques.some(tech=>resonanceParticipants(tech,s.snapshot.party,caps).every(m=>
        m&&partyActorCanAct(m,s.snapshot.party)&&(!committed.includes(m.instanceId)||s.allyActions.some(a=>a.actorId===m.instanceId&&a.type==='resonance'&&a.techniqueId===tech.id))&&caps.find(c=>c.actorId===m.instanceId).strain===0)))
        return 'Participant unavailable';
      if(!techniques.some(tech=>(resonanceTargetSide(tech)==='ally'?s.snapshot.party:s.snapshot.enemies)
          .some(m=>resonanceTargetEligible(tech,m,resonanceTargetSide(tech)))))
        return techniques.every(tech=>tech.target==='living_wounded_ally')?'No wounded ally':'No living target';
      return null;
    };
    const techniqueRows=s=>{
      const actor=currentAlly(s),caps=s.snapshot.resonance;if(!actor||!caps)return [];
      return [...Object.values(RESONANCE_TECHNIQUES)].filter(tech=>{
        const participants=resonanceParticipants(tech,s.snapshot.party,caps);
        return reagentAvailable(s,tech,actor)&&(!pendingConsent(s)||pendingConsent(s).techniqueId===tech.id)&&tech.participants.some(p=>p.characterId===caps.find(c=>c.actorId===actor.instanceId)?.characterId)&&
          participants.every(m=>m&&partyActorCanAct(m,s.snapshot.party)&&(!committedIds(s).includes(m.instanceId)||s.allyActions.some(a=>a.actorId===m.instanceId&&a.type==='resonance'&&a.techniqueId===tech.id))&&caps.find(c=>c.actorId===m.instanceId).strain===0)&&
          (resonanceTargetSide(tech)==='ally'?s.snapshot.party:s.snapshot.enemies)
            .some(m=>resonanceTargetEligible(tech,m,resonanceTargetSide(tech)));
      }).map(tech=>({techniqueId:tech.id,name:tech.name,kind:tech.kind,
        participantIds:resonanceParticipants(tech,s.snapshot.party,caps).map(m=>m.instanceId),
        strain:tech.participants.map(p=>p.strain)}));
    };
    const commandEnabled=(s,type)=>(!pendingConsent(s)||type==='resonance')&&(type!=='resonance'||techniqueRows(s).length>0);
    const commandAvailability=s=>menuFor(s).map(command=>({command,enabled:commandEnabled(s,command),
      disabledReason:!commandEnabled(s,command)?pendingConsent(s)?'Awaiting shared technique consent':resonanceReason(s,currentAlly(s)):null}));
    const itemSeal=snap=>JSON.stringify([...new Set([...snap.inventory,...snap.equipment.flatMap(g=>['weapon','armor','shield','accessory'].map(k=>g[k]).filter(Boolean))])]
      .map(id=>commandRounds.itemInfo(id).item));
    const reserved=s=>{
      const counts=new Map();for(const a of s.allyActions){const cost=resonanceActionCost(a,s.snapshot.resonance);if(cost)counts.set(cost.itemId,(counts.get(cost.itemId)||0)+cost.quantity);}
      return [...counts].map(([itemId,quantity])=>({itemId,quantity}));
    };
    const itemCategory=info=>info.effect==='damage_all'?'all_enemies':['equip','nothing'].includes(info.effect)?'self':
      ['heal','cure','evade','growth'].includes(info.effect)?'ally':'enemy';
    const itemEntries=s=>{
      const rows=[],counts=new Map(),reservations=new Map(reserved(s).map(r=>[r.itemId,r.quantity]));
      for(const id of s.snapshot.inventory){if(counts.has(id)){rows[counts.get(id)].total++;continue;}
        const info=commandRounds.itemInfo(id);if(['component','field'].includes(info.effect))continue;counts.set(id,rows.length);rows.push({itemId:id,name:info.item.name,total:1,targeting:itemCategory(info)});}
      return rows.map(row=>({...row,available:row.total-(reservations.get(row.itemId)||0),usable:row.total>(reservations.get(row.itemId)||0)}));
    };
    const allTargets=s=>s.selection.pendingType==='resonance'&&resonanceTechnique(s.selection.techniqueId).target==='all_living_enemies';
    const selectedTarget=s=>s.selection.targetSide==='ally'?s.selection.allyTarget:s.selection.enemyTarget;
    const targetEligible=(s,m,side)=>s.selection.pendingType==='resonance'?
      resonanceTargetEligible(resonanceTechnique(s.selection.techniqueId),m,side)&&
        (!pendingConsent(s)||!Object.hasOwn(pendingConsent(s),'targetId')||pendingConsent(s).targetId===m.instanceId):m.hp>0&&!m.unusual?.departed;
    const targetRows=s=>(s.selection.targetSide==='ally'?s.snapshot.party:s.snapshot.enemies).filter(m=>targetEligible(s,m,s.selection.targetSide));
    const enterTargets=(s,side)=>{
      const rows=(side==='ally'?s.snapshot.party:s.snapshot.enemies).filter(m=>targetEligible(s,m,side)),key=side==='ally'?'allyTarget':'enemyTarget';
      if(!rows.length)invalid();
      const fallback=side==='ally'&&rows.some(m=>m.instanceId===currentAlly(s).instanceId)?currentAlly(s).instanceId:rows[0].instanceId;
      s.selection[key]=rows.some(m=>m.instanceId===s.selection[key])?s.selection[key]:fallback;s.selection.targetSide=side;s.phase='targeting';
    };
    const dryRequest=(s,actions)=>({type:'party-round',allyActions:actions,
      enemyActions:s.snapshot.enemies.filter(e=>e.hp>0&&!e.unusual?.departed).map(e=>({actorId:e.instanceId,targetId:livingAllies(s)[0].instanceId}))});
    const validateDrafts=(s,actions,complete=false)=>{
      return commandRounds.prepareSession(dryRequest(s,actions),!complete);
    };
    const appendDraft=(s,action)=>{
      validateDrafts(s,[...s.allyActions,action],s.allyActions.length+1===livingAllies(s).length);
      s.draftHistory.push(copyFormationData({phase:s.phase,selection:s.selection}));
      s.allyActions=copyFormationData([...s.allyActions,action]);s.selection=blankSelection();
      s.phase=currentAlly(s)?'awaiting_action':'ready';
      if(s.phase==='awaiting_action'&&pendingConsent(s))s.selection.commandCursor=menuFor(s).indexOf('resonance');
      return getView();
    };
    const beginStandard=options=>{
      const o=attackRecord(options,['commandSet']);if(o.commandSet!=='standard'||sessionState||roundState!==null)invalid();
      const snap=commandRounds.inspectSession(),allies=snap.party.filter(m=>m.hp>0),enemies=snap.enemies.filter(m=>m.hp>0);
      commandRounds.prepareSession({type:'party-round',allyActions:allies.map(m=>({type:'attack',actorId:m.instanceId,targetId:enemies[0].instanceId})),
        enemyActions:enemies.map(e=>({actorId:e.instanceId,targetId:allies[0].instanceId}))});
      const seal=itemSeal(snap);
      sessionState={commandSet:'standard',phase:'awaiting_action',roster:members,enemies:combat.enemies,roundState,
        snapshot:snap,itemSeal:seal,allyActions:Object.freeze([]),enemyActions:Object.freeze([]),draftHistory:[],selection:blankSelection(),
        playback:null,frameIndex:null,completedRounds:0,failure:null,resolvePermit:false};return getView();
    };
    const standardView=s=>{
      if(!['resolving','fault'].includes(s.phase))bound();
      const frame=s.playback?combatPlayerState.projectRoundPlaybackFrame(s.playback,s.frameIndex):null,snap=frame||s.snapshot;
      const choosing=['awaiting_action','item','technique','targeting'].includes(s.phase),actor=choosing?currentAlly(s):null;
      const showingItems=s.phase==='item'||s.phase==='targeting'&&s.selection.pendingType==='item';
      const rows=showingItems?itemEntries(s):[],selection=s.selection;
      return copyFormationData({commandSet:'standard',phase:s.phase,nextActorId:actor?.instanceId||null,
        ...((choosing||s.phase==='ready')&&commandBattle.bearRoll!==null
          ? {bearIntent:['Paw','Claw','Pounce'][Math.floor(commandBattle.bearRoll*3)]} : {}),
        currentAlly:actor,commands:menuFor(s),selectedCommand:choosing?menuFor(s)[selection.commandCursor]:null,
        commandCursor:selection.commandCursor,pendingCommandType:['item','technique','targeting'].includes(s.phase)?selection.pendingType:null,
        targetSide:s.phase==='targeting'?selection.targetSide:null,selectedTargetInstanceId:s.phase==='targeting'&&!allTargets(s)?selectedTarget(s):null,
        ...(s.phase==='targeting'&&allTargets(s)?{targetMode:'all'}:{}),
        validTargetIds:s.phase==='targeting'?targetRows(s).map(m=>m.instanceId):[],
        selectedItemId:showingItems?(s.phase==='item'?rows[selection.itemCursor]?.itemId:selection.itemId)||null:null,
        items:rows,itemCursor:selection.itemCursor,itemScroll:selection.itemScroll,
        allyActions:s.allyActions,enemyActions:s.enemyActions,reservedInventory:choosing||s.phase==='ready'?reserved(s):[],
        ready:s.phase==='ready',
        party:frame?frame.party:snap.party.map(m=>({...m,alive:m.hp>0&&!m.unusual?.departed,defeated:m.hp===0})),
        enemies:frame?frame.enemies:snap.enemies.map(m=>({...m,alive:m.hp>0&&!m.unusual?.departed,defeated:m.hp===0})),
        inventory:snap.inventory,equipment:snap.equipment,effects:snap.effects,escapePolicy:snap.escapePolicy,bossLocked:snap.bossLocked,
        playbackFrame:frame,frameIndex:s.frameIndex,frameCount:s.playback?.frameCount||0,
        completedRounds:frame?frame.completedRounds:s.completedRounds,awaitingAcknowledgement:s.phase==='playback_complete',
        terminalOutcome:['victory','defeat','escape'].includes(s.phase)?s.phase:null,failure:s.failure,
        ...(snap.resonance?{resonance:snap.resonance,
          enabledCommands:choosing?menuFor(s).filter(type=>commandEnabled(s,type)):[],
          commandAvailability:choosing?commandAvailability(s):[],
          resonanceAvailability:snap.party.filter(actor=>snap.resonance.some(cap=>cap.actorId===actor.instanceId&&cap.rareBorn))
            .map(actor=>({actorId:actor.instanceId,enabled:resonanceReason(s,actor)===null,disabledReason:resonanceReason(s,actor)})),
          techniques:choosing?techniqueRows(s):[],techniqueCursor:selection.techniqueCursor,
          selectedTechniqueId:s.phase==='technique'?techniqueRows(s)[selection.techniqueCursor]?.techniqueId||null:selection.pendingType==='resonance'?selection.techniqueId:null,
          reservedActions:s.allyActions.filter(a=>a.type==='resonance').map(a=>({actorId:a.actorId,techniqueId:a.techniqueId,participantIds:a.participantIds}))}: {})});
    };
    const backtrackStandard=()=>{
      const s=standardPhase(['awaiting_action','item','technique','targeting','ready']);
      if(s.phase==='targeting'){s.phase=s.selection.pendingType==='item'?'item':s.selection.pendingType==='resonance'?'technique':'awaiting_action';s.selection.targetSide=null;if(s.phase==='awaiting_action')s.selection.pendingType=null;return getView();}
      if(s.phase==='item'||s.phase==='technique'){s.phase='awaiting_action';s.selection.pendingType=null;return getView();}
      if(!s.allyActions.length)invalid();
      const prior=s.draftHistory.pop();s.allyActions=Object.freeze(s.allyActions.slice(0,-1));s.selection={...prior.selection};s.phase=prior.phase;
      if(s.phase==='targeting')enterTargets(s,s.selection.targetSide);return getView();
    };
    const commitStandard=()=>{
      const s=standardPhase(['ready']);if(s.playback||s.frameIndex!==null||s.enemyActions.length)invalid();
      const actions=s.allyActions;
      validateDrafts(s,actions,true); // complete all validation before target RNG
      const allies=livingAllies(s),enemies=s.snapshot.enemies.filter(e=>e.hp>0&&!e.unusual?.departed);
      s.allyActions=copyFormationData(actions);s.phase='resolving';let stage='targets',targetDraws=0,braceDraws=0;
      try{
        for(const enemy of enemies){
          let ruins=null,brace=null;
          const trick=canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[enemy.id]).ruins_action;
          if(trick){const roll=Math.random();if(!Number.isFinite(roll)||roll<0||roll>=1)throw Error('Invalid ruins action RNG');bound();ruins={chance:trick.chance,roll,selected:roll<trick.chance};}
          if(!ruins?.selected&&enemy.defendChance>0&&actions.some(a=>a.type==='attack'&&a.targetId===enemy.instanceId)){
            braceDraws++;const roll=Math.random();if(!Number.isFinite(roll)||roll<0||roll>=1)throw Error('Invalid party Brace RNG value');bound();
            brace={chance:enemy.defendChance,roll,selected:roll<enemy.defendChance};
          }
          if(brace?.selected){s.enemyActions=copyFormationData([...s.enemyActions,{actorId:enemy.instanceId,targetId:null,brace,...(ruins?{ruins}:{})}]);continue;}
          let target=allies[0];if(allies.length>1){targetDraws++;const roll=Math.random();
          if(!Number.isFinite(roll)||roll<0||roll>=1)throw Error('Invalid party target RNG value');bound();target=allies[Math.floor(roll*allies.length)];}
          s.enemyActions=copyFormationData([...s.enemyActions,{actorId:enemy.instanceId,targetId:target.instanceId,...(brace?{brace}:{}),...(ruins?{ruins}:{})}]);}
        const request=copyFormationData({type:'party-round',allyActions:s.allyActions,enemyActions:s.enemyActions});
        stage='resolve';s.resolvePermit=true;let result;try{result=combatPlayerState.resolveRound(request);}finally{s.resolvePermit=false;}
        stage='playback';const playback=combatPlayerState.createRoundPlayback(result),after=commandRounds.inspectSession(true);
        if(JSON.stringify(result.before)!==JSON.stringify(s.snapshot)||JSON.stringify(result.after)!==JSON.stringify(after)||members!==s.roster||combat.enemies!==s.enemies)invalid();
        s.snapshot=after;s.itemSeal=itemSeal(after);s.roundState=roundState;s.playback=playback;s.frameIndex=0;s.phase='playback';return getView();
      }catch(error){s.resolvePermit=false;s.phase='fault';s.failure=Object.freeze({stage,targetDraws,completedRounds:roundState?.completed||0,...(braceDraws?{braceDraws}:{})});throw error;}
    };
    const getView=function() {
      if(arguments.length)invalid();
      if(!sessionState)return null;
      const s=sessionState;
      if(s.commandSet==='standard')return standardView(s);
      if(!['resolving','fault'].includes(s.phase))bound();
      const frame=s.playback?combatPlayerState.projectAttackRoundPlaybackFrame(s.playback,s.frameIndex):null;
      return copyFormationData({phase:s.phase,
        nextActorId:s.phase==='collecting'?livingAllies(s)[s.allyActions.length].instanceId:null,
        allyActions:s.allyActions,enemyActions:s.enemyActions,
        party:frame?frame.party:s.snapshot.party.map(m=>({...m,side:'ally',alive:m.hp>0,defeated:m.hp===0})),
        enemies:frame?frame.enemies:s.snapshot.enemies.map(m=>({...m,side:'enemy',alive:m.hp>0,defeated:m.hp===0})),
        playbackFrame:frame,frameIndex:s.frameIndex,frameCount:s.playback?.frameCount||0,
        completedRounds:frame?frame.completedRounds:s.completedRounds,
        awaitingAcknowledgement:s.phase==='playback_complete',
        terminalOutcome:['victory','defeat'].includes(s.phase)?s.phase:null,failure:s.failure});
    };
    return Object.freeze({
      begin(options) {
        if(arguments.length===1)return beginStandard(options);
        if(arguments.length || sessionState || roundState!==null)invalid();
        const prepared=prepare();
        sessionState={phase:'collecting',roster:members,enemies:prepared.enemyMembers,roundState,
          snapshot:snapshot(prepared),allyActions:Object.freeze([]),enemyActions:Object.freeze([]),
          playback:null,frameIndex:null,completedRounds:0,failure:null,resolvePermit:false};
        return getView();
      },
      submitAttack(request) {
        if(arguments.length!==1)invalid();
        if(sessionState?.commandSet==='standard') {
          const s=standardPhase(['awaiting_action','targeting']),action=attackRecord(request,['actorId','targetId']);
          if(s.phase==='targeting'&&s.selection.pendingType!=='attack'||action.actorId!==currentAlly(s).instanceId||
              !s.snapshot.enemies.some(e=>e.instanceId===action.targetId&&e.hp>0&&!e.unusual?.departed))invalid();
          const draft={type:'attack',...action};validateDrafts(s,[...s.allyActions,draft]);
          s.selection.commandCursor=0;s.selection.pendingType='attack';s.selection.enemyTarget=action.targetId;s.selection.targetSide='enemy';s.phase='targeting';
          return appendDraft(s,draft);
        }
        const s=phase(['collecting']),action=attackRecord(request,['actorId','targetId']);
        if(typeof action.actorId!=='string' || typeof action.targetId!=='string' ||
            action.actorId!==livingAllies(s)[s.allyActions.length].instanceId ||
            !s.snapshot.enemies.some(e=>e.instanceId===action.targetId&&e.hp>0&&!e.unusual?.departed))invalid();
        s.allyActions=copyFormationData([...s.allyActions,action]);
        if(s.allyActions.length===livingAllies(s).length)s.phase='ready';
        return getView();
      },
      backtrack() {
        if(arguments.length)invalid();
        if(sessionState?.commandSet==='standard')return backtrackStandard();
        const s=phase(['collecting','ready']);if(!s.allyActions.length)invalid();
        s.allyActions=Object.freeze(s.allyActions.slice(0,-1));s.phase='collecting';
        return getView();
      },
      commitRound() {
        if(arguments.length)invalid();
        if(sessionState?.commandSet==='standard')return commitStandard();
        const s=phase(['ready']);
        if(s.playback || s.frameIndex!==null || s.enemyActions.length)invalid();
        const prepared=prepare(),allies=prepared.partyData.filter(m=>m.hp>0),enemies=prepared.enemyData.filter(m=>m.hp>0);
        // Validate all collected actions before any draw. This is a dry check,
        // not a speculative resolution or a target decision.
        prepareAttackRound({type:'attack-round',allyActions:s.allyActions,
          enemyActions:enemies.map(e=>({actorId:e.instanceId,targetId:allies[0].instanceId}))});
        s.phase='resolving';let stage='targets',targetDraws=0;
        try {
          for(const enemy of enemies) {
            let target=allies[0];
            if(allies.length>1) {
              targetDraws++;
              const roll=Math.random();
              if(!Number.isFinite(roll)||roll<0||roll>=1)throw new Error('Invalid party target RNG value');
              bound();
              target=allies[Math.floor(roll*allies.length)];
            }
            const action={actorId:enemy.instanceId,targetId:target.instanceId};
            s.enemyActions=copyFormationData([...s.enemyActions,action]);
          }
          const request=copyFormationData({type:'attack-round',allyActions:s.allyActions,enemyActions:s.enemyActions});
          stage='resolve';s.resolvePermit=true;
          let result;
          try {result=combatPlayerState.resolveAttackRound(request);}finally{s.resolvePermit=false;}
          stage='playback';
          const playback=combatPlayerState.createAttackRoundPlayback(result);
          // The reel must start at this controller's exact pre-round state.
          // External mutation during RNG is diagnostic failure, never a retry.
          const initial=playback.frames[0];
          const strip=rows=>rows.map(({side,alive,defeated,...m})=>m);
          if(JSON.stringify(snapshot({partyData:strip(initial.party),enemyData:strip(initial.enemies)}))!==JSON.stringify(s.snapshot))invalid();
          const after=snapshot(inspectAttackState(true));
          if(members!==s.roster || combat.enemies!==s.enemies ||
              JSON.stringify(after)!==JSON.stringify(snapshot({partyData:result.party,enemyData:result.enemies})))invalid();
          s.roundState=roundState;s.snapshot=after;s.playback=playback;s.frameIndex=0;s.phase='playback';
          return getView();
        } catch(error) {
          s.resolvePermit=false;s.phase='fault';
          s.failure=Object.freeze({stage,targetDraws,completedRounds:roundState?.completed||0});
          throw error; // Retain consumed RNG/HP and commands; never resolve twice.
        }
      },
      advancePlayback() {
        if(arguments.length)invalid();
        const s=phase(['playback']);s.frameIndex++;
        if(s.frameIndex===s.playback.frameCount-1)s.phase='playback_complete';
        return getView();
      },
      acknowledgePlayback() {
        if(arguments.length)invalid();
        const s=phase(['playback_complete']),frame=s.playback.frames[s.frameIndex];
        if(!frame.complete)invalid();
        s.completedRounds=frame.completedRounds;
        if(frame.outcome==='ongoing') {
          s.allyActions=Object.freeze([]);s.enemyActions=Object.freeze([]);
          s.playback=null;s.frameIndex=null;s.phase=s.commandSet==='standard'?'awaiting_action':'collecting';
          if(s.commandSet==='standard'){s.draftHistory=[];s.selection=blankSelection();}
        } else s.phase=frame.outcome;
        return getView();
      },
      moveCommand(value) {
        if(arguments.length!==1)invalid();const s=standardPhase(['awaiting_action']),delta=direction(value);
        const menu=menuFor(s);do{s.selection.commandCursor=(s.selection.commandCursor+delta+menu.length)%menu.length;}while(!commandEnabled(s,menu[s.selection.commandCursor]));return getView();
      },
      confirmCommand() {
        if(arguments.length)invalid();const s=standardPhase(['awaiting_action']),type=menuFor(s)[s.selection.commandCursor];
        if(!commandEnabled(s,type))invalid();
        s.selection.pendingType=type;
        if(type==='resonance'){const rows=techniqueRows(s);s.selection.techniqueCursor=Math.min(s.selection.techniqueCursor,rows.length-1);s.phase='technique';}
        else if(type==='item'){const rows=itemEntries(s);s.selection.itemCursor=Math.min(s.selection.itemCursor,Math.max(0,rows.length-1));s.phase='item';}
        else if(type==='run')return appendDraft(s,{type:'run',actorId:currentAlly(s).instanceId});else enterTargets(s,'enemy');return getView();
      },
      moveTechnique(value) {
        if(arguments.length!==1)invalid();const s=standardPhase(['technique']),delta=direction(value),rows=techniqueRows(s);
        if(!rows.length)invalid();s.selection.techniqueCursor=(s.selection.techniqueCursor+delta+rows.length)%rows.length;return getView();
      },
      confirmTechnique() {
        if(arguments.length)invalid();const s=standardPhase(['technique']),row=techniqueRows(s)[s.selection.techniqueCursor];
        if(!row)invalid();s.selection.techniqueId=row.techniqueId;enterTargets(s,resonanceTargetSide(resonanceTechnique(row.techniqueId)));return getView();
      },
      cancelTechnique() {if(arguments.length)invalid();standardPhase(['technique']);return backtrackStandard();},
      moveItem(value) {
        if(arguments.length!==1)invalid();const s=standardPhase(['item']),delta=direction(value),rows=itemEntries(s);
        s.selection.itemCursor=Math.max(0,Math.min(Math.max(0,rows.length-1),s.selection.itemCursor+delta));
        s.selection.itemScroll=Math.min(s.selection.itemScroll,s.selection.itemCursor);
        if(s.selection.itemCursor>=s.selection.itemScroll+3)s.selection.itemScroll=s.selection.itemCursor-2;return getView();
      },
      confirmItem() {
        if(arguments.length)invalid();const s=standardPhase(['item']),row=itemEntries(s)[s.selection.itemCursor];if(!row?.usable)invalid();
        const actorId=currentAlly(s).instanceId,action={type:'item',actorId,itemId:row.itemId};
        if(row.targeting==='self')action.targetId=actorId;
        if(['self','all_enemies'].includes(row.targeting)){
          validateDrafts(s,[...s.allyActions,action]);s.selection.itemId=row.itemId;return appendDraft(s,action);
        }
        s.selection.itemId=row.itemId;enterTargets(s,row.targeting);return getView();
      },
      cancelItem() { if(arguments.length)invalid();standardPhase(['item']);return backtrackStandard(); },
      moveTarget(value) {
        if(arguments.length!==1)invalid();const s=standardPhase(['targeting']),delta=direction(value),rows=targetRows(s);
        if(allTargets(s))return getView();
        const i=rows.findIndex(m=>m.instanceId===selectedTarget(s));if(i<0)invalid();
        s.selection[s.selection.targetSide==='ally'?'allyTarget':'enemyTarget']=rows[(i+delta+rows.length)%rows.length].instanceId;return getView();
      },
      confirmTarget() {
        if(arguments.length)invalid();const s=standardPhase(['targeting']),actorId=currentAlly(s).instanceId,targetId=selectedTarget(s);
        let action;
        if(s.selection.pendingType==='resonance'){
          const row=techniqueRows(s).find(t=>t.techniqueId===s.selection.techniqueId);if(!row)invalid();
          action={type:'resonance',actorId,techniqueId:row.techniqueId,...(allTargets(s)?{targetIds:targetRows(s).map(m=>m.instanceId)}:{targetId}),participantIds:row.participantIds};
        }else action=s.selection.pendingType==='item'?{type:'item',actorId,itemId:s.selection.itemId,targetId}:{type:s.selection.pendingType,actorId,targetId};return appendDraft(s,action);
      },
      cancelTargeting() { if(arguments.length)invalid();standardPhase(['targeting']);return backtrackStandard(); },
      getView,
    });
  })();
  let persistentBridgeClaimed=false,storyBridgeClaimed=false;
  const persistentActorVariants = prepared => prepared.candidates.map((m,i)=>{
    const gear=Object.fromEntries(Object.entries(prepared.loadouts[i]).map(([k,id])=>[k,id===null?null:formationItemDefinition(id).item]));
    const atk=effectiveAtk({...m,...gear}),def=m.def+(gear.armor?.bonus||0)+(gear.shield?.bonus||0),spd=m.spd+(gear.accessory?.bonus||0);
    if(![atk,def,spd].every(n=>Number.isSafeInteger(n)&&n>=0))fail();
    return [m.statuses,[],['muddied']].map(statuses=>({...m,atk,
      def:Math.max(0,def-(statuses.includes('muddied')?1:0)),
      spd:statuses.includes('slither')?prepared.effects[i].slither.speed:Math.max(1,spd-(statuses.includes('muddied')?2:0)),
      bypass:gear.armor?.defenseCapBypass===true}));
  });
  // Canonical and story lifecycles share the same preparation and execution.
  const createLifecycleBridge=(story,allowsCutaway=()=>false)=>{
    const storyPermit=story?Object.freeze({}):null;
    if(storyPermit)storyCombatPreparationPermits.set(storyPermit,allowsCutaway);
    let owner=null;
    const bound=ticket=>{
      if(!owner||ticket!==owner.ticket||members!==owner.members||combat.enemies!==owner.enemies||sessionState!==owner.session)fail();
      const current=session.getView(); // includes exact sealed mutable-state verification
      return current;
    };
    return Object.freeze({
      preparePlayer(request) {
        const prepared=commandRounds.seed(request,!story,storyPermit),actors=persistentActorVariants(prepared).map(v=>v[0]).filter(m=>m.hp>0);
        partyInitiativeWeights(actors);
        partyInitiativeWeights(actors.map(m=>({...m,spd:m.statuses.includes('slither')?20:m.spd})));
        return copyFormationData(prepared.data);
      },
      begin(request,enemyIds,validateOnly=false,handoff=null,scriptedToken=null) {
        if(owner||combat.mode!==null||combat.active||combat.enemies.length||partyCombatLab.isActive())fail();
        if(story&&(handoff!==null||scriptedToken!==null||
            !['blocked','fastest_living'].includes(request.escape)))fail();
        const {ids,templates}=preparePartyEnemyFormation(enemyIds);
        const lifecycle=[...new Set(templates.flatMap(template=>enemyCapabilityMetadata(ENEMY_TEMPLATE_REGISTRY[template.id]).capabilities)
          .filter(capability=>CANONICAL_SCRIPTED_LIFECYCLE_CAPABILITIES.includes(capability)))];
        if(story&&lifecycle.length)fail();
        if(['ignore_boss','observe_gated'].includes(request.escape)&&!scriptedToken)fail();
        if((lifecycle.length||scriptedToken)&&!canonicalPartyCombat.permitsScripted(scriptedToken,ids,lifecycle,request.escape))fail();
        if(!Number.isSafeInteger(combatEnemyInstanceSequence)||combatEnemyInstanceSequence<0||
            combatEnemyInstanceSequence>Number.MAX_SAFE_INTEGER-ids.length)fail();
        const prepared=commandRounds.seed(request,!story,storyPermit||handoff||scriptedToken);
        const actorVariants=persistentActorVariants(prepared);
        for(const variants of actorVariants)for(const a of variants)for(const e of templates)if(!Number.isSafeInteger(e.def+(e.meleeArmor||0))||!attackNumbersAreSafe(a.atk,e.def+(e.meleeArmor||0))||
            !attackNumbersAreSafe(e.atk,playerIncomingMitigation(e.atk,a.def,a.bypass))||
            !Number.isSafeInteger(Math.max(1,a.spd)+Math.max(1,e.spd)))fail();
        const actors=actorVariants.map(a=>a[0]).filter(m=>m.hp>0);
        partyInitiativeWeights([...actors,...templates]);
        partyInitiativeWeights([...actors.map(m=>({...m,spd:m.statuses.includes('slither')?20:m.spd})),...templates]);
        if(validateOnly)return copyFormationData({player:prepared.data,enemies:templates});
        // All input and numeric validation precedes either identity allocator.
        if(completedSingleVictoryReceipt!==null)prepareFormationEntry(storyPermit);
        if(ids.length===1)combat.enemy=templates[0];
        else installFormationState(templates,{escape:prepared.data.escape});
        combat.enemies.forEach((enemy,i)=>combatCanonicalEnemySources.set(enemy,templates[i]));
        commandRounds.install(prepared,commandRounds.enemyData(),scriptedToken!==null);
        session.begin({commandSet:'standard'});
        const ticket=Object.freeze({});
        owner={ticket,members,enemies:combat.enemies,session:sessionState};
        return ticket;
      },
      completed(ticket) {
        const v=bound(ticket);
        if(!['victory','defeat','escape'].includes(v.phase)||!v.playbackFrame?.complete||v.awaitingAcknowledgement)fail();
        return copyFormationData({outcome:v.phase,completedRounds:v.completedRounds,snapshot:commandRounds.inspectSession(true)});
      },
      finish(ticket) {
        this.completed(ticket);
        sessionState=null;roundState=null;commandBattle=null;members=null;
        combat.enemy=null;owner=null;
      },
      ...(story?{abandon(ticket) {
        // Faults cannot be inspected, but cleanup still requires exact ownership.
        if(!owner||ticket!==owner.ticket||members!==owner.members||
            combat.enemies!==owner.enemies||sessionState!==owner.session||
            sessionState?.phase==='resolving'||roundState?.phase==='resolving')fail();
        sessionState=null;roundState=null;commandBattle=null;members=null;
        combat.enemy=null;owner=null;
      }}:{}),
    });
  };
  const claimPersistentBridge=()=>{
    if(persistentBridgeClaimed)fail();persistentBridgeClaimed=true;return createLifecycleBridge(false);
  };
  const claimStoryBridge=(allowsCutaway=()=>false)=>{
    if(storyBridgeClaimed||typeof allowsCutaway!=='function')fail();storyBridgeClaimed=true;return createLifecycleBridge(true,allowsCutaway);
  };
  return Object.freeze({
    session,
    claimPersistentBridge,
    claimStoryBridge,
    hasParty() { return members !== null; },
    getView() {
      if (members) return Object.freeze({shape:'party',members:Object.freeze(members.map(view))});
      if (combat.mode === null && !combat.active) return null;
      // Snapshot only. All live reads/writes still use stats/statusEffects.
      return Object.freeze({shape:'single',members:Object.freeze([Object.freeze({
        characterId:'player',instanceId:'player',slot:0,name:stats.name,
        hp:stats.hp,maxHp:stats.maxHp,atk:stats.atk,def:stats.def,spd:stats.spd,
        statuses:Object.freeze(statusEffects.slice()),
      })])});
    },
    getMember(instanceId) { const member=exactMember(instanceId); return member ? view(member) : null; },
    getMemberByCharacterId(characterId) {
      const member = typeof characterId === 'string' && members?.find(m => m.definition.characterId === characterId);
      return member ? view(member) : null;
    },
    initialize(descriptors) {
      if (arguments.length !== 1) fail();
      return installMembers(prepareMembers(descriptors,2,2));
    },
    initializeCommandParty(request) {
      if (arguments.length !== 1) fail();
      return commandRounds.initialize(request);
    },
    getCommandView() { return commandRounds.getView(); },
    resolveRound(request) {
      if (arguments.length !== 1) fail();
      if(sessionState) {
        if(sessionState.commandSet!=='standard'||sessionState.phase!=='resolving'||!sessionState.resolvePermit)
          throw new Error('Party session owns round execution');
        sessionState.resolvePermit=false; // single-use private authorization
        return commandRounds.resolve(request,true);
      }
      return commandRounds.resolve(request);
    },
    createAttackRoundPlayback(result) {
      if (arguments.length!==1) throw new Error('Invalid party Attack playback history');
      return partyAttackPlayback.create(result);
    },
    projectAttackRoundPlaybackFrame(playback,index) {
      if (arguments.length>2) throw new Error('Invalid party Attack playback history');
      return partyAttackPlayback.project(playback,index);
    },
    createRoundPlayback(result) {
      if (arguments.length!==1) throw new Error('Invalid party command playback history');
      return partyCommandPlayback.create(result);
    },
    projectRoundPlaybackFrame(reel,index) {
      if (arguments.length>2) throw new Error('Invalid party command playback history');
      return partyCommandPlayback.project(reel,index);
    },
    getRoundView() {
      return members ? Object.freeze({completedRounds:roundState?.completed || 0,
        phase:roundState?.phase || 'ready', outcome:roundState?.outcome || 'ongoing',
        failure:roundState?.failure || null}) : null;
    },
    resolveAttackRound(request) {
      if (arguments.length!==1) rejectAttack();
      if (sessionState) {
        if (!sessionState.resolvePermit) throw new Error('Party session owns round execution');
        sessionState.resolvePermit=false; // one private authorization, never reentrant
      }
      const {enemyMembers,enemyData,partyData,allyActions,enemyActions,planActors}=prepareAttackRound(request);
      const dataFor=id=>[...partyData,...enemyData].find(actor=>actor.instanceId===id);
      const roster=members, events=[], tape=[];
      const live = id => roster.find(m=>m.instanceId===id) || enemyMembers.find(m=>m.instanceId===id);
      const exactMembership = () => {
        if (members !== roster || combat.enemies !== enemyMembers || combat.active !== false)
          throw new Error('Party round membership changed during execution');
      };
      const roll = () => {
        const value=Math.random();
        if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error('Invalid party round RNG value');
        exactMembership();return value;
      };
      // Execution boundary. Unexpected failure keeps HP/RNG as consumed and
      // locks this preparation with diagnostic evidence; it never retries.
      roundState = {completed:roundState?.completed || 0,enemies:enemyMembers,
        phase:'resolving',outcome:'ongoing',failure:null};
      const round=roundState.completed+1;
      try {
        let plan=planPartyAttackOrder(planActors,tape);
        while (!plan.complete) {tape.push(roll());plan=planPartyAttackOrder(planActors,tape);}
        let outcome='ongoing';
        for (const action of plan.order) {
          exactMembership();
          const actor=live(action.actorId),target=live(action.targetId);
          if (!actor || !target) throw new Error('Party round lost an exact actor identity');
          if (actor.hp === 0) {events.push({type:'skip',...action,reason:'actor_dead'});continue;}
          if (target.hp === 0) {events.push({type:'cancel',...action,reason:'target_dead'});continue;}
          const actorData=dataFor(action.actorId),targetData=dataFor(action.targetId);
          const defense=action.side==='enemy' ? playerIncomingMitigation(actorData.atk,targetData.def,false) : targetData.def;
          const hpBefore=target.hp;
          const variance=ATTACK_VARIANCE_MIN+roll()*ATTACK_VARIANCE_SPAN;
          const critical=roll()<CRIT_CHANCE;
          const damage=attackDamageNumbers(actorData.atk,defense,variance,critical).dmg;
          const targetSpd=action.side==='enemy' ? Math.max(1,targetData.spd) : targetData.spd;
          // The false-capability branch is pure ordinary evasion: it never
          // reads Lely's equipment or Bullet Time. No member has such effects.
          const evaded=roll()<evadeChance(action.spd,targetSpd,false);
          if (target.hp !== hpBefore) throw new Error('Party target HP changed during attack RNG');
          target.hp=Math.max(0,hpBefore-(evaded ? 0 : damage));
          events.push({type:'attack',...action,attemptedDamage:damage,appliedDamage:hpBefore-target.hp,
            critical,evaded,hpBefore,hpAfter:target.hp});
          outcome=partyTerminalOutcome(roster,enemyMembers);
          if (outcome !== 'ongoing') break; // existing formation contract truncates the remaining plan
        }
        events.push({type:'round_end',roundBefore:round-1,roundAfter:round,outcome});
        const result=copyFormationData({round,command:{type:'attack-round',allyActions,enemyActions},
          initiative:plan.initiative,order:plan.order,events,outcome,
          party:roster.map(view),enemies:enemyMembers.map(enemy=>formationRecord(enemy,
            [...FORMATION_STATE_DATA_FIELDS,'instanceId','slot','observeCount','escapeUnlocked']))});
        roundState.completed=round;roundState.outcome=outcome;roundState.phase=outcome==='ongoing'?'ready':'complete';
        return result;
      } catch (error) {
        roundState.phase='fault';
        roundState.failure=Object.freeze({round,completedEvents:events.length,initiativeRolls:tape.length});
        throw error;
      }
    },
    setHp(instanceId, hp) {
      if (arguments.length !== 2) fail();
      const member = editable(instanceId);
      if (!Number.isSafeInteger(hp) || hp < 0 || hp > member.definition.maxHp) fail();
      member.hp = hp; // Zero HP retains its exact identity and ordered slot.
      return view(member);
    },
    setStatuses(instanceId, values) {
      if (arguments.length !== 2) fail();
      const member = editable(instanceId), copy = statuses(values);
      member.statuses = copy;
      return view(member);
    },
    clear() {
      if (arguments.length || combat.active !== false || roundState?.phase === 'resolving' || sessionState?.phase==='resolving') fail();
      sessionState = null; // explicit preparation abandonment only; no enemy/reward/recovery writes
      roundState = null;
      commandBattle = null;
      members = null; // No enemy, Lely, reward, recovery or world-state writes.
    },
    resetForStoryCheckpoint() {
      sessionState=null;roundState=null;commandBattle=null;members=null;sequence=0;
      return true;
    },
  });
})();

// Validate the entire positive-weight sum before initiative RNG or round-state
// installation. All subset sums remain safe. Prepared base SPD is nonnegative;
// a legal zero gets weight 1 without changing its underlying stat/evasion speed.
function partyInitiativeWeights(actors) {
  let total=0;
  const weights=actors.map(actor => {
    if (!Number.isSafeInteger(actor.spd) || actor.spd<0)
      throw new Error('Unsupported party initiative Speed');
    const weight=Math.max(1,actor.spd);
    total+=weight;
    if (!Number.isSafeInteger(total)) throw new Error('Unsupported party initiative weight sum');
    return weight;
  });
  return {weights,total};
}

// Pure, capacity-neutral planner over snapshotted actors and a numeric tape.
// Canonical scan order is ally slots then enemy slots. Positive SPD is the exact
// weight: cumulative intervals are [start,end), with no probability clamp.
// Remove the entire selected actor; append the final actor without another roll.
// N living actors consume exactly N-1 rolls. Prefix replay never reads live state.
function planPartyAttackOrder(actors, tape) {
  const {weights,total}=partyInitiativeWeights(actors);
  const remaining=actors.map((actor,i)=>({actor,weight:weights[i]}));
  const initiative=[],order=[];
  let totalWeight=total,used=0;
  while (remaining.length>1) {
    if (used===tape.length) return Object.freeze({complete:false});
    const roll=tape[used++];
    if (!Number.isFinite(roll) || roll<0 || roll>=1) throw new Error('Invalid party initiative tape');
    const point=roll*totalWeight;
    let index=0,start=0;
    while (point>=start+remaining[index].weight) start+=remaining[index++].weight;
    const {actor,weight}=remaining[index];
    initiative.push({type:'weighted_draw',actorId:actor.actorId,side:actor.side,slot:actor.slot,
      candidates:remaining.map(entry=>({actorId:entry.actor.actorId,weight:entry.weight})),
      weight,totalWeight,roll,point,intervalStart:start,intervalEnd:start+weight});
    order.push(actor);
    remaining.splice(index,1);
    totalWeight-=weight;
  }
  if (remaining.length) order.push(remaining[0].actor);
  if (used!==tape.length) throw new Error('Unused party initiative tape');
  return copyFormationData({complete:true,initiative,order});
}

// Detached party Attack history only. These functions never inspect live combat,
// invoke the scheduler/planner, or apply combat arithmetic. Reels are read-only
// historical data; the weak set accepts only reels built by this validator.
const partyAttackPlayback = (() => {
  const reels=new WeakSet();
  const actionKeys=['actorId','targetId','side','slot','spd'];
  const partyKeys=['characterId','slot','name','maxHp','atk','def','spd','instanceId','hp','statuses'];
  const enemyKeys=['id','name','hp','maxHp','atk','def','spd','xp','goldMin','goldMax',
    'instanceId','slot','observeCount','escapeUnlocked'];
  const drawKeys=['type','actorId','side','slot','candidates','weight','totalWeight','roll','point','intervalStart','intervalEnd'];
  const fail=()=>{throw new Error('Invalid party Attack playback history');};
  const safe=n=>Number.isSafeInteger(n)&&n>=0;
  const hp=(n,max)=>safe(n)&&n<=max;
  const keys=(value,allowed)=>{
    if (!value || typeof value!=='object' || Array.isArray(value) ||
        Reflect.ownKeys(value).length!==allowed.length || allowed.some(key=>!Object.hasOwn(value,key))) fail();
  };
  const list=(value,min,max)=>{if(!Array.isArray(value)||value.length<min||value.length>max)fail();};
  // Authentic scheduler results are deeply frozen trees. Requiring that shape
  // rejects live writable records without consulting live state. Inspect data
  // descriptors before copying: no getters, callbacks, prototypes or cycles.
  const detach=source=>{
    const seen=new WeakSet();
    const visit=(value,depth=0)=>{
      if (value===null || ['string','boolean'].includes(typeof value)) return;
      if (typeof value==='number' && Number.isFinite(value)) return;
      if (!value || typeof value!=='object' || depth>12 || seen.has(value) || !Object.isFrozen(value) ||
          ![Object.getPrototypeOf({}),Object.getPrototypeOf([]),null].includes(Object.getPrototypeOf(value))) fail();
      seen.add(value);
      const fields=Object.getOwnPropertyDescriptors(value);
      for (const key of Reflect.ownKeys(fields)) {
        if (typeof key!=='string' || !Object.hasOwn(fields[key],'value')) fail();
        visit(fields[key].value,depth+1);
      }
    };
    visit(source);
    try {return copyFormationData(source);} catch (_) {fail();}
  };
  const create=source=>{
    const result=detach(source);
    keys(result,['round','command','initiative','order','events','outcome','party','enemies']);
    if (!safe(result.round)||result.round===0||!['ongoing','victory','defeat'].includes(result.outcome)) fail();
    list(result.party,1,3);list(result.enemies,1,3);
    const participants=new Map(),characters=new Set();
    for (const [side,members,fields] of [['ally',result.party,partyKeys],['enemy',result.enemies,enemyKeys]]) {
      members.forEach((member,slot)=>{
        keys(member,fields);
        const prefix=side==='ally'?'combat_party_':'combat_enemy_';
        if (typeof member.instanceId!=='string' || !member.instanceId.startsWith(prefix) ||
            !/^[1-9]\d*$/.test(member.instanceId.slice(prefix.length)) ||
            !Number.isSafeInteger(Number(member.instanceId.slice(prefix.length))) ||
            participants.has(member.instanceId) || member.slot!==slot || typeof member.name!=='string' ||
            !['hp','maxHp','atk','def','spd'].every(key=>safe(member[key])) ||
            member.maxHp===0 || !hp(member.hp,member.maxHp)) fail();
        if (side==='ally') {
          if (typeof member.characterId!=='string' || !/^[a-z][a-z0-9_]*$/.test(member.characterId) ||
              member.characterId==='player' || characters.has(member.characterId) || !member.name.trim()) fail();
          list(member.statuses,0,0);characters.add(member.characterId);
        } else if (!canonicalEnemyIsCompatible(ENEMY_TEMPLATE_REGISTRY[member.id]) ||
            !['xp','goldMin','goldMax','observeCount'].every(key=>safe(member[key])) || member.escapeUnlocked!==false) fail();
        participants.set(member.instanceId,{side,member});
      });
    }
    const action=value=>{
      const actor=participants.get(value.actorId),target=participants.get(value.targetId);
      if (typeof value.actorId!=='string' || typeof value.targetId!=='string' || !actor || !target ||
          actor.side===target.side || value.side!==actor.side || value.slot!==actor.member.slot ||
          !safe(value.spd) || (value.side==='ally'&&value.spd!==Math.max(1,actor.member.spd))) fail();
    };
    keys(result.command,['type','allyActions','enemyActions']);
    if (result.command.type!=='attack-round') fail();
    const commands=[];
    for (const [side,values] of [['ally',result.command.allyActions],['enemy',result.command.enemyActions]]) {
      list(values,1,3);let previous=-1;
      for(const value of values) {
        keys(value,['actorId','targetId']);
        const actor=participants.get(value.actorId),target=participants.get(value.targetId);
        if (typeof value.actorId!=='string' || typeof value.targetId!=='string' || !actor || !target ||
            actor.side!==side || target.side===side || actor.member.slot<=previous) fail();
        previous=actor.member.slot;commands.push(value);
      }
    }
    list(result.order,commands.length,commands.length);
    const planned=new Map();
    for(const value of result.order) {
      keys(value,actionKeys);action(value);
      const command=commands.find(c=>c.actorId===value.actorId);
      if (!command || command.targetId!==value.targetId || planned.has(value.actorId)) fail();
      planned.set(value.actorId,value);
    }
    // Audit declared weighted intervals against the historical order. Never
    // reroll initiative or use the rolls to construct/reorder actions.
    list(result.initiative,result.order.length-1,result.order.length-1);
    const remaining=commands.map(c=>c.actorId);
    result.initiative.forEach((draw,index)=>{
      keys(draw,drawKeys);
      if (draw.type!=='weighted_draw' || draw.actorId!==result.order[index].actorId ||
          draw.side!==result.order[index].side || draw.slot!==result.order[index].slot ||
          !Number.isFinite(draw.roll) || draw.roll<0 || draw.roll>=1) fail();
      list(draw.candidates,remaining.length,remaining.length);
      let total=0,start=0,selectedWeight=0;
      draw.candidates.forEach((candidate,i)=>{
        keys(candidate,['actorId','weight']);
        const weight=Math.max(1,planned.get(remaining[i]).spd);
        if (candidate.actorId!==remaining[i] || candidate.weight!==weight) fail();
        if (candidate.actorId===draw.actorId) {start=total;selectedWeight=weight;}
        total+=weight;if(!safe(total))fail();
      });
      if (!selectedWeight || draw.weight!==selectedWeight || draw.totalWeight!==total ||
          draw.intervalStart!==start || draw.intervalEnd!==start+selectedWeight ||
          draw.point!==draw.roll*total || draw.point<start || draw.point>=start+selectedWeight) fail();
      remaining.splice(remaining.indexOf(draw.actorId),1);
    });
    if (remaining.length!==1 || remaining[0]!==result.order.at(-1).actorId) fail();
    list(result.events,2,result.order.length+1);
    const events=result.events;
    events.forEach((event,index)=>{
      if (!event || typeof event!=='object' || Array.isArray(event)) fail();
      if (event.type==='round_end') {
        keys(event,['type','roundBefore','roundAfter','outcome']);
        if (index!==events.length-1 || event.roundBefore!==result.round-1 ||
            event.roundAfter!==result.round || event.outcome!==result.outcome) fail();
        return;
      }
      const extra=event.type==='attack'?['attemptedDamage','appliedDamage','critical','evaded','hpBefore','hpAfter']:
        ['skip','cancel'].includes(event.type)?['reason']:null;
      if (!extra || index>=result.order.length) fail();
      keys(event,['type',...actionKeys,...extra]);action(event);
      if (actionKeys.some(key=>event[key]!==result.order[index][key])) fail();
      if (event.type==='attack') {
        const max=participants.get(event.targetId).member.maxHp;
        if (!hp(event.hpBefore,max)||event.hpBefore===0||!hp(event.hpAfter,max)||event.hpAfter>event.hpBefore ||
            !safe(event.attemptedDamage)||event.attemptedDamage===0||!safe(event.appliedDamage) ||
            typeof event.critical!=='boolean'||typeof event.evaded!=='boolean' ||
            event.appliedDamage!==event.hpBefore-event.hpAfter ||
            event.hpAfter!==Math.max(0,event.hpBefore-(event.evaded?0:event.attemptedDamage))) fail();
      } else if (event.reason!==(event.type==='skip'?'actor_dead':'target_dead')) fail();
    });
    if (events.at(-1).type!=='round_end' ||
        (result.outcome==='ongoing'&&events.length!==result.order.length+1)) fail();
    const finalHp=new Map([...participants].map(([id,{member}])=>[id,member.hp]));
    const projectedHp=new Map(finalHp);
    for(let i=events.length-1;i>=0;i--) {
      const event=events[i];if(event.type!=='attack')continue;
      if(projectedHp.get(event.targetId)!==event.hpAfter)fail();
      projectedHp.set(event.targetId,event.hpBefore);
    }
    const outcome=()=>partyTerminalOutcome(result.party,result.enemies,m=>projectedHp.get(m.instanceId));
    if(outcome()!=='ongoing')fail();
    const living=[...result.party,...result.enemies].filter(m=>projectedHp.get(m.instanceId)>0);
    if(living.length!==commands.length || living.some((m,i)=>commands[i].actorId!==m.instanceId) ||
        commands.some(c=>projectedHp.get(c.targetId)===0))fail();
    let visibleOutcome='ongoing',completedRounds=result.round-1;
    const frames=[];
    const frame=(index,event)=>Object.freeze({frameIndex:index,eventIndex:index-1,currentEvent:event,
      party:Object.freeze(result.party.map(m=>Object.freeze({...m,side:'ally',hp:projectedHp.get(m.instanceId),
        alive:projectedHp.get(m.instanceId)>0,defeated:projectedHp.get(m.instanceId)===0}))),
      enemies:Object.freeze(result.enemies.map(m=>Object.freeze({...m,side:'enemy',hp:projectedHp.get(m.instanceId),
        alive:projectedHp.get(m.instanceId)>0,defeated:projectedHp.get(m.instanceId)===0}))),
      complete:index===events.length,outcome:visibleOutcome,completedRounds});
    frames.push(frame(0,null));
    events.forEach((event,index)=>{
      if(event.type==='round_end') {
        if(outcome()!==event.outcome)fail();
        visibleOutcome=event.outcome;completedRounds=event.roundAfter;
      } else {
        if(outcome()!=='ongoing')fail();
        const actorHp=projectedHp.get(event.actorId),targetHp=projectedHp.get(event.targetId);
        if(event.type==='attack') {
          if(actorHp===0||targetHp!==event.hpBefore)fail();
          projectedHp.set(event.targetId,event.hpAfter);
        } else if(event.type==='skip') {if(actorHp!==0)fail();}
        else if(actorHp===0||targetHp!==0)fail();
      }
      frames.push(frame(index+1,event));
    });
    if([...finalHp].some(([id,hp])=>projectedHp.get(id)!==hp))fail();
    const reel=Object.freeze({round:result.round,command:result.command,initiative:result.initiative,order:result.order,
      eventCount:events.length,frameCount:frames.length,frames:Object.freeze(frames)});
    reels.add(reel);return reel;
  };
  const project=(reel,index)=>{
    if (!reels.has(reel)) fail();
    if (!Number.isSafeInteger(index)||index<0||index>=reel.frameCount) throw new RangeError('Party playback frame index out of bounds');
    return reel.frames[index];
  };
  return Object.freeze({create,project});
})();

// Detached generalized history. Item vocabulary is captured once for identity,
// category and ownership checks. Item amounts come from recorded transitions;
// exceptional attack witnesses are checked by captured pure numeric validators.
// Frame projection never executes actions, formulas or RNG.
const partyCommandPlayback = (() => {
  // Capture pure numeric validators once. Reels/projectors never call the live
  // resolver, AI, mutable formulas or RNG; validation checks recorded witnesses.
  const witnessDamage=attackDamageNumbers,witnessMitigation=playerIncomingMitigation,witnessEvasion=evadeChance,
    witnessAccuracy=resonanceAccuracyEvasion,witnessAccuracyExpiry=resonanceAccuracyExpiry,
    witnessResonanceDamage=resonanceDamageAmount,witnessResonancePlanSpeed=resonancePlanSpeed,
    witnessResonancePlansActor=resonancePlansActor,witnessResonanceConsents=validateResonanceConsents;
  const reels=new WeakSet(),gearSlots=['weapon','armor','shield','accessory'];
  const itemKinds=Object.freeze(Object.fromEntries(Object.entries(ITEM_REGISTRY).map(([id,item])=>[id,Object.freeze({
    sexBane:item.sexBane||null,key:item.keyItem===true,slot:gearSlots.includes(item.type)?item.type:null,
    effect:item.escapeEnemyId?'escape':item.sexBane?'reagent':item.type==='potion'?(item.curesPoison||item.curesCursed?'cure':'heal'):
      item.type==='buff'?(item.randomStatBoost?'growth':'evade'):item.type==='throwable'?(item.fuse?'bomb':item.targetsAll?'damage_all':'damage'):
      item.type==='stun'?'stun':gearSlots.includes(item.type)?'equip':item.type==='bait'?'nothing':item.type==='component'?'component':item.type==='field'?'field':null,
    cures:Object.freeze(['poison','cursed'].filter(s=>s==='poison'?item.curesPoison:item.curesCursed)),mud:item.causesMuddied===true,
    preventsCursed:item.preventsCursed===true,preventsPoison:item.preventsPoison===true,bonus:item.bonus||0,
  })])));
  const fail=()=>{throw new Error('Invalid party command playback history');};
  const safe=n=>Number.isSafeInteger(n)&&n>=0;
  const roll=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<1;
  const bool=n=>typeof n==='boolean';
  const list=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>{if(!Array.isArray(v)||v.length<min||v.length>max)fail();};
  const keys=(v,names)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Reflect.ownKeys(v).length!==names.length||names.some(k=>!Object.hasOwn(v,k)))fail();};
  const same=(a,b)=>{
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&ak.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
  };
  const equal=(a,b)=>{if(!same(a,b))fail();};
  const clone=v=>{if(!v||typeof v!=='object')return v;if(Array.isArray(v))return v.map(clone);const out={};for(const k of Object.keys(v))out[k]=clone(v[k]);return out;};
  const detach=source=>{
    const seen=new WeakSet();
    const visit=(v,depth=0)=>{
      if(v===null||['string','boolean'].includes(typeof v)||typeof v==='number'&&Number.isFinite(v))return;
      if(!v||typeof v!=='object'||depth>16||seen.has(v)||!Object.isFrozen(v)||
          ![Object.getPrototypeOf({}),Object.getPrototypeOf([]),null].includes(Object.getPrototypeOf(v)))fail();
      seen.add(v);const props=Object.getOwnPropertyDescriptors(v);
      for(const k of Reflect.ownKeys(props)){if(typeof k!=='string'||!Object.hasOwn(props[k],'value'))fail();visit(props[k].value,depth+1);}
    };
    visit(source);try{return copyFormationData(source);}catch(_){fail();}
  };
  const spec=id=>{if(typeof id!=='string'||!Object.hasOwn(itemKinds,id)||itemKinds[id].key||!itemKinds[id].effect)fail();return itemKinds[id];};
  const partyKeys=['characterId','slot','name','maxHp','atk','def','spd','instanceId','hp','statuses','side','effective'];
  const enemyKeys=['id','name','hp','maxHp','atk','def','spd','xp','goldMin','goldMax','instanceId','slot','observeCount','escapeUnlocked','isBoss','side'];
  const planKeys=['actorId','targetId','side','slot','spd','commandType'];
  const eventKeys={attack:[...planKeys,'attemptedDamage','appliedDamage','critical','evaded','hpBefore','hpAfter'],
    item:[...planKeys,'itemId','effect','consumed','before','after'],equipment:[...planKeys,'itemId','effect','consumed','before','after'],
    observe:[...planKeys,'countBefore','countAfter','escapeBefore','escapeAfter','lines'],run:[...planKeys,'allowed','opponentId','chance','roll','success'],
    skip:[...planKeys,'reason'],cancel:[...planKeys,'reason'],
    curse_check:['actorId','targetId','side','slot','status','round','chance','roll','fumbled'],
    slither_sample:['actorId','side','slot','status','round','commandType','roll','speedBefore','speedAfter'],
    status:['targetId','statusesBefore','statusesAfter','sourceId','itemId'],effect:['sourceId','targetId','itemId','effectsBefore','effectsAfter'],
    delayed_effect_tick:['effect','ownerId','targetId','before','after','attemptedDamage','appliedDamage','hpBefore','hpAfter'],
    resonance:[...planKeys,'techniqueId','techniqueName','participantIds','attemptedHealing','appliedHealing','hpBefore','hpAfter'],
    resonance_accuracy:[...planKeys,'techniqueId','techniqueName','participantIds','before','after'],
    resonance_accuracy_end:['actorId','before','reason'],
    resonance_damage:[...planKeys,'techniqueId','techniqueName','participantIds','elements','power','defense','attemptedDamage','appliedDamage','hpBefore','hpAfter'],
    resonance_damage_all:[...planKeys,'techniqueId','techniqueName','participantIds','elements','power','targetIds','hits'],
    resonance_cancel:[...planKeys,'techniqueId','participantIds','reason','unavailableId'],
    strain:['actorId','before','after','appliedRoundBefore','appliedRoundAfter','reason'],
    brace_check:['actorId','chance','roll','selected','before','after'],
    brace:[...planKeys,'active'],brace_end:['actorId','before','after','reason'],
    enemy_effect_check:['actorId','targetId','capability','chance','roll','triggered'],
    enemy_status:['actorId','targetId','capability','status','blocked','blocker','statusesBefore','statusesAfter'],
    enemy_shard_burst:['actorId','targetId','capability','wardItem','warded','damageRoll','attemptedDamage','appliedDamage','hpBefore','hpAfter'],
    enemy_corrosion:['actorId','targetId','capability','before','after','cap'],
    counter_check:['actorId','targetId','chance','roll','triggered'],
    counterattack:['actorId','targetId','rolls','defense','critical','evasionChance','evaded','attemptedDamage','appliedDamage','hpBefore','hpAfter'],
    fen_effect:['phase','actorId','round','messages','hits','before','after'],
    ruins_action_check:['actorId','chance','roll','selected'],
    ruins_action:[...planKeys,'role','damageRoll','evasionRoll','chance','attemptedDamage','evaded','hpBefore','hpAfter','appliedDamage'],
    vital_strike:[...planKeys,'attackName','strikeRoll','evasionRoll','chance','attemptedDamage','evaded','hpBefore','hpAfter','appliedDamage'],
    swallow:['actorId','round','deadline','hits'],
    regeneration:['actorId','round','amount','hpBefore','hpAfter','before','after'],
    theft:['actorId','targetId','round','roll','attemptedGold','amount','goldBefore','goldAfter'],
    gold_recovered:['actorId','amount','goldBefore','goldAfter'],departure:['actorId','round','stolenRound','stolenGold'],
    outcome:['outcome'],round_end:['roundBefore','roundAfter','outcome','effectsBefore','effectsAfter']};
  const statusList=v=>{list(v,0,FORMATION_PLAYER_STATUSES.length);if(v.some(s=>!FORMATION_PLAYER_STATUSES.includes(s))||new Set(v).size!==v.length)fail();};
  const create=source=>{
    const r=detach(source);keys(r,['round','command','initiative','order','events','outcome','before','after','party','enemies']);
    if(!safe(r.round)||!r.round||!['ongoing','victory','defeat','escape'].includes(r.outcome))fail();
    const snapshot=(s,maxRound,intermediate=false)=>{
      keys(s,['party','enemies','inventory','equipment','effects','escapePolicy','bossLocked',...(Object.hasOwn(s,'gold')?['gold']:[]),...(Object.hasOwn(s,'resonance')?['resonance']:[])]);list(s.party,1,3);list(s.enemies,1,3);
      list(s.inventory);s.inventory.forEach(spec);list(s.equipment,s.party.length,s.party.length);list(s.effects,s.party.length,s.party.length);
      if(!['blocked','fastest_living','ignore_boss','observe_gated'].includes(s.escapePolicy)||!bool(s.bossLocked)||Object.hasOwn(s,'gold')&&!safe(s.gold))fail();
      const ids=new Set(),authored=new Set();
      for(const [side,group,fields]of [['ally',s.party,partyKeys],['enemy',s.enemies,enemyKeys]])group.forEach((m,slot)=>{
        const registered=side==='enemy'?ENEMY_TEMPLATE_REGISTRY[m.id]:null;
        const template=m.origin?canonicalEnemyRecords.history(m.origin):registered;
        if(m.origin&&(side!=='enemy'||['id','name','maxHp','atk','def','spd','xp','goldMin','goldMax'].some(k=>m[k]!==template[k])))fail();
        const unusual=side==='enemy'?canonicalUnusualEnemySeed(registered):null;
        const mechanicFields=side==='enemy'?Object.keys(ENEMY_TEMPLATE_FIELD_CAPABILITIES).filter(key=>
          !['runLock','guaranteedDrop'].includes(key)&&Object.hasOwn(template||{},key)&&
          ENEMY_CAPABILITY_DEFINITIONS[ENEMY_TEMPLATE_FIELD_CAPABILITIES[key]].canonical):[];
        const hasBrace=mechanicFields.includes('defendChance');
        keys(m,[...fields,...mechanicFields,...(hasBrace?['braced']:[]),...(m.origin?['origin']:[]),...(unusual?['unusual']:[]),...(Object.hasOwn(m,'accuracyEffect')?['accuracyEffect']:[])]);
        if(Object.hasOwn(m,'accuracyEffect')){
          const a=m.accuracyEffect;keys(a,['techniqueId','appliedRound','expiresRound']);const tech=resonanceTechnique(a.techniqueId);
          if(side!=='enemy'||tech.effect!=='accuracy_down'||!safe(a.appliedRound)||!a.appliedRound||a.appliedRound>maxRound||
            !safe(a.expiresRound)||a.expiresRound<maxRound||!intermediate&&a.expiresRound===maxRound||a.expiresRound<a.appliedRound||a.expiresRound>a.appliedRound+tech.rounds)fail();
        }
        if(unusual){keys(m.unusual,Object.keys(unusual));const u=m.unusual;
          if(u.fen)fenCombat.validate(u.fen,s,maxRound);
          if(Object.hasOwn(u,'healingSuppressed')&&(!bool(u.healingSuppressed)||!safe(u.suppressedRound)||u.suppressedRound>maxRound||u.healingSuppressed!==!!u.suppressedRound))fail();
          if(Object.hasOwn(u,'stolenGold')&&(!safe(s.gold)||!safe(u.stolenGold)||!safe(u.stolenRound)||u.stolenRound>maxRound||!bool(u.departed)||
            !u.stolenRound&&(u.stolenGold!==0||u.departed)||u.departed&&u.stolenRound>=maxRound))fail();
        }
        if(mechanicFields.some(key=>m[key]!==template[key])||hasBrace&&!bool(m.braced))fail();
        const prefix=side==='ally'?'combat_party_':'combat_enemy_',suffix=typeof m.instanceId==='string'?m.instanceId.slice(prefix.length):'';
        if(m.side!==side||m.slot!==slot||typeof m.name!=='string'||!m.name.trim()||typeof m.instanceId!=='string'||!m.instanceId.startsWith(prefix)||
            !/^[1-9]\d*$/.test(suffix)||!Number.isSafeInteger(Number(suffix))||ids.has(m.instanceId)||!['hp','maxHp','atk','def','spd'].every(k=>safe(m[k]))||!m.maxHp||m.hp>m.maxHp)fail();
        ids.add(m.instanceId);
        if(side==='ally'){
          if(typeof m.characterId!=='string'||! /^[a-z][a-z0-9_]*$/.test(m.characterId)||m.characterId==='player'||authored.has(m.characterId))fail();authored.add(m.characterId);statusList(m.statuses);
          keys(m.effective,['atk','def','spd','defenseCapBypass','evadeAll']);if(!['atk','def','spd'].every(k=>safe(m.effective[k]))||!m.effective.spd||!bool(m.effective.defenseCapBypass)||!bool(m.effective.evadeAll))fail();
        }else if(!canonicalEnemyIsCompatible(ENEMY_TEMPLATE_REGISTRY[m.id])||!['xp','goldMin','goldMax','observeCount'].every(k=>safe(m[k]))||m.escapeUnlocked!==false||!bool(m.isBoss))fail();
      });
      if(s.bossLocked!==s.enemies.some(m=>m.isBoss))fail();
      if(Object.hasOwn(s,'resonance')){
        list(s.resonance,s.party.length,s.party.length);const characters=new Set();
        s.resonance.forEach((c,i)=>{
          keys(c,['actorId','characterId','rareBorn','affinity','strain','appliedRound',...(Object.hasOwn(c,'source')?['source']:[]),...(Object.hasOwn(c,'level')?['level']:[])]);
          if(c.actorId!==s.party[i].instanceId||typeof c.characterId!=='string'||! /^[a-z][a-z0-9_]*$/.test(c.characterId)||characters.has(c.characterId)||
              !(c.source==='story'?[c.characterId]:[c.characterId,c.characterId+'_lab']).includes(s.party[i].characterId)||!bool(c.rareBorn)||
              (c.rareBorn?!(c.source==='story'?['bloommarked','voidborn','prismborn']:['bloommarked']).includes(c.affinity):c.affinity!==null||c.strain!==0)||
              !safe(c.strain)||!safe(c.appliedRound)||c.appliedRound>maxRound||(!c.strain)!==(!c.appliedRound))fail();
          const authored=resonanceCapabilityBinding(s.party[i],{slot:i,characterId:c.characterId,...(Object.hasOwn(c,'source')?{source:c.source}:{}),...(Object.hasOwn(c,'level')?{level:c.level}:{})},i,c.source==='story');
          if(c.rareBorn!==authored.rareBorn||c.affinity!==authored.affinity)fail();
          characters.add(c.characterId);
        });
      }
      s.party.forEach((m,slot)=>{
        const gear=s.equipment[slot],f=s.effects[slot];keys(gear,['actorId',...gearSlots]);if(gear.actorId!==m.instanceId)fail();
        for(const k of gearSlots)if(gear[k]!==null&&spec(gear[k]).slot!==k)fail();
        keys(f,['actorId','evadeTurns','evadeAppliedRound','bomb',...(Object.hasOwn(f,'slither')?['slither']:[]),
          ...(Object.hasOwn(f,'corrosion')?['corrosion']:[]),...(Object.hasOwn(f,'tonic')?['tonic']:[])]);
        if(f.tonic){keys(f.tonic,['atk','def','spd']);if(!Object.values(f.tonic).every(safe))fail();}
        if(f.actorId!==m.instanceId||!safe(f.evadeTurns)||!safe(f.evadeAppliedRound)||f.evadeAppliedRound>maxRound||(f.evadeTurns>0&&f.evadeAppliedRound===0))fail();
        if(Object.hasOwn(f,'corrosion')&&(!safe(f.corrosion)||f.corrosion<1||f.corrosion>6))fail();
        if(f.bomb!==null){keys(f.bomb,['targetId','fuse','damage','ignoresDef','appliedRound']);const b=f.bomb;
          if(!s.enemies.some(e=>e.instanceId===b.targetId)||!safe(b.fuse)||!b.fuse||!safe(b.damage)||!bool(b.ignoresDef)||!safe(b.appliedRound)||!b.appliedRound||b.appliedRound>maxRound)fail();}
        if(m.statuses.includes('slither')){
          keys(f.slither,['speed','round','roll','source']);const v=f.slither;
          if(!safe(v.speed)||v.speed<1||v.speed>20||m.effective.spd!==fenCombat.speed(s.enemies,m.instanceId,v.speed)||!safe(v.round)||v.round>maxRound||
              (v.source==='prepared'?v.round!==0||v.roll!==null:!['attack','observe','inflicted'].includes(v.source)||!v.round||!roll(v.roll)||v.speed!==Math.floor(v.roll*20)+1))fail();
        }else if(Object.hasOwn(f,'slither'))fail();
      });
    };
    snapshot(r.before,r.round-1);snapshot(r.after,r.round);equal(r.party,r.after.party);equal(r.enemies,r.after.enemies);
    if([...r.before.enemies,...r.after.enemies].some(m=>m.braced===true))fail();
    const membership=s=>({party:s.party.map(({hp,statuses,effective,...m})=>m),enemies:s.enemies.map(({hp,observeCount,braced,unusual,accuracyEffect,...m})=>m),escapePolicy:s.escapePolicy,bossLocked:s.bossLocked,...(s.resonance?{resonance:s.resonance.map(({strain,appliedRound,...c})=>c)}:{})});
    const fixed=membership(r.before);equal(membership(r.after),fixed);
    let state=clone(r.before),revealed='ongoing',completed=r.round-1,index=0;
    const statusApplications=state.party.map(()=>Object.create(null));
    const member=id=>[...state.party,...state.enemies].find(m=>m.instanceId===id);
    const available=m=>m.hp>0&&!m.unusual?.departed;
    const outcome=()=>partyTerminalOutcome(state.party,state.enemies,m=>m.hp,available);
    if(outcome()!=='ongoing')fail();
    keys(r.command,['type','allyActions','enemyActions']);if(r.command.type!=='party-round')fail();
    list(r.command.allyActions,1,3);list(r.command.enemyActions,1,3);
    const reservations=new Map(),commands=[];
    for(const [side,actions]of [['ally',r.command.allyActions],['enemy',r.command.enemyActions]]){
      const living=(side==='ally'?state.party:state.enemies).filter(available);let previous=-1;
      const covered=new Set();
      for(const a of actions){
        const kind=side==='enemy'?(a.brace?.selected?'brace':'attack'):a.type,info=kind==='item'?spec(a.itemId):null;
        keys(a,side==='enemy'?['actorId','targetId',...(Object.hasOwn(a,'brace')?['brace']:[]),...(Object.hasOwn(a,'ruins')?['ruins']:[])]:kind==='resonance'?['type','actorId','techniqueId',resonanceTechnique(Object.getOwnPropertyDescriptor(a,'techniqueId')?.value).target==='all_living_enemies'?'targetIds':'targetId','participantIds']:kind==='run'?['type','actorId']:['attack','observe'].includes(kind)?['type','actorId','targetId']:
          kind==='item'?['type','actorId','itemId',...(info.effect==='damage_all'?[]:['targetId'])]:[]);
        const actor=member(a.actorId),target=member(a.targetId);
        if(!actor||!actor.hp||actor.side!==side||actor.slot<=previous)fail();previous=actor.slot;
        if(side==='enemy'){
          const trick=canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[actor.id]).ruins_action;
          if(Object.hasOwn(a,'ruins')!==!!trick)fail();
          if(trick){keys(a.ruins,['chance','roll','selected']);const t=a.ruins;if(t.chance!==trick.chance||!roll(t.roll)||t.selected!==(t.roll<t.chance))fail();}
          const eligible=!a.ruins?.selected&&actor.defendChance>0&&r.command.allyActions.some(c=>c.type==='attack'&&c.targetId===a.actorId);
          if(Object.hasOwn(a,'brace')!==eligible)fail();
          if(eligible){keys(a.brace,['chance','roll','selected']);const b=a.brace;
            if(b.chance!==actor.defendChance||!roll(b.roll)||b.selected!==(b.roll<b.chance))fail();}
          if(kind==='brace'&&a.targetId!==null)fail();
        }
        let ids=[a.actorId];
        if(kind==='resonance'){
          const tech=resonanceTechnique(a.techniqueId),participants=resonanceParticipants(tech,state.party,state.resonance);
          list(a.participantIds,tech.participants.length,tech.participants.length);ids=a.participantIds;
          if(side!=='ally'||!state.resonance||participants.some(m=>!m||!partyActorCanAct(m,state.party))||
              !ids.includes(actor.instanceId)||
              ids.some(id=>!state.resonance.some(c=>c.actorId===id&&c.strain===0))||
              tech.target!=='all_living_enemies'&&!resonanceTargetEligible(tech,target,target?.side))fail();
          if(tech.target==='all_living_enemies'){
            list(a.targetIds,1,3);equal(a.targetIds,state.enemies.filter(available).map(e=>e.instanceId));
          }
          equal(ids,participants.map(m=>m.instanceId));
        }
        if(covered.has(a.actorId))fail();covered.add(a.actorId);
        if(kind!=='run'&&kind!=='resonance'&&kind!=='brace'&&info?.effect!=='damage_all'){
          if(!target||!available(target))fail();const friendly=info&&['heal','cure','evade','growth','equip','nothing'].includes(info.effect);
          if(friendly?target.side!==side:target.side===side)fail();
          if(info&&['equip','nothing'].includes(info.effect)&&target!==actor)fail();
        }
        if(['component','field'].includes(info?.effect))fail();
        const cost=side!=='ally'?null:kind==='item'?{itemId:a.itemId,quantity:1}:
          kind==='resonance'&&witnessResonancePlansActor(a,state.resonance)?resonanceTechnique(a.techniqueId).reagentCost:null;
        if(cost)reservations.set(cost.itemId,(reservations.get(cost.itemId)||0)+cost.quantity);
        if(side==='enemy'||witnessResonancePlansActor(a,state.resonance))commands.push({command:a,actorId:a.actorId,targetId:a.targetId??null,side,slot:actor.slot,commandType:kind});
      }
      equal([...covered].sort(),living.map(m=>m.instanceId).sort());
    }
    witnessResonanceConsents(r.command.allyActions);
    const fenPairs=fenCombat.pairs(state);
    commands.splice(0,commands.length,...fenCombat.plan(commands,state));
    commands.sort((a,b)=>a.side===b.side?a.slot-b.slot:a.side==='ally'?-1:1);
    for(const[id,n]of reservations)if(state.inventory.filter(x=>x===id).length<n)fail();
    list(r.events,2);r.events.forEach(e=>{if(!e||!Object.hasOwn(eventKeys,e.type))fail();
      keys(e,['type',...eventKeys[e.type],...(e.type==='item'&&e.effect==='growth'?['growth']:[]),...(e.type==='attack'&&Object.hasOwn(e,'brace')?['brace']:[]),
        ...(e.type==='attack'&&Object.hasOwn(e,'accuracy')?['accuracy']:[]),
        ...(['resonance','resonance_damage','resonance_damage_all','resonance_accuracy'].includes(e.type)&&Object.hasOwn(e,'reagent')?['reagent']:[]),
        ...(e.type==='enemy_status'&&Object.hasOwn(e,'slither')?['slither']:[]),...(e.type==='attack'&&Object.hasOwn(e,'armor')?['armor']:[])]);});
    const frames=[];
    const frame=(event=null)=>copyFormationData({round:r.round,command:r.command,frameIndex:index,eventIndex:index-1,currentEvent:event,
      party:state.party.map(m=>({...m,alive:m.hp>0,defeated:m.hp===0})),enemies:state.enemies.map(m=>({...m,alive:available(m),defeated:m.hp===0})),
      inventory:state.inventory,...(Object.hasOwn(state,'gold')?{gold:state.gold}:{}),equipment:state.equipment,effects:state.effects,escapePolicy:state.escapePolicy,bossLocked:state.bossLocked,
      complete:index===r.events.length&&event?.type==='round_end',outcome:revealed,completedRounds:completed,...(state.resonance?{resonance:state.resonance}:{})});
    frames.push(frame());
    const take=type=>{const e=r.events[index];if(!e||e.type!==type)fail();return e;};
    const push=e=>{index++;frames.push(frame(e));};
    // The recorded decision protects the whole melee exchange, including hits
    // before the enemy's scheduled (non-attacking) action. Never reroll its AI.
    for(const a of r.command.enemyActions)if(a.ruins){const e=take('ruins_action_check');equal(e,{type:'ruins_action_check',actorId:a.actorId,...a.ruins});push(e);}
    for(const a of r.command.enemyActions)if(a.brace){
      const e=take('brace_check'),m=member(a.actorId);
      equal(e,{type:'brace_check',actorId:a.actorId,...a.brace,before:false,after:a.brace.selected});
      if(m.braced!==false)fail();m.braced=e.after;push(e);
    }
    // All living Attack/Observe Slither samples are recorded before initiative.
    for(const c of commands.filter(c=>c.side==='ally'&&['attack','observe'].includes(c.commandType)&&member(c.actorId).statuses.includes('slither'))){
      const e=take('slither_sample'),m=member(c.actorId),f=state.effects[c.slot];
      if(e.actorId!==c.actorId||e.side!=='ally'||e.slot!==c.slot||e.status!=='slither'||e.round!==r.round||e.commandType!==c.commandType||
          !roll(e.roll)||e.speedBefore!==f.slither.speed||e.speedAfter!==Math.floor(e.roll*20)+1)fail();
      f.slither={speed:e.speedAfter,round:r.round,roll:e.roll,source:c.commandType};m.effective.spd=fenCombat.speed(state.enemies,m.instanceId,e.speedAfter);push(e);
    }
    list(r.order,commands.length,commands.length);const planned=new Map();
    for(const p of r.order){keys(p,planKeys);const c=commands.find(c=>c.actorId===p.actorId),m=member(p.actorId);
      if(!c||planned.has(p.actorId)||['targetId','side','slot','commandType'].some(k=>p[k]!==c[k])||p.spd!==(c.side==='ally'?witnessResonancePlanSpeed(c.command,state.party):(fenPairs.find(pair=>pair.actorId===m.instanceId)?.spd??m.spd)))fail();planned.set(p.actorId,p);}
    // Check recorded intervals and declared order, without invoking the planner.
    list(r.initiative,r.order.length-1,r.order.length-1);const remaining=commands.map(c=>c.actorId);
    r.initiative.forEach((d,i)=>{
      keys(d,['type','actorId','side','slot','candidates','weight','totalWeight','roll','point','intervalStart','intervalEnd']);
      const p=r.order[i];if(d.type!=='weighted_draw'||d.actorId!==p.actorId||d.side!==p.side||d.slot!==p.slot||!roll(d.roll))fail();
      list(d.candidates,remaining.length,remaining.length);let total=0,start=0,weight=0;
      d.candidates.forEach((v,j)=>{keys(v,['actorId','weight']);const w=Math.max(1,planned.get(remaining[j]).spd);
        if(v.actorId!==remaining[j]||v.weight!==w)fail();if(v.actorId===d.actorId){start=total;weight=w;}total+=w;if(!safe(total))fail();});
      if(!weight||d.weight!==weight||d.totalWeight!==total||d.intervalStart!==start||d.intervalEnd!==start+weight||d.point!==d.roll*total||d.point<start||d.point>=start+weight)fail();
      remaining.splice(remaining.indexOf(d.actorId),1);
    });
    equal(remaining,[r.order.at(-1).actorId]);
    const matching=(e,p)=>{if(planKeys.some(k=>e[k]!==p[k]))fail();};
    const damage=(e,t,mayEvade=false)=>{
      if(!safe(e.attemptedDamage)||!safe(e.appliedDamage)||!safe(e.hpBefore)||!safe(e.hpAfter)||e.hpBefore!==t.hp||e.hpAfter>t.maxHp||
          e.appliedDamage!==e.hpBefore-e.hpAfter||e.hpAfter!==Math.max(0,e.hpBefore-(mayEvade&&e.evaded?0:e.attemptedDamage)))fail();t.hp=e.hpAfter;
    };
    const itemEvent=(e,c,actor,target)=>{
      const info=spec(c.command.itemId);if(e.itemId!==c.command.itemId||e.effect!==info.effect||e.type!==(info.effect==='equip'?'equipment':'item')||e.consumed!==!['equip','nothing'].includes(info.effect))fail();
      snapshot(e.before,r.round,true);snapshot(e.after,r.round,true);equal(e.before,state);equal(membership(e.after),fixed);
      const expected=clone(state),a=expected.party[actor.slot],t=target?(target.side==='ally'?expected.party:expected.enemies)[target.slot]:null;
      const at=expected.inventory.indexOf(e.itemId);if(at<0)fail();if(e.consumed||info.effect==='equip')expected.inventory.splice(at,1);
      const afterTarget=target?(target.side==='ally'?e.after.party:e.after.enemies)[target.slot]:null;
      const copyEffective=allowed=>{
        for(const k of allowed)t.effective[k]=afterTarget.effective[k];
      };
      if(info.effect==='heal'){
        if(afterTarget.hp<t.hp)fail();t.hp=afterTarget.hp;
        if(!same(t.statuses,afterTarget.statuses)){
          if(!info.mud||t.statuses.includes('muddied'))fail();t.statuses.push('muddied');copyEffective(['def','spd']);
        }
      }else if(info.effect==='cure'){
        t.statuses=t.statuses.filter(s=>!info.cures.includes(s));
      }else if(info.effect==='growth'){
        if(!battleTonicValid(e.growth))fail();
        const f=expected.effects[target.slot];f.tonic={atk:0,def:0,spd:0,...f.tonic};f.tonic[e.growth.stat]+=e.growth.amount;
        const gear=expected.equipment[target.slot],bonus=k=>gear[k]===null?0:spec(gear[k]).bonus;
        t.effective.atk=t.atk+bonus('weapon')+f.tonic.atk;
        t.effective.def=Math.max(0,t.def+bonus('armor')+bonus('shield')+f.tonic.def-(t.statuses.includes('muddied')?1:0)-(f.corrosion||0));
        t.effective.spd=fenCombat.speed(expected.enemies,t.instanceId,t.statuses.includes('slither')?f.slither.speed:Math.max(1,t.spd+bonus('accessory')+f.tonic.spd-(t.statuses.includes('muddied')?2:0)));
      }else if(info.effect==='evade'){
        const f=e.after.effects[target.slot];if(!f.evadeTurns||f.evadeAppliedRound!==r.round)fail();
        expected.effects[target.slot].evadeTurns=f.evadeTurns;expected.effects[target.slot].evadeAppliedRound=f.evadeAppliedRound;
      }else if(info.effect==='bomb'){
        const b=e.after.effects[actor.slot].bomb;if(!b||b.targetId!==target.instanceId||b.appliedRound!==r.round)fail();expected.effects[actor.slot].bomb=clone(b);
      }else if(info.effect==='damage'){
        if(afterTarget.hp>t.hp)fail();t.hp=afterTarget.hp;
      }else if(info.effect==='damage_all'){
        expected.enemies.forEach((m,i)=>{const hp=e.after.enemies[i].hp;if(hp>m.hp)fail();m.hp=hp;});
      }else if(info.effect==='equip'){
        const gear=expected.equipment[actor.slot],old=gear[info.slot];if(old!==null)expected.inventory.push(old);gear[info.slot]=e.itemId;
        const allowed={weapon:['atk'],armor:['def','defenseCapBypass'],shield:['def'],accessory:['spd','evadeAll']}[info.slot];
        for(const k of allowed)a.effective[k]=e.after.party[actor.slot].effective[k];
      }
      if(info.effect==='reagent'&&t.sex===info.sexBane)t.hp=0;
      if(info.effect==='stun'&&t.regenPerTurn){t.unusual.healingSuppressed=true;t.unusual.suppressedRound=r.round;}
      if(fenCombat.enabled(expected))fenCombat.refresh(expected);
      equal(expected,e.after);state=clone(e.after);push(e);
      // Annotations refer to the same item transition; never apply it twice.
      for(const [slot,m]of e.before.party.entries())if(!same(m.statuses,e.after.party[slot].statuses)){
        const annotation=take('status');equal(annotation,{type:'status',targetId:m.instanceId,statusesBefore:m.statuses,statusesAfter:e.after.party[slot].statuses,sourceId:actor.instanceId,itemId:e.itemId});push(annotation);
      }
      if(['evade','bomb'].includes(info.effect)){
        const annotation=take('effect');equal(annotation,{type:'effect',sourceId:actor.instanceId,targetId:target.instanceId,itemId:e.itemId,effectsBefore:e.before.effects,effectsAfter:e.after.effects});push(annotation);
      }
    };
    const recoverGold=()=>{for(const m of state.enemies){if(m.hp!==0||!m.unusual?.stolenGold)continue;
      const e=take('gold_recovered'),amount=m.unusual.stolenGold;
      equal(e,{type:'gold_recovered',actorId:m.instanceId,amount,goldBefore:state.gold,goldAfter:state.gold+amount});
      if(!safe(e.goldAfter))fail();state.gold=e.goldAfter;m.unusual.stolenGold=0;push(e);
    }};
    const strain=(id,after,appliedRoundAfter,reason)=>{
      const cap=state.resonance?.find(c=>c.actorId===id);if(!cap)fail();
      const e=take('strain');equal(e,{type:'strain',actorId:id,before:cap.strain,after,appliedRoundBefore:cap.appliedRound,appliedRoundAfter,reason});
      cap.strain=after;cap.appliedRound=appliedRoundAfter;push(e);
    };
    const enemyEffects=(actor,target,attack)=>{
      if(actor.side!=='enemy'||attack.evaded||attack.appliedDamage<=0||target.hp===0)return;
      const mechanics=canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[actor.id]),gear=state.equipment[target.slot],effect=state.effects[target.slot];
      for(const capability of ['slither_on_hit','poison_spell','poison_on_hit','curse_on_hit','void_shard_burst','dazzle_on_hit','acid_corrosion']){
        const mechanic=mechanics[capability];if(!mechanic||target.hp===0)continue;
        const status={slither_on_hit:'slither',poison_spell:'poison',poison_on_hit:'poison',curse_on_hit:'cursed',dazzle_on_hit:'dazzled'}[capability];
        if(status&&target.statuses.includes(status)||capability==='acid_corrosion'&&(effect.corrosion||0)>=mechanic.cap)continue;
        const check=take('enemy_effect_check');
        equal(check,{type:'enemy_effect_check',actorId:actor.instanceId,targetId:target.instanceId,capability,
          chance:mechanic.chance,roll:check.roll,triggered:check.roll<mechanic.chance});
        if(!roll(check.roll))fail();push(check);if(!check.triggered)continue;
        if(capability==='void_shard_burst'){
          const event=take('enemy_shard_burst'),warded=state.inventory.includes(mechanic.wardItem);
          if(event.actorId!==actor.instanceId||event.targetId!==target.instanceId||event.capability!==capability||
              event.wardItem!==mechanic.wardItem||event.warded!==warded||(warded?event.damageRoll!==null||event.attemptedDamage!==0:
              !roll(event.damageRoll)||event.attemptedDamage!==mechanic.minDamage+Math.floor(event.damageRoll*(mechanic.maxDamage-mechanic.minDamage+1))))fail();
          damage(event,target);push(event);continue;
        }
        if(capability==='acid_corrosion'){
          const event=take('enemy_corrosion'),before=effect.corrosion||0,after=Math.min(mechanic.cap,before+1);
          equal(event,{type:'enemy_corrosion',actorId:actor.instanceId,targetId:target.instanceId,capability,before,after,cap:mechanic.cap});
          effect.corrosion=after;target.effective.def=Math.max(0,target.effective.def-1);push(event);continue;
        }
        const blocked=['poison_spell','poison_on_hit'].includes(capability)?gear.accessory!==null&&spec(gear.accessory).preventsPoison===true:
          capability==='curse_on_hit'?gear.accessory!==null&&spec(gear.accessory).preventsCursed===true:false;
        const event=take('enemy_status'),before=[...target.statuses],after=blocked?before:[...before,status];
        if(event.actorId!==actor.instanceId||event.targetId!==target.instanceId||event.capability!==capability||event.status!==status||
            event.blocked!==blocked||event.blocker!==(blocked?gear.accessory:null))fail();
        equal(event.statusesBefore,before);equal(event.statusesAfter,after);
        if(capability==='slither_on_hit'&&!blocked){
          keys(event.slither,['round','roll','speedAfter']);
          if(event.slither.round!==r.round||!roll(event.slither.roll)||event.slither.speedAfter!==Math.floor(event.slither.roll*20)+1)fail();
          effect.slither={speed:event.slither.speedAfter,round:r.round,roll:event.slither.roll,source:'inflicted'};
          target.effective.spd=event.slither.speedAfter;
        }else if(Object.hasOwn(event,'slither'))fail();
        target.statuses=after;if(!blocked)statusApplications[target.slot][status]=r.round;push(event);
      }
    };
    const counter=(actor,target)=>{
      if(actor.side!=='ally'||target.hp===0||actor.hp===0||outcome()!=='ongoing'||!target.counterChance)return;
      const check=take('counter_check');if(!roll(check.roll))fail();
      equal(check,{type:'counter_check',actorId:target.instanceId,targetId:actor.instanceId,chance:target.counterChance,roll:check.roll,triggered:check.roll<target.counterChance});
      push(check);if(!check.triggered)return;
      const e=take('counterattack');list(e.rolls,3,3);if(e.rolls.some(v=>!roll(v)))fail();
      const defense=witnessMitigation(target.atk,actor.effective.def,actor.effective.defenseCapBypass),critical=e.rolls[1]<CRIT_CHANCE,
        evasionChance=witnessAccuracy(actor.effective.evadeAll?1:Math.max(witnessEvasion(target.spd,actor.effective.spd,false),state.effects[actor.slot].evadeTurns>0?BULLET_TIME_EVADE_RATE:0),target.accuracyEffect),
        attemptedDamage=witnessDamage(target.atk,defense,ATTACK_VARIANCE_MIN+e.rolls[0]*ATTACK_VARIANCE_SPAN,critical).dmg;
      if(e.actorId!==target.instanceId||e.targetId!==actor.instanceId||e.defense!==defense||e.critical!==critical||e.evasionChance!==evasionChance||e.evaded!==(e.rolls[2]<evasionChance)||e.attemptedDamage!==attemptedDamage)fail();
      damage(e,actor,true);push(e);
    };
    const theft=(actor,target,attack)=>{
      if(actor.side!=='enemy'||!actor.stealAndFlee||attack.evaded||attack.appliedDamage<=0||target.hp===0||actor.unusual.stolenRound!==0)return;
      const e=take('theft');if(!roll(e.roll))fail();const attemptedGold=20+Math.floor(e.roll*31),amount=Math.min(state.gold,attemptedGold);
      equal(e,{type:'theft',actorId:actor.instanceId,targetId:target.instanceId,round:r.round,roll:e.roll,attemptedGold,amount,goldBefore:state.gold,goldAfter:state.gold-amount});
      state.gold=e.goldAfter;actor.unusual.stolenGold=amount;actor.unusual.stolenRound=r.round;push(e);
    };
    const fenStep=(phase,actorId=null,context={})=>{
      if(!fenCombat.enabled(state))return false;
      fenCombat.refresh(state);
      const result=fenCombat.step(state,phase,actorId,r.round,context);if(!result)return false;
      const e=take('fen_effect');equal(e,result.event);
      for(const m of result.state.party)for(const status of m.statuses)
        if(!state.party[m.slot].statuses.includes(status))statusApplications[m.slot][status]=r.round;
      state=clone(result.state);push(e);return phase==='action'?result.handled:true;
    };
    let escaped=false;
    for(const p of r.order){
      if(outcome()!=='ongoing'||escaped)break;
      let actor=member(p.actorId),target=member(p.targetId);const c=commands.find(c=>c.actorId===p.actorId);
      const action=c.command,tech=p.commandType==='resonance'?resonanceTechnique(action.techniqueId):null;
      const fenBefore=fenCombat.enabled(state)?clone(state):null,fenPair=fenPairs.find(pair=>pair.actorId===actor.instanceId);
      if(actor.side==='enemy'&&actor.fenTactic&&(fenPair||partyActorCanAct(actor,state.party))){
        if(fenStep('action',actor.instanceId,{targetId:p.targetId,pair:fenPair})){
          fenStep('after',actor.instanceId,{previous:fenBefore});recoverGold();continue;
        }
        actor=member(p.actorId);target=member(p.targetId);
      }
      if(tech?.kind==='combined'){
        const unavailable=action.participantIds.map(member).find(m=>!partyActorCanAct(m,state.party));
        if(unavailable||target?.hp===0){
          const e=take('resonance_cancel');matching(e,p);
          equal(e,{type:'resonance_cancel',...p,techniqueId:tech.id,participantIds:action.participantIds,
            reason:unavailable?(unavailable.hp===0?'participant_dead':'participant_disabled'):'target_dead',unavailableId:unavailable?.instanceId||target.instanceId});
          push(e);continue;
        }

      }
      if(!partyActorCanAct(actor,state.party)){const e=take('skip');matching(e,p);if(e.reason!==(actor.hp===0?'actor_dead':'actor_disabled'))fail();push(e);continue;}
      if(target?.hp===0){const e=take('cancel');matching(e,p);if(e.reason!=='target_dead')fail();push(e);continue;}
      if(tech?.target==='living_enemy'&&!available(target)){const e=take('cancel');equal(e,{type:'cancel',...p,reason:'target_departed'});push(e);continue;}
      if(actor.side==='enemy'&&actor.unusual?.suppressedRound===r.round){const e=take('skip');equal(e,{type:'skip',...p,reason:'trollbane'});push(e);continue;}
      if(actor.side==='enemy'&&r.command.enemyActions.find(a=>a.actorId===actor.instanceId)?.ruins?.selected){
        const e=take('ruins_action');matching(e,p);
        const role=canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[actor.id]).ruins_action.role;
        if(e.role!==role)fail();
        if(role==='throw_bone'){
          if(!roll(e.damageRoll)||!roll(e.evasionRoll))fail();
          const chance=witnessAccuracy(target.effective.evadeAll?1:Math.max(witnessEvasion(actor.spd,target.effective.spd,false),
            state.effects[target.slot].evadeTurns>0?BULLET_TIME_EVADE_RATE:0),actor.accuracyEffect);
          if(e.chance!==chance||e.attemptedDamage!==10+Math.floor(e.damageRoll*11)||e.evaded!==(e.evasionRoll<chance))fail();
        }else if(e.damageRoll!==null||e.evasionRoll!==null||e.chance!==0||e.attemptedDamage!==0||e.evaded!==false)fail();
        damage(e,target,true);push(e);fenStep('after',actor.instanceId,{previous:fenBefore});recoverGold();continue;
      }
      if(actor.side==='enemy'&&canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[actor.id]).vital_strikes){
        const e=take('vital_strike');matching(e,p);
        if(!roll(e.strikeRoll)||!roll(e.evasionRoll))fail();
        const move=Math.floor(e.strikeRoll*3),chance=witnessAccuracy(target.effective.evadeAll?1:Math.max(witnessEvasion(actor.spd,target.effective.spd,false),
          state.effects[target.slot].evadeTurns>0?BULLET_TIME_EVADE_RATE:0),actor.accuracyEffect),
          attemptedDamage=move===2?target.hp:Math.max(move===0?50:100,Math.floor(target.maxHp/(move===0?3:2)));
        if(e.attackName!==['Paw','Claw','Pounce'][move]||e.chance!==chance||e.attemptedDamage!==attemptedDamage||e.evaded!==(e.evasionRoll<chance))fail();
        damage(e,target,true);push(e);fenStep('after',actor.instanceId,{previous:fenBefore});recoverGold();continue;
      }
      if(tech){
        const e=take(tech.effect==='accuracy_down'?'resonance_accuracy':tech.target==='all_living_enemies'?'resonance_damage_all':tech.effect==='damage'?'resonance_damage':'resonance');matching(e,p);equal(e.participantIds,action.participantIds);
        if(e.techniqueId!==tech.id||e.techniqueName!==tech.name)fail();
        if(tech.reagentCost){
          if(!Object.hasOwn(e,'reagent'))fail();
          const cost=tech.reagentCost,next=state.inventory.slice();
          for(let n=0;n<cost.quantity;n++){const at=next.indexOf(cost.itemId);if(at<0)fail();next.splice(at,1);}
          equal(e.reagent,{...cost,inventoryBefore:state.inventory,inventoryAfter:next});state.inventory=next;
        }else if(Object.hasOwn(e,'reagent'))fail();
        if(tech.effect==='accuracy_down'){
          equal(e.before,target.accuracyEffect||null);
          equal(e.after,{techniqueId:tech.id,appliedRound:r.round,expiresRound:witnessAccuracyExpiry(tech,r.round,r.order,actor.instanceId,target.instanceId)});
          target.accuracyEffect=clone(e.after);
        }else if(tech.target==='all_living_enemies'){
          equal(e.elements,tech.elements);equal(e.targetIds,action.targetIds);
          if(e.power!==tech.power)fail();
          const targets=action.targetIds.map(member).filter(available);list(e.hits,targets.length,targets.length);
          for(const [i,hit]of e.hits.entries()){
            keys(hit,['targetId','defense','attemptedDamage','appliedDamage','hpBefore','hpAfter']);const t=targets[i];
            if(hit.targetId!==t.instanceId||hit.defense!==t.def||hit.attemptedDamage!==witnessResonanceDamage(e.power,t.def)||
                hit.hpBefore!==t.hp||hit.hpAfter!==Math.max(0,t.hp-hit.attemptedDamage)||hit.appliedDamage!==t.hp-hit.hpAfter)fail();
          }
          for(const hit of e.hits)damage(hit,member(hit.targetId));
        }else if(tech.effect==='damage'){
          equal(e.elements,tech.elements);
          if(target.side!=='enemy'||e.power!==tech.power||e.defense!==target.def||
              e.attemptedDamage!==witnessResonanceDamage(e.power,e.defense))fail();
          damage(e,target);
        }else{
          if(!safe(e.attemptedHealing)||!e.attemptedHealing||!safe(e.appliedHealing)||
              e.hpBefore!==target.hp||!safe(e.hpAfter)||e.hpAfter>target.maxHp||
              e.appliedHealing!==Math.min(e.attemptedHealing,target.maxHp-e.hpBefore)||e.hpAfter!==e.hpBefore+e.appliedHealing)fail();
          target.hp=e.hpAfter;
        }
        push(e);
        for(const [i,id]of action.participantIds.entries())strain(id,tech.participants[i].strain,r.round,'application');
        fenStep('after',actor.instanceId,{previous:fenBefore,action});recoverGold();continue;
      }
      let curse=null;
      if(p.commandType==='attack'&&!target.braced&&actor.side==='ally'&&actor.statuses.includes('cursed')&&statusApplications[actor.slot].cursed!==r.round){
        curse=take('curse_check');if(curse.actorId!==p.actorId||curse.targetId!==p.targetId||curse.side!=='ally'||curse.slot!==p.slot||curse.status!=='cursed'||curse.round!==r.round||curse.chance!==0.25||!roll(curse.roll)||curse.fumbled!==(curse.roll<curse.chance))fail();push(curse);
      }
      const e=take(p.commandType==='item'&&spec(c.command.itemId).effect==='equip'?'equipment':p.commandType);matching(e,p);
      if(e.type==='attack'){
        if(Object.hasOwn(e,'accuracy')!==!!actor.accuracyEffect)fail();
        if(actor.accuracyEffect){
          keys(e.accuracy,['roll','chance']);
          const chance=witnessAccuracy(target.effective.evadeAll?1:Math.max(witnessEvasion(actor.spd,target.effective.spd,false),
            state.effects[target.slot].evadeTurns>0?BULLET_TIME_EVADE_RATE:0),actor.accuracyEffect);
          if(!roll(e.accuracy.roll)||e.accuracy.chance!==chance||e.evaded!==(e.accuracy.roll<chance))fail();
        }
        const bonus=target.side==='enemy'?(target.meleeArmor||0):0;
        if(Object.hasOwn(e,'armor')!==!!bonus)fail();
        if(bonus){keys(e.armor,['defense','bonus','rolls','fumbled']);const a=e.armor;
          if(a.bonus!==bonus||a.defense!==target.def+bonus||a.fumbled!==!!curse?.fumbled)fail();
          list(a.rolls,a.fumbled?0:3,a.fumbled?0:3);if(a.rolls.some(v=>!roll(v)))fail();
          if(!a.fumbled){const [variance,critical,evade]=a.rolls,atk=actor.effective.atk;
            const expected=witnessDamage(atk,a.defense,ATTACK_VARIANCE_MIN+variance*ATTACK_VARIANCE_SPAN,critical<CRIT_CHANCE).dmg;
            const spd=actor.effective.spd-(actor.statuses.includes('dazzled')&&statusApplications[actor.slot].dazzled!==r.round?DAZZLE_ACC_PENALTY:0);
            if(e.attemptedDamage!==expected||e.critical!==(critical<CRIT_CHANCE)||e.evaded!==(evade<witnessEvasion(spd,target.spd,false)))fail();
          }
        }
        if(Object.hasOwn(e,'brace')!==(target.braced===true))fail();
        if(e.brace){keys(e.brace,['before','after','unmodifiedDamage','rolledCritical']);const b=e.brace;
          if(actor.side!=='ally'||b.before!==true||b.after!==true||!safe(b.unmodifiedDamage)||!b.unmodifiedDamage||!bool(b.rolledCritical)||
              e.attemptedDamage!==Math.max(1,Math.floor(b.unmodifiedDamage/2))||e.critical||e.evaded)fail();}
        if(!bool(e.critical)||!bool(e.evaded)||e.attemptedDamage===0||curse?.fumbled&&(e.attemptedDamage!==1||e.critical||e.evaded))fail();damage(e,target,true);
      }else if(e.type==='brace'){
        if(actor.side!=='enemy'||actor.braced!==true||e.active!==true||target!==undefined)fail();
      }else if(e.type==='observe'){
        list(e.lines);if(e.lines.some(x=>typeof x!=='string')||e.countBefore!==target.observeCount||!safe(e.countAfter)||e.countAfter!==e.countBefore+1||e.escapeBefore!==target.escapeUnlocked||e.escapeAfter!==false)fail();target.observeCount=e.countAfter;
      }else if(e.type==='run'){
        const fastest=state.enemies.filter(available).reduce((a,b)=>b.spd>a.spd?b:a),gated=state.escapePolicy==='observe_gated',
          gate=gated&&state.enemies.find(m=>available(m)&&canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[m.id]).observe_run_lock?.mode==='observe_gated'),
          allowed=state.escapePolicy==='ignore_boss'||state.escapePolicy==='fastest_living'&&!state.bossLocked||gated&&!!gate&&gate.observeCount>0;
        if(e.allowed!==allowed||e.opponentId!==fastest.instanceId||!bool(e.success)||typeof e.chance!=='number'||e.chance<0||e.chance>1||
            (gated?(e.roll!==null||e.chance!==(allowed?1:0)||e.success!==allowed):
              allowed?!roll(e.roll)||e.success!==(e.roll<e.chance):e.roll!==null||e.chance!==0||e.success))fail();escaped=e.success;
      }else {itemEvent(e,c,actor,target);if(e.effect==='escape'&&itemAllowsEncounterEscape(e.itemId,state.enemies)){escaped=true;continue;}fenStep('after',actor.instanceId,{previous:fenBefore,action});recoverGold();continue;}
      push(e);if(e.type==='attack'){enemyEffects(actor,target,e);counter(actor,target);theft(actor,target,e);}fenStep('after',actor.instanceId,{previous:fenBefore,action});recoverGold();
    }
    // Boundary ticks follow the resolver's stable burn-then-Bomb owner order.
    if(!escaped&&outcome()==='ongoing')for(const m of state.party.filter(m=>m.hp>0&&m.statuses.includes('burn'))){
      if(outcome()!=='ongoing')break;const e=take('delayed_effect_tick');
      if(e.effect!=='burn'||e.ownerId!==m.instanceId||e.targetId!==m.instanceId||e.before!==null||e.after!==null||e.attemptedDamage>20)fail();damage(e,m);push(e);
    }
    if(!escaped&&outcome()==='ongoing')for(const f of state.effects){
      if(outcome()!=='ongoing')break;const b=f.bomb;if(!b||b.appliedRound===r.round)continue;
      const fenBefore=clone(state),e=take('delayed_effect_tick'),target=member(b.targetId);if(e.effect!=='bomb'||e.ownerId!==f.actorId||e.targetId!==b.targetId)fail();equal(e.before,b);
      const next={...b,fuse:b.fuse-1};if((!available(target)||next.fuse>0)&&e.attemptedDamage!==0)fail();damage(e,target);
      equal(e.after,next.fuse===0||target.hp===0?null:next);f.bomb=clone(e.after);push(e);fenStep('after',f.actorId,{previous:fenBefore});recoverGold();
    }
    if(!escaped&&outcome()==='ongoing')fenStep('boundary');
    if(escaped||outcome()!=='ongoing')fenStep('cleanup');
    // Independently reconstruct the deadline from authenticated template data.
    if(!escaped&&outcome()==='ongoing')for(const m of state.enemies.filter(available)){
      const deadline=canonicalEnemyMechanicProfile(ENEMY_TEMPLATE_REGISTRY[m.id]).swallow_deadline;
      if(!deadline||r.round<deadline.rounds)continue;
      const e=take('swallow'),hits=state.party.filter(a=>a.hp>0).map(a=>{
        const hpBefore=a.hp;a.hp=0;return {targetId:a.instanceId,hpBefore,hpAfter:0,appliedDamage:hpBefore};});
      equal(e,{type:'swallow',actorId:m.instanceId,round:r.round,deadline:deadline.rounds,hits});push(e);break;
    }
    if(!escaped&&outcome()==='ongoing'&&r.command.allyActions.some(a=>a.type!=='run'))for(const m of state.enemies.filter(available)){
      if(!m.regenPerTurn)continue;const e=take('regeneration'),before=clone(m.unusual),after=clone(before),hpBefore=m.hp;
      if(!after.healingSuppressed)m.hp+=Math.min(m.regenPerTurn,m.maxHp-m.hp);
      equal(e,{type:'regeneration',actorId:m.instanceId,round:r.round,amount:m.regenPerTurn,hpBefore,hpAfter:m.hp,before,after});m.unusual=after;push(e);
    }
    if(!escaped&&outcome()==='ongoing')for(const m of state.enemies.filter(available)){
      if(m.unusual?.stolenRound>0&&m.unusual.stolenRound<r.round){const e=take('departure');
        equal(e,{type:'departure',actorId:m.instanceId,round:r.round,stolenRound:m.unusual.stolenRound,stolenGold:m.unusual.stolenGold});
        m.unusual.departed=true;push(e);
      }
    }
    const finalOutcome=escaped?'escape':outcome();
    for(const m of state.enemies.filter(m=>m.braced)){
      const e=take('brace_end');equal(e,{type:'brace_end',actorId:m.instanceId,before:true,after:false,
        reason:finalOutcome==='ongoing'?'round_end':'cleanup'});m.braced=false;push(e);
    }
    for(const m of state.enemies)if(m.accuracyEffect&&(finalOutcome!=='ongoing'||!available(m)||r.round>=m.accuracyEffect.expiresRound)){
      const e=take('resonance_accuracy_end');equal(e,{type:'resonance_accuracy_end',actorId:m.instanceId,before:m.accuracyEffect,
        reason:finalOutcome!=='ongoing'?'cleanup':!available(m)?'unavailable':'expired'});delete m.accuracyEffect;push(e);
    }
    for(const cap of state.resonance||[])if(cap.strain>0&&(finalOutcome!=='ongoing'||cap.appliedRound!==r.round)){
      const after=finalOutcome==='ongoing'?cap.strain-1:0;
      strain(cap.actorId,after,after===0?0:cap.appliedRound,finalOutcome==='ongoing'?'recovery':'cleanup');
    }
    const boundary=take('outcome');
    if(boundary.outcome!==finalOutcome||r.outcome!==finalOutcome)fail();revealed=finalOutcome;push(boundary);
    const end=take('round_end');if(index!==r.events.length-1||end.roundBefore!==r.round-1||end.roundAfter!==r.round||end.outcome!==finalOutcome)fail();equal(end.effectsBefore,state.effects);
    for(const f of state.effects)if(f.evadeTurns>0&&f.evadeAppliedRound!==r.round)f.evadeTurns--;
    equal(end.effectsAfter,state.effects);completed=r.round;push(end);equal(state,r.after);
    const reel=copyFormationData({round:r.round,command:r.command,initiative:r.initiative,order:r.order,eventCount:r.events.length,frameCount:frames.length,frames});
    reels.add(reel);return reel;
  };
  return Object.freeze({create,project(reel,index){
    if(!reels.has(reel))fail();if(!Number.isSafeInteger(index)||index<0||index>=reel.frameCount)throw new RangeError('Party command playback frame index out of bounds');return reel.frames[index];
  }});
})();

// One fail-closed execution policy, used at mutation and presentation boundaries.
// State-only enemy preparation/inspection/cleanup deliberately remains available.
function assertSinglePlayerExecution() {
  const conflicts=activityOwnership.legacyExecutionConflicts();
  if(conflicts.length)throw new Error('Singleton execution conflicts with '+conflicts.join(', '));
  if (combatPlayerState.hasParty()) throw new Error('Prepared player party cannot execute live combat');
}

// Collection-writing authority: the singleton setter and the gated state-only
// initializer below. No encounter calls the latter. Cleanup assigns null.
function setSingleCombatEnemy(enemy) {
  if (enemy === null) {
    trappedDrownedEnemy = null;
    lenswebSpiderEnemy = null;
    if (combatMode === 'formation') formationRounds.clear();
    completedSingleVictoryReceipt = null;
    combat.enemies = Object.freeze([]);
    combatMode = null;
    formationSessionController.clearAfterCombatCleanup();
    galleryReceiverEncounter.combatCleared();
    return;
  }
  if (combatMode === 'formation') throw new Error('Clear formation state before initializing a singleton');
  const instance = createCombatEnemyInstance(enemy, 0);
  trappedDrownedEnemy = null;
  lenswebSpiderEnemy = null;
  completedSingleVictoryReceipt = null;
  combat.enemies = Object.freeze([instance]);
  combatMode = 'single';
}

// Shared runtime construction. Singleton inputs preserve their existing flat
// authored/overridden fields; formation inputs are fully validated flat records.
function createCombatEnemyInstance(enemy, slot) {
  if (typeof enemy !== 'object' || Array.isArray(enemy)) {
    throw new Error('Singleton combat enemy must be an object or null, not an array');
  }
  if ('instanceId' in enemy || 'slot' in enemy) {
    throw new Error('Combat enemy input contains reserved instanceId or slot metadata');
  }
  if ('observeCount' in enemy || 'escapeUnlocked' in enemy) {
    throw new Error('Combat enemy input contains reserved observation state');
  }
  const instance = { ...enemy };
  combatEnemyBossAtCreation.set(instance, enemy.isBoss === true);
  Object.defineProperties(instance, {
    // Mutable runtime-only ownership. Non-enumerable so legacy template-shaped
    // record copies/comparisons stay unchanged; every new instance starts fresh.
    observeCount: { value: 0, writable: true },
    escapeUnlocked: { value: false, writable: true },
    instanceId: { value: 'combat_enemy_' + (++combatEnemyInstanceSequence), enumerable: true },
    slot: { value: slot, enumerable: true },
  });
  return instance;
}

// Legacy Formation/Receiver construction projection. Canonical party combat does
// not consult this identity list; it uses the capability validator below.
const FORMATION_STATE_TEMPLATE_IDS = Object.freeze([
  'enemy_marsh_wisp', 'enemy_briar_hound',
  'enemy_marsh_wisp_early', 'enemy_briar_hound_early',
  'enemy_reed_grappler', 'enemy_silt_lurker',
  'enemy_marsh_wisp_sluice_top', 'enemy_sluice_slime',
  'enemy_gallery_receiver', 'enemy_gallery_caller', 'enemy_gallery_keeper',
]);
const FORMATION_STATE_DATA_FIELDS = Object.freeze([
  'id', 'name', 'hp', 'maxHp', 'atk', 'def', 'spd', 'xp', 'goldMin', 'goldMax',
]);
// All current behavior-bearing template fields, plus reflection supported by
// singleton combat. None has formation execution semantics yet.
const FORMATION_STATE_UNSUPPORTED_FIELDS = Object.freeze([
  'defendChance', 'curseChance', 'acidChance', 'splits', 'regenPerTurn',
  'meleeArmor', 'counterChance', 'poisonChance', 'sex', 'dazzleChance',
  'stealAndFlee', 'runLock', 'guaranteedDrop', 'inline', 'thornsReflect', 'swallowAfterRounds', 'fenTactic', 'vitalStrikes', 'ruinsAction',
]);

// State construction stays inactive. Lab and Receiver lifecycle owners call it.
// Requires an empty, inactive state; does not clear a battle,
// set flags, queue messages, calculate sprites, or grant any rewards.
function initializeFormationState(descriptors, policy = {escape:'blocked'}, capabilityApproval = false) {
  const templates=capabilityApproval?validateCanonicalFormationDescriptors(descriptors):validateFormationDescriptors(descriptors);
  return installFormationState(templates,policy);
}

// Canonical party construction uses the same enemy storage/round authority but
// enters through mechanic requirements, never through the legacy identity list.
function initializeCanonicalEnemyFormationState(descriptors, policy = {escape:'blocked'}) {
  return initializeFormationState(descriptors,policy,true);
}

function installFormationState(templates, policy) {
  if (combat.active || combatMode !== null || combat.enemies.length !== 0) {
    throw new Error('Formation state requires empty inactive combat');
  }
  formationRounds.validatePolicy(policy);
  const members = templates.map((template, slot) => createCombatEnemyInstance(template, slot));
  completedSingleVictoryReceipt = null;
  combat.enemies = Object.freeze(members);
  combatMode = 'formation';
  formationRounds.initialize(members, policy, templates.some(template => template.isBoss === true));
}

// Pure construction preflight, also used before committing encounter staging.
function validateFormationDescriptorData(descriptors, capabilityApproval) {
  if (!Array.isArray(descriptors) || descriptors.length < 2 || descriptors.length > 3 ||
      Reflect.ownKeys(descriptors).length !== descriptors.length + 1) {
    throw new Error('Formation state requires exactly two or three descriptors');
  }
  // Validate ALL descriptors/templates before allocating identities or touching
  // state. Read data descriptors, never invoke authored getters. Exact slot order
  // rejects gaps, ambiguity and reorderings rather than silently sorting them.
  const templates = [];
  for (let slot = 0; slot < descriptors.length; slot++) {
    const entry = Object.getOwnPropertyDescriptor(descriptors, String(slot));
    const descriptor = entry && entry.value;
    if (!descriptor || typeof descriptor !== 'object' || Array.isArray(descriptor) ||
        ![Object.getPrototypeOf({}), null].includes(Object.getPrototypeOf(descriptor))) {
      throw new Error('Formation member must be a plain enemyId/slot descriptor');
    }
    const fields = Object.getOwnPropertyDescriptors(descriptor);
    if (Reflect.ownKeys(fields).length !== 2 || !fields.enemyId || !fields.slot ||
        !Object.hasOwn(fields.enemyId, 'value') || !Object.hasOwn(fields.slot, 'value') ||
        fields.slot.value !== slot || typeof fields.enemyId.value !== 'string') {
      throw new Error('Formation descriptor requires only enemyId and ordered integer slot');
    }
    const id = fields.enemyId.value;
    const registered = Object.getOwnPropertyDescriptor(ENEMY_TEMPLATE_REGISTRY, id);
    if (!registered || !Object.hasOwn(registered, 'value')) {
      throw new Error('Unknown formation template: ' + id);
    }
    const template = registered.value;
    if (!template || Object.getPrototypeOf(template) !== Object.getPrototypeOf({})) {
      throw new Error('Formation template must be plain data: ' + id);
    }
    const data = Object.getOwnPropertyDescriptors(template);
    if(capabilityApproval)requireCanonicalEnemyCapabilities(template);
    const copy = {};
    for (const key of Reflect.ownKeys(data)) {
      const capability=ENEMY_TEMPLATE_FIELD_CAPABILITIES[key];
      if(capabilityApproval&&capability&&ENEMY_CAPABILITY_DEFINITIONS[capability].canonical&&
          !['runLock','guaranteedDrop'].includes(key)){
        copy[key]=data[key].value;continue;
      }
      if (key === 'isBoss' && Object.hasOwn(data[key], 'value') && typeof data[key].value === 'boolean') {
        Object.defineProperty(copy, key, {value:data[key].value});
        continue;
      }
      if (FORMATION_STATE_UNSUPPORTED_FIELDS.includes(key)) {
        throw new Error('Unsupported formation capability: ' + String(key));
      }
      if (!FORMATION_STATE_DATA_FIELDS.includes(key) || !Object.hasOwn(data[key], 'value')) {
        throw new Error('Unknown formation template field: ' + String(key));
      }
      copy[key] = data[key].value;
    }
    if(!capabilityApproval && !FORMATION_STATE_TEMPLATE_IDS.includes(id))
      throw new Error('Template is not approved for legacy Formation state: ' + id);
    if (copy.id !== id || typeof copy.name !== 'string' ||
        FORMATION_STATE_DATA_FIELDS.slice(2).some(key => !Number.isFinite(copy[key]))) {
      throw new Error('Invalid formation template data: ' + id);
    }
    templates.push(copy);
  }
  return templates;
}
function validateFormationDescriptors(descriptors) {
  return validateFormationDescriptorData(descriptors,false);
}
function validateCanonicalFormationDescriptors(descriptors) {
  return validateFormationDescriptorData(descriptors,true);
}

// Resolve membership, not life: legacy deferred trades/rewards can still use a
// zero-HP member. Never substitute a replacement, even with the same template id.
function findCombatEnemy(instanceId) {
  if (typeof instanceId !== 'string' || !Array.isArray(combat.enemies)) return null;
  if (combatMode === 'formation') {
    return combat.enemies.find(enemy => enemy.instanceId === instanceId) || null;
  }
  if (!combat.active || combatMode !== 'single' || combat.enemies.length !== 1) return null;
  const enemy = combat.enemies[0];
  return enemy && enemy.instanceId === instanceId ? enemy : null;
}

function isActiveCombatEnemy(enemy) {
  return combat.active && combatMode === 'single' && !!enemy && findCombatEnemy(enemy.instanceId) === enemy;
}

// Keep the existing { text, apply } queue and its timing. Only the instance id
// crosses the deferred boundary; stale callbacks do nothing (including no RNG).
function bindCombatEnemyEffect(instanceId, effect) {
  return function() {
    const enemy = findCombatEnemy(instanceId);
    if (isActiveCombatEnemy(enemy)) effect(enemy);
  };
}

// Formation-only guard, never called by singleton combat. IEEE-754 operations
// here are monotone in variance, so both endpoints cover every possible roll,
// for both critical branches. Use the greatest representable random value < 1:
// simply adding MIN + SPAN would round to a different upper bound in JS.
function formationAttackNumbersAreSafe(atk, def, damageMultiplier = 1) {
  return attackNumbersAreSafe(atk, def, damageMultiplier);
}

// Pure numeric preflight shared by formation and prepared-party validation.
function attackNumbersAreSafe(atk, def, damageMultiplier = 1) {
  const maxRandom = 1 - Number.EPSILON / 2;
  const variances = [ATTACK_VARIANCE_MIN,
    ATTACK_VARIANCE_MIN + maxRandom * ATTACK_VARIANCE_SPAN];
  return variances.every(variance => [false, true].every(crit => {
    const numbers = attackDamageNumbers(atk, def, variance, crit);
    // Do not let defence subtraction or the minimum-one floor conceal an
    // out-of-domain intermediate. Raw fractions need bounded magnitude, not
    // integerness; the final recorded attemptedDamage must be a safe integer.
    return Object.values(numbers).every(value => Number.isFinite(value) &&
      Math.abs(value) <= Number.MAX_SAFE_INTEGER) && Number.isSafeInteger(numbers.dmg) &&
      Number.isSafeInteger(numbers.dmg * damageMultiplier);
  }));
}

// Read-only structural/capability validation shared with the headless session.
// Omit the action only before targeting; a supplied action must be a valid
// basic Attack. Target-dependent numeric safety remains in resolver preflight.
// Shared strict neutral-bookkeeping contract. Entry preparation may normalize
// only the three receipted terminal fields, never relax this execution gate.
const FORMATION_NEUTRAL_COMBAT_STATE = Object.freeze({
  phase:'choose', message:'', pendingVictory:false, pendingDefeat:false, pendingEscape:false,
  flashTimer:0, fireCastTimer:0, polwickHasCast:false,
  isBoss:false, isWarden:false, isFortGuard:false, isFortPolwick:false, isFortEssa:false,
  isMulholland:false, isPaleSentry:false, isRainfish:false, rainfishRemaining:0,
  isMireToadSpawn:false, mireToadRemaining:0, isDenWraith:false, isSailorBrawl:false,
  isTakomo:false, is23:false, isLenswebSpider:false, pendingLighthouseObjective:null,
  tonicAtk:0,tonicDef:0,tonicSpd:0,evadeTurns:0, enemyStunTurns:0, corrosion:0, isSeepSplit:false, seepSplitRemaining:0,
  gullStole:false, gullStolenAmount:0, bombFuse:0, bombDamage:0, bombIgnoresDef:false,
  bombTargetInstanceId:null, bombJustArmed:false,
});

// The persistent party and the owning cutaway can follow an acknowledged solo
// outcome. Validate its exact receipt here and consume it only at battle entry.
function partyPreparationBookkeepingIsNeutral(fields,persistent,handoff) {
  if(completedSingleVictoryReceipt!==null){
    if(!persistent && storyCombatPreparationPermits.get(handoff)?.()!==true)return false;
    validateFormationEntry(persistent ? null : handoff);
    return true;
  }
  return Object.entries(FORMATION_NEUTRAL_COMBAT_STATE).every(([key,value])=>fields[key]?.value===value);
}

function completedSingleVictoryCandidate() {
  const enemy = combat.enemy; // acknowledged singleton lifecycle boundary
  return isActiveCombatEnemy(enemy) && enemy.hp === 0 && stats.hp > 0 &&
    combat.pendingVictory === true && combat.pendingDefeat === false && combat.pendingEscape === false &&
    Array.isArray(combat.messageQueue) && combat.messageQueue.length === 0 && typeof combat.message === 'string' &&
    combat.rainfishRemaining === 0 && combat.mireToadRemaining === 0 && combat.seepSplitRemaining === 0 &&
    combat.pendingLighthouseObjective === null && !dialogue.open && dialogue.callbacks === null &&
    dialogue.triggerEncounterId === null
    ? Object.freeze({message:combat.message, queue:combat.messageQueue}) : null;
}

// Fully processed ordinary escape/recovery also leaves benign bookkeeping.
// Do not authorize scripted exits, fleeing Gulls, pending rewards or callbacks.
// This receipt changes no singleton state or timing; only explicit later entry
// preparation may consume it, after endCombat has removed the living opponent.
function completedSingleExitCandidate(defeated = false) {
  if (combat.mode !== 'single' || !combat.active || !combat.enemy || combat.enemy.hp <= 0 ||
      (defeated ? stats.hp !== 0 : stats.hp <= 0) || combat.pendingVictory ||
      combat.phase !== (defeated ? 'defeat' : 'message') ||
      combat.pendingEscape !== !defeated || combat.pendingDefeat !== defeated ||
      combat.messageQueue.length || typeof combat.message !== 'string' ||
      Object.keys(FORMATION_NEUTRAL_COMBAT_STATE).some(key => key.startsWith('is') && combat[key]) ||
      combat.rainfishRemaining || combat.mireToadRemaining || combat.seepSplitRemaining || combat.gullStole ||
      combat.pendingLighthouseObjective !== null || dialogue.open || dialogue.callbacks !== null ||
      dialogue.triggerEncounterId !== null) return null;
  return Object.freeze({escape:!defeated,defeat:defeated,message:combat.message,queue:combat.messageQueue});
}

// Explicit handoff, not ordinary cleanup and not an initializer side effect.
// An empty queue and pendingVictory alone cannot prove finalization: require
// the receipt issued by real ordinary victory, escape or completed recovery.
// Bespoke after-dialogue/sequence exits remain unsupported rather than guessed.
function validateFormationEntry(handoff=null) {
  validateInactiveCombatPreparation(handoff);
  const fail = () => { throw new Error('Unsupported formation entry: combat is not safely finalized'); };
  const emptyArray = value => Array.isArray(value) && value.length === 0 &&
    Object.getPrototypeOf(value) === Object.getPrototypeOf([]) && Reflect.ownKeys(value).length === 1;
  if (combat.mode !== null || combat.active !== false || !emptyArray(combat.enemies) ||
      !Object.isFrozen(combat.enemies) ||
      !Number.isFinite(stats.hp) || stats.hp <= 0) fail();
  const fields = Object.getOwnPropertyDescriptors(combat);
  const neutral = FORMATION_NEUTRAL_COMBAT_STATE;
  const receipt = completedSingleVictoryReceipt;
  const terminal = fields.phase?.value === 'victory';
  const escaped = receipt?.escape === true && fields.phase?.value === 'message';
  const recovered = receipt?.defeat === true && fields.phase?.value === 'defeat';
  if (terminal && (!receipt || fields.message?.value !== receipt.message ||
      receipt.escape || receipt.defeat || fields.messageQueue?.value !== receipt.queue || fields.pendingVictory?.value !== true)) fail();
  if (escaped && (fields.message?.value !== receipt.message || fields.messageQueue?.value !== receipt.queue ||
      fields.pendingEscape?.value !== true)) fail();
  if (recovered && (fields.message?.value !== receipt.message || fields.messageQueue?.value !== receipt.queue ||
      fields.pendingDefeat?.value !== true)) fail();
  const expected = terminal ? {...neutral, phase:'victory', message:receipt.message, pendingVictory:true}
    : escaped ? {...neutral,phase:'message',message:receipt.message,pendingEscape:true}
    : recovered ? {...neutral,phase:'defeat',message:receipt.message,pendingDefeat:true} : neutral;
  if (Object.entries(expected).some(([key,value]) => fields[key]?.value !== value || fields[key].writable !== true) ||
      Reflect.ownKeys(fields).some(key => ![...Object.keys(neutral), 'mode','active','enemy','enemies',
        'observeCount','escapeUnlocked','messageQueue','cursor','itemCursor','cooldown'].includes(key)) ||
      !emptyArray(fields.messageQueue?.value) ||
      ['cursor','itemCursor','cooldown'].some(key => !Number.isSafeInteger(fields[key]?.value) || fields[key].value < 0)) fail();
}

function prepareFormationEntry(handoff=null) {
  // During the cutaway the story context already owns the next battle. Only
  // its private permit may retire the previous receipt before installing allies.
  const ownsCutaway = storyCombatPreparationPermits.get(handoff)?.() === true;
  if (!ownsCutaway || combatPlayerState.hasParty()) assertSinglePlayerExecution();
  validateFormationEntry(ownsCutaway ? handoff : null);
  // Every rejection is above the write boundary. Preserve queue identity,
  // cooldown, cursors, player state, flags, and the historical singleton path.
  combat.phase = 'choose';
  combat.message = '';
  combat.pendingVictory = false;
  combat.pendingEscape = false;
  combat.pendingDefeat = false;
  completedSingleVictoryReceipt = null;
}

// Shared read-only preparation preflight; neither player nor enemy initialization
// may acquire an unresolved UI/session/callback. No completion is inferred here.
function validateInactiveCombatPreparation(handoff=null) {
  const ownDialogue=handoff!==null&&(canonicalPartyCombat.permitsHandoff(handoff)||
    canonicalPartyCombat.permitsScriptedPreparation(handoff));
  const conflicts=activityOwnership.combatPreparationConflicts(ownDialogue,storyCombatPreparationPermits.has(handoff));
  if(conflicts.length)throw new Error('Combat preparation conflicts with '+conflicts.join(', '));
  if (combat.active !== false || formationSessionController.getView() !== null ||
      (!ownDialogue&&(dialogue.open !== false || dialogue.callbacks !== null || dialogue.triggerEncounterId !== null || choice.open)) ||
      (seraLioraCutscene.active&&storyCombatPreparationPermits.get(handoff)?.()!==true) || fishing.active || menu.open || shop.open ||
      warpMenu.open || accordPanel.open || continentMap.open)
    throw new Error('Unsupported formation entry: combat is not safely finalized');
}

// The only active formation owner is the Receiver. Headless/Lab sessions keep
// their original inactive contract; an arbitrary active formation still fails.
function formationExecutionStateAllowed() {
  return combat.active === false || (combat.active === true && galleryReceiverEncounter.ownsCombat());
}

function validateFormationPlayerBasicState(extended = false) {
  const fail = () => { throw new Error('Unsupported formation basic Attack state or action'); };
  if (!Array.isArray(statusEffects) || new Set(statusEffects).size !== statusEffects.length ||
      statusEffects.some(id => !extended || !FORMATION_PLAYER_STATUSES.includes(id))) fail();
  if (extended && hasStatusEffect('slither') && (!Number.isSafeInteger(slitherSpd) || slitherSpd < 1 || slitherSpd > 20)) fail();
  const fields = Object.getOwnPropertyDescriptors(stats);
  for (const key of ['hp','maxHp','atk','def','spd']) {
    if (!fields[key] || !Object.hasOwn(fields[key], 'value') || !Number.isSafeInteger(fields[key].value) || fields[key].value < 0) fail();
  }
  if (stats.hp <= 0 || stats.hp > stats.maxHp || fields.hp.writable !== true) fail();
  for (const slot of ['weapon','armor','shield','accessory']) {
    if (!fields[slot] || !Object.hasOwn(fields[slot], 'value')) fail();
    const gear = fields[slot].value;
    if (gear === null) continue;
    if (!gear || typeof gear !== 'object' || Array.isArray(gear) ||
        ![Object.getPrototypeOf({}),null].includes(Object.getPrototypeOf(gear))) fail();
    const props = Object.getOwnPropertyDescriptors(gear);
    const allowed = ['name','type','bonus','price', ...(slot === 'armor' ? ['defenseCapBypass'] : []),
      ...(extended ? ['evadeAll','preventsCursed','preventsPoison','questItem'] : [])];
    if (Reflect.ownKeys(props).some(key => !allowed.includes(key) || !Object.hasOwn(props[key], 'value')) ||
        props.type?.value !== slot || typeof props.name?.value !== 'string' || !Number.isSafeInteger(props.bonus?.value) ||
        ['defenseCapBypass','evadeAll','preventsCursed','preventsPoison','questItem'].some(key => props[key] && typeof props[key].value !== 'boolean')) fail();
  }
  if (![effectiveAtk(),effectiveDef(),effectiveSpd()].every(Number.isSafeInteger)) fail();
}

function formationBasicStatsValid(value) {
  return ['hp','maxHp','atk','def','spd'].every(key => Number.isSafeInteger(value[key]) && value[key] >= 0) &&
    value.maxHp > 0 && value.hp <= value.maxHp;
}

function validateFormationBasicAttackState(action, extended = false) {
  assertSinglePlayerExecution();
  const fail = () => { throw new Error('Unsupported formation basic Attack state or action'); };
  // Reject getters/prototype behavior before reading supplied/runtime records.
  const dataRecord = (value, allowed) => {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        ![Object.getPrototypeOf({}), null].includes(Object.getPrototypeOf(value))) fail();
    const fields = Object.getOwnPropertyDescriptors(value);
    if (Reflect.ownKeys(fields).some(key => !allowed.includes(key) || !Object.hasOwn(fields[key], 'value'))) fail();
    return fields;
  };
  let targetInstanceId = null;
  if (action !== undefined || (arguments.length && !extended)) {
    const actionFields = dataRecord(action, ['type', 'targetInstanceId']);
    if (actionFields.type?.value !== 'attack' || typeof actionFields.targetInstanceId?.value !== 'string') fail();
    targetInstanceId = actionFields.targetInstanceId.value;
  }
  const members = combat.enemies;
  if (combat.mode !== 'formation' || !formationExecutionStateAllowed() || !Array.isArray(members) ||
      !Object.isFrozen(members) || members.length < 2 || members.length > 3 ||
      Reflect.ownKeys(members).length !== members.length + 1 ||
      Object.getPrototypeOf(members) !== Object.getPrototypeOf([])) fail();
  for (let slot = 0; slot < members.length; slot++) {
    if (!Object.hasOwn(Object.getOwnPropertyDescriptor(members, String(slot)) || {}, 'value')) fail();
  }

  // An idle cursor/cooldown is presentation/exploration state, not a mechanic.
  // Everything else must be neutral, including stale pending singleton work.
  const neutral = FORMATION_NEUTRAL_COMBAT_STATE;
  const battleFields = Object.getOwnPropertyDescriptors(combat);
  if (Object.entries(neutral).some(([key,value]) => !(extended && FORMATION_EFFECT_FIELDS.includes(key)) && battleFields[key]?.value !== value) ||
      !Array.isArray(battleFields.messageQueue?.value) || battleFields.messageQueue.value.length !== 0 ||
      Reflect.ownKeys(battleFields).some(key => ![...Object.keys(neutral), 'mode', 'active', 'enemies',
        'enemy', 'observeCount', 'escapeUnlocked', 'messageQueue', 'cursor', 'itemCursor', 'cooldown'].includes(key)) ||
      !Array.isArray(statusEffects) || (!extended && statusEffects.length !== 0)) fail();

  validateFormationPlayerBasicState(extended);

  const ids = new Set();
  members.forEach((member, slot) => {
    const fields = dataRecord(member, [...FORMATION_STATE_DATA_FIELDS,
      'instanceId', 'slot', 'observeCount', 'escapeUnlocked']);
    const template = Object.getOwnPropertyDescriptor(ENEMY_TEMPLATE_REGISTRY, fields.id?.value)?.value;
    dataRecord(template, [...FORMATION_STATE_DATA_FIELDS, 'isBoss']);
    if (Object.hasOwn(template,'isBoss') && typeof template.isBoss !== 'boolean') fail();
    if (!FORMATION_STATE_TEMPLATE_IDS.includes(member.id) || template.id !== member.id ||
        !formationBasicStatsValid(member) || !formationBasicStatsValid(template) || typeof member.name !== 'string' ||
        ['xp','goldMin','goldMax'].some(key => !Number.isFinite(member[key]) || !Number.isFinite(template[key])) ||
        fields.hp?.writable !== true || fields.observeCount?.writable !== true || fields.escapeUnlocked?.writable !== true ||
        (!extended ? member.observeCount !== 0 : !Number.isSafeInteger(member.observeCount) || member.observeCount < 0) ||
        member.escapeUnlocked !== false || member.slot !== slot ||
        typeof member.instanceId !== 'string' || !/^combat_enemy_[1-9]\d*$/.test(member.instanceId) ||
        fields.slot?.writable !== false || fields.slot?.configurable !== false ||
        fields.instanceId?.writable !== false || fields.instanceId?.configurable !== false ||
        ids.has(member.instanceId) || findCombatEnemy(member.instanceId) !== member) fail();
    ids.add(member.instanceId);
  });
  const target = targetInstanceId === null ? null : findCombatEnemy(targetInstanceId);
  if (targetInstanceId !== null ? !target || target.hp === 0 : !members.some(member => member.hp > 0)) fail();
  return {members, target};
}

const FORMATION_PLAYER_STATUSES = Object.freeze(['poison','cursed','muddied','slither','burn','dazzled','sudden_spots']);
const FORMATION_EFFECT_FIELDS = Object.freeze(['evadeTurns','bombFuse','bombDamage','bombIgnoresDef','bombTargetInstanceId','bombJustArmed','tonicAtk','tonicDef','tonicSpd']);

// One authored three-member relationship, not a general enemy-special system.
// Bind once to exact runtime identities; never infer a replacement by slot/name.
const RECEIVER_HEAVY_MULTIPLIER = 2;
function createReceiverCoordination(members) {
  const ids = ['enemy_gallery_receiver','enemy_gallery_caller','enemy_gallery_keeper'];
  if (members.length !== 3 || !ids.every(id => members.filter(e=>e.id===id).length === 1)) return null;
  const [receiverId,callerId,keeperId] = ids.map(id=>members.find(e=>e.id===id).instanceId);
  return {receiverId,callerId,keeperId,strikeRound:0,nextSignalRound:1};
}
function receiverGuardActive(coordination, members, targetId) {
  return !!coordination && targetId === coordination.receiverId &&
    members.some(e=>e.instanceId===coordination.keeperId && e.hp>0);
}
function receiverGuardedDamage(damage) { return Math.ceil(damage / 2); }

// Closed data copying for commands/history. Reject accessors, functions, sparse
// arrays and non-data objects instead of normalizing them through JSON.
function copyFormationData(value) {
  if (value === null || ['string','boolean'].includes(typeof value)) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (!value || typeof value !== 'object' ||
      ![Object.getPrototypeOf({}),Object.getPrototypeOf([]),null].includes(Object.getPrototypeOf(value)))
    throw new Error('Invalid formation data');
  const fields = Object.getOwnPropertyDescriptors(value);
  if (Array.isArray(value)) {
    if (Reflect.ownKeys(fields).length !== value.length + 1) throw new Error('Invalid formation data');
    const out=[];
    for (let i=0;i<value.length;i++) {
      if (!Object.hasOwn(fields[i] || {},'value')) throw new Error('Invalid formation data');
      out.push(copyFormationData(fields[i].value));
    }
    return Object.freeze(out);
  }
  const out = {};
  for (const key of Reflect.ownKeys(fields)) {
    if (typeof key !== 'string' || !Object.hasOwn(fields[key],'value')) throw new Error('Invalid formation data');
    Object.defineProperty(out,key,{value:copyFormationData(fields[key].value),enumerable:true});
  }
  return Object.freeze(out);
}
function formationRecord(value, keys) {
  if (!value || Array.isArray(value) || typeof value !== 'object' ||
      ![Object.getPrototypeOf({}),null].includes(Object.getPrototypeOf(value))) throw new Error('Invalid formation command');
  const fields = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(fields).length !== keys.length ||
      keys.some(key => !Object.hasOwn(fields[key] || {},'value'))) throw new Error('Invalid formation command');
  return copyFormationData(value);
}

// One transient round authority. This is accounting/provenance, not another HP,
// target or presentation authority. The session still owns its phase/cursor.
const formationRounds = (() => {
  let state = null;
  const requireState = () => {
    assertSinglePlayerExecution();
    if (!state || combat.mode !== 'formation' || combat.enemies !== state.members)
      throw new Error('Invalid formation round state');
    return state;
  };
  const validatePolicy = policy => {
    const p = formationRecord(policy,['escape']);
    if (!['blocked','fastest_living'].includes(p.escape)) throw new Error('Invalid formation escape policy');
    return p;
  };
  return Object.freeze({
    validatePolicy,
    initialize(members, policy, bossLocked) {
      state = {members, policy:validatePolicy(policy), completed:0, pending:null, outcome:'ongoing',
        bossLocked, coordination:createReceiverCoordination(members), evadeAppliedRound:0, bombAppliedRound:0};
    },
    clear() {
      state = null;
      combat.evadeTurns=0; combat.bombFuse=0; combat.bombDamage=0;
      combat.bombIgnoresDef=false; combat.bombTargetInstanceId=null; combat.bombJustArmed=false;
    },
    prepare() {
      const s = requireState();
      const view = formationSessionController.getView();
      if (s.pending || s.outcome !== 'ongoing' || s.completed >= Number.MAX_SAFE_INTEGER ||
          (view && !['awaiting_action','targeting','item'].includes(view.phase)))
        throw new Error('Formation round requires completed and acknowledged playback');
      return Object.freeze({round:s.completed+1, escape:s.bossLocked ? 'blocked' : s.policy.escape});
    },
    applied(effect, round) { requireState()[effect === 'evade' ? 'evadeAppliedRound' : 'bombAppliedRound'] = round; },
    wasApplied(effect, round) { return requireState()[effect === 'evade' ? 'evadeAppliedRound' : 'bombAppliedRound'] === round; },
    coordination() { return state?.coordination ? copyFormationData(state.coordination) : null; },
    signal(round) {
      const c=requireState().coordination;
      c.strikeRound=round+1; c.nextSignalRound=round+2;
    },
    releaseSignal() { requireState().coordination.strikeRound=0; },
    finish(result, members) {
      assertSinglePlayerExecution();
      // Defensive synchronous test hooks may remove an actor. Never attach an
      // old round to a newly initialized battle; its cancellations still return.
      if (!state || state.members !== members) return;
      const s = state;
      s.completed++;
      s.pending = copyFormationData(result);
      s.outcome = result.outcome;
    },
    isPending(result) {
      return !!state && state.members === combat.enemies &&
        JSON.stringify(state.pending) === JSON.stringify(result);
    },
    acknowledge(playback, frameIndex) {
      const s = requireState(), frame = projectFormationPlaybackFrame(playback,frameIndex);
      const view = formationSessionController.getView();
      if (!s.pending || frameIndex !== playback.frameCount-1 || frame.frameIndex !== frameIndex ||
          !frame.complete || (view && view.phase !== 'playback_complete') ||
          JSON.stringify(playback.frames.slice(1).map(f=>f.currentEvent)) !== JSON.stringify(s.pending.events) ||
          frame.outcome !== s.outcome) throw new Error('Invalid formation round acknowledgement');
      s.pending = null;
    },
    getView() {
      return state ? Object.freeze({completedRounds:state.completed, awaitingPlayback:!!state.pending,
        outcome:state.outcome, escapePolicy:state.bossLocked ? 'blocked' : state.policy.escape}) : null;
    },
  });
})();

// Headless callers explicitly present the reel's final frame before releasing
// the next round. The session calls this only from playback_complete.
function acknowledgeFormationRound(playback, frameIndex) { formationRounds.acknowledge(playback, frameIndex); }

// A narrow item exception, not a general override of boss/scripted escape locks.
function itemAllowsEncounterEscape(itemId, enemies) {
  const living = enemies.filter(e => e.hp > 0 && !e.unusual?.departed);
  return itemId === 'Serpentsmoke' && living.length > 0 && living.every(e => e.id === 'enemy_fen_zolom');
}

// Player input can land on an empty list or an item another actor
// reserved. Keep the session's strict command validation for actual calls.
function canConfirmPartyItem(view) {
  return view.phase === 'item' && view.items[view.itemCursor]?.usable === true;
}

// Components remain visible in the inventory and shops, but have no Item action.
function battleItemGroups() { return groupItems().filter(({item})=>!['component','field'].includes(item.type)); }

function formationItemDefinition(itemId) {
  if (typeof itemId !== 'string' || !Object.hasOwn(ITEM_REGISTRY,itemId)) throw new Error('Invalid formation item');
  const item = copyFormationData(ITEM_REGISTRY[itemId]);
  const allowed=['name','type','price','bonus','heals','curesPoison','curesCursed','evadeTurns','evadeRate',
    'damage','minDamage','targetsAll','fuse','ignoresDef','impactVerb','stunTurns','sexBane','battleOnly','questItem','keyItem',
    'randomStatBoost','causesMuddied','defenseCapBypass','evadeAll','preventsCursed','preventsPoison','escapeEnemyId'];
  if (Object.keys(item).some(k=>!allowed.includes(k))) throw new Error('Unsupported formation item capability');
  if (item.keyItem || item.name !== itemId) throw new Error('Invalid formation item');
  if ((Object.hasOwn(item,'targetsAll') && (item.targetsAll !== true || item.type !== 'throwable' || item.fuse)) ||
      (Object.hasOwn(item,'minDamage') && (item.type !== 'throwable' || item.fuse || item.ignoresDef ||
        !Number.isSafeInteger(item.minDamage) || item.minDamage < 0 || item.minDamage > item.damage)))
    throw new Error('Unsupported formation item capability');
  if (item.escapeEnemyId && (itemId !== 'Serpentsmoke' || item.escapeEnemyId !== 'enemy_fen_zolom' || item.type !== 'reagent' || item.battleOnly !== true))
    throw new Error('Unsupported escape item');
  if(Object.hasOwn(item,'randomStatBoost')&&(item.randomStatBoost!==true||item.type!=='buff'||item.battleOnly!==true))throw Error('Invalid tonic capability');
  const effect = item.escapeEnemyId ? 'escape' : item.sexBane ? 'reagent' : item.type === 'potion' ? (isStatusCureItem(item) ? 'cure' : 'heal') :
    item.type === 'buff' ? (item.randomStatBoost?'growth':'evade') : item.type === 'throwable' ? (item.fuse ? 'bomb' : item.targetsAll ? 'damage_all' : 'damage') :
    item.type === 'stun' ? 'stun' : slotForType(item.type) ? 'equip' : item.type === 'bait' ? 'nothing' : item.type === 'component' ? 'component' : item.type === 'field' ? 'field' : null;
  if (!effect || ['component','field'].includes(effect)&&(Object.keys(item).some(k=>!['name','type','price'].includes(k))||!Number.isSafeInteger(item.price)||item.price<0)) throw new Error('Unsupported formation item');
  return {item,effect,targeted:['escape','reagent','bomb','damage','stun'].includes(effect)};
}

function formationEffectSnapshot() {
  return {evadeTurns:combat.evadeTurns, bombFuse:combat.bombFuse, bombDamage:combat.bombDamage,
    bombIgnoresDef:combat.bombIgnoresDef, bombTargetInstanceId:combat.bombTargetInstanceId,
    bombJustArmed:combat.bombJustArmed,tonicAtk:combat.tonicAtk,tonicDef:combat.tonicDef,tonicSpd:combat.tonicSpd};
}
function formationCommandSnapshot() {
  const equipment={};
  for (const slot of ['weapon','armor','shield','accessory']) equipment[slot]=stats[slot] ? stats[slot].name : null;
  return copyFormationData({player:{id:'player',hp:stats.hp,maxHp:stats.maxHp,
      inventory:stats.items.map(item=>item.name),statuses:statusEffects.slice(),
      equipment,
      slitherSpd},
    enemies:combat.enemies.map(e=>({id:e.id,instanceId:e.instanceId,slot:e.slot,hp:e.hp,maxHp:e.maxHp,
      observeCount:e.observeCount,escapeUnlocked:e.escapeUnlocked})), effects:formationEffectSnapshot(),
    ...(formationRounds.coordination() ? {coordination:formationRounds.coordination()} : {})});
}

function validateFormationRoundCommand(action) {
  assertSinglePlayerExecution();
  const type = Object.getOwnPropertyDescriptor(action || {},'type')?.value;
  let spec = null;
  if (type === 'item') {spec = formationItemDefinition(Object.getOwnPropertyDescriptor(action,'itemId')?.value);if(['component','field'].includes(spec.effect))throw Error('Unsupported component Item action');}
  const targeted = ['attack','observe'].includes(type) || spec?.targeted;
  const keys = type === 'item' ? ['type','itemId',...(targeted ? ['targetInstanceId'] : [])] :
    ['attack','observe'].includes(type) ? ['type','targetInstanceId'] : type === 'run' ? ['type'] : null;
  if (!keys) throw new Error('Invalid formation command');
  const command = formationRecord(action,keys);
  const {members,target} = validateFormationBasicAttackState(targeted ? {type:'attack',targetInstanceId:command.targetInstanceId} : undefined,true);
  const round = formationRounds.prepare();
  const inventoryFields = Object.getOwnPropertyDescriptors(stats.items || {});
  if (!Array.isArray(stats.items) || !Object.isExtensible(stats.items) ||
      inventoryFields.length?.writable !== true || Reflect.ownKeys(inventoryFields).length !== stats.items.length+1 ||
      Object.keys(inventoryFields).some(k=>k!=='length' &&
        (!Object.hasOwn(inventoryFields[k],'value') || !inventoryFields[k].writable || !inventoryFields[k].configurable)) || stats.items.some(item => {
    const fields=Object.getOwnPropertyDescriptors(item || {});
    return typeof fields.name?.value !== 'string' || !Object.hasOwn(ITEM_REGISTRY,fields.name.value);
  })) throw new Error('Invalid formation inventory');
  const item = spec ? stats.items.find(item=>item.name === command.itemId) : null;
  if (spec && (!item || JSON.stringify(copyFormationData(item)) !== JSON.stringify(spec.item))) throw new Error('Invalid formation item ownership');
  const effects = formationEffectSnapshot();
  if (!['evadeTurns','bombFuse','bombDamage','tonicAtk','tonicDef','tonicSpd'].every(k=>Number.isSafeInteger(effects[k]) && effects[k]>=0) ||
      typeof effects.bombIgnoresDef !== 'boolean' || typeof effects.bombJustArmed !== 'boolean' ||
      effects.bombJustArmed || FORMATION_EFFECT_FIELDS.some(k=>Object.getOwnPropertyDescriptor(combat,k)?.writable!==true) ||
      (effects.bombFuse > 0 ? !findCombatEnemy(effects.bombTargetInstanceId) :
        effects.bombTargetInstanceId !== null || effects.bombDamage!==0 || effects.bombIgnoresDef))
    throw new Error('Invalid formation duration state');
  // Extended histories name registry equipment, not arbitrary live objects.
  // Establish their representability before any initiative or effect RNG.
  const coordination=formationRounds.coordination();
  if (coordination && round.round > Number.MAX_SAFE_INTEGER-2) throw new Error('Unsafe formation signal round');
  const extended = !!coordination || type !== 'attack' || statusEffects.length > 0 || effects.evadeTurns > 0 || effects.bombFuse > 0 || effects.tonicAtk>0 || effects.tonicDef>0 || effects.tonicSpd>0;
  if (extended) {
    if (!Number.isSafeInteger(slitherSpd) || slitherSpd < 1 || slitherSpd > 20) throw new Error('Invalid formation speed state');
    for (const slot of ['weapon','armor','shield','accessory']) {
      const gear=stats[slot];
      if (gear && (!Object.hasOwn(ITEM_REGISTRY,gear.name) ||
          JSON.stringify(copyFormationData(gear)) !== JSON.stringify(copyFormationData(ITEM_REGISTRY[gear.name]))))
        throw new Error('Unsupported formation equipment');
    }
    formationCommandSnapshot();
  }
  // Validate possible incoming damage both before and after an equipment change.
  const candidates=[stats];
  if (spec?.effect === 'equip') {
    const candidate={...stats,[slotForType(item.type)]:item};
    if (!Number.isSafeInteger(item.bonus) || ![effectiveAtk(candidate),effectiveDef(candidate),effectiveSpd(candidate)].every(Number.isSafeInteger))
      throw new Error('Unsafe formation equipment');
    if (Object.getOwnPropertyDescriptor(stats,slotForType(item.type))?.writable!==true) throw new Error('Invalid formation equipment slot');
    candidates.push(candidate);
  }
  if ((type === 'attack' && !formationAttackNumbersAreSafe(effectiveAtk(),target.def)) ||
      members.some(e=>e.hp>0 && candidates.some(p=>!formationAttackNumbersAreSafe(e.atk,
        playerIncomingMitigation(e.atk,effectiveDef(p),p.armor?.defenseCapBypass === true),
        e.instanceId===coordination?.receiverId ? RECEIVER_HEAVY_MULTIPLIER : 1))))
    throw new Error('Unsupported formation basic Attack state or action');
  if (type === 'observe' && target.observeCount >= Number.MAX_SAFE_INTEGER) throw new Error('Invalid formation observation progress');
  if (spec) {
    if(spec.effect==='growth'&&(![combat.tonicAtk,combat.tonicDef,combat.tonicSpd,effectiveAtk(),effectiveDef(),effectiveSpd()].every(n=>Number.isSafeInteger(n+5))||members.some(e=>!formationAttackNumbersAreSafe(effectiveAtk()+5,e.def))))throw Error('Unsafe tonic growth');
    for (const key of ['heals','damage','minDamage','fuse','evadeTurns','stunTurns']) {
      if (Object.hasOwn(item,key) && (!Number.isSafeInteger(item[key]) || item[key]<0)) throw new Error('Unsafe formation item numbers');
    }
    if (['damage','bomb'].includes(spec.effect) && !Number.isSafeInteger(offensiveItemDamage(item,target)))
      throw new Error('Unsafe formation item damage');
    if (spec.effect === 'damage_all' && members.some(e=>e.hp>0 && !Number.isSafeInteger(offensiveItemDamage(item,e))))
      throw new Error('Unsafe formation item damage');
    if (spec.effect === 'evade' && (item.evadeRate !== BULLET_TIME_EVADE_RATE || !item.evadeTurns)) throw new Error('Unsupported formation buff');
  }
  return {command,members,target,item,spec,...round};
}

// Compatibility API: retain its closed Attack-only schema and capability gate.
// All execution is delegated to the single generalized round below.
function resolveFormationBasicAttackRound(action) {
  validateFormationBasicAttackState(action);
  return resolveFormationRound(action);
}

// One committed player action, one initiative contest per living enemy, and
// one completion boundary even for early victory/defeat/escape. No presentation.
// Closed records: attack/observe + targetInstanceId; item + registry itemId
// (and targetInstanceId only for offensive items); run with no target/policy.
// Headless callers resolve -> create playback -> project the final frame ->
// acknowledgeFormationRound. The session supplies one confirmed menu command.
function resolveFormationRound(action) {
  const {command,members,target,item,spec,round,escape} = validateFormationRoundCommand(action);
  const targetInstanceId = target ? target.instanceId : 'player';
  const extended = !!formationRounds.coordination() || command.type !== 'attack' || statusEffects.length > 0 || combat.evadeTurns > 0 || combat.bombFuse > 0 || combat.tonicAtk>0 || combat.tonicDef>0 || combat.tonicSpd>0;
  const before = extended ? formationCommandSnapshot() : null;
  const events = [];
  // Retain the existing command-specific Slither contract: Attack/Observe
  // reroll before initiative, Item/Run use the current effective speed.
  if (['attack','observe'].includes(command.type) && hasStatusEffect('slither')) {
    const before = slitherSpd;
    slitherSpd = rollSlitherSpd();
    events.push({type:'speed',before,after:slitherSpd});
  }
  const playerId = 'player';
  const initiative = members.filter(member => member.hp > 0).map(member => ({
    actorId: member.instanceId,
    playerFirst: Math.random() < speedWinChance(effectiveSpd(), member.spd),
  }));
  const enemyAction = contest => ({actorType:'enemy', actorId:contest.actorId, targetId:playerId});
  const order = [
    ...initiative.filter(contest => !contest.playerFirst).map(enemyAction),
    {actorType:'player', actorId:playerId, targetId:targetInstanceId},
    ...initiative.filter(contest => contest.playerFirst).map(enemyAction),
  ];
  const finish = outcome => {
    // End effects occur once, never once per opponent or playback frame. An
    // application round is exempt; Bullet Time covers all 3 subsequent rounds.
    if (extended) {
      const effectsBefore = formationEffectSnapshot();
      if (combat.evadeTurns > 0 && !formationRounds.wasApplied('evade',round)) combat.evadeTurns--;
      events.push({type:'round_end',roundBefore:round-1,roundAfter:round,
        effectsBefore,effectsAfter:formationEffectSnapshot()});
    }
    events.push({type:'outcome', outcome});
    const result = extended ? {initiative,order,events,outcome,command,roundBefore:round-1,roundAfter:round,
      before,after:formationCommandSnapshot()} : {initiative, order, events, outcome};
    formationRounds.finish(result,members);
    return extended ? copyFormationData(result) : result;
  };
  // Re-resolve exact identity at execution, never template/name/slot fallback.
  // Membership cannot normally change during this synchronous basic-only round.
  const resolveMember = id => {
    const member = findCombatEnemy(id);
    return members.includes(member) ? member : null;
  };
  const breakSignal = () => {
    const c=formationRounds.coordination();
    if (c?.strikeRound && [c.callerId,c.receiverId].some(id=>resolveMember(id)?.hp===0)) {
      formationRounds.releaseSignal();
      events.push({type:'signal_broken',callerId:c.callerId,receiverId:c.receiverId,
        strikeRound:c.strikeRound,reason:resolveMember(c.callerId)?.hp===0 ? 'caller_dead' : 'receiver_dead'});
    }
  };
  const protect = (damage, recipient) => receiverGuardActive(formationRounds.coordination(),members,recipient.instanceId)
    ? receiverGuardedDamage(damage) : damage;
  for (const planned of order) {
    if (stats.hp <= 0) return finish('defeat');
    const actor = planned.actorType === 'enemy' ? resolveMember(planned.actorId) : stats;
    if (!actor || actor.hp <= 0) {
      events.push({type:'skip', ...planned, reason:actor ? 'actor_dead' : 'actor_removed'});
      continue;
    }
    const recipient = planned.actorType === 'player' && targetInstanceId !== playerId ? resolveMember(targetInstanceId) : stats;
    if (!recipient || recipient.hp <= 0) {
      events.push({type:'cancel', ...planned, reason:recipient ? 'target_dead' : 'target_removed'});
      continue;
    }
    if (planned.actorType === 'player' && command.type !== 'attack') {
      if (command.type === 'item') {
        if (!stats.items.includes(item)) {
          events.push({type:'cancel',...planned,reason:'item_removed'});
          continue;
        }
        const before = formationCommandSnapshot();
        const consumes = !['equip','nothing'].includes(spec.effect);let growth=null;
        if (spec.effect === 'heal') {
          stats.hp += healingItemAmount(item,stats.hp,stats.maxHp);
          if (MUDSLITHER_INFLICTABLE && item.causesMuddied) addStatusEffect('muddied');
        } else if (spec.effect === 'cure') applyStatusCure(item);
        else if (spec.effect === 'growth') {growth=battleTonicOutcome(Math.random(),Math.random());combat['tonic'+growth.stat[0].toUpperCase()+growth.stat.slice(1)]+=growth.amount;}
        else if (spec.effect === 'evade') {
          combat.evadeTurns=item.evadeTurns; formationRounds.applied('evade',round);
        } else if (spec.effect === 'damage') recipient.hp=Math.max(0,recipient.hp-protect(offensiveItemDamage(item,recipient),recipient));
        else if (spec.effect === 'damage_all') {
          // One simultaneous impact: determine protection before changing ANY
          // member's HP. Killing Keeper in this blast cannot expose Receiver
          // mid-blast or make damage depend on descriptor/slot order.
          const impacts=members.filter(e=>resolveMember(e.instanceId)===e && e.hp>0)
            .map(e=>({enemy:e,damage:protect(offensiveItemDamage(item,e),e)}));
          for (const {enemy,damage} of impacts) enemy.hp=Math.max(0,enemy.hp-damage);
        } else if (spec.effect === 'bomb') {
          combat.bombTargetInstanceId=recipient.instanceId; combat.bombFuse=item.fuse;
          combat.bombDamage=item.damage; combat.bombIgnoresDef=!!item.ignoresDef;
          combat.bombJustArmed=false; formationRounds.applied('bomb',round);
        } else if (spec.effect === 'reagent') {
          if (recipient.sex === item.sexBane) recipient.hp=0;
        } else if (spec.effect === 'equip') equipItem(item);
        // Trollbane's authored non-regenerator result and Bait's existing
        // non-equippable no-op are retained. No enemy capabilities are added.
        if (consumes) stats.items.splice(stats.items.indexOf(item),1);
        events.push({type:'item',...planned,itemId:command.itemId,effect:spec.effect,consumed:consumes,
          before,after:formationCommandSnapshot(),...(growth?{growth}:{})});
        if(spec.effect==='escape'&&itemAllowsEncounterEscape(command.itemId,members))return finish('escape');
      } else if (command.type === 'observe') {
        const count = recipient.observeCount++;
        events.push({type:'observe',...planned,countBefore:count,countAfter:recipient.observeCount,
          escapeBefore:recipient.escapeUnlocked,escapeAfter:recipient.escapeUnlocked,
          lines:[...getObservationText(recipient,count)]});
        // No member in the approved subset has observe-gated escape. Never
        // infer a group unlock from one member's observation progress.
      } else {
        const fastest = members.filter(e=>e.hp>0).reduce((a,b)=>b.spd>a.spd?b:a);
        const allowed = escape === 'fastest_living';
        const chance = allowed ? speedWinChance(effectiveSpd(),fastest.spd) : 0;
        const roll = allowed ? Math.random() : null;
        const success = allowed && roll < chance;
        events.push({type:'run',...planned,allowed,opponentId:fastest.instanceId,chance,roll,success});
        if (success) return finish('escape');
      }
      breakSignal();
      if (members.every(member=>member.hp===0)) return finish('victory');
      continue;
    }
    const coordination=formationRounds.coordination();
    if (planned.actorType==='enemy' && actor.instanceId===coordination?.callerId &&
        resolveMember(coordination.receiverId)?.hp>0 && !coordination.strikeRound && round>=coordination.nextSignalRound) {
      formationRounds.signal(round);
      events.push({type:'signal',...planned,receiverId:coordination.receiverId,
        strikeRound:round+1,nextSignalRound:round+2});
      continue; // Signalling replaces the attack and consumes no attack RNG.
    }
    const heavy=planned.actorType==='enemy' && actor.instanceId===coordination?.receiverId &&
      coordination.strikeRound>0 && coordination.strikeRound<=round && resolveMember(coordination.callerId)?.hp>0;
    // Existing production primitives; variance -> critical -> evasion, three
    // RNG calls only for an executing attack. No pre-rolled damage or effects.
    const roll = planned.actorType === 'player'
      ? rollAttackDamage(effectiveAtk(), recipient.def)
      : rollAttackDamage(actor.atk, effectivePlayerIncomingMitigation(actor.atk));
    // Existing curse rule, reached only for newly supported Cursed state.
    const fumbled = planned.actorType === 'player' && hasStatusEffect('cursed') && Math.random() < 0.25;
    if (fumbled) { roll.dmg=1; roll.crit=false; }
    if (heavy) { roll.dmg*=RECEIVER_HEAVY_MULTIPLIER; formationRounds.releaseSignal(); }
    const unprotectedDamage=roll.dmg;
    const guarded=planned.actorType==='player' && receiverGuardActive(coordination,members,recipient.instanceId);
    if (guarded) roll.dmg=receiverGuardedDamage(roll.dmg);
    const evaded = planned.actorType === 'player' ? enemyEvades(recipient) : playerEvades(actor);
    const hpBefore = recipient.hp;
    recipient.hp = Math.max(0, hpBefore - (evaded ? 0 : roll.dmg));
    events.push({type:heavy ? 'heavy_attack' : guarded ? 'guarded_attack' : 'attack', ...planned, attemptedDamage:roll.dmg,
      ...(guarded ? {unprotectedDamage,keeperId:coordination.keeperId} : {}),
      appliedDamage:hpBefore - recipient.hp, critical:roll.crit, evaded,
      hpBefore, hpAfter:recipient.hp});
    breakSignal();
    if (stats.hp <= 0) return finish('defeat');
    if (members.every(member => member.hp === 0)) return finish('victory');
  }
  if (hasStatusEffect('burn')) {
    const damage = Math.floor(Math.random()*21), hpBefore = stats.hp;
    stats.hp=Math.max(0,stats.hp-damage);
    events.push({type:'burn',targetId:'player',attemptedDamage:damage,appliedDamage:hpBefore-stats.hp,hpBefore,hpAfter:stats.hp});
    if (stats.hp===0) return finish('defeat');
  }
  if (combat.bombFuse > 0 && !formationRounds.wasApplied('bomb',round)) {
    const before = formationEffectSnapshot();
    combat.bombFuse--;
    const recipient = resolveMember(combat.bombTargetInstanceId);
    const hpBefore = recipient ? recipient.hp : null;
    const damage = recipient && recipient.hp > 0 && combat.bombFuse===0 ? protect(offensiveItemDamage(
      {damage:combat.bombDamage,ignoresDef:combat.bombIgnoresDef},recipient),recipient) : 0;
    if (recipient && damage) recipient.hp=Math.max(0,recipient.hp-damage);
    if (combat.bombFuse===0 || !recipient || recipient.hp===0) {
      combat.bombFuse=0;combat.bombTargetInstanceId=null;combat.bombDamage=0;combat.bombIgnoresDef=false;
    }
    events.push({type:'bomb_tick',targetId:before.bombTargetInstanceId,before,after:formationEffectSnapshot(),
      attemptedDamage:damage,appliedDamage:recipient ? hpBefore-recipient.hp : 0,hpBefore,hpAfter:recipient ? recipient.hp : null});
    breakSignal();
    if (members.every(member=>member.hp===0)) return finish('victory');
  }
  return finish('ongoing');
}

// HEADLESS historical projection only. Create immediately after resolution,
// before another round or external HP/membership changes. No live references,
// gameplay helpers, RNG, queues, or writes cross into this detached film reel.
function createFormationRoundPlayback(roundResult) {
  assertSinglePlayerExecution();
  if (Object.hasOwn(roundResult || {},'command')) return createFormationCommandPlayback(roundResult);
  const fail = () => { throw new Error('Invalid formation playback history or final snapshot'); };
  const plain = value => value && typeof value === 'object' && !Array.isArray(value) &&
    [Object.getPrototypeOf({}), null].includes(Object.getPrototypeOf(value));
  const record = (value, keys) => {
    if (!plain(value)) fail();
    const fields = Object.getOwnPropertyDescriptors(value);
    if (Reflect.ownKeys(fields).length !== keys.length ||
        keys.some(key => !fields[key] || !Object.hasOwn(fields[key], 'value'))) fail();
    return Object.fromEntries(keys.map(key => [key, fields[key].value]));
  };
  const array = value => {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Object.getPrototypeOf([]) ||
        Reflect.ownKeys(value).length !== value.length + 1) fail();
    const copy = [];
    for (let i = 0; i < value.length; i++) {
      const field = Object.getOwnPropertyDescriptor(value, String(i));
      if (!field || !Object.hasOwn(field, 'value')) fail();
      copy.push(field.value);
    }
    return copy;
  };
  const snapshot = (value, keys) => {
    if (!plain(value)) fail();
    const fields = Object.getOwnPropertyDescriptors(value);
    if (keys.some(key => !fields[key] || !Object.hasOwn(fields[key], 'value'))) fail();
    return Object.fromEntries(keys.map(key => [key, fields[key].value]));
  };
  const validHp = (hp, maxHp) => Number.isSafeInteger(hp) && hp >= 0 && hp <= maxHp;
  if (combat.mode !== 'formation' || !formationExecutionStateAllowed() || !Object.isFrozen(combat.enemies)) fail();
  const player = snapshot(stats, ['hp', 'maxHp']);
  const enemies = array(combat.enemies).map(member => snapshot(member, ['id', 'instanceId', 'slot', 'hp', 'maxHp']));
  if (enemies.length < 2 || enemies.length > 3) fail();
  const participants = new Map([['player', player]]);
  enemies.forEach((enemy, slot) => {
    if (typeof enemy.id !== 'string' || typeof enemy.instanceId !== 'string' ||
        !/^combat_enemy_[1-9]\d*$/.test(enemy.instanceId) || enemy.slot !== slot ||
        participants.has(enemy.instanceId)) fail();
    participants.set(enemy.instanceId, enemy);
  });
  for (const participant of participants.values()) {
    if (!Number.isSafeInteger(participant.maxHp) || participant.maxHp <= 0 || !validHp(participant.hp, participant.maxHp)) fail();
  }
  const result = record(roundResult, ['initiative', 'order', 'events', 'outcome']);
  if (!['ongoing', 'victory', 'defeat'].includes(result.outcome)) fail();
  const initiative = array(result.initiative).map(value => Object.freeze(record(value, ['actorId', 'playerFirst'])));
  let previousSlot = -1;
  for (const contest of initiative) {
    const member = participants.get(contest.actorId);
    if (!member || contest.actorId === 'player' || member.slot <= previousSlot || typeof contest.playerFirst !== 'boolean') fail();
    previousSlot = member.slot;
  }
  if (initiative.length < 1 || initiative.length > enemies.length) fail();
  const actionKeys = ['actorType', 'actorId', 'targetId'];
  const checkAction = action => {
    if (action.actorType === 'player') {
      if (action.actorId !== 'player' || action.targetId === 'player' || !participants.has(action.targetId)) fail();
    } else if (action.actorType === 'enemy') {
      if (action.actorId === 'player' || !participants.has(action.actorId) || action.targetId !== 'player') fail();
    } else fail();
  };
  const order = array(result.order).map(value => {
    const action = record(value, actionKeys); checkAction(action); return Object.freeze(action);
  });
  // Check recorded grouping, never recalculate initiative or combat decisions.
  const expectedIds = [...initiative.filter(c => !c.playerFirst).map(c => c.actorId),
    'player', ...initiative.filter(c => c.playerFirst).map(c => c.actorId)];
  if (order.length !== expectedIds.length || order.some((action,i) => action.actorId !== expectedIds[i])) fail();
  const preparedIds = new Set(initiative.map(contest => contest.actorId));
  if (enemies.some(enemy => enemy.hp > 0 && !preparedIds.has(enemy.instanceId)) ||
      !preparedIds.has(order.find(action => action.actorId === 'player').targetId)) fail();
  const sourceEvents = array(result.events);
  if (sourceEvents.length < 2 || sourceEvents.length > order.length + 1) fail();
  const events = sourceEvents.map((value, index) => {
    if (!plain(value)) fail();
    const type = Object.getOwnPropertyDescriptor(value, 'type')?.value;
    if (type === 'outcome') {
      const event = record(value, ['type', 'outcome']);
      if (index !== sourceEvents.length - 1 || event.outcome !== result.outcome) fail();
      return Object.freeze(event);
    }
    const keys = type === 'attack'
      ? ['attemptedDamage', 'appliedDamage', 'critical', 'evaded', 'hpBefore', 'hpAfter']
      : (type === 'skip' || type === 'cancel') ? ['reason'] : null;
    if (!keys || index >= order.length) fail();
    const event = record(value, ['type', ...actionKeys, ...keys]);
    checkAction(event);
    if (actionKeys.some(key => event[key] !== order[index][key])) fail();
    if (type === 'attack') {
      const target = participants.get(event.targetId);
      if (!validHp(event.hpBefore, target.maxHp) || event.hpBefore === 0 ||
          !validHp(event.hpAfter, target.maxHp) || event.hpAfter > event.hpBefore ||
          !Number.isSafeInteger(event.attemptedDamage) || event.attemptedDamage < 1 ||
          !Number.isSafeInteger(event.appliedDamage) || event.appliedDamage !== event.hpBefore - event.hpAfter ||
          typeof event.critical !== 'boolean' || typeof event.evaded !== 'boolean' ||
          event.appliedDamage !== (event.evaded ? 0 : Math.min(event.hpBefore, event.attemptedDamage))) fail();
    } else {
      const reasons = type === 'skip' ? ['actor_dead', 'actor_removed'] : ['target_dead', 'target_removed'];
      if (!reasons.includes(event.reason)) fail();
    }
    return Object.freeze(event);
  });
  if (events.at(-1).type !== 'outcome' ||
      (result.outcome === 'ongoing' && events.length !== order.length + 1)) fail();
  const actualOutcome = player.hp === 0 ? 'defeat' : enemies.every(enemy => enemy.hp === 0) ? 'victory' : 'ongoing';
  if (result.outcome !== actualOutcome) fail();

  const finalHp = new Map([...participants].map(([id,participant]) => [id, participant.hp]));
  const projectedHp = new Map(finalHp);
  // Reverse only recorded HP transitions in detached numeric storage. Members
  // never targeted use their final snapshot unchanged throughout the reel.
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event.type !== 'attack') continue;
    if (projectedHp.get(event.targetId) !== event.hpAfter) fail();
    projectedHp.set(event.targetId, event.hpBefore);
  }
  let visibleOutcome = 'ongoing';
  const frames = [];
  const frame = (frameIndex, currentEvent) => Object.freeze({
    frameIndex, eventIndex:frameIndex - 1, currentEvent,
    player:Object.freeze({id:'player', hp:projectedHp.get('player'), maxHp:player.maxHp}),
    enemies:Object.freeze(enemies.map(enemy => Object.freeze({...enemy, hp:projectedHp.get(enemy.instanceId)}))),
    complete:frameIndex === events.length, outcome:visibleOutcome,
  });
  frames.push(frame(0, null));
  events.forEach((event, index) => {
    const terminalHp = projectedHp.get('player') === 0 || enemies.every(enemy => projectedHp.get(enemy.instanceId) === 0);
    if (event.type !== 'outcome' && terminalHp) fail();
    if (event.type === 'attack') {
      if (projectedHp.get(event.actorId) === 0 || projectedHp.get(event.targetId) !== event.hpBefore) fail();
      projectedHp.set(event.targetId, event.hpAfter);
    } else if (event.type === 'skip') {
      // Removed identities cannot be historical participants in this retained,
      // fixed-membership contract. A live actor cannot claim a dead-actor skip.
      if (event.reason !== 'actor_dead' || projectedHp.get(event.actorId) !== 0) fail();
    } else if (event.type === 'cancel') {
      // A dead actor would have been skipped first. Missing-target claims are
      // likewise impossible for the queued, retained target already validated.
      if (event.reason !== 'target_dead' || projectedHp.get(event.actorId) === 0 ||
          projectedHp.get(event.targetId) !== 0) fail();
    } else if (event.type === 'outcome') visibleOutcome = event.outcome;
    frames.push(frame(index + 1, event));
  });
  if ([...finalHp].some(([id,hp]) => projectedHp.get(id) !== hp) || visibleOutcome !== result.outcome) fail();
  return Object.freeze({eventCount:events.length, frameCount:frames.length,
    initiative:Object.freeze(initiative), order:Object.freeze(order), frames:Object.freeze(frames)});
}

// New command histories extend the same immutable frame contract. Validation
// uses detached values exclusively; it never calls an effect, combat roll,
// duration tick, inventory writer, observation writer or finalizer.
function createFormationCommandPlayback(source) {
  assertSinglePlayerExecution();
  const fail = () => { throw new Error('Invalid formation playback history or final snapshot'); };
  let result;
  try { result = formationRecord(source,['initiative','order','events','outcome','command','roundBefore','roundAfter','before','after']); }
  catch (_) { fail(); }
  // The pending round is an immutable receipt, not a second state authority.
  // In particular, authored observation text and random escape results cannot
  // be substituted with plausible but unauthentic history.
  if (!formationRounds.isPending(result)) fail();
  const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const record = (v,keys) => { try { return formationRecord(v,keys); } catch (_) { fail(); } };
  const safe = n => Number.isSafeInteger(n) && n >= 0;
  const hp = (n,max) => safe(n) && n <= max;
  if (combat.mode !== 'formation' || !formationExecutionStateAllowed() ||
      !safe(result.roundBefore) || result.roundAfter !== result.roundBefore+1 ||
      !Number.isSafeInteger(result.roundAfter) || !['ongoing','victory','defeat','escape'].includes(result.outcome) ||
      !Array.isArray(result.events) || !Array.isArray(result.order) || !Array.isArray(result.initiative)) fail();
  const members = combat.enemies;
  const effects = value => {
    record(value,FORMATION_EFFECT_FIELDS);
    if (!['evadeTurns','bombFuse','bombDamage','tonicAtk','tonicDef','tonicSpd'].every(k=>safe(value[k])) ||
        typeof value.bombIgnoresDef !== 'boolean' || typeof value.bombJustArmed !== 'boolean' ||
        (value.bombFuse > 0 ? !members.some(e=>e.instanceId===value.bombTargetInstanceId) : value.bombTargetInstanceId !== null)) fail();
  };
  const binding=createReceiverCoordination(members);
  const coordination = value => {
    record(value,['receiverId','callerId','keeperId','strikeRound','nextSignalRound']);
    if (!binding || ['receiverId','callerId','keeperId'].some(k=>value[k]!==binding[k]) ||
        !safe(value.strikeRound) || !safe(value.nextSignalRound) || value.nextSignalRound<1 ||
        (value.strikeRound>0 && value.nextSignalRound!==value.strikeRound+1)) fail();
  };
  const snapshot = value => {
    record(value,['player','enemies','effects',...(binding ? ['coordination'] : [])]);
    if (binding) coordination(value.coordination);
    const p=record(value.player,['id','hp','maxHp','inventory','statuses','equipment','slitherSpd']);
    if (p.id !== 'player' || !safe(p.maxHp) || p.maxHp===0 || !hp(p.hp,p.maxHp) ||
        !Array.isArray(p.inventory) || p.inventory.some(id=>typeof id!=='string' || !Object.hasOwn(ITEM_REGISTRY,id)) ||
        !Array.isArray(p.statuses) || new Set(p.statuses).size!==p.statuses.length || p.statuses.some(s=>!FORMATION_PLAYER_STATUSES.includes(s)) ||
        !safe(p.slitherSpd) || p.slitherSpd<1 || p.slitherSpd>20) fail();
    record(p.equipment,['weapon','armor','shield','accessory']);
    for (const [slot,id] of Object.entries(p.equipment)) if (id!==null &&
        (typeof id!=='string' || !Object.hasOwn(ITEM_REGISTRY,id) || ITEM_REGISTRY[id].type!==slot)) fail();
    if (!Array.isArray(value.enemies) || value.enemies.length!==members.length) fail();
    value.enemies.forEach((e,i)=>{
      record(e,['id','instanceId','slot','hp','maxHp','observeCount','escapeUnlocked']);
      if (e.id!==members[i].id || e.instanceId!==members[i].instanceId || e.slot!==i ||
          !safe(e.maxHp) || e.maxHp===0 || !hp(e.hp,e.maxHp) || !safe(e.observeCount) || e.escapeUnlocked!==false) fail();
    });
    effects(value.effects);
  };
  snapshot(result.before); snapshot(result.after);
  if (!equal(result.after,formationCommandSnapshot()) || result.before.player.maxHp!==result.after.player.maxHp ||
      result.before.enemies.some((e,i)=>e.maxHp!==result.after.enemies[i].maxHp)) fail();
  const command=result.command;
  let spec=null;
  try { if (command.type==='item') spec=formationItemDefinition(command.itemId); } catch (_) { fail(); }
  if(['component','field'].includes(spec?.effect))fail();
  const targeted=['attack','observe'].includes(command.type) || !!spec?.targeted;
  const keys=command.type==='item' ? ['type','itemId',...(targeted?['targetInstanceId']:[])] :
    ['attack','observe'].includes(command.type) ? ['type','targetInstanceId'] : command.type==='run' ? ['type'] : null;
  if (!keys) fail(); record(command,keys);
  const targetId=targeted ? command.targetInstanceId : 'player';
  if (targeted && !result.before.enemies.some(e=>e.instanceId===targetId && e.hp>0)) fail();
  const initialLiving=result.before.enemies.filter(e=>e.hp>0);
  if (result.initiative.length!==initialLiving.length) fail();
  result.initiative.forEach((c,i)=>{
    record(c,['actorId','playerFirst']);
    if (c.actorId!==initialLiving[i].instanceId || typeof c.playerFirst!=='boolean') fail();
  });
  const expected=[...result.initiative.filter(c=>!c.playerFirst).map(c=>({actorType:'enemy',actorId:c.actorId,targetId:'player'})),
    {actorType:'player',actorId:'player',targetId},
    ...result.initiative.filter(c=>c.playerFirst).map(c=>({actorType:'enemy',actorId:c.actorId,targetId:'player'}))];
  if (!equal(expected,result.order)) fail();
  const clone = v => ({player:{...v.player,inventory:[...v.player.inventory],statuses:[...v.player.statuses],equipment:{...v.player.equipment}},
    enemies:v.enemies.map(e=>({...e})),effects:{...v.effects},...(binding ? {coordination:{...v.coordination}} : {})});
  let state=clone(result.before), orderIndex=0, escaped=false, ended=false, outcome='ongoing';
  let appliedEvade=false, appliedBomb=false, sawBomb=false, sawBurn=false, sawSpeed=false;
  const frames=[];
  const entity=id=>id==='player' ? state.player : state.enemies.find(e=>e.instanceId===id);
  const terminal=()=>state.player.hp===0 ? 'defeat' : state.enemies.every(e=>e.hp===0) ? 'victory' : escaped ? 'escape' : 'ongoing';
  const frame=(index,event)=>copyFormationData({frameIndex:index,eventIndex:index-1,currentEvent:event,
    player:state.player,enemies:state.enemies,effects:state.effects,
    completedRounds:ended ? result.roundAfter : result.roundBefore,
    complete:index===result.events.length,outcome,...(binding ? {coordination:state.coordination} : {})});
  frames.push(frame(0,null));
  const checkAction=(event,extra)=>{
    record(event,['type','actorType','actorId','targetId',...extra]);
    const planned=expected[orderIndex++];
    if (!planned || ['actorType','actorId','targetId'].some(k=>event[k]!==planned[k])) fail();
  };
  const damage=(event,allowZero=false)=>{
    const target=entity(event.targetId);
    if (!target || !hp(event.hpBefore,target.maxHp) || target.hp!==event.hpBefore ||
        !hp(event.hpAfter,target.maxHp) || event.hpAfter>event.hpBefore ||
        !safe(event.attemptedDamage) || (!allowZero && event.attemptedDamage===0) ||
        !safe(event.appliedDamage) || event.appliedDamage!==event.hpBefore-event.hpAfter ||
        event.appliedDamage!==(event.evaded ? 0 : Math.min(event.hpBefore,event.attemptedDamage))) fail();
    target.hp=event.hpAfter;
  };
  result.events.forEach((event,index)=>{
    if (!event || typeof event.type!=='string' || (ended && event.type!=='outcome')) fail();
    if (!['round_end','outcome','signal_broken'].includes(event.type) && terminal()!=='ongoing') fail();
    if (event.type==='speed') {
      record(event,['type','before','after']);
      if (index!==0 || sawSpeed || !state.player.statuses.includes('slither') || event.before!==state.player.slitherSpd ||
          !safe(event.after) || event.after<1 || event.after>20) fail();
      state.player.slitherSpd=event.after;sawSpeed=true;
    } else if (['attack','heavy_attack','guarded_attack'].includes(event.type)) {
      checkAction(event,['attemptedDamage','appliedDamage','critical','evaded','hpBefore','hpAfter',
        ...(event.type==='guarded_attack' ? ['unprotectedDamage','keeperId'] : [])]);
      if (entity(event.actorId)?.hp<=0 || entity(event.targetId)?.hp<=0 ||
          (event.actorId==='player' && command.type!=='attack') || typeof event.critical!=='boolean' || typeof event.evaded!=='boolean') fail();
      const c=state.coordination;
      const heavy=!!c && event.actorId===c.receiverId && c.strikeRound>0 && c.strikeRound<=result.roundAfter && entity(c.callerId)?.hp>0;
      const guarded=event.actorId==='player' && receiverGuardActive(c,state.enemies,event.targetId);
      if (event.type!==(heavy ? 'heavy_attack' : guarded ? 'guarded_attack' : 'attack')) fail();
      if (guarded && (event.keeperId!==c.keeperId || !safe(event.unprotectedDamage) || event.unprotectedDamage===0 ||
          event.attemptedDamage!==receiverGuardedDamage(event.unprotectedDamage))) fail();
      if (heavy) {
        if (event.attemptedDamage%RECEIVER_HEAVY_MULTIPLIER!==0) fail();
        c.strikeRound=0;
      }
      damage(event);
    } else if (event.type==='signal') {
      checkAction(event,['receiverId','strikeRound','nextSignalRound']);
      const c=state.coordination;
      if (!c || event.actorId!==c.callerId || event.receiverId!==c.receiverId ||
          entity(c.callerId)?.hp<=0 || entity(c.receiverId)?.hp<=0 || c.strikeRound!==0 ||
          result.roundAfter<c.nextSignalRound || event.strikeRound!==result.roundAfter+1 ||
          event.nextSignalRound!==result.roundAfter+2) fail();
      c.strikeRound=event.strikeRound;c.nextSignalRound=event.nextSignalRound;
    } else if (event.type==='signal_broken') {
      record(event,['type','callerId','receiverId','strikeRound','reason']);
      const c=state.coordination;
      if (!c || !c.strikeRound || event.strikeRound!==c.strikeRound ||
          event.callerId!==c.callerId || event.receiverId!==c.receiverId ||
          event.reason!==(entity(c.callerId)?.hp===0 ? 'caller_dead' : entity(c.receiverId)?.hp===0 ? 'receiver_dead' : null)) fail();
      c.strikeRound=0;
    } else if (event.type==='skip' || event.type==='cancel') {
      checkAction(event,['reason']);
      if (event.type==='skip' ? event.reason!=='actor_dead' || entity(event.actorId)?.hp!==0 :
          event.reason!=='target_dead' || entity(event.actorId)?.hp<=0 || entity(event.targetId)?.hp!==0) fail();
    } else if (event.type==='item') {
      checkAction(event,['itemId','effect','consumed','before','after',...(event.effect==='growth'?['growth']:[])]);
      if (command.type!=='item' || event.actorId!=='player' || state.player.hp<=0 || entity(targetId)?.hp<=0 ||
          event.itemId!==command.itemId || event.effect!==spec.effect || !equal(event.before,state)) fail();
      snapshot(event.after);
      const next=clone(state), p=next.player, target=targetId==='player'?p:next.enemies.find(e=>e.instanceId===targetId), item=spec.item;
      const index=p.inventory.indexOf(command.itemId), consumes=!['equip','nothing'].includes(spec.effect);
      if (index<0 || event.consumed!==consumes) fail();
      if (consumes) p.inventory.splice(index,1);
      if (spec.effect==='heal') {
        const restored=event.after.player.hp-p.hp;
        if (!safe(restored) || restored!==Math.min(item.heals || 0,p.maxHp-p.hp)) fail();
        p.hp=event.after.player.hp;
        if (MUDSLITHER_INFLICTABLE && item.causesMuddied && !p.statuses.includes('muddied')) p.statuses.push('muddied');
      } else if (spec.effect==='cure') {
        p.statuses=p.statuses.filter(status=>!itemCuredStatuses(item).includes(status));
      } else if (spec.effect==='growth'){if(!battleTonicValid(event.growth))fail();const k='tonic'+event.growth.stat[0].toUpperCase()+event.growth.stat.slice(1);next.effects[k]+=event.growth.amount;}
      else if (spec.effect==='evade') {next.effects.evadeTurns=item.evadeTurns;appliedEvade=true;}
      else if (spec.effect==='damage') {
        const after=event.after.enemies.find(e=>e.instanceId===targetId).hp;
        let attempted=offensiveItemDamage(item,members.find(e=>e.instanceId===targetId));
        if (receiverGuardActive(state.coordination,state.enemies,targetId)) attempted=receiverGuardedDamage(attempted);
        if (after!==Math.max(0,target.hp-attempted)) fail();
        target.hp=after;
      } else if (spec.effect==='damage_all') {
        // Validate the copied history against pre-impact protection. Only the
        // detached next snapshot is changed, never a live combatant.
        for (const member of next.enemies.filter(e=>e.hp>0)) {
          let attempted=offensiveItemDamage(item,members.find(e=>e.instanceId===member.instanceId));
          if (receiverGuardActive(state.coordination,state.enemies,member.instanceId)) attempted=receiverGuardedDamage(attempted);
          member.hp=Math.max(0,member.hp-attempted);
        }
      } else if (spec.effect==='bomb') {
        Object.assign(next.effects,{bombFuse:item.fuse,bombDamage:item.damage,bombIgnoresDef:!!item.ignoresDef,
          bombTargetInstanceId:targetId,bombJustArmed:false});appliedBomb=true;
      } else if (spec.effect==='equip') {
        const slot=item.type;
        if (p.equipment[slot]) p.inventory.push(p.equipment[slot]);
        p.equipment[slot]=item.name;p.inventory.splice(index,1);
      }
      // Approved enemies have neither sex nor regeneration. Their authored
      // mismatch result is a consumed, spent action with no enemy-state change.
      if (!equal(next,event.after)) fail();state=next;
      if(spec.effect==='escape'&&itemAllowsEncounterEscape(command.itemId,state.enemies))escaped=true;
    } else if (event.type==='observe') {
      checkAction(event,['countBefore','countAfter','escapeBefore','escapeAfter','lines']);
      const target=entity(event.targetId);
      if (command.type!=='observe' || event.actorId!=='player' || state.player.hp<=0 || !target || target.hp<=0 ||
          event.countBefore!==target.observeCount || event.countAfter!==event.countBefore+1 || !safe(event.countAfter) ||
          event.escapeBefore!==target.escapeUnlocked || event.escapeAfter!==event.escapeBefore ||
          !Array.isArray(event.lines) || !event.lines.length || event.lines.some(s=>typeof s!=='string')) fail();
      target.observeCount=event.countAfter;
    } else if (event.type==='run') {
      checkAction(event,['allowed','opponentId','chance','roll','success']);
      const living=state.enemies.filter(e=>e.hp>0);
      const fastest=living.reduce((a,b)=>members[b.slot].spd>members[a.slot].spd?b:a);
      const allowed=formationRounds.getView()?.escapePolicy==='fastest_living';
      if (command.type!=='run' || event.actorId!=='player' || state.player.hp<=0 || event.allowed!==allowed ||
          event.opponentId!==fastest.instanceId || typeof event.success!=='boolean' ||
          (allowed ? event.chance<0.1 || event.chance>0.9 || typeof event.roll!=='number' || event.roll<0 || event.roll>=1 ||
             event.success!==(event.roll<event.chance) : event.chance!==0 || event.roll!==null || event.success!==false)) fail();
      escaped=event.success;
    } else if (event.type==='burn') {
      record(event,['type','targetId','attemptedDamage','appliedDamage','hpBefore','hpAfter']);
      if (orderIndex!==expected.length || sawBurn || sawBomb || !state.player.statuses.includes('burn') ||
          event.targetId!=='player' || event.attemptedDamage>20) fail();
      damage(event,true);sawBurn=true;
    } else if (event.type==='bomb_tick') {
      record(event,['type','targetId','before','after','attemptedDamage','appliedDamage','hpBefore','hpAfter']);
      if (orderIndex!==expected.length || sawBomb || appliedBomb || state.effects.bombFuse<=0 ||
          !equal(event.before,state.effects) || event.targetId!==state.effects.bombTargetInstanceId) fail();
      const target=entity(event.targetId);if (!target) fail();
      const remaining=state.effects.bombFuse-1;
      let expectedDamage=remaining===0 && target.hp>0 ? (state.effects.bombIgnoresDef ? state.effects.bombDamage :
        Math.max(1,state.effects.bombDamage-members.find(e=>e.instanceId===target.instanceId).def)) : 0;
      if (receiverGuardActive(state.coordination,state.enemies,event.targetId)) expectedDamage=receiverGuardedDamage(expectedDamage);
      if (event.attemptedDamage!==expectedDamage) fail();damage(event,true);
      state.effects.bombFuse=remaining;
      if (remaining===0 || target.hp===0) Object.assign(state.effects,{bombFuse:0,bombDamage:0,bombTargetInstanceId:null,bombIgnoresDef:false});
      if (!equal(event.after,state.effects)) fail();sawBomb=true;
    } else if (event.type==='round_end') {
      record(event,['type','roundBefore','roundAfter','effectsBefore','effectsAfter']);
      if (ended || index!==result.events.length-2 || event.roundBefore!==result.roundBefore || event.roundAfter!==result.roundAfter ||
          !equal(event.effectsBefore,state.effects) || (terminal()==='ongoing' && orderIndex!==expected.length) ||
          (terminal()==='ongoing' && state.player.statuses.includes('burn') && !sawBurn) ||
          (terminal()==='ongoing' && state.effects.bombFuse>0 && !appliedBomb && !sawBomb)) fail();
      if (state.effects.evadeTurns>0 && !appliedEvade) state.effects.evadeTurns--;
      if (!equal(event.effectsAfter,state.effects)) fail();ended=true;
    } else if (event.type==='outcome') {
      record(event,['type','outcome']);
      if (!ended || index!==result.events.length-1 || event.outcome!==result.outcome || event.outcome!==terminal()) fail();
      outcome=event.outcome;
    } else fail();
    frames.push(frame(index+1,event));
  });
  if (!ended || outcome!==result.outcome || result.events.at(-1)?.type!=='outcome' ||
      (result.before.player.statuses.includes('slither') && ['attack','observe'].includes(command.type))!==sawSpeed ||
      !equal(state,result.after)) fail();
  return Object.freeze({eventCount:result.events.length,frameCount:frames.length,
    initiative:result.initiative,order:result.order,frames:Object.freeze(frames)});
}

// Stateless random access. All frames already contain immutable value snapshots;
// repeated/out-of-order reads never advance a cursor or consult live combat.
function projectFormationPlaybackFrame(playback, frameIndex) {
  const fields = playback && typeof playback === 'object' ? Object.getOwnPropertyDescriptors(playback) : {};
  const keys = ['eventCount', 'frameCount', 'initiative', 'order', 'frames'];
  if (!Object.isFrozen(playback) || Reflect.ownKeys(fields).length !== keys.length ||
      keys.some(key => !fields[key] || !Object.hasOwn(fields[key], 'value'))) throw new Error('Invalid formation playback reel');
  const frames = fields.frames.value, frameCount = fields.frameCount.value;
  if (!Array.isArray(frames) || !Object.isFrozen(frames) || frameCount !== frames.length ||
      frameCount !== fields.eventCount.value + 1) throw new Error('Invalid formation playback reel');
  if (!Number.isInteger(frameIndex) || frameIndex < 0 || frameIndex >= frameCount) {
    throw new RangeError('Formation playback frame index out of bounds');
  }
  const frame = Object.getOwnPropertyDescriptor(frames, String(frameIndex));
  if (!frame || !Object.hasOwn(frame, 'value') || !Object.isFrozen(frame.value)) throw new Error('Invalid formation playback frame');
  return frame.value;
}

// No save binding. The closure is the sole
// session authority; members is only a membership-identity binding, never an HP
// copy. Public views contain primitive data and immutable historical frames.
const formationSessionController = (() => {
  let session = null;
  const fail = () => { throw new Error('Invalid formation session operation or stale state'); };
  const requirePhase = phases => {
    if (!session || !phases.includes(session.phase) || combat.mode !== 'formation' ||
        !formationExecutionStateAllowed() || combat.enemies !== session.members) fail();
    return session;
  };
  const selectedAction = state => ({...state.command, targetInstanceId:state.selectedTargetInstanceId});
  const validateSelection = state => validateFormationBasicAttackState({type:'attack',targetInstanceId:state.selectedTargetInstanceId},true);
  const itemRows = () => battleItemGroups().map(({name,item,count}) => Object.freeze({itemId:name,name,count,
    detail:itemStatParen(item), targetsEnemy:formationItemDefinition(name).targeted}));
  const itemWindow = (cursor,total) => Math.max(0,Math.min(cursor-1,Math.max(0,total-3)));
  const resolve = (state, command) => {
    if (state.playback !== null || state.frameIndex !== null) fail();
    const result = resolveFormationRound(command);
    const playback = createFormationRoundPlayback(result);
    state.playback = playback;
    state.frameIndex = 0;
    state.selectedTargetInstanceId = null;
    state.command = null;
    state.phase = 'playback';
    return getView();
  };
  const targetCommand = (state, command) => {
    const {members} = validateFormationBasicAttackState(undefined,true);
    state.command = Object.freeze(command);
    state.selectedTargetInstanceId = (command.type === 'item' &&
      members.find(member=>member.hp>0 && member.instanceId===state.itemTargetInstanceId) ||
      members.find(member=>member.hp>0)).instanceId;
    state.phase = 'targeting';
    return getView();
  };
  const chooseCommand = (state, type) => {
    validateFormationBasicAttackState(undefined,true);
    if (type === 'run') return resolve(state,{type});
    if (type === 'item') {
      const rows = itemRows();
      state.itemCursor = Math.min(state.itemCursor,rows.length);
      state.phase = 'item';
      return getView();
    }
    return targetCommand(state,{type});
  };
  const getView = function() {
    if (arguments.length) fail();
    if (!session) return null;
    const state = requirePhase(['awaiting_action', 'targeting', 'item', 'playback', 'playback_complete', 'victory', 'defeat', 'escape']);
    const frame = state.playback ? projectFormationPlaybackFrame(state.playback, state.frameIndex) : null;
    // During playback even living-target information follows historical HP,
    // not the resolver's already-final live HP. Targeting is unavailable then.
    const members = frame ? frame.enemies : state.members;
    const items = state.phase === 'item' || state.command?.type === 'item' ? itemRows() : [];
    return Object.freeze({
      phase:state.phase,
      // Detached presentation roster. Playback must never reveal resolved live
      // HP ahead of its historical frame; non-playback phases snapshot live HP.
      player:Object.freeze({id:'player', name:stats.name,
        hp:frame ? frame.player.hp : stats.hp, maxHp:frame ? frame.player.maxHp : stats.maxHp}),
      playerStatuses:Object.freeze(frame ? [...(frame.player.statuses || [])] : [...statusEffects]),
      evadeTurns:frame ? (frame.effects?.evadeTurns || 0) : combat.evadeTurns,
      // The warning and guard follow the same historical frame as HP.
      ...((frame ? frame.coordination : formationRounds.coordination())
        ? {coordination:frame ? frame.coordination : formationRounds.coordination()} : {}),
      enemies:Object.freeze(members.map(member => Object.freeze({
        instanceId:member.instanceId, templateId:member.id, slot:member.slot,
        hp:member.hp, maxHp:member.maxHp,
      }))),
      availableActions:Object.freeze(state.phase === 'awaiting_action' ? combatOptions() : []),
      commandCursor:state.commandCursor,
      selectedCommand:state.command?.type || combatOptions()[state.commandCursor],
      selectedItemId:state.command?.itemId || null,
      items:Object.freeze(items), itemCursor:state.itemCursor,
      itemWindowStart:itemWindow(state.itemCursor,items.length+1), itemVisibleRows:3,
      livingTargetInstanceIds:Object.freeze(members.filter(member => member.hp > 0).map(member => member.instanceId)),
      selectedTargetInstanceId:state.selectedTargetInstanceId,
      playbackFrame:frame,
      awaitingAcknowledgement:state.phase === 'playback_complete',
      terminalOutcome:['victory', 'defeat', 'escape'].includes(state.phase) ? state.phase : null,
    });
  };
  return Object.freeze({
    begin() {
      if (arguments.length || session) fail();
      // Pure generalized preflight, not a speculative resolution. Also rejects
      // malformed inventory/equipment and dangling duration state at entry.
      const {members} = validateFormationRoundCommand({type:'run'});
      session = {phase:'awaiting_action', members, selectedTargetInstanceId:null, playback:null, frameIndex:null,
        commandCursor:0,itemCursor:0,itemTargetInstanceId:null,command:null};
      return getView();
    },
    moveCommand(direction) {
      if (arguments.length!==1 || !['previous','next'].includes(direction)) fail();
      const state=requirePhase(['awaiting_action']), count=combatOptions().length;
      state.commandCursor=(state.commandCursor+(direction==='next'?1:count-1))%count;
      return getView();
    },
    confirmCommand() {
      if (arguments.length) fail();
      const state=requirePhase(['awaiting_action']);
      return chooseCommand(state,combatOptions()[state.commandCursor]);
    },
    beginAttack() {
      if (arguments.length) fail();
      const state = requirePhase(['awaiting_action']);
      return chooseCommand(state,'attack');
    },
    moveItem(direction) {
      if (arguments.length!==1 || !['previous','next'].includes(direction)) fail();
      const state=requirePhase(['item']), rows=itemRows();
      state.itemCursor=Math.max(0,Math.min(rows.length,state.itemCursor+(direction==='next'?1:-1)));
      return getView();
    },
    cancelItems() {
      if (arguments.length) fail();
      const state=requirePhase(['item']);
      state.command=null;state.phase='awaiting_action';
      return getView();
    },
    confirmItem() {
      if (arguments.length) fail();
      const state=requirePhase(['item']), rows=itemRows();
      if (state.itemCursor===rows.length) {state.phase='awaiting_action';return getView();}
      const row=rows[state.itemCursor];if (!row || row.count<=0) fail();
      const command={type:'item',itemId:row.itemId};
      return row.targetsEnemy ? targetCommand(state,command) : resolve(state,command);
    },
    moveTarget(direction) {
      if (arguments.length !== 1 || !['previous', 'next'].includes(direction)) fail();
      const state = requirePhase(['targeting']);
      const {members, target} = validateSelection(state);
      const living = members.filter(member => member.hp > 0);
      const next = (living.indexOf(target) + (direction === 'next' ? 1 : -1) + living.length) % living.length;
      state.selectedTargetInstanceId = living[next].instanceId;
      return getView();
    },
    cancelTargeting() {
      if (arguments.length) fail();
      const state = requirePhase(['targeting']);
      validateSelection(state);
      if (state.command.type === 'item') state.itemTargetInstanceId = state.selectedTargetInstanceId;
      state.selectedTargetInstanceId = null;
      state.phase = state.command.type === 'item' ? 'item' : 'awaiting_action';
      state.command = null;
      return getView();
    },
    confirmTarget() {
      if (arguments.length) fail();
      const state = requirePhase(['targeting']);
      return resolve(state,selectedAction(state));
    },
    advancePlayback() {
      if (arguments.length) fail();
      const state = requirePhase(['playback']);
      state.frameIndex++;
      if (state.frameIndex === state.playback.frameCount - 1) state.phase = 'playback_complete';
      return getView();
    },
    acknowledgePlayback() {
      if (arguments.length) fail();
      const state = requirePhase(['playback_complete']);
      const outcome = state.playback.frames[state.frameIndex].outcome;
      acknowledgeFormationRound(state.playback,state.frameIndex);
      if (outcome === 'ongoing') {
        state.playback = null;
        state.frameIndex = null;
        state.phase = 'awaiting_action';
      } else state.phase = outcome; // retain the final immutable terminal frame
      return getView();
    },
    getView,
    // Lifecycle hook only. It cannot clear a battle or discard a live session;
    // setSingleCombatEnemy(null) must have already cleared the sole authority.
    clearAfterCombatCleanup() {
      if (arguments.length || combat.mode !== null || combat.enemies.length !== 0) fail();
      session = null;
    },
  });
})();

// Day on which Kolm was last fought (-1 = never). Resets automatically each new Dayoff.
let sailor_brawl_fight_day = -1;

// Returns the enemy-template pool that a random encounter rolled right now
// would draw from, given the CURRENT location state (inDungeon+dungeonFloor,
// inSluice, inMireVault, or else MAP_METADATA.encounterPool for the active
// map). Extracted out of startCombat() so the debug map inspector
// (render-ui.js's drawDebugInspector()) can display "current encounter
// pool" using the exact same selection the real roll uses, rather than a
// second, driftable copy of it. Does NOT cover the Pale Sentry special case
// in startCombat() (a scripted contract fight, not a pool roll) — see the
// comment there.
//
// East Sluice difficulty curve: the TOP floor (sluiceFloor 1) is as gentle as
// the Verdant Vale overworld (SLUICE_TOP_ENEMY_TEMPLATES — Marsh Wisp / Sluice
// Slime), because it's likely where the player takes their very first fights.
// Descending is the difficulty spike: floors 2–3 jump to the tougher
// SLUICE_ENEMY_TEMPLATES (Reed Grappler / Silt Lurker) to discourage wandering
// deeper before the player is ready, and the Sealed Room keeps its own
// SLUICE_SECRET pool.
function currentEncounterPool() {
  // Special, floor-stepped, non-geographic areas keep their exact legacy selection.
  if (inMireVault) return MIRE_VAULT_ENEMY_TEMPLATES;
  if (inSluice) return inSluiceSealedRoom() ? SLUICE_SECRET_ENEMY_TEMPLATES
              : sluiceFloor === 1           ? SLUICE_TOP_ENEMY_TEMPLATES
              :                               SLUICE_ENEMY_TEMPLATES;
  if (inDungeon) return dungeonFloor === 1                    ? DUNGEON_ENEMY_TEMPLATES
               : dungeonFloor === 2 || dungeonFloor === 3     ? DUNGEON2_ENEMY_TEMPLATES
               : dungeonFloor === 4 || dungeonFloor === 5     ? DUNGEON2_ENEMY_TEMPLATES
               : dungeonFloor === 6 || dungeonFloor === 7     ? DUNGEON6_ENEMY_TEMPLATES
               : dungeonFloor === 8                           ? DUNGEON8_ENEMY_TEMPLATES
               :                                                DUNGEON_HORROR_ENEMY_TEMPLATES;
  // Placed regional overworld: the pool is owned by the physical chunk beneath the
  // player's STANDING POINT in world space — the SAME shared authority the roll gate
  // (encounterGeographyOk) uses, so eligibility and pool selection can never
  // disagree. FAIL CLOSED: on a placed regional map with unresolved / void /
  // inconsistent geography, return the empty no-pool result (EMPTY_ENCOUNTER_POOL) —
  // NEVER the stale activeMap pool. Behaviour-neutral: when the standing point is on
  // the active chunk (always, today) this is exactly the active map's catalog pool
  // (with the legacy null -> ENEMY_TEMPLATES fallback for a placed pool-less map).
  const activeMapId = mapRegistryId(activeMap);
  if (typeof regionalEncounterResolution === 'function') {
    const r = regionalEncounterResolution();
    if (r.regional) return r.ok ? (r.pool || ENEMY_TEMPLATES) : EMPTY_ENCOUNTER_POOL;
  }
  // Nonregional / unplaced -> the unchanged legacy MAP_METADATA fall-through.
  return (MAP_METADATA[activeMapId] && MAP_METADATA[activeMapId].encounterPool) || ENEMY_TEMPLATES;
}
// The established empty / no-pool result: a frozen empty pool. currentEncounterPool()
// returns it when placed-regional geography fails closed; startCombat() treats an
// empty pool as "no encounter" (returns without activating combat or rolling).
const EMPTY_ENCOUNTER_POOL = Object.freeze([]);
if (typeof window !== 'undefined') window.EMPTY_ENCOUNTER_POOL = EMPTY_ENCOUNTER_POOL;

function startCombat() {
  if(typeof travellersRiseCamp!=='undefined'&&travellersRiseCamp.blocksInput())return false;
  assertSinglePlayerExecution();
  if (canonicalPartyCombat.hasMultipleMembers() || currentEncounterPool()===FEN_LOGGERS_HUT.pool || currentEncounterPool().some(entry=>
      (entry.enemies||[entry.id]).some(id=>ENEMY_TEMPLATE_REGISTRY[id]?.fenTactic||ENEMY_TEMPLATE_REGISTRY[id]?.ruinsAction))) return startCanonicalPartyEncounter();
  // Pale Sentry: appears on MAP_N2 once the contract is accepted, until it is killed.
  // Keyed off the CANONICAL physical-map id (the regional authority), not the
  // `activeMap` compatibility projection — a placed regional chunk's identity comes
  // from the canonical world point, and reading it off `activeMap` is exactly the
  // anti-pattern AGENTS.md warns against. On a broken/void canonical invariant this
  // fails closed (no id, no Sentry), the same way the encounter-geography gate that
  // reaches this call already does.
  const _sentryMapId = (typeof regionalActiveMapId === 'function') ? regionalActiveMapId() : mapIdForRef(activeMap);
  if (_sentryMapId === 'MAP_N2' && sentry_quest_started && !sentry_quest_done) {
    if (!scriptedCombatEntry.preflight('pale_sentry')) return;
    combat.enemy          = { ...PALE_SENTRY_TEMPLATE, hp: pale_sentry_hp };
    combat.active         = true;
    combat.phase          = 'choose';
    combat.cursor         = 0;
    combat.messageQueue   = [];
    combat.message        = 'A pale shape rises from the fen grass. It is very large.';
    combat.pendingVictory = false;
    combat.pendingDefeat  = false;
    combat.pendingEscape  = false;
    combat.flashTimer     = 8;
    combat.isPaleSentry   = true;
    return;
  }
  // Dungeon floors, the sluice, and Mirethyst's Vault keep their existing
  // state-flag-driven branching (inDungeon+dungeonFloor, inSluice,
  // inMireVault) rather than reading MAP_METADATA directly here: those
  // areas are stepped through via dungeonFloor/sluiceFloor counters, not a
  // 1:1 "this activeMap always means this pool" mapping the way plain
  // overworld maps are, so changing the *selection mechanism* for them
  // risked altering behaviour for no benefit -- see MAP_METADATA's header
  // comment (data.js) for the same reasoning applied to items/locationName.
  // Every plain overworld map's pool (what used to be the
  // thornmereMap/northBasinMap/farMap/activeMap===MAP ladder below) now
  // comes from MAP_METADATA.encounterPool instead -- a new outdoor map with
  // encounters needs zero changes here, just a metadata entry.
  const pool = currentEncounterPool();
  // Empty / no-pool contract (e.g. placed-regional geography failed closed): no
  // encounter. Return BEFORE selecting an enemy, so combat never activates and no
  // enemy-selection randomness is consumed. Unreachable via the normal roll (the
  // encounterGeographyOk() gate already prevents the roll), but this makes a direct
  // startCombat() caller fail closed too.
  if (!Array.isArray(pool) || pool.length === 0) return;
  let t = pool[Math.floor(Math.random() * pool.length)];
  // North Basin outdoor squares: ~1 fight in 16 is a Swamp Donkey instead of a
  // normal pool draw — uncommon, and a real spike (mostly its attack). Keyed
  // on MAP_METADATA region/type so it covers all five squares (South Approach,
  // Reservoir, Silt Flats, West Shore, Upper Reach) and nothing else.
  const _nbMeta = (typeof MAP_METADATA !== 'undefined') ? MAP_METADATA[mapRegistryId(activeMap)] : null;
  if (_nbMeta && _nbMeta.region === 'North Basin' && _nbMeta.type === 'outdoor' && Math.random() < 1 / 16) {
    t = SWAMP_DONKEY_TEMPLATE;
  }
  combat.enemy          = { ...t };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = combat.enemy.id === 'enemy_tallyman'
    ? 'Something unfolds from the corner of the room.'
    : combat.enemy.id === 'enemy_swamp_donkey'
    ? 'The reeds crash apart — a Swamp Donkey barrels out, all muscle and bad temper.'
    : `A ${combat.enemy.name} appeared!`;
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  // 1-in-256 chance: override with 23
  if (Math.random() < 1 / 256) {
    const r23 = () => 23 * Math.ceil(Math.random() * 23);
    const hp = r23();
    const gA = r23(), gB = r23();
    combat.enemy = {
      id: 'enemy_23',
      name: '23',
      hp: hp, maxHp: hp,
      atk: r23(), def: r23(), spd: r23(),
      xp: r23(),
      goldMin: Math.min(gA, gB), goldMax: Math.max(gA, gB),
    };
    combat.message = '23.';
    combat.is23    = true;
  }
  // The Seep (template `splits`): the formless mass divides once when defeated —
  // a smaller Seep is fought immediately after (handled in the victory phase, via
  // startSeepSplitCombat). Not armed if the 23 override replaced the enemy above.
  if (combat.enemy && combat.enemy.splits) {
    combat.isSeepSplit        = true;
    combat.seepSplitRemaining = 1;   // one follow-up (the smaller half)
  }
}

// Selection is upstream of the canonical entry transaction. Preserve the
// authored ordinary pool, North Basin override and rare-23 draw sequence, but
// install no singleton enemy/state while deciding which encounter was selected.
function startCanonicalPartyEncounter() {
  persistentParty.combatSnapshot();
  const mapId=typeof regionalActiveMapId==='function'?regionalActiveMapId():mapIdForRef(activeMap);
  if(mapId==='MAP_N2'&&sentry_quest_started&&!sentry_quest_done)
    return scriptedPartyEncounters.start('pale_sentry');
  const pool=currentEncounterPool();
  if(pool===EMPTY_ENCOUNTER_POOL)return; // the geographic no-encounter sentinel
  // Validate EVERY authored entry and its actual party/formation combination
  // before selection or override RNG. Selection remains the data authority's
  // single draw; neither validation pass allocates identities or installs state.
  const table=encounterFormations.normalizePool(pool);
  const templatesFor=formation=>formation.enemies.map(id=>ENEMY_TEMPLATE_REGISTRY[id]);
  for(const formation of table.formations)
    canonicalPartyCombat.validate({enemies:templatesFor(formation),escape:'fastest_living'});
  const meta=MAP_METADATA[mapRegistryId(activeMap)];
  const basin=meta&&meta.region==='North Basin'&&meta.type==='outdoor';
  if(basin)canonicalPartyCombat.validate({enemies:[SWAMP_DONKEY_TEMPLATE],escape:'fastest_living'});
  let enemies=templatesFor(encounterFormations.select(pool));
  const roll=()=>{const value=Math.random();if(!Number.isFinite(value)||value<0||value>=1)
    throw Error('Canonical party encounter: invalid selection RNG');return value;};
  // Overrides replace the whole encounter, in the original order. Generated
  // values are issued only on success and undergo actual-state preflight in
  // enter() before installation. No discarded formation is ever installed.
  if(basin&&roll()<1/16)enemies=[SWAMP_DONKEY_TEMPLATE];
  if(roll()<1/256)enemies=[canonicalEnemyRecords.generated()];
  return canonicalPartyCombat.enter({enemies,escape:'fastest_living'});
}

// Read-only scripted-entry preparation. World callers use the same check before
// staging dialogue/choices; starters recheck at installation. This owns neither
// combat execution nor quest prerequisites (the authored interaction owns those).
const scriptedCombatEntry = (() => {
  const callbacks = new WeakMap();
  const routes = Object.freeze({
    boss:'startBossCombat', warden:'startWardenCombat', fort_guard:'startFortGuardCombat',
    fort_polwick:'startFortPolwickCombat', fort_essa:'startFortEssaCombat',
    mulholland:'startMulhollandCombat', den_wraith:'startDenWraithCombat',
    takomo:'startTakomoCombat', kolm_brawler:'startSailorBrawlCombat',
    lensweb_spider:'startLenswebSpiderCombat', mimic_potion:'startMimicPotionCombat',
    mire_toad_spawn:'startMireToadSpawnCombat',
  });
  const templates = name => ({
    startBossCombat:[BOSS_TEMPLATE], startWardenCombat:[BRIAR_WARDEN_TEMPLATE],
    startFortGuardCombat:[SMUGGLER_GUARD_TEMPLATE], startFortPolwickCombat:[POLWICK_TEMPLATE],
    startFortEssaCombat:[ESSA_TEMPLATE], startMulhollandCombat:[MULHOLLAND_TEMPLATE],
    startDenWraithCombat:[DEN_WRAITH_TEMPLATE], startSailorBrawlCombat:[SAILOR_BRAWLER_TEMPLATE],
    startTakomoCombat:[TAKOMO_TEMPLATE], startMimicPotionCombat:[MIMIC_POTION_TEMPLATE],
    startLenswebSpiderCombat:[LENSWEB_SPIDER_TEMPLATE],
    startTrappedDrownedCombat:[SUNKEN_GALLERY_ENEMY_TEMPLATES[0]],
    startRainfishCombat:[RAINFISH_TEMPLATE],
    startSeepSplitCombat:[ENEMY_TEMPLATE_REGISTRY.enemy_the_seep],
    startMireToadSpawnCombat:[ENEMY_TEMPLATE_REGISTRY.enemy_mire_toad_male,ENEMY_TEMPLATE_REGISTRY.enemy_mire_toad_female],
    pale_sentry:[PALE_SENTRY_TEMPLATE],
  })[name];
  const fail = message => { throw Error('Scripted combat entry: '+message); };
  const preflight = (name, remaining) => {
    assertSinglePlayerExecution();
    const candidates = templates(name);
    if (!candidates) fail('unknown starter '+name);
    const route=Object.keys(routes).find(id=>routes[id]===name);
    if (route && typeof ENCOUNTER_HANDLERS[route]!=='function') fail('missing encounter handler '+route);
    // Legacy singleton replacement is an established preparation contract.
    // World/dialogue entry below requires idle combat; foreign owners never pass.
    if (!['single',null].includes(combat.mode) || combat.enemies.length>1 ||
        canonicalPartyCombat.isActive() || persistentParty.isCombatPending() ||
        formationCombatLab.isOpen() || partyCombatLab.isActive() || galleryReceiverEncounter.isLocked())
      fail('combat owner is not idle');
    if (!Number.isSafeInteger(combatEnemyInstanceSequence) || combatEnemyInstanceSequence < 0 ||
        combatEnemyInstanceSequence >= Number.MAX_SAFE_INTEGER)
      fail('runtime identity capacity exhausted');
    // The legacy missing-template paths remain inert, now before selection RNG.
    if (candidates.some(t=>!t)) return false;
    for (const t of candidates) {
      const fields=Object.getOwnPropertyDescriptors(t);
      if (Reflect.ownKeys(fields).some(k=>!Object.hasOwn(fields[k],'value')) ||
          ['instanceId','slot','observeCount','escapeUnlocked'].some(k=>k in t))
        fail('invalid enemy template metadata');
      if (!['hp','maxHp','atk','def','spd','xp','goldMin','goldMax'].every(k=>Number.isSafeInteger(t[k])&&t[k]>=0) ||
          !t.hp || t.hp>t.maxHp || t.goldMax<t.goldMin || typeof t.id!=='string') fail('invalid enemy template');
    }
    if (remaining!==undefined && (!Number.isInteger(remaining)||remaining<0||remaining>2)) fail('invalid chain count');
    if (!Number.isFinite(stats.hp)||stats.hp<=0||!Array.isArray(stats.items)||!Array.isArray(statusEffects)) fail('invalid player state');
    for (const [key,field] of Object.entries(Object.getOwnPropertyDescriptors(combat)))
      if (Object.hasOwn(field,'value') && field.writable!==true) fail('combat field is not writable: '+key);
    if (name==='startLenswebSpiderCombat' && (lighthouse_spider_resolved || !getActiveLighthouseObjective())) return false;
    if (name==='startTrappedDrownedCombat' && (window.sunken_gallery_drowned_slain || window.sunken_gallery_drowned_freed)) return false;
    if (name==='pale_sentry' && (!Number.isSafeInteger(pale_sentry_hp) || pale_sentry_hp<=0 || pale_sentry_hp>PALE_SENTRY_TEMPLATE.maxHp))
      fail('invalid persistent Sentry HP');
    return true;
  };
  const check = (name,remaining) => requireSingletonEncounter(name,remaining);
  const dialogueCheck = id => {
    if(id==='gallery_receiver') return true; // separate established Formation owner
    if(combat.active) fail('combat owner is not idle');
    if(!routes[id] || typeof ENCOUNTER_HANDLERS[id]!=='function') {
      console.warn('Scripted combat entry: unknown dialogue encounter '+id);
      return false;
    }
    if (!check(routes[id],id==='mire_toad_spawn'?2:undefined)) return false;
    if (id==='kolm_brawler' && (!Number.isSafeInteger(stats.gold)||stats.gold<50)) fail('Kolm stake unavailable');
    if (id==='mimic_potion') {
      if (!PICKUP_REGISTRY.pickup_sunken_gallery_mimic) fail('missing Mimic pickup');
      if (PICKUP_REGISTRY.pickup_sunken_gallery_mimic.picked) return false;
    }
    return true;
  };
  return Object.freeze({preflight, dialogue:dialogueCheck,
    callback(name,callback,remaining,eligible=()=>true) {
      if(typeof callback!=='function') fail('invalid callback');
      const route=Object.keys(routes).find(id=>routes[id]===name);
      const checkEntry=()=>{
        if(!eligible()) return true; // e.g. the existing insufficient-stake dialogue
        if(combat.active) fail('combat owner is not idle');
        if(!check(name,remaining)) return false;
        return route && remaining===undefined ? dialogueCheck(route) : true;
      };
      const wrapped=function(){if(checkEntry())return callback();};
      callbacks.set(wrapped,checkEntry);return wrapped;
    },
    checkCallback(callback) {
      if(callback!=null && typeof callback!=='function') fail('invalid callback');
      if(!canonicalPartyCombat.checkHandoffCallback(callback))return false;
      return callbacks.has(callback)?callbacks.get(callback)():true;
    },
  });
})();

// The Seep's second half — a smaller mass that pulls itself together after the
// parent is struck down. Reduced HP and only token rewards (the parent already
// paid out); its danger is the extra round of atk-45 swings, not more loot.
function startSeepSplitCombat(remaining) {
  assertSinglePlayerExecution();
  if (!requireSingletonEncounter("startSeepSplitCombat", remaining)) return;
  const t = ENEMY_TEMPLATE_REGISTRY.enemy_the_seep;
  if (!t) return; // Registry corruption: fail closed without creating combat.
  combat.enemy = { ...t, hp: 20, maxHp: 20, xp: 20, goldMin: 0, goldMax: 3 };
  combat.active            = true;
  combat.phase             = 'choose';
  combat.cursor            = 0;
  combat.messageQueue      = [];
  combat.message           = 'The severed mass gathers itself into a smaller Seep!';
  combat.pendingVictory    = false;
  combat.pendingDefeat     = false;
  combat.pendingEscape     = false;
  combat.flashTimer        = 8;
  combat.isSeepSplit       = true;
  combat.seepSplitRemaining = remaining;
}

function startRainfishCombat(remaining) {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startRainfishCombat',remaining);
  if (!requireSingletonEncounter("startRainfishCombat", remaining)) return;
  // remaining: how many fights still come AFTER this one (2 = first of 3, 1 = second, 0 = last)
  const intros = [
    'The last one turns on you.',      // remaining === 0
    'A second one closes in.',         // remaining === 1
    'A rainfish erupts from beneath the bank!', // remaining === 2
  ];
  combat.enemy             = { ...RAINFISH_TEMPLATE };
  combat.active            = true;
  combat.phase             = 'choose';
  combat.cursor            = 0;
  combat.messageQueue      = [];
  combat.message           = intros[Math.min(remaining, 2)];
  combat.pendingVictory    = false;
  combat.pendingDefeat     = false;
  combat.pendingEscape     = false;
  combat.flashTimer        = 8;
  combat.isRainfish        = true;
  combat.rainfishRemaining = remaining;
}

// Northern Fen spawning-site event. Each fight independently chooses one of
// the two otherwise-identical Mire Toad templates, so the jack/hen sequence is
// freshly randomized for every investigation rather than authored or saved.
function startMireToadSpawnCombat(remaining) {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startMireToadSpawnCombat',remaining);
  if (!requireSingletonEncounter("startMireToadSpawnCombat", remaining)) return;
  const ids = ['enemy_mire_toad_male', 'enemy_mire_toad_female'];
  const t = ENEMY_TEMPLATE_REGISTRY[ids[Math.floor(Math.random() * ids.length)]];
  if (!t) return; // Registry corruption: fail closed without creating combat.

  const intros = [
    'The last Mire Toad surges out of the churned reeds!',
    'A second Mire Toad heaves itself from the spawning bed!',
    'A Mire Toad bursts through the reed mat!',
  ];
  combat.enemy             = { ...t };
  combat.active            = true;
  combat.phase             = 'choose';
  combat.cursor            = 0;
  combat.messageQueue      = [];
  combat.message           = intros[Math.min(remaining, 2)];
  combat.pendingVictory    = false;
  combat.pendingDefeat     = false;
  combat.pendingEscape     = false;
  combat.flashTimer        = 8;
  combat.isMireToadSpawn   = true;
  combat.mireToadRemaining = remaining;
}

function endCombat() {
  assertSinglePlayerExecution();
  // Persist Pale Sentry HP so the player can chip it down over multiple encounters.
  if (combat.isPaleSentry && combat.enemy) {
    pale_sentry_hp = Math.max(0, combat.enemy.hp);
    syncQuestFlagsToWindow();
  }
  combat.active      = false;
  combat.enemy       = null;
  combat.cooldown    = ENCOUNTER_COOLDOWN;
  combat.fireCastTimer = 0;
  combat.polwickHasCast = false;
  removeStatusEffect('burn');     // Burn is combat-only — it wears off when the fight ends.
  removeStatusEffect('dazzled');  // Dazzled (dust) is likewise combat-only — the eyes clear when the fight ends.
  combat.isBoss        = false;
  combat.isWarden      = false;
  combat.isFortGuard   = false;
  combat.isFortPolwick = false;
  combat.isFortEssa    = false;
  combat.isMulholland      = false;
  combat.isPaleSentry      = false;
  combat.isRainfish        = false;
  combat.rainfishRemaining = 0;
  combat.isMireToadSpawn   = false;
  combat.mireToadRemaining = 0;
  combat.isDenWraith       = false;
  combat.isSailorBrawl     = false;
  combat.isTakomo          = false;
  combat.is23              = false;
  // Discard any pending lighthouse boss-event state on EVERY combat exit
  // (victory finalizes and grants BEFORE reaching here; defeat, flight without
  // the Observe unlock, and any abnormal cancellation all reach here having
  // granted nothing and left lighthouse_spider_resolved untouched).
  combat.isLenswebSpider           = false;
  combat.pendingLighthouseObjective = null;
  combat.tonicAtk=0;combat.tonicDef=0;combat.tonicSpd=0;
  combat.evadeTurns        = 0;
  combat.enemyStunTurns    = 0;     // Trollbane's heal-lock is battle-local — it never carries between fights
  combat.corrosion         = 0;     // acid armor-melt is combat-only — cleared with the fight
  combat.isSeepSplit       = false;
  combat.seepSplitRemaining = 0;
  combat.gullStole         = false;
  combat.gullStolenAmount  = 0;
  combat.bombFuse          = 0;     // a primed Bomb is battle-local — it does not carry between fights
  combat.bombTargetInstanceId = null;
  combat.bombDamage        = 0;
  combat.bombIgnoresDef    = false;
  combat.bombJustArmed     = false;
}

// Developer checkpoint cleanup. It deliberately skips combat outcomes,
// rewards and story callbacks because a complete validated session replaces
// the current runtime immediately afterward.
function resetCombatForStoryCheckpoint() {
  combatActive=false;
  setSingleCombatEnemy(null);
  combatPlayerState.resetForStoryCheckpoint();
  for (const [key,value] of Object.entries(FORMATION_NEUTRAL_COMBAT_STATE)) combat[key]=value;
  combat.cursor=0;combat.itemCursor=0;combat.cooldown=0;combat.messageQueue=[];
  combatEnemyInstanceSequence=0;completedSingleVictoryReceipt=null;
  trappedDrownedEnemy=null;lenswebSpiderEnemy=null;
  return true;
}

function startBossCombat() {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startBossCombat');
  if (!requireSingletonEncounter("startBossCombat")) return;
  combat.enemy          = { ...BOSS_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'Wrongteeth lurches forward!';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isBoss         = true;
}

function startWardenCombat() {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startWardenCombat');
  if (!requireSingletonEncounter("startWardenCombat")) return;
  combat.enemy          = { ...BRIAR_WARDEN_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'The Briar Warden turns to face you. It does not retreat.';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isWarden       = true;
}

function startFortGuardCombat() {
  assertSinglePlayerExecution();
  if (!requireSingletonEncounter("startFortGuardCombat")) return;
  combat.enemy          = { ...SMUGGLER_GUARD_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'The guard draws a blade. They\u2019re not playing at soldiers.';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isFortGuard    = true;
}

function startFortPolwickCombat() {
  assertSinglePlayerExecution();
  if (!requireSingletonEncounter("startFortPolwickCombat")) return;
  combat.enemy          = { ...POLWICK_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'Polwick lunges forward\u2014 faster than he looked.';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isFortPolwick  = true;
  combat.polwickHasCast = false;   // first hit of the fight always casts fire
}

function startFortEssaCombat() {
  assertSinglePlayerExecution();
  if (!requireSingletonEncounter("startFortEssaCombat")) return;
  combat.enemy          = { ...ESSA_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'Essa throws herself at you\u2014 she has nothing left to lose.';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isFortEssa     = true;
}

function startMulhollandCombat() {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startMulhollandCombat');
  if (!requireSingletonEncounter("startMulhollandCombat")) return;
  combat.enemy          = { ...MULHOLLAND_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'Mulholland turns. What it registers is not fear.';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isMulholland   = true;
}

function startDenWraithCombat() {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startDenWraithCombat');
  if (!requireSingletonEncounter("startDenWraithCombat")) return;
  combat.enemy          = { ...DEN_WRAITH_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'Something shifts in the corner. It has been waiting.';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isDenWraith    = true;
}

function startSailorBrawlCombat() {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startSailorBrawlCombat');
  if (!requireSingletonEncounter("startSailorBrawlCombat")) return;
  combat.enemy          = { ...SAILOR_BRAWLER_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'Kolm throws the first punch before you are ready.';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isSailorBrawl  = true;
}

function startTakomoCombat() {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startTakomoCombat');
  if (!requireSingletonEncounter("startTakomoCombat")) return;
  combat.enemy          = { ...TAKOMO_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'The heat in here is not from the walls.';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isTakomo       = true;
}

// Sunken Gallery trap. Dispatched from the far-corner "dropped potion" sparkle
// (interactions.js ENCOUNTER_HANDLERS['mimic_potion']) once its two-page "It
// attacks you!" dialogue closes. An ordinary scripted enemy — no special flag,
// so victory/defeat/flee all resolve generically; its guaranteed Potion drop is
// handled by applyKillRewards' `guaranteedDrop` path.
function startMimicPotionCombat() {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startMimicPotionCombat');
  if (!requireSingletonEncounter("startMimicPotionCombat")) return;
  combat.enemy          = { ...MIMIC_POTION_TEMPLATE };
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'The potion rears up on a glistening foot — it was never a potion at all!';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
}

// Abandoned Lighthouse lens event. Dispatched from the reach-through-the-web
// dialogue (interactions.js ENCOUNTER_HANDLERS['lensweb_spider']) once its last
// page closes. Snapshots the validated route objective from the SINGLE quest
// authority at start time and holds it as battle-local pending reward — the item
// is NOT in inventory yet, so a defeat here can't become an item exploit. Poison
// (from the bite) is applied AFTER the combat fields are set up, so nothing in the
// normal battle setup erases it; addStatusEffect is idempotent and applies no
// immediate damage tick. Fails atomically: if the objective is missing/malformed
// or the spider is already resolved, no combat starts and nothing is left pending.
function startLenswebSpiderCombat() {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startLenswebSpiderCombat');
  if (!requireSingletonEncounter("startLenswebSpiderCombat")) return;
  if (lighthouse_spider_resolved) return;             // never re-run the event
  const objective = getActiveLighthouseObjective();   // the one route/item authority
  if (!objective) return;                             // malformed/none: fail closed, no combat

  combat.enemy          = { ...LENSWEB_SPIDER_TEMPLATE };
  lenswebSpiderEnemy    = combat.enemy;
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'The web shudders. The spider rushes down its threads at you!';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
  combat.isLenswebSpider = true;
  combat.pendingLighthouseObjective = objective;

  // Poison from the bite is attempted only now, after setup. The ordinary Fen
  // Mask ward can block it; there is no lighthouse-specific status variant or
  // extra out-of-cadence damage tick.
  triggerPoison();
}

// The ONE idempotent finalization authority for the lens event, shared by victory
// and successful Observe-gated escape. Grants exactly one pending route item and
// flips the persistent resolved flag, at most once. Returns the granted objective
// name (for aftermath text), or null if there was nothing to finalize (already
// resolved, or no pending objective — e.g. a repeat outcome callback). It does NOT
// touch XP/gold (victory's applyKillRewards owns those) and does NOT clear the
// pending state — endCombat() does that on the way out.
function finalizeLenswebSpiderEvent() {
  assertSinglePlayerExecution();
  if (lighthouse_spider_resolved) return null;
  const objective = combat.pendingLighthouseObjective;
  if (!objective) return null;
  const enemy=lenswebSpiderEnemy;
  const victory=combat.phase==='victory' && combat.pendingVictory && enemy?.hp===0 &&
    singletonRewardedEnemies.get(enemy)==='complete';
  const escape=combat.pendingEscape && enemy?.escapeUnlocked && enemy.observeCount>0;
  if (!enemy || !combat.active || combat.enemy!==enemy || stats.hp<=0 ||
      combat.messageQueue.length || (!victory&&!escape) || objective!==getActiveLighthouseObjective())
    throw Error('Invalid Lensweb Spider finalization');
  grantItem(objective);
  lighthouse_spider_resolved = true;
  syncQuestFlagsToWindow();
  return objective;
}

// The Sunken Gallery's trapped Pale Drowned, when the player chooses to put it
// down rather than free it (interactions.js). An ordinary Pale Drowned fight
// (SUNKEN_GALLERY_ENEMY_TEMPLATES[0]) with its own opening line — victory,
// defeat, and flight are all handled by the generic combat resolution. The
// persistent slain flag is written only on acknowledged victory. A private
// runtime binding distinguishes this event from ordinary Pale Drowned encounters.
let trappedDrownedEnemy = null;
let lenswebSpiderEnemy = null;
const singletonRewardedEnemies = new WeakMap();
function startTrappedDrownedCombat() {
  assertSinglePlayerExecution();
  if(canonicalPartyCombat.hasMultipleMembers())return scriptedPartyEncounters.start('startTrappedDrownedCombat');
  if (!requireSingletonEncounter("startTrappedDrownedCombat")) return;
  combat.enemy          = { ...SUNKEN_GALLERY_ENEMY_TEMPLATES[0] };
  trappedDrownedEnemy   = combat.enemy;
  combat.active         = true;
  combat.phase          = 'choose';
  combat.cursor         = 0;
  combat.messageQueue   = [];
  combat.message        = 'The Pale Drowned wrenches free of the silt and turns on you.';
  combat.pendingVictory = false;
  combat.pendingDefeat  = false;
  combat.pendingEscape  = false;
  combat.flashTimer     = 8;
}
window.startTrappedDrownedCombat = startTrappedDrownedCombat;

// Clears and re-populates JOB_BOARD_NOTICES (Calwick) and DRENWICK_JOB_BOARD_NOTICES
// based on current quest state. Call whenever a relevant quest flag changes, and once on loadGame().
function refreshJobBoard() {
  JOB_BOARD_NOTICES.length = 0;
  DRENWICK_JOB_BOARD_NOTICES.length = 0;

  // ── Calwick board ────────────────────────────────────────────────────────────
  // Schilling the Bear
  if (day >= 2 && !schilling_returned) {
    JOB_BOARD_NOTICES.push(
      schilling_quest_started
        ? 'MISSING \u2014 IN PROGRESS. Child\u2019s toy bear, Schilling. Last seen in the South Ruins.'
        : 'MISSING \u2014 child\u2019s toy bear, name Schilling, believed taken into the South Ruins by a large creature. Child at the schoolhouse. Please return if recovered. \u2014 Bram, Schoolhouse, Calwick.'
    );
  }
  if (day >= 2 && fort_quest_started && !schilling_quest_started && !schilling_returned) {
    JOB_BOARD_NOTICES.push('A note in a child’s handwriting: Please talk to Pip at the School about Schilling.');
  }
  // Briar Warden removal contract — posted a few days in (day 5+), matching
  // Overseer Mault's Dayoff visits (npcs.js getter)
  if (day >= 5 && !warden_quest_rewarded) {
    JOB_BOARD_NOTICES.push(
      warden_quest_started
        ? 'REMOVAL CONTRACT \u2014 IN PROGRESS. Briar Warden, spring meadow, northwest corner of the vale. Report to Overseer Mault at Calwick Inn on Dayoff. He travels full-time for work and is only available on Dayoff.'
        : 'REMOVAL CONTRACT. A Briar Warden has been confirmed denning in the overgrown spring meadow at the vale\u2019s far northwest corner (entrance grown over \u2014 push through the grass in the top-left tree nook). Fee: 120 gold, payable on confirmed removal. Find Overseer Mault at Calwick Inn on Dayoff. He is a full-time travelling overseer, available only on Dayoff. \u2014 District Infrastructure Office, Calwick.'
    );
  }
  // Den Wraith — Unoccupied Property (appears from day 11, hidden once rewarded)
  if (day >= 11 && !den_wraith_rewarded) {
    JOB_BOARD_NOTICES.push(
      den_wraith_defeated
        ? 'INFESTATION \u2014 CLEARED. Pek’s house, 9 West Ward. Morden is waiting below the Calwick office, east of the notice board.'
        : den_wraith_quest_started
          ? 'INFESTATION \u2014 IN PROGRESS. Pek has vacated 9 West Ward until the inspector clears his house. Report to Morden on completion.'
          : 'INFESTATION NOTICE \u2014 An entity has been confirmed in Pek’s house at 9 West Ward. Pek is staying elsewhere. Entry authorized Dayoff only. Fee: 200 gold on confirmed clearance. Report to Morden, below the Calwick office, east of the board.'
    );
  }

  // ── Drenwick board ───────────────────────────────────────────────────────────
  // The Weight Discrepancy — visible until completed (stage 4)
  if (weight_quest_stage < 4) {
    DRENWICK_JOB_BOARD_NOTICES.push(
      weight_quest_stage === 0
        ? 'CARGO QUERY \u2014 Harbormaster Renn, Drenwick Waterfront, requires a neutral party to resolve a weight discrepancy with the Calwick district office. Small fee on completion. Report directly to the harbormaster\u2019s office, Drenwick.'
        : 'CARGO QUERY \u2014 IN PROGRESS. Weight discrepancy between Drenwick and Calwick records. Report to Harbormaster Renn on resolution.'
    );
  }
  // The Pale Sentry — visible until quest is done
  if (!sentry_quest_done) {
    DRENWICK_JOB_BOARD_NOTICES.push(
      sentry_quest_started
        ? 'REMOVAL NOTICE \u2014 IN PROGRESS. Pale creature, the old blocked pass north of Drenwick. Report to Constable Tarvec, Drenwick Guard Post, on confirmed removal.'
        : 'REMOVAL NOTICE \u2014 A large pale creature has been sighted at the old blocked pass, up the north road from Drenwick, where the way is grown over. Contract fee offered for confirmed removal. Report to Constable Tarvec, Drenwick Guard Post.'
    );
  }
}

function advanceCombatMessage() {
  assertSinglePlayerExecution();
  if (combat.mode === 'formation') throw new Error('Formation state cannot process singleton messages');
  if (combat.messageQueue.length > 0) {
    const next = combat.messageQueue.shift();
    if (typeof next === 'string') {
      combat.message = next;
    } else {
      // { text, apply } — run the side-effect first, then show the text
      if (next.apply) next.apply();
      combat.message = next.text;
    }
  }
  // Resolve phase once the last message has been acknowledged
  if (combat.messageQueue.length === 0) {
    const enemy = combat.enemy; // singleton encounter-lifecycle boundary (Gull flight)
    if (combat.pendingEscape) {
      // A successful Observe-gated escape from the lens spider is a real event
      // outcome, not an ordinary flight: finalize (grant item + resolve) through
      // the shared idempotent authority, then show the aftermath. All other
      // escapes end combat exactly as before.
      if (combat.isLenswebSpider) resolveLenswebSpiderEscape();
      else {
        const completedEscape = completedSingleExitCandidate();
        endCombat();
        completedSingleVictoryReceipt = completedEscape;
      }
    }
    else if (combat.pendingVictory) combat.phase = 'victory';
    else if (combat.pendingDefeat) combat.phase = 'defeat';
    else if (isActiveCombatEnemy(enemy) && enemy.stealAndFlee && combat.gullStole === 'flee' && enemy.hp > 0) {
      // Basin Gull: the player's one grace turn elapsed without a kill — it bolts
      // with the gold. Show the escape line, then pendingEscape ends combat (no
      // rewards) when it's acknowledged. 'gone' prevents any re-trigger.
      combat.gullStole    = 'gone';
      combat.message      = 'The Basin Gull beats its wings and vanishes over the flats with your gold!';
      combat.messageQueue = [];
      combat.pendingEscape = true;
      combat.phase        = 'message';
    }
    else {
      // Basin Gull: the turn it stole ends here — arm the single grace turn so the
      // player's NEXT turn is their one chance before the flee check above fires.
      if (isActiveCombatEnemy(enemy) && enemy.stealAndFlee && combat.gullStole === 'armed') combat.gullStole = 'flee';
      combat.phase = 'choose';
    }
  }
}

// Successful escape from the Lensweb Spider after Observe. Grants the pending
// route item and flips the resolved flag once (shared finalizer), ends combat
// (which clears the transient event state), then plays the aftermath: the player
// pulls free with the item and the territorial spider withdraws into the lens.
function resolveLenswebSpiderEscape() {
  assertSinglePlayerExecution();
  const objective = finalizeLenswebSpiderEvent();
  endCombat();
  dialogue.name  = '';
  dialogue.pages = [
    objective
      ? [`You pull your hand back through the web, the ${objective} closed in your fist.`,
         'The spider retreats back behind the frame of the old lens and refuses to pursue.',
         'It settles over the ruined mechanism and holds there, past the reach of the web.']
      : ['You pull back through the web.',
         'The spider retreats back behind the frame of the old lens and refuses to pursue.',
         'It settles over the ruined mechanism and holds there, past the reach of the web.'],
  ];
  dialogue.open  = true;
  dialogue.page  = 0;
}

// ─── Observe: combat action helpers ──────────────────────────────────────────

// Returns the ordered list of action IDs for the combat choose phase.
// Navigation and draw both use this so cursor math stays consistent.
function combatOptions() {
  return ['attack', 'item', 'observe', 'run'];
}

// Status-effect side-effects applied whenever an enemy lands a hit.
// Extracted from inside handleCombatAction so the Observe path can reuse it.
function applyEnemyHitEffects(enemy) {
  assertSinglePlayerExecution();
  if (!isActiveCombatEnemy(enemy)) return;
  if (MUDSLITHER_INFLICTABLE && combat.isWarden && !hasStatusEffect('muddied') && Math.random() < 0.30) {
    addStatusEffect('muddied');
    combat.messageQueue.unshift('The Warden\u2019s blow leaves you fouled with marsh muck. Muddied! (DEF\u22121, SPD\u22122)');
  }
  if (MUDSLITHER_INFLICTABLE && enemy && enemy.id === 'enemy_corpse_slug' && !hasStatusEffect('slither') && Math.random() < 0.30) {
    triggerSlither();
    combat.messageQueue.unshift('The slug\u2019s slime soaks in. Slithered! (SPD randomized each turn)');
  }
  if (MUDSLITHER_INFLICTABLE && enemy && enemy.id === 'enemy_shade_wraith' && !hasStatusEffect('slither') && Math.random() < 0.25) {
    triggerSlither();
    combat.messageQueue.unshift('The wraith\u2019s touch scrambles your footing. Slithered! (SPD randomized each turn)');
  }
  if (enemy && enemy.id === 'enemy_fen_witch' && !hasStatusEffect('poison') && Math.random() < 0.25) {
    combat.messageQueue.unshift(triggerPoison()
      ? 'The hag\u2019s curse seeps in. Poisoned! (lose HP each rest)'
      : `The ${stats.accessory.name} filters the hag’s poison. It does not take.`);
  }
  // Polwick — a firelit rareborn. When he lands a blow and the player isn't
  // already alight, he flares his hand into flame: a burst of scorch damage on
  // top of the hit, plus the Burn status (0..20 HP each following turn). His
  // FIRST hit of the fight always casts — he opens with the showpiece — and
  // later hits re-ignite at 50% once the burn has worn off. The cast kicks
  // off a short fire animation (see drawFireCast).
  if (combat.isFortPolwick && !hasStatusEffect('burn') &&
      (!combat.polwickHasCast || Math.random() < 0.5)) {
    combat.polwickHasCast = true;
    triggerBurn();
    combat.fireCastTimer = FIRE_CAST_FRAMES;
    const scorch = 4 + Math.floor(Math.random() * 5);   // 4..8 immediate fire damage
    stats.hp = Math.max(0, stats.hp - scorch);
    combat.messageQueue.unshift(
      `Polwick's hand bursts into flame— a gout of fire scorches you for ${scorch}! Burning!`
    );
    if (stats.hp <= 0 && !combat.pendingDefeat) {
      combat.messageQueue.push(`${stats.name} has fallen...`);
      combat.pendingDefeat = true;
    }
  }
  // Generic poison-on-hit (template `poisonChance`) — currently the poison-
  // skinned Mire Toad. The Fen Witch keeps its own by-name poison above.
  if (enemy && enemy.poisonChance && !hasStatusEffect('poison') && Math.random() < enemy.poisonChance) {
    const poisoned = triggerPoison();
    const pMsg = !poisoned
      ? `The ${stats.accessory.name} filters the venom. Poison does not take.`
      : (enemy.id === 'enemy_mire_toad_male' || enemy.id === 'enemy_mire_toad_female')
        ? 'The toad’s skin weeps a bitter slime where it struck. Poisoned! (lose HP each rest)'
        : 'Venom works into the wound. Poisoned! (lose HP each rest)';
    combat.messageQueue.unshift(pMsg);
  }
  if (enemy && enemy.curseChance && !hasStatusEffect('cursed') && Math.random() < enemy.curseChance) {
    if (stats.accessory && stats.accessory.preventsCursed) {
      combat.messageQueue.unshift('The amethyst bangle flares faintly. The curse doesn\u2019t take.');
    } else {
      triggerCursed();
      const curseMsg = enemy.id === 'enemy_den_wraith'
        ? 'The Den Wraith\u2019s wail settles into your bones. Cursed!'
        : 'Something unravels. Cursed!';
      combat.messageQueue.unshift(curseMsg);
    }
  }
  // Void Walker \u2014 a void-touched entity that flings splinters of raw void. On a
  // landed hit it has a chance to also hurl a Void Shard: a burst of extra damage
  // on top of the blow. A player carrying a Void Shard of their own is warded \u2014
  // the two resonate and the splinter is turned aside (no extra damage). The
  // player's shard is NOT consumed; holding one is a passive ward.
  const burst=ENEMY_HIDDEN_MECHANIC_DATA[enemy.id]?.void_shard_burst;
  if (burst && Math.random() < burst.chance) {
    const warded = stats.items.some(it => it && it.name === 'Void Shard');
    if (warded) {
      combat.messageQueue.unshift(`The ${enemy.name} hurls a splinter of void — your own Void Shard turns it aside. No damage.`);
    } else {
      const shardDmg = burst.minDamage + Math.floor(Math.random() * (burst.maxDamage-burst.minDamage+1));
      stats.hp = Math.max(0, stats.hp - shardDmg);
      combat.messageQueue.unshift(`The ${enemy.name} hurls a Void Shard \u2014 it bursts against you for ${shardDmg}!`);
      if (stats.hp <= 0 && !combat.pendingDefeat) {
        combat.messageQueue.push(`${stats.name} has fallen...`);
        combat.pendingDefeat = true;
      }
    }
  }
  // Generic dust/dazzle-on-hit (template `dazzleChance`) \u2014 currently the Lantern
  // Moth. Dazzled is a combat-only accuracy debuff: while it lasts, the player's
  // OWN attacks are more likely to miss (enemyEvades() docks the swing's effective
  // speed by DAZZLE_ACC_PENALTY). It touches nothing else \u2014 not turn order, not the
  // player's own evasion, not defense \u2014 and clears when the fight ends (endCombat).
  if (enemy && enemy.dazzleChance && !hasStatusEffect('dazzled') && Math.random() < enemy.dazzleChance) {
    addStatusEffect('dazzled');
    combat.messageQueue.unshift('A burst of glittering scale-dust stings your eyes. Dazzled! (your attacks go wide)');
  }
  // Generic acid-on-hit (template `acidChance`) — the Dripping Maw. Each landed hit
  // eats into the player's armor: a combat-only, STACKING DEF loss (Corroded), capped
  // so it can't drive effective DEF absurdly negative. effectiveDef() subtracts it;
  // endCombat() clears it. Distinct from muddied's flat, single −1.
  if (enemy && enemy.acidChance && combat.corrosion < ACID_CORROSION_CAP && Math.random() < enemy.acidChance) {
    combat.corrosion = Math.min(ACID_CORROSION_CAP, combat.corrosion + 1);
    combat.messageQueue.unshift(`Acid sizzles across your gear. Corroded! (DEF −${combat.corrosion})`);
  }
  // Basin Gull theft-and-flee (template `stealAndFlee`) — on its FIRST landed hit it
  // snatches gold and arms its escape. The player then gets exactly one turn to kill
  // it (which recovers the gold, see applyKillRewards) before it flies off with the
  // loot (resolved in advanceCombatMessage). 'armed' grants that one grace turn.
  if (enemy && enemy.stealAndFlee && !combat.gullStole) {
    const grab  = 20 + Math.floor(Math.random() * 31);   // 20..50
    const taken = Math.min(grab, stats.gold);
    stats.gold -= taken;
    combat.gullStole        = 'armed';
    combat.gullStolenAmount = taken;
    combat.messageQueue.unshift(taken > 0
      ? `The Basin Gull snatches ${taken} gold and beats upward out of reach! One shot to bring it down before it's gone!`
      : `The Basin Gull lunges for your purse — nothing to take — and beats upward out of reach!`);
  }
}

// Cap on the Dripping Maw's cumulative acid DEF loss within one fight.
const ACID_CORROSION_CAP = 6;

// How long Polwick's fire-cast animation plays, in frames (~0.75s at 60fps).
const FIRE_CAST_FRAMES = 45;

// Burn — a combat-only damage-over-time. Returns a deferred message-queue entry
// (or null when the player isn't burning) to append at the END of a turn that
// consumes an action, so the sear resolves after the enemy has acted. The
// random 0..20 roll is fixed when the entry is built but only applied when its
// message is shown. Evaluated at message-build time, so on the very turn Burn
// is first inflicted (which happens later, inside the enemy hit's deferred
// apply) this returns null — the first tick lands on the following turn.
function burnTickEntry(enemy) {
  assertSinglePlayerExecution();
  // Burn is player-owned; the member identity scopes this tick to its battle.
  if (!isActiveCombatEnemy(enemy)) return null;
  if (!hasStatusEffect('burn')) return null;
  const burnDmg = Math.floor(Math.random() * 21);   // 0..20 inclusive
  return {
    text: burnDmg > 0
      ? `The burn sears ${stats.name} for ${burnDmg}!`
      : 'The burn smoulders, but does no damage this turn.',
    apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) {
      if (stats.hp <= 0) return;   // player already fell this turn — don't double up
      if (burnDmg > 0) {
        stats.hp = Math.max(0, stats.hp - burnDmg);
        if (stats.hp <= 0 && !combat.pendingDefeat) {
          combat.messageQueue.push(`${stats.name} has fallen...`);
          combat.pendingDefeat = true;
        }
      }
    }),
  };
}

// Enemy self-heal (template `regenPerTurn`) — the Rotwood Troll. Like burnTickEntry,
// this returns a deferred entry appended at the END of a turn the enemy survives, so
// it knits HP back after the trade resolves. Returns null when there's nothing to heal
// (no regen field, the enemy is already dead / at full, or the player's hit this turn
// already won — pendingVictory). The heal is capped at maxHp when applied.
function enemyRegenEntry(enemy) {
  assertSinglePlayerExecution();
  if (!isActiveCombatEnemy(enemy)) return null;
  const e = enemy;
  if (!e || !e.regenPerTurn || combat.pendingVictory) return null;
  const heal = Math.min(e.regenPerTurn, e.maxHp - e.hp);
  // Trollbane's heal-lock lasts until this battle is cleaned up.
  if (combat.enemyStunTurns) {
    if (heal <= 0) return null;
    return {
      text: `Trollbane stops the ${e.name} from healing.`,
      apply: function() {},
    };
  }
  if (heal <= 0) return null;
  return {
    text: `The ${e.name} knits its rot back together (+${heal} HP).`,
    apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) {
      if (enemy && enemy.hp > 0) {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + heal);
      }
    }),
  };
}

// Bomb fuse tick — like burnTickEntry, a deferred entry appended at the end of a
// spent player turn. The turn the Bomb is armed doesn't count (bombJustArmed); each
// following turn burns the fuse down, and on the third it detonates for bombDamage
// (ignoring DEF unless the item said otherwise). Returns null when no Bomb is armed.
function bombFuseEntry() {
  assertSinglePlayerExecution();
  if (combat.bombFuse <= 0) return null;
  const enemy = findCombatEnemy(combat.bombTargetInstanceId);
  if (!isActiveCombatEnemy(enemy)) return null;
  if (combat.bombJustArmed) { combat.bombJustArmed = false; return null; } // the "use" turn
  const remaining = combat.bombFuse - 1;
  if (remaining > 0) {
    return {
      text: `The Bomb's fuse hisses down… (${remaining} turn${remaining === 1 ? '' : 's'} to go)`,
      apply: bindCombatEnemyEffect(enemy.instanceId, function() { combat.bombFuse = remaining; }),
    };
  }
  // Detonation this turn. Damage is fixed at build time; only the HP subtraction
  // (and any resulting kill) is deferred to apply, matching burnTickEntry.
  const dmg = combat.bombIgnoresDef
    ? combat.bombDamage
    : Math.max(1, combat.bombDamage - (enemy ? enemy.def : 0));
  const targetName = enemy ? enemy.name : 'enemy';
  return {
    text: `The Bomb goes off! The blast tears into the ${targetName} for ${dmg} damage!`,
    apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) {
      combat.bombFuse = 0;
      combat.bombTargetInstanceId = null;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      if (enemy.hp <= 0 && !combat.pendingVictory && !combat.pendingDefeat) {
        applyKillRewards(enemy, combat.messageQueue);
      }
    }),
  };
}

// ─── Speed-based evasion (the single hit-or-evade decision) ──────────────────
// EVERY attack in combat is an ATTEMPT: the DEFENDER may evade it. The chance is
// derived from the speed gap between defender and attacker, clamped so nobody is
// un-hittable and even a slow fighter occasionally slips a blow:
//     clamp(EVADE_BASE + EVADE_PER_SPD * (defenderSpd - attackerSpd), MIN, MAX)
// Bullet Time (the player-only evade buff item — combat.evadeTurns) takes
// precedence while active (its rate is higher than any speed roll). This is the
// ONE place the decision is made; every combat branch (Attack trade, item-turn
// response, blocked/failed Run, Observe) routes through it, player and enemy
// alike — no divergent per-branch rolls. A dodged hit deals no damage and lands
// no on-hit status effect: the deferred apply()s below skip both when `dodged`,
// so evading also prevents Polwick's fire, poison, curse, etc.
const BULLET_TIME_EVADE_RATE = 0.90;
const EVADE_BASE = 0.08, EVADE_PER_SPD = 0.015, EVADE_MIN = 0.02, EVADE_MAX = 0.30;
function evadeChance(attackerSpd, defenderSpd, defenderIsPlayer) {
  // EvadeAll (secret accessory) — while the player holds it in the accessory
  // slot, every incoming attack is evaded. Deliberately broken; a dev/secret
  // reward, not balanced content.
  if (defenderIsPlayer && stats.accessory && stats.accessory.evadeAll) return 1;
  let c = Math.min(EVADE_MAX, Math.max(EVADE_MIN, EVADE_BASE + EVADE_PER_SPD * (defenderSpd - attackerSpd)));
  if (defenderIsPlayer && combat.evadeTurns > 0) c = Math.max(c, BULLET_TIME_EVADE_RATE);
  return c;
}
function attackEvaded(attackerSpd, defenderSpd, defenderIsPlayer) {
  assertSinglePlayerExecution();
  return Math.random() < evadeChance(attackerSpd, defenderSpd, defenderIsPlayer);
}
// Direction wrappers: the player defends an enemy blow / the enemy defends the
// player's blow. Speeds go through effectiveSpd() so slither etc. are respected.
function playerEvades(enemy) { return attackEvaded(enemy.spd, effectiveSpd(), true); }
// Dazzled (dust in the eyes) reduces ONLY the player's accuracy: it docks the
// effective speed of the player's own swing here, so the enemy evades it more
// often (a higher speed gap in the defender's favour). effectiveSpd() itself is
// untouched, so turn order and the player's own evasion (playerEvades) stay put.
const DAZZLE_ACC_PENALTY = 8;
function enemyEvades(enemy)  {
  const atkSpd = effectiveSpd() - (hasStatusEffect('dazzled') ? DAZZLE_ACC_PENALTY : 0);
  return attackEvaded(atkSpd, enemy.spd, false);
}
// Ticks the Bullet Time buff down by one player turn. Called once per turn spent.
function tickEvadeBuff() {
  assertSinglePlayerExecution();
  if (combat.evadeTurns > 0) combat.evadeTurns--;
}
// Generic evade line: "Lély evades!" / "The Marsh Wisp evades!"
function evadeText(defenderIsPlayer, enemy) {
  return defenderIsPlayer ? `${stats.name} evades!` : `The ${enemy.name} evades!`;
}

// The enemy's response to a player turn that didn't itself fight the enemy
// (currently: using an item). Same damage formula and status/defeat handling
// as the enemy's blow in an Attack trade — an item-using turn is still a turn,
// so the enemy still gets to act. textFn receives the rolled damage and returns the
// message line; returns a deferred { text, apply() } queue entry, the same
// shape every other enemy hit in this file uses.
function enemyTurnResponse(enemy, textFn) {
  assertSinglePlayerExecution();
  if (!isActiveCombatEnemy(enemy)) return null;
  const { dmg: eDmg, crit } = rollAttackDamage(enemy.atk, effectivePlayerIncomingMitigation(enemy.atk));
  const dodged = playerEvades(enemy);
  return {
    text: dodged ? evadeText(true, enemy) : (crit ? 'Critical! ' : '') + textFn(eDmg),
    apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) {
      if (dodged) return;   // Bullet Time: no damage, no on-hit effects
      stats.hp = Math.max(0, stats.hp - eDmg);
      applyEnemyHitEffects(enemy);
      if (stats.hp <= 0) {
        combat.messageQueue.push(`${stats.name} has fallen...`);
        combat.pendingDefeat = true;
      }
    }),
  };
}

// Records a kill: pushes the defeat/XP/gold messages onto the given queue,
// awards XP (with level-up), rolls gold and a 12% potion drop, and flags the
// pending victory. Module-level so both the Attack branch and the sex-reagent
// item branch (handleCombatAction) grant kills identically.
function applyKillRewards(enemy, msgs) {
  assertSinglePlayerExecution();
  if (!isActiveCombatEnemy(enemy)) return;
  if (singletonRewardedEnemies.get(enemy)==='complete') return;
  if (singletonRewardedEnemies.has(enemy)) throw Error('Singleton reward resolution cannot be retried');
  // Claim before reward RNG: an unexpected failure must not rerun an award.
  singletonRewardedEnemies.set(enemy,'resolving');
  msgs.push(`${enemy.name} was defeated!`);
  stats.xp += enemy.xp;
  msgs.push(`Gained ${enemy.xp} XP!  (Total: ${stats.xp})`);
  checkLevelUp(msgs);
  const goldGain = enemy.goldMin +
    Math.floor(Math.random() * (enemy.goldMax - enemy.goldMin + 1));
  stats.gold += goldGain;
  // Guaranteed drop (data-driven `guaranteedDrop`, e.g. the Mimic Potion): granted
  // 100% of the time and REPLACES the usual 12% bonus-potion roll so it can never
  // double up. Ordinary enemies (no guaranteedDrop) keep the exact 12% roll, so
  // their behaviour and randomness cadence are unchanged.
  const guaranteed = enemy.guaranteedDrop;
  const droppedPotion = guaranteed ? false : Math.random() < 0.12;
  if (guaranteed) grantItem(guaranteed);
  else if (droppedPotion) grantItem('Potion');
  msgs.push(`Gained ${goldGain} gold.`);
  if (guaranteed) msgs.push(`It leaves a real ${guaranteed} behind!`);
  else if (droppedPotion) msgs.push(`Found a potion!`);
  // Basin Gull: cut down before it could escape — its snatched gold falls back to you.
  if (enemy && enemy.stealAndFlee && combat.gullStolenAmount > 0) {
    stats.gold += combat.gullStolenAmount;
    msgs.push(`It drops from the air — you recover the ${combat.gullStolenAmount} gold it snatched!`);
    combat.gullStolenAmount = 0;
  }
  combat.pendingVictory = true;
  singletonRewardedEnemies.set(enemy,'complete');
}

// Custom observation text keyed by STABLE ENEMY TEMPLATE ID (enemy.id), not
// by display name -- Observe/lore is identity-dispatched, so renaming an
// enemy's player-facing `name` never changes its lore. Each entry is an array
// of { lines: string[] } objects ordered by observation count (0 = first).
// Most first entries offer practical tactical info; authored exceptions may stay
// wholly diegetic when the protagonist could not know the underlying mechanic.
// Templates that share one display identity (e.g. the three Marsh Wisp variant
// ids) share a single entry via the alias block below the literal.
const ENEMY_OBSERVATIONS = {
  enemy_shingleback_crab: [
    {lines:['Its shell is the grey of wet cobbles. It feeds between Valmere’s stones.',
      'When the claws fold inward, it is bracing. That shell blunts a careless strike.']},
  ],
  enemy_storm_gull: [
    {lines:['A broad-winged lake scavenger, bold enough to snatch from an open pack.',
      'It steals gold on its first clean hit, then tries to fly off. Bring it down quickly.']},
  ],
  enemy_meat_paw: [
    {lines:['Paw takes a third of maximum HP, at least 50. Claw takes half, at least 100.',
      'Pounce fells one person outright. All three can miss. Running is impossible.']}],
  enemy_peat_bed_maw: [
    {lines:['A mouth rooted beneath the peat. The whole clearing is its jaw.',
      'Defeat it within six full rounds. If it survives the sixth, Swallow takes the whole party.']},
    {lines:['Its lips pull free a little more with every exchange.',
      'Watching, healing and failed escapes still spend a round. Strike hard or retreat.']},
  ],
  enemy_gallery_caller: [
    {lines:['Its throat is too long for its body. Every breath catches there before it escapes.',
      'Its head keeps turning toward the larger creature.']},
    {lines:['The ribs flex separately beneath its skin, like fingers closing around an empty space.',
      'It watches the Receiver more closely than it watches you.']},
  ],
  enemy_gallery_keeper: [
    {lines:['Its forelimbs have widened into jointed slabs. Old impact scars cross them in layers.',
      'It never quite faces you. Its body stays angled toward the Receiver.']},
    {lines:['The stone beneath its planted limbs is scored into shallow crescents.',
      'It has held that posture before. Many times.']},
  ],
  enemy_gallery_receiver: [
    {lines:['Water keeps running from folds that should have drained dry by now.',
      'Something rigid moves beneath the flesh at the base of its throat.']},
    {lines:['It does not search for you with its eyes. Its whole body turns toward each sound.',
      'The movement is slow until, suddenly, it is not.']},
  ],
  // ── Overworld enemies ───────────────────────────────────────────────────────
  enemy_marsh_wisp: [
    { lines: ['It pulses between visible and not-visible.', 'Low HP. Light attack. Moderate speed.', 'Should go down quickly.'] },
    { lines: ['It doesn\u2019t breathe. It doesn\u2019t blink.', 'Something in the marsh is animating it — the wisp itself seems incidental.'] },
    { lines: ['It keeps its distance unless it senses the attack window.', 'Lore holds that marsh wisps are navigation lights gone wrong.', 'Nobody believes that anymore.'] },
  ],
  enemy_stone_crawler: [
    { lines: ['High defense. Low attack. Very slow.', 'It sometimes braces, halving the damage it takes.', 'Patience works. High burst less so.'] },
    { lines: ['It moves like something that has learned patience by necessity.', 'The shell is not decorative. It uses it deliberately.'] },
    { lines: ['You can see the seams in the plating now.', 'They don\u2019t look like weak points. They look like they were designed not to be.'] },
  ],
  enemy_briar_hound: [
    { lines: ['Fast. Hits harder than expected.', 'Light armor — won\u2019t hold together long.', 'It wants you reactive. Stay ahead of it.'] },
    { lines: ['Pack hunter, but alone right now.', 'That should bother it. It doesn\u2019t seem to.'] },
    { lines: ['The briar in its coat isn\u2019t parasitic. It grows from the hound itself.', 'Fen phenomenon. Nobody\u2019s explained it satisfactorily.'] },
  ],
  // ── Dungeon floor 1 ────────────────────────────────────────────────────────
  enemy_bone_guard: [
    { lines: ['Heavily armored. Slow. Occasionally braces.', 'High defense means you\u2019ll be chipping. Plan for a long fight.', 'It sometimes throws a bone straight through armour. You can still dodge it.'] },
    { lines: ['It was stationed here. Not summoned \u2014 stationed.', 'Whatever authority put it here stopped existing centuries ago.', 'It hasn\u2019t been informed.'] },
    { lines: ['The armor is integrated. Not worn.', 'You\u2019re not sure there is anything underneath it.'] },
  ],
  enemy_shade_wraith: [
    { lines: ['Very fast. Hits hard. Fragile.', 'It will almost always strike first.', 'A quick kill is your best option.', 'Its cold gust can put out your torch. You will have to relight it afterwards.'] },
    { lines: ['It doesn\u2019t have a fixed form. It\u2019s using the shape because it\u2019s useful.', 'It notices you watching.'] },
    { lines: MUDSLITHER_INFLICTABLE ? ['The slithering effect it triggers isn’t a weapon in the usual sense.', 'It’s closer to contamination.', 'The footing problem lingers after it’s gone.'] : ['Whatever it’s made of doesn’t hold still, even when it isn’t moving.', 'Look at it too long and your eyes want to slide off it.', 'It is easier to fight than to keep watching.'] },
  ],
  // ── Dungeon floors 2–5 ─────────────────────────────────────────────────────
  enemy_crypt_fiend: [
    { lines: ['Massive HP. High defense. Slow. Hits very hard.', 'It\u2019s going to outlast most approaches.', 'You\u2019ll need either strong offense or strong healing.'] },
    { lines: ['The rot isn\u2019t damage to it. It\u2019s part of the structure.', 'It is not decaying. It was built this way.'] },
    { lines: ['It swings like it\u2019s compensating for something missing.', 'A full arm, maybe. Or the understanding that you\u2019re smaller than the threat register says.'] },
  ],
  enemy_void_walker: [
    { lines: ['Devastating attack. Light armor.', 'It hurls shards of void on top of its blows, and may curse you when it lands a hit.', 'A Void Shard of your own wards off the splinters. Kill it before it kills you.'] },
    { lines: ['It doesn\u2019t leave footprints.', 'You\u2019ve been watching and you can\u2019t explain why.'] },
    { lines: ['The void-touch comes from whatever passes for its hands.', 'The curse isn\u2019t hostile, exactly. It\u2019s just what it carries.'] },
  ],
  // ── Far map enemies (MAP3 / MAP_N1 / MAP_N2) ───────────────────────────────
  enemy_fen_lurker: [
    { lines: ['High speed. Solid attack. Moderate HP.', 'Ambush predator \u2014 it will strike first almost every time.', 'Keep your guard up early.'] },
    { lines: ['It\u2019s been watching you since you entered this tile.', 'The movement you thought was reeds was it.'] },
    { lines: ['It hunts by stillness first, then speed.', 'You interrupted the stillness phase.', 'That\u2019s why it\u2019s irritated.'] },
  ],
  enemy_rotwood_troll: [
    { lines: ['Very high HP. High defense. Very slow. Hits hard.', 'A war of attrition. It will win a short fight.', 'You need to outlast it \u2014 or overwhelm it fast.'] },
    { lines: ['The rot in the wood is what holds it together, not what\u2019s breaking it down.', 'Old fen biology. It\u2019s been here longer than the surveying commission.'] },
    { lines: ['It regenerates if you let it rest.', 'Not quickly. But noticeably.', 'Don\u2019t let it rest.'] },
  ],
  enemy_thornback: [
    { lines: ['The moment you close in, it curls behind its spines \u2014 your melee just glances off, and it lashes straight back.', 'Don\u2019t trade blows with it. Use a projectile \u2014 a thrown weapon gets past the guard.', 'Under the spines it\u2019s soft: one good throw should finish it.'] },
    { lines: ['The spines on the dorsal ridge are not for display.', 'They\u2019ve been used. Frequently.'] },
    { lines: ['It has no particular interest in you. This isn\u2019t personal.', 'That doesn\u2019t make it less dangerous.'] },
  ],
  enemy_fen_witch: [
    { lines: ['Devastating attack. Very fragile. Moderate speed.', 'She will poison you if she hits. Avoid letting her land shots.', 'Glass cannon. End it quickly.'] },
    { lines: ['The curse she carries isn\u2019t from a ritual. It\u2019s older than that.', 'The fen gave it to her. She\u2019s been augmenting it since.'] },
    { lines: ['She\u2019s been out here long enough that the boundary between her and the marsh is approximate.', 'She doesn\u2019t seem to notice.'] },
  ],
  enemy_bog_serpent: [
    { lines: ['High HP. Moderate attack. Good speed.', 'It can strike before you can.', 'Durable. Don\u2019t expect a quick win.'] },
    { lines: ['It surfaces specifically to attack. Between combats it stays under.', 'The mud here is warm where it\u2019s been resting.'] },
    { lines: ['Bog serpents in this range can go weeks without eating.', 'It\u2019s not hungry.', 'It\u2019s territorial.'] },
  ],
  // ── Thornmere ──────────────────────────────────────────────────────────────
  enemy_corpse_slug: [
    { lines: ['Massive HP. High defense. Extremely slow.', 'Its slime scrambles your footing when it hits.', 'Kill it before the movement penalty accumulates.'] },
    { lines: ['It\u2019s been here longer than the trail markers.', 'The pale colour isn\u2019t disease \u2014 nothing photosensitive survives this far into the shallows.'] },
    { lines: ['The slime it leaves is technically a byproduct, not a weapon.', 'The distinction matters less when you can\u2019t stand straight.'] },
  ],
  // ── East Sluice ────────────────────────────────────────────────────────────
  enemy_sluice_slime: [
    { lines: ['A slow, gooey blob. Low HP, light attack.', 'Its slime soaks up a hit or two, but it can barely keep pace.', 'Nothing a first fight can’t handle.'] },
    { lines: ['It’s the sluice muck itself, more or less — silt, algae, and canal runoff that started moving.', 'Common on the top level, where the water sits still and warm.'] },
    { lines: ['It leaves a clean streak on the stone where it’s passed.', 'Whatever it takes up, it takes up completely.'] },
  ],
  enemy_reed_grappler: [
    { lines: ['Armored shell. Moderate attack. Average speed.', 'It occasionally braces \u2014 don\u2019t waste a heavy hit during that.'] },
    { lines: ['Freshwater crustacean. Canal-native, not fen-native.', 'It followed the drainage channels in and hasn\u2019t left.'] },
    { lines: ['The shell is thickest on the dorsal and flank plates.', 'The joint gaps are less protected.', 'You already knew that, instinctively.'] },
  ],
  enemy_silt_lurker: [
    { lines: ['Very fast. High attack. Extremely fragile.', 'It erupts from canal mud \u2014 almost always strikes first.', 'Don\u2019t give it a second shot.'] },
    { lines: ['It doesn\u2019t pursue. One ambush, then it resets.', 'If you survive the first strike, the balance shifts.'] },
    { lines: ['The silt it comes from is cold.', 'It\u2019s been waiting in it for something roughly your size.', 'You qualify.'] },
  ],
  // ── The North Basin — Silt Flats ───────────────────────────────────────────
  enemy_silt_crab: [
    { lines: ['Slow. Shelled. Occasionally braces.', 'Not dangerous on its own \u2014 the shell just means it takes longer than it should.'] },
    { lines: ['It was probably living here when there was still enough water to hide in.', 'It didn\u2019t relocate. It just got shallower.'] },
    { lines: ['The stranding doesn\u2019t seem to bother it.', 'It\u2019s had time to get used to worse.'] },
  ],
  enemy_mudflat_strider: [
    { lines: ['Fast. Fragile.', 'Not much of a threat once it\u2019s hit.', 'It\u2019s not built for a fight. It\u2019s built for not needing one.'] },
    { lines: ['Long-legged, built for walking mud without sinking.', 'The exposed flats haven\u2019t hurt it. If anything, there\u2019s more ground to work now.'] },
    { lines: ['It probes for things buried just under the surface.', 'You\u2019re not what it\u2019s looking for.', 'It\u2019s still going to try.'] },
  ],
  // ── Dungeon floors 6–7 ─────────────────────────────────────────────────────
  enemy_hollow: [
    { lines: ['Very high defense. Heavy attack. Moderate speed.', 'It braces occasionally.', 'It will outlast a reactive strategy. You need to push first.'] },
    { lines: ['The shell is not empty. Something minimal is animating it.', 'The original occupant is not in evidence.'] },
    { lines: ['It doesn\u2019t seem to notice damage unless the threshold is significant.', 'Below that threshold, it just keeps moving.'] },
  ],
  enemy_road_impostor: [
    { lines: ['The coat is official enough at a distance.', 'Up close, every insignia has been carefully cut away.'] },
  ],
  enemy_bridled_hollow: [
    { lines: ['A reed-and-hide bridle has been worked tightly around it.', 'It watches the Handler with patient, practised hunger.'] },
  ],
  enemy_fen_handler: [
    { lines: ['The whistle at his throat is polished smooth.', 'The hand holding it is steadier than the one holding the knife.'] },
  ],
  enemy_fen_shade: [
    { lines: ['Very high attack. Light armor. Good speed.', 'Spectral remnant \u2014 fast and devastating.', 'First-strike risk is high. Hit hard and early.'] },
    { lines: ['It seeped down from the wetlands above through the drainage cracks.', 'The dungeon environment has not improved its temperament.'] },
    { lines: ['The form it\u2019s holding isn\u2019t its original one.', 'Whatever it looked like before is gone.', 'This is what the fen left behind.'] },
  ],
  // ── Dungeon floor 8 ────────────────────────────────────────────────────────
  enemy_tomb_sentry: [
    { lines: ['Enormous HP. Extreme defense. Very slow.', 'Braces frequently.', 'This is going to take a long time. Prepare for sustained attrition.'] },
    { lines: ['It was petrified and then reanimated. In that order.', 'The original internment was voluntary.', 'The reanimation was not.'] },
    { lines: ['The brace is not a response to threat assessment.', 'It\u2019s a fixed-interval behaviour. You can predict it if you pay attention.'] },
  ],
  enemy_crypt_revenant: [
    { lines: ['Very high attack. Moderate defense. High speed.', 'Fast and savage. It strikes first.', 'Offensive pressure is the only viable strategy.'] },
    { lines: ['Buried twice, based on the markings. The second burial didn\u2019t take either.', 'The stonework on these walls is notably recent compared to the surrounding chambers.'] },
    { lines: ['It isn\u2019t angry. It doesn\u2019t have enough coherence left for anger.', 'It\u2019s just motion and damage, continuously.'] },
  ],
  // ── Horror branches ────────────────────────────────────────────────────────
  enemy_wall_tendril: [
    { lines: ['Extreme attack. Very fragile. Very fast.', 'It will almost always go first and hit catastrophically.', 'You need to kill it in one or two hits, or this will go badly.'] },
    { lines: ['It grows from the wall itself. There is no discrete body to target.', 'You\u2019re damaging a part of something larger and being targeted by a different part.'] },
    { lines: ['It doesn\u2019t bleed. The fluid it exudes when struck is not blood.', 'You don\u2019t want to think too hard about what it is.'] },
  ],
  enemy_dripping_maw: [
    { lines: ['Massive HP. Heavy attack. Slow.', 'It forms in the ceiling and drops acid.', 'You have time between strikes. Use it.'] },
    { lines: ['It\u2019s not a separate creature. It is a feature of this branch.', 'The ceiling is part of whatever this place has become.'] },
    { lines: ['The acid isn\u2019t random. It\u2019s targeted.', 'Something with a mouth has preferences.', 'You are currently one of them.'] },
  ],
  enemy_the_seep: [
    { lines: ['Catastrophic attack. No defense. Extreme speed.', 'No armor whatsoever.', 'It hits first. It hits very hard. Kill it before it kills you.'] },
    { lines: ['It doesn\u2019t have a fixed form. It\u2019s using mass instead of structure.', 'The floor in here is wet from something that is neither water nor blood.'] },
    { lines: ['It doesn\u2019t strategize. It maximizes contact.', 'You are currently something it wants to maximize contact with.', 'Keep moving.'] },
  ],
  // ── Sunken Gallery ─────────────────────────────────────────────────────────
  enemy_pale_drowned_gallery: [
    { lines: ['Fast. Hard-hitting. Light armor.', 'It will usually strike first, and every hit matters.', 'Do not settle into an exchange of blows.'] },
    { lines: ['The fen took someone and left this.', 'It doesn\u2019t remember what happened. It just knows this place.'] },
    { lines: ['The pale colouring is fen-water saturation. The shape is what\u2019s left of what it was.', 'It doesn\u2019t seem to recognise what it\u2019s becoming.'] },
  ],
  enemy_silt_hag_gallery: [
    { lines: ['Severe attack. High defense. Slow.', 'Bog-curse made solid. It can outlast you and hit hard enough to end the argument.', 'Stay ahead of its turn order.'] },
    { lines: ['It condenses from the silt where the vault floor meets the water.', 'This is apparently where it\u2019s supposed to be.'] },
    { lines: ['It doesn\u2019t decompose between encounters.', 'It disperses into the silt and reforms.', 'You\u2019re not sure which state is the real one.'] },
  ],
  // ── Rainfish ───────────────────────────────────────────────────────────────
  enemy_rainfish: [
    { lines: ['Extremely fast. Fragile.', 'You can\u2019t run \u2014 the school is all around you.', 'Hit hard and fast. Every one you leave standing is another problem.'] },
    { lines: ['They\u2019re not attacking out of hunger. You\u2019re in their space.', 'The disturbance at the bank triggered this.'] },
    { lines: ['Rainfish school defensively, not offensively.', 'They\u2019ve decided you\u2019re a threat to the school and the school agrees.', 'No negotiating that.'] },
  ],
  // ── Special encounters ─────────────────────────────────────────────────────
  enemy_kolm: [
    { lines: ['Strong. Well-rested. He fights for fun.', 'Solid defense. Moderate speed.', 'He\u2019s not going to make a mistake. You\u2019ll have to make him.'] },
    { lines: ['He\u2019s done this enough times that he\u2019s stopped counting the fights.', 'That\u2019s either a good sign or a very bad one.'] },
    { lines: ['He adjusts between exchanges. He\u2019s watching you the same way you\u2019re watching him.', 'He nods slightly when he notices you observing.', 'Professional courtesy.'] },
  ],
  enemy_smuggler_guard: [
    { lines: ['Trained. Moderate attack and defense.', 'This is a job to them, not a conviction.', 'They\u2019ll fight hard but they\u2019re not going to die for Polwick.'] },
    { lines: ['They didn\u2019t choose this posting. You can see it in how they stand.', 'That doesn\u2019t change the blade in their hand.'] },
    { lines: ['They\u2019re watching for you to hesitate.', 'Don\u2019t give them the window.'] },
  ],
  enemy_polwick: [
    { lines: ['Fast. Strong. He\u2019s been waiting for this.', 'Better than the guard. He\u2019s fought his way into this position.', 'Firelit \u2014 he\u2019ll set you alight if he gets a hand on you. Watch for the burn.'] },
    { lines: ['He runs the fort through intimidation and performance.', 'This is both.', 'He needs you to lose visibly.'] },
    { lines: ['His form is good. He trained somewhere.', 'The fire is rareborn, not trained \u2014 firelit, like the fen brewers warn about.', 'He\u2019s also been drinking, which complicates reading him.'] },
  ],
  enemy_essa: [
    { lines: ['Fast. Fragile. Desperate.', 'She has nothing left to lose here.', 'Desperate fighters are unpredictable. End it cleanly.'] },
    { lines: ['Whatever she was doing at the fort, she believed in it.', 'That\u2019s enough to make someone dangerous even when they\u2019re losing.'] },
    { lines: ['She\u2019s not fighting to win. She\u2019s fighting because stopping feels worse.', 'You understand that.', 'End it before either of you has to think about it further.'] },
  ],
  enemy_briar_warden: [
    { lines: ['Durable. Strong. Moderate speed.', MUDSLITHER_INFLICTABLE ? 'It will Muddy you if it connects — that penalty stacks badly.' : 'It trades blows better than you do — you will lose an exchange of hits.', 'Avoid taking hits. Easier said.'] },
    { lines: ['It grew out of the fen ecology, not into it.', 'The briars are structural. It doesn\u2019t stop growing.'] },
    { lines: ['It doesn\u2019t consider this a conflict.', 'You are an obstacle in its territory.', 'It is responding to an obstacle.'] },
  ],
  enemy_pale_sentry: [
    { lines: ['Extraordinary HP. Very high defense. Slow.', 'This fight will not end today.', 'Hit it, get out, come back. Chip it down.'] },
    { lines: ['It rose from the fen grass and has not left.', 'The contract from the board doesn\u2019t say what made it.', 'Whatever did, they were not modest about it.'] },
    { lines: ['It takes damage. You\u2019ve confirmed that.', 'It doesn\u2019t react to damage.', 'Those are different things.'] },
  ],
  enemy_den_wraith: [
    { lines: ['Moderate HP. High speed. Curse risk every time it hits you.', 'Do not let it land multiple hits.', 'It waits in corners. It doesn\u2019t patrol.'] },
    { lines: ['The house absorbed something and didn\u2019t let go.', 'Whatever the den wraith was before it settled here has been replaced by what the house made it into.'] },
    { lines: ['The curse it carries is not deliberate.', 'It just carries it.', 'The distinction doesn\u2019t help with the symptoms.'] },
  ],
  enemy_mulholland: [
    { lines: ['Wrong proportions. Heavy attack. High defense. Slow.', 'It registers you as a threat at threshold distance.', 'That threshold is shorter than expected for this size.'] },
    { lines: ['The angles on it are wrong. Not injured \u2014 wrong.', 'Assembled from several separate things. Not carefully.'] },
    { lines: ['It doesn\u2019t move the way a large creature should.', 'The joints are approximate.', 'It\u2019s compensating and you can\u2019t tell what for.'] },
  ],
  enemy_wrongteeth: [
    { lines: ['Boss. High HP. Heavy attack. Moderate defense and speed.', 'There are others like it ahead, according to what it said.', 'It fights seriously. So should you.'] },
    { lines: ['It\u2019s been down here a long time.', 'One eye large, one eye small.', 'Neither is entirely human.'] },
    { lines: ['It doesn\u2019t want to be here either.', 'You\u2019re both stuck in this.', 'That doesn\u2019t make it easier.'] },
  ],
  enemy_takomo: [
    { lines: ['High attack. Moderate defense. Moderate speed.', 'The heat in here is worse when he\u2019s focusing.', 'He\u2019s focused.'] },
    { lines: ['He came here voluntarily. That makes him different from most of what\u2019s in the dungeon.', 'Whatever he was looking for in this chamber, he found it. Then he stayed.'] },
    { lines: ['He fights like someone who has practiced this specific fight for years.', 'Possibly because he has.', 'He doesn\u2019t look like he needs to win. Just to see how far you get.'] },
  ],
  enemy_mimic_potion: [
    { lines: ['It looks exactly like a dropped potion. It is not a dropped potion.',
              'Almost no HP and no armour — two clean hits will burst it.',
              'But that attack is enormous. Do not let it trade with you at low health.'] },
    { lines: ['Something in the drowned gallery learned the shape of the thing adventurers most want to find.',
              'It has been waiting in the far room, being a potion, very patiently.'] },
    { lines: ['The "glass" is a shell it can drop in an instant.',
              'Everything it has, it puts into the first blow.', 'There is not much behind it — if you survive that.'] },
  ],
  // First Observe both READS as the solution and UNLOCKS escape for this fight
  // (combat.js Run/Observe handlers key off the enemy's `runLock` capability).
  enemy_lensweb_spider: [
    { lines: ['It guards the lens fiercely, but it makes no move to leave the web.',
              'It is territorial, not a hunter \u2014 back away and it will not follow.',
              'You could retreat safely now, objective in hand.'] },
    { lines: ['Generations of webbing have grown over the dead lens, thick as felt.',
              'The spider has had the run of the lantern room since the light went out.'] },
    { lines: ['It does not pursue past the frame of its own web.',
              'Everything it needs is here, in the ruin of the mechanism.',
              'Beyond that, it has no interest in you at all.'] },
  ],
};

// Several distinct template ids share one display identity (e.g. the three
// Marsh Wisp variants and the two Silt Hags). Observe lore is per
// identity, so alias the sibling ids onto the base id's entry -- keeping the
// lookup purely id-keyed without duplicating the authored text. Each row is
// [baseId, ...siblingIds]; validateEnemies() confirms every id here is a
// registered template. (Mire Toad ids are intentionally NOT aliased here --
// they use the sex-based Observe branch in getObservationText().)
(function aliasSharedObservations() {
  const groups = [
    ['enemy_marsh_wisp', 'enemy_marsh_wisp_early', 'enemy_marsh_wisp_sluice_top'],
    ['enemy_briar_hound', 'enemy_briar_hound_early'],
    ['enemy_silt_crab', 'enemy_silt_crab_upper'],
    ['enemy_silt_hag_gallery', 'enemy_silt_hag_vault'],
  ];
  for (const [base, ...siblings] of groups) {
    if (!ENEMY_OBSERVATIONS[base]) continue;
    for (const id of siblings) ENEMY_OBSERVATIONS[id] = ENEMY_OBSERVATIONS[base];
  }
})();

// Returns observation text for the current enemy and observe count.
// Falls back to stat-derived traits on first look, then to a generic line.
function getObservationText(enemy, count) {
  if(GREAT_FEN_OBSERVATIONS[enemy.id])return GREAT_FEN_OBSERVATIONS[enemy.id];
  // Sexed enemies (the identical-looking Mire Toads) can ONLY be told apart by
  // observing them — nothing in the battle art or name gives it away. The first
  // Observe identifies the sex; the second names the matching reagent. Later
  // Observes add flavour. This runs ahead of the name-keyed table below.
  if (enemy.sex) {
    // The sex is told by a real, subtle physical difference Lélý spots on close
    // study — nuptial pads and a vocal-sac throat on the male; the larger, egg-
    // heavy body and smooth fingers of the female — not by intuition.
    const reveal = enemy.sex === 'male'
      ? ['Lélý reads the animal, not the fight.',
         'Rough nuptial pads, a swelling throat-sac — this one is a male. A jack.']
      : ['Lélý reads the animal, not the fight.',
         'Egg-heavy and round, throat pale, fingers smooth — this one is a female. A hen.'];
    const advice = enemy.sex === 'male'
      ? ['The rough pads and throat-sac confirm it: a jack.',
         'Jackbane is the matching reagent. It should bring this one down.']
      : ['The smooth fingers and egg-heavy body confirm it: a hen.',
         'Henbane is the matching reagent. It should bring this one down.'];
    const later = [
      ['It watches you back now, toad-patient. It has all the time the fen has.',
       'Which is all of it.'],
    ];
    if (count === 0) return reveal;
    if (count === 1) return advice;
    return later[Math.min(count - 2, later.length - 1)];
  }
  const entries = ENEMY_OBSERVATIONS[enemy.id];
  if (entries && count < entries.length) return entries[count].lines;
  if (count === 0) {
    // Stat-derived fallback for enemies without a custom entry.
    const traits = [];
    if (enemy.spd  >= 10)                            traits.push('Fast.');
    else if (enemy.spd  <=  3)                        traits.push('Slow.');
    if (enemy.def  >=  8)                             traits.push('Armored.');
    else if (enemy.def  <=  1 && enemy.hp <= 30)      traits.push('Fragile.');
    if (enemy.atk  >= 20)                             traits.push('Hits hard.');
    if (enemy.defendChance)                           traits.push('May brace.');
    if (enemy.curseChance)                            traits.push('Curse risk.');
    if (enemy.dazzleChance)                           traits.push('Blinding dust.');
    if (enemy.regenPerTurn)                           traits.push('Regenerates.');
    if (enemy.thornsReflect)                          traits.push('Spines reflect damage.');
    if (enemy.acidChance)                             traits.push('Acid — corrodes armor.');
    if (enemy.splits)                                 traits.push('Splits when struck down.');
    if (enemy.stealAndFlee)                           traits.push('Thief — steals gold and flees.');
    if (enemy.meleeArmor)                             traits.push('Melee glances off — throw at it.');
    if (enemy.counterChance)                          traits.push('Counters melee.');
    const line2 = traits.length > 0 ? traits.join(' ') : 'Nothing obvious stands out.';
    return ['L\u00e9l\u00fd watches carefully.', line2];
  }
  return ['L\u00e9l\u00fd watches for another opening, but learns nothing new.'];
}

function recoverCombatDefeat() {
  assertSinglePlayerExecution();
  const completedRecovery = completedSingleExitCandidate(true);
  stats.hp   = stats.maxHp;
  ['poison', 'muddied', 'slither', 'cursed'].forEach(id => removeStatusEffect(id));
  endCombat();
  applyCombatDefeatWorldRecovery();
  if (!defeatWakeAtHome || (activeMap === HOUSE_INTERIOR_MAP && currentHouseId === 'player_house'))
    completedSingleVictoryReceipt = completedRecovery;
}

// Shared world consequences, after each combat owner has committed/recovered
// its own actors. No singleton or party-session cleanup belongs here.
function applyCombatDefeatWorldRecovery() {
  stats.gold = 0;
  advanceWorldDay();
  let placementSucceeded = true;
  dialogue.name  = '';
  if (defeatWakeAtHome) {
    // Someone carried you home: wake beside your own bed in the Calwick
    // player house, wherever the defeat happened. EVERY location flag
    // currentContentLocationKey() consults must be cleared here — a stuck flag (e.g.
    // inBridgePost after dying at the toll bridge) makes currentContentLocationKey()
    // report that location on every map, so its NPCs render everywhere.
    // Toggleable from the debug menu ("Home on Defeat").
    // The canonical transition resets EVERY location flag (the old hand-cleared
    // list here was exactly the fragility this refactor removes), then applies
    // the player-house context. Bridge toll state can't survive being carried
    // off the bridge: restore both guards to their blocking posts (the flags
    // are cleared by the reset). Same map-local invariant for auto-patrols
    // (Tobb Wend). Toggleable from the debug menu ("Home on Defeat").
    resetBridgeGuards();
    if (typeof resetAllPatrols === 'function') resetAllPatrols();
    placementSucceeded = transitionToLocation({
      mapId: 'HOUSE_INTERIOR_MAP', x: 9.5 * TILE, y: 3.5 * TILE, facing: 'down', // on the floor beside the bed
      state: {
        inTown: true, currentTownId: 'calwick', townBuilding: 'house', currentHouseId: 'player_house',
        houseSourceMap: WEST_TOWN_MAP, houseSourceBuilding: 'west', houseReturnPos: { x: 2.5 * TILE, y: 12.5 * TILE },
      },
    });
    dialogue.pages = [['\u2026a day later, you awaken in your own bed, without your gold.',
                       'Someone must have carried you home.']];
  } else {
    dialogue.pages = [['\u2026a day later, you awaken without your gold.']];
  }
  dialogue.open  = true;
  dialogue.page  = 0;
  return placementSucceeded && (!defeatWakeAtHome || (activeMap === HOUSE_INTERIOR_MAP && currentHouseId === 'player_house'));
}

function handleCombatAction() {
  assertSinglePlayerExecution();
  if (combat.mode === 'formation') throw new Error('Formation state cannot process singleton actions');
  if (!combat.active) return; // terminal acknowledgement must not finalize twice
  if (combat.phase === 'message') { advanceCombatMessage(); return; }
  if (combat.phase === 'victory') {
    if (trappedDrownedEnemy) {
      const enemy=trappedDrownedEnemy;
      if (!combat.active || findCombatEnemy(enemy.instanceId)!==enemy || enemy.hp!==0 || stats.hp<=0 ||
          !combat.pendingVictory || combat.messageQueue.length || singletonRewardedEnemies.get(enemy)!=='complete')
        throw Error('Invalid trapped Drowned victory');
      window.sunken_gallery_drowned_slain = true;
      trappedDrownedEnemy = null;
    }
    if (combat.isMireToadSpawn) {
      if (combat.mireToadRemaining > 0) {
        const nextRemaining = combat.mireToadRemaining - 1;
        if (!requireSingletonEncounter('startMireToadSpawnCombat',nextRemaining)) return;
        endCombat();
        dialogue.name = '';
        dialogue.pages = [[nextRemaining === 1
          ? 'The first toad sinks into the mud. The spawning bed convulses again.'
          : 'The second toad falls. One last shape churns through the reeds.']];
        dialogue.callbacks = [scriptedCombatEntry.callback('startMireToadSpawnCombat', function() { startMireToadSpawnCombat(nextRemaining); }, nextRemaining)];
        dialogue.open = true;
        dialogue.page = 0;
      } else {
        const site = (typeof PICKUP_REGISTRY !== 'undefined')
          ? PICKUP_REGISTRY.pickup_map3n1_mire_toad_spawn
          : null;
        endCombat();
        if (site && !site.picked) {
          grantItem('Reed Remedy');
          site.picked = true;
        }
        dialogue.name = '';
        dialogue.pages = [
          ['The last Mire Toad slumps into the shallow water. The spawning bed is still.'],
          ['Among the torn reeds, a tightly bound twist of medicinal stalks has washed free of the mud.'],
          ['Found: Reed Remedy.'],
        ];
        dialogue.callbacks = null;
        dialogue.open = true;
        dialogue.page = 0;
      }
      return;
    }
    if (combat.isRainfish) {
      if (combat.rainfishRemaining > 0) {
        // Chain the next rainfish fight after a brief interstitial.
        const nextRemaining = combat.rainfishRemaining - 1;
        if (!requireSingletonEncounter('startRainfishCombat',nextRemaining)) return;
        endCombat();
        dialogue.name  = '';
        dialogue.pages = [[ nextRemaining === 1 ? 'Another one follows.' : 'One more.' ]];
        dialogue.callbacks = [scriptedCombatEntry.callback('startRainfishCombat', function() { startRainfishCombat(nextRemaining); }, nextRemaining)];
        dialogue.open  = true;
        dialogue.page  = 0;
      } else {
        // All three rainfish defeated — aftermath narrative.
        endCombat();
        dialogue.name  = '';
        dialogue.pages = [
          ['The last rainfish spirals down into the silt.',
           'The water is completely opaque with mud.'],
          ['You can still make out the sickle handle jutting from the reeds.'],
        ];
        dialogue.open  = true;
        dialogue.page  = 0;
      }
      return;
    }
    if (combat.isSeepSplit) {
      if (combat.seepSplitRemaining > 0) {
        // The mass doesn't die — it splits. Chain the smaller half immediately.
        const nextRemaining = combat.seepSplitRemaining - 1;
        if (!requireSingletonEncounter('startSeepSplitCombat',nextRemaining)) return;
        endCombat();
        dialogue.name  = '';
        dialogue.pages = [['The Seep bursts apart — but the pieces are still moving.']];
        dialogue.callbacks = [scriptedCombatEntry.callback('startSeepSplitCombat', function() { startSeepSplitCombat(nextRemaining); }, nextRemaining)];
        dialogue.open  = true;
        dialogue.page  = 0;
      } else {
        // The last remnant is destroyed.
        endCombat();
        dialogue.name  = '';
        dialogue.pages = [['The last of the Seep slumps and stops moving.']];
        dialogue.open  = true;
        dialogue.page  = 0;
      }
      return;
    }
    if (combat.isBoss) {
      BOSS.knockedDown = true;
      endCombat();
      dialogue.name  = 'Wrongteeth';
      dialogue.pages = [
        ['\u2026',
         'Wrongteeth has stopped moving.',
         'It is lying on the ground. Its enormous chest is heaving.'],
        ['\u201cplease.\u201d',
         '\u201ci am hurt.\u201d'],
        ['\u201ci want my mum.\u201d',
         '\u201ci want my dad.\u201d'],
        ['\u2026',
         'One huge eye. One tiny eye.',
         'Both looking at you.',
         '\u201ccan you\u2026 can you let me hold you.\u201d'],
      ];
      dialogue.open = true;
      dialogue.page = 0;
      return;
    }
    if (combat.isDenWraith) {
      DEN_WRAITH.defeated = true;
      den_wraith_defeated = true;
      syncQuestFlagsToWindow();
      refreshJobBoard();
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [
        ['The wraith collapses inward.', 'The room is quiet. Cold, but quiet.'],
        ['Pek can come home once Morden lifts the seal. Collect the fee below the Calwick office, east of the notice board.'],
      ];
      dialogue.open  = true;
      dialogue.page  = 0;
      return;
    }
    if (combat.isSailorBrawl) {
      sailor_brawl_fight_day = day;
      stats.gold += 100; // 50g stake returned + 50g from Kolm
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [
        ['Kolm goes down hard.',
         'The inn goes quiet for a moment.',
         'Then someone starts laughing.'],
        ['He surfaces from the floor, grinning.',
         '\u201cFair enough.\u201d',
         'He counts out fifty gold and slaps it on the table. You have the fifty you staked back, too.'],
      ];
      dialogue.open  = true;
      dialogue.page  = 0;
      return;
    }
    if (combat.is23) {
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [['23 dissolves.', 'You are not sure what happened.', 'You are not sure it was meant to be fought.']];
      dialogue.open  = true;
      dialogue.page  = 0;
      return;
    }
    if (combat.isMulholland) {
      MULHOLLAND.defeated = true;
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [
        ['Mulholland is still.',
         'It did not fall the way things fall.',
         'More like it simply stopped being upright.'],
        ['The passage to the stairs below is open.',
         'There is no ceremony to it.',
         'You step around the body.'],
      ];
      dialogue.open = true; dialogue.page = 0;
      return;
    }
    if (combat.isTakomo) {
      TAKOMO.defeated = true;
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [
        ['Takomo drops to one knee.',
         'The heat in the chamber breaks — not gone, just\u2026 less.',
         'Whatever was feeding it has gone quiet.'],
        ['He stays down.',
         'You stand in the dark for a moment, unsure what to do with that.',
         'Then you leave.'],
      ];
      dialogue.open = true; dialogue.page = 0;
      return;
    }
    if (combat.isLenswebSpider) {
      // XP/gold/potion were already awarded once by applyKillRewards when the
      // spider fell. Finalize the event (grant the pending route item + resolve)
      // through the shared idempotent authority; a repeat callback is inert.
      const objective = finalizeLenswebSpiderEvent();
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [
        ['The spider shudders and folds its legs beneath it.',
         'It sinks back into the felted web over the dead lens and goes still.'],
        objective
          ? [`The ${objective} is yours, freed from the web at last.`,
             'The lantern room is quiet again.']
          : ['The lantern room is quiet again.'],
      ];
      dialogue.open = true; dialogue.page = 0;
      return;
    }
    if (combat.isWarden) { warden_quest_defeated = true; refreshJobBoard(); }
    if (combat.isFortGuard) {
      if (!requireSingletonEncounter('startFortPolwickCombat')) return;
      fort_quest_stage = 2;
      syncQuestFlagsToWindow();
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [[
        'Polwick steps over the body.',
        '\u201cYou\u2019re tougher than you look.\u201d',
        'He comes at you himself.',
      ]];
      queueDialogueEncounter('fort_polwick');
      dialogue.open = true; dialogue.page = 0;
      return;
    }
    if (combat.isFortPolwick) {
      if (!requireSingletonEncounter('startFortEssaCombat')) return;
      fort_quest_stage = 3;
      syncQuestFlagsToWindow();
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [[
        'Essa looks toward the exit.',
        'You\u2019re between her and the door.',
        'She raises her fists.',
      ]];
      queueDialogueEncounter('fort_essa');
      dialogue.open = true; dialogue.page = 0;
      return;
    }
    if (combat.isFortEssa) {
      fort_quest_stage = 4;
      smugglers_dead   = true;
      syncQuestFlagsToWindow();
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [[
        'The fort is still.',
        'No one is left standing.',
        'You can report back to your supervisor.',
      ]];
      dialogue.open = true; dialogue.page = 0;
      return;
    }
    if (combat.isPaleSentry) {
      sentry_quest_done = true;
      pale_sentry_hp    = 0;
      refreshJobBoard();
      syncQuestFlagsToWindow();
      endCombat();
      dialogue.name  = '';
      dialogue.pages = [
        ['The creature goes still.',
         'Whatever it was, it is large in death.',
         'The fen road is clear.'],
        ['Constable Tarvec at the Drenwick guard post offered a fee for this.',
         'You should collect it.'],
      ];
      dialogue.open = true; dialogue.page = 0;
      return;
    }
    const completedVictory = completedSingleVictoryCandidate();
    endCombat();
    completedSingleVictoryReceipt = completedVictory;
    return;
  }
  if (combat.phase === 'defeat') {
    recoverCombatDefeat();
    return;
  }
  // Singleton action-entry boundary. Calculations use this exact instance;
  // deferred effects below resolve its stable id without rereading the accessor.
  const enemy = combat.enemy;
  if (combat.phase === 'item') {
    // Grouped view: multiples of the same item share one row (see groupItems()),
    // exactly like the pause menu's item list. The cursor indexes groups; the
    // action operates on the group's representative instance.
    const groups = battleItemGroups();
    if (combat.itemCursor === groups.length) {
      // "Back" entry selected \u2014 return to the action menu; no turn spent, no enemy response.
      combat.phase = 'choose';
      return;
    }
    const group = groups[combat.itemCursor];
    if (!group) return;
    const item = group.item;

    // Using an item spends the turn, so the Bullet Time buff ticks down here.
    // Bullet Time's own activation (below) re-sets evadeTurns afterwards, so the
    // turn it is used on stays covered.
    tickEvadeBuff();

    const msgs = [];
    let enemyActs = true; // whether the enemy still gets its turn after this
    if (item.escapeEnemyId) {
      stats.items.splice(stats.items.indexOf(item), 1);
      combat.itemCursor = Math.min(combat.itemCursor, battleItemGroups().length);
      if (itemAllowsEncounterEscape(item.name, [enemy])) {
        combat.message = 'Serpentsmoke hides your scent. You escape the Fen Zolom!';
        combat.messageQueue = []; combat.pendingEscape = true; combat.phase = 'message';
        return;
      }
      msgs.push('Serpentsmoke disperses. It only confuses the Fen Zolom.');
    } else if (item.sexBane) {
      // Sex-specific reagent (Henbane Sprig / Jackbane Vial). Consumed on use.
      // A sex-matched target drops instantly (no counter); the wrong sex, or any
      // enemy without a sex, shrugs it off and the turn is wasted.
      stats.items.splice(stats.items.indexOf(item), 1);
      combat.itemCursor = Math.min(combat.itemCursor, battleItemGroups().length);
      if (enemy.sex === item.sexBane) {
        enemy.hp = 0;
        msgs.push(`Used ${item.name} \u2014 the ${enemy.name} stiffens, shudders once, and goes still. The right sort.`);
        applyKillRewards(enemy, msgs);
        enemyActs = false; // it's dead; it doesn't strike back
      } else if (enemy.sex) {
        msgs.push(`Used ${item.name} \u2014 the ${enemy.name} shakes it off. Wrong sort entirely.`);
      } else {
        msgs.push(`Used ${item.name} \u2014 it does nothing to the ${enemy.name}. Wasted on this one.`);
      }
    } else if (item.type === 'potion') {
      if (isStatusCureItem(item)) {
        // One shared path for every status-cure item: cures an active matching
        // status (with its confirmation), else "\u2026nothing happens." \u2014 but the
        // item is still consumed and the turn still spent (the enemy still acts
        // below, via enemyActs). Never heals HP or touches an unrelated status.
        const res = applyStatusCure(item);
        stats.items.splice(stats.items.indexOf(item), 1);
        combat.itemCursor = Math.min(combat.itemCursor, battleItemGroups().length);
        msgs.push(res.message);
      } else {
        const healed = healingItemAmount(item, stats.hp, stats.maxHp);
        stats.hp += healed;
        const muddies = MUDSLITHER_INFLICTABLE && item.causesMuddied;
        if (muddies) addStatusEffect('muddied');
        stats.items.splice(stats.items.indexOf(item), 1);
        combat.itemCursor = Math.min(combat.itemCursor, battleItemGroups().length);
        msgs.push(muddies
          ? `Used ${item.name} \u2014 restored ${healed} HP. Legs feel heavy.`
          : `Used ${item.name} \u2014 restored ${healed} HP!`);
      }
    } else if (item.randomStatBoost) {
      const growth=battleTonicOutcome(Math.random(),Math.random());
      combat['tonic'+growth.stat[0].toUpperCase()+growth.stat.slice(1)]+=growth.amount;
      stats.items.splice(stats.items.indexOf(item),1);
      combat.itemCursor=Math.min(combat.itemCursor,battleItemGroups().length);
      msgs.push(`Used ${item.name} — ${battleTonicLabel(growth.stat)} +${growth.amount} for this battle.`);
    } else if (item.type === 'buff') {
      // Consumable combat buff (Bullet Time). Consumed on use; sets the evade
      // buff. The turn is still spent (enemyActs stays true), but that enemy
      // response is now rolled against the fresh evade rate.
      if (item.evadeTurns) combat.evadeTurns = item.evadeTurns;
      stats.items.splice(stats.items.indexOf(item), 1);
      combat.itemCursor = Math.min(combat.itemCursor, battleItemGroups().length);
      const pct = Math.round((item.evadeRate || 0) * 100);
      msgs.push(`Used ${item.name} \u2014 the world slows to a crawl. Evade up to ${pct}% for ${item.evadeTurns} turns.`);
    } else if (item.type === 'throwable' && item.fuse) {
      // Delayed throwable (e.g. Bomb). Using it spends the turn but does nothing
      // yet \u2014 it arms a fuse that detonates a few player-turns later (bombFuseEntry).
      // Consumed on use; the enemy still acts this turn.
      combat.bombTargetInstanceId = enemy.instanceId;
      combat.bombFuse       = item.fuse;
      combat.bombDamage     = item.damage;
      combat.bombIgnoresDef = !!item.ignoresDef;
      combat.bombJustArmed  = true;   // this turn is the "use" turn, not one of the three after
      stats.items.splice(stats.items.indexOf(item), 1);
      combat.itemCursor = Math.min(combat.itemCursor, battleItemGroups().length);
      msgs.push(`You prime the ${item.name} and lob it at the ${enemy.name}. Its fuse begins to hiss\u2026`);
    } else if (item.type === 'throwable') {
      // Immediate damage consumable (e.g. Sapper Charge). Always lands (no evade
      // roll); `ignoresDef` bypasses the target's DEF entirely. Consumed on use, and
      // \u2014 unless it kills \u2014 the turn is still spent, so the enemy still counters.
      const dmg = offensiveItemDamage(item, enemy);
      enemy.hp = Math.max(0, enemy.hp - dmg);
      stats.items.splice(stats.items.indexOf(item), 1);
      combat.itemCursor = Math.min(combat.itemCursor, battleItemGroups().length);
      msgs.push(`Used ${item.name} \u2014 it ${item.impactVerb || 'hits'} the ${enemy.name} for ${dmg} damage!`);
      if (enemy.hp <= 0) {
        applyKillRewards(enemy, msgs);
        enemyActs = false; // nothing left to strike back
      }
    } else if (item.type === 'stun') {
      // Trollbane. On a regenerating enemy (the Rotwood Troll) it seizes it up:
      // the enemy reels this turn (no counter, enemyActs = false) and can't
      // self-heal for the rest of combat (combat.enemyStunTurns, gated in
      // enemyRegenEntry). On anything that doesn't regenerate it does nothing and
      // the turn is wasted, matching a mismatched reagent. Consumed either way.
      stats.items.splice(stats.items.indexOf(item), 1);
      combat.itemCursor = Math.min(combat.itemCursor, battleItemGroups().length);
      if (enemy.regenPerTurn) {
        combat.enemyStunTurns = 1;
        enemyActs = false;
        msgs.push(`Used ${item.name} — the ${enemy.name} seizes up!`);
        msgs.push('It cannot heal for the rest of this battle.');
      } else {
        msgs.push(`Used ${item.name} — it does nothing to the ${enemy.name}. Wasted on this one.`);
      }
    } else {
      equipItem(item);
      msgs.push(`Equipped ${item.name}!`);
    }

    // Using an item consumes the turn just like Attack \u2014 the enemy still acts,
    // UNLESS a reagent just killed it (nothing left to counter).
    if (enemyActs) {
      msgs.push(enemyTurnResponse(enemy, d => `${enemy.name} attacks for ${d}!`));
      // Burn ticks at the end of the turn, after the enemy's response.
      const itemBurn = burnTickEntry(enemy);
      if (itemBurn) msgs.push(itemBurn);
      // Enemy regen (Rotwood Troll): using an item is a spent turn, so it heals too.
      const itemRegen = enemyRegenEntry(enemy);
      if (itemRegen) msgs.push(itemRegen);
      // Bomb fuse: a spent turn (including arming another item) burns it down.
      const itemBomb = bombFuseEntry();
      if (itemBomb) msgs.push(itemBomb);
    }

    const first = msgs.shift();
    if (typeof first === 'string') {
      combat.message = first;
    } else {
      first.apply();
      combat.message = first.text;
    }
    combat.messageQueue = msgs;
    combat.phase        = 'message';
    return;
  }

  // phase === 'choose'
  const action = combatOptions()[combat.cursor];
  // Every turn-spending action (attack / run / observe) ticks the Bullet Time
  // evade buff down by one. Opening the item subscreen ('item') is not itself a
  // turn — the turn (and its tick) happens when an item is actually used, in the
  // phase==='item' branch above.
  if (action !== 'item') tickEvadeBuff();
  if (action === 'run') {
    // Observe-gated escape (Lensweb Spider): once Observe has revealed the safe
    // retreat, Run is a GUARANTEED success — resolved deterministically with no
    // Math.random() (escapeUnlocked can only ever be set on a runLock enemy).
    // The event finalizer (grant item + resolve) fires when this escape settles;
    // see advanceCombatMessage().
    if (enemy.escapeUnlocked) {
      combat.message      = 'You back away along the web. The spider holds its ground.';
      combat.messageQueue = [];
      combat.pendingEscape = true;
      combat.phase        = 'message';
      return;
    }
    // No-escape fights. Rainfish: the school is all around you in the
    // shallows. Fort arrest sequence (guard → Polwick → Essa): each opponent
    // stands between the player and the fort's only door — and fleeing
    // mid-sequence left the quest in odd half-states (opponents vanishing at
    // off-stages, the chain resumable in the wrong order), so Run is simply
    // not available. An UN-observed observe-gated enemy (the Lensweb Spider before
    // Observe) is likewise a guaranteed 0% — same deterministic free-hit path, no
    // Math.random(). Attempting it costs the turn: the enemy gets a free hit.
    if (combat.isRainfish || combat.isMireToadSpawn || combat.isFortGuard || combat.isFortPolwick || combat.isFortEssa ||
        enemy.runLock === 'observe_gated') {
      const roll   = rollAttackDamage(enemy.atk, effectivePlayerIncomingMitigation(enemy.atk));
      const dodged = playerEvades(enemy);
      const eDmg   = dodged ? 0 : roll.dmg;
      const ec     = (!dodged && roll.crit) ? 'Critical! ' : '';
      const newHp = Math.max(0, stats.hp - eDmg);
      stats.hp = newHp;
      const noRunText = dodged ? evadeText(true, enemy)
        : combat.isRainfish     ? `${ec}Nowhere to go! Rainfish thrashes for ${eDmg}!`
        : combat.isMireToadSpawn ? `${ec}The spawning bed is all around you! Mire Toad strikes for ${eDmg}!`
        : combat.isFortGuard    ? `${ec}The guard holds the door! He strikes for ${eDmg}!`
        : combat.isFortPolwick  ? `${ec}Polwick stays between you and the door! He strikes for ${eDmg}!`
        : combat.isFortEssa     ? `${ec}Essa keeps herself between you and the door! She strikes for ${eDmg}!`
        :                         `${ec}You can't tell where its web ends! The ${enemy.name} bites for ${eDmg}!`;
      const msgs = [noRunText];
      if (newHp <= 0) { msgs.push(`${stats.name} has fallen...`); combat.pendingDefeat = true; }
      // A blocked run still spends the turn — Burn ticks, same as a failed run.
      const blockedRunBurn = burnTickEntry(enemy);
      if (blockedRunBurn) msgs.push(blockedRunBurn);
      const blockedRunBomb = bombFuseEntry();
      if (blockedRunBomb) msgs.push(blockedRunBomb);
      combat.message = msgs.shift();
      combat.messageQueue = msgs;
      combat.phase = 'message';
      return;
    }
    // Run — same probabilistic speed contest as turn order (speedWinChance):
    // faster gets away more often, slower less, but it's never a certainty.
    const escapeChance = speedWinChance(effectiveSpd(), enemy.spd);
    if (Math.random() < escapeChance) {
      combat.message      = 'Got away safely!';
      combat.messageQueue = [];
      combat.pendingEscape = true;
      combat.phase        = 'message';
    } else {
      // Failed to flee — enemy gets a free hit (unless Bullet Time dodges it)
      const roll   = rollAttackDamage(enemy.atk, effectivePlayerIncomingMitigation(enemy.atk));
      const dodged = playerEvades(enemy);
      const eDmg   = dodged ? 0 : roll.dmg;
      const ec     = (!dodged && roll.crit) ? 'Critical! ' : '';
      const newHp = Math.max(0, stats.hp - eDmg);
      stats.hp = newHp;
      const msgs = [dodged ? `Couldn't escape! ${evadeText(true, enemy)}` : `${ec}Couldn't escape! ${enemy.name} attacks for ${eDmg}!`];
      if (newHp <= 0) {
        msgs.push(`${stats.name} has fallen...`);
        combat.pendingDefeat = true;
      }
      // Burn still ticks on a failed escape — it's a turn spent in the fight.
      const runBurn = burnTickEntry(enemy);
      if (runBurn) msgs.push(runBurn);
      const runBomb = bombFuseEntry();
      if (runBomb) msgs.push(runBomb);
      combat.message      = msgs.shift();
      combat.messageQueue = msgs;
      combat.phase        = 'message';
    }
    return;
  }

  const msgs = [];
  // Re-roll slither speed at the start of each combat action so the HUD is stable per-turn.
  if (hasStatusEffect('slither')) {
    slitherSpd = rollSlitherSpd();
    msgs.push(`Speed shifts to ${slitherSpd}! (Slither)`);
  }
  if (action === 'attack') {
    // Determine turn order probabilistically from speed: faster is favoured but
    // never guaranteed (see speedWinChance) -- a slower fighter can still land
    // the first blow, and a faster one can still be beaten to it.
    const playerSpd  = effectiveSpd();
    const enemySpd   = enemy.spd;
    const playerFirst = Math.random() < speedWinChance(playerSpd, enemySpd);

    // Enemy defend — armoured enemies occasionally brace, halving incoming damage and not striking back
    const enemyDefending = !!(enemy.defendChance && Math.random() < enemy.defendChance);
    // `meleeArmor` (Thornback) is extra DEF that applies ONLY to the player's melee
    // Attack — a spined guard that makes close-in strikes glance off. Thrown weapons
    // route through the item path and use plain `def`, so they bypass it entirely.
    const pRoll = rollAttackDamage(effectiveAtk(), enemy.def + (enemy.meleeArmor || 0));
    // Cursed fumble — 25% chance of a wild swing dealing only 1 damage
    const cursedFumble = !enemyDefending && hasStatusEffect('cursed') && Math.random() < 0.25;
    const pDmg = enemyDefending ? Math.max(1, Math.floor(pRoll.dmg / 2))
               : cursedFumble   ? 1
               : pRoll.dmg;
    const pCrit = pRoll.crit && !enemyDefending && !cursedFumble; // only a clean hit reads as a crit
    const pc = pCrit ? 'Critical hit! ' : '';
    const eRoll = rollAttackDamage(enemy.atk, effectivePlayerIncomingMitigation(enemy.atk));
    const eDmg  = eRoll.dmg;
    const ec    = eRoll.crit ? 'Critical! ' : '';
    // Actual melee damage the player's Attack lands this turn (0 = missed/evaded),
    // read by the Thornback thorns-reflection block after the trade resolves.
    let playerDamageDealt = 0;


    if (enemyDefending) {
      // ── Enemy bracing: player deals half damage, enemy does not strike back ──
      enemy.hp = Math.max(0, enemy.hp - pDmg);
      playerDamageDealt = pDmg;
      msgs.push(`${enemy.name} braces! ${stats.name} deals only ${pDmg} damage.`);
      if (enemy.hp <= 0) applyKillRewards(enemy, msgs);

    } else if (playerFirst) {
      // ── Player attacks first ──────────────────────────────────────────────
      if (enemyEvades(enemy)) {
        msgs.push(evadeText(false, enemy));
      } else {
        enemy.hp = Math.max(0, enemy.hp - pDmg);
        playerDamageDealt = pDmg;
        msgs.push(cursedFumble
          ? `Cursed! ${stats.name} swings wildly for ${pDmg} damage.`
          : `${pc}${stats.name} attacks for ${pDmg} damage!`);
      }

      if (enemy.hp <= 0) {
        applyKillRewards(enemy, msgs);
      } else {
        // The enemy still takes its own swing the same turn — a full trade, so
        // the player never re-selects Attack. Damage is deferred until the
        // message is shown; a speed-based evade (incl. Bullet Time) may dodge it.
        const dodged  = playerEvades(enemy);
        const eDmgEff = dodged ? 0 : eDmg;
        msgs.push({
          text: dodged ? evadeText(true, enemy) : `${ec}${enemy.name} strikes for ${eDmgEff}!`,
          apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) {
            if (dodged) return;
            stats.hp = Math.max(0, stats.hp - eDmgEff);
            applyEnemyHitEffects(enemy);
            if (stats.hp <= 0) {
              combat.messageQueue.push(`${stats.name} has fallen...`);
              combat.pendingDefeat = true;
            }
          }),
        });
      }
    } else {
      // ── Enemy attacks first (higher speed) ───────────────────────────────
      // Pre-calculate outcomes so the queue can be built deterministically.
      // The player may evade the enemy's strike (incl. Bullet Time); the player
      // still lands their own attack the same turn (a full trade), which the
      // enemy may in turn evade.
      const dodged      = playerEvades(enemy);
      const eDmgEff     = dodged ? 0 : eDmg;
      const newPlayerHp = Math.max(0, stats.hp - eDmgEff);
      const enemyDodged = enemyEvades(enemy);
      const newEnemyHp  = enemyDodged ? enemy.hp : Math.max(0, enemy.hp - pDmg);

      msgs.push({
        text: dodged ? evadeText(true, enemy) : `${ec}${enemy.name} strikes first for ${eDmgEff}!`,
        apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) {
          stats.hp = newPlayerHp;
          if (!dodged) applyEnemyHitEffects(enemy);
          if (newPlayerHp <= 0) {
            combat.messageQueue.push(`${stats.name} has fallen...`);
            combat.pendingDefeat = true;
          }
        }),
      });

      if (newPlayerHp > 0 && enemyDodged) {
        // The player still swings, but the enemy slips it.
        msgs.push(evadeText(false, enemy));
      } else if (newPlayerHp > 0) {
        // The player still lands their own attack the same turn; the enemy HP
        // update is deferred to match the message.
        const answerText = cursedFumble
          ? `Cursed! ${stats.name} swings wildly for ${pDmg}!`
          : `${pc}${stats.name} attacks for ${pDmg} damage!`;
        msgs.push({
          text: answerText,
          apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) { enemy.hp = newEnemyHp; }),
        });
        playerDamageDealt = pDmg;

        if (newEnemyHp <= 0) applyKillRewards(enemy, msgs);
      }
    }

    // Thornback spines (template `thornsReflect`): a surviving enemy rakes back a
    // fraction of the melee damage the player's Attack dealt this turn. Skipped when
    // the swing missed (playerDamageDealt 0), when the hit killed it (pendingVictory),
    // or when the player already fell to its counter this turn.
    if (enemy && enemy.thornsReflect && playerDamageDealt > 0 &&
        !combat.pendingVictory && !combat.pendingDefeat) {
      const back = Math.max(1, Math.round(playerDamageDealt * enemy.thornsReflect));
      msgs.push({
        text: `The ${enemy.name}'s spines rake back for ${back}!`,
        apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) {
          if (stats.hp <= 0) return;   // player already fell this turn — don't pile on
          stats.hp = Math.max(0, stats.hp - back);
          if (stats.hp <= 0 && !combat.pendingDefeat) {
            combat.messageQueue.push(`${stats.name} has fallen...`);
            combat.pendingDefeat = true;
          }
        }),
      });
    }

    // Counter-attack (template `counterChance`, Thornback): closing in to melee it
    // almost always provokes a retaliatory strike, on TOP of the normal trade — the
    // deterrent that pairs with its melee armor. Rolled only for the player's melee
    // Attack; the player may still evade it. Skipped if the fight already ended.
    if (enemy && enemy.counterChance && !combat.pendingVictory && !combat.pendingDefeat &&
        Math.random() < enemy.counterChance) {
      const cRoll   = rollAttackDamage(enemy.atk, effectivePlayerIncomingMitigation(enemy.atk));
      const cDodged = playerEvades(enemy);
      const cDmg    = cDodged ? 0 : cRoll.dmg;
      msgs.push({
        text: cDodged ? `You slip the ${enemy.name}'s counter!` : `The ${enemy.name} counters, striking back for ${cDmg}!`,
        apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) {
          if (cDodged || stats.hp <= 0) return;
          stats.hp = Math.max(0, stats.hp - cDmg);
          if (stats.hp <= 0 && !combat.pendingDefeat) {
            combat.messageQueue.push(`${stats.name} has fallen...`);
            combat.pendingDefeat = true;
          }
        }),
      });
    }
  } else if (action === 'item') {
    // Always open the item subscreen; it shows "[ Back ]" even when empty
    combat.itemCursor = 0;
    combat.phase = 'item';
    return;
  } else if (action === 'observe') {
    // ── Observe ────────────────────────────────────────────────────────────
    enemy.observeCount++;
    const obsLines = getObservationText(enemy, enemy.observeCount - 1);
    obsLines.forEach(l => msgs.push(l));

    // Observe-gated escape unlock (Lensweb Spider): the first look reveals it
    // won't pursue, and every look after is idempotent — a boolean can't stack or
    // exceed 100%, and it creates no persistent state (cleared on endCombat).
    if (enemy.runLock === 'observe_gated') enemy.escapeUnlocked = true;

    // Roll whether the enemy closes in this turn.
    // Bosses/specials are more relentless: 25% skip chance vs 50% for normal.
    // Any observe-gated boss (the spider) counts as special via its data capability,
    // so no new scattered flag is needed and existing enemies are unaffected.
    const isSpecial = combat.isBoss || combat.isWarden || combat.isFortGuard ||
                      combat.isFortPolwick || combat.isFortEssa || combat.isMulholland ||
                      combat.isPaleSentry || combat.isDenWraith || combat.isSailorBrawl ||
                      combat.isTakomo || combat.isRainfish || combat.isMireToadSpawn || combat.is23 ||
                      !!enemy.runLock;
    const skipChance = isSpecial ? 0.25 : 0.50;
    if (Math.random() < skipChance) {
      msgs.push('It does not close the distance.');
    } else {
      const obsRoll  = rollAttackDamage(enemy.atk, effectivePlayerIncomingMitigation(enemy.atk));
      const dodged   = playerEvades(enemy);
      const obsEDmg  = dodged ? 0 : obsRoll.dmg;
      const obsNewHp = Math.max(0, stats.hp - obsEDmg);
      msgs.push({
        text: dodged ? evadeText(true, enemy) : `${obsRoll.crit ? 'Critical! ' : ''}${enemy.name} strikes for ${obsEDmg}!`,
        apply: bindCombatEnemyEffect(enemy.instanceId, function(enemy) {
          stats.hp = obsNewHp;
          if (!dodged) applyEnemyHitEffects(enemy);
          if (obsNewHp <= 0) {
            combat.messageQueue.push(`${stats.name} has fallen...`);
            combat.pendingDefeat = true;
          }
        }),
      });
    }
  }

  // Burn ticks at the end of the turn (Attack / Observe), after the enemy has
  // acted — but not if the enemy just died (fight's won) or the turn produced
  // no messages at all.
  if (msgs.length > 0 && !combat.pendingVictory) {
    const turnBurn = burnTickEntry(enemy);
    if (turnBurn) msgs.push(turnBurn);
    // Enemy regen (Rotwood Troll) ticks at the end of a turn it survived — Attack
    // AND Observe both reach here, so stalling with Observe lets it heal too.
    const turnRegen = enemyRegenEntry(enemy);
    if (turnRegen) msgs.push(turnRegen);
    // Bomb fuse: Attack and Observe are spent turns that burn it down toward detonation.
    const turnBomb = bombFuseEntry();
    if (turnBomb) msgs.push(turnBomb);
  }

  if (msgs.length > 0) {
    const first = msgs.shift();
    if (typeof first === 'string') {
      combat.message = first;
    } else {
      first.apply();
      combat.message = first.text;
    }
    combat.messageQueue = msgs;
    combat.phase        = 'message';
  }
}
