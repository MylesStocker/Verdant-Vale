'use strict';
const SHINGLE_ENEMY_TEMPLATES=[
 {id:'enemy_blindstone_crawler',name:'Blindstone Crawler',hp:100,maxHp:100,atk:26,def:13,spd:5,xp:65,goldMin:8,goldMax:15,defendChance:.25},
 {id:'enemy_glasswing_bat',name:'Glasswing Bat',hp:55,maxHp:55,atk:25,def:3,spd:25,xp:55,goldMin:6,goldMax:12},
 {id:'enemy_silt_leech',name:'Silt Leech',hp:85,maxHp:85,atk:23,def:5,spd:11,xp:65,goldMin:8,goldMax:15,fenTactic:'blood_siphon'},
];


// ─── Levelling ────────────────────────────────────────────────────────────────
// Cumulative XP for both Lély and Esla. Through level 8 the original costs
// stand. Each later level costs 50% more than the previous one, rounded to whole XP.
const XP_THRESHOLDS = Object.freeze([
  0, 100, 200, 400, 800, 1600, 3200, 6400, 11200, 18400,
  29200, 45400, 69700, 106150, 160825, 242838, 365858, 550388, 827183, 1242376,
]);
const MAX_LEVEL = 20; // indices 1-19 cover level-ups 1→2 through 19→20

// ─── Combat ───────────────────────────────────────────────────────────────────
const ENEMY_TEMPLATES = [
  // Ethereal wisp — fragile but eerie; low HP and defense, moderate attack
  { id: 'enemy_marsh_wisp',    name: 'Marsh Wisp',    hp: 20, maxHp: 20, atk: 11, def: 1, spd:  9, xp: 12, goldMin: 1, goldMax:  3 },
  // Rocky tank — extremely tough shell, slow attack
  { id: 'enemy_stone_crawler', name: 'Stone Crawler', hp: 36, maxHp: 36, atk: 13, def: 6, spd:  3, xp: 20, goldMin: 3, goldMax:  8, defendChance: 0.20 },
  // Predatory hound — aggressive, hits hard, lightly armored
  { id: 'enemy_briar_hound',   name: 'Briar Hound',   hp: 24, maxHp: 24, atk: 13, def: 0, spd:  8, xp: 16, goldMin: 3, goldMax:  8 },
];

// Starter Bronze Knife (10 ATK) takes 2–3 ordinary landed hits against the
// wisps/hounds; their ATK clears issued Leather Armor without changing damage rules.

// ─── Early-area enemies (starting overworld MAP only) ──────────────────────────
// Gentler variants used exclusively on the starting map (MAP). ENEMY_TEMPLATES
// applies from MAP2 onward. Keeps Stone Crawler out of the very first encounters.
const EARLY_ENEMY_TEMPLATES = [
  { id: 'enemy_marsh_wisp_early',  name: 'Marsh Wisp',  hp: 18, maxHp: 18, atk: 10, def: 0, spd: 6, xp:  8, goldMin: 0, goldMax: 2 },
  { id: 'enemy_briar_hound_early', name: 'Briar Hound', hp: 21, maxHp: 21, atk: 12, def: 1, spd: 5, xp: 10, goldMin: 2, goldMax: 5 },
];
window.EARLY_ENEMY_TEMPLATES = EARLY_ENEMY_TEMPLATES;

const DUNGEON_ENEMY_TEMPLATES = [
  // Bone Guard — heavily armored skeleton warrior
  { id: 'enemy_bone_guard',   name: 'Bone Guard',   hp: 46, maxHp: 46, atk: 12, def: 7, spd:  5, xp: 28, goldMin: 8, goldMax: 15, defendChance: 0.25, ruinsAction: 'throw_bone' },
  // Shade Wraith — fast spectral assassin, fragile but hits hard
  { id: 'enemy_shade_wraith', name: 'Shade Wraith', hp: 36, maxHp: 36, atk: 15, def: 3, spd: 13, xp: 32, goldMin: 8, goldMax: 15, ruinsAction: 'snuff' },
];

const DUNGEON2_ENEMY_TEMPLATES = [
  // Crypt Fiend — massive rotting brute; high HP, hits hard, heavily armored
  { id: 'enemy_crypt_fiend',  name: 'Crypt Fiend',  hp: 52, maxHp: 52, atk: 15, def: 8,  spd:  3, xp: 55, goldMin: 12, goldMax: 22 },
  // Void Walker — void-touched entity; fragile shell but devastating attack
  { id: 'enemy_void_walker',  name: 'Void Walker',  hp: 38, maxHp: 38, atk: 22, def: 3,  spd:  7, xp: 65, goldMin: 16, goldMax: 28, curseChance: 0.20 },
];

// Floors 6-7 — deeper ruin depths; harder than floors 2-5
const DUNGEON6_ENEMY_TEMPLATES = [
  // Hollow — gutted animated shell; armored but slow, grinds you down
  { id: 'enemy_hollow',    name: 'Hollow',    hp: 65, maxHp: 65, atk: 20, def: 10, spd:  5, xp:  80, goldMin: 18, goldMax: 32, defendChance: 0.20 },
  // Fen Shade — spectral remnant seeped from the wetlands above; fast, hits hard
  { id: 'enemy_fen_shade', name: 'Fen Shade', hp: 45, maxHp: 45, atk: 28, def:  4, spd:  8, xp:  90, goldMin: 20, goldMax: 35 },
];

// Floor 8 — the deepest structured chamber before the horror branches
const DUNGEON8_ENEMY_TEMPLATES = [
  // Tomb Sentry — petrified guardian reanimated; extremely durable, slow
  { id: 'enemy_tomb_sentry',    name: 'Tomb Sentry',    hp: 90, maxHp: 90, atk: 25, def: 12, spd:  3, xp: 120, goldMin: 25, goldMax: 45, defendChance: 0.30 },
  // Crypt Revenant — something that was buried twice; fast, savage, barely coherent
  { id: 'enemy_crypt_revenant', name: 'Crypt Revenant', hp: 70, maxHp: 70, atk: 32, def:  5, spd: 10, xp: 130, goldMin: 28, goldMax: 50 },
];

// Horror branches (floors 9 & 10) — the glutinous side-chambers; biological and wrong
const DUNGEON_HORROR_ENEMY_TEMPLATES = [
  // Wall Tendril — something that grows from the walls; fast, hard to hit, devastating
  { id: 'enemy_wall_tendril', name: 'Wall Tendril', hp:  55, maxHp:  55, atk: 38, def:  2, spd: 14, xp: 150, goldMin: 30, goldMax: 55 },
  // Dripping Maw — a mouth that forms in the ceiling; massive, drips acid, slow
  // acidChance: on a landed hit its acid eats into the player's armor, stacking a
  // combat-only DEF loss (Corroded) — see applyEnemyHitEffects()/effectiveDef().
  { id: 'enemy_dripping_maw', name: 'Dripping Maw', hp: 120, maxHp: 120, atk: 35, def:  8, spd:  5, xp: 160, goldMin: 32, goldMax: 58, acidChance: 0.35 },
  // The Seep — formless biological mass; no defense, but hits with everything it has.
  // splits: when defeated the mass divides — a smaller Seep pulls itself together and
  // is fought immediately after (sequential-spawn chain, see startSeepSplitCombat()).
  { id: 'enemy_the_seep',     name: 'The Seep',     hp:  40, maxHp:  40, atk: 45, def:  0, spd: 18, xp: 170, goldMin: 35, goldMax: 62, splits: true },
];

// Post-MQ6 depths: substantial endurance increases, familiar acid/curse rules.
// No `splits`: the original Seep's fixed small successor belongs to that enemy.
const SOUTH_DEPTH_ENEMIES = [
 {id:'enemy_folded_seep',name:'Folded Seep',hp:240,maxHp:240,atk:42,def:2,spd:13,xp:300,goldMin:65,goldMax:95},
 {id:'enemy_inverted_maw',name:'Inverted Maw',hp:420,maxHp:420,atk:36,def:8,spd:5,xp:340,goldMin:70,goldMax:110,acidChance:.35},
 {id:'enemy_knotted_tendril',name:'Knotted Tendril',hp:280,maxHp:280,atk:38,def:4,spd:12,xp:320,goldMin:65,goldMax:105},
 {id:'enemy_manyfold_seep',name:'Manyfold Seep',hp:520,maxHp:520,atk:46,def:3,spd:14,xp:490,goldMin:100,goldMax:150,curseChance:.15},
 {id:'enemy_hollowed_maw',name:'Hollowed Maw',hp:720,maxHp:720,atk:40,def:9,spd:6,xp:550,goldMin:110,goldMax:165,acidChance:.40},
 {id:'enemy_nerve_lattice',name:'Nerve Lattice',hp:440,maxHp:440,atk:42,def:5,spd:13,xp:510,goldMin:100,goldMax:155},
];
const SOUTH_DEPTH_POOLS=[SOUTH_DEPTH_ENEMIES.slice(0,3),[SOUTH_DEPTH_ENEMIES[1],SOUTH_DEPTH_ENEMIES[2],SOUTH_DEPTH_ENEMIES[3]],SOUTH_DEPTH_ENEMIES.slice(3)];
const SOUTH_DEPTH_CHESTS=[
 {id:'chest_south_depth_2',mapId:'SOUTH_DEPTH_2_2_MAP',x:12.5*TILE,y:11.5*TILE,opened:false,gold:1000,rewards:[['Dragon Blade',1],['Elixir',3]]},
 {id:'chest_south_depth_4',mapId:'SOUTH_DEPTH_4_4_MAP',x:3.5*TILE,y:11.5*TILE,opened:false,gold:1600,rewards:[['Resonant Targe',1],['Amethyst Bangle',1],['Elixir',4]]},
 {id:'chest_south_depth_6',mapId:'SOUTH_DEPTH_VAULT_MAP',x:12.5*TILE,y:11.5*TILE,opened:false,gold:3000,rewards:[['Fen Mask',1],['Void Shard',5],['Elixir',6],['Wildseed Tonic',1]]},
];

// Rainfish — scripted encounter only (Still Water quest, MAP3_N1 bog-edge danger zone).
// Very fast (almost always strike first), low HP, no reward to speak of. Three in a row.
// Cannot flee — the school is all around the player in the shallows.
const RAINFISH_TEMPLATE = { id: 'enemy_rainfish', name: 'Rainfish', hp: 22, maxHp: 22, atk: 10, def: 0, spd: 24, xp: 5, goldMin: 0, goldMax: 1 };
window.RAINFISH_TEMPLATE = RAINFISH_TEMPLATE;

// Mire Toads are shared by the far fen and both reservoir-surface pools. The
// same two template objects are reused so sex, Observe progression, poison, and
// the Jackbane/Henbane answer never drift between regions.
const MIRE_TOAD_ENEMY_TEMPLATES = [
  { id: 'enemy_mire_toad_male',   name: 'Mire Toad', hp: 150, maxHp: 150, atk: 22, def: 16, spd: 5, xp: 52, goldMin: 10, goldMax: 20, poisonChance: 0.30, sex: 'male'   },
  { id: 'enemy_mire_toad_female', name: 'Mire Toad', hp: 150, maxHp: 150, atk: 22, def: 16, spd: 5, xp: 52, goldMin: 10, goldMax: 20, poisonChance: 0.30, sex: 'female' },
];

// Enemies for far world squares (MAP3, MAP_N1, MAP_N2) — significantly harder than ENEMY_TEMPLATES
const FAR_ENEMY_TEMPLATES = [
  // Fen Lurker — ambush predator; high speed and attack, decent HP
  { id: 'enemy_fen_lurker',    name: 'Fen Lurker',    hp: 38, maxHp: 38, atk: 14, def: 3,  spd: 11, xp: 38, goldMin: 8,  goldMax: 18 },
  // Rotwood Troll — regenerating swamp brute; very high HP, slow but hits hard
  // regenPerTurn: it knits its rot back together each turn it survives (capped at
  // maxHp) — the first self-healing enemy; makes "don't let it rest" literal.
  { id: 'enemy_rotwood_troll', name: 'Rotwood Troll', hp: 58, maxHp: 58, atk: 16, def: 6,  spd:  3, xp: 45, goldMin: 10, goldMax: 20, regenPerTurn: 6 },
  // Thornback — a projectile-puzzle enemy. It curls its spined guard against
  // anyone who closes in: `meleeArmor` makes the player's melee Attack glance off
  // for ~1, and `counterChance` almost always lashes back. But its `def` (used by
  // thrown weapons) and its HP are both low, so a single Throwing Knife — or any
  // thrown weapon — bypasses the guard and drops it. Don't melee it; throw at it.
  { id: 'enemy_thornback',     name: 'Thornback',     hp: 18, maxHp: 18, atk: 12, def: 2,  spd:  4, xp: 42, goldMin: 35, goldMax: 50, meleeArmor: 90, counterChance: 0.9 },
  // Fen Witch — cursed hag; devastating magic-like attack, fragile
  { id: 'enemy_fen_witch',     name: 'Fen Witch',     hp: 32, maxHp: 32, atk: 20, def: 2,  spd:  8, xp: 50, goldMin: 12, goldMax: 22 },
  // Bog Serpent — massive wetland snake; high HP and moderate attack, swift
  { id: 'enemy_bog_serpent',   name: 'Bog Serpent',   hp: 48, maxHp: 48, atk: 15, def: 4,  spd:  9, xp: 48, goldMin: 10, goldMax: 20 },
  // Mire Toad — the jack and the hen. Two common fen toads, IDENTICAL in name,
  // sprite and EVERY stat: the `sex` field is the only difference, and it is
  // invisible in battle (never shown in the name, message, HP or stats). Only
  // Observe reveals which is which (getObservationText), and only a sex-matched
  // reagent (Henbane Sprig / Jackbane Vial, items.js) drops it in one move.
  // Deliberately durable (high HP + def) and unpleasant (poison-skinned): trying
  // to grind one down by attacks is a losing proposition at this stage, so
  // Observe plus the 8-gold matching reagent is the intended answer. Both entries in the
  // pool so each sex is ~1-in-7 of a fen fight.
  ...MIRE_TOAD_ENEMY_TEMPLATES,
];

// Fen Zolom — the random encounter at North Fen (7,0). An arrival
// warning precedes danger. Its boss escape lock remains; the narrowly scoped
// Serpentsmoke consumable is the one guaranteed retreat from this encounter.
const FEN_ZOLOM_TEMPLATE = {
  id: 'enemy_fen_zolom', name: 'Fen Zolom',
  hp: 400, maxHp: 400, atk: 65, def: 20, spd: 30,
  xp: 500, goldMin: 100, goldMax: 250,
};
Object.defineProperty(FEN_ZOLOM_TEMPLATE, 'isBoss', {value:true});
const FEN_ZOLOM_ENEMY_TEMPLATES = [FEN_ZOLOM_TEMPLATE];

// ─── Eastern Fens — Mornay approach ───────────────────────────────────────────
// For the two-member-party stretch between the ferry and Mornay. See
// EASTERN_FENS_MORNAY_EASY_FORMATIONS and EASTERN_FENS_MORNAY_HARD_FORMATIONS
// below for the authored encounter tables. Assigned via the
// eastern_fens_mornay_easy/_hard encounter profiles (_ENCOUNTER_PROFILES) to
// 22 of the 23 Eastern Fens route chunks (content/maps/eastern-fens-maps.js) —
// EASTERN_FENS_TRAVELLERS_RISE_MAP stays encounter-free, reserved for its own
// MQ5 scripted ambush.
const EASTERN_FENS_MORNAY_ENEMY_TEMPLATES = [
  // Botfly — small, fast biting-insect swarmer. Weak alone; the point is numbers:
  // poisonChance stacks across a multi-body formation in a way a single Botfly
  // never threatens on its own.
  { id: 'enemy_botfly',   name: 'Botfly',   hp: 32, maxHp: 32, atk: 16, def: 2, spd: 14, xp: 38, goldMin: 8,  goldMax: 15, poisonChance: 0.22 },
  // Waspthra — the real threat. acidChance corrodes armor on a landed hit:
  // a combat-wide, stacking DEF loss that gets worse with every Waspthra in
  // the fight, not just the one that lands the hit — the mechanical reason a
  // group of these is the hardest fight on this stretch.
  { id: 'enemy_waspthra', name: 'Waspthra', hp: 56, maxHp: 56, atk: 24, def: 5, spd: 11, xp: 60, goldMin: 14, goldMax: 26, acidChance: 0.30 },
  // Sparkeel — fast glass-cannon dazzler. Outruns the whole party (SPD 19), so
  // it reliably lands its accuracy-sapping jolt before anything can answer,
  // even though it dies in a couple of hits.
  { id: 'enemy_sparkeel', name: 'Sparkeel', hp: 42, maxHp: 42, atk: 23, def: 6, spd: 19, xp: 50, goldMin: 11, goldMax: 20, dazzleChance: 0.40 },
  // Mudwrack Snapper — the wall of this roster. Brace plus the highest DEF/HP
  // on the stretch means burst damage gets absorbed; it rewards sustained
  // pressure over trying to one-shot it down.
  { id: 'enemy_mudwrack_snapper', name: 'Mudwrack Snapper', hp: 115, maxHp: 115, atk: 27, def: 20, spd: 7, xp: 70, goldMin: 16, goldMax: 28, defendChance: 0.35 },
  // Fen Rootworm — attrition fighter. Low damage output but regenerates every
  // turn, so an unfocused fight can stall out indefinitely instead of ending.
  { id: 'enemy_fen_rootworm', name: 'Fen Rootworm', hp: 80, maxHp: 80, atk: 22, def: 10, spd: 9, xp: 58, goldMin: 13, goldMax: 22, regenPerTurn: 8 },
  // Willow-Veiled Stalker — the same melee-armor/counter puzzle Thornback
  // teaches ("don't melee this one"), reused deliberately rather than
  // reinvented, in a harder stat shell.
  { id: 'enemy_willow_veiled_stalker', name: 'Willow-Veiled Stalker', hp: 68, maxHp: 68, atk: 27, def: 8, spd: 14, xp: 72, goldMin: 17, goldMax: 30, meleeArmor: 90, counterChance: 0.9 },
  // Hollowreed Choker — ordinary stats only for now. Its intended two-stage
  // "cutting it down doesn't end the fight" split is deferred: the existing
  // `splits` mechanic hardcodes The Seep's exact successor stats and death
  // text (canonicalEnemyMechanicProfile/canonical-party-combat.js), so it
  // isn't genuinely reusable for a different enemy yet. Revisit once Codex
  // generalizes split_followup to read its data from the template.
  { id: 'enemy_hollowreed_choker', name: 'Hollowreed Choker', hp: 58, maxHp: 58, atk: 21, def: 7, spd: 10, xp: 44, goldMin: 11, goldMax: 19 },
];
window.EASTERN_FENS_MORNAY_ENEMY_TEMPLATES = EASTERN_FENS_MORNAY_ENEMY_TEMPLATES;

// Great Fen: a distinct deep-wilderness tier. Names and balance are revisable.
const GREAT_FEN_ENEMY_TEMPLATES = [
  {id:'enemy_peatback',name:'Peatback',hp:280,maxHp:280,atk:34,def:14,spd:6,xp:130,goldMin:28,goldMax:42},
  {id:'enemy_drownlight',name:'Drownlight',hp:110,maxHp:110,atk:29,def:5,spd:23,xp:100,goldMin:22,goldMax:34,fenTactic:'false_lights'},
  {id:'enemy_blackbriar_hound',name:'Blackbriar Hound',hp:150,maxHp:150,atk:38,def:8,spd:22,xp:120,goldMin:25,goldMax:40,fenTactic:'marked_lunge'},
  {id:'enemy_bell_throated_toad',name:'Bell-Throated Toad',hp:180,maxHp:180,atk:33,def:12,spd:8,xp:125,goldMin:27,goldMax:40,fenTactic:'bell_chorus'},
  {id:'enemy_reedbinder',name:'Reedbinder',hp:165,maxHp:165,atk:31,def:7,spd:15,xp:115,goldMin:25,goldMax:38,fenTactic:'reed_snare'},
  {id:'enemy_bladder_leech',name:'Bladder Leech',hp:125,maxHp:125,atk:33,def:5,spd:17,xp:110,goldMin:24,goldMax:36,fenTactic:'blood_siphon'},
];
// Explicit pairs and trios; no arbitrary combinations or escape locks.
const GREAT_FEN_FORMATIONS = Object.freeze([
  ['peat_lights',['peatback','drownlight'],16],
  ['hound_pair',['blackbriar_hound','blackbriar_hound'],8],
  ['blood_hunt',['blackbriar_hound','bladder_leech'],16],
  ['witchlight_chorus',['bell_throated_toad','drownlight'],16],
  ['reed_hunt',['reedbinder','blackbriar_hound'],8],
  ['stagnant_channel',['reedbinder','bladder_leech'],16],
  ['flooded_peat',['peatback','bell_throated_toad'],8],
  ['false_trail',['drownlight','drownlight','blackbriar_hound'],4],
  ['deep_peat',['peatback','reedbinder','bladder_leech'],4],
  ['deep_chorus',['bell_throated_toad','drownlight','blackbriar_hound'],4],
].map(([id,enemies,weight])=>Object.freeze({id:'formation_great_fen_'+id,enemies:Object.freeze(enemies.map(id=>'enemy_'+id)),weight})));

// Shared enemy-slot compositions for the full Eastern Fens Mornay roster,
// reused by both weighted tables below (same formation ids and compositions,
// different weights per geographic half of the route).
const _fensBotfly         = Object.freeze(['enemy_botfly']);
const _fensSparkeel       = Object.freeze(['enemy_sparkeel']);
const _fensBotflyDuo      = Object.freeze(['enemy_botfly', 'enemy_botfly']);
const _fensRootworm       = Object.freeze(['enemy_fen_rootworm']);
const _fensMireToadMixed  = Object.freeze(['enemy_mire_toad_male', 'enemy_mire_toad_female']);
const _fensChoker         = Object.freeze(['enemy_hollowreed_choker']);
const _fensBotflySparkeel = Object.freeze(['enemy_botfly', 'enemy_sparkeel']);
const _fensWaspthra       = Object.freeze(['enemy_waspthra']);
const _fensBotflyPairWasp = Object.freeze(['enemy_botfly', 'enemy_botfly', 'enemy_waspthra']);
const _fensMireToadTrio   = Object.freeze(['enemy_mire_toad_male', 'enemy_mire_toad_male', 'enemy_mire_toad_female']);
const _fensWaspthraDuo    = Object.freeze(['enemy_waspthra', 'enemy_waspthra']);
const _fensSnapper        = Object.freeze(['enemy_mudwrack_snapper']);
const _fensStalker        = Object.freeze(['enemy_willow_veiled_stalker']);
const _fensSnapperStalker = Object.freeze(['enemy_mudwrack_snapper', 'enemy_willow_veiled_stalker']);
const _fensWaspthraTrio   = Object.freeze(['enemy_waspthra', 'enemy_waspthra', 'enemy_waspthra']);
const _fensGauntlet       = Object.freeze(['enemy_waspthra', 'enemy_mudwrack_snapper', 'enemy_willow_veiled_stalker']);

// Two weighted formation tables sharing the same 16 formation ids/compositions
// (closed { id, enemies, weight } schema, encounter-formations.js), split by
// which half of the 23-chunk Eastern Fens route they're meant for: chunk
// column <= 12 (Eastern Bank through Travellers' Rise) draws mostly from the
// easy table; column >= 13 (Travellers' Rise to Mornay Threshold) draws
// mostly from the hard table. Every formation is possible in both — only the
// weights change. Assigned via _ENCOUNTER_PROFILES below (see file-header
// comment and content/maps/eastern-fens-maps.js).
const EASTERN_FENS_MORNAY_EASY_FORMATIONS = Object.freeze([
  Object.freeze({ id: 'formation_botfly_solo',          enemies: _fensBotfly,         weight: 16 }),
  Object.freeze({ id: 'formation_sparkeel_solo',        enemies: _fensSparkeel,       weight: 14 }),
  Object.freeze({ id: 'formation_botfly_duo',           enemies: _fensBotflyDuo,      weight: 12 }),
  Object.freeze({ id: 'formation_rootworm_solo',        enemies: _fensRootworm,       weight: 10 }),
  Object.freeze({ id: 'formation_mire_toad_pair_mixed', enemies: _fensMireToadMixed,  weight: 10 }),
  Object.freeze({ id: 'formation_choker_solo',          enemies: _fensChoker,         weight: 8  }),
  Object.freeze({ id: 'formation_botfly_sparkeel',      enemies: _fensBotflySparkeel, weight: 8  }),
  Object.freeze({ id: 'formation_waspthra_solo',        enemies: _fensWaspthra,       weight: 6  }),
  Object.freeze({ id: 'formation_botfly_pair_waspthra', enemies: _fensBotflyPairWasp, weight: 4  }),
  Object.freeze({ id: 'formation_mire_toad_trio',       enemies: _fensMireToadTrio,   weight: 3  }),
  Object.freeze({ id: 'formation_waspthra_duo',         enemies: _fensWaspthraDuo,    weight: 3  }),
  Object.freeze({ id: 'formation_snapper_solo',         enemies: _fensSnapper,        weight: 4  }),
  Object.freeze({ id: 'formation_stalker_solo',         enemies: _fensStalker,        weight: 4  }),
  Object.freeze({ id: 'formation_snapper_stalker',      enemies: _fensSnapperStalker, weight: 2  }),
  Object.freeze({ id: 'formation_waspthra_trio',        enemies: _fensWaspthraTrio,   weight: 1  }),
  Object.freeze({ id: 'formation_the_gauntlet',         enemies: _fensGauntlet,       weight: 1  }),
]);
window.EASTERN_FENS_MORNAY_EASY_FORMATIONS = EASTERN_FENS_MORNAY_EASY_FORMATIONS;

const EASTERN_FENS_MORNAY_HARD_FORMATIONS = Object.freeze([
  Object.freeze({ id: 'formation_botfly_solo',          enemies: _fensBotfly,         weight: 4  }),
  Object.freeze({ id: 'formation_sparkeel_solo',        enemies: _fensSparkeel,       weight: 4  }),
  Object.freeze({ id: 'formation_botfly_duo',           enemies: _fensBotflyDuo,      weight: 4  }),
  Object.freeze({ id: 'formation_rootworm_solo',        enemies: _fensRootworm,       weight: 6  }),
  Object.freeze({ id: 'formation_mire_toad_pair_mixed', enemies: _fensMireToadMixed,  weight: 6  }),
  Object.freeze({ id: 'formation_choker_solo',          enemies: _fensChoker,         weight: 6  }),
  Object.freeze({ id: 'formation_botfly_sparkeel',      enemies: _fensBotflySparkeel, weight: 6  }),
  Object.freeze({ id: 'formation_waspthra_solo',        enemies: _fensWaspthra,       weight: 10 }),
  Object.freeze({ id: 'formation_botfly_pair_waspthra', enemies: _fensBotflyPairWasp, weight: 10 }),
  Object.freeze({ id: 'formation_mire_toad_trio',       enemies: _fensMireToadTrio,   weight: 8  }),
  Object.freeze({ id: 'formation_waspthra_duo',         enemies: _fensWaspthraDuo,    weight: 10 }),
  Object.freeze({ id: 'formation_snapper_solo',         enemies: _fensSnapper,        weight: 12 }),
  Object.freeze({ id: 'formation_stalker_solo',         enemies: _fensStalker,        weight: 12 }),
  Object.freeze({ id: 'formation_snapper_stalker',      enemies: _fensSnapperStalker, weight: 10 }),
  Object.freeze({ id: 'formation_waspthra_trio',        enemies: _fensWaspthraTrio,   weight: 8  }),
  Object.freeze({ id: 'formation_the_gauntlet',         enemies: _fensGauntlet,       weight: 10 }),
]);
window.EASTERN_FENS_MORNAY_HARD_FORMATIONS = EASTERN_FENS_MORNAY_HARD_FORMATIONS;

// Enemies specific to Thornmere (MAP4) and Thornmere Shallows (MAP5) — deeper fen, harder than the open marsh
const THORNMERE_ENEMY_TEMPLATES = [
  // Corpse Slug — enormous pale slug; bloated, slow, carries the rot of the deep fen
  { id: 'enemy_corpse_slug', name: 'Corpse Slug', hp: 62, maxHp: 62, atk: 13, def: 6, spd: 2, xp: 55, goldMin: 14, goldMax: 28 },
];
window.THORNMERE_ENEMY_TEMPLATES = THORNMERE_ENEMY_TEMPLATES;

// ─── The Abandoned Lighthouse (Thornmere Shallows headland) ──────────────────
// The tower's five floors, infested since it was abandoned. This is a post-MQ3
// dungeon: even its ordinary inhabitants are tuned to wear down a level-5 player
// in the best equipment normally purchasable by then. Selected per floor via
// MAP_METADATA.encounterPool (currentEncounterPool()'s fall-through) — no
// inDungeon/dungeonFloor, same shape as the Sunken Gallery. LIGHTHOUSE_ENEMY_TEMPLATES
// is every floor's base pool; the Lantern Room (top floor) uses the extended pool
// below, which adds the moth and nothing else.
const LIGHTHOUSE_ENEMY_TEMPLATES = [
  // Marsh Rat — large, salt-crusted rats nesting among the abandoned supplies;
  // fast and fragile, a straightforward physical biter.
  { id: 'enemy_marsh_rat',        name: 'Marsh Rat',        hp: 44, maxHp: 44, atk: 22, def: 4, spd: 14, xp: 24, goldMin: 4, goldMax:  9 },
  // Shallows Skitter — an oversized crab/isopod that climbed in through the
  // drainage cracks; slow and armoured, the floor's basic defensive wall. Reuses
  // the Stone Crawler silhouette as a wet, salt-bleached palette swap (render-battle.js).
  { id: 'enemy_shallows_skitter', name: 'Shallows Skitter', hp: 70, maxHp: 70, atk: 23, def: 10, spd: 5, xp: 36, goldMin: 8, goldMax: 16, defendChance: 0.25 },
];
window.LIGHTHOUSE_ENEMY_TEMPLATES = LIGHTHOUSE_ENEMY_TEMPLATES;

// Lantern Room (top floor) pool — the two lower-floor enemies PLUS the moth,
// which appears on no other floor. Shares the same template objects for the two
// carried-over enemies (ENEMY_TEMPLATE_REGISTRY dedupes by id).
const LIGHTHOUSE_TOP_ENEMY_TEMPLATES = [
  LIGHTHOUSE_ENEMY_TEMPLATES[0], // Marsh Rat
  LIGHTHOUSE_ENEMY_TEMPLATES[1], // Shallows Skitter
  // Lantern Moth — quick and fragile, drawn to the dead lens. Its dust burst can
  // leave the player Dazzled (accuracy down for a few turns) via the generic
  // `dazzleChance` on-hit hook (combat.js). Top floor only.
  { id: 'enemy_lantern_moth',     name: 'Lantern Moth',     hp: 38, maxHp: 38, atk: 23, def: 3, spd: 16, xp: 30, goldMin: 5, goldMax: 12, dazzleChance: 0.40 },
];
window.LIGHTHOUSE_TOP_ENEMY_TEMPLATES = LIGHTHOUSE_TOP_ENEMY_TEMPLATES;

// The lighthouse vermin have spread off the headland into the neighbouring shore
// areas. These two pools are an existing base pool PLUS the lighthouse's two
// lower-floor enemies (Marsh Rat + Shallows Skitter == LIGHTHOUSE_ENEMY_TEMPLATES),
// scoped to just the requested chunks so the shared 'thornmere'/'far' pools (and
// every OTHER map that uses them) stay unchanged.
//   • thornmere_shore — Thornmere Shallows (MAP5) + Northern Thornmere Fen.
//   • canal_banks     — Eastern Canal Banks (DRENWICK_EAST_CANAL_MAP).
const THORNMERE_SHORE_ENEMY_TEMPLATES = [...THORNMERE_ENEMY_TEMPLATES, ...LIGHTHOUSE_ENEMY_TEMPLATES];
window.THORNMERE_SHORE_ENEMY_TEMPLATES = THORNMERE_SHORE_ENEMY_TEMPLATES;
const CANAL_BANKS_ENEMY_TEMPLATES = [...FAR_ENEMY_TEMPLATES, ...LIGHTHOUSE_ENEMY_TEMPLATES];
window.CANAL_BANKS_ENEMY_TEMPLATES = CANAL_BANKS_ENEMY_TEMPLATES;

// Enemies specific to the East Sluice — aquatic/canal-dwelling, mid-tier difficulty
const SLUICE_ENEMY_TEMPLATES = [
  // Reed Grappler — armoured freshwater crustacean; tanky shell, slow but strong claws
  { id: 'enemy_reed_grappler', name: 'Reed Grappler', hp: 44, maxHp: 44, atk: 11, def: 7, spd:  5, xp: 26, goldMin:  5, goldMax: 12 },
  // Silt Lurker — eel-like ambush predator; erupts from canal mud, fast and vicious
  { id: 'enemy_silt_lurker',   name: 'Silt Lurker',   hp: 28, maxHp: 28, atk: 16, def: 1, spd: 11, xp: 30, goldMin:  5, goldMax: 11 },
];

// East Sluice TOP floor (sluiceFloor 1) — deliberately as gentle as the Verdant
// Vale overworld, since this is likely where the player takes their first
// fights (see currentEncounterPool() in combat.js). Sluice-appropriate
// creatures rather than the Vale's Briar Hound: the Marsh Wisp drifts here over
// the standing water, and the Sluice Slime — a slow, gooey nuisance — is
// easier than the wisp. Descending (floors 2–3) spikes to the tougher
// SLUICE_ENEMY_TEMPLATES above. (Distinct enemy ids: this Marsh Wisp is its own
// template record, separate from the overworld/early ones.)
const SLUICE_TOP_ENEMY_TEMPLATES = [
  { id: 'enemy_marsh_wisp_sluice_top', name: 'Marsh Wisp',   hp: 18, maxHp: 18, atk: 10, def: 0, spd: 6, xp: 8, goldMin: 0, goldMax: 2 },
  // Sluice Slime remains the gentle exception: ATK 5 normally deals 1 damage
  // against issued Leather Armor, through the unchanged mitigation formula.
  { id: 'enemy_sluice_slime',          name: 'Sluice Slime', hp: 12, maxHp: 12, atk: 5, def: 1, spd: 3, xp: 8, goldMin: 0, goldMax: 3 },
];
window.SLUICE_TOP_ENEMY_TEMPLATES = SLUICE_TOP_ENEMY_TEMPLATES;

// North Basin surface encounters. MQ4 sends the player into an exposed,
// hostile reservoir system; its ordinary wildlife now hits at that progression
// tier rather than serving as an easy on-ramp. Rewards stay unchanged so this
// difficulty correction does not also inflate the regional economy.
const NORTH_BASIN_ENEMY_TEMPLATES = [
  // Silt Crab — small crustacean stranded by the retreating waterline; slow,
  // heavily shelled, and prone to bracing.
  { id: 'enemy_silt_crab',       name: 'Silt Crab',       hp: 78, maxHp: 78, atk: 24, def: 10, spd:  6, xp: 18, goldMin: 4, goldMax:  9, defendChance: 0.20 },
  // Mudflat Strider — long-legged wader that used to work the shallows;
  // exposed ground suits it fine. Fast and dangerous, but less armoured.
  { id: 'enemy_mudflat_strider', name: 'Mudflat Strider', hp: 56, maxHp: 56, atk: 27, def:  6, spd: 17, xp: 16, goldMin: 3, goldMax:  7 },
  // Basin Gull — scavenger gull come inland off the Thornmere, working the
  // stranded-fish die-offs on the exposed bed. Bold enough to go for the
  // eyes; quick, hits harder than it looks, folds fast when hit back.
  // stealAndFlee: on a landed hit it snatches gold, then the player gets exactly ONE
  // turn to strike it down (killing it recovers the gold) before it escapes — see
  // applyEnemyHitEffects()/applyKillRewards() and the flee resolver in advanceCombatMessage().
  { id: 'enemy_basin_gull',      name: 'Basin Gull',      hp: 28, maxHp: 28, atk: 26, def:  5, spd: 18, xp: 20, goldMin: 5, goldMax: 10, stealAndFlee: true },
  ...MIRE_TOAD_ENEMY_TEMPLATES,
];
window.NORTH_BASIN_ENEMY_TEMPLATES = NORTH_BASIN_ENEMY_TEMPLATES;

// ─── The Sunken Gallery (under the Upper Reach) ──────────────────────────────
// The drought-exposed structure below NORTH_BASIN_NW_MAP. Its ordinary fights
// are deliberately punishing: reaching the deeper rooms should feel like a
// sustained march through hostile ground rather than another easy item run. Selected
// via MAP_METADATA.encounterPool (currentEncounterPool()'s fall-through),
// zero combat.js changes -- the gallery deliberately does NOT use
// inDungeon/dungeonFloor (see state.js's inSunkenGallery comment).
const SUNKEN_GALLERY_ENEMY_TEMPLATES = [
  // Pale Drowned — exclusive to the Gallery; quick and especially punishing
  { id: 'enemy_pale_drowned_gallery', name: 'Pale Drowned', hp: 58, maxHp: 58, atk: 30, def: 4, spd: 13, xp: 35, goldMin:  6, goldMax: 14 },
  // Silt Hag — the silt here is deep, and it was never empty
  { id: 'enemy_silt_hag_gallery',     name: 'Silt Hag',     hp: 85, maxHp: 85, atk: 27, def: 9, spd:  6, xp: 50, goldMin: 10, goldMax: 20 },
];
window.SUNKEN_GALLERY_ENEMY_TEMPLATES = SUNKEN_GALLERY_ENEMY_TEMPLATES;

// ─── The Upper Reach surface (NORTH_BASIN_NW_MAP) ────────────────────────────
// The drained NW arm was silent for a long while; now the exposed bed has its
// own dangers. Its shared basin creatures use distinct ids but the same tougher
// surface stats; the long-stranded things are tougher again. Mire Toads also
// range onto this oldest-exposed ground. Ordinary BASIN_MUD and EXPOSED_STONE
// are encounter-eligible here; WATER and safe travel terrain remain quiet.
const UPPER_REACH_ENEMY_TEMPLATES = [
  // Reservoir creatures stranded up here too.
  { id: 'enemy_silt_crab_upper',  name: 'Silt Crab',    hp: 78, maxHp: 78, atk: 24, def: 10, spd:  6, xp: 18, goldMin:  4, goldMax:  9, defendChance: 0.20 },
  { id: 'enemy_basin_gull_upper', name: 'Basin Gull',   hp: 28, maxHp: 28, atk: 26, def:  5, spd: 18, xp: 20, goldMin:  5, goldMax: 10, stealAndFlee: true },
  // New and tough: the arm the water left first, and what it left there.
  // Dust-Drowned — a reservoir drowning the drought gave up first, dried to
  // grave-leather and still walking the bed; its touch carries the cold.
  { id: 'enemy_dust_drowned', name: 'Dust-Drowned', hp: 92, maxHp: 92, atk: 29, def:  9, spd: 12, xp: 46, goldMin:  9, goldMax: 19, curseChance: 0.20 },
  // Marrow Hulk — the largest thing the retreating water stranded, mineral-
  // and-bone-crusted from the long exposure; terribly slow, but it braces, and
  // it crushes.
  { id: 'enemy_marrow_hulk',  name: 'Marrow Hulk',  hp: 138, maxHp: 138, atk: 32, def: 14, spd:  5, xp: 56, goldMin: 14, goldMax: 26, defendChance: 0.25 },
  ...MIRE_TOAD_ENEMY_TEMPLATES,
];
window.UPPER_REACH_ENEMY_TEMPLATES = UPPER_REACH_ENEMY_TEMPLATES;

// ─── Swamp Donkey — the North Basin's rare spike ─────────────────────────────
// An uncommon, very hard-hitting bog beast that can turn up on ANY of the five
// outdoor North Basin squares (see startCombat, combat.js) at roughly one fight
// in sixteen — not part of any square's normal pool. Moderate HP (it dies in a
// few solid hits), but a punishing attack: the encounter hurts almost entirely
// because of what it kicks for. No status gimmick — just the boot.
const SWAMP_DONKEY_TEMPLATE = { id: 'enemy_swamp_donkey', name: 'Swamp Donkey', hp: 46, maxHp: 46, atk: 28, def: 5, spd: 9, xp: 60, goldMin: 16, goldMax: 32 };
window.SWAMP_DONKEY_TEMPLATE = SWAMP_DONKEY_TEMPLATE;

const ENCOUNTER_CHANCE   = 1 / 6;
const ENCOUNTER_COOLDOWN = 120;
// The East Sluice is the player's first dungeon; we want encounters to be a
// near-certainty there. Same every-16th-step cadence as ENCOUNTER_CHANCE, but
// at a higher rate on every sluice floor (the sealed room stays at its own rare
// SLUICE_SECRET_ENCOUNTER_CHANCE below).
const SLUICE_ENCOUNTER_CHANCE = 1 / 3;
window.SLUICE_ENCOUNTER_CHANCE = SLUICE_ENCOUNTER_CHANCE;

// The abandoned lighthouse: five deliberately small floors, infested. A high
// per-step rate (well above the overworld's 1/6, above even the sluice's 1/3) so
// the player reliably meets something on each floor despite the tiny walkable
// footprints. Same every-16th-step cadence as ENCOUNTER_CHANCE.
const LIGHTHOUSE_ENCOUNTER_CHANCE = 1 / 2;
window.LIGHTHOUSE_ENCOUNTER_CHANCE = LIGHTHOUSE_ENCOUNTER_CHANCE;

// ─── East Sluice Deep Works — sealed room (behind the L3 false walls) ─────────
// The room's encounter roll replaces ENCOUNTER_CHANCE, not the roll cadence:
// same every-16th-step check as everywhere else, but at 1/64 -- rare enough
// that most visits are silent, which is the point. The pool has exactly one
// entry and it is not scaled to the sluice: the Tallyman outclasses every
// boss in the game. Running away is the correct response.
const SLUICE_SECRET_ENCOUNTER_CHANCE = 1 / 64;
const SLUICE_SECRET_ENEMY_TEMPLATES = [
  // The thing that keeps the count. Do not fight it on purpose.
  { id: 'enemy_tallyman', name: 'Tallyman', hp: 330, maxHp: 330, atk: 55, def: 11, spd: 22, xp: 550, goldMin: 0, goldMax: 0 },
];

// ── World pick-up items ───────────────────────────────────────────────────────
// Bronze Knife and Leather Armor form the starting kit issued by the Empire office.
const WORLD_ITEMS = [
  { id: 'pickup_world_potion', name: 'Potion', type: 'potion', heals: 20, price: 30,
    x: 6.5 * TILE, y: 11.5 * TILE, picked: false, examine: true,
    examinePages: [
      ['Someone must have dropped a potion in the grass!'],
      ['Got Potion.'],
    ] },
];

const DUNGEON_ITEMS = [
  { id: 'pickup_dungeon1_a', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  2.5 * TILE, y: 6.5 * TILE, picked: false },
  { id: 'pickup_dungeon1_b', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 13.5 * TILE, y: 6.5 * TILE, picked: false },
  { id: 'pickup_dungeon1_c', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  6.5 * TILE, y: 1.5 * TILE, picked: false },
];

const DUNGEON2_ITEMS = [
  { id: 'pickup_dungeon2_a', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  4.5 * TILE, y: 6.5 * TILE, picked: false },
  { id: 'pickup_dungeon2_b', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 11.5 * TILE, y: 7.5 * TILE, picked: false },
];

// ── Floor 3 sub-room items ──────────────────────────────────────────────────
// TC — entry hub (two potions in the wide mid-chamber)
const DUNGEON3_TC_ITEMS = [
  { id: 'pickup_dungeon3_tc_a', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  2.5 * TILE, y: 6.5 * TILE, picked: false },
  { id: 'pickup_dungeon3_tc_b', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 13.5 * TILE, y: 7.5 * TILE, picked: false },
];
const DUNGEON3_ITEMS = DUNGEON3_TC_ITEMS; // backward-compat alias for save/load

// TL — scripture room: one potion + ancient writing inscription
const DUNGEON3_TL_ITEMS = [
  { id: 'pickup_dungeon3_tl_potion', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 3.5 * TILE, y: 8.5 * TILE, picked: false },
  { id: 'pickup_dungeon3_tl_ancient_writing', name: 'Ancient Writing', type: 'inscription', x: 8.5 * TILE, y: 5.5 * TILE, picked: false,
    lore: [['The walls here predate the Empire by centuries.', 'The builders are unknown.', 'Their script was never decoded.', 'At the base, a crude sketch: a sun with too many rays.'], ['I. Turn <i>east</i> when the halls divide.']] },
];

// TR — old supply cache: two potions
const DUNGEON3_TR_ITEMS = [
  { id: 'pickup_dungeon3_tr_a', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 12.5 * TILE, y: 4.5 * TILE, picked: false },
  { id: 'pickup_dungeon3_tr_b', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 12.5 * TILE, y: 8.5 * TILE, picked: false },
];

// ML — left gallery: one potion + garrison log inscription
const DUNGEON3_ML_ITEMS = [
  { id: 'pickup_dungeon3_ml_potion', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 6.5 * TILE, y: 6.5 * TILE, picked: false },
  { id: 'pickup_dungeon3_ml_garrison_log', name: 'Garrison Log', type: 'inscription', x: 7.5 * TILE, y: 7.5 * TILE, picked: false,
    lore: [['YEAR 847 \u2014 CALWICK GARRISON LOG', 'Third company dispatched to clear South Ruins.', 'Lost contact at the third level.', 'Commander Vesthall ordered the passage sealed.', 'No further expeditions authorised.', 'By order of the Regional Prefect.'], ['II. The roots drink <i>deeper</i> than the well.']] },
];

// MC — central crossing: one elixir at the hub centre
const DUNGEON3_MC_ITEMS = [
  { id: 'pickup_dungeon3_mc_elixir', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 7.5 * TILE, y: 7.5 * TILE, picked: false },
];

// MR — rubble room: one potion + one elixir among the debris
const DUNGEON3_MR_ITEMS = [
  { id: 'pickup_dungeon3_mr_potion', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 12.5 * TILE, y: 6.5 * TILE, picked: false },
  { id: 'pickup_dungeon3_mr_elixir', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 12.5 * TILE, y: 9.5 * TILE, picked: false },
];

// BL — ritual chamber: one potion + foreboding warning inscription
const DUNGEON3_BL_ITEMS = [
  { id: 'pickup_dungeon3_bl_potion', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 3.5 * TILE, y: 11.5 * TILE, picked: false },
  { id: 'pickup_dungeon3_bl_scratched_warning', name: 'Scratched Warning', type: 'inscription', x: 7.5 * TILE, y: 7.5 * TILE, picked: false,
    lore: [['Do not go deeper.', 'It does not move, but it waits.', 'We sealed the lower hall.', 'We were not enough.'], ['III. At half its length the day bends <i>west</i>.']] },
];

// BC — lower approach hall: one potion
const DUNGEON3_BC_ITEMS = [
  { id: 'pickup_dungeon3_bc_potion', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 7.5 * TILE, y: 7.5 * TILE, picked: false },
];

// BR — descent chamber: one elixir (reward before going deeper)
const DUNGEON3_BR_ITEMS = [
  { id: 'pickup_dungeon3_br_elixir', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 10.5 * TILE, y: 5.5 * TILE, picked: false },
];

const DUNGEON4_ITEMS = [
  { id: 'pickup_dungeon4_a', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  2.5 * TILE, y: 7.5 * TILE, picked: false },
  { id: 'pickup_dungeon4_b', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 13.5 * TILE, y: 6.5 * TILE, picked: false },
];

const DUNGEON5_ITEMS = [
  { id: 'pickup_dungeon5_a', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  2.5 * TILE, y: 7.5 * TILE, picked: false },
  { id: 'pickup_dungeon5_b', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 13.5 * TILE, y: 6.5 * TILE, picked: false },
];

const DUNGEON6_ITEMS = [
  { id: 'pickup_dungeon6_a', name: 'Elixir', type: 'potion', heals: 50, price: 80, x:  2.5 * TILE, y: 6.5 * TILE, picked: false },
  { id: 'pickup_dungeon6_b', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 13.5 * TILE, y: 7.5 * TILE, picked: false },
];

const DUNGEON7_ITEMS = [
  { id: 'pickup_dungeon7_a', name: 'Elixir', type: 'potion', heals: 50, price: 80, x:  2.5 * TILE, y: 7.5 * TILE, picked: false },
  { id: 'pickup_dungeon7_b', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 13.5 * TILE, y: 6.5 * TILE, picked: false },
  // ── hidden antechamber (secret passage via false wall at row 4, col 2) ──
  { id: 'pickup_dungeon7_burial_record', name: 'Burial Record', type: 'inscription', x: 1.5 * TILE, y: 2.5 * TILE, picked: false,
    lore: [['Interment Record \u2014 Civic Division.',
            'Ward, K. Clerk (Third Grade).',
            'Year 831. Cause: unspecified.',
            'Effects claimed. No next of kin recorded.',
            'File closed.'], ['IV. Let the <i>wall</i> keep what the grave cannot.']] },
  { id: 'pickup_dungeon7_c', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 2.5 * TILE, y: 3.5 * TILE, picked: false },
];

const DUNGEON8_ITEMS = [
  { id: 'pickup_dungeon8_a', name: 'Elixir', type: 'potion', heals: 50, price: 80, x:  2.5 * TILE, y: 6.5 * TILE, picked: false },
  { id: 'pickup_dungeon8_b', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 13.5 * TILE, y: 7.5 * TILE, picked: false },
  // The best shield in the game, at the very bottom of the ruins: set upright in
  // the dead-end south chamber (col 7 row 13). An examine sparkle (not an auto-
  // pickup) so it gets its own flavour on the way into your pack.
  { id: 'pickup_dungeon8_resonant_targe', name: 'Resonant Targe', type: 'shield', bonus: 8, price: 360,
    x: 7.5 * TILE, y: 13.5 * TILE, picked: false, examine: true,
    examinePages: [
      ['Set upright against the far wall, bone-dry in all this wet: a round shield of dark metal, its face worked with a spiral that seems to turn a little whenever you look away from it.'],
      ['It is warm under your hand. Faintly, through the palm, it hums — the same low note the deep water almost makes down here and never quite finishes.',
       'Whoever set it down did it facing the dark, squared up, as if it were still standing watch.'],
      ['Got Resonant Targe. The hum settles into your arm and stays there, like it has decided to keep you.'],
    ] },
];

const DUNGEON8_WEST_ITEMS = [
  { id: 'pickup_dungeon8_west_elixir', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 7.5 * TILE, y: 6.5 * TILE, picked: false },
];

const DUNGEON8_EAST_ITEMS = [
  { id: 'pickup_dungeon8_east_elixir', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 7.5 * TILE, y: 6.5 * TILE, picked: false },
];

// ─── Sluice items ─────────────────────────────────────────────────────────────
// Floor items inside the East Sluice. Same structure as DUNGEON_ITEMS.
const SLUICE_ITEMS = [
  { id: 'pickup_sluice1_potion', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 2.5 * TILE, y: 9.5 * TILE, picked: false },
];

// The Calwick schoolroom has no floor pickup. The early-game Elixir is now a
// one-time gift from Tev (see calwick-npcs.js), gated by the window-native
// `tev_elixir_given` flag and lampshaded in his dialogue. (The generic floor
// sparkle still exists as a mechanism — see HOUSE_DATA.*.sparkle — it just
// isn't used here anymore.)
const SCHOOL_ITEMS = [];

// ─── Sluice chest ─────────────────────────────────────────────────────────────
// Placed in the lower-right east nook (col 14, row 9). Opened by pressing
// Space when adjacent — not auto-picked like floor items.
const SLUICE_CHEST = {
  id:     'chest_sluice1',
  x:      14.5 * TILE,
  y:       9.5 * TILE,
  opened: false,
  item:   { name: 'Elixir', type: 'potion', heals: 50, price: 80 },
};

// ─── Sluice level 2 items ─────────────────────────────────────────────────────
const SLUICE_LEVEL2_ITEMS = [
  { id: 'pickup_sluice2_a', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  2.5 * TILE, y:  1.5 * TILE, picked: false },  // NW dead-end
  { id: 'pickup_sluice2_b', name: 'Potion', type: 'potion', heals: 20, price: 30, x: 11.5 * TILE, y: 13.5 * TILE, picked: false },  // feature chamber
  { id: 'pickup_sluice2_c', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  4.5 * TILE, y:  3.5 * TILE, picked: false },  // cross-corridor (r3 c4)
  { id: 'pickup_sluice2_d', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  4.5 * TILE, y: 12.5 * TILE, picked: false },  // south pocket (r12 c4)
];

// ─── Sluice level 2 chest ─────────────────────────────────────────────────────
// East dead-end spur (col 14, row 8). Opened by pressing Space when adjacent.
const SLUICE_LEVEL2_CHEST = {
  id:     'chest_sluice2',
  x:      14.5 * TILE,
  y:       8.5 * TILE,
  opened: false,
  item:   { name: 'Elixir', type: 'potion', heals: 50, price: 80 },
};

// ─── Sluice secret chest ──────────────────────────────────────────────────────
// Hidden behind the FALSE_WALL at r9 c11. Located at r10 c13 in the secret area.
const SLUICE_SECRET_CHEST = {
  id:     'chest_sluice_secret',
  x:      13.5 * TILE,
  y:      10.5 * TILE,
  opened: false,
  gold:   55,
};

// One-time compartment in a partly buried balance mechanism on the reservoir's
// eastern reed shore. The regional interaction owns the puzzle; only `opened`
// persists through the ordinary stable-ID chest registry. No map cells change.
const RESERVOIR_BALANCE_CACHE = {
  id: 'chest_reservoir_balance', mapId: 'NORTH_BASIN_C_MAP',
  x: 13.5 * TILE, y: 6.5 * TILE, opened: false,
  item: { name: 'Warden Blade', type: 'weapon', bonus: 10, price: 440 },
};

// ─── Sluice level 3 items ─────────────────────────────────────────────────────
const SLUICE_LEVEL3_ITEMS = [
  { id: 'pickup_sluice3_potion', name: 'Potion', type: 'potion', heals: 20, price: 30, x:  4.5 * TILE, y:  7.5 * TILE, picked: false },  // west pocket (r7 c4)
  { id: 'pickup_sluice3_elixir', name: 'Elixir', type: 'potion', heals: 50, price: 80, x: 10.5 * TILE, y:  7.5 * TILE, picked: false },  // east pocket (r7 c10)
];

// The Sealed Room (SLUICE_SECRET_MAP) holds no pickups — nothing in it is
// meant to leave. Empty array kept so MAP_METADATA's items field stays real.
const SLUICE_SECRET_ITEMS = [];

// ─── Sluice level 3 chest ─────────────────────────────────────────────────────
// South chamber centre (r10 c7). Opened by pressing Space when adjacent.
const SLUICE_LEVEL3_CHEST = {
  id:     'chest_sluice3',
  x:       7.5 * TILE,
  y:      10.5 * TILE,
  opened: false,
  item:   { name: 'Void Shard', type: 'throwable', damage: 60, minDamage: 50, targetsAll: true, battleOnly: true, price: 360 },
};

// ─── Dungeon chest ────────────────────────────────────────────────────────────
// Placed in the far corner of the upper room (col 10, row 1). Opened by pressing
// Space when adjacent — not auto-picked like floor items.
const DUNGEON_CHEST = {
  id:     'chest_dungeon_main',
  x:      10.5 * TILE,
  y:       1.5 * TILE,
  opened: false,
  item:   { name: 'Steel Sword', type: 'weapon', bonus: 7, price: 300 },
};

// ─── Player-house secret pocket chest (Day 2 only) ───────────────────────────
// Hidden behind the INTERIOR_FALSE_WALL at row 3, col 3 (southwest of the hearth).
// The pocket (cols 2-3, rows 3-4) looks identical to the surrounding wall.
// Only active from Day 2 onward; opened once by pressing Space when adjacent.
// NOTE: Cat Armor is DISABLED for now — this chest yields a Bomb instead. The
// 'Cat Armor' ITEM_REGISTRY entry (items.js) is left intact so it can be
// re-enabled simply by restoring the `item` below. The chest id and const name
// stay 'chest_cat_armor' / CAT_ARMOR_CHEST for save-state stability.
const CAT_ARMOR_CHEST = {
  id:     'chest_cat_armor',
  x:      2.5 * TILE,
  y:      4.5 * TILE,
  opened: false,
  sprite: 'invisible',
  item:   { name: 'Bomb', type: 'throwable', damage: 80, fuse: 3, ignoresDef: true, price: 0 },
};

// ─── Hidden meadow chest (MEADOW_MAP col 12 row 2) ────────────────────────────
// Holds a curse-cure consumable (Amethyst Dust; the floor-1 alcove chest holds
// another). Deliberately NOT subject to the cursed-fumble chest gag the dungeon
// chests have — a cursed player is exactly who needs this chest, and this one is
// the reliably reachable source. Opened flag persists via save.js (meadowChestOpened).
const MEADOW_CHEST = {
  id:     'chest_meadow',
  x:      12.5 * TILE,
  y:       2.5 * TILE,
  opened: false,
  item:   { name: 'Amethyst Dust', type: 'potion', heals: 0, curesCursed: true, price: 60 },
};

// ─── Dungeon floor-1 hidden alcove chest ──────────────────────────────────────
// Actually inside the alcove now (col 0, row 7), reached through the false
// wall at row 7 col 1 (DUNGEON_FALSE_WALL, see DUNGEON_MAP) -- previously
// this was sitting out on the open floor at col 2 row 6, on top of a
// DUNGEON_ITEMS potion at that exact spot, which meant the secret passage
// had nothing behind it and the chest+potion overlapped. Opened by pressing
// Space when adjacent, same as any other chest.
const DUNGEON_ALCOVE_CHEST = {
  id:     'chest_dungeon_alcove',
  x:       0.5 * TILE,
  y:       7.5 * TILE,
  opened: false,
  item:   { name: 'Amethyst Dust', type: 'potion', heals: 0, curesCursed: true, price: 60 },
};

// ─── Sluice level-3 deep chest ────────────────────────────────────────────────
// Hidden behind the FALSE_WALL at row 11, col 10. Located in the secret annex
// (cols 10-11, rows 9-11). Opened by pressing Space when adjacent.
const SLUICE_DEEP_CHEST = {
  id:     'chest_sluice_deep',
  x:      11.5 * TILE,
  y:      10.5 * TILE,
  opened: false,
  item:   { name: 'Fen Mask', type: 'accessory', bonus: 5, price: 800 },
};

// ─── South Ruins West Deeper Chamber — gold chest ─────────────────────────────
// At the bottom of the West Deeper Chamber (DUNGEON8_WEST_LOWER2_MAP, floor 13),
// col 8 row 13. Grants GOLD, not an item — the floor-13 interaction reads .gold.
const DUNGEON8_WEST_DEEP_CHEST = {
  id:     'chest_dungeon8_west_deep',
  x:       8.5 * TILE,
  y:      13.5 * TILE,
  opened: false,
  gold:   1000,
};

// ─── South Ruins East Hidden Vault — EvadeAll chest ───────────────────────────
// In the concealed vault (DUNGEON8_EAST_SECRET_MAP, floor 15), col 8 row 7,
// reached only by walking through the disguised wall at the East Deeper Chamber
// (r8 c1). Holds the deliberately broken EvadeAll accessory (items.js).
const DUNGEON8_EAST_SECRET_CHEST = {
  id:     'chest_dungeon8_east_secret',
  x:       8.5 * TILE,
  y:       7.5 * TILE,
  opened: false,
  item:   { name: 'EvadeAll', type: 'accessory', bonus: 0, price: 0 },
};

// Second vault chest, two tiles west of the EvadeAll chest (col 6 row 7). Holds a
// single delayed-fuse Bomb — a test item, deliberately not sold anywhere.
const DUNGEON8_EAST_SECRET_BOMB_CHEST = {
  id:     'chest_dungeon8_east_bomb',
  x:       6.5 * TILE,
  y:       7.5 * TILE,
  opened: false,
  item:   { name: 'Bomb', type: 'throwable', damage: 80, fuse: 3, ignoresDef: true, price: 0 },
};

// ─── Sunken Gallery chest (grid room R2C4 — the sealed east pocket) ───────────
// Holds the Potion formerly found in the maintenance cupboard. Like
// MEADOW_CHEST it deliberately does NOT trigger the cursed-fumble drop gag the
// dungeon/sluice chests have. Opened state persists through the v3 chest registry
// (openedChestIds), like every OPENABLE_CHESTS chest.
const SUNKEN_GALLERY_CHEST = {
  id:     'chest_sunken_gallery',
  x:      12.5 * TILE,
  y:       7.5 * TILE,
  opened: false,
  item:   { name: 'Potion', type: 'potion', heals: 20, price: 10 },
};

// ─── Takomo (secret chamber boss — Drenwick Waterfront hidden path) ──────────
// Accessed through TAKOMO_GATE on the waterfront quay. Fire-elemental fighter,
// heavy atk, slow spd. Drops significant gold; no loot drop (glory only).
const TAKOMO = {
  x:       8.5 * TILE,   // col 8, row 7 — centre-right of chamber
  y:       7.5 * TILE,
  defeated: false,
};

const TAKOMO_TEMPLATE = {
  id: 'enemy_takomo',
  name: 'Takomo',
  hp: 280, maxHp: 280,
  atk: 52, def: 12, spd: 4,
  xp: 420, goldMin: 140, goldMax: 260,
};
// Template-only classification. Non-enumerable so legacy singleton runtime
// spreads/projections stay exact; formation entry reads registry metadata.
Object.defineProperty(TAKOMO_TEMPLATE, 'isBoss', {value:true});

// ─── Mulholland (dungeon floor 4 boss — guards stair to floor 5) ──────────────
const MULHOLLAND = {
  x:        7.5 * TILE,   // col 7, row 11 — south corridor, blocking stairs down
  y:       11.5 * TILE,
  defeated: false,
};

const MULHOLLAND_TEMPLATE = {
  id: 'enemy_mulholland',
  name: 'Mulholland', hp: 140, maxHp: 140, atk: 28, def: 8, spd: 4,
  xp: 180, goldMin: 30, goldMax: 60,
};
Object.defineProperty(MULHOLLAND_TEMPLATE, 'isBoss', {value:true});

const DEN_WRAITH_TEMPLATE = { id: 'enemy_den_wraith', name: 'Den Wraith', hp: 210, maxHp: 210, atk: 19, def: 2, spd: 13, xp: 70, goldMin: 0, goldMax: 0, curseChance: 0.30 };
window.DEN_WRAITH_TEMPLATE = DEN_WRAITH_TEMPLATE;

// ─── Lensweb Spider (Abandoned Lighthouse lantern room — scripted lens event) ──
// A large spider nesting in the old webbing around the broken lens. Reached by
// choosing to reach through the web for the route objective; the player starts
// the fight Poisoned from its bite (applied at combat start, see combat.js).
// Tuned as a post-MQ3 threat that the player is meant to read and escape from,
// not overpower by repeating Attack. Observe reveals the territorial retreat
// route; a player who ignores it faces boss-grade HP, attack, defense, and speed.
// `runLock: 'observe_gated'` is a narrow, validated Run/Observe capability
// (combat.js): Run is a guaranteed 0% until Observe reveals the safe retreat,
// then a guaranteed 100% for the rest of that battle — no Math.random either way.
// The route quest item is NEVER enemy loot: victory/escape grant it through the
// event finalizer. Modest normal XP/gold; the 12% universal potion drop is the
// only ordinary loot.
const LENSWEB_SPIDER_TEMPLATE = {
  id: 'enemy_lensweb_spider',
  name: 'Lensweb Spider', hp: 180, maxHp: 180, atk: 34, def: 11, spd: 15,
  xp: 60, goldMin: 14, goldMax: 26,
  runLock: 'observe_gated',
};
Object.defineProperty(LENSWEB_SPIDER_TEMPLATE, 'isBoss', {value:true});
window.LENSWEB_SPIDER_TEMPLATE = LENSWEB_SPIDER_TEMPLATE;

// ─── Sailor Brawler (Kolm — Drenwick Inn, Dayoff only) ───────────────────────
// Heavy-hitting brawler; high ATK, moderate HP; no gold drop (prize is the stake).
const SAILOR_BRAWLER_TEMPLATE = { id: 'enemy_kolm', name: 'Kolm', hp: 55, maxHp: 55, atk: 26, def: 4, spd: 7, xp: 45, goldMin: 0, goldMax: 0 };
window.SAILOR_BRAWLER_TEMPLATE = SAILOR_BRAWLER_TEMPLATE;

// ─── Mimic Potion (Sunken Gallery far-corner room — scripted trap) ───────────
// A trap that looks exactly like a dropped red potion (see render-battle.js — a
// larger version of the world potion sprite, same gentle bob). Sprung by examining
// the sparkle in the distant R0C4 room. A GLASS CANNON tuned to the Sunken Gallery
// (roughly a level 4–5 player with mid-game gear): no armour and low HP, so the
// player kills it in ~2 hits, but a devastating attack that can drop that player in
// ~2 of ITS hits — a nasty surprise rewarding a healthy/careful approach. Moderate
// speed so turn order (and the risk) genuinely swings. `guaranteedDrop: 'Potion'`
// makes it drop a real Potion 100% of the time on death (applyKillRewards, combat.js).
const MIMIC_POTION_TEMPLATE = {
  id: 'enemy_mimic_potion',
  name: 'Mimic Potion', hp: 40, maxHp: 40, atk: 60, def: 0, spd: 12,
  xp: 30, goldMin: 5, goldMax: 12,
  guaranteedDrop: 'Potion',
};
window.MIMIC_POTION_TEMPLATE = MIMIC_POTION_TEMPLATE;

// ─── Den Wraith (west_i house — manifests on Dayoff when quest active) ──────────
const DEN_WRAITH = { x: 7.5 * TILE, y: 6.5 * TILE, defeated: false };
window.DEN_WRAITH = DEN_WRAITH;

const MULHOLLAND_DIALOGUE = [
  ['Something is wrong with this creature\u2019s proportions.',
   'Everything about it is slightly off \u2014 angles, weight, the number of joints.',
   'It does not move like something that is meant to exist.'],
  ['It turns toward you.',
   'What passes for its face registers something.',
   'Not hunger. Not recognition.',
   'Just the fact of you, standing where you are standing.'],
];

// ─── Boss (Wrongteeth — dungeon floor 5) ─────────────────────────────────────
const BOSS = {
  x:          7.5 * TILE,   // col 7, row 11 — south end of dungeon 5
  y:          11.5 * TILE,
  defeated:   false,
  knockedDown: false,        // true once combat ends; cleared when player kills or hugs
};

const BOSS_TEMPLATE = {
  id: 'enemy_wrongteeth',
  name: 'Wrongteeth', hp: 300, maxHp: 300, atk: 38, def: 6, spd: 6,
  xp: 250, goldMin: 50, goldMax: 80,
};
Object.defineProperty(BOSS_TEMPLATE, 'isBoss', {value:true});

const BOSS_DIALOGUE = [
  ['\u201cYou should not be here.', 'Neither should I.\u201d'],
  ['\u201cBut the others are coming,', 'and they are hungrier than I am.\u201d'],
];

// ─── Mirethyst's Vault — enemies ──────────────────────────────────────────────
// Ancient pre-Empire rareborn chamber sunk into the northern fen. Harder than
// the sluice; softer than the dungeon's second floor. Bog-cursed.
const MIRE_VAULT_ENEMY_TEMPLATES = [
  // Silt Hag — bog-curse made flesh; ponderous and devastating, hard to kill
  { id: 'enemy_silt_hag_vault',     name: 'Silt Hag',     hp: 45, maxHp: 45, atk: 18, def: 5, spd:  3, xp: 50, goldMin: 10, goldMax: 20 },
];

// ─── Mirethyst's Vault — floor items ─────────────────────────────────────────
// Scattered among the submerged chambers.
const MIRE_VAULT_ITEMS = [
  // Potion in the left alcove of the mid-hall (col 1, row 6)
  { id: 'pickup_mire_vault_potion', name: 'Potion',     type: 'potion', heals: 20,                price: 30, x:  1.5 * TILE, y:  6.5 * TILE, picked: false },
  // Ember Root in the right alcove of the lower mid-hall (col 13, row 8)
  // Heals but leaves legs heavy — an old rareborn stimulant with a bog side-effect
  { id: 'pickup_mire_vault_ember_root', name: 'Ember Root', type: 'potion', heals: 15, causesMuddied: true, price: 20, x: 13.5 * TILE, y:  8.5 * TILE, picked: false },
];

// ─── Mirethyst's Vault — (no chest) ───────────────────────────────────────────
// The Mirestone Blade chest was removed. The mid-hall centre (col 7, row 6) is
// held for a future secret crypt entrance. Mirethyst gives the Fen Cowl through
// her own dialogue now (npcs.js), as thanks for the player keeping her company.

// ─── MAP_CATALOG ──────────────────────────────────────────────────────────────
// The ONE authoritative catalog of every physical map: its canonical stable ID,
// map-array reference, canonical display name, and per-map metadata. Adding a new
// map means: define its map array (+ _ITEMS array, even if empty) in maps.js,
// then add ONE entry here -- not touching locationName(), currentItemList(), the
// combat.js pool ladder, and a separate registry the way maps before this
// required.
//
// KEYS ARE THE CANONICAL PHYSICAL MAP IDS -- exactly the strings save/transition
// code uses (e.g. 'MAP', 'HOUSE_INTERIOR_MAP', 'DRENWICK_CIVIC_MAP'). Each
// entry's `id` MUST equal its property key (enforced by validateGameData()).
// These are NOT the logical content-location keys currentContentLocationKey()
// (movement.js) returns -- those ('west', 'house:<id>', 'drenwick_civic', …) are
// a deliberately separate namespace for which shared physical grids stand in for
// different houses/apartments. Do not conflate the two.
//
// The old MAP_REGISTRY / MAP_METADATA split -- two independently-authored tables
// that had to be cross-validated, with MAP_REGISTRY carrying stale `.label`s and
// a competing lowercase `.id` for some Drenwick entries -- is gone. Both are now
// DERIVED from this catalog right after it is built (see below): MAP_METADATA is
// an alias of the catalog, and MAP_REGISTRY is generated as
// { id, label: displayName, map }. Canonical lookups use mapIdForRef() /
// mapEntryForId() / mapRefForId(); mapRegistryId() remains a deprecated alias.
//
// `displayName` is the CANONICAL name locationName() shows the player.
// `encounterPool`/`allowRandomEncounters` are populated for EVERY map, for
// documentation and validation, even though combat.js's actual pool selection
// still branches on inDungeon/dungeonFloor/inSluice/inMireVault state for
// dungeon floors, sluice floors, and the vault -- see combat.js's comment at the
// top of startCombat(). Only the plain-activeMap tail of that ladder
// (farMap/thornmereMap/northBasinMap/the MAP-vs-default split) reads metadata directly.
// ─── Regional chunk authoring: distributed definitions → resolved catalog ─────
// Placed regional outdoor chunks are AUTHORED as declarative definition fragments
// in their geographic content/maps/*.js files (CALWICK_/THORNMERE_/DRENWICK_/
// NORTHERN_ROAD_/NORTH_BASIN_/EASTERN_FENS_REGIONAL_CHUNK_DEFINITIONS) — the sole human-edited
// authority. Each definition OWNS: the stable physical mapId, regionId, integer
// chunkX/chunkY, the 15×16 tile grid, display/catalog metadata, the logical
// contentKey, the presentation mode, a stable encounterProfileId, and a stable
// itemSetId. data.js (here) merges those fragments and RESOLVES the profile/item
// ids into the runtime REGIONAL_CHUNK_CATALOG, from which the regional slice of
// MAP_CATALOG, REGIONAL_LAYOUT, and OUTDOOR_CONTENT_KEYS are all derived. The
// catalog is the resolved/generated runtime view, NOT a second authority — no
// placement / content key / presentation / encounter / identity value is authored
// twice. This keeps terrain grids out of data.js: they live in the geographic map
// files, so data.js does not grow with every future chunk.
//
// Why the indirection: the encounter pools are defined below in data.js (after the
// map files load), so an early-loaded fragment cannot name a pool array directly —
// it names a stable encounterProfileId that resolves here. itemSetId likewise keeps
// item content authored once (in the map files / WORLD_ITEMS) without duplicating
// it into the definition. Both resolve to the SAME array references consumers used
// before, so encounter/item reference identity is preserved.

// Exclusive to Rocky Beach standing tiles. Flat entries retain the normal
// single-enemy selection contract, including existing rare-encounter overrides.
const ROCKY_BEACH_ENEMY_TEMPLATES = [
  { id:'enemy_shingleback_crab', name:'Shingleback Crab', hp:150, maxHp:150,
    atk:34, def:16, spd:8, xp:90, goldMin:18, goldMax:28, defendChance:0.30 },
  { id:'enemy_storm_gull', name:'Storm Gull', hp:105, maxHp:105,
    atk:38, def:7, spd:25, xp:95, goldMin:20, goldMax:30, stealAndFlee:true },
];
// Encounter-profile registry: stable id → the actual pool array. The sole place a
// map or terrain profile id resolves to a pool.
const _ENCOUNTER_PROFILES = {
  rocky_beach: ROCKY_BEACH_ENEMY_TEMPLATES,
  early:       EARLY_ENEMY_TEMPLATES,
  reaches:     ENEMY_TEMPLATES,
  far:         FAR_ENEMY_TEMPLATES,
  north_fen_zolom: FEN_ZOLOM_ENEMY_TEMPLATES,
  thornmere:   THORNMERE_ENEMY_TEMPLATES,
  thornmere_shore: THORNMERE_SHORE_ENEMY_TEMPLATES,
  canal_banks:     CANAL_BANKS_ENEMY_TEMPLATES,
  north_basin: NORTH_BASIN_ENEMY_TEMPLATES,
  upper_reach: UPPER_REACH_ENEMY_TEMPLATES,
  // Eastern Fens Mornay route: two weighted { id, enemies, weight } formation
  // tables (encounter-formations.js), not flat template arrays like the
  // profiles above. The geographic dispatcher (startCanonicalPartyEncounter(),
  // combat.js) normalizes/selects either shape identically.
  eastern_fens_mornay_easy: EASTERN_FENS_MORNAY_EASY_FORMATIONS,
  eastern_fens_mornay_hard: EASTERN_FENS_MORNAY_HARD_FORMATIONS,
  great_fen: GREAT_FEN_FORMATIONS,
};
window._ENCOUNTER_PROFILES = _ENCOUNTER_PROFILES;

// Item-set registry: stable id → the actual items array. The sole place an item-set
// id resolves to an array. Item content itself stays authored in the map files.
const _REGIONAL_ITEM_SETS = {
  ...WILDERNESS_DISCOVERY_ITEM_SETS,
  world:          WORLD_ITEMS,
  map2:           MAP2_ITEMS,
  map3:           MAP3_ITEMS,
  map4:           MAP4_ITEMS,
  map5:           MAP5_ITEMS,
  map_n1:         MAP_N1_ITEMS,
  map_n2:         MAP_N2_ITEMS,
  roddon_way:     RODDON_WAY_ITEMS,
  map3_n1:        MAP3_N1_ITEMS,
  map3_n2:        MAP3_N2_ITEMS,
  north_basin_s:  NORTH_BASIN_S_ITEMS,
  north_basin_c:  NORTH_BASIN_C_ITEMS,
  north_basin_sw: NORTH_BASIN_SW_ITEMS,
  north_basin_w:  NORTH_BASIN_W_ITEMS,
  north_basin_w2: NORTH_BASIN_W2_ITEMS,
  north_basin_nw: NORTH_BASIN_NW_ITEMS,
};
window._REGIONAL_ITEM_SETS = _REGIONAL_ITEM_SETS;

// Merge the distributed authored fragments deterministically (fixed fragment order).
// The merge order is incidental — no consumer depends on placement/content-key list
// order (they key by mapId or iterate) — but it is stable across loads.
const _REGIONAL_CHUNK_DEFINITIONS = [].concat(
  CALWICK_REGIONAL_CHUNK_DEFINITIONS,
  THORNMERE_REGIONAL_CHUNK_DEFINITIONS,
  DRENWICK_REGIONAL_CHUNK_DEFINITIONS,
  NORTHERN_ROAD_REGIONAL_CHUNK_DEFINITIONS,
  NORTH_BASIN_REGIONAL_CHUNK_DEFINITIONS,
  EASTERN_FENS_REGIONAL_CHUNK_DEFINITIONS,
  EASTERN_FENS_ENVELOPE_CHUNK_DEFINITIONS,
  GREAT_FEN_REGIONAL_CHUNK_DEFINITIONS,
  GREAT_FEN_ENVELOPE_CHUNK_DEFINITIONS,
  VALMERE_EXPANSE_REGIONAL_CHUNK_DEFINITIONS,
  VALMERE_EXPANSE_ENVELOPE_CHUNK_DEFINITIONS,
  EASTERN_SHORE_REGIONAL_CHUNK_DEFINITIONS,
  SOUTHERN_MORAINE_REGIONAL_CHUNK_DEFINITIONS,
  EASTERN_SHORE_ENVELOPE_CHUNK_DEFINITIONS,
  SOUTHERN_MORAINE_ENVELOPE_CHUNK_DEFINITIONS,
  MAINLAND_REGIONAL_CHUNK_DEFINITIONS,
  FEN_RUIN_REGIONAL_CHUNK_DEFINITIONS,
);
window._REGIONAL_CHUNK_DEFINITIONS = _REGIONAL_CHUNK_DEFINITIONS;

// Resolve definitions → runtime catalog. Pure construction (no gameplay-state
// mutation): each record exposes the actual encounterPool/items arrays consumers
// expect, keyed by mapId. Unknown profile/item ids resolve to undefined and are
// caught by validateRegionalChunkCatalog() (fail-closed), never silently defaulted;
// a definition with no itemSetId is a legitimately item-less chunk (fresh []).
const REGIONAL_CHUNK_CATALOG = (function () {
  const out = {};
  for (const def of _REGIONAL_CHUNK_DEFINITIONS) {
    const rec = {
      mapId: def.mapId, regionId: def.regionId, chunkX: def.chunkX, chunkY: def.chunkY,
      map: def.map, displayName: def.displayName, region: def.region,
      contentKey: def.contentKey, presentation: def.presentation,
      encounterPool: _ENCOUNTER_PROFILES[def.encounterProfileId],
      items: (def.itemSetId === undefined) ? [] : _REGIONAL_ITEM_SETS[def.itemSetId],
      allowRandomEncounters: def.allowRandomEncounters, allowSave: def.allowSave,
      // Declarative player-placement capability. Default true; a scenery-only chunk
      // authors `playerAccessible: false`. Resolved onto EVERY record so consumers
      // read one field, never a hardcoded id (see mapPlayerAccessible()).
      playerAccessible: def.playerAccessible === false ? false : true,
    };
    if (def.notes !== undefined) rec.notes = def.notes;
    if (def.legacyCameraExclusion !== undefined) rec.legacyCameraExclusion = def.legacyCameraExclusion;
    if (def.cameraClampEdges !== undefined) rec.cameraClampEdges = def.cameraClampEdges;
    out[def.mapId] = rec;
  }
  return out;
})();
window.REGIONAL_CHUNK_CATALOG = REGIONAL_CHUNK_CATALOG;

// THE single declarative player-placement authority. Returns false ONLY for a placed
// regional chunk that opted out with `playerAccessible: false` (scenery-only); every
// other regional chunk and every discrete map returns true. Every placement path
// consults this one predicate — validatePlacement() (so transitionToLocation,
// resolveLoadLocation and debug-warp preflight all fail closed), the canonical writer
// commitRegionalWorldPosition() (so seam movement / direct canonical placement fail
// closed), debug-warp destination derivation (shown disabled), and the regional NPC
// simulation scope — so no consumer hardcodes a scenery-only map id.
function mapPlayerAccessible(mapId) {
  const r = (typeof mapId === 'string') ? REGIONAL_CHUNK_CATALOG[mapId] : null;
  return !(r && r.playerAccessible === false);
}
window.mapPlayerAccessible = mapPlayerAccessible;

// The regional MAP_CATALOG entry DERIVED from a chunk record (id/map/display/
// region/items/encounter/save + regionalPresentation only for legacy_screen, and
// notes when authored) — the single generator the catalog uses for placed chunks.
function _regionalChunkCatalogEntry(mapId) {
  const r = REGIONAL_CHUNK_CATALOG[mapId];
  const e = {
    id: r.mapId, map: r.map, displayName: r.displayName, region: r.region,
    type: 'outdoor', items: r.items, encounterPool: r.encounterPool,
    allowRandomEncounters: r.allowRandomEncounters, allowSave: r.allowSave,
  };
  if (r.presentation === 'legacy_screen') e.regionalPresentation = 'legacy_screen';
  if (r.notes !== undefined) e.notes = r.notes;
  return e;
}

// Compatibility aliases: each is a DERIVED reference to the catalog grid (never a
// second grid). The 15 regional grids are now authored inline in their chunk
// definition records; existing bare-`MAP…` consumers (state.js's initial activeMap,
// movement.js's `activeMap === MAP…` checks, render/audit/tests, and the harness's
// window.* reads) keep working through these. New code should use mapRefForId(id) /
// the catalog helpers instead — a new regional chunk never needs an alias here.
const MAP              = REGIONAL_CHUNK_CATALOG.MAP.map;                window.MAP              = MAP;
const MAP2             = REGIONAL_CHUNK_CATALOG.MAP2.map;               window.MAP2             = MAP2;
const MAP3             = REGIONAL_CHUNK_CATALOG.MAP3.map;               window.MAP3             = MAP3;
const MAP4             = REGIONAL_CHUNK_CATALOG.MAP4.map;               window.MAP4             = MAP4;
const MAP5             = REGIONAL_CHUNK_CATALOG.MAP5.map;               window.MAP5             = MAP5;
const MAP_N1           = REGIONAL_CHUNK_CATALOG.MAP_N1.map;             window.MAP_N1           = MAP_N1;
const MAP_N2           = REGIONAL_CHUNK_CATALOG.MAP_N2.map;             window.MAP_N2           = MAP_N2;
const RODDON_WAY_MAP   = REGIONAL_CHUNK_CATALOG.RODDON_WAY_MAP.map;     window.RODDON_WAY_MAP   = RODDON_WAY_MAP;
const MAP3_N1          = REGIONAL_CHUNK_CATALOG.MAP3_N1.map;            window.MAP3_N1          = MAP3_N1;
const MAP3_N2          = REGIONAL_CHUNK_CATALOG.MAP3_N2.map;            window.MAP3_N2          = MAP3_N2;
const NORTH_BASIN_S_MAP  = REGIONAL_CHUNK_CATALOG.NORTH_BASIN_S_MAP.map;  window.NORTH_BASIN_S_MAP  = NORTH_BASIN_S_MAP;
const NORTH_BASIN_C_MAP  = REGIONAL_CHUNK_CATALOG.NORTH_BASIN_C_MAP.map;  window.NORTH_BASIN_C_MAP  = NORTH_BASIN_C_MAP;
const NORTH_BASIN_SW_MAP = REGIONAL_CHUNK_CATALOG.NORTH_BASIN_SW_MAP.map; window.NORTH_BASIN_SW_MAP = NORTH_BASIN_SW_MAP;
const NORTH_BASIN_W_MAP  = REGIONAL_CHUNK_CATALOG.NORTH_BASIN_W_MAP.map;  window.NORTH_BASIN_W_MAP  = NORTH_BASIN_W_MAP;
const NORTH_BASIN_NW_MAP = REGIONAL_CHUNK_CATALOG.NORTH_BASIN_NW_MAP.map; window.NORTH_BASIN_NW_MAP = NORTH_BASIN_NW_MAP;

const MAP_CATALOG = {
  REEDBANK_VILLAGE_MAP: {id:'REEDBANK_VILLAGE_MAP',map:REEDBANK_VILLAGE_MAP,displayName:'Reedbank',region:'Eastern Mainland',type:'town',items:[],encounterPool:null,allowRandomEncounters:false,allowSave:true},
  REEDBANK_PROVISIONS_MAP: {id:'REEDBANK_PROVISIONS_MAP',map:REEDBANK_PROVISIONS_MAP,displayName:'Reedbank Provisions',region:'Eastern Mainland',type:'interior',items:[],encounterPool:null,allowRandomEncounters:false,allowSave:true},
  // ── Overworld (Verdant Vale / Eastern Reaches / Thornmere fen) ────────────
  // Regional chunks (MAP, MAP2…MAP5, MAP_N1/2, RODDON, MAP3_N*, North Basin) are
  // DERIVED from REGIONAL_CHUNK_CATALOG via _regionalChunkCatalogEntry() — their
  // metadata is authored there, not here. Discrete maps below stay authored inline.
  MAP: _regionalChunkCatalogEntry('MAP'),
  MEADOW_MAP: {
    id: 'MEADOW_MAP', map: MEADOW_MAP, displayName: 'Hidden Meadow', region: 'Verdant Vale',
    type: 'outdoor', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'Secret clearing behind the vale’s NW tree nook. Deliberately encounter-free (hard gate in isEncounterEligibleTile, movement.js) — the relocated Briar Warden is its only danger.',
  },
  MAP2: _regionalChunkCatalogEntry('MAP2'),
  LORRA_HOUSE_MAP: {
    id: 'LORRA_HOUSE_MAP', map: LORRA_HOUSE_MAP, displayName: "Lorra's Farmhouse", region: 'Thornmere',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  ABANDONED_FARMHOUSE_MAP: {
    id: 'ABANDONED_FARMHOUSE_MAP', map: ABANDONED_FARMHOUSE_MAP, displayName: 'Abandoned Farmhouse', region: 'Eastern Reaches',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'The vacated eastern farmhouse on MAP2. Grounded household inspectables only; no NPCs, pickups, or scripted encounters.',
  },
  MAREN_POST_MAP: {
    id: 'MAREN_POST_MAP', map: MAREN_POST_MAP, displayName: 'Guard Post', region: 'Thornmere',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  HOLLIS_FARMHOUSE_MAP: {
    id: 'HOLLIS_FARMHOUSE_MAP', map: HOLLIS_FARMHOUSE_MAP, displayName: 'Hollis Farmstead', region: 'Verdant Vale',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'Occupied farmhouse on the overworld (row 9 col 3). Home of Hollis, a friendly farmer NPC.',
  },
  WRENNA_COTTAGE_MAP: {
    id: 'WRENNA_COTTAGE_MAP', map: WRENNA_COTTAGE_MAP, displayName: "Wrenna's Cottage", region: 'Verdant Vale',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'Occupied cottage on the overworld (row 12 col 2). Home of Wrenna, a friendly herb-keeper NPC.',
  },
  MAP3: _regionalChunkCatalogEntry('MAP3'),
  MAP4: _regionalChunkCatalogEntry('MAP4'),
  MAP5: _regionalChunkCatalogEntry('MAP5'),
  LIGHTHOUSE_GROUND_MAP: {
    id: 'LIGHTHOUSE_GROUND_MAP', map: LIGHTHOUSE_GROUND_MAP,
    displayName: 'Abandoned Lighthouse — Ground Floor', region: 'Thornmere',
    type: 'interior', items: [], encounterPool: LIGHTHOUSE_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
  },
  LIGHTHOUSE_LANDING_1_MAP: {
    id: 'LIGHTHOUSE_LANDING_1_MAP', map: LIGHTHOUSE_LANDING_1_MAP,
    displayName: 'Abandoned Lighthouse — First Landing', region: 'Thornmere',
    type: 'interior', items: [], encounterPool: LIGHTHOUSE_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
  },
  LIGHTHOUSE_LANDING_2_MAP: {
    id: 'LIGHTHOUSE_LANDING_2_MAP', map: LIGHTHOUSE_LANDING_2_MAP,
    displayName: 'Abandoned Lighthouse — Second Landing', region: 'Thornmere',
    type: 'interior', items: [], encounterPool: LIGHTHOUSE_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
  },
  LIGHTHOUSE_LANDING_3_MAP: {
    id: 'LIGHTHOUSE_LANDING_3_MAP', map: LIGHTHOUSE_LANDING_3_MAP,
    displayName: 'Abandoned Lighthouse — Third Landing', region: 'Thornmere',
    type: 'interior', items: [], encounterPool: LIGHTHOUSE_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
  },
  LIGHTHOUSE_LANTERN_MAP: {
    id: 'LIGHTHOUSE_LANTERN_MAP', map: LIGHTHOUSE_LANTERN_MAP,
    displayName: 'Abandoned Lighthouse — Lantern Room', region: 'Thornmere',
    type: 'interior', items: [], encounterPool: LIGHTHOUSE_TOP_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
  },
  MAP3_N1: _regionalChunkCatalogEntry('MAP3_N1'),
  RODDON_WAY_MAP: _regionalChunkCatalogEntry('RODDON_WAY_MAP'),
  MAP3_N2: _regionalChunkCatalogEntry('MAP3_N2'),
  DRENWICK_EAST_CANAL_MAP: _regionalChunkCatalogEntry('DRENWICK_EAST_CANAL_MAP'),
  THORNMERE_NORTH_FEN_MAP: _regionalChunkCatalogEntry('THORNMERE_NORTH_FEN_MAP'),
  THORNMERE_CANAL_HEAD_MAP: _regionalChunkCatalogEntry('THORNMERE_CANAL_HEAD_MAP'),
  THORNMERE_UPPER_SHALLOWS_MAP: _regionalChunkCatalogEntry('THORNMERE_UPPER_SHALLOWS_MAP'),
  // Scenery-only chunk (1,3): derived like any placed regional chunk. It is a real
  // outdoor MAP_CATALOG entry (so it resolves for rendering, layout, content keys and
  // geography) but its `playerAccessible: false` capability keeps the player out.
  DRENWICK_WEST_OUTFALL_MAP: _regionalChunkCatalogEntry('DRENWICK_WEST_OUTFALL_MAP'),

  // ── The North Basin (regional chunks — derived from REGIONAL_CHUNK_CATALOG) ──
  NORTH_BASIN_S_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_S_MAP'),
  NORTH_BASIN_SE_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_SE_MAP'),
  EAST_CAUSEWAY_MAP: _regionalChunkCatalogEntry('EAST_CAUSEWAY_MAP'),
  EASTERN_BANK_MAP: _regionalChunkCatalogEntry('EASTERN_BANK_MAP'),
  EASTERN_FENS_EMBANKMENT_W_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_EMBANKMENT_W_MAP'),
  EASTERN_FENS_EMBANKMENT_E_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_EMBANKMENT_E_MAP'),
  EASTERN_FENS_REEDBELT_N_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_REEDBELT_N_MAP'),
  EASTERN_FENS_REEDBELT_E_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_REEDBELT_E_MAP'),
  EASTERN_FENS_REEDBELT_S_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_REEDBELT_S_MAP'),
  EASTERN_FENS_DRY_RISE_APPROACH_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_DRY_RISE_APPROACH_MAP'),
  EASTERN_FENS_DRY_RISE_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_DRY_RISE_MAP'),
  EASTERN_FENS_DRAINAGE_SW_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_DRAINAGE_SW_MAP'),
  EASTERN_FENS_DRAINAGE_NW_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_DRAINAGE_NW_MAP'),
  EASTERN_FENS_WORKED_REEDS_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_WORKED_REEDS_MAP'),
  EASTERN_FENS_MANAGED_REEDS_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MANAGED_REEDS_MAP'),
  EASTERN_FENS_TRAVELLERS_RISE_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_TRAVELLERS_RISE_MAP'),
  EASTERN_FENS_WIDE_WATER_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_WIDE_WATER_MAP'),
  EASTERN_FENS_CHANNEL_APPROACH_W_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_CHANNEL_APPROACH_W_MAP'),
  EASTERN_FENS_CHANNEL_APPROACH_E_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_CHANNEL_APPROACH_E_MAP'),
  EASTERN_FENS_VALMERE_ROAD_TURN_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_VALMERE_ROAD_TURN_MAP'),
  EASTERN_FENS_CHANNEL_ROAD_S_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_CHANNEL_ROAD_S_MAP'),
  EASTERN_FENS_CHANNEL_ROAD_MID_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_CHANNEL_ROAD_MID_MAP'),
  EASTERN_FENS_CHANNEL_ROAD_N_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_CHANNEL_ROAD_N_MAP'),
  EASTERN_FENS_VALMERE_REVEAL_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_VALMERE_REVEAL_MAP'),
  EASTERN_FENS_VALMERE_SHORE_W_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_VALMERE_SHORE_W_MAP'),
  EASTERN_FENS_VALMERE_SHORE_E_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_VALMERE_SHORE_E_MAP'),
  EASTERN_FENS_MORNAY_THRESHOLD_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_THRESHOLD_MAP'),
  // ── Eastern Fens regional envelope (Phase 2) ──
  EASTERN_FENS_BRIDGE_INLET_W_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_BRIDGE_INLET_W_MAP'),
  EASTERN_FENS_BRIDGE_INLET_E_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_BRIDGE_INLET_E_MAP'),
  EASTERN_FENS_CHANNEL_ELBOW_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_CHANNEL_ELBOW_MAP'),
  EASTERN_FENS_REED_HOLLOW_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_REED_HOLLOW_MAP'),
  EASTERN_FENS_ENVELOPE_C6R0_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C6R0_MAP'),
  EASTERN_FENS_ENVELOPE_C7R0_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C7R0_MAP'),
  EASTERN_FENS_ENVELOPE_C8R0_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C8R0_MAP'),
  EASTERN_FENS_ENVELOPE_C9R0_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C9R0_MAP'),
  EASTERN_FENS_ENVELOPE_C14R0_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C14R0_MAP'),
  EASTERN_FENS_ENVELOPE_C5R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C5R1_MAP'),
  EASTERN_FENS_ENVELOPE_C6R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C6R1_MAP'),
  EASTERN_FENS_ENVELOPE_C9R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C9R1_MAP'),
  EASTERN_FENS_ENVELOPE_C10R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C10R1_MAP'),
  EASTERN_FENS_ENVELOPE_C11R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C11R1_MAP'),
  EASTERN_FENS_ENVELOPE_C12R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C12R1_MAP'),
  EASTERN_FENS_ENVELOPE_C13R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C13R1_MAP'),
  EASTERN_FENS_ENVELOPE_C14R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C14R1_MAP'),
  EASTERN_FENS_ENVELOPE_C16R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C16R1_MAP'),
  EASTERN_FENS_ENVELOPE_C17R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C17R1_MAP'),
  EASTERN_FENS_ENVELOPE_C18R1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C18R1_MAP'),
  EASTERN_FENS_ENVELOPE_C16R2_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C16R2_MAP'),
  EASTERN_FENS_ENVELOPE_C16R3_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C16R3_MAP'),
  EASTERN_FENS_ENVELOPE_C16R4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C16R4_MAP'),
  EASTERN_FENS_ENVELOPE_C5R3_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C5R3_MAP'),
  EASTERN_FENS_ENVELOPE_C6R3_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C6R3_MAP'),
  EASTERN_FENS_ENVELOPE_C7R3_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C7R3_MAP'),
  EASTERN_FENS_ENVELOPE_C8R3_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C8R3_MAP'),
  EASTERN_FENS_ENVELOPE_C8R4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C8R4_MAP'),
  EASTERN_FENS_ENVELOPE_C9R4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C9R4_MAP'),
  EASTERN_FENS_ENVELOPE_C10R4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C10R4_MAP'),
  EASTERN_FENS_ENVELOPE_C11R4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C11R4_MAP'),
  EASTERN_FENS_ENVELOPE_C12R4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C12R4_MAP'),
  EASTERN_FENS_ENVELOPE_C12R5_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C12R5_MAP'),
  EASTERN_FENS_ENVELOPE_C13R5_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C13R5_MAP'),
  EASTERN_FENS_ENVELOPE_C14R5_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C14R5_MAP'),
  EASTERN_FENS_ENVELOPE_C15R5_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C15R5_MAP'),
  EASTERN_FENS_ENVELOPE_C16R5_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C16R5_MAP'),
  GREAT_FEN_C1RN5_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C1RN5_MAP'),
  GREAT_FEN_C2RN5_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C2RN5_MAP'),
  GREAT_FEN_C3RN5_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C3RN5_MAP'),
  GREAT_FEN_C4RN5_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C4RN5_MAP'),
  GREAT_FEN_C5RN5_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C5RN5_MAP'),
  GREAT_FEN_C2RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C2RN4_MAP'),
  GREAT_FEN_C3RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C3RN4_MAP'),
  GREAT_FEN_C4RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C4RN4_MAP'),
  GREAT_FEN_C5RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C5RN4_MAP'),
  GREAT_FEN_C6RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C6RN4_MAP'),
  GREAT_FEN_C7RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C7RN4_MAP'),
  GREAT_FEN_C3RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C3RN3_MAP'),
  GREAT_FEN_C4RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C4RN3_MAP'),
  GREAT_FEN_C5RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C5RN3_MAP'),
  GREAT_FEN_C6RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C6RN3_MAP'),
  GREAT_FEN_C7RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C7RN3_MAP'),
  GREAT_FEN_C8RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C8RN3_MAP'),
  GREAT_FEN_C9RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C9RN3_MAP'),
  GREAT_FEN_C5RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C5RN2_MAP'),
  GREAT_FEN_C6RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C6RN2_MAP'),
  GREAT_FEN_C7RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C7RN2_MAP'),
  GREAT_FEN_C8RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C8RN2_MAP'),
  GREAT_FEN_C9RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C9RN2_MAP'),
  GREAT_FEN_C10RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_C10RN2_MAP'),
  GREAT_FEN_ENVELOPE_C0RN5_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C0RN5_MAP'),
  GREAT_FEN_ENVELOPE_C6RN5_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C6RN5_MAP'),
  GREAT_FEN_ENVELOPE_C7RN5_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C7RN5_MAP'),
  GREAT_FEN_ENVELOPE_C8RN5_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C8RN5_MAP'),
  GREAT_FEN_ENVELOPE_C0RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C0RN4_MAP'),
  GREAT_FEN_ENVELOPE_C1RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C1RN4_MAP'),
  GREAT_FEN_ENVELOPE_C8RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C8RN4_MAP'),
  GREAT_FEN_ENVELOPE_C9RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C9RN4_MAP'),
  GREAT_FEN_ENVELOPE_C10RN4_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C10RN4_MAP'),
  GREAT_FEN_ENVELOPE_C1RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C1RN3_MAP'),
  GREAT_FEN_ENVELOPE_C2RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C2RN3_MAP'),
  GREAT_FEN_ENVELOPE_C10RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C10RN3_MAP'),
  GREAT_FEN_ENVELOPE_C11RN3_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C11RN3_MAP'),
  GREAT_FEN_ENVELOPE_C2RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C2RN2_MAP'),
  GREAT_FEN_ENVELOPE_C3RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C3RN2_MAP'),
  GREAT_FEN_ENVELOPE_C4RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C4RN2_MAP'),
  GREAT_FEN_ENVELOPE_C11RN2_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C11RN2_MAP'),
  GREAT_FEN_ENVELOPE_C4RN1_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C4RN1_MAP'),
  GREAT_FEN_ENVELOPE_C5RN1_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C5RN1_MAP'),
  GREAT_FEN_ENVELOPE_C10RN1_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C10RN1_MAP'),
  GREAT_FEN_ENVELOPE_C11RN1_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C11RN1_MAP'),
  GREAT_FEN_ENVELOPE_C5R0_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C5R0_MAP'),
  GREAT_FEN_ENVELOPE_C10R0_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C10R0_MAP'),
  GREAT_FEN_ENVELOPE_C0RN6_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C0RN6_MAP'),
  GREAT_FEN_ENVELOPE_C1RN6_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C1RN6_MAP'),
  GREAT_FEN_ENVELOPE_C2RN6_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C2RN6_MAP'),
  GREAT_FEN_ENVELOPE_C3RN6_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C3RN6_MAP'),
  GREAT_FEN_ENVELOPE_C4RN6_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C4RN6_MAP'),
  GREAT_FEN_ENVELOPE_C5RN6_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C5RN6_MAP'),
  GREAT_FEN_ENVELOPE_C6RN6_MAP: _regionalChunkCatalogEntry('GREAT_FEN_ENVELOPE_C6RN6_MAP'),
  VALMERE_EXPANSE_C13RN6_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C13RN6_MAP'),
  VALMERE_EXPANSE_C14RN6_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C14RN6_MAP'),
  VALMERE_EXPANSE_C14RN5_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C14RN5_MAP'),
  VALMERE_EXPANSE_C15RN5_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C15RN5_MAP'),
  VALMERE_EXPANSE_C13RN4_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C13RN4_MAP'),
  VALMERE_EXPANSE_C14RN4_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C14RN4_MAP'),
  VALMERE_EXPANSE_C13RN3_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C13RN3_MAP'),
  VALMERE_EXPANSE_C14RN3_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C14RN3_MAP'),
  VALMERE_EXPANSE_C13RN2_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C13RN2_MAP'),
  VALMERE_EXPANSE_C14RN2_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C14RN2_MAP'),
  VALMERE_EXPANSE_C13RN1_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_C13RN1_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C12RN7_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C12RN7_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C13RN7_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C13RN7_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C14RN7_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C14RN7_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C15RN7_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C15RN7_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C16RN7_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C16RN7_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C17RN7_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C17RN7_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C18RN7_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C18RN7_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C19RN7_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C19RN7_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C20RN7_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C20RN7_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C12RN6_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C12RN6_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C15RN6_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C15RN6_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C16RN6_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C16RN6_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C17RN6_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C17RN6_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C18RN6_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C18RN6_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C19RN6_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C19RN6_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C20RN6_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C20RN6_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C12RN5_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C12RN5_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C13RN5_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C13RN5_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C16RN5_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C16RN5_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C17RN5_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C17RN5_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C18RN5_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C18RN5_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C19RN5_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C19RN5_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C20RN5_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C20RN5_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C12RN4_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C12RN4_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C12RN3_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C12RN3_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C12RN2_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C12RN2_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C12RN1_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C12RN1_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C13R0_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C13R0_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C12R0_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C12R0_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C19R1_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C19R1_MAP'),
  EASTERN_SHORE_C18R2_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_C18R2_MAP'),
  EASTERN_SHORE_C19R2_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_C19R2_MAP'),
  EASTERN_SHORE_C20R2_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_C20R2_MAP'),
  EASTERN_SHORE_C18R3_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_C18R3_MAP'),
  EASTERN_SHORE_C19R3_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_C19R3_MAP'),
  EASTERN_SHORE_C19R4_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_C19R4_MAP'),
  SOUTHERN_MORAINE_C14R6_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_C14R6_MAP'),
  SOUTHERN_MORAINE_C15R6_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_C15R6_MAP'),
  SOUTHERN_MORAINE_C16R6_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_C16R6_MAP'),
  SOUTHERN_MORAINE_C17R6_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_C17R6_MAP'),
  SOUTHERN_MORAINE_C16R7_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_C16R7_MAP'),
  SOUTHERN_MORAINE_C17R7_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_C17R7_MAP'),
  EASTERN_SHORE_ENVELOPE_C17R2_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C17R2_MAP'),
  EASTERN_SHORE_ENVELOPE_C20R1_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C20R1_MAP'),
  EASTERN_SHORE_ENVELOPE_C20R3_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C20R3_MAP'),
  EASTERN_SHORE_ENVELOPE_C17R3_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C17R3_MAP'),
  EASTERN_SHORE_ENVELOPE_C20R4_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C20R4_MAP'),
  EASTERN_SHORE_ENVELOPE_C18R4_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C18R4_MAP'),
  EASTERN_SHORE_ENVELOPE_C17R4_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C17R4_MAP'),
  EASTERN_SHORE_ENVELOPE_C19R5_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C19R5_MAP'),
  EASTERN_SHORE_ENVELOPE_C20R5_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C20R5_MAP'),
  EASTERN_SHORE_ENVELOPE_C18R5_MAP: _regionalChunkCatalogEntry('EASTERN_SHORE_ENVELOPE_C18R5_MAP'),
  SOUTHERN_MORAINE_ENVELOPE_C13R6_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_ENVELOPE_C13R6_MAP'),
  SOUTHERN_MORAINE_ENVELOPE_C13R7_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_ENVELOPE_C13R7_MAP'),
  SOUTHERN_MORAINE_ENVELOPE_C14R7_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_ENVELOPE_C14R7_MAP'),
  SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP'),
  SOUTHERN_MORAINE_ENVELOPE_C18R6_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_ENVELOPE_C18R6_MAP'),
  SOUTHERN_MORAINE_ENVELOPE_C18R7_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_ENVELOPE_C18R7_MAP'),
  SOUTHERN_MORAINE_ENVELOPE_C17R5_MAP: _regionalChunkCatalogEntry('SOUTHERN_MORAINE_ENVELOPE_C17R5_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C19R0_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C19R0_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C19RN1_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C19RN1_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C19RN2_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C19RN2_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C19RN3_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C19RN3_MAP'),
  VALMERE_EXPANSE_ENVELOPE_C19RN4_MAP: _regionalChunkCatalogEntry('VALMERE_EXPANSE_ENVELOPE_C19RN4_MAP'),
  NORTH_BASIN_ENVELOPE_C0RN1_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_ENVELOPE_C0RN1_MAP'),
  NORTH_BASIN_ENVELOPE_C1RN1_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_ENVELOPE_C1RN1_MAP'),
  NORTH_BASIN_ENVELOPE_C2RN1_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_ENVELOPE_C2RN1_MAP'),
  EASTERN_FENS_ENVELOPE_C6RN1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C6RN1_MAP'),
  EASTERN_FENS_ENVELOPE_C7RN1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C7RN1_MAP'),
  EASTERN_FENS_ENVELOPE_C8RN1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C8RN1_MAP'),
  EASTERN_FENS_ENVELOPE_C9RN1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C9RN1_MAP'),
  EASTERN_FENS_ENVELOPE_C14RN1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C14RN1_MAP'),
  EASTERN_FENS_ENVELOPE_C15RN1_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C15RN1_MAP'),
  EASTERN_FENS_MORNAY_APPROACH_W_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_APPROACH_W_MAP'),
  EASTERN_FENS_MORNAY_APPROACH_M_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_APPROACH_M_MAP'),
  EASTERN_FENS_MORNAY_APPROACH_E_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_APPROACH_E_MAP'),
  EASTERN_FENS_ENVELOPE_C15RN2_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C15RN2_MAP'),
  EASTERN_FENS_MORNAY_WESTERN_COVE_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_WESTERN_COVE_MAP'),
  EASTERN_FENS_MORNAY_NECK_ROAD_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_NECK_ROAD_MAP'),
  EASTERN_FENS_MORNAY_EASTERN_SHORE_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_EASTERN_SHORE_MAP'),
  EASTERN_FENS_MORNAY_HARBOUR_SHORE_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_HARBOUR_SHORE_MAP'),
  EASTERN_FENS_MORNAY_TOWN_APPROACH_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_TOWN_APPROACH_MAP'),
  EASTERN_FENS_MORNAY_EASTERN_POINT_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_MORNAY_EASTERN_POINT_MAP'),
  EASTERN_FENS_ENVELOPE_C15RN3_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C15RN3_MAP'),
  EASTERN_FENS_ENVELOPE_C15RN4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C15RN4_MAP'),
  EASTERN_FENS_ENVELOPE_C16RN4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C16RN4_MAP'),
  EASTERN_FENS_ENVELOPE_C17RN4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C17RN4_MAP'),
  EASTERN_FENS_ENVELOPE_C18RN4_MAP: _regionalChunkCatalogEntry('EASTERN_FENS_ENVELOPE_C18RN4_MAP'),
  NORTH_BASIN_C_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_C_MAP'),
  NORTH_BASIN_MIREWOOD_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_MIREWOOD_MAP'),
  NORTH_BASIN_SW_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_SW_MAP'),
  NORTH_BASIN_W_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_W_MAP'),
  NORTH_BASIN_NW2_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_NW2_MAP'),
  NORTH_BASIN_W2_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_W2_MAP'),
  NORTH_BASIN_NW_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_NW_MAP'),
  // Scenery-only open water north of the reservoir (chunk 2,0) and its eastward
  // continuations (chunks 3,0 and 4,0). Derived like any placed regional chunk; `playerAccessible:
  // false` keeps the player out (see West Outfall).
  NORTH_BASIN_N_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_N_MAP'),
  NORTH_BASIN_NE_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_NE_MAP'),
  NORTH_BASIN_NE2_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_NE2_MAP'),
  NORTH_BASIN_E2_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_E2_MAP'),
  // Scenery-only water-over-forest chunk (3,1), south of the Open Reservoir East.
  NORTH_BASIN_E_MAP: _regionalChunkCatalogEntry('NORTH_BASIN_E_MAP'),
  BASIN_CHAMBER_MAP: {
    id: 'BASIN_CHAMBER_MAP', map: BASIN_CHAMBER_MAP, displayName: 'No Recorded Location', region: 'North Basin',
    type: 'special', items: BASIN_CHAMBER_ITEMS, encounterPool: null,
    allowRandomEncounters: false, allowSave: false,
    notes: 'The unmarked chamber through the Upper Reach doorframe. Perfectly square, no seams, no dust, no explanation (lore boundary: like the Deep Works sealed room, deliberately unexplained -- do not extend LORE.md for it). locationName() returns the displayName via an explicit inBasinChamber line (type "special", so the outdoor fast path doesn\u2019t apply). allowSave: false is runtime-enforced by canSaveHere() (save.js) -- consulted by both the save-confirm menu (input.js, for the banner) and saveGame() itself (so a save can never be written here by any path).',
  },
  SUNKEN_GALLERY_MAP: {
    id: 'SUNKEN_GALLERY_MAP', map: SUNKEN_GALLERY_MAP, displayName: 'Sunken Gallery', region: 'North Basin',
    type: 'dungeon', items: SUNKEN_GALLERY_ITEMS, encounterPool: SUNKEN_GALLERY_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: false,
    // Declares the location MODE this map belongs to (a LOCATION_STATE_BINDINGS key).
    // tryEdgeTransition() (world-transitions.js) reads this so a room\u2194room edge seam
    // continues inSunkenGallery \u2014 and, crucially, so an edge whose DESTINATION does
    // NOT declare this mode never inherits it. The entrance/exit stair is a point
    // transition that owns this mode explicitly; the seams inherit it via this field.
    locationMode: 'inSunkenGallery',
    notes: 'Drought-exposed hall below the Upper Reach, flooded along its whole south side (the water pulled back, it didn\u2019t leave -- future expansion continues under it). Encounters via encounterPool fall-through, not a dungeonFloor branch. allowSave: false is runtime-enforced by canSaveHere() (save.js), same as BASIN_CHAMBER_MAP.',
  },

  // ── Drenwick (guard post, bridge, fort, civic districts, interiors) ──────
  DRENWICK_POST_MAP: {
    id: 'DRENWICK_POST_MAP', map: DRENWICK_POST_MAP, displayName: 'Guard Post', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  BRIDGE_CROSSING_MAP: {
    id: 'BRIDGE_CROSSING_MAP', map: BRIDGE_CROSSING_MAP, displayName: 'Imperial Bridge \u2014 Toll Gate', region: 'Drenwick',
    type: 'bridge', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  SMUGGLER_FORT_MAP: {
    id: 'SMUGGLER_FORT_MAP', map: SMUGGLER_FORT_MAP, displayName: 'Guard Post', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_CIVIC_MAP: {
    id: 'DRENWICK_CIVIC_MAP', map: DRENWICK_CIVIC_MAP, displayName: 'Drenwick', region: 'Drenwick',
    type: 'town', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_WEST_RESIDENTIAL_MAP: {
    id: 'DRENWICK_WEST_RESIDENTIAL_MAP', map: DRENWICK_WEST_RESIDENTIAL_MAP, displayName: 'Drenwick \u2014 West Side', region: 'Drenwick',
    type: 'town', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_CANAL_DOCKS_MAP: {
    id: 'DRENWICK_CANAL_DOCKS_MAP', map: DRENWICK_CANAL_DOCKS_MAP, displayName: 'Drenwick \u2014 Canal Docks', region: 'Drenwick',
    type: 'town', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_EAST_OUTSKIRTS_MAP: {
    id: 'DRENWICK_EAST_OUTSKIRTS_MAP', map: DRENWICK_EAST_OUTSKIRTS_MAP, displayName: 'Drenwick \u2014 East Side', region: 'Drenwick',
    type: 'town', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_MARKET_MAP: {
    id: 'DRENWICK_MARKET_MAP', map: DRENWICK_MARKET_MAP, displayName: 'Drenwick \u2014 Market Quarter', region: 'Drenwick',
    type: 'town', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_WATERFRONT_MAP: {
    id: 'DRENWICK_WATERFRONT_MAP', map: DRENWICK_WATERFRONT_MAP, displayName: 'Drenwick \u2014 Waterfront', region: 'Drenwick',
    type: 'town', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_INN_MAP: {
    id: 'DRENWICK_INN_MAP', map: DRENWICK_INN_MAP, displayName: 'Drenwick \u2014 Inn', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_OFFICE_MAP: {
    id: 'DRENWICK_OFFICE_MAP', map: DRENWICK_OFFICE_MAP, displayName: 'Drenwick \u2014 IJC District Office', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_POST_OFFICE_MAP: {
    id: 'DRENWICK_POST_OFFICE_MAP', map: DRENWICK_POST_OFFICE_MAP, displayName: 'Drenwick \u2014 Fenmark Post Co.', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'Small private mail-carrier office off the market east lane. Entered via DRENWICK_MARKET_MAP OFFICE_DOOR (row 10 col 14); INTERIOR_EXIT (col 7) returns to the market lane. Staffed by the Fenmark proprietor and the relay clerk (SIMPLE_NPCS, map drenwick_post_office).',
  },
  DRENWICK_HARBORMASTER_MAP: {
    id: 'DRENWICK_HARBORMASTER_MAP', map: DRENWICK_HARBORMASTER_MAP, displayName: 'Drenwick \u2014 Harbormaster\u2019s Office', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_WASH_HOUSE_MAP: {
    id: 'DRENWICK_WASH_HOUSE_MAP', map: DRENWICK_WASH_HOUSE_MAP, displayName: 'Drenwick \u2014 Wash House', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_INFIRMARY_MAP: {
    id: 'DRENWICK_INFIRMARY_MAP', map: DRENWICK_INFIRMARY_MAP, displayName: 'Drenwick \u2014 Infirmary', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'Small civic infirmary on the waterfront. Only reached via the chamber dream sequence (wakeAtDrenwickInfirmary); the vestibule INTERIOR_EXIT (col 7) returns to the waterfront in front of the door, which then gives the pay-per-HP healing dialogue instead of re-entry.',
  },
  DRENWICK_PROVISION_STORE_MAP: {
    id: 'DRENWICK_PROVISION_STORE_MAP', map: DRENWICK_PROVISION_STORE_MAP, displayName: 'Drenwick \u2014 Provision Store', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_GUILD_HALL_MAP: {
    id: 'DRENWICK_GUILD_HALL_MAP', map: DRENWICK_GUILD_HALL_MAP, displayName: 'Drenwick \u2014 Guild Hall', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_TAVERN_MAP: {
    id: 'DRENWICK_TAVERN_MAP', map: DRENWICK_TAVERN_MAP, displayName: 'Drenwick \u2014 Dockworkers\u2019 Tavern', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_SCHOOL_GROUND_MAP: {
    id: 'DRENWICK_SCHOOL_GROUND_MAP', map: DRENWICK_SCHOOL_GROUND_MAP, displayName: 'Drenwick \u2014 School', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_SCHOOL_UPPER_MAP: {
    id: 'DRENWICK_SCHOOL_UPPER_MAP', map: DRENWICK_SCHOOL_UPPER_MAP, displayName: 'Drenwick \u2014 School (Upper Floor)', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  DRENWICK_SCHOOL_BASEMENT_MAP: {
    id: 'DRENWICK_SCHOOL_BASEMENT_MAP', map: DRENWICK_SCHOOL_BASEMENT_MAP, displayName: 'Drenwick \u2014 School (Archive)', region: 'Drenwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },

  // ── Northern road (Pale Sentry contract territory) — regional chunks derived ─
  MAP_N1: _regionalChunkCatalogEntry('MAP_N1'),
  MAP_N2: _regionalChunkCatalogEntry('MAP_N2'),

  // ── South Ruins ────────────────────────────────────────────────────────────
  DUNGEON_ENTRANCE_MAP: {
    id: 'DUNGEON_ENTRANCE_MAP', map: DUNGEON_ENTRANCE_MAP, displayName: 'South Ruins \u2014 Entrance', region: 'South Ruins',
    type: 'dungeon', items: DUNGEON_ENTRANCE_ITEMS, encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'Deliberately safe entrance hall (inDungeonEntrance is excluded from the encounter check) between the overworld and the monster-infested floors.',
  },
  DUNGEON_MAP: {
    id: 'DUNGEON_MAP', map: DUNGEON_MAP, displayName: 'South Ruins', region: 'South Ruins',
    type: 'dungeon', items: DUNGEON_ITEMS, encounterPool: DUNGEON_ENEMY_TEMPLATES, lightingProfile:'dark',
    allowRandomEncounters: true, allowSave: true,
    notes: 'dungeonFloor 1. Pool selection at runtime still branches on inDungeon+dungeonFloor (combat.js), not this metadata entry -- see the note at the top of this table.',
  },
  DUNGEON2_MAP: {
    id: 'DUNGEON2_MAP', map: DUNGEON2_MAP, displayName: 'South Ruins \u2014 Lower', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON2_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
    notes: 'dungeonFloor 2.',
  },
  DUNGEON3_MAP: {
    id: 'DUNGEON3_MAP', map: DUNGEON3_MAP, displayName: 'South Ruins \u2014 Deep', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON3_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
    notes: 'dungeonFloor 3 (hub); floor 3 shares DUNGEON2_ENEMY_TEMPLATES with floors 2, 4, and 5 (combat.js).',
  },
  DUNGEON3_TL_MAP: {
    id: 'DUNGEON3_TL_MAP', map: DUNGEON3_TL_MAP, displayName: 'South Ruins \u2014 Deep, West Wing', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON3_TL_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 3 sub-room.',
  },
  DUNGEON3_TR_MAP: {
    id: 'DUNGEON3_TR_MAP', map: DUNGEON3_TR_MAP, displayName: 'South Ruins \u2014 Deep, East Wing', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON3_TR_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 3 sub-room.',
  },
  DUNGEON3_ML_MAP: {
    id: 'DUNGEON3_ML_MAP', map: DUNGEON3_ML_MAP, displayName: 'South Ruins \u2014 Deep, Left Gallery', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON3_ML_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 3 sub-room.',
  },
  DUNGEON3_MC_MAP: {
    id: 'DUNGEON3_MC_MAP', map: DUNGEON3_MC_MAP, displayName: 'South Ruins \u2014 Deep, Crossing', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON3_MC_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 3 sub-room.',
  },
  DUNGEON3_MR_MAP: {
    id: 'DUNGEON3_MR_MAP', map: DUNGEON3_MR_MAP, displayName: 'South Ruins \u2014 Deep, Right Gallery', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON3_MR_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 3 sub-room.',
  },
  DUNGEON3_BL_MAP: {
    id: 'DUNGEON3_BL_MAP', map: DUNGEON3_BL_MAP, displayName: 'South Ruins \u2014 Deep, Lower West', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON3_BL_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 3 sub-room.',
  },
  DUNGEON3_BC_MAP: {
    id: 'DUNGEON3_BC_MAP', map: DUNGEON3_BC_MAP, displayName: 'South Ruins \u2014 Deep, Lower Hall', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON3_BC_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 3 sub-room.',
  },
  DUNGEON3_BR_MAP: {
    id: 'DUNGEON3_BR_MAP', map: DUNGEON3_BR_MAP, displayName: 'South Ruins \u2014 Deep, Descent Chamber', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON3_BR_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 3 sub-room.',
  },
  DUNGEON4_MAP: {
    id: 'DUNGEON4_MAP', map: DUNGEON4_MAP, displayName: 'South Ruins \u2014 Deeper', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON4_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 4.',
  },
  DUNGEON5_MAP: {
    id: 'DUNGEON5_MAP', map: DUNGEON5_MAP, displayName: 'South Ruins \u2014 Lowest', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON5_ITEMS, encounterPool: DUNGEON2_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 5.',
  },
  DUNGEON6_MAP: {
    id: 'DUNGEON6_MAP', map: DUNGEON6_MAP, displayName: 'South Ruins \u2014 The Deep', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON6_ITEMS, encounterPool: DUNGEON6_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 6.',
  },
  DUNGEON7_MAP: {
    id: 'DUNGEON7_MAP', map: DUNGEON7_MAP, displayName: 'South Ruins \u2014 Catacombs', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON7_ITEMS, encounterPool: DUNGEON6_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 7.',
  },
  DUNGEON8_MAP: {
    id: 'DUNGEON8_MAP', map: DUNGEON8_MAP, displayName: 'South Ruins \u2014 The Drowned Chamber', region: 'South Ruins',
    type: 'dungeon', lightingProfile:'dark', items: DUNGEON8_ITEMS, encounterPool: DUNGEON8_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 8.',
  },
  DUNGEON8_WEST_MAP: {
    id: 'DUNGEON8_WEST_MAP', map: DUNGEON8_WEST_MAP, displayName: 'South Ruins \u2014 West Passage', region: 'South Ruins',
    type: 'dungeon', lightingArrivalNotice:'south_ruins_unexplained', items: DUNGEON8_WEST_ITEMS, encounterPool: DUNGEON_HORROR_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 9.',
  },
  DUNGEON8_EAST_MAP: {
    id: 'DUNGEON8_EAST_MAP', map: DUNGEON8_EAST_MAP, displayName: 'South Ruins \u2014 East Passage', region: 'South Ruins',
    type: 'dungeon', lightingArrivalNotice:'south_ruins_unexplained', items: DUNGEON8_EAST_ITEMS, encounterPool: DUNGEON_HORROR_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 10.',
  },
  DUNGEON8_WEST_LOWER_MAP: {
    id: 'DUNGEON8_WEST_LOWER_MAP', map: DUNGEON8_WEST_LOWER_MAP, displayName: 'South Ruins \u2014 West Passage, Below', region: 'South Ruins',
    type: 'dungeon', lightingArrivalNotice:'south_ruins_unexplained', items: [], encounterPool: DUNGEON_HORROR_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 11. One raw chamber below the West Horror Branch, reached by the tendon descent.',
  },
  DUNGEON8_EAST_LOWER_MAP: {
    id: 'DUNGEON8_EAST_LOWER_MAP', map: DUNGEON8_EAST_LOWER_MAP, displayName: 'South Ruins \u2014 East Passage, Below', region: 'South Ruins',
    type: 'dungeon', lightingArrivalNotice:'south_ruins_unexplained', items: [], encounterPool: DUNGEON_HORROR_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 12. One raw chamber below the East Horror Branch, reached by the tendon descent.',
  },
  DUNGEON8_WEST_LOWER2_MAP: {
    id: 'DUNGEON8_WEST_LOWER2_MAP', map: DUNGEON8_WEST_LOWER2_MAP, displayName: 'South Ruins \u2014 West Passage, Deeper', region: 'South Ruins',
    type: 'dungeon', lightingArrivalNotice:'south_ruins_unexplained', items: [], encounterPool: DUNGEON_HORROR_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 13. Two raw chambers below the West Horror Branch, reached by a second tendon descent.',
  },
  DUNGEON8_EAST_LOWER2_MAP: {
    id: 'DUNGEON8_EAST_LOWER2_MAP', map: DUNGEON8_EAST_LOWER2_MAP, displayName: 'South Ruins \u2014 East Passage, Deeper', region: 'South Ruins',
    type: 'dungeon', lightingArrivalNotice:'south_ruins_unexplained', items: [], encounterPool: DUNGEON_HORROR_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'dungeonFloor 14. Two raw chambers below the East Horror Branch, reached by a second tendon descent.',
  },
  DUNGEON8_EAST_SECRET_MAP: {
    id: 'DUNGEON8_EAST_SECRET_MAP', map: DUNGEON8_EAST_SECRET_MAP, displayName: 'South Ruins \u2014 Hidden Vault', region: 'South Ruins',
    type: 'dungeon', lightingArrivalNotice:'south_ruins_unexplained', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true, notes: 'dungeonFloor 15. Concealed treasure vault reached only through the disguised wall at DUNGEON8_EAST_LOWER2_MAP (r8 c1). Deliberately encounter-free; holds the secret EvadeAll chest.',
  },

  // ── Calwick ────────────────────────────────────────────────────────────────
  TOWN_MAP: {
    id: 'TOWN_MAP', map: TOWN_MAP, displayName: 'Calwick', region: 'Calwick',
    type: 'town', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  INN_MAP: {
    id: 'INN_MAP', map: INN_MAP, displayName: 'Inn', region: 'Calwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  OFFICE_MAP: {
    id: 'OFFICE_MAP', map: OFFICE_MAP, displayName: 'Office', region: 'Calwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  SCHOOL_MAP: {
    id: 'SCHOOL_MAP', map: SCHOOL_MAP, displayName: 'West Calwick School', region: 'Calwick',
    type: 'interior', items: SCHOOL_ITEMS, encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  APARTMENT_CORRIDOR_MAP: {
    id: 'APARTMENT_CORRIDOR_MAP', map: APARTMENT_CORRIDOR_MAP, displayName: 'East Calwick Apartments', region: 'Calwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  SMALL_APARTMENT_MAP: {
    id: 'SMALL_APARTMENT_MAP', map: SMALL_APARTMENT_MAP, displayName: 'Apartment', region: 'Calwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  EAST_TOWN_MAP: {
    id: 'EAST_TOWN_MAP', map: EAST_TOWN_MAP, displayName: 'Calwick East Side', region: 'Calwick',
    type: 'town', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  WEST_TOWN_MAP: {
    id: 'WEST_TOWN_MAP', map: WEST_TOWN_MAP, displayName: 'Calwick West Side', region: 'Calwick',
    type: 'town', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  HOUSE_INTERIOR_MAP: {
    id: 'HOUSE_INTERIOR_MAP', map: HOUSE_INTERIOR_MAP, displayName: 'House', region: 'Calwick',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },

  // ── East Sluice ────────────────────────────────────────────────────────────
  SLUICE_MAP: {
    id: 'SLUICE_MAP', map: SLUICE_MAP, displayName: 'East Sluice', region: 'East Sluice',
    type: 'dungeon', items: SLUICE_ITEMS, encounterPool: SLUICE_TOP_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
    notes: 'sluiceFloor 1. Pool selection at runtime still branches on inSluice/sluiceFloor (combat.js), not this metadata entry; this encounterPool mirrors it for reference. The top floor deliberately draws a gentle overworld-tier pool (SLUICE_TOP_ENEMY_TEMPLATES — Marsh Wisp + Sluice Slime, as easy as the Verdant Vale) since it is likely the player’s first fights; floors 2-3 spike to SLUICE_ENEMY_TEMPLATES.',
  },
  SLUICE_LEVEL2_MAP: {
    id: 'SLUICE_LEVEL2_MAP', map: SLUICE_LEVEL2_MAP, displayName: 'East Sluice \u2014 Lower Works', region: 'East Sluice',
    type: 'dungeon', items: SLUICE_LEVEL2_ITEMS, encounterPool: SLUICE_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'sluiceFloor 2.',
  },
  SLUICE_LEVEL3_MAP: {
    id: 'SLUICE_LEVEL3_MAP', map: SLUICE_LEVEL3_MAP, displayName: 'East Sluice \u2014 Deep Works', region: 'East Sluice',
    type: 'dungeon', items: SLUICE_LEVEL3_ITEMS, encounterPool: SLUICE_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true, notes: 'sluiceFloor 3.',
  },
  SLUICE_SECRET_MAP: {
    id: 'SLUICE_SECRET_MAP', map: SLUICE_SECRET_MAP, displayName: 'East Sluice \u2014 Sealed Room', region: 'East Sluice',
    type: 'dungeon', items: SLUICE_SECRET_ITEMS, encounterPool: SLUICE_SECRET_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
    notes: 'sluiceFloor 4 -- the sealed room behind the Deep Works false walls (L3 r7 c12-c13 -> SLUICE_SECRET_ENTRANCE). Encounter rate is overridden at runtime to SLUICE_SECRET_ENCOUNTER_CHANCE (1/64) via inSluiceSealedRoom() (movement.js); the pool here IS what the runtime inSluice branch selects on this map (combat.js).',
  },

  TRAVELLERS_RISE_CAMP_MAP: {
    id: 'TRAVELLERS_RISE_CAMP_MAP', map: TRAVELLERS_RISE_CAMP_MAP,
    displayName: 'Travellers’ Rise — Campsite', region: 'Eastern Fens',
    type: 'special', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'Enemy-free screened rest site formerly occupied by the ambushers. One deliberate campfire night follows rest agreement.',
  },

  DREAM_MAP: {
    id: 'DREAM_MAP', map: DREAM_MAP, displayName: '???', region: 'Dream',
    type: 'special', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: false,
    notes: 'The weekly strange-dream space (all white). Entered/left only via enterDream()/exitDream() while resting; unreachable by walking, no NPCs, no items. allowSave false is documentation -- the menu cannot open during the dream dialogue anyway.',
  },
  BETHANY_GUEST_ROOM_MAP: {
    id: 'BETHANY_GUEST_ROOM_MAP', map: BETHANY_GUEST_ROOM_MAP,
    displayName: 'Bethany — Guest House', region: 'Bethany',
    type: 'special', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: false,
    notes: 'Finest guest-house room for Sera and Liora. The opening cutaway enables transient Sera-only bedroom, courtyard and breakfast movement, four repeatable bedroom interactions, a courtyard rendezvous and a contained pre-battle beetle confrontation before the infirmary handoff; it has no items, NPC registry entries, save access, or debug-warp destination.',
  },

  // ── Special vaults/chambers ────────────────────────────────────────────────
  MIRE_VAULT_MAP: {
    id: 'MIRE_VAULT_MAP', map: MIRE_VAULT_MAP, displayName: 'Mirethyst\u2019s Vault', region: 'Thornmere',
    type: 'dungeon', items: MIRE_VAULT_ITEMS, encounterPool: MIRE_VAULT_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: true,
    notes: 'Pool selection at runtime still branches on inMireVault (combat.js), not this metadata entry.',
  },
  TAKOMO_MAP: {
    id: 'TAKOMO_MAP', map: TAKOMO_MAP, displayName: 'Takomo\u2019s Chamber', region: 'Thornmere',
    type: 'special', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'Boss chamber -- Takomo is a scripted fight, not a random-pool encounter (inTakomo is excluded from the random-encounter check in movement.js).',
  },
  HAMLET_INTERIOR_MAP: {
    id: 'HAMLET_INTERIOR_MAP', map: HAMLET_INTERIOR_MAP, displayName: 'The Falls', region: 'Thornmere',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
  FEN_BREWERY_MAP: {
    id: 'FEN_BREWERY_MAP', map: FEN_BREWERY_MAP, displayName: 'Wend Brewery', region: 'Thornmere',
    type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
  },
};

// ── Mornay town registration ───────────────────────────────────────────────
// Discrete town screens share the topology in content/maps/mornay-maps.js.
// Population, doors and services use the Mornay content authorities; town
// exteriors remain free of random encounters.
for (const def of MORNAY_TOWN_LAYOUT) {
  MAP_CATALOG[def.id] = {
    id: def.id,
    map: MORNAY_EXTERIOR_MAPS[def.id],
    displayName: def.displayName,
    region: 'Mornay',
    type: 'town',
    items: [],
    encounterPool: null,
    allowRandomEncounters: false,
    allowSave: true,
    notes: 'Mornay ' + def.district + ' district. Reserved future footprints: ' + def.reserves.join(', ') + '. Berths remain inactive.',
  };
}

for (const def of THIRD_LOCK_MAPS) {
  MAP_CATALOG[def.id]={id:def.id,map:def.map,displayName:def.name,region:'Great Fen',
    type:def.interior?'interior':'town',items:[],encounterPool:null,allowRandomEncounters:false,allowSave:true};
}

for (const b of MORNAY_BUILDINGS) {
  MAP_CATALOG[b.mapId] = {
    id: b.mapId, map: MORNAY_INTERIOR_MAPS[b.mapId], displayName: b.name,
    region: 'Mornay', type: 'interior', items: [], encounterPool: null,
    allowRandomEncounters: false, allowSave: true,
    notes: 'Mornay discrete room; door and return authority: MORNAY_BUILDINGS.'
  };
}

// The 24 additional Sunken Gallery rooms (maps.js's 5×5 grid) all share the
// entrance hall's encounter/save profile, but opt into darkness: North Basin, the
// same Pale Drowned / Silt Hag encounter pool, no items, and no saving. Added
// as ordinary catalog entries in a loop (rather than 24 near-identical literals)
// BEFORE the compatibility views are derived, so they appear in MAP_REGISTRY /
// MAP_METADATA and the reverse index exactly like any authored map.
for (const cell of window.SUNKEN_GALLERY_GRID_CELLS) {
  const id = 'SUNKEN_GALLERY_' + cell;
  MAP_CATALOG[id] = {
    id: id, map: window[id], displayName: 'Sunken Gallery', region: 'North Basin',
    type: 'dungeon', lightingProfile:'dark', items: [], encounterPool: SUNKEN_GALLERY_ENEMY_TEMPLATES,
    allowRandomEncounters: true, allowSave: false,
    // Same Gallery location MODE as the entrance hall — so the EDGE_TRANSITIONS
    // seams joining these rooms continue inSunkenGallery (see tryEdgeTransition()).
    locationMode: 'inSunkenGallery',
    notes: 'One of the 24 blank rooms of the Sunken Gallery 5×5 grid (maps.js). GALLERY_FLOOR/GALLERY_WALL only, no other elements yet. Joined to its neighbours by EDGE_TRANSITIONS; shares the entrance hall’s encounter pool and allowSave: false.',
  };
}
// A blank far-corner room holds the single trap-potion sparkle — examining it
// springs the scripted Mimic Potion fight (see content/maps/north-basin-maps.js
// and combat.js). It lives in R0C3 (top row, one room in from the R0C4 corner):
// R0C4 itself carries the submerged-stair inspect, and the trap must be the ONLY
// sparkle in its room so it can't be mistaken for a real find. R0C3 is otherwise
// blank GALLERY_FLOOR/GALLERY_WALL. Targeted override of the generic blank-room
// record above; runs BEFORE the pickup registry is built below, so the sparkle
// registers normally.
MAP_CATALOG['SUNKEN_GALLERY_R0C3'].items = SUNKEN_GALLERY_MIMIC_ITEMS;
MAP_CATALOG['SUNKEN_GALLERY_R0C3'].notes = 'A blank room near the far corner of the Sunken Gallery 5×5 grid (maps.js), top row one in from the R0C4 corner. No inspect features of its own — it holds only one examine-only trap-potion sparkle (mid-room) that springs the scripted Mimic Potion fight, deliberately the sole sparkle in the room. Shares the entrance hall’s encounter pool and allowSave: false.';
for (const def of MAINLAND_REGIONAL_CHUNK_DEFINITIONS)
  MAP_CATALOG[def.mapId] = _regionalChunkCatalogEntry(def.mapId);
for (const def of FEN_RUIN_REGIONAL_CHUNK_DEFINITIONS)
  MAP_CATALOG[def.mapId] = _regionalChunkCatalogEntry(def.mapId);
for(const def of SHINGLE_CAVE_MAPS) MAP_CATALOG[def.id]={id:def.id,map:def.map,displayName:def.name,region:'Shingle Headlands',type:'interior',lightingProfile:'dark',items:[],encounterPool:def.quiet?null:SHINGLE_ENEMY_TEMPLATES,allowRandomEncounters:!def.quiet,allowSave:true,...(!def.optional&&!def.quiet?{encountersUntilFlag:'lantern_passage_clear'}:{})};
for(const def of LANTERN_MAPS) MAP_CATALOG[def.id]={id:def.id,map:def.map,displayName:def.name,region:'Shingle Headlands',type:def.indoor?'interior':'outdoor',items:[],encounterPool:null,allowRandomEncounters:false,allowSave:true};
MAP_CATALOG[FEN_LOGGERS_HUT.id]={
  id:FEN_LOGGERS_HUT.id,map:FEN_LOGGERS_HUT.map,displayName:'Abandoned Logger’s Hut',region:'Great Fen',type:'interior',
  items:[],encounterPool:FEN_LOGGERS_HUT.pool,allowRandomEncounters:true,allowSave:true
};
for(const def of ESTATE_MAPS) MAP_CATALOG[def.id]={
  id:def.id,map:def.map,displayName:def.name,region:'Wetwoods',type:def.key==='DRIVE'?'outdoor':'interior',
  items:[],encounterPool:null,allowRandomEncounters:false,allowSave:true
};
for(const def of GREYBANK_MAPS) MAP_CATALOG[def.id]={id:def.id,map:def.map,displayName:def.name,region:'CHAMBERI RIVER',type:def.id==='GREYBANK_YARD_MAP'?'outdoor':'interior',items:[],encounterPool:null,allowRandomEncounters:false,allowSave:true};
for (const def of FEN_CAVE_MAPS)
  MAP_CATALOG[def.id] = {id:def.id,map:def.map,displayName:def.name,region:'Great Fen',
    type:'interior',lightingProfile:'dark',items:[],encounterPool:null,allowRandomEncounters:false,allowSave:true};
for(const def of SOUTH_DEPTH_MAPS) MAP_CATALOG[def.id]={id:def.id,map:def.map,displayName:def.name,region:'South Ruins',type:'dungeon',lightingArrivalNotice:'south_ruins_unexplained',items:[],encounterPool:def.vault?null:SOUTH_DEPTH_POOLS[Math.floor((def.level-1)/2)],allowRandomEncounters:!def.vault,allowSave:true};
window.MAP_CATALOG = MAP_CATALOG;

// ─── Derived compatibility views + canonical helpers ─────────────────────────
// MAP_CATALOG (above) is the sole authored source. The two legacy tables are now
// GENERATED from it (never authored independently), so they cannot drift:
//   • MAP_METADATA is an ALIAS of the catalog (same objects) — existing metadata
//     consumers keep working unchanged during the incremental migration.
//   • MAP_REGISTRY is generated as { id, label: displayName, map } — its label is
//     now always the canonical displayName, and its id is always the canonical
//     key (no more competing lowercase Drenwick ids).
const MAP_METADATA = MAP_CATALOG;
window.MAP_METADATA = MAP_METADATA;

const MAP_REGISTRY = {};
for (const _id of Object.keys(MAP_CATALOG)) {
  const _e = MAP_CATALOG[_id];
  MAP_REGISTRY[_id] = { id: _id, label: _e.displayName, map: _e.map };
}
window.MAP_REGISTRY = MAP_REGISTRY;

// Reverse index (map array reference → canonical id), built once so lookups are
// O(1) rather than scanning the catalog on every call.
const _MAP_REF_TO_ID = new Map();
for (const _id of Object.keys(MAP_CATALOG)) _MAP_REF_TO_ID.set(MAP_CATALOG[_id].map, _id);

// Canonical helpers. Unknown ids/refs return null (never a silent fallback).
function mapIdForRef(mapRef)  { return (mapRef && _MAP_REF_TO_ID.has(mapRef)) ? _MAP_REF_TO_ID.get(mapRef) : null; }
function mapEntryForId(mapId) { return (typeof mapId === 'string' && Object.prototype.hasOwnProperty.call(MAP_CATALOG, mapId)) ? MAP_CATALOG[mapId] : null; }
function mapRefForId(mapId)   { const e = mapEntryForId(mapId); return e ? e.map : null; }
window.mapIdForRef  = mapIdForRef;
window.mapEntryForId = mapEntryForId;
window.mapRefForId  = mapRefForId;

// Deprecated compatibility alias for the old resolver name (returns the canonical
// id for a map-array reference). Retained for console tooling / not-yet-migrated
// callers; new code should use mapIdForRef().
function mapRegistryId(mapRef) { return mapIdForRef(mapRef); }
window.mapRegistryId = mapRegistryId;

// ─── REGIONAL_LAYOUT: continuous-overworld chunk placement (prework) ──────────
// Behaviour-neutral prework for a FUTURE *continuous* overworld. It changes no
// runtime behaviour today: nothing here is consulted by rendering, movement,
// saves, encounters, or transitions -- it only DESCRIBES where the principal
// wilderness maps sit relative to one another, so later work (and the seam-
// readiness audit) has one authoritative place to read that layout from.
//
// This is a SEPARATE authority from MAP_CATALOG, and does not overlap it:
//   • MAP_CATALOG owns map IDENTITY  -- which physical maps exist, their arrays,
//     display names, types, encounter pools. It stays the sole such authority.
//   • REGIONAL_LAYOUT owns map GEOMETRY -- where each principal wilderness map
//     sits on a single continuous integer chunk grid. It references MAP_CATALOG
//     ids; it never redefines a map.
// It is ALSO distinct from the logical content-location-key namespace
// (currentContentLocationKey(), movement.js): those keys ('west', 'house:<id>',
// 'drenwick_civic', …) label shared physical grids for gameplay, and are not
// physical map ids or chunk coordinates. The three namespaces stay separate.
//
// One region, 'overworld', holds the principal connected wilderness. Its chunk
// coordinates were DERIVED from the game's own current transitions -- the broad
// EDGE_TRANSITIONS crossings (world-transitions.js) plus the single-tile world
// crossings in movement.js -- not invented. East is +chunkX, south is +chunkY
// (matching the game's tile axes), and every one of the 16 outdoor↔outdoor
// adjacencies the game currently defines places CONSISTENTLY on this grid with
// no contradiction (a strong signal the topology is right; the seam audit
// re-derives and reports it). Each chunk is exactly COLS×ROWS tiles (16×15) --
// verified against every placed map's array in validateRegionalLayout()
// (validation.js), not assumed here.
//
// Region-world coordinates are per-region tile coordinates:
//   worldX = chunkX*COLS + localX,  worldY = chunkY*ROWS + localY.
//
// Deliberately EXCLUDED, kept OFF the continuous grid (per the prework brief):
// the hidden Briar Warden meadow (MEADOW_MAP) and every other pocket/special
// map, plus all town, interior, bridge, and dungeon maps. Those remain separate
// maps reached by point/gate transitions; the seam audit reports any wilderness
// edge that leads to one as "outside the region / pocket".
// Region-level metadata (id + display name). Chunk placements are DERIVED from
// REGIONAL_CHUNK_CATALOG (the single authority), in its authored order — there is
// no second authored placement list. A placement occupies one COLS×ROWS chunk;
// gaps (unplaced chunks inside a region's bounding box) are a real, tested case —
// tileAtWorld() reads them as REGION_VOID_TILE.
const _REGION_META = {
  overworld: { id: 'overworld', displayName: 'Verdant Vale Overworld' },
};
const REGIONAL_LAYOUT = (function () {
  const out = {};
  for (const rid of Object.keys(_REGION_META)) out[rid] = { id: _REGION_META[rid].id, displayName: _REGION_META[rid].displayName, placements: [] };
  for (const r of Object.values(REGIONAL_CHUNK_CATALOG)) {
    if (!out[r.regionId]) out[r.regionId] = { id: r.regionId, displayName: r.regionId, placements: [] };
    out[r.regionId].placements.push({ mapId: r.mapId, chunkX: r.chunkX, chunkY: r.chunkY });
  }
  return out;
})();
window.REGIONAL_LAYOUT = REGIONAL_LAYOUT;

// Documented void result for tileAtWorld(): any region-world coordinate that is
// out of range, negative, or inside the region's bounding box but on an UNPLACED
// chunk reads as this sentinel. It is never a real tile id (every real tile id is
// a non-negative integer), so callers can test `=== REGION_VOID_TILE` safely.
const REGION_VOID_TILE = -1;
window.REGION_VOID_TILE = REGION_VOID_TILE;

// Derived reverse indexes -- built ONCE from REGIONAL_LAYOUT, never authored
// independently (mirroring how MAP_REGISTRY / _MAP_REF_TO_ID derive from
// MAP_CATALOG, so they cannot drift): one maps a physical map id to its
// placement; the other maps a region+chunk coordinate to the map id there.
const _MAP_ID_TO_PLACEMENT = new Map(); // mapId -> { regionId, mapId, chunkX, chunkY }
const _CHUNK_TO_MAP_ID     = new Map(); // 'regionId:cx,cy' -> mapId
function _chunkKey(regionId, cx, cy) { return regionId + ':' + cx + ',' + cy; }
for (const _regionId of Object.keys(REGIONAL_LAYOUT)) {
  for (const _p of REGIONAL_LAYOUT[_regionId].placements) {
    const _placement = { regionId: _regionId, mapId: _p.mapId, chunkX: _p.chunkX, chunkY: _p.chunkY };
    _MAP_ID_TO_PLACEMENT.set(_p.mapId, _placement);
    _CHUNK_TO_MAP_ID.set(_chunkKey(_regionId, _p.chunkX, _p.chunkY), _p.mapId);
  }
}

// ── Side-effect-free layout helpers ──────────────────────────────────────────
// Pure lookups / coordinate math over the derived indexes; none read or write
// player/activeMap/runtime state. Unknown ids/coords return null (never a silent
// fallback) -- the same contract as mapEntryForId()/mapIdForRef(). COLS/ROWS are
// read at call time (defined in state.js, which loads after this file).

// map id -> its placement { regionId, mapId, chunkX, chunkY }, or null.
function regionPlacementForMapId(mapId) {
  return _MAP_ID_TO_PLACEMENT.has(mapId) ? _MAP_ID_TO_PLACEMENT.get(mapId) : null;
}
// regionId + chunk coordinate -> the physical map id there, or null if unplaced.
function mapIdForChunk(regionId, chunkX, chunkY) {
  const k = _chunkKey(regionId, chunkX, chunkY);
  return _CHUNK_TO_MAP_ID.has(k) ? _CHUNK_TO_MAP_ID.get(k) : null;
}
// map-local (tile) coordinate -> region-world (tile) coordinate.
// { regionId, worldX, worldY }, or null if the map isn't placed in any region.
function localToWorld(mapId, localX, localY) {
  const p = regionPlacementForMapId(mapId);
  if (!p) return null;
  return { regionId: p.regionId, worldX: p.chunkX * COLS + localX, worldY: p.chunkY * ROWS + localY };
}
// region-world (tile) coordinate -> the map id + local coordinate there.
// { mapId, chunkX, chunkY, localX, localY }, or null if no chunk is placed there
// (unknown regionId, out of range, or a gap in the bounding box). Negative
// coordinates are valid wherever a chunk is placed (the region can extend north/
// west of the origin); they only return null when that coordinate is unplaced.
function worldToLocal(regionId, worldX, worldY) {
  if (!REGIONAL_LAYOUT[regionId]) return null;
  const chunkX = Math.floor(worldX / COLS), chunkY = Math.floor(worldY / ROWS);
  const mapId = mapIdForChunk(regionId, chunkX, chunkY);
  if (!mapId) return null;
  return { mapId, chunkX, chunkY, localX: worldX - chunkX * COLS, localY: worldY - chunkY * ROWS };
}
// Reads the tile id at a region-world coordinate. Missing chunk / out of range /
// negative -> REGION_VOID_TILE (documented void), never a throw or a wrong tile.
function tileAtWorld(regionId, worldX, worldY) {
  const loc = worldToLocal(regionId, worldX, worldY);
  if (!loc) return REGION_VOID_TILE;
  const map = mapRefForId(loc.mapId);
  if (!map || !map[loc.localY] || map[loc.localY][loc.localX] === undefined) return REGION_VOID_TILE;
  return map[loc.localY][loc.localX];
}
window.regionPlacementForMapId = regionPlacementForMapId;
window.mapIdForChunk        = mapIdForChunk;
window.localToWorld         = localToWorld;
window.worldToLocal         = worldToLocal;
window.tileAtWorld          = tileAtWorld;

// ─── Outdoor content-location-key authority (physical map id -> logical key) ──
// The SINGLE declarative source of the logical content-location key for each of
// the 15 region-placed OUTDOOR maps. currentContentLocationKey() (movement.js)
// CONSUMES this for neutral outdoor locations, so there is no second,
// independently-maintained mapping. Physical map ids and content-location keys
// are DISTINCT namespaces — do not assume equality. MAP / MAP5 / RODDON_WAY_MAP
// intentionally SHARE the 'overworld' key (they have no distinct per-map key
// today); a shared key is "ambiguous" for neighbouring-NPC attribution (grouped
// in continuous-content.js). This is pure data + a pure lookup: nothing here (or
// its consumers) ever assigns activeMap/player/location state to resolve a key.
// DERIVED from REGIONAL_CHUNK_CATALOG (each record's contentKey), in authored
// order — no second authored content-key table. (MAP / MAP5 / RODDON_WAY_MAP
// intentionally share 'overworld'; distinct namespaces from the physical mapId.)
// Binding edits invalidate derived ownership indexes in O(1). Reads retain the
// existing plain-object contract; this revision is transient metadata, not state
// saved with a game. Track set/delete/defineProperty so debug/test authoring cannot
// leave a previously unique key incorrectly cached after an ambiguity change.
let _OUTDOOR_CONTENT_KEYS_REVISION = 0;
const OUTDOOR_CONTENT_KEYS = new Proxy(Object.fromEntries(
  Object.values(REGIONAL_CHUNK_CATALOG).map((r) => [r.mapId, r.contentKey])
), {
  set(target, key, value) {
    const changed = Reflect.set(target, key, value);
    if (changed) _OUTDOOR_CONTENT_KEYS_REVISION++;
    return changed;
  },
  deleteProperty(target, key) {
    const changed = Reflect.deleteProperty(target, key);
    if (changed) _OUTDOOR_CONTENT_KEYS_REVISION++;
    return changed;
  },
  defineProperty(target, key, descriptor) {
    const changed = Reflect.defineProperty(target, key, descriptor);
    if (changed) _OUTDOOR_CONTENT_KEYS_REVISION++;
    return changed;
  },
});
// Physical outdoor map id -> its logical content-location key, or null if the id
// is not a bound outdoor map. Pure O(1) lookup — never probes runtime state.
function outdoorContentKeyForMapId(mapId) {
  return (typeof mapId === 'string' && Object.prototype.hasOwnProperty.call(OUTDOOR_CONTENT_KEYS, mapId))
    ? OUTDOOR_CONTENT_KEYS[mapId] : null;
}
window.OUTDOOR_CONTENT_KEYS      = OUTDOOR_CONTENT_KEYS;
window.outdoorContentKeyForMapId = outdoorContentKeyForMapId;

// ─── Regional presentation mode (declarative, catalog-driven) ────────────────
// A placed regional outdoor map presents either in the scrolling CONTINUOUS world
// or as a fixed 'legacy_screen' (single-map, non-scrolling) even while the session
// Continuous View toggle is on. The MAP_CATALOG entry's optional
// `regionalPresentation` is the SOLE authority; the default for a placed regional
// outdoor map is 'continuous'. There is no second authored list of legacy maps and
// no scattered `mapId === 'MAP'` presentation checks — every consumer reads this
// resolver. Unrecognized authored values are caught by validateGameData().
const REGIONAL_PRESENTATION_MODES = Object.freeze({ continuous: true, legacy_screen: true });
function regionalPresentationForMapId(mapId) {
  const p = (typeof regionPlacementForMapId === 'function') ? regionPlacementForMapId(mapId) : null;
  if (!p) return null;                                  // not a placed regional map -> no presentation mode
  const e = (typeof mapEntryForId === 'function') ? mapEntryForId(mapId) : null;
  const mode = e ? e.regionalPresentation : undefined;
  if (mode === undefined || mode === null) return 'continuous';   // default
  return mode;                                          // authored value (validation ensures it is recognized)
}
// Strict runtime predicate: true ONLY for a placed regional map authored exactly
// 'legacy_screen'. Any other/unknown value is NOT treated as legacy at runtime.
function isLegacyScreenMap(mapId) { return regionalPresentationForMapId(mapId) === 'legacy_screen'; }
// Declarative continuous-camera policy for a placed regional map: the legacy_screen
// chunk it must keep off-screen and the SIDE the viewport stays on. Authored on the
// chunk definition (legacyCameraExclusion), resolved here from REGIONAL_CHUNK_CATALOG.
// Returns { mapId, side } or null. The one place the camera reads its exclusion policy.
function legacyCameraExclusionForMapId(mapId) {
  const r = (typeof REGIONAL_CHUNK_CATALOG !== 'undefined') ? REGIONAL_CHUNK_CATALOG[mapId] : undefined;
  return (r && r.legacyCameraExclusion) ? r.legacyCameraExclusion : null;
}
window.legacyCameraExclusionForMapId = legacyCameraExclusionForMapId;
window.REGIONAL_PRESENTATION_MODES = REGIONAL_PRESENTATION_MODES;
window.regionalPresentationForMapId = regionalPresentationForMapId;
window.isLegacyScreenMap           = isLegacyScreenMap;

// ─── Stable-ID registries (#4): world pickups + openable chests ──────────────
// Immutable-ID policy: every persistent placed pickup and every openable chest
// carries an authored, immutable `id` (`pickup_<snake>` / `chest_<snake>`, lower
// snake case). IDs are developer-facing, never derived at runtime from array
// index / coordinates / display name / registry order, and travel ON the object
// so reordering or moving it never changes its id. Version-3 saves record
// COLLECTED pickup ids and OPENED chest ids — never array positions or per-chest
// fields — so adding or reordering a pickup/chest never changes an existing
// save's meaning. Once an id has shipped in a save it must never be renamed or
// reused for a different entity without an explicit save migration.

// Pickup registry — discovered from MAP_METADATA.items (the authoritative
// per-map content list), keyed by each pickup's immutable id. Deduped by object
// identity, so an array reachable under two names (DUNGEON3_ITEMS ===
// DUNGEON3_TC_ITEMS) or via two metadata keys registers once. Shops, inventory
// definitions (ITEM_REGISTRY), chest rewards and combat items are never here.
const PICKUP_REGISTRY = {};
const PICKUP_REGISTRY_DUP_IDS = [];
(function buildPickupRegistry() {
  const seen = new Set();
  for (const key of Object.keys(MAP_METADATA)) {
    const items = MAP_METADATA[key].items;
    if (!Array.isArray(items)) continue;
    for (const p of items) {
      if (!p || typeof p !== 'object' || seen.has(p)) continue;
      seen.add(p);                                    // same object via >1 path: once
      if (typeof p.id !== 'string' || !p.id) continue; // missing id: validateGameData flags it
      if (PICKUP_REGISTRY[p.id] && PICKUP_REGISTRY[p.id] !== p) PICKUP_REGISTRY_DUP_IDS.push(p.id);
      else PICKUP_REGISTRY[p.id] = p;
    }
  }
})();
// Canonical sorted, duplicate-free id order for deterministic save/validation.
const PICKUP_REGISTRY_IDS = Object.keys(PICKUP_REGISTRY).sort();

// Openable-chest registry — every ordinary chest whose persistent state is a
// boolean `.opened`. Add a new openable chest by giving it an `id` and listing
// it here (one obvious registration path). Nonstandard persistence — the
// player-house stored-gold container (a value, not opened/closed), dresser
// `.looted`, sparkle `.taken` — is deliberately NOT here and keeps its own field.
// The collection chest's lid holds the crossing arm up once it opens.
const RIDGE_TOLL_CHEST = {id:'chest_ridge_toll',mapId:'MAINLAND_C24R8_MAP',x:464,y:16,opened:false};
const RIDGE_SUPPLY_CHEST = {id:'chest_ridge_supply',mapId:'MAINLAND_C24R8_MAP',x:240,y:272,opened:false};
const OPENABLE_CHESTS = [
  RIDGE_TOLL_CHEST, RIDGE_SUPPLY_CHEST,
  ...SOUTH_DEPTH_CHESTS,
  DUNGEON_CHEST, DUNGEON_ALCOVE_CHEST, SLUICE_CHEST, SLUICE_LEVEL2_CHEST,
  SLUICE_SECRET_CHEST, SLUICE_LEVEL3_CHEST, SLUICE_DEEP_CHEST, CAT_ARMOR_CHEST, MEADOW_CHEST,
  RESERVOIR_BALANCE_CACHE,
  SUNKEN_GALLERY_CHEST, DUNGEON8_WEST_DEEP_CHEST, DUNGEON8_EAST_SECRET_CHEST, DUNGEON8_EAST_SECRET_BOMB_CHEST,
];
const CHEST_REGISTRY = {};
const CHEST_REGISTRY_DUP_IDS = [];
for (const c of OPENABLE_CHESTS) {
  if (!c || typeof c.id !== 'string' || !c.id) continue;
  if (CHEST_REGISTRY[c.id] && CHEST_REGISTRY[c.id] !== c) CHEST_REGISTRY_DUP_IDS.push(c.id);
  else CHEST_REGISTRY[c.id] = c;
}
const CHEST_REGISTRY_IDS = Object.keys(CHEST_REGISTRY).sort();

window.PICKUP_REGISTRY         = PICKUP_REGISTRY;
window.PICKUP_REGISTRY_IDS     = PICKUP_REGISTRY_IDS;
window.PICKUP_REGISTRY_DUP_IDS = PICKUP_REGISTRY_DUP_IDS;
window.OPENABLE_CHESTS         = OPENABLE_CHESTS;
window.CHEST_REGISTRY          = CHEST_REGISTRY;
window.CHEST_REGISTRY_IDS      = CHEST_REGISTRY_IDS;
window.CHEST_REGISTRY_DUP_IDS  = CHEST_REGISTRY_DUP_IDS;
