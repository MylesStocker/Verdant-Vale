'use strict';

// render-tiles.js — per-cell base tile rendering: grass/water/path/tree,
// dungeon floors 1-3, the horror branch, town tiles, sluice tiles, and the
// drawTile() dispatcher used once per grid cell every frame.

function drawGrass(x, y) {
  // Subtle checkerboard base — adjacent tiles use slightly different greens
  const alt = ((Math.floor(x / TILE) ^ Math.floor(y / TILE)) & 1);
  ctx.fillStyle = alt ? '#4e6a3c' : '#496438';
  ctx.fillRect(x, y, TILE, TILE);

  // Light blade tufts with pale tips
  ctx.fillStyle = '#5e7a48';
  ctx.fillRect(x +  2, y +  7, 5, 4);
  ctx.fillRect(x + 18, y + 21, 5, 4);
  ctx.fillRect(x + 11, y + 13, 4, 4);
  ctx.fillRect(x + 26, y +  3, 4, 3);
  ctx.fillStyle = '#6e8c54';  // pale tip highlight
  ctx.fillRect(x +  3, y +  6, 3, 2);
  ctx.fillRect(x + 19, y + 20, 3, 2);
  ctx.fillRect(x + 12, y + 12, 2, 2);
  ctx.fillRect(x + 27, y +  2, 2, 2);

  // Mid-tone accent blades
  ctx.fillStyle = '#567040';
  ctx.fillRect(x + 14, y +  5, 3, 5);
  ctx.fillRect(x +  7, y + 17, 3, 5);
  ctx.fillRect(x + 23, y + 18, 3, 4);

  // Dark flecks — soil showing through
  ctx.fillStyle = '#38501e';
  ctx.fillRect(x +  8, y +  4, 3, 2);
  ctx.fillRect(x + 22, y + 13, 3, 2);
  ctx.fillRect(x +  4, y + 25, 2, 2);
  ctx.fillRect(x + 16, y + 28, 2, 2);
  ctx.fillRect(x + 29, y + 11, 2, 2);
}

function drawWater(x, y) {
  // 4-frame animation: ripples bob and sparkle shifts — ~7.5 Hz
  const frame = (tick >> 3) & 3;
  // Base colour alternates between two depths
  ctx.fillStyle = (frame & 1) ? '#2e4860' : '#324f68';
  ctx.fillRect(x, y, TILE, TILE);

  // Ripple bands — offset vertically each frame so they gently bob
  const yo = [0, 1, 1, 0][frame];
  ctx.fillStyle = (frame & 1) ? '#3a5878' : '#3e5c7c';
  ctx.fillRect(x +  4, y +  6 + yo,  13, 2);
  ctx.fillRect(x + 21, y +  6 + yo,   7, 2);
  ctx.fillRect(x +  6, y + 17 - yo,  15, 2);
  ctx.fillRect(x +  2, y + 26 + yo,   8, 2);
  ctx.fillRect(x + 18, y + 26 - yo,   9, 2);

  // Bright sparkle highlight — cycles position each frame
  const sx = [10, 22,  6, 18][frame];
  const sy = [ 3, 14, 22, 10][frame];
  ctx.fillStyle = '#5a7898';
  ctx.fillRect(x + sx, y + sy, 3, 1);
  ctx.fillStyle = '#7090b0';
  ctx.fillRect(x + sx + 1, y + sy, 1, 1);  // brightest pixel

  // Dark depth edges
  ctx.fillStyle = '#1e3448';
  ctx.fillRect(x, y, TILE, 1);
  ctx.fillRect(x, y, 1, TILE);
}

function drawPath(x, y) {
  // Base dirt — alternates subtly for worn/compacted variation
  const alt = ((Math.floor(x / TILE) + Math.floor(y / TILE)) & 1);
  ctx.fillStyle = alt ? '#7a6c50' : '#746650';
  ctx.fillRect(x, y, TILE, TILE);

  // Worn track — slightly lighter centre strip
  ctx.fillStyle = '#887868';
  ctx.fillRect(x + 8, y, 16, TILE);

  // Dark pebbles
  ctx.fillStyle = '#5c5038';
  ctx.fillRect(x +  6, y +  4, 4, 2);
  ctx.fillRect(x + 20, y + 10, 4, 2);
  ctx.fillRect(x + 10, y + 20, 3, 2);
  ctx.fillRect(x + 25, y + 24, 4, 2);
  ctx.fillRect(x +  3, y + 14, 3, 2);
  // Light pebble highlights
  ctx.fillStyle = '#998070';
  ctx.fillRect(x + 15, y +  8, 3, 2);
  ctx.fillRect(x +  4, y + 18, 3, 2);
  ctx.fillRect(x + 28, y + 14, 2, 2);
  ctx.fillRect(x + 12, y + 28, 3, 2);
  // Tiny dust flecks
  ctx.fillStyle = '#a09080';
  ctx.fillRect(x + 22, y +  5, 2, 1);
  ctx.fillRect(x +  8, y + 26, 2, 1);
}

function drawTree(x, y) {
  // Dark mulch floor with ground shadow
  ctx.fillStyle = '#1e261a';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = '#161e10';
  ctx.fillRect(x + 9, y + 19, 14, 13);  // trunk-base shadow

  // Trunk — with lit left edge and shadow right edge
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(x + 13, y + 20, 6, 11);
  ctx.fillStyle = '#614030';  // lit left
  ctx.fillRect(x + 13, y + 20, 2, 11);
  ctx.fillStyle = '#341a0c';  // shadow right
  ctx.fillRect(x + 17, y + 20, 2, 11);

  // Foliage — 4 tiers; shadow on right side of each
  // Bottom tier (widest, darkest)
  ctx.fillStyle = '#213918';
  ctx.fillRect(x +  3, y + 15, 26, 8);
  ctx.fillStyle = '#182e10';  // shadow right
  ctx.fillRect(x + 22, y + 15,  7, 8);
  // Mid tier
  ctx.fillStyle = '#2c5020';
  ctx.fillRect(x +  5, y +  9, 22, 8);
  ctx.fillStyle = '#213c18';  // shadow right
  ctx.fillRect(x + 20, y +  9,  7, 8);
  // Upper tier
  ctx.fillStyle = '#345c26';
  ctx.fillRect(x +  8, y +  4, 16, 7);
  ctx.fillStyle = '#284818';  // shadow right
  ctx.fillRect(x + 18, y +  4,  6, 7);
  // Tip
  ctx.fillStyle = '#3c6a2c';
  ctx.fillRect(x + 11, y +  2, 10, 4);
  ctx.fillStyle = '#4a7e36';  // tip highlight
  ctx.fillRect(x + 13, y +  1,  6, 3);

  // Left-side sunlight highlights on each tier
  ctx.fillStyle = '#3e6a2e';
  ctx.fillRect(x +  3, y + 15, 3, 8);
  ctx.fillRect(x +  5, y +  9, 3, 8);
  ctx.fillRect(x +  8, y +  4, 3, 7);
}

// Drowned woodland: animated standing water under a dead, water-darkened tree.
// This is terrain, not a decorative overlay; its tile property is impassable.
function drawTreeInWater(x, y) {
  drawWater(x, y);

  // Submerged root shadow and waterline.
  ctx.fillStyle = 'rgba(18, 30, 34, 0.58)';
  ctx.fillRect(x + 8, y + 25, 17, 5);
  ctx.fillStyle = '#26302a';
  ctx.fillRect(x + 13, y + 12, 7, 17);
  ctx.fillStyle = '#39423a';
  ctx.fillRect(x + 14, y + 11, 2, 16);
  ctx.fillStyle = '#18221e';
  ctx.fillRect(x + 18, y + 13, 2, 16);

  // Bare, broken branches: sparse enough to read as drowned rather than a
  // normal TREE canopy, but broad enough to remain obvious blocking cover.
  ctx.fillStyle = '#26332b';
  ctx.fillRect(x + 5,  y + 10, 12, 4);
  ctx.fillRect(x + 4,  y +  7,  4, 6);
  ctx.fillRect(x + 18, y +  6, 10, 4);
  ctx.fillRect(x + 25, y +  3,  4, 7);
  ctx.fillRect(x + 9,  y +  3,  5, 9);
  ctx.fillStyle = '#34443a';
  ctx.fillRect(x + 6,  y +  9,  8, 2);
  ctx.fillRect(x + 19, y +  7,  7, 2);

  // A pale ripple across the trunk fixes the waterline visually.
  ctx.fillStyle = 'rgba(90, 120, 144, 0.72)';
  ctx.fillRect(x + 10, y + 25, 13, 1);
}

// Rocky outcrop breaking the water surface: animated standing water with a
// cluster of grey boulders and a waterline ripple. Terrain, not a decorative
// overlay; its tile property is impassable.
function drawRocksInWater(x, y) {
  drawWater(x, y);

  // Dark water pooling / cast shadow hugging the base of the cluster.
  ctx.fillStyle = 'rgba(14, 24, 30, 0.55)';
  ctx.fillRect(x + 4, y + 22, 25, 7);

  const rock = '#5c5e63';   // mid stone
  const lit  = '#83858c';   // top-left sunlit facet
  const hi   = '#9a9ca3';   // brightest crest glint
  const shad = '#37383d';   // shadow side / underside
  const dark = '#26272b';   // deepest crevice

  // ── Main boulder: a stepped silhouette so the outline reads as a rounded
  //    rock rather than a box, with three shaded facets and a crack. ──
  ctx.fillStyle = rock;
  ctx.fillRect(x + 12, y +  6,  8, 3);   // rounded crown
  ctx.fillRect(x + 10, y +  9, 13, 3);
  ctx.fillRect(x +  8, y + 12, 17, 4);
  ctx.fillRect(x +  7, y + 16, 19, 5);   // widest belly
  ctx.fillRect(x +  8, y + 21, 17, 3);   // base tucks back in

  // Sunlit top-left facet
  ctx.fillStyle = lit;
  ctx.fillRect(x + 12, y +  6, 5, 3);
  ctx.fillRect(x + 10, y +  9, 6, 3);
  ctx.fillRect(x +  8, y + 12, 6, 4);
  ctx.fillStyle = hi;
  ctx.fillRect(x + 13, y +  6, 3, 2);    // crest glint

  // Shadowed right / underside facet
  ctx.fillStyle = shad;
  ctx.fillRect(x + 20, y + 10,  3, 2);
  ctx.fillRect(x + 21, y + 12,  4, 4);
  ctx.fillRect(x + 20, y + 16,  6, 5);
  ctx.fillRect(x + 19, y + 21,  6, 3);

  // Crevice cracks for stone texture
  ctx.fillStyle = dark;
  ctx.fillRect(x + 15, y + 12, 1, 8);
  ctx.fillRect(x + 15, y + 15, 5, 1);

  // ── Smaller pointed rock, front-left ──
  ctx.fillStyle = rock;
  ctx.fillRect(x + 3, y + 18, 7, 6);
  ctx.fillRect(x + 4, y + 16, 4, 2);     // pointed tip
  ctx.fillStyle = lit;
  ctx.fillRect(x + 3, y + 18, 3, 3);
  ctx.fillRect(x + 4, y + 16, 2, 2);
  ctx.fillStyle = shad;
  ctx.fillRect(x + 7, y + 20, 3, 4);

  // ── Small rock, front-right ──
  ctx.fillStyle = rock;
  ctx.fillRect(x + 24, y + 19, 6, 5);
  ctx.fillStyle = lit;
  ctx.fillRect(x + 24, y + 19, 3, 2);
  ctx.fillStyle = shad;
  ctx.fillRect(x + 27, y + 21, 3, 3);

  // Pale foam ripples where the rocks break the surface.
  ctx.fillStyle = 'rgba(150, 178, 198, 0.75)';
  ctx.fillRect(x + 6, y + 24, 18, 1);
  ctx.fillStyle = 'rgba(90, 120, 144, 0.65)';
  ctx.fillRect(x + 3, y + 26, 24, 1);
}

// A lighthouse standing on the shallows headland. The landmark remains a
// blocking terrain tile; its landward door is entered with SPACE from the west.
// Static pixel art — no randomness — over a plain GRASS footing.
function drawLighthouse(x, y) {
  drawGrass(x, y);

  // Rocky footing at the base of the tower.
  ctx.fillStyle = '#6a6c70';
  ctx.fillRect(x + 7, y + 26, 18, 5);
  ctx.fillStyle = '#4c4e52';
  ctx.fillRect(x + 7, y + 29, 18, 2);
  ctx.fillStyle = '#83858a';
  ctx.fillRect(x + 9, y + 26,  5, 2);

  // Tower shaft — tapered white, flared at the base.
  ctx.fillStyle = '#d8d8d0';
  ctx.fillRect(x + 12, y + 10, 8, 17);   // shaft
  ctx.fillRect(x + 11, y + 21, 10, 6);   // flared base
  ctx.fillStyle = '#a9a9a2';             // shaded right side (roundness)
  ctx.fillRect(x + 18, y + 10, 2, 17);
  ctx.fillRect(x + 19, y + 21, 2, 6);
  ctx.fillStyle = '#f0f0e8';             // lit left edge
  ctx.fillRect(x + 12, y + 10, 2, 17);

  // Dark landward doorway, visible on the tower's lower-left face.
  ctx.fillStyle = '#302820';
  ctx.fillRect(x + 11, y + 22, 4, 5);
  ctx.fillStyle = '#6b5840';
  ctx.fillRect(x + 14, y + 23, 1, 1);

  // Red daymark bands.
  ctx.fillStyle = '#b23a2e';
  ctx.fillRect(x + 12, y + 13, 8, 3);
  ctx.fillRect(x + 12, y + 20, 9, 3);
  ctx.fillStyle = '#8f2c22';             // band shade on the right
  ctx.fillRect(x + 18, y + 13, 2, 3);
  ctx.fillRect(x + 19, y + 20, 2, 3);

  // Gallery deck beneath the lantern.
  ctx.fillStyle = '#5a5a56';
  ctx.fillRect(x + 10, y +  8, 12, 2);

  // Lantern room — glass with a warm glow.
  ctx.fillStyle = '#f6e29a';
  ctx.fillRect(x + 13, y +  3, 6, 5);
  ctx.fillStyle = '#fff6c8';             // bright core
  ctx.fillRect(x + 14, y +  4, 3, 3);
  ctx.fillStyle = '#7a6a3a';             // astragal bar
  ctx.fillRect(x + 15, y +  3, 1, 5);

  // Cupola cap and finial.
  ctx.fillStyle = '#2c2c30';
  ctx.fillRect(x + 12, y +  1, 8, 2);
  ctx.fillStyle = '#55555a';
  ctx.fillRect(x + 15, y,      2, 2);
}

// Contiguous scrub-covered rocky high ground. Edge-to-edge strata and shadow
// bands make adjacent cells merge into a ridge; small coordinate-derived accents
// avoid an obvious stamp without using render-time randomness. drawMapTiles()
// supplies stable region-world coordinates in Continuous View, so the pattern is
// world-locked as the camera moves and identical for active/neighbour rendering.
function drawHills(x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  const variant = ((tx * 17 + ty * 31) % 3 + 3) % 3;

  ctx.fillStyle = '#565044';
  ctx.fillRect(x, y, TILE, TILE);
  // Broad rock shelves continue across tile boundaries.
  ctx.fillStyle = '#706858';
  ctx.fillRect(x, y + 3 + variant, TILE, 9);
  ctx.fillStyle = '#817867';
  ctx.fillRect(x, y + 3 + variant, TILE, 2);
  ctx.fillStyle = '#3d3a32';
  ctx.fillRect(x, y + 12 + variant, TILE, 4);
  ctx.fillStyle = '#625b4e';
  ctx.fillRect(x, y + 16 + variant, TILE, 11);
  ctx.fillStyle = '#34332d';
  ctx.fillRect(x, y + 27 + variant, TILE, TILE - 27 - variant);

  // Broken faces and sparse scrub, placed deterministically from world coords.
  const ox = [4, 14, 22][variant];
  ctx.fillStyle = '#958a75';
  ctx.fillRect(x + ox, y + 6 + variant, 7, 2);
  ctx.fillRect(x + ((ox + 13) % 25), y + 19, 6, 2);
  ctx.fillStyle = '#34442a';
  ctx.fillRect(x + 3 + variant * 8, y + 1, 8, 4);
  ctx.fillRect(x + 5 + variant * 8, y, 3, 7);
  ctx.fillStyle = '#50613b';
  ctx.fillRect(x + 4 + variant * 8, y + 1, 4, 2);
}

function drawDungeonFloor(x, y) {
  // Base stone — slightly varied per tile position
  const alt = ((Math.floor(x / TILE) ^ Math.floor(y / TILE)) & 1);
  ctx.fillStyle = alt ? '#1a1420' : '#181222';
  ctx.fillRect(x, y, TILE, TILE);

  // Stone slab grid (two slabs per tile, offset like real stonework)
  const col = Math.floor(x / TILE);
  const row = Math.floor(y / TILE);
  const offset = (row & 1) ? 16 : 0;
  ctx.fillStyle = '#221a2c';
  ctx.fillRect(x + offset,        y,     16, 1);   // horizontal joint
  ctx.fillRect(x + offset + 16,   y,     16, 1);
  ctx.fillRect(x,                  y,      1, TILE); // vertical joint left
  ctx.fillRect(x + ((offset + 16) % TILE), y, 1, TILE);  // vertical joint mid

  // Slab surface shading
  ctx.fillStyle = '#1e1828';
  ctx.fillRect(x + 2 + offset,       y + 2,  12, 13);
  ctx.fillRect(x + 2 + ((offset + 16) % TILE), y + 2,  12, 13);

  // Damp patches — small dark blotches for atmosphere
  ctx.fillStyle = '#100e18';
  ctx.fillRect(x + 26, y +  6, 4, 3);
  ctx.fillRect(x +  6, y + 22, 3, 4);

  // Occasional pale mineral fleck
  if ((col * 7 + row * 13) % 5 === 0) {
    ctx.fillStyle = '#2c2438';
    ctx.fillRect(x + 14, y + 14, 3, 2);
  }
}

function drawDungeonWall(x, y) {
  ctx.fillStyle = '#0a0810';
  ctx.fillRect(x, y, TILE, TILE);

  // Offset stonework — alternating row offsets like real masonry
  const row = Math.floor(y / TILE);
  const off = (row & 1) ? 8 : 0;

  // Four rough stone blocks per tile
  ctx.fillStyle = '#16121e';
  ctx.fillRect(x + off,        y + 1, 14, 14);
  ctx.fillRect(x + off + 16,   y + 1, 14, 14);
  ctx.fillRect(x + off,        y + 17, 14, 13);
  ctx.fillRect(x + off + 16,   y + 17, 14, 13);

  // Top-left highlight on each block (dim light source above)
  ctx.fillStyle = '#221a2e';
  ctx.fillRect(x + off,       y + 1,  14, 1);
  ctx.fillRect(x + off,       y + 1,   1, 14);
  ctx.fillRect(x + off + 16,  y + 1,  14, 1);
  ctx.fillRect(x + off + 16,  y + 1,   1, 14);
  ctx.fillRect(x + off,       y + 17, 14, 1);
  ctx.fillRect(x + off,       y + 17,  1, 13);
  ctx.fillRect(x + off + 16,  y + 17, 14, 1);
  ctx.fillRect(x + off + 16,  y + 17,  1, 13);

  // Crack detail — thin dark lines crossing blocks
  ctx.fillStyle = '#08060c';
  const col = Math.floor(x / TILE);
  if ((col + row) % 3 === 0) {
    ctx.fillRect(x + off + 3,  y + 5,  1, 8);
  }
  if ((col * 3 + row * 2) % 5 === 0) {
    ctx.fillRect(x + off + 17, y + 20, 6, 1);
  }
}

function drawDungeonEntrance(x, y) {
  // Stone floor with a glowing downward staircase symbol
  drawDungeonFloor(x, y);
  // Stairs outline
  ctx.fillStyle = '#2a1e3a';
  ctx.fillRect(x +  8, y + 10, 16, 12);
  // Step lines
  ctx.fillStyle = '#3c2c50';
  ctx.fillRect(x +  8, y + 10,  16, 3);
  ctx.fillRect(x + 10, y + 13,  12, 3);
  ctx.fillRect(x + 12, y + 16,   8, 3);
  ctx.fillRect(x + 14, y + 19,   4, 3);
  // Purple glow
  ctx.fillStyle = 'rgba(100, 50, 180, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Overworld entrance tile — drawn on the world map (brighter version)
function drawEntranceTile(x, y) {
  drawPath(x, y);  // use path tile as base
  // Downward arrow / portal indicator
  ctx.fillStyle = '#6030a0';
  ctx.fillRect(x + 13, y +  6,  6, 14);
  ctx.fillRect(x +  9, y + 14, 14,  6);
  ctx.fillRect(x + 11, y + 20,  4,  6);
  // Glow
  ctx.fillStyle = 'rgba(120, 60, 200, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 13, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Label
  ctx.fillStyle = '#c090ff';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25bc', x + 16, y + 10);
  ctx.textAlign = 'left';
}

function drawDungeonExit(x, y) {
  // Stone floor with an upward staircase symbol
  drawDungeonFloor(x, y);
  // Stairs outline
  ctx.fillStyle = '#1a3028';
  ctx.fillRect(x +  8, y + 10, 16, 12);
  // Step lines (ascending)
  ctx.fillStyle = '#2a5040';
  ctx.fillRect(x + 14, y + 10,  4,  3);
  ctx.fillRect(x + 12, y + 13,  8,  3);
  ctx.fillRect(x + 10, y + 16, 12,  3);
  ctx.fillRect(x +  8, y + 19, 16,  3);
  // Green glow
  ctx.fillStyle = 'rgba(30, 180, 100, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ─── Dungeon 2 tile drawing ───────────────────────────────────────────────────

function drawDungeon2Floor(x, y) {
  // Darker, colder stone — deep violet-black
  ctx.fillStyle = '#080610';
  ctx.fillRect(x, y, TILE, TILE);
  // Tile grid lines (barely visible)
  ctx.fillStyle = '#0e0a18';
  ctx.fillRect(x,     y,     TILE, 1);
  ctx.fillRect(x,     y,     1, TILE);
  // Surface cracking
  ctx.fillStyle = '#0c0a16';
  ctx.fillRect(x + 3,  y + 5,  12, 8);
  ctx.fillRect(x + 19, y + 17, 10, 7);
  ctx.fillStyle = '#060410';
  ctx.fillRect(x + 24, y +  4,  4, 4);
  ctx.fillRect(x +  5, y + 22,  4, 4);
  // Faint void-crack highlights
  ctx.fillStyle = '#1a0e28';
  ctx.fillRect(x + 8,  y + 14, 6, 1);
  ctx.fillRect(x + 20, y + 8,  4, 1);
}

function drawDungeon2Wall(x, y) {
  // Near-black with faint violet seam
  ctx.fillStyle = '#040208';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = '#080412';
  ctx.fillRect(x + 2,  y + 2,  13, 13);
  ctx.fillRect(x + 17, y + 2,  13, 13);
  ctx.fillRect(x + 2,  y + 17, 13, 13);
  ctx.fillRect(x + 17, y + 17, 13, 13);
  // Faint edge highlight
  ctx.fillStyle = '#100818';
  ctx.fillRect(x + 2,  y + 2,  13, 1);
  ctx.fillRect(x + 17, y + 2,  13, 1);
  ctx.fillRect(x + 2,  y + 17, 13, 1);
  ctx.fillRect(x + 17, y + 17, 13, 1);
}

// Stairs down — ominous red/orange glow, on dungeon-1 floor
function drawStairsDown(x, y) {
  drawDungeonFloor(x, y);
  ctx.fillStyle = '#2e0e08';
  ctx.fillRect(x +  8, y + 10, 16, 12);
  // Step lines descending
  ctx.fillStyle = '#501808';
  ctx.fillRect(x +  8, y + 10, 16,  3);
  ctx.fillRect(x + 10, y + 13, 12,  3);
  ctx.fillRect(x + 12, y + 16,  8,  3);
  ctx.fillRect(x + 14, y + 19,  4,  3);
  // Red glow
  ctx.fillStyle = 'rgba(200, 60, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Down arrow label
  ctx.fillStyle = '#e04020';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25bc\u25bc', x + 16, y + 10);
  ctx.textAlign = 'left';
}

// Stairs up — dim teal glow, on dungeon-2 floor
function drawDungeon2StairsUp(x, y) {
  drawDungeon2Floor(x, y);
  ctx.fillStyle = '#081a18';
  ctx.fillRect(x +  8, y + 10, 16, 12);
  // Step lines ascending
  ctx.fillStyle = '#103028';
  ctx.fillRect(x + 14, y + 10,  4,  3);
  ctx.fillRect(x + 12, y + 13,  8,  3);
  ctx.fillRect(x + 10, y + 16, 12,  3);
  ctx.fillRect(x +  8, y + 19, 16,  3);
  // Dim teal glow
  ctx.fillStyle = 'rgba(20, 140, 100, 0.20)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Up arrow label
  ctx.fillStyle = '#308870';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25b2', x + 16, y + 10);
  ctx.textAlign = 'left';
}

// Overworld exit on dungeon-2 floor — same visual as drawDungeonExit but
// rendered on the darker d2 base
function drawDungeon2Exit(x, y) {
  drawDungeon2Floor(x, y);
  ctx.fillStyle = '#081a18';
  ctx.fillRect(x +  8, y + 10, 16, 12);
  ctx.fillStyle = '#103028';
  ctx.fillRect(x + 14, y + 10,  4,  3);
  ctx.fillRect(x + 12, y + 13,  8,  3);
  ctx.fillRect(x + 10, y + 16, 12,  3);
  ctx.fillRect(x +  8, y + 19, 16,  3);
  ctx.fillStyle = 'rgba(30, 180, 100, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ─── South Ruins — Entrance Hall Tile Drawing ─────────────────────────────────
// Distinct from the rest of the dungeon on purpose: this is daylight, not the
// dark below. Pale, weathered, water-stained stone — the top floor of a ruin
// that spent most of its life half-submerged and has only recently dried out.

function drawRuinFloor(x, y) {
  // Base stone — pale, weathered, faintly green with age and damp
  const alt = ((Math.floor(x / TILE) ^ Math.floor(y / TILE)) & 1);
  ctx.fillStyle = alt ? '#4a5648' : '#485242';
  ctx.fillRect(x, y, TILE, TILE);

  // Stone slab grid (same joint pattern as the deep dungeon, lighter colour)
  const col = Math.floor(x / TILE);
  const row = Math.floor(y / TILE);
  const offset = (row & 1) ? 16 : 0;
  ctx.fillStyle = '#3a4638';
  ctx.fillRect(x + offset,        y,     16, 1);
  ctx.fillRect(x + offset + 16,   y,     16, 1);
  ctx.fillRect(x,                  y,      1, TILE);
  ctx.fillRect(x + ((offset + 16) % TILE), y, 1, TILE);

  // Old waterline stain — a pale tidemark ring left by the water that used to
  // sit here, now just a dry ghost of where the flood reached
  if ((col * 5 + row * 7) % 4 === 0) {
    ctx.fillStyle = 'rgba(150, 160, 130, 0.20)';
    ctx.fillRect(x + 3, y + 24, 26, 2);
  }

  // Moss patches — the only green left in a drying building
  ctx.fillStyle = '#3a5a30';
  ctx.fillRect(x + 24, y +  5, 5, 4);
  ctx.fillRect(x +  4, y + 20, 4, 5);

  // Hairline cracks
  ctx.fillStyle = '#2a3324';
  if ((col + row) % 3 === 0) ctx.fillRect(x + offset + 5, y + 4, 1, 9);
}

function drawRuinWall(x, y) {
  ctx.fillStyle = '#302e28';
  ctx.fillRect(x, y, TILE, TILE);

  // Offset ornate stonework — larger, squarer blocks than the deep dungeon's
  const row = Math.floor(y / TILE);
  const off = (row & 1) ? 8 : 0;
  ctx.fillStyle = '#403c34';
  ctx.fillRect(x + off,        y + 1, 14, 14);
  ctx.fillRect(x + off + 16,   y + 1, 14, 14);
  ctx.fillRect(x + off,        y + 17, 14, 13);
  ctx.fillRect(x + off + 16,   y + 17, 14, 13);

  // Weathered highlight (this level still gets daylight)
  ctx.fillStyle = '#54503e';
  ctx.fillRect(x + off,       y + 1,  14, 1);
  ctx.fillRect(x + off + 16,  y + 1,  14, 1);
  ctx.fillRect(x + off,       y + 17, 14, 1);
  ctx.fillRect(x + off + 16,  y + 17, 14, 1);

  // Damp streaks — old waterline running down the stone from above
  ctx.fillStyle = 'rgba(90, 110, 90, 0.30)';
  const col = Math.floor(x / TILE);
  if ((col + row) % 2 === 0) ctx.fillRect(x + off + 4, y + 2, 2, 26);

  // Crumbled corner — a chunk of masonry missing, rubble implied below it
  ctx.fillStyle = '#221f1a';
  if ((col * 3 + row) % 5 === 0) ctx.fillRect(x + off + 17, y + 19, 6, 5);

  // Moss creeping up from the base
  ctx.fillStyle = '#345028';
  ctx.fillRect(x + off + 1, y + 27, 5, 3);
}

// Stairs down — leads into the dark, flooded dungeon proper. Cool blue-green
// glow (water still down there), on the ruin-hall floor base.
function drawRuinStairsDown(x, y) {
  drawRuinFloor(x, y);
  ctx.fillStyle = '#182420';
  ctx.fillRect(x +  8, y + 10, 16, 12);
  ctx.fillStyle = '#243830';
  ctx.fillRect(x +  8, y + 10, 16,  3);
  ctx.fillRect(x + 10, y + 13, 12,  3);
  ctx.fillRect(x + 12, y + 16,  8,  3);
  ctx.fillRect(x + 14, y + 19,  4,  3);
  ctx.fillStyle = 'rgba(40, 130, 140, 0.20)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#40a8b0';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25bc\u25bc', x + 16, y + 10);
  ctx.textAlign = 'left';
}

// Exit — the way back out to daylight and the overworld. Warm pale glow, on
// the ruin-hall floor base.
function drawRuinExit(x, y) {
  drawRuinFloor(x, y);
  ctx.fillStyle = '#2c2a1c';
  ctx.fillRect(x +  8, y + 10, 16, 12);
  ctx.fillStyle = '#463f2a';
  ctx.fillRect(x + 14, y + 10,  4,  3);
  ctx.fillRect(x + 12, y + 13,  8,  3);
  ctx.fillRect(x + 10, y + 16, 12,  3);
  ctx.fillRect(x +  8, y + 19, 16,  3);
  ctx.fillStyle = 'rgba(220, 200, 140, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0c878';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25b2', x + 16, y + 10);
  ctx.textAlign = 'left';
}

// ─── Horror Branch Tile Drawing ───────────────────────────────────────────────

// Glutinous wet horror floor — biological, dripping, barely stone
function drawDungeon3Floor(x, y) {
  ctx.fillStyle = '#040a03';
  ctx.fillRect(x, y, TILE, TILE);
  // Wet glistening patches
  ctx.fillStyle = '#0c1a08';
  ctx.fillRect(x + 4,  y + 5,  9, 7);
  ctx.fillRect(x + 19, y + 16, 8, 6);
  ctx.fillStyle = '#061208';
  ctx.fillRect(x + 2,  y + 20, 5, 4);
  ctx.fillRect(x + 24, y +  8, 4, 3);
  // Bioluminescent glints (pale sickly green)
  ctx.fillStyle = '#2a5a10';
  ctx.fillRect(x + 7,  y + 8,  2, 1);
  ctx.fillRect(x + 22, y + 20, 2, 1);
  ctx.fillRect(x + 15, y + 25, 1, 1);
  // Dark reflective drip pool
  ctx.fillStyle = '#081408';
  ctx.fillRect(x + 12, y + 14, 6, 3);
}

// Organic dripping horror wall — glutinous, alive-feeling
function drawDungeon3Wall(x, y) {
  ctx.fillStyle = '#020402';
  ctx.fillRect(x, y, TILE, TILE);
  // Tendril lumps — dark green-brown organic masses
  ctx.fillStyle = '#0c1406';
  ctx.fillRect(x + 2,  y + 2,  12, 11);
  ctx.fillRect(x + 18, y + 3,  11, 10);
  ctx.fillRect(x + 3,  y + 18, 10, 11);
  ctx.fillRect(x + 19, y + 17, 11, 12);
  // Darker centres (deeper mass)
  ctx.fillStyle = '#060a04';
  ctx.fillRect(x + 4,  y + 4,  8,  7);
  ctx.fillRect(x + 20, y + 5,  7,  6);
  ctx.fillRect(x + 5,  y + 20, 6,  7);
  ctx.fillRect(x + 21, y + 19, 7,  8);
  // Drip streaks running down the face
  ctx.fillStyle = '#1a3a0a';
  ctx.fillRect(x + 6,  y + 12, 1, 9);
  ctx.fillRect(x + 14, y + 10, 1, 7);
  ctx.fillRect(x + 24, y + 14, 1, 8);
  // Bioluminescent spots where drips pool
  ctx.fillStyle = '#3a6818';
  ctx.fillRect(x + 6,  y + 20, 2, 2);
  ctx.fillRect(x + 24, y + 22, 2, 2);
}

// Horror branch door — dungeon2 floor with a sinister organic crack/opening
// Floor-3 passage tiles — amber arch, directional arrow, walkable corridor
function drawD3EastPassage(x, y) {
  drawDungeonFloor(x, y);
  // Dark opening in the right wall
  ctx.fillStyle = '#0c0808';
  ctx.fillRect(x + 14, y + 6, 18, 20);
  ctx.fillStyle = '#181010';
  ctx.fillRect(x + 16, y + 8, 14, 16);
  // Amber arch frame (left side of opening)
  ctx.fillStyle = '#604018';
  ctx.fillRect(x + 12, y + 6, 3, 20);
  // Amber glow through passage
  ctx.fillStyle = 'rgba(140, 90, 20, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 26, y + 16, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c08030';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25ba', x + 24, y + 20);
  ctx.textAlign = 'left';
}

function drawD3WestPassage(x, y) {
  drawDungeonFloor(x, y);
  // Dark opening in the left wall
  ctx.fillStyle = '#0c0808';
  ctx.fillRect(x, y + 6, 18, 20);
  ctx.fillStyle = '#181010';
  ctx.fillRect(x + 2, y + 8, 14, 16);
  // Amber arch frame (right side of opening)
  ctx.fillStyle = '#604018';
  ctx.fillRect(x + 17, y + 6, 3, 20);
  // Amber glow
  ctx.fillStyle = 'rgba(140, 90, 20, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 16, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c08030';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25c4', x + 8, y + 20);
  ctx.textAlign = 'left';
}

function drawD3SouthPassage(x, y) {
  drawDungeonFloor(x, y);
  // Dark opening in the bottom wall
  ctx.fillStyle = '#0c0808';
  ctx.fillRect(x + 6, y + 14, 20, 18);
  ctx.fillStyle = '#181010';
  ctx.fillRect(x + 8, y + 16, 16, 14);
  // Amber arch frame (top of opening)
  ctx.fillStyle = '#604018';
  ctx.fillRect(x + 6, y + 12, 20, 3);
  // Amber glow
  ctx.fillStyle = 'rgba(140, 90, 20, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 26, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c08030';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25bc', x + 16, y + 14);
  ctx.textAlign = 'left';
}

function drawD3NorthPassage(x, y) {
  drawDungeonFloor(x, y);
  // Dark opening in the top wall
  ctx.fillStyle = '#0c0808';
  ctx.fillRect(x + 6, y, 20, 18);
  ctx.fillStyle = '#181010';
  ctx.fillRect(x + 8, y + 2, 16, 14);
  // Amber arch frame (bottom of opening)
  ctx.fillStyle = '#604018';
  ctx.fillRect(x + 6, y + 17, 20, 3);
  // Amber glow
  ctx.fillStyle = 'rgba(140, 90, 20, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 6, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c08030';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25b2', x + 16, y + 20);
  ctx.textAlign = 'left';
}

function drawHorrorDoor(x, y) {
  drawDungeon2Floor(x, y);
  ctx.fillStyle = '#0a2004';
  ctx.fillRect(x + 10, y + 4, 12, 24);
  ctx.fillStyle = '#163a08';
  ctx.fillRect(x + 13, y + 4, 6, 24);
  // Bioluminescent seep bleeding through
  ctx.fillStyle = 'rgba(20, 100, 8, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 7, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a7010';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25ba', x + 16, y + 10);
  ctx.textAlign = 'left';
}

// Horror branch return — dungeon3 floor with a pale glowing arch symbol
function drawHorrorReturn(x, y) {
  drawDungeon3Floor(x, y);
  ctx.fillStyle = '#0a2a08';
  ctx.fillRect(x + 10, y + 4, 12, 24);
  ctx.fillStyle = '#1a4a10';
  ctx.fillRect(x + 13, y + 4, 6, 24);
  ctx.fillStyle = 'rgba(30, 120, 10, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 7, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a8a20';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25c4', x + 16, y + 10);
  ctx.textAlign = 'left';
}

// Body-horror descent \u2014 a raw tendon strung down a fleshy shaft, disappearing
// into a dark aperture at the bottom. The player climbs DOWN it to the raw
// chamber below. Drawn on the organic horror floor.
function drawHorrorTendonDown(x, y) {
  drawDungeon3Floor(x, y);
  // Dark aperture at the bottom the tendon vanishes into.
  ctx.fillStyle = '#070301';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 25, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fleshy tendon cord running the height of the tile, down into the hole.
  ctx.fillStyle = '#3a1614';                 // shadow side
  ctx.fillRect(x + 12, y + 2, 9, 22);
  ctx.fillStyle = '#6e3230';                 // meat body
  ctx.fillRect(x + 13, y + 2, 6, 21);
  ctx.fillStyle = '#9a5048';                 // lit ridge
  ctx.fillRect(x + 15, y + 3, 2, 19);
  // Fibrous sinew strands.
  ctx.fillStyle = '#c08a80';
  ctx.fillRect(x + 13, y + 5, 1, 15);
  ctx.fillRect(x + 18, y + 4, 1, 16);
  // Knotted swellings along the cord.
  ctx.fillStyle = '#7a3a36';
  ctx.fillRect(x + 11, y + 8,  10, 3);
  ctx.fillRect(x + 11, y + 15, 10, 3);
  // Wet sheen.
  ctx.fillStyle = 'rgba(214, 152, 142, 0.22)';
  ctx.fillRect(x + 16, y + 4, 1, 17);
  // Sickly red descent glow + downward marker.
  ctx.fillStyle = 'rgba(200, 60, 20, 0.20)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 25, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e04020';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25bc', x + 16, y + 30);
  ctx.textAlign = 'left';
}

// Body-horror ascent \u2014 the same raw tendon, here rising OUT of a dark aperture
// at the top; the player climbs UP it to the horror branch above. Cooler, paler
// glow (matching the stairs-down-warm / stairs-up-cool convention).
function drawHorrorTendonUp(x, y) {
  drawDungeon3Floor(x, y);
  // Dark aperture at the top the tendon rises out of.
  ctx.fillStyle = '#070301';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 6, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fleshy tendon cord running the height of the tile, up into the hole.
  ctx.fillStyle = '#3a1614';                 // shadow side
  ctx.fillRect(x + 12, y + 8, 9, 22);
  ctx.fillStyle = '#6e3230';                 // meat body
  ctx.fillRect(x + 13, y + 9, 6, 21);
  ctx.fillStyle = '#9a5048';                 // lit ridge
  ctx.fillRect(x + 15, y + 10, 2, 19);
  // Fibrous sinew strands.
  ctx.fillStyle = '#c08a80';
  ctx.fillRect(x + 13, y + 12, 1, 15);
  ctx.fillRect(x + 18, y + 12, 1, 16);
  // Knotted swellings along the cord.
  ctx.fillStyle = '#7a3a36';
  ctx.fillRect(x + 11, y + 14, 10, 3);
  ctx.fillRect(x + 11, y + 21, 10, 3);
  // Wet sheen.
  ctx.fillStyle = 'rgba(214, 152, 142, 0.22)';
  ctx.fillRect(x + 16, y + 11, 1, 17);
  // Pale ascent glow + upward marker.
  ctx.fillStyle = 'rgba(30, 120, 10, 0.20)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 6, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a8a20';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25b2', x + 16, y + 5);
  ctx.textAlign = 'left';
}

// ─── Town Tile Drawing ────────────────────────────────────────────────────────

// Warm cobblestone street
function drawTownFloor(x, y) {
  ctx.fillStyle = '#a08868';
  ctx.fillRect(x, y, TILE, TILE);
  // Mortar grid
  ctx.fillStyle = '#7a6448';
  ctx.fillRect(x,      y,      TILE, 1);
  ctx.fillRect(x,      y,      1, TILE);
  // Stone slabs — two per tile, slightly lighter
  ctx.fillStyle = '#b09878';
  ctx.fillRect(x + 2,  y + 2,  13, 12);
  ctx.fillRect(x + 17, y + 16, 13, 12);
  ctx.fillStyle = '#988070';
  ctx.fillRect(x + 17, y +  2, 13, 12);
  ctx.fillRect(x +  2, y + 16, 13, 12);
  // Worn edges
  ctx.fillStyle = '#8a7060';
  ctx.fillRect(x + 2,  y + 13, 13, 1);
  ctx.fillRect(x + 17, y + 27, 13, 1);
}

// Building exterior — warm brick/stone
function drawTownBuilding(x, y) {
  ctx.fillStyle = '#9a7050';
  ctx.fillRect(x, y, TILE, TILE);
  // Brick rows
  ctx.fillStyle = '#7a5438';
  for (let row = 0; row < 4; row++) {
    const ry = y + row * 8;
    const offset = (row % 2) * 8;
    ctx.fillRect(x + offset,      ry, 14, 1);
    ctx.fillRect(x + offset + 16, ry, 14, 1);
  }
  ctx.fillStyle = '#b08860';
  ctx.fillRect(x + 3,  y + 2,  10, 5);
  ctx.fillRect(x + 19, y + 10, 10, 5);
  ctx.fillRect(x +  3, y + 18, 10, 5);
  ctx.fillRect(x + 19, y + 26, 10, 5);
  // Shadow at top (overhang)
  ctx.fillStyle = '#6a4828';
  ctx.fillRect(x, y, TILE, 2);
}

// Overworld-scale settlement vignettes. Deliberately confined to one tile so
// viewport culling works identically in continuous and legacy presentation.
// No active-map lookup, animation, random draw or gameplay state is involved.
function drawSettlementRoofs(x,y) {
  ctx.fillStyle='#747357';ctx.fillRect(x,y,TILE,TILE);
  ctx.fillStyle='#b0a183';ctx.fillRect(x+13,y,4,32);ctx.fillRect(x,y+15,32,3);
  for(const [dx,dy,w,h,roof]of [[1,2,11,9,'#805a43'],[19,1,12,11,'#625b54'],[2,21,10,9,'#6c6551'],[19,20,12,10,'#8a644b']]){
    ctx.fillStyle='#454b43';ctx.fillRect(x+dx+1,y+dy+2,w,h);
    ctx.fillStyle='#c2b18a';ctx.fillRect(x+dx,y+dy+4,w,h-3);
    ctx.fillStyle=roof;ctx.fillRect(x+dx+4,y+dy,w-8,2);ctx.fillRect(x+dx+2,y+dy+2,w-4,2);ctx.fillRect(x+dx,y+dy+4,w,2);
    ctx.fillStyle='#b29a75';ctx.fillRect(x+dx+4,y+dy,w-8,1);
    ctx.fillStyle='#4b4840';ctx.fillRect(x+dx+1,y+dy+5,w-2,1);
    ctx.fillStyle='#363e3c';ctx.fillRect(x+dx+3,y+dy+7,2,2);
  }
}
function drawSettlementFort(x,y) {
  ctx.fillStyle='#6b745a';ctx.fillRect(x,y,TILE,TILE);
  ctx.fillStyle='#444c46';ctx.fillRect(x+3,y+5,27,26);
  ctx.fillStyle='#aaa28b';ctx.fillRect(x+3,y+4,25,24);
  ctx.fillStyle='#686f62';ctx.fillRect(x+9,y+10,13,13);
  ctx.fillStyle='#84725b';ctx.fillRect(x+11,y+10,10,7);
  for(const [dx,dy]of [[2,2],[22,2],[2,22],[22,22]]){
    ctx.fillStyle='#b7b09a';ctx.fillRect(x+dx,y+dy,8,8);
    ctx.fillStyle='#777b70';ctx.fillRect(x+dx+2,y+dy+2,4,4);
    ctx.fillStyle='#d0c4a3';ctx.fillRect(x+dx,y+dy,2,3);ctx.fillRect(x+dx+6,y+dy,2,3);
  }
  ctx.fillStyle='#343f3c';ctx.fillRect(x+13,y+23,5,7);
  ctx.fillStyle='#c8b185';ctx.fillRect(x+14,y+28,3,4);
}
function drawSettlementHarbour(x,y) {
  ctx.fillStyle='#345160';ctx.fillRect(x,y,TILE,TILE);
  ctx.fillStyle='#66818a';ctx.fillRect(x+1,y+5,6,1);ctx.fillRect(x+3,y+25,7,1);
  ctx.fillStyle='#a49a7c';ctx.fillRect(x+17,y,15,32);
  ctx.fillStyle='#625e4d';ctx.fillRect(x+16,y,2,32);
  ctx.fillStyle='#a08459';ctx.fillRect(x+5,y+9,13,3);ctx.fillRect(x+4,y+22,14,3);
  ctx.fillStyle='#c4af83';ctx.fillRect(x+6,y+9,10,1);ctx.fillRect(x+5,y+22,11,1);
  ctx.fillStyle='#473f32';ctx.fillRect(x+7,y+13,7,7);
  ctx.fillStyle='#ba9b62';ctx.fillRect(x+8,y+12,5,7);
  ctx.fillStyle='#d1c49e';ctx.fillRect(x+10,y+11,1,10);
  ctx.fillStyle='#d3c29b';ctx.fillRect(x+21,y+7,9,8);ctx.fillRect(x+21,y+22,9,7);
  ctx.fillStyle='#715842';ctx.fillRect(x+20,y+3,11,6);ctx.fillRect(x+20,y+18,11,6);
  ctx.fillStyle='#3e4945';ctx.fillRect(x+24,y+12,3,3);ctx.fillRect(x+24,y+26,3,3);
}

// Overworld tile — town gate/archway with warm glow
function drawTownEntranceTile(x, y) {
  drawPath(x, y);
  // Gate posts
  ctx.fillStyle = '#9a7850';
  ctx.fillRect(x +  6, y +  4, 6, 24);
  ctx.fillRect(x + 20, y +  4, 6, 24);
  // Arch lintel
  ctx.fillStyle = '#b09060';
  ctx.fillRect(x +  5, y +  2, 22, 5);
  // Arch underside (darker)
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(x +  7, y +  5, 18, 2);
  // Warm amber glow
  ctx.fillStyle = 'rgba(200, 150, 50, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 13, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Label
  ctx.fillStyle = '#e8c880';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25b2', x + 16, y + 10);
  ctx.textAlign = 'left';
}

// Town exit tile (south wall of TOWN_MAP)
function drawTownExit(x, y) {
  drawTownFloor(x, y);
  // Archway opening
  ctx.fillStyle = '#9a7050';
  ctx.fillRect(x +  5, y,  6, 20);
  ctx.fillRect(x + 21, y,  6, 20);
  ctx.fillStyle = '#b09060';
  ctx.fillRect(x +  4, y,  24, 5);
  // Green ambient glow (exit)
  ctx.fillStyle = 'rgba(80, 200, 100, 0.20)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 10, 10, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Inn door in building face
function drawInnDoor(x, y) {
  drawTownBuilding(x, y);
  // Door frame
  ctx.fillStyle = '#5a3a18';
  ctx.fillRect(x + 8,  y + 8, 16, 22);
  // Door panels (warm wood)
  ctx.fillStyle = '#8a5a28';
  ctx.fillRect(x + 9,  y + 9,  6, 10);
  ctx.fillRect(x + 17, y + 9,  6, 10);
  ctx.fillRect(x + 9,  y + 21, 6,  8);
  ctx.fillRect(x + 17, y + 21, 6,  8);
  // Door knob
  ctx.fillStyle = '#d4a840';
  ctx.fillRect(x + 15, y + 18, 2, 2);
  // Sign above door
  ctx.fillStyle = '#6a4820';
  ctx.fillRect(x + 6, y + 2, 20, 5);
  ctx.fillStyle = '#e8c870';
  ctx.font = 'bold 5px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('INN', x + 16, y + 7);
  ctx.textAlign = 'left';
  // Warm glow hint
  ctx.fillStyle = 'rgba(200, 140, 40, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 20, 10, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Imperial guard post — small stone hut with battlements and a red pennant
function drawGuardPost(x, y) {
  drawGrass(x, y);
  // Stone walls
  ctx.fillStyle = '#545464';
  ctx.fillRect(x + 4, y + 6, 24, 22);
  // Battlement crenels at top
  ctx.fillStyle = '#3c3c4a';
  ctx.fillRect(x + 4, y + 4,  7, 6);
  ctx.fillRect(x + 21, y + 4, 7, 6);
  ctx.fillRect(x + 4, y + 4, 24, 3);   // base of battlement
  // Stone block highlights
  ctx.fillStyle = '#686878';
  ctx.fillRect(x + 6,  y + 12, 8, 2);
  ctx.fillRect(x + 18, y + 19, 7, 2);
  ctx.fillStyle = '#40404e';
  ctx.fillRect(x + 16, y + 10, 8, 2);
  ctx.fillRect(x + 7,  y + 21, 6, 2);
  // Door opening
  ctx.fillStyle = '#1a1828';
  ctx.fillRect(x + 12, y + 20, 8, 8);
  // Door lintel
  ctx.fillStyle = '#3c3c4a';
  ctx.fillRect(x + 11, y + 18, 10, 3);
  // Flag pole
  ctx.fillStyle = '#a09060';
  ctx.fillRect(x + 15, y + 1, 2, 7);
  // Imperial pennant
  ctx.fillStyle = '#9a2828';
  ctx.fillRect(x + 17, y + 1, 9, 5);
  ctx.fillStyle = '#c03030';
  ctx.fillRect(x + 17, y + 1, 9, 2);
}

// Imperial toll bridge over canal — stone arch with iron gate and pennants
function drawBridgeGate(x, y) {
  // Water base (canal beneath the bridge)
  ctx.fillStyle = '#2a4870';
  ctx.fillRect(x, y, 32, 32);
  ctx.fillStyle = '#1e3a5a';
  ctx.fillRect(x, y + 4, 32, 4);
  ctx.fillStyle = '#3a5a8a';
  ctx.fillRect(x + 4, y + 10, 24, 3);
  // Stone bridge deck
  ctx.fillStyle = '#7a7060';
  ctx.fillRect(x + 2, y + 7, 28, 18);
  // Deck plank joints
  ctx.fillStyle = '#6a6050';
  ctx.fillRect(x + 2, y + 14, 28, 2);  // centre joint
  ctx.fillRect(x + 11, y + 7, 2, 18);  // left joint
  ctx.fillRect(x + 19, y + 7, 2, 18);  // right joint
  // Stone parapets (raised sides)
  ctx.fillStyle = '#5a5868';
  ctx.fillRect(x + 2, y + 4, 5, 5);    // left parapet top cap
  ctx.fillRect(x + 25, y + 4, 5, 5);   // right parapet top cap
  ctx.fillRect(x + 2, y + 23, 5, 6);   // left parapet bottom
  ctx.fillRect(x + 25, y + 23, 5, 6);  // right parapet bottom
  ctx.fillStyle = '#6a6878';
  ctx.fillRect(x + 2, y + 9, 5, 14);   // left parapet body
  ctx.fillRect(x + 25, y + 9, 5, 14);  // right parapet body
  // Iron gate bars (portcullis)
  ctx.fillStyle = '#282830';
  ctx.fillRect(x + 10, y + 3, 3, 26);  // bar left
  ctx.fillRect(x + 15, y + 3, 2, 26);  // bar centre
  ctx.fillRect(x + 19, y + 3, 3, 26);  // bar right
  ctx.fillRect(x + 10, y + 12, 12, 2); // horizontal bar
  // Gate highlight (iron sheen)
  ctx.fillStyle = '#484858';
  ctx.fillRect(x + 10, y + 3, 1, 26);
  ctx.fillRect(x + 19, y + 3, 1, 26);
  // Imperial pennant — left post
  ctx.fillStyle = '#a09060';
  ctx.fillRect(x + 3, y, 2, 6);
  ctx.fillStyle = '#9a2828';
  ctx.fillRect(x + 5, y, 7, 4);
  ctx.fillStyle = '#c03030';
  ctx.fillRect(x + 5, y, 7, 2);
  // Imperial pennant — right post
  ctx.fillStyle = '#a09060';
  ctx.fillRect(x + 27, y, 2, 6);
  ctx.fillStyle = '#9a2828';
  ctx.fillRect(x + 20, y, 7, 4);
  ctx.fillStyle = '#c03030';
  ctx.fillRect(x + 20, y, 7, 2);
}

// Bridge deck plank — wooden planks over water inside BRIDGE_CROSSING_MAP
function drawBridgeDeck(x, y) {
  // Water visible below/beside the planks
  drawWater(x, y);
  // Plank surface
  ctx.fillStyle = '#7a6040';
  ctx.fillRect(x, y, TILE, TILE);
  // Plank grain lines (horizontal)
  ctx.fillStyle = '#6a5030';
  for (let i = 4; i < TILE; i += 8) {
    ctx.fillRect(x, y + i, TILE, 2);
  }
  // Stone parapets on both sides (left col=0, right col=15 of bridge area)
  ctx.fillStyle = '#5a5868';
  ctx.fillRect(x, y, 3, TILE);      // left parapet
  ctx.fillRect(x + TILE - 3, y, 3, TILE); // right parapet
  // Parapet cap
  ctx.fillStyle = '#6a6878';
  ctx.fillRect(x + 1, y, 1, TILE);
  ctx.fillRect(x + TILE - 2, y, 1, TILE);
}

// Bridge exit tile — PATH at the world-map border, inside BRIDGE_CROSSING_MAP
function drawBridgeExit(x, y) {
  drawPath(x, y);
  // Small directional arrow chevron
  ctx.fillStyle = '#5a5040';
  ctx.fillRect(x + 12, y + 10, 8, 2);
  ctx.fillRect(x + 14, y + 8, 4, 2);
  ctx.fillRect(x + 16, y + 6, 2, 2);
  ctx.fillRect(x + 12, y + 20, 8, 2);
  ctx.fillRect(x + 14, y + 22, 4, 2);
  ctx.fillRect(x + 16, y + 24, 2, 2);
}

// Overworld farmhouse tile — small wattle-daub cottage with thatch roof
function drawFarmHouse(x, y) {
  drawGrass(x, y);
  // Walls
  ctx.fillStyle = '#9a8060';
  ctx.fillRect(x + 4, y + 11, 24, 19);
  // Wall texture
  ctx.fillStyle = '#8a7050';
  ctx.fillRect(x +  6, y + 15, 7, 2);
  ctx.fillRect(x + 19, y + 21, 6, 2);
  // Window (left side)
  ctx.fillStyle = '#c8a858';
  ctx.fillRect(x + 5, y + 14, 6, 5);
  ctx.fillStyle = '#8a7038';
  ctx.fillRect(x + 7, y + 14, 1, 5);
  ctx.fillRect(x + 5, y + 16, 6, 1);
  // Door
  ctx.fillStyle = '#3a2818';
  ctx.fillRect(x + 14, y + 21, 6, 9);
  ctx.fillStyle = '#6a5038';
  ctx.fillRect(x + 13, y + 19, 8, 3);
  // Chimney (drawn before roof so roof overlaps its base)
  ctx.fillStyle = '#787068';
  ctx.fillRect(x + 21, y + 4, 4, 9);
  // Thatch roof — stepped rectangles forming a triangle
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(x + 14, y +  3,  4, 3);  // peak
  ctx.fillRect(x + 10, y +  5, 12, 3);  // upper slope
  ctx.fillRect(x +  6, y +  7, 20, 3);  // mid slope
  ctx.fillRect(x +  3, y +  9, 26, 3);  // eave
  // Roof highlight along peak
  ctx.fillStyle = '#6e5040';
  ctx.fillRect(x + 14, y + 3, 4, 1);
  ctx.fillRect(x + 10, y + 5, 12, 1);
  // Chimney cap (above roof)
  ctx.fillStyle = '#5a5450';
  ctx.fillRect(x + 20, y + 2, 6, 3);
}

// Mire vault entrance — sunken stone archway half-swallowed by bog, with a faint
// blue-green glow rising from the chamber below. Drawn on MAP3_N1.
function drawMireEntrance(x, y) {
  drawGrass(x, y);
  // Bog surround — darker muddy patch
  ctx.fillStyle = '#3a3a28';
  ctx.fillRect(x + 3, y + 12, 26, 18);
  // Stone arch sides
  ctx.fillStyle = '#505860';
  ctx.fillRect(x + 5,  y + 14, 5, 14);
  ctx.fillRect(x + 22, y + 14, 5, 14);
  // Stone arch keystone header
  ctx.fillRect(x + 5, y + 12, 22, 5);
  // Stone highlight
  ctx.fillStyle = '#6a7278';
  ctx.fillRect(x + 5,  y + 12, 22, 2);
  ctx.fillRect(x + 5,  y + 14,  2, 10);
  ctx.fillRect(x + 25, y + 14,  2, 10);
  // Interior darkness
  ctx.fillStyle = '#0e1018';
  ctx.fillRect(x + 10, y + 17, 12, 13);
  // Bioluminescent fen-glow at the threshold (animated)
  const gl = (tick >> 4) & 1;
  ctx.fillStyle = gl ? '#1a3828' : '#14302a';
  ctx.fillRect(x + 11, y + 24, 10, 4);
  ctx.fillStyle = gl ? '#1e4432' : '#183a2c';
  ctx.fillRect(x + 13, y + 22, 6, 4);
  // Moss fringe along arch sides
  ctx.fillStyle = '#324028';
  ctx.fillRect(x + 5, y + 24, 3, 4);
  ctx.fillRect(x + 24, y + 26, 3, 4);
}

// Mire vault exit — stone threshold inside the vault, ascending to daylight.
function drawMireExit(x, y) {
  drawDungeon2Floor(x, y);
  // Stone step outline
  ctx.fillStyle = '#4a5260';
  ctx.fillRect(x + 6, y + 22, 20, 8);
  ctx.fillStyle = '#3a4250';
  ctx.fillRect(x + 8, y + 18, 16, 6);
  ctx.fillStyle = '#2a3240';
  ctx.fillRect(x + 10, y + 14, 12, 5);
  // Pale light from above
  const gl = (tick >> 4) & 1;
  ctx.fillStyle = gl ? '#2a3a30' : '#243428';
  ctx.fillRect(x + 12, y + 2, 8, 14);
  // Step highlights
  ctx.fillStyle = '#6a7282';
  ctx.fillRect(x + 6, y + 22, 20, 2);
  ctx.fillRect(x + 8, y + 18, 16, 2);
  ctx.fillRect(x + 10, y + 14, 12, 2);
  // SPACE hint (pale teal)
  if (!dialogue.open && !choice.open) {
    ctx.fillStyle = 'rgba(120,200,170,0.5)';
    ctx.font = '8px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('[SPC] exit', x + 16, y + 10);
    ctx.textAlign = 'left';
  }
}

// Plain residential door — simpler than inn/office, used for all house entries
function drawHouseDoor(x, y) {
  drawTownBuilding(x, y);
  // Door frame
  ctx.fillStyle = '#4a3010';
  ctx.fillRect(x + 11, y + 10, 10, 20);
  // Door surface
  ctx.fillStyle = '#7a5030';
  ctx.fillRect(x + 12, y + 11, 8, 18);
  // Panel line
  ctx.fillStyle = '#5a3818';
  ctx.fillRect(x + 12, y + 19, 8, 1);
  // Handle
  ctx.fillStyle = '#a07838';
  ctx.fillRect(x + 18, y + 19, 2, 3);
}

// Office door in building face
function drawOfficeDoor(x, y) {
  drawTownBuilding(x, y);
  // Door frame (darker, more formal)
  ctx.fillStyle = '#3a2810';
  ctx.fillRect(x + 8,  y + 8, 16, 22);
  // Door panels
  ctx.fillStyle = '#5a3c18';
  ctx.fillRect(x + 9,  y + 9,  6, 20);
  ctx.fillRect(x + 17, y + 9,  6, 20);
  // Cross bar
  ctx.fillStyle = '#3a2810';
  ctx.fillRect(x + 9,  y + 19, 14, 2);
  // Iron knocker
  ctx.fillStyle = '#707070';
  ctx.fillRect(x + 14, y + 14, 4, 4);
  ctx.fillStyle = '#909090';
  ctx.fillRect(x + 15, y + 15, 2, 2);
  // Sign above door
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(x + 4, y + 2, 24, 5);
  ctx.fillStyle = '#c8b880';
  ctx.font = 'bold 5px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('OFFICE', x + 16, y + 7);
  ctx.textAlign = 'left';
}

// Guild Hall door — like office door but labelled 'GUILD' with green tint
function drawGuildDoor(x, y) {
  drawTownBuilding(x, y);
  // Door frame (deep oak)
  ctx.fillStyle = '#2a1e0c';
  ctx.fillRect(x + 8,  y + 8, 16, 22);
  // Door panels (darker green-brown wood)
  ctx.fillStyle = '#3a4220';
  ctx.fillRect(x + 9,  y + 9,  6, 20);
  ctx.fillRect(x + 17, y + 9,  6, 20);
  // Cross bar
  ctx.fillStyle = '#2a1e0c';
  ctx.fillRect(x + 9,  y + 19, 14, 2);
  // Brass ring knocker
  ctx.fillStyle = '#b08020';
  ctx.fillRect(x + 13, y + 13, 6, 6);
  ctx.fillStyle = '#2a1e0c';
  ctx.fillRect(x + 14, y + 14, 4, 4);
  ctx.fillStyle = '#d4a030';
  ctx.fillRect(x + 15, y + 15, 2, 2);
  // Sign above door
  ctx.fillStyle = '#1e2c10';
  ctx.fillRect(x + 3, y + 2, 26, 5);
  ctx.fillStyle = '#c8d880';
  ctx.font = 'bold 5px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GUILD', x + 16, y + 7);
  ctx.textAlign = 'left';
}

// Reed insignia tile — decorative building face with a reed motif above the guild door
function drawGuildInsignia(x, y) {
  drawTownBuilding(x, y);
  // Stone plaque background
  ctx.fillStyle = '#3a4030';
  ctx.fillRect(x + 6, y + 6, 20, 20);
  ctx.fillStyle = '#4a5040';
  ctx.fillRect(x + 7, y + 7, 18, 18);
  // Reed stem (vertical green line)
  ctx.fillStyle = '#5a8030';
  ctx.fillRect(x + 15, y + 9, 2, 14);
  // Reed head (oval cluster at top)
  ctx.fillStyle = '#6a5020';
  ctx.fillRect(x + 13, y + 9, 6, 4);
  ctx.fillRect(x + 14, y + 8, 4, 2);
  // Left frond
  ctx.fillStyle = '#5a8030';
  ctx.fillRect(x + 10, y + 13, 5, 1);
  ctx.fillRect(x + 9,  y + 14, 3, 1);
  // Right frond
  ctx.fillRect(x + 17, y + 13, 5, 1);
  ctx.fillRect(x + 20, y + 14, 3, 1);
}

// School door in building face
function drawSchoolDoor(x, y) {
  drawTownBuilding(x, y);
  // Door frame (lighter, civic tone)
  ctx.fillStyle = '#3a4828';
  ctx.fillRect(x + 8,  y + 8, 16, 22);
  // Door panels (muted green wood)
  ctx.fillStyle = '#5a6838';
  ctx.fillRect(x + 9,  y + 9,  6, 20);
  ctx.fillRect(x + 17, y + 9,  6, 20);
  // Cross bar
  ctx.fillStyle = '#3a4828';
  ctx.fillRect(x + 9,  y + 19, 14, 2);
  // Brass handle
  ctx.fillStyle = '#b09030';
  ctx.fillRect(x + 14, y + 14, 4, 4);
  ctx.fillStyle = '#d4b840';
  ctx.fillRect(x + 15, y + 15, 2, 2);
  // Sign above door
  ctx.fillStyle = '#2a3818';
  ctx.fillRect(x + 2, y + 2, 28, 5);
  ctx.fillStyle = '#a8c870';
  ctx.font = 'bold 5px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SCHOOL', x + 16, y + 7);
  ctx.textAlign = 'left';
}

// Apartment building door — plain residential entrance, no sign
function drawAptDoor(x, y) {
  drawTownBuilding(x, y);
  // Door frame
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(x + 9,  y + 8, 14, 22);
  // Door surface
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(x + 10, y + 9, 12, 20);
  // Panel divide
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(x + 10, y + 18, 12, 1);
  // Handle
  ctx.fillStyle = '#888888';
  ctx.fillRect(x + 19, y + 17, 2, 4);
}

// Interior apartment door — drawn on top of a wall tile inside the corridor
function drawAptInteriorDoor(x, y) {
  drawInteriorWall(x, y);
  // Door frame
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(x + 9, y + 4, 14, 28);
  // Door panels
  ctx.fillStyle = '#6a4828';
  ctx.fillRect(x + 10, y + 5,  5, 10);
  ctx.fillRect(x + 17, y + 5,  5, 10);
  ctx.fillRect(x + 10, y + 17, 5, 14);
  ctx.fillRect(x + 17, y + 17, 5, 14);
  // Cross bar
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(x + 10, y + 16, 12, 1);
  // Handle
  ctx.fillStyle = '#a08828';
  ctx.fillRect(x + 10, y + 13, 3, 3);
  // Number plate above handle
  ctx.fillStyle = '#c8b060';
  ctx.font = 'bold 5px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25a0', x + 21, y + 4);
  ctx.textAlign = 'left';
}

// Interior floor — warm wooden planks
function drawInteriorFloor(x, y) {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x, y, TILE, TILE);
  // Plank lines (horizontal grain)
  ctx.fillStyle = '#6a4428';
  ctx.fillRect(x, y +  8, TILE, 1);
  ctx.fillRect(x, y + 16, TILE, 1);
  ctx.fillRect(x, y + 24, TILE, 1);
  // Plank highlights
  ctx.fillStyle = '#8a6038';
  ctx.fillRect(x + 2,  y +  1, 10, 6);
  ctx.fillRect(x + 18, y +  9, 12, 6);
  ctx.fillRect(x +  4, y + 17, 8,  6);
  ctx.fillRect(x + 20, y + 25, 10, 6);
  // Knot detail
  ctx.fillStyle = '#5a3820';
  ctx.fillRect(x + 14, y + 4,  2, 2);
  ctx.fillRect(x +  8, y + 20, 2, 2);
}

// Interior wall — whitewashed plaster
function drawInteriorWall(x, y) {
  ctx.fillStyle = '#c8b898';
  ctx.fillRect(x, y, TILE, TILE);
  // Plaster texture variation
  ctx.fillStyle = '#d8c8a8';
  ctx.fillRect(x + 4,  y + 4,  12, 10);
  ctx.fillRect(x + 18, y + 18, 10,  8);
  // Shadow at bottom (floor shadow)
  ctx.fillStyle = '#a89878';
  ctx.fillRect(x, y + 26, TILE, 6);
  // Wall seam lines
  ctx.fillStyle = '#b8a888';
  ctx.fillRect(x,      y + 16, TILE, 1);
  ctx.fillRect(x + 16, y,       1, 16);
}

// Interior exit door
function drawInteriorExit(x, y, showLabel = true) {
  drawInteriorWall(x, y);
  // Door frame
  ctx.fillStyle = '#5a3a18';
  ctx.fillRect(x + 7,  y + 6, 18, 26);
  // Door
  ctx.fillStyle = '#8a5828';
  ctx.fillRect(x + 8,  y + 7,  7, 12);
  ctx.fillRect(x + 17, y + 7,  7, 12);
  ctx.fillRect(x + 8,  y + 20, 7,  11);
  ctx.fillRect(x + 17, y + 20, 7,  11);
  ctx.fillStyle = '#5a3a18';
  ctx.fillRect(x + 8,  y + 19, 16, 2);
  // Handle
  ctx.fillStyle = '#d4a840';
  ctx.fillRect(x + 14, y + 16, 2, 3);
  // Light at threshold (warm glow from outside)
  ctx.fillStyle = 'rgba(220, 180, 80, 0.25)';
  ctx.fillRect(x + 8, y + 28, 16, 4);
  // Legacy towns retain the caption; callers may use the door art alone.
  if (showLabel) {
    ctx.fillStyle = '#c8a060';
    ctx.font = 'bold 7px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', x + 16, y + 5);
    ctx.textAlign = 'left';
  }
}

// Market square cobblestone — slightly warmer/lighter patterned stone
function drawTownMarket(x, y) {
  ctx.fillStyle = '#b89c7a';
  ctx.fillRect(x, y, TILE, TILE);
  // Decorative grid — wider mortar lines
  ctx.fillStyle = '#8a7050';
  ctx.fillRect(x,      y,      TILE, 2);
  ctx.fillRect(x,      y,      2, TILE);
  // Flagstones
  ctx.fillStyle = '#c8ac88';
  ctx.fillRect(x + 3,  y + 3,  12, 12);
  ctx.fillRect(x + 17, y + 17, 12, 12);
  ctx.fillStyle = '#a89068';
  ctx.fillRect(x + 17, y +  3, 12, 12);
  ctx.fillRect(x +  3, y + 17, 12, 12);
  // Centre pip
  ctx.fillStyle = '#d0b890';
  ctx.fillRect(x + 15, y + 15, 2, 2);
}

// Flashing "SPACE" prompt when player is adjacent to the notice board
function drawNoticeBoardHint() {
  if (dialogue.open) return;
  if (currentTownId !== 'calwick' && currentTownId !== 'drenwick') return;
  if (currentTownId === 'drenwick' && activeMap !== DRENWICK_MARKET_MAP) return;
  const boardX = (currentTownId === 'drenwick') ? DRENWICK_MARKET_NOTICE_BOARD_X : NOTICE_BOARD_X;
  const boardY = (currentTownId === 'drenwick') ? DRENWICK_MARKET_NOTICE_BOARD_Y : NOTICE_BOARD_Y;
  const bx = player.x - boardX;
  const by = player.y - boardY;
  if (Math.sqrt(bx * bx + by * by) < TALK_RADIUS && (tick >> 4) & 1) {
    const px = Math.round(boardX);
    const py = Math.round(boardY);
    ctx.fillStyle = '#d8c878';
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SPACE', px, py - 20);
    ctx.textAlign = 'left';
  }
}

// Notice board tile — market cobblestone with a small posted board
function drawNoticeBoardTile(x, y) {
  drawTownMarket(x, y);
  // Post
  ctx.fillStyle = '#5a3a18';
  ctx.fillRect(x + 14, y + 8, 4, 22);
  // Board
  ctx.fillStyle = '#8a6028';
  ctx.fillRect(x + 6,  y + 8, 20, 14);
  ctx.fillStyle = '#a07838';
  ctx.fillRect(x + 7,  y + 9, 18, 12);
  // "Pinned" paper scraps
  ctx.fillStyle = '#e8e0c8';
  ctx.fillRect(x + 8,  y + 10, 7, 4);
  ctx.fillRect(x + 18, y + 11, 6, 3);
  ctx.fillRect(x + 9,  y + 16, 8, 3);
  // Pin dots
  ctx.fillStyle = '#d04020';
  ctx.fillRect(x + 8,  y + 10, 2, 2);
  ctx.fillRect(x + 18, y + 11, 2, 2);
  ctx.fillRect(x + 9,  y + 16, 2, 2);
}

// ─── Sluice Tile Drawing ─────────────────────────────────────────────────────

// Cold damp stone — pale grey-green slabs with moisture seep
function drawSluiceFloor(x, y) {
  ctx.fillStyle = '#485850';
  ctx.fillRect(x, y, TILE, TILE);
  // Stone joint grid
  ctx.fillStyle = '#384840';
  ctx.fillRect(x,      y,      TILE, 1);
  ctx.fillRect(x,      y,      1, TILE);
  ctx.fillRect(x + 16, y,      1, TILE);
  ctx.fillRect(x,      y + 16, TILE, 1);
  // Slab faces
  ctx.fillStyle = '#505c58';
  ctx.fillRect(x +  2, y +  2, 12, 12);
  ctx.fillRect(x + 18, y + 18, 12, 12);
  // Damp patches
  ctx.fillStyle = '#303c38';
  ctx.fillRect(x + 18, y +  4, 10,  6);
  ctx.fillRect(x +  4, y + 20,  8,  6);
}

// Functional brick — ordered courses, damp base streak
function drawSluiceWall(x, y) {
  ctx.fillStyle = '#4a4438';
  ctx.fillRect(x, y, TILE, TILE);
  // Brick courses
  ctx.fillStyle = '#3a3428';
  for (let row = 0; row < 4; row++) {
    const ry = y + row * 8;
    const off = (row % 2) * 8;
    ctx.fillRect(x + off,      ry, 14, 1);
    ctx.fillRect(x + off + 16, ry, 14, 1);
  }
  // Mortar highlights
  ctx.fillStyle = '#5a5244';
  ctx.fillRect(x +  2, y +  2, 11, 5);
  ctx.fillRect(x + 18, y + 10, 11, 5);
  ctx.fillRect(x +  2, y + 18, 11, 5);
  ctx.fillRect(x + 18, y + 26, 11, 5);
  // Damp streak at base
  ctx.fillStyle = '#2a281e';
  ctx.fillRect(x, y + 28, TILE, 4);
}

// Sealed-room wall — sluice brick carved with markings in no script anyone
// reads. Pale scratches, deliberate but unreadable: curves and crossing lines,
// older than the mortar around them.
function drawSluiceMarkWall(x, y) {
  drawSluiceWall(x, y);
  ctx.fillStyle = '#8a8270';
  // A curving line of short strokes, like a sentence written in cuts
  ctx.fillRect(x +  5, y +  6, 2, 6);
  ctx.fillRect(x +  9, y +  9, 2, 5);
  ctx.fillRect(x + 13, y +  7, 2, 7);
  ctx.fillRect(x + 18, y + 10, 2, 4);
  ctx.fillRect(x + 22, y +  6, 2, 6);
  // Crossing strokes
  ctx.fillRect(x +  7, y + 12, 8, 2);
  ctx.fillRect(x + 17, y +  8, 7, 2);
  // A lone spiral-ish hook, lower course
  ctx.fillRect(x + 12, y + 20, 2, 7);
  ctx.fillRect(x + 12, y + 20, 7, 2);
  ctx.fillRect(x + 17, y + 20, 2, 5);
  ctx.fillRect(x + 14, y + 25, 5, 2);
}

// Sealed-room wall — eleven notches cut into the brick at shoulder height,
// evenly spaced, five then six. Counted by someone. Nothing says why.
function drawSluiceNotchWall(x, y) {
  drawSluiceWall(x, y);
  ctx.fillStyle = '#948a76';
  // Group of five
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 3 + i * 3, y + 12, 1, 8);
  // Group of six
  for (let i = 0; i < 6; i++) ctx.fillRect(x + 19 + i * 2, y + 12, 1, 8);
}

// Sealed-room floor — an old stain soaked into the slab joints. Black-brown,
// scrubbed once at the edges and given up on.
function drawSluiceBloodFloor(x, y) {
  drawSluiceFloor(x, y);
  ctx.fillStyle = '#38201c';
  ctx.fillRect(x +  8, y + 10, 14, 12);
  ctx.fillRect(x +  5, y + 14, 20,  6);
  ctx.fillRect(x + 12, y +  7,  8, 18);
  ctx.fillStyle = '#241410';
  ctx.fillRect(x + 11, y + 12,  9,  8);
  // Thin runs following the slab joints
  ctx.fillStyle = '#38201c';
  ctx.fillRect(x + 16, y + 22,  1,  7);
  ctx.fillRect(x +  6, y + 16,  1,  5);
}

// Sealed-room floor — a small journal lying against the wall, cover warped
// by damp, a strap keeping it shut.
function drawSluiceJournalFloor(x, y) {
  drawSluiceFloor(x, y);
  // Shadow under the book
  ctx.fillStyle = '#2c3834';
  ctx.fillRect(x + 9, y + 13, 15, 11);
  // Cover
  ctx.fillStyle = '#6a5638';
  ctx.fillRect(x + 8, y + 11, 14, 11);
  ctx.fillStyle = '#7a6644';
  ctx.fillRect(x + 9, y + 12, 12,  9);
  // Page edges peeking out
  ctx.fillStyle = '#b0a888';
  ctx.fillRect(x + 21, y + 13,  2,  8);
  // Strap
  ctx.fillStyle = '#3a2e1c';
  ctx.fillRect(x + 13, y + 11,  2, 11);
}

// The dream — featureless pure white. Both DREAM_FLOOR and DREAM_EDGE draw
// through this, so the walkable interior and the blocking boundary ring are
// indistinguishable: the dream simply ends where you can't walk any further.
function drawDreamVoid(x, y) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, TILE, TILE);
}

// Sealed-room exit — the gap the player came in through: sluice floor under a
// deep doorway shadow, reading as "the dark you arrived from".
function drawSluiceSecretExit(x, y) {
  drawSluiceFloor(x, y);
  ctx.fillStyle = 'rgba(10,12,10,0.55)';
  ctx.fillRect(x, y, TILE, 12);
  ctx.fillStyle = 'rgba(10,12,10,0.3)';
  ctx.fillRect(x, y + 12, TILE, 6);
}

// Drainage channel — dark murky standing water, slower shimmer than open water
function drawSluiceChannel(x, y) {
  const a = (tick >> 5) & 1;
  ctx.fillStyle = a ? '#1e2c1c' : '#222e20';
  ctx.fillRect(x, y, TILE, TILE);
  // Murky surface ripples
  ctx.fillStyle = a ? '#283424' : '#2c3828';
  ctx.fillRect(x +  3, y +  5, 10, 2);
  ctx.fillRect(x + 20, y + 13,  8, 2);
  ctx.fillRect(x +  8, y + 22, 14, 2);
  ctx.fillRect(x +  2, y + 28,  7, 2);
  // Algae/slime at edges
  ctx.fillStyle = '#1e3018';
  ctx.fillRect(x,      y,      TILE, 2);
  ctx.fillRect(x,      y,         2, TILE);
  ctx.fillRect(x + 30, y,         2, TILE);
}

// Access hatch in east Calwick reeds — iron-banded wooden cover with ring handle
function drawSluiceEntrance(x, y) {
  drawReeds(x, y);
  // Hatch frame
  ctx.fillStyle = '#3a3028';
  ctx.fillRect(x +  5, y +  6, 22, 18);
  // Hatch planks
  ctx.fillStyle = '#5a4828';
  ctx.fillRect(x +  6, y +  7, 20,  7);
  ctx.fillRect(x +  6, y + 16, 20,  7);
  // Iron bands
  ctx.fillStyle = '#484848';
  ctx.fillRect(x +  5, y + 13, 22,  3);
  ctx.fillRect(x +  5, y + 22, 22,  2);
  // Ring handle
  ctx.fillStyle = '#606060';
  ctx.fillRect(x + 14, y +  8,  4,  4);
  ctx.fillStyle = '#787878';
  ctx.fillRect(x + 15, y +  9,  2,  2);
  // Descent indicator
  ctx.fillStyle = '#a0c890';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25bc', x + 16, y + 5);
  ctx.textAlign = 'left';
}

// Ladder rungs ascending — exit tile back to east Calwick
function drawSluiceExit(x, y) {
  drawSluiceFloor(x, y);
  // Ladder rails
  ctx.fillStyle = '#686058';
  ctx.fillRect(x +  8, y +  2, 3, 28);
  ctx.fillRect(x + 21, y +  2, 3, 28);
  // Rungs
  ctx.fillStyle = '#787068';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(x + 8, y + 4 + i * 7, 16, 2);
  }
  // Ascent indicator
  ctx.fillStyle = '#a0c890';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25b2', x + 16, y + 30);
  ctx.textAlign = 'left';
}

// Each row marks a stand of wetland vegetation in world space. A patch can
// continue onto the next screen. Sprays only grow on passable fen ground,
// pads only on open water and old trees only on an existing tree footprint.
// Values are [screen X/Y, centre tile X/Y, horizontal/vertical radius].
const FEN_STANDS = {
  cotton: [
    [-16,-24,10,6,11,7], [-14,-23,6,8,10,5], [-15,-20,8,7,9,5],
    [-14,-18,8,6,18,8], [-12,-19,6,8,13,6], [-13,-17,5,2,9,5],
    [-11,-22,7,9,12,7], [-10,-15,2,10,8,4], [-8,-14,4,9,13,7],
    [-5,-18,7,5,10,6], [-2,-23,3,10,13,7], [-12,-12,2,14,12,6],
  ],
  iris: [
    [-8,-12,10,8,14,7], [-7,-10,9,4,13,8], [-6,-10,11,12,9,8],
    [-5,-9,8,9,10,6], [-4,-8,5,2,8,4], [-3,-11,6,6,9,6],
    [-14,-8,7,6,12,6], [-15,-10,4,4,8,8], [-13,-11,8,7,11,7],
    [-2,-14,11,10,9,5], [-5,-20,9,5,12,5], [-10,-23,13,8,10,5],
  ],
  rush: [
    [-16,-15,4,6,11,9], [-16,-12,10,6,9,8], [-14,-14,10,2,13,7],
    [-11,-13,11,3,12,5], [-10,-9,9,4,9,6], [-7,-15,10,6,9,4],
    [-5,-13,8,7,11,6], [-2,-9,10,5,12,8], [-1,-16,4,10,9,5],
    [-8,-16,3,7,9,6], [-9,-19,7,7,10,6], [-7,-23,6,6,12,8],
  ],
  lily: [
    [-14,-22,8,7,9,6], [-13,-22,3,3,7,4], [-11,-16,8,6,8,5],
    [-15,-16,9,7,6,5], [-14,-14,8,7,8,5], [-16,-12,13,7,7,6],
    [-5,-18,8,5,6,5], [-7,-23,8,7,7,4], [-2,-19,8,7,6,4],
  ],
  snag: [
    [-16,-24,10,6,1,1], [-15,-20,8,8,1,1], [-11,-16,8,7,1,1],
    [-15,-16,6,9,1,1], [-14,-14,10,2,1,1], [-15,-10,4,4,1,1],
    [-8,-14,4,9,1,1], [-9,-19,7,7,1,1], [-5,-18,7,5,1,1],
    [-7,-15,10,6,1,1], [-2,-14,11,10,1,1], [-2,-19,6,7,1,1],
  ],
};

function drawFenStands(chunk, map, ox, oy, left, top, right, bottom) {
  const rect = (colour,x,y,w,h) => { ctx.fillStyle = colour; ctx.fillRect(x,y,w,h); };
  for (const kind in FEN_STANDS) {
    for (const [cx,cy,i,j,rx,ry] of FEN_STANDS[kind]) {
      const u=(cx-chunk.chunkX)*COLS+i, v=(cy-chunk.chunkY)*ROWS+j;
      if (u+rx<left || u-rx>=right || v+ry<top || v-ry>=bottom) continue;
      for (let r=Math.max(top,v-ry); r<Math.min(bottom,v+ry+1); r++) {
        for (let c=Math.max(left,u-rx); c<Math.min(right,u+rx+1); c++) {
          const tile=map[r][c], x=ox+c*TILE, y=oy+r*TILE;
          const dx=c-u, dy=r-v;
          if (kind==='snag') {
            if (dx || dy || (tile!==TREE && tile!==TREE_IN_WATER)) continue;
            // Split silver trunks above a mossy root flare.
            if (tile===TREE_IN_WATER) drawWater(x,y);
            else rect('#293f31',x,y,32,32);
            rect('#152f2c',x+4,y+24,25,5);
            for (let h=0;h<7;h++) {
              const p=x+12+(h<4?h:7-h), q=y+22-3*h;
              rect('#453c30',p,q,8,5); rect('#b39e77',p+1,q,4,4);
              rect('#e1cea0',p+1,q,2,3);
              for (const side of [-1,1]) {
                const a=x+16+side*(3+h*2), b=y+15-h*2+(side<0?3:0);
                rect('#3b332d',a-2,b,4,4); rect('#d3b987',a-2,b,2,3);
                rect('#786945',a-2,y+21+h,4,2);
              }
            }
            rect('#e7d6ae',x+12,y+1,2,6); rect('#6e893e',x+9,y+22,11,4);
            rect('#a3af58',x+10,y+22,6,2);
            continue;
          }
          let h = Math.imul(dx+cx*17,377291) ^ Math.imul(dy+cy*13,92821);
          h = Math.imul(h ^ (h>>>16), 0x45d9f3b) >>> 0;
          const d = (dx/rx)**2 + ((dy-.28*dx)/ry)**2;
          if (d > .45+(h%61)/100 || h%5<2) continue;
          if (kind==='lily') {
            if (tile!==WATER) continue;
            for (let k=0;k<1+(h%3);k++) {
              const a=x+2+((h>>>(4*k))%18), b=y+6+((h>>>(6*k+2))%21);
              rect('#25413a',a,b,11,5); rect('#689353',a+1,b-1,9,5);
              rect('#95ac69',a+2,b-1,5,2);
              if (!k && h%3===1) {
                rect('#e7af9f',a+2,b-4,7,4); rect('#fff0c5',a+4,b-6,3,5);
              }
            }
          } else if (tile===REEDS || tile===DEEP_REEDS || tile===GRASS || tile===BASIN_MUD) {
            const cotton=kind==='cotton', rush=kind==='rush';
            for (let k=0;k<1+((h>>>12)%3);k++) {
              const a=x+3+((h>>>(k*7))%25), b=y+5+((h>>>(k*7+3))%16);
              rect('#24432e',a,b+1,3,11); rect('#a0b05a',a,b,1,10);
              rect('#779648',a-2,b+5,2,3); rect('#85a453',a+1,b+7,2,2);
              rect(cotton?'#bdaf86':rush?'#833b23':'#564276',a-2,b-1,5,4);
              rect(cotton?'#fff5cd':rush?'#d37932':'#bb91db',a-1,b-4,3,5);
              rect(cotton?'#fffce8':rush?'#ffbf4c':'#f5dd91',a-2,b-2,rush?2:4,2);
              if (!rush && !cotton) rect('#9570bd',a+2,b-3,2,5);
            }
          }
        }
      }
    }
  }
}

// Fen tussocks grow in loose clumps. World tile coordinates keep the same
// seed heads and pools underfoot in both continuous and fixed-screen views.
function drawFenGround(id, x, y, seed) {
  const dense = id === DEEP_REEDS, mud = id === BASIN_MUD, grass = id === GRASS;
  ctx.fillStyle = mud ? '#685a3d' : grass ? '#516a3a' : dense ? '#30472e' : '#405836';
  ctx.fillRect(x,y,TILE,TILE);

  // Broken patches of wet peat. Keep the blue of impassable open water clear.
  for (let i=0; i<3; i++) {
    const bits = seed >>> (i * 7);
    const px = x + 2 + (bits & 15), py = y + i*9 + 1 + (bits >> 4 & 3);
    ctx.fillStyle = mud ? '#514633' : grass ? '#405831' : '#273e30';
    ctx.fillRect(px-2,py+2,15,3);
    ctx.fillRect(px+2,py,8,7);
    if (!grass && (bits & 64)) {
      ctx.fillStyle = mud ? '#4a5140' : '#365553';
      ctx.fillRect(px,py+2,12,3);
      ctx.fillStyle = '#7f9e80';
      ctx.fillRect(px+4,py+2,6,1);
    }
  }

  const stalks = (dense ? 7 : mud ? 0 : grass ? 2 : 5) + (seed >>> 8 & 1);
  const shift = seed >>> 1 & 3;
  for (let i=0; i<stalks; i++) {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    const px = x + 2 + ((i+shift)%4)*7 + (seed >>> 18 & 3);
    const foot = y + 13 + (i<4 ? 0 : 8) + (seed >>> 21 & 7);
    const height = (grass || mud ? 3 : dense ? 11 : 7) + (seed >>> 25 & 7);
    const top = Math.max(y+1, foot-height);
    ctx.fillStyle = '#243b26';
    ctx.fillRect(px-2,foot,6,2);
    ctx.fillStyle = dense ? '#637c3c' : '#779449';
    ctx.fillRect(px,top,2,foot-top);
    ctx.fillRect(px-2,foot-4,2,3);
    ctx.fillRect(px+2,foot-6,2,4);
    if (dense) ctx.fillRect(px-1,top+4,1,foot-top-3);
    ctx.fillStyle = (seed & 256) ? '#a4ad58' : '#92ac5e';
    ctx.fillRect(px,top,1,foot-top-2);
    if (!grass && !mud && (seed >>> 29) < 2) {
      ctx.fillStyle = '#916336';
      ctx.fillRect(px-1,top-1,3,4);
      ctx.fillStyle = '#d6a858';
      ctx.fillRect(px-1,top-1,2,2);
    }
  }
}

// Wetland reeds — dark muddy base with vertical reed stalks and seed heads
function drawReeds(x, y) {
  ctx.fillStyle = '#384e2c';
  ctx.fillRect(x, y, TILE, TILE);
  // Reed stalks
  ctx.fillStyle = '#6a8848';
  ctx.fillRect(x +  4, y +  2, 2, 22);
  ctx.fillRect(x + 11, y +  6, 2, 20);
  ctx.fillRect(x + 19, y +  1, 2, 24);
  ctx.fillRect(x + 26, y +  5, 2, 18);
  // Lit side of stalk
  ctx.fillStyle = '#7aaa54';
  ctx.fillRect(x +  4, y +  6, 1, 16);
  ctx.fillRect(x + 19, y +  5, 1, 18);
  // Seed heads
  ctx.fillStyle = '#8a7040';
  ctx.fillRect(x +  3, y +  1, 4, 3);
  ctx.fillRect(x + 10, y +  4, 4, 3);
  ctx.fillRect(x + 18, y,      4, 3);
  ctx.fillRect(x + 25, y +  3, 4, 3);
  // Muddy ground patches
  ctx.fillStyle = '#253620';
  ctx.fillRect(x +  8, y + 20, 5, 4);
  ctx.fillRect(x + 20, y + 26, 6, 4);
}

// Dense unmanaged reeds: the same wetland family as REEDS, with a darker water-
// logged base and enough overlapping stalks to read clearly as impassable growth.
function drawDeepReeds(x, y) {
  ctx.fillStyle = '#263b28';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = '#4f6e3b';
  for (let i = 0; i < 8; i++) {
    const sx = x + 2 + i * 4;
    const top = y + (i % 3) * 3;
    ctx.fillRect(sx, top, 2, 28 - (i % 2) * 3);
  }
  ctx.fillStyle = '#71834a';
  ctx.fillRect(x + 3, y + 1, 4, 3);
  ctx.fillRect(x + 11, y + 4, 4, 3);
  ctx.fillRect(x + 19, y + 2, 4, 3);
  ctx.fillRect(x + 27, y + 5, 3, 3);
  ctx.fillStyle = '#182a24';
  ctx.fillRect(x, y + 27, TILE, 5);
}

// Drought-cracked wetland mud — marsh floor that used to be underwater and
// isn't anymore. Deliberately not GRASS, but still ordinary walkable,
// encounter-eligible wilderness terrain (see TILE_PROPERTIES in tiles.js).
function drawBasinMud(x, y) {
  ctx.fillStyle = '#6a5c40';
  ctx.fillRect(x, y, TILE, TILE);
  // Lighter, drier patches — uneven drying
  ctx.fillStyle = '#786848';
  ctx.fillRect(x +  2, y +  3, 12, 10);
  ctx.fillRect(x + 17, y + 16, 13, 11);
  // Crack lines — irregular, branching, the classic drought-mud pattern
  ctx.fillStyle = '#3e3424';
  ctx.fillRect(x +  6, y,      2, 13);
  ctx.fillRect(x +  6, y + 11,  9, 2);
  ctx.fillRect(x + 13, y +  4, 2, 10);
  ctx.fillRect(x + 20, y + 14, 2, 18);
  ctx.fillRect(x + 20, y + 20,  9, 2);
  ctx.fillRect(x + 26, y + 18, 2, 8);
  ctx.fillRect(x,      y + 24, 10, 2);
  // A few wilted, colourless reed stubs — what's left after the water dropped
  ctx.fillStyle = '#4a4230';
  ctx.fillRect(x + 24, y +  3, 1, 8);
  ctx.fillRect(x + 28, y +  6, 1, 6);
  ctx.fillRect(x +  2, y + 18, 1, 7);
}

// Exposed, dried lakebed rock — walkable encounter terrain despite not being grass,
// distinct from BASIN_MUD (this is bare stone, not cracked silt).
function drawExposedStone(x, y) {
  ctx.fillStyle = '#8c8678';
  ctx.fillRect(x, y, TILE, TILE);
  // Flatter, paler stone slabs
  ctx.fillStyle = '#9c968a';
  ctx.fillRect(x +  3, y +  4, 14, 9);
  ctx.fillRect(x + 16, y + 15, 12, 10);
  ctx.fillStyle = '#a8a296';
  ctx.fillRect(x +  4, y +  5, 10, 5);
  ctx.fillRect(x + 18, y + 16,  8, 5);
  // Shadow seams between slabs
  ctx.fillStyle = '#605a4e';
  ctx.fillRect(x +  2, y + 13,  16, 2);
  ctx.fillRect(x + 15, y + 14,  2, 12);
  ctx.fillRect(x,      y + 25, 12, 2);
  // Waterline mineral staining — pale, chalky, left behind as the lake dropped
  ctx.fillStyle = 'rgba(210,206,190,0.35)';
  ctx.fillRect(x + 20, y +  2, 9, 3);
  ctx.fillRect(x +  1, y + 20, 8, 3);
}

// Loose shingle/gravel — the moraine ridge's drier ground and the Valmere
// shoreline's beach texture. Walkable, like EXPOSED_STONE, but reads as
// smaller loose rounded pebbles rather than bare slab rock.
// Cool, rounded wave-washed cobbles, distinct from the inland gravel's ochre grit.
// Fixed pixel geometry: independent of camera position, time and gameplay RNG.
function drawRockyBeach(x, y) {
  ctx.fillStyle = '#777e7b'; ctx.fillRect(x, y, TILE, TILE);
  const stones = [[2,2,8,5],[14,1,6,4],[24,4,6,5],[8,10,7,5],
    [19,13,9,5],[1,19,6,5],[11,23,8,6],[25,25,5,4]];
  for (let i=0;i<stones.length;i++) {
    const [a,b,w,h]=stones[i];
    ctx.fillStyle='#525e60'; ctx.fillRect(x+a,y+b+1,w,h);
    ctx.fillStyle=i%3===0?'#afb6ad':'#949f9d'; ctx.fillRect(x+a+1,y+b,w-2,h-1);
    ctx.fillStyle='#c1c5b8'; ctx.fillRect(x+a+2,y+b,Math.max(2,w-4),1);
  }
  ctx.fillStyle='#606c6c'; ctx.fillRect(x+3,y+12,2,2); ctx.fillRect(x+23,y+21,2,2);
}

function drawGravelBar(x, y) {
  ctx.fillStyle = '#9a9184';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = '#aba290';
  ctx.fillRect(x +  2, y +  2, 5, 4);
  ctx.fillRect(x + 10, y +  5, 4, 4);
  ctx.fillRect(x + 18, y +  2, 5, 3);
  ctx.fillRect(x + 25, y +  7, 4, 4);
  ctx.fillRect(x +  5, y + 12, 4, 3);
  ctx.fillRect(x + 14, y + 14, 5, 4);
  ctx.fillRect(x + 23, y + 15, 4, 3);
  ctx.fillRect(x +  2, y + 20, 5, 4);
  ctx.fillRect(x + 11, y + 22, 4, 3);
  ctx.fillRect(x + 20, y + 23, 5, 4);
  ctx.fillRect(x + 27, y + 21, 3, 4);
  ctx.fillStyle = '#6e685c';
  ctx.fillRect(x +  7, y +  3, 2, 2);
  ctx.fillRect(x + 16, y +  8, 2, 2);
  ctx.fillRect(x + 24, y + 12, 2, 2);
  ctx.fillRect(x +  9, y + 18, 2, 2);
  ctx.fillRect(x + 19, y + 19, 2, 2);
}

// Beached driftwood — impassable, decorative, Valmere shoreline debris.
// Sits on an exposed-ground base, the way FENCE_POST sits on GRASS.
function drawDriftwood(x, y) {
  drawExposedStone(x, y);
  ctx.fillStyle = '#4a382a';
  ctx.save();
  ctx.translate(x + 16, y + 16);
  ctx.rotate(-0.35);
  ctx.fillRect(-14, -3, 26, 5);
  ctx.restore();
  ctx.fillStyle = '#5c4836';
  ctx.save();
  ctx.translate(x + 18, y + 20);
  ctx.rotate(0.5);
  ctx.fillRect(-10, -2, 18, 4);
  ctx.restore();
  ctx.fillStyle = '#342a20';
  ctx.fillRect(x + 4, y + 10, 3, 3);
  ctx.fillRect(x + 25, y + 22, 3, 3);
}

// A small boat, beached by dropping water on exposed mud or a dry drainage
// cut — a drought signal, not a dock. Impassable, decorative.
function drawStrandedBoat(x, y) {
  drawBasinMud(x, y);
  ctx.fillStyle = '#5a4432';
  ctx.save();
  ctx.translate(x + 16, y + 17);
  ctx.rotate(0.18);
  ctx.beginPath();
  ctx.moveTo(-13, 4);
  ctx.lineTo(-9, -4);
  ctx.lineTo(9, -4);
  ctx.lineTo(13, 4);
  ctx.lineTo(-13, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6e573f';
  ctx.fillRect(-8, -4, 16, 3);
  ctx.restore();
}

// Old fence post, half-swallowed by silt — impassable, decorative. What's
// left of a farm/pasture boundary from before the basin started drying out
// and reclaiming this ground.
function drawFencePost(x, y) {
  drawGrass(x, y);
  // Silt drift piled at the base
  ctx.fillStyle = '#6a5c40';
  ctx.beginPath();
  ctx.ellipse(x + TILE / 2, y + TILE - 6, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The post itself — weathered grey wood, slightly off true (leaning)
  ctx.fillStyle = '#5a5248';
  ctx.fillRect(x + 13, y + 4, 6, TILE - 10);
  ctx.fillStyle = '#6e6458';
  ctx.fillRect(x + 14, y + 4, 2, TILE - 10);
  // Split/weathered top
  ctx.fillStyle = '#3e382e';
  ctx.fillRect(x + 12, y + 3, 8, 3);
  // A snapped-off crossbar stub — this used to be an actual fence
  ctx.fillStyle = '#544c40';
  ctx.fillRect(x + 19, y + 10, 6, 3);
}

// North/south world transition between the Silt Flats and the Badlands
// (NORTH_BASIN_W_MAP) \u2014 bare ground on both sides, not a maintained road,
// so this uses drawGrass() as its base rather than the MAP-style
// drawPath() transitions.
function drawNorthBasinWExit(x, y) {
  drawGrass(x, y);
  ctx.fillStyle = 'rgba(150, 140, 100, 0.25)';
  ctx.fillRect(x, y, TILE, 12);
  ctx.fillStyle = '#c8c0a0';
  ctx.font = 'bold 8px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25b2', x + 16, y + 10);
  ctx.textAlign = 'left';
}

function drawNorthBasinWEntrance(x, y) {
  drawGrass(x, y);
  ctx.fillStyle = 'rgba(150, 140, 100, 0.25)';
  ctx.fillRect(x, y + 20, TILE, 12);
  ctx.fillStyle = '#c8c0a0';
  ctx.font = 'bold 8px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25bc', x + 16, y + 28);
  ctx.textAlign = 'left';
}

// Abandoned trapper's hut \u2014 impassable, decorative, no interior (the North
// Basin is still a skeleton pass; no enterable buildings yet). Rougher and
// smaller than drawFarmHouse(): plank walls instead of proper thatch, a
// lean-to roof, a pelt stretched to dry, and a cold, unused chimney.
function drawTrapperHut(x, y) {
  drawBasinMud(x, y);
  // Walls \u2014 rough, mismatched planks
  ctx.fillStyle = '#5a4a38';
  ctx.fillRect(x + 3, y + 13, 22, 16);
  ctx.fillStyle = '#4e4030';
  ctx.fillRect(x +  5, y + 17, 5, 2);
  ctx.fillRect(x + 14, y + 22, 6, 2);
  ctx.fillRect(x + 21, y + 15, 3, 2);
  // Door \u2014 plain, off-centre, no window (this isn't a home to invite anyone into)
  ctx.fillStyle = '#241c14';
  ctx.fillRect(x + 15, y + 20, 6, 9);
  ctx.fillStyle = '#443628';
  ctx.fillRect(x + 14, y + 18, 8, 3);
  // Lean-to roof \u2014 single sloped plane, not a proper peak
  ctx.fillStyle = '#3a2e20';
  ctx.fillRect(x +  1, y +  9, 26, 4);
  ctx.fillStyle = '#4a3c2c';
  ctx.fillRect(x +  4, y +  6, 20, 4);
  ctx.fillStyle = '#584838';
  ctx.fillRect(x +  8, y +  3, 12, 4);
  // Cold chimney \u2014 no smoke; nobody's home
  ctx.fillStyle = '#605850';
  ctx.fillRect(x + 22, y + 2, 4, 8);
  // A pelt stretched to dry against the wall
  ctx.fillStyle = '#8a7050';
  ctx.fillRect(x - 1, y + 14, 5, 12);
  ctx.fillStyle = '#6e5a40';
  ctx.fillRect(x,     y + 17, 3, 3);
  ctx.fillRect(x + 1, y + 22, 2, 2);
}

// Right-edge world transition — road continues east into MAP2
function drawMap2Exit(x, y) {
  drawPath(x, y);
  // Green shimmer on the right edge
  ctx.fillStyle = 'rgba(80, 200, 100, 0.22)';
  ctx.fillRect(x + 20, y, 12, TILE);
  // Rightward arrow hint
  ctx.fillStyle = '#a0d880';
  ctx.font = 'bold 8px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25ba', x + 27, y + 20);
  ctx.textAlign = 'left';
}

// Left-edge world transition — road re-enters MAP from MAP2
function drawMap2Entrance(x, y) {
  drawPath(x, y);
  // Green shimmer on the left edge
  ctx.fillStyle = 'rgba(80, 200, 100, 0.22)';
  ctx.fillRect(x, y, 12, TILE);
  // Leftward arrow hint
  ctx.fillStyle = '#a0d880';
  ctx.font = 'bold 8px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25c4', x + 5, y + 20);
  ctx.textAlign = 'left';
}

// Right-edge world transition — road continues east from MAP2 into MAP3
function drawMap3Exit(x, y) {
  drawPath(x, y);
  ctx.fillStyle = 'rgba(80, 200, 100, 0.22)';
  ctx.fillRect(x + 20, y, 12, TILE);
  ctx.fillStyle = '#a0d880';
  ctx.font = 'bold 8px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25ba', x + 27, y + 20);
  ctx.textAlign = 'left';
}

// Left-edge world transition — road re-enters MAP2 from MAP3
function drawMap3Entrance(x, y) {
  drawPath(x, y);
  ctx.fillStyle = 'rgba(80, 200, 100, 0.22)';
  ctx.fillRect(x, y, 12, TILE);
  ctx.fillStyle = '#a0d880';
  ctx.font = 'bold 8px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25c4', x + 5, y + 20);
  ctx.textAlign = 'left';
}

// Top-edge world transition — road continues north into MAP_N1 (or MAP_N2)
function drawNorthExitTile(x, y) {
  drawPath(x, y);
  // Green shimmer on the top edge
  ctx.fillStyle = 'rgba(80, 200, 100, 0.22)';
  ctx.fillRect(x, y, TILE, 12);
  // Upward arrow hint
  ctx.fillStyle = '#a0d880';
  ctx.font = 'bold 8px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25b2', x + 16, y + 10);
  ctx.textAlign = 'left';
}

// Bottom-edge world transition — road re-enters from the north (MAP_N1 or MAP_N2 south edge)
function drawNorthEntranceTile(x, y) {
  drawPath(x, y);
  // Green shimmer on the bottom edge
  ctx.fillStyle = 'rgba(80, 200, 100, 0.22)';
  ctx.fillRect(x, y + 20, TILE, 12);
  // Downward arrow hint
  ctx.fillStyle = '#a0d880';
  ctx.font = 'bold 8px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25bc', x + 16, y + 28);
  ctx.textAlign = 'left';
}

// East gateway in main town's right wall — passage leading to east Calwick
function drawEastEntrance(x, y) {
  drawTownFloor(x, y);
  // Gate pillars at top and bottom (wall continues either side)
  ctx.fillStyle = '#9a7050';
  ctx.fillRect(x, y,      TILE, 6);
  ctx.fillRect(x, y + 26, TILE, 6);
  // Lintel strip on the right edge
  ctx.fillStyle = '#b09060';
  ctx.fillRect(x + 26, y + 4, 6, 24);
  // Warm amber glow — matches town entrance style
  ctx.fillStyle = 'rgba(200, 150, 50, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 14, y + 16, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Directional arrow
  ctx.fillStyle = '#e8c880';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25ba', x + 16, y + 20);
  ctx.textAlign = 'left';
}

// Pub/inn table — overlay drawn on top of the floor tile.
// tx, ty = tile top-left corner (floor already rendered beneath).
function drawTable(tx, ty) {
  // Drop shadow on floor
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(tx + 16, ty + 27, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Table top surface (leaves floor visible at top of tile)
  ctx.fillStyle = '#7a4a22';
  ctx.fillRect(tx + 6, ty + 12, 20, 8);
  // Highlight along top edge
  ctx.fillStyle = '#9a6a38';
  ctx.fillRect(tx + 6, ty + 12, 20, 2);
  // Front face — gives the table depth/thickness
  ctx.fillStyle = '#4a2a10';
  ctx.fillRect(tx + 6, ty + 19, 20, 5);
  // Legs
  ctx.fillStyle = '#3a2008';
  ctx.fillRect(tx + 7,  ty + 22, 3, 6);
  ctx.fillRect(tx + 22, ty + 22, 3, 6);
}

// Draws all inn tables as overlays over the already-rendered floor.
function drawInnTables() {
  for (const t of INN_TABLES) {
    drawTable(Math.round(t.x) - 16, Math.round(t.y) - 16);
  }
}


// West-facing gateway in main town's left wall — passage leading to west Calwick
function drawWestEntrance(x, y) {
  drawTownFloor(x, y);
  // Gate pillars at top and bottom
  ctx.fillStyle = '#9a7050';
  ctx.fillRect(x, y,      TILE, 6);
  ctx.fillRect(x, y + 26, TILE, 6);
  // Lintel strip on the left edge
  ctx.fillStyle = '#b09060';
  ctx.fillRect(x, y + 4, 6, 24);
  // Amber glow
  ctx.fillStyle = 'rgba(200, 150, 50, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 18, y + 16, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Directional arrow pointing left
  ctx.fillStyle = '#e8c880';
  ctx.font = 'bold 7px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('\u25c4', x + 16, y + 20);
  ctx.textAlign = 'left';
}

// East-facing gateway in west Calwick's right wall — passage back to main town
function drawWestExit(x, y) {
  drawTownFloor(x, y);
  // Gate pillars
  ctx.fillStyle = '#9a7050';
  ctx.fillRect(x, y,      TILE, 6);
  ctx.fillRect(x, y + 26, TILE, 6);
  // Lintel on right edge
  ctx.fillStyle = '#b09060';
  ctx.fillRect(x + 26, y + 4, 6, 24);
  // Green glow — return to central town
  ctx.fillStyle = 'rgba(80, 200, 100, 0.20)';
  ctx.beginPath();
  ctx.ellipse(x + 14, y + 16, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

// West-facing gateway in east Calwick's left wall — passage back to main town
function drawEastExit(x, y) {
  drawTownFloor(x, y);
  // Gate pillars
  ctx.fillStyle = '#9a7050';
  ctx.fillRect(x, y,      TILE, 6);
  ctx.fillRect(x, y + 26, TILE, 6);
  // Lintel on left edge
  ctx.fillStyle = '#b09060';
  ctx.fillRect(x, y + 4, 6, 24);
  // Green glow — matches town exit style
  ctx.fillStyle = 'rgba(80, 200, 100, 0.20)';
  ctx.beginPath();
  ctx.ellipse(x + 18, y + 16, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ─── The Upper Reach: the standing doorframe + the Sunken Gallery ────────────

// A freestanding stone doorframe on the drained bed, attached to nothing.
// The opening is pure black regardless of the light — that IS the tell, the
// only one it gets. Drawn over the same mud as everything around it.
function drawChamberDoor(x, y) {
  drawBasinMud(x, y);
  // Uprights and lintel — pale grey masonry, cleaner than anything this far
  // out has a right to be
  ctx.fillStyle = '#9a968c';
  ctx.fillRect(x + 4,  y + 2, 5, 30);   // left upright
  ctx.fillRect(x + 23, y + 2, 5, 30);   // right upright
  ctx.fillRect(x + 4,  y,     24, 5);   // lintel
  // Face shading
  ctx.fillStyle = '#7e7a70';
  ctx.fillRect(x + 7,  y + 5, 2, 27);
  ctx.fillRect(x + 26, y + 5, 2, 27);
  // The opening — black, flat, no depth cue at all
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 9, y + 5, 14, 27);
}

// The unmarked chamber: floor and wall are almost the same surface. Flat
// bone-grey with no texture, no seams, no grain — the room gives the eye
// nothing to hold. The wall is barely darker so geometry stays readable.
function drawChamberFloor(x, y) {
  ctx.fillStyle = '#c9c5bc';
  ctx.fillRect(x, y, TILE, TILE);
}

function drawChamberWall(x, y) {
  ctx.fillStyle = '#b4b0a7';
  ctx.fillRect(x, y, TILE, TILE);
}

// The threshold out — the one interruption in the room: a doorway of the
// same black as the frame outside, set flush in the south wall.
function drawChamberExit(x, y) {
  drawChamberWall(x, y);
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 8, y + 4, 16, 28);
  // Thin pale reveal around the opening
  ctx.fillStyle = '#d6d2c9';
  ctx.fillRect(x + 6,  y + 2, 2, 30);
  ctx.fillRect(x + 24, y + 2, 2, 30);
  ctx.fillRect(x + 6,  y + 2, 20, 2);
}

// The drought-exposed stairhead: cut stone steps descending into the bed,
// still dark and wet below the third step. Set in its EXPOSED_STONE apron.
function drawSunkenStair(x, y) {
  drawExposedStone(x, y);
  // Stair shaft
  ctx.fillStyle = '#3a362c';
  ctx.fillRect(x + 5, y + 5, 22, 22);
  // Descending steps, darker with depth — the water line is still down there
  ctx.fillStyle = '#6a665a';
  ctx.fillRect(x + 5,  y + 5,  22, 5);
  ctx.fillStyle = '#4e4a40';
  ctx.fillRect(x + 7,  y + 10, 18, 5);
  ctx.fillStyle = '#34302a';
  ctx.fillRect(x + 9,  y + 15, 14, 5);
  ctx.fillStyle = '#1c1a16';
  ctx.fillRect(x + 11, y + 20, 10, 7);
  // Wet sheen on the lowest visible step
  ctx.fillStyle = '#2c3438';
  ctx.fillRect(x + 11, y + 25, 10, 2);
}

// Sunken Gallery floor — stone flags under a film of silt. Recently
// underwater: everything has the same waterlogged grey-green cast.
function drawGalleryFloor(x, y) {
  ctx.fillStyle = '#4c5248';
  ctx.fillRect(x, y, TILE, TILE);
  // Flag seams
  ctx.fillStyle = '#3c4238';
  ctx.fillRect(x, y + 15, TILE, 2);
  ctx.fillRect(x + 15, y, 2, TILE);
  // Silt film patches — paler, dried in curls
  ctx.fillStyle = '#5e6252';
  ctx.fillRect(x + 3,  y + 3,  9, 7);
  ctx.fillRect(x + 20, y + 20, 9, 8);
  // Damp pooling in the seam corners
  ctx.fillStyle = '#343c3c';
  ctx.fillRect(x + 13, y + 13, 6, 6);
}

// Sunken Gallery wall — dark masonry with a pale mineral waterline band
// near the top: the room remembers exactly how full it was.
function drawGalleryWall(x, y) {
  ctx.fillStyle = '#2e332e';
  ctx.fillRect(x, y, TILE, TILE);
  // Block courses
  ctx.fillStyle = '#262b26';
  ctx.fillRect(x, y + 10, TILE, 2);
  ctx.fillRect(x, y + 21, TILE, 2);
  ctx.fillRect(x + 15, y, 2, 10);
  ctx.fillRect(x + 7,  y + 12, 2, 9);
  ctx.fillRect(x + 22, y + 23, 2, 9);
  // The waterline band — chalky mineral crust, dead level
  ctx.fillStyle = '#8a8f80';
  ctx.fillRect(x, y + 6, TILE, 3);
}

// Stair back up to the Upper Reach — daylight falling down the shaft.
function drawGalleryStairUp(x, y) {
  drawGalleryFloor(x, y);
  ctx.fillStyle = '#181c18';
  ctx.fillRect(x + 5, y + 5, 22, 22);
  // Ascending steps, lighter with height
  ctx.fillStyle = '#3e443e';
  ctx.fillRect(x + 5,  y + 22, 22, 5);
  ctx.fillStyle = '#565c50';
  ctx.fillRect(x + 7,  y + 17, 18, 5);
  ctx.fillStyle = '#787c68';
  ctx.fillRect(x + 9,  y + 12, 14, 5);
  ctx.fillStyle = '#a8a890';
  ctx.fillRect(x + 11, y + 7,  10, 5);
}

// Temple shallows — the old gallery floor under a hand's-depth of standing
// water. Same flagged stone as GALLERY_FLOOR, drowned under a green-grey sheen
// with a couple of still reflections. Walkable and encounter-eligible: this is
// what floods the ceremonial rooms without walling them off.
function drawTempleShallows(x, y) {
  ctx.fillStyle = '#3f4a4a';
  ctx.fillRect(x, y, TILE, TILE);
  // submerged flag seams, blurred darker
  ctx.fillStyle = '#333e3e';
  ctx.fillRect(x, y + 15, TILE, 2);
  ctx.fillRect(x + 15, y, 2, TILE);
  // standing-water sheen over the whole tile
  ctx.fillStyle = 'rgba(84,126,132,0.42)';
  ctx.fillRect(x, y, TILE, TILE);
  // pale reflection glints
  ctx.fillStyle = 'rgba(150,178,182,0.32)';
  ctx.fillRect(x + 5,  y + 8,  8, 2);
  ctx.fillRect(x + 19, y + 22, 7, 2);
}

// Temple carving — masonry worked with relief. Same dark block as GALLERY_WALL,
// its face recessed into a panel and cut with a row of small standing figures,
// crossed by the same dead-level mineral waterline crust. Blocking; the scene
// itself is carried by MAP_FEATURES text where one is inspectable.
function drawTempleCarving(x, y) {
  ctx.fillStyle = '#2e332e';
  ctx.fillRect(x, y, TILE, TILE);
  // sunk panel
  ctx.fillStyle = '#272c27';
  ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
  // relief figures — three small standing forms with heads
  ctx.fillStyle = '#3c4239';
  for (const fx of [6, 14, 22]) {
    ctx.fillRect(x + fx, y + 9, 3, 12);
    ctx.fillRect(x + fx, y + 6, 3, 3);
  }
  // waterline crust across the carving
  ctx.fillStyle = 'rgba(127,133,118,0.6)';
  ctx.fillRect(x, y + 6, TILE, 2);
}

// Roddon silt — the raised bed of a long-dead creek. Firm, pale, and dry:
// no cracking (that's BASIN_MUD's drought look elsewhere), just a smooth
// silty crown with faint mineral banding and a scatter of small pale
// pebbles washed up when the creek still ran. Deliberately warmer and
// paler than the peat around it, so the ridge reads at a glance.
function drawRoddonSilt(x, y) {
  ctx.fillStyle = '#a89878';
  ctx.fillRect(x, y, TILE, TILE);
  // Faint banding — old sediment layers, laid down when the creek still ran
  ctx.fillStyle = '#b8a888';
  ctx.fillRect(x,      y +  9, TILE, 3);
  ctx.fillRect(x,      y + 21, TILE, 3);
  ctx.fillStyle = '#988868';
  ctx.fillRect(x,      y + 16, TILE, 2);
  // Scattered pale pebbles — small, washed smooth
  ctx.fillStyle = '#c8bc9c';
  ctx.fillRect(x +  5, y +  4, 3, 3);
  ctx.fillRect(x + 22, y +  7, 3, 2);
  ctx.fillRect(x + 13, y + 24, 3, 3);
  ctx.fillRect(x + 26, y + 19, 2, 3);
  // A darker fleck or two — a little peat still worked into the surface
  ctx.fillStyle = '#6c604a';
  ctx.fillRect(x +  9, y + 13, 2, 2);
  ctx.fillRect(x + 20, y + 27, 2, 2);
}

// ─── Calwick flavor-pass props ────────────────────────────────────────────────
// Small walkable decorative props at each inspectable's exact interaction
// coordinate (see tiles.js's header comment on CHARTER_STONE for why these
// are new tiles rather than an overlay system).

// Waist-high boundary stone, TOWN_MAP west road. Squat grey stone block,
// re-cut face suggested by faint inscribed lines, on the ordinary street.
function drawCharterStone(x, y) {
  drawTownFloor(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 27, 9, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone body
  ctx.fillStyle = '#8a8880';
  ctx.fillRect(x + 9, y + 10, 14, 17);
  // Lit top face
  ctx.fillStyle = '#a4a298';
  ctx.fillRect(x + 9, y + 10, 14, 4);
  // Shadowed side
  ctx.fillStyle = '#706e66';
  ctx.fillRect(x + 20, y + 10, 3, 17);
  // Faint re-cut inscription lines
  ctx.fillStyle = '#5c5a52';
  ctx.fillRect(x + 12, y + 17, 8, 1);
  ctx.fillRect(x + 12, y + 20, 6, 1);
  ctx.fillRect(x + 12, y + 23, 7, 1);
}

// Broad stone-lipped cistern tank, TOWN_MAP south lane. Viewed from above:
// a stone rim ring around dark, still water.
function drawCistern(x, y) {
  drawTownFloor(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 18, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone rim
  ctx.fillStyle = '#8a8880';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a4a298';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 15, 14, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Water surface, well below the rim (matches the inspect text)
  ctx.fillStyle = '#3a4a54';
  ctx.beginPath();
  ctx.ellipse(x + 16, y + 16, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4c5c66';
  ctx.beginPath();
  ctx.ellipse(x + 14, y + 15, 4, 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Numbered measuring stave, EAST_TOWN_MAP reed bed. Tall thin post with
// painted tick marks and a small tin reading plate near the top.
function drawWaterGauge(x, y) {
  drawReeds(x, y);
  // Post
  ctx.fillStyle = '#6a5c44';
  ctx.fillRect(x + 14, y + 4, 4, 25);
  ctx.fillStyle = '#7c6c50';
  ctx.fillRect(x + 14, y + 4, 2, 25);
  // Painted number ticks, dense near the base (the "readings" line)
  ctx.fillStyle = '#d8c878';
  ctx.fillRect(x + 12, y + 10, 8, 1);
  ctx.fillRect(x + 12, y + 15, 8, 1);
  ctx.fillRect(x + 12, y + 20, 8, 1);
  ctx.fillRect(x + 12, y + 25, 8, 1);
  // Small tin reading plate
  ctx.fillStyle = '#9a9488';
  ctx.fillRect(x + 17, y + 6, 6, 5);
}

// Reed-cutters' drying rack, EAST_TOWN_MAP grass. Two uprights, a
// crossbar, and hanging bound bundles (half the pegs empty, per the text).
function drawReedRack(x, y) {
  drawGrass(x, y);
  // Uprights
  ctx.fillStyle = '#5a4c34';
  ctx.fillRect(x + 5,  y + 6, 3, 22);
  ctx.fillRect(x + 24, y + 6, 3, 22);
  // Crossbar
  ctx.fillStyle = '#6a5c40';
  ctx.fillRect(x + 5, y + 6, 22, 3);
  // Hanging bundles — thin, sparse (this season's row is short)
  ctx.fillStyle = '#a89858';
  ctx.fillRect(x + 9,  y + 9, 3, 12);
  ctx.fillRect(x + 20, y + 9, 3, 9);
  ctx.fillStyle = '#8a7c48';
  ctx.fillRect(x + 9,  y + 18, 3, 3);
  ctx.fillRect(x + 20, y + 15, 3, 3);
}

// Framed tenant notice, APARTMENT_CORRIDOR_MAP. Small glass-fronted frame
// with a hint of pinned paper — deliberately not NOTICE_BOARD's freestanding
// outdoor post-and-board (see tiles.js).
function drawAptNotice(x, y) {
  drawInteriorFloor(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x + 8, y + 21, 16, 3);
  // Frame
  ctx.fillStyle = '#4a3c28';
  ctx.fillRect(x + 8, y + 7, 16, 14);
  // Fogged glass
  ctx.fillStyle = 'rgba(200,204,196,0.55)';
  ctx.fillRect(x + 10, y + 9, 12, 10);
  // Paper inside, just visible through the fog
  ctx.fillStyle = 'rgba(232,224,200,0.65)';
  ctx.fillRect(x + 12, y + 11, 8, 6);
}

// Draws a rectangular tile map by dispatching each tile through drawTile(), in
// row-major order (top-to-bottom, left-to-right) — the extracted, parameterized
// form of render()'s former inline activeMap loop.
//
//   map           the tile grid to draw (array of equal-length rows). Dimensions
//                 are read FROM this map, never from activeMap — a caller can pass
//                 any map. Its own row/col lengths bound the draw.
//   originPxX/Y   pixel position at which the map's LOCAL (0,0) tile is drawn;
//                 defaults to (0,0). This is the map's STABLE drawing-space /
//                 region-world origin, NOT a camera-relative texture phase:
//                 drawTile() keys procedural patterns (e.g. animated water) off
//                 the absolute pixel coords it receives, so a future continuous
//                 renderer must apply the camera as a SEPARATE transform (e.g.
//                 ctx.translate) — passing a camera-shifted origin here would make
//                 those patterns crawl as the camera moves. Passing a chunk's
//                 stable world-pixel origin keeps them locked to the world.
//   range         optional { startCol, endCol, startRow, endRow } half-open LOCAL
//                 TILE ranges, so a caller can draw only a visible slice. Omitted
//                 => the whole map. Clamped to the map's actual bounds.
//
// With the default origin (0,0) and no range this is byte-for-byte equivalent to
// the old `for r,c: drawTile(activeMap[r][c], c*TILE, r*TILE)` loop — same tile
// ids, coordinates, order, and animation. It draws ONLY tiles; entities,
// furniture, overlays, the player, etc. remain the caller's responsibility.
function drawMapTiles(map, originPxX, originPxY, range) {
  if (originPxX === undefined) originPxX = 0;
  if (originPxY === undefined) originPxY = 0;
  const rows = map.length;
  const cols = rows > 0 && map[0] ? map[0].length : 0;
  let startRow = 0, endRow = rows, startCol = 0, endCol = cols;
  if (range) {
    if (range.startRow !== undefined) startRow = Math.max(0, range.startRow);
    if (range.endRow   !== undefined) endRow   = Math.min(rows, range.endRow);
    if (range.startCol !== undefined) startCol = Math.max(0, range.startCol);
    if (range.endCol   !== undefined) endCol   = Math.min(cols, range.endCol);
  }
  const chunk = typeof mapIdForRef === 'function' && REGIONAL_CHUNK_CATALOG[mapIdForRef(map)];
  const fen = chunk && chunk.region === 'Great Fen';
  for (let r = startRow; r < endRow; r++) {
    const row = map[r];
    for (let c = startCol; c < endCol; c++) {
      const id = row[c];
      const x = originPxX + c * TILE, y = originPxY + r * TILE;
      if (fen && (id === REEDS || id === DEEP_REEDS || id === BASIN_MUD || id === GRASS)) {
        const seed = Math.imul(chunk.chunkX * COLS + c, 73856093) ^ Math.imul(chunk.chunkY * ROWS + r, 19349663);
        drawFenGround(id, x, y, seed ^ (seed >>> 13));
      } else drawTile(id, x, y);
    }
  }
  if (fen) drawFenStands(chunk, map, originPxX, originPxY, startCol, startRow, endCol, endRow);
}

function drawTile(id, x, y) {
  switch (id) {
    case GRASS:               drawGrass(x, y);            break;
    case WATER:               drawWater(x, y);            break;
    case PATH:                drawPath(x, y);             break;
    case TREE:                drawTree(x, y);             break;
    case TREE_IN_WATER:       drawTreeInWater(x, y);      break;
    case ROCKS_IN_WATER:      drawRocksInWater(x, y);     break;
    case LIGHTHOUSE:          drawLighthouse(x, y);       break;
    case HILLS:               drawHills(x, y);            break;
    case DUNGEON_FLOOR:       drawDungeonFloor(x, y);     break;
    case DUNGEON_WALL:        drawDungeonWall(x, y);      break;
    case DUNGEON_ENTRANCE:    drawEntranceTile(x, y);     break;
    case DUNGEON_EXIT:
      if (dungeonFloor === 2) drawDungeon2Exit(x, y);
      else                    drawDungeonExit(x, y);
      break;
    case DUNGEON2_FLOOR:      drawDungeon2Floor(x, y);    break;
    case DUNGEON2_WALL:       drawDungeon2Wall(x, y);     break;
    case DUNGEON_STAIRS_DOWN: drawStairsDown(x, y);       break;
    case DUNGEON2_STAIRS_UP:  drawDungeon2StairsUp(x, y); break;
    case TOWN_FLOOR:          drawTownFloor(x, y);        break;
    case TOWN_BUILDING:       drawTownBuilding(x, y);     break;
    case TOWN_ROOFS:          drawSettlementRoofs(x,y);   break;
    case TOWN_FORT:           drawSettlementFort(x,y);    break;
    case TOWN_HARBOUR:        drawSettlementHarbour(x,y); break;
    case TOWN_ENTRANCE:       drawTownEntranceTile(x, y); break;
    case TOWN_EXIT:           drawTownExit(x, y);         break;
    case INN_DOOR:            drawInnDoor(x, y);          break;
    case OFFICE_DOOR:         drawOfficeDoor(x, y);       break;
    case HOUSE_DOOR:          drawHouseDoor(x, y);        break;
    case SCHOOL_DOOR:         drawSchoolDoor(x, y);       break;
    case APT_DOOR:            drawAptDoor(x, y);          break;
    case APT_INTERIOR_DOOR:   drawAptInteriorDoor(x, y); break;
    case INTERIOR_FLOOR:      drawInteriorFloor(x, y);    break;
    case INTERIOR_WALL:       drawInteriorWall(x, y);     break;
    case INTERIOR_EXIT:       drawInteriorExit(x, y);     break;
    case TOWN_MARKET:         drawTownMarket(x, y);       break;
    case NOTICE_BOARD:        drawNoticeBoardTile(x, y);  break;
    case REEDS:               drawReeds(x, y);            break;
    case DEEP_REEDS:          drawDeepReeds(x, y);        break;
    case ROCKY_BEACH:         drawRockyBeach(x, y);       break;
    case GRAVEL_BAR:          drawGravelBar(x, y);        break;
    case DRIFTWOOD:           drawDriftwood(x, y);        break;
    case STRANDED_BOAT:       drawStrandedBoat(x, y);     break;
    case EAST_ENTRANCE:       drawEastEntrance(x, y);     break;
    case EAST_EXIT:           drawEastExit(x, y);         break;
    case WEST_ENTRANCE:       drawWestEntrance(x, y);     break;
    case WEST_EXIT:           drawWestExit(x, y);         break;
    case TABLE:               drawInteriorFloor(x, y); drawTable(x, y); break;
    case SLUICE_ENTRANCE:     drawSluiceEntrance(x, y);   break;
    case SLUICE_FLOOR:        drawSluiceFloor(x, y);      break;
    case SLUICE_WALL:         drawSluiceWall(x, y);       break;
    case FALSE_WALL:          drawSluiceWall(x, y);       break;
    case SLUICE_MARK_WALL:    drawSluiceMarkWall(x, y);   break;
    case SLUICE_NOTCH_WALL:   drawSluiceNotchWall(x, y);  break;
    case SLUICE_BLOOD_FLOOR:  drawSluiceBloodFloor(x, y); break;
    case SLUICE_JOURNAL_FLOOR: drawSluiceJournalFloor(x, y); break;
    case SLUICE_SECRET_ENTRANCE: drawSluiceWall(x, y);    break;  // deliberately indistinguishable from wall
    case SLUICE_SECRET_EXIT:  drawSluiceSecretExit(x, y); break;
    case DREAM_FLOOR:         drawDreamVoid(x, y);        break;
    case DREAM_EDGE:          drawDreamVoid(x, y);        break;  // boundary is invisible on purpose
    case MAP2_EXIT:           drawMap2Exit(x, y);         break;
    case MAP2_ENTRANCE:       drawMap2Entrance(x, y);     break;
    case MAP3_EXIT:           drawMap3Exit(x, y);         break;
    case MAP3_ENTRANCE:       drawMap3Entrance(x, y);     break;
    case NORTH_EXIT:          drawNorthExitTile(x, y);    break;
    case NORTH_ENTRANCE:      drawNorthEntranceTile(x, y); break;
    case NORTH2_EXIT:         drawNorthExitTile(x, y);    break;
    case NORTH2_ENTRANCE:     drawNorthEntranceTile(x, y); break;
    case MAP4_EXIT:           drawMap3Exit(x, y);          break;
    case MAP4_ENTRANCE:       drawMap3Entrance(x, y);      break;
    case MAP5_EXIT:           drawMap3Exit(x, y);          break;
    case MAP5_ENTRANCE:       drawMap3Entrance(x, y);      break;
    case FEN_N_EXIT:          drawNorthExitTile(x, y);    break;
    case FEN_N_ENTRANCE:      drawNorthEntranceTile(x, y); break;
    case FEN_N2_EXIT:         drawNorthExitTile(x, y);    break;
    case FEN_N2_ENTRANCE:     drawNorthEntranceTile(x, y); break;
    case GUARD_POST:          drawGuardPost(x, y);        break;
    case FARM_HOUSE:          drawFarmHouse(x, y);        break;
    case BRIDGE_GATE:         drawBridgeGate(x, y);       break;
    case BRIDGE_DECK:         drawBridgeDeck(x, y);       break;
    case BRIDGE_EXIT:         drawBridgeExit(x, y);       break;
    case SLUICE_EXIT:         drawSluiceExit(x, y);       break;
    case SLUICE_CHANNEL:      drawSluiceChannel(x, y);    break;
    case MIRE_ENTRANCE:       drawMireEntrance(x, y);     break;
    case MIRE_EXIT:           drawMireExit(x, y);         break;
    case DUNGEON3_FLOOR:      drawDungeon3Floor(x, y);    break;
    case DUNGEON3_WALL:       drawDungeon3Wall(x, y);     break;
    case DUNGEON8_WEST_DOOR:  drawHorrorDoor(x, y);       break;
    case DUNGEON8_WEST_RET:   drawHorrorReturn(x, y);     break;
    case DUNGEON8_EAST_DOOR:  drawHorrorDoor(x, y);       break;
    case DUNGEON8_EAST_RET:   drawHorrorReturn(x, y);     break;
    case HORROR_TENDON_DOWN:  drawHorrorTendonDown(x, y); break;
    case HORROR_TENDON_UP:    drawHorrorTendonUp(x, y);   break;
    case HORROR_SECRET_ENTRANCE: drawDungeon3Wall(x, y);  break;  // deliberately indistinguishable from a horror wall
    case HORROR_SECRET_EXIT:  drawHorrorReturn(x, y);     break;
    case D3_EAST_PASSAGE:     drawD3EastPassage(x, y);    break;
    case D3_WEST_PASSAGE:     drawD3WestPassage(x, y);    break;
    case D3_SOUTH_PASSAGE:    drawD3SouthPassage(x, y);   break;
    case D3_NORTH_PASSAGE:    drawD3NorthPassage(x, y);   break;
    case DUNGEON_FALSE_WALL:  drawDungeonWall(x, y);      break;
    case WORLD_HOLLOW:        drawTree(x, y);             break;
    case INTERIOR_FALSE_WALL: drawInteriorWall(x, y);    break;
    case TAKOMO_GATE:         drawTownBuilding(x, y);    break;
    case TAKOMO_EXIT:         drawDungeonExit(x, y);     break;
    case RUIN_FLOOR:          drawRuinFloor(x, y);       break;
    case RUIN_WALL:           drawRuinWall(x, y);        break;
    case RUIN_STAIRS_DOWN:    drawRuinStairsDown(x, y);  break;
    case RUIN_EXIT:           drawRuinExit(x, y);        break;
    case BASIN_MUD:           drawBasinMud(x, y);        break;
    case NORTH_BASIN_EXIT:     drawNorthExitTile(x, y);     break;
    case NORTH_BASIN_ENTRANCE: drawNorthEntranceTile(x, y); break;
    case EXPOSED_STONE:           drawExposedStone(x, y);         break;
    case FENCE_POST:              drawFencePost(x, y);            break;
    case NORTH_BASIN_W_EXIT:      drawNorthBasinWExit(x, y);      break;
    case NORTH_BASIN_W_ENTRANCE:  drawNorthBasinWEntrance(x, y);  break;
    case TRAPPER_HUT:             drawTrapperHut(x, y);           break;
    // Hidden meadow tiles — both deliberately drawn as plain grass. The
    // entrance is a secret (indistinguishable from the nook around it); the
    // exit's visual cue is the gap in the meadow's tree border, not the tile.
    case MEADOW_HIDDEN_ENTRANCE:  drawGrass(x, y);                break;
    case MEADOW_EXIT:             drawGrass(x, y);                break;
    case CHAMBER_DOOR:            drawChamberDoor(x, y);          break;
    case CHAMBER_FLOOR:           drawChamberFloor(x, y);         break;
    case CHAMBER_WALL:            drawChamberWall(x, y);          break;
    case CHAMBER_EXIT:            drawChamberExit(x, y);          break;
    case SUNKEN_STAIR:            drawSunkenStair(x, y);          break;
    case GALLERY_FLOOR:           drawGalleryFloor(x, y);         break;
    case GALLERY_WALL:            drawGalleryWall(x, y);          break;
    case GALLERY_STAIR_UP:        drawGalleryStairUp(x, y);       break;
    case TEMPLE_SHALLOWS:         drawTempleShallows(x, y);       break;
    case TEMPLE_CARVING:          drawTempleCarving(x, y);        break;
    case RODDON_SILT:             drawRoddonSilt(x, y);           break;
    case CHARTER_STONE:           drawCharterStone(x, y);         break;
    case CISTERN:                 drawCistern(x, y);              break;
    case WATER_GAUGE:             drawWaterGauge(x, y);           break;
    case REED_RACK:               drawReedRack(x, y);             break;
    case APT_NOTICE:              drawAptNotice(x, y);            break;
  }
}

// Every tile id drawTile() above has a dedicated `case` for -- kept as an
// explicit Set (not derived by parsing this file's source, which isn't
// possible from the browser) purely so validateGameData()'s tile-property
// validation (validation.js) can confirm every tile used in a map is
// actually renderable, the same way ENEMY_SPRITE_DISPATCH (render-battle.js)
// lets it confirm every enemy id has a battle sprite. drawTile() itself is
// unchanged -- this does not add a fallback or alter rendering in any way.
// Keep in sync with the switch above: add a tile id here whenever you add a
// `case` there.
const RENDERABLE_TILE_IDS = new Set([
  GRASS, WATER, PATH, TREE, DUNGEON_FLOOR, DUNGEON_WALL, DUNGEON_ENTRANCE, DUNGEON_EXIT,
  DUNGEON2_FLOOR, DUNGEON2_WALL, DUNGEON_STAIRS_DOWN, DUNGEON2_STAIRS_UP,
  TOWN_ROOFS, TOWN_FORT, TOWN_HARBOUR, ROCKY_BEACH,
  TOWN_FLOOR, TOWN_BUILDING, TOWN_ENTRANCE, TOWN_EXIT, INN_DOOR, OFFICE_DOOR,
  INTERIOR_FLOOR, INTERIOR_WALL, INTERIOR_EXIT, TOWN_MARKET, NOTICE_BOARD, REEDS,
  EAST_ENTRANCE, EAST_EXIT, SLUICE_ENTRANCE, SLUICE_FLOOR, SLUICE_WALL, SLUICE_EXIT,
  SLUICE_CHANNEL, WEST_ENTRANCE, WEST_EXIT, TABLE, HOUSE_DOOR, SCHOOL_DOOR,
  APT_DOOR, APT_INTERIOR_DOOR, FALSE_WALL, MAP2_EXIT, MAP2_ENTRANCE, MAP3_EXIT,
  MAP3_ENTRANCE, NORTH_EXIT, NORTH_ENTRANCE, NORTH2_EXIT, NORTH2_ENTRANCE,
  FEN_N_EXIT, FEN_N_ENTRANCE, FEN_N2_EXIT, FEN_N2_ENTRANCE, MAP4_EXIT, MAP4_ENTRANCE,
  GUARD_POST, FARM_HOUSE, MIRE_ENTRANCE, MIRE_EXIT, BRIDGE_GATE, BRIDGE_DECK,
  BRIDGE_EXIT, MAP5_EXIT, MAP5_ENTRANCE, DUNGEON3_FLOOR, DUNGEON3_WALL,
  DUNGEON8_WEST_DOOR, DUNGEON8_WEST_RET, DUNGEON8_EAST_DOOR, DUNGEON8_EAST_RET,
  HORROR_TENDON_DOWN, HORROR_TENDON_UP, HORROR_SECRET_ENTRANCE, HORROR_SECRET_EXIT,
  D3_EAST_PASSAGE, D3_WEST_PASSAGE, D3_SOUTH_PASSAGE, D3_NORTH_PASSAGE,
  DUNGEON_FALSE_WALL, WORLD_HOLLOW, INTERIOR_FALSE_WALL, TAKOMO_GATE, TAKOMO_EXIT,
  RUIN_FLOOR, RUIN_WALL, RUIN_STAIRS_DOWN, RUIN_EXIT, BASIN_MUD, NORTH_BASIN_EXIT,
  NORTH_BASIN_ENTRANCE, EXPOSED_STONE, FENCE_POST, NORTH_BASIN_W_EXIT,
  NORTH_BASIN_W_ENTRANCE, TRAPPER_HUT, MEADOW_HIDDEN_ENTRANCE, MEADOW_EXIT,
  SLUICE_MARK_WALL, SLUICE_NOTCH_WALL, SLUICE_BLOOD_FLOOR, SLUICE_JOURNAL_FLOOR,
  SLUICE_SECRET_ENTRANCE, SLUICE_SECRET_EXIT, DREAM_FLOOR, DREAM_EDGE,
  CHAMBER_DOOR, CHAMBER_FLOOR, CHAMBER_WALL, CHAMBER_EXIT,
  SUNKEN_STAIR, GALLERY_FLOOR, GALLERY_WALL, GALLERY_STAIR_UP, TEMPLE_SHALLOWS, TEMPLE_CARVING, RODDON_SILT,
  CHARTER_STONE, CISTERN, WATER_GAUGE, REED_RACK, APT_NOTICE, HILLS, TREE_IN_WATER,
  ROCKS_IN_WATER, LIGHTHOUSE, DEEP_REEDS, GRAVEL_BAR, DRIFTWOOD, STRANDED_BOAT,
]);
window.RENDERABLE_TILE_IDS = RENDERABLE_TILE_IDS;
