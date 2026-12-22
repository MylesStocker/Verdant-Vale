'use strict';

// input.js — keyboard input: the pressed-keys table and the keydown/keyup
// listeners that route input to whichever screen is currently active
// (combat, menu, choice box, shop, debug menu, overlay panels, overworld).

// ─── Input ────────────────────────────────────────────────────────────────────
// One physical pressed-key authority, shared by the original edge latch and
// the movement-facing projection. Masking reads also covers keys held BEFORE a
// diagnostic session begins; swallowing new keydowns alone would leak movement.
const pressedKeys = Object.create(null);
const keys = new Proxy(pressedKeys, {
  get(pressed, key) {
    const held = pressed[key];
    if (held && typeof waterTravelController !== 'undefined' && waterTravelController.blocksInput()) return false;
    if (held && riverWrestling.isActive()) return false;
    if (held && typeof fineNeedlework!=='undefined' && fineNeedlework.isActive()) return false;
    if (held && typeof mq5AssignmentCutscene!=='undefined' && (mq5AssignmentCutscene.isActive() || mornayReport.isActive() || greybank.isActive() || lanternHouse.isActive() || meatPaw.isActive() || estateChimneyVision.isActive())) return false;
    if (held && typeof travellersRiseAmbush!=='undefined' && travellersRiseAmbush.isExclusive()) return false;
    if (held && typeof travellersRiseCamp!=='undefined' && travellersRiseCamp.blocksInput()) return false;
    if (held && storyBattle.hasContext()) return false;
    if (held && canonicalPartyCombat.isActive()) return false;
    if (held && combatPlayerState.hasParty()) return false;
    if (held && galleryReceiverEncounter.blocksWorldInput()) return false;
    if (held && combat.mode === 'formation' && formationSessionController.getView()) return false;
    return held;
  },
});

// The legacy router spells these aliases inline. Normalize them once for the
// formation adapter without changing any existing screen's key conventions.
function formationInputCommand(key) {
  const commands = {ArrowLeft:'left', a:'left', ArrowRight:'right', d:'right',
    ArrowUp:'up', w:'up', ArrowDown:'down', s:'down',
    Enter:'confirm', ' ':'confirm', Escape:'cancel', b:'cancel', B:'cancel'};
  return Object.hasOwn(commands, key) ? commands[key] : null;
}

function handleFormationInputCommand(command) {
  assertSinglePlayerExecution();
  const view = formationSessionController.getView();
  if (!view) return false;
  // A single branch may perform at most one controller operation. Invalid or
  // stale state throws from the authority, without retries or gameplay fallback.
  switch (view.phase) {
    case 'awaiting_action':
      if (command === 'left') formationSessionController.moveCommand('previous');
      else if (command === 'right') formationSessionController.moveCommand('next');
      else if (command === 'confirm') formationSessionController.confirmCommand();
      break;
    case 'item':
      if (command === 'up') formationSessionController.moveItem('previous');
      else if (command === 'down') formationSessionController.moveItem('next');
      else if (command === 'confirm') formationSessionController.confirmItem();
      else if (command === 'cancel') formationSessionController.cancelItems();
      break;
    case 'targeting':
      if (command === 'left') formationSessionController.moveTarget('previous');
      else if (command === 'right') formationSessionController.moveTarget('next');
      else if (command === 'confirm') formationSessionController.confirmTarget();
      else if (command === 'cancel') formationSessionController.cancelTargeting();
      break;
    case 'playback':
      if (command === 'confirm') formationSessionController.advancePlayback();
      break;
    case 'playback_complete':
      if (command === 'confirm') formationSessionController.acknowledgePlayback();
      break;
    case 'victory':
    case 'defeat':
    case 'escape':
      break; // terminal acknowledgement/finalization is deliberately absent
    default:
      throw new Error('Invalid formation input phase');
  }
  return true; // even unsupported commands belong to this exclusive input gate
}

// Clear held movement on lab boundaries, but retain action-key latches until
// keyup so an entry/exit press cannot operate the newly visible screen.
function reconcileFormationLabKeys() {
  for (const key of Object.keys(pressedKeys)) {
    if (!['Enter',' ','Escape','b','B','`'].includes(key)) pressedKeys[key] = false;
  }
}

// Physical keys remain owned here. The sport receives only held movement
// commands; action latches survive its boundaries until their actual keyup.
function riverWrestlingControls() {
  const held=(...names)=>names.some(k=>pressedKeys[k]);
  return {direction:Number(held('ArrowRight','d','D'))-Number(held('ArrowLeft','a','A')),
    brace:held('ArrowDown','s','S')};
}
function releaseRiverWrestlingKeys() {
  for(const key of Object.keys(pressedKeys)) {
    if(!['Enter',' ','Escape','z','Z','x','X','c','C'].includes(key))pressedKeys[key]=false;
  }
}

function resetInputForStoryCheckpoint() {
  for (const key of Object.keys(pressedKeys)) pressedKeys[key]=false;
}

function resetInputForWaterTravel() {
  for (const key of Object.keys(pressedKeys)) pressedKeys[key] = false;
}

// Movement held during the crossing must not leak into the arrival frame. Keep
// action-key latches until keyup so native repeat cannot immediately reopen or
// duplicate the just-completed crossing.
function reconcileWaterTravelKeys() {
  const actions = new Set(['Enter', ' ', 'Escape', 'm', 'M', '`']);
  for (const key of Object.keys(pressedKeys)) if (!actions.has(key)) pressedKeys[key] = false;
}

function handlePartyCombatLabInput(command) {
  let view;
  try { view = partyCombatLab.getView(); }
  catch (error) {
    partyCombatLab.emergencyAbort(String(error?.message || error));
    return true;
  }
  if (!view.active) return false;
  switch (view.phase) {
    case 'awaiting_action':
      if (command === 'left') partyCombatLab.moveCommand('previous');
      else if (command === 'right') partyCombatLab.moveCommand('next');
      else if (command === 'confirm') partyCombatLab.confirmCommand();
      else if (command === 'cancel') {
        if (view.allyActions.length) partyCombatLab.backtrack();
        else partyCombatLab.exit();
      }
      break;
    case 'technique':
      if (command === 'up') partyCombatLab.moveTechnique('previous');
      else if (command === 'down') partyCombatLab.moveTechnique('next');
      else if (command === 'confirm') partyCombatLab.confirmTechnique();
      else if (command === 'cancel') partyCombatLab.cancelTechnique();
      break;
    case 'item':
      if (command === 'up') partyCombatLab.moveItem('previous');
      else if (command === 'down') partyCombatLab.moveItem('next');
      else if (command === 'confirm' && canConfirmPartyItem(view)) partyCombatLab.confirmItem();
      else if (command === 'cancel') partyCombatLab.cancelItem();
      break;
    case 'targeting':
      if (command === 'left') partyCombatLab.moveTarget('previous');
      else if (command === 'right') partyCombatLab.moveTarget('next');
      else if (command === 'confirm') partyCombatLab.confirmTarget();
      else if (command === 'cancel') partyCombatLab.cancelTargeting();
      break;
    case 'ready':
      if (command === 'confirm') partyCombatLab.commitRound();
      else if (command === 'cancel') partyCombatLab.backtrack();
      break;
    case 'playback':
      if (command === 'confirm') {
        if (partyBattleQuickbloomAnimation.blocksAdvance(view)||partyBattleSwallowAnimation.blocksAdvance(view)) break;
        partyBattleQuickbloomAnimation.reset();partyBattleSwallowAnimation.reset();partyCombatLab.advancePlayback();
      }
      break;
    case 'playback_complete':
      if (command === 'confirm') partyCombatLab.acknowledgePlayback();
      break;
    case 'victory':
    case 'defeat':
    case 'escape':
      if (command === 'cancel') partyCombatLab.exit();
      break;
    default:
      partyCombatLab.emergencyAbort('Invalid Party Combat Lab input phase');
  }
  return true;
}

// The field and Mercury Lake pause screens own separate, short-lived pickers.
// Remember the last successful manual selection only for this play session.
const manualSlotPicker = (() => {
  let lastSlot = 1;
  function open(mode) {
    const rows = MANUAL_SAVE_KEYS.map((_, i) => readManualSlot(i + 1));
    const first = rows.findIndex(row => row.status === 'ready');
    const slot = mode === 'load' && rows[lastSlot - 1].status !== 'ready' && first >= 0
      ? first + 1 : lastSlot;
    return { mode, rows, slot, confirming: false, no: false, notice: '' };
  }

  function key(p, k) {
    const cancel = ['Escape','b','B','m','M'].includes(k);
    const confirm = k === 'Enter' || k === ' ';
    if (cancel || (confirm && p.confirming && p.no)) {
      if (!p.confirming) return 'cancelled';
      p.confirming = false;
      return;
    }
    if (!confirm) {
      if (p.confirming) {
        if (['ArrowLeft','a','A'].includes(k)) p.no = false;
        if (['ArrowRight','d','D'].includes(k)) p.no = true;
      } else {
        if (['ArrowUp','w','W'].includes(k)) p.slot = Math.max(1, p.slot - 1);
        if (['ArrowDown','s','S'].includes(k)) p.slot = Math.min(p.rows.length, p.slot + 1);
        p.notice = '';
      }
      return;
    }

    // Recheck the selected entry, including an apparently empty destination.
    // Another tab may have saved after the list or confirmation was opened.
    const row = p.rows[p.slot - 1];
    const current = saveStorage.read(manualSaveKey(p.slot));
    if (!current.ok || current.value !== row.raw) {
      p.rows[p.slot - 1] = readManualSlot(p.slot);
      p.confirming = false;
      p.notice = current.ok ? 'Slot changed. Select it again.' : 'Save storage unavailable';
      return;
    }
    if (p.mode === 'load' && row.status !== 'ready') {
      p.notice = loadResultMessage(row.status);
      return;
    }
    if (!p.confirming) {
      p.confirming = true;
      p.no = p.mode === 'save' && (row.status !== 'nosave' || persistentParty.hasSpots(true));
      p.notice = '';
      return;
    }
    let result;
    if (p.mode === 'save') {
      if (!canSaveHere()) return 'blocked';
      result = saveGame(p.slot) ? 'saved' : 'failed';
    } else {
      result = loadGameResult(p.slot);
    }
    if (result === 'saved' || result === 'loaded') lastSlot = p.slot;
    return result;
  }

  function openField(mode) {
    menu.saveMessage = menu.saveBlockedMessage = menu.loadMessage = 0;
    if (mode === 'save' && !canSaveHere()) {
      menu.saveBlockedMessage = 120;
      return;
    }
    menu.slotPicker = open(mode);
    menu.screen = mode + 'Slots';
  }

  function fieldInput(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    e.preventDefault();
    const p = menu.slotPicker;
    const result = key(p, e.key);
    if (!result) {
      if (p.mode === 'load' && p.notice) menu.loadStatus = p.rows[p.slot - 1].status;
      return;
    }
    menu.slotPicker = null;
    menu.screen = 'main';
    if (result === 'cancelled') return;
    if (p.mode === 'load') {
      menu.loadStatus = result;
      menu.loadMessage = menu.open ? 120 : 0;
      if (result === 'loaded') {
        partyFieldMenu.reset();
        // A different inventory may put Load on a different row.
        menu.itemCursor = fieldInventoryGroups().length + 1;
        fieldInventoryGrid.reconcile(menu.itemCursor + 1);
      }
    } else if (result === 'blocked') {
      menu.saveBlockedMessage = 120;
    } else if (result === 'failed') {
      menu.saveStatus = 'failed';
      menu.saveMessage = 120;
    }
  }

  return Object.freeze({ open, key, openField, fieldInput });
})();

window.addEventListener('keydown', e => {
  if (gameRuntimeFailure.isActive()) {
    // Freeze game input without swallowing the browser's reload/devtools keys.
    if (!e.ctrlKey && !e.metaKey && (e.key.startsWith('Arrow') || e.key === ' ')) e.preventDefault();
    return;
  }
  if (sl2.isActive()) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    e.preventDefault();
    if (!pressedKeys[e.key] && !e.repeat) {
      pressedKeys[e.key]=true;
      sl2.key(e.key);
    }
    return;
  }
  const preview = debugShorePreview.isOpen() ? debugShorePreview : debugPromisePreview;
  if (preview.isOpen()) {
    const held=pressedKeys[e.key];pressedKeys[e.key]=true;
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing){
      e.preventDefault();
      if(!held&&!e.repeat)preview.keyDown(e.key);
    }
    return;
  }
  if (riverWrestling.isActive()) {
    const held=pressedKeys[e.key];pressedKeys[e.key]=true;
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing){
      e.preventDefault();
      if(!held&&!e.repeat)riverWrestling.keyDown(e.key);
    }
    return;
  }
  if (typeof waterTravelController !== 'undefined' && waterTravelController.blocksInput()) {
    pressedKeys[e.key] = true;
    e.preventDefault();
    return;
  }
  if(typeof travellersRiseCamp!=='undefined'&&travellersRiseCamp.blocksInput()){
    const held=pressedKeys[e.key];pressedKeys[e.key]=true;
    e.preventDefault();
    if(!held&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&
        (e.key===' '||e.key==='Enter')&&dialogue.open)handleInteract();
    return;
  }
  if(typeof fineNeedlework!=='undefined'&&fineNeedlework.isActive()){
    const held=pressedKeys[e.key];pressedKeys[e.key]=true;e.preventDefault();
    if(!held&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing){
      const command=formationInputCommand(e.key);
      if(dialogue.open&&command==='confirm')handleInteract();
      else if(choice.open){
        if(command==='up')choice.cursor=Math.max(0,choice.cursor-1);
        else if(command==='down')choice.cursor=Math.min(choice.options.length-1,choice.cursor+1);
        else if(command==='confirm'){const cb=choice.callbacks[choice.cursor];choice.open=false;if(cb)cb();}
      }
    }
    return;
  }
  if (typeof mq5AssignmentCutscene!=='undefined' && (mq5AssignmentCutscene.isActive() || mornayReport.isActive() || greybank.isActive() || lanternHouse.isActive() || meatPaw.isActive() || estateChimneyVision.isActive())) {
    const wasHeld=pressedKeys[e.key];pressedKeys[e.key]=true;
    const confirm=e.key===' '||e.key==='Enter';
    if(confirm||e.key.startsWith('Arrow')||['m','M','Escape','`'].includes(e.key))e.preventDefault();
    if(!wasHeld&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing){
      if(confirm&&dialogue.open)handleInteract();
      else if((greybank.isActive()||lanternHouse.isActive())&&choice.open){
        if(e.key==='ArrowUp')choice.cursor=Math.max(0,choice.cursor-1);
        else if(e.key==='ArrowDown')choice.cursor=Math.min(choice.options.length-1,choice.cursor+1);
        else if(confirm){const cb=choice.callbacks[choice.cursor];choice.open=false;if(cb)cb();}
      }
    }
    return;
  }
  if(typeof travellersRiseAmbush!=='undefined'&&travellersRiseAmbush.isExclusive()){
    const wasHeld=pressedKeys[e.key];pressedKeys[e.key]=true;
    const command=formationInputCommand(e.key);
    if(command||e.key==='`'||e.key==='m'||e.key==='M')e.preventDefault();
    if(!wasHeld&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing){
      if(dialogue.open&&command==='confirm')handleInteract();
      else if(choice.open){
        if(command==='up')choice.cursor=Math.max(0,choice.cursor-1);
        else if(command==='down')choice.cursor=Math.min(choice.options.length-1,choice.cursor+1);
        else if(command==='confirm'){const cb=choice.callbacks[choice.cursor];choice.open=false;if(cb)cb();}
      }
    }
    return;
  }
  if (storyCheckpointLab.isOpen()) {
    const wasHeld=pressedKeys[e.key];pressedKeys[e.key]=true;
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing){
      const command=formationInputCommand(e.key);
      if(command||e.key==='`')e.preventDefault();
      if(!wasHeld&&!e.repeat)storyCheckpointLab.handleInput(command,e.key);
    }
    return;
  }
  if (seraLioraBreakfastBattle.isActive()) {
    const held=pressedKeys[e.key];pressedKeys[e.key]=true;
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing){
      const command=formationInputCommand(e.key);if(command)e.preventDefault();
      if(!held&&!e.repeat)seraLioraBreakfastBattle.handleInput(command);
    }
    return;
  }
  if (storyBattle.hasContext()) { e.preventDefault(); return; }
  if (canonicalPartyCombat.isActive()) {
    const wasHeld = pressedKeys[e.key]; pressedKeys[e.key] = true;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
      const command = formationInputCommand(e.key);
      if (command) e.preventDefault();
      if (!wasHeld && !e.repeat) canonicalPartyCombat.handleInput(command);
    }
    return;
  }
  if (partyCombatLab.isMenuOpen()) {
    const wasHeld = pressedKeys[e.key]; pressedKeys[e.key] = true;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
      const command = formationInputCommand(e.key);
      if (command || e.key === '`') e.preventDefault();
      if (!wasHeld && !e.repeat) {
        if (command === 'up') partyCombatLab.moveScenario('previous');
        else if (command === 'down') partyCombatLab.moveScenario('next');
        else if (command === 'confirm') partyCombatLab.startScenario();
        else if (command === 'cancel' || e.key === '`') partyCombatLab.closeMenu();
      }
    }
    return;
  }
  if (partyCombatLab.isActive()) {
    const wasHeld = pressedKeys[e.key]; pressedKeys[e.key] = true;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
      const command = formationInputCommand(e.key);
      if (command) e.preventDefault();
      if (!wasHeld && !e.repeat) handlePartyCombatLabInput(command);
    }
    return;
  }
  if (combatPlayerState.hasParty()) { e.preventDefault(); return; }
  if (e.key.startsWith('Arrow')) e.preventDefault();
  if (galleryReceiverEncounter.blocksWorldInput()) {
    const held = pressedKeys[e.key]; pressedKeys[e.key] = true;
    const command = formationInputCommand(e.key);
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
      if (command) e.preventDefault();
      if (!held && !e.repeat) {
        if (choice.open) {
          if (command === 'up') choice.cursor = Math.max(0,choice.cursor-1);
          else if (command === 'down') choice.cursor = Math.min(choice.options.length-1,choice.cursor+1);
          else if (command === 'cancel') galleryReceiverEncounter.cancelWarning();
          else if (command === 'confirm') {
            const callback = choice.callbacks[choice.cursor]; choice.open=false; callback();
          }
        } else if (command === 'confirm' && dialogue.open) handleInteract();
      }
    }
    return;
  }
  if (formationCombatLab.isMenuOpen()) {
    const wasHeld = pressedKeys[e.key];
    pressedKeys[e.key] = true;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
      const command = formationInputCommand(e.key);
      if (command) e.preventDefault();
      if (!wasHeld && !e.repeat) {
        if (command === 'up') formationCombatLab.move('previous');
        else if (command === 'down') formationCombatLab.move('next');
        else if (command === 'confirm') formationCombatLab.start();
        else if (command === 'cancel') formationCombatLab.closeMenu();
      }
    }
    return;
  }
  // Lab and the owned Receiver battle share this exclusive session adapter.
  if (combat.mode === 'formation' && formationSessionController.getView()) {
    const wasHeld = pressedKeys[e.key];
    pressedKeys[e.key] = true; // latch before dispatch, including failing calls
    // Leave browser shortcuts, focus traversal and IME behavior alone; still
    // consume their game routing so a modified key cannot operate another screen.
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
      const command = formationInputCommand(e.key);
      if (command === 'confirm' || command === 'cancel') e.preventDefault();
      if (!wasHeld && !e.repeat) {
        const dispatch = () => {
          if (e.key !== 'Escape' || !formationCombatLab.exit()) return handleFormationInputCommand(command);
          return true;
        };
        if (formationCombatLab.isActive()) formationCombatLab.runOperation(dispatch);
        else if (galleryReceiverEncounter.ownsCombat()) galleryReceiverEncounter.runOperation(dispatch);
        else dispatch(); // no catch or recovery outside the developer lab
      }
    }
    return;
  }
  // A key held across focus loss must be pressed afresh.
  if (e.repeat && !pressedKeys[e.key]) return;
  if (!pressedKeys[e.key]) {  // fire-once for all action keys
    if (seraLioraCutscene.active) {
      // The opening is fully locked until its final page closes. The brief
      // playable tail accepts local Sera WASD/arrow state and the established
      // Space/Enter interaction action; ordinary player-mode commands remain
      // unavailable throughout the cutaway.
      if (dialogue.open && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        handleInteract();
      } else if (seraLioraCutscene.phase === 'free_walk' || seraLioraCutscene.phase === 'courtyard_free' || seraLioraCutscene.phase === 'breakfast_free') {
        noteSeraLioraMovementKey(e.key);
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (seraLioraCutscene.phase === 'breakfast_free') trySeraLioraBreakfastInteraction();
          else if (!trySeraLioraGuestRoomInteraction()) trySeraLioraGuestRoomDoor();
        }
      }
    } else if (combat.active && combat.flashTimer === 0 && debugMode && e.key === '`') {
      // ── Debug-only: exit the current battle safely ────────────────────────
      // The debug menu itself can't open during combat (combat input always
      // takes priority — see the outer if/else below), so this is a direct,
      // debug-gated key instead of a menu row. endCombat() resets every
      // combat.* flag with no victory/defeat rewards or penalties applied.
      // (Falls through to `keys[e.key] = true` below like every other key —
      // no early return, so key-repeat while held can't double-fire anything.)
      e.preventDefault();
      endCombat();
    } else if (combat.active && combat.flashTimer === 0) {
      // ── Combat input ──────────────────────────────────────────────────────
      if (combat.phase === 'choose') {
        const nOpts = combatOptions().length;
        if (e.key === 'ArrowLeft'  || e.key === 'a') combat.cursor = (combat.cursor + nOpts - 1) % nOpts;
        if (e.key === 'ArrowRight' || e.key === 'd') combat.cursor = (combat.cursor + 1) % nOpts;
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); handleCombatAction(); }
      } else if (combat.phase === 'item') {
        // cursor 0..groups.length-1 = grouped item rows, groups.length = Back
        const last = battleItemGroups().length;
        if (e.key === 'ArrowUp'   || e.key === 'w') combat.itemCursor = Math.max(0, combat.itemCursor - 1);
        if (e.key === 'ArrowDown' || e.key === 's') combat.itemCursor = Math.min(last, combat.itemCursor + 1);
        if (e.key === 'b' || e.key === 'B' || e.key === 'Escape') { e.preventDefault(); combat.phase = 'choose'; }
        if (e.key === ' ' || e.key === 'Enter')     { e.preventDefault(); handleCombatAction(); }
      } else {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); handleCombatAction(); }
      }
    } else if (fishing.active) {
      // ── Fishing minigame input ─────────────────────────────────────────────
      // Arrow keys + Space are the prompt inputs; Space/Enter/Esc dismiss the
      // result. Consumed here so nothing falls through to world movement.
      if (e.key === ' ') e.preventDefault();
      handleFishingKey(e.key);
    } else if (!combat.active) {
      if (menu.open) {
        if (partyFieldMenu.handleInput(e)) {
          // Multi-member navigation shares this listener and physical-key latch.
        } else if (menu.slotPicker) {
          manualSlotPicker.fieldInput(e);
        } else if (menu.screen === 'notebook') {
          // ── Notebook navigation ─────────────────────────────────────────
          // A cursor moves over every row (so quest notes still scroll into
          // view); rows in the SPECIAL ITEMS section are inspectable — ENTER
          // opens the item's read (its description, or the full letter).
          const nbNotes = (typeof getActiveQuestNotes === 'function') ? getActiveQuestNotes() : [];
          const nbSpecialStart = nbNotes.findIndex(n => n.header === 'SPECIAL ITEMS');
          const isInspectable = (i) => nbSpecialStart >= 0 && i > nbSpecialStart && !nbNotes[i].header;
          if (e.key === 'ArrowUp'   || e.key === 'w') menu.notebookCursor = Math.max(0, menu.notebookCursor - 1);
          if (e.key === 'ArrowDown' || e.key === 's') menu.notebookCursor = Math.min(Math.max(0, nbNotes.length - 1), menu.notebookCursor + 1);
          if ((e.key === ' ' || e.key === 'Enter') && isInspectable(menu.notebookCursor)) {
            e.preventDefault();
            const it = nbNotes[menu.notebookCursor];
            menu.open = false; menu.screen = 'main';
            // Some special items DO something on inspect (e.g. the Warp Stone
            // opens the warp menu); the rest just read (their description/letter).
            const action = (typeof getSpecialItemInspectAction === 'function') ? getSpecialItemInspectAction(it.title) : null;
            if (action === 'warp') {
              warpMenu.open         = true;
              warpMenu.mode         = 'list';
              warpMenu.cursor       = 0;
              warpMenu.scrollOffset = 0;
              warpMenu.playerMode   = true;    // curated destinations, direct warp
              warpMenu.destinations = (typeof getPlayerWarpDestinations === 'function')
                ? getPlayerWarpDestinations() : [];
            } else {
              openDialogue(it.title, getSpecialItemInspectPages(it.title));
            }
          }
          if (e.key === 'Escape' || e.key === 'm' || e.key === 'M' || e.key === 'b' || e.key === 'B') {
            e.preventDefault(); menu.screen = 'main';
          }
        } else {
          // ── Main menu navigation ──────────────────────────────────────
          if (fieldInventoryGrid.move(e.key, fieldInventoryGroups().length + 2)) e.preventDefault();
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            const grouped = fieldInventoryGroups();
            if (menu.itemCursor < grouped.length) {
              const { name, item: it } = grouped[menu.itemCursor];
              if(mornayJobs.offerDeposit(name))return;
              if (it.battleOnly) {
                // Combat-only consumable (e.g. Bullet Time): not usable from the
                // field menu. Do nothing — it is neither consumed nor equipped
                // here, so it stays in the bag for the next fight.
              } else if (it.type === 'field') {
                carriedLight.use(name);
              } else if (isStatusCureItem(it)) {
                // Same shared status-cure path as combat: clears an active
                // matching status (if any), else nothing happens. Either way the
                // item is consumed (the field menu shows no message).
                applyStatusCure(it);
                const idx = stats.items.findIndex(i => i.name === name);
                if (idx !== -1) stats.items.splice(idx, 1);
              } else if (it.type === 'potion') {
                stats.hp = Math.min(stats.maxHp, stats.hp + it.heals);
                // Remove one instance from the underlying array
                const idx = stats.items.findIndex(i => i.name === name);
                if (idx !== -1) stats.items.splice(idx, 1);
              } else {
                equipItem(it);
              }
              const newGLen = fieldInventoryGroups().length;
              menu.itemCursor = Math.min(menu.itemCursor, newGLen);
              fieldInventoryGrid.reconcile(newGLen + 2);
            } else if (menu.itemCursor === grouped.length) {
              manualSlotPicker.openField('save');
            } else if (menu.itemCursor === grouped.length + 1) {
              manualSlotPicker.openField('load');
            }
          }
          if (e.key === 'n' || e.key === 'N') { e.preventDefault(); menu.screen = 'notebook'; menu.notebookOffset = 0; menu.notebookCursor = 0; }
          if (e.key === 'm' || e.key === 'M' || e.key === 'Escape') { e.preventDefault(); toggleMenu(); }
        }
      } else if (choice.open) {
        if(quantityPurchase.handleInput(e.key)){e.preventDefault();return;}
        // ── Choice-box navigation ─────────────────────────────────────────
        e.preventDefault();
        if (e.key === 'ArrowUp'   || e.key === 'w') choice.cursor = Math.max(0, choice.cursor - 1);
        if (e.key === 'ArrowDown' || e.key === 's') choice.cursor = Math.min(choice.options.length - 1, choice.cursor + 1);
        if (e.key === ' ' || e.key === 'Enter') {
          const cb = choice.callbacks[choice.cursor];
          if (!scriptedCombatEntry.checkCallback(cb)) return;
          choice.open = false;
          if (cb) cb();
        }
        if (e.key === 'Escape') { toastEstate.cancelChoice(); quantityPurchase.cancel(); choice.open = false; }
      } else if (shop.open) {
        // ── Shop navigation ───────────────────────────────────────────────
        e.preventDefault();
        if (shop.screen === 'main') {
          if (e.key === 'ArrowUp'   || e.key === 'w') shop.cursor = Math.max(0, shop.cursor - 1);
          if (e.key === 'ArrowDown' || e.key === 's') shop.cursor = Math.min(2, shop.cursor + 1);
          if (e.key === ' ' || e.key === 'Enter') {
            if (shop.cursor === 0)      { shop.screen = 'buy';  shop.cursor = 0; }
            else if (shop.cursor === 1) { shop.screen = 'sell'; shop.cursor = 0; }
            else                        { shop.open = false; }
          }
          if (e.key === 'Escape' || e.key === 'b' || e.key === 'B') shop.open = false;
        } else if (shop.screen === 'buy') {
          const listLen = shop.stock.length + 1; // +1 for Back
          if (e.key === 'ArrowUp'   || e.key === 'w') shop.cursor = Math.max(0, shop.cursor - 1);
          if (e.key === 'ArrowDown' || e.key === 's') shop.cursor = Math.min(listLen - 1, shop.cursor + 1);
          if (e.key === ' ' || e.key === 'Enter') {
            if (shop.cursor === shop.stock.length) {
              shop.screen = 'main'; shop.cursor = 0;
            } else {
              const it = shop.stock[shop.cursor];
              if (stats.gold >= it.price) {
                stats.gold -= it.price;
                grantItem(it.name);
              }
            }
          }
          if (e.key === 'Escape' || e.key === 'b' || e.key === 'B') { shop.screen = 'main'; shop.cursor = 0; }
        } else if (shop.screen === 'sell') {
          // Grouped view: multiples of the same item share one row (groupItems()),
          // like the pause menu. The cursor indexes groups; selling removes the
          // group's representative instance.
          const sellable = groupItems();
          const listLen = sellable.length + 1; // +1 for Back
          if (e.key === 'ArrowUp'   || e.key === 'w') shop.cursor = Math.max(0, shop.cursor - 1);
          if (e.key === 'ArrowDown' || e.key === 's') shop.cursor = Math.min(listLen - 1, shop.cursor + 1);
          if (e.key === ' ' || e.key === 'Enter') {
            if (shop.cursor === sellable.length) {
              shop.screen = 'main'; shop.cursor = 0;
            } else {
              const it = sellable[shop.cursor] && sellable[shop.cursor].item;
              if (it) {
                stats.gold += Math.floor((it.price || 0) / 2);
                // If selling an equipped item, clear its slot
                if (stats.weapon    === it) stats.weapon    = null;
                if (stats.armor     === it) stats.armor     = null;
                if (stats.shield    === it) stats.shield    = null;
                if (stats.accessory === it) stats.accessory = null;
                stats.items.splice(stats.items.indexOf(it), 1);
                shop.cursor = Math.min(shop.cursor, groupItems().length);
              }
            }
          }
          if (e.key === 'Escape' || e.key === 'b' || e.key === 'B') { shop.screen = 'main'; shop.cursor = 0; }
        }
      } else if (debugMenu.open) {
        // ── Debug menu navigation ─────────────────────────────────────────
        // Row order must match drawDebugMenu() (render-ui.js) and
        // DEBUG_MENU_ROW_COUNT (state.js): 0 No Enemies, 1 Poison,
        // 2 Muddied, 3 Slither, 4 Heal Full, 5 Day +1, 6 Warp to...,
        // 7 Validate Data, 8 Home on Defeat, 9 Legacy Regional Fallback,
        // 10 Play Sera/Liora Cutaway
        // 11 DEV: Formation Combat Lab, 12 DEV: Party Combat Lab,
        // 13 DEV: Story Checkpoint Lab, 14 Pinky Promise Animation, 15 Blood Moon Shore
        e.preventDefault();
        if (e.key === 'ArrowUp'   || e.key === 'w') debugMenu.cursor = Math.max(0, debugMenu.cursor - 1);
        if (e.key === 'ArrowDown' || e.key === 's') debugMenu.cursor = Math.min(DEBUG_MENU_ROW_COUNT - 1, debugMenu.cursor + 1);
        if (e.key === ' ' || e.key === 'Enter') {
          if (debugMenu.cursor === 0) {
            debugMode = !debugMode;
          } else if (debugMenu.cursor === 1) {
            if (hasStatusEffect('poison'))  removeStatusEffect('poison');
            else triggerPoison();
          } else if (debugMenu.cursor === 2) {
            if (hasStatusEffect('muddied')) removeStatusEffect('muddied');
            else triggerMuddied();
          } else if (debugMenu.cursor === 3) {
            if (hasStatusEffect('slither')) removeStatusEffect('slither');
            else triggerSlither();
          } else if (debugMenu.cursor === 4) {
            // Heal Full — stats only; does not touch quests/inventory/gold.
            stats.hp = stats.maxHp;
          } else if (debugMenu.cursor === 5) {
            // Advance Day +1 uses the same elapsed-day consequences as resting.
            advanceWorldDay();
          } else if (debugMenu.cursor === 6) {
            // Warp to... — hand off to the warp menu, populated from the logical
            // destination catalog (debug-warp.js): outdoor-first, deterministic
            // order. Each entry is a coherent logical destination, not a bare
            // map id.
            debugMenu.open       = false;
            warpMenu.open         = true;
            warpMenu.mode         = 'list';
            warpMenu.cursor       = 0;
            warpMenu.scrollOffset = 0;
            warpMenu.playerMode   = false;   // full debug catalog + coord picker
            warpMenu.destinations = getDebugWarpDestinations();
          } else if (debugMenu.cursor === 7) {
            // Validate Data — runs the content linter (validation.js) and
            // surfaces just the summary here; the full grouped report
            // (every error/warning message) always goes to the console,
            // matching how validateGameData() has always been used from
            // the browser console. Menu stays open, same as Heal Full/Day+1.
            const result = validateGameData();
            showWorldToast(
              (result.errors ? '✗' : '✓') + ' ' + result.errors + ' error' + (result.errors === 1 ? '' : 's') +
              ', ' + (result.warnings ? '⚠' : '✓') + ' ' + result.warnings + ' warning' + (result.warnings === 1 ? '' : 's') +
              ' — see console'
            );
          } else if (debugMenu.cursor === 8) {
            // Home on Defeat — losing a fight relocates the player to their
            // bed in the Calwick player house (default ON); off = the old
            // behavior of waking on the spot where they fell.
            defeatWakeAtHome = !defeatWakeAtHome;
          } else if (debugMenu.cursor === 9) {
            // Legacy Regional Fallback — DEBUG emergency/comparison switch. Continuous
            // regional presentation is the production default (render.js); ON forces
            // coherent legacy single-screen regional behaviour for the whole shared
            // choke point. Session-only, never saved; no effect on movement/collision/
            // transitions/content/canonical position/encounter ownership.
            forceLegacyRegionalView = !forceLegacyRegionalView;
          } else if (debugMenu.cursor === 10) {
            // Direct cutscene preview. This deliberately bypasses the warp
            // destination catalog, so neither the debug warp list nor the
            // player-facing Warp Stone exposes the guest room.
            debugPlaySeraLioraCutaway();
          } else if (debugMenu.cursor === 11) {
            formationCombatLab.open();
          } else if (debugMenu.cursor === 12) {
            partyCombatLab.openMenu();
          } else if (debugMenu.cursor === 13) {
            storyCheckpointLab.open();
          } else if (debugMenu.cursor === 14) {
            debugPromisePreview.open();
          } else if (debugMenu.cursor === 15 && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
            debugShorePreview.open();
          }
        }
        if (e.key === 'Escape' || e.key === '`') { debugMenu.open = false; }
      } else if (warpMenu.open) {
        // ── Debug warp menu navigation ──────────────────────────────────────
        e.preventDefault();
        if (warpMenu.mode === 'list') {
          const last = warpMenu.destinations.length - 1;
          if (e.key === 'ArrowUp'   || e.key === 'w') warpMenu.cursor = Math.max(0, warpMenu.cursor - 1);
          if (e.key === 'ArrowDown' || e.key === 's') warpMenu.cursor = Math.min(last, warpMenu.cursor + 1);
          if (warpMenu.cursor < warpMenu.scrollOffset) warpMenu.scrollOffset = warpMenu.cursor;
          if (warpMenu.cursor >= warpMenu.scrollOffset + WARP_MENU_VISIBLE_ROWS) warpMenu.scrollOffset = warpMenu.cursor - WARP_MENU_VISIBLE_ROWS + 1;
          if (e.key === ' ' || e.key === 'Enter') {
            const dest = warpMenu.destinations[warpMenu.cursor];
            if (dest && !dest.disabled) {
              // Default coordinate: the destination's own known-walkable landing,
              // nudged to the nearest walkable tile on ITS map if needed.
              const targetMap = (typeof mapRefForId === 'function') ? mapRefForId(dest.mapId) : null;
              const centre = targetMap ? debugFindNearestWalkableTile(targetMap, dest.defaultCol, dest.defaultRow) : null;
              const dCol = centre ? centre.col : dest.defaultCol;
              const dRow = centre ? centre.row : dest.defaultRow;
              if (warpMenu.playerMode) {
                // Player Warp Stone: no tile-picker — warp straight to the landing.
                const result = galleryReceiverEncounter.blocksPlayerRetreat()
                  ? {success:false,message:'Finish investigating the Gallery before leaving.'}
                  : getPlayerWarpDestinations().some(d=>d.id===dest.id) ? debugWarpToDestination(dest.id) : {success:false,message:'The stone does not know that town.'};
                showWorldToast(result.success ? ('Warped to ' + dest.label + '.') : result.message);
                if (result.success) warpMenu.open = false;
              } else {
                warpMenu.targetDestId = dest.id;
                warpMenu.targetCol    = dCol;
                warpMenu.targetRow    = dRow;
                warpMenu.mode         = 'coord';
              }
            } else if (dest && dest.disabled) {
              showWorldToast('Disabled: ' + (dest.disabledReason || 'unsupported location'));
            }
          }
          if (e.key === 'Escape' || e.key === '`') { warpMenu.open = false; }
        } else {
          // 'coord' mode — clamp arrow movement using the DESTINATION's own map
          // dimensions, not global ROWS/COLS (interiors/dungeons can differ, and
          // conceptually a destination's map is its own coordinate space).
          const dest = (typeof debugDestinationById === 'function') ? debugDestinationById(warpMenu.targetDestId) : null;
          const targetMap = (dest && typeof mapRefForId === 'function') ? mapRefForId(dest.mapId) : null;
          const dRows = (targetMap && targetMap.length) ? targetMap.length : ROWS;
          const dCols = (targetMap && targetMap[0]) ? targetMap[0].length : COLS;
          if (e.key === 'ArrowUp'    || e.key === 'w') warpMenu.targetRow = Math.max(0, warpMenu.targetRow - 1);
          if (e.key === 'ArrowDown'  || e.key === 's') warpMenu.targetRow = Math.min(dRows - 1, warpMenu.targetRow + 1);
          if (e.key === 'ArrowLeft'  || e.key === 'a') warpMenu.targetCol = Math.max(0, warpMenu.targetCol - 1);
          if (e.key === 'ArrowRight' || e.key === 'd') warpMenu.targetCol = Math.min(dCols - 1, warpMenu.targetCol + 1);
          if (e.key === ' ' || e.key === 'Enter') {
            const result = debugWarpToDestination(warpMenu.targetDestId, warpMenu.targetCol, warpMenu.targetRow);
            showWorldToast(result.message);
            if (result.success) warpMenu.open = false; // close ONLY on success
          }
          if (e.key === 'Escape') { warpMenu.mode = 'list'; }
          if (e.key === '`') { warpMenu.open = false; }
        }
      } else if (accordPanel.open) {
        // ── Accord reading panel ──────────────────────────────────────────
        e.preventDefault();
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' ||
            e.key === ' ' || e.key === 'Enter') {
          if (accordPanel.page < accordPanel.pages.length - 1) {
            accordPanel.page++;
          } else {
            accordPanel.open = false;
          }
        }
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          if (accordPanel.page > 0) accordPanel.page--;
        }
        if (e.key === 'Escape') {
          accordPanel.open = false;
        }
      } else if (continentMap.open) {
        // ── Continent map panel ───────────────────────────────────────────
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          continentMap.open = false;
        }
      } else {
        // ── Overworld input ───────────────────────────────────────────────
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); handleInteract(); }
        if (e.key === 'm' || e.key === 'M' || e.key === 'Escape') { e.preventDefault(); toggleMenu(); }
        if (e.key === '`') { e.preventDefault(); toggleDebugMenu(); }
        // Debug map inspector — a read-only HUD overlay, not a modal, so it
        // doesn't need any of the guard conditions toggleMenu()/
        // toggleDebugMenu() have (see toggleDebugInspector(), state.js).
        if (e.key === 'i' || e.key === 'I') { e.preventDefault(); toggleDebugInspector(); }
      }
    }
  }
  keys[e.key] = true;
});
window.addEventListener('keyup', e => {
  keys[e.key] = false;
  if (sl2.isActive()) sl2.release(e.key);
});
window.addEventListener('blur', () => {
  // Browsers may send keyup to another window. Release the shared
  // action latch and movement projection even outside the holiday.
  for (const key of Object.keys(pressedKeys)) pressedKeys[key]=false;
  if (sl2.isActive()) sl2.pause();
});
