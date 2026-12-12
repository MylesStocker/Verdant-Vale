'use strict';

// First clears carry estate-specific XP in addition to the ordinary enemies'
// gold, drops and XP. Each group lives in one furnished room.
const ESTATE_BATTLES = Object.freeze([
  {mapId:'ESTATE_PARLOUR_MAP', col:12, row:9, label:'The window seat', clearXp:700,
    enemies:['enemy_lantern_moth','enemy_lantern_moth','enemy_glasswing_bat'],
    text:'Two lantern moths have eaten through the window cushions. A glasswing bat hangs from the tassel, waiting for breakfast.'},
  {mapId:'ESTATE_DINING_MAP', col:10, row:10, label:'The sideboard', clearXp:850,
    enemies:['enemy_waspthra','enemy_marsh_rat','enemy_marsh_rat'],
    text:'A Waspthra worries the lid of a preserve jar. Two marsh rats wait below it with the confidence of regular guests.'},
  {mapId:'ESTATE_KITCHEN_MAP', col:4, row:6, label:'The pantry bins', clearXp:1000,
    enemies:['enemy_fen_rootworm','enemy_mudwrack_snapper','enemy_fen_rootworm'],
    text:'Two rootworms have worked up through the pantry floor. A Mudwrack Snapper sits in the leaky flour bin. The lid will not quite close.'},
].map(({clearXp,enemies,...site}, id) => Object.freeze({
  ...site, id, enemies:Object.freeze(enemies), rewards:Object.freeze({mode:'ordinary',clearXp}),
})));
const ESTATE_RAFTER_BATS = Object.freeze(['enemy_glasswing_bat','enemy_glasswing_bat']);

const toastEstateCombat = (() => {
  let confirmedMistake = null;
  const here = () => mapIdForRef(activeMap);
  const unresolved = site => !(toast_battle_wins & (1 << site.id));
  function eligible(id) {
    const site = Number.isInteger(id) && ESTATE_BATTLES[id];
    return !!site && here() === site.mapId && toastEstate.canEnter() && unresolved(site) &&
      Math.hypot(player.x - (site.col + .5) * TILE, player.y - (site.row + .5) * TILE) < TALK_RADIUS;
  }
  // A closed, synchronous handoff. Opening a painting's menu, stale callbacks,
  // and direct calls to the scripted registry cannot authorize a gallery fight.
  function hasConfirmedMistake() {
    return !!confirmedMistake && toastEstate.canAttempt(confirmedMistake.portrait, confirmedMistake.object) &&
      !toastEstate.isCorrect(confirmedMistake.portrait, confirmedMistake.object);
  }
  function start(name, id) {
    // Invalid preparation has no encounter consequences. Once the canonical
    // engine has installed ownership it must retain its own fault diagnostics.
    try {
      return scriptedPartyEncounters.start(name, id);
    } catch (error) {
      if (canonicalPartyCombat.isActive()) throw error;
      return false;
    }
  }
  function punish(portrait, object) {
    if (confirmedMistake || canonicalPartyCombat.isActive()) return false;
    confirmedMistake = {portrait,object};
    try {
      return start('estate_gallery');
    } finally {
      confirmedMistake = null;
    }
  }
  function inspect() {
    const site = ESTATE_BATTLES.find(s => eligible(s.id));
    if (!site) return false;
    const originX = player.x, originY = player.y;
    const atOrigin = () => player.x === originX && player.y === originY && eligible(site.id);
    openDialogue('', [[site.text]], [() => {
      if (!atOrigin() || activityOwnership.active().length) return;
      choice.title = site.label;
      choice.options = ['Clear the creatures','Leave them be'];
      choice.cursor = 0;
      let spent = false;
      choice.callbacks = [() => {
        if (!spent && atOrigin() && !activityOwnership.active().length) {
          spent = true;
          start('estate_room', site.id);
        }
      }, () => { spent = true; }];
      choice.open = true;
    }]);
    return true;
  }
  function draw() {
    const site = ESTATE_BATTLES.find(s => s.mapId === here());
    if (!site || !toastEstate.canEnter() || !unresolved(site)) return;
    const x = (site.col + .5) * TILE, y = (site.row + .5) * TILE;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(.38,.38);
    ENEMY_SPRITE_DISPATCH[site.enemies[0]].draw(0,0);
    ctx.restore();
    drawNPCSpaceHint({x,y},x,y);
  }
  return Object.freeze({inspect, draw, eligible, punish, hasConfirmedMistake});
})();
