'use strict';

// The ordinary chimney has one waking interruption. The dream gateway owns
// placement and facing. Identity of the session binds its completion callback.
const estateChimneyVision = (() => {
  const chimney = 'ESTATE_CHIMNEY_MAP';
  let scene = null;

  function tryStep(from) {
    if (!from || from.mapId !== chimney || mapIdForRef(activeMap) !== chimney ||
        toast_vision_seen || !toastEstate.canEnter()) return false;
    const col = Math.floor(player.x / TILE);
    if ((col !== 7 && col !== 8) || Math.floor(from.y / TILE) !== 8 ||
        Math.floor(player.y / TILE) !== 7 || activityOwnership.active().length) return false;

    const token = {x:player.x, y:player.y, facing:player.facing};
    scene = token;
    enterDream();
    player.moving = false;
    openDialogue('', [
      ['White, all the way out. A green line sweeps across a pane of glass.'],
      ['Something clicks each time the line passes through you.'],
      ['You step aside. The click comes from the place where you stood.'],
    ], [() => {
      if (scene !== token || mapIdForRef(activeMap) !== 'DREAM_MAP') return;
      exitDream();
      scene = null;
      if (mapIdForRef(activeMap) !== chimney || player.x !== token.x ||
          player.y !== token.y || player.facing !== token.facing) return;
      toast_vision_seen = true;
      if (persistentParty.isAvailable('esla') && persistentParty.getMember('esla')?.hp > 0) {
        openDialogue('', [], []);
        setSpeakerDialoguePages([{speakerId:'esla', lines:['Lély? Keep your foot there. You missed the rung.']}]);
      }
    }]);
    return true;
  }

  function reset() {
    if (scene && mapIdForRef(activeMap) === 'DREAM_MAP') exitDream();
    scene = null;
  }
  return Object.freeze({tryStep, reset, isActive:() => scene !== null});
})();
