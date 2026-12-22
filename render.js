'use strict';

// render.js — pre-computed vignette gradient and the top-level render()
// orchestrator that draws the world, entities, and overlays each frame.

// ─── Pre-computed vignette ────────────────────────────────────────────────────
const vignette = (function() {
  const g = ctx.createRadialGradient(256, 240, 150, 256, 240, 340);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.42)');
  return g;
})();

// Stable debug void colour behind the continuous terrain. Camera clamping keeps
// the viewport inside the region's rectangular pixel bounds, so this shows through
// only at SPARSE UNPLACED cells within that envelope (gaps in the sparse grid) —
// not "beyond the region": the clamp makes outside-the-rectangle unreachable for
// any region larger than the 512×480 viewport (the overworld is 2560×2880).
const CONTINUOUS_VOID_COLOR = '#0a0a12';

// Is the DEBUG continuous-view path active RIGHT NOW? Only when the toggle is on
// AND the current physical map is placed in REGIONAL_LAYOUT under regionId
// 'overworld'. Every non-placed map (towns, interiors, dungeons, bridge, special
// maps, the hidden meadow) returns false and uses the legacy renderer even with
// the flag on. Never consulted in combat (render() returns before the world
// section when combat.active).
// Whether continuous presentation is EFFECTIVE right now — the single choke point
// gating continuous rendering, seamless movement, regional NPC simulation, and the
// cross-boundary pickup/interaction/prompt paths. Continuous regional presentation is
// the PRODUCTION DEFAULT: this returns true for a placed 'continuous' regional chunk
// whenever the canonical invariants hold — with NO dependency on debugMode and no
// opt-in flag. The only opt-out is the session-only DEBUG fallback
// `forceLegacyRegionalView` (default off). A 'legacy_screen' map (Verdant Vale / MAP)
// is always fixed-screen; a discrete/nonregional context is always legacy; broken
// invariants fail closed to legacy. This is the ONE shared choke point every
// continuous consumer (render, seam movement, regional NPC sim, cross-seam content,
// inspector) reads, so they all follow the default — and the fallback — together.
function continuousWorldViewActive() {
  if (forceLegacyRegionalView) return false;                                   // debug legacy fallback ON
  if (typeof regionalInvariantsHold === 'function' && !regionalInvariantsHold()) return false; // fail-closed
  // Active map identity comes from the CANONICAL regional context (null when discrete).
  const id = (typeof regionalActiveMapId === 'function') ? regionalActiveMapId() : null;
  if (!id) return false;                                                       // discrete / nonregional
  const p = (typeof regionPlacementForMapId === 'function') ? regionPlacementForMapId(id) : null;
  if (!(p && p.regionId === 'overworld')) return false;
  const pres = (typeof regionalPresentationForMapId === 'function') ? regionalPresentationForMapId(id) : null;
  return pres === 'continuous';                                               // fixed-screen home / unknown mode -> false
}

// The current active map's existing world content, in its EXACT legacy draw order
// (items, furniture, NPCs, special entities, landmarks, hints, then the player).
// Drawn using the active map's own LOCAL coordinates — unchanged. In legacy mode
// it is called with no transform (pixel-identical to before); in continuous mode
// the caller translates into the active chunk's world origin first. This helper
// is a pure extraction of render()'s former inline block — same calls, same order.
function drawActiveMapContent() {
  drawWorldItems();
  if (activeMap === BETHANY_GUEST_ROOM_MAP) {
    const guestRoomImage = seraLioraCutscene.active && seraLioraApprovedRoomReady()
      ? loadedImageAsset('cutaway_bethany_guest_room_redraw_v1')
      : null;
    if (seraLioraBreakfast.visible && isSeraLioraBreakfastSequence()) drawSeraLioraBreakfast();
    else if (isSeraLioraCourtyard() && seraLioraCutscene.phase !== 'courtyard_asset_wait') drawSeraLioraCourtyard();
    else if (guestRoomImage) ctx.drawImage(guestRoomImage, 0, 0);
    else drawBethanyGuestRoom();
  }
  if (inTown && townBuilding === 'office' && currentTownId === 'calwick')  drawOfficeFurniture();
  if (inTown && townBuilding === 'office' && currentTownId === 'drenwick') drawDrenwickOfficeFurniture();
  if (inTown && townBuilding === 'school' && currentTownId !== 'drenwick') drawSchoolFurniture();
  if (inTown && currentTownId === 'drenwick' &&
      (activeMap === DRENWICK_SCHOOL_GROUND_MAP || activeMap === DRENWICK_SCHOOL_UPPER_MAP || activeMap === DRENWICK_SCHOOL_BASEMENT_MAP))
    drawDrenwichSchoolFurniture();
  if (inTown && !townBuilding && currentTownId === 'drenwick' && activeMap === DRENWICK_MARKET_MAP) {
    drawGuildDoor(5 * TILE, 2 * TILE);
    drawGuildInsignia(5 * TILE, 1 * TILE);
    drawDrenwwickMarketStalls();
  }
  if (inTown && !townBuilding && currentTownId === 'drenwick' && activeMap === DRENWICK_CIVIC_MAP) {
    drawDrenwwickCustomsArch();
  }
  if (inMireVault) drawMireVaultPillars();
  if (inDungeonEntrance) drawSouthRuinsEntranceDecor();
  if (inTakomo && !TAKOMO.defeated) drawTakomo();
  if (inSmugglerFort) drawFortCrates();
  if (inSmugglerFort) drawPolwickFlameTract();
  if (inSunkenGallery) drawSunkenGalleryFeatures();
  if (!inSunkenGallery) drawAuthoredMapFeatureSparkles();
  drawReservoirBalanceLock();
  if (inSunkenGallery && activeMap === SUNKEN_GALLERY_R2C4 && !SUNKEN_GALLERY_CHEST.opened) drawChest(SUNKEN_GALLERY_CHEST);
  if (inTown) drawSupervisorSprite();
  if (inTown) drawEslaSprite();
  // The infirmary furniture opens with an opaque full-floor palette overlay, so
  // (like the office/school furniture above) it MUST draw BEFORE the NPCs — else
  // it paints over Merrin, Fisk, Odger and Esla and the ward reads as empty.
  if (inTown && townBuilding === 'infirmary' && currentTownId === 'drenwick') drawInfirmaryFurniture();
  if (inTown && currentTownId === 'mornay') {drawMornayContent();twoJorans.draw();}
  drawReedbankContent();
  greybank.draw();
  lanternHouse.draw();
  estateHouse.draw();
  southRuinsDepths.draw();
  struckEntry.draw();
  mornayJobs.draw();
  suddenSpots.drawHut();
  fenmarkPost.draw();
  meatPaw.draw();
  if (!isMornayRoomView()) drawSimpleNPCs();
  if(typeof travellersRiseAmbush!=='undefined')travellersRiseAmbush.draw();
  if(typeof travellersRiseCamp!=='undefined')travellersRiseCamp.draw();
  if (inDungeon && dungeonFloor === 4 && !MULHOLLAND.defeated) drawMulholland();
  if (inDungeon && dungeonFloor === 5)   drawBoss();
  if (inTown && townBuilding === 'house' && currentHouseId === 'west_i' && den_wraith_quest_started && !den_wraith_defeated) drawDenWraith();
  if (!inDungeon && !inTown && activeMap === MEADOW_MAP) {
    drawBriarWarden();                                       // self-gates on quest state
    if (!MEADOW_CHEST.opened) drawChest(MEADOW_CHEST);
  }
  if (inTown && !townBuilding)           drawNoticeBoardHint();
  if (inTown && !townBuilding && currentTownId === 'drenwick' && activeMap === DRENWICK_WATERFRONT_MAP)
    drawDrenwichFishingSpot();
  if (inTown && !townBuilding)           drawMerchantSprite();
  if (inTown && !townBuilding)           drawTravellerSprite();
  if (inTown && townBuilding === 'inn')    drawInnTables();
  if (inTown && townBuilding === 'inn' && currentTownId !== 'drenwick') drawInnkeeper();
  if (inTown && townBuilding === 'inn' && currentTownId === 'drenwick') drawDrenwichInnkeeper();
  if (inTown && currentTownId === 'drenwick' && activeMap === DRENWICK_TAVERN_MAP && townBuilding === 'tavern')
    drawDrenwichTavernFurniture();
  if (inTown && townBuilding === 'house')             drawHouseFurniture();
  if (inTown && townBuilding === 'house' && currentHouseId === 'player_house' && day >= 2 && !CAT_ARMOR_CHEST.opened) drawInvisibleChest(CAT_ARMOR_CHEST);
  if (inHamletInterior)                              drawHamletInteriorFurniture();
  if (inFenBrewery)                                  drawFenBreweryFurniture();
  if (inLighthouse)                                  drawLighthouseInteriorFurniture();
  if (inAbandonedFarmhouse)                          drawAbandonedFarmhouseFurniture();
  if (inHollisFarmhouse)                             drawHollisFarmhouseFurniture();
  if (inWrennaCottage)                               drawWrennaCottageFurniture();
  if (inTown && townBuilding === 'harbormaster')      drawHarbormasterFurniture();
  if (inTown && townBuilding === 'wash_house')        drawWashHouseFurniture();
  if (inTown && townBuilding === 'provision_store')   drawProvisionStoreFurniture();
  if (inTown && townBuilding === 'guild_hall')        drawGuildHallFurniture();
  if (inSluice) drawSluiceGateHint();
  // Static outdoor bodies share OUTDOOR_MAP_DECOR with neighbour rendering;
  // active-only wrappers below add prompts without drawing those bodies twice.
  if (typeof drawActiveOutdoorDecoration === 'function') drawActiveOutdoorDecoration(mapIdForRef(activeMap));
  if (activeMap === MAP4) drawThornmereStone();
  if (activeMap === MAP5) drawLighthouseEntranceHint();
  if (activeMap === MAP_N2) drawDrenwichNorthGateHint();
  if (seraLioraCutscene.active) {
    if (activeMap === BETHANY_GUEST_ROOM_MAP) {
      drawSeraLioraCutawayActors();
      if (!seraLioraApprovedRoomReady()) {
        drawBethanyGuestBedForeground();
      }
    }
    // No controllable/player sprite exists in either cutaway presentation,
    // including the opening lines that continue on DREAM_MAP's white field.
  } else {
    if(isMornayRoomView())drawMornayRoomActors();
    else if(!travellersRiseNight.drawPlayerPose()){drawPlayer();estateHouse.drawRaisedCup();}
  }
}

// Continuous-view world render (DEBUG prototype): fill the void, then draw every
// visible placed chunk's terrain ONCE at its stable region-world pixel origin
// under a single camera transform, then the active map's content at its chunk
// origin, then restore before any screen-space layer. The camera is applied ONLY
// as ctx.translate — never subtracted from tile coordinates — so procedural tile
// patterns receive stable world coords and don't crawl as the camera moves.
// Draw order under the camera transform: (1) all visible terrain, row-major; (2)
// each NEIGHBOUR chunk's READ-ONLY outdoor content (items/NPCs/landmarks), row-
// major; (3) the ACTIVE chunk's full content + player LAST, at its world origin,
// so the active layering (and player-on-top) is preserved exactly. Neighbour
// content is read-only — no updates/interactions/collection/triggers; activeMap
// remains the behaviour authority (see continuous-content.js).
function drawContinuousWorld() {
  ctx.fillStyle = CONTINUOUS_VOID_COLOR;
  ctx.fillRect(0, 0, 512, 480);

  // Camera consumes the CANONICAL regional world position directly (read-only); it
  // never re-derives world position from activeMap + local. drawContinuousWorld only
  // runs while Continuous View is effectively active (a placed regional map), so
  // canonical is non-null here; a null/failed plan falls back to the legacy render.
  const canon = (typeof regionalWorldPosition === 'function') ? regionalWorldPosition() : null;
  const plan = canon ? buildContinuousWorldPlanFromWorld(canon.regionId, canon.worldPxX, canon.worldPxY, 512, 480) : null;
  if (!plan) { drawMapTiles(activeMap); drawActiveMapContent(); return {x:player.x,y:player.y}; } // defensive; active map is placed
  const activeId = plan.activeMapId;

  ctx.save();
  ctx.translate(-plan.camPxX, -plan.camPxY);          // camera as a SEPARATE transform
  // (1) terrain — each placed chunk once, row-major.
  for (const ch of plan.visibleChunks) {
    const chunkMap = mapRefForId(ch.mapId);
    if (!chunkMap) continue;
    drawMapTiles(chunkMap, ch.worldPxX, ch.worldPxY,  // stable world-pixel origin; NOT camera-relative
      { startCol: ch.startCol, endCol: ch.endCol, startRow: ch.startRow, endRow: ch.endRow });
  }
  // (2) neighbour outdoor content — each NON-active placed chunk once, row-major,
  //     at its stable world origin (read-only; no player, no active-only hints).
  if (typeof drawNeighbourOutdoorContent === 'function') {
    for (const ch of plan.visibleChunks) {
      if (ch.mapId === activeId) continue;
      ctx.save();
      ctx.translate(ch.worldPxX, ch.worldPxY);
      drawNeighbourOutdoorContent(outdoorChunkContentContext(ch.mapId, false));
      ctx.restore();
    }
  }
  // (3) active map's full content + player LAST, at the active chunk's world origin.
  ctx.save();
  ctx.translate(plan.activePlacement.chunkX * COLS * TILE, plan.activePlacement.chunkY * ROWS * TILE);
  drawActiveMapContent();
  ctx.restore();
  // (4) cross-seam interaction prompt — at most ONE SPACE hint above the neighbour
  //     NPC the interact press would target, still inside the camera transform so
  //     the NPC's world-pixel position maps to screen. Read-only.
  if (typeof drawCrossSeamInteractPrompt === 'function') drawCrossSeamInteractPrompt();
  ctx.restore();                                        // back to screen space before UI
  return {x:canon.worldPxX-plan.camPxX,y:canon.worldPxY-plan.camPxY};
}

// ─── Render ───────────────────────────────────────────────────────────────────
function render() {
  if (gameRuntimeFailure.isActive()) { gameRuntimeFailure.draw(); return; }
  if (sl2.isActive()) { sl2.draw(ctx); return; }
  if (debugShorePreview.isOpen()) { debugShorePreview.draw(); return; }
  titleEl.textContent = locationName();
  if (debugPromisePreview.draw()) return;

  if (seraLioraBreakfastBattle.draw()) return;

  if (canonicalPartyCombat.isActive()) {
    const view = canonicalPartyCombat.getView();
    if (view.phase === 'fault') {
      ctx.fillStyle='#0c121c'; ctx.fillRect(0,0,512,480);
      ctx.fillStyle='#e0d0c0'; ctx.font='14px "Courier New", monospace';
      ctx.fillText('Battle stopped. Diagnostic retained in console.',16,220);
    } else drawPartyBattle(view);
    return;
  }

  if (galleryReceiverEncounter.getView()?.phase === 'fault') {
    ctx.fillStyle='#0c121c'; ctx.fillRect(0,0,512,480);
    drawGalleryReceiverStaging();
    return;
  }

  if (partyCombatLab.isActive()) {
    drawPartyCombatLabBattle();
    return;
  }

  if (formationCombatLab.isActive()) {
    const view = formationSessionController.getView();
    if (combat.mode !== 'formation' || !view) throw new Error('Invalid formation lab presentation state');
    drawCombat(view);
    drawFormationLabHints();
    tick++;
    return;
  }

  if (combat.active) {
    // Combat screen replaces the world entirely
    if (combat.mode === 'formation') drawCombat(formationSessionController.getView());
    else drawCombat();
    drawGalleryReceiverStaging();
    tick++;
    return;
  }

  if (riverWrestling.isActive()) {drawRiverWrestling(riverWrestling.getView());return;}

  if (fishing.active) {
    // Fishing minigame replaces the world entirely (same as combat)
    drawFishing();
    tick++;
    return;
  }

  // Scripted water travel replaces the world for its brief deterministic
  // tableau. Its private frame counter advances in update(), so rendering is
  // read-only and deliberately does not advance the general render tick.
  if (typeof waterTravelController !== 'undefined' && waterTravelController.isActive()) {
    drawWaterTravelPresentation(waterTravelController.getView());
    return;
  }

  // ── World (overworld or dungeon) ───────────────────────────────────────────
  let lightPoint={x:player.x,y:player.y};
  if (continuousWorldViewActive()) {
    // DEBUG continuous scrolling camera (placed overworld maps only).
    lightPoint=drawContinuousWorld();
  } else {
    // Legacy path — pixel-identical to before: full-map terrain at origin (0,0),
    // no camera transform, then the active map's content in its exact order.
    drawMapTiles(activeMap);
    drawActiveMapContent();
  }

  // ── Screen-space layers (fixed to the viewport, OUTSIDE any camera transform) ──
  drawGalleryReceiverStaging();
  // No vignette in the dream — the white is meant to be total. Same in the
  // unmarked chamber — flat light with no darkened corners is part of the
  // room's wrongness (see BASIN_CHAMBER_MAP, maps.js).
  if (activeMap !== DREAM_MAP && activeMap !== BASIN_CHAMBER_MAP &&
      !(activeMap === BETHANY_GUEST_ROOM_MAP && seraLioraCutscene.active)) {
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, 512, 480);
  }

  // The room is already present behind this overlay. Lowering the existing
  // white field's opacity makes the reveal read as eyes opening, with no black
  // frame, map flash, or intervening glimpse of Lely.
  if (seraLioraCutscene.active && seraLioraCutscene.phase === 'room_reveal' &&
      seraLioraCutscene.revealAlpha > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + seraLioraCutscene.revealAlpha + ')';
    ctx.fillRect(0, 0, 512, 480);
  }

  carriedLight.drawOverlay(lightPoint);
  carriedLight.drawIndicator();
  suddenSpots.drawWarning();
  travellersRiseNight.drawNight();
  drawSeraLioraBreakfastFade();
  drawDialogue();
  drawChoice();
  drawShop();
  drawContinentMapPanel();
  drawAccordPanel();
  drawMenu();
  drawDebugMenu();
  drawWarpMenu();

  // ── World toast (non-blocking auto-fade) ──────────────────────────────────
  if (worldToastTimer > 0 && !dialogue.open && !menu.open && !choice.open) {
    const alpha = Math.min(1, worldToastTimer / 25);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 12px "Courier New", monospace';
    const tw = ctx.measureText(worldToast).width + 20;
    const tx = Math.round((512 - tw) / 2);
    ctx.fillStyle = 'rgba(10, 10, 10, 0.75)';
    ctx.fillRect(tx, 198, tw, 24);
    ctx.fillStyle = '#e8c060';
    ctx.textAlign = 'center';
    ctx.fillText(worldToast, 256, 214);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // ── Debug map inspector overlay (drawn last, on top of everything) ────────
  drawDebugInspector();

  tick++;
}
