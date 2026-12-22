/* Run via VV_BROWSER_PAGE=toast-estate-browser.html node test/run-browser-smoke.js.
 * A fresh Chrome profile loads the real index.html. Input events pass through
 * the normal keyboard listener; deterministic update ticks advance held keys. */
(() => {
  'use strict';
  const result = {checks: [], captures: [], errors: [], battles: []};
  const here = () => mapIdForRef(activeMap);
  const check = (value, label) => {
    if (!value) throw new Error(label + ' (' + here() + ' at ' + player.x + ',' + player.y + ')');
    result.checks.push(label);
  };
  const event = (key, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {key, bubbles: true, cancelable: true}));
  const press = key => { event(key, true); event(key, false); };
  const tickFrames = count => { for (let i = 0; i < count; i++) update(1 / 60, 1 / 60); };
  const hold = (key, count) => {
    event(key, true);
    try { tickFrames(count); } finally { event(key, false); }
  };
  let scale;
  const capture = name => {
    render();
    const output = document.createElement('canvas');
    output.width = canvas.width * scale;
    output.height = canvas.height * scale;
    const context = output.getContext('2d');
    context.imageSmoothingEnabled = false;
    context.drawImage(canvas, 0, 0, output.width, output.height);
    result.captures.push({name: name + '-' + scale + 'x', png: output.toDataURL()});
  };
  const close = () => {
    const pages = [];
    for (let i = 0; dialogue.open; i++) {
      if (i > 100) throw Error('Dialogue did not finish');
      pages.push(dialogue.pages[dialogue.page].join(' '));
      if (dialoguePagePresentation().speakerId === 'esla') check(dialoguePagePresentation().styleId === 'esla_light_green', 'Esla uses green speaker presentation');
      press('Enter');
    }
    return pages.join(' ');
  };
  const choose = pattern => {
    check(choice.open, 'Choice opened for ' + pattern);
    const next = choice.options.findIndex(option => pattern.test(option));
    check(next !== -1, 'Choice available ' + pattern + ' in ' + choice.options.join(' / '));
    for (let i = 0; choice.cursor !== next; i++) {
      if (i > choice.options.length) throw Error('Choice cursor did not move');
      press(choice.cursor < next ? 'ArrowDown' : 'ArrowUp');
    }
    press('Enter');
  };
  const checkpoint = () => {
    close();
    if (!localStorage.length) fieldSave();
    const stored = JSON.stringify(Object.entries(localStorage));
    check(localStorage.length > 0, 'Isolated profile has an existing game save');
    press('`');
    check(debugMenu.open, 'Backtick opens developer menu');
    while (debugMenu.cursor < 13) press('ArrowDown');
    press('Enter');
    check(storyCheckpointLab.isOpen(), 'Story Checkpoint Lab via regular menu');
    const list = storyCheckpointLab.list();
    const index = list.findIndex(item => item.id === 'terms_of_the_will_ready');
    check(index >= 0, 'Terms of the Will checkpoint listed');
    while (storyCheckpointLab.getView().cursor !== index) press('ArrowDown');
    press('Enter');
    press('Enter');
    check(!storyCheckpointLab.isOpen() && here() === MORNAY_JOB_BOARD.mapId, 'Confirmed checkpoint loads Mornay noticeboard');
    check(JSON.stringify(Object.entries(localStorage)) === stored, 'Checkpoint preserves stored saves');
    tickFrames(220);
  };
  const stepKeys = [[8, 0, 'ArrowRight'], [-8, 0, 'ArrowLeft'], [0, 8, 'ArrowDown'], [0, -8, 'ArrowUp']];
  const safeLine = (x, y, dx, dy) => {
    const length = Math.abs(dx) + Math.abs(dy);
    for (let i = 0; i <= length; i += SPEED) {
      const px = x + Math.sign(dx) * i, py = y + Math.sign(dy) * i;
      if (px < COLLISION_RADIUS || py < COLLISION_RADIUS || px > canvas.width - COLLISION_RADIUS || py > canvas.height - COLLISION_RADIUS ||
          TILE_PROPERTIES[tileAt(px, py)]?.isTransition || !canWalk(px, py)) return false;
    }
    return true;
  };
  // Plan using collision reads, then issue only player movement. No direct
  // writes to coordinates, facing, quest receipts, object positions or battle.
  const walk = (goalX, goalY) => {
    const start = [player.x, player.y], queue = [start], previous = new Map([[start.join(), null]]);
    let path;
    while (queue.length) {
      const distance = point => Math.abs(point[0] - goalX) + Math.abs(point[1] - goalY);
      let best = 0;
      for (let j = 1; j < queue.length; j++) if (distance(queue[j]) <= distance(queue[best])) best = j;
      const [x, y] = queue.splice(best, 1)[0];
      if (Math.abs(goalX - x) < 8 && Math.abs(goalY - y) < 8 && safeLine(x, y, goalX - x, 0) && safeLine(goalX, y, 0, goalY - y)) {
        path = [[goalX, goalY], [goalX, y]];
        let point = [x, y];
        while (point) { path.push(point); point = previous.get(point.join()); }
        path.reverse();
        break;
      }
      for (const [dx, dy] of stepKeys) {
        const point = [x + dx, y + dy];
        if (!previous.has(point.join()) && safeLine(x, y, dx, dy)) {
          previous.set(point.join(), [x, y]); queue.push(point);
        }
      }
    }
    if (!path) throw Error('No walking route on ' + here() + ' from ' + start + ' to ' + [goalX, goalY]);
    for (const [x, y] of path.slice(1)) {
      const dx = x - player.x, dy = y - player.y;
      if (!dx && !dy) continue;
      hold(dx ? dx > 0 ? 'ArrowRight' : 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp', (Math.abs(dx) + Math.abs(dy)) / SPEED);
      if (player.x !== x || player.y !== y) throw Error('Walk interrupted at ' + [player.x, player.y] + ' targeting ' + [x, y] + ' on ' + here());
    }
  };
  const center = n => (n + 0.5) * TILE;
  const walkTile = (col, row) => walk(center(col), center(row));
  function fieldSave(loadAgain = false) {
    function selectStorageRow(offset) {
      press('m');
      parent.moveFieldCursor(menu, fieldInventoryGroups().length + offset, press);
      press('Enter');
      check(menu.screen === (offset ? 'loadSlots' : 'saveSlots'), 'Actual field storage picker');
      press('Enter');
      check(menu.slotPicker.confirming && menu.slotPicker.slot === 1, 'Confirm the selected slot');
      if (menu.slotPicker.no) press('ArrowLeft');
      press('Enter');
      if (menu.open) press('m');
    }
    const state = () => JSON.stringify([here(), player.x, player.y, toast_stage, toast_clue_seen, toast_battle_wins, estate_furniture, toast_vision_seen, stats.gold]);
    const expected=state();
    selectStorageRow(0);
    check(localStorage.length > 0 && menu.saveStatus === 'saved', 'Saved via real field menu');
    if (loadAgain) {
      selectStorageRow(1); close();
      check(menu.loadStatus === 'loaded', 'Loaded via real field menu');
      check(state() === expected, 'Reloaded exact location, progression, vision, furniture and rewards');
    }
  }
  const directionKeys = {up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight'};
  const vectors = {up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};
  const inverse = {up:'down', down:'up', left:'right', right:'left'};
  function cross(col, row, direction, target) {
    const [dx, dy] = vectors[direction];
    walkTile(col - dx, row - dy);
    tickFrames(36);
    for (let frame = 0; here() !== target && frame < 35; frame++) hold(directionKeys[direction], 1);
    check(here() === target && canWalk(player.x, player.y), 'Walked through door to ' + target);
  }
  function door(target) {
    const forward = ESTATE_DOORS.find(d => d.source === here() && d.target === target);
    const reverse = ESTATE_DOORS.find(d => d.source === target && d.target === here());
    check(forward && reverse, 'Reciprocal estate connection ' + target);
    cross(forward.col, forward.row, inverse[reverse.facing], target);
    check(player.x === forward.x && player.y === forward.y, 'Exact safe landing in ' + target);
    const entersGallery = forward.source === 'ESTATE_DRIVE_MAP' && target === 'ESTATE_GALLERY_MAP';
    const exitsGallery = forward.source === 'ESTATE_GALLERY_MAP' && target === 'ESTATE_DRIVE_MAP';
    if (entersGallery || exitsGallery) {
      const southDoor = entersGallery ? reverse : forward;
      check(southDoor.col === 7 && southDoor.row === ROWS - 1, 'Gallery south door sits in the bottom wall');
      const y = center(entersGallery ? 13 : 6), facing = entersGallery ? 'up' : 'down';
      const landed = () => here() === target && player.x === center(7) && player.y === y && player.facing === facing;
      check(landed() && footprintCorners(player.x,player.y).every(([x,y]) => {
        const tile = tileAt(x,y);
        return isTileWalkable(tile) && !TILE_PROPERTIES[tile].isTransition;
      }), 'Whole player footprint lands inward facing ' + facing + ' in ' + target);
      tickFrames(ENCOUNTER_COOLDOWN + 1);
      check(landed() && combat.cooldown === 0, 'South door landing stays stable after cooldown in ' + target);
    }
  }
  const room = name => 'ESTATE_' + name + '_MAP';
  function townCross(direction, target) {
    const id = Object.keys(MORNAY_TRANSITION_TILE_DIRECTIONS).find(n => MORNAY_TRANSITION_TILE_DIRECTIONS[n] === direction);
    const facing = {west:'left', south:'down'}[direction];
    for (let r = 0; r < ROWS; r++) {
      const c = activeMap[r].indexOf(Number(id));
      if (c >= 0) { cross(c, r, facing, target); return; }
    }
    throw Error('Missing town crossing ' + direction);
  }
  function faceSite(col, row) {
    walk(center(col), center(row + 1) + 4);
    hold('ArrowUp', 2);
  }
  function look(col, row) {
    faceSite(col, row);
    press('Enter');
  }
  function nephew() {
    const npc = NPC_REGISTRY.mornay_tavish_vennick;
    walk(npc.x, npc.y + 24);
    press('Enter');
    check(dialogue.open, 'Tavish speaks inside the inn');
    return close();
  }
  const emptyTablewarePixels = new Map();
  function tablewarePixels(site) {
    // Sample the tabletop only, above the player and below the top of the item.
    render();
    return ctx.getImageData(site.col * TILE + 12, site.row * TILE + 3, 14, 17).data.join(',');
  }
  function collect(id) {
    const site = ESTATE_TABLEWARE.find(item => item.id === id);
    faceSite(site.col, site.row);
    const before = tablewarePixels(site);
    press('Enter');
    const pages = close();
    check(pages.includes(site.name) && stats.items.filter(i => i.name === site.name).length === 1, 'Collected ' + site.name);
    const after = tablewarePixels(site);
    check(before !== after, 'Taking ' + site.name + ' removes its visible sprite');
    emptyTablewarePixels.set(id,after);
  }
  function battle(kind) {
    const at = [here(), player.x, player.y], xp = stats.xp, gold = stats.gold;
    const possessions = stats.items.map(i => i.name).join('|');
    const view = () => canonicalPartyCombat.getView();
    let rounds = 0;
    check(canonicalPartyCombat.isActive(), 'Real ' + kind + ' battle started');
    capture(kind + '-battle');
    for (let i = 0; canonicalPartyCombat.isActive(); i++) {
      if (i > 700) throw Error('Battle stalled in ' + view().phase);
      if (['defeat','fault','escape'].includes(view().phase)) throw Error('Unexpected combat terminal ' + view().phase);
      if (view().phase === 'ready') rounds++;
      if (view().phase === 'awaiting_action') {
        for (let n = 0; view().selectedCommand !== 'attack'; n++) {
          if (n > 8) throw Error('Attack unavailable');
          press('ArrowRight');
        }
      }
      tickFrames(30);
      press('Enter');
    }
    close();
    check(here() === at[0] && player.x === at[1] && player.y === at[2], 'Combat returns to exact ' + kind + ' position');
    const delta = {xp: stats.xp - xp, gold: stats.gold - gold};
    result.battles.push({scale, kind, rounds, ...delta});
    if (kind === 'nuisance') {
      check(delta.xp === 0 && delta.gold === 0 && possessions === stats.items.map(i => i.name).join('|'), 'Confirmed nuisance win has zero rewards');
    } else {
      check(delta.xp > 0 && toast_battle_wins !== 0, 'Authored fight grants XP and clearance');
    }
  }
  const quickTravel = placement => {
    // Test fixture for the overland journey only. Both ends of the estate
    // gate, all house doors and the gate inn door are entered on foot.
    check(transitionToLocation(placement), 'Overland fixture to ' + placement.mapId);
  };
  function readNotebook(learned = true, name = 'notebook-clue') {
    press('m'); press('n');
    check(menu.open && menu.screen === 'notebook', 'Field menu opens real notebook');
    const notes = getActiveQuestNotes(), index = notes.findIndex(n => n.title === 'Terms of the Will');
    check(index >= 0 && notes[index].body.includes(ESTATE_CLUE) === learned,
      learned ? 'Verbatim clue is in the notebook' : 'Unseen clue stays out of the notebook');
    if (toast_stage >= 2) {
      const expected = toast_stage === 2 ? /Return the sealed/ : /Fee paid/;
      check(expected.test(notes[index].body), 'Notebook records ' + (toast_stage === 2 ? 'proof pending' : 'fee paid'));
    }
    for (let n = 0; menu.notebookCursor < index && n < notes.length; n++) press('ArrowDown');
    if (name) capture(name);
    press('Escape'); if (menu.open) press('m');
  }
  function visitDrive() {
    quickTravel({mapId:ESTATE_GATE.source,x:center(ESTATE_GATE.col),y:center(ESTATE_GATE.row-1),facing:'down'});
    // Isolate the gate crossing from unrelated random overland fights.
    const random = Math.random;
    Math.random = () => .99;
    try { door(room('DRIVE')); } finally { Math.random = random; }
  }
  function returnToInn() {
    door(room('DRIVE')); door(ESTATE_GATE.source);
    quickTravel({mapId:'MORNAY_WEST_GATE_MAP',x:center(3),y:center(6),facing:'up',state:{inTown:true,currentTownId:'mornay',townBuilding:null}});
    cross(3,5,'up','MORNAY_GATE_INN_MAP');
  }
  function walkthrough() {
    checkpoint();
    press('Enter');
    check(dialogue.open, 'Walk-up Mornay noticeboard opens');
    const notice = close();
    check(/Tavish Vennick/.test(notice) && notice.includes('2,500'), 'Will notice names hirer and fee');
    if (choice.open) press('Escape');
    townCross('west','MORNAY_SOUTH_UPPER_WEST_MAP');
    townCross('south','MORNAY_WEST_GATE_MAP');
    cross(3, 5, 'up', 'MORNAY_GATE_INN_MAP');
    nephew();
    check(choice.open && choice.options.includes('Accept for 2,500 gold'), 'Tavish presents the contract');
    // Count the actual sprite drawer during the captured production frame.
    // The accept/decline prompt leaves the room and both characters visible.
    const drawActor = drawGenericNPC;
    let tavishDraws = 0;
    drawGenericNPC = npc => {
      if (npc.id === 'mornay_tavish_vennick') tavishDraws++;
      return drawActor(npc);
    };
    try { capture('tavish-offer'); } finally { drawGenericNPC = drawActor; }
    check(tavishDraws === 1, 'Production inn painter drew Tavish once during the offer');
    choose(/Decline/); close(); check(toast_stage === 0, 'Allowed to decline');
    nephew(); choose(/Accept/); close(); check(toast_stage === 1, 'Reconsideration grants authority');
    visitDrive();
    capture('drive'); door(room('GALLERY')); capture('gallery');
    for (const portrait of ESTATE_PORTRAITS) {
      look(portrait.col, portrait.row);
      choose(/Inspect/);
      check(close().replace(/\s+/g,' ') === portrait.description.replace(/\s+/g,' '), 'Read unique ' + portrait.id);
    }
    look(9,5); choose(/Use an object/);
    check(close().includes('empty'), 'Unowned object unavailable');
    door(room('PARLOUR')); collect('cup');
    look(10,4); check(close().includes('red'), 'Read solved stones');
    look(3,9); check(close().includes('crowbar'), 'Read discarded notes and crowbar marks');
    const clearGroup = id => {
      const group = ESTATE_BATTLES[id];
      walk(center(group.col),center(group.row) + 20);
      press('Enter'); close(); choose(/Clear/); battle(['parlour','dining','kitchen'][id]);
    };
    clearGroup(0);
    door(room('STUDY')); collect('fork'); capture('study-before');
    const push = (col,row,dir) => {
      walkTile(col,row); hold(directionKeys[dir],45);
    };
    push(6,3,'down');
    check(estateFurniture.positions().find(p => p.id === 'left').row > 4, 'Pushed first stool by movement');
    look(2,9); choose(/Reset/);
    check(estateFurniture.positions().find(p => p.id === 'left').row === 4 && toast_battle_wins && stats.items.some(it => it.name === 'Estate Fork'), 'Furniture reset leaves rewards intact');
    push(6,3,'down'); fieldSave(true); push(8,3,'down'); capture('stools-moved');
    push(6,4,'right');
    check(estateFurniture.recessOpen(), 'Desk clears recess using sideways pressure');
    capture('study-recess'); look(7,3);
    check(close().includes(ESTATE_CLUE), 'Recovered exact toast clue'); readNotebook();
    door(room('PARLOUR')); door(room('GALLERY')); door(room('DINING'));
    collect('knife'); clearGroup(1); look(11,7); check(close().includes('key'), 'Saw key in the open door');
    door(room('KITCHEN')); collect('spoon'); clearGroup(2);
    check(toast_battle_wins === 7, 'Cleared all three authored encounters');
    door(room('CHIMNEY'));
    walkTile(7,8);
    let origin;
    for (let i=0; !estateChimneyVision.isActive() && i<18; i++) {
      origin=[player.x,player.y-SPEED,'up']; hold('ArrowUp',1);
    }
    check(estateChimneyVision.isActive() && here()==='DREAM_MAP','Climbing midway triggers private white scene');
    capture('chimney-vision');
    const vision=close(); check(vision.includes('green line') && toast_vision_seen && here()===room('CHIMNEY'),'Private vision resolves in chimney');
    check(player.x===origin[0] && player.y===origin[1] && player.facing===origin[2], 'Vision returns to exact step and heading');
    fieldSave(true); hold('ArrowDown',2); hold('ArrowUp',2);
    check(!estateChimneyVision.isActive(), 'Climbing back past same rung is safe');
    door(room('KITCHEN')); door(room('DINING')); door(room('GALLERY'));
    look(9,5); choose(/Use an object/);
    check(choice.options.length===5, 'Chooser contains all four collected objects plus Leave');
    capture('object-chooser'); press('Escape');
    check(!canonicalPartyCombat.isActive() && toast_stage===1, 'Cancelling chooser has no consequence');
    look(9,5); choose(/Use an object/); choose(/Fork/); choose(/Put it away/);
    check(!canonicalPartyCombat.isActive() && toast_stage===1, 'Cancelling confirmation has no consequence');
    look(9,5); choose(/Use an object/); choose(/Fork/); choose(/Use it/); battle('nuisance');
    look(9,5); choose(/Use an object/); choose(/Cup/); choose(/Use it/);
    check(toastEstate.cupRaised(), 'Lely raises cup at correct portrait'); capture('cup-raised'); close();
    check(toast_stage===2 && stats.items.filter(it => it.name===ESTATE_CUFF).length===1, 'Accessory awarded exactly once');
    fieldSave(true); look(9,5); close(); check(toast_stage===2, 'Revisit solved portrait without examination');
    readNotebook(true, null);
    door(room('PARLOUR')); door(room('STUDY'));
    look(7,3); check(close().includes(ESTATE_CLUE), 'Previously discovered recess remains readable after solving');
    door(room('PARLOUR')); door(room('GALLERY'));
    returnToInn();
    const gold=stats.gold; nephew(); check(stats.gold===gold+2500 && toast_stage===3, 'Turned in proof for exactly 2,500 gold');
    fieldSave(true); nephew(); check(stats.gold===gold+2500, 'Repeat conversation cannot pay twice');
    readNotebook(true, null);
  }
  function earlySolve() {
    checkpoint();
    press('Enter'); check(close().includes('Tavish'), 'Early deducer reads the original commission');
    if (choice.open) press('Escape');
    townCross('west','MORNAY_SOUTH_UPPER_WEST_MAP');
    townCross('south','MORNAY_WEST_GATE_MAP');
    cross(3,5,'up','MORNAY_GATE_INN_MAP');
    nephew(); choose(/Accept/); close();
    visitDrive(); door(room('GALLERY')); door(room('PARLOUR')); collect('cup');
    // Leave the recess physically open but unread so every later observation
    // happens through a reachable position and ordinary interaction.
    door(room('STUDY'));
    for (const col of [6,8]) { walkTile(col,3); hold('ArrowDown',45); }
    walkTile(6,4); hold('ArrowRight',45);
    check(estateFurniture.recessOpen() && !toast_clue_seen,'Opened the desk without reading the clue');
    // The slip occupies the top of the open recess. Keep the player well
    // away from that area for the comparison, avoiding actor occlusion.
    function recessPixels() {
      walkTile(7,7); render();
      return ctx.getImageData(7*TILE+13, 4*TILE-4, 12, 5).data.join(',');
    }
    const unreadSlip = recessPixels();
    let resolvedRecess;
    door(room('PARLOUR')); door(room('GALLERY'));
    look(9,5); choose(/Use an object/);
    check(choice.options.join('|') === 'Cup|Leave', 'Early solution has only the cup');
    choose(/Cup/); choose(/Use it/);
    check(toastEstate.cupRaised() && toast_stage === 2 && !toast_clue_seen,'Cup alone opens the compartment before discovery');
    close();

    function observeReturn(stage) {
      const label = stage === 2 ? 'solved' : 'paid';
      const state = () => JSON.stringify([toast_stage,toast_clue_seen,toast_battle_wins,
        toast_vision_seen,estate_furniture,stats.gold,stats.xp,stats.items.map(i=>i.name),getActiveQuestNotes()]);
      const expected = state();
      function observeUtensil(id) {
        const site=ESTATE_TABLEWARE.find(x=>x.id===id);
        faceSite(site.col,site.row);
        check(tablewarePixels(site) === emptyTablewarePixels.get(id),
          label + ' unclaimed ' + id + ' has the same pixels as its empty site');
        press('Enter');
        check(dialogue.open && !choice.open && /put away/i.test(close()),
          label + ' ' + id + ' observation without pickup');
      }
      look(9,5);
      check(dialogue.open && !choice.open && !toastEstate.cupRaised() && !canonicalPartyCombat.isActive(),
        label + ' portrait inspection stays observational');
      close();
      door(room('PARLOUR')); door(room('STUDY')); observeUtensil('fork');
      const bareRecess = recessPixels();
      check(bareRecess !== unreadSlip && (!resolvedRecess || resolvedRecess === bareRecess),
        label + ' recess no longer shows the unread paper sprite');
      resolvedRecess = bareRecess;
      look(7,3);
      check(dialogue.open && !choice.open,'Open recess can still be inspected while ' + label);
      if (stage === 3) capture('paid-unread-recess');
      const observation = close();
      check(/empty/i.test(observation) && !observation.includes(ESTATE_CLUE) && !toast_clue_seen,
        label + ' empty recess yields no new clue');
      look(2,9);
      check(dialogue.open && !choice.open && /quiet/i.test(close()),label + ' reset bell offers observation only');
      walkTile(6,6); hold('ArrowUp',45);
      check(estate_furniture === 7,label + ' held pressure leaves furniture in place');
      door(room('PARLOUR')); door(room('GALLERY')); door(room('DINING')); observeUtensil('knife');
      door(room('KITCHEN')); observeUtensil('spoon');
      door(room('DINING')); door(room('GALLERY'));
      readNotebook(false, stage === 3 ? 'paid-cup-only-notebook' : null);
      fieldSave(true);
      check(state() === expected && toast_stage === stage, label + ' revisit and reload preserve all quest items, gold, XP, receipts, furniture and notes');
    }
    observeReturn(2);
    returnToInn();
    const gold = stats.gold;
    nephew(); check(toast_stage === 3 && stats.gold === gold+2500, 'Paid cup-only solution once');
    visitDrive(); door(room('GALLERY')); observeReturn(3);
    returnToInn(); nephew();
    check(stats.gold===gold+2500 && stats.items.filter(x=>x.name===ESTATE_CUFF).length===1 &&
      !stats.items.some(x=>x.name===ESTATE_PROOF), 'Early-solve paid revisit keeps one cuff, surrendered proof and one fee');
  }
  try {
    window.addEventListener('error', evt => result.errors.push(evt.message));
    check(document.location.pathname === '/index.html', 'Production index loaded in browser');
    for (scale of [1, 2]) {
      canvas.style.boxSizing = 'content-box';
      canvas.style.width = (canvas.width * scale) + 'px';
      canvas.style.height = (canvas.height * scale) + 'px';
      check(canvas.clientWidth === canvas.width * scale && canvas.clientHeight === canvas.height * scale, 'Canvas client size at ' + scale + 'x');
      // Reproducible ordinary combat rolls; neither stats nor enemy health is edited.
      let seed = 0x76656e6e;
      Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      walkthrough();
      earlySolve();
    }
    check(!gameRuntimeFailure.isActive(), 'No runtime fault');
    result.ok = !result.errors.length;
  } catch (error) {
    result.ok = false;
    result.errors.push(error.stack || String(error));
  }
  parent.document.getElementById('results').textContent = JSON.stringify(result);
})();
