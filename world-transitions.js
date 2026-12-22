'use strict';

// world-transitions.js — all enter*/exit*/ascend*/descend* functions that move
// the player between maps: dungeon floors, floor-3 sub-rooms, guard posts,
// the bridge checkpoint, smugglers' fort, Mirethyst's Vault, the fen brewery,
// Falls hamlet, and town/building/house transitions.
//
// Every normal runtime location change goes through ONE boundary,
// transitionToLocation() (below): it validates the whole destination, resets
// all location state to neutral, applies the destination's explicit overrides,
// changes the map, places+faces the player, and applies cooldown. The wrapper
// functions keep only their story/quest/dialogue/return-context side effects.

// ─── Location-state binding registry (#5) ────────────────────────────────────
// ONE authoritative list of the mutable fields that define runtime LOCATION
// context — which area/map "mode" the player is in. Each binding owns a stable
// key, a neutral default, and get/set closures over the state.js `let` that
// holds it. resetLocationState() returns every field to neutral; the canonical
// transitionToLocation() then layers a destination's explicit non-neutral
// overrides on top. Debug warp and the transition-audit reset use THIS list, so
// there are no more hand-copied flag lists that silently forget a field (which
// is exactly how inBasinChamber / inSunkenGallery were once missed).
//
// NOT included: persistent story/quest flags that merely sit near location
// fields in save.js (e.g. dilemma_voss) — those are not location context and a
// transition must never reset them. houseReturnPos IS included (the house-exit
// return coordinate); its neutral is a fresh {x:0,y:0} (never null — saveGame()
// reads houseReturnPos.x/.y unconditionally).
const LOCATION_STATE_BINDINGS = [
  { key: 'inDungeon',           neutral: false, get: () => inDungeon,           set: (v) => { inDungeon = v; } },
  { key: 'dungeonFloor',        neutral: 1,     get: () => dungeonFloor,        set: (v) => { dungeonFloor = v; } },
  { key: 'inDungeonEntrance',   neutral: false, get: () => inDungeonEntrance,   set: (v) => { inDungeonEntrance = v; } },
  { key: 'inTown',              neutral: false, get: () => inTown,              set: (v) => { inTown = v; } },
  { key: 'currentTownId',       neutral: null,  get: () => currentTownId,       set: (v) => { currentTownId = v; } },
  { key: 'townBuilding',        neutral: null,  get: () => townBuilding,        set: (v) => { townBuilding = v; } },
  { key: 'currentHouseId',      neutral: null,  get: () => currentHouseId,      set: (v) => { currentHouseId = v; } },
  { key: 'houseSourceMap',      neutral: null,  get: () => houseSourceMap,      set: (v) => { houseSourceMap = v; }, persist: { saveKey: 'houseSourceMapId', kind: 'mapRef' } },
  { key: 'houseSourceBuilding', neutral: null,  get: () => houseSourceBuilding, set: (v) => { houseSourceBuilding = v; } },
  { key: 'houseReturnPos',      neutral: null,  get: () => houseReturnPos,      set: (v) => { houseReturnPos = v; }, isPos: true, persist: { kind: 'pos' } },
  { key: 'inSluice',            neutral: false, get: () => inSluice,            set: (v) => { inSluice = v; } },
  { key: 'sluiceFloor',         neutral: 1,     get: () => sluiceFloor,         set: (v) => { sluiceFloor = v; } },
  { key: 'inMireVault',         neutral: false, get: () => inMireVault,         set: (v) => { inMireVault = v; } },
  { key: 'inTakomo',            neutral: false, get: () => inTakomo,            set: (v) => { inTakomo = v; } },
  { key: 'inFenBrewery',        neutral: false, get: () => inFenBrewery,        set: (v) => { inFenBrewery = v; } },
  { key: 'inHamletInterior',    neutral: false, get: () => inHamletInterior,    set: (v) => { inHamletInterior = v; } },
  { key: 'inLighthouse',        neutral: false, get: () => inLighthouse,        set: (v) => { inLighthouse = v; } },
  { key: 'inLorraHouse',        neutral: false, get: () => inLorraHouse,        set: (v) => { inLorraHouse = v; } },
  { key: 'inAbandonedFarmhouse', neutral: false, get: () => inAbandonedFarmhouse, set: (v) => { inAbandonedFarmhouse = v; } },
  { key: 'inHollisFarmhouse',   neutral: false, get: () => inHollisFarmhouse,   set: (v) => { inHollisFarmhouse = v; } },
  { key: 'inWrennaCottage',     neutral: false, get: () => inWrennaCottage,     set: (v) => { inWrennaCottage = v; } },
  { key: 'inMarenPost',         neutral: false, get: () => inMarenPost,         set: (v) => { inMarenPost = v; } },
  { key: 'inDrenwrickPost',     neutral: false, get: () => inDrenwrickPost,     set: (v) => { inDrenwrickPost = v; } },
  { key: 'inBridgePost',        neutral: false, get: () => inBridgePost,        set: (v) => { inBridgePost = v; } },
  { key: 'inSmugglerFort',      neutral: false, get: () => inSmugglerFort,      set: (v) => { inSmugglerFort = v; } },
  { key: 'inBasinChamber',      neutral: false, get: () => inBasinChamber,      set: (v) => { inBasinChamber = v; } },
  { key: 'inSunkenGallery',     neutral: false, get: () => inSunkenGallery,     set: (v) => { inSunkenGallery = v; } },
  { key: 'bridge_entry_direction', neutral: null,  get: () => bridge_entry_direction, set: (v) => { bridge_entry_direction = v; } },
  { key: 'bridge_toll_paid',       neutral: false, get: () => bridge_toll_paid,       set: (v) => { bridge_toll_paid = v; } },
];
const LOCATION_STATE_KEY_SET = new Set(LOCATION_STATE_BINDINGS.map((b) => b.key));
// Every `in*` mode flag: at most ONE may be true at a time (a house is inTown +
// townBuilding='house', so it is the inTown mode, not a separate flag).
const LOCATION_MAJOR_MODE_KEYS = [
  'inDungeon', 'inDungeonEntrance', 'inTown', 'inSluice', 'inMireVault', 'inTakomo',
  'inFenBrewery', 'inHamletInterior', 'inLighthouse', 'inLorraHouse', 'inAbandonedFarmhouse', 'inHollisFarmhouse', 'inWrennaCottage', 'inMarenPost', 'inDrenwrickPost',
  'inBridgePost', 'inSmugglerFort', 'inBasinChamber', 'inSunkenGallery',
];

function _neutralValueFor(binding) {
  return binding.isPos ? { x: 0, y: 0 } : binding.neutral; // fresh object for position fields
}

// Snapshot every location field to a plain object (deep-copies position fields).
function snapshotLocationState() {
  const snap = {};
  for (const b of LOCATION_STATE_BINDINGS) {
    const v = b.get();
    snap[b.key] = (b.isPos && v) ? { x: v.x, y: v.y } : v;
  }
  return snap;
}

// Validate a proposed COMPLETE location state (every field present) against the
// invariants. Returns { ok, errors:[...] }; performs no mutation.
function validateLocationState(state, mapId) {
  const errors = [];
  // Unknown / missing keys.
  for (const k of Object.keys(state)) if (!LOCATION_STATE_KEY_SET.has(k)) errors.push('unknown location key "' + k + '"');
  for (const b of LOCATION_STATE_BINDINGS) if (!(b.key in state)) errors.push('missing location key "' + b.key + '"');
  if (errors.length) return { ok: false, errors };
  // At most one major area mode active.
  const active = LOCATION_MAJOR_MODE_KEYS.filter((k) => state[k] === true);
  if (active.length > 1) errors.push('multiple major location modes active at once: ' + active.join(', '));
  // Town/house context requires inTown.
  if (state.inTown !== true) {
    for (const k of ['currentTownId', 'townBuilding', 'currentHouseId', 'houseSourceMap', 'houseSourceBuilding']) {
      if (state[k] !== null) errors.push(k + ' must be neutral when inTown is false (got ' + JSON.stringify(state[k]) + ')');
    }
  }
  // Mornay rooms have distinct IDs and no hidden source/quest state. Validate
  // map/context together before transitions or loads commit any mutation.
  if (mapId !== undefined) {
    const room = mornayRoomForMap(mapId);
    const exterior = mornayTownDefinition(mapId);
    if (room || exterior || state.currentTownId === 'mornay') {
      if ((!room && !exterior) || state.inTown !== true || state.currentTownId !== 'mornay' ||
          state.townBuilding !== (room ? room.id : null) || state.currentHouseId !== null ||
          state.houseSourceMap !== null || state.houseSourceBuilding !== null)
        errors.push('Mornay map and town/building context do not agree');
    }
  }
  // A house id requires the house building.
  if (state.currentHouseId !== null && state.townBuilding !== 'house') errors.push('currentHouseId set but townBuilding is not "house"');
  // Dungeon floor validity.
  if (state.inDungeon === true) {
    if (typeof state.dungeonFloor !== 'number' || !Number.isFinite(state.dungeonFloor) || state.dungeonFloor < 1) errors.push('inDungeon requires a valid dungeonFloor >= 1');
  } else if (state.dungeonFloor !== 1) {
    errors.push('dungeonFloor must be neutral (1) when inDungeon is false (got ' + state.dungeonFloor + ')');
  }
  // Sluice floor validity.
  if (state.inSluice === true) {
    if (![1, 2, 3, 4].includes(state.sluiceFloor)) errors.push('inSluice requires sluiceFloor in {1,2,3,4}');
  } else if (state.sluiceFloor !== 1) {
    errors.push('sluiceFloor must be neutral (1) when inSluice is false (got ' + state.sluiceFloor + ')');
  }
  // Bridge state cannot leak off the bridge.
  if (state.inBridgePost !== true) {
    if (state.bridge_entry_direction !== null) errors.push('bridge_entry_direction must be null off the bridge');
    if (state.bridge_toll_paid !== false) errors.push('bridge_toll_paid must be false off the bridge');
  }
  return { ok: errors.length === 0, errors };
}

// Reset every registered location field to its neutral value. Used by the
// canonical helper, debug warp, and the transition-audit reset — the single
// source of truth for "clear all location context".
function resetLocationState() {
  for (const b of LOCATION_STATE_BINDINGS) b.set(_neutralValueFor(b));
}

// Apply a COMPLETE, already-validated location state (every field present).
function applyLocationState(state) {
  for (const b of LOCATION_STATE_BINDINGS) b.set(state[b.key]);
}

// ─── Registry-driven save serialization (#5) ─────────────────────────────────
// The binding registry — not a second hand-maintained list in save.js — is the
// sole current-schema inventory of persisted location-context fields. Each
// binding's persistence metadata (optional `persist`) says how it flattens into
// the save payload:
//   • default            → save key === binding.key, value stored verbatim
//   • persist.saveKey    → override the flat save key (e.g. houseSourceMapId)
//   • persist.kind:'mapRef' → store a map grid ref as its MAP_REGISTRY id
//   • persist.kind:'pos' (or isPos) → store a {x,y} position (deep-copied)
function _locationSaveKey(b)  { return (b.persist && b.persist.saveKey) || b.key; }
function _locationSaveKind(b) { return (b.persist && b.persist.kind) || (b.isPos ? 'pos' : 'value'); }

// Serialize the complete live location state into the existing FLAT save-payload
// shape (the exact top-level keys saveGame() has always written). Pure read.
function serializeLocationState() {
  const out = {};
  for (const b of LOCATION_STATE_BINDINGS) {
    const kind = _locationSaveKind(b);
    const v = b.get();
    if (kind === 'mapRef')   out[_locationSaveKey(b)] = (typeof mapIdForRef === 'function') ? mapIdForRef(v) : null;
    else if (kind === 'pos') out[_locationSaveKey(b)] = v ? { x: v.x, y: v.y } : { x: 0, y: 0 };
    else                     out[_locationSaveKey(b)] = v;
  }
  return out;
}

// Deserialize a migrated flat payload into a COMPLETE candidate location state
// (every binding key present) WITHOUT mutating any globals. Absent fields take
// their neutral value (current migration behavior permits this: a v3 save always
// writes them all; only genuinely partial/legacy payloads hit the neutral path).
// A 'mapRef' id that is present but non-null and unknown is a hard failure
// (errors non-empty) so restoration can fail safely rather than silently drop
// the player's house-return map. Position fields are validated and deep-copied,
// never retained by reference. Returns { ok, state, errors }.
function deserializeLocationState(data) {
  const errors = [];
  const state = {};
  const src = (data && typeof data === 'object') ? data : {};
  for (const b of LOCATION_STATE_BINDINGS) {
    const kind = _locationSaveKind(b);
    const saveKey = _locationSaveKey(b);
    if (kind === 'mapRef') {
      const id = src[saveKey];
      if (id === undefined || id === null) {
        state[b.key] = null; // neutral: not in a house
      } else {
        const ref = (typeof mapRefForId === 'function') ? mapRefForId(id) : null;
        if (!ref) { errors.push('unknown ' + saveKey + ' "' + id + '"'); state[b.key] = null; }
        else state[b.key] = ref;
      }
    } else if (kind === 'pos') {
      const v = src[saveKey];
      state[b.key] = (v && Number.isFinite(v.x) && Number.isFinite(v.y)) ? { x: v.x, y: v.y } : { x: 0, y: 0 };
    } else {
      state[b.key] = (saveKey in src) ? src[saveKey] : _neutralValueFor(b);
    }
  }
  return { ok: errors.length === 0, state, errors };
}

// ─── Pure placement preflight (#Phase 2, reused by save restore) ──────────────
// Resolves a MAP_REGISTRY id and validates a landing WITHOUT mutating anything:
// finite coordinates, in-bounds, a base-walkable destination tile, and — when a
// facing is supplied — a valid facing. Returns { ok, map, errors:[...] }. The
// "base tile" is WALKABLE[map[row][col]] — the static tile table only, ignoring
// NPCs/furniture/dynamic solids (those are runtime concerns, not placement).
function validatePlacement(spec) {
  const errors = [];
  const mapId = spec && spec.mapId;
  const map = (typeof mapRefForId === 'function') ? mapRefForId(mapId) : null;
  if (!Array.isArray(map) || !Array.isArray(map[0])) {
    return { ok: false, map: null, errors: ['unknown/invalid map id "' + mapId + '"'] };
  }
  // Declarative player-placement capability: a scenery-only chunk can never host the
  // player. This is the shared placement authority, so transitionToLocation(),
  // resolveLoadLocation() (save-load) and the debug-warp preflight all fail closed
  // here — no scenery-only map id is hardcoded anywhere.
  if (typeof mapPlayerAccessible === 'function' && !mapPlayerAccessible(mapId)) {
    return { ok: false, map: null, errors: ['map "' + mapId + '" is scenery-only; no player access'] };
  }
  const rows = map.length, cols = map[0].length;
  if (!Number.isFinite(spec.x) || !Number.isFinite(spec.y)) {
    errors.push('non-finite coordinates (' + spec.x + ',' + spec.y + ')');
  } else {
    const txf = spec.x / TILE, tyf = spec.y / TILE;
    if (txf < 0 || txf >= cols || tyf < 0 || tyf >= rows) {
      errors.push('coordinates out of bounds for "' + mapId + '" (' + spec.x + ',' + spec.y + ')');
    } else if (!(typeof WALKABLE !== 'undefined' && WALKABLE[map[Math.floor(tyf)][Math.floor(txf)]])) {
      errors.push('destination base tile not walkable on "' + mapId + '" (col ' + Math.floor(txf) + ', row ' + Math.floor(tyf) + ')');
    }
  }
  if (spec.facing !== undefined && !['up', 'down', 'left', 'right'].includes(spec.facing)) {
    errors.push('invalid facing "' + spec.facing + '"');
  }
  return { ok: errors.length === 0, map, errors };
}

// ─── The one canonical location-transition boundary (#5) ─────────────────────
// spec = {
//   mapId:   registered MAP_REGISTRY id (string) — preferred over raw refs;
//   x, y:    exact destination pixel coordinates (the caller computes these,
//            including any preserved coordinate like the current player.y);
//   facing:  'up'|'down'|'left'|'right';
//   state:   OPTIONAL object of non-neutral location-field overrides (unknown
//            keys rejected; every unspecified field defaults to neutral);
//   cooldown: OPTIONAL boolean — if true, set combat.cooldown to ENCOUNTER_COOLDOWN.
// }
// Validates the ENTIRE destination (map resolves, coords finite + in-bounds,
// facing valid, state keys known, invariants hold) BEFORE mutating anything. On
// any failure it warns and returns false, leaving map/position/facing/cooldown
// and every location field completely untouched. On success it resets all
// location state to neutral, applies the overrides, changes the map, places and
// faces the player, and applies cooldown. Returns true.
//
// Story/quest/dialogue/reward/NPC-reroll side effects belong in the wrapper
// functions, NOT here.
function transitionToLocation(spec) {
  if (riverWrestling.isActive()) return false;
  if (galleryReceiverEncounter.isLocked()) return false;
  if (!spec || typeof spec !== 'object') { console.warn('transitionToLocation: no spec'); return false; }
  // Resolve + validate the whole placement through the ONE shared preflight:
  // map resolves, coordinates finite + in-bounds, destination base tile
  // walkable, and facing valid. An in-bounds but BLOCKED destination fails here
  // (no auto-nudge, no temporary mutate/rollback) — nothing is touched.
  const place = validatePlacement({ mapId: spec.mapId, x: spec.x, y: spec.y, facing: spec.facing });
  if (!place.ok) { console.warn('transitionToLocation: ' + place.errors.join('; ')); return false; }
  // Build the complete proposed state = neutral defaults + explicit overrides.
  const overrides = spec.state || {};
  for (const k of Object.keys(overrides)) {
    if (!LOCATION_STATE_KEY_SET.has(k)) { console.warn('transitionToLocation: unknown state key "' + k + '"'); return false; }
  }
  const proposed = {};
  for (const b of LOCATION_STATE_BINDINGS) proposed[b.key] = (b.key in overrides) ? overrides[b.key] : _neutralValueFor(b);
  const inv = validateLocationState(proposed, spec.mapId);
  if (!inv.ok) { console.warn('transitionToLocation: invalid destination state — ' + inv.errors.join('; ')); return false; }

  // ── All validated. Mutate atomically. ──
  const lightDepartureMapId=mapIdForRef(activeMap);
  applyLocationState(proposed);
  // Position through the ONE canonical authority (regional-position.js): a
  // regional destination commits the canonical world point and DERIVES
  // activeMap/player.x/player.y; a discrete destination sets the physical
  // map/local and clears canonical. Callers never assign those separately.
  placeAtLocation(spec.mapId, spec.x, spec.y);
  player.facing = spec.facing;
  carriedLight.leaveDarkArea(lightDepartureMapId,spec.mapId);
  if (spec.cooldown) combat.cooldown = ENCOUNTER_COOLDOWN;
  return true;
}

if (typeof window !== 'undefined') {
  window.LOCATION_STATE_BINDINGS = LOCATION_STATE_BINDINGS;
  window.snapshotLocationState   = snapshotLocationState;
  window.resetLocationState      = resetLocationState;
  window.applyLocationState      = applyLocationState;
  window.validateLocationState   = validateLocationState;
  window.serializeLocationState  = serializeLocationState;
  window.deserializeLocationState = deserializeLocationState;
  window.validatePlacement       = validatePlacement;
  window.transitionToLocation    = transitionToLocation;
}

// Campsite entry is shared by automatic staging and later deliberate visits.
function enterTravellersRiseCamp() {
  if(!travellersRiseCamp.canEnter())return false;
  return transitionToLocation({mapId:'TRAVELLERS_RISE_CAMP_MAP',x:7.5*TILE,y:8.5*TILE,facing:'up'});
}
function exitTravellersRiseCamp() {
  if(activeMap!==TRAVELLERS_RISE_CAMP_MAP||travellersRiseCamp.isActive())return false;
  return transitionToLocation({mapId:'EASTERN_FENS_TRAVELLERS_RISE_MAP',x:6.5*TILE,y:5.5*TILE,facing:'down'});
}

// ─── Dungeon transitions ──────────────────────────────────────────────────────
// Overworld ↔ South Ruins Entrance Hall ↔ dungeon floor 1. The entrance hall
// (no encounters — see DUNGEON_ENTRANCE_MAP's header comment) sits between
// the overworld and the monster-infested floors, so entering the ruins no
// longer drops the player straight into combat territory.
function enterDungeon() {
  // Spawn just above the exit tile (row 12, col 7)
  transitionToLocation({ mapId: 'DUNGEON_ENTRANCE_MAP', x: 7.5 * TILE, y: 12.5 * TILE, facing: 'up',
    state: { inDungeonEntrance: true }, cooldown: true });
}

function exitDungeon() {
  // Place player one tile south of the entrance (row 13, col 11)
  transitionToLocation({ mapId: 'MAP', x: 11.5 * TILE, y: 13.5 * TILE, facing: 'down', cooldown: true });
}

// Entrance hall's own stairs down → the real, monster-infested floor 1.
function descendToDungeon1() {
  // Spawn just above the south exit tile (row 12, col 7)
  transitionToLocation({ mapId: 'DUNGEON_MAP', x: 7.5 * TILE, y: 12.5 * TILE, facing: 'up',
    state: { inDungeon: true, dungeonFloor: 1 }, cooldown: true });
}

// Floor 1's existing exit tile (row 13, col 7 of DUNGEON_MAP) now leads back
// up to the entrance hall rather than straight outside.
function ascendToDungeonEntrance() {
  // Spawn just south of the stairs-down tile (row 1, cols 7-8)
  transitionToLocation({ mapId: 'DUNGEON_ENTRANCE_MAP', x: 7.5 * TILE, y: 2.5 * TILE, facing: 'down',
    state: { inDungeonEntrance: true }, cooldown: true });
}

function descendToDungeon2() {
  // Spawn just south of the stairs-up tile (row 2, col 7) on floor 2
  transitionToLocation({ mapId: 'DUNGEON2_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 2 }, cooldown: true });
}

function ascendToDungeon1() {
  // Spawn just south of the stairs-down tile (row 1, col 8) on floor 1
  transitionToLocation({ mapId: 'DUNGEON_MAP', x: 8.5 * TILE, y: 2.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 1 }, cooldown: true });
}

function descendToDungeon3() {
  transitionToLocation({ mapId: 'DUNGEON3_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 3 }, cooldown: true }); // col 7 — one south of stairs-up (row 1, col 8)
}

function ascendToDungeon2() {
  transitionToLocation({ mapId: 'DUNGEON2_MAP', x: 7.5 * TILE, y: 12.5 * TILE, facing: 'up',
    state: { inDungeon: true, dungeonFloor: 2 }, cooldown: true }); // col 7 — one north of stairs-down (row 13, col 7)
}

function descendToDungeon4() {
  transitionToLocation({ mapId: 'DUNGEON4_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 4 }, cooldown: true });
}

function ascendToDungeon3() {
  // stairs down are in BR; arriving from below, one tile above stairs at row 13
  transitionToLocation({ mapId: 'DUNGEON3_BR_MAP', x: 7.5 * TILE, y: 12.5 * TILE, facing: 'up',
    state: { inDungeon: true, dungeonFloor: 3 }, cooldown: true });
}

function descendToDungeon5() {
  transitionToLocation({ mapId: 'DUNGEON5_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 5 }, cooldown: true });
}

function ascendToDungeon4() {
  // one north of stair tile at row 12, Mulholland defeated
  transitionToLocation({ mapId: 'DUNGEON4_MAP', x: 7.5 * TILE, y: 10.5 * TILE, facing: 'up',
    state: { inDungeon: true, dungeonFloor: 4 }, cooldown: true });
}

function descendToDungeon6() {
  transitionToLocation({ mapId: 'DUNGEON6_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 6 }, cooldown: true });
}

function ascendToDungeon5() {
  transitionToLocation({ mapId: 'DUNGEON5_MAP', x: 7.5 * TILE, y: 11.5 * TILE, facing: 'up',
    state: { inDungeon: true, dungeonFloor: 5 }, cooldown: true });
}

function descendToDungeon7() {
  transitionToLocation({ mapId: 'DUNGEON7_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 7 }, cooldown: true });
}

function ascendToDungeon6() {
  transitionToLocation({ mapId: 'DUNGEON6_MAP', x: 7.5 * TILE, y: 12.5 * TILE, facing: 'up',
    state: { inDungeon: true, dungeonFloor: 6 }, cooldown: true });
}

function descendToDungeon8() {
  transitionToLocation({ mapId: 'DUNGEON8_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 8 }, cooldown: true });
}

function ascendToDungeon7() {
  transitionToLocation({ mapId: 'DUNGEON7_MAP', x: 7.5 * TILE, y: 12.5 * TILE, facing: 'up',
    state: { inDungeon: true, dungeonFloor: 7 }, cooldown: true });
}

function enterDungeon8West() {
  transitionToLocation({ mapId: 'DUNGEON8_WEST_MAP', x: 13.5 * TILE, y: 7.5 * TILE, facing: 'left',
    state: { inDungeon: true, dungeonFloor: 9 }, cooldown: true });
}

function exitDungeon8West() {
  transitionToLocation({ mapId: 'DUNGEON8_MAP', x: 1.5 * TILE, y: 7.5 * TILE, facing: 'right',
    state: { inDungeon: true, dungeonFloor: 8 }, cooldown: true });
}

function enterDungeon8East() {
  transitionToLocation({ mapId: 'DUNGEON8_EAST_MAP', x: 1.5 * TILE, y: 7.5 * TILE, facing: 'right',
    state: { inDungeon: true, dungeonFloor: 10 }, cooldown: true });
}

function exitDungeon8East() {
  transitionToLocation({ mapId: 'DUNGEON8_MAP', x: 13.5 * TILE, y: 7.5 * TILE, facing: 'left',
    state: { inDungeon: true, dungeonFloor: 8 }, cooldown: true });
}

// ─── Horror-branch tendon descents ───────────────────────────────────────────
// Each horror branch has one raw chamber below it, reached by climbing DOWN the
// tendon (HORROR_TENDON_DOWN, r6 c8). Arrive two tiles below the tendon ascent
// (r1 c8) on the lower map, facing down into the chamber. Same horror enemies
// (dungeonFloor 11/12 -> combat.js's floor-8+ horror pool fall-through).
function descendToDungeon8WestLower() {
  transitionToLocation({ mapId: 'DUNGEON8_WEST_LOWER_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 11 }, cooldown: true });
}

function ascendToDungeon8West() {
  // Land one tile SOUTH of the tendon descent (r6 c8), facing down, so the
  // return does not immediately re-trigger the descent.
  transitionToLocation({ mapId: 'DUNGEON8_WEST_MAP', x: 7.5 * TILE, y: 7.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 9 }, cooldown: true });
}

function descendToDungeon8EastLower() {
  transitionToLocation({ mapId: 'DUNGEON8_EAST_LOWER_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 12 }, cooldown: true });
}

function ascendToDungeon8East() {
  transitionToLocation({ mapId: 'DUNGEON8_EAST_MAP', x: 7.5 * TILE, y: 7.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 10 }, cooldown: true });
}

// Second tendon descent: the lower chambers each drop one more level (the
// deeper chambers). Descend arrives two tiles below the ascent (r1 c8) facing
// down; ascend lands one tile SOUTH of the lower chamber's descent (r11 c8),
// facing down, so it does not immediately re-trigger. Same horror enemies.
function descendToDungeon8WestLower2() {
  transitionToLocation({ mapId: 'DUNGEON8_WEST_LOWER2_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 13 }, cooldown: true });
}

function ascendToDungeon8WestLower() {
  transitionToLocation({ mapId: 'DUNGEON8_WEST_LOWER_MAP', x: 7.5 * TILE, y: 12.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 11 }, cooldown: true });
}

function descendToDungeon8EastLower2() {
  transitionToLocation({ mapId: 'DUNGEON8_EAST_LOWER2_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 14 }, cooldown: true });
}

function ascendToDungeon8EastLower() {
  transitionToLocation({ mapId: 'DUNGEON8_EAST_LOWER_MAP', x: 7.5 * TILE, y: 12.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 12 }, cooldown: true });
}

// The East Deeper Chamber's concealed vault (DUNGEON8_EAST_SECRET_MAP) — reached
// by walking into the disguised wall at DUNGEON8_EAST_LOWER2_MAP r8 c1. Arrive at
// the entry hall (r3 c8) facing down. Encounter-free vault (dungeonFloor 15).
function enterDungeon8EastSecret() {
  transitionToLocation({ mapId: 'DUNGEON8_EAST_SECRET_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inDungeon: true, dungeonFloor: 15 }, cooldown: true });
}

function exitDungeon8EastSecret() {
  // Return one tile EAST of the concealed wall (r8 c2), facing right into the
  // chamber, so stepping out doesn't immediately re-enter the vault.
  transitionToLocation({ mapId: 'DUNGEON8_EAST_LOWER2_MAP', x: 2.5 * TILE, y: 8.5 * TILE, facing: 'right',
    state: { inDungeon: true, dungeonFloor: 14 }, cooldown: true });
}

// ─── Floor 3 — 3×3 sub-room navigation ───────────────────────────────────────
// All functions keep dungeonFloor = 3. Spawn positions place the player just
// inside the destination room, one tile away from the passage they came through.
// TC ↔ TL  (east wall of TL / west wall of TC)
// Floor-3 room-to-room move: same floor (inDungeon, dungeonFloor 3), new sub-room
// map + landing. Pure geometry, no story side effects.
function d3Move(mapId, x, y, facing) {
  transitionToLocation({ mapId, x, y, facing, state: { inDungeon: true, dungeonFloor: 3 }, cooldown: true });
}
function d3_TC_to_TL() { d3Move('DUNGEON3_TL_MAP', 14.5 * TILE, 7.5 * TILE, 'left'); }
function d3_TL_to_TC() { d3Move('DUNGEON3_MAP', 1.5 * TILE, 7.5 * TILE, 'right'); }
// TC ↔ TR  (west wall of TR / east wall of TC)
function d3_TC_to_TR() { d3Move('DUNGEON3_TR_MAP', 1.5 * TILE, 7.5 * TILE, 'right'); }
function d3_TR_to_TC() { d3Move('DUNGEON3_MAP', 14.5 * TILE, 7.5 * TILE, 'left'); }
// TC ↔ MC  (south wall of TC / north wall of MC)
function d3_TC_to_MC() { d3Move('DUNGEON3_MC_MAP', 7.5 * TILE, 1.5 * TILE, 'down'); }
function d3_MC_to_TC() { d3Move('DUNGEON3_MAP', 7.5 * TILE, 13.5 * TILE, 'up'); }
// TL ↔ ML  (south wall of TL / north wall of ML)
function d3_TL_to_ML() { d3Move('DUNGEON3_ML_MAP', 7.5 * TILE, 1.5 * TILE, 'down'); }
function d3_ML_to_TL() { d3Move('DUNGEON3_TL_MAP', 7.5 * TILE, 13.5 * TILE, 'up'); }
// TR ↔ MR  (south wall of TR / north wall of MR)
function d3_TR_to_MR() { d3Move('DUNGEON3_MR_MAP', 7.5 * TILE, 1.5 * TILE, 'down'); }
function d3_MR_to_TR() { d3Move('DUNGEON3_TR_MAP', 7.5 * TILE, 13.5 * TILE, 'up'); }
// ML ↔ MC  (east wall of ML / west wall of MC)
function d3_ML_to_MC() { d3Move('DUNGEON3_MC_MAP', 1.5 * TILE, 7.5 * TILE, 'right'); }
function d3_MC_to_ML() { d3Move('DUNGEON3_ML_MAP', 14.5 * TILE, 7.5 * TILE, 'left'); }
// MC ↔ MR  (east wall of MC / west wall of MR)
function d3_MC_to_MR() { d3Move('DUNGEON3_MR_MAP', 1.5 * TILE, 7.5 * TILE, 'right'); }
function d3_MR_to_MC() { d3Move('DUNGEON3_MC_MAP', 14.5 * TILE, 7.5 * TILE, 'left'); }
// ML ↔ BL  (south wall of ML / north wall of BL)
function d3_ML_to_BL() { d3Move('DUNGEON3_BL_MAP', 7.5 * TILE, 1.5 * TILE, 'down'); }
function d3_BL_to_ML() { d3Move('DUNGEON3_ML_MAP', 7.5 * TILE, 13.5 * TILE, 'up'); }
// MC ↔ BC  (south wall of MC / north wall of BC)
function d3_MC_to_BC() { d3Move('DUNGEON3_BC_MAP', 7.5 * TILE, 1.5 * TILE, 'down'); }
function d3_BC_to_MC() { d3Move('DUNGEON3_MC_MAP', 7.5 * TILE, 13.5 * TILE, 'up'); }
// MR ↔ BR  (south wall of MR / north wall of BR)
function d3_MR_to_BR() { d3Move('DUNGEON3_BR_MAP', 7.5 * TILE, 1.5 * TILE, 'down'); }
function d3_BR_to_MR() { d3Move('DUNGEON3_MR_MAP', 7.5 * TILE, 13.5 * TILE, 'up'); }
// BL ↔ BC  (east wall of BL / west wall of BC)
function d3_BL_to_BC() { d3Move('DUNGEON3_BC_MAP', 1.5 * TILE, 7.5 * TILE, 'right'); }
function d3_BC_to_BL() { d3Move('DUNGEON3_BL_MAP', 14.5 * TILE, 7.5 * TILE, 'left'); }
// BC ↔ BR  (east wall of BC / west wall of BR)
function d3_BC_to_BR() { d3Move('DUNGEON3_BR_MAP', 1.5 * TILE, 7.5 * TILE, 'right'); }
function d3_BR_to_BC() { d3Move('DUNGEON3_BC_MAP', 14.5 * TILE, 7.5 * TILE, 'left'); }

// ─── Lorra's Farmhouse ────────────────────────────────────────────────────────
function enterLorraHouse() {
  transitionToLocation({ mapId: 'LORRA_HOUSE_MAP', x: 7.5 * TILE, y: 11.5 * TILE, facing: 'up',
    state: { inLorraHouse: true }, cooldown: true }); // col 7 centre aisle, row 11 just inside door
}

function exitLorraHouse() {
  transitionToLocation({ mapId: 'MAP2', x: 2.5 * TILE, y: 13.5 * TILE, facing: 'down', cooldown: true }); // one step south of HOUSE_DOOR
}

function enterAbandonedFarmhouse() {
  transitionToLocation({ mapId: 'ABANDONED_FARMHOUSE_MAP', x: 7.5 * TILE, y: 11.5 * TILE, facing: 'up',
    state: { inAbandonedFarmhouse: true }, cooldown: true });
}

function exitAbandonedFarmhouse() {
  // The farmhouse occupies MAP2 row 13, immediately above its blocked south
  // edge, so its safe exterior doorstep is the path directly north at r12.
  transitionToLocation({ mapId: 'MAP2', x: 12.5 * TILE, y: 12.5 * TILE, facing: 'down', cooldown: true });
}

function enterHollisFarmhouse() {
  transitionToLocation({ mapId: 'HOLLIS_FARMHOUSE_MAP', x: 7.5 * TILE, y: 11.5 * TILE, facing: 'up',
    state: { inHollisFarmhouse: true }, cooldown: true }); // centre aisle, just inside the door
}

function exitHollisFarmhouse() {
  // Hollis's house is MAP row 9 col 3; its lane doorstep is directly south at r10.
  transitionToLocation({ mapId: 'MAP', x: 3.5 * TILE, y: 10.5 * TILE, facing: 'down', cooldown: true });
}

function enterWrennaCottage() {
  transitionToLocation({ mapId: 'WRENNA_COTTAGE_MAP', x: 7.5 * TILE, y: 11.5 * TILE, facing: 'up',
    state: { inWrennaCottage: true }, cooldown: true });
}

function exitWrennaCottage() {
  // Wrenna's cottage is MAP row 12 col 2; its lane doorstep is directly east at c3.
  transitionToLocation({ mapId: 'MAP', x: 3.5 * TILE, y: 12.5 * TILE, facing: 'down', cooldown: true });
}

function enterMarenPost() {
  transitionToLocation({ mapId: 'MAREN_POST_MAP', x: 7.5 * TILE, y: 10.5 * TILE, facing: 'up',
    state: { inMarenPost: true }, cooldown: true }); // col 7 centre aisle, just inside the post door
}

function exitMarenPost() {
  transitionToLocation({ mapId: 'MAP', x: 13.5 * TILE, y: 6.5 * TILE, facing: 'down', cooldown: true }); // back on GUARD_POST tile, one south
}

// ─── Drenwick Guard Post (MAP3_N2 row 12 col 11) ─────────────────────────────
function enterDrenwrickPost() {
  transitionToLocation({ mapId: 'DRENWICK_POST_MAP', x: 7.5 * TILE, y: 10.5 * TILE, facing: 'up',
    state: { inDrenwrickPost: true }, cooldown: true }); // col 7 centre aisle, just inside the post door
}

function exitDrenwrickPost() {
  transitionToLocation({ mapId: 'MAP3_N2', x: 11.5 * TILE, y: 13.5 * TILE, facing: 'down', cooldown: true }); // GUARD_POST tile, one south
}

// ─── Imperial Bridge Checkpoint (MAP3_N2 row 5 col 12) ───────────────────────
function enterBridgePostFromSouth() {
  transitionToLocation({ mapId: 'BRIDGE_CROSSING_MAP', x: 7.5 * TILE, y: 13.5 * TILE, facing: 'up',
    state: { inBridgePost: true, bridge_entry_direction: 'south', bridge_toll_paid: false }, cooldown: true }); // south bank entry
  // Phase 1 pilot: fresh visit -- both guards back at their blocking
  // posts, stationary, original facing; any prior route state cleared.
  resetBridgeGuards();
}

function enterBridgePostFromNorth() {
  transitionToLocation({ mapId: 'BRIDGE_CROSSING_MAP', x: 7.5 * TILE, y: 1.5 * TILE, facing: 'down',
    state: { inBridgePost: true, bridge_entry_direction: 'north', bridge_toll_paid: false }, cooldown: true }); // north bank entry
  // Phase 1 pilot: fresh visit -- both guards back at their blocking
  // posts, stationary, original facing; any prior route state cleared.
  resetBridgeGuards();
}

function exitBridgeSouth() {
  transitionToLocation({ mapId: 'MAP3_N2', x: 12.5 * TILE, y: 6.5 * TILE, facing: 'down', cooldown: true }); // approach path, one south of gate
  resetBridgeGuards(); // clear route state + restore blocking posts for the next visit
}

function exitBridgeNorth() {
  transitionToLocation({ mapId: 'MAP3_N2', x: 12.5 * TILE, y: 4.5 * TILE, facing: 'up', cooldown: true }); // north bank, one north of gate
  resetBridgeGuards(); // clear route state + restore blocking posts for the next visit
  // Record crossing north onto the basin road ahead of any assignment, so
  // the Calwick supervisor can note it next time the player reports in (see
  // interactSupervisor(), interactions.js). Monotonic — set once and left
  // set; the one-time admonishment is gated separately by north_bridge_scolded.
  if (!reservoir_quest_started && !north_bridge_crossed_early) {
    north_bridge_crossed_early = true;
    syncQuestFlagsToWindow();
  }
}

// ─── Smugglers' Fort (MAP3_N1 row 9 col 13) ──────────────────────────────────
function enterSmugglerFort() {
  transitionToLocation({ mapId: 'SMUGGLER_FORT_MAP', x: 7.5 * TILE, y: 10.5 * TILE, facing: 'up',
    state: { inSmugglerFort: true }, cooldown: true }); // col 7 centre aisle, just inside door
}

function exitSmugglerFort() {
  transitionToLocation({ mapId: 'MAP3_N1', x: 14.5 * TILE, y: 9.5 * TILE, facing: 'down', cooldown: true }); // east of the fort tile
}

// ─── Mirethyst's Vault (MAP3_N1 row 3 col 1) ─────────────────────────────────
function enterMireVault() {
  transitionToLocation({ mapId: 'MIRE_VAULT_MAP', x: 7.5 * TILE, y: 12.5 * TILE, facing: 'up',
    state: { inMireVault: true }, cooldown: true }); // entry hall, just above MIRE_EXIT
}

function exitMireVault() {
  transitionToLocation({ mapId: 'THORNMERE_NORTH_FEN_MAP', x: 12.5 * TILE, y: 1.5 * TILE, facing: 'down', cooldown: true }); // fen reeds one tile west of MIRE_ENTRANCE (13,1)
}

function enterTakomo() {
  transitionToLocation({ mapId: 'TAKOMO_MAP', x: 2.5 * TILE, y: 7.5 * TILE, facing: 'right',
    state: { inTakomo: true }, cooldown: true }); // just inside the passage mouth, aligned with the exit tile
}

function exitTakomo() {
  transitionToLocation({ mapId: 'DRENWICK_WATERFRONT_MAP', x: 1.5 * TILE, y: 3.5 * TILE, facing: 'right', cooldown: true }); // one east of the gate on the quay
}

// ─── Fen Brewery (MAP3_N1 row 4 col 13) ──────────────────────────────────────
function enterFenBrewery() {
  transitionToLocation({ mapId: 'FEN_BREWERY_MAP', x: 3.5 * TILE, y: 12.5 * TILE, facing: 'up',
    state: { inFenBrewery: true }, cooldown: true }); // just inside the south door, one north of INTERIOR_EXIT
}

function exitFenBrewery() {
  // Suspend Tobb's patrol cleanly and return him to his authored home (the
  // per-frame ensureAutoPatrols() also enforces this, but do it explicitly on
  // exit, mirroring resetBridgeGuards() at the bridge exits).
  if (typeof resetAllPatrols === 'function') resetAllPatrols();
  transitionToLocation({ mapId: 'MAP3_N1', x: 13.5 * TILE, y: 5.5 * TILE, facing: 'down', cooldown: true }); // just south of the FARM_HOUSE tile
}

// ─── Abandoned Lighthouse (MAP5 row 7 col 9) ────────────────────────────────
// Each landing is deliberately adjacent to, never on, its return trigger so a
// transition cannot immediately bounce the player back.
function enterLighthouse() {
  transitionToLocation({ mapId: 'LIGHTHOUSE_GROUND_MAP', x: 7.5 * TILE, y: 9.5 * TILE, facing: 'up',
    state: { inLighthouse: true }, cooldown: true });
}

function exitLighthouse() {
  transitionToLocation({ mapId: 'MAP5', x: 8.5 * TILE, y: 7.5 * TILE, facing: 'left', cooldown: true });
}

// The eight INTER-FLOOR moves deliberately DON'T set an arrival cooldown: each
// floor's walkable footprint is tiny (a landing is a five-cell spiral around the
// masonry core), so a full ENCOUNTER_COOLDOWN grace would let a player cross to
// the next stair before a single roll could land, leaving whole floors fight-free.
// Dropping it lets the per-step roll begin immediately on the arriving floor. The
// post-combat cooldown set in endCombat() still prevents same-floor encounter
// spam, and the landings' geometry (return trigger adjacent, never underfoot)
// still prevents an immediate bounce — the cooldown was never what stopped that.
// enterLighthouse()/exitLighthouse() keep their cooldown (arrival from / return to
// the overworld follows the ordinary overworld-transition convention).
function ascendLighthouseGround() {
  transitionToLocation({ mapId: 'LIGHTHOUSE_LANDING_1_MAP', x: 7.5 * TILE, y: 8.5 * TILE, facing: 'up',
    state: { inLighthouse: true } });
}

function descendLighthouseLanding1() {
  transitionToLocation({ mapId: 'LIGHTHOUSE_GROUND_MAP', x: 9.5 * TILE, y: 6.5 * TILE, facing: 'down',
    state: { inLighthouse: true } });
}

function ascendLighthouseLanding1() {
  transitionToLocation({ mapId: 'LIGHTHOUSE_LANDING_2_MAP', x: 7.5 * TILE, y: 8.5 * TILE, facing: 'up',
    state: { inLighthouse: true } });
}

function descendLighthouseLanding2() {
  transitionToLocation({ mapId: 'LIGHTHOUSE_LANDING_1_MAP', x: 7.5 * TILE, y: 6.5 * TILE, facing: 'down',
    state: { inLighthouse: true } });
}

function ascendLighthouseLanding2() {
  transitionToLocation({ mapId: 'LIGHTHOUSE_LANDING_3_MAP', x: 7.5 * TILE, y: 8.5 * TILE, facing: 'up',
    state: { inLighthouse: true } });
}

function descendLighthouseLanding3() {
  transitionToLocation({ mapId: 'LIGHTHOUSE_LANDING_2_MAP', x: 7.5 * TILE, y: 6.5 * TILE, facing: 'down',
    state: { inLighthouse: true } });
}

function ascendLighthouseLanding3() {
  transitionToLocation({ mapId: 'LIGHTHOUSE_LANTERN_MAP', x: 6.5 * TILE, y: 7.5 * TILE, facing: 'up',
    state: { inLighthouse: true } });
}

function descendLighthouseLantern() {
  transitionToLocation({ mapId: 'LIGHTHOUSE_LANDING_3_MAP', x: 7.5 * TILE, y: 6.5 * TILE, facing: 'down',
    state: { inLighthouse: true } });
}

// ─── Falls Hamlet Interior ────────────────────────────────────────────────────
// One shared 16×15 map with three side-by-side rooms (A/B/C).
// Entry positions: room A → col 2 row 12, room B → col 7 row 12, room C → col 12 row 12.
// Exit: player's x when stepping on INTERIOR_EXIT determines which house to return to.
function enterHamletInterior(room) {
  // Entry column depends on which house (A/B/C) was entered; all land row 12.
  const x = (room === 'A' ? 2.5 : room === 'B' ? 7.5 : 12.5) * TILE;
  transitionToLocation({ mapId: 'HAMLET_INTERIOR_MAP', x, y: 12.5 * TILE, facing: 'up',
    state: { inHamletInterior: true }, cooldown: true });
}

function exitHamletInterior() {
  // Return position depends on which room the exit tile was in — read the
  // CURRENT player.x before the transition moves the player.
  let rx, ry;
  if (player.x < 5 * TILE)        { rx = 1.5 * TILE; ry = 11.5 * TILE; } // Room A exit (col 2)
  else if (player.x < 11 * TILE)  { rx = 2.5 * TILE; ry = 12.5 * TILE; } // Room B exit (col 7)
  else                            { rx = 1.5 * TILE; ry = 13.5 * TILE; } // Room C exit (col 12)
  transitionToLocation({ mapId: 'MAP3_N1', x: rx, y: ry, facing: 'down', cooldown: true });
}

// ─── Town transitions ─────────────────────────────────────────────────────────
function enterMap2() {
  // player.y preserved — the crossing row stays the same.
  transitionToLocation({ mapId: 'MAP2', x: 1.5 * TILE, y: player.y, facing: 'right' });
}

function exitMap2() {
  transitionToLocation({ mapId: 'MAP', x: 14.5 * TILE, y: player.y, facing: 'left' });
}

// MAP3 <-> MAP3_N1 (Northern Fen) was a preserved-x point crossing
// (enterMap3N1/exitMap3N1 on FEN_N_EXIT/FEN_N_ENTRANCE). It is now a structural
// EDGE_TRANSITIONS seam (MAP3.north <-> MAP3_N1.south, the single col-8 PATH,
// sourceRange [8,8]); those two wrappers and their point tiles were retired.

function enterMap3N2() {
  transitionToLocation({ mapId: 'MAP3_N2', x: player.x, y: 13.5 * TILE, facing: 'up', cooldown: true });
}

function exitMap3N2() {
  transitionToLocation({ mapId: 'MAP3_N1', x: player.x, y: 1.5 * TILE, facing: 'down', cooldown: true });
}

// The North Basin south approach <-> Drenwick's north fen (MAP3_N2's NORTH_BASIN_EXIT
// row 0 col 12 <-> NORTH_BASIN_S_MAP's NORTH_BASIN_ENTRANCE row 14 col 12) USED TO be a
// point-tile transition here (enterNorthBasinS/exitNorthBasinS); it is now a structural
// col-12 PATH-causeway EDGE_TRANSITIONS seam further down this file, so those two
// functions and the placement of their tile IDs no longer exist.

// North Basin south approach <-> centre reservoir, and south approach <->
// Silt Flats, USED TO be point-tile transitions here (enterNorthBasinC/
// exitNorthBasinC/enterNorthBasinSW/exitNorthBasinSW). Both links have been
// converted to the generic, broad-edge EDGE_TRANSITIONS system further down
// this file, so those four functions and their dedicated tile IDs no longer
// exist — see the "Edge-based map transitions" section below.

// Hidden meadow <-> Verdant Vale (MAP). Entered by stepping on the
// MEADOW_HIDDEN_ENTRANCE tile in the vale's top-left tree nook (MAP row 1
// col 1 — drawn as plain grass, deliberately secret); exit is the gap in the
// meadow's south tree border. The exit lands one tile BELOW the hidden tile
// (row 2), not on it, so leaving the meadow doesn't immediately re-enter it.
function enterMeadow() {
  transitionToLocation({ mapId: 'MEADOW_MAP', x: 7.5 * TILE, y: 13.5 * TILE, facing: 'up', cooldown: true }); // just inside the south gap
}

function exitMeadow() {
  transitionToLocation({ mapId: 'MAP', x: 1.5 * TILE, y: 2.5 * TILE, facing: 'down', cooldown: true }); // one south of the hidden entrance
}

// Silt Flats <-> West Shore (north-south crossing).
// SUPERSEDED: this link is now an OPEN EDGE via the generic EDGE_TRANSITIONS
// system below (NORTH_BASIN_SW_MAP.north / NORTH_BASIN_W_MAP.south), the same
// way the C/SW point-tiles were converted. The NORTH_BASIN_W_EXIT/ENTRANCE
// tiles (90/91) are no longer placed on any map, so these two functions and
// their movement.js dispatch are now unreachable; they're left in place
// (not torn out) to keep this conservative pass off the movement/transition
// machinery. Safe to delete whenever tiles 90/91 are formally retired.
function enterNorthBasinW() {
  transitionToLocation({ mapId: 'NORTH_BASIN_W_MAP', x: player.x, y: 13.5 * TILE, facing: 'up', cooldown: true }); // player.x preserved (col 4)
}

function exitNorthBasinW() {
  transitionToLocation({ mapId: 'NORTH_BASIN_SW_MAP', x: player.x, y: 1.5 * TILE, facing: 'down', cooldown: true }); // player.x preserved (col 4)
}

function enterMapN1() {
  transitionToLocation({ mapId: 'MAP_N1', x: player.x, y: 13.5 * TILE, facing: 'up', cooldown: true }); // player.x preserved, aligns with NORTH_EXIT
}

function exitMapN1() {
  transitionToLocation({ mapId: 'MAP', x: player.x, y: 1.5 * TILE, facing: 'down', cooldown: true }); // player.x preserved
}

// ─── Town entry registry ──────────────────────────────────────────────────────
// Keyed by town id, then by entry direction ('south', 'east', 'north', 'west').
// Add new towns here; enterTownAt() is generic and does not reference any town by name.
const TOWN_ENTRY_POINTS = {
  calwick: {
    south: { map: TOWN_MAP,      x: 7.5 * TILE, y: 13.5 * TILE, facing: 'up',    townBuilding: null   },
    east:  { map: EAST_TOWN_MAP, x: 1.5 * TILE, y:  9.5 * TILE, facing: 'right', townBuilding: 'east' },
    west:  { map: EAST_TOWN_MAP, x: 11.5 * TILE, y:  9.5 * TILE, facing: 'left', townBuilding: 'east' },
  },
  drenwick: {
    south: { map: DRENWICK_CIVIC_MAP,  x:  7.5 * TILE, y: 12.5 * TILE, facing: 'up',   townBuilding: null },
    west:  { map: DRENWICK_MARKET_MAP, x: 12.5 * TILE, y:  8.5 * TILE, facing: 'left', townBuilding: null },
    // The world-map gate (MAP3_N2 row 6 col 8) has open, walkable ground on
    // both sides (confirmed in TRANSITION_AUDIT.md), so an eastward approach
    // is physically real, not just a hypothetical. Reuses the exact spot/
    // facing the internal Civic->East-Outskirts transition already lands
    // players at (movement.js's DRENWICK_CIVIC_MAP MAP2_EXIT handler), so
    // arriving here feels identical to any other "just arrived at East
    // Outskirts" moment rather than introducing a new, unvalidated spot.
    east:  { map: DRENWICK_EAST_OUTSKIRTS_MAP, x: 1.5 * TILE, y: 4.5 * TILE, facing: 'right', townBuilding: null },
  },
  mornay: {
    west_gate: { map: MORNAY_WEST_GATE_MAP, x: 7.5 * TILE, y: 13.5 * TILE, facing: 'up', townBuilding: null },
    east_gate: { map: MORNAY_EAST_GATE_MAP, x: 7.5 * TILE, y: 13.5 * TILE, facing: 'up', townBuilding: null },
  },
};

function enterTownAt(townId, entryPoint) {
  const town = TOWN_ENTRY_POINTS[townId];
  if (!town) {
    console.warn('Unknown townId:', townId);
    return;
  }
  const entry = town[entryPoint] || town.south || Object.values(town)[0];
  if (!entry) {
    console.warn('No town entry configured for:', townId, entryPoint);
    return;
  }
  if(!transitionToLocation({ mapId: mapIdForRef(entry.map), x: entry.x, y: entry.y, facing: entry.facing,
    state: { inTown: true, currentTownId: townId, townBuilding: entry.townBuilding || null }, cooldown: true }))return;
  warp_town_visits |= ({drenwick:1,mornay:2}[townId]||0);
  window.warp_town_visits=warp_town_visits;
  // Only Calwick and Drenwick host the established travelling-merchant cameo.
  // Mornay's permanent shops do not roll an additional visiting merchant.
  travellerPresent = (townId === 'calwick' || townId === 'drenwick') && Math.random() < 1 / 3;
}

// Backward-compatible Calwick default entry.
function enterTown() {
  enterTownAt('calwick', 'south');
}

// Returns the town entry direction that corresponds to the player's movement facing.
// Relies on player.facing reflecting the direction they moved onto the entrance tile.
function entryPointFromFacing(facing) {
  const directionMap = { up: 'south', right: 'east', down: 'north', left: 'west' };
  return directionMap[facing] || 'south';
}

function moveToDrenwichDistrict(map, x, y, facing) {
  // Intra-Drenwick district move: stays in town; townBuilding carried forward
  // (null on a district) — enumerated deliberately, not a blanket preserve-all.
  transitionToLocation({ mapId: mapIdForRef(map), x: x * TILE, y: y * TILE, facing,
    state: { inTown: true, currentTownId: 'drenwick', townBuilding: townBuilding }, cooldown: true });
}

const MORNAY_TRANSITION_TILE_DIRECTIONS = Object.freeze({
  [NORTH_EXIT]: 'north',
  [NORTH_ENTRANCE]: 'south',
  [MAP2_ENTRANCE]: 'west',
  [MAP2_EXIT]: 'east',
});

function moveWithinMornay(direction) {
  if (!inTown || currentTownId !== 'mornay' || townBuilding) return false;
  const sourceId = mapIdForRef(activeMap);
  const targetId = mornayTownNeighbor(sourceId, direction);
  if (!targetId) return false;
  const landings = {
    north: { x: 7.5 * TILE, y: 13.5 * TILE, facing: 'up' },
    south: { x: 7.5 * TILE, y: 1.5 * TILE, facing: 'down' },
    west: { x: 14.5 * TILE, y: 7.5 * TILE, facing: 'left' },
    east: { x: 1.5 * TILE, y: 7.5 * TILE, facing: 'right' },
  };
  const landing = landings[direction];
  return transitionToLocation({ mapId: targetId, x: landing.x, y: landing.y, facing: landing.facing,
    state: { inTown: true, currentTownId: 'mornay', townBuilding: null }, cooldown: true });
}

function exitTown() {
  // Every branch leaves town entirely (all location state → neutral); compute
  // the landing map/spot per branch, then transition once.
  if (currentTownId === 'drenwick') {
    if (activeMap === DRENWICK_MARKET_MAP) {
      // Exiting east from Market — land just east of the Drenwick gate on MAP3_N2
      transitionToLocation({ mapId: 'MAP3_N2', x: 9.5 * TILE, y: 6.5 * TILE, facing: 'right', cooldown: true });
    } else if (activeMap === DRENWICK_EAST_OUTSKIRTS_MAP) {
      if (player.facing === 'right') {
        // East exit (col 15 row 7) — land one tile east of the town gate
        transitionToLocation({ mapId: 'MAP3_N2', x: 9.5 * TILE, y: 6.5 * TILE, facing: 'right', cooldown: true });
      } else {
        // South exit (row 14 col 7) — land south-east of town
        transitionToLocation({ mapId: 'MAP3_N2', x: 9.5 * TILE, y: 7.5 * TILE, facing: 'down', cooldown: true });
      }
    } else {
      // Default Drenwick exit — Civic south to MAP3_N2
      transitionToLocation({ mapId: 'MAP3_N2', x: 8.5 * TILE, y: 7.5 * TILE, facing: 'down', cooldown: true });
    }
    return;
  }

  if (currentTownId === 'mornay') {
    // As with other towns, land beyond the entrance trigger. Landing on the
    // marker itself re-enters on the next movement frame, even with cooldown.
    const sourceId = mapIdForRef(activeMap);
    const entrance = sourceId === 'MORNAY_WEST_GATE_MAP'
      ? { col: 7, row: 4 }
      : sourceId === 'MORNAY_EAST_GATE_MAP'
        ? { col: 8, row: 4 }
        : null;
    if (!entrance) { console.warn('Mornay exit requested outside a land gate:', sourceId); return false; }
    return transitionToLocation({ mapId: 'EASTERN_FENS_MORNAY_TOWN_APPROACH_MAP',
      x: (entrance.col + 0.5) * TILE, y: (entrance.row + 0.5) * TILE,
      facing: 'down', cooldown: true });
  }

  // Calwick default exit.
  transitionToLocation({ mapId: 'MAP', x: 5.5 * TILE, y: 2.5 * TILE, facing: 'down', cooldown: true });
}

function enterBuilding(building) {
  // Entering a building keeps the player in town (inTown + currentTownId carried
  // forward); only townBuilding + the interior map/landing change. No cooldown.
  let mapId, y;
  const x = 7.5 * TILE;
  // Almost every interior has its exit on the BOTTOM wall, so the player lands
  // near the bottom facing 'up' (into the room). The post office is the
  // exception: its market door is approached from the north, so its exit is on
  // the TOP wall and the player lands near the top facing 'down'.
  let facing = 'up';
  if (currentTownId === 'drenwick') {
    // Drenwick uses its own interior maps
    if (building === 'inn')                        { mapId = 'DRENWICK_INN_MAP';             y = 12.5 * TILE; }
    else if (building === 'office')                { mapId = 'DRENWICK_OFFICE_MAP';          y = 10.5 * TILE; }
    else if (building === 'harbormaster')          { mapId = 'DRENWICK_HARBORMASTER_MAP';    y = 11.5 * TILE; }
    else if (building === 'wash_house')            { mapId = 'DRENWICK_WASH_HOUSE_MAP';      y = 11.5 * TILE; }
    else if (building === 'provision_store')       { mapId = 'DRENWICK_PROVISION_STORE_MAP'; y = 11.5 * TILE; }
    else if (building === 'guild_hall')            { mapId = 'DRENWICK_GUILD_HALL_MAP';      y = 11.5 * TILE; }
    else if (building === 'post_office')           { mapId = 'DRENWICK_POST_OFFICE_MAP';     y =  2.5 * TILE; facing = 'down'; }
    else if (building === 'tavern')                { mapId = 'DRENWICK_TAVERN_MAP';          y = 12.5 * TILE; }
    else if (building === 'school')                { mapId = 'DRENWICK_SCHOOL_GROUND_MAP';   y = 11.5 * TILE; }
    else if (building.startsWith('drenwick_apt_')) { mapId = 'APARTMENT_CORRIDOR_MAP';       y =  8.5 * TILE; } // 6 corridors reuse this map; townBuilding distinguishes
    else return; // unknown Drenwick building — no-op, as before (nothing was set)
  } else {
    // Calwick interiors
    if (building === 'inn')         { mapId = 'INN_MAP';    y = 12.5 * TILE; }
    else if (building === 'school') { mapId = 'SCHOOL_MAP'; y = 11.5 * TILE; }
    else if (building === 'apt')    { mapId = 'APARTMENT_CORRIDOR_MAP'; y = 8.5 * TILE; }
    else                            { mapId = 'OFFICE_MAP'; y =  9.5 * TILE; }
  }
  transitionToLocation({ mapId, x, y, facing,
    state: { inTown: true, currentTownId: currentTownId, townBuilding: building } });
}

function enterHouse(houseId) {
  // Compute the return context from the CURRENT location (which map/building the
  // player came from, and where to land on exit) BEFORE the transition. These
  // are passed as explicit state so the helper carries them into the house.
  const _door = HOUSE_DOORS.find((d) => d.houseId === houseId);
  const returnPos = _door
    ? { x: (_door.col + 0.5) * TILE, y: (_door.row + 1.5) * TILE }
    : { x: player.x, y: player.y + TILE };
  const isApt = houseId.startsWith('apt_') || houseId.startsWith('drenwick_apt_');
  transitionToLocation({
    mapId: isApt ? 'SMALL_APARTMENT_MAP' : 'HOUSE_INTERIOR_MAP',
    x: 7.5 * TILE, y: (isApt ? 8.5 : 9.5) * TILE, facing: 'up',
    state: {
      inTown: true, currentTownId: currentTownId, townBuilding: 'house', currentHouseId: houseId,
      houseSourceMap: activeMap, houseSourceBuilding: townBuilding, houseReturnPos: returnPos,
    },
  });
}

function exitBuilding() {
  const prev = townBuilding;

  // House exits (both towns are identical): restore to the map/position the
  // player entered from. The return context (houseSourceMap/houseSourceBuilding/
  // houseReturnPos) is read here — before the helper resets those fields.
  if (prev === 'house') {
    transitionToLocation({
      mapId: mapIdForRef(houseSourceMap), x: houseReturnPos.x, y: houseReturnPos.y, facing: 'down',
      state: { inTown: true, currentTownId: currentTownId, townBuilding: houseSourceBuilding },
    });
    return;
  }

  // All remaining exits stay in town (inTown + currentTownId carried forward);
  // only townBuilding + the map/landing change. Compute per branch, then move.
  if (currentTownId === 'drenwick') {
    let mapId, x, y;
    if (prev.startsWith('drenwick_apt_')) {
      // East outskirts apartment corridor exits — return to the exterior door position
      const aptExits = {
        'drenwick_apt_a1': { x: 2, y:  4 }, 'drenwick_apt_a2': { x: 4, y:  4 },
        'drenwick_apt_b1': { x: 2, y:  8 }, 'drenwick_apt_b2': { x: 4, y:  8 },
        'drenwick_apt_c1': { x: 2, y: 12 }, 'drenwick_apt_c2': { x: 4, y: 12 },
      };
      const pos = aptExits[prev] || { x: 2, y: 4 };
      mapId = 'DRENWICK_EAST_OUTSKIRTS_MAP'; x = (pos.x + 0.5) * TILE; y = (pos.y + 0.5) * TILE;
    } else if (prev === 'harbormaster' || prev === 'wash_house' || prev === 'provision_store') {
      // Canal/Docks buildings exit to dock road (row 7), one south of their door (row 6)
      mapId = 'DRENWICK_CANAL_DOCKS_MAP'; y = 7.5 * TILE;
      x = (prev === 'harbormaster' ? 2.5 : prev === 'wash_house' ? 7.5 : 11.5) * TILE;
    } else if (prev === 'tavern') {
      mapId = 'DRENWICK_WATERFRONT_MAP'; x = 3.5 * TILE; y = 10.5 * TILE;   // one south of INN_DOOR row 9 col 3
    } else if (prev === 'infirmary') {
      mapId = 'DRENWICK_WATERFRONT_MAP'; x = 10.5 * TILE; y = 10.5 * TILE;  // one south of OFFICE_DOOR row 9 col 10
    } else if (prev === 'school') {
      mapId = 'DRENWICK_WEST_RESIDENTIAL_MAP'; x = 3.5 * TILE; y = 4.5 * TILE; // one south of SCHOOL_DOOR row 3 col 3
    } else if (prev === 'guild_hall') {
      mapId = 'DRENWICK_MARKET_MAP'; x = 5.5 * TILE; y = 3.5 * TILE;       // one south of door row 2 col 5
    } else if (prev === 'post_office') {
      mapId = 'DRENWICK_MARKET_MAP'; x = 14.5 * TILE; y = 9.5 * TILE;      // east lane, one north of the office door (row 10 col 14)
    } else {
      // Civic buildings (inn, office) return to Civic map at the correct door position
      mapId = 'DRENWICK_CIVIC_MAP'; x = (prev === 'inn' ? 3.5 : 11.5) * TILE; y = 4.5 * TILE;
    }
    transitionToLocation({ mapId, x, y, facing: 'down',
      state: { inTown: true, currentTownId: currentTownId, townBuilding: null } });
    return;
  }

  // Calwick non-house exits
  let mapId, x, y, tb;
  if (prev === 'school')   { tb = 'west'; mapId = 'WEST_TOWN_MAP'; x = 6.5 * TILE; y = 4.5 * TILE; } // school courtyard
  else if (prev === 'apt') { tb = 'east'; mapId = 'EAST_TOWN_MAP'; x = 5.5 * TILE; y = 9.5 * TILE; } // south street
  else                     { tb = null;   mapId = 'TOWN_MAP'; x = (prev === 'inn' ? 3.5 : 12.5) * TILE; y = 5.5 * TILE; } // main street south of door
  transitionToLocation({ mapId, x, y, facing: 'down',
    state: { inTown: true, currentTownId: currentTownId, townBuilding: tb } });
}

function enterEastTown() {
  // Intra-Calwick district: stays in town, player.y preserved (aligns with EAST_EXIT rows).
  transitionToLocation({ mapId: 'EAST_TOWN_MAP', x: 1.5 * TILE, y: player.y, facing: 'right',
    state: { inTown: true, currentTownId: currentTownId, townBuilding: 'east' } });
}

function exitEastTown() {
  transitionToLocation({ mapId: 'TOWN_MAP', x: 14.5 * TILE, y: player.y, facing: 'left',
    state: { inTown: true, currentTownId: currentTownId, townBuilding: null } }); // player.y preserved
}

function exitEastTownToWorld() {
  // Leaves town entirely → all location state neutral.
  transitionToLocation({ mapId: 'MAP', x: 7.5 * TILE, y: 1.5 * TILE, facing: 'right', cooldown: true }); // two tiles east of the town entrance
}

function enterWestTown() {
  // Intra-Calwick district: stays in town, player.y preserved (aligns with WEST_EXIT rows).
  transitionToLocation({ mapId: 'WEST_TOWN_MAP', x: 13.5 * TILE, y: player.y, facing: 'left',
    state: { inTown: true, currentTownId: currentTownId, townBuilding: 'west' } });
}

function exitWestTown() {
  transitionToLocation({ mapId: 'TOWN_MAP', x: 1.5 * TILE, y: player.y, facing: 'right',
    state: { inTown: true, currentTownId: currentTownId, townBuilding: null } }); // player.y preserved
}

function enterSluice() {
  transitionToLocation({ mapId: 'SLUICE_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inSluice: true, sluiceFloor: 1 }, cooldown: true }); // top of access shaft, north corridor
}

function exitSluice() {
  // Exits back into east Calwick — restore the town context the sluice cleared.
  transitionToLocation({ mapId: 'EAST_TOWN_MAP', x: 12.5 * TILE, y: 5.5 * TILE, facing: 'down',
    state: { inTown: true, currentTownId: 'calwick', townBuilding: 'east' }, cooldown: true }); // just south of the hatch
}

function descendToSluice2() {
  transitionToLocation({ mapId: 'SLUICE_LEVEL2_MAP', x: 8.5 * TILE, y: 6.5 * TILE, facing: 'down',
    state: { inSluice: true, sluiceFloor: 2 }, cooldown: true }); // one south of ladder-up tile
}

function ascendToSluice1() {
  transitionToLocation({ mapId: 'SLUICE_MAP', x: 8.5 * TILE, y: 11.5 * TILE, facing: 'up',
    state: { inSluice: true, sluiceFloor: 1 }, cooldown: true }); // inspection nook, south corridor
}

function descendToSluice3() {
  transitionToLocation({ mapId: 'SLUICE_LEVEL3_MAP', x: 7.5 * TILE, y: 4.5 * TILE, facing: 'down',
    state: { inSluice: true, sluiceFloor: 3 }, cooldown: true }); // entry shaft, one south of stairs-up
}

function ascendToSluice2() {
  transitionToLocation({ mapId: 'SLUICE_LEVEL2_MAP', x: 12.5 * TILE, y: 11.5 * TILE, facing: 'down',
    state: { inSluice: true, sluiceFloor: 2 }, cooldown: true }); // ordinary feature chamber below stairs; secret corridor stays hidden
}

// The Deep Works sealed room (SLUICE_SECRET_MAP) — reached by stepping onto
// SLUICE_SECRET_ENTRANCE (L3 r7 c14, past the two false walls). Treated as
// "sluiceFloor 4": inSluice stays true so the sluice's encounter/interaction
// machinery keeps working, and every sluiceFloor branch elsewhere already
// checks floors 1-3 explicitly.
function enterSluiceSecret() {
  transitionToLocation({ mapId: 'SLUICE_SECRET_MAP', x: 7.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inSluice: true, sluiceFloor: 4 }, cooldown: true }); // entry corridor, one south of exit tile
}

function exitSluiceSecret() {
  transitionToLocation({ mapId: 'SLUICE_LEVEL3_MAP', x: 11.5 * TILE, y: 7.5 * TILE, facing: 'left',
    state: { inSluice: true, sluiceFloor: 3 }, cooldown: true }); // east pocket floor, just west of false walls
}

// ─── The Upper Reach: the unmarked chamber + the Sunken Gallery ──────────────
// Both areas hang off NORTH_BASIN_NW_MAP and follow the full safe-entrance-
// area pattern (own state flag each — see state.js). Entered by stepping on
// CHAMBER_DOOR (r3 c12) / SUNKEN_STAIR (r9 c4); movement.js holds the tile
// triggers.

function enterBasinChamber() {
  transitionToLocation({ mapId: 'BASIN_CHAMBER_MAP', x: 8.5 * TILE, y: 9.5 * TILE, facing: 'up',
    state: { inBasinChamber: true }, cooldown: true }); // directly inside the threshold
}

function exitBasinChamber() {
  // Once the player has walked out of the unmarked chamber at least twice AND
  // the fourth main quest — the reservoir assignment — has been COMPLETED (the
  // basin report filed back to the supervisor, reservoir_report_filed), the
  // world doesn't just let them step back onto the reach: the dream sequence
  // takes over (basinChamberDreamSequence), ending with them waking at the
  // Drenwick infirmary. It fires exactly once (basin_chamber_dream_done).
  // Gating on reservoir_report_filed means the whole sequence can't happen
  // until MQ4 is finished (not merely assigned); using >= 2 (not === 2) means an
  // early, pre-completion second exit doesn't permanently miss the trigger — it
  // just waits for the next exit after MQ4 is done. Every other exit is the
  // ordinary step to the Reach.
  window.basin_chamber_exits = (window.basin_chamber_exits || 0) + 1;
  if (window.basin_chamber_exits >= 2 && reservoir_report_filed && !window.basin_chamber_dream_done) {
    window.basin_chamber_dream_done = true;
    basinChamberDreamSequence();
    return;
  }
  transitionToLocation({ mapId: 'NORTH_BASIN_NW_MAP', x: 12.5 * TILE, y: 4.5 * TILE, facing: 'down', cooldown: true }); // one tile south of the doorframe
}

// ─── The chamber's second-exit dream and Drenwick waking ────────────────────
// The long monologue plays in the all-white DREAM_MAP (reusing enterDream's
// setup). Its final close proceeds directly to the existing hospital wake.
// The authored Sera/Liora cutaway is the canonical bridge from Lely's final
// dream to her Drenwick infirmary waking. The debug menu can still preview the
// same scene without changing story progression.
// enterDream()'s _dreamReturn stash is deliberately discarded on waking — the
// player does NOT return to the chamber: Esla carried them out of the marshes.
const BASIN_CHAMBER_DREAM_PAGES = [
  ['I remember that night when the four of us took the backroads to the cave. I go hollow when I think about it. The way Jane stood at its mouth, she knew before the rest of us. She’d seen the maw of God. She’d heard the blaring Engine.'],
  ['We brought some beer. No cops were gonna catch us in the middle of the woods. We were fine. Tendrils of cold air coiled out of the cave; you could feel them touching you. You could hear their whispers. Something sweet was in their words. I loved them.'],
  ['It was all fun and games before we entered. We sat around the campfire for a long time just drinking and talking. I don’t remember talking to my friends. We were all alone, alone with the cosmos. Since we were far from the city, the stars were bright and you could see the Milky Way in the sky. It was beautiful.'],
  ['Sarah dared someone to go into the cave. I don’t know if she was even talking to him, but Jeffrey accepted the challenge. His dad was our boy-scout leader and the coach of our soccer team, his son wasn’t one to turn down a dare. You could see the galaxies in the depths of his eyes. The knowing of tomorrow. The Forever Dream begun in his mind. In it, he soared.'],
  ['His first steps were timid, but soon he was several yards into the cave. He shouted my name. The trees spoke it too. A yearning for belonging. I followed him between the stalactites. Sarah and Jane were quick to join us. The stars reflected off the pools of water at the mouth, and were multiplied into millions of dazzling points on the walls. They danced and laughed and drifted between among us. I think I was alive. Only truly then.'],
  ['We walked deeper and deeper. Eventually the cave stopped, and the darkness began. Our thin trail down into the depths ended. A vast expanse opened up before us. I didn’t know Jeffrey had brought a flashlight, but it did little use to illuminate the void. The chilly air ceased. We bathed in warmth. We lived in love.'],
  ['The darkness sang. I remember the words of my mother coming from the black expanse. She was so young. She sang in unearthly tones. She was beyond death. She was with me. And in the dark a shape rumbled and throbbed. It churned, the heaps of flesh writhing and quivering. In places it was torn, and the stars shined through, the universe seen through windows in its skin. Cogs and wires jutted from it. They spun faster and faster. Jane was the only one among us not to avert her eyes. She knew that we could not hide what we were going to see. There was no reason to.'],
  ['The thing bellowed and someone screamed. I faintly remember it being me.'],
  ['In that cave I was not afraid. It was beautiful. So beautiful.'],
  ['The beast spoke to me with my mother’s voice.'],
  ['“You will find the Truth.”'],
];

const ESLA_INFIRMARY_WAKE_PAGES = [
  ['A low plank ceiling. The bog-smell is back — peat, canal water, tallow smoke. You are somewhere with walls again.'],
  ['“There you are.”',
   'Esla is on a stool beside the cot. She looks like she hasn’t slept.'],
  ['“I found you out past the north bank, wandering the marshes. You didn’t answer to your name. You didn’t answer to anything.”'],
  ['“I couldn’t get any sense out of you, so I got you onto a cart and brought you back to Drenwick. The infirmary here did what they could.”'],
  ['“I don’t know what you were doing out there alone. I don’t think I want to.”',
   'She doesn’t ask.'],
  ['“Rest. You’re back now.”'],
];

// Session-only test seam retained for focused fallback coverage. Production
// begins enabled; disabling it skips directly to the established infirmary wake.
// The switch itself is never saved or exposed in player UI.
let SERA_LIORA_NORMAL_ENTRY_ENABLED = true;

function continueAfterBasinChamberDream() {
  if (SERA_LIORA_NORMAL_ENTRY_ENABLED) startSeraLioraCutaway(true);
  else wakeAtDrenwickInfirmary();
}

function basinChamberDreamSequence() {
  inBasinChamber = false;
  enterDream();  // warp to the white space; its _dreamReturn stash is discarded on wake
  dialogue.name      = '';
  dialogue.pages     = BASIN_CHAMBER_DREAM_PAGES;
  dialogue.callbacks = [continueAfterBasinChamberDream];
  dialogue.styleId   = null;
  dialogue.presentation = 'box';
  dialogue.open      = true;
  dialogue.page      = 0;
}

// ─── Sera and Liora: first cutaway, opening increment ───────────────────────
// Each entry explicitly owns its typography and presentation. In particular,
// Sera's elegant style is data-driven here; the renderer never infers styling
// from the displayed speaker name.
const SERA_LIORA_CUTAWAY_BEATS = [
  { character: 'Sera',  name: '',      text: 'Liora.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'white_field', stage: 'white' },
  { character: 'Sera',  name: '',      text: 'Liora, wake up.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'white_field', stage: 'white' },
  { character: 'Liora', name: 'Liora', text: 'I am awake.', styleId: null, presentation: 'box', stage: 'room', lioraPose: 'sleeping' },
  { character: 'Sera',  name: 'Sera',  text: 'You said that five minutes ago.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
  { character: 'Liora', name: 'Liora', text: 'Was I convincing?', styleId: null, presentation: 'box', stage: 'room' },
  { character: 'Sera',  name: 'Sera',  text: 'Not especially.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
  { character: 'Liora', name: 'Liora', text: 'Then let me try again.', styleId: null, presentation: 'box', stage: 'room' },
  { character: 'Sera',  name: 'Sera',  text: 'Open your eyes.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', lioraPose: 'settled', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
  { character: 'Liora', name: 'Liora', text: 'Is something wrong?', styleId: null, presentation: 'box', stage: 'room', lioraPose: 'attentive' },
  { character: 'Sera',  name: 'Sera',  text: 'Quite the opposite. The clouds have sunk below the lower roofs. The upper terraces look as though they’ve floated away.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
  { character: 'Liora', name: 'Liora', text: 'Have they?', styleId: null, presentation: 'box', stage: 'room', lioraPose: 'awake', portraitId: 'cutaway_liora_portrait', portraitSide: 'right' },
  { character: 'Sera',  name: 'Sera',  text: 'Come to the window and decide.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
  { character: 'Liora', name: 'Liora', text: 'They’ll still be floating at noon.', styleId: null, presentation: 'box', stage: 'room', portraitId: 'cutaway_liora_portrait', portraitSide: 'right' },
  { character: 'Sera',  name: 'Sera',  text: 'The clouds won’t. And the starflower stalls are opening.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
  { character: 'Liora', name: 'Liora', text: 'You saved the flowers until the end.', styleId: null, presentation: 'box', stage: 'room', portraitId: 'cutaway_liora_portrait', portraitSide: 'right' },
  { character: 'Sera',  name: 'Sera',  text: 'I know my audience.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
  { character: 'Liora', name: 'Liora', text: 'Five more minutes.', styleId: null, presentation: 'box', stage: 'room', portraitId: 'cutaway_liora_portrait', portraitSide: 'right' },
  { character: 'Sera',  name: 'Sera',  text: 'You spent them.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
  { character: 'Liora', name: 'Liora', text: 'I was asleep. They don’t count.', styleId: null, presentation: 'box', stage: 'room', portraitId: 'cutaway_liora_portrait', portraitSide: 'right' },
  { character: 'Sera',  name: 'Sera',  text: 'Up.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
  { character: 'Liora', name: 'Liora', text: 'All right. But if the town is still attached to the mountain, I’m coming back.', styleId: null, presentation: 'box', stage: 'room', lioraPose: 'sitting', portraitId: 'cutaway_liora_portrait', portraitSide: 'right' },
  { character: 'Sera',  name: 'Sera',  text: 'Agreed.', styleId: SERA_DIALOGUE_STYLE_ID, presentation: 'box', stage: 'room', portraitId: 'cutaway_sera_portrait', portraitSide: 'left' },
];

function showSeraLioraCutawayBeat(index) {
  const beat = SERA_LIORA_CUTAWAY_BEATS[index];
  if (!beat || !seraLioraCutscene.active) return;
  seraLioraCutscene.beat = index;
  seraLioraCutscene.phase = beat.stage === 'white' ? 'white_dialogue' : 'room_dialogue';
  if (beat.lioraPose) seraLioraCutscene.lioraPose = beat.lioraPose;
  openDialogue(beat.name, [[beat.text]], [function () {
    advanceSeraLioraCutawayAfterBeat(index);
  }], {
    styleId: beat.styleId,
    presentation: beat.presentation,
    portraitId: beat.portraitId || null,
    portraitSide: beat.portraitSide || null,
  });
}

function advanceSeraLioraCutawayAfterBeat(index) {
  if (!seraLioraCutscene.active || index !== seraLioraCutscene.beat) return;
  if (index === 0) {
    seraLioraCutscene.phase = 'white_pause';
    seraLioraCutscene.waitFrames = 18;
    return;
  }
  if (index === 1) {
    if (imageAssetBundleSettled('sera_liora_opening')) revealBethanyGuestRoom();
    else seraLioraCutscene.phase = 'asset_wait';
    return;
  }
  if (index < SERA_LIORA_CUTAWAY_BEATS.length - 1) {
    showSeraLioraCutawayBeat(index + 1);
    return;
  }
  continueSeraLioraCutawayAfterOpening();
}

function startSeraLioraCutaway(storyEntry) {
  if (seraLioraCutscene.active) return;
  // Close every player-mode overlay defensively. The cutaway's input route then
  // permits dialogue advancement followed only by its scoped room controls.
  menu.open = false;
  choice.open = false;
  shop.open = false;
  debugMenu.open = false;
  debugInspector.open = false;
  warpMenu.open = false;
  continentMap.open = false;
  accordPanel.open = false;
  player.moving = false;

  storyBattle.reset();
  resetSeraLioraBreakfast();
  resetSeraLioraCourtyard();
  preloadImageAssetBundle('sera_liora_courtyard');
  preloadImageAssetBundle('sera_liora_breakfast');
  seraLioraCutscene.active = true;
  seraLioraCutscene.phase = 'white_dialogue';
  seraLioraCutscene.beat = -1;
  seraLioraCutscene.waitFrames = 0;
  seraLioraCutscene.revealAlpha = 0;
  seraLioraCutscene.lioraPose = 'sleeping';
  seraLioraCutscene.storyEntry = storyEntry === true;
  seraLioraGuestRoomWalk.active = false;
  seraLioraGuestRoomWalk.inputLocked = true;
  seraLioraGuestRoomWalk.moving = false;
  seraLioraGuestRoomWalk.animationTime = 0;
  seraLioraGuestRoomWalk.animationFrame = 1;
  seraLioraGuestRoomWalk.completionCount = 0;
  seraLioraCutscene.startCount++;
  const assetLoadToken = ++seraLioraCutscene.assetLoadToken;
  preloadImageAssetBundle('sera_liora_opening').then(function() {
    if (seraLioraCutscene.active &&
        seraLioraCutscene.assetLoadToken === assetLoadToken &&
        seraLioraCutscene.phase === 'asset_wait') {
      revealBethanyGuestRoom();
    }
  });
  showSeraLioraCutawayBeat(0);
}

// Debug-menu-only preview entry. It stages the same white field that the
// eventual story handoff will inherit, then enters the ordinary cutaway flow.
// No story flag is changed, and the room remains absent from all warp catalogs.
function debugPlaySeraLioraCutaway() {
  if (seraLioraCutscene.active) return false;
  const moved = transitionToLocation({
    mapId: 'DREAM_MAP', x: 7.5 * TILE, y: 7.5 * TILE, facing: 'down'
  });
  if (!moved) return false;

  // A debug preview is not a sleep/dream return path. The scripted ending
  // continues to the existing hospital awakening just like production.
  _dreamReturn = null;
  dialogue.open = false;
  dialogue.page = 0;
  dialogue.callbacks = null;
  dialogue.triggerEncounterId = null;
  dialogue.styleId = null;
  dialogue.presentation = 'box';
  dialogue.portraitId = null;
  dialogue.portraitSide = null;
  startSeraLioraCutaway(false);
  return true;
}

function revealBethanyGuestRoom() {
  if (!seraLioraApproachIsWalkable()) {
    console.error('[Sera/Liora] Invalid presentation approach; preserving the existing safe handoff.');
    endSeraLioraCutawayAtHospital();
    return;
  }
  const moved = transitionToLocation({
    mapId: 'BETHANY_GUEST_ROOM_MAP', x: 7.5 * TILE, y: 7.5 * TILE, facing: 'up'
  });
  if (!moved) {
    endSeraLioraCutawayAtHospital();
    return;
  }
  seraLioraCutscene.phase = 'room_reveal';
  seraLioraCutscene.waitFrames = 40;
  seraLioraCutscene.revealAlpha = 1;
}

// Called by update() before normal player movement. It advances only silent,
// timed beats; spoken beats remain in the established dialogue system.
function updateSeraLioraCutaway() {
  if (!seraLioraCutscene.active) return;
  player.moving = false;
  if (dialogue.open || seraLioraCutscene.waitFrames <= 0) return;

  seraLioraCutscene.waitFrames--;
  if (seraLioraCutscene.phase === 'room_reveal') {
    seraLioraCutscene.revealAlpha = seraLioraCutscene.waitFrames / 40;
  }
  if (seraLioraCutscene.waitFrames > 0) return;

  if (seraLioraCutscene.phase === 'white_pause') {
    showSeraLioraCutawayBeat(1);
  } else if (seraLioraCutscene.phase === 'room_reveal') {
    seraLioraCutscene.revealAlpha = 0;
    showSeraLioraCutawayBeat(2);
  }
}

function seraLioraFreeWalkAssetsReady() {
  return seraLioraApprovedRoomReady();
}

// The opening dialogue's existing continuation point now enters a small,
// transient room-control phase. A failed walk asset does not expose a blank or
// malformed playable scene; it uses the established hospital handoff instead.
function continueSeraLioraCutawayAfterOpening() {
  if (!seraLioraCutscene.active || !seraLioraFreeWalkAssetsReady()) {
    endSeraLioraCutawayAtHospital();
    return false;
  }
  seraLioraCutscene.phase = 'free_walk';
  seraLioraCutscene.waitFrames = 0;
  seraLioraCutscene.revealAlpha = 0;
  seraLioraCutscene.lioraPose = 'standing';
  seraLioraGuestRoomWalk.active = true;
  seraLioraGuestRoomWalk.inputLocked = false;
  seraLioraGuestRoomWalk.x = 350;
  seraLioraGuestRoomWalk.y = 345;
  seraLioraGuestRoomWalk.facing = 'down';
  seraLioraGuestRoomWalk.moving = false;
  seraLioraGuestRoomWalk.animationTime = 0;
  seraLioraGuestRoomWalk.animationFrame = 1;
  seraLioraGuestRoomWalk.lioraX = 270;
  seraLioraGuestRoomWalk.lioraY = 345;
  // No held dialogue/menu key may leak into the first controllable frame.
  clearSeraLioraMovementKeys();
  return true;
}

function endSeraLioraCutawayAtHospital() {
  if (!seraLioraCutscene.active) return false;
  seraLioraGuestRoomWalk.completionCount++;
  storyBattle.reset();
  resetSeraLioraBreakfast();
  resetSeraLioraCourtyard();
  clearSeraLioraMovementKeys();
  const completedStoryEntry = seraLioraCutscene.storyEntry === true;
  seraLioraGuestRoomWalk.active = false;
  seraLioraGuestRoomWalk.inputLocked = true;
  seraLioraGuestRoomWalk.moving = false;
  seraLioraGuestRoomWalk.animationTime = 0;
  seraLioraGuestRoomWalk.animationFrame = 1;
  seraLioraCutscene.active = false;
  seraLioraCutscene.phase = 'complete';
  seraLioraCutscene.storyEntry = false;
  seraLioraCutscene.waitFrames = 0;
  seraLioraCutscene.revealAlpha = 0;
  if (completedStoryEntry && !sera_liora_opening_complete) {
    sera_liora_opening_complete = true;
    syncQuestFlagsToWindow();
  }
  wakeAtDrenwickInfirmary();
  return true;
}

function wakeAtDrenwickInfirmary() {
  _dreamReturn = null;   // discard the dream stash — not returning to the chamber
  // Wake INSIDE the Drenwick infirmary interior. The canonical reset clears every
  // stray location flag (the old hand-cleared list here was the same fragility
  // this refactor removes).
  transitionToLocation({ mapId: 'DRENWICK_INFIRMARY_MAP', x: 7.5 * TILE, y: 8.5 * TILE, facing: 'up',
    state: { inTown: true, currentTownId: 'drenwick', townBuilding: 'infirmary' }, cooldown: true }); // ward aisle by the beds
  dialogue.name      = 'Esla';
  setSpeakerDialoguePages([
    {speakerId:null,lines:ESLA_INFIRMARY_WAKE_PAGES[0]},
    {speakerId:'esla',lines:[ESLA_INFIRMARY_WAKE_PAGES[1][0]]},
    {speakerId:null,lines:[ESLA_INFIRMARY_WAKE_PAGES[1][1]]},
    {speakerId:'esla',lines:ESLA_INFIRMARY_WAKE_PAGES[2]},
    {speakerId:'esla',lines:ESLA_INFIRMARY_WAKE_PAGES[3]},
    {speakerId:'esla',lines:[ESLA_INFIRMARY_WAKE_PAGES[4][0]]},
    {speakerId:null,lines:[ESLA_INFIRMARY_WAKE_PAGES[4][1]]},
    {speakerId:'esla',lines:ESLA_INFIRMARY_WAKE_PAGES[5]},
  ]);
  dialogue.callbacks = [];   // NOT null: handleInteract reads .length right after this returns
  dialogue.styleId   = null;
  dialogue.presentation = 'box';
  dialogue.portraitId = null;
  dialogue.portraitSide = null;
  dialogue.open      = true;
  dialogue.page      = 0;
}

// ─── East Causeway official ferry ───────────────────────────────────────────
// A scripted service across the washed-out span. MainQuest 5 is both the quest
// assignment and the travel authorization; there is no second token or mutable
// ferry flag to duplicate. Ordinary movement remains blocked by WATER on both
// banks, and no conditional EDGE_TRANSITIONS seam is introduced.
function crossCausewayFerry() {
  return waterTravelController.start('causeway_ferry');
}

function descendSunkenGallery() {
  transitionToLocation({ mapId: 'SUNKEN_GALLERY_MAP', x: 2.5 * TILE, y: 3.5 * TILE, facing: 'down',
    state: { inSunkenGallery: true }, cooldown: true }); // foot of the stair, one south of GALLERY_STAIR_UP
}

function ascendSunkenGallery() {
  if (galleryReceiverEncounter.interceptExit()) return false;
  transitionToLocation({ mapId: 'NORTH_BASIN_NW_MAP', x: 4.5 * TILE, y: 10.5 * TILE, facing: 'down', cooldown: true }); // one south of stairhead, EXPOSED_STONE apron
}

// ─── The Dream (DREAM_MAP) ────────────────────────────────────────────────────
// Entered when the weekly strange dream plays (resting in the player's own
// bed, day % 5 === 3 on the five-day week) and left when the dream dialogue closes. Unlike every
// other transition here, the return point isn't a fixed coordinate — it's
// wherever the player fell asleep — so enterDream() stashes the waking world
// (map, position, and the three flags render.js keys its house/town overlays
// on) and exitDream() restores it. The stash is transient on purpose: the
// menu (and therefore saving) can't open while the dream dialogue is up, so
// no save can ever happen mid-dream.
let _dreamReturn = null;

function enterDream() {
  // Stash the FULL waking-world location snapshot (not just the render flags),
  // then transition to the white space. exitDream restores the snapshot, so no
  // location field can be lost across the dream.
  _dreamReturn = {
    map: activeMap, x: player.x, y: player.y, facing: player.facing,
    state: snapshotLocationState(),
  };
  transitionToLocation({ mapId: 'DREAM_MAP', x: 7.5 * TILE, y: 7.5 * TILE, facing: 'down' }); // centre of the white
}

function exitDream() {
  if (!_dreamReturn) return; // defensive: never entered (e.g. audit calling order)
  // A restoration (like save/load), NOT a fresh gameplay transition: reapply the
  // stashed location state + map/position directly, with no cooldown/side effect.
  applyLocationState(_dreamReturn.state);
  // Restoration (like save/load): reconstruct position through the canonical
  // authority from the stashed placement — regional restores commit canonical,
  // discrete restores clear it. mapIdForRef() turns the stashed ref into its id.
  placeAtLocation(mapIdForRef(_dreamReturn.map), _dreamReturn.x, _dreamReturn.y);
  player.facing   = _dreamReturn.facing;
  _dreamReturn    = null;
}

// ─── Edge-based map transitions ───────────────────────────────────────────────
// A general, reusable system for walking off an open EDGE (or a segment of
// one) of a map into an adjacent one, rather than stepping onto a single
// dedicated exit tile. This exists for open outdoor terrain and large
// dungeon/ruin chambers where a whole side of a field, shoreline, or hall
// should be crossable — not just one door. It is a SEPARATE, additive
// system: every point/special-tile transition elsewhere in this file (town
// entrances, dungeon entrances, the bridge gate, building/interior exits,
// stairs, secret passages, and the Verdant Vale legacy-home crossings like
// enterMap2/exitMap2 and enterMapN1/exitMapN1)
// is untouched and keeps working exactly as before, via its own tile ID and
// movement.js curTile check. Not "world-only" — a dungeon/ruin map can use
// this too, as long as it has a stable MAP_REGISTRY id like everything else.
//
// EDGE_TRANSITIONS[mapId][direction] is an ARRAY of segments (not a single
// object) so one edge can have more than one independent opening — e.g. a
// broad crossing plus a separate narrow gap elsewhere on the same side.
// direction is the edge of the CURRENT map being walked off: 'north',
// 'south', 'east', or 'west'.
//
// Each segment:
//   targetMap    MAP_REGISTRY id (string, preferred) or a direct map array
//                reference — either is accepted (requirement: "target map
//                or target map id").
//   targetEdge   'north' | 'south' | 'east' | 'west' — which edge of the
//                TARGET map the player arrives at. This is a separate field
//                rather than always inferred as "the opposite edge," so a
//                non-mirrored connection (an L-shaped join, say) is possible
//                later without changing the system's shape. Every case in
//                this pass uses the natural opposite edge (north<->south,
//                east<->west), matching requirement 2.
//   sourceRange  [min, max] inclusive tile range along the edge being left —
//                columns for north/south, rows for east/west. Outside this
//                range this segment doesn't apply (falls through to the
//                next segment in the array, or to "blocked" if none match).
//   targetRange  optional [min, max]; the along-edge coordinate is clamped
//                into this range on arrival. Defaults to sourceRange if
//                omitted. This is deliberately allowed to differ in size
//                from sourceRange (see the North Basin routes below), so
//                clamping is a real, exercised code path, not dead code.
//   condition    optional () => boolean. If present and returns false, the
//                transition is blocked (no map change) even within range —
//                e.g. a future `day >= 8` drought-exposure gate.
//   blockedText  optional string, shown via showWorldToast() when condition
//                fails.
//
// Coordinate preservation: the tile position running ALONG the edge (column
// for north/south, row for east/west) carries over from source to target,
// clamped into targetRange if needed. The position ACROSS the edge is
// always "one tile inside" the target map's arrival border — the same
// row 13/1 or col 14/1 convention used by every enter*/exit* function in
// this file — and facing is set to continue the direction of travel.
const EDGE_TRANSITIONS = {
  MAINLAND_C9RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9RN13_MAP', targetEdge: 'south', sourceRange: [1, 3] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10RN12_MAP', targetEdge: 'west', sourceRange: [9, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8RN12_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9RN11_MAP', targetEdge: 'north', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_C10RN9_MAP: {
    west: [
      { targetMap: 'MAINLAND_C9RN9_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C9RN9_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C10RN10_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10RN8_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C10RN5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C9RN5_MAP', targetEdge: 'east', sourceRange: [0, 1] },
    ],
    south: [
      { targetMap: 'GREAT_FEN_ENVELOPE_C10RN4_MAP', targetEdge: 'north', sourceRange: [9, 10] },
    ],
  },
  GREAT_FEN_ENVELOPE_C10RN3_MAP: {
    west: [
      { targetMap: 'GREAT_FEN_C9RN3_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
  },
  MAINLAND_C10RN12_MAP: {
    south: [
      { targetMap: 'MAINLAND_C10RN11_MAP', targetEdge: 'north', sourceRange: [4, 5] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9RN12_MAP', targetEdge: 'east', sourceRange: [9, 10] },
    ],
  },
  MAINLAND_C10RN11_MAP: {
    south: [
      { targetMap: 'MAINLAND_C10RN10_MAP', targetEdge: 'north', sourceRange: [2, 10] },
    ],
    north: [
      { targetMap: 'MAINLAND_C10RN12_MAP', targetEdge: 'south', sourceRange: [4, 5] },
    ],
  },
  MAINLAND_C10RN10_MAP: {
    west: [
      { targetMap: 'MAINLAND_C9RN10_MAP', targetEdge: 'east', sourceRange: [2, 4] },
      { targetMap: 'MAINLAND_C9RN10_MAP', targetEdge: 'east', sourceRange: [9, 11] },
      { targetMap: 'MAINLAND_C9RN10_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C10RN11_MAP', targetEdge: 'south', sourceRange: [2, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10RN9_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  GREAT_FEN_ENVELOPE_C10RN4_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10RN5_MAP', targetEdge: 'south', sourceRange: [9, 10] },
    ],
  },
  MAINLAND_C9RN13_MAP: {
    south: [
      { targetMap: 'MAINLAND_C9RN12_MAP', targetEdge: 'north', sourceRange: [1, 3] },
    ],
  },
  MAINLAND_C9RN11_MAP: {
    south: [
      { targetMap: 'MAINLAND_C9RN10_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8RN11_MAP', targetEdge: 'east', sourceRange: [0, 2] },
    ],
    north: [
      { targetMap: 'MAINLAND_C9RN12_MAP', targetEdge: 'south', sourceRange: [0, 2] },
    ],
  },
  GREAT_FEN_ENVELOPE_C10RN1_MAP: {
    west: [
      { targetMap: 'EASTERN_FENS_ENVELOPE_C9RN1_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'EASTERN_FENS_ENVELOPE_C9RN1_MAP', targetEdge: 'east', sourceRange: [10, 12] },
    ],
    north: [
      { targetMap: 'GREAT_FEN_C10RN2_MAP', targetEdge: 'south', sourceRange: [12, 12] },
    ],
  },
  NORTH_BASIN_S_MAP: {
    // North edge: broad open ground (cols 1-14) into the Reservoir's south
    // shore. Source and target ranges match exactly (both maps' open
    // borders are the same width and the landing row is walkable across
    // all of it), so crossing anywhere along this edge preserves the
    // column exactly -- no clamping in normal play. targetRange is omitted
    // here since it defaults to sourceRange when they're identical.
    north: [
      { targetMap: 'NORTH_BASIN_C_MAP', targetEdge: 'south', sourceRange: [1, 14] },
    ],
    // West edge: rows 9-11 into the Silt Flats, matching where the old
    // point-tile crossing already sat. Source and target ranges match
    // exactly here too.
    west: [
      { targetMap: 'NORTH_BASIN_SW_MAP', targetEdge: 'east', sourceRange: [9, 11] },
    ],
    // East edge: an open fen boundary with the South Reservoir Road (SE). The
    // shared shore is now broken fen — reed marsh (this side) meeting reservoir
    // water/reeds (SE) — so the player crosses wherever BOTH sides are permeable:
    // the rows 7-10 reed/road run and the rows 12-13 reed run. Reservoir water and
    // the lone framing trees (rows 3, 6, 11) between them stay closed. Each segment
    // is fully walkable on both sides (continuous-seams fails an edge closed
    // otherwise). Structural reciprocal of NORTH_BASIN_SE_MAP.west; no remap.
    east: [
      { targetMap: 'NORTH_BASIN_SE_MAP', targetEdge: 'west', sourceRange: [7, 10] },
      { targetMap: 'NORTH_BASIN_SE_MAP', targetEdge: 'west', sourceRange: [12, 13] },
    ],
    // South edge: the single col-12 PATH causeway into MAP3_N2 (Drenwick's north fen).
    // The rest of the south edge is wall, so the seam is ONE tile wide (sourceRange
    // [12,12]) — the former NORTH_BASIN_ENTRANCE/NORTH_BASIN_EXIT point crossing.
    // Reciprocal of MAP3_N2.north; both sides are the col-12 causeway road.
    south: [
      { targetMap: 'MAP3_N2', targetEdge: 'north', sourceRange: [12, 12] },
    ],
  },
  NORTH_BASIN_SE_MAP: {
    // West edge: reciprocal of NORTH_BASIN_S_MAP.east — an open fen boundary
    // crossable wherever both shores are permeable (the rows 7-10 reed/road run
    // and the rows 12-13 reed run); reservoir water and the framing trees between
    // them stay closed.
    west: [
      { targetMap: 'NORTH_BASIN_S_MAP', targetEdge: 'east', sourceRange: [7, 10] },
      { targetMap: 'NORTH_BASIN_S_MAP', targetEdge: 'east', sourceRange: [12, 13] },
    ],
    // South edge: broad fen entrance to the northern bank of Eastern Canal Banks.
    south: [
      { targetMap: 'DRENWICK_EAST_CANAL_MAP', targetEdge: 'north', sourceRange: [1, 14] },
    ],
    // Broad fen shoulders surround the one-tile eastbound road.
    east: [
      { targetMap: 'EAST_CAUSEWAY_MAP', targetEdge: 'west', sourceRange: [6, 10] },
    ],
  },
  EAST_CAUSEWAY_MAP: {
    west: [
      { targetMap: 'NORTH_BASIN_SE_MAP', targetEdge: 'east', sourceRange: [6, 10] },
    ],
  },
  // MQ5 eastward terrain route and northbound Valmere hook. These are ordinary reciprocal structural seams;
  // access remains gated by the ferry because East Causeway has no movement seam
  // into Eastern Bank. Three-cell mouths give the player a safe continuous handoff
  // while the one-tile road remains visually legible at each turn.
  EASTERN_BANK_MAP: {
    east: [
      { targetMap: 'EASTERN_FENS_EMBANKMENT_W_MAP', targetEdge: 'west', sourceRange: [7, 9] },
    ],
  },
  EASTERN_FENS_EMBANKMENT_W_MAP: {
    west: [{ targetMap: 'EASTERN_BANK_MAP', targetEdge: 'east', sourceRange: [7, 9] }],
    east: [{ targetMap: 'EASTERN_FENS_EMBANKMENT_E_MAP', targetEdge: 'west', sourceRange: [2, 4] }],
    south: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C6R3_MAP', targetEdge: 'north', sourceRange: [4, 4] }],
  },
  EASTERN_FENS_EMBANKMENT_E_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_EMBANKMENT_W_MAP', targetEdge: 'east', sourceRange: [2, 4] }],
    north: [{ targetMap: 'EASTERN_FENS_REEDBELT_N_MAP', targetEdge: 'south', sourceRange: [11, 13] }],
  },
  EASTERN_FENS_REEDBELT_N_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_EMBANKMENT_E_MAP', targetEdge: 'north', sourceRange: [11, 13] }],
    east: [{ targetMap: 'EASTERN_FENS_REEDBELT_E_MAP', targetEdge: 'west', sourceRange: [9, 11] }],
    north: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C7R0_MAP', targetEdge: 'south', sourceRange: [7, 7] }],
    west: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C6R1_MAP', targetEdge: 'east', sourceRange: [4, 4] }],
  },
  EASTERN_FENS_REEDBELT_E_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_REEDBELT_N_MAP', targetEdge: 'east', sourceRange: [9, 11] }],
    south: [{ targetMap: 'EASTERN_FENS_REEDBELT_S_MAP', targetEdge: 'north', sourceRange: [3, 5] }],
    north: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C8R0_MAP', targetEdge: 'south', sourceRange: [8, 8] }],
  },
  EASTERN_FENS_REEDBELT_S_MAP: {
    north: [{ targetMap: 'EASTERN_FENS_REEDBELT_E_MAP', targetEdge: 'south', sourceRange: [3, 5] }],
    east: [{ targetMap: 'EASTERN_FENS_DRY_RISE_APPROACH_MAP', targetEdge: 'west', sourceRange: [5, 7] }],
  },
  EASTERN_FENS_DRY_RISE_APPROACH_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_REEDBELT_S_MAP', targetEdge: 'east', sourceRange: [5, 7] }],
    south: [{ targetMap: 'EASTERN_FENS_DRY_RISE_MAP', targetEdge: 'north', sourceRange: [11, 13] }],
  },
  EASTERN_FENS_DRY_RISE_MAP: {
    north: [{ targetMap: 'EASTERN_FENS_DRY_RISE_APPROACH_MAP', targetEdge: 'south', sourceRange: [11, 13] }],
    east: [{ targetMap: 'EASTERN_FENS_DRAINAGE_SW_MAP', targetEdge: 'west', sourceRange: [10, 12] }],
    south: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C9R4_MAP', targetEdge: 'north', sourceRange: [8, 8] }],
  },
  EASTERN_FENS_DRAINAGE_SW_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_DRY_RISE_MAP', targetEdge: 'east', sourceRange: [10, 12] }],
    north: [{ targetMap: 'EASTERN_FENS_DRAINAGE_NW_MAP', targetEdge: 'south', sourceRange: [2, 4] }],
  },
  EASTERN_FENS_DRAINAGE_NW_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_DRAINAGE_SW_MAP', targetEdge: 'north', sourceRange: [2, 4] }],
    east: [{ targetMap: 'EASTERN_FENS_WORKED_REEDS_MAP', targetEdge: 'west', sourceRange: [10, 12] }],
    north: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C10R1_MAP', targetEdge: 'south', sourceRange: [11, 11] }],
  },
  EASTERN_FENS_WORKED_REEDS_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_DRAINAGE_NW_MAP', targetEdge: 'east', sourceRange: [10, 12] }],
    east: [{ targetMap: 'EASTERN_FENS_MANAGED_REEDS_MAP', targetEdge: 'west', sourceRange: [1, 3] }],
    south: [{ targetMap: 'EASTERN_FENS_REED_HOLLOW_MAP', targetEdge: 'north', sourceRange: [2, 2] }],
  },
  EASTERN_FENS_MANAGED_REEDS_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_WORKED_REEDS_MAP', targetEdge: 'east', sourceRange: [1, 3] }],
    south: [{ targetMap: 'EASTERN_FENS_TRAVELLERS_RISE_MAP', targetEdge: 'north', sourceRange: [9, 11] }],
  },
  EASTERN_FENS_TRAVELLERS_RISE_MAP: {
    north: [{ targetMap: 'EASTERN_FENS_MANAGED_REEDS_MAP', targetEdge: 'south', sourceRange: [9, 11] }],
    east: [{ targetMap: 'EASTERN_FENS_WIDE_WATER_MAP', targetEdge: 'west', sourceRange: [7, 9] }],
  },
  EASTERN_FENS_WIDE_WATER_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_TRAVELLERS_RISE_MAP', targetEdge: 'east', sourceRange: [7, 9] }],
    south: [{ targetMap: 'EASTERN_FENS_CHANNEL_APPROACH_W_MAP', targetEdge: 'north', sourceRange: [3, 5] }],
    north: [{ targetMap: 'EASTERN_FENS_BRIDGE_INLET_W_MAP', targetEdge: 'south', sourceRange: [4, 4] }],
  },
  EASTERN_FENS_CHANNEL_APPROACH_W_MAP: {
    north: [{ targetMap: 'EASTERN_FENS_WIDE_WATER_MAP', targetEdge: 'south', sourceRange: [3, 5] }],
    east: [{ targetMap: 'EASTERN_FENS_CHANNEL_APPROACH_E_MAP', targetEdge: 'west', sourceRange: [11, 13] }],
  },
  EASTERN_FENS_CHANNEL_APPROACH_E_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_CHANNEL_APPROACH_W_MAP', targetEdge: 'east', sourceRange: [11, 13] }],
    east: [{ targetMap: 'EASTERN_FENS_VALMERE_ROAD_TURN_MAP', targetEdge: 'west', sourceRange: [4, 6] }],
  },
  EASTERN_FENS_VALMERE_ROAD_TURN_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_CHANNEL_APPROACH_E_MAP', targetEdge: 'east', sourceRange: [4, 6] }],
    north: [{ targetMap: 'EASTERN_FENS_CHANNEL_ROAD_S_MAP', targetEdge: 'south', sourceRange: [7, 9] }],
    south: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C15R5_MAP', targetEdge: 'north', sourceRange: [7, 9] }],
  },
  EASTERN_FENS_CHANNEL_ROAD_S_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_VALMERE_ROAD_TURN_MAP', targetEdge: 'north', sourceRange: [7, 9] }],
    north: [{ targetMap: 'EASTERN_FENS_CHANNEL_ROAD_MID_MAP', targetEdge: 'south', sourceRange: [4, 6] }],
  },
  EASTERN_FENS_CHANNEL_ROAD_MID_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_CHANNEL_ROAD_S_MAP', targetEdge: 'north', sourceRange: [4, 6] }],
    north: [{ targetMap: 'EASTERN_FENS_CHANNEL_ROAD_N_MAP', targetEdge: 'south', sourceRange: [9, 11] }],
  },
  EASTERN_FENS_CHANNEL_ROAD_N_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_CHANNEL_ROAD_MID_MAP', targetEdge: 'north', sourceRange: [9, 11] }],
    north: [{ targetMap: 'EASTERN_FENS_VALMERE_REVEAL_MAP', targetEdge: 'south', sourceRange: [6, 8] }],
  },
  EASTERN_FENS_VALMERE_REVEAL_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_CHANNEL_ROAD_N_MAP', targetEdge: 'north', sourceRange: [6, 8] }],
    east: [{ targetMap: 'EASTERN_FENS_VALMERE_SHORE_W_MAP', targetEdge: 'west', sourceRange: [9, 11] }],
    west: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C14R0_MAP', targetEdge: 'east', sourceRange: [6, 8] }],
  },
  VALMERE_EXPANSE_C13RN6_MAP: {
    "east": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                12
            ]
        }
    ],
    south: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C13RN5_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C13RN5_MAP', targetEdge: 'north', sourceRange: [7, 14] },
    ],
    west: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN6_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
  },
  VALMERE_EXPANSE_C14RN6_MAP: {
    "south": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                12
            ]
        }
    ],
    "west": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                12
            ]
        }
    ]
},
  VALMERE_EXPANSE_C14RN5_MAP: {
    "north": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "VALMERE_EXPANSE_C15RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                11
            ]
        }
    ]
},
  VALMERE_EXPANSE_C15RN5_MAP: {
    "west": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                11
            ]
        }
    ]
},
  VALMERE_EXPANSE_C13RN4_MAP: {
    "south": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                1,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C13RN5_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN4_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN4_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
  },
  VALMERE_EXPANSE_C14RN4_MAP: {
    "north": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                13
            ]
        }
    ],
    "south": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                9
            ]
        }
    ],
    "west": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                1,
                14
            ]
        }
    ]
},
  VALMERE_EXPANSE_C13RN3_MAP: {
    "south": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  VALMERE_EXPANSE_C14RN3_MAP: {
    "west": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                9
            ]
        }
    ],
    "south": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  VALMERE_EXPANSE_C13RN2_MAP: {
    "south": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                1,
                5
            ]
        },
        {
            "targetMap": "VALMERE_EXPANSE_C13RN1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "VALMERE_EXPANSE_C14RN2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    west: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN2_MAP', targetEdge: 'east', sourceRange: [4, 11] },
    ],
  },
  VALMERE_EXPANSE_C14RN2_MAP: {
    "west": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "VALMERE_EXPANSE_C13RN2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C14RN1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C14RN1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                13
            ]
        }
    ],
    "north": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  VALMERE_EXPANSE_C13RN1_MAP: {
    "north": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                1,
                5
            ]
        },
        {
            "targetMap": "VALMERE_EXPANSE_C13RN2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C14RN1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    west: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN1_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
},
  EASTERN_FENS_ENVELOPE_C14RN1_MAP: {
    "west": [
        {
            "targetMap": "VALMERE_EXPANSE_C13RN1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "VALMERE_EXPANSE_C14RN2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "VALMERE_EXPANSE_C14RN2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                13
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C14R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                13
            ]
        }
    ]
},
  EASTERN_FENS_ENVELOPE_C14R0_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C14RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_FENS_VALMERE_REVEAL_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                8
            ]
        }
    ]
},
  EASTERN_FENS_ENVELOPE_C18R1_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_FENS_MORNAY_THRESHOLD_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                9
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_SHORE_C18R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                15
            ]
        }
    ]
},
  EASTERN_SHORE_C18R2_MAP: {
    "east": [
        {
            "targetMap": "EASTERN_SHORE_C19R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C18R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_SHORE_C18R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                15
            ]
        }
    ]
},
  EASTERN_SHORE_C19R2_MAP: {
    "south": [
        {
            "targetMap": "EASTERN_SHORE_C19R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_C19R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_C18R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_C20R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_C20R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                14
            ]
        }
    ]
},
  EASTERN_SHORE_C20R2_MAP: {
    "west": [
        {
            "targetMap": "EASTERN_SHORE_C19R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_C19R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C21R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  EASTERN_SHORE_C18R3_MAP: {
    "south": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C18R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C18R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_C19R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C17R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "EASTERN_SHORE_C18R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                15
            ]
        }
    ]
},
  EASTERN_SHORE_C19R3_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_SHORE_C19R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_C19R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_SHORE_C19R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_C19R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_C18R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                10
            ]
        }
    ]
},
  EASTERN_SHORE_C19R4_MAP: {
    "west": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C18R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "EASTERN_SHORE_C19R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_C19R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C19R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ]
},
  EASTERN_FENS_ENVELOPE_C15R5_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_FENS_VALMERE_ROAD_TURN_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                9
            ]
        }
    ],
    "south": [
        {
            "targetMap": "SOUTHERN_MORAINE_C15R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                13
            ]
        }
    ]
},
  SOUTHERN_MORAINE_C14R6_MAP: {
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C13R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C14R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C14R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_C15R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                7
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_C15R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                14
            ]
        }
    ]
},
  SOUTHERN_MORAINE_C15R6_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C15R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_C14R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                7,
                7
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_C14R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                11
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_C16R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                14
            ]
        }
    ]
},
  SOUTHERN_MORAINE_C16R6_MAP: {
    "south": [
        {
            "targetMap": "SOUTHERN_MORAINE_C16R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_C15R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_C17R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                14
            ]
        }
    ]
},
  SOUTHERN_MORAINE_C17R6_MAP: {
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C18R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                13
            ]
        }
    ],
    "south": [
        {
            "targetMap": "SOUTHERN_MORAINE_C17R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_C16R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C17R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                12
            ]
        }
    ]
},
  SOUTHERN_MORAINE_C16R7_MAP: {
    south: [
      { targetMap: 'MAINLAND_C16R8_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_C16R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_C17R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  SOUTHERN_MORAINE_C17R7_MAP: {
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_C16R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C17R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_C17R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        }
    ],
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C18R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                1,
                3
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C18R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                14
            ]
        }
    ]
},
  EASTERN_FENS_VALMERE_SHORE_W_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_VALMERE_REVEAL_MAP', targetEdge: 'east', sourceRange: [9, 11] }],
    east: [{ targetMap: 'EASTERN_FENS_VALMERE_SHORE_E_MAP', targetEdge: 'west', sourceRange: [9, 11] }],
  },
  EASTERN_FENS_VALMERE_SHORE_E_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_VALMERE_SHORE_W_MAP', targetEdge: 'east', sourceRange: [9, 11] }],
    east: [{ targetMap: 'EASTERN_FENS_MORNAY_THRESHOLD_MAP', targetEdge: 'west', sourceRange: [9, 11] }],
  },
  EASTERN_FENS_MORNAY_THRESHOLD_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_VALMERE_SHORE_E_MAP', targetEdge: 'east', sourceRange: [9, 11] }],
    north: [{ targetMap: 'EASTERN_FENS_MORNAY_APPROACH_E_MAP', targetEdge: 'south', sourceRange: [6, 9] }],
    south: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C18R1_MAP', targetEdge: 'north', sourceRange: [7, 9] }],
  },
  EASTERN_FENS_MORNAY_APPROACH_E_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_MORNAY_THRESHOLD_MAP', targetEdge: 'north', sourceRange: [6, 9] }],
    west: [{ targetMap: 'EASTERN_FENS_MORNAY_APPROACH_M_MAP', targetEdge: 'east', sourceRange: [5, 9] }],
  },
  EASTERN_FENS_MORNAY_APPROACH_M_MAP: {
    east: [{ targetMap: 'EASTERN_FENS_MORNAY_APPROACH_E_MAP', targetEdge: 'west', sourceRange: [5, 9] }],
    west: [{ targetMap: 'EASTERN_FENS_MORNAY_APPROACH_W_MAP', targetEdge: 'east', sourceRange: [5, 9] }],
    north: [{ targetMap: 'EASTERN_FENS_MORNAY_NECK_ROAD_MAP', targetEdge: 'south', sourceRange: [7, 9] }],
  },
  EASTERN_FENS_MORNAY_APPROACH_W_MAP: {
    east: [{ targetMap: 'EASTERN_FENS_MORNAY_APPROACH_M_MAP', targetEdge: 'west', sourceRange: [5, 9] }],
  },
  // The Mornay peninsula (row -2: Sheltered Cove / Neck Road / Exposed
  // Eastern Shore; row -3: Western Harbour Shore / Northern Crown / Exposed
  // Point) -- one coherent, irregular landform extending north into Valmere.
  // The road continues north from EASTERN_FENS_MORNAY_APPROACH_M_MAP through
  // the neck (NECK_ROAD_MAP) to the crown (TOWN_APPROACH_MAP). The crown's
  // paired TOWN_ENTRANCE cells enter the discrete Mornay exterior; regional
  // seams remain concerned only with the peninsula geography.
  EASTERN_FENS_MORNAY_NECK_ROAD_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_MORNAY_APPROACH_M_MAP', targetEdge: 'north', sourceRange: [7, 9] }],
    north: [{ targetMap: 'EASTERN_FENS_MORNAY_TOWN_APPROACH_MAP', targetEdge: 'south', sourceRange: [7, 9] }],
    west: [{ targetMap: 'EASTERN_FENS_MORNAY_WESTERN_COVE_MAP', targetEdge: 'east', sourceRange: [6, 8] }],
    east: [{ targetMap: 'EASTERN_FENS_MORNAY_EASTERN_SHORE_MAP', targetEdge: 'west', sourceRange: [6, 8] }],
  },
  EASTERN_FENS_MORNAY_WESTERN_COVE_MAP: {
    east: [{ targetMap: 'EASTERN_FENS_MORNAY_NECK_ROAD_MAP', targetEdge: 'west', sourceRange: [6, 8] }],
    north: [{ targetMap: 'EASTERN_FENS_MORNAY_HARBOUR_SHORE_MAP', targetEdge: 'south', sourceRange: [10, 12] }],
  },
  EASTERN_FENS_MORNAY_EASTERN_SHORE_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_MORNAY_NECK_ROAD_MAP', targetEdge: 'east', sourceRange: [6, 8] }],
    north: [{ targetMap: 'EASTERN_FENS_MORNAY_EASTERN_POINT_MAP', targetEdge: 'south', sourceRange: [3, 5] }],
  },
  EASTERN_FENS_MORNAY_HARBOUR_SHORE_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_MORNAY_WESTERN_COVE_MAP', targetEdge: 'north', sourceRange: [10, 12] }],
    east: [{ targetMap: 'EASTERN_FENS_MORNAY_TOWN_APPROACH_MAP', targetEdge: 'west', sourceRange: [6, 8] }],
  },
  EASTERN_FENS_MORNAY_TOWN_APPROACH_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_MORNAY_NECK_ROAD_MAP', targetEdge: 'north', sourceRange: [7, 9] }],
    west: [{ targetMap: 'EASTERN_FENS_MORNAY_HARBOUR_SHORE_MAP', targetEdge: 'east', sourceRange: [6, 8] }],
    east: [{ targetMap: 'EASTERN_FENS_MORNAY_EASTERN_POINT_MAP', targetEdge: 'west', sourceRange: [10, 12] }],
  },
  EASTERN_FENS_MORNAY_EASTERN_POINT_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_MORNAY_EASTERN_SHORE_MAP', targetEdge: 'north', sourceRange: [3, 5] }],
    west: [{ targetMap: 'EASTERN_FENS_MORNAY_TOWN_APPROACH_MAP', targetEdge: 'east', sourceRange: [10, 12] }],
  },
  // Eastern Fens envelope (Phase 2) — walkable infill pockets off the route. The
  // bridge inlet hangs north off the WIDE_WATER timber bridge as a dead-end reed
  // inlet; the reed hollow hangs south off WORKED_REEDS. No route shortcut.
  EASTERN_FENS_BRIDGE_INLET_W_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_WIDE_WATER_MAP', targetEdge: 'north', sourceRange: [4, 4] }],
    east: [{ targetMap: 'EASTERN_FENS_BRIDGE_INLET_E_MAP', targetEdge: 'west', sourceRange: [6, 8] }],
  },
  EASTERN_FENS_BRIDGE_INLET_E_MAP: {
    west: [{ targetMap: 'EASTERN_FENS_BRIDGE_INLET_W_MAP', targetEdge: 'east', sourceRange: [6, 8] }],
    south: [{ targetMap: 'EASTERN_FENS_CHANNEL_ELBOW_MAP', targetEdge: 'north', sourceRange: [7, 9] }],
  },
  EASTERN_FENS_CHANNEL_ELBOW_MAP: {
    north: [{ targetMap: 'EASTERN_FENS_BRIDGE_INLET_E_MAP', targetEdge: 'south', sourceRange: [7, 9] }],
  },
  EASTERN_FENS_REED_HOLLOW_MAP: {
    north: [{ targetMap: 'EASTERN_FENS_WORKED_REEDS_MAP', targetEdge: 'south', sourceRange: [2, 2] }],
  },
  // Western off-road pockets (dead-end reciprocal seams off the route). No shortcut.
  EASTERN_FENS_ENVELOPE_C6R3_MAP: {
    north: [{ targetMap: 'EASTERN_FENS_EMBANKMENT_W_MAP', targetEdge: 'south', sourceRange: [4, 4] }],
  },
  EASTERN_FENS_ENVELOPE_C10R1_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_DRAINAGE_NW_MAP', targetEdge: 'north', sourceRange: [11, 11] }],
  },
  EASTERN_FENS_ENVELOPE_C9R4_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_FENS_DRY_RISE_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                8
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C9R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                9
            ]
        }
    ]
},
  // Bounded NW open-fen expansion off the reedbelt (walkable, hard-pool
  // encounters enabled). The north border now opens onto the Great Fen via
  // the converted EASTERN_FENS_ENVELOPE_C7RN1_MAP/C8RN1_MAP entry chunks.
  // Still never seamed to North Basin.
  EASTERN_FENS_ENVELOPE_C7R0_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_REEDBELT_N_MAP', targetEdge: 'north', sourceRange: [7, 7] }],
    east: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C8R0_MAP', targetEdge: 'west', sourceRange: [7, 7] }],
    north: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C7RN1_MAP', targetEdge: 'south', sourceRange: [7, 9] }],
  },
  EASTERN_FENS_ENVELOPE_C8R0_MAP: {
    south: [{ targetMap: 'EASTERN_FENS_REEDBELT_E_MAP', targetEdge: 'north', sourceRange: [8, 8] }],
    west: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C7R0_MAP', targetEdge: 'east', sourceRange: [7, 7] }],
    north: [{ targetMap: 'EASTERN_FENS_ENVELOPE_C8RN1_MAP', targetEdge: 'south', sourceRange: [7, 9] }],
  },
  EASTERN_FENS_ENVELOPE_C6R1_MAP: {
    east: [{ targetMap: 'EASTERN_FENS_REEDBELT_N_MAP', targetEdge: 'west', sourceRange: [4, 4] }],
  },
  GREAT_FEN_C1RN5_MAP: {
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                1,
                1
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                8
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C1RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C2RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  GREAT_FEN_C2RN5_MAP: {
    "east": [
        {
            "targetMap": "GREAT_FEN_C3RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C2RN4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                2
            ]
        },
        {
            "targetMap": "GREAT_FEN_C2RN4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C2RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C1RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  GREAT_FEN_C3RN5_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C3RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C3RN4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C2RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C4RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  GREAT_FEN_C4RN5_MAP: {
    "west": [
        {
            "targetMap": "GREAT_FEN_C3RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C4RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C5RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C4RN4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  GREAT_FEN_C5RN5_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C5RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C5RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C5RN4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C4RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  GREAT_FEN_C2RN4_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_C2RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                2
            ]
        },
        {
            "targetMap": "GREAT_FEN_C2RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C3RN4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  GREAT_FEN_C3RN4_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_C3RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C2RN4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C4RN4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C3RN3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                15
            ]
        }
    ]
},
  GREAT_FEN_C4RN4_MAP: {
    "south": [
        {
            "targetMap": "GREAT_FEN_C4RN3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C5RN4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_C4RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C3RN4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  GREAT_FEN_C5RN4_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_C5RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C5RN3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C4RN4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C6RN4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  GREAT_FEN_C6RN4_MAP: {
    "east": [
        {
            "targetMap": "GREAT_FEN_C7RN4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C5RN4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C6RN3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ]
},
  GREAT_FEN_C7RN4_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C7RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C7RN3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C6RN4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C8RN4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                10
            ]
        }
    ]
},
  GREAT_FEN_C3RN3_MAP: {
    "east": [
        {
            "targetMap": "GREAT_FEN_C4RN3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_C3RN4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                15
            ]
        }
    ]
},
  GREAT_FEN_C4RN3_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_C4RN4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C3RN3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C5RN3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                9
            ]
        }
    ]
},
  GREAT_FEN_C5RN3_MAP: {
    "west": [
        {
            "targetMap": "GREAT_FEN_C4RN3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                9
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_C5RN4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C6RN3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C5RN2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                15
            ]
        }
    ]
},
  GREAT_FEN_C6RN3_MAP: {
    "east": [
        {
            "targetMap": "GREAT_FEN_C7RN3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C6RN2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "GREAT_FEN_C6RN2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                7
            ]
        },
        {
            "targetMap": "GREAT_FEN_C6RN2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_C6RN4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C5RN3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  GREAT_FEN_C7RN3_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_C7RN4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C7RN2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C6RN3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C8RN3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  GREAT_FEN_C8RN3_MAP: {
    "west": [
        {
            "targetMap": "GREAT_FEN_C7RN3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C8RN4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C8RN2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "GREAT_FEN_C8RN2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C9RN3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  GREAT_FEN_C9RN3_MAP: {
    north: [
      { targetMap: 'GREAT_FEN_ENVELOPE_C9RN4_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'GREAT_FEN_C9RN2_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'GREAT_FEN_C8RN3_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'GREAT_FEN_ENVELOPE_C10RN3_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
  },
  GREAT_FEN_C5RN2_MAP: {
    "east": [
        {
            "targetMap": "GREAT_FEN_C6RN2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "GREAT_FEN_C6RN2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_C5RN3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                15
            ]
        }
    ]
},
  GREAT_FEN_C6RN2_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_C6RN3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "GREAT_FEN_C6RN3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                7
            ]
        },
        {
            "targetMap": "GREAT_FEN_C6RN3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C6RN1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C5RN2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "GREAT_FEN_C5RN2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C7RN2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  GREAT_FEN_C7RN2_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_C7RN3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C6RN2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C8RN2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                9
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C7RN1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  GREAT_FEN_C8RN2_MAP: {
    "east": [
        {
            "targetMap": "GREAT_FEN_C9RN2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                5
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_C8RN3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "GREAT_FEN_C8RN3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C7RN2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                9
            ]
        }
    ]
},
  GREAT_FEN_C9RN2_MAP: {
    north: [
      { targetMap: 'GREAT_FEN_C9RN3_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    south: [
      { targetMap: 'EASTERN_FENS_ENVELOPE_C9RN1_MAP', targetEdge: 'north', sourceRange: [3, 12] },
      { targetMap: 'EASTERN_FENS_ENVELOPE_C9RN1_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'GREAT_FEN_C8RN2_MAP', targetEdge: 'east', sourceRange: [0, 5] },
    ],
    east: [
      { targetMap: 'GREAT_FEN_C10RN2_MAP', targetEdge: 'west', sourceRange: [2, 12] },
    ],
  },
  GREAT_FEN_C10RN2_MAP: {
    west: [
      { targetMap: 'GREAT_FEN_C9RN2_MAP', targetEdge: 'east', sourceRange: [2, 12] },
    ],
    south: [
      { targetMap: 'GREAT_FEN_ENVELOPE_C10RN1_MAP', targetEdge: 'north', sourceRange: [12, 12] },
    ],
  },
  EASTERN_FENS_ENVELOPE_C6RN1_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_C6RN2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C7RN1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  EASTERN_FENS_ENVELOPE_C7RN1_MAP: {
    "west": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C6RN1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C7R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                9
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C8RN1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                4
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_C7RN2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  EASTERN_FENS_ENVELOPE_C8RN1_MAP: {
    "south": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C8R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                9
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C7RN1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                4
            ]
        }
    ]
},
  EASTERN_FENS_ENVELOPE_C9RN1_MAP: {
    north: [
      { targetMap: 'GREAT_FEN_C9RN2_MAP', targetEdge: 'south', sourceRange: [3, 12] },
      { targetMap: 'GREAT_FEN_C9RN2_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'GREAT_FEN_ENVELOPE_C10RN1_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'GREAT_FEN_ENVELOPE_C10RN1_MAP', targetEdge: 'west', sourceRange: [10, 12] },
    ],
  },
  DRENWICK_EAST_CANAL_MAP: {
    north: [
      { targetMap: 'NORTH_BASIN_SE_MAP', targetEdge: 'south', sourceRange: [1, 14] },
    ],
    // The unbroken WATER canal at row 5 separates these two structural west
    // ranges. Continuous View selects either range independently; the gap stays
    // ordinary collision and is never transition-authorized.
    west: [
      { targetMap: 'MAP3_N2', targetEdge: 'east', sourceRange: [1, 4] },
      { targetMap: 'MAP3_N2', targetEdge: 'east', sourceRange: [6, 13] },
    ],
    south: [
      { targetMap: 'THORNMERE_NORTH_FEN_MAP', targetEdge: 'north', sourceRange: [1, 14] },
    ],
    // The canal WATER at row 5 separates two short shoreline entrances into
    // Thornmere's Canal Head. Both ranges are structural-only and reciprocal.
    east: [
      { targetMap: 'THORNMERE_CANAL_HEAD_MAP', targetEdge: 'west', sourceRange: [2, 4] },
      { targetMap: 'THORNMERE_CANAL_HEAD_MAP', targetEdge: 'west', sourceRange: [6, 8] },
    ],
  },
  THORNMERE_CANAL_HEAD_MAP: {
    west: [
      { targetMap: 'DRENWICK_EAST_CANAL_MAP', targetEdge: 'east', sourceRange: [2, 4] },
      { targetMap: 'DRENWICK_EAST_CANAL_MAP', targetEdge: 'east', sourceRange: [6, 8] },
    ],
  },
  THORNMERE_NORTH_FEN_MAP: {
    north: [
      { targetMap: 'DRENWICK_EAST_CANAL_MAP', targetEdge: 'south', sourceRange: [1, 14] },
    ],
    west: [
      { targetMap: 'MAP3_N1', targetEdge: 'east', sourceRange: [1, 13] },
    ],
    // Thornmere's lake blocks the middle of this edge. The two independently
    // selected structural ranges land on its west and east north-shore arms.
    south: [
      { targetMap: 'MAP4', targetEdge: 'north', sourceRange: [1, 2] },
      { targetMap: 'MAP4', targetEdge: 'north', sourceRange: [13, 14] },
    ],
  },
  NORTH_BASIN_C_MAP: {
    south: [
      { targetMap: 'NORTH_BASIN_S_MAP', targetEdge: 'north', sourceRange: [1, 14] },
    ],
  },
  // Mirewood — two separated flooded-marsh openings into the Silt Flats. All
  // other sides are blocked terrain/border; the row-5 gap remains impassable.
  NORTH_BASIN_MIREWOOD_MAP: {
    east: [
      { targetMap: 'NORTH_BASIN_SW_MAP', targetEdge: 'west', sourceRange: [1, 4] },
      { targetMap: 'NORTH_BASIN_SW_MAP', targetEdge: 'west', sourceRange: [6, 9] },
    ],
  },
  NORTH_BASIN_SW_MAP: {
    east: [
      { targetMap: 'NORTH_BASIN_S_MAP', targetEdge: 'west', sourceRange: [9, 11] },
    ],
    // North edge: cols 1-10 into the West Shore's south edge. The range stops
    // at col 10 (not 14) because the Silt Flats' reservoir finger (rows 1-3,
    // cols 11-13, WATER) backs onto the east end of this edge -- landing a
    // crossing there would strand the player on water. Source and target
    // ranges match exactly, so crossings within 1-10 never clamp. (Replaces
    // the old NORTH_BASIN_W_EXIT/ENTRANCE point-tile, retired like 84-87.)
    north: [
      { targetMap: 'NORTH_BASIN_W_MAP', targetEdge: 'south', sourceRange: [1, 10] },
    ],
    west: [
      { targetMap: 'NORTH_BASIN_MIREWOOD_MAP', targetEdge: 'east', sourceRange: [1, 4] },
      { targetMap: 'NORTH_BASIN_MIREWOOD_MAP', targetEdge: 'east', sourceRange: [6, 9] },
    ],
  },
  NORTH_BASIN_W_MAP: {
    south: [
      { targetMap: 'NORTH_BASIN_SW_MAP', targetEdge: 'north', sourceRange: [1, 10] },
    ],
    // West edge: two marsh crossings into the West Mire (NORTH_BASIN_W2_MAP) — rows
    // 3-6 and 9-11, where the reed shore is walkable on both sides. A scrubby TREE
    // hummock (rows 7-8) and the corners stay closed. Reciprocal of W2.east.
    west: [
      { targetMap: 'NORTH_BASIN_W2_MAP', targetEdge: 'east', sourceRange: [3, 6] },
      { targetMap: 'NORTH_BASIN_W2_MAP', targetEdge: 'east', sourceRange: [9, 11] },
    ],
    // North edge: cols 1-10 into the Upper Reach (the drained NW arm). Same
    // width as the south edge and both maps' open borders match exactly, so
    // crossings never clamp. The east end (c11+) stays border on both sides:
    // the West Shore's own row-1 shoreline turns to reeds/water there.
    north: [
      { targetMap: 'NORTH_BASIN_NW_MAP', targetEdge: 'south', sourceRange: [1, 10] },
    ],
  },
  NORTH_BASIN_NW_MAP: {
    south: [
      { targetMap: 'NORTH_BASIN_W_MAP', targetEdge: 'north', sourceRange: [1, 10] },
    ],
  },
  // Flooded Rim — two broken marsh ranges descend into the West Mire. North
  // and west are true regional borders; east remains blocked against Upper Reach.
  NORTH_BASIN_NW2_MAP: {
    south: [
      { targetMap: 'NORTH_BASIN_W2_MAP', targetEdge: 'north', sourceRange: [3, 6] },
      { targetMap: 'NORTH_BASIN_W2_MAP', targetEdge: 'north', sourceRange: [9, 12] },
    ],
  },
  // West Mire — east connects to the West Shore and north now opens into the
  // Flooded Rim across two marsh ranges. West/south remain regional borders.
  NORTH_BASIN_W2_MAP: {
    north: [
      { targetMap: 'NORTH_BASIN_NW2_MAP', targetEdge: 'south', sourceRange: [3, 6] },
      { targetMap: 'NORTH_BASIN_NW2_MAP', targetEdge: 'south', sourceRange: [9, 12] },
    ],
    east: [
      { targetMap: 'NORTH_BASIN_W_MAP', targetEdge: 'west', sourceRange: [3, 6] },
      { targetMap: 'NORTH_BASIN_W_MAP', targetEdge: 'west', sourceRange: [9, 11] },
    ],
  },
  // North edge: the single col-8 PATH up into the Northern Fen (MAP3_N1). MAP3's
  // north edge is open lake except this one road tile, so the seam is deliberately
  // ONE tile wide (sourceRange [8,8]). This is the pilot conversion of the former
  // FEN_N_EXIT/FEN_N_ENTRANCE point crossing to a structural seam; reciprocal of
  // MAP3_N1.south. The one-tile corridor is authored geography (unchanged).
  MAP3: {
    "north": [
        {
            "targetMap": "MAP3_N1",
            "targetEdge": "south",
            "sourceRange": [
                8,
                8
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAP2",
            "targetEdge": "east",
            "sourceRange": [
                3,
                5
            ]
        },
        {
            "targetMap": "MAP2",
            "targetEdge": "east",
            "sourceRange": [
                8,
                9
            ]
        },
        {
            "targetMap": "MAP2",
            "targetEdge": "east",
            "sourceRange": [
                11,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAP4",
            "targetEdge": "west",
            "sourceRange": [
                6,
                6
            ]
        }
    ]
},
  // West edge: rows 4-9 into Roddon Way's east edge -- the roddon ridge
  // crossing the map boundary. Deliberately clear of the Mire Entrance
  // (col 1, row 3) and the hamlet farmhouses (col 1, rows 10-12) on the
  // MAP3_N1 side. Source and target ranges match exactly, so crossings
  // never clamp.
  MAP3_N1: {
    west: [
      { targetMap: 'RODDON_WAY_MAP', targetEdge: 'east', sourceRange: [4, 9] },
    ],
    // North edge: cols 3-13 up into MAP3_N2 (Drenwick)'s south fen approach.
    // Was the single FEN_N2_EXIT road tile at col 8; now the whole fen edge is
    // open, with that road running through the middle of the crossing. Ranges
    // match exactly, so crossings never clamp.
    north: [
      { targetMap: 'MAP3_N2', targetEdge: 'south', sourceRange: [3, 13] },
    ],
    // South edge: the single col-8 PATH into MAP3 (Thornmere Fen). MAP3's north
    // edge is open lake except this one road tile, so the seam is deliberately
    // ONE tile wide (sourceRange [8,8]) — the first converted former point
    // crossing (was FEN_N_ENTRANCE/FEN_N_EXIT). Reciprocal of MAP3.north.
    south: [
      { targetMap: 'MAP3', targetEdge: 'north', sourceRange: [8, 8] },
    ],
    east: [
      { targetMap: 'THORNMERE_NORTH_FEN_MAP', targetEdge: 'west', sourceRange: [1, 13] },
    ],
  },
  // South edge: the reciprocal of MAP3_N1's north — cols 3-13 down into the
  // Northern Fen, road at col 8 through the middle. (The other MAP3_N2 edges
  // stay point-tiles/gates: the north causeway, the Drenwick gate, the bridge.)
  MAP3_N2: {
    south: [
      { targetMap: 'MAP3_N1', targetEdge: 'north', sourceRange: [3, 13] },
    ],
    // North edge: the single col-12 PATH causeway into NORTH_BASIN_S_MAP (South
    // Approach). MAP3_N2's north edge is otherwise marsh/bog water, so the seam is ONE
    // tile wide (sourceRange [12,12]) — the former NORTH_BASIN_EXIT/NORTH_BASIN_ENTRANCE
    // point crossing. Reciprocal of NORTH_BASIN_S_MAP.south. Columns match exactly, so
    // crossings never clamp. (The BRIDGE_GATE at row 5 col 12 is a separate crossing.)
    north: [
      { targetMap: 'NORTH_BASIN_S_MAP', targetEdge: 'south', sourceRange: [12, 12] },
    ],
    // East edge: two separate Drenwick fen-bank openings around the WATER canal
    // at row 5. Both are structural-only and reciprocal without remapping.
    east: [
      { targetMap: 'DRENWICK_EAST_CANAL_MAP', targetEdge: 'west', sourceRange: [1, 4] },
      { targetMap: 'DRENWICK_EAST_CANAL_MAP', targetEdge: 'west', sourceRange: [6, 13] },
    ],
  },
  RODDON_WAY_MAP: {
    east: [
      { targetMap: 'MAP3_N1', targetEdge: 'west', sourceRange: [4, 9] },
    ],
    // West edge: the reciprocal secret crossing at row 1 into MAP_N1 (Northern Road).
    // RODDON col 0 / MAP_N1 col 15 are both WORLD_HOLLOW (render as the TREE border but
    // walkable), so the passage is hidden. The rest of the west edge stays solid border.
    west: [
      { targetMap: 'MAP_N1', targetEdge: 'east', sourceRange: [1, 1] },
    ],
    // South edge: two open crossings down into the Eastern Reaches (MAP2)'s
    // north edge — a single-tile gap at col 5 and the wider cols 12-14 fen gap.
    // Both are deliberately roadless — you leave the ridge and cut across open
    // fen. Source and target ranges match exactly, so crossings never clamp.
    south: [
      { targetMap: 'MAP2', targetEdge: 'north', sourceRange: [5, 5] },
      { targetMap: 'MAP2', targetEdge: 'north', sourceRange: [12, 14] },
    ],
  },
  // North edge: two crossings up into Roddon Way's south edge — the reciprocals
  // of the links above (col 5 and cols 12-14). Also roadless: reach them by
  // leaving the MAP2 road and cutting north across the open fen.
  MAP2: {
    north: [
      { targetMap: 'RODDON_WAY_MAP', targetEdge: 'south', sourceRange: [5, 5] },
      { targetMap: 'RODDON_WAY_MAP', targetEdge: 'south', sourceRange: [12, 14] },
    ],
    // East edge: an open fen boundary with MAP3 (Thornmere Fen). The player may
    // cross wherever the terrain on BOTH sides is permeable, so the crossing spans
    // every walkable run of the shared shore — rows 3-5 and 8-9 (grass/reeds), plus
    // the row-11 road. The tree/water rows between stay closed. Each segment must be
    // fully walkable on both sides (continuous-seams fails an edge closed otherwise),
    // so the permeable runs are listed separately. Reciprocal of MAP3.west; rows
    // match exactly, so crossings never clamp.
    east: [
      { targetMap: 'MAP3', targetEdge: 'west', sourceRange: [3, 5] },
      { targetMap: 'MAP3', targetEdge: 'west', sourceRange: [8, 9] },
      { targetMap: 'MAP3', targetEdge: 'west', sourceRange: [11, 11] },
    ],
  },
  // West edge: the single row-6 GRASS shore into MAP3 (Thornmere Fen). MAP4's west
  // edge is otherwise lake/border, so the seam is ONE tile wide (sourceRange [6,6]) —
  // the former MAP4_ENTRANCE/MAP4_EXIT point crossing. Reciprocal of MAP3.east; the
  // MAP4 side begins as ordinary GRASS shore, the MAP3 side as PATH. Rows match
  // exactly, so crossings never clamp.
  MAP4: {
    north: [
      { targetMap: 'THORNMERE_NORTH_FEN_MAP', targetEdge: 'south', sourceRange: [1, 2] },
      { targetMap: 'THORNMERE_NORTH_FEN_MAP', targetEdge: 'south', sourceRange: [13, 14] },
    ],
    west: [
      { targetMap: 'MAP3', targetEdge: 'east', sourceRange: [6, 6] },
    ],
    // East edge: the single row-6 GRASS spit into MAP5 (Thornmere Shallows). MAP4's
    // east edge is otherwise tree/water, so the seam is ONE tile wide (sourceRange
    // [6,6]) — the former MAP5_EXIT/MAP5_ENTRANCE point crossing. Reciprocal of
    // MAP5.west. Rows match exactly, so crossings never clamp.
    east: [
      { targetMap: 'MAP5', targetEdge: 'west', sourceRange: [6, 6] },
    ],
  },
  // West edge: the single row-6 GRASS spit into MAP4 (Thornmere). MAP5's west edge is
  // otherwise open water, so the seam is ONE tile wide (sourceRange [6,6]) — the former
  // MAP5_ENTRANCE/MAP5_EXIT point crossing. Reciprocal of MAP4.east; both sides are
  // ordinary GRASS shore. Rows match exactly, so crossings never clamp.
  MAP5: {
    west: [
      { targetMap: 'MAP4', targetEdge: 'east', sourceRange: [6, 6] },
    ],
  },
  // North edge: the single col-7 PATH into MAP_N2 (Drenwick Approach). MAP_N1's north
  // edge is otherwise forest wall, so the seam is ONE tile wide (sourceRange [7,7]) —
  // the former NORTH2_EXIT/NORTH2_ENTRANCE point crossing. Reciprocal of MAP_N2.south.
  // Columns match exactly, so crossings never clamp. (The col-7 NORTH_ENTRANCE on the
  // SOUTH edge, the Verdant Vale legacy boundary, is untouched.)
  MAP_N1: {
    north: [
      { targetMap: 'MAP_N2', targetEdge: 'south', sourceRange: [7, 7] },
    ],
    // East edge: a single secret crossing at row 1 into RODDON_WAY_MAP (Roddon Way).
    // Both border cells (MAP_N1 col 15 / RODDON col 0) are WORLD_HOLLOW — they render
    // as the surrounding TREE wall but are walkable, so the passage is hidden. The
    // rest of the east edge stays solid forest border. Reciprocal of RODDON_WAY_MAP.west.
    east: [
      { targetMap: 'RODDON_WAY_MAP', targetEdge: 'west', sourceRange: [1, 1] },
    ],
  },
  // South edge: the single col-7 PATH into MAP_N1 (Northern Road). MAP_N2's south edge
  // is otherwise forest wall, so the seam is ONE tile wide (sourceRange [7,7]).
  // Reciprocal of MAP_N1.north; both sides are the col-7 road. (The sealed Drenwick
  // gate sits well inside MAP_N2 at row 8 — clear of this edge.)
  MAP_N2: {
    south: [
      { targetMap: 'MAP_N1', targetEdge: 'north', sourceRange: [7, 7] },
    ],
  },
  GREAT_FEN_ENVELOPE_C3RN6_MAP: {
    "south": [
        {
            "targetMap": "GREAT_FEN_C3RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C4RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C3RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C2RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN1R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN1R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C0R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_CN1R10_MAP', targetEdge: 'north', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_CN1R8_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN1R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C0R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                11
            ]
        }
    ]
},
  MAINLAND_C0R9_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN1R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C0R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C0R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                8
            ]
        }
    ]
},
  MAINLAND_C19R11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C19R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C18R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C18R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                11
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C20R11_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C20R11_MAP', targetEdge: 'west', sourceRange: [11, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R12_MAP', targetEdge: 'north', sourceRange: [6, 9] },
    ],
  },
  MAINLAND_C19R10_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C19R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C20R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C19R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C18R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C18R11_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C19R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C19R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C18R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C17R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                11
            ]
        }
    ]
},
  MAINLAND_C20R11_MAP: {
    west: [
      { targetMap: 'MAINLAND_C19R11_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C19R11_MAP', targetEdge: 'east', sourceRange: [11, 13] },
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C20R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C20R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                7
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C21R11_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C21R11_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R12_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C2RN12_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C2RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C2RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C2RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C1RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C3RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C2RN13_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C2RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C1RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C3RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C2RN14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2RN11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C2RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C2RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C1RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C3RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C2RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C1RN12_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C2RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C1RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C1RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C0RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C3RN12_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C2RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C3RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                11
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C3RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                15
            ]
        }
    ]
},
  MAINLAND_C9RN7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C9RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C9RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C8RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C10RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C10RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                14
            ]
        }
    ]
},
  MAINLAND_C9RN8_MAP: {
    south: [
      { targetMap: 'MAINLAND_C9RN7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10RN8_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C10RN8_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C9RN9_MAP', targetEdge: 'south', sourceRange: [4, 12] },
      { targetMap: 'MAINLAND_C9RN9_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8RN8_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
  },
  MAINLAND_C9RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9RN7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8RN6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9RN5_MAP', targetEdge: 'north', sourceRange: [4, 12] },
      { targetMap: 'MAINLAND_C9RN5_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10RN6_MAP', targetEdge: 'west', sourceRange: [0, 6] },
    ],
  },
  MAINLAND_C8RN7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C9RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C7RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C8RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C8RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C10RN7_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C9RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C9RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C10RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C10RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        }
    ]
},
  SOUTHERN_MORAINE_ENVELOPE_C13R6_MAP: {
    "south": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C13R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                6
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C13R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_C14R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                14
            ]
        }
    ]
},
  SOUTHERN_MORAINE_ENVELOPE_C13R7_MAP: {
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C13R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                6
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C13R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C14R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C13R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ]
},
  MAINLAND_C6RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6RN13_MAP', targetEdge: 'south', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C6RN13_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C7RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  MAINLAND_C6RN13_MAP: {
    south: [
      { targetMap: 'MAINLAND_C6RN12_MAP', targetEdge: 'north', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C6RN12_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN13_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C7RN13_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C6RN14_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C6RN14_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C6RN11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C6RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C7RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                9
            ]
        }
    ]
},
  MAINLAND_C5RN12_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C6RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C5RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C7RN12_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C6RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN11_MAP', targetEdge: 'north', sourceRange: [3, 12] },
      { targetMap: 'MAINLAND_C7RN11_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8RN12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C7RN13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  GREAT_FEN_ENVELOPE_C8RN5_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C8RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C8RN4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                14
            ]
        }
    ],
    west: [
      { targetMap: 'GREAT_FEN_ENVELOPE_C7RN5_MAP', targetEdge: 'east', sourceRange: [0, 4] },
    ],
},
  MAINLAND_C8RN6_MAP: {
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C8RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C8RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  GREAT_FEN_ENVELOPE_C8RN4_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C8RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C9RN4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C9RN4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C7RN4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                7,
                10
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C8RN3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                15
            ]
        }
    ]
},
  MAINLAND_C9RN5_MAP: {
    west: [
      { targetMap: 'GREAT_FEN_ENVELOPE_C8RN5_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'GREAT_FEN_ENVELOPE_C9RN4_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
    north: [
      { targetMap: 'MAINLAND_C9RN6_MAP', targetEdge: 'south', sourceRange: [4, 12] },
      { targetMap: 'MAINLAND_C9RN6_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10RN5_MAP', targetEdge: 'west', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C27R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C27R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C27R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C26R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                10
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C28R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C27R8_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C27R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C27R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C28R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C28R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                14
            ]
        }
    ]
},
  MAINLAND_C27R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C27R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C27R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C27R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C26R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C28R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  MAINLAND_C26R9_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C27R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                10
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C25R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C26R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C26R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  MAINLAND_C28R9_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C27R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C28R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C28R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C29R9_MAP', targetEdge: 'west', sourceRange: [6, 7] },
      { targetMap: 'MAINLAND_C29R9_MAP', targetEdge: 'west', sourceRange: [10, 12] },
    ],
  },
  MAINLAND_C7RN11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7RN12_MAP', targetEdge: 'south', sourceRange: [3, 12] },
      { targetMap: 'MAINLAND_C7RN12_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                7,
                9
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C8RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C7RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                15
            ]
        }
    ]
},
  MAINLAND_C0RN9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C0RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C0RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C0RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN1RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_CN1RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C1RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                14
            ]
        }
    ]
},
  MAINLAND_C0RN10_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C0RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C0RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN1RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C1RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C1RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                5
            ]
        }
    ]
},
  MAINLAND_C0RN8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C0RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C0RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C0RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                1,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C1RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN1RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  MAINLAND_CN1RN9_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C0RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_C0RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN2RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN1RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_CN1RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN1RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C1RN9_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C0RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C1RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C1RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C1RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C2RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN6RN9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN6RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN6RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN6RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN7RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN5RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  MAINLAND_CN6RN10_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN6RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN7RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN6RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN5RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                1,
                11
            ]
        }
    ]
},
  MAINLAND_CN6RN8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN6RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN6RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN6RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN5RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN7RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN7RN9_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_CN6RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN7RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_CN7RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN7RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN5RN9_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN6RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN5RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN5RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN4RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  MAINLAND_C23R8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C23R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C23R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C22R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                1,
                14
            ]
        }
    ]
},
  MAINLAND_C23R7_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C23R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C22R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C22R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C22R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C24R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C23R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        }
    ]
},
  MAINLAND_C23R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C23R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C23R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C23R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C22R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                14
            ]
        }
    ]
},
  MAINLAND_C22R8_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C23R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C22R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C22R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C21R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C24R8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C23R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                1,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C25R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C25R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C25R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C24R7_MAP', targetEdge: 'south', sourceRange: [3, 5] },
    ],
},
  MAINLAND_C10R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R9_MAP', targetEdge: 'south', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C10R9_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C9R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C11R10_MAP', targetEdge: 'west', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C11R10_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R9_MAP: {
    south: [
      { targetMap: 'MAINLAND_C10R10_MAP', targetEdge: 'north', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C10R10_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C10R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C9R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C11R9_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C11R9_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
  },
  MAINLAND_C9R10_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C10R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C8R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C8R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C9R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C9R11_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C16R8_MAP: {
    north: [
      { targetMap: 'SOUTHERN_MORAINE_C16R7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C15R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C17R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C17R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                10
            ]
        }
    ]
},
  MAINLAND_C15R8_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C16R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C14R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                5
            ]
        }
    ]
},
  MAINLAND_C17R8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C16R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C16R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                10
            ]
        }
    ],
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_C17R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C18R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                9
            ]
        }
    ]
},
  GREAT_FEN_ENVELOPE_C7RN5_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C7RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C7RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                11
            ]
        },
        {
            "targetMap": "MAINLAND_C7RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                15,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C7RN4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                11
            ]
        }
    ],
    east: [
      { targetMap: 'GREAT_FEN_ENVELOPE_C8RN5_MAP', targetEdge: 'west', sourceRange: [0, 4] },
    ],
},
  MAINLAND_C7RN6_MAP: {
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C7RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C7RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                11
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C7RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                15,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C7RN7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C8RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  GREAT_FEN_ENVELOPE_C6RN5_MAP: {
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C7RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C7RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_C5RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C6RN4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                8
            ]
        }
    ]
},
  MAINLAND_C10R7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C10R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C10R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                13
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C10R8_MAP', targetEdge: 'north', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_C10R8_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C9R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                14
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C11R7_MAP', targetEdge: 'west', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_C11R7_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
  },
  MAINLAND_C10R6_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C10R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C10R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C9R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C10R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C11R6_MAP', targetEdge: 'west', sourceRange: [0, 5] },
    ],
  },
  MAINLAND_C10R8_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R7_MAP', targetEdge: 'south', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_C10R7_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C10R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C9R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C11R8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C9R7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C10R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C9R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C9R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C9R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C8R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_C8R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C3RN8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C3RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C3RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C2RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C2RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C3RN9_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C3RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C3RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C2RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C2RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C3RN7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C3RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C3RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C2RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C2RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C2RN8_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C3RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C2RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C2RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C1RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C1RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C2RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C4RN8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C3RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C4RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C4RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ]
},
  MAINLAND_CN4RN10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN4RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN4RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                9
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN5RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN3RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                4
            ]
        }
    ]
},
  MAINLAND_CN4RN11_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN4RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN5RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN3RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN4RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_CN4RN9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN4RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                9
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN3RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN5RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN4RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_CN5RN10_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_CN4RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN5RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN6RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                1,
                11
            ]
        }
    ]
},
  MAINLAND_CN3RN10_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN4RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                4
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN3RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_CN3RN11_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN2RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C1RN7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C1RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C1RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C1RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C0RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C2RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C1RN8_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C1RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C1RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C1RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C1RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C0RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C2RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C2RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  GREAT_FEN_ENVELOPE_C1RN6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C1RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C1RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C2RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C2RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                14
            ]
        }
    ]
},
  MAINLAND_C0RN7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C1RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C0RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                1,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN1RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C2RN7_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C1RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C3RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C2RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C2RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C2RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C8RN10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C8RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C8RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C8RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C9RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C8RN11_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C8RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C8RN12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9RN11_MAP', targetEdge: 'west', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_C8RN9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C8RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C8RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C8RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                6
            ]
        }
    ]
},
  MAINLAND_C7RN10_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C8RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C7RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C7RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                14
            ]
        }
    ]
},
  MAINLAND_C9RN10_MAP: {
    west: [
      { targetMap: 'MAINLAND_C8RN10_MAP', targetEdge: 'east', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C8RN10_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9RN9_MAP', targetEdge: 'north', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_C9RN9_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10RN10_MAP', targetEdge: 'west', sourceRange: [2, 4] },
      { targetMap: 'MAINLAND_C10RN10_MAP', targetEdge: 'west', sourceRange: [9, 11] },
      { targetMap: 'MAINLAND_C10RN10_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C9RN11_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
  },
  GREAT_FEN_ENVELOPE_C9RN4_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C9RN5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C9RN3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C8RN4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C8RN4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                14
            ]
        }
    ]
},
  GREAT_FEN_ENVELOPE_C6RN6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C6RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C6RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C5RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C7RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C6RN7_MAP: {
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                5
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C7RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C6RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  GREAT_FEN_ENVELOPE_C5RN6_MAP: {
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C6RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C4RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C5RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "GREAT_FEN_C5RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C5RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        }
    ]
},
  EASTERN_SHORE_ENVELOPE_C17R4_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C17R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C17R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                9
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C17R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C18R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  EASTERN_SHORE_ENVELOPE_C17R3_MAP: {
    "south": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C17R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_C18R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  SOUTHERN_MORAINE_ENVELOPE_C17R5_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C17R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                9
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C17R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C18R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "south": [
        {
            "targetMap": "SOUTHERN_MORAINE_C17R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                12
            ]
        }
    ]
},
  EASTERN_SHORE_ENVELOPE_C18R4_MAP: {
    "west": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C17R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "EASTERN_SHORE_C18R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_C18R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C18R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_C19R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        }
    ]
},
  MAINLAND_C21R1_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C21R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C21R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C21R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C21R0_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C21R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C21R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C20R0_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C21R2_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C21R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C21R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C21R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_C20R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C22R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  EASTERN_SHORE_ENVELOPE_C20R1_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C21R1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C20R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_SHORE_C20R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C0R8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN1R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C0R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                11
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C0R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                8
            ]
        }
    ]
},
  MAINLAND_C19R8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C19R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C19R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C19R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C18R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C18R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C20R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C20R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                14
            ]
        }
    ]
},
  MAINLAND_C19R7_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C19R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C19R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C19R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                10
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C20R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                1,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C20R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                11
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C18R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                14
            ]
        }
    ]
},
  MAINLAND_C19R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C19R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C19R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C20R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C20R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C18R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C18R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C19R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C18R8_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C19R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C19R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C17R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                9
            ]
        }
    ],
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C18R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C18R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C18R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                15
            ]
        }
    ]
},
  MAINLAND_C20R8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C19R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C19R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C20R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C20R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C21R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  GREAT_FEN_ENVELOPE_C4RN6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C4RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C4RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C3RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C5RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C4RN7_MAP: {
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C4RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C4RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                10
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C4RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C4RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  EASTERN_SHORE_ENVELOPE_C18R5_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C18R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C18R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C17R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C19R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                10
            ]
        }
    ]
},
  MAINLAND_C21R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C21R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C21R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C21R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C20R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C20R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C22R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C22R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                13
            ]
        }
    ]
},
  MAINLAND_C21R8_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C21R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C21R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C21R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C22R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C20R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  MAINLAND_C21R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C21R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C22R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                11
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C20R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C21R11_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_C20R9_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C21R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C21R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C20R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C20R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C19R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C19R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ]
},
  MAINLAND_C22R9_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C21R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C21R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                13
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C22R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C22R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                14
            ]
        }
    ]
},
  MAINLAND_C1RN11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C1RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C1RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C0RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C0RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C2RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C1RN10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C1RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C0RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C0RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                5
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C2RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C1RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ]
},
  MAINLAND_C0RN11_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C1RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C1RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C0RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN1RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C0RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C0RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ]
},
  MAINLAND_CN5RN7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN5RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN5RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN6RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN4RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                13
            ]
        }
    ]
},
  MAINLAND_CN5RN8_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN5RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN5RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN5RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN6RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN4RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN5RN6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN5RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN4RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN6_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
  },
  MAINLAND_CN6RN7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_CN5RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN6RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN6_MAP', targetEdge: 'north', sourceRange: [0, 6] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN7RN7_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_CN7RN7_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
  },
  MAINLAND_CN4RN7_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN5RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN4RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN4RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN3RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN2RN11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN2RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN2RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN3RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN2RN12_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN2RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN3RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN2RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN1RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                14
            ]
        }
    ]
},
  MAINLAND_CN2RN10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN2RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN2RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN3RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN1RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ]
},
  MAINLAND_CN3RN11_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_CN2RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN3RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN10_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN4RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP: {
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_C16R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_C16R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C14R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_C15R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                11
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_C15R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C15R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C15R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ]
},
  MAINLAND_C7RN7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C7RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                0
            ]
        },
        {
            "targetMap": "MAINLAND_C7RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C7RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C7RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C8RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C8RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                14
            ]
        }
    ]
},
  MAINLAND_C7RN8_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C7RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                0
            ]
        },
        {
            "targetMap": "MAINLAND_C7RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C7RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C7RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    west: [
      { targetMap: 'MAINLAND_C6RN8_MAP', targetEdge: 'east', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C6RN8_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C7RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C8RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C7R5_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C7R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C8R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  MAINLAND_C7R6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C7R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C8R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C7R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C7R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C6R5_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C7R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                12
            ]
        }
    ]
},
  MAINLAND_C8R5_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C7R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C8R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C8R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ]
},
  MAINLAND_C7R8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C7R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C7R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C8R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C7R7_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C7R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C7R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C7R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C8R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C7R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C7R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C7R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C7R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C8R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C6R8_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C7R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C6R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C6R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ]
},
  MAINLAND_C8R8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C7R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C8R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C8R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C8R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  GREAT_FEN_ENVELOPE_C0RN5_MAP: {
    "north": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN1RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_CN1RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_C1RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                1,
                1
            ]
        },
        {
            "targetMap": "GREAT_FEN_C1RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                8
            ]
        },
        {
            "targetMap": "GREAT_FEN_C1RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                11
            ]
        }
    ]
},
  GREAT_FEN_ENVELOPE_C0RN6_MAP: {
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C0RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN1RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C1RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                12
            ]
        }
    ]
},
  MAINLAND_CN1RN5_MAP: {
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN1RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN2RN5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN4_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN1RN4_MAP', targetEdge: 'north', sourceRange: [4, 14] },
    ],
  },
  MAINLAND_C6R6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C6R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C7R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ]
},
  MAINLAND_C5R5_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C6R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C5R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ]
},
  MAINLAND_C18R10_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C18R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C18R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                1,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C18R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C18R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    west: [
      { targetMap: 'MAINLAND_C17R10_MAP', targetEdge: 'east', sourceRange: [5, 5] },
      { targetMap: 'MAINLAND_C17R10_MAP', targetEdge: 'east', sourceRange: [9, 10] },
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C19R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C17R11_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C18R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C17R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                11
            ]
        }
    ]
},
  SOUTHERN_MORAINE_ENVELOPE_C18R6_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C18R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_C17R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C19R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                13
            ]
        }
    ]
},
  MAINLAND_C19R6_MAP: {
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C18R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                7,
                13
            ]
        }
    ],
    "north": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C19R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C19R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C19R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                10
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C20R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                7
            ]
        }
    ]
},
  SOUTHERN_MORAINE_ENVELOPE_C14R7_MAP: {
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_C14R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_C14R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C14R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C13R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C15R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C14R8_MAP: {
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C14R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C13R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C13R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                7,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C15R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                5
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C14R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  MAINLAND_C2R10_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C1R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C3R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C2R11_MAP', targetEdge: 'north', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C2R11_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C2R9_MAP: {},
  MAINLAND_C1R10_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C2R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                14
            ]
        }
    ],
    west: [
      { targetMap: 'MAINLAND_C0R10_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R11_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C1R11_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C3R10_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C2R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C4R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C3R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C3R11_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_CN1RN7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C0RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN1RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN1RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN2RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                14
            ]
        }
    ]
},
  MAINLAND_C20RN1_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C20R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C20R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ]
},
  MAINLAND_C20R0_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C20RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C20RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C21R0_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C4RN9_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C4RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C4RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C5RN8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C4RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C5RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C22R7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C22R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C22R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C21R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C21R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C23R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C23R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                14
            ]
        }
    ]
},
  MAINLAND_C22R6_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C22R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C22R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C21R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C21R7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C22R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C22R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C21R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C21R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C21R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C20R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C20R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C22R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C22R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C21R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  MAINLAND_C23R10_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C22R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C23R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C23R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ]
},
  MAINLAND_C4RN13_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C4RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C4RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C4RN14_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C4RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5RN14_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C4RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C4RN12_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C4RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C4RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                14
            ]
        }
    ]
},
  MAINLAND_C3RN13_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C4RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C2RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C3RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C3RN14_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C3RN14_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C5RN13_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C4RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C5RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C5RN9_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C5RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C5RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C5RN7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C5RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C5RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  MAINLAND_C6RN8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C5RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C6RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C6RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN8_MAP', targetEdge: 'west', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C7RN8_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ]
},
  MAINLAND_C2R8_MAP: {},
  MAINLAND_C1R9_MAP: {},
  MAINLAND_C3R9_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C4R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C3R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ]
},
  MAINLAND_C5R6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C5R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C5R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C5R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  MAINLAND_C5R7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C5R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C5R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C5R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                1,
                14
            ]
        }
    ]
},
  MAINLAND_C4R6_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C5R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C4R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C25R7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C25R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C25R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C25R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                5
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C26R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                14
            ]
        }
    ]
},
  MAINLAND_C25R6_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C25R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C25R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C24R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_C24R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C26R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C25R5_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
},
  MAINLAND_C25R8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C25R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C25R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C25R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C24R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C24R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                14
            ]
        }
    ]
},
  MAINLAND_C24R7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C25R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                5
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                1,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C24R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C23R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C23R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C24R8_MAP', targetEdge: 'north', sourceRange: [3, 5] },
    ],
},
  MAINLAND_C26R7_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C25R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C25R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C26R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C26R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C26R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                15
            ]
        }
    ]
},
  MAINLAND_C1RN13_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C2RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C0RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C1RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C1RN14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C8R11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C8R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C9R11_MAP', targetEdge: 'west', sourceRange: [6, 6] },
    ],
  },
  MAINLAND_C8R10_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C8R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C8R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C7R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C9R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                11
            ]
        }
    ]
},
  MAINLAND_C7R11_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C8R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C7R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C7R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C7R12_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C9R5_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_FENS_ENVELOPE_C9R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                9
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C9R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C8R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C10R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C10R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                14
            ]
        }
    ]
},
  MAINLAND_C9R6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C9R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C8R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C9R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C10R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C10R5_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C9R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C9R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C10R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C11R5_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
  },
  MAINLAND_C8R6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C8R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C8R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C8R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C8R7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C8R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C8R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_C9R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_CN5RN12_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN5RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_CN5RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN5RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN6RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN4RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN5RN13_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN5RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_CN5RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN4RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN6RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_CN6RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_CN5RN14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN5RN11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN5RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN5RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN6RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN4RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN6RN12_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_CN5RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN7RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN6RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN6RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN6RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ]
},
  MAINLAND_CN4RN12_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN5RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN3RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN4RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN4RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C25R2_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C25R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C25R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C26R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                14
            ]
        }
    ]
},
  MAINLAND_C25R1_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C25R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C25R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                14
            ]
        }
    ]
},
  MAINLAND_C25R3_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C25R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C25R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                13
            ]
        }
    ]
},
  MAINLAND_C24R2_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C25R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C23R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C23R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C24R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ]
},
  MAINLAND_C26R2_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C25R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C25R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C27R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C26R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C26R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C25R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C25R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C25R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                11
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C25R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                14
            ]
        }
    ]
},
  MAINLAND_C25R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C25R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C25R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C25R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  MAINLAND_C24R9_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C25R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C23R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C2R7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C2R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C1R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                6
            ]
        }
    ]
},
  MAINLAND_C2R6_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C2R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C3R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C1R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                14
            ]
        }
    ]
},
  MAINLAND_C1R7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C2R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C1R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C0R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                12
            ]
        }
    ]
},
  MAINLAND_C3R7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C3R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C3R8_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ]
},
  MAINLAND_CN3RN5_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN3RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    west: [
      { targetMap: 'MAINLAND_CN4RN5_MAP', targetEdge: 'east', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN4RN5_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN5_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN2RN5_MAP', targetEdge: 'west', sourceRange: [6, 8] },
      { targetMap: 'MAINLAND_CN2RN5_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN4_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_CN3RN4_MAP', targetEdge: 'north', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_CN3RN4_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_CN3RN6_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN3RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN3RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN4RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN2RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN4RN5_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN3RN5_MAP', targetEdge: 'west', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN3RN5_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN4RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN4_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN5RN5_MAP', targetEdge: 'east', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN5RN5_MAP', targetEdge: 'east', sourceRange: [9, 11] },
      { targetMap: 'MAINLAND_CN5RN5_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
  },
  MAINLAND_CN2RN5_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN3RN5_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN3RN5_MAP', targetEdge: 'east', sourceRange: [6, 8] },
      { targetMap: 'MAINLAND_CN3RN5_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN1RN5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN2RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN4_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C25R4_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C25R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C25R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                8
            ]
        }
    ]
},
  MAINLAND_C24R3_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C25R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C23R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C26R3_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C25R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C26R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C26R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                1,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C26R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  EASTERN_SHORE_ENVELOPE_C19R5_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C19R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C18R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                10
            ]
        }
    ],
    "north": [
        {
            "targetMap": "EASTERN_SHORE_C19R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C20R6_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C19R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                7
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C20R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        }
    ],
    "north": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C21R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                13
            ]
        }
    ]
},
  MAINLAND_CN7RN11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN7RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN7RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN6RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN7RN12_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN7RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN6RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_CN7RN13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN7RN10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN7RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN7RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_CN7RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN6RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN6RN11_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN7RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN5RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN6RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN6RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN6RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C8R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C8R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C8R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C8R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C9R8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C8R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C10R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C9R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C9R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C9R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  EASTERN_SHORE_ENVELOPE_C20R4_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                9
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_C19R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C21R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  EASTERN_SHORE_ENVELOPE_C20R3_MAP: {
    "south": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                9
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_C19R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_C19R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                10
            ]
        }
    ],
    "north": [
        {
            "targetMap": "EASTERN_SHORE_C20R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "EASTERN_SHORE_C20R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C21R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                14
            ]
        }
    ]
},
  EASTERN_SHORE_ENVELOPE_C20R5_MAP: {
    "north": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C20R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C19R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C21R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  MAINLAND_C21R4_MAP: {
    "west": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C22R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C21R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C21R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C21R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C21R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  MAINLAND_CN3RN7_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN3RN6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN4RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN3RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN2RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN4RN6_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_CN3RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN4RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN4RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN5RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN2RN6_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN3RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN1RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN2RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_CN2RN7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ]
},
  MAINLAND_C3R6_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C3R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C2R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  MAINLAND_C5RN11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C5RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C6RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN10_MAP', targetEdge: 'north', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C5RN10_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN3RN12_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN3RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN3RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN4RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN2RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN3RN13_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN3RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN4RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_CN4RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN3RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN2RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ]
},
  MAINLAND_CN1RN8_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN1RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN2RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN1RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_CN1RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C0RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  MAINLAND_CN1RN6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN1RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN1RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN2RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C0RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN2RN7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_CN1RN7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN2RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                11
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN3RN7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C4R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C4R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C4R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                10
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C4R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C3R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                14
            ]
        }
    ]
},
  MAINLAND_C4R9_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C4R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C4R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                10
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C4R8_MAP', targetEdge: 'south', sourceRange: [2, 8] },
    ],
},
  MAINLAND_C4R11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C4R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C4R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R11_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
  },
  MAINLAND_C5R10_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C4R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                7,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C5R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                1,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C5R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C5R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C5R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ]
},
  MAINLAND_C25R11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C25R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C25R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C26R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                12
            ]
        }
    ],
    west: [
      { targetMap: 'MAINLAND_C24R11_MAP', targetEdge: 'east', sourceRange: [11, 11] },
    ],
  },
  MAINLAND_C24R10_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C25R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C23R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  MAINLAND_C26R10_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C25R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C26R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C26R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                14
            ]
        }
    ]
},
  MAINLAND_C6RN10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C6RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C6RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C7RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                14
            ]
        }
    ]
},
  MAINLAND_C24R6_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C25R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C25R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_C25R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                1,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C24R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ]
},
  MAINLAND_C26R6_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C25R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C25R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C26R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C26R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C27R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C16R9_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C16R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C17R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                14
            ]
        }
    ]
},
  MAINLAND_C16R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C16R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C17R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C15R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                7,
                11
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C16R11_MAP', targetEdge: 'north', sourceRange: [2, 9] },
    ],
  },
  MAINLAND_C17R9_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C16R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C18R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                1,
                5
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C17R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                5
            ]
        }
    ]
},
  MAINLAND_C22RN1_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C22R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23RN1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                14
            ]
        }
    ]
},
  MAINLAND_C22R0_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C22RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C22R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                7,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_C22R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R0_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C23RN1_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C22RN1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                7,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C23R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C23R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24RN1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C24RN1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                14
            ]
        }
    ]
},
  MAINLAND_CN4RN13_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN4RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN4RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN5RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN3RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                14
            ]
        }
    ]
},
  MAINLAND_CN4RN14_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN4RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN3RN14_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_CN4RN15_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN4RN15_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN5RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  GREAT_FEN_ENVELOPE_C2RN6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C2RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C1RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C1RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "GREAT_FEN_ENVELOPE_C3RN6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "GREAT_FEN_C2RN5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  SOUTHERN_MORAINE_ENVELOPE_C18R7_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C18R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C18R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "SOUTHERN_MORAINE_C17R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                1,
                3
            ]
        },
        {
            "targetMap": "SOUTHERN_MORAINE_C17R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C19R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                14
            ]
        }
    ]
},
  MAINLAND_C18R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C18R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C18R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                1,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C18R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C18R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C17R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                1,
                5
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C19R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C19R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                14
            ]
        }
    ]
},
  MAINLAND_C3RN11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C3RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                11
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C3RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C2RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C2RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C3RN10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C3RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C2RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C3RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C4RN11_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C3RN11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C4RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C4RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C21R6_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C21R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C21R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C20R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C22R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C21R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ]
},
  MAINLAND_C20R7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C21R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C21R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C20R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                1
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C20R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C19R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                1,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C19R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                11
            ]
        }
    ]
},
  MAINLAND_CN7RN8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN7RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN6RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C6RN9_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C6RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C6RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C6RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C6RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C7RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN3RN9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN3RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN3RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN4RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN2RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN3RN8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN3RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN2RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN4RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN3RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_CN2RN9_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN3RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN2RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN2RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN1RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ]
},
  MAINLAND_C5R8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C5R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C5R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C5R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C5R9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C5R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                3
            ]
        },
        {
            "targetMap": "MAINLAND_C5R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                1,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C5R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C4R8_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C5R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C4R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C4R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C4R9_MAP', targetEdge: 'north', sourceRange: [2, 8] },
    ],
},
  MAINLAND_C28R8_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C28R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C27R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C27R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                10,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C28R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C28R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C29R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                7
            ]
        }
    ]
},
  MAINLAND_C28R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C28R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C27R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  MAINLAND_C27R7_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C27R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C28R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C27R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C26R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  MAINLAND_C26R11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C26R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C25R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C25R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  MAINLAND_C27R11_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C26R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C27R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C27R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                13
            ]
        }
    ]
},
  MAINLAND_C29R1_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C29R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C28R1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                14
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C30R1_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C29R0_MAP', targetEdge: 'south', sourceRange: [4, 7] },
    ],
  },
  MAINLAND_C29R2_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C29R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C28R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C30R2_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R3_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C29R3_MAP', targetEdge: 'north', sourceRange: [7, 10] },
      { targetMap: 'MAINLAND_C29R3_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C28R1_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C29R1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C28R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C28R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C27R1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C25R5_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C25R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C24R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                14,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C25R6_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
},
  MAINLAND_C24R4_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C25R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                10
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C23R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                13
            ]
        }
    ]
},
  MAINLAND_C17R10_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C17R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                11
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C17R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                5
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C16R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C18R10_MAP', targetEdge: 'west', sourceRange: [5, 5] },
      { targetMap: 'MAINLAND_C18R10_MAP', targetEdge: 'west', sourceRange: [9, 10] },
    ]
},
  MAINLAND_C27R2_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C27R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C27R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C26R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C26R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C28R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C28R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                14
            ]
        }
    ]
},
  MAINLAND_C27R1_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C27R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C28R1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C27R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C26R1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C27R3_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C27R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C28R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C26R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C27R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C27R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                15
            ]
        }
    ]
},
  MAINLAND_C28R2_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C27R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C27R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C28R3_MAP', targetEdge: 'north', sourceRange: [3, 8] },
      { targetMap: 'MAINLAND_C28R3_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C28R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C29R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C28R7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C28R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                9
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C28R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C28R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C27R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C29R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                14
            ]
        }
    ]
},
  MAINLAND_C28R6_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C28R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                9
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C28R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C27R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                14
            ]
        }
    ]
},
  MAINLAND_C29R7_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C28R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C29R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  MAINLAND_C21R3_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C21R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                5,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C21R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C21R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C21R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C21R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                9,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C22R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C22R2_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C21R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C22R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C22R3_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C22R3_MAP', targetEdge: 'north', sourceRange: [4, 4] },
      { targetMap: 'MAINLAND_C22R3_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C20R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C20R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C20R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C20R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                7
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C19R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C21R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                8
            ]
        }
    ]
},
  MAINLAND_C26R5_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C26R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                1,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C25R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C27R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                13
            ]
        }
    ]
},
  MAINLAND_C26R4_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C26R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                1,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C26R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                1,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C26R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C27R5_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C26R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C26R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                13
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C28R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                12,
                13
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C27R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C22R1_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C22R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C22R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                7,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_C22R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                10,
                15
            ]
        }
    ]
},
  MAINLAND_C22R3_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R2_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C22R2_MAP', targetEdge: 'south', sourceRange: [4, 4] },
      { targetMap: 'MAINLAND_C22R2_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C22R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C21R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C23R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                12
            ]
        }
    ]
},
  MAINLAND_C23R2_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C22R2_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C23R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C23R1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C23R3_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C24R2_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                14
            ]
        }
    ]
},
  MAINLAND_C1R8_MAP: {},
  MAINLAND_C25R0_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C25R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C25RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24R0_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C24R0_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C26R0_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                11
            ]
        }
    ]
},
  MAINLAND_C24R1_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C25R1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C23R1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C24R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                14,
                15
            ]
        }
    ]
},
  MAINLAND_C26R1_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C25R1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                9,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C26R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C26R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C23R0_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C23RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C23RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C23R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R0_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C22R0_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C24RN1_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C23RN1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C23RN1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C24R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C25RN1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C25RN1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C10RN8_MAP: {
    south: [
      { targetMap: 'MAINLAND_C10RN7_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9RN8_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C9RN8_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C10RN9_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C4RN10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C4RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C4RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C4RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C5RN10_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C4RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C5RN11_MAP', targetEdge: 'south', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C5RN11_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C5RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C6RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                9,
                14
            ]
        }
    ]
},
  MAINLAND_CN4RN8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN5RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN4RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN4RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN3RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C7R10_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C8R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C8R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C7R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C7R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C7R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C7R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C6R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                6,
                14
            ]
        }
    ]
},
  MAINLAND_C9R9_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C10R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C9R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C9R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C8R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C8RN8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C8RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C7RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C9RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C8RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C7RN9_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C8RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C7RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C6RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C7RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_C9RN9_MAP: {
    west: [
      { targetMap: 'MAINLAND_C8RN9_MAP', targetEdge: 'east', sourceRange: [0, 6] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9RN8_MAP', targetEdge: 'north', sourceRange: [4, 12] },
      { targetMap: 'MAINLAND_C9RN8_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C9RN10_MAP', targetEdge: 'south', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_C9RN10_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10RN9_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C10RN9_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
  },
  MAINLAND_C23R1_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C23R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C23R2_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C23R0_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C22R1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R1_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C23R3_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C23R2_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C22R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                5
            ]
        },
        {
            "targetMap": "MAINLAND_C22R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                8,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C23R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R3_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C26R8_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C26R9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C26R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                3
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C25R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                10
            ]
        }
    ]
},
  MAINLAND_C22R4_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C22R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C22R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C21R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                11,
                14
            ]
        }
    ]
},
  MAINLAND_C22R5_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C22R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                4,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C23R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C22R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C21R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                14
            ]
        }
    ]
},
  MAINLAND_C23R4_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C22R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C23R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C23R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ]
},
  MAINLAND_CN1RN10_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C0RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN1RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN1RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN2RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ]
},
  MAINLAND_C5RN14_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C5RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C5RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4RN14_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                8
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C5RN15_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C13R8_MAP: {
    "north": [
        {
            "targetMap": "SOUTHERN_MORAINE_ENVELOPE_C13R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C14R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C14R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                11
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C13R9_MAP', targetEdge: 'north', sourceRange: [1, 2] },
    ],
  },
  MAINLAND_C25RN1_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C25R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C24RN1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                3,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C24RN1_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C26RN1_MAP', targetEdge: 'west', sourceRange: [3, 4] },
      { targetMap: 'MAINLAND_C26RN1_MAP', targetEdge: 'west', sourceRange: [6, 9] },
      { targetMap: 'MAINLAND_C26RN1_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
  },
  MAINLAND_C24R0_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C25R0_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C25R0_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C24RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C23R0_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C26R0_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C25R0_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C27R0_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C26R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C26RN1_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN2RN8_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN2RN9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN2RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                11
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN3RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                11,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN1RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                8
            ]
        },
        {
            "targetMap": "MAINLAND_CN1RN8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                10,
                11
            ]
        }
    ]
},
  MAINLAND_C0R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C0R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                11
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C1R10_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R11_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN1R10_MAP', targetEdge: 'east', sourceRange: [3, 10] },
    ],
  },
  MAINLAND_C4R7_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C4R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C4R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C4R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C3R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C5R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN1RN14_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN1RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                1,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN2RN14_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN1RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN1RN13_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN1RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                1,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN2RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN13_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C0RN13_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN1RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                15
            ]
        }
    ]
},
  MAINLAND_CN2RN14_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_CN1RN14_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN2RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                6,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                11,
                11
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN3RN14_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_CN2RN15_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C2RN10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C2RN11_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C2RN9_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C1RN10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C3RN10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C2RN9_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C2RN10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C2RN8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C1RN9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C3RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C3RN9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C1R6_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C1R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C2R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                14
            ]
        }
    ]
},
  MAINLAND_C0R7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C1R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                12
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C0R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                5,
                11
            ]
        }
    ]
},
  MAINLAND_C3R8_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R7_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C4R8_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  MAINLAND_C28R3_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R2_MAP', targetEdge: 'south', sourceRange: [3, 8] },
      { targetMap: 'MAINLAND_C28R2_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C28R4_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C27R3_MAP",
            "targetEdge": "east",
            "sourceRange": [
                7,
                14
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C29R3_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C29R3_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
  },
  MAINLAND_C28R4_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C28R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C27R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C29R4_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R5_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_CN3RN14_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN3RN13_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN2RN14_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN4RN14_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_CN3RN15_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN3RN15_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_CN2RN13_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_CN3RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_CN3RN13_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN2RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                6,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_CN2RN14_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                11
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN2RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_CN1RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                12
            ]
        }
    ]
},
  MAINLAND_C6R10_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C7R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                1
            ]
        },
        {
            "targetMap": "MAINLAND_C7R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                6,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C6R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6R11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5R10_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C6R9_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C5R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C6R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                9
            ]
        },
        {
            "targetMap": "MAINLAND_C6R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                14,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C7R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C28R0_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C28RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C28RN1_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C28R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C27R0_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C29R0_MAP', targetEdge: 'west', sourceRange: [0, 7] },
    ],
  },
  MAINLAND_C28RN1_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C28R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C28R0_MAP",
            "targetEdge": "north",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C29RN1_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C27RN1_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
  },
  MAINLAND_C27R0_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C28R0_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C27R1_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C26R0_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C27RN1_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C28R5_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C28R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                4,
                13
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C27R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                12,
                13
            ]
        }
    ],
    east: [
      { targetMap: 'MAINLAND_C29R5_MAP', targetEdge: 'west', sourceRange: [0, 0] },
    ],
    north: [
      { targetMap: 'MAINLAND_C28R4_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_C27R6_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C28R6_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C27R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C26R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                4
            ]
        },
        {
            "targetMap": "MAINLAND_C26R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                13,
                14
            ]
        }
    ]
},
  MAINLAND_C29R8_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C28R8_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                7
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C29R7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                12
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C29R9_MAP', targetEdge: 'north', sourceRange: [4, 7] },
    ],
  },
  MAINLAND_C0RN13_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C0RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    west: [
      { targetMap: 'MAINLAND_CN1RN13_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN1RN13_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C1RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_C0RN14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C0RN12_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C0RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C1RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C0RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C0RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                13,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN1RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C27R4_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C28R4_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C27R5_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C27R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        },
        {
            "targetMap": "MAINLAND_C27R3_MAP",
            "targetEdge": "south",
            "sourceRange": [
                11,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C26R4_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_C23R5_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C23R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C23R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C22R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                1
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C24R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                5,
                10
            ]
        }
    ]
},
  MAINLAND_C23R6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C23R5_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C23R7_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C22R6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                2,
                14
            ]
        }
    ]
},
  MAINLAND_C24R5_MAP: {
    "west": [
        {
            "targetMap": "MAINLAND_C23R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                5,
                10
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C24R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C24R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                10
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C25R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                3,
                7
            ]
        },
        {
            "targetMap": "MAINLAND_C25R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                14,
                14
            ]
        }
    ]
},
  MAINLAND_CN1RN11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_CN1RN12_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN1RN10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                3,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C0RN11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ]
},
  MAINLAND_CN1RN12_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_CN1RN11_MAP",
            "targetEdge": "north",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_CN1RN13_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C0RN12_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_CN2RN12_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                14
            ]
        }
    ]
},
  MAINLAND_C21R5_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C21R4_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C22R5_MAP",
            "targetEdge": "west",
            "sourceRange": [
                2,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "EASTERN_SHORE_ENVELOPE_C20R5_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                10
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C21R6_MAP",
            "targetEdge": "north",
            "sourceRange": [
                10,
                15
            ]
        }
    ]
},
  MAINLAND_C6R7_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C7R7_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_C6R8_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C6R6_MAP",
            "targetEdge": "south",
            "sourceRange": [
                8,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5R7_MAP",
            "targetEdge": "east",
            "sourceRange": [
                1,
                14
            ]
        }
    ]
},
  MAINLAND_CN6RN13_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_CN5RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_CN5RN13_MAP",
            "targetEdge": "west",
            "sourceRange": [
                8,
                14
            ]
        }
    ],
    "south": [
        {
            "targetMap": "MAINLAND_CN6RN12_MAP",
            "targetEdge": "north",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    north: [
      { targetMap: 'MAINLAND_CN6RN14_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN7RN13_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
  },
  MAINLAND_C6R11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C6R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                15
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C7R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C5R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C6R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10RN6_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C10RN7_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                6
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C9RN6_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                6
            ]
        }
    ]
},
  MAINLAND_C15R10_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C15R9_MAP",
            "targetEdge": "south",
            "sourceRange": [
                2,
                6
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C16R10_MAP",
            "targetEdge": "west",
            "sourceRange": [
                7,
                11
            ]
        }
    ]
},
  MAINLAND_C15R9_MAP: {
    "south": [
        {
            "targetMap": "MAINLAND_C15R10_MAP",
            "targetEdge": "north",
            "sourceRange": [
                2,
                6
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C14R9_MAP",
            "targetEdge": "east",
            "sourceRange": [
                4,
                12
            ]
        }
    ]
},
  MAINLAND_C14R9_MAP: {
    "east": [
        {
            "targetMap": "MAINLAND_C15R9_MAP",
            "targetEdge": "west",
            "sourceRange": [
                4,
                12
            ]
        }
    ],
    "north": [
        {
            "targetMap": "MAINLAND_C14R8_MAP",
            "targetEdge": "south",
            "sourceRange": [
                3,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C14R10_MAP', targetEdge: 'north', sourceRange: [0, 5] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R9_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
  },
  MAINLAND_C5R11_MAP: {
    "north": [
        {
            "targetMap": "MAINLAND_C5R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                0,
                2
            ]
        },
        {
            "targetMap": "MAINLAND_C5R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                9,
                10
            ]
        },
        {
            "targetMap": "MAINLAND_C5R10_MAP",
            "targetEdge": "south",
            "sourceRange": [
                12,
                15
            ]
        }
    ],
    "west": [
        {
            "targetMap": "MAINLAND_C4R11_MAP",
            "targetEdge": "east",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    "east": [
        {
            "targetMap": "MAINLAND_C6R11_MAP",
            "targetEdge": "west",
            "sourceRange": [
                0,
                14
            ]
        }
    ],
    south: [
      { targetMap: 'MAINLAND_C5R12_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C5R12_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  // Open mainland and Great Fen. Reciprocal, non-remapping edge ranges.
  VALMERE_EXPANSE_ENVELOPE_C13RN5_MAP: {
    north: [
      { targetMap: 'VALMERE_EXPANSE_C13RN6_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'VALMERE_EXPANSE_C13RN6_MAP', targetEdge: 'south', sourceRange: [7, 14] },
    ],
    west: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN5_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'VALMERE_EXPANSE_C13RN4_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  VALMERE_EXPANSE_ENVELOPE_C12RN6_MAP: {
    east: [
      { targetMap: 'VALMERE_EXPANSE_C13RN6_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN5_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  VALMERE_EXPANSE_ENVELOPE_C12RN5_MAP: {
    north: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN6_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    east: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C13RN5_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN4_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  VALMERE_EXPANSE_ENVELOPE_C12RN4_MAP: {
    north: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN5_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    east: [
      { targetMap: 'VALMERE_EXPANSE_C13RN4_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'VALMERE_EXPANSE_C13RN4_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN3_MAP', targetEdge: 'north', sourceRange: [7, 14] },
    ],
  },
  VALMERE_EXPANSE_ENVELOPE_C12RN3_MAP: {
    north: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN4_MAP', targetEdge: 'south', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN2_MAP', targetEdge: 'north', sourceRange: [8, 12] },
    ],
  },
  VALMERE_EXPANSE_ENVELOPE_C12RN2_MAP: {
    north: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN3_MAP', targetEdge: 'south', sourceRange: [8, 12] },
    ],
    east: [
      { targetMap: 'VALMERE_EXPANSE_C13RN2_MAP', targetEdge: 'west', sourceRange: [4, 11] },
    ],
    south: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN1_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  VALMERE_EXPANSE_ENVELOPE_C12RN1_MAP: {
    north: [
      { targetMap: 'VALMERE_EXPANSE_ENVELOPE_C12RN2_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    east: [
      { targetMap: 'VALMERE_EXPANSE_C13RN1_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
  },
  MAINLAND_C0RN14_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN1RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C0RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C6RN14_MAP: {
    west: [
      { targetMap: 'MAINLAND_C5RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C6RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN13_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C6RN13_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C7RN13_MAP: {
    west: [
      { targetMap: 'MAINLAND_C6RN13_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C6RN13_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C7RN14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8RN13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C8RN12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C7RN12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C8RN13_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9RN12_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8RN11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN7RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN7RN8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN7_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_CN6RN7_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN6_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN7RN6_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_CN6RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN6RN7_MAP', targetEdge: 'south', sourceRange: [0, 6] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN7RN6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN6_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN5RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN5RN6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN5_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN5_MAP', targetEdge: 'west', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN4RN5_MAP', targetEdge: 'west', sourceRange: [9, 11] },
      { targetMap: 'MAINLAND_CN4RN5_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN4_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_CN4RN4_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN4RN5_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN5RN4_MAP', targetEdge: 'east', sourceRange: [0, 1] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN3RN4_MAP', targetEdge: 'west', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_CN3RN4_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN3RN5_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_CN3RN5_MAP', targetEdge: 'south', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_CN3RN5_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN4RN4_MAP', targetEdge: 'east', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN4_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN2RN4_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN2RN5_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN3RN4_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN1RN4_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_CN1RN4_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN1RN5_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN1RN5_MAP', targetEdge: 'south', sourceRange: [4, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN2RN4_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C26RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C25RN1_MAP', targetEdge: 'east', sourceRange: [3, 4] },
      { targetMap: 'MAINLAND_C25RN1_MAP', targetEdge: 'east', sourceRange: [6, 9] },
      { targetMap: 'MAINLAND_C25RN1_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27RN1_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R0_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C29RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C28RN1_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30RN1_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R0_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C29R0_MAP: {
    west: [
      { targetMap: 'MAINLAND_C28R0_MAP', targetEdge: 'east', sourceRange: [0, 7] },
    ],
    north: [
      { targetMap: 'MAINLAND_C29RN1_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R0_MAP', targetEdge: 'west', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C30R0_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R1_MAP', targetEdge: 'north', sourceRange: [4, 7] },
    ],
  },
  MAINLAND_C30R1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C29R1_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C30R0_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R1_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R2_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C30R2_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C30R2_MAP: {
    west: [
      { targetMap: 'MAINLAND_C29R2_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C30R1_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C30R1_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R2_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R3_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_C29R3_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R2_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C29R2_MAP', targetEdge: 'south', sourceRange: [7, 10] },
      { targetMap: 'MAINLAND_C29R2_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R3_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C28R3_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R3_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R4_MAP', targetEdge: 'north', sourceRange: [0, 5] },
    ],
  },
  MAINLAND_C29R4_MAP: {
    west: [
      { targetMap: 'MAINLAND_C28R4_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C29R3_MAP', targetEdge: 'south', sourceRange: [0, 5] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R4_MAP', targetEdge: 'west', sourceRange: [1, 6] },
      { targetMap: 'MAINLAND_C30R4_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R5_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C29R5_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_C11R5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C10R5_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R6_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C11R6_MAP', targetEdge: 'north', sourceRange: [7, 11] },
    ],
  },
  MAINLAND_C29R5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C28R5_MAP', targetEdge: 'east', sourceRange: [0, 0] },
    ],
    north: [
      { targetMap: 'MAINLAND_C29R4_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C29R4_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R5_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C11R6_MAP: {
    west: [
      { targetMap: 'MAINLAND_C10R6_MAP', targetEdge: 'east', sourceRange: [0, 5] },
    ],
    north: [
      { targetMap: 'MAINLAND_C11R5_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C11R5_MAP', targetEdge: 'south', sourceRange: [7, 11] },
    ],
  },
  MAINLAND_C11R7_MAP: {
    west: [
      { targetMap: 'MAINLAND_C10R7_MAP', targetEdge: 'east', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_C10R7_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R8_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C11R8_MAP: {
    west: [
      { targetMap: 'MAINLAND_C10R8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C11R7_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R9_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C13R9_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R8_MAP', targetEdge: 'south', sourceRange: [1, 2] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R9_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R10_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C29R9_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R8_MAP', targetEdge: 'south', sourceRange: [4, 7] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R9_MAP', targetEdge: 'east', sourceRange: [6, 7] },
      { targetMap: 'MAINLAND_C28R9_MAP', targetEdge: 'east', sourceRange: [10, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R9_MAP', targetEdge: 'west', sourceRange: [1, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R10_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN1R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN1R9_MAP', targetEdge: 'south', sourceRange: [0, 2] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN2R10_MAP', targetEdge: 'east', sourceRange: [2, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0R10_MAP', targetEdge: 'west', sourceRange: [3, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1R11_MAP', targetEdge: 'north', sourceRange: [4, 5] },
      { targetMap: 'MAINLAND_CN1R11_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C11R9_MAP: {
    west: [
      { targetMap: 'MAINLAND_C10R9_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C10R9_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C11R8_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R10_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C11R10_MAP', targetEdge: 'north', sourceRange: [10, 10] },
    ],
  },
  MAINLAND_C14R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R9_MAP', targetEdge: 'south', sourceRange: [0, 5] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C0R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R10_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN1R11_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN1R11_MAP', targetEdge: 'east', sourceRange: [12, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R12_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C1R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R10_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C1R10_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R10_MAP', targetEdge: 'south', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C2R10_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R10_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R11_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C9R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R10_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R11_MAP', targetEdge: 'east', sourceRange: [6, 6] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R11_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C10R11_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R12_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C9R12_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C11R10_MAP: {
    west: [
      { targetMap: 'MAINLAND_C10R10_MAP', targetEdge: 'east', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C10R10_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C11R9_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C11R9_MAP', targetEdge: 'south', sourceRange: [10, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R11_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C11R11_MAP', targetEdge: 'north', sourceRange: [7, 11] },
    ],
  },
  MAINLAND_C10R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R11_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C9R11_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C16R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R10_MAP', targetEdge: 'south', sourceRange: [2, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C21R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R10_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R11_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C20R11_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4R13_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C5R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R11_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C5R11_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5R13_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C5R13_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C6R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6R13_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C6R13_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C7R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7R11_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C19R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C19R11_MAP', targetEdge: 'south', sourceRange: [6, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C18R12_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R12_MAP', targetEdge: 'west', sourceRange: [1, 4] },
      { targetMap: 'MAINLAND_C20R12_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R13_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C20R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R11_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R12_MAP', targetEdge: 'east', sourceRange: [1, 4] },
      { targetMap: 'MAINLAND_C19R12_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN5RN15_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN4RN15_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN15_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_CN6RN15_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN5RN16_MAP', targetEdge: 'south', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_CN5RN16_MAP', targetEdge: 'south', sourceRange: [13, 14] },
    ],
  },
  MAINLAND_CN4RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN5RN15_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN3RN15_MAP', targetEdge: 'west', sourceRange: [1, 9] },
      { targetMap: 'MAINLAND_CN3RN15_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN14_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN4RN14_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_CN5RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN5RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN3RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN4RN15_MAP', targetEdge: 'east', sourceRange: [1, 9] },
      { targetMap: 'MAINLAND_CN4RN15_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN14_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN3RN14_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN3RN16_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_CN2RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN3RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN14_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN2RN16_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN1RN15_MAP: {
    east: [
      { targetMap: 'MAINLAND_C0RN15_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C0RN15_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN1RN16_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C0RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN1RN15_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN1RN15_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C0RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C1RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_C0RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN15_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C2RN15_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C1RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C1RN14_MAP: {
    west: [
      { targetMap: 'MAINLAND_C0RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C1RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3RN15_MAP: {
    east: [
      { targetMap: 'MAINLAND_C4RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2RN15_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C2RN15_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C3RN16_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C3RN16_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C4RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_C3RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C4RN16_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C4RN16_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C3RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN13_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C3RN13_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C5RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_C4RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN15_MAP', targetEdge: 'west', sourceRange: [0, 6] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN14_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
    north: [
      { targetMap: 'MAINLAND_C5RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C6RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_C5RN15_MAP', targetEdge: 'east', sourceRange: [0, 6] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C6RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C7RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_C6RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN14_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
    north: [
      { targetMap: 'MAINLAND_C7RN16_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C7RN14_MAP: {
    west: [
      { targetMap: 'MAINLAND_C6RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8RN14_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C7RN15_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_CN7RN14_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN6RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN13_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN7RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN6RN14_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN7RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN13_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN6RN15_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN6RN15_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_CN7RN13_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN7RN14_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN13_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN13_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
  },
  MAINLAND_C2RN14_MAP: {
    west: [
      { targetMap: 'MAINLAND_C1RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C2RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C8RN14_MAP: {
    west: [
      { targetMap: 'MAINLAND_C7RN14_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8RN13_MAP', targetEdge: 'north', sourceRange: [0, 7] },
    ],
  },
  MAINLAND_C8RN13_MAP: {
    west: [
      { targetMap: 'MAINLAND_C7RN13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8RN12_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
    north: [
      { targetMap: 'MAINLAND_C8RN14_MAP', targetEdge: 'south', sourceRange: [0, 7] },
    ],
  },
  MAINLAND_CN8RN13_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN7RN13_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN12_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN8RN12_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN8RN14_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN8RN14_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN13_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN9RN13_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
  },
  MAINLAND_CN8RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN13_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN8RN13_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN11_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN8RN11_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN8RN11_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN12_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN8RN12_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN10_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN8RN10_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN8RN10_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN11_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN8RN11_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN9_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN8RN9_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN8RN9_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN10_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN8RN10_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN8_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN9_MAP', targetEdge: 'east', sourceRange: [0, 3] },
    ],
  },
  MAINLAND_CN8RN8_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN9_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN7_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN8RN7_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN8_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
  },
  MAINLAND_CN8RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN8_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN8RN8_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN6_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN8RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN7_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN6_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN5_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN6_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN7RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN7RN7_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN7RN7_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN5_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN7RN5_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN6_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
  },
  MAINLAND_CN7RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN7RN6_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN7RN6_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN5_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN5_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN6RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN6RN6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN5_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN7RN5_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN5RN4_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN4RN4_MAP', targetEdge: 'west', sourceRange: [0, 1] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN5RN5_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C27RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C26RN1_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C28RN1_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R0_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C30RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C29RN1_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31RN1_MAP', targetEdge: 'west', sourceRange: [3, 10] },
      { targetMap: 'MAINLAND_C31RN1_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R0_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C30R0_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C30R0_MAP: {
    west: [
      { targetMap: 'MAINLAND_C29R0_MAP', targetEdge: 'east', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C29R0_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R0_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R1_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C30RN1_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C30RN1_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C31R0_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R0_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31RN1_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R0_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R1_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R1_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R0_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R1_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R2_MAP', targetEdge: 'north', sourceRange: [0, 3] },
    ],
  },
  MAINLAND_C31R2_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R2_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R1_MAP', targetEdge: 'south', sourceRange: [0, 3] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R2_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R3_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C30R3_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R2_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R3_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R4_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C30R4_MAP', targetEdge: 'north', sourceRange: [4, 11] },
    ],
  },
  MAINLAND_C30R4_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R3_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C30R3_MAP', targetEdge: 'south', sourceRange: [4, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R4_MAP', targetEdge: 'east', sourceRange: [1, 6] },
      { targetMap: 'MAINLAND_C29R4_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R4_MAP', targetEdge: 'west', sourceRange: [4, 6] },
      { targetMap: 'MAINLAND_C31R4_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C30R5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C29R5_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C30R4_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R5_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C29R6_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R5_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C30R6_MAP: {
    west: [
      { targetMap: 'MAINLAND_C29R6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C30R5_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R6_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R5_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R6_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C32R6_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C30R7_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R8_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R7_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R8_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C30R8_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R9_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C31R8_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C30R9_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R8_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R9_MAP', targetEdge: 'east', sourceRange: [1, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R9_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C31R9_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R10_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C13R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R9_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R11_MAP', targetEdge: 'north', sourceRange: [6, 15] },
    ],
  },
  MAINLAND_C29R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R9_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R10_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R9_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R9_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C30R9_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C30R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R9_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R10_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R11_MAP', targetEdge: 'north', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C30R11_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_CN2R10_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN1R10_MAP', targetEdge: 'west', sourceRange: [2, 11] },
    ],
  },
  MAINLAND_CN1R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN1R10_MAP', targetEdge: 'south', sourceRange: [4, 5] },
      { targetMap: 'MAINLAND_CN1R10_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0R11_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C0R11_MAP', targetEdge: 'west', sourceRange: [12, 12] },
    ],
  },
  MAINLAND_C11R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R10_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C11R10_MAP', targetEdge: 'south', sourceRange: [7, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R11_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C13R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R10_MAP', targetEdge: 'south', sourceRange: [6, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R12_MAP', targetEdge: 'north', sourceRange: [4, 15] },
    ],
  },
  MAINLAND_C14R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R12_MAP', targetEdge: 'north', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_C14R12_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C29R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R11_MAP', targetEdge: 'east', sourceRange: [0, 4] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R11_MAP', targetEdge: 'west', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C30R11_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R12_MAP', targetEdge: 'north', sourceRange: [6, 15] },
    ],
  },
  MAINLAND_C0R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R11_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R12_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R13_MAP', targetEdge: 'north', sourceRange: [1, 14] },
    ],
  },
  MAINLAND_C1R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R12_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R13_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C2R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R12_MAP', targetEdge: 'west', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C3R12_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R12_MAP', targetEdge: 'east', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C2R12_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
  },
  MAINLAND_C9R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R11_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C9R11_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C12R11_MAP: {
    west: [
      { targetMap: 'MAINLAND_C11R11_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C12R12_MAP', targetEdge: 'north', sourceRange: [0, 4] },
    ],
  },
  MAINLAND_C11R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R12_MAP', targetEdge: 'west', sourceRange: [0, 6] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C15R11_MAP: {
    west: [
      { targetMap: 'MAINLAND_C14R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C14R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R11_MAP', targetEdge: 'south', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_C14R11_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R13_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C14R13_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C15R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C16R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R12_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R13_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C22R11_MAP: {
    west: [
      { targetMap: 'MAINLAND_C21R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C21R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C23R11_MAP: {
    west: [
      { targetMap: 'MAINLAND_C22R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C24R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C22R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C24R11_MAP: {
    west: [
      { targetMap: 'MAINLAND_C23R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R11_MAP', targetEdge: 'west', sourceRange: [11, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R12_MAP', targetEdge: 'north', sourceRange: [0, 5] },
    ],
  },
  MAINLAND_C23R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C24R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C24R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R11_MAP', targetEdge: 'south', sourceRange: [0, 5] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R12_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C23R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C28R11_MAP: {
    east: [
      { targetMap: 'MAINLAND_C29R11_MAP', targetEdge: 'west', sourceRange: [0, 4] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R12_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C28R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R11_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R12_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R13_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C30R11_MAP: {
    west: [
      { targetMap: 'MAINLAND_C29R11_MAP', targetEdge: 'east', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C29R11_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C30R10_MAP', targetEdge: 'south', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C30R10_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R12_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C30R12_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C29R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R11_MAP', targetEdge: 'south', sourceRange: [6, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R12_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R12_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R13_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C29R13_MAP', targetEdge: 'north', sourceRange: [2, 8] },
    ],
  },
  MAINLAND_C3R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R13_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C2R13_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R12_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5R13_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4R14_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C4R14_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_C5R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R12_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C5R12_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4R13_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5R14_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C5R14_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C6R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6R12_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C6R12_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6R14_MAP', targetEdge: 'north', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C6R14_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C8R12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C7R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C7R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C8R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C9R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C17R12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C16R12_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C17R13_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C16R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R12_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R13_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C18R12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C17R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R12_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_C18R13_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_C17R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C17R12_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C16R13_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C17R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C18R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C18R12_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
    west: [
      { targetMap: 'MAINLAND_C17R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R13_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C18R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C20R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R13_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C19R13_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C21R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C25R12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C24R12_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C25R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C24R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C23R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C26R12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C25R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C25R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C25R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C24R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R13_MAP', targetEdge: 'west', sourceRange: [0, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_C25R14_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C27R12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C26R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R13_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C26R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C26R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C25R13_MAP', targetEdge: 'east', sourceRange: [0, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R14_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C27R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C27R12_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C26R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R14_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C28R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R12_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R14_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_CN8RN15_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN7RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN14_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN8RN14_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN8RN16_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN8RN16_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN15_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN7RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN8RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN15_MAP', targetEdge: 'west', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN6RN15_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN7RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN8RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN15_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN8RN15_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN13_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN8RN13_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN14_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN9RN14_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
  },
  MAINLAND_CN6RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN7RN15_MAP', targetEdge: 'east', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN7RN15_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN15_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_CN5RN15_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN14_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN6RN14_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN6RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2RN15_MAP: {
    west: [
      { targetMap: 'MAINLAND_C1RN15_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C1RN15_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3RN15_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C3RN15_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C2RN16_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_CN8RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN6_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN5_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN5_MAP', targetEdge: 'east', sourceRange: [8, 10] },
    ],
  },
  MAINLAND_C31RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30RN1_MAP', targetEdge: 'east', sourceRange: [3, 10] },
      { targetMap: 'MAINLAND_C30RN1_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32RN1_MAP', targetEdge: 'west', sourceRange: [2, 8] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R0_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_C31R4_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R4_MAP', targetEdge: 'east', sourceRange: [4, 6] },
      { targetMap: 'MAINLAND_C30R4_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R3_MAP', targetEdge: 'south', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R4_MAP', targetEdge: 'west', sourceRange: [4, 8] },
      { targetMap: 'MAINLAND_C32R4_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R5_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R4_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R5_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R6_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_C31R10_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R9_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R10_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C12R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C12R11_MAP', targetEdge: 'south', sourceRange: [0, 4] },
    ],
    west: [
      { targetMap: 'MAINLAND_C11R12_MAP', targetEdge: 'east', sourceRange: [0, 6] },
    ],
  },
  MAINLAND_C13R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R11_MAP', targetEdge: 'south', sourceRange: [4, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R13_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_C31R11_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R12_MAP', targetEdge: 'north', sourceRange: [0, 7] },
    ],
  },
  MAINLAND_C30R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R11_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C30R11_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R12_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C0R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R12_MAP', targetEdge: 'south', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R13_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R14_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C1R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R12_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R13_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R13_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C3R13_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R14_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C10R14_MAP', targetEdge: 'north', sourceRange: [6, 15] },
    ],
  },
  MAINLAND_C11R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R14_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C13R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R12_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R14_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C14R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R12_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C14R12_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R13_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C15R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R13_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R14_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C22R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R13_MAP', targetEdge: 'west', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_C23R13_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C23R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R13_MAP', targetEdge: 'east', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_C22R13_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C24R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C29R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R12_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C29R12_MAP', targetEdge: 'south', sourceRange: [2, 8] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R13_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R14_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C29R14_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C31R12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C30R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C31R11_MAP', targetEdge: 'south', sourceRange: [0, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R12_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C30R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R13_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN9RN16_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN8RN16_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN9RN17_MAP', targetEdge: 'south', sourceRange: [0, 2] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN8RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN9RN16_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN15_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN8RN15_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN8RN17_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_CN9RN15_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN15_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN14_MAP', targetEdge: 'north', sourceRange: [0, 4] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN7RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN8RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN7RN17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN6RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN7RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN16_MAP', targetEdge: 'west', sourceRange: [1, 8] },
      { targetMap: 'MAINLAND_CN5RN16_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN6RN17_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN5RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN6RN16_MAP', targetEdge: 'east', sourceRange: [1, 8] },
      { targetMap: 'MAINLAND_CN6RN16_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN16_MAP', targetEdge: 'west', sourceRange: [1, 6] },
      { targetMap: 'MAINLAND_CN4RN16_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN15_MAP', targetEdge: 'north', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_CN5RN15_MAP', targetEdge: 'north', sourceRange: [13, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN5RN17_MAP', targetEdge: 'south', sourceRange: [2, 14] },
    ],
  },
  MAINLAND_CN4RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN5RN16_MAP', targetEdge: 'east', sourceRange: [1, 6] },
      { targetMap: 'MAINLAND_CN5RN16_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN4RN17_MAP', targetEdge: 'south', sourceRange: [2, 7] },
    ],
  },
  MAINLAND_CN3RN16_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN2RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN15_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN3RN17_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_CN2RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN3RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN15_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN2RN17_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN1RN16_MAP: {
    east: [
      { targetMap: 'MAINLAND_C0RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN15_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN1RN17_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C0RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN1RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C0RN17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C1RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_C0RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C1RN17_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C2RN16_MAP: {
    east: [
      { targetMap: 'MAINLAND_C3RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN15_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C2RN17_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C3RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_C2RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4RN16_MAP', targetEdge: 'west', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C4RN16_MAP', targetEdge: 'west', sourceRange: [9, 11] },
      { targetMap: 'MAINLAND_C4RN16_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN15_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C3RN15_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C3RN17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_C3RN16_MAP', targetEdge: 'east', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C3RN16_MAP', targetEdge: 'east', sourceRange: [9, 11] },
      { targetMap: 'MAINLAND_C3RN16_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN16_MAP', targetEdge: 'west', sourceRange: [8, 8] },
      { targetMap: 'MAINLAND_C5RN16_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN15_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C4RN15_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C4RN17_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C4RN17_MAP', targetEdge: 'south', sourceRange: [5, 6] },
    ],
  },
  MAINLAND_C5RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_C4RN16_MAP', targetEdge: 'east', sourceRange: [8, 8] },
      { targetMap: 'MAINLAND_C4RN16_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN16_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C5RN17_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C6RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_C5RN16_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C6RN17_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C7RN16_MAP: {
    west: [
      { targetMap: 'MAINLAND_C6RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN15_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
    north: [
      { targetMap: 'MAINLAND_C7RN17_MAP', targetEdge: 'south', sourceRange: [0, 0] },
    ],
  },
  MAINLAND_CN9RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN15_MAP', targetEdge: 'south', sourceRange: [0, 4] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN14_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN8RN14_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN13_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN9RN13_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN9RN13_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN14_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN9RN14_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN13_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN8RN13_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN12_MAP', targetEdge: 'north', sourceRange: [3, 9] },
      { targetMap: 'MAINLAND_CN9RN12_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN13_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN9RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN13_MAP', targetEdge: 'south', sourceRange: [3, 9] },
      { targetMap: 'MAINLAND_CN9RN13_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN12_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
  },
  MAINLAND_CN9RN11_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN11_MAP', targetEdge: 'east', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_CN10RN11_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
  },
  MAINLAND_CN9RN10_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN9_MAP', targetEdge: 'north', sourceRange: [4, 7] },
      { targetMap: 'MAINLAND_CN9RN9_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN9RN9_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN10_MAP', targetEdge: 'south', sourceRange: [4, 7] },
      { targetMap: 'MAINLAND_CN9RN10_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN9_MAP', targetEdge: 'west', sourceRange: [0, 3] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN8_MAP', targetEdge: 'north', sourceRange: [0, 4] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN9_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
  },
  MAINLAND_CN9RN8_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN9_MAP', targetEdge: 'south', sourceRange: [0, 4] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN8_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN9RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN9RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN6_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN9RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN5_MAP', targetEdge: 'west', sourceRange: [8, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN5_MAP', targetEdge: 'east', sourceRange: [0, 5] },
    ],
  },
  MAINLAND_C32RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31RN1_MAP', targetEdge: 'east', sourceRange: [2, 8] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33RN1_MAP', targetEdge: 'west', sourceRange: [2, 6] },
      { targetMap: 'MAINLAND_C33RN1_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R0_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C32R0_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R0_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32RN1_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R0_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R1_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R1_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R0_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R1_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R2_MAP', targetEdge: 'north', sourceRange: [0, 7] },
    ],
  },
  MAINLAND_C32R2_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R2_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R1_MAP', targetEdge: 'south', sourceRange: [0, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R3_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C31R3_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R2_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R3_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C32R3_MAP', targetEdge: 'west', sourceRange: [8, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R4_MAP', targetEdge: 'north', sourceRange: [5, 14] },
    ],
  },
  MAINLAND_C32R3_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R3_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C31R3_MAP', targetEdge: 'east', sourceRange: [8, 10] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R2_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R3_MAP', targetEdge: 'west', sourceRange: [5, 10] },
      { targetMap: 'MAINLAND_C33R3_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R4_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C32R4_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R4_MAP', targetEdge: 'east', sourceRange: [4, 8] },
      { targetMap: 'MAINLAND_C31R4_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R3_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R4_MAP', targetEdge: 'west', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C33R4_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R5_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R4_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R5_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R6_MAP', targetEdge: 'north', sourceRange: [12, 14] },
    ],
  },
  MAINLAND_C32R6_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R6_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C31R6_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R5_MAP', targetEdge: 'south', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R6_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R7_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R8_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R8_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R9_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C32R9_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C32R9_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R8_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C32R8_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R10_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R10_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R9_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R10_MAP', targetEdge: 'west', sourceRange: [0, 7] },
    ],
  },
  MAINLAND_C32R12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R12_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R11_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C30R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C0R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R13_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R15_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C1R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R14_MAP', targetEdge: 'west', sourceRange: [0, 3] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R15_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C3R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R14_MAP', targetEdge: 'east', sourceRange: [0, 3] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R15_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C4R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R13_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C4R13_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C5R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R13_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C5R13_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5R15_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C5R15_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_C6R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6R13_MAP', targetEdge: 'south', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C6R13_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7R14_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6R15_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C7R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6R14_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7R15_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C8R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8R15_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C8R15_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C9R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R14_MAP', targetEdge: 'west', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C10R14_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R13_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C10R13_MAP', targetEdge: 'south', sourceRange: [6, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R14_MAP', targetEdge: 'east', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C9R14_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C11R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R13_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R14_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R15_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C11R15_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_C13R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R13_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R15_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C14R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R14_MAP', targetEdge: 'west', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_C15R14_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C15R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R13_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R14_MAP', targetEdge: 'east', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_C14R14_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C16R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C17R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C17R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C16R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C17R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C19R13_MAP: {
    west: [
      { targetMap: 'MAINLAND_C18R13_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R13_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C20R13_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C19R12_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C18R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C18R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C17R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C18R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C19R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C19R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C18R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C20R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C21R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C22R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R14_MAP', targetEdge: 'west', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C23R14_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C23R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R14_MAP', targetEdge: 'east', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C22R14_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C24R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C24R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C23R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C25R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C25R13_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C24R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R14_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C25R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C26R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C26R13_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C25R14_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C27R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C27R13_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C26R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R15_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C28R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R13_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R14_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R15_MAP', targetEdge: 'north', sourceRange: [4, 12] },
    ],
  },
  MAINLAND_C29R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R13_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C29R13_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R14_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R14_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R15_MAP', targetEdge: 'north', sourceRange: [2, 12] },
    ],
  },
  MAINLAND_C30R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R14_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R15_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C32R13_MAP: {
    west: [
      { targetMap: 'MAINLAND_C31R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C32R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C30R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN19_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN11RN19_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN11RN19_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN12RN20_MAP', targetEdge: 'south', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_CN12RN20_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN19_MAP', targetEdge: 'east', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_CN13RN19_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
  },
  MAINLAND_CN11RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN12RN19_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN12RN19_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN19_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN10RN19_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN11RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN10RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN11RN19_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN11RN19_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN18_MAP', targetEdge: 'north', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_CN10RN18_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN10RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN11RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN9RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN10RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN18_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN9RN20_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_CN9RN20_MAP', targetEdge: 'south', sourceRange: [7, 9] },
    ],
  },
  MAINLAND_CN10RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN19_MAP', targetEdge: 'south', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_CN10RN19_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN18_MAP', targetEdge: 'west', sourceRange: [0, 3] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN17_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_CN10RN17_MAP', targetEdge: 'north', sourceRange: [9, 12] },
    ],
  },
  MAINLAND_CN9RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN19_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN18_MAP', targetEdge: 'east', sourceRange: [0, 3] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN17_MAP', targetEdge: 'north', sourceRange: [7, 9] },
    ],
  },
  MAINLAND_CN8RN19_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN7RN19_MAP', targetEdge: 'west', sourceRange: [0, 4] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN8RN20_MAP', targetEdge: 'south', sourceRange: [2, 6] },
      { targetMap: 'MAINLAND_CN8RN20_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_CN7RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN8RN19_MAP', targetEdge: 'east', sourceRange: [0, 4] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN19_MAP', targetEdge: 'west', sourceRange: [0, 0] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN7RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN6RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN7RN19_MAP', targetEdge: 'east', sourceRange: [0, 0] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN18_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN6RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN5RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN6RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN18_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_CN5RN18_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN5RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN6RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN6RN19_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN7RN18_MAP', targetEdge: 'east', sourceRange: [2, 5] },
      { targetMap: 'MAINLAND_CN7RN18_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN18_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN5RN18_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN17_MAP', targetEdge: 'north', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_CN6RN17_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_CN5RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN5RN19_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_CN5RN19_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN18_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN6RN18_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN4RN19_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN3RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN18_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN4RN20_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_CN3RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN4RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN3RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN4RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN4RN19_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN5RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN3RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN2RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN3RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN1RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN18_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN2RN18_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN2RN20_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN2RN20_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_CN3RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN3RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN4RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN18_MAP', targetEdge: 'west', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_CN2RN18_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN1RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN2RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN19_MAP', targetEdge: 'west', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C0RN19_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN1RN20_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN1RN20_MAP', targetEdge: 'south', sourceRange: [6, 7] },
      { targetMap: 'MAINLAND_CN1RN20_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_CN2RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN2RN19_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN2RN19_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN3RN18_MAP', targetEdge: 'east', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_CN3RN18_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN1RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN17_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN2RN17_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_C0RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN1RN19_MAP', targetEdge: 'east', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN1RN19_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN19_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C0RN20_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_CN1RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN1RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN2RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C1RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_C0RN19_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN19_MAP', targetEdge: 'west', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C2RN19_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C1RN20_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C0RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN1RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN18_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C1RN18_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_C1RN19_MAP', targetEdge: 'east', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C1RN19_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C2RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C1RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0RN18_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C0RN18_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN18_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C2RN18_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN17_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C1RN17_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C3RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_C2RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4RN19_MAP', targetEdge: 'west', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C4RN19_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C3RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1RN18_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C1RN18_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_C3RN19_MAP', targetEdge: 'east', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C3RN19_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C4RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C5RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_C4RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C5RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C6RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_C5RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN18_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C6RN18_MAP', targetEdge: 'north', sourceRange: [4, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C6RN20_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C6RN20_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C5RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN18_MAP', targetEdge: 'west', sourceRange: [0, 5] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN17_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C7RN19_MAP: {
    west: [
      { targetMap: 'MAINLAND_C6RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN18_MAP', targetEdge: 'north', sourceRange: [0, 5] },
    ],
    north: [
      { targetMap: 'MAINLAND_C7RN20_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_C6RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6RN19_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C6RN19_MAP', targetEdge: 'south', sourceRange: [4, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5RN18_MAP', targetEdge: 'east', sourceRange: [0, 5] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C7RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7RN19_MAP', targetEdge: 'south', sourceRange: [0, 5] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN17_MAP', targetEdge: 'north', sourceRange: [0, 0] },
    ],
  },
  MAINLAND_CN12RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN18_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_CN10RN18_MAP', targetEdge: 'south', sourceRange: [9, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN9RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN18_MAP', targetEdge: 'south', sourceRange: [7, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN17_MAP', targetEdge: 'west', sourceRange: [2, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN16_MAP', targetEdge: 'north', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_CN8RN18_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN7RN18_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN7RN18_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN17_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_CN7RN18_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN8RN18_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN8RN18_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN18_MAP', targetEdge: 'west', sourceRange: [2, 5] },
      { targetMap: 'MAINLAND_CN6RN18_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN8RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN18_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN17_MAP', targetEdge: 'east', sourceRange: [2, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN16_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_CN7RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN7RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN6RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN6RN18_MAP', targetEdge: 'south', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_CN6RN18_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN7RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN17_MAP', targetEdge: 'west', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_CN5RN17_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN16_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN5RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN5RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN17_MAP', targetEdge: 'east', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_CN6RN17_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN17_MAP', targetEdge: 'west', sourceRange: [0, 6] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN16_MAP', targetEdge: 'north', sourceRange: [2, 14] },
    ],
  },
  MAINLAND_CN4RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN4RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN5RN17_MAP', targetEdge: 'east', sourceRange: [0, 6] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN3RN17_MAP', targetEdge: 'west', sourceRange: [0, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN16_MAP', targetEdge: 'north', sourceRange: [2, 7] },
    ],
  },
  MAINLAND_CN3RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN3RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN4RN17_MAP', targetEdge: 'east', sourceRange: [0, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN17_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_CN2RN17_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN16_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_CN2RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN2RN18_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN2RN18_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN3RN17_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_CN3RN17_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN1RN17_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN16_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN1RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN1RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN2RN17_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN16_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C0RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN1RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C1RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1RN18_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C1RN18_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN17_MAP', targetEdge: 'west', sourceRange: [0, 1] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN16_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C2RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1RN17_MAP', targetEdge: 'east', sourceRange: [0, 1] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN16_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C3RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN17_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN16_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C4RN16_MAP', targetEdge: 'north', sourceRange: [5, 6] },
    ],
  },
  MAINLAND_C5RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5RN18_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4RN17_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN16_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C6RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN16_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN17_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C7RN17_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
  },
  MAINLAND_C7RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7RN18_MAP', targetEdge: 'south', sourceRange: [0, 0] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN16_MAP', targetEdge: 'north', sourceRange: [0, 0] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6RN17_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C6RN17_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
  },
  MAINLAND_CN12RN16_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN16_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN16_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN15_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN15_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN15_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN13_MAP', targetEdge: 'north', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_CN11RN13_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_CN10RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN13_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN12_MAP', targetEdge: 'north', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_CN12RN12_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN13_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN14_MAP', targetEdge: 'south', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_CN11RN14_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN13_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN13_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN12_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN12RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN13_MAP', targetEdge: 'south', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_CN12RN13_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN13_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN12_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN11_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN10_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN11_MAP', targetEdge: 'east', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_CN11RN11_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN11_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN11_MAP', targetEdge: 'west', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_CN9RN11_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN10_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN11_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN10_MAP', targetEdge: 'east', sourceRange: [0, 4] },
    ],
  },
  MAINLAND_CN11RN10_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN10_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN9_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN8_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN9_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN9_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN8_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_CN10RN9_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN9_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN9_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN8_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_CN12RN8_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN9_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN8_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN7_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN8_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN9_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN8_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN8_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN7_MAP', targetEdge: 'north', sourceRange: [4, 15] },
    ],
  },
  MAINLAND_CN10RN8_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN9_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN8_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN8_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN7_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN8_MAP', targetEdge: 'south', sourceRange: [4, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN7_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN11RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN5_MAP', targetEdge: 'west', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN5_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_CN11RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN5_MAP', targetEdge: 'east', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN5_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN10RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN5_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN5_MAP', targetEdge: 'west', sourceRange: [0, 5] },
    ],
  },
  MAINLAND_C33RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C32RN1_MAP', targetEdge: 'east', sourceRange: [2, 6] },
      { targetMap: 'MAINLAND_C32RN1_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34RN1_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R0_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C33RN1_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35RN1_MAP', targetEdge: 'west', sourceRange: [2, 2] },
      { targetMap: 'MAINLAND_C35RN1_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R0_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R0_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33RN1_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R0_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R0_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R1_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34RN1_MAP', targetEdge: 'east', sourceRange: [2, 2] },
      { targetMap: 'MAINLAND_C34RN1_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35RN2_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36RN1_MAP', targetEdge: 'west', sourceRange: [0, 5] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R0_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C35R0_MAP', targetEdge: 'north', sourceRange: [7, 7] },
      { targetMap: 'MAINLAND_C35R0_MAP', targetEdge: 'north', sourceRange: [9, 14] },
    ],
  },
  MAINLAND_C34R0_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34RN1_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R0_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R0_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R1_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C34R1_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C33R1_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R0_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R1_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R1_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R2_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C35R0_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R0_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35RN1_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C35RN1_MAP', targetEdge: 'south', sourceRange: [7, 7] },
      { targetMap: 'MAINLAND_C35RN1_MAP', targetEdge: 'south', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R0_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R1_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R1_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R0_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C34R0_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R1_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R1_MAP', targetEdge: 'west', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_C35R1_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R2_MAP', targetEdge: 'north', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C34R2_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C33R2_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R1_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R2_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C34R2_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R3_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_C35R1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R1_MAP', targetEdge: 'east', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_C34R1_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R0_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R1_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R2_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C35R2_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C34R2_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R1_MAP', targetEdge: 'south', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C34R1_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R2_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C33R2_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R2_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C35R2_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R3_MAP', targetEdge: 'north', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C34R3_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_C33R3_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R2_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R3_MAP', targetEdge: 'east', sourceRange: [5, 10] },
      { targetMap: 'MAINLAND_C32R3_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R3_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R4_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R2_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R2_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C34R2_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R1_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C35R1_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R2_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C36R2_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R3_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C35R3_MAP', targetEdge: 'north', sourceRange: [4, 4] },
      { targetMap: 'MAINLAND_C35R3_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_C34R3_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R2_MAP', targetEdge: 'south', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C34R2_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R3_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R3_MAP', targetEdge: 'west', sourceRange: [0, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R4_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_C33R4_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R3_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R4_MAP', targetEdge: 'east', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C32R4_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R4_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C34R4_MAP', targetEdge: 'west', sourceRange: [3, 8] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R5_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C35R3_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R3_MAP', targetEdge: 'east', sourceRange: [0, 7] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R2_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C35R2_MAP', targetEdge: 'south', sourceRange: [4, 4] },
      { targetMap: 'MAINLAND_C35R2_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R3_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R4_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C34R4_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R3_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R4_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C33R4_MAP', targetEdge: 'east', sourceRange: [3, 8] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R4_MAP', targetEdge: 'west', sourceRange: [5, 12] },
    ],
  },
  MAINLAND_C33R5_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R4_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R5_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R5_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R6_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C35R4_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R4_MAP', targetEdge: 'east', sourceRange: [5, 12] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R3_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R4_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C34R5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C33R5_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R5_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R6_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R5_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R6_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R5_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R5_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R6_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R5_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R7_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R8_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R6_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R5_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R7_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C35R7_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C34R7_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R7_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C35R7_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R8_MAP', targetEdge: 'north', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C34R8_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C33R8_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R7_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R7_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C34R7_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R6_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C35R6_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R8_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R8_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R7_MAP', targetEdge: 'south', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C34R7_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R8_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C35R8_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R9_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R8_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R8_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C34R8_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R9_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R9_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R10_MAP', targetEdge: 'east', sourceRange: [0, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R10_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R11_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C35R9_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R9_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R10_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R11_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C33R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R10_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R11_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R12_MAP', targetEdge: 'north', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C33R12_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C35R10_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R9_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R10_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R11_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R11_MAP: {
    east: [
      { targetMap: 'MAINLAND_C33R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R12_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C33R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R11_MAP', targetEdge: 'south', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C33R11_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R11_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R12_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R13_MAP', targetEdge: 'north', sourceRange: [0, 4] },
    ],
  },
  MAINLAND_C33R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R12_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R12_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R12_MAP', targetEdge: 'west', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C34R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R12_MAP', targetEdge: 'south', sourceRange: [0, 4] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R14_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C32R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C32R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C31R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R13_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R14_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R15_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C0R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R14_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R16_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_C1R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R14_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R14_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C5R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R14_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C5R14_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5R16_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C5R16_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C6R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6R14_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7R15_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6R16_MAP', targetEdge: 'north', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C6R16_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_C7R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7R14_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6R15_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C8R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8R14_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C8R14_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C9R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C12R14_MAP: {
    west: [
      { targetMap: 'MAINLAND_C11R14_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C12R15_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_C11R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R14_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C11R14_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R15_MAP', targetEdge: 'west', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C12R15_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C12R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C12R14_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
    west: [
      { targetMap: 'MAINLAND_C11R15_MAP', targetEdge: 'east', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C11R15_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C12R16_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C13R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R14_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R16_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C14R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C15R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R16_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C15R16_MAP', targetEdge: 'north', sourceRange: [6, 15] },
    ],
  },
  MAINLAND_C16R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R15_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C17R15_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C17R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C17R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C16R15_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C16R15_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R15_MAP', targetEdge: 'west', sourceRange: [0, 6] },
    ],
    south: [
      { targetMap: 'MAINLAND_C17R16_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_C18R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C18R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C17R15_MAP', targetEdge: 'east', sourceRange: [0, 6] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R15_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C18R16_MAP', targetEdge: 'north', sourceRange: [6, 14] },
    ],
  },
  MAINLAND_C19R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C19R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C18R15_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R16_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C20R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C21R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C22R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C23R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C24R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C24R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C23R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C25R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C25R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C24R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C25R16_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C25R16_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C26R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C26R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C25R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C27R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C27R14_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C26R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R16_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C27R16_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C28R15_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
  },
  MAINLAND_C28R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R14_MAP', targetEdge: 'south', sourceRange: [4, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R15_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C27R15_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
  },
  MAINLAND_C29R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R14_MAP', targetEdge: 'south', sourceRange: [2, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R15_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R16_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C29R16_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_C30R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R14_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R16_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C30R16_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C31R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C30R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C32R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C31R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R14_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R14_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R13_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R15_MAP', targetEdge: 'north', sourceRange: [9, 12] },
      { targetMap: 'MAINLAND_C35R15_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C34R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R14_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R16_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C0R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R15_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R16_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C1R16_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R17_MAP', targetEdge: 'north', sourceRange: [4, 15] },
    ],
  },
  MAINLAND_C1R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R16_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C0R16_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R16_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C2R16_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R16_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C1R16_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R16_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R17_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C4R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R16_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5R16_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C5R16_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4R17_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C5R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R15_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C5R15_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4R16_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C4R16_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5R17_MAP', targetEdge: 'north', sourceRange: [0, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6R16_MAP', targetEdge: 'west', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_C6R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6R15_MAP', targetEdge: 'south', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C6R15_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6R17_MAP', targetEdge: 'north', sourceRange: [4, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5R16_MAP', targetEdge: 'east', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_C7R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7R17_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C7R17_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_C8R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C9R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C11R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C12R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C12R15_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C11R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C12R17_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C13R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R15_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R17_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C14R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R16_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C15R16_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C15R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R15_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C15R15_MAP', targetEdge: 'south', sourceRange: [6, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R16_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C14R16_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C16R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R17_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C16R17_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C17R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C17R15_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_C16R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R16_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C17R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C18R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C18R15_MAP', targetEdge: 'south', sourceRange: [6, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C17R16_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R16_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C18R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C20R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R16_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C19R16_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R17_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C20R17_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C21R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C22R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C23R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C24R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C24R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C23R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R16_MAP', targetEdge: 'west', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C25R16_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C25R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C25R15_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C25R15_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C24R16_MAP', targetEdge: 'east', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C24R16_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R16_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C26R16_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C25R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C26R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C26R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C25R16_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C25R16_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C27R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C27R15_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C27R15_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C26R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C28R16_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C28R16_MAP', targetEdge: 'west', sourceRange: [8, 8] },
      { targetMap: 'MAINLAND_C28R16_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R17_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C27R17_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C28R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C27R16_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C27R16_MAP', targetEdge: 'east', sourceRange: [8, 8] },
      { targetMap: 'MAINLAND_C27R16_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C29R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R15_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C29R15_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R16_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C30R16_MAP', targetEdge: 'west', sourceRange: [5, 8] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R17_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C30R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R15_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C30R15_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R16_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C29R16_MAP', targetEdge: 'east', sourceRange: [5, 8] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R17_MAP', targetEdge: 'north', sourceRange: [6, 8] },
      { targetMap: 'MAINLAND_C30R17_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_C31R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C30R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C32R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C31R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R15_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R16_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C0R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R16_MAP', targetEdge: 'south', sourceRange: [4, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R18_MAP', targetEdge: 'north', sourceRange: [1, 8] },
      { targetMap: 'MAINLAND_C0R18_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_C1R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R17_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C2R17_MAP', targetEdge: 'west', sourceRange: [9, 11] },
      { targetMap: 'MAINLAND_C2R17_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R17_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C1R17_MAP', targetEdge: 'east', sourceRange: [9, 11] },
      { targetMap: 'MAINLAND_C1R17_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R17_MAP', targetEdge: 'west', sourceRange: [0, 3] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R18_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C3R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R16_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R17_MAP', targetEdge: 'east', sourceRange: [0, 3] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R17_MAP', targetEdge: 'west', sourceRange: [3, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R18_MAP', targetEdge: 'north', sourceRange: [1, 10] },
    ],
  },
  MAINLAND_C4R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R16_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R17_MAP', targetEdge: 'east', sourceRange: [3, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4R18_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C5R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R16_MAP', targetEdge: 'south', sourceRange: [0, 7] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5R18_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C5R18_MAP', targetEdge: 'north', sourceRange: [8, 9] },
    ],
  },
  MAINLAND_C6R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6R16_MAP', targetEdge: 'south', sourceRange: [4, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7R17_MAP', targetEdge: 'west', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C7R17_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6R18_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_C7R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7R16_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C7R16_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6R17_MAP', targetEdge: 'east', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C6R17_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7R18_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C7R18_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_C8R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8R18_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C8R18_MAP', targetEdge: 'north', sourceRange: [11, 12] },
      { targetMap: 'MAINLAND_C8R18_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C9R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C11R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C12R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C12R16_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C11R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C12R18_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C13R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R16_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R17_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C14R17_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R18_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C14R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R17_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C13R17_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C15R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R17_MAP', targetEdge: 'west', sourceRange: [0, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R18_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C15R18_MAP', targetEdge: 'north', sourceRange: [5, 9] },
    ],
  },
  MAINLAND_C16R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R16_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C16R16_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R17_MAP', targetEdge: 'east', sourceRange: [0, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R18_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C17R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C17R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C16R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C17R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C19R16_MAP: {
    west: [
      { targetMap: 'MAINLAND_C18R16_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R16_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C20R16_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C19R15_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C18R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C18R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C17R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R17_MAP', targetEdge: 'west', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_C19R17_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C18R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C19R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C19R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C18R17_MAP', targetEdge: 'east', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_C18R17_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R18_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C19R18_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C20R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R16_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C20R16_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R17_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C21R17_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C21R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R17_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C20R17_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R18_MAP', targetEdge: 'north', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C21R18_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C22R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C23R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C24R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R18_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C23R18_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_C24R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C23R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C25R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C25R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C24R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C25R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C26R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C26R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C25R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R18_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C26R18_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C27R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C27R16_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C27R16_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C26R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C28R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R18_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C27R18_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C28R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C27R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C29R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R16_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R17_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R18_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C29R18_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_C30R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R16_MAP', targetEdge: 'south', sourceRange: [6, 8] },
      { targetMap: 'MAINLAND_C30R16_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R17_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R17_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R18_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C30R18_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C31R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C30R17_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R18_MAP', targetEdge: 'north', sourceRange: [2, 12] },
      { targetMap: 'MAINLAND_C31R18_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C32R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C32R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C31R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R16_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R16_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_C35R15_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R17_MAP', targetEdge: 'west', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C35R17_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN24_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN15RN24_MAP', targetEdge: 'west', sourceRange: [3, 6] },
      { targetMap: 'MAINLAND_CN15RN24_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN23_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_CN15RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN16RN24_MAP', targetEdge: 'east', sourceRange: [3, 6] },
      { targetMap: 'MAINLAND_CN16RN24_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN24_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN24_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN22_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_CN14RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN15RN24_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN24_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN15RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN23_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN14RN23_MAP', targetEdge: 'west', sourceRange: [5, 5] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN22_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN13RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN14RN24_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN24_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN23_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN13RN23_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_CN14RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN23_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN15RN23_MAP', targetEdge: 'east', sourceRange: [5, 5] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN23_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN22_MAP', targetEdge: 'north', sourceRange: [2, 4] },
    ],
  },
  MAINLAND_CN12RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN13RN24_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN24_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN13RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN24_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN13RN24_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN23_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN23_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_CN12RN23_MAP', targetEdge: 'west', sourceRange: [5, 11] },
    ],
  },
  MAINLAND_CN11RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN12RN24_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN24_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN23_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_CN13RN23_MAP', targetEdge: 'east', sourceRange: [5, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN22_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_CN10RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN11RN24_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN24_MAP', targetEdge: 'west', sourceRange: [1, 2] },
      { targetMap: 'MAINLAND_CN9RN24_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN23_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN10RN23_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_CN11RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN22_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN9RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN10RN24_MAP', targetEdge: 'east', sourceRange: [1, 2] },
      { targetMap: 'MAINLAND_CN10RN24_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN24_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN24_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN10RN24_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN23_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN22_MAP', targetEdge: 'north', sourceRange: [0, 6] },
    ],
  },
  MAINLAND_CN8RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN9RN24_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN24_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN9RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN23_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN22_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_CN7RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN8RN24_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN24_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN8RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN23_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN22_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN6RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN7RN24_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN24_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN23_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_CN7RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN7RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN23_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_CN5RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN6RN24_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN24_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN6RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN6RN24_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN22_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_CN4RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN5RN24_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN3RN24_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN5RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN5RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN22_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN3RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN4RN24_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN23_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_CN4RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN4RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN5RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN3RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN22_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN3RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN3RN24_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN4RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN23_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN22_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN2RN24_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN1RN24_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN23_MAP', targetEdge: 'north', sourceRange: [2, 10] },
      { targetMap: 'MAINLAND_CN2RN23_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_CN1RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN2RN24_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN24_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN2RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN2RN24_MAP', targetEdge: 'south', sourceRange: [2, 10] },
      { targetMap: 'MAINLAND_CN2RN24_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN3RN23_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN1RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN22_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN2RN22_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C0RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN1RN24_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN24_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN1RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN1RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN2RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN22_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C1RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_C0RN24_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN24_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN23_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C1RN23_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C0RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN1RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN23_MAP', targetEdge: 'west', sourceRange: [0, 9] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN22_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C2RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_C1RN24_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3RN24_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C1RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1RN24_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C1RN24_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0RN23_MAP', targetEdge: 'east', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN23_MAP', targetEdge: 'west', sourceRange: [0, 7] },
    ],
  },
  MAINLAND_C3RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_C2RN24_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4RN24_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1RN23_MAP', targetEdge: 'east', sourceRange: [0, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3RN23_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN22_MAP', targetEdge: 'north', sourceRange: [4, 14] },
    ],
  },
  MAINLAND_C4RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_C3RN24_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN24_MAP', targetEdge: 'west', sourceRange: [3, 8] },
      { targetMap: 'MAINLAND_C5RN24_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN23_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C3RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2RN23_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN22_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C5RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_C4RN24_MAP', targetEdge: 'east', sourceRange: [3, 8] },
      { targetMap: 'MAINLAND_C4RN24_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN24_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN23_MAP', targetEdge: 'north', sourceRange: [4, 5] },
      { targetMap: 'MAINLAND_C5RN23_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C4RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4RN24_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN23_MAP', targetEdge: 'west', sourceRange: [6, 6] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN22_MAP', targetEdge: 'north', sourceRange: [0, 7] },
    ],
  },
  MAINLAND_C6RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_C5RN24_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN24_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C5RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5RN24_MAP', targetEdge: 'south', sourceRange: [4, 5] },
      { targetMap: 'MAINLAND_C5RN24_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4RN23_MAP', targetEdge: 'east', sourceRange: [6, 6] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN23_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN22_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_C7RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_C6RN24_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8RN24_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN23_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C6RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5RN23_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN23_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN22_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C8RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_C7RN24_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9RN24_MAP', targetEdge: 'west', sourceRange: [2, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8RN23_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C7RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7RN24_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6RN23_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8RN23_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN22_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_C9RN24_MAP: {
    west: [
      { targetMap: 'MAINLAND_C8RN24_MAP', targetEdge: 'east', sourceRange: [2, 12] },
    ],
  },
  MAINLAND_C8RN23_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8RN24_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7RN23_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN16RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN23_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN22_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN21_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_CN15RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN23_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN22_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN21_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN14RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN23_MAP', targetEdge: 'south', sourceRange: [2, 4] },
    ],
  },
  MAINLAND_CN12RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN23_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN22_MAP', targetEdge: 'east', sourceRange: [7, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN22_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN21_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_CN11RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN23_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN22_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN22_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN23_MAP', targetEdge: 'south', sourceRange: [0, 6] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN22_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN22_MAP', targetEdge: 'west', sourceRange: [8, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN21_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_CN9RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN23_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN22_MAP', targetEdge: 'east', sourceRange: [8, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN22_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN21_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_CN8RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN23_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN22_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN22_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN6RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN6RN23_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN7RN22_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN22_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN5RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN5RN23_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN22_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN22_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN21_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_CN4RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN4RN23_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN5RN22_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN3RN22_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN3RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN3RN23_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN4RN22_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN22_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN21_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN2RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN2RN23_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN2RN23_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN3RN22_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN1RN22_MAP', targetEdge: 'west', sourceRange: [0, 2] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN1RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN1RN23_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN2RN22_MAP', targetEdge: 'east', sourceRange: [0, 2] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN22_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN21_MAP', targetEdge: 'north', sourceRange: [4, 9] },
      { targetMap: 'MAINLAND_CN1RN21_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C0RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0RN23_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN1RN22_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN22_MAP', targetEdge: 'west', sourceRange: [2, 5] },
      { targetMap: 'MAINLAND_C1RN22_MAP', targetEdge: 'west', sourceRange: [8, 9] },
      { targetMap: 'MAINLAND_C1RN22_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN21_MAP', targetEdge: 'north', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C0RN21_MAP', targetEdge: 'north', sourceRange: [13, 14] },
    ],
  },
  MAINLAND_C2RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2RN23_MAP', targetEdge: 'south', sourceRange: [4, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1RN22_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3RN22_MAP', targetEdge: 'west', sourceRange: [3, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN21_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C3RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3RN23_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2RN22_MAP', targetEdge: 'east', sourceRange: [3, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4RN22_MAP', targetEdge: 'west', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C4RN22_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
  },
  MAINLAND_C4RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4RN23_MAP', targetEdge: 'south', sourceRange: [0, 7] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3RN22_MAP', targetEdge: 'east', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C3RN22_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN22_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C5RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5RN23_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4RN22_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN22_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C6RN22_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C6RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6RN23_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5RN22_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C5RN22_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN22_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN21_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C6RN21_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C7RN22_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7RN23_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6RN22_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8RN22_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN22_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN21_MAP', targetEdge: 'west', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN15RN21_MAP', targetEdge: 'west', sourceRange: [12, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN20_MAP', targetEdge: 'north', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_CN16RN20_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_CN15RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN22_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN21_MAP', targetEdge: 'east', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN16RN21_MAP', targetEdge: 'east', sourceRange: [12, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN21_MAP', targetEdge: 'west', sourceRange: [2, 12] },
      { targetMap: 'MAINLAND_CN14RN21_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN20_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_CN13RN22_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN12RN22_MAP', targetEdge: 'west', sourceRange: [7, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN21_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_CN13RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN22_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN21_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN12RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN22_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN11RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN22_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN22_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN21_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN9RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN22_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN21_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN20_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN8RN21_MAP', targetEdge: 'west', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_CN7RN22_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN8RN22_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN22_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN8RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN22_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN20_MAP', targetEdge: 'north', sourceRange: [4, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN9RN21_MAP', targetEdge: 'east', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_CN7RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN7RN22_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN6RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN6RN22_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN7RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN5RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN5RN22_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN4RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN4RN22_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN5RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN3RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN3RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN3RN22_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN4RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN21_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN2RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN2RN22_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN3RN21_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN1RN21_MAP', targetEdge: 'west', sourceRange: [0, 9] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN20_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_CN1RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN1RN22_MAP', targetEdge: 'south', sourceRange: [4, 9] },
      { targetMap: 'MAINLAND_CN1RN22_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN2RN21_MAP', targetEdge: 'east', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN21_MAP', targetEdge: 'west', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C0RN21_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN20_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C1RN22_MAP: {
    west: [
      { targetMap: 'MAINLAND_C0RN22_MAP', targetEdge: 'east', sourceRange: [2, 5] },
      { targetMap: 'MAINLAND_C0RN22_MAP', targetEdge: 'east', sourceRange: [8, 9] },
      { targetMap: 'MAINLAND_C0RN22_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN22_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN21_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C1RN21_MAP', targetEdge: 'north', sourceRange: [8, 8] },
      { targetMap: 'MAINLAND_C1RN21_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_C0RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0RN22_MAP', targetEdge: 'south', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C0RN22_MAP', targetEdge: 'south', sourceRange: [13, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN1RN21_MAP', targetEdge: 'east', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_CN1RN21_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN21_MAP', targetEdge: 'west', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_C1RN21_MAP', targetEdge: 'west', sourceRange: [5, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN20_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C1RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1RN22_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C1RN22_MAP', targetEdge: 'south', sourceRange: [8, 8] },
      { targetMap: 'MAINLAND_C1RN22_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0RN21_MAP', targetEdge: 'east', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_C0RN21_MAP', targetEdge: 'east', sourceRange: [5, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN21_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C2RN21_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN20_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C2RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2RN22_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1RN21_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C1RN21_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN20_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C4RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4RN22_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3RN21_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C5RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5RN22_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C6RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6RN22_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C6RN22_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN20_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C6RN20_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_C8RN22_MAP: {
    west: [
      { targetMap: 'MAINLAND_C7RN22_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8RN21_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C7RN21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7RN22_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8RN21_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN21_MAP', targetEdge: 'south', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_CN16RN21_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN20_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN19_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_CN14RN21_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN15RN21_MAP', targetEdge: 'east', sourceRange: [2, 12] },
      { targetMap: 'MAINLAND_CN15RN21_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN21_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN15RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN21_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN20_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN20_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN14RN20_MAP', targetEdge: 'west', sourceRange: [4, 8] },
      { targetMap: 'MAINLAND_CN14RN20_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN14RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN20_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN15RN20_MAP', targetEdge: 'east', sourceRange: [4, 8] },
      { targetMap: 'MAINLAND_CN15RN20_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN20_MAP', targetEdge: 'west', sourceRange: [0, 0] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN19_MAP', targetEdge: 'north', sourceRange: [0, 0] },
    ],
  },
  MAINLAND_CN13RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN20_MAP', targetEdge: 'east', sourceRange: [0, 0] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN19_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_CN12RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN12RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN13RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN11RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN12RN19_MAP', targetEdge: 'north', sourceRange: [0, 8] },
      { targetMap: 'MAINLAND_CN12RN19_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_CN11RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN11RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN12RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN10RN20_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN10RN20_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN11RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN10RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN10RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN11RN20_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN11RN20_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN9RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN10RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN9RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN9RN21_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN10RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN9RN19_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_CN9RN19_MAP', targetEdge: 'north', sourceRange: [7, 9] },
    ],
  },
  MAINLAND_CN8RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN8RN21_MAP', targetEdge: 'south', sourceRange: [4, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN7RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN8RN19_MAP', targetEdge: 'north', sourceRange: [2, 6] },
      { targetMap: 'MAINLAND_CN8RN19_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_CN7RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN7RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN8RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN6RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN7RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN6RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN6RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN7RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN5RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN6RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN5RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN5RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN6RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN4RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN5RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN4RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN4RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN5RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN3RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN4RN19_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_CN3RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN3RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN4RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN2RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN3RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN2RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN2RN21_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN3RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN1RN20_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN2RN19_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_CN2RN19_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_CN1RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN1RN21_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN2RN20_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C0RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN1RN19_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_CN1RN19_MAP', targetEdge: 'north', sourceRange: [6, 7] },
      { targetMap: 'MAINLAND_CN1RN19_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C0RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0RN21_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN1RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1RN20_MAP', targetEdge: 'west', sourceRange: [3, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0RN19_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_C1RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1RN21_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0RN20_MAP', targetEdge: 'east', sourceRange: [3, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1RN19_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C2RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2RN21_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3RN20_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3RN21_MAP: {
    east: [
      { targetMap: 'MAINLAND_C4RN21_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN20_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C3RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3RN21_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2RN20_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C5RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5RN19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C6RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6RN21_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C6RN21_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7RN20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6RN19_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C6RN19_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C8RN21_MAP: {
    west: [
      { targetMap: 'MAINLAND_C7RN21_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8RN20_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
    north: [
      { targetMap: 'MAINLAND_C8RN22_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C7RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7RN21_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6RN20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8RN20_MAP', targetEdge: 'west', sourceRange: [0, 8] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7RN19_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_C8RN20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8RN21_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7RN20_MAP', targetEdge: 'east', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_CN16RN19_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN20_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN18_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_CN15RN19_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN14RN19_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN20_MAP', targetEdge: 'south', sourceRange: [0, 0] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN19_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN13RN19_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN20_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN19_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN19_MAP', targetEdge: 'west', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_CN12RN19_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN19_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN18_MAP', targetEdge: 'west', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_CN15RN18_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN17_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_CN15RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN18_MAP', targetEdge: 'east', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_CN16RN18_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN14RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN17_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN13RN18_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN17_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN13RN17_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_CN16RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN18_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN16_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_CN15RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN14RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN13RN17_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN18_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_CN13RN18_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN16_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN17_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN15_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_CN15RN16_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN16_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN15_MAP', targetEdge: 'north', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_CN14RN16_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN16_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN16_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_CN13RN16_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN15_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_CN13RN16_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN16_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_CN14RN16_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN15_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN16_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN14_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_CN15RN15_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN16_MAP', targetEdge: 'south', sourceRange: [0, 2] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN14_MAP', targetEdge: 'north', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_CN14RN15_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN16_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN14_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_CN13RN15_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN15_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN13_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_CN15RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN15_MAP', targetEdge: 'south', sourceRange: [0, 2] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN14RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN15_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN13RN14_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN13_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_CN16RN13_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN14_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN12_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_CN13RN13_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN14_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN13_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN13_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN11_MAP', targetEdge: 'north', sourceRange: [3, 12] },
    ],
  },
  MAINLAND_CN14RN13_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN13RN13_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN12_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_CN14RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN13_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN11_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_CN13RN12_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN11_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN12_MAP', targetEdge: 'south', sourceRange: [3, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN10_MAP', targetEdge: 'north', sourceRange: [2, 9] },
    ],
  },
  MAINLAND_CN14RN11_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN12_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN11_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN11_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN10_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_CN13RN11_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN11_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN11_MAP', targetEdge: 'west', sourceRange: [0, 8] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN10_MAP', targetEdge: 'north', sourceRange: [6, 7] },
    ],
  },
  MAINLAND_CN16RN10_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN11_MAP', targetEdge: 'south', sourceRange: [2, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN10_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN9_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_CN15RN11_MAP: {
    east: [
      { targetMap: 'MAINLAND_CN14RN11_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN10_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_CN15RN10_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN11_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN10_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN14RN10_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN11_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN10_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN16RN9_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN10_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN8_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_CN15RN9_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN9_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN8_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN13RN10_MAP: {
    west: [
      { targetMap: 'MAINLAND_CN14RN10_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN10_MAP', targetEdge: 'west', sourceRange: [0, 4] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN9_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN13RN9_MAP', targetEdge: 'north', sourceRange: [13, 14] },
    ],
    north: [
      { targetMap: 'MAINLAND_CN13RN11_MAP', targetEdge: 'south', sourceRange: [6, 7] },
    ],
  },
  MAINLAND_CN14RN9_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN9_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN9_MAP', targetEdge: 'west', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN13RN9_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN8_MAP', targetEdge: 'north', sourceRange: [1, 3] },
      { targetMap: 'MAINLAND_CN14RN8_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_CN13RN9_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN10_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_CN13RN10_MAP', targetEdge: 'south', sourceRange: [13, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN9_MAP', targetEdge: 'east', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_CN14RN9_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN8_MAP', targetEdge: 'north', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN13RN8_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_CN16RN8_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN9_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN7_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_CN15RN8_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN9_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN8_MAP', targetEdge: 'west', sourceRange: [1, 3] },
      { targetMap: 'MAINLAND_CN14RN8_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN7_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN14RN8_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN9_MAP', targetEdge: 'south', sourceRange: [1, 3] },
      { targetMap: 'MAINLAND_CN14RN9_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN8_MAP', targetEdge: 'east', sourceRange: [1, 3] },
      { targetMap: 'MAINLAND_CN15RN8_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN8_MAP', targetEdge: 'west', sourceRange: [0, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN7_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN13RN8_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN9_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_CN13RN9_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN8_MAP', targetEdge: 'east', sourceRange: [0, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN8_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN7_MAP', targetEdge: 'north', sourceRange: [3, 3] },
      { targetMap: 'MAINLAND_CN13RN7_MAP', targetEdge: 'north', sourceRange: [6, 15] },
    ],
  },
  MAINLAND_CN16RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN8_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN6_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_CN15RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN14RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN8_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN7_MAP', targetEdge: 'west', sourceRange: [2, 2] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN6_MAP', targetEdge: 'north', sourceRange: [0, 5] },
    ],
  },
  MAINLAND_CN13RN7_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN8_MAP', targetEdge: 'south', sourceRange: [3, 3] },
      { targetMap: 'MAINLAND_CN13RN8_MAP', targetEdge: 'south', sourceRange: [6, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN7_MAP', targetEdge: 'east', sourceRange: [2, 2] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN6_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_CN16RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN7_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN16RN5_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_CN15RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN15RN5_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_CN14RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN7_MAP', targetEdge: 'south', sourceRange: [0, 5] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN6_MAP', targetEdge: 'west', sourceRange: [3, 12] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN14RN5_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_CN13RN6_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN7_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN6_MAP', targetEdge: 'east', sourceRange: [3, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_CN13RN5_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_CN16RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN16RN6_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN15RN5_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_CN15RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN15RN6_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN16RN5_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN14RN5_MAP', targetEdge: 'west', sourceRange: [0, 6] },
    ],
  },
  MAINLAND_CN14RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN14RN6_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN15RN5_MAP', targetEdge: 'east', sourceRange: [0, 6] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN13RN5_MAP', targetEdge: 'west', sourceRange: [2, 8] },
    ],
  },
  MAINLAND_CN13RN5_MAP: {
    north: [
      { targetMap: 'MAINLAND_CN13RN6_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_CN14RN5_MAP', targetEdge: 'east', sourceRange: [2, 8] },
    ],
    east: [
      { targetMap: 'MAINLAND_CN12RN5_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C35RN2_MAP: {
    east: [
      { targetMap: 'MAINLAND_C36RN2_MAP', targetEdge: 'west', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35RN1_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_C36RN2_MAP: {
    west: [
      { targetMap: 'MAINLAND_C35RN2_MAP', targetEdge: 'east', sourceRange: [10, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36RN1_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C36RN1_MAP', targetEdge: 'north', sourceRange: [2, 5] },
    ],
  },
  MAINLAND_C36RN1_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36RN2_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C36RN2_MAP', targetEdge: 'south', sourceRange: [2, 5] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35RN1_MAP', targetEdge: 'east', sourceRange: [0, 5] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37RN1_MAP', targetEdge: 'west', sourceRange: [9, 11] },
    ],
  },
  MAINLAND_C37RN2_MAP: {
    east: [
      { targetMap: 'MAINLAND_C38RN2_MAP', targetEdge: 'west', sourceRange: [12, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37RN1_MAP', targetEdge: 'north', sourceRange: [14, 14] },
    ],
  },
  MAINLAND_C38RN2_MAP: {
    west: [
      { targetMap: 'MAINLAND_C37RN2_MAP', targetEdge: 'east', sourceRange: [12, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38RN1_MAP', targetEdge: 'north', sourceRange: [7, 14] },
    ],
  },
  MAINLAND_C38RN1_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38RN2_MAP', targetEdge: 'south', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R0_MAP', targetEdge: 'north', sourceRange: [1, 12] },
    ],
  },
  MAINLAND_C37RN1_MAP: {
    west: [
      { targetMap: 'MAINLAND_C36RN1_MAP', targetEdge: 'east', sourceRange: [9, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R0_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
    north: [
      { targetMap: 'MAINLAND_C37RN2_MAP', targetEdge: 'south', sourceRange: [14, 14] },
    ],
  },
  MAINLAND_C37R0_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37RN1_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R0_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R0_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R1_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R0_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38RN1_MAP', targetEdge: 'south', sourceRange: [1, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R0_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R1_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C36R0_MAP: {
    west: [
      { targetMap: 'MAINLAND_C35R0_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R0_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R1_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C36R1_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R0_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R1_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R1_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R2_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C37R1_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R0_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R1_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R1_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R2_MAP', targetEdge: 'north', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C37R2_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_C38R1_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R0_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R1_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R2_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C36R2_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R1_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R2_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C35R2_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R2_MAP', targetEdge: 'west', sourceRange: [0, 4] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R3_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C37R2_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R1_MAP', targetEdge: 'south', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C37R1_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R2_MAP', targetEdge: 'east', sourceRange: [0, 4] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R2_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C38R2_MAP', targetEdge: 'west', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_C38R2_MAP', targetEdge: 'west', sourceRange: [5, 8] },
      { targetMap: 'MAINLAND_C38R2_MAP', targetEdge: 'west', sourceRange: [10, 11] },
    ],
  },
  MAINLAND_C38R2_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R1_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R2_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C37R2_MAP', targetEdge: 'east', sourceRange: [2, 3] },
      { targetMap: 'MAINLAND_C37R2_MAP', targetEdge: 'east', sourceRange: [5, 8] },
      { targetMap: 'MAINLAND_C37R2_MAP', targetEdge: 'east', sourceRange: [10, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R3_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C36R3_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R2_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R3_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R4_MAP', targetEdge: 'north', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_C38R3_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R2_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R3_MAP', targetEdge: 'east', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C36R4_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R3_MAP', targetEdge: 'south', sourceRange: [0, 2] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R4_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R4_MAP', targetEdge: 'west', sourceRange: [0, 1] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R5_MAP', targetEdge: 'north', sourceRange: [12, 14] },
    ],
  },
  MAINLAND_C37R3_MAP: {
    east: [
      { targetMap: 'MAINLAND_C38R3_MAP', targetEdge: 'west', sourceRange: [0, 9] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R4_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C37R4_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R3_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R4_MAP', targetEdge: 'east', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C36R5_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R4_MAP', targetEdge: 'south', sourceRange: [12, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R5_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R5_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C37R5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C36R5_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R5_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R6_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C36R6_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R5_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R7_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C38R5_MAP: {
    west: [
      { targetMap: 'MAINLAND_C37R5_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R6_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C37R6_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R5_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R6_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R7_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_C38R6_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R5_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R6_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R7_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C36R7_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R6_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R7_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R8_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C37R7_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R6_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R7_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R7_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R8_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R7_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R6_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R7_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R8_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C36R8_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R8_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R8_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C37R8_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C37R8_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R7_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R8_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C36R8_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R8_MAP', targetEdge: 'west', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C38R8_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R9_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R8_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R7_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R8_MAP', targetEdge: 'east', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C37R8_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R9_MAP', targetEdge: 'north', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C36R9_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R9_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C37R9_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R8_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R9_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R9_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C38R9_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R10_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C36R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R9_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R10_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R9_MAP: {
    west: [
      { targetMap: 'MAINLAND_C37R9_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C37R9_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R10_MAP', targetEdge: 'north', sourceRange: [0, 6] },
    ],
    north: [
      { targetMap: 'MAINLAND_C38R8_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C37R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R9_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R10_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R10_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C38R10_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R11_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R10_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R9_MAP', targetEdge: 'south', sourceRange: [0, 6] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R10_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C37R10_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R11_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C36R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C37R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R10_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R11_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R12_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R11_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R10_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R11_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R12_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C36R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R12_MAP', targetEdge: 'east', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R12_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C37R12_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R13_MAP', targetEdge: 'north', sourceRange: [4, 9] },
      { targetMap: 'MAINLAND_C36R13_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_C37R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R11_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R12_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C36R12_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R12_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R13_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R12_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R11_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R12_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R13_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C38R13_MAP', targetEdge: 'north', sourceRange: [6, 9] },
    ],
  },
  MAINLAND_C36R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R12_MAP', targetEdge: 'south', sourceRange: [4, 9] },
      { targetMap: 'MAINLAND_C36R12_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R13_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C37R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R12_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R13_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R14_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R13_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R12_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C38R12_MAP', targetEdge: 'south', sourceRange: [6, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R13_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R14_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C35R13_MAP: {
    east: [
      { targetMap: 'MAINLAND_C36R13_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R14_MAP', targetEdge: 'north', sourceRange: [2, 15] },
    ],
  },
  MAINLAND_C36R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R14_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C37R14_MAP', targetEdge: 'west', sourceRange: [7, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R15_MAP', targetEdge: 'north', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C36R15_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C37R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R13_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R14_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C36R14_MAP', targetEdge: 'east', sourceRange: [7, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R14_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R15_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R14_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R13_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R14_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R15_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C35R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C35R14_MAP', targetEdge: 'south', sourceRange: [9, 12] },
      { targetMap: 'MAINLAND_C35R14_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R16_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C36R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R14_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C36R14_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R16_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C36R16_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C37R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R14_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R15_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R16_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R15_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R14_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R15_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R16_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C36R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R15_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C36R15_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R16_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C37R16_MAP', targetEdge: 'west', sourceRange: [8, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R17_MAP', targetEdge: 'north', sourceRange: [0, 4] },
    ],
  },
  MAINLAND_C37R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R15_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R16_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C36R16_MAP', targetEdge: 'east', sourceRange: [8, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R16_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R17_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C38R16_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R15_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R16_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R17_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C35R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C35R16_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C34R17_MAP', targetEdge: 'east', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C34R17_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C36R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R16_MAP', targetEdge: 'south', sourceRange: [0, 4] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R18_MAP', targetEdge: 'north', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C36R18_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C37R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R16_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R17_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R18_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C38R17_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R16_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R17_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R18_MAP', targetEdge: 'north', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C0R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R17_MAP', targetEdge: 'south', sourceRange: [1, 8] },
      { targetMap: 'MAINLAND_C0R17_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R19_MAP', targetEdge: 'north', sourceRange: [6, 15] },
    ],
  },
  MAINLAND_C1R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R17_MAP', targetEdge: 'south', sourceRange: [0, 1] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R18_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R17_MAP', targetEdge: 'south', sourceRange: [1, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R18_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R17_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5R18_MAP', targetEdge: 'west', sourceRange: [0, 9] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4R19_MAP', targetEdge: 'north', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C5R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R17_MAP', targetEdge: 'south', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C5R17_MAP', targetEdge: 'south', sourceRange: [8, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4R18_MAP', targetEdge: 'east', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6R18_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5R19_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C6R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6R17_MAP', targetEdge: 'south', sourceRange: [2, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5R18_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6R19_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C6R19_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C7R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7R17_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C7R17_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8R18_MAP', targetEdge: 'west', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C8R18_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C7R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C8R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8R17_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C8R17_MAP', targetEdge: 'south', sourceRange: [11, 12] },
      { targetMap: 'MAINLAND_C8R17_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7R18_MAP', targetEdge: 'east', sourceRange: [0, 4] },
      { targetMap: 'MAINLAND_C7R18_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C9R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C11R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R19_MAP', targetEdge: 'north', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C11R19_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_C12R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C12R17_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C11R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C12R19_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C13R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R17_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R18_MAP', targetEdge: 'west', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_C14R18_MAP', targetEdge: 'west', sourceRange: [14, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R19_MAP', targetEdge: 'north', sourceRange: [6, 15] },
    ],
  },
  MAINLAND_C14R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R18_MAP', targetEdge: 'east', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_C13R18_MAP', targetEdge: 'east', sourceRange: [14, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R18_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C15R18_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R19_MAP', targetEdge: 'north', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_C14R19_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C15R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R17_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C15R17_MAP', targetEdge: 'south', sourceRange: [5, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R18_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C14R18_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R18_MAP', targetEdge: 'west', sourceRange: [1, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C16R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R17_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R18_MAP', targetEdge: 'east', sourceRange: [1, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C17R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C17R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C16R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R18_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C17R19_MAP', targetEdge: 'north', sourceRange: [0, 3] },
    ],
  },
  MAINLAND_C18R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C18R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C17R18_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C18R19_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C18R19_MAP', targetEdge: 'north', sourceRange: [6, 15] },
    ],
  },
  MAINLAND_C19R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C19R17_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C19R17_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C18R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R18_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C20R18_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C20R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R18_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C19R18_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C21R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R17_MAP', targetEdge: 'south', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C21R17_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C22R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R18_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C23R18_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C23R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R17_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C23R17_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R18_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C22R18_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C24R18_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R19_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C24R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C23R18_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C25R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C25R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C24R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C25R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C26R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C26R17_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C26R17_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C25R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R18_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C27R18_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C27R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C27R17_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C27R17_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C26R18_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C26R18_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C28R18_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C28R18_MAP', targetEdge: 'west', sourceRange: [13, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R19_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C27R19_MAP', targetEdge: 'north', sourceRange: [13, 15] },
    ],
  },
  MAINLAND_C28R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C27R18_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C27R18_MAP', targetEdge: 'east', sourceRange: [13, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R19_MAP', targetEdge: 'north', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C28R19_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C29R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R17_MAP', targetEdge: 'south', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C29R17_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R18_MAP', targetEdge: 'west', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C30R18_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R19_MAP', targetEdge: 'north', sourceRange: [0, 13] },
      { targetMap: 'MAINLAND_C29R19_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C30R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R17_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C30R17_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R18_MAP', targetEdge: 'east', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C29R18_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R17_MAP', targetEdge: 'south', sourceRange: [2, 12] },
      { targetMap: 'MAINLAND_C31R17_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C30R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R18_MAP', targetEdge: 'west', sourceRange: [0, 9] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R19_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_C32R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C32R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C31R18_MAP', targetEdge: 'east', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R19_MAP', targetEdge: 'north', sourceRange: [7, 12] },
      { targetMap: 'MAINLAND_C32R19_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C33R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C35R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C35R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C34R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C36R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R17_MAP', targetEdge: 'south', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C36R17_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R18_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R19_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C37R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R17_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R18_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R18_MAP', targetEdge: 'west', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C38R18_MAP', targetEdge: 'west', sourceRange: [11, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R19_MAP', targetEdge: 'north', sourceRange: [0, 14] },
    ],
  },
  MAINLAND_C38R18_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R17_MAP', targetEdge: 'south', sourceRange: [0, 13] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R18_MAP', targetEdge: 'east', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C37R18_MAP', targetEdge: 'east', sourceRange: [11, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R19_MAP', targetEdge: 'north', sourceRange: [0, 5] },
    ],
  },
  MAINLAND_C0R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R18_MAP', targetEdge: 'south', sourceRange: [6, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R19_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R20_MAP', targetEdge: 'north', sourceRange: [2, 10] },
    ],
  },
  MAINLAND_C1R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R19_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R18_MAP', targetEdge: 'south', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4R20_MAP', targetEdge: 'north', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C4R20_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5R19_MAP', targetEdge: 'west', sourceRange: [11, 14] },
    ],
  },
  MAINLAND_C5R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R18_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5R20_MAP', targetEdge: 'north', sourceRange: [0, 3] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4R19_MAP', targetEdge: 'east', sourceRange: [11, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6R19_MAP', targetEdge: 'west', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_C6R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6R18_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C6R18_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7R19_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5R19_MAP', targetEdge: 'east', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_C7R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C7R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C6R19_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8R19_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C8R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7R19_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8R20_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C9R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C11R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R18_MAP', targetEdge: 'south', sourceRange: [0, 11] },
      { targetMap: 'MAINLAND_C11R18_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R19_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C12R19_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R20_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C11R20_MAP', targetEdge: 'north', sourceRange: [8, 15] },
    ],
  },
  MAINLAND_C12R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C12R18_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C11R19_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C11R19_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C12R20_MAP', targetEdge: 'north', sourceRange: [0, 8] },
    ],
  },
  MAINLAND_C13R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R18_MAP', targetEdge: 'south', sourceRange: [6, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R19_MAP', targetEdge: 'west', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C14R19_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R20_MAP', targetEdge: 'north', sourceRange: [7, 10] },
      { targetMap: 'MAINLAND_C13R20_MAP', targetEdge: 'north', sourceRange: [14, 15] },
    ],
  },
  MAINLAND_C14R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R18_MAP', targetEdge: 'south', sourceRange: [0, 12] },
      { targetMap: 'MAINLAND_C14R18_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R19_MAP', targetEdge: 'east', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C13R19_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R19_MAP', targetEdge: 'west', sourceRange: [0, 6] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R20_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C15R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R19_MAP', targetEdge: 'east', sourceRange: [0, 6] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R19_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C16R19_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R20_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C16R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R19_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C15R19_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C17R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C17R18_MAP', targetEdge: 'south', sourceRange: [0, 3] },
    ],
    west: [
      { targetMap: 'MAINLAND_C16R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R19_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C17R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C18R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C18R18_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C18R18_MAP', targetEdge: 'south', sourceRange: [6, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C17R19_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C18R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C19R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C19R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C18R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C20R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C21R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R20_MAP', targetEdge: 'north', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C21R20_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C22R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R19_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C23R19_MAP', targetEdge: 'west', sourceRange: [7, 10] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R20_MAP', targetEdge: 'north', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_C23R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R18_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R19_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C22R19_MAP', targetEdge: 'east', sourceRange: [7, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C24R19_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R20_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C24R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C23R19_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C25R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C25R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C24R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C25R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C26R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C26R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C25R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R19_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C27R19_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C27R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C27R18_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C27R18_MAP', targetEdge: 'south', sourceRange: [13, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C26R19_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C26R19_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C28R19_MAP', targetEdge: 'west', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C28R19_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R20_MAP', targetEdge: 'north', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C27R20_MAP', targetEdge: 'north', sourceRange: [10, 15] },
    ],
  },
  MAINLAND_C28R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R18_MAP', targetEdge: 'south', sourceRange: [0, 0] },
      { targetMap: 'MAINLAND_C28R18_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C27R19_MAP', targetEdge: 'east', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C27R19_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R20_MAP', targetEdge: 'north', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C28R20_MAP', targetEdge: 'north', sourceRange: [11, 15] },
    ],
  },
  MAINLAND_C29R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R18_MAP', targetEdge: 'south', sourceRange: [0, 13] },
      { targetMap: 'MAINLAND_C29R18_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R19_MAP', targetEdge: 'west', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C30R19_MAP', targetEdge: 'west', sourceRange: [8, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C30R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R19_MAP', targetEdge: 'east', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C29R19_MAP', targetEdge: 'east', sourceRange: [8, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R19_MAP', targetEdge: 'west', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C31R19_MAP', targetEdge: 'west', sourceRange: [5, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R18_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
    west: [
      { targetMap: 'MAINLAND_C30R19_MAP', targetEdge: 'east', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C30R19_MAP', targetEdge: 'east', sourceRange: [5, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R19_MAP', targetEdge: 'west', sourceRange: [2, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C32R18_MAP', targetEdge: 'south', sourceRange: [7, 12] },
      { targetMap: 'MAINLAND_C32R18_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C31R19_MAP', targetEdge: 'east', sourceRange: [2, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R20_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R19_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R20_MAP', targetEdge: 'north', sourceRange: [0, 2] },
    ],
  },
  MAINLAND_C34R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R19_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R19_MAP', targetEdge: 'west', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C35R19_MAP', targetEdge: 'west', sourceRange: [5, 7] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R20_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C35R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C35R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C34R19_MAP', targetEdge: 'east', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C34R19_MAP', targetEdge: 'east', sourceRange: [5, 7] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C35R20_MAP', targetEdge: 'north', sourceRange: [7, 15] },
    ],
  },
  MAINLAND_C36R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R18_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R19_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R20_MAP', targetEdge: 'north', sourceRange: [0, 7] },
    ],
  },
  MAINLAND_C37R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R18_MAP', targetEdge: 'south', sourceRange: [0, 14] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R19_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R19_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R20_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C38R19_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R18_MAP', targetEdge: 'south', sourceRange: [0, 5] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R19_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C38R20_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C0R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R19_MAP', targetEdge: 'south', sourceRange: [2, 10] },
    ],
    east: [
      { targetMap: 'MAINLAND_C1R20_MAP', targetEdge: 'west', sourceRange: [4, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C0R21_MAP', targetEdge: 'north', sourceRange: [5, 11] },
    ],
  },
  MAINLAND_C1R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C0R20_MAP', targetEdge: 'east', sourceRange: [4, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C1R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C2R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C2R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C3R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C3R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C4R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R19_MAP', targetEdge: 'south', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C4R19_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C5R20_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C4R21_MAP', targetEdge: 'north', sourceRange: [0, 6] },
    ],
  },
  MAINLAND_C5R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R19_MAP', targetEdge: 'south', sourceRange: [0, 3] },
    ],
    west: [
      { targetMap: 'MAINLAND_C4R20_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C5R21_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C8R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8R19_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C8R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C9R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C9R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C10R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C10R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C11R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R19_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C11R19_MAP', targetEdge: 'south', sourceRange: [8, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C11R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C12R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C12R19_MAP', targetEdge: 'south', sourceRange: [0, 8] },
    ],
    west: [
      { targetMap: 'MAINLAND_C11R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C12R21_MAP', targetEdge: 'north', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C13R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R19_MAP', targetEdge: 'south', sourceRange: [7, 10] },
      { targetMap: 'MAINLAND_C13R19_MAP', targetEdge: 'south', sourceRange: [14, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C13R21_MAP', targetEdge: 'north', sourceRange: [3, 15] },
    ],
  },
  MAINLAND_C14R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R19_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R20_MAP', targetEdge: 'west', sourceRange: [9, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C14R21_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C14R21_MAP', targetEdge: 'north', sourceRange: [5, 15] },
    ],
  },
  MAINLAND_C15R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R19_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R20_MAP', targetEdge: 'east', sourceRange: [9, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R20_MAP', targetEdge: 'west', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C16R20_MAP', targetEdge: 'west', sourceRange: [6, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C15R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C16R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R20_MAP', targetEdge: 'east', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C15R20_MAP', targetEdge: 'east', sourceRange: [6, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C16R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C17R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C17R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C16R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R20_MAP', targetEdge: 'west', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C18R20_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C17R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C18R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C18R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C17R20_MAP', targetEdge: 'east', sourceRange: [0, 9] },
      { targetMap: 'MAINLAND_C17R20_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C18R21_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C18R21_MAP', targetEdge: 'north', sourceRange: [9, 15] },
    ],
  },
  MAINLAND_C19R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C19R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C18R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C19R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C20R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C20R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C21R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R19_MAP', targetEdge: 'south', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C21R19_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C21R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C22R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R19_MAP', targetEdge: 'south', sourceRange: [0, 2] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R20_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C22R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C23R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R19_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R20_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C23R21_MAP', targetEdge: 'north', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_C24R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R20_MAP', targetEdge: 'west', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C25R20_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C24R21_MAP', targetEdge: 'north', sourceRange: [1, 10] },
      { targetMap: 'MAINLAND_C24R21_MAP', targetEdge: 'north', sourceRange: [12, 15] },
    ],
  },
  MAINLAND_C25R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C25R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C24R20_MAP', targetEdge: 'east', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C24R20_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R20_MAP', targetEdge: 'west', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C26R20_MAP', targetEdge: 'west', sourceRange: [12, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C25R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C26R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C26R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C25R20_MAP', targetEdge: 'east', sourceRange: [0, 6] },
      { targetMap: 'MAINLAND_C25R20_MAP', targetEdge: 'east', sourceRange: [12, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C26R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C27R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C27R19_MAP', targetEdge: 'south', sourceRange: [0, 1] },
      { targetMap: 'MAINLAND_C27R19_MAP', targetEdge: 'south', sourceRange: [10, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C26R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C28R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C27R21_MAP', targetEdge: 'north', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C27R21_MAP', targetEdge: 'north', sourceRange: [5, 7] },
      { targetMap: 'MAINLAND_C27R21_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C28R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R19_MAP', targetEdge: 'south', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C28R19_MAP', targetEdge: 'south', sourceRange: [11, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C27R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C28R21_MAP', targetEdge: 'north', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C28R21_MAP', targetEdge: 'north', sourceRange: [15, 15] },
    ],
  },
  MAINLAND_C29R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C29R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C30R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C30R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C31R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C30R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C31R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C32R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C32R19_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C31R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R20_MAP', targetEdge: 'west', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C32R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C33R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R19_MAP', targetEdge: 'south', sourceRange: [0, 2] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R20_MAP', targetEdge: 'west', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C33R21_MAP', targetEdge: 'north', sourceRange: [0, 15] },
    ],
  },
  MAINLAND_C34R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R19_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R20_MAP', targetEdge: 'east', sourceRange: [3, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C34R21_MAP', targetEdge: 'north', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C35R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C35R19_MAP', targetEdge: 'south', sourceRange: [7, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C36R20_MAP', targetEdge: 'west', sourceRange: [0, 1] },
    ],
  },
  MAINLAND_C36R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R19_MAP', targetEdge: 'south', sourceRange: [0, 7] },
    ],
    west: [
      { targetMap: 'MAINLAND_C35R20_MAP', targetEdge: 'east', sourceRange: [0, 1] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R20_MAP', targetEdge: 'west', sourceRange: [4, 13] },
    ],
    south: [
      { targetMap: 'MAINLAND_C36R21_MAP', targetEdge: 'north', sourceRange: [10, 14] },
    ],
  },
  MAINLAND_C37R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R19_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R20_MAP', targetEdge: 'east', sourceRange: [4, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C38R20_MAP', targetEdge: 'west', sourceRange: [0, 4] },
    ],
    south: [
      { targetMap: 'MAINLAND_C37R21_MAP', targetEdge: 'north', sourceRange: [1, 15] },
    ],
  },
  MAINLAND_C38R20_MAP: {
    north: [
      { targetMap: 'MAINLAND_C38R19_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C37R20_MAP', targetEdge: 'east', sourceRange: [0, 4] },
    ],
  },
  MAINLAND_C0R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C0R20_MAP', targetEdge: 'south', sourceRange: [5, 11] },
    ],
  },
  MAINLAND_C1R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C1R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C2R21_MAP', targetEdge: 'west', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C2R21_MAP', targetEdge: 'west', sourceRange: [12, 13] },
    ],
  },
  MAINLAND_C2R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C2R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C1R21_MAP', targetEdge: 'east', sourceRange: [0, 10] },
      { targetMap: 'MAINLAND_C1R21_MAP', targetEdge: 'east', sourceRange: [12, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C3R21_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C3R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C3R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C2R21_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C4R21_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C4R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C4R20_MAP', targetEdge: 'south', sourceRange: [0, 6] },
    ],
    west: [
      { targetMap: 'MAINLAND_C3R21_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C6R20_MAP: {
    west: [
      { targetMap: 'MAINLAND_C5R20_MAP', targetEdge: 'east', sourceRange: [0, 14] },
    ],
    south: [
      { targetMap: 'MAINLAND_C6R21_MAP', targetEdge: 'north', sourceRange: [0, 6] },
    ],
  },
  MAINLAND_C5R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C5R20_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C6R21_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C6R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C6R20_MAP', targetEdge: 'south', sourceRange: [0, 6] },
    ],
    west: [
      { targetMap: 'MAINLAND_C5R21_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C7R21_MAP', targetEdge: 'west', sourceRange: [7, 11] },
    ],
  },
  MAINLAND_C8R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C8R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C7R21_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C9R21_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C9R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C9R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C8R21_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C10R21_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C10R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C10R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C9R21_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C11R21_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C11R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C11R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C10R21_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C12R21_MAP', targetEdge: 'west', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C12R21_MAP', targetEdge: 'west', sourceRange: [10, 13] },
    ],
  },
  MAINLAND_C12R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C12R20_MAP', targetEdge: 'south', sourceRange: [0, 12] },
    ],
    west: [
      { targetMap: 'MAINLAND_C11R21_MAP', targetEdge: 'east', sourceRange: [0, 5] },
      { targetMap: 'MAINLAND_C11R21_MAP', targetEdge: 'east', sourceRange: [10, 13] },
    ],
  },
  MAINLAND_C13R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C13R20_MAP', targetEdge: 'south', sourceRange: [3, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C14R21_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C14R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C14R20_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C14R20_MAP', targetEdge: 'south', sourceRange: [5, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C13R21_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C15R21_MAP', targetEdge: 'west', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C15R21_MAP', targetEdge: 'west', sourceRange: [5, 13] },
    ],
  },
  MAINLAND_C15R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C15R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C14R21_MAP', targetEdge: 'east', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C14R21_MAP', targetEdge: 'east', sourceRange: [5, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C16R21_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C16R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C16R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C15R21_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C17R21_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C17R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C17R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C16R21_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C18R21_MAP', targetEdge: 'west', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C18R21_MAP', targetEdge: 'west', sourceRange: [5, 11] },
    ],
  },
  MAINLAND_C18R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C18R20_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C18R20_MAP', targetEdge: 'south', sourceRange: [9, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C17R21_MAP', targetEdge: 'east', sourceRange: [0, 2] },
      { targetMap: 'MAINLAND_C17R21_MAP', targetEdge: 'east', sourceRange: [5, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C19R21_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C19R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C19R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C18R21_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C20R21_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C20R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C20R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C19R21_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C21R21_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C21R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C21R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C20R21_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C22R21_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C22R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C22R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C21R21_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C23R21_MAP', targetEdge: 'west', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_C23R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C23R20_MAP', targetEdge: 'south', sourceRange: [0, 10] },
    ],
    west: [
      { targetMap: 'MAINLAND_C22R21_MAP', targetEdge: 'east', sourceRange: [0, 10] },
    ],
  },
  MAINLAND_C24R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C24R20_MAP', targetEdge: 'south', sourceRange: [1, 10] },
      { targetMap: 'MAINLAND_C24R20_MAP', targetEdge: 'south', sourceRange: [12, 15] },
    ],
    east: [
      { targetMap: 'MAINLAND_C25R21_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C25R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C25R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C24R21_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C26R21_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C26R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C26R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C25R21_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C27R21_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C27R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C27R20_MAP', targetEdge: 'south', sourceRange: [0, 3] },
      { targetMap: 'MAINLAND_C27R20_MAP', targetEdge: 'south', sourceRange: [5, 7] },
      { targetMap: 'MAINLAND_C27R20_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C26R21_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C28R21_MAP', targetEdge: 'west', sourceRange: [0, 9] },
    ],
  },
  MAINLAND_C28R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C28R20_MAP', targetEdge: 'south', sourceRange: [0, 7] },
      { targetMap: 'MAINLAND_C28R20_MAP', targetEdge: 'south', sourceRange: [15, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C27R21_MAP', targetEdge: 'east', sourceRange: [0, 9] },
    ],
    east: [
      { targetMap: 'MAINLAND_C29R21_MAP', targetEdge: 'west', sourceRange: [0, 11] },
    ],
  },
  MAINLAND_C29R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C29R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C28R21_MAP', targetEdge: 'east', sourceRange: [0, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C30R21_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C30R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C30R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C29R21_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C31R21_MAP', targetEdge: 'west', sourceRange: [0, 13] },
    ],
  },
  MAINLAND_C31R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C31R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C30R21_MAP', targetEdge: 'east', sourceRange: [0, 13] },
    ],
    east: [
      { targetMap: 'MAINLAND_C32R21_MAP', targetEdge: 'west', sourceRange: [0, 5] },
    ],
  },
  MAINLAND_C32R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C32R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C31R21_MAP', targetEdge: 'east', sourceRange: [0, 5] },
    ],
    east: [
      { targetMap: 'MAINLAND_C33R21_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C33R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C33R20_MAP', targetEdge: 'south', sourceRange: [0, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C32R21_MAP', targetEdge: 'east', sourceRange: [0, 12] },
    ],
    east: [
      { targetMap: 'MAINLAND_C34R21_MAP', targetEdge: 'west', sourceRange: [0, 4] },
    ],
  },
  MAINLAND_C34R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C34R20_MAP', targetEdge: 'south', sourceRange: [0, 9] },
    ],
    west: [
      { targetMap: 'MAINLAND_C33R21_MAP', targetEdge: 'east', sourceRange: [0, 4] },
    ],
    east: [
      { targetMap: 'MAINLAND_C35R21_MAP', targetEdge: 'west', sourceRange: [5, 11] },
    ],
  },
  MAINLAND_C36R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C36R20_MAP', targetEdge: 'south', sourceRange: [10, 14] },
    ],
    east: [
      { targetMap: 'MAINLAND_C37R21_MAP', targetEdge: 'west', sourceRange: [4, 13] },
    ],
  },
  MAINLAND_C37R21_MAP: {
    north: [
      { targetMap: 'MAINLAND_C37R20_MAP', targetEdge: 'south', sourceRange: [1, 15] },
    ],
    west: [
      { targetMap: 'MAINLAND_C36R21_MAP', targetEdge: 'east', sourceRange: [4, 13] },
    ],
  },
  MAINLAND_C7R21_MAP: {
    west: [
      { targetMap: 'MAINLAND_C6R21_MAP', targetEdge: 'east', sourceRange: [7, 11] },
    ],
    east: [
      { targetMap: 'MAINLAND_C8R21_MAP', targetEdge: 'west', sourceRange: [0, 12] },
    ],
  },
  MAINLAND_C35R21_MAP: {
    west: [
      { targetMap: 'MAINLAND_C34R21_MAP', targetEdge: 'east', sourceRange: [5, 11] },
    ],
  },
};
window.EDGE_TRANSITIONS = EDGE_TRANSITIONS;

// ─── Regional single-tile ("point") world crossings — shared declarative authority ─
// The overworld's discrete point crossings (the "NEEDS_REMAP"/"INTENTIONAL_DISCRETE"
// class): each is a single EXIT tile on the source map's edge that warps to the
// physically adjacent target map. This declarative inventory is the ONE authority
// consumed by BOTH validateGameData() (the legacy/continuous boundary reciprocity
// invariant) AND test/transition-audit.js's seam-readiness classification, so the
// two never drift. It DESCRIBES the runtime dispatch (movement.js + world-transitions.js
// enter*/exit*) — it does not replace it; the four MAP transitions are unchanged.
// Every entry is reciprocal: for each { from, dir, to } there is a { to, INV(dir), from }.
const REGIONAL_POINT_CROSSINGS = [
  { from: 'MAP',   dir: 'east',  to: 'MAP2',   tile: MAP2_EXIT },
  { from: 'MAP2',  dir: 'west',  to: 'MAP',    tile: MAP2_ENTRANCE },
  { from: 'MAP',   dir: 'north', to: 'MAP_N1', tile: NORTH_EXIT },
  { from: 'MAP_N1', dir: 'south', to: 'MAP',    tile: NORTH_ENTRANCE },
];
window.REGIONAL_POINT_CROSSINGS = REGIONAL_POINT_CROSSINGS;

// ─── Sunken Gallery 5×5 grid links ────────────────────────────────────────────
// The gallery grid (maps.js) is wired here rather than as 25 more hand-written
// EDGE_TRANSITIONS literals: every interior room joins its orthogonal neighbours
// with a full-width open edge, so the join ranges are uniform and mechanical.
// The entrance room (SUNKEN_GALLERY_MAP, grid cell R4C0) is the one exception —
// it keeps the two narrower, offset doorways cut into its existing detailed
// layout (north cols 4-6 up to R3C0; east rows 3-5 across to R4C1), so those
// four segments are spelled out explicitly and the loop skips the entrance.
// The blank neighbours open their whole facing side, so the return trips clamp
// back into those narrow ranges via targetRange.
(function wireSunkenGalleryGrid() {
  const ENTRANCE = 'SUNKEN_GALLERY_MAP';
  const cellId = (r, c) => (r === 4 && c === 0) ? ENTRANCE : ('SUNKEN_GALLERY_R' + r + 'C' + c);
  const FULL_NS = [1, 14]; // full open width for a north/south join between two blank rooms
  const FULL_EW = [1, 13]; // full open height for an east/west join
  function add(mapId, dir, seg) {
    if (!EDGE_TRANSITIONS[mapId]) EDGE_TRANSITIONS[mapId] = {};
    if (!EDGE_TRANSITIONS[mapId][dir]) EDGE_TRANSITIONS[mapId][dir] = [];
    EDGE_TRANSITIONS[mapId][dir].push(seg);
  }
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const id = cellId(r, c);
      if (c < 4) { // east neighbour
        const east = cellId(r, c + 1);
        if (id !== ENTRANCE && east !== ENTRANCE) {
          add(id,   'east', { targetMap: east, targetEdge: 'west', sourceRange: FULL_EW });
          add(east, 'west', { targetMap: id,   targetEdge: 'east', sourceRange: FULL_EW });
        }
      }
      if (r < 4) { // south neighbour
        const south = cellId(r + 1, c);
        if (id !== ENTRANCE && south !== ENTRANCE) {
          add(id,    'south', { targetMap: south, targetEdge: 'north', sourceRange: FULL_NS });
          add(south, 'north', { targetMap: id,    targetEdge: 'south', sourceRange: FULL_NS });
        }
      }
    }
  }
  // The entrance's two doorways and their reciprocals.
  add(ENTRANCE, 'north', { targetMap: 'SUNKEN_GALLERY_R3C0', targetEdge: 'south', sourceRange: [4, 6] });
  add('SUNKEN_GALLERY_R3C0', 'south', { targetMap: ENTRANCE, targetEdge: 'north', sourceRange: FULL_NS, targetRange: [4, 6] });
  add(ENTRANCE, 'east', { targetMap: 'SUNKEN_GALLERY_R4C1', targetEdge: 'west', sourceRange: [3, 5] });
  add('SUNKEN_GALLERY_R4C1', 'west', { targetMap: ENTRANCE, targetEdge: 'east', sourceRange: FULL_EW, targetRange: [3, 5] });
})();

// Attempts an edge transition off activeMap in the given direction, from the
// player's current position. Returns true if a transition actually
// executed (activeMap/player position/facing were changed) — false in
// every other case (no configured link for this map+direction, the
// player's position is outside every segment's sourceRange, or a
// segment's condition blocked it). In every false case the caller should
// simply not move the player further in that direction, exactly as if a
// solid border tile had stopped them — this function never moves the
// player out of bounds and never throws.
// Pure: the destination LANDING tile + facing for an edge-transition segment
// given a source along-coordinate (column for N/S edges, row for E/W edges).
// Applies the exact clamp + edge-mapping formula tryEdgeTransition() uses at
// runtime, so save restore, edge validation, and the transition audit can all
// reason about the SAME landing a real crossing would produce — without
// duplicating the arithmetic. Prefer the traditional one-tile inset.
// An indexed, reciprocal seam can instead use its own border square when
// the bank is only one tile wide. Never search sideways or skip an obstacle.
function edgeTransitionLanding(seg, along) {
  const [tgtMin, tgtMax] = seg.targetRange || seg.sourceRange;
  const clamped = Math.min(Math.max(along, tgtMin), tgtMax);
  let col = clamped, row = clamped, facing, direction, dx = 0, dy = 0;
  switch (seg.targetEdge) {
    case 'south': row = ROWS - 2; facing = 'up';    direction = 'north'; dy =  1; break;
    case 'north': row = 1;        facing = 'down';  direction = 'south'; dy = -1; break;
    case 'west':  col = 1;        facing = 'right'; direction = 'east';  dx = -1; break;
    case 'east':  col = COLS - 2; facing = 'left';  direction = 'west';  dx =  1; break;
    default: return null;
  }
  const target = typeof seg.targetMap === 'string' && mapRefForId(seg.targetMap);
  if (target && clamped === along && !isTileWalkable(target[row]?.[col]) &&
      isTileWalkable(target[row+dy]?.[col+dx]) && typeof eligibleContinuousSeam === 'function') {
    // Require the actual registered segment. A synthetic, one-way, remapped
    // or malformed exit must still fail its normal landing validation.
    const back = eligibleContinuousSeam(seg.targetMap, seg.targetEdge, along);
    if (back && back.range[0] === seg.sourceRange[0] && back.range[1] === seg.sourceRange[1] &&
        EDGE_TRANSITIONS[back.to]?.[direction]?.includes(seg) && classifyContinuousSegment(seg).ok) {
      return { col: col + dx, row: row + dy, facing };
    }
  }
  return { col, row, facing };
}
if (typeof window !== 'undefined') window.edgeTransitionLanding = edgeTransitionLanding;

function tryEdgeTransition(direction) {
  const mapId = mapIdForRef(activeMap);
  if (!mapId) return false;
  const segments = EDGE_TRANSITIONS[mapId] && EDGE_TRANSITIONS[mapId][direction];
  if (!segments) return false;

  // North/south edges: position along the edge is the column. East/west
  // edges: the row.
  const along = (direction === 'north' || direction === 'south')
    ? Math.floor(player.x / TILE)
    : Math.floor(player.y / TILE);

  for (const seg of segments) {
    const [srcMin, srcMax] = seg.sourceRange;
    if (along < srcMin || along > srcMax) continue; // this segment doesn't cover this position

    if (seg.condition && !seg.condition()) {
      if (seg.blockedText) showWorldToast(seg.blockedText);
      return false;
    }

    const targetMapId = typeof seg.targetMap === 'string' ? seg.targetMap : mapIdForRef(seg.targetMap);
    if (!targetMapId || !mapRefForId(targetMapId)) return false; // misconfigured segment — fail safe, don't move

    // Location state on the destination edge. An edge seam is a CONTINUATION of the
    // same location, never a mode boundary — the Sunken Gallery is entered/left only
    // by its stair (a point transition), so its room↔room seams stay inside it.
    //
    // The rule is DESTINATION-DECLARED (metadata-driven; no map-ID list, no runtime
    // `if (mapId === …)`): a map that belongs to a location mode declares it via
    // `locationMode` (a LOCATION_STATE_BINDINGS key). Only the Gallery declares one
    // today (`inSunkenGallery`).
    //   • Destination declares NO mode (every outdoor map, and any mode-less discrete
    //     map): land NEUTRAL — identical to the old no-state behaviour, and it clears
    //     any mode the source was in. An unrelated non-outdoor destination therefore
    //     can NEVER inherit the source's mode.
    //   • Destination declares mode M and the source is already IN M (a legitimate
    //     intra-mode seam, e.g. Gallery→Gallery): carry the source's full validated
    //     state across, preserving M.
    //   • Destination declares mode M but the source is NOT in M: apply M as the
    //     DESTINATION's authority (build the minimal state for M) — never the source's
    //     mode. If that minimal state is not itself a valid location state (e.g. a
    //     mode that needs a companion field), FAIL CLOSED and do not move.
    // transitionToLocation() is atomic, so any early return leaves the player's
    // location completely untouched; it also enforces the landing's base-walkability.
    const landing = edgeTransitionLanding(seg, along);
    if (!landing) return false;
    const targetMeta = (typeof mapEntryForId === 'function') ? mapEntryForId(targetMapId) : null;
    const targetMode = targetMeta ? targetMeta.locationMode : undefined;
    let carryState; // undefined => transitionToLocation lands all-neutral
    if (targetMode !== undefined && targetMode !== null) {
      const cur = snapshotLocationState();
      if (cur[targetMode] === true && validateLocationState(cur).ok) {
        carryState = cur;                               // intra-mode seam: preserve the source mode
      } else {
        const declared = { [targetMode]: true };        // destination's declared mode is authoritative
        if (!validateLocationState(declared).ok) return false; // cannot form a valid state -> fail closed
        carryState = declared;
      }
    }
    const arrived = transitionToLocation({
      mapId: targetMapId, x: (landing.col + 0.5) * TILE, y: (landing.row + 0.5) * TILE,
      facing: landing.facing, cooldown: true, state: carryState,
    });
    // Real room-to-room arrival only: geometry inspection, failed crossings,
    // rendering and development placement/warp tools do not discover clues.
    if (arrived) galleryReceiverEncounter.noteArrival(targetMapId);
    return arrived;
  }
  return false; // no segment covered this position
}
window.tryEdgeTransition = tryEdgeTransition;

// ─── Debug-only: map warp tool ────────────────────────────────────────────────
// Backs the debug menu's warp screen (render-ui.js's drawWarpMenu(),
// input.js's warpMenu handling). Never called from normal gameplay code —
// only from debug-gated input, so it doesn't need (and deliberately
// doesn't do) any of the quest/dialogue side effects a real enter*()
// function might trigger.

// Finds the nearest walkable tile to (col, row) on the given map, searching
// outward ring by ring (radius 0, 1, 2, ...) up to the map's full size.
// Returns { col, row } or null if the map has no walkable tile at all
// (pathological, but this must never throw or infinite-loop if it happens).
function debugFindNearestWalkableTile(map, col, row) {
  const rows = map.length, cols = map[0].length;
  const maxRadius = rows + cols; // generous upper bound; terminates well before this in practice
  for (let radius = 0; radius <= maxRadius; radius++) {
    for (let dr = -radius; dr <= radius; dr++) {
      const r = row + dr;
      if (r < 0 || r >= rows) continue;
      const dc = radius - Math.abs(dr);
      const candidates = dc === 0 ? [col] : [col - dc, col + dc];
      for (const c of candidates) {
        if (c < 0 || c >= cols) continue;
        if (WALKABLE[map[r][c]]) return { col: c, row: r };
      }
    }
  }
  return null;
}

// Map-only warp — RESTRICTED to unambiguous OUTDOOR maps, whose neutral location
// state is complete and correct. Every non-outdoor map (town/dungeon/sluice/
// house/special) needs a specific runtime mode that a bare map id can't supply,
// so this NEVER guesses that context: it fails and points the caller at the
// logical destination catalog (debug-warp.js's debugWarpToDestination(), the
// path the warp menu now uses). This removes the old "successful but incomplete"
// non-outdoor warp (which reset state, changed only the map, warned that context
// was missing, and still returned success).
//
// Returns { success, message, col, row } — never throws, never leaves the player
// out of bounds or on an unwalkable tile. On failure nothing is mutated (it only
// commits through transitionToLocation(), which is atomic).
function debugWarpToMap(mapId, col, row) {
  if (typeof waterTravelController !== 'undefined' && waterTravelController.blocksInput()) {
    return { success: false, message: 'Warp failed: water travel is active' };
  }
  const meta      = (typeof mapEntryForId === 'function') ? mapEntryForId(mapId) : null;
  const targetMap = meta ? meta.map : undefined;

  if (!Array.isArray(targetMap)) {
    return { success: false, message: 'Warp failed: unknown map id "' + mapId + '"' };
  }
  if (meta.type !== 'outdoor') {
    return { success: false, message: 'Warp failed: "' + mapId + '" is a "' + meta.type + '"-type map that needs logical context (town building, dungeon floor, etc). Use the warp menu / debugWarpToDestination() instead of a map-only warp.' };
  }

  const rows = targetMap.length, cols = targetMap[0].length;
  let targetCol = Math.min(Math.max(Math.round(col), 0), cols - 1);
  let targetRow = Math.min(Math.max(Math.round(row), 0), rows - 1);
  const clamped = (targetCol !== col || targetRow !== row);

  let landing = { col: targetCol, row: targetRow };
  let nudged = false;
  if (!WALKABLE[targetMap[targetRow][targetCol]]) {
    const found = debugFindNearestWalkableTile(targetMap, targetCol, targetRow);
    if (!found) {
      return { success: false, message: 'Warp failed: "' + mapId + '" has no walkable tile at all' };
    }
    landing = found;
    nudged = true;
  }

  // Outdoor maps take neutral location state (no overrides). The canonical
  // boundary validates + applies atomically; no enter*() is called, so no
  // quest/dialogue/combat side effect can fire from a warp.
  const ok = transitionToLocation({
    mapId, x: (landing.col + 0.5) * TILE, y: (landing.row + 0.5) * TILE, facing: 'down', cooldown: true,
  });
  if (!ok) return { success: false, message: 'Warp failed: transition rejected for "' + mapId + '"' };

  let message = 'Warped to ' + meta.displayName + ' (col ' + landing.col + ', row ' + landing.row + ')';
  if (clamped) message += ' — target coordinate was out of bounds, clamped';
  if (nudged)  message += ' — nearest walkable tile used (original spot was blocked)';
  return { success: true, message, col: landing.col, row: landing.row };
}
window.debugFindNearestWalkableTile = debugFindNearestWalkableTile;
window.debugWarpToMap = debugWarpToMap;

// Returns a per-direction summary of EDGE_TRANSITIONS for the given map id:
// { north: [...], south: [...], east: [...], west: [...] }, each either
// null (no entry configured for that direction) or an array of
// { sourceRange, targetMapId, targetDisplayName, unlocked, blockedText }.
// Used by the debug map inspector (render-ui.js's drawDebugInspector()) to
// answer requirement 5 ("show edge transition data for the current map").
function debugEdgeTransitionSummary(mapId) {
  const dirs = ['north', 'south', 'east', 'west'];
  const out = {};
  const entries = (typeof EDGE_TRANSITIONS !== 'undefined') ? EDGE_TRANSITIONS[mapId] : undefined;
  for (const dir of dirs) {
    const segments = entries ? entries[dir] : undefined;
    if (!segments || segments.length === 0) { out[dir] = null; continue; }
    out[dir] = segments.map(seg => {
      const targetMapId = typeof seg.targetMap === 'string' ? seg.targetMap : mapIdForRef(seg.targetMap);
      const targetMeta = (typeof MAP_METADATA !== 'undefined' && targetMapId) ? MAP_METADATA[targetMapId] : undefined;
      return {
        sourceRange:       seg.sourceRange,
        targetMapId:       targetMapId,
        targetDisplayName: targetMeta ? targetMeta.displayName : (targetMapId || '?'),
        unlocked:          !seg.condition || !!seg.condition(),
        blockedText:       seg.blockedText || null,
      };
    });
  }
  return out;
}
window.debugEdgeTransitionSummary = debugEdgeTransitionSummary;

// Best-effort "what's right here" check for the player's CURRENT position:
// a point-transition tile (matched by name keyword — EXIT/ENTRANCE/DOOR/
// GATE/STAIRS — via tiles.js's debugTileName()), an open or blocked edge
// transition if standing within 1 tile of a configured edge, or 'none
// nearby'. This is a display heuristic only (used by drawDebugInspector()),
// never gameplay logic — the real transitions are still driven entirely by
// movement.js's curTile checks and the edge-transition interception there.
function debugNearbyTransitionInfo() {
  const mapId = mapIdForRef(activeMap);
  const col = Math.floor(player.x / TILE), row = Math.floor(player.y / TILE);
  const tile = activeMap[row] ? activeMap[row][col] : undefined;
  const tileName = (typeof debugTileName === 'function' && tile !== undefined) ? debugTileName(tile) : null;

  const POINT_TRANSITION_KEYWORDS = ['EXIT', 'ENTRANCE', 'DOOR', 'GATE', 'STAIRS'];
  if (tileName && POINT_TRANSITION_KEYWORDS.some(k => tileName.includes(k))) {
    return 'point transition tile (' + tileName + ')';
  }

  const edges = mapId ? debugEdgeTransitionSummary(mapId) : null;
  if (edges) {
    const checks = [
      ['north', row <= 1,          col],
      ['south', row >= ROWS - 2,   col],
      ['west',  col <= 1,          row],
      ['east',  col >= COLS - 2,   row],
    ];
    for (const [dir, nearEdge, along] of checks) {
      if (!nearEdge || !edges[dir]) continue;
      const match = edges[dir].find(seg => along >= seg.sourceRange[0] && along <= seg.sourceRange[1]);
      if (match) return 'edge transition (' + dir + (match.unlocked ? ', open -> ' + match.targetDisplayName : ', BLOCKED') + ')';
    }
  }
  return 'none nearby';
}
window.debugNearbyTransitionInfo = debugNearbyTransitionInfo;

// Mornay ordinary public rooms: all doors and returns use one authored registry.
function enterMornayBuilding(id) {
  const b = mornayBuilding(id);
  const sourceId = mapIdForRef(activeMap);
  const sourceRoom = mornayRoomForMap(sourceId);
  if (!b || !inTown || currentTownId !== 'mornay' || sourceId !== b.sourceMapId ||
      townBuilding !== (sourceRoom ? sourceRoom.id : null)) return false;
  if (isMornayBuildingClosed(b)) {
    openDialogue(b.name, [['Closed for Dayoff. Come back tomorrow.']]);
    return false;
  }
  const entrance = mornayInteriorEntrance(b);
  return transitionToLocation({mapId:b.mapId,x:(entrance.col+.5)*TILE,y:(entrance.arrivalRow+.5)*TILE,facing:entrance.facing,
    state:{inTown:true,currentTownId:'mornay',townBuilding:b.id},cooldown:true});
}
function exitMornayBuilding() {
  const b = mornayBuilding(townBuilding);
  if (!b || !inTown || currentTownId !== 'mornay' || mapIdForRef(activeMap) !== b.mapId) return false;
  const parent = mornayRoomForMap(b.sourceMapId);
  return transitionToLocation({mapId:b.sourceMapId,x:(b.returnCol+.5)*TILE,y:(b.returnRow+.5)*TILE,facing:b.facing,
    state:{inTown:true,currentTownId:'mornay',townBuilding:parent ? parent.id : null},cooldown:true});
}
