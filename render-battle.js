'use strict';

// render-battle.js — battle-screen sprite rendering for the player and every
// enemy type, plus drawCombat(), the combat-screen UI (action menu, item
// subscreen, message/victory/defeat overlays).

// ─── Battle: player sprite (right-facing, ~1.5× overworld size) ──────────────
function drawBattlePlayer(cx, cy) {
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 22, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#384268';
  ctx.fillRect(cx - 8, cy + 6, 16, 14);
  ctx.fillStyle = '#28201a'; // boots
  ctx.fillRect(cx - 9,  cy + 18, 10, 5);
  ctx.fillRect(cx + 2,  cy + 18, 10, 5);

  // Body
  ctx.fillStyle = '#5c7090';
  ctx.fillRect(cx - 12, cy - 10, 24, 19);
  ctx.fillStyle = '#4e6080';
  ctx.fillRect(cx - 12, cy +  4, 24,  6);
  ctx.fillStyle = '#3a2c1c'; // belt
  ctx.fillRect(cx - 12, cy +  6, 24,  4);

  // Back arm (away from enemy)
  ctx.fillStyle = '#5c7090';
  ctx.fillRect(cx - 20, cy - 8, 9, 14);
  ctx.fillStyle = '#a87858';
  ctx.fillRect(cx - 21, cy + 4, 9,  8);

  // Forward arm (toward enemy, slightly raised)
  ctx.fillStyle = '#5c7090';
  ctx.fillRect(cx + 12, cy - 12, 10, 14);
  ctx.fillStyle = '#a87858';
  ctx.fillRect(cx + 17, cy +  0,  8,  8);

  // Head
  ctx.fillStyle = '#a87858';
  ctx.fillRect(cx - 5, cy - 30, 19, 21);
  // Hair
  ctx.fillStyle = '#302418';
  ctx.fillRect(cx - 5, cy - 30, 19,  8); // top
  ctx.fillRect(cx - 7, cy - 30,  4, 16); // back sideburn
  // Eye
  ctx.fillStyle = '#1a1620';
  ctx.fillRect(cx + 7, cy - 19, 3, 3);
}

// Esla's established world figure, enlarged by the same 1.5x relationship
// used by Lely's battle sprite. Integer-rounded authored rectangles keep hard
// pixel edges while the y origin aligns her boots with Lely's baseline.
function drawBattleEsla(cx, cy) {
  drawEslaFigureBody(cx, cy, 1.5);
}

// ─── Battle: enemy sprites ────────────────────────────────────────────────────

// Marsh Wisp — ethereal floating orb, glowing cyan eye, trailing wisps
function drawBattleWisp(cx, cy, palette = {}) {
  const colour = value => palette[value] || value;
  const bob = Math.round(Math.sin(tick * 0.07) * 5);
  const ey  = cy + bob;

  // Glow halo
  ctx.fillStyle = 'rgba(30, 180, 210, 0.09)';
  ctx.beginPath();
  ctx.ellipse(cx, ey, 40, 50, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trailing wisps behind body
  ctx.fillStyle = colour('#154858');
  ctx.fillRect(cx - 3,  ey + 22, 6,  26);
  ctx.fillRect(cx - 2,  ey + 46, 4,  14);
  ctx.fillStyle = colour('#1c5e70');
  ctx.fillRect(cx - 20, ey + 8,  6,  20);
  ctx.fillRect(cx - 18, ey + 26, 4,  12);
  ctx.fillRect(cx + 14, ey + 8,  6,  20);
  ctx.fillRect(cx + 14, ey + 26, 4,  12);

  // Orb body
  [
    { dy: -22, w: 14, c: colour('#186878') },
    { dy: -14, w: 28, c: colour('#1e9098') },
    { dy:  -6, w: 36, c: colour('#24a8b8') },
    { dy:   2, w: 36, c: colour('#1e9098') },
    { dy:  10, w: 26, c: colour('#186878') },
    { dy:  18, w: 14, c: colour('#104858') },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx - w / 2, ey + dy, w, 8);
  });

  // Inner glow core
  ctx.fillStyle = colour('#48c8d8');
  ctx.fillRect(cx - 10, ey - 8, 20, 16);
  ctx.fillStyle = colour('#98eef8');
  ctx.fillRect(cx -  5, ey - 4, 10,  9);

  // Eye
  ctx.fillStyle = colour('#010a0e');
  ctx.fillRect(cx -  9, ey - 3, 18, 12);
  ctx.fillStyle = colour('#c8f8ff');
  ctx.fillRect(cx -  7, ey - 1, 14,  8);
  ctx.fillStyle = colour('#00c0e0');
  ctx.fillRect(cx -  4, ey,      8,  6);
  ctx.fillStyle = colour('#ffffff');
  ctx.fillRect(cx -  2, ey + 1,  3,  3);
}

// Sluice Slime — a slow, gooey blob of sluice muck given sluggish life. A wet
// olive-green mound that wobbles and breathes (squash/stretch on `tick`), drips
// off its lower edge, and carries a glossy sheen on top. Deliberately soft and
// harmless-looking: it's an easy, first-fight enemy of the East Sluice top
// floor. Drawn resting its base near `cy`, body rising above it.
function drawBattleSluiceSlime(cx, cy) {
  // Slow breathing wobble: widen/flatten and lean very slightly.
  const breath = Math.sin(tick * 0.06);
  const sx     = 1 + breath * 0.05;        // horizontal squash/stretch
  const sway   = Math.round(Math.sin(tick * 0.045) * 3);
  const W = (w) => Math.round(w * sx);     // apply squash to a width

  // Cast puddle-shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 48, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // A little pooled slime it's oozing across the stone.
  ctx.fillStyle = 'rgba(90,140,60,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + 5, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Drips hanging off the lower rim (rounded tips).
  ctx.fillStyle = '#4a6f33';
  ctx.fillRect(cx - 30, cy - 6, 6, 12); ctx.fillRect(cx - 30, cy + 6, 6, 4);
  ctx.fillRect(cx + 22, cy - 4, 5, 14); ctx.fillRect(cx + 22, cy + 10, 5, 4);

  // Body mound — layered horizontal slabs, widest at the base, doming up.
  [
    { dy:  -2, w: 84, h: 10, c: '#3c5a2a' },
    { dy: -12, w: 88, h: 12, c: '#4a6f33' },
    { dy: -24, w: 82, h: 12, c: '#5a8a3e' },
    { dy: -36, w: 70, h: 12, c: '#6aa04a' },
    { dy: -47, w: 54, h: 11, c: '#78b455' },
    { dy: -57, w: 36, h: 11, c: '#84c05e' },
    { dy: -66, w: 20, h: 10, c: '#8ecb66' },
  ].forEach(({ dy, w, h, c }) => {
    const ww = W(w);
    const lean = Math.round(sway * (-dy) / 66); // top leans more than base
    ctx.fillStyle = c;
    ctx.fillRect(cx - ww / 2 + lean, cy + dy, ww, h);
  });

  // Glossy sheen (upper-left) and a couple of specular blips — the "wet" read.
  ctx.fillStyle = 'rgba(210,240,180,0.45)';
  ctx.fillRect(cx - 18 + sway, cy - 60, 14, 8);
  ctx.fillStyle = 'rgba(230,250,210,0.75)';
  ctx.fillRect(cx - 15 + sway, cy - 58, 6, 4);
  ctx.fillRect(cx + 6  + sway, cy - 50, 4, 3);

  // Eyes — two simple dark globs set in the goo, with bright glints.
  const eyeX = 12, eyeY = cy - 40, ex = Math.round(sway * 0.6);
  ctx.fillStyle = '#10240c';
  ctx.fillRect(cx - eyeX - 4 + ex, eyeY, 9, 11);
  ctx.fillRect(cx + eyeX - 4 + ex, eyeY, 9, 11);
  ctx.fillStyle = '#eafce0';
  ctx.fillRect(cx - eyeX - 2 + ex, eyeY + 2, 4, 4);
  ctx.fillRect(cx + eyeX - 2 + ex, eyeY + 2, 4, 4);

  // Faint mouth line.
  ctx.fillStyle = '#2c451f';
  ctx.fillRect(cx - 7 + ex, cy - 26, 14, 3);
}

// Palette for the heavy shelled crawler silhouette. drawBattleStoneCrawler()
// takes one of these so the identical geometry can be re-skinned; the Shallows
// Skitter (lighthouse) is a wet, salt-bleached palette swap of the Stone Crawler.
// `bands` is the six carapace rows, dark rim -> lit crown.
const STONE_CRAWLER_PALETTE = {
  legs: '#5e5650',
  bands: ['#505048', '#606058', '#6c6860', '#78746e', '#706c66', '#605e58'],
  crack: '#484040', ridge: '#9c9690',
  bellyBack: '#6c6860', bellyFront: '#888480',
  pincer: '#565050',
  eyeDark: '#0a0a08', eyeIris: '#d0c030', eyeGlint: '#ffff90',
};
// Wet, salt-crusted, cold-toned crab/isopod: blue-grey shell, salt-white ridges,
// pale teal eyeshine.
const SHALLOWS_SKITTER_PALETTE = {
  legs: '#495a56',
  bands: ['#3a4e4c', '#46605c', '#54726c', '#688079', '#5c726b', '#48605a'],
  crack: '#2a3a37', ridge: '#cde0d8',
  bellyBack: '#54726c', bellyFront: '#84a49a',
  pincer: '#455853',
  eyeDark: '#08100e', eyeIris: '#48c0ac', eyeGlint: '#c8fff2',
};

// Stone Crawler — heavy rock beetle; wide carapace, pincer claws, beady eyes.
// Geometry is shared with the Shallows Skitter palette swap; only `pal` differs.
function drawBattleStoneCrawler(cx, cy, pal = STONE_CRAWLER_PALETTE) {
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 55, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs (3 per side, stubby)
  ctx.fillStyle = pal.legs;
  ctx.fillRect(cx - 52, cy - 22, 18, 8);   ctx.fillRect(cx - 54, cy - 14, 8, 12);
  ctx.fillRect(cx - 50, cy -  8, 18, 8);   ctx.fillRect(cx - 52, cy,      8, 10);
  ctx.fillRect(cx - 46, cy +  4, 16, 8);
  ctx.fillRect(cx + 34, cy - 22, 18, 8);   ctx.fillRect(cx + 46, cy - 14, 8, 12);
  ctx.fillRect(cx + 32, cy -  8, 18, 8);   ctx.fillRect(cx + 44, cy,      8, 10);
  ctx.fillRect(cx + 30, cy +  4, 16, 8);

  // Shell carapace
  [
    { dy: -52, w: 28,  c: pal.bands[0] },
    { dy: -42, w: 56,  c: pal.bands[1] },
    { dy: -32, w: 78,  c: pal.bands[2] },
    { dy: -22, w: 86,  c: pal.bands[3] },
    { dy: -12, w: 82,  c: pal.bands[4] },
    { dy:  -2, w: 66,  c: pal.bands[5] },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx - w / 2, cy + dy, w, 10);
  });

  // Shell crack lines
  ctx.fillStyle = pal.crack;
  ctx.fillRect(cx - 12, cy - 48, 4, 24);
  ctx.fillRect(cx +  8, cy - 44, 4, 20);
  ctx.fillRect(cx - 28, cy - 34, 4, 16);
  ctx.fillRect(cx + 24, cy - 34, 4, 14);

  // Shell highlight ridges
  ctx.fillStyle = pal.ridge;
  ctx.fillRect(cx - 22, cy - 46, 16, 4);
  ctx.fillRect(cx +  6, cy - 46, 16, 4);
  ctx.fillRect(cx - 36, cy - 36, 12, 4);

  // Front face / underbelly
  ctx.fillStyle = pal.bellyBack;
  ctx.fillRect(cx - 34, cy - 20, 68, 22);
  ctx.fillStyle = pal.bellyFront;
  ctx.fillRect(cx - 28, cy - 14, 56, 14);

  // Pincers
  ctx.fillStyle = pal.pincer;
  ctx.fillRect(cx - 58, cy - 16, 26, 10);
  ctx.fillRect(cx - 64, cy - 24, 12, 10);
  ctx.fillRect(cx + 32, cy - 16, 26, 10);
  ctx.fillRect(cx + 52, cy - 24, 12, 10);

  // Eyes
  ctx.fillStyle = pal.eyeDark;
  ctx.fillRect(cx - 18, cy - 26, 10, 10);
  ctx.fillRect(cx +  8, cy - 26, 10, 10);
  ctx.fillStyle = pal.eyeIris;
  ctx.fillRect(cx - 16, cy - 24,  6,  6);
  ctx.fillRect(cx + 10, cy - 24,  6,  6);
  ctx.fillStyle = pal.eyeGlint;
  ctx.fillRect(cx - 15, cy - 23,  3,  3);
  ctx.fillRect(cx + 11, cy - 23,  3,  3);
}

// Shallows Skitter — oversized crab/isopod up through the lighthouse drainage
// cracks; a wet, salt-bleached palette swap of the Stone Crawler.
function drawBattleShallowsSkitter(cx, cy) {
  drawBattleStoneCrawler(cx, cy, SHALLOWS_SKITTER_PALETTE);
}

// Marsh Rat — large, salt-crusted lighthouse-supply rat; long body, pointed
// snout, thick tail, beady red eye. Fast and fragile, so it reads lean and
// twitchy: a restless weight-shift and a flicking tail keyed off `tick`.
function drawBattleMarshRat(cx, cy) {
  const twitch = Math.round(Math.sin(tick * 0.12) * 2);
  const tailFlick = Math.round(Math.sin(tick * 0.09) * 4);

  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 46, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail — thick at the root, tapering to the right, ending in a flick
  ctx.strokeStyle = '#7a6a5e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx + 30, cy - 6);
  ctx.quadraticCurveTo(cx + 58, cy - 10, cx + 64, cy - 22 + tailFlick);
  ctx.stroke();
  ctx.lineWidth = 1;

  // Hind foot
  ctx.fillStyle = '#5e5048';
  ctx.fillRect(cx + 18, cy + 2, 16, 7);
  ctx.fillRect(cx + 30, cy + 4, 8, 5);

  // Body — long low ellipse, grizzled marsh-grey fur
  ctx.fillStyle = '#6f6154';
  ctx.beginPath();
  ctx.ellipse(cx + 4, cy - 12 + twitch, 34, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  // Belly shading
  ctx.fillStyle = '#5c4f44';
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy - 4 + twitch, 28, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Salt crust — pale flecks caked along the back
  ctx.fillStyle = 'rgba(212,206,190,0.85)';
  ctx.fillRect(cx - 14, cy - 26 + twitch, 5, 4);
  ctx.fillRect(cx -  2, cy - 28 + twitch, 4, 3);
  ctx.fillRect(cx + 12, cy - 24 + twitch, 5, 4);
  ctx.fillRect(cx + 24, cy - 20 + twitch, 3, 3);
  ctx.fillRect(cx +  4, cy - 22 + twitch, 3, 3);

  // Fore leg
  ctx.fillStyle = '#5e5048';
  ctx.fillRect(cx - 14, cy + 2, 8, 7);
  ctx.fillRect(cx -  6, cy + 4, 7, 5);

  // Head — pointed snout to the left
  ctx.fillStyle = '#6f6154';
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy - 20 + twitch);
  ctx.lineTo(cx - 50, cy - 8 + twitch);
  ctx.lineTo(cx - 24, cy + 2 + twitch);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx - 22, cy - 10 + twitch, 16, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears — thin round, faint pink inner
  ctx.fillStyle = '#5c4f44';
  ctx.beginPath(); ctx.arc(cx - 18, cy - 26 + twitch, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx - 30, cy - 24 + twitch, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5f5a';
  ctx.beginPath(); ctx.arc(cx - 18, cy - 26 + twitch, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx - 30, cy - 24 + twitch, 3, 0, Math.PI * 2); ctx.fill();

  // Nose
  ctx.fillStyle = '#c88f88';
  ctx.fillRect(cx - 50, cy - 9 + twitch, 5, 5);

  // Whiskers
  ctx.strokeStyle = 'rgba(220,214,200,0.7)';
  ctx.beginPath();
  ctx.moveTo(cx - 44, cy - 6 + twitch); ctx.lineTo(cx - 60, cy - 2 + twitch);
  ctx.moveTo(cx - 44, cy - 8 + twitch); ctx.lineTo(cx - 60, cy - 10 + twitch);
  ctx.moveTo(cx - 44, cy - 4 + twitch); ctx.lineTo(cx - 58, cy + 4 + twitch);
  ctx.stroke();

  // Eye — beady red, single visible on this profile
  ctx.fillStyle = '#1a0e0c';
  ctx.beginPath(); ctx.arc(cx - 26, cy - 14 + twitch, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c83028';
  ctx.beginPath(); ctx.arc(cx - 26, cy - 14 + twitch, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff988c';
  ctx.fillRect(cx - 27, cy - 16 + twitch, 2, 2);

  // A hint of incisor
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(cx - 46, cy - 2 + twitch, 3, 4);
}

// Lantern Moth — quick, fragile, drawn to the dead lens; dusty patterned wings,
// furred body, feathered antennae, faint eyeshine. Wings beat off `tick`, and a
// few motes of scale-dust drift below (the source of its Dazzling attack).
function drawBattleLanternMoth(cx, cy) {
  const beat = Math.sin(tick * 0.22);
  const wingLift = Math.round(beat * 5);
  const bob = Math.round(Math.sin(tick * 0.11) * 2);
  const y = cy + bob;

  // Faint shadow (airborne — small and soft)
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 26, 26, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // ── Wings ── dusty tan membrane, darker margin, pale eyespots. Drawn as two
  // pairs; the beat lifts the tips.
  const drawWingPair = (sign) => {
    const s = sign; // -1 left, +1 right
    // Hindwing (lower, broader)
    ctx.fillStyle = '#8a7a5c';
    ctx.beginPath();
    ctx.ellipse(cx + s * 26, y + 12, 22, 14, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Forewing (upper, larger, lifts with the beat)
    ctx.fillStyle = '#a89370';
    ctx.beginPath();
    ctx.ellipse(cx + s * 30, y - 10 - wingLift, 30, 18, s * 0.6, 0, Math.PI * 2);
    ctx.fill();
    // Dark wing margin
    ctx.fillStyle = '#5e5038';
    ctx.beginPath();
    ctx.ellipse(cx + s * 44, y - 16 - wingLift, 10, 9, s * 0.6, 0, Math.PI * 2);
    ctx.fill();
    // Pale dust band
    ctx.fillStyle = 'rgba(226,216,188,0.75)';
    ctx.beginPath();
    ctx.ellipse(cx + s * 30, y - 8 - wingLift, 12, 5, s * 0.6, 0, Math.PI * 2);
    ctx.fill();
    // Eyespot
    ctx.fillStyle = '#3a2e20';
    ctx.beginPath(); ctx.arc(cx + s * 30, y - 12 - wingLift, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8c48c';
    ctx.beginPath(); ctx.arc(cx + s * 30, y - 12 - wingLift, 2, 0, Math.PI * 2); ctx.fill();
  };
  drawWingPair(-1);
  drawWingPair(1);

  // ── Body ── furred thorax + segmented abdomen
  ctx.fillStyle = '#6a5a44';
  ctx.beginPath();
  ctx.ellipse(cx, y + 6, 7, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fur highlight on the thorax
  ctx.fillStyle = '#8a7656';
  ctx.beginPath();
  ctx.ellipse(cx, y - 6, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Abdomen segment lines
  ctx.fillStyle = '#4c3f30';
  ctx.fillRect(cx - 5, y + 6, 10, 2);
  ctx.fillRect(cx - 4, y + 12, 8, 2);
  ctx.fillRect(cx - 3, y + 18, 6, 2);

  // ── Head + eyes ──
  ctx.fillStyle = '#5a4c39';
  ctx.beginPath(); ctx.arc(cx, y - 16, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#141008';
  ctx.beginPath(); ctx.arc(cx - 3, y - 17, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 3, y - 17, 2.4, 0, Math.PI * 2); ctx.fill();
  // Faint lens-drawn eyeshine
  ctx.fillStyle = 'rgba(232,216,120,0.9)';
  ctx.fillRect(cx - 4, y - 18, 1.4, 1.4);
  ctx.fillRect(cx + 2.6, y - 18, 1.4, 1.4);

  // ── Feathered antennae ──
  ctx.strokeStyle = '#4c3f30';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 2, y - 20); ctx.quadraticCurveTo(cx - 14, y - 30, cx - 20, y - 40);
  ctx.moveTo(cx + 2, y - 20); ctx.quadraticCurveTo(cx + 14, y - 30, cx + 20, y - 40);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(76,63,48,0.7)';
  ctx.beginPath();
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const lx = cx - 2 + (-18) * t, ly = y - 20 + (-20) * t;
    const rx = cx + 2 + (18) * t,  ry = y - 20 + (-20) * t;
    ctx.moveTo(lx, ly); ctx.lineTo(lx - 4, ly - 3);
    ctx.moveTo(lx, ly); ctx.lineTo(lx - 4, ly + 2);
    ctx.moveTo(rx, ry); ctx.lineTo(rx + 4, ry - 3);
    ctx.moveTo(rx, ry); ctx.lineTo(rx + 4, ry + 2);
  }
  ctx.stroke();

  // ── Scale-dust motes drifting below (its Dazzling attack, at rest) ──
  ctx.fillStyle = 'rgba(230,220,150,' + (0.35 + 0.25 * (beat * 0.5 + 0.5)) + ')';
  const drift = (tick * 0.4) % 24;
  ctx.fillRect(cx - 16, y + 18 + drift * 0.4, 2, 2);
  ctx.fillRect(cx + 12, y + 22 + ((drift + 8) % 24) * 0.4, 2, 2);
  ctx.fillRect(cx - 4,  y + 26 + ((drift + 16) % 24) * 0.4, 2, 2);
}

// Lensweb Spider — large lighthouse spider on a felt of old webbing around the
// dead lens: bulbous abdomen, low cephalothorax, eight jointed legs, a cluster
// of pale eyes and a pair of fangs. Deterministic: a slow tick-driven leg-flex
// and abdomen bob, no randomness.
function drawBattleLenswebSpider(cx, cy) {
  const flex = Math.sin(tick * 0.06);
  const legShift = Math.round(flex * 2);
  const bob = Math.round(Math.sin(tick * 0.045) * 1);
  const y = cy + bob;

  // Webbing behind the spider — pale radial strands anchored to the frame.
  ctx.strokeStyle = 'rgba(206,212,214,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const a of [-1.15, -0.75, -0.35, 0.35, 0.75, 1.15]) {
    ctx.moveTo(cx, y - 6);
    ctx.lineTo(cx + Math.cos(a - Math.PI / 2) * 70, (y - 6) + Math.sin(a - Math.PI / 2) * 60);
  }
  // A couple of connecting arcs across the strands.
  ctx.moveTo(cx - 40, y - 34); ctx.quadraticCurveTo(cx, y - 20, cx + 40, y - 34);
  ctx.moveTo(cx - 30, y - 52); ctx.quadraticCurveTo(cx, y - 40, cx + 30, y - 52);
  ctx.stroke();

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 52, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // ── Legs ── four per side, jointed (femur out, tibia down to a foot). The
  // near/far pairs shift in opposite phase for a slow scuttle-in-place.
  const legColor = '#2a2420', legDark = '#181410';
  const drawLeg = (sign, i) => {
    const s = sign;
    const ph = (i % 2 === 0) ? legShift : -legShift;
    const rootX = cx + s * 12, rootY = y - 4 + i * 6 - 6;
    const kneeX = cx + s * (34 + i * 3), kneeY = y - 20 + i * 7 + ph;
    const footX = cx + s * (46 + i * 4), footY = y + 8 + i * 6 + ph;
    ctx.strokeStyle = legColor; ctx.lineWidth = 5 - (i > 1 ? 1 : 0);
    ctx.beginPath();
    ctx.moveTo(rootX, rootY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY);
    ctx.stroke();
    // Dark tip
    ctx.strokeStyle = legDark; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
  };
  for (let i = 0; i < 4; i++) { drawLeg(-1, i); drawLeg(1, i); }

  // ── Abdomen ── bulbous, mottled, with a pale lens-scar marking
  ctx.fillStyle = '#37302a';
  ctx.beginPath();
  ctx.ellipse(cx, y + 2, 30, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a231e';
  ctx.beginPath();
  ctx.ellipse(cx + 2, y + 8, 22, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  // Pale dorsal markings (like cracks in a lens)
  ctx.fillStyle = 'rgba(198,190,168,0.75)';
  ctx.fillRect(cx - 2, y - 16, 4, 22);
  ctx.fillRect(cx - 12, y - 6, 10, 3);
  ctx.fillRect(cx + 4, y - 2, 10, 3);
  ctx.fillRect(cx - 8, y + 8, 7, 3);

  // ── Cephalothorax ── smaller front body
  ctx.fillStyle = '#3d352e';
  ctx.beginPath();
  ctx.ellipse(cx, y - 22, 17, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a4038';
  ctx.beginPath();
  ctx.ellipse(cx, y - 24, 11, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // ── Eyes ── a cluster of small pale eyes catching the dead light
  ctx.fillStyle = '#e8e0a8';
  ctx.fillRect(cx - 8, y - 30, 3, 3);
  ctx.fillRect(cx + 5, y - 30, 3, 3);
  ctx.fillRect(cx - 4, y - 32, 2, 2);
  ctx.fillRect(cx + 2, y - 32, 2, 2);
  ctx.fillStyle = '#b8302a';
  ctx.fillRect(cx - 7, y - 29, 1, 1);
  ctx.fillRect(cx + 6, y - 29, 1, 1);

  // ── Chelicerae / fangs ── the bite that poisons
  ctx.fillStyle = '#2a2420';
  ctx.fillRect(cx - 6, y - 20, 4, 7);
  ctx.fillRect(cx + 2, y - 20, 4, 7);
  ctx.fillStyle = '#0f0c0a';
  ctx.beginPath();
  ctx.moveTo(cx - 6, y - 13); ctx.lineTo(cx - 3, y - 13); ctx.lineTo(cx - 5, y - 7); ctx.closePath();
  ctx.moveTo(cx + 6, y - 13); ctx.lineTo(cx + 3, y - 13); ctx.lineTo(cx + 5, y - 7); ctx.closePath();
  ctx.fill();
  // A wet highlight on the fangs
  ctx.fillStyle = 'rgba(150,200,120,0.5)';
  ctx.fillRect(cx - 5, y - 12, 1, 2);
  ctx.fillRect(cx + 4, y - 12, 1, 2);
}

// Mimic Potion — a large version of the world red-potion flask (drawMapWorldItems'
// `type === 'potion'` icon, scaled ~4×), with the SAME gentle bob so it "moves like"
// an ordinary dropped potion. The whole point is the disguise, so it is drawn as a
// faithful potion — dark-red body, brighter fill, a shine, a neck and cork, and the
// soft red glow — deterministic (tick-driven sin only, no randomness).
function drawBattleMimicPotion(cx, cy) {
  const bob = Math.round(Math.sin(tick * 0.07) * 4); // same slow float as the world sprite, larger
  const y = cy + bob;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 42, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft red glow (scaled from the world sprite's rgba(200,40,60,0.18) ellipse)
  ctx.fillStyle = 'rgba(200,40,60,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, y + 16, 38, 38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body outline (dark red)
  ctx.fillStyle = '#6a1428';
  ctx.fillRect(cx - 20, y - 8, 40, 44);
  // Body fill
  ctx.fillStyle = '#c02848';
  ctx.fillRect(cx - 16, y - 4, 32, 36);
  // Shine
  ctx.fillStyle = '#f05070';
  ctx.fillRect(cx - 12, y, 16, 16);
  // Neck
  ctx.fillStyle = '#801830';
  ctx.fillRect(cx - 8, y - 24, 16, 20);
  // Cork
  ctx.fillStyle = '#6a400e';
  ctx.fillRect(cx - 8, y - 36, 16, 14);
  // Cork highlight
  ctx.fillStyle = '#835420';
  ctx.fillRect(cx - 6, y - 34, 5, 10);
}

// Briar Hound — thorned wolf; four legs, spine thorns, amber eyes, fangs
function drawBattleBriarHound(cx, cy, palette = {}) {
  const colour = value => palette[value] || value;
  const sway = Math.round(Math.sin(tick * 0.04) * 1);

  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 44, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail
  ctx.fillStyle = colour('#223a1a');
  ctx.fillRect(cx + 30, cy - 38 + sway, 8, 24);
  ctx.fillRect(cx + 34, cy - 50 + sway, 6, 14);
  ctx.fillStyle = colour('#385828');
  ctx.fillRect(cx + 36, cy - 56 + sway, 4, 8);

  // Legs (rear pair, front pair)
  ctx.fillStyle = colour('#1c3216');
  ctx.fillRect(cx + 14, cy - 14, 10, 28);
  ctx.fillRect(cx + 12, cy + 14, 14,  6);
  ctx.fillRect(cx + 26, cy - 10, 10, 24);
  ctx.fillRect(cx + 24, cy + 14, 14,  6);
  ctx.fillRect(cx - 18, cy - 14 + sway, 10, 28);
  ctx.fillRect(cx - 20, cy + 14 + sway, 14,  6);
  ctx.fillRect(cx - 30, cy - 10, 10, 24);
  ctx.fillRect(cx - 32, cy + 14, 14,  6);

  // Body
  [
    { x: cx - 22, dy: -40, w: 50, c: colour('#263c1c') },
    { x: cx - 26, dy: -32, w: 58, c: colour('#2e4822') },
    { x: cx - 26, dy: -24, w: 60, c: colour('#365028') },
    { x: cx - 24, dy: -16, w: 56, c: colour('#2e4822') },
    { x: cx - 20, dy:  -8, w: 48, c: colour('#263c1c') },
  ].forEach(({ x, dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, cy + dy, w, 8);
  });

  // Spine thorns
  const thornData = [
    { x: cx - 10, h: 14 }, { x: cx - 2, h: 18 },
    { x: cx +  6, h: 16 }, { x: cx + 14, h: 12 },
    { x: cx + 20, h: 10 },
  ];
  ctx.fillStyle = colour('#4c6e36');
  thornData.forEach(({ x, h }) => ctx.fillRect(x, cy - 40 - h, 5, h));
  ctx.fillStyle = colour('#6a9050');
  thornData.forEach(({ x, h }) => ctx.fillRect(x + 1, cy - 40 - h, 3, 4));

  // Neck
  ctx.fillStyle = colour('#2e4822');
  ctx.fillRect(cx - 32, cy - 44, 22, 14);

  // Head
  ctx.fillStyle = colour('#263c1c');
  ctx.fillRect(cx - 48, cy - 52, 24, 20);
  // Snout
  ctx.fillStyle = colour('#1e3018');
  ctx.fillRect(cx - 54, cy - 44, 18, 12);
  ctx.fillStyle = colour('#0e0c0a');
  ctx.fillRect(cx - 56, cy - 38, 6, 5);

  // Fangs
  ctx.fillStyle = colour('#e8e0cc');
  ctx.fillRect(cx - 54, cy - 34, 5, 7);
  ctx.fillRect(cx - 46, cy - 34, 4, 6);

  // Ears
  ctx.fillStyle = colour('#1c3016');
  ctx.fillRect(cx - 48, cy - 62, 7, 12);
  ctx.fillRect(cx - 30, cy - 60, 7, 10);
  ctx.fillStyle = colour('#385226');
  ctx.fillRect(cx - 46, cy - 66, 4, 6);

  // Eyes (amber)
  ctx.fillStyle = colour('#0c0c08');
  ctx.fillRect(cx - 46, cy - 50, 9, 8);
  ctx.fillRect(cx - 32, cy - 50, 9, 8);
  ctx.fillStyle = colour('#c88818');
  ctx.fillRect(cx - 44, cy - 48, 6, 5);
  ctx.fillRect(cx - 30, cy - 48, 6, 5);
  ctx.fillStyle = colour('#ffe050');
  ctx.fillRect(cx - 43, cy - 47, 3, 3);
  ctx.fillRect(cx - 29, cy - 47, 3, 3);
}

// Bone Guard — armored skeleton warrior; ribcage, pauldrons, great-sword
function drawBattleBoneGuard(cx, cy) {
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 28, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs — bone-white pillars
  ctx.fillStyle = '#c8c0b0';
  ctx.fillRect(cx - 20, cy - 30, 14, 34);
  ctx.fillRect(cx +  6, cy - 30, 14, 34);
  // Knee caps
  ctx.fillStyle = '#e0d8c8';
  ctx.fillRect(cx - 22, cy - 12, 18, 8);
  ctx.fillRect(cx +  4, cy - 12, 18, 8);
  // Feet
  ctx.fillStyle = '#a09888';
  ctx.fillRect(cx - 22, cy -  2, 18, 6);
  ctx.fillRect(cx +  4, cy -  2, 18, 6);

  // Pelvis
  ctx.fillStyle = '#d0c8b8';
  ctx.fillRect(cx - 22, cy - 34, 44, 10);

  // Ribcage
  ctx.fillStyle = '#c8c0b0';
  ctx.fillRect(cx - 24, cy - 76, 48, 44);
  // Rib lines
  ctx.fillStyle = '#a09888';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(cx - 22, cy - 72 + i * 8, 44, 3);
  }
  // Sternum
  ctx.fillStyle = '#e0d8c8';
  ctx.fillRect(cx -  4, cy - 76, 8, 44);

  // Pauldrons (shoulder armor)
  ctx.fillStyle = '#484040';
  ctx.fillRect(cx - 36, cy - 74, 16, 18);
  ctx.fillRect(cx + 20, cy - 74, 16, 18);
  ctx.fillStyle = '#5e5858';
  ctx.fillRect(cx - 34, cy - 72, 12, 4);
  ctx.fillRect(cx + 22, cy - 72, 12, 4);

  // Arms — bone tubes
  ctx.fillStyle = '#c8c0b0';
  ctx.fillRect(cx - 36, cy - 58, 14, 30);
  ctx.fillRect(cx + 22, cy - 58, 14, 30);
  // Elbow nodes
  ctx.fillStyle = '#e0d8c8';
  ctx.fillRect(cx - 38, cy - 36, 18, 8);
  ctx.fillRect(cx + 20, cy - 36, 18, 8);

  // Great-sword (right side, pointing up)
  ctx.fillStyle = '#888090';
  ctx.fillRect(cx + 36, cy - 100, 8, 80);  // blade
  ctx.fillStyle = '#c0b8cc';
  ctx.fillRect(cx + 37, cy - 100, 6, 4);   // tip
  ctx.fillStyle = '#5a3a18';
  ctx.fillRect(cx + 34, cy -  26, 12, 6);  // crossguard
  ctx.fillRect(cx + 37, cy -  20, 6, 16);  // grip
  ctx.fillStyle = '#a07838';
  ctx.fillRect(cx + 36, cy -  4,  8, 6);   // pommel

  // Skull
  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(cx - 16, cy - 106, 32, 28);
  // Eye sockets (glowing orange)
  ctx.fillStyle = '#0c0a08';
  ctx.fillRect(cx - 14, cy - 100, 10, 10);
  ctx.fillRect(cx +  4, cy - 100, 10, 10);
  ctx.fillStyle = '#e07020';
  ctx.fillRect(cx - 12, cy -  98,  6,  6);
  ctx.fillRect(cx +  6, cy -  98,  6,  6);
  ctx.fillStyle = '#ffe060';
  ctx.fillRect(cx - 11, cy -  97,  3,  3);
  ctx.fillRect(cx +  8, cy -  97,  3,  3);
  // Jaw
  ctx.fillStyle = '#d0c8b8';
  ctx.fillRect(cx - 14, cy -  82, 28, 8);
  ctx.fillStyle = '#e8e0d0';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(cx - 11 + i * 6, cy - 80, 4, 6);  // teeth
  }
}

// Shade Wraith — shadowy spectre; flowing dark form, white hollow eyes, clawed hands
function drawBattleShadeWraith(cx, cy) {
  const pulse = Math.round(Math.sin(tick * 0.08) * 3);
  const drift = Math.round(Math.sin(tick * 0.05) * 4);

  // Outer shadow aura
  ctx.fillStyle = 'rgba(10, 0, 30, 0.20)';
  ctx.beginPath();
  ctx.ellipse(cx + drift, cy - 40, 50 + pulse, 70 + pulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing cloak / body — tattered bottom
  const clkX = cx + drift;
  [
    { dy:  20, w: 14, c: '#0e0818' },
    { dy:  14, w: 18, c: '#120c20' },
    { dy:   6, w: 22, c: '#180e28' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(clkX - w / 2, cy + dy, w, 8);
  });
  // Tattered shreds
  ctx.fillStyle = '#0e0818';
  ctx.fillRect(clkX - 20, cy + 10, 6, 20);
  ctx.fillRect(clkX - 10, cy + 12, 6, 16);
  ctx.fillRect(clkX +  4, cy + 14, 6, 14);
  ctx.fillRect(clkX + 14, cy + 10, 6, 18);

  // Main body pillar
  [
    { dy:  -80, w: 20, c: '#14102a' },
    { dy:  -70, w: 30, c: '#1a1434' },
    { dy:  -60, w: 38, c: '#201840' },
    { dy:  -50, w: 42, c: '#261e4c' },
    { dy:  -40, w: 44, c: '#2c2454' },
    { dy:  -30, w: 42, c: '#261e4c' },
    { dy:  -20, w: 38, c: '#201840' },
    { dy:  -10, w: 30, c: '#1a1434' },
    { dy:    0, w: 22, c: '#14102a' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(clkX - w / 2, cy + dy, w, 10);
  });

  // Clawed arms
  ctx.fillStyle = '#241c3c';
  ctx.fillRect(clkX - 38, cy - 60, 16, 30);
  ctx.fillRect(clkX + 22, cy - 60, 16, 30);
  // Claws (left)
  ctx.fillStyle = '#a090c8';
  ctx.fillRect(clkX - 42, cy - 32,  5, 10);
  ctx.fillRect(clkX - 36, cy - 30,  5, 12);
  ctx.fillRect(clkX - 30, cy - 28,  5, 10);
  // Claws (right)
  ctx.fillRect(clkX + 32, cy - 32,  5, 10);
  ctx.fillRect(clkX + 26, cy - 30,  5, 12);
  ctx.fillRect(clkX + 22, cy - 28,  5, 10);

  // Hood / head
  ctx.fillStyle = '#201840';
  ctx.fillRect(clkX - 20, cy - 98, 40, 22);
  ctx.fillStyle = '#14102a';
  ctx.fillRect(clkX - 18, cy - 92, 36, 16);

  // Eyes — hollow white, then void pupils
  ctx.fillStyle = '#e8e8ff';
  ctx.fillRect(clkX - 14, cy - 88, 10, 10);
  ctx.fillRect(clkX +  4, cy - 88, 10, 10);
  ctx.fillStyle = '#04020a';
  ctx.fillRect(clkX - 12, cy - 86,  6,  6);
  ctx.fillRect(clkX +  6, cy - 86,  6,  6);
  // Purple iris glow
  ctx.fillStyle = `rgba(160,80,255,${0.5 + Math.sin(tick * 0.1) * 0.3})`;
  ctx.fillRect(clkX - 11, cy - 85,  4,  4);
  ctx.fillRect(clkX +  7, cy - 85,  4,  4);
}

// Crypt Fiend — massive hunched brute; rotting dark-green flesh, glowing yellow eyes
function drawBattleCryptFiend(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.035) * 2);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.40)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 38, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs — stubby and powerful
  ctx.fillStyle = '#1e2810';
  ctx.fillRect(cx - 24, cy - 18, 18, 22);
  ctx.fillRect(cx +  6, cy - 18, 18, 22);
  ctx.fillStyle = '#141c0c';
  ctx.fillRect(cx - 26, cy +  2, 20,  6);
  ctx.fillRect(cx +  6, cy +  2, 20,  6);

  // Body — large hunched mass
  [
    { dy: -60, w: 30, c: '#1e2810' },
    { dy: -52, w: 42, c: '#262e14' },
    { dy: -44, w: 52, c: '#2e3818' },
    { dy: -36, w: 58, c: '#303c1a' },
    { dy: -28, w: 56, c: '#2e3818' },
    { dy: -20, w: 50, c: '#262e14' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx - w / 2, cy + dy, w, 10);
  });

  // Rot patches (sickly highlights)
  ctx.fillStyle = '#3a4c18';
  ctx.fillRect(cx - 18, cy - 50, 12, 8);
  ctx.fillRect(cx +  8, cy - 38, 10, 6);
  ctx.fillRect(cx - 22, cy - 28,  8, 6);

  // Arms — long, dragging forward
  ctx.fillStyle = '#222c12';
  ctx.fillRect(cx - 46, cy - 50 + sway, 20, 36);
  ctx.fillRect(cx + 26, cy - 48 + sway, 20, 34);
  // Claws
  ctx.fillStyle = '#c8c0a0';
  ctx.fillRect(cx - 52, cy - 16 + sway, 6, 14);
  ctx.fillRect(cx - 46, cy - 14 + sway, 6, 12);
  ctx.fillRect(cx - 40, cy - 12 + sway, 6, 12);
  ctx.fillRect(cx + 46, cy - 16 + sway, 6, 14);
  ctx.fillRect(cx + 40, cy - 14 + sway, 6, 12);
  ctx.fillRect(cx + 34, cy - 12 + sway, 6, 12);

  // Neck / head join
  ctx.fillStyle = '#1e2810';
  ctx.fillRect(cx - 12, cy - 72, 24, 14);

  // Head — wide, low-browed
  ctx.fillStyle = '#262e14';
  ctx.fillRect(cx - 22, cy - 92, 44, 24);
  // Brow ridge
  ctx.fillStyle = '#1a2210';
  ctx.fillRect(cx - 24, cy - 92, 48,  8);
  // Eye sockets
  ctx.fillStyle = '#0a0c04';
  ctx.fillRect(cx - 18, cy - 86, 12, 10);
  ctx.fillRect(cx +  6, cy - 86, 12, 10);
  // Eyes — sickly yellow-green glow
  ctx.fillStyle = '#90a820';
  ctx.fillRect(cx - 16, cy - 84,  8,  6);
  ctx.fillRect(cx +  8, cy - 84,  8,  6);
  ctx.fillStyle = '#d0e040';
  ctx.fillRect(cx - 14, cy - 83,  4,  4);
  ctx.fillRect(cx + 10, cy - 83,  4,  4);
  // Jaw / teeth
  ctx.fillStyle = '#1e2810';
  ctx.fillRect(cx - 18, cy - 74, 36, 8);
  ctx.fillStyle = '#d8d4b8';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(cx - 13 + i * 9, cy - 72, 5, 7);
  }
}

// Void Walker — towering void entity; near-black body with bright violet core
function drawBattleVoidWalker(cx, cy) {
  const pulse = Math.round(Math.sin(tick * 0.09) * 4);
  const drift = Math.round(Math.sin(tick * 0.06) * 5);
  const vx = cx + drift;

  // Outer void aura — larger than Shade Wraith
  ctx.fillStyle = 'rgba(8, 0, 20, 0.25)';
  ctx.beginPath();
  ctx.ellipse(vx, cy - 60, 60 + pulse, 90 + pulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // Void tendrils at base (replace tattered cloak)
  const tendrilColors = ['#0c0418', '#100520', '#08031a'];
  [
    { ox: -28, h: 30, c: 0 }, { ox: -16, h: 38, c: 1 },
    { ox:  -6, h: 44, c: 2 }, { ox:   4, h: 40, c: 1 },
    { ox:  14, h: 34, c: 0 }, { ox:  24, h: 28, c: 2 },
  ].forEach(({ ox, h, c }) => {
    ctx.fillStyle = tendrilColors[c];
    ctx.fillRect(vx + ox, cy + 8, 8, h);
    ctx.fillRect(vx + ox + 1, cy + 8 + h, 5, 10);
  });

  // Body pillar — taller and darker than Shade Wraith
  [
    { dy: -110, w: 14, c: '#0c0418' },
    { dy:  -98, w: 22, c: '#100520' },
    { dy:  -86, w: 30, c: '#160828' },
    { dy:  -74, w: 36, c: '#1c0a34' },
    { dy:  -62, w: 40, c: '#220c3e' },
    { dy:  -50, w: 44, c: '#280e48' },
    { dy:  -38, w: 44, c: '#220c3e' },
    { dy:  -26, w: 38, c: '#1c0a34' },
    { dy:  -14, w: 28, c: '#140820' },
    { dy:   -2, w: 18, c: '#0c0418' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(vx - w / 2, cy + dy, w, 12);
  });

  // Void core — bright violet light bleeding through the body
  ctx.fillStyle = `rgba(140, 60, 255, ${0.18 + Math.sin(tick * 0.09) * 0.10})`;
  ctx.beginPath();
  ctx.ellipse(vx, cy - 55, 14, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(200, 120, 255, ${0.12 + Math.sin(tick * 0.13) * 0.08})`;
  ctx.beginPath();
  ctx.ellipse(vx, cy - 55, 7, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Long void arms
  ctx.fillStyle = '#180630';
  ctx.fillRect(vx - 50, cy - 80, 16, 44);
  ctx.fillRect(vx + 34, cy - 78, 16, 42);
  // Void-claw fingers (longer than Shade Wraith)
  ctx.fillStyle = '#c090ff';
  ctx.fillRect(vx - 56, cy - 38,  5, 14);
  ctx.fillRect(vx - 50, cy - 36,  5, 16);
  ctx.fillRect(vx - 44, cy - 34,  5, 14);
  ctx.fillRect(vx + 46, cy - 38,  5, 14);
  ctx.fillRect(vx + 40, cy - 36,  5, 16);
  ctx.fillRect(vx + 36, cy - 34,  5, 14);

  // Head / hood — deeper than Shade Wraith's
  ctx.fillStyle = '#140428';
  ctx.fillRect(vx - 22, cy - 114, 44, 20);
  ctx.fillStyle = '#0c0418';
  ctx.fillRect(vx - 20, cy - 108, 40, 14);
  // Eyes — deep void purple, not white like Shade Wraith
  ctx.fillStyle = '#1c0838';
  ctx.fillRect(vx - 16, cy - 104, 12, 12);
  ctx.fillRect(vx +  4, cy - 104, 12, 12);
  ctx.fillStyle = `rgba(160, 80, 255, ${0.7 + Math.sin(tick * 0.11) * 0.3})`;
  ctx.fillRect(vx - 14, cy - 102,  8,  8);
  ctx.fillRect(vx +  6, cy - 102,  8,  8);
  ctx.fillStyle = '#e0c0ff';
  ctx.fillRect(vx - 12, cy - 100,  4,  4);
  ctx.fillRect(vx +  8, cy - 100,  4,  4);
}

// Wrongteeth — the boss. Squat, wide body, enormous head, 3 rows of teeth,
// one huge red eye / one tiny beady eye, one long arm / one stubby arm.
function drawBattleWrongteeth(cx, cy) {
  const breathe = Math.round(Math.sin(tick * 0.04) * 3);

  // Shadow — wide, off-centre
  ctx.fillStyle = 'rgba(0,0,0,0.50)';
  ctx.beginPath();
  ctx.ellipse(cx - 6, cy + 7, 58, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // ── Long left arm — drags near ground ─────────────────────────────────────
  ctx.fillStyle = '#1a0828';
  ctx.fillRect(cx - 74, cy - 44 + breathe, 22, 54);  // upper arm
  ctx.fillRect(cx - 70, cy +  8 + breathe, 18, 20);  // forearm
  // Four long claws
  ctx.fillStyle = '#c0a8e0';
  ctx.fillRect(cx - 76, cy + 26 + breathe,  5, 20);
  ctx.fillRect(cx - 69, cy + 28 + breathe,  5, 17);
  ctx.fillRect(cx - 62, cy + 27 + breathe,  5, 14);
  ctx.fillRect(cx - 55, cy + 24 + breathe,  5, 11);

  // ── Stubby right arm — barely there ───────────────────────────────────────
  ctx.fillStyle = '#1a0828';
  ctx.fillRect(cx + 44, cy - 28 + breathe, 15, 17);  // upper
  ctx.fillRect(cx + 46, cy - 13 + breathe, 11,  9);  // forearm
  // Three small claws
  ctx.fillStyle = '#c0a8e0';
  ctx.fillRect(cx + 46, cy -  6 + breathe, 3,  8);
  ctx.fillRect(cx + 51, cy -  5 + breathe, 3,  7);
  ctx.fillRect(cx + 56, cy -  5 + breathe, 3,  6);

  // ── Legs — uneven ─────────────────────────────────────────────────────────
  ctx.fillStyle = '#14061c';
  ctx.fillRect(cx - 26, cy - 16, 17, 20);   // left leg (slightly longer)
  ctx.fillRect(cx +  8, cy - 12, 15, 16);   // right leg (shorter)
  ctx.fillStyle = '#0e0414';
  ctx.fillRect(cx - 28, cy +  2, 19,  7);   // left foot
  ctx.fillRect(cx +  6, cy +  2, 17,  6);   // right foot

  // ── Body — wide, squat, dark violet-black ─────────────────────────────────
  [
    { dy: -56, w: 58, c: '#12061e' },
    { dy: -46, w: 76, c: '#180a28' },
    { dy: -36, w: 84, c: '#1c0c2e' },
    { dy: -26, w: 80, c: '#180a28' },
    { dy: -16, w: 62, c: '#12061e' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx - w / 2, cy + dy, w, 12);
  });
  // Fleshy pustules / texture
  ctx.fillStyle = '#2a1040';
  ctx.fillRect(cx - 26, cy - 52, 10,  7);
  ctx.fillRect(cx + 18, cy - 44, 10,  7);
  ctx.fillRect(cx - 34, cy - 30,  8,  6);

  // ── Head — oversized, shifted left (asymmetry) ────────────────────────────
  const hx = cx - 8;
  [
    { dy: -102, w: 50, c: '#14081e' },
    { dy:  -92, w: 68, c: '#1c0c2c' },
    { dy:  -82, w: 78, c: '#220e34' },
    { dy:  -72, w: 78, c: '#220e34' },
    { dy:  -62, w: 70, c: '#1c0c2c' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(hx - w / 2, cy + dy, w, 12);
  });
  // Asymmetric brow ridge — heavy on left, receding on right
  ctx.fillStyle = '#0c0414';
  ctx.fillRect(hx - 40, cy - 102, 58, 14);   // heavy left brow
  ctx.fillRect(hx + 18, cy -  98, 22,  8);   // lighter right brow

  // ── Mouth / teeth — three rows ────────────────────────────────────────────
  // Dark oral cavity
  ctx.fillStyle = '#04010a';
  ctx.fillRect(hx - 36, cy - 68, 72, 18);
  // Lower jaw base (moves with breathe)
  ctx.fillStyle = '#0c0618';
  ctx.fillRect(hx - 34, cy - 52 + breathe, 68, 10);

  // ROW 3 — back/inner row: dim violet, partially hidden
  ctx.fillStyle = '#3a1850';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(hx - 26 + i * 13, cy - 68,            8,  9);  // upper back
    ctx.fillRect(hx - 23 + i * 13, cy - 51 + breathe,  8,  7);  // lower back
  }

  // ROW 2 — middle row: muted bone-grey
  ctx.fillStyle = '#7a6090';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(hx - 32 + i * 11, cy - 70,            7, 11);  // upper mid
    ctx.fillRect(hx - 30 + i * 11, cy - 50 + breathe,  7,  9);  // lower mid
  }

  // ROW 1 — front row: bright ivory, tallest
  ctx.fillStyle = '#ece4f0';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(hx - 34 + i * 11, cy - 72,            9, 14);  // upper front
    ctx.fillRect(hx - 32 + i * 11, cy - 49 + breathe,  9, 11);  // lower front
  }
  // One cracked/broken tooth — index 3, upper front
  ctx.fillStyle = '#8a7890';
  ctx.fillRect(hx - 34 + 3 * 11, cy - 72, 9, 7);
  // Gum flash / dark wet interior
  ctx.fillStyle = '#3c0828';
  ctx.fillRect(hx - 36, cy - 58, 72, 8);

  // ── Eyes — dramatically asymmetric ────────────────────────────────────────
  // LARGE left eye
  ctx.fillStyle = '#060208';
  ctx.fillRect(hx - 38, cy - 94, 26, 22);
  // Red iris layers
  ctx.fillStyle = '#8a0012';
  ctx.fillRect(hx - 36, cy - 92, 22, 18);
  ctx.fillStyle = '#c40020';
  ctx.fillRect(hx - 34, cy - 90, 18, 14);
  ctx.fillStyle = '#f01c2c';
  ctx.fillRect(hx - 31, cy - 88, 11,  9);
  // Dark slit pupil (vertical)
  ctx.fillStyle = '#020006';
  ctx.fillRect(hx - 28, cy - 90,  5, 16);
  // Angry red glint (highlight)
  ctx.fillStyle = '#ffc8c8';
  ctx.fillRect(hx - 33, cy - 90,  4,  4);

  // TINY right eye — beady, set wrong (too high, too close to centre)
  ctx.fillStyle = '#060208';
  ctx.fillRect(hx + 18, cy - 88, 13, 13);
  ctx.fillStyle = '#700012';
  ctx.fillRect(hx + 19, cy - 87, 11, 11);
  ctx.fillStyle = '#b00020';
  ctx.fillRect(hx + 20, cy - 86,  7,  7);
  ctx.fillStyle = '#ff1828';
  ctx.fillRect(hx + 21, cy - 85,  4,  4);
  // Tiny glint
  ctx.fillStyle = '#ffc8c8';
  ctx.fillRect(hx + 21, cy - 85,  2,  2);
}

// ─── Briar Warden battle sprite ───────────────────────────────────────────────
// Upright, wide-shouldered fen creature. Deep greens, amber eyes, thorn spines.
function drawBattleBriarWarden(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.04) * 2);

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs — thick, planted
  ctx.fillStyle = '#1a2c10';
  ctx.fillRect(cx - 22, cy - 16, 14, 38);
  ctx.fillRect(cx +  8, cy - 16, 14, 38);
  ctx.fillStyle = '#0e1808';
  ctx.fillRect(cx - 26, cy + 20, 18,  7);
  ctx.fillRect(cx +  8, cy + 20, 18,  7);

  // Body — wide, squat, hunched
  [
    { dy: -48, w: 54, x: cx - 27, c: '#1e3412' },
    { dy: -40, w: 60, x: cx - 30, c: '#263e1a' },
    { dy: -32, w: 62, x: cx - 31, c: '#2e4820' },
    { dy: -24, w: 60, x: cx - 30, c: '#263e1a' },
    { dy: -16, w: 54, x: cx - 27, c: '#1e3412' },
  ].forEach(({ dy, w, x, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, cy + dy + sway, w, 9);
  });

  // Thorn spines from back — irregular heights
  const wardenThorns = [
    { x: cx - 22, h: 16 }, { x: cx - 12, h: 22 },
    { x: cx -  2, h: 28 }, { x: cx +  8, h: 24 },
    { x: cx + 17, h: 18 }, { x: cx + 24, h: 12 },
  ];
  ctx.fillStyle = '#385c22';
  wardenThorns.forEach(({ x, h }) => ctx.fillRect(x, cy - 48 - h + sway, 6, h));
  ctx.fillStyle = '#5a8838';
  wardenThorns.forEach(({ x, h }) => ctx.fillRect(x + 1, cy - 48 - h + sway, 3, 5));

  // Arms — long, clawed
  ctx.fillStyle = '#1a2c10';
  ctx.fillRect(cx - 46, cy - 46 + sway, 16, 48);
  ctx.fillRect(cx + 30,  cy - 46 + sway, 16, 48);
  // Claws — three per hand
  ctx.fillStyle = '#4c7030';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(cx - 48 + i * 5, cy + 2 + sway,  4, 14);
    ctx.fillRect(cx + 32 + i * 5, cy + 2 + sway,  4, 14);
  }

  // Neck
  ctx.fillStyle = '#263e1a';
  ctx.fillRect(cx - 14, cy - 62 + sway, 28, 18);

  // Head — broad and low
  ctx.fillStyle = '#1e3412';
  ctx.fillRect(cx - 20, cy - 90 + sway, 40, 30);
  // Heavy brow ridge
  ctx.fillStyle = '#0e1808';
  ctx.fillRect(cx - 22, cy - 92 + sway, 44, 8);
  // Snout
  ctx.fillStyle = '#162808';
  ctx.fillRect(cx - 16, cy - 68 + sway, 32, 12);
  // Teeth — small and irregular
  ctx.fillStyle = '#b8b090';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(cx - 14 + i * 6, cy - 70 + sway, 4, 6);
  }
  // Eyes — bright amber-orange
  ctx.fillStyle = '#803400';
  ctx.fillRect(cx - 16, cy - 88 + sway, 11, 11);
  ctx.fillRect(cx +  5, cy - 88 + sway, 11, 11);
  ctx.fillStyle = '#c05000';
  ctx.fillRect(cx - 14, cy - 86 + sway,  7,  7);
  ctx.fillRect(cx +  7, cy - 86 + sway,  7,  7);
  ctx.fillStyle = '#e87820';
  ctx.fillRect(cx - 13, cy - 85 + sway,  4,  4);
  ctx.fillRect(cx +  8, cy - 85 + sway,  4,  4);
}

// Reed Grappler — wide armoured crustacean; eye stalks, heavy pincers, muddy shell
function drawBattleReedGrappler(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.04) * 2);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 50, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Walking legs (thin, jointed)
  ctx.fillStyle = '#5a3a18';
  ctx.fillRect(cx - 30, cy - 16 + sway,  4, 20);
  ctx.fillRect(cx - 38, cy - 20 + sway,  4, 22);
  ctx.fillRect(cx - 44, cy - 12 + sway,  4, 15);
  ctx.fillRect(cx + 26, cy - 16 + sway,  4, 20);
  ctx.fillRect(cx + 34, cy - 20 + sway,  4, 22);
  ctx.fillRect(cx + 40, cy - 12 + sway,  4, 15);

  // Carapace body — wide oval dome
  [
    { dy: -50, w: 26, c: '#4e3818' },
    { dy: -42, w: 42, c: '#6e5228' },
    { dy: -34, w: 52, c: '#836030' },
    { dy: -26, w: 56, c: '#906838' },
    { dy: -18, w: 52, c: '#846030' },
    { dy: -10, w: 42, c: '#6e5228' },
    { dy:  -2, w: 28, c: '#503a1c' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx - w / 2, cy + dy + sway, w, 9);
  });

  // Shell highlight (top-left sheen)
  ctx.fillStyle = '#c09858';
  ctx.fillRect(cx - 20, cy - 46 + sway, 16,  5);
  ctx.fillRect(cx - 16, cy - 52 + sway, 10,  4);

  // Left claw arm
  ctx.fillStyle = '#6a4828';
  ctx.fillRect(cx - 54, cy - 38 + sway, 30, 10);
  ctx.fillStyle = '#7a5630';
  ctx.fillRect(cx - 62, cy - 30 + sway, 14,  8);
  // Left pincer blades
  ctx.fillStyle = '#402810';
  ctx.fillRect(cx - 70, cy - 44 + sway, 10, 16);
  ctx.fillRect(cx - 70, cy - 28 + sway, 10, 10);

  // Right claw arm
  ctx.fillStyle = '#6a4828';
  ctx.fillRect(cx + 24, cy - 38 + sway, 30, 10);
  ctx.fillStyle = '#7a5630';
  ctx.fillRect(cx + 48, cy - 30 + sway, 14,  8);
  // Right pincer blades
  ctx.fillStyle = '#402810';
  ctx.fillRect(cx + 60, cy - 44 + sway, 10, 16);
  ctx.fillRect(cx + 60, cy - 28 + sway, 10, 10);

  // Head section (front of carapace)
  ctx.fillStyle = '#7a5a2e';
  ctx.fillRect(cx - 18, cy - 60 + sway, 36, 12);

  // Eye stalks
  ctx.fillStyle = '#5a4020';
  ctx.fillRect(cx - 16, cy - 72 + sway,  5, 14);
  ctx.fillRect(cx + 11, cy - 72 + sway,  5, 14);
  // Eyes — red, glowing
  ctx.fillStyle = '#d81818';
  ctx.fillRect(cx - 17, cy - 76 + sway,  9,  7);
  ctx.fillRect(cx + 10, cy - 76 + sway,  9,  7);
  ctx.fillStyle = `rgba(255,80,60,${0.6 + Math.sin(tick * 0.07) * 0.2})`;
  ctx.fillRect(cx - 15, cy - 75 + sway,  6,  5);
  ctx.fillRect(cx + 11, cy - 75 + sway,  6,  5);
}

// Silt Lurker — sinuous eel-like predator; coiled body, wide maw, yellow slit eyes
function drawBattleSiltLurker(cx, cy) {
  const wave = Math.round(Math.sin(tick * 0.065) * 4);

  // Depth aura at base
  ctx.fillStyle = 'rgba(10,20,30,0.20)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 28, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail coil — low to ground, thick rings
  ctx.fillStyle = '#1c2830';
  ctx.fillRect(cx - 22, cy -  8, 44, 16);
  ctx.fillStyle = '#253240';
  ctx.fillRect(cx - 16, cy - 18, 32, 12);

  // Lower body pillar
  ctx.fillStyle = '#2a3c4a';
  ctx.fillRect(cx - 13, cy - 38, 26, 22);

  // Mid-body, slightly offset (S-curve begins)
  ctx.fillStyle = '#324858';
  ctx.fillRect(cx - 6 + wave, cy - 60, 22, 24);

  // Iridescent lateral stripe (mid body)
  ctx.fillStyle = '#3e6070';
  ctx.fillRect(cx - 2,        cy - 36,  8, 14);
  ctx.fillRect(cx + wave,     cy - 58,  6, 10);

  // Upper body — curves back opposite way
  ctx.fillStyle = '#2c4252';
  ctx.fillRect(cx - 10 - wave / 2, cy - 82, 20, 24);

  // Neck taper
  ctx.fillStyle = '#28404e';
  ctx.fillRect(cx - 8 - wave / 2, cy - 100, 16, 20);

  // Head — broad flat jaw
  ctx.fillStyle = '#1e2e3c';
  ctx.fillRect(cx - 24 - wave / 2, cy - 118, 48, 20);
  ctx.fillStyle = '#253848';
  ctx.fillRect(cx - 20 - wave / 2, cy - 132, 40, 16);

  // Jaw line / mouth slot
  ctx.fillStyle = '#141c24';
  ctx.fillRect(cx - 22 - wave / 2, cy - 112, 44,  6);
  // Teeth
  ctx.fillStyle = '#c8d4c8';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(cx - 18 - wave / 2 + i * 7, cy - 112, 4, 5);
  }

  // Eyes — yellow, slit pupils
  ctx.fillStyle = '#d8d800';
  ctx.fillRect(cx - 17 - wave / 2, cy - 130, 10,  8);
  ctx.fillRect(cx +  7 - wave / 2, cy - 130, 10,  8);
  ctx.fillStyle = '#101408';
  ctx.fillRect(cx - 13 - wave / 2, cy - 128,  4,  5);
  ctx.fillRect(cx + 10 - wave / 2, cy - 128,  4,  5);
  // Eye glow
  ctx.fillStyle = `rgba(210,210,0,${0.45 + Math.sin(tick * 0.09) * 0.25})`;
  ctx.fillRect(cx - 16 - wave / 2, cy - 130,  8,  7);
  ctx.fillRect(cx +  8 - wave / 2, cy - 130,  8,  7);
}

function drawBattleMulholland(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.04) * 3);

  // Ground shadow — wider than it should be
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 44, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lower body — bloated, asymmetric
  ctx.fillStyle = '#1e1208';
  ctx.fillRect(cx - 32 + sway, cy - 28, 62, 32);
  ctx.fillStyle = '#2a1a0a';
  ctx.fillRect(cx - 28 + sway, cy - 32, 54, 12);

  // Pustule clusters — asymmetrically placed
  ctx.fillStyle = '#3a2808';
  ctx.beginPath(); ctx.ellipse(cx - 18 + sway, cy - 18, 8, 6, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 22 + sway,  cy - 8, 6, 5, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx +  5 + sway, cy - 26, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Pustule highlights
  ctx.fillStyle = '#4a3412';
  ctx.fillRect(cx - 22 + sway, cy - 22, 4, 3);
  ctx.fillRect(cx + 20 + sway, cy - 11, 3, 3);

  // Torso — too short, wrong shape
  ctx.fillStyle = '#160e04';
  ctx.fillRect(cx - 18 + sway, cy - 68, 34, 38);
  ctx.fillStyle = '#1e1208';
  ctx.fillRect(cx - 14 + sway, cy - 74, 26, 10);

  // Arms — different lengths; one elbow bends the wrong way
  ctx.fillStyle = '#1a0e06';
  ctx.fillRect(cx - 42 + sway, cy - 62, 24, 8);   // left arm — too long
  ctx.fillRect(cx - 42 + sway, cy - 54, 8,  18);  // left forearm — drooping wrong
  ctx.fillRect(cx + 20 + sway, cy - 60, 18, 8);   // right arm — shorter
  ctx.fillRect(cx + 30 + sway, cy - 64, 8,  12);  // right forearm — angles up oddly

  // Neck — too thin, slightly off-center
  ctx.fillStyle = '#120a04';
  ctx.fillRect(cx - 6 + sway + 4, cy - 86, 10, 16);

  // Head — wrong proportions, too flat, too wide
  ctx.fillStyle = '#1a1008';
  ctx.fillRect(cx - 28 + sway, cy - 108, 54, 24);
  ctx.fillStyle = '#221408';
  ctx.fillRect(cx - 22 + sway, cy - 118, 42, 14);

  // Eyes — three of them; one where it shouldn't be
  // Main left eye — large, bloodshot-pale
  ctx.fillStyle = '#e8d8b8';
  ctx.fillRect(cx - 20 + sway, cy - 114, 12, 9);
  ctx.fillStyle = '#8a0808';
  ctx.fillRect(cx - 16 + sway, cy - 112,  5, 5);
  // Main right eye — smaller, sunken
  ctx.fillStyle = '#c8b898';
  ctx.fillRect(cx +  6 + sway, cy - 112,  9, 7);
  ctx.fillStyle = '#6a0606';
  ctx.fillRect(cx +  9 + sway, cy - 111,  4, 4);
  // Third eye — wrong position, between and below
  ctx.fillStyle = '#d0c080';
  ctx.fillRect(cx -  2 + sway, cy - 101,  7, 6);
  ctx.fillStyle = '#503000';
  ctx.fillRect(cx +  0 + sway, cy -  99,  3, 3);

  // Mouth — too wide, uneven
  ctx.fillStyle = '#0a0604';
  ctx.fillRect(cx - 24 + sway, cy -  91, 46, 5);
  ctx.fillStyle = '#d8c8a8';
  for (let i = 0; i < 7; i++) {
    if (i === 2 || i === 5) continue;  // gaps in the teeth
    ctx.fillRect(cx - 22 + sway + i * 6, cy - 91, 4, 4);
  }

  // Ambient glow — sickly, brownish
  ctx.fillStyle = `rgba(60,30,10,${0.25 + Math.sin(tick * 0.06) * 0.1})`;
  ctx.beginPath();
  ctx.ellipse(cx + sway, cy - 60, 50, 70, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Corpse Slug — enormous pale slug; low to the ground, bloated, slick with rot-smell mucus
function drawBattleCorpseSlug(cx, cy) {
  const pulse = Math.round(Math.sin(tick * 0.03) * 2);

  // Mucus trail — wide, semi-transparent, spreading behind the body
  ctx.fillStyle = 'rgba(160, 180, 100, 0.22)';
  ctx.beginPath(); ctx.ellipse(cx + 30, cy + 4, 48, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(140, 160, 80, 0.15)';
  ctx.beginPath(); ctx.ellipse(cx + 50, cy + 6, 28, 6, 0, 0, Math.PI * 2); ctx.fill();

  // Body shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 6, 60, 12, 0, 0, Math.PI * 2); ctx.fill();

  // Tail taper — pale, streaked grey
  ctx.fillStyle = '#b0b89a';
  ctx.fillRect(cx + 28, cy - 8, 34, 18);
  ctx.fillStyle = '#c4ccaa';
  ctx.fillRect(cx + 36, cy - 4, 22, 10);

  // Lower body — main mass, swollen and uneven
  ctx.fillStyle = '#c8cdb0';
  ctx.fillRect(cx - 20, cy - 22, 56, 30);
  ctx.fillStyle = '#d4d9bc';
  ctx.fillRect(cx - 24, cy - 14, 52, 18);
  // Corpse blotches — dark rot patches on the skin
  ctx.fillStyle = '#8a9070';
  ctx.fillRect(cx +  4, cy - 18, 14,  8);
  ctx.fillRect(cx - 14, cy -  6, 10,  6);
  ctx.fillRect(cx + 20, cy -  4, 12,  5);
  ctx.fillStyle = '#707860';
  ctx.fillRect(cx +  6, cy - 16, 8,  5);

  // Upper body — neck hump, slight pulse
  ctx.fillStyle = '#bfc6a6';
  ctx.fillRect(cx - 36, cy - 38 - pulse, 52, 22);
  ctx.fillStyle = '#cad1b0';
  ctx.fillRect(cx - 32, cy - 44 - pulse, 44, 12);

  // Head — flat, wide, slightly raised
  ctx.fillStyle = '#b8bfa0';
  ctx.fillRect(cx - 48, cy - 50 - pulse, 52, 24);
  ctx.fillStyle = '#c8cfa8';
  ctx.fillRect(cx - 44, cy - 58 - pulse, 44, 12);

  // Mouth — horizontal slit, slightly open
  ctx.fillStyle = '#3a3020';
  ctx.fillRect(cx - 40, cy - 44 - pulse, 46, 5);
  // Mouth mucus gleam
  ctx.fillStyle = 'rgba(180,190,120,0.4)';
  ctx.fillRect(cx - 38, cy - 43 - pulse, 42, 2);

  // Eye stalks — two thin protrusions, angled outward
  ctx.fillStyle = '#a0a888';
  ctx.fillRect(cx - 38, cy - 72 - pulse,  5, 18);  // left stalk
  ctx.fillRect(cx - 16, cy - 68 - pulse,  5, 14);  // right stalk
  // Eyes — dark, wet
  ctx.fillStyle = '#181808';
  ctx.fillRect(cx - 40, cy - 78 - pulse,  9,  8);  // left eye
  ctx.fillRect(cx - 18, cy - 74 - pulse,  9,  8);  // right eye
  // Eye gloss
  ctx.fillStyle = 'rgba(220,230,180,0.55)';
  ctx.fillRect(cx - 39, cy - 77 - pulse,  4,  3);
  ctx.fillRect(cx - 17, cy - 73 - pulse,  4,  3);

  // Slime sheen over body
  ctx.fillStyle = `rgba(170,185,110,${0.12 + Math.sin(tick * 0.05) * 0.06})`;
  ctx.beginPath(); ctx.ellipse(cx - 8, cy - 24 - pulse / 2, 56, 34, 0, 0, Math.PI * 2); ctx.fill();
}

// ─── Rotwood Troll battle sprite (FAR_ENEMY_TEMPLATES) ────────────────────────
// Regenerating swamp brute — very high HP, slow, hits hard. Bark-fused hide,
// hunched knuckle-dragging posture, dim regenerating glow on a wound patch.
function drawBattleRotwoodTroll(cx, cy) {
  const breathe = Math.round(Math.sin(tick * 0.025) * 2); // slow, heavy breathing
  const regen   = 0.15 + Math.sin(tick * 0.05) * 0.10;    // pulsing regen glow

  // Ground shadow — big and heavy
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 46, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs — thick, stumpy, planted wide
  ctx.fillStyle = '#3a3222';
  ctx.fillRect(cx - 30, cy - 20, 18, 26);
  ctx.fillRect(cx + 12, cy - 20, 18, 26);
  ctx.fillStyle = '#2c2618';
  ctx.fillRect(cx - 32, cy + 2, 22, 8);   // left foot
  ctx.fillRect(cx + 10, cy + 2, 22, 8);   // right foot

  // Lower body — hunched mass, bark-mottled
  ctx.fillStyle = '#465030';
  ctx.fillRect(cx - 34, cy - 46 + breathe, 68, 32);
  ctx.fillStyle = '#526038';
  ctx.fillRect(cx - 30, cy - 40 + breathe, 60, 20);
  // Bark patches — rough brown plates fused into the hide
  ctx.fillStyle = '#4a3a22';
  ctx.fillRect(cx - 26, cy - 38 + breathe, 16, 12);
  ctx.fillRect(cx + 2,  cy - 30 + breathe, 20, 10);
  ctx.fillRect(cx - 6,  cy - 44 + breathe, 12, 8);
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(cx - 22, cy - 34 + breathe, 8, 5);
  ctx.fillRect(cx + 8,  cy - 26 + breathe, 8, 4);

  // Regenerating wound — faint pulsing moss-green glow, low on the torso
  ctx.fillStyle = `rgba(140,200,60,${regen})`;
  ctx.beginPath();
  ctx.ellipse(cx - 10, cy - 24 + breathe, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shoulders — broad, uneven
  ctx.fillStyle = '#3e4628';
  ctx.fillRect(cx - 44, cy - 58 + breathe, 24, 20);  // left shoulder
  ctx.fillRect(cx + 20, cy - 56 + breathe, 24, 18);  // right shoulder

  // Long dangling arms — knuckle-dragging
  ctx.fillStyle = '#3a4224';
  ctx.fillRect(cx - 46, cy - 42 + breathe, 12, 40);  // left upper arm
  ctx.fillRect(cx - 50, cy - 4,  16, 14);            // left forearm/fist, reaching low
  ctx.fillRect(cx + 34, cy - 40 + breathe, 12, 36);  // right upper arm
  ctx.fillRect(cx + 32, cy - 6,  16, 14);            // right forearm/fist
  ctx.fillStyle = '#2e3420';
  ctx.fillRect(cx - 50, cy + 6,  16, 6);   // left knuckles
  ctx.fillRect(cx + 32, cy + 4,  16, 6);   // right knuckles

  // Neck / head — small relative to the body, heavy sunken brow
  ctx.fillStyle = '#3e4626';
  ctx.fillRect(cx - 16, cy - 76 + breathe, 32, 22);
  ctx.fillStyle = '#343c20';
  ctx.fillRect(cx - 14, cy - 70 + breathe, 12, 10);  // brow shadow left
  ctx.fillRect(cx +  2, cy - 70 + breathe, 12, 10);  // brow shadow right

  // Jaw — jutting, uneven tusks
  ctx.fillStyle = '#2c3218';
  ctx.fillRect(cx - 12, cy - 58 + breathe, 24, 10);
  ctx.fillStyle = '#c8bc94';
  ctx.fillRect(cx - 10, cy - 54 + breathe, 4, 8);
  ctx.fillRect(cx +  6, cy - 54 + breathe, 4, 8);

  // Eyes — dim, ancient, faintly luminous
  const eyeGlow = 0.45 + Math.sin(tick * 0.04) * 0.15;
  ctx.fillStyle = `rgba(200,210,120,${eyeGlow})`;
  ctx.fillRect(cx - 10, cy - 68 + breathe, 6, 5);
  ctx.fillRect(cx +  4, cy - 68 + breathe, 6, 5);
  ctx.fillStyle = '#0c0e06';
  ctx.fillRect(cx -  9, cy - 67 + breathe, 3, 3);
  ctx.fillRect(cx +  5, cy - 67 + breathe, 3, 3);
}

// ─── Bog Serpent battle sprite (FAR_ENEMY_TEMPLATES) ──────────────────────────
// Massive wetland snake — high HP, good speed, surfaces to strike then sinks
// back under the mud between fights. Long sinuous body, half-submerged base.
function drawBattleBogSerpent(cx, cy) {
  const undulate = (i) => Math.round(Math.sin(tick * 0.07 + i * 0.9) * 6);
  const flick    = Math.round(Math.sin(tick * 0.12) * 3); // tongue flick

  // Mud/water the serpent is rising out of
  ctx.fillStyle = 'rgba(70,60,30,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 14, 56, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(90,110,60,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx + 10, cy + 12, 40, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body — S-curved chain of segments, each offset by its own undulation
  const segments = [
    { dx:  34, dy:   6, w: 20, h: 16 },
    { dx:  18, dy:  -6, w: 22, h: 18 },
    { dx:   0, dy: -16, w: 24, h: 20 },
    { dx: -18, dy: -22, w: 24, h: 20 },
    { dx: -34, dy: -30, w: 22, h: 18 },
  ];
  segments.forEach((s, i) => {
    const sway = undulate(i);
    ctx.fillStyle = i % 2 === 0 ? '#3a5028' : '#324622';
    ctx.fillRect(cx + s.dx - s.w / 2, cy + s.dy + sway - s.h / 2, s.w, s.h);
  });
  // Belly highlight along the underside of the curve
  segments.forEach((s, i) => {
    const sway = undulate(i);
    ctx.fillStyle = '#4a6836';
    ctx.fillRect(cx + s.dx - s.w / 2 + 3, cy + s.dy + sway + s.h / 2 - 6, s.w - 6, 5);
  });
  // Dark diamond scale markings down the spine
  ctx.fillStyle = '#20300f';
  segments.forEach((s, i) => {
    const sway = undulate(i);
    ctx.fillRect(cx + s.dx - 4, cy + s.dy + sway - s.h / 2 + 3, 8, 6);
  });

  // Head — flattened, wide behind the jaw, at the near (front) end of the chain
  const headSway = undulate(segments.length);
  const headX = cx + 34 + 20;
  const headY = cy + 6 + headSway;
  ctx.fillStyle = '#3a5028';
  ctx.fillRect(headX - 6, headY - 10, 26, 20);
  ctx.fillStyle = '#2c4020';
  ctx.fillRect(headX - 8, headY - 6, 10, 12);  // brow ridge

  // Fangs
  ctx.fillStyle = '#e8e2c8';
  ctx.fillRect(headX + 14, headY + 6, 4, 8);
  ctx.fillRect(headX + 18, headY + 4, 4, 7);

  // Forked tongue flick
  ctx.strokeStyle = 'rgba(200,80,90,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(headX + 22, headY);
  ctx.lineTo(headX + 30 + flick, headY - 3);
  ctx.moveTo(headX + 22, headY);
  ctx.lineTo(headX + 30 + flick, headY + 3);
  ctx.stroke();

  // Eyes — narrow, reptilian
  ctx.fillStyle = '#e8d840';
  ctx.fillRect(headX - 4, headY - 4, 5, 4);
  ctx.fillRect(headX + 6, headY - 6, 5, 4);
  ctx.fillStyle = '#100c04';
  ctx.fillRect(headX - 2, headY - 3, 2, 3);
  ctx.fillRect(headX + 8, headY - 5, 2, 3);
}

// ─── Fen Lurker battle sprite (FAR_ENEMY_TEMPLATES) ───────────────────────────
// Ambush predator — high speed, solid attack, moderate HP. Hunts by
// stillness first, then a sudden pounce. Reed-camouflaged, coiled low,
// built to spring.
function drawBattleFenLurker(cx, cy) {
  const twitch = Math.round(Math.sin(tick * 0.09) * 1); // alert, restless

  // Ground shadow — low and wide (crouched stance)
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 36, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Reed camouflage fronds behind it — it's still half-hidden in them
  ctx.fillStyle = 'rgba(80,110,50,0.35)';
  ctx.fillRect(cx - 40, cy - 30, 4, 34);
  ctx.fillRect(cx - 32, cy - 36, 3, 40);
  ctx.fillRect(cx + 30, cy - 32, 4, 36);
  ctx.fillRect(cx + 38, cy - 26, 3, 30);

  // Hind legs — coiled, powerful, ready to spring
  ctx.fillStyle = '#33421e';
  ctx.fillRect(cx + 10, cy - 24, 16, 14);
  ctx.fillRect(cx + 16, cy - 12, 10, 18);
  ctx.fillStyle = '#28351a';
  ctx.fillRect(cx + 14, cy + 2, 14, 6);   // rear foot, planted
  // Front legs — low, close together
  ctx.fillStyle = '#3a4a24';
  ctx.fillRect(cx - 20, cy - 14, 8, 18);
  ctx.fillRect(cx - 22, cy + 2,  12, 6);

  // Body — low, sleek, mottled marsh camouflage
  ctx.fillStyle = '#3c4d26';
  ctx.fillRect(cx - 26, cy - 26, 44, 18);
  ctx.fillStyle = '#48602e';
  ctx.fillRect(cx - 22, cy - 22, 36, 10);
  // Camouflage blotches
  ctx.fillStyle = '#2a3818';
  ctx.fillRect(cx - 18, cy - 24, 8, 6);
  ctx.fillRect(cx - 2,  cy - 18, 10, 5);
  ctx.fillRect(cx + 10, cy - 24, 7, 5);
  ctx.fillStyle = '#5a7238';
  ctx.fillRect(cx - 8, cy - 22, 6, 4);

  // Neck, low and stretched forward
  ctx.fillStyle = '#37461f';
  ctx.fillRect(cx - 38, cy - 24, 16, 12);

  // Head — flattened, forward-facing eyes for ambush hunting
  ctx.fillStyle = '#33421d';
  ctx.fillRect(cx - 52, cy - 26, 18, 14);
  ctx.fillStyle = '#28351a';
  ctx.fillRect(cx - 56, cy - 20, 8, 8);  // snout

  // Eyes — large, alert, forward-facing
  const alert = 0.6 + Math.sin(tick * 0.1) * 0.2;
  ctx.fillStyle = `rgba(220,210,60,${alert})`;
  ctx.fillRect(cx - 46 + twitch, cy - 24, 6, 5);
  ctx.fillRect(cx - 36 + twitch, cy - 24, 6, 5);
  ctx.fillStyle = '#0a0c04';
  ctx.fillRect(cx - 44 + twitch, cy - 22, 2, 3);
  ctx.fillRect(cx - 34 + twitch, cy - 22, 2, 3);

  // Low ridge of dorsal spikes — small, functional not decorative
  ctx.fillStyle = '#243014';
  [cx - 14, cx - 4, cx + 6].forEach(x => ctx.fillRect(x, cy - 30, 4, 6));
}

// ─── Thornback battle sprite (FAR_ENEMY_TEMPLATES) ────────────────────────────
// Armored bog beast — very high defense, moderate attack, slow. Squat,
// heavily plated, low centre of gravity built to brace and absorb hits.
// The dorsal spines are load-bearing weapons, not display.
function drawBattleThornback(cx, cy) {
  const settle = Math.round(Math.sin(tick * 0.02) * 1); // barely moves

  // Ground shadow — heavy and wide
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 42, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs — four short, thick, planted wide
  ctx.fillStyle = '#4a4432';
  ctx.fillRect(cx - 30, cy - 14, 12, 20);
  ctx.fillRect(cx - 12, cy - 10, 11, 18);
  ctx.fillRect(cx + 2,  cy - 10, 11, 18);
  ctx.fillRect(cx + 18, cy - 14, 12, 20);
  ctx.fillStyle = '#38341f';
  ctx.fillRect(cx - 32, cy + 4, 15, 6);
  ctx.fillRect(cx + 17, cy + 4, 15, 6);

  // Shell — broad, domed, layered armor plating
  ctx.fillStyle = '#5c5638';
  ctx.fillRect(cx - 38, cy - 40 + settle, 76, 26);
  ctx.fillStyle = '#6c6644';
  ctx.fillRect(cx - 32, cy - 46 + settle, 64, 16);
  ctx.fillStyle = '#4c4830';
  ctx.fillRect(cx - 26, cy - 50 + settle, 52, 10);

  // Plate seams
  ctx.fillStyle = '#3a3622';
  ctx.fillRect(cx - 14, cy - 44 + settle, 3, 24);
  ctx.fillRect(cx + 12, cy - 44 + settle, 3, 24);

  // Dorsal spines — the load-bearing weapon row, largest at centre
  const spineHeights = [10, 16, 22, 18, 12];
  ctx.fillStyle = '#7a7250';
  spineHeights.forEach((h, i) => {
    const x = cx - 24 + i * 12;
    ctx.beginPath();
    ctx.moveTo(x - 5, cy - 50 + settle);
    ctx.lineTo(x + 5, cy - 50 + settle);
    ctx.lineTo(x, cy - 50 - h + settle);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = '#9a9268';
  spineHeights.forEach((h, i) => {
    const x = cx - 24 + i * 12;
    ctx.fillRect(x - 1, cy - 50 - h + settle, 2, Math.floor(h * 0.4));
  });

  // Head — low, tucked, thick plating
  ctx.fillStyle = '#5c5638';
  ctx.fillRect(cx - 52, cy - 30 + settle, 20, 16);
  ctx.fillStyle = '#4c4830';
  ctx.fillRect(cx - 56, cy - 24 + settle, 8, 8);  // snout, blunt

  // Eyes — small, deep-set
  ctx.fillStyle = '#1c1a10';
  ctx.fillRect(cx - 46, cy - 26 + settle, 4, 4);
  ctx.fillRect(cx - 38, cy - 26 + settle, 4, 4);
  ctx.fillStyle = 'rgba(160,150,90,0.6)';
  ctx.fillRect(cx - 45, cy - 25 + settle, 2, 2);
  ctx.fillRect(cx - 37, cy - 25 + settle, 2, 2);
}

// ─── North Basin — Silt Flats battle sprites (NORTH_BASIN_ENEMY_TEMPLATES) ────
// Silt Crab — small shelled crustacean stranded by the retreating waterline;
// wetter and muddier than Stone Crawler, and noticeably smaller/lower.
function drawBattleSiltCrab(cx, cy) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 38, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs (2 per side, short, still dripping wet mud)
  ctx.fillStyle = '#4a4438';
  ctx.fillRect(cx - 36, cy - 12, 14, 7);  ctx.fillRect(cx - 38, cy - 4, 8, 9);
  ctx.fillRect(cx - 32, cy + 2,  12, 7);
  ctx.fillRect(cx + 22, cy - 12, 14, 7);  ctx.fillRect(cx + 30, cy - 4, 8, 9);
  ctx.fillRect(cx + 20, cy + 2,  12, 7);

  // Shell — mottled grey-green, silt-caked
  ctx.fillStyle = '#565a44';
  ctx.fillRect(cx - 30, cy - 34, 60, 26);
  ctx.fillStyle = '#666a50';
  ctx.fillRect(cx - 24, cy - 30, 48, 16);
  // Drying silt patches on the shell
  ctx.fillStyle = '#7a7256';
  ctx.fillRect(cx - 18, cy - 28, 12, 8);
  ctx.fillRect(cx +  6, cy - 22, 10, 6);
  // Shell seam
  ctx.fillStyle = '#3a3c2e';
  ctx.fillRect(cx - 2, cy - 32, 4, 22);

  // Pincers — small, held low and forward
  ctx.fillStyle = '#4e5240';
  ctx.fillRect(cx - 44, cy - 10, 16, 8);
  ctx.fillRect(cx + 28, cy - 10, 16, 8);

  // Eyes on short stalks
  ctx.fillStyle = '#3a3c2e';
  ctx.fillRect(cx - 10, cy - 40, 3, 8);
  ctx.fillRect(cx +  7, cy - 40, 3, 8);
  ctx.fillStyle = '#1a1a10';
  ctx.fillRect(cx - 12, cy - 42, 7, 7);
  ctx.fillRect(cx +  5, cy - 42, 7, 7);
  ctx.fillStyle = '#c8b040';
  ctx.fillRect(cx - 10, cy - 40, 3, 3);
  ctx.fillRect(cx +  7, cy - 40, 3, 3);
}

// Mudflat Strider — long-legged wader adapted to walking exposed lakebed
// without sinking; small body, long probing bill, always slightly twitchy.
function drawBattleMudflatStrider(cx, cy) {
  const step = Math.round(Math.sin(tick * 0.11) * 3); // restless weight-shifting

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs — very long and thin, one slightly lifted
  ctx.fillStyle = '#8a7a5c';
  ctx.fillRect(cx - 14 + step, cy - 78, 4, 78);
  ctx.fillRect(cx +  9 - step, cy - 74, 4, 74);
  // Feet — splayed, built for soft ground
  ctx.fillStyle = '#7a6a4e';
  ctx.fillRect(cx - 20 + step, cy - 4, 16, 4);
  ctx.fillRect(cx +  3 - step, cy,     16, 4);

  // Body — small, round, feather-pale grey-brown
  ctx.fillStyle = '#9c9078';
  ctx.fillRect(cx - 18, cy - 96, 36, 24);
  ctx.fillStyle = '#aca088';
  ctx.fillRect(cx - 12, cy - 92, 24, 14);

  // Neck, stretched down toward the mud
  ctx.fillStyle = '#948858';
  ctx.fillRect(cx + 6, cy - 108, 8, 20);

  // Head, small, tilted, probing downward
  ctx.fillStyle = '#948858';
  ctx.fillRect(cx + 2, cy - 118, 18, 14);
  // Long thin bill, buried tip suggesting active probing
  ctx.fillStyle = '#5a5040';
  ctx.fillRect(cx + 16, cy - 112, 20, 4);

  // Eye — small, alert, yellow
  ctx.fillStyle = '#d8c840';
  ctx.fillRect(cx + 8, cy - 116, 4, 4);
  ctx.fillStyle = '#141008';
  ctx.fillRect(cx + 9, cy - 115, 2, 2);
}

// Basin Gull — scavenger gull come inland off the Thornmere for the
// die-offs on the exposed reservoir bed. White and grey, black wingtips,
// heavy yellow bill; stands square-on with the wings half-lifted, more
// belligerent than afraid.
function drawBattleBasinGull(cx, cy) {
  const bob   = Math.round(Math.sin(tick * 0.09) * 2);  // restless shifting
  const flick = Math.round(Math.sin(tick * 0.23) * 3);  // half-raised wing flick

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs — sturdy, dull yellow, set wide
  ctx.fillStyle = '#c8b048';
  ctx.fillRect(cx - 11, cy - 26, 4, 26);
  ctx.fillRect(cx +  7, cy - 26, 4, 26);
  // Webbed feet
  ctx.fillStyle = '#b09c3c';
  ctx.fillRect(cx - 16, cy - 3, 14, 3);
  ctx.fillRect(cx +  3, cy - 3, 14, 3);

  // Wings — grey mantle, half-lifted and twitching
  ctx.fillStyle = '#9aa2a8';
  ctx.fillRect(cx - 32, cy - 56 - flick + bob, 16, 26);
  ctx.fillRect(cx + 16, cy - 56 - flick + bob, 16, 26);
  // Black wingtips
  ctx.fillStyle = '#2a2c30';
  ctx.fillRect(cx - 32, cy - 34 - flick + bob, 16, 6);
  ctx.fillRect(cx + 16, cy - 34 - flick + bob, 16, 6);

  // Body — white breast, grey back
  ctx.fillStyle = '#b4bcc2';
  ctx.fillRect(cx - 20, cy - 62 + bob, 40, 20);
  ctx.fillStyle = '#e8eaec';
  ctx.fillRect(cx - 18, cy - 52 + bob, 36, 28);
  // Tail — short, black-barred
  ctx.fillStyle = '#d8dadc';
  ctx.fillRect(cx - 8, cy - 30 + bob, 16, 8);
  ctx.fillStyle = '#2a2c30';
  ctx.fillRect(cx - 8, cy - 24 + bob, 16, 3);

  // Neck and head — white, thrust slightly forward
  ctx.fillStyle = '#e8eaec';
  ctx.fillRect(cx - 8, cy - 84 + bob, 20, 24);
  // Bill — heavy, yellow, hooked tip, slightly open
  ctx.fillStyle = '#d8b838';
  ctx.fillRect(cx + 10, cy - 76 + bob, 18, 5);
  ctx.fillRect(cx + 24, cy - 72 + bob, 4, 4);   // hooked tip
  ctx.fillStyle = '#c0a028';
  ctx.fillRect(cx + 10, cy - 69 + bob, 14, 3);  // lower mandible, agape

  // Eye — pale, ringed, unfriendly
  ctx.fillStyle = '#e8e0c0';
  ctx.fillRect(cx + 1, cy - 80 + bob, 6, 6);
  ctx.fillStyle = '#141008';
  ctx.fillRect(cx + 3, cy - 78 + bob, 3, 3);
}

// Dispatcher — routes to the right sprite; ground creatures get a cy offset
function drawBattleDenWraith(cx, cy) {
  const drift = Math.round(Math.sin(tick * 0.04) * 3);

  // Ambient glow — cold violet
  ctx.fillStyle = `rgba(80,40,120,${0.18 + Math.sin(tick * 0.05) * 0.08})`;
  ctx.beginPath(); ctx.ellipse(cx, cy - 60 + drift, 30, 70, 0, 0, Math.PI * 2); ctx.fill();

  // Ground shadow — diffuse
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 18, 6, 0, 0, Math.PI * 2); ctx.fill();

  // Lower trailing wisps — dissolve into nothing
  ctx.fillStyle = 'rgba(30,15,50,0.55)';
  ctx.fillRect(cx - 8, cy - 12 + drift, 6, 18);
  ctx.fillRect(cx + 2, cy - 8 + drift, 5, 14);
  ctx.fillStyle = 'rgba(20,10,35,0.35)';
  ctx.fillRect(cx - 12, cy + 0 + drift, 4, 10);
  ctx.fillRect(cx + 8,  cy - 2 + drift, 4, 8);

  // Body — tall, thin, dark
  ctx.fillStyle = '#1a0e28';
  ctx.fillRect(cx - 10, cy - 60 + drift, 20, 68);
  ctx.fillStyle = '#221436';
  ctx.fillRect(cx - 7, cy - 64 + drift, 14, 10);

  // Arms — unnaturally long, hanging low
  ctx.fillStyle = '#160c22';
  ctx.fillRect(cx - 24, cy - 56 + drift, 14, 5);  // left arm
  ctx.fillRect(cx - 28, cy - 52 + drift, 5, 20);  // left forearm — drooping
  ctx.fillRect(cx + 10, cy - 54 + drift, 14, 5);  // right arm
  ctx.fillRect(cx + 23, cy - 50 + drift, 5, 18);  // right forearm

  // Neck — barely there
  ctx.fillStyle = '#120a1e';
  ctx.fillRect(cx - 4, cy - 84 + drift, 8, 20);

  // Head — too long vertically, slightly too wide
  ctx.fillStyle = '#1c1030';
  ctx.fillRect(cx - 14, cy - 116 + drift, 28, 34);
  ctx.fillStyle = '#241840';
  ctx.fillRect(cx - 10, cy - 120 + drift, 20, 8);

  // Eye voids — hollow, faintly luminous
  ctx.fillStyle = 'rgba(160,120,220,0.85)';
  ctx.fillRect(cx - 9, cy - 110 + drift, 7, 10);
  ctx.fillRect(cx + 2, cy - 110 + drift, 7, 10);
  ctx.fillStyle = '#0a0616';
  ctx.fillRect(cx - 7, cy - 108 + drift, 5, 7);
  ctx.fillRect(cx + 4, cy - 108 + drift, 4, 7);
  // Eye pulse
  ctx.fillStyle = `rgba(180,140,255,${0.4 + Math.sin(tick * 0.08) * 0.3})`;
  ctx.fillRect(cx - 8, cy - 110 + drift, 5, 8);
  ctx.fillRect(cx + 3, cy - 110 + drift, 5, 8);

  // Mouth — absent, except a thin horizontal void
  ctx.fillStyle = '#08040e';
  ctx.fillRect(cx - 8, cy - 92 + drift, 16, 3);
}

// Kolm — large heavyset brawler; broad shoulders, thick neck, fists raised
function drawBattleSailorBrawler(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.05) * 2);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 22, 7, 0, 0, Math.PI * 2); ctx.fill();

  // Legs — wide stance, thick
  ctx.fillStyle = '#3b2a1c';
  ctx.fillRect(cx - 16, cy - 26, 13, 30);  // left leg
  ctx.fillRect(cx + 3,  cy - 26, 13, 30);  // right leg
  ctx.fillStyle = '#2e1e10';
  ctx.fillRect(cx - 15, cy - 2, 11, 8);    // left boot
  ctx.fillRect(cx + 4,  cy - 2, 11, 8);    // right boot

  // Belt
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(cx - 18, cy - 30, 36, 5);

  // Torso — very broad
  ctx.fillStyle = '#8b5e3c';
  ctx.fillRect(cx - 20 + sway, cy - 72, 40, 44);
  // Shirt stripes
  ctx.fillStyle = '#7a5030';
  ctx.fillRect(cx - 20 + sway, cy - 72, 7, 44);
  ctx.fillRect(cx + 5 + sway,  cy - 72, 7, 44);

  // Left arm — raised, fist forward
  ctx.fillStyle = '#8b5e3c';
  ctx.fillRect(cx - 38 + sway, cy - 70, 18, 10); // upper arm
  ctx.fillRect(cx - 42 + sway, cy - 60, 14, 22); // forearm
  // Left fist
  ctx.fillStyle = '#7a4e2c';
  ctx.fillRect(cx - 46 + sway, cy - 64, 16, 14);

  // Right arm — cocked back
  ctx.fillStyle = '#8b5e3c';
  ctx.fillRect(cx + 20 + sway, cy - 68, 18, 10); // upper arm
  ctx.fillRect(cx + 24 + sway, cy - 56, 14, 20); // forearm
  // Right fist
  ctx.fillStyle = '#7a4e2c';
  ctx.fillRect(cx + 28 + sway, cy - 60, 14, 12);

  // Neck — thick
  ctx.fillStyle = '#8b5e3c';
  ctx.fillRect(cx - 8 + sway, cy - 82, 16, 12);

  // Head — square, heavy jaw
  ctx.fillStyle = '#8b5e3c';
  ctx.fillRect(cx - 16 + sway, cy - 114, 32, 34);
  // Jaw shadow
  ctx.fillStyle = '#7a4e2c';
  ctx.fillRect(cx - 14 + sway, cy - 90, 28, 12);

  // Short hair — dark
  ctx.fillStyle = '#1e110a';
  ctx.fillRect(cx - 16 + sway, cy - 116, 32, 8);
  ctx.fillRect(cx - 18 + sway, cy - 114, 4, 10); // sideburn L
  ctx.fillRect(cx + 14 + sway, cy - 114, 4, 10); // sideburn R

  // Eyes — small, set deep
  ctx.fillStyle = '#1a0e06';
  ctx.fillRect(cx - 10 + sway, cy - 106, 7, 6);
  ctx.fillRect(cx + 3 + sway,  cy - 106, 7, 6);
  ctx.fillStyle = '#e8c090';
  ctx.fillRect(cx - 9 + sway, cy - 105, 2, 3);  // eye gleam L
  ctx.fillRect(cx + 4 + sway, cy - 105, 2, 3);  // eye gleam R

  // Nose — broad
  ctx.fillStyle = '#7a4e2c';
  ctx.fillRect(cx - 4 + sway, cy - 100, 8, 8);

  // Mouth — wide grin (set teeth)
  ctx.fillStyle = '#1a0e06';
  ctx.fillRect(cx - 9 + sway, cy - 92, 18, 5);
  ctx.fillStyle = '#d4c0a0';
  ctx.fillRect(cx - 7 + sway, cy - 91, 4, 3);  // tooth
  ctx.fillRect(cx - 1 + sway, cy - 91, 4, 3);
  ctx.fillRect(cx + 4 + sway, cy - 91, 3, 3);

  // Knuckle details on left fist
  ctx.fillStyle = '#5a3010';
  ctx.fillRect(cx - 43 + sway, cy - 63, 3, 3);
  ctx.fillRect(cx - 38 + sway, cy - 63, 3, 3);
  ctx.fillRect(cx - 33 + sway, cy - 63, 3, 3);
}

// 23 — the number itself, floating in darkness, pulsing faintly
function drawBattle23(cx, cy) {
  const bob   = Math.sin(tick * 0.06) * 6;
  const pulse = 0.7 + Math.sin(tick * 0.09) * 0.3;
  const ey    = cy - 60 + Math.round(bob);

  // Outer glow — diffuse halo, colour-shifts slowly
  const hue = Math.floor((tick * 0.8) % 360);
  ctx.fillStyle = `hsla(${hue},60%,60%,${0.10 * pulse})`;
  ctx.beginPath(); ctx.ellipse(cx, ey, 52, 38, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsla(${hue},60%,70%,${0.08 * pulse})`;
  ctx.beginPath(); ctx.ellipse(cx, ey, 70, 52, 0, 0, Math.PI * 2); ctx.fill();

  // Shadow beneath — always grounded
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 2, 28, 8, 0, 0, Math.PI * 2); ctx.fill();

  // Text shadow layer (depth)
  ctx.save();
  ctx.font = 'bold 72px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(0,0,0,${0.55 * pulse})`;
  ctx.fillText('23', cx + 3, ey + 3);

  // Main number — white-hot core
  ctx.fillStyle = `rgba(255,255,255,${0.92 * pulse})`;
  ctx.fillText('23', cx, ey);

  // Thin colour rim matching hue
  ctx.fillStyle = `hsla(${hue},80%,75%,${0.5 * pulse})`;
  ctx.fillText('23', cx, ey);
  ctx.restore();
}

// Fen Witch — cursed hag; tattered dark-green robes, pointed hat, glowing yellow-green eyes
function drawBattleFenWitch(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.045) * 2);

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 10, 22, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cursed aura — faint green haze
  ctx.fillStyle = `rgba(40,80,10,${0.12 + Math.sin(tick * 0.06) * 0.05})`;
  ctx.beginPath();
  ctx.ellipse(cx + sway, cy - 25, 28, 46, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tattered robe skirt — flared hem
  ctx.fillStyle = '#1e2a10';
  ctx.fillRect(cx - 12,       cy - 10, 24, 22);
  ctx.fillRect(cx - 14 + sway, cy - 14, 10, 8);
  ctx.fillRect(cx +  4 + sway, cy - 14, 10, 8);
  // Ragged hem shreds
  ctx.fillStyle = '#162008';
  ctx.fillRect(cx - 15, cy + 8, 5, 8);
  ctx.fillRect(cx -  7, cy + 10, 4, 6);
  ctx.fillRect(cx +  3, cy + 9,  4, 7);
  ctx.fillRect(cx + 10, cy + 8,  5, 8);

  // Torso — hunched
  ctx.fillStyle = '#243018';
  ctx.fillRect(cx - 10 + sway, cy - 32, 20, 22);
  ctx.fillStyle = '#1a2410';
  ctx.fillRect(cx - 14 + sway, cy - 30, 6, 14);  // left shoulder drape
  ctx.fillRect(cx +  8 + sway, cy - 30, 6, 14);  // right shoulder drape

  // Long gnarled arms
  ctx.fillStyle = '#3a4020';
  ctx.fillRect(cx - 22 + sway, cy - 28, 8, 22);
  ctx.fillRect(cx + 14 + sway, cy - 28, 8, 22);
  // Claw fingers
  ctx.fillStyle = '#6a5830';
  ctx.fillRect(cx - 24 + sway, cy - 8, 3, 8);
  ctx.fillRect(cx - 20 + sway, cy - 6, 3, 7);
  ctx.fillRect(cx - 17 + sway, cy - 7, 3, 6);
  ctx.fillRect(cx + 17 + sway, cy - 8, 3, 8);
  ctx.fillRect(cx + 13 + sway, cy - 6, 3, 7);
  ctx.fillRect(cx + 10 + sway, cy - 7, 3, 6);

  // Head
  ctx.fillStyle = '#384028';
  ctx.fillRect(cx - 9 + sway, cy - 52, 18, 20);
  ctx.fillStyle = '#486038';
  ctx.fillRect(cx - 7 + sway, cy - 48, 14, 14);
  // Wild stringy hair
  ctx.fillStyle = '#141008';
  ctx.fillRect(cx - 12 + sway, cy - 56, 5, 14);
  ctx.fillRect(cx -  6 + sway, cy - 58, 4, 12);
  ctx.fillRect(cx +  2 + sway, cy - 58, 4, 12);
  ctx.fillRect(cx +  7 + sway, cy - 56, 5, 14);
  // Pointed hat
  ctx.fillStyle = '#1a2210';
  ctx.fillRect(cx - 10 + sway, cy - 60, 20, 8);   // brim
  ctx.fillRect(cx -  6 + sway, cy - 76, 12, 18);  // cone lower
  ctx.fillRect(cx -  3 + sway, cy - 88, 6, 14);   // cone upper
  ctx.fillStyle = '#080c06';
  ctx.fillRect(cx -  2 + sway, cy - 84, 4, 10);   // tip dark

  // Eyes — glowing yellow-green
  const eyeGlow = 0.5 + Math.sin(tick * 0.09) * 0.3;
  ctx.fillStyle = `rgba(130,190,20,${eyeGlow})`;
  ctx.fillRect(cx - 6 + sway, cy - 44, 5, 4);
  ctx.fillRect(cx + 1 + sway, cy - 44, 5, 4);
  ctx.fillStyle = '#040802';
  ctx.fillRect(cx - 5 + sway, cy - 43, 3, 2);
  ctx.fillRect(cx + 2 + sway, cy - 43, 3, 2);
}

// Hollow — animated empty plate armor; braces often, very high defense.
// "The shell is not empty. Something minimal is animating it. The original
// occupant is not in evidence." Reads as a hollow suit standing upright,
// gaps showing only darkness, with one faint ember deep in the chest void.
function drawBattleHollow(cx, cy) {
  const flicker = 0.4 + Math.sin(tick * 0.12) * 0.25;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.40)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Greaves / legs
  ctx.fillStyle = '#585c60';
  ctx.fillRect(cx - 20, cy - 30, 15, 32);
  ctx.fillRect(cx +  5, cy - 30, 15, 32);
  ctx.fillStyle = '#3c4044';
  ctx.fillRect(cx - 22, cy -  2, 18, 6);
  ctx.fillRect(cx +  4, cy -  2, 18, 6);
  // Knee joints
  ctx.fillStyle = '#6c7074';
  ctx.fillRect(cx - 22, cy - 14, 16, 6);
  ctx.fillRect(cx +  6, cy - 14, 16, 6);

  // Empty gap between greaves and cuirass — pure dark
  ctx.fillStyle = '#08090a';
  ctx.fillRect(cx - 14, cy - 38, 28, 8);

  // Cuirass — broad, braced stance
  [
    { dy: -70, w: 40, c: '#54585c' },
    { dy: -60, w: 50, c: '#606468' },
    { dy: -50, w: 54, c: '#686c70' },
    { dy: -40, w: 50, c: '#606468' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx - w / 2, cy + dy, w, 10);
  });
  // Breastplate ridge / dent highlights
  ctx.fillStyle = '#80868a';
  ctx.fillRect(cx - 4, cy - 68, 8, 34);
  ctx.fillStyle = '#40444a';
  ctx.fillRect(cx - 22, cy - 56, 6, 12);
  ctx.fillRect(cx + 16, cy - 56, 6, 12);

  // Pauldrons
  ctx.fillStyle = '#4a4e52';
  ctx.fillRect(cx - 40, cy - 68, 18, 20);
  ctx.fillRect(cx + 22, cy - 68, 18, 20);
  ctx.fillStyle = '#62666a';
  ctx.fillRect(cx - 38, cy - 66, 14, 5);
  ctx.fillRect(cx + 24, cy - 66, 14, 5);

  // Arms — braced, slightly forward
  ctx.fillStyle = '#54585c';
  ctx.fillRect(cx - 42, cy - 48, 14, 30);
  ctx.fillRect(cx + 28, cy - 48, 14, 30);
  ctx.fillStyle = '#3c4044';
  ctx.fillRect(cx - 42, cy - 20, 14, 8);
  ctx.fillRect(cx + 28, cy - 20, 14, 8);
  // Gauntlets
  ctx.fillStyle = '#6c7074';
  ctx.fillRect(cx - 44, cy - 14, 16, 10);
  ctx.fillRect(cx + 28, cy - 14, 16, 10);

  // Gorget / neck gap — empty dark
  ctx.fillStyle = '#08090a';
  ctx.fillRect(cx - 12, cy - 80, 24, 10);

  // Helm — closed great-helm, no face
  ctx.fillStyle = '#585c60';
  ctx.fillRect(cx - 18, cy - 106, 36, 28);
  ctx.fillStyle = '#686c70';
  ctx.fillRect(cx - 16, cy - 104, 32, 8);
  // Visor slit — empty black
  ctx.fillStyle = '#08090a';
  ctx.fillRect(cx - 14, cy - 90, 28, 7);
  // A single faint ember deep in the slit — "something minimal" inside
  ctx.fillStyle = `rgba(200,120,40,${flicker})`;
  ctx.fillRect(cx - 3, cy - 88, 5, 4);
  // Helm crest ridge
  ctx.fillStyle = '#40444a';
  ctx.fillRect(cx - 3, cy - 110, 6, 6);
}

// Encounter-specific presentation only: combat mechanics still come entirely
// from the Hollow's validated capability profile. The small reed-and-hide band
// distinguishes the conditioned animal without creating another sprite family.
function drawBattleBridledHollow(cx,cy) {
  drawBattleHollow(cx,cy);
  ctx.fillStyle='#8f7442';ctx.fillRect(cx-25,cy-42,50,5);
  ctx.fillStyle='#c0a060';ctx.fillRect(cx-20,cy-41,34,2);
  ctx.fillStyle='#4a3520';ctx.fillRect(cx+20,cy-38,5,12);
}

// Fen Shade — small, fast, seeped-down spectral remnant. Deliberately drawn
// endearing (round, big-eyed) rather than menacing, despite its brutal
// attack stat -- the joke is entirely in that disconnect.
function drawBattleFenShade(cx, cy) {
  const dart = Math.round(Math.sin(tick * 0.14) * 6);
  const bob  = Math.round(Math.sin(tick * 0.1) * 3);
  const sx = cx + dart, sy = cy + bob;

  // Faint trailing wisp (motion blur toward where it darted from)
  ctx.fillStyle = 'rgba(60,150,120,0.12)';
  ctx.beginPath();
  ctx.ellipse(cx - dart * 1.4, cy + bob, 20, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Drippy hem tendrils instead of legs
  ctx.fillStyle = '#1c4636';
  ctx.fillRect(sx - 14, sy + 14, 5, 10 + (tick % 20 < 10 ? 2 : 0));
  ctx.fillRect(sx -  4, sy + 16, 5, 8);
  ctx.fillRect(sx +  6, sy + 15, 5, 9);

  // Round little body
  ctx.fillStyle = '#245a44';
  ctx.beginPath(); ctx.ellipse(sx, sy, 22, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e6e54';
  ctx.beginPath(); ctx.ellipse(sx - 2, sy - 3, 17, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3c8264';
  ctx.beginPath(); ctx.ellipse(sx - 4, sy - 7, 9, 7, 0, 0, Math.PI * 2); ctx.fill();

  // Tiny stub "arms" -- more cute than threatening
  ctx.fillStyle = '#1c4636';
  ctx.fillRect(sx - 24, sy - 2, 6, 9);
  ctx.fillRect(sx + 18, sy - 2, 6, 9);

  // Big round friendly eyes
  ctx.fillStyle = '#0a1812';
  ctx.beginPath(); ctx.ellipse(sx - 8, sy - 3, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(sx + 7, sy - 3, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c8f8e0';
  ctx.beginPath(); ctx.ellipse(sx - 8, sy - 5, 4, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(sx + 7, sy - 5, 4, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx - 9, sy - 7, 2, 2);
  ctx.fillRect(sx + 6, sy - 7, 2, 2);
  // Small "o" mouth — startled/eager, not scary
  ctx.fillStyle = '#0a1812';
  ctx.beginPath(); ctx.ellipse(sx, sy + 6, 3, 3, 0, 0, Math.PI * 2); ctx.fill();
}

// Tomb Sentry — petrified-then-reanimated stone guardian. Enormous HP,
// extreme defense, glacially slow; braces on a fixed interval. Monumental,
// cracked granite, moss growth, dim amber glow behind the eye slits.
function drawBattleTombSentry(cx, cy) {
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 36, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stone legs — thick pillars
  ctx.fillStyle = '#6a6660';
  ctx.fillRect(cx - 24, cy - 34, 20, 36);
  ctx.fillRect(cx +  4, cy - 34, 20, 36);
  ctx.fillStyle = '#54504a';
  ctx.fillRect(cx - 26, cy -  2, 22, 6);
  ctx.fillRect(cx +  4, cy -  2, 22, 6);

  // Stone kilt / waist
  [
    { dy: -78, w: 46, c: '#68645e' },
    { dy: -68, w: 56, c: '#726e66' },
    { dy: -58, w: 60, c: '#7c766c' },
    { dy: -48, w: 58, c: '#726e66' },
    { dy: -38, w: 52, c: '#68645e' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx - w / 2, cy + dy, w, 10);
  });

  // Cracks — dark fissures through the stone body
  ctx.fillStyle = '#3a3630';
  ctx.fillRect(cx - 16, cy - 74, 4, 30);
  ctx.fillRect(cx + 10, cy - 66, 3, 22);
  ctx.fillRect(cx - 30, cy - 50, 3, 14);
  // Moss patches
  ctx.fillStyle = '#4a5834';
  ctx.fillRect(cx - 24, cy - 60, 10, 6);
  ctx.fillRect(cx + 14, cy - 44, 8, 5);

  // Massive stone arms, held low and braced
  ctx.fillStyle = '#6a6660';
  ctx.fillRect(cx - 46, cy - 66, 20, 36);
  ctx.fillRect(cx + 26, cy - 66, 20, 36);
  ctx.fillStyle = '#54504a';
  ctx.fillRect(cx - 48, cy - 32, 22, 10);
  ctx.fillRect(cx + 26, cy - 32, 22, 10);

  // Neck / shoulder join
  ctx.fillStyle = '#5c5852';
  ctx.fillRect(cx - 20, cy - 90, 40, 16);

  // Head — blocky, weathered
  ctx.fillStyle = '#726e66';
  ctx.fillRect(cx - 22, cy - 116, 44, 28);
  ctx.fillStyle = '#7c766c';
  ctx.fillRect(cx - 20, cy - 116, 40, 8);
  // Brow crack
  ctx.fillStyle = '#3a3630';
  ctx.fillRect(cx - 6, cy - 116, 3, 12);

  // Eye slits — dim amber ember, fixed-interval feel (no flicker, it's calm)
  ctx.fillStyle = '#100e0a';
  ctx.fillRect(cx - 17, cy - 104, 13, 8);
  ctx.fillRect(cx +  4, cy - 104, 13, 8);
  ctx.fillStyle = '#a86818';
  ctx.fillRect(cx - 14, cy - 102, 7, 4);
  ctx.fillRect(cx +  7, cy - 102, 7, 4);

  // Heavy jaw
  ctx.fillStyle = '#68645e';
  ctx.fillRect(cx - 18, cy - 92, 36, 10);
}

// Crypt Revenant — buried-twice reanimated knight; very high attack, high
// speed. Gaunt, fast, lunging -- the opposite silhouette of Tomb Sentry.
function drawBattleCryptRevenant(cx, cy) {
  const lunge = Math.round(Math.sin(tick * 0.09) * 6);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torn cloak flaring out behind — drawn first, behind the body, so its
  // silhouette reads clearly rather than getting lost behind the limbs
  ctx.fillStyle = '#1c1710';
  ctx.fillRect(cx - 34 - lunge, cy - 60, 18, 48);
  ctx.fillRect(cx - 24 - lunge, cy - 50, 12, 40);
  ctx.fillStyle = '#241f18';
  ctx.fillRect(cx - 38 - lunge, cy - 30, 10, 26);
  ctx.fillRect(cx - 14 - lunge, cy - 24, 8, 20);

  // Legs, mid-lunge
  ctx.fillStyle = '#3a3428';
  ctx.fillRect(cx - 18 - lunge, cy - 30, 12, 34);
  ctx.fillRect(cx +  6 + lunge, cy - 30, 12, 34);
  ctx.fillStyle = '#26221a';
  ctx.fillRect(cx - 20 - lunge, cy -  2, 14, 6);
  ctx.fillRect(cx +  6 + lunge, cy -  2, 14, 6);

  // Tattered burial wrappings at the waist
  ctx.fillStyle = '#8c8270';
  ctx.fillRect(cx - 14, cy - 14, 9, 16);
  ctx.fillRect(cx +  3, cy - 12, 7, 14);
  ctx.fillRect(cx + 13, cy - 14, 7, 16);

  // Gaunt torso, leaning forward hard into the lunge
  ctx.fillStyle = '#42392c';
  ctx.fillRect(cx - 17 + lunge / 2, cy - 60, 34, 48);
  ctx.fillStyle = '#524436';
  ctx.fillRect(cx - 14 + lunge / 2, cy - 56, 28, 14);
  // Burial-wrap lines, recent stonework markings
  ctx.fillStyle = '#8c8270';
  ctx.fillRect(cx - 12 + lunge / 2, cy - 46, 24, 5);
  ctx.fillRect(cx - 12 + lunge / 2, cy - 32, 24, 5);

  // Back arm, trailing behind
  ctx.fillStyle = '#3a3228';
  ctx.fillRect(cx - 38, cy - 54, 20, 10);

  // Forward arm and a single unified curved claw-blade, reaching out fast
  ctx.fillStyle = '#3a3228';
  ctx.fillRect(cx + 13 + lunge, cy - 58, 26, 12);
  ctx.fillStyle = '#8a7c60';
  ctx.beginPath();
  ctx.moveTo(cx + 37 + lunge, cy - 60);
  ctx.lineTo(cx + 58 + lunge, cy - 66);
  ctx.lineTo(cx + 56 + lunge, cy - 56);
  ctx.lineTo(cx + 40 + lunge, cy - 48);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b0a488';
  ctx.beginPath();
  ctx.moveTo(cx + 40 + lunge, cy - 58);
  ctx.lineTo(cx + 54 + lunge, cy - 62);
  ctx.lineTo(cx + 40 + lunge, cy - 52);
  ctx.closePath();
  ctx.fill();

  // Head — gaunt skull-face, low hood remnant
  ctx.fillStyle = '#4a4030';
  ctx.fillRect(cx - 12 + lunge / 2, cy - 80, 26, 24);
  ctx.fillStyle = '#241f18';
  ctx.fillRect(cx - 14 + lunge / 2, cy - 82, 30, 9); // hood remnant

  // Eyes — furious red-orange, fast reacting
  const glow = 0.6 + Math.sin(tick * 0.15) * 0.3;
  ctx.fillStyle = `rgba(220,70,20,${glow})`;
  ctx.fillRect(cx - 7 + lunge / 2, cy - 68, 7, 6);
  ctx.fillRect(cx + 5 + lunge / 2, cy - 68, 7, 6);
  ctx.fillStyle = '#100a06';
  ctx.fillRect(cx - 14 + lunge / 2, cy - 60, 28, 6); // snarling jaw shadow
  ctx.fillStyle = '#d8d0b8';
  for (let i = 0; i < 4; i++) ctx.fillRect(cx - 10 + lunge / 2 + i * 7, cy - 59, 5, 5);
}

// Wall Tendril — grows from the wall itself, no discrete body. Extreme
// attack, extreme speed, almost no defense. Drawn anchored to a broken
// chunk of masonry with the tendril doing all the whip-fast motion.
function drawBattleWallTendril(cx, cy) {
  const whip  = Math.sin(tick * 0.16);
  const flexX = Math.round(whip * 26);
  const flexY = Math.round(Math.cos(tick * 0.13) * 8);

  // Shadow under the wall chunk
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 8, 46, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Anchor: a large, clearly-broken slab of masonry, still standing
  ctx.fillStyle = '#3e3a34';
  ctx.fillRect(cx - 46, cy - 46, 92, 50);
  ctx.fillStyle = '#4c473f';
  ctx.fillRect(cx - 46, cy - 46, 92, 10);
  // Brick coursing lines, so it reads as masonry rather than a blob
  ctx.fillStyle = '#322e29';
  for (let row = 0; row < 3; row++) {
    const ry = cy - 32 + row * 14;
    const shift = row % 2 === 0 ? 0 : 14;
    for (let bx = -46 + shift; bx < 46; bx += 28) {
      ctx.fillRect(cx + bx, ry, 26, 3);
    }
  }
  // Crumbled rubble at the base
  ctx.fillStyle = '#2c2822';
  ctx.fillRect(cx - 54, cy - 4, 14, 12);
  ctx.fillRect(cx + 40, cy - 8, 16, 14);
  ctx.fillRect(cx - 20, cy + 2, 10, 6);
  // Jagged broken-off top edge
  ctx.fillStyle = '#26221d';
  ctx.fillRect(cx - 40, cy - 50, 10, 6);
  ctx.fillRect(cx - 12, cy - 52, 8, 8);
  ctx.fillRect(cx + 18, cy - 50, 10, 6);

  // The ragged hole the tendril bursts through
  ctx.fillStyle = '#0a0806';
  ctx.beginPath(); ctx.ellipse(cx, cy - 24, 17, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c0a14';
  ctx.beginPath(); ctx.ellipse(cx, cy - 24, 12, 10, 0, 0, Math.PI * 2); ctx.fill();

  // Tendril — whipping segments, thick and fleshy, fast and fragile
  const segs = 6;
  let px = cx, py = cy - 24;
  for (let i = 1; i <= segs; i++) {
    const t     = i / segs;
    const nx    = cx + flexX * t;
    const ny    = cy - 24 - i * 15 + flexY * (t * 0.6);
    const width = 15 - t * 6;
    ctx.fillStyle = i % 2 === 0 ? '#7a3860' : '#8a4270';
    ctx.beginPath();
    ctx.ellipse((px + nx) / 2, (py + ny) / 2, width, 12, Math.atan2(ny - py, nx - px), 0, Math.PI * 2);
    ctx.fill();
    px = nx; py = ny;
  }
  // Highlight vein running along the tendril's outer curve
  ctx.fillStyle = '#c878a8';
  ctx.beginPath(); ctx.ellipse(cx + flexX * 0.55, cy - 58 + flexY * 0.5, 4, 26, whip * 0.35, 0, Math.PI * 2); ctx.fill();

  // Tip — a wide toothed maw wrapped around a single wet eye
  ctx.fillStyle = '#4a1834';
  ctx.beginPath(); ctx.ellipse(px, py, 15, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8c8b8';
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    ctx.fillRect(px + Math.cos(ang) * 11 - 2, py + Math.sin(ang) * 11 - 2, 4, 4);
  }
  ctx.fillStyle = '#1c0a14';
  ctx.beginPath(); ctx.ellipse(px, py, 9, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8a0c0';
  ctx.beginPath(); ctx.ellipse(px, py, 6, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#180010';
  ctx.beginPath(); ctx.ellipse(px, py, 3, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px - 2, py - 3, 2, 2);
  // Wet gleam drip off the tip
  ctx.fillStyle = 'rgba(180,60,120,0.5)';
  ctx.fillRect(px - 1, py + 12, 2, 8);
}

// Dripping Maw — not a separate creature, a feature of the horror branch's
// ceiling. Drawn hanging from ABOVE rather than standing on the ground --
// the acid puddle below stands in for the usual base shadow. Massive HP,
// heavy attack, slow (it doesn't need to chase anything).
function drawBattleDrippingMaw(cx, cy) {
  const drip = tick % 90;
  const gape = 0.5 + Math.sin(tick * 0.05) * 0.5;

  // Acid puddle on the ground below (stands in for a shadow)
  ctx.fillStyle = 'rgba(140,180,20,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 40, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(170,210,30,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 40, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Falling acid droplet, looping
  if (drip < 60) {
    const dy = cy - 30 + drip;
    ctx.fillStyle = '#a8c828';
    ctx.beginPath(); ctx.ellipse(cx + 6, dy, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Ceiling anchor — a ragged fleshy patch the maw grows from, at the top
  ctx.fillStyle = '#2a2418';
  ctx.fillRect(cx - 40, cy - 110, 80, 20);
  ctx.fillStyle = '#3a3220';
  ctx.fillRect(cx - 34, cy - 106, 68, 10);
  // Root tendrils gripping the ceiling
  ctx.fillStyle = '#241e14';
  ctx.fillRect(cx - 46, cy - 100, 10, 16);
  ctx.fillRect(cx + 36, cy - 100, 10, 16);

  // Drooping fleshy neck the maw hangs from
  ctx.fillStyle = '#4a3828';
  ctx.fillRect(cx - 20, cy - 92, 40, 24);
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(cx - 16, cy - 88, 32, 14);

  // The maw itself — wide gaping mouth, hangs at the bottom of the growth
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(cx - 32, cy - 68, 64, 26);
  // Upper lip
  ctx.fillStyle = '#5a4432';
  ctx.fillRect(cx - 34, cy - 70, 68, 10);
  // Gaping interior — pulses open/closed
  ctx.fillStyle = '#160e08';
  ctx.fillRect(cx - 26, cy - 60, 52, 8 + gape * 10);
  // Rows of teeth, upper and lower
  ctx.fillStyle = '#d8d0b0';
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(cx - 26 + i * 8, cy - 60, 5, 6);
    ctx.fillRect(cx - 26 + i * 8, cy - 50 + gape * 10, 5, 6);
  }
  // Wet gleam
  ctx.fillStyle = 'rgba(200,220,120,0.35)';
  ctx.fillRect(cx - 22, cy - 58, 44, 3);

  // Acid glow ambience, sickly yellow-green
  ctx.fillStyle = `rgba(150,190,20,${0.10 + Math.sin(tick * 0.04) * 0.05})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 55, 46, 40, 0, 0, Math.PI * 2);
  ctx.fill();
}

// The Seep — no fixed form, uses mass instead of structure. Catastrophic
// attack, zero defense, extreme speed. Drawn as a cheerful, eager little
// ooze bouncing straight at the player -- the horror is entirely
// mechanical (it hits first, it hits enormously hard); the sprite itself
// is deliberately adorable.
// The deeper variants keep their source animation, but shear its silhouette,
// shift the palette and overlay misplaced eyes / an open seam. Four clipped
// bands are bounded work; there are no image assets or random rendering calls.
function drawBattleDepthHorror(cx,cy,kind,deep){
 const base=[drawBattleTheSeep,drawBattleDrippingMaw,drawBattleWallTendril][kind];
 ctx.save();
 ctx.filter='hue-rotate('+(kind===0?225:kind===1?100:285)+'deg) saturate(.65)';
 for(let band=0;band<4;band++){
  ctx.save();ctx.beginPath();ctx.rect(cx-110,cy-150+band*55,220,55);ctx.clip();
  const shift=(band%2?1:-1)*(deep?9:5)+Math.round(Math.sin(tick*.045+band)*3);
  ctx.translate(cx+shift,cy);ctx.transform(deep?1.25:1.12,0,band%2?.12:-.10,1,0,0);base(0,0);ctx.restore();
 }
 ctx.filter='none';
 const y=cy-(kind===0?8:52),pulse=Math.round(Math.sin(tick*.06)*2);
 ctx.fillStyle='#190f20';ctx.beginPath();ctx.ellipse(cx+7,y,deep?17:12,deep?23:16,.2,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#dfcbbb';for(let i=0;i<5;i++){ctx.fillRect(cx-2+i*4,y-12+(i%2)*3,2,7+pulse);ctx.fillRect(cx-2+i*4,y+8,2,6-pulse);}
 for(const [x,dy]of [[-22,-19],[19,-30],[30,-4]]){ctx.fillStyle='#e4d8a0';ctx.fillRect(cx+x,y+dy,5,3);ctx.fillStyle='#371a3c';ctx.fillRect(cx+x+2,y+dy,1,3);}
 ctx.restore();
}
function drawBattleTheSeep(cx, cy) {
  const bounce = Math.abs(Math.sin(tick * 0.15)) * 14;
  const squish = 1 - Math.abs(Math.sin(tick * 0.15)) * 0.25;
  const sy = cy - bounce;

  // Puddle shadow that widens as it flattens on landing
  ctx.fillStyle = 'rgba(20,60,40,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 26 + bounce * 0.6, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trailing goo drips left behind mid-bounce
  ctx.fillStyle = 'rgba(80,200,140,0.25)';
  ctx.beginPath(); ctx.ellipse(cx - 4, cy + 2, 8, 3, 0, 0, Math.PI * 2); ctx.fill();

  // Glossy round body, squishing with the bounce
  ctx.fillStyle = '#1c7850';
  ctx.beginPath();
  ctx.ellipse(cx, sy, 30, 26 * squish, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a9868';
  ctx.beginPath();
  ctx.ellipse(cx, sy - 4, 24, 20 * squish, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3cbc80';
  ctx.beginPath();
  ctx.ellipse(cx - 6, sy - 10, 12, 9 * squish, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glossy highlight — makes it read as cute/wet rather than menacing
  ctx.fillStyle = 'rgba(220,255,230,0.7)';
  ctx.beginPath();
  ctx.ellipse(cx - 10, sy - 12, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny excited nub-arms reaching forward
  ctx.fillStyle = '#1c7850';
  ctx.beginPath(); ctx.ellipse(cx - 26, sy + 2, 7, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 26, sy + 2, 7, 6, 0, 0, Math.PI * 2); ctx.fill();

  // Big cute eyes, always wide open — "eager", not sinister
  ctx.fillStyle = '#0a2418';
  ctx.beginPath(); ctx.ellipse(cx - 9, sy - 2, 6.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 9, sy - 2, 6.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 11, sy - 5, 3, 3);
  ctx.fillRect(cx +  7, sy - 5, 3, 3);
  // Big happy open-mouth grin — it is, genuinely, having a great time
  ctx.fillStyle = '#0a2418';
  ctx.beginPath(); ctx.ellipse(cx, sy + 8, 7, 5, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#e88898';
  ctx.fillRect(cx - 4, sy + 9, 8, 3);
}

// Pale Drowned — spectral fen-drowning victim. Fast, light armor, fragile.
// Pale fen-water-saturated colouring, waterweed hair, tattered clothes.
function drawBattlePaleDrowned(cx, cy) {
  const drift = Math.round(Math.sin(tick * 0.06) * 4);
  const bob   = Math.round(Math.sin(tick * 0.08) * 3);
  const dx = cx + drift, dy = cy + bob;

  // Faint pale aura, waterlogged
  ctx.fillStyle = 'rgba(140,180,200,0.10)';
  ctx.beginPath();
  ctx.ellipse(dx, dy - 30, 30, 46, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tattered lower hem, dissolving into nothing rather than legs
  ctx.fillStyle = '#7898a0';
  ctx.fillRect(dx - 12, dy - 6, 6, 14);
  ctx.fillRect(dx -  3, dy - 4, 6, 12);
  ctx.fillRect(dx +  7, dy - 6, 6, 14);
  ctx.fillStyle = 'rgba(120,160,180,0.4)';
  ctx.fillRect(dx - 14, dy + 4, 30, 6);

  // Torso — pale, translucent-looking
  ctx.fillStyle = '#8ca8b0';
  ctx.fillRect(dx - 13, dy - 32, 26, 28);
  ctx.fillStyle = '#a0bcc4';
  ctx.fillRect(dx - 11, dy - 30, 22,  8);
  // Torn wrap details
  ctx.fillStyle = '#6c8890';
  ctx.fillRect(dx - 13, dy - 20, 8, 4);
  ctx.fillRect(dx +  5, dy - 14, 8, 4);

  // Thin drifting arms
  ctx.fillStyle = '#7898a0';
  ctx.fillRect(dx - 22, dy - 28, 8, 22);
  ctx.fillRect(dx + 14, dy - 28, 8, 22);
  ctx.fillStyle = '#5c7880';
  ctx.fillRect(dx - 22, dy - 8, 8, 6);
  ctx.fillRect(dx + 14, dy - 8, 8, 6);

  // Head — pale, waterlogged
  ctx.fillStyle = '#94b0b8';
  ctx.fillRect(dx - 10, dy - 52, 20, 20);
  // Waterweed hair strands, drifting
  ctx.fillStyle = '#385048';
  ctx.fillRect(dx - 12 + drift / 2, dy - 56, 4, 14);
  ctx.fillRect(dx -  4,             dy - 58, 3, 12);
  ctx.fillRect(dx +  4,             dy - 58, 3, 12);
  ctx.fillRect(dx +  9 - drift / 2, dy - 56, 4, 14);

  // Hollow dark eyes, no glow — just absence
  ctx.fillStyle = '#182428';
  ctx.fillRect(dx - 7, dy - 42, 6, 7);
  ctx.fillRect(dx + 2, dy - 42, 6, 7);
  // Faint waterlogged tear-tracks
  ctx.fillStyle = 'rgba(140,180,200,0.4)';
  ctx.fillRect(dx - 6, dy - 35, 2, 6);
  ctx.fillRect(dx + 4, dy - 35, 2, 6);
  // Small open mouth, slack
  ctx.fillStyle = '#182428';
  ctx.fillRect(dx - 3, dy - 32, 6, 4);
}

// Silt Hag — bog-curse made solid, condensing from silt where the vault
// floor meets the water. High attack, moderate defense, very slow. Hunched
// hag shape, muddy robes, curse-glow eyes, drips of muck.
function drawBattleSiltHag(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.035) * 2);

  // Silt puddle shadow
  ctx.fillStyle = 'rgba(40,32,16,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 8, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cursed murky aura
  ctx.fillStyle = `rgba(60,80,20,${0.12 + Math.sin(tick * 0.05) * 0.05})`;
  ctx.beginPath();
  ctx.ellipse(cx + sway, cy - 24, 30, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Muddy robe hem, dripping
  ctx.fillStyle = '#463620';
  ctx.fillRect(cx - 15, cy - 8, 30, 20);
  ctx.fillStyle = '#382a18';
  ctx.fillRect(cx - 17, cy + 6, 8, 8);
  ctx.fillRect(cx -  4, cy + 8, 6, 6);
  ctx.fillRect(cx +  9, cy + 6, 8, 8);
  // Muck drips
  ctx.fillStyle = 'rgba(90,72,30,0.6)';
  ctx.fillRect(cx - 14, cy + 12, 3, 6);
  ctx.fillRect(cx + 12, cy + 12, 3, 6);

  // Hunched torso
  ctx.fillStyle = '#524030';
  ctx.fillRect(cx - 13 + sway, cy - 34, 26, 28);
  ctx.fillStyle = '#463620';
  ctx.fillRect(cx - 16 + sway, cy - 32, 8, 16);
  ctx.fillRect(cx +  8 + sway, cy - 32, 8, 16);

  // Long gnarled silt-caked arms, one raised
  ctx.fillStyle = '#5c4832';
  ctx.fillRect(cx - 26 + sway, cy - 30, 9, 24);
  ctx.fillRect(cx + 17 + sway, cy - 44, 9, 26);
  // Claw fingers, muddy
  ctx.fillStyle = '#786040';
  ctx.fillRect(cx - 28 + sway, cy - 8, 3, 8);
  ctx.fillRect(cx - 23 + sway, cy - 6, 3, 7);
  ctx.fillRect(cx + 17 + sway, cy - 20, 3, 8);
  ctx.fillRect(cx + 22 + sway, cy - 18, 3, 7);

  // Hooded head, hunched forward
  ctx.fillStyle = '#3a2e1a';
  ctx.fillRect(cx - 12 + sway, cy - 54, 24, 20);
  ctx.fillStyle = '#241c10';
  ctx.fillRect(cx - 14 + sway, cy - 58, 28, 10); // hood brim
  ctx.fillRect(cx -  4 + sway, cy - 68, 8, 12);  // hood peak

  // Curse-glow eyes deep in the hood shadow
  const eyeGlow = 0.55 + Math.sin(tick * 0.08) * 0.3;
  ctx.fillStyle = `rgba(150,190,40,${eyeGlow})`;
  ctx.fillRect(cx - 7 + sway, cy - 46, 5, 4);
  ctx.fillRect(cx +  2 + sway, cy - 46, 5, 4);
  ctx.fillStyle = '#100c04';
  ctx.fillRect(cx - 6 + sway, cy - 45, 3, 2);
  ctx.fillRect(cx +  3 + sway, cy - 45, 3, 2);
}

// Dust-Drowned — a drowning the reservoir gave up first, dried to grave-leather
// on the oldest-exposed bed. The Pale Drowned's parched cousin: same slack
// silhouette, but cracked, dusty-brown, shedding motes, with a cold curse-glint
// in the hollows instead of waterlogged tears.
function drawBattleDustDrowned(cx, cy) {
  const drift = Math.round(Math.sin(tick * 0.05) * 3);
  const bob   = Math.round(Math.sin(tick * 0.07) * 3);
  const dx = cx + drift, dy = cy + bob;

  // Faint cold aura (the curse it carries)
  ctx.fillStyle = 'rgba(150,175,190,0.08)';
  ctx.beginPath(); ctx.ellipse(dx, dy - 30, 30, 46, 0, 0, Math.PI * 2); ctx.fill();
  // Drifting dust motes
  ctx.fillStyle = 'rgba(180,165,140,0.5)';
  for (let i = 0; i < 5; i++) {
    const mx = dx - 18 + ((i * 47 + (tick >> 2)) % 40);
    const my = dy - 50 + ((i * 31 + (tick >> 1)) % 44);
    ctx.fillRect(mx, my, 2, 2);
  }

  // Tattered dried hem — cracked, not dissolving
  ctx.fillStyle = '#7a6a54';
  ctx.fillRect(dx - 13, dy - 6, 7, 15);
  ctx.fillRect(dx -  3, dy - 4, 6, 13);
  ctx.fillRect(dx +  7, dy - 6, 7, 15);
  ctx.fillStyle = '#5a4c3a';
  ctx.fillRect(dx - 12, dy + 4, 8, 5);
  ctx.fillRect(dx +  5, dy + 4, 8, 5);

  // Torso — dried, cracked leather-brown
  ctx.fillStyle = '#8a7860';
  ctx.fillRect(dx - 14, dy - 34, 28, 30);
  ctx.fillStyle = '#9c8a70';
  ctx.fillRect(dx - 12, dy - 32, 24,  8);
  // Cracks across the chest
  ctx.fillStyle = '#403426';
  ctx.fillRect(dx - 8, dy - 28, 2, 16);
  ctx.fillRect(dx + 4, dy - 24, 2, 12);
  ctx.fillRect(dx - 12, dy - 18, 20, 2);

  // Heavy dried arms (a little bulkier than the Pale Drowned — tougher)
  ctx.fillStyle = '#7a6a54';
  ctx.fillRect(dx - 24, dy - 30, 9, 24);
  ctx.fillRect(dx + 15, dy - 30, 9, 24);
  ctx.fillStyle = '#5a4c3a';
  ctx.fillRect(dx - 24, dy - 8, 9, 7);
  ctx.fillRect(dx + 15, dy - 8, 9, 7);

  // Head — parched, hollow
  ctx.fillStyle = '#94826a';
  ctx.fillRect(dx - 11, dy - 54, 22, 21);
  // Dried, dust-caked hair strands
  ctx.fillStyle = '#3a3024';
  ctx.fillRect(dx - 13 + drift / 2, dy - 58, 4, 14);
  ctx.fillRect(dx -  3,             dy - 60, 3, 12);
  ctx.fillRect(dx +  5,             dy - 60, 3, 12);
  ctx.fillRect(dx + 10 - drift / 2, dy - 58, 4, 14);
  // Cold curse-glint in the hollow sockets
  ctx.fillStyle = '#111a1e';
  ctx.fillRect(dx - 8, dy - 44, 7, 8);
  ctx.fillRect(dx + 2, dy - 44, 7, 8);
  ctx.fillStyle = 'rgba(150,190,205,0.85)';
  ctx.fillRect(dx - 6, dy - 42, 2, 2);
  ctx.fillRect(dx + 4, dy - 42, 2, 2);
  // Slack cracked mouth
  ctx.fillStyle = '#181008';
  ctx.fillRect(dx - 4, dy - 33, 8, 4);
}

// Marrow Hulk — the largest thing the retreating water stranded, dried and
// crusted with mineral and bone from the long exposure. Huge, low, blocky;
// terribly slow (a heavy, sluggish bob). Pale mineral grey over bone-white
// plates, deep dark cracks.
function drawBattleMarrowHulk(cx, cy) {
  const bob = Math.round(Math.sin(tick * 0.03) * 2); // heavy and slow
  const dy = cy + bob;

  // Ground shadow — it's massive
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(cx, dy + 12, 40, 9, 0, 0, Math.PI * 2); ctx.fill();

  // Squat legs / base
  ctx.fillStyle = '#8f887a';
  ctx.fillRect(cx - 26, dy - 8, 18, 22);
  ctx.fillRect(cx +  8, dy - 8, 18, 22);
  ctx.fillStyle = '#6a6456';
  ctx.fillRect(cx - 26, dy + 8, 18, 6);
  ctx.fillRect(cx +  8, dy + 8, 18, 6);

  // Massive hunched body
  ctx.fillStyle = '#a8a090';
  ctx.fillRect(cx - 32, dy - 46, 64, 42);
  // Bone-white crust plates
  ctx.fillStyle = '#d6cebc';
  ctx.fillRect(cx - 30, dy - 44, 26, 16);
  ctx.fillRect(cx +  4, dy - 44, 26, 16);
  ctx.fillRect(cx - 20, dy - 24, 40, 12);
  // Deep dark cracks across the crust
  ctx.fillStyle = '#403a2e';
  ctx.fillRect(cx - 4, dy - 46, 3, 42);
  ctx.fillRect(cx - 22, dy - 30, 16, 3);
  ctx.fillRect(cx +  8, dy - 34, 14, 3);
  ctx.fillRect(cx - 30, dy - 14, 60, 2);

  // Huge shoulders / crusted spines
  ctx.fillStyle = '#c4bca8';
  ctx.beginPath(); ctx.moveTo(cx - 34, dy - 44); ctx.lineTo(cx - 40, dy - 58); ctx.lineTo(cx - 26, dy - 48); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + 34, dy - 44); ctx.lineTo(cx + 40, dy - 58); ctx.lineTo(cx + 26, dy - 48); ctx.closePath(); ctx.fill();

  // Heavy arms hanging low (it crushes)
  ctx.fillStyle = '#9a9282';
  ctx.fillRect(cx - 44, dy - 40, 14, 40);
  ctx.fillRect(cx + 30, dy - 40, 14, 40);
  ctx.fillStyle = '#7a7466';
  ctx.fillRect(cx - 46, dy - 2, 18, 12); // slab fist
  ctx.fillRect(cx + 28, dy - 2, 18, 12);

  // Small sunken head set low between the shoulders
  ctx.fillStyle = '#8f887a';
  ctx.fillRect(cx - 12, dy - 56, 24, 16);
  ctx.fillStyle = '#403a2e';
  ctx.fillRect(cx - 9, dy - 50, 7, 5); // deep-set eyes, no light
  ctx.fillRect(cx + 3, dy - 50, 7, 5);
  ctx.fillStyle = '#d6cebc';           // cracked tusk-crust of a jaw
  ctx.fillRect(cx - 10, dy - 42, 20, 3);
}

// Swamp Donkey — a big, mangy, foul-tempered bog beast: a donkey the fen got
// hold of and made wrong. Stocky four-legged bulk, muck-matted grey-brown coat,
// a heavy lowered head, and a mean red glint. Sways slightly, breathing hard.
function drawBattleSwampDonkey(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.07) * 2);
  const dx = cx + sway;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 12, 40, 8, 0, 0, Math.PI * 2); ctx.fill();

  // Four stocky legs
  ctx.fillStyle = '#4a4234';
  ctx.fillRect(dx - 28, cy - 6, 8, 20);
  ctx.fillRect(dx - 12, cy - 6, 8, 20);
  ctx.fillRect(dx + 8,  cy - 6, 8, 20);
  ctx.fillRect(dx + 22, cy - 6, 8, 20);
  ctx.fillStyle = '#2a241a';                  // muck-caked hooves
  ctx.fillRect(dx - 28, cy + 11, 8, 4);
  ctx.fillRect(dx - 12, cy + 11, 8, 4);
  ctx.fillRect(dx + 8,  cy + 11, 8, 4);
  ctx.fillRect(dx + 22, cy + 11, 8, 4);

  // Heavy barrel body
  ctx.fillStyle = '#6a6150';
  ctx.fillRect(dx - 32, cy - 30, 60, 26);
  ctx.fillStyle = '#5a5344';                  // shadowed underbelly
  ctx.fillRect(dx - 32, cy - 12, 60, 8);
  // Mangy matted patches + reed/muck clumps
  ctx.fillStyle = '#4a4234';
  ctx.fillRect(dx - 24, cy - 28, 10, 7);
  ctx.fillRect(dx - 4,  cy - 26, 12, 6);
  ctx.fillRect(dx + 14, cy - 22, 8, 8);
  ctx.fillStyle = '#3a4a30';                  // reed muck on the flank
  ctx.fillRect(dx + 2, cy - 8, 10, 4);
  // Ragged mane / dorsal bristle
  ctx.fillStyle = '#2f2a1e';
  for (let i = 0; i < 7; i++) ctx.fillRect(dx - 24 + i * 6, cy - 34, 3, 6);

  // Thick neck dropping to a lowered head (left, aggressive)
  ctx.fillStyle = '#6a6150';
  ctx.fillRect(dx - 42, cy - 26, 14, 20);
  // Long heavy head
  ctx.fillStyle = '#655c4b';
  ctx.fillRect(dx - 54, cy - 16, 18, 16);
  ctx.fillStyle = '#4a4234';                  // dark muzzle
  ctx.fillRect(dx - 56, cy - 6, 12, 8);
  ctx.fillStyle = '#181410';                  // flared nostrils
  ctx.fillRect(dx - 55, cy - 3, 3, 3);
  ctx.fillRect(dx - 50, cy - 3, 3, 3);
  // Long ragged ears laid back (angry)
  ctx.fillStyle = '#4a4234';
  ctx.fillRect(dx - 40, cy - 34, 5, 12);
  ctx.fillRect(dx - 33, cy - 33, 5, 12);
  // Mean red eye-glint
  ctx.fillStyle = '#181410';
  ctx.fillRect(dx - 48, cy - 14, 6, 5);
  ctx.fillStyle = ((tick >> 4) & 1) ? '#e05a30' : '#c04a24';
  ctx.fillRect(dx - 46, cy - 13, 2, 2);
  // Big yellowed teeth, bared
  ctx.fillStyle = '#d8ceac';
  ctx.fillRect(dx - 55, cy + 2, 11, 2);
}

// Mire Toad — a squat, wide fen toad, drawn IDENTICALLY for both the jack and
// the hen (the sex is deliberately invisible; only Observe tells them apart).
// A slow throat-pulse is the only motion. Mottled bog green over a pale belly,
// bulging half-lidded eyes, a wide flat mouth.
function drawBattleMireToad(cx, cy) {
  const pulse = Math.round(Math.sin(tick * 0.06) * 2); // throat breathing
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 10, 42, 8, 0, 0, Math.PI * 2); ctx.fill();
  // Squat splayed legs
  ctx.fillStyle = '#4c5a30';
  ctx.fillRect(cx - 40, cy - 2, 14, 12);
  ctx.fillRect(cx + 26, cy - 2, 14, 12);
  ctx.fillStyle = '#3a4624';                       // webbed feet
  ctx.fillRect(cx - 44, cy + 8, 20, 4);
  ctx.fillRect(cx + 24, cy + 8, 20, 4);
  // Wide low body
  ctx.fillStyle = '#5c6c38';
  ctx.fillRect(cx - 34, cy - 20, 68, 30);
  ctx.fillStyle = '#6e7e46';                        // dorsal highlight
  ctx.fillRect(cx - 30, cy - 22, 60, 8);
  // Pale swollen belly
  ctx.fillStyle = '#9aa06a';
  ctx.fillRect(cx - 22, cy + 2 + pulse, 44, 8 - pulse);
  // Warts / mottling
  ctx.fillStyle = '#3f4a26';
  ctx.fillRect(cx - 26, cy - 14, 7, 6);
  ctx.fillRect(cx - 6,  cy - 16, 8, 7);
  ctx.fillRect(cx + 14, cy - 12, 6, 6);
  ctx.fillRect(cx + 2,  cy - 4,  7, 5);
  // Broad head ridge with two bulging eyes
  ctx.fillStyle = '#5c6c38';
  ctx.fillRect(cx - 26, cy - 30, 52, 12);
  ctx.fillStyle = '#c8c68a';                        // eye bulges
  ctx.fillRect(cx - 22, cy - 36, 14, 12);
  ctx.fillRect(cx + 8,  cy - 36, 14, 12);
  ctx.fillStyle = '#141810';                        // slit pupils, half-lidded
  ctx.fillRect(cx - 18, cy - 30, 7, 4);
  ctx.fillRect(cx + 12, cy - 30, 7, 4);
  // Wide flat mouth
  ctx.fillStyle = '#2a3018';
  ctx.fillRect(cx - 24, cy - 8, 48, 3);
}

// Pale Sentry — "It rose from the fen grass and has not left." Boss-scale
// (500 HP, the game's toughest single fight): towering, fen-grown, eerily
// motionless. Drawn largest and most detailed of this batch, on purpose.
function drawBattlePaleSentry(cx, cy) {
  // No sway, no bob, no flicker on the main frame -- it does not react.
  const reedShift = Math.round(Math.sin(tick * 0.02) * 2); // only the grass moves

  // Ground shadow — wide, ancient
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 54, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Reed/grass growth at the base, gently moving (the only motion allowed)
  ctx.fillStyle = '#4a5c2c';
  for (let i = -3; i <= 3; i++) {
    ctx.fillRect(cx + i * 14 + reedShift, cy - 8, 4, 16);
  }
  ctx.fillStyle = '#5c7038';
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(cx + i * 16 - reedShift, cy - 14, 3, 14);
  }

  // Massive legs, root-like, fused with fen growth
  ctx.fillStyle = '#5a5648';
  ctx.fillRect(cx - 34, cy - 46, 26, 40);
  ctx.fillRect(cx +  8, cy - 46, 26, 40);
  ctx.fillStyle = '#464236';
  ctx.fillRect(cx - 36, cy -  6, 28,  8);
  ctx.fillRect(cx +  8, cy -  6, 28,  8);
  // Reeds growing directly out of the legs
  ctx.fillStyle = '#5c7038';
  ctx.fillRect(cx - 28, cy - 50, 3, 12);
  ctx.fillRect(cx + 20, cy - 50, 3, 12);

  // Vast torso — layered like ancient bound armor grown over
  [
    { dy: -128, w: 62, c: '#565246' },
    { dy: -116, w: 78, c: '#605c4e' },
    { dy: -104, w: 90, c: '#6a6656' },
    { dy:  -92, w: 96, c: '#726e5c' },
    { dy:  -80, w: 92, c: '#6a6656' },
    { dy:  -68, w: 80, c: '#605c4e' },
    { dy:  -56, w: 66, c: '#565246' },
  ].forEach(({ dy, w, c }) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx - w / 2, cy + dy, w, 12);
  });

  // Fen grass growing across the chest and shoulders
  ctx.fillStyle = '#4a5c2c';
  ctx.fillRect(cx - 40, cy - 118, 6, 20);
  ctx.fillRect(cx - 24, cy - 126, 5, 16);
  ctx.fillRect(cx + 16, cy - 124, 5, 18);
  ctx.fillRect(cx + 34, cy - 116, 6, 20);
  ctx.fillStyle = '#5c7038';
  ctx.fillRect(cx - 6, cy - 130, 12, 10);

  // Binding straps / ancient contract-markings across the torso
  ctx.fillStyle = '#2e2a20';
  ctx.fillRect(cx - 46, cy - 100, 92, 5);
  ctx.fillRect(cx - 40, cy - 78, 80, 5);
  ctx.fillStyle = '#8a7838';
  ctx.fillRect(cx - 6, cy - 100, 12, 5); // a single sigil clasp, dull gold

  // Enormous arms, held perfectly still at its sides
  ctx.fillStyle = '#5a5648';
  ctx.fillRect(cx - 66, cy - 108, 24, 54);
  ctx.fillRect(cx + 42, cy - 108, 24, 54);
  ctx.fillStyle = '#464236';
  ctx.fillRect(cx - 68, cy - 56, 26, 12);
  ctx.fillRect(cx + 42, cy - 56, 26, 12);
  // Long still claws
  ctx.fillStyle = '#8c8874';
  ctx.fillRect(cx - 64, cy - 46, 6, 16);
  ctx.fillRect(cx - 54, cy - 44, 6, 14);
  ctx.fillRect(cx + 48, cy - 46, 6, 16);
  ctx.fillRect(cx + 58, cy - 44, 6, 14);

  // Neck
  ctx.fillStyle = '#524e42';
  ctx.fillRect(cx - 16, cy - 142, 32, 16);

  // Head — broad, ancient, expressionless
  ctx.fillStyle = '#605c4e';
  ctx.fillRect(cx - 26, cy - 172, 52, 32);
  ctx.fillStyle = '#6a6656';
  ctx.fillRect(cx - 24, cy - 172, 48, 10);
  // Grass crown, still growing from the skull
  ctx.fillStyle = '#4a5c2c';
  ctx.fillRect(cx - 20 + reedShift, cy - 180, 4, 12);
  ctx.fillRect(cx -  6,             cy - 184, 4, 14);
  ctx.fillRect(cx +  8,             cy - 182, 4, 13);
  ctx.fillRect(cx + 18 - reedShift, cy - 180, 4, 12);

  // Eyes — pale, perfectly steady, no reaction to anything
  ctx.fillStyle = '#0e0c08';
  ctx.fillRect(cx - 20, cy - 158, 15, 11);
  ctx.fillRect(cx +  5, cy - 158, 15, 11);
  ctx.fillStyle = '#d8d8c8';
  ctx.fillRect(cx - 17, cy - 155, 9, 6);
  ctx.fillRect(cx +  8, cy - 155, 9, 6);
  ctx.fillStyle = '#f4f4ec';
  ctx.fillRect(cx - 15, cy - 154, 3, 3);
  ctx.fillRect(cx + 10, cy - 154, 3, 3);

  // Sealed mouth — a single flat, ancient line, never moves
  ctx.fillStyle = '#3a362a';
  ctx.fillRect(cx - 14, cy - 144, 28, 4);
}

// Smuggler Guard — a rank-and-file fort guard. Trained but not personally
// invested ("this is a job to them, not a conviction"). Standard-issue
// metal armor, a straight sword held ready, no flourish.
function drawBattleSmugglerGuard(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.045) * 2);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 24, 7, 0, 0, Math.PI * 2); ctx.fill();

  // Legs — plain trousers, boots
  ctx.fillStyle = '#3a3630';
  ctx.fillRect(cx - 14, cy - 28, 12, 30);
  ctx.fillRect(cx +  2, cy - 28, 12, 30);
  ctx.fillStyle = '#241f1a';
  ctx.fillRect(cx - 15, cy -  2, 13, 7);
  ctx.fillRect(cx +  2, cy -  2, 13, 7);

  // Studded leather belt
  ctx.fillStyle = '#4a3620';
  ctx.fillRect(cx - 17, cy - 32, 34, 6);
  ctx.fillStyle = '#7a6440';
  ctx.fillRect(cx - 13, cy - 31, 3, 3);
  ctx.fillRect(cx +  1, cy - 31, 3, 3);
  ctx.fillRect(cx + 10, cy - 31, 3, 3);

  // Torso — plain steel cuirass, no ornamentation
  ctx.fillStyle = '#585c5e';
  ctx.fillRect(cx - 18 + sway, cy - 66, 36, 34);
  ctx.fillStyle = '#686c6e';
  ctx.fillRect(cx - 15 + sway, cy - 63, 30, 8);
  // Centre seam
  ctx.fillStyle = '#484c4e';
  ctx.fillRect(cx - 2 + sway, cy - 64, 4, 30);

  // Shoulder plates — simple, riveted
  ctx.fillStyle = '#4c5052';
  ctx.fillRect(cx - 28 + sway, cy - 64, 14, 16);
  ctx.fillRect(cx + 14 + sway, cy - 64, 14, 16);
  ctx.fillStyle = '#787c7e';
  ctx.fillRect(cx - 24 + sway, cy - 62, 3, 3);
  ctx.fillRect(cx + 21 + sway, cy - 62, 3, 3);

  // Back (shield) arm
  ctx.fillStyle = '#3a3630';
  ctx.fillRect(cx - 34 + sway, cy - 56, 12, 24);
  ctx.fillStyle = '#5a4a34';
  ctx.beginPath(); ctx.ellipse(cx - 34 + sway, cy - 30, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#463a28';
  ctx.beginPath(); ctx.ellipse(cx - 34 + sway, cy - 30, 5, 8, 0, 0, Math.PI * 2); ctx.fill();

  // Sword arm — forward, blade raised and ready
  ctx.fillStyle = '#3a3630';
  ctx.fillRect(cx + 16 + sway, cy - 60, 22, 11);
  ctx.fillStyle = '#a8a4a0';
  ctx.fillRect(cx + 34 + sway, cy - 84, 8, 44);   // blade
  ctx.fillStyle = '#d8d4d0';
  ctx.fillRect(cx + 35 + sway, cy - 84, 3, 40);   // edge gleam
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(cx + 30 + sway, cy - 42, 16, 6);   // crossguard
  ctx.fillRect(cx + 34 + sway, cy - 38, 8, 12);   // grip
  ctx.fillStyle = '#7a5a2a';
  ctx.fillRect(cx + 33 + sway, cy - 28, 10, 6);   // pommel

  // Neck
  ctx.fillStyle = '#c8a888';
  ctx.fillRect(cx - 7 + sway, cy - 76, 14, 12);

  // Head — open-faced steel cap, plain human face
  ctx.fillStyle = '#c8a888';
  ctx.fillRect(cx - 12 + sway, cy - 100, 24, 24);
  ctx.fillStyle = '#585c5e';
  ctx.fillRect(cx - 14 + sway, cy - 102, 28, 10); // cap brim
  ctx.fillRect(cx -  9 + sway, cy - 112, 18, 12); // cap dome
  ctx.fillStyle = '#484c4e';
  ctx.fillRect(cx -  2 + sway, cy - 112, 4, 12);  // cap ridge

  // Eyes — plain, watching, unremarkable
  ctx.fillStyle = '#241f1a';
  ctx.fillRect(cx - 8 + sway, cy - 92, 6, 5);
  ctx.fillRect(cx + 2 + sway, cy - 92, 6, 5);

  // Mouth — flat, unbothered
  ctx.fillStyle = '#6a4a38';
  ctx.fillRect(cx - 6 + sway, cy - 82, 12, 3);
}

// Polwick — the fort's charismatic, half-drunk enforcer. Young-ish, medium-
// length copper-red hair (the Firelit marker — unmistakable, out of place
// against the grubby tunic), swaggering rather than armored. Fights
// bare-handed, confidently — and sometimes with fire.
function drawBattlePolwick(cx, cy) {
  const sway = Math.round(Math.sin(tick * 0.06) * 3);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 22, 7, 0, 0, Math.PI * 2); ctx.fill();

  // Legs — worn trousers, scuffed boots
  ctx.fillStyle = '#4a4438';
  ctx.fillRect(cx - 13, cy - 28, 11, 30);
  ctx.fillRect(cx +  2, cy - 28, 11, 30);
  ctx.fillStyle = '#2c281e';
  ctx.fillRect(cx - 14, cy -  2, 12, 7);
  ctx.fillRect(cx +  2, cy -  2, 12, 7);

  // Tunic — dirty, untucked, uneven hem
  ctx.fillStyle = '#8a7c58';
  ctx.fillRect(cx - 17 + sway, cy - 62, 34, 34);
  ctx.fillStyle = '#7a6c48';
  ctx.fillRect(cx - 17 + sway, cy - 32, 8, 6);
  ctx.fillRect(cx +  9 + sway, cy - 30, 8, 6);
  // Dirt/stain patches
  ctx.fillStyle = '#5c5238';
  ctx.fillRect(cx - 10 + sway, cy - 52, 9, 7);
  ctx.fillRect(cx +  4 + sway, cy - 40, 7, 6);
  ctx.fillStyle = '#3a3424';
  ctx.fillRect(cx - 4 + sway, cy - 46, 5, 4);
  // Loose belt, slightly askew
  ctx.fillStyle = '#3a2c1a';
  ctx.fillRect(cx - 16 + sway, cy - 34, 32, 5);

  // Back arm, loose at his side
  ctx.fillStyle = '#8a7c58';
  ctx.fillRect(cx - 30 + sway, cy - 56, 12, 26);
  ctx.fillStyle = '#c8a888';
  ctx.fillRect(cx - 30 + sway, cy - 32, 11, 10);

  // Forward arm — cocked, fist ready, confident stance
  ctx.fillStyle = '#8a7c58';
  ctx.fillRect(cx + 16 + sway, cy - 60, 18, 11);
  ctx.fillStyle = '#c8a888';
  ctx.fillRect(cx + 30 + sway, cy - 54, 13, 13);
  // Knuckles
  ctx.fillStyle = '#a8886c';
  ctx.fillRect(cx + 32 + sway, cy - 52, 3, 3);
  ctx.fillRect(cx + 37 + sway, cy - 52, 3, 3);

  // Neck
  ctx.fillStyle = '#c8a888';
  ctx.fillRect(cx - 6 + sway, cy - 72, 12, 12);

  // Head — young face, faint flush from drink
  ctx.fillStyle = '#c8a888';
  ctx.fillRect(cx - 12 + sway, cy - 96, 24, 24);
  ctx.fillStyle = '#d4a898';
  ctx.fillRect(cx - 9 + sway, cy - 84, 8, 6); // flushed cheek

  // Copper-red hair — medium length, a little unkempt. Firelit: red/copper is
  // the thread's hair marker (LORE.md, The Eight Threads), matching his fire
  // attack and the Observe text.
  ctx.fillStyle = '#c05a20';
  ctx.fillRect(cx - 14 + sway, cy - 100, 28, 12); // top
  ctx.fillRect(cx - 16 + sway, cy - 92, 5, 18);   // left side, past the jaw
  ctx.fillRect(cx + 11 + sway, cy - 92, 5, 16);   // right side
  ctx.fillStyle = '#e08040';
  ctx.fillRect(cx - 10 + sway, cy - 100, 20, 5);  // highlight

  // Eyes — half-lidded, sure of himself
  ctx.fillStyle = '#241f1a';
  ctx.fillRect(cx - 8 + sway, cy - 86, 6, 4);
  ctx.fillRect(cx + 2 + sway, cy - 86, 6, 4);
  // Eyebrow tilt, cocky
  ctx.fillStyle = '#3a2c1a';
  ctx.fillRect(cx - 9 + sway, cy - 89, 7, 2);
  ctx.fillRect(cx + 2 + sway, cy - 89, 7, 2);

  // Mouth — smirking
  ctx.fillStyle = '#8a4838';
  ctx.fillRect(cx - 5 + sway, cy - 78, 10, 3);
  ctx.fillStyle = '#6a3828';
  ctx.fillRect(cx + 2 + sway, cy - 78, 3, 3);
}

// Essa — fighting for something she believes in, with nothing left to
// lose. Long brown hair, fire-red eyes, a drawn bow. Lean, fast, precise.
function drawBattleEssa(cx, cy) {
  const draw = 0.5 + Math.sin(tick * 0.07) * 0.5; // bowstring draw tension

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 20, 6, 0, 0, Math.PI * 2); ctx.fill();

  // Legs — mid-stride archer's stance
  ctx.fillStyle = '#3a2e2a';
  ctx.fillRect(cx - 15, cy - 28, 10, 30);
  ctx.fillRect(cx +  4, cy - 26, 10, 28);
  ctx.fillStyle = '#241a16';
  ctx.fillRect(cx - 16, cy -  2, 11, 6);
  ctx.fillRect(cx +  4, cy -  2, 11, 6);

  // Tunic/vest — lean, practical
  ctx.fillStyle = '#5c4636';
  ctx.fillRect(cx - 15, cy - 60, 30, 32);
  ctx.fillStyle = '#4a3828';
  ctx.fillRect(cx - 15, cy - 34, 30, 6); // belt line
  ctx.fillStyle = '#6a5240';
  ctx.fillRect(cx - 12, cy - 58, 8, 4); // collar detail

  // Quiver on her back
  ctx.fillStyle = '#3a2c20';
  ctx.fillRect(cx + 10, cy - 66, 9, 26);
  ctx.fillStyle = '#8a6c48';
  ctx.fillRect(cx + 11, cy - 72, 2, 10);
  ctx.fillRect(cx + 14, cy - 74, 2, 12);
  ctx.fillRect(cx + 17, cy - 72, 2, 10);

  // Back arm, drawing the string to her cheek
  ctx.fillStyle = '#5c4636';
  ctx.fillRect(cx - 10, cy - 62, 22, 9);
  ctx.fillStyle = '#c89078';
  ctx.fillRect(cx - 16, cy - 60, 10, 9);

  // Bow arm, extended forward, steady
  ctx.fillStyle = '#5c4636';
  ctx.fillRect(cx + 14, cy - 58, 20, 9);
  ctx.fillStyle = '#c89078';
  ctx.fillRect(cx + 32, cy - 56, 9, 9);

  // The bow itself — curved, drawn
  ctx.strokeStyle = '#4a3420';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx + 40, cy - 84);
  ctx.quadraticCurveTo(cx + 46 - draw * 6, cy - 52, cx + 40, cy - 20);
  ctx.stroke();
  // Bowstring, drawn back toward her cheek
  ctx.strokeStyle = '#d8d0c0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx + 40, cy - 84);
  ctx.lineTo(cx + 12 - draw * 8, cy - 55);
  ctx.lineTo(cx + 40, cy - 20);
  ctx.stroke();
  // Nocked arrow
  ctx.strokeStyle = '#6a5030';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 12 - draw * 8, cy - 55);
  ctx.lineTo(cx + 48, cy - 55);
  ctx.stroke();
  ctx.fillStyle = '#a8a4a0';
  ctx.beginPath();
  ctx.moveTo(cx + 48, cy - 58); ctx.lineTo(cx + 56, cy - 55); ctx.lineTo(cx + 48, cy - 52);
  ctx.closePath(); ctx.fill();

  // Neck
  ctx.fillStyle = '#c89078';
  ctx.fillRect(cx - 5, cy - 70, 10, 10);

  // Head
  ctx.fillStyle = '#c89078';
  ctx.fillRect(cx - 11, cy - 92, 22, 22);

  // Long brown hair, unmistakably falling well past the shoulders
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(cx - 13, cy - 96, 26, 12);      // top/crown
  ctx.fillRect(cx - 16, cy - 86, 7, 52);       // left length, past the waistline
  ctx.fillRect(cx + 11, cy - 86, 7, 56);       // right length, longer still
  ctx.fillStyle = '#3e2a18';
  ctx.fillRect(cx - 15, cy - 40, 5, 14);       // left tapered tail-end
  ctx.fillRect(cx + 12, cy - 36, 5, 14);       // right tapered tail-end
  ctx.fillStyle = '#5c4028';
  ctx.fillRect(cx - 9, cy - 96, 18, 5);        // hair highlight
  ctx.fillRect(cx - 15, cy - 78, 3, 24);       // strand highlight, left
  ctx.fillRect(cx + 12, cy - 78, 3, 26);       // strand highlight, right

  // Eyes — fire-red, focused down the shaft
  const eyeGlow = 0.7 + Math.sin(tick * 0.1) * 0.25;
  ctx.fillStyle = '#1c0e08';
  ctx.fillRect(cx - 8, cy - 82, 7, 6);
  ctx.fillRect(cx + 2, cy - 82, 7, 6);
  ctx.fillStyle = `rgba(230,40,20,${eyeGlow})`;
  ctx.fillRect(cx - 7, cy - 81, 5, 4);
  ctx.fillRect(cx + 3, cy - 81, 5, 4);
  ctx.fillStyle = '#ffb0a0';
  ctx.fillRect(cx - 6, cy - 80, 2, 2);
  ctx.fillRect(cx + 4, cy - 80, 2, 2);

  // Mouth — set, focused
  ctx.fillStyle = '#8a5040';
  ctx.fillRect(cx - 4, cy - 72, 8, 2);
}

// Rainfish — one representative of the school. Translucent, drippy,
// hovering in place with a quizzical expression -- the fight is desperate
// and fast in mechanical terms (extreme speed, fragile), but the sprite
// itself just looks politely confused to be here.
function drawBattleRainfish(cx, cy) {
  const bob  = Math.round(Math.sin(tick * 0.09) * 5);
  const tilt = Math.sin(tick * 0.05) * 0.15; // quizzical head-tilt
  const sy = cy + bob;

  // Ripple shadow on the water below
  ctx.fillStyle = 'rgba(60,120,140,0.2)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 10, 24, 6, 0, 0, Math.PI * 2); ctx.fill();

  // Drip droplets, falling from the body
  ctx.fillStyle = 'rgba(140,210,220,0.5)';
  ctx.beginPath(); ctx.ellipse(cx - 6, sy + 22, 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 10, sy + 26, 2, 4, 0, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.translate(cx, sy);
  ctx.rotate(tilt);

  // Translucent tail fin
  ctx.fillStyle = 'rgba(120,200,215,0.55)';
  ctx.beginPath();
  ctx.moveTo(-28, -4); ctx.lineTo(-42, -16); ctx.lineTo(-42, 8); ctx.closePath();
  ctx.fill();

  // Translucent dorsal fin
  ctx.fillStyle = 'rgba(120,200,215,0.5)';
  ctx.beginPath();
  ctx.moveTo(-6, -22); ctx.lineTo(8, -34); ctx.lineTo(14, -20); ctx.closePath();
  ctx.fill();

  // Body — glossy, see-through
  ctx.fillStyle = 'rgba(150,215,225,0.55)';
  ctx.beginPath(); ctx.ellipse(0, 0, 30, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,235,238,0.5)';
  ctx.beginPath(); ctx.ellipse(4, -6, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
  // A faint hint of visible innards/bones through the translucent body
  ctx.fillStyle = 'rgba(90,150,160,0.35)';
  ctx.fillRect(-14, -3, 22, 3);
  ctx.fillRect(-10, 3, 16, 3);

  // Glossy highlight
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-6, -10, 8, 4, -0.3, 0, Math.PI * 2); ctx.fill();

  // Side fin, small
  ctx.fillStyle = 'rgba(120,200,215,0.5)';
  ctx.beginPath(); ctx.ellipse(6, 12, 10, 6, 0.5, 0, Math.PI * 2); ctx.fill();

  // Quizzical face -- one eyebrow-equivalent (a small raised fin-brow)
  // raised higher than the other, eyes slightly asymmetric, mouth in a
  // small "?" pucker rather than a threat display.
  ctx.fillStyle = 'rgba(30,60,60,0.7)';
  ctx.beginPath(); ctx.ellipse(16, -4, 5, 6, 0, 0, Math.PI * 2); ctx.fill();  // lower/left eye
  ctx.beginPath(); ctx.ellipse(24, -9, 4.5, 5.5, 0, 0, Math.PI * 2); ctx.fill(); // higher/right eye -- asymmetry reads as "quizzical"
  ctx.fillStyle = 'rgba(230,250,250,0.9)';
  ctx.fillRect(15, -6, 2, 2);
  ctx.fillRect(23, -11, 2, 2);
  // Little raised brow-fin over the higher eye
  ctx.fillStyle = 'rgba(120,200,215,0.6)';
  ctx.fillRect(21, -17, 6, 2);

  // Small "o" mouth, pursed in confusion rather than aggression
  ctx.fillStyle = 'rgba(30,60,60,0.6)';
  ctx.beginPath(); ctx.ellipse(26, 4, 3, 3, 0, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

// Tallyman — the thing in the Deep Works sealed room. Tall past the point of
// sense, stooped as if the ceiling has always been too low for it. Brick-dust
// grey, a pale flat face with no features but a horizontal seam, and hands of
// long thin fingers held slightly apart -- the kind of fingers that cut
// notches. It sways very slowly. It is not in a hurry. It has never been in
// a hurry.
function drawBattleTallyman(cx, cy) {
  const sway  = Math.sin(tick * 0.03) * 3;          // slow, patient sway
  const breath = Math.sin(tick * 0.05) * 1.5;
  const bx = cx + sway;

  // Shadow pooled at its feet
  ctx.fillStyle = 'rgba(10,12,10,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs — too thin, too long
  ctx.fillStyle = '#3a3a36';
  ctx.fillRect(bx - 9, cy - 46, 5, 48);
  ctx.fillRect(bx + 4, cy - 46, 5, 48);

  // Torso — a narrow slab, stooped forward at the top
  ctx.fillStyle = '#46443e';
  ctx.fillRect(bx - 13, cy - 96 + breath, 26, 54);
  ctx.fillStyle = '#52504a';
  ctx.fillRect(bx - 10, cy - 92 + breath, 20, 44);
  // Brick-dust streaks down the body
  ctx.fillStyle = '#3a382f';
  ctx.fillRect(bx - 6, cy - 88 + breath, 2, 34);
  ctx.fillRect(bx + 3, cy - 82 + breath, 2, 28);

  // Stooped shoulders and a forward-hung neck
  ctx.fillStyle = '#46443e';
  ctx.fillRect(bx - 17, cy - 100 + breath, 34, 10);
  ctx.fillRect(bx - 3, cy - 112 + breath, 8, 16);

  // Head — hung low, pale, flat. No eyes. A single horizontal seam.
  ctx.fillStyle = '#b8b2a0';
  ctx.fillRect(bx - 8, cy - 126 + breath, 18, 17);
  ctx.fillStyle = '#a49e8c';
  ctx.fillRect(bx - 8, cy - 126 + breath, 18, 4);
  ctx.fillStyle = '#2a2822';
  ctx.fillRect(bx - 6, cy - 117 + breath, 14, 1);   // the seam

  // Arms — hanging past the knees, swaying a half-beat behind the body
  const armSway = Math.sin(tick * 0.03 - 0.6) * 4;
  ctx.fillStyle = '#3a3a36';
  ctx.fillRect(bx - 20 + armSway * 0.4, cy - 92 + breath, 5, 62);
  ctx.fillRect(bx + 15 + armSway * 0.4, cy - 92 + breath, 5, 62);

  // Hands — splayed fans of long thin fingers, held slightly open
  ctx.fillStyle = '#b8b2a0';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(bx - 22 + i * 3 + armSway * 0.4, cy - 30, 1, 12 + (i % 2) * 4);
    ctx.fillRect(bx + 13 + i * 3 + armSway * 0.4, cy - 30, 1, 12 + ((i + 1) % 2) * 4);
  }
}

// ── Battle-sprite dispatch, keyed by STABLE ENEMY TEMPLATE ID ───────────────
// drawBattleEnemy() (below) picks an enemy's sprite from combat.enemy.id --
// never from its display name -- so renaming an enemy's player-facing `name`
// can never change its art. Each entry is { draw, dy }: the dedicated draw
// function plus the vertical offset that sprite has always been positioned at
// (baked in per-sprite here instead of at each old call site). Distinct
// template ids that share one look -- the three Marsh Wisp variants, the
// two Silt Hags, the male/female Mire Toad, ... -- map to the
// same entry.
//
// Built as an explicit id table (not derived by parsing this file's source,
// impossible from the browser) so validateEnemies() (validation.js) can prove
// every REGISTERED enemy template resolves to a sprite -- the same blank-enemy
// bug class the old name-keyed BATTLE_SPRITE_NAMES Set guarded against, now
// id-safe and covering the scripted stat objects that Set couldn't see. Add an
// id here (and, above, its draw function) whenever you author a template that
// deserves bespoke art; enemies meant to reuse the generic silhouette go in
// ENEMY_GENERIC_SPRITE_IDS instead.
const ENEMY_SPRITE_DISPATCH = {};
function drawGalleryBattleCreature(kind,x,y,pose='idle') {
  ctx.save();ctx.translate(x,y);
  const c=GALLERY_CREATURE_COLOURS;
  const r=(colour,x,y,w,h)=>{ctx.fillStyle=c[colour];ctx.fillRect(x,y,w,h);};
  const p=(colour,points)=>{
    ctx.fillStyle=c[colour];ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
  };
  if (kind==='receiver') {
    r('outline',-49,0,98,4);
    // Drooping water-heavy shoulders, long forearms and splayed feet.
    p('outline',[[-48,-16],[-52,-55],[-44,-76],[-31,-88],[-23,-108],[10,-112],[28,-99],[34,-85],[48,-73],[54,-45],[49,-9],[34,-5],[30,1],[10,1],[6,-11],[-12,-10],[-19,2],[-39,2],[-40,-6]]);
    p('body',[[-39,-27],[-42,-60],[-32,-79],[-20,-88],[12,-88],[36,-72],[43,-44],[37,-20],[19,-13],[-20,-14]]);
    p('light',[[-32,-69],[-27,-81],[-15,-85],[-12,-67],[-21,-54],[-22,-28],[-31,-25]]);
    p('dark',[[12,-83],[33,-70],[37,-48],[26,-38],[27,-17],[8,-14],[1,-34],[7,-61]]);
    r('body',-44,-55,9,41);r('light',-43,-53,3,24);r('dark',38,-48,9,39);
    for (const xx of [-43,-37,36,42]) {r('body',xx,-12,4,11);r('wet',xx,-3,3,2);}
    // Small sunken head over layered folds; only a glimpse of bronze.
    const lift=pose==='charged' ? -3 : pose==='strike' ? 5 : 0;
    p('dark',[[-19,-101+lift],[-9,-108+lift],[9,-106+lift],[21,-95+lift],[17,-77+lift],[-12,-75+lift],[-23,-87+lift]]);
    r('body',-16,-101+lift,24,12);r('light',-14,-101+lift,8,3);
    r('outline',-10,-95+lift,22,4);r('eye',3,-95+lift,3,2);
    for (let i=0;i<4;i++) {r('dark',-16+i*2,-80+i*7+lift,33-i*4,5);r('light',-14+i*2,-77+i*7+lift,26-i*4,2);}
    r('bronze',8,-73+lift,5,3);r('bronze',11,-73+lift,2,6);
    r('wet',-27,-77,3,7);r('wet',-35,-57,2,9);r('light',27,-58,2,8);
    r('dark',-26,-20,12,18);r('body',-35,-5,19,5);r('body',14,-5,19,5);
    if (pose==='charged') {r('bronze',-46,-63,3,19);r('bronze',47,-56,3,16);}
  } else if (kind==='caller') {
    r('outline',-29,0,64,4);
    // Bent running legs and a narrow ribbed trunk below a forward-thrust neck.
    p('outline',[[-24,1],[-20,-23],[-8,-43],[-16,-63],[-10,-80],[3,-84],[14,-77],[12,-51],[4,-37],[16,-17],[30,-7],[33,1],[15,1],[4,-13],[-4,-24],[-11,-16],[-11,1]]);
    p('body',[[-7,-76],[3,-79],[8,-67],[3,-42],[-4,-40],[-10,-60]]);
    for(let i=0;i<4;i++){r('light',-7,-69+i*6,9,2);r('dark',1,-68+i*6,5,3);}
    p('light',[[-3,-40],[2,-37],[-13,-19],[-16,-3],[-21,-3],[-17,-24]]);
    p('dark',[[2,-38],[8,-38],[13,-19],[27,-7],[24,-3],[9,-13]]);
    p('body',[[-10,-65],[-15,-55],[-23,-33],[-28,-27],[-31,-31],[-27,-41],[-21,-67]]);
    p('dark',[[10,-66],[17,-55],[16,-37],[24,-28],[20,-24],[11,-34],[10,-49]]);
    const lift=pose==='signal' ? -7 : 0;
    p('outline',[[0,-78],[2,-97+lift],[11,-106+lift],[29,-105+lift],[37,-97+lift],[31,-89+lift],[15,-89+lift],[9,-73]]);
    p('body',[[4,-80],[6,-96+lift],[15,-101+lift],[30,-100+lift],[32,-96+lift],[13,-94+lift],[8,-77]]);
    r('light',6,-91+lift,3,12);r('eye',25,-99+lift,3,2);r('bronze',6,-85,3,4);
    if(pose==='signal') {r('outline',17,-91+lift,17,5);r('wet',19,-89+lift,12,2);r('light',38,-107,3,2);r('light',43,-102,4,2);}
  } else {
    r('outline',-47,0,94,4);
    // Low arched back, plate-like folds and forelimbs planted as a barricade.
    p('outline',[[-47,-6],[-49,-32],[-38,-53],[-27,-69],[-10,-79],[18,-77],[34,-66],[42,-48],[48,-23],[45,2],[29,2],[23,-13],[-21,-13],[-30,2],[-45,2]]);
    p('body',[[-35,-40],[-27,-62],[-9,-72],[16,-70],[32,-57],[35,-34],[21,-17],[-19,-17]]);
    for(let i=0;i<4;i++) {
      r('dark',-24+i*12,-62-Math.min(i,2)*2,9,28);
      r('light',-23+i*12,-63-Math.min(i,2)*2,7,4);
    }
    p('dark',[[-40,-36],[-29,-42],[-23,-20],[-30,-3],[-43,-3]]);
    p('light',[[31,-44],[39,-38],[44,-17],[39,-4],[31,-7],[26,-23]]);
    r('body',-42,-28,7,22);r('body',32,-25,7,18);
    r('outline',-17,-53,35,25);r('body',-12,-52,25,15);
    r('dark',-12,-42,25,6);r('eye',-5,-46,3,2);r('eye',7,-46,3,2);
    r('bronze',12,-52,3,5);
    for(const xx of [-42,-36,31,37]) {r('wet',xx,-4,4,2);}
    if(pose==='guard') {r('wet',-46,-29,2,15);r('wet',45,-26,2,15);}
  }
  ctx.restore();
}
function drawBattleReceiver(x,y,pose) { drawGalleryBattleCreature('receiver',x,y,pose); }
function drawBattleCaller(x,y,pose) { drawGalleryBattleCreature('caller',x,y,pose); }
function drawBattleKeeper(x,y,pose) { drawGalleryBattleCreature('keeper',x,y,pose); }
// Reuse the approved breakfast sheet. Optional presentation pose is read-only;
// ordinary callers keep the neutral frame without acquiring an animation clock.
function drawBattleBuzzyBeetle(x,y,pose,scale=2.5) {
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  drawBreakfastBeetle({x:0,y:0,frame:pose?.frame??1,facing:'left'});ctx.restore();
}
function drawBattleLargeBuzzyBeetle(x,y,pose) { drawBattleBuzzyBeetle(x,y,pose,3); }
// Eastern Fens sprites use the same Canvas shapes and restrained pixel palette
// as the established roster. All coordinates are relative to planted feet.
function drawBattleFenInsect(cx,cy,wasp=false) {
  ctx.save();ctx.translate(cx,cy);
  const r=(colour,x,y,w,h)=>{ctx.fillStyle=colour;ctx.fillRect(x,y,w,h);};
  const p=(colour,points)=>{ctx.fillStyle=colour;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
  const lift=Math.round(Math.sin(tick*.12)*2),body=wasp?'#b08b35':'#53694d',light=wasp?'#d0ae59':'#8ca071';
  r('#192b2a',-26,-5,52,5);
  ctx.translate(0,-34+lift);
  // Four veined wings, six bent legs, a segmented abdomen and compound eyes.
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1);
    p('#334747',[[5,-31],[19,-57],[40,-55],[33,-39],[14,-21]]);
    p('#9ab5a7',[[10,-31],[22,-51],[34,-50],[29,-41]]);
    p('#536f67',[[12,-22],[35,-28],[43,-16],[31,-10],[16,-14]]);
    r('#c0c9a0',22,-45,3,9);r('#8caaa0',26,-21,10,2);
    for(let i=0;i<3;i++){p('#26352a',[[8,-20+i*9],[21+i*3,-14+i*9],[29+i*2,-4+i*9],[25+i*2,-2+i*9],[18+i*3,-10+i*9],[6,-15+i*9]]);}
    ctx.restore();
  }
  p('#202c23',[[-13,-28],[-10,-42],[9,-44],[15,-29],[11,-11],[8,6],[0,wasp?19:12],[-10,3],[-15,-13]]);
  r(body,-10,-30,20,31);r(light,-8,-27,6,24);
  for(let i=0;i<3;i++)r('#29382a',-10+i,-18+i*10,20-i*2,4);
  r('#283b32',-14,-45,28,17);r(body,-10,-48,20,17);
  r(wasp?'#8d513a':'#9a644c',-14,-43,8,9);r(wasp?'#8d513a':'#9a644c',7,-43,8,9);
  r('#d6bf82',-12,-42,2,3);r('#d6bf82',9,-42,2,3);
  r('#24352a',-9,-56,3,9);r('#24352a',7,-56,3,9);
  if(wasp)p('#c4bd86',[[0,14],[3,17],[0,27],[-2,17]]);
  ctx.restore();
}
function drawBattleBotfly(cx,cy) { drawBattleFenInsect(cx,cy); }
function drawBattleWaspthra(cx,cy) { drawBattleFenInsect(cx,cy,true); }
function drawBattleFenSerpent(cx,cy,zolom=false) {
  ctx.save();ctx.translate(cx,cy);
  const r=(colour,x,y,w,h)=>{ctx.fillStyle=colour;ctx.fillRect(x,y,w,h);};
  const p=(colour,points)=>{ctx.fillStyle=colour;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
  const dark=zolom?'#283c30':'#243d53',body=zolom?'#596447':'#4d8593',light=zolom?'#8e9160':'#9fc3a7';
  r('#192d2b',-61,-4,122,5);
  // Angular coils support a raised neck; a tapered tail makes the body readable.
  p('#172c2b',[[-64,-10],[-49,-33],[-20,-45],[20,-38],[47,-22],[57,-8],[42,1],[-42,1],[-53,-10],[-34,-23],[6,-21],[22,-12],[34,-15],[11,-29],[-17,-30],[-39,-22]]);
  p(body,[[-54,-10],[-43,-26],[-18,-38],[17,-32],[40,-19],[45,-10],[35,-6],[-36,-6],[-41,-12],[-31,-17],[7,-16],[20,-8],[35,-10],[12,-34],[-17,-35],[-42,-20]]);
  p(light,[[-35,-8],[-30,-12],[7,-12],[18,-5],[33,-6],[22,-1],[-30,-2]]);
  p('#182d2b',[[15,-24],[4,-47],[10,-73],[29,-93],[26,-110],[41,-122],[61,-112],[65,-99],[47,-89],[32,-83],[24,-64],[25,-48],[36,-26]]);
  p(body,[[20,-25],[12,-47],[18,-70],[36,-91],[33,-108],[43,-115],[57,-107],[57,-100],[39,-94],[25,-77],[18,-60],[21,-46],[31,-28]]);
  p(light,[[23,-32],[17,-48],[20,-65],[29,-78],[35,-80],[27,-61],[26,-46],[31,-32]]);
  r(dark,33,-101,27,5);r(zolom?'#cf9a58':'#e0d887',47,-108,5,3);r('#162927',49,-108,2,3);
  p('#c7bb8e',[[54,-99],[58,-99],[55,-91]]);
  if(zolom){for(let i=0;i<5;i++)p('#8c8957',[[11+i*5,-72-i*7],[7+i*5,-80-i*7],[17+i*5,-77-i*7]]);}
  else {for(const [x,y]of [[-45,-28],[-14,-40],[15,-36],[14,-62]])p('#d0d78c',[[x,y],[x+6,y-7],[x+2,y-2],[x+7,y-2],[x,y+7],[x+2,y+1],[x-3,y+1]]);}
  ctx.restore();
}
function drawBattleSparkeel(cx,cy) { drawBattleFenSerpent(cx,cy); }
function drawBattleFenZolom(cx,cy) { drawBattleFenSerpent(cx,cy,true); }
function drawBattleMudwrackSnapper(cx,cy) {
  ctx.save();ctx.translate(cx,cy);
  const r=(colour,x,y,w,h)=>{ctx.fillStyle=colour;ctx.fillRect(x,y,w,h);};
  const p=(colour,points)=>{ctx.fillStyle=colour;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
  r('#1b2b25',-62,-4,124,6);
  for(const x of [-43,22]){r('#273e31',x,-22,22,22);r('#647452',x+2,-20,13,13);r('#bab38b',x-2,-3,6,5);}
  p('#202e26',[[-59,-23],[-49,-53],[-27,-72],[15,-75],[41,-57],[48,-28],[32,-14],[-39,-13]]);
  p('#52644b',[[-51,-27],[-43,-50],[-23,-65],[13,-67],[34,-51],[39,-30],[26,-20],[-35,-20]]);
  p('#85906a',[[-41,-47],[-23,-61],[10,-63],[28,-50],[4,-53],[-15,-50],[-25,-35]]);
  for(const [x,y]of [[-25,-53],[0,-57],[17,-43],[-38,-35],[-9,-34]]){r('#2e4535',x,y,3,15);r('#9a9b73',x+4,y+4,14,3);}
  p('#263b2c',[[32,-37],[49,-43],[65,-34],[68,-18],[56,-10],[36,-17]]);
  p('#78815b',[[39,-33],[51,-37],[60,-31],[62,-22],[53,-20],[39,-22]]);
  r('#1f3227',48,-23,18,4);r('#ceb879',52,-33,4,3);r('#c1b78d',62,-21,4,6);
  p('#52644b',[[-48,-25],[-69,-16],[-54,-15]]);
  ctx.restore();
}
// A peat-rooted mouth: deterministic stepped silhouettes, never a worm body.
// The same geometry supplies field, idle battle and the Swallow emergence.
function drawBattlePeatMaw(cx,cy,opening=1) {
  const open=Math.max(0,Math.min(1,typeof opening==='number'?opening:1));
  ctx.save();ctx.translate(Math.round(cx),Math.round(cy));
  const polygon=(color,points)=>{ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
  const top=-18-Math.round(62*open);
  polygon('#242d23',[[-86,2],[-74,-14],[-61,top+15],[-42,top],[-16,top-6],[18,top-4],[45,top+2],[66,top+17],[78,-10],[88,4],[65,14],[-64,14]]);
  polygon('#536044',[[-79,0],[-68,-15],[-55,top+18],[-38,top+4],[-16,top],[21,top+1],[46,top+8],[61,top+22],[73,-8],[80,4],[53,9],[-55,9]]);
  if(open>.25){
  polygon('#796448',[[-69,-2],[-59,top+24],[-39,top+12],[-15,top+6],[23,top+8],[49,top+20],[65,-5],[57,5],[-53,5]]);
  polygon('#161510',[[-60,-1],[-51,top+28],[-34,top+19],[-9,top+14],[24,top+17],[45,top+28],[58,-3],[44,3],[-44,3]]);
  polygon('#352b28',[[-27,-3],[-18,top+30],[7,top+26],[30,top+35],[35,-3]]);
  // Uneven blunt ivory teeth remain non-gory and legible at half scale.
  for(let i=0;i<7;i++){
    const x=-44+i*14,y=top+20+Math.floor(Math.abs(i-3)*2);
    polygon('#c5bc8d',[[x-5,y],[x+5,y+1],[x+3,y+12*open],[x-2,y+16*open]]);
    polygon('#a8a17b',[[x-5,0],[x-2,-9*open],[x+3,-13*open],[x+5,1]]);
  }
  }else{polygon('#796448',[[-67,-5],[-40,-13],[38,-12],[66,-4],[44,4],[-46,4]]);
    polygon('#161510',[[-59,-3],[-26,-6],[29,-5],[58,-2],[27,0],[-30,0]]);}
  ctx.fillStyle='#758052';for(const [x,y]of [[-69,-9],[-51,top+10],[-22,top-2],[36,top+3],[65,-15]]){ctx.fillRect(x,y,9,4);ctx.fillRect(x+2,y-5,3,6);}
  ctx.fillStyle='#443d2c';for(const [x,y]of [[-83,9],[-59,12],[62,12],[81,4]])ctx.fillRect(x,y,8,5);
  ctx.restore();
}

function drawBattleFenRootworm(cx,cy) {
  ctx.save();ctx.translate(cx,cy);
  const r=(colour,x,y,w,h)=>{ctx.fillStyle=colour;ctx.fillRect(x,y,w,h);};
  r('#1a2c26',-56,-5,112,7);
  // A pale root-like segmented grub rises out of a curled peat-dark tail.
  const segments=[[-43,-13],[-23,-20],[-2,-21],[16,-34],[15,-53],[3,-69],[-8,-84]];
  segments.forEach(([x,y],i)=>{r('#353c27',x-13,y-11,28,24);r('#8b8660',x-10,y-9,22,18);r('#b1a97a',x-8,y-8,7,15);r('#5c6540',x+7,y-8,4,17);if(i<5){r('#6e714b',x-17,y+5,8,3);r('#b5ac7a',x-20,y+7,5,3);}});
  r('#343d29',-24,-103,32,21);r('#a49a6b',-20,-100,25,16);r('#222f22',-16,-93,17,9);
  r('#d2c697',-17,-93,4,5);r('#d2c697',-3,-93,4,5);r('#c2b37c',-10,-86,4,3);
  r('#596d40',-17,-107,4,8);r('#596d40',-3,-111,4,12);
  ctx.restore();
}
function drawBattleFenReedCreature(cx,cy,stalker=false) {
  ctx.save();ctx.translate(cx,cy);
  const r=(colour,x,y,w,h)=>{ctx.fillStyle=colour;ctx.fillRect(x,y,w,h);};
  const p=(colour,points)=>{ctx.fillStyle=colour;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
  r('#192b24',-39,-3,78,6);
  // Split reed legs, grasping branch arms and a hollow trunk/veiled crown.
  for(const side of [-1,1]){ctx.save();ctx.scale(side,1);
    p('#25372a',[[3,-47],[17,-43],[24,-16],[32,-3],[26,2],[15,-8],[10,-28],[1,-19]]);
    p('#67714b',[[8,-43],[14,-39],[19,-15],[26,-4],[21,-7],[14,-20]]);
    p('#293b2b',[[10,-76],[25,-66],[31,-46],[41,-35],[36,-27],[25,-39],[18,-58],[9,-53]]);
    r('#b0a16a',36,-37,4,15);r('#b0a16a',42,-35,3,11);ctx.restore();}
  p('#26372a',[[-18,-82],[-9,-96],[10,-92],[22,-74],[14,-39],[-3,-30],[-16,-46]]);
  p('#74764d',[[-11,-82],[-5,-89],[7,-85],[14,-72],[8,-44],[-1,-39],[-10,-49]]);
  r('#293b28',-5,-78,9,34);r('#b4a373',-10,-79,3,29);r('#a59866',8,-72,3,26);
  if(stalker){
    for(let i=0;i<7;i++){const x=-25+i*8,top=-115+Math.abs(i-3)*3;p(i%2?'#7e8659':'#4d6543',[[x,top],[x+7,top-5],[x+12,-80],[x+7,-59],[x+3,-84]]);}
    r('#192c22',-12,-92,24,6);r('#d6bc70',-8,-91,4,2);r('#d6bc70',6,-91,4,2);
  }else{
    for(const x of [-15,-4,8]){r('#435936',x,-113,7,33);r('#a89561',x+1,-112,3,18);r('#253b2a',x,-112,7,5);}
    p('#63744c',[[-7,-68],[-31,-84],[-41,-88],[-36,-77],[-15,-60]]);
    p('#86915c',[[6,-71],[28,-93],[37,-99],[34,-85],[15,-63]]);
  }
  ctx.restore();
}
function drawBattleWillowVeiledStalker(cx,cy) { drawBattleFenReedCreature(cx,cy,true); }
function drawBattleHollowreedChoker(cx,cy) { drawBattleFenReedCreature(cx,cy); }

// Deep-fen relatives retain the early creatures' silhouettes and motion.
function drawBattleDrownlight(cx,cy) {
  drawBattleWisp(cx,cy,{'#186878':'#52685b','#1e9098':'#789e8e','#24a8b8':'#9ec4b4','#48c8d8':'#253b34','#98eef8':'#10231f','#010a0e':'#abcdb0'});
  for(let i=0;i<3;i++){const a=tick*.025+i*2.094,x=cx+Math.round(Math.cos(a)*32),y=cy+Math.round(Math.sin(a)*29);
    ctx.fillStyle='#496858';ctx.fillRect(x-4,y-4,8,8);ctx.fillStyle='#b4d5b0';ctx.fillRect(x-2,y-2,4,4);}
}
function drawBattleBlackbriarHound(cx,cy) {
  drawBattleBriarHound(cx,cy,{'#223a1a':'#302a2b','#385828':'#73503c','#1c3216':'#242329','#263c1c':'#343139','#2e4822':'#454049','#365028':'#685044','#4a6838':'#99876b'});
  ctx.fillStyle='#b4ac8b';for(const x of [-18,-4,10,24]){ctx.fillRect(cx+x,cy-47,3,10);ctx.fillRect(cx+x+2,cy-50,2,5);}
}
function drawBattlePeatback(cx,cy) {
  const b=Math.round(Math.sin(tick*.025));
  ctx.fillStyle='#242820';ctx.beginPath();ctx.ellipse(cx,cy,64,11,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#413c32';for(const x of [-48,-25,20,43])ctx.fillRect(cx+x,cy-22,13,24);
  for(const [y,w,c]of [[-62,68,'#3e4435'],[-50,108,'#525442'],[-34,122,'#68634b'],[-17,108,'#494536']]){ctx.fillStyle=c;ctx.fillRect(cx-w/2,cy+y+b,w,18);}
  ctx.fillStyle='#343c2c';for(let i=0;i<8;i++){const x=cx-46+i*13,y=cy-47+(i%3)*9;ctx.fillRect(x,y,9,7);}
  ctx.fillStyle='#837d50';for(const x of [-31,-12,17,35]){ctx.fillRect(cx+x,cy-78+b,3,24);ctx.fillRect(cx+x-5,cy-69+b,6,3);}
  ctx.fillStyle='#3a3027';ctx.fillRect(cx-66,cy-26,29,18);ctx.fillStyle='#d0ab5d';ctx.fillRect(cx-63,cy-23,4,3);
}
function drawBattleBellToad(cx,cy) {
  const breath=Math.round(Math.sin(tick*.045)*3);
  ctx.fillStyle='#253629';ctx.beginPath();ctx.ellipse(cx,cy,54,8,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#52604a';ctx.fillRect(cx-52,cy-28,24,25);ctx.fillRect(cx+28,cy-28,24,25);
  ctx.fillStyle='#798165';ctx.fillRect(cx-35,cy-57,70,42);ctx.fillStyle='#9a9a70';ctx.fillRect(cx-25,cy-65,50,24);
  ctx.fillStyle='#b8a85e';ctx.beginPath();ctx.ellipse(cx,cy-20,28+breath,24+breath,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ddd194';ctx.fillRect(cx-15,cy-31,24,8);ctx.fillStyle='#716846';ctx.fillRect(cx-21,cy-9,42,4);
  ctx.fillStyle='#454d39';ctx.fillRect(cx-33,cy-70,19,15);ctx.fillRect(cx+14,cy-70,19,15);
  ctx.fillStyle='#e0bc53';ctx.fillRect(cx-28,cy-66,9,7);ctx.fillRect(cx+19,cy-66,9,7);ctx.fillStyle='#182421';ctx.fillRect(cx-24,cy-66,3,7);ctx.fillRect(cx+23,cy-66,3,7);
  ctx.fillStyle='#596648';for(let i=0;i<6;i++)ctx.fillRect(cx-28+i*10,cy-50+(i%2)*6,5,4);
}
function drawBattleReedbinder(cx,cy) {
  const sway=Math.round(Math.sin(tick*.035)*3);
  ctx.fillStyle='#29382c';ctx.beginPath();ctx.ellipse(cx,cy,47,7,0,0,Math.PI*2);ctx.fill();
  for(let i=0;i<7;i++){const x=cx-24+i*8,y=cy-48-(i%3)*13;ctx.fillStyle=i%2?'#756c3e':'#4b5940';ctx.fillRect(x+sway,y,5,-y+cy-5);ctx.fillRect(x+sway-4,y-9,9,14);}
  ctx.strokeStyle='#8d8052';ctx.lineWidth=5;for(const d of [-1,1]){ctx.beginPath();ctx.moveTo(cx+d*17,cy-46);ctx.lineTo(cx+d*45+sway,cy-26);ctx.lineTo(cx+d*57,cy-5);ctx.lineTo(cx+d*35,cy+3);ctx.stroke();}
  ctx.fillStyle='#353d2a';ctx.fillRect(cx-15,cy-42,30,31);ctx.fillStyle='#c7b879';ctx.fillRect(cx-11,cy-37,5,4);ctx.fillRect(cx+6,cy-37,5,4);
}
function drawBattleBladderLeech(cx,cy) {
  const pulse=Math.round(Math.sin(tick*.06)*2);
  ctx.fillStyle='#252d28';ctx.beginPath();ctx.ellipse(cx,cy,48,8,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#635655';ctx.beginPath();ctx.ellipse(cx,cy-29,43+pulse,28,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#936b70';ctx.beginPath();ctx.ellipse(cx+5,cy-30,29+pulse,20,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#bc9691';ctx.fillRect(cx-4,cy-45,21,5);ctx.fillStyle='#743b49';ctx.fillRect(cx-2,cy-27,28,9);
  ctx.strokeStyle='#514344';ctx.lineWidth=2;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(cx-19+i*11,cy-49);ctx.lineTo(cx-23+i*11,cy-9);ctx.stroke();}
  ctx.fillStyle='#302728';ctx.fillRect(cx-48,cy-24,17,16);ctx.fillStyle='#c8bba0';ctx.fillRect(cx-46,cy-21,3,9);ctx.fillRect(cx-38,cy-21,3,9);
}

// Valmere beach fauna: cobble-armoured crab and a dark-mantled freshwater gull.
function drawBattleShinglebackCrab(cx, cy) {
  const step=Math.round(Math.sin(tick*.12)*2),claw=Math.round(Math.sin(tick*.07)*3);
  ctx.fillStyle='rgba(0,0,0,0.3)';ctx.beginPath();ctx.ellipse(cx,cy+2,46,7,0,0,Math.PI*2);ctx.fill();
  for(const side of [-1,1]) {
    ctx.fillStyle='#596366';
    for(let i=0;i<3;i++){ctx.fillRect(cx+side*(29+i*4)-4,cy-17+i*8+(i%2?step:-step),12,5);}
    ctx.fillStyle='#818f91';ctx.fillRect(cx+side*40-8,cy-27+claw,16,13);
    ctx.fillStyle='#bcc4ba';ctx.fillRect(cx+side*44-5,cy-33+claw,5,12);
    ctx.fillRect(cx+side*36-3,cy-33+claw,5,12);
  }
  ctx.fillStyle='#454f54';ctx.fillRect(cx-31,cy-42,62,32);
  ctx.fillStyle='#8b979a';ctx.fillRect(cx-27,cy-45,54,29);
  for(const [x,y,w] of [[-23,-39,14],[-5,-41,17],[15,-37,9],[-19,-25,13],[1,-28,19]]) {
    ctx.fillStyle='#606e76';ctx.fillRect(cx+x,cy+y,w,7);
    ctx.fillStyle='#c4c8ba';ctx.fillRect(cx+x+2,cy+y,w-4,2);
  }
  ctx.fillStyle='#424d51';ctx.fillRect(cx-12,cy-51,4,12);ctx.fillRect(cx+8,cy-51,4,12);
  ctx.fillStyle='#d7a15a';ctx.fillRect(cx-14,cy-53,7,5);ctx.fillRect(cx+7,cy-53,7,5);
  ctx.fillStyle='#222c30';ctx.fillRect(cx-12,cy-52,3,3);ctx.fillRect(cx+8,cy-52,3,3);
}
function drawBattleStormGull(cx,cy) {
  const bob=Math.round(Math.sin(tick*.09)*2),wing=Math.round(Math.sin(tick*.16)*4);
  ctx.fillStyle='rgba(0,0,0,0.28)';ctx.beginPath();ctx.ellipse(cx,cy+3,28,6,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#b77e51';ctx.fillRect(cx-11,cy-23,4,23);ctx.fillRect(cx+7,cy-23,4,23);
  ctx.fillRect(cx-17,cy-3,15,4);ctx.fillRect(cx+3,cy-3,15,4);
  ctx.fillStyle='#434f61';ctx.fillRect(cx-37,cy-58+bob-wing,20,28);ctx.fillRect(cx+17,cy-58+bob-wing,20,28);
  ctx.fillStyle='#202d3d';ctx.fillRect(cx-37,cy-34+bob-wing,20,7);ctx.fillRect(cx+17,cy-34+bob-wing,20,7);
  ctx.fillStyle='#bcc4bf';ctx.fillRect(cx-20,cy-63+bob,40,39);
  ctx.fillStyle='#e2e3d3';ctx.fillRect(cx-15,cy-53+bob,30,30);ctx.fillRect(cx-7,cy-85+bob,20,30);
  ctx.fillStyle='#727e86';ctx.fillRect(cx-6,cy-86+bob,18,7);ctx.fillRect(cx-9,cy-25+bob,18,6);
  ctx.fillStyle='#d4ad58';ctx.fillRect(cx+11,cy-76+bob,20,6);ctx.fillRect(cx+26,cy-70+bob,5,4);
  ctx.fillStyle='#955842';ctx.fillRect(cx+23,cy-73+bob,5,3);
  ctx.fillStyle='#24313e';ctx.fillRect(cx+4,cy-78+bob,4,4);
  ctx.fillStyle='#e8c77b';ctx.fillRect(cx+5,cy-78+bob,2,2);
}

function drawBattleMeatPaw(cx,cy) {
  ctx.save();ctx.translate(Math.round(cx),Math.round(cy));
  ctx.fillStyle='#26211f';ctx.fillRect(-64,-42,128,88);ctx.fillRect(-49,-65,93,100);
  ctx.fillRect(-53,-78,22,24);ctx.fillRect(25,-78,22,24);
  ctx.fillStyle='#584331';ctx.fillRect(-49,-74,14,18);ctx.fillRect(29,-74,14,18);ctx.fillRect(-57,-38,114,77);ctx.fillRect(-43,-60,80,79);
  ctx.fillStyle='#76583e';ctx.fillRect(-40,-57,72,20);ctx.fillRect(-50,-28,26,55);
  ctx.fillStyle='#382d28';ctx.fillRect(-58,22,39,34);ctx.fillRect(18,22,39,34);
  ctx.fillStyle='#b69b72';ctx.fillRect(-28,-18,55,29);ctx.fillRect(-21,-23,39,12);
  ctx.fillStyle='#201b1a';ctx.fillRect(-13,-21,24,12);ctx.fillRect(-20,3,39,5);
  ctx.fillRect(-31,-35,19,6);ctx.fillRect(12,-35,19,6);
  ctx.fillStyle='#d9b46b';ctx.fillRect(-27,-29,7,4);ctx.fillRect(21,-29,7,4);
  ctx.fillStyle='#eee0b9';for(const x of [-51,-42,-33,25,34,43])ctx.fillRect(x,49,5,11);
  ctx.fillStyle='#8b6b48';for(const [x,y]of [[-50,-10],[-44,1],[38,-8],[43,5],[-9,-48],[2,-44]])ctx.fillRect(x,y,8,3);
  ctx.restore();
}

// Pale cave fauna: opaque pixel silhouettes, no random rendering state.
function drawBattleBlindstoneCrawler(cx,cy){
 ctx.save();ctx.translate(Math.round(cx),Math.round(cy));
 ctx.fillStyle='#273333';for(const x of [-36,-22,15,29]){ctx.fillRect(x,-10,9,26);ctx.fillRect(x-4,12,16,5);}
 ctx.fillStyle='#64746c';ctx.fillRect(-32,-31,64,39);ctx.fillRect(-22,-41,44,14);
 ctx.fillStyle='#c3c4a4';ctx.fillRect(-26,-31,52,30);ctx.fillRect(-18,-38,36,8);
 ctx.fillStyle='#8e9c87';for(const x of [-20,-7,6,19])ctx.fillRect(x,-29,4,27);
 ctx.fillStyle='#3c514e';ctx.fillRect(-13,-2,26,13);ctx.fillStyle='#dad6b2';ctx.fillRect(-9,4,4,12);ctx.fillRect(5,4,4,12);
 ctx.restore();
}
function drawBattleGlasswingBat(cx,cy){
 ctx.save();ctx.translate(Math.round(cx),Math.round(cy));
 ctx.fillStyle='#253448';
 for(const side of [-1,1]){ctx.save();ctx.scale(side,1);ctx.beginPath();ctx.moveTo(5,-7);ctx.lineTo(53,-37);ctx.lineTo(48,10);ctx.lineTo(33,0);ctx.lineTo(22,16);ctx.closePath();ctx.fill();ctx.fillStyle='#8096ac';ctx.beginPath();ctx.moveTo(10,-5);ctx.lineTo(48,-30);ctx.lineTo(43,3);ctx.lineTo(33,-5);ctx.lineTo(22,9);ctx.closePath();ctx.fill();ctx.fillStyle='#c6d1cc';ctx.fillRect(20,-13,3,19);ctx.fillRect(34,-22,3,17);ctx.restore();ctx.fillStyle='#253448';}
 ctx.fillStyle='#5d6a76';ctx.fillRect(-9,-19,18,39);ctx.fillRect(-11,-30,6,14);ctx.fillRect(5,-30,6,14);
 ctx.fillStyle='#dae3cf';ctx.fillRect(-7,-14,4,3);ctx.fillRect(3,-14,4,3);ctx.fillStyle='#1e2a36';ctx.fillRect(-4,-6,8,7);ctx.restore();
}
function drawBattleSiltLeech(cx,cy){
 ctx.save();ctx.translate(Math.round(cx),Math.round(cy));
 ctx.fillStyle='#232d30';ctx.fillRect(-35,-14,61,30);ctx.fillRect(-24,-29,43,20);ctx.fillRect(17,-35,21,41);
 ctx.fillStyle='#777368';ctx.fillRect(-29,-11,48,20);ctx.fillRect(-19,-23,36,17);ctx.fillRect(21,-30,12,32);
 ctx.fillStyle='#a39d85';for(const x of [-22,-12,-2,8])ctx.fillRect(x,-19,3,25);
 ctx.fillStyle='#34282b';ctx.fillRect(18,-37,23,13);ctx.fillStyle='#ddc5a0';for(const x of [20,26,32,38])ctx.fillRect(x,-35,2,5);
 ctx.restore();
}
function drawBattleHollowback(cx,cy){
 ctx.save();ctx.translate(Math.round(cx),Math.round(cy));
 ctx.fillStyle='#242e31';for(const side of [-1,1]){ctx.save();ctx.scale(side,1);for(const y of [-4,11,26]){ctx.fillRect(35,y,28,7);ctx.fillRect(57,y,7,15);}ctx.fillRect(35,-36,25,11);ctx.fillRect(51,-57,23,28);ctx.fillRect(50,-64,7,18);ctx.fillRect(69,-64,7,18);ctx.fillStyle='#9b9f8a';ctx.fillRect(55,-54,15,23);ctx.fillStyle='#242e31';ctx.restore();}
 ctx.fillStyle='#67796f';ctx.fillRect(-44,-38,88,67);ctx.fillRect(-34,-55,68,27);
 ctx.fillStyle='#c0c3a6';ctx.fillRect(-37,-35,74,55);ctx.fillRect(-28,-49,56,23);
 ctx.fillStyle='#8b9c88';for(const x of [-29,-14,1,16,31])ctx.fillRect(x,-31,4,43);
 ctx.fillStyle='#3b504c';ctx.fillRect(-21,14,42,23);ctx.fillStyle='#e0d6b0';ctx.fillRect(-17,26,8,17);ctx.fillRect(9,26,8,17);
 ctx.fillStyle='#7b8472';ctx.fillRect(-12,13,24,10);ctx.fillStyle='#202d32';ctx.fillRect(-15,15,5,4);ctx.fillRect(10,15,5,4);ctx.restore();
}

(function buildEnemySpriteDispatch() {
  const def = (draw, dy, ids) => { for (const id of ids) ENEMY_SPRITE_DISPATCH[id] = { draw, dy }; };
  def(drawBattleShinglebackCrab,60,['enemy_shingleback_crab']);
  def(drawBattleStormGull,60,['enemy_storm_gull']);
  def(drawBattlePeatback,60,['enemy_peatback']);
  def(drawBattleDrownlight,0,['enemy_drownlight']);
  def(drawBattleBlackbriarHound,58,['enemy_blackbriar_hound']);
  def(drawBattleBellToad,60,['enemy_bell_throated_toad']);
  def(drawBattleReedbinder,60,['enemy_reedbinder']);
  def(drawBattleBladderLeech,60,['enemy_bladder_leech']);
  def(drawBattleBotfly, 0, ['enemy_botfly']);
  def(drawBattleWaspthra, 0, ['enemy_waspthra']);
  def(drawBattleSparkeel, 50, ['enemy_sparkeel']);
  def(drawBattleFenZolom, 50, ['enemy_fen_zolom']);
  def(drawBattleMudwrackSnapper, 60, ['enemy_mudwrack_snapper','enemy_ridgeback_snapper']);
  def(drawBattleFenRootworm, 60, ['enemy_fen_rootworm']);
  def(drawBattlePeatMaw, 60, ['enemy_peat_bed_maw']);
  def(drawBattleMeatPaw,60,['enemy_meat_paw']);
  def(drawBattleBlindstoneCrawler,60,['enemy_blindstone_crawler']);
  def(drawBattleGlasswingBat,0,['enemy_glasswing_bat']);
  def(drawBattleSiltLeech,60,['enemy_silt_leech']);
  def(drawBattleHollowback,55,['enemy_hollowback']);
  def(drawBattleWillowVeiledStalker, 60, ['enemy_willow_veiled_stalker']);
  def(drawBattleHollowreedChoker, 60, ['enemy_hollowreed_choker']);
  def(drawBattleBuzzyBeetle, 0, ['enemy_buzzy_beetle']);
  def(drawBattleLargeBuzzyBeetle, 0, ['enemy_large_buzzy_beetle']);
  def(drawBattleReceiver, 0, ['enemy_gallery_receiver']);
  def(drawBattleCaller, 0, ['enemy_gallery_caller']);
  def(drawBattleKeeper, 0, ['enemy_gallery_keeper']);
  def(drawBattleWisp,          0,  ['enemy_marsh_wisp', 'enemy_marsh_wisp_early', 'enemy_marsh_wisp_sluice_top']);
  def(drawBattleSluiceSlime,   58, ['enemy_sluice_slime']);
  def(drawBattleStoneCrawler,  62, ['enemy_stone_crawler']);
  def(drawBattleShallowsSkitter, 62, ['enemy_shallows_skitter']);
  def(drawBattleMarshRat,      52, ['enemy_marsh_rat']);
  def(drawBattleLanternMoth,   30, ['enemy_lantern_moth']);
  def(drawBattleLenswebSpider, 40, ['enemy_lensweb_spider']);
  def(drawBattleMimicPotion,   40, ['enemy_mimic_potion']);
  def(drawBattleBriarHound,    58, ['enemy_briar_hound', 'enemy_briar_hound_early']);
  def(drawBattleBoneGuard,     62, ['enemy_bone_guard']);
  def(drawBattleShadeWraith,   30, ['enemy_shade_wraith']);
  def(drawBattleCryptFiend,    62, ['enemy_crypt_fiend']);
  def(drawBattleVoidWalker,    30, ['enemy_void_walker']);
  def(drawBattleFenWitch,      40, ['enemy_fen_witch']);
  def(drawBattleWrongteeth,    40, ['enemy_wrongteeth']);
  def(drawBattleBriarWarden,   55, ['enemy_briar_warden']);
  def(drawBattleReedGrappler,  62, ['enemy_reed_grappler']);
  def(drawBattleSiltLurker,    30, ['enemy_silt_lurker']);
  def(drawBattleMulholland,    55, ['enemy_mulholland']);
  def(drawBattleCorpseSlug,    62, ['enemy_corpse_slug']);
  def(drawBattleDenWraith,     30, ['enemy_den_wraith']);
  def(drawBattleSailorBrawler, 62, ['enemy_kolm']);
  def(drawBattle23,            0,  ['enemy_23']);
  def(drawBattleRotwoodTroll,  60, ['enemy_rotwood_troll']);
  def(drawBattleBogSerpent,    50, ['enemy_bog_serpent']);
  def(drawBattleFenLurker,     40, ['enemy_fen_lurker']);
  def(drawBattleThornback,     55, ['enemy_thornback']);
  def(drawBattleSiltCrab,      50, ['enemy_silt_crab', 'enemy_silt_crab_upper']);
  def(drawBattleMudflatStrider,20, ['enemy_mudflat_strider']);
  def(drawBattleBasinGull,     55, ['enemy_basin_gull', 'enemy_basin_gull_upper']);
  def(drawBattleHollow,        62, ['enemy_hollow']);
  def(drawBattleBridledHollow, 62, ['enemy_bridled_hollow']);
  def(drawBattleFenShade,      20, ['enemy_fen_shade']);
  def(drawBattleTombSentry,    62, ['enemy_tomb_sentry']);
  def(drawBattleCryptRevenant, 40, ['enemy_crypt_revenant']);
  def(drawBattleWallTendril,   20, ['enemy_wall_tendril']);
  def(drawBattleDrippingMaw,   10, ['enemy_dripping_maw']);
  def(drawBattleTheSeep,       30, ['enemy_the_seep']);
  for(const [id,kind,deep]of [['enemy_folded_seep',0,false],['enemy_inverted_maw',1,false],['enemy_knotted_tendril',2,false],['enemy_manyfold_seep',0,true],['enemy_hollowed_maw',1,true],['enemy_nerve_lattice',2,true]])
    def((x,y)=>drawBattleDepthHorror(x,y,kind,deep),[30,10,20][kind],[id]);
  def(drawBattlePaleDrowned,   30, ['enemy_pale_drowned_gallery']);
  def(drawBattleSiltHag,       40, ['enemy_silt_hag_gallery', 'enemy_silt_hag_vault']);
  def(drawBattleDustDrowned,   30, ['enemy_dust_drowned']);
  def(drawBattleMarrowHulk,    46, ['enemy_marrow_hulk']);
  def(drawBattleSwampDonkey,   44, ['enemy_swamp_donkey']);
  def(drawBattleMireToad,      54, ['enemy_mire_toad_male', 'enemy_mire_toad_female']);
  def(drawBattlePaleSentry,    58, ['enemy_pale_sentry']);
  def(drawBattleSmugglerGuard, 62, ['enemy_smuggler_guard']);
  def(drawBattleSmugglerGuard, 62, ['enemy_road_impostor']);
  def(drawBattlePolwick,       58, ['enemy_polwick']);
  def(drawBattleEssa,          55, ['enemy_essa']);
  def(drawBattleRainfish,      20, ['enemy_rainfish']);
  def(drawBattleTallyman,      62, ['enemy_tallyman']);
  def(drawBattleTallyman,      62, ['enemy_fen_handler']);
})();
window.ENEMY_SPRITE_DISPATCH = ENEMY_SPRITE_DISPATCH;

// Enemy ids that INTENTIONALLY reuse the generic silhouette rather than having
// bespoke art (currently just Takomo). Listed explicitly so drawBattleEnemy()
// can tell a deliberate generic-art enemy apart from a genuine bug -- an enemy
// that reached combat with a missing or unregistered id -- and so
// validateEnemies() keeps emitting the standing "deserves its own look"
// WARNING for these instead of erroring. An id must be in exactly one of
// ENEMY_SPRITE_DISPATCH or ENEMY_GENERIC_SPRITE_IDS; validation enforces that.
const ENEMY_GENERIC_SPRITE_IDS = new Set([
  'enemy_takomo',
]);
window.ENEMY_GENERIC_SPRITE_IDS = ENEMY_GENERIC_SPRITE_IDS;

// Generic fallback silhouette -- used for any enemy id explicitly opted into
// ENEMY_GENERIC_SPRITE_IDS (and, defensively, for an enemy that reaches combat
// with a missing/unregistered id, which also logs a warning), so an enemy is
// never literally invisible in combat. Deliberately plain/featureless (a
// name-plate is still shown elsewhere in the combat UI) rather than trying to
// look bespoke; add a real sprite (and its id to ENEMY_SPRITE_DISPATCH) for any
// enemy that deserves its own look instead of leaning on this long-term.
function drawBattleGenericEnemy(cx, cy) {
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#6a6a72';
  ctx.fillRect(cx - 20, cy - 70, 40, 62); // body
  ctx.fillStyle = '#7a7a82';
  ctx.fillRect(cx - 14, cy - 96, 28, 28); // head
  ctx.fillStyle = '#3a3a40';
  ctx.fillRect(cx - 8,  cy - 86, 6, 6);   // eyes
  ctx.fillRect(cx + 2,  cy - 86, 6, 6);
}

function drawBattleEnemyTemplate(id, name, cx, cy) {
  const entry = id ? ENEMY_SPRITE_DISPATCH[id] : null;
  if (entry) { entry.draw(cx, cy + entry.dy); return; }
  // No dedicated sprite for this id. Two cases, kept distinct on purpose:
  //   1. An enemy explicitly registered to reuse the generic silhouette
  //      (ENEMY_GENERIC_SPRITE_IDS) -- intentional, silent, id-safe.
  //   2. Anything else -- an enemy reached combat with a missing or
  //      unregistered id. That's a bug, so surface a developer-facing warning
  //      rather than silently papering over it (and never fall back to
  //      matching on combat.enemy.name).
  if (!id || !ENEMY_GENERIC_SPRITE_IDS.has(id)) {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('drawBattleEnemy: enemy has no id-keyed sprite and is not a registered generic-art enemy (id=' +
        JSON.stringify(id) + ', name=' + JSON.stringify(name) + ') -- rendering generic silhouette');
    }
  }
  drawBattleGenericEnemy(cx, cy + 40);
}

function drawBattleEnemy(cx, cy) {
  if (!combat.enemy) return;
  drawBattleEnemyTemplate(combat.enemy.id, combat.enemy.name, cx, cy);
}

// Exact Chapter One singleton-enemy composition, shared read-only with the
// canonical party renderer when its immutable view contains one enemy.
const SINGLETON_ENEMY_BATTLE_LAYOUT = Object.freeze({
  anchorX:358, anchorY:168,
  nameX:16, nameY:22,
  hpX:16, hpY:26, hpWidth:130, hpHeight:7,
  hpTextX:152, hpTextY:33,
  targetCursorX:358, targetCursorY:63,
});

function drawSingletonEnemyBattleStatus(member, defeated=false) {
  const p=SINGLETON_ENEMY_BATTLE_LAYOUT;
  ctx.fillStyle = defeated ? '#718078' : '#c0dcd0';
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.fillText(member.name, p.nameX, p.nameY);
  ctx.fillStyle = '#0a1e18';
  ctx.fillRect(p.hpX, p.hpY, p.hpWidth, p.hpHeight);
  const fill = Math.round(p.hpWidth * member.hp / member.maxHp);
  ctx.fillStyle = defeated ? '#31483d' : '#3a8a5a';
  ctx.fillRect(p.hpX, p.hpY, fill, p.hpHeight);
  ctx.fillStyle = defeated ? '#66756d' : '#7ab898';
  ctx.font = '11px "Courier New", monospace';
  ctx.fillText(`${member.hp} / ${member.maxHp}`, p.hpTextX, p.hpTextY);
}


// ─── Fire-cast animation (Polwick) ───────────────────────────────────────────
// A layered flame blob: outer glow → orange body → yellow inner → white core,
// with a small per-frame flicker in radius. Used both for the travelling
// fireball and the tongues of flame in the burst.
function drawFlameBall(x, y, r, alpha) {
  const fr = r * (0.85 + 0.15 * Math.sin(tick * 0.5 + x));
  ctx.fillStyle = `rgba(200,60,20,${(0.45 * alpha).toFixed(3)})`;
  ctx.beginPath(); ctx.arc(x, y, fr * 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(240,130,30,${(0.85 * alpha).toFixed(3)})`;
  ctx.beginPath(); ctx.arc(x, y, fr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(250,200,70,${alpha.toFixed(3)})`;
  ctx.beginPath(); ctx.arc(x, y, fr * 0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(255,246,222,${alpha.toFixed(3)})`;
  ctx.beginPath(); ctx.arc(x, y, fr * 0.28, 0, Math.PI * 2); ctx.fill();
}

// Plays while combat.fireCastTimer > 0: Polwick gathers fire at his hand, hurls
// it across the field, and it blooms over the player. Progress runs 0→1 as the
// timer counts down.
function drawFireCast() {
  if (combat.fireCastTimer <= 0) return;
  const t  = 1 - combat.fireCastTimer / FIRE_CAST_FRAMES;   // 0..1
  const sx = 338, sy = 206;   // Polwick's outstretched hand
  const tx = 122, ty = 236;   // the player

  if (t < 0.35) {
    // Charge — a flame gathers and grows at the hand.
    const c = t / 0.35;
    drawFlameBall(sx, sy, 4 + c * 9, 0.6 + 0.4 * c);
  } else if (t < 0.82) {
    // Fly — the fireball streaks toward the player with a fading ember tail.
    const f  = (t - 0.35) / 0.47;
    const bx = sx + (tx - sx) * f;
    const by = sy + (ty - sy) * f;
    for (let i = 5; i >= 1; i--) {
      const tf = Math.max(0, f - i * 0.05);
      const ex = sx + (tx - sx) * tf;
      const ey = sy + (ty - sy) * tf;
      ctx.fillStyle = `rgba(240,150,40,${(0.32 * (1 - i / 6)).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(ex, ey, 9 - i, 0, Math.PI * 2); ctx.fill();
    }
    drawFlameBall(bx, by, 12, 1);
  } else {
    // Burst — flames bloom over the player and fade.
    const b = (t - 0.82) / 0.18;
    const R = 10 + b * 26;
    ctx.fillStyle = `rgba(255,120,30,${(0.5 * (1 - b)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(tx, ty, R, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + tick * 0.2;
      const fr  = R * (0.5 + 0.4 * Math.sin(tick * 0.4 + i));
      drawFlameBall(tx + Math.cos(ang) * fr, ty + Math.sin(ang) * fr * 0.7,
                    5 * (1 - b) + 2, 1 - b * 0.5);
    }
    drawFlameBall(tx, ty, 12 * (1 - b) + 4, 1 - b * 0.6);
  }
}

// ─── Text wrapping (combat message box) ───────────────────────────────────────
// Wraps text to fit maxWidth, breaking on spaces. Uses the *current*
// ctx.font, so callers must set that first. A single token wider than
// maxWidth on its own (shouldn't happen with real dialogue, but cheap to
// guard) is hard-broken character by character so nothing can ever measure
// wider than maxWidth.
function wrapMonospaceText(ctx, text, maxWidth) {
  const tokens = [];
  for (const word of text.split(' ')) {
    if (ctx.measureText(word).width <= maxWidth) {
      tokens.push(word);
      continue;
    }
    let chunk = '';
    for (const ch of word) {
      if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
        tokens.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    if (chunk) tokens.push(chunk);
  }
  const lines = [];
  let current = '';
  for (const tok of tokens) {
    const candidate = current ? current + ' ' + tok : tok;
    if (!current || ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = tok;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// Formation presentation is explicitly supplied a frozen session view. These
// conservative visual bounds cover the existing idle animation of the eight
// state-only templates; they do not grant any template combat capabilities.
const FORMATION_SPRITE_BOUNDS = new Map([
  [drawBattleMeatPaw,Object.freeze([-64,-78,64,60])],
  // The wrapper clips every source band to this complete bound; overlays stay
  // inside it. Explicit geometry keeps all 1–3 enemy layouts supported.
  ...SOUTH_DEPTH_ENEMIES.map(e=>[ENEMY_SPRITE_DISPATCH[e.id].draw,Object.freeze([-110,-150,110,70])]),
  [drawBattleShinglebackCrab,Object.freeze([-50,-54,50,10])],
  [drawBattleStormGull,Object.freeze([-38,-89,38,10])],
  [drawBattlePeatback,Object.freeze([-67,-80,65,11])],
  [drawBattleDrownlight,Object.freeze([-40,-55,40,65])],
  [drawBattleBlackbriarHound,Object.freeze([-56,-67,44,22])],
  [drawBattleBellToad,Object.freeze([-55,-71,55,9])],
  [drawBattleReedbinder,Object.freeze([-61,-88,61,9])],
  [drawBattleBladderLeech,Object.freeze([-49,-58,49,9])],
  [drawBattlePeatMaw,Object.freeze([-88,-88,89,18])],
  [drawBattleBotfly,Object.freeze([-46, -94, 46, 0])],
  [drawBattleWaspthra,Object.freeze([-46, -94, 46, 0])],
  [drawBattleSparkeel,Object.freeze([-64, -122, 65, 1])],
  [drawBattleFenZolom,Object.freeze([-64, -122, 65, 1])],
  [drawBattleMudwrackSnapper,Object.freeze([-69, -75, 68, 3])],
  [drawBattleFenRootworm,Object.freeze([-63, -111, 56, 3])],
  [drawBattleWillowVeiledStalker,Object.freeze([-45, -120, 45, 3])],
  [drawBattleHollowreedChoker,Object.freeze([-45, -113, 45, 3])],

  [drawBattleBuzzyBeetle,Object.freeze([-65,-80,65,0])],
  [drawBattleLargeBuzzyBeetle,Object.freeze([-78,-96,78,0])],
  [drawBattleReceiver, Object.freeze([-52,-112,54,4])],
  [drawBattleCaller, Object.freeze([-31,-113,47,4])],
  [drawBattleKeeper, Object.freeze([-49,-79,48,4])],
  [drawBattleWisp, Object.freeze([-40, -55, 40, 65])],
  [drawBattleBriarHound, Object.freeze([-56, -67, 44, 22])],
  [drawBattleSluiceSlime, Object.freeze([-48, -66, 48, 15])],
  [drawBattleReedGrappler, Object.freeze([-70, -78, 70, 13])],
  [drawBattleSiltLurker, Object.freeze([-28, -132, 28, 15])],
]);

function getFormationBattleLayout(view) {
  const fail = () => { throw new Error('Invalid formation presentation view'); };
  const hpValid = p => p && Number.isSafeInteger(p.hp) && Number.isSafeInteger(p.maxHp) &&
    p.maxHp > 0 && p.hp >= 0 && p.hp <= p.maxHp;
  if (!view || !Object.isFrozen(view) ||
      !['awaiting_action','item','targeting','playback','playback_complete','victory','defeat','escape'].includes(view.phase) ||
      !Array.isArray(view.enemies) || !Object.isFrozen(view.enemies) ||
      ![2,3].includes(view.enemies.length) || !hpValid(view.player) ||
      !Object.isFrozen(view.player) || view.player.id !== 'player' || typeof view.player.name !== 'string') fail();
  const ids = new Set();
  const templates = view.enemies.map((e, slot) => {
    if (!Object.isFrozen(e) || !hpValid(e) || e.slot !== slot ||
        typeof e.instanceId !== 'string' || !e.instanceId || ids.has(e.instanceId)) fail();
    ids.add(e.instanceId);
    const t = Object.getOwnPropertyDescriptor(ENEMY_TEMPLATE_REGISTRY, e.templateId)?.value;
    const sprite = ENEMY_SPRITE_DISPATCH[e.templateId];
    if (!t || typeof t.name !== 'string' || !sprite || !FORMATION_SPRITE_BOUNDS.has(sprite.draw)) fail();
    return t;
  });
  if (view.phase === 'targeting') {
    if (!view.enemies.some(e => e.instanceId === view.selectedTargetInstanceId && e.hp > 0)) fail();
  } else if (view.selectedTargetInstanceId !== null) fail();
  const playing = ['playback','playback_complete','victory','defeat','escape'].includes(view.phase);
  if (playing) {
    const frame = view.playbackFrame;
    if (!frame || !Object.isFrozen(frame) || frame.player.hp !== view.player.hp ||
        frame.player.maxHp !== view.player.maxHp || frame.enemies.length !== view.enemies.length ||
        frame.enemies.some((e,i) => ['instanceId','slot','hp','maxHp'].some(k => e[k] !== view.enemies[i][k]) ||
          e.id !== view.enemies[i].templateId)) fail();
  } else if (view.playbackFrame !== null) fail();
  const count = view.enemies.length, width = count === 2 ? 232 : 144, step = count === 2 ? 248 : 168;
  return Object.freeze(view.enemies.map((e, i) => {
    const bounds = FORMATION_SPRITE_BOUNDS.get(ENEMY_SPRITE_DISPATCH[e.templateId].draw);
    const x = 16 + e.slot * step, spriteWidth = width - 16;
    const scale = Math.min(1, spriteWidth / (bounds[2] - bounds[0]), 136 / (bounds[3] - bounds[1]));
    const duplicate = templates.filter(t => t.name === templates[i].name).length > 1;
    return Object.freeze({instanceId:e.instanceId, slot:e.slot, x, width,
      label:templates[i].name + (duplicate ? ' ' + String.fromCharCode(65 + e.slot) : ''),
      spriteX:x + 8, spriteY:76, spriteWidth, spriteHeight:136, scale,
      // All sprites share a visual bottom baseline, including their shadows.
      anchorX:x + width / 2 - scale * (bounds[0] + bounds[2]) / 2,
      anchorY:212 - scale * bounds[3],
    });
  }));
}

function formatFormationBattleEvent(event, playerName, labels) {
  if (!event) return 'Ready.';
  const name = id => id === 'player' ? playerName : labels.find(e => e.instanceId === id)?.label;
  if (event.type === 'outcome') {
    return event.outcome === 'victory' ? 'VICTORY' : event.outcome === 'defeat' ? 'DEFEATED' :
      event.outcome === 'escape' ? 'Escaped!' : 'Round complete.';
  }
  if (event.type === 'speed') return `${playerName}'s SPD is now ${event.after}.`;
  if (event.type === 'signal_broken') return event.reason==='caller_dead'
    ? `${name(event.callerId)} falls. Its broken cry collapses into the water.`
    : `${name(event.receiverId)} falls. The answering cry dies away.`;
  if (event.type === 'burn') return `Burn deals ${event.appliedDamage} damage to ${playerName}.`;
  if (event.type === 'round_end') return event.effectsBefore.evadeTurns>0 && event.effectsAfter.evadeTurns===0
    ? 'Bullet Time wears off.' : '';
  if (event.type === 'bomb_tick') return event.attemptedDamage>0
    ? `The Bomb hits ${name(event.targetId)} for ${event.appliedDamage} damage.`
    : event.after.bombFuse>0 ? `Bomb: ${event.after.bombFuse} turns remaining.` : 'The Bomb is spent.';
  const actor = name(event.actorId), target = name(event.targetId);
  if (!actor || !target) throw new Error('Invalid formation presentation event identity');
  if (event.type === 'signal') return `${actor} gives a broken cry. ${name(event.receiverId)} draws itself upright.`;
  if (event.type === 'heavy_attack') return event.evaded ? `${target} evades ${actor}'s heavy strike!` :
    `${event.critical ? 'Critical! ' : ''}${actor}'s heavy strike hits ${target} for ${event.appliedDamage} damage.`;
  if (event.type === 'attack' || event.type === 'guarded_attack') {
    if (event.evaded) return `${target} evades ${actor}'s attack.`;
    return `${event.critical ? 'Critical! ' : ''}${actor} attacks ${target} for ${event.appliedDamage} damage.`+
      (event.type==='guarded_attack' ? ` ${name(event.keeperId)} turns part of the blow aside.` : '');
  }
  if (event.type === 'skip') return `${actor} cannot act.`;
  if (event.type === 'cancel') return `${actor}'s action is cancelled.`;
  if (event.type === 'observe') return `${target}: ${event.lines.join(' ')}`;
  if (event.type === 'run') return !event.allowed ? 'Cannot escape this battle!' :
    event.success ? `${actor} escapes!` : `${actor} tries to run, but cannot get away!`;
  if (event.type === 'item') {
    const prefix = `${actor} uses ${event.itemId}.`;
    if (event.effect === 'escape') return itemAllowsEncounterEscape(event.itemId,event.before.enemies)
      ? 'Serpentsmoke hides your scent. You escape the Fen Zolom!'
      : 'Serpentsmoke disperses. It only confuses the Fen Zolom.';
    if (event.effect === 'heal') return `${prefix} Restored ${event.after.player.hp-event.before.player.hp} HP.`;
    if (event.effect === 'cure') {
      const removed=event.before.player.statuses.filter(s=>!event.after.player.statuses.includes(s));
      return `${prefix} ${removed.length ? 'Cured: '+removed.join(', ')+'.' : 'No effect.'}`;
    }
    if (event.effect === 'equip') return `${actor} equips ${event.itemId}.`;
    if (event.effect === 'growth') return `${prefix} ${battleTonicLabel(event.growth.stat)} +${event.growth.amount} for this battle.`;
    if (event.effect === 'evade') return `${prefix} Evasion boosted for ${event.after.effects.evadeTurns} turns.`;
    if (event.effect === 'bomb') return `${prefix} Bomb armed against ${target}.`;
    if (event.effect === 'damage_all') return `${prefix} `+event.before.enemies.filter(e=>e.hp>0).map(e=>{
      const after=event.after.enemies.find(m=>m.instanceId===e.instanceId);
      return `${name(e.instanceId)} takes ${e.hp-after.hp} damage.`;
    }).join(' ');
    if (event.effect === 'damage' || event.effect === 'reagent') {
      const before=event.before.enemies.find(e=>e.instanceId===event.targetId);
      const after=event.after.enemies.find(e=>e.instanceId===event.targetId);
      return `${prefix} ${target} takes ${before.hp-after.hp} damage.`;
    }
    return `${prefix} No effect.`; // authored Bait / non-regenerating Trollbane result
  }
  throw new Error('Invalid formation presentation event');
}

function drawFormationCombat(view) {
  assertSinglePlayerExecution();
  // Validate/format before the first canvas call. No live combatant, controller,
  // queue or outcome authority is read here. Historic views may be replayed.
  const layout = getFormationBattleLayout(view);
  const signalActive=!!view.coordination?.strikeRound &&
    [view.coordination.callerId,view.coordination.receiverId].every(id=>view.enemies.some(e=>e.instanceId===id && e.hp>0));
  const message = view.phase === 'awaiting_action' ? 'Choose an action.' :
    view.phase === 'item' ? 'Choose an item.' :
    view.phase === 'targeting' ? `${view.selectedItemId || (view.selectedCommand === 'observe' ? 'Observe' : 'Attack')}: select a target.` :
    view.phase === 'victory' ? 'VICTORY' : view.phase === 'defeat' ? 'DEFEATED' :
    view.phase === 'escape' ? 'Escaped!' :
    formatFormationBattleEvent(view.playbackFrame.currentEvent, view.player.name, layout);
  ctx.save();
  drawBattleBackground();
  layout.forEach((position, i) => {
    const e = view.enemies[i], sprite = ENEMY_SPRITE_DISPATCH[e.templateId];
    ctx.save();
    ctx.beginPath();ctx.rect(position.spriteX, position.spriteY, position.spriteWidth, position.spriteHeight);ctx.clip();
    ctx.translate(position.anchorX, position.anchorY);ctx.scale(position.scale, position.scale);
    ctx.globalAlpha = e.hp === 0 ? 0.25 : 1;
    // Dispatch dy is a singleton placement offset, not sprite geometry. Baseline
    // anchoring replaces that offset without changing the sprite drawing itself.
    const c=view.coordination, event=view.playbackFrame?.currentEvent;
    const pose=e.hp===0 ? 'idle' : e.instanceId===c?.receiverId
      ? event?.type==='heavy_attack' ? 'strike' : signalActive ? 'charged' : 'idle'
      : e.instanceId===c?.callerId && signalActive ? 'signal'
      : e.instanceId===c?.keeperId && view.enemies.some(m=>m.instanceId===c.receiverId && m.hp>0) ? 'guard' : 'idle';
    sprite.draw(0, 0, pose);
    ctx.restore();
    ctx.fillStyle = '#08121e';ctx.fillRect(position.x, 12, position.width, 50);
    ctx.fillStyle = '#c0dcd0';ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillText(position.label, position.x + 4, 27, position.width - 8);
    ctx.fillStyle = '#0a1e18';ctx.fillRect(position.x + 4, 36, position.width - 8, 7);
    ctx.fillStyle = '#3a8a5a';ctx.fillRect(position.x + 4, 36, Math.round((position.width - 8) * e.hp / e.maxHp), 7);
    ctx.fillStyle = '#7ab898';ctx.font = '11px "Courier New", monospace';
    ctx.fillText(`${e.hp} / ${e.maxHp}`, position.x + 4, 57, position.width - 8);
    if (view.phase === 'targeting' && view.selectedTargetInstanceId === e.instanceId && e.hp > 0) {
      // A dark surround and pale solid cursor remain clear on either sky/sprite.
      const cx = position.x + position.width / 2;
      ctx.fillStyle = '#08121e';ctx.fillRect(cx - 9, 63, 18, 12);
      ctx.fillStyle = '#f0e8b8';ctx.beginPath();
      ctx.moveTo(cx - 6, 65);ctx.lineTo(cx + 6, 65);ctx.lineTo(cx, 73);ctx.closePath();ctx.fill();
    }
  });
  drawBattlePlayer(108, 254);
  ctx.fillStyle = '#08121e';ctx.fillRect(8, 297, 496, 175);
  ctx.strokeStyle = '#5a8a9a';ctx.lineWidth = 2;ctx.strokeRect(9, 298, 494, 173);
  ctx.strokeStyle = '#2a4e5e';ctx.lineWidth = 1;ctx.strokeRect(13, 302, 486, 165);
  ctx.fillStyle = '#8ac8d8';
  [[9,298],[501,298],[9,469],[501,469]].forEach(([x,y]) => ctx.fillRect(x,y,2,2));
  ctx.fillStyle = '#ccd8cc';ctx.font = '14px "Courier New", monospace';
  const lines = wrapMonospaceText(ctx, message, 468);
  // Authored observation text may continue below the HP strip while playback
  // has no menu. Never truncate the historical observation to two lines.
  const shown = lines.slice(0,2);
  shown.forEach((line,i) => ctx.fillText(line,22,325+i*16,468));
  if (view.playbackFrame) lines.slice(2).forEach((line,i)=>ctx.fillText(line,22,402+i*16,468));
  ctx.fillStyle = '#1e3040';ctx.fillRect(22,348,468,1);
  ctx.fillStyle = '#d0e0d0';ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillText(view.player.name,22,370,50);
  ctx.fillStyle = '#5a8898';ctx.font = 'bold 11px "Courier New", monospace';ctx.fillText('HP',76,370);
  const filled = Math.round(12 * view.player.hp / view.player.maxHp);
  for (let i=0;i<12;i++) {
    ctx.fillStyle = i < filled ? (filled <= 3 ? '#a06820' : '#4a9a62') : '#112820';
    ctx.fillRect(102+i*12,359,10,8);
  }
  ctx.fillStyle = '#8aaa98';ctx.font = '11px "Courier New", monospace';
  ctx.fillText(`${view.player.hp} / ${view.player.maxHp}`,251,369,68);
  const statusLabels={poison:'PSN',muddied:'MUD',slither:'SLI',cursed:'CUR',burn:'BURN',dazzled:'DAZ'};
  const badges = [...view.playerStatuses.map(s=>statusLabels[s]),
    ...(view.evadeTurns>0 ? [`EVADE ${view.evadeTurns}`] : [])];
  ctx.fillStyle = '#c8a868';ctx.font = '9px "Courier New", monospace';
  ctx.fillText(badges.join(' '),323,369,167);
  ctx.fillStyle = '#1e3040';ctx.fillRect(22,382,468,1);
  if (view.phase === 'awaiting_action' || view.phase === 'targeting') {
    ['Attack','Item','Observe','Run'].forEach((label,i)=>{
      const x=22+i*117, selected=i===view.commandCursor;
      ctx.strokeStyle=selected?'#9ac8d8':'#2a4e5e';ctx.strokeRect(x,397,111,40);
      ctx.fillStyle=selected?'#d0e0d0':'#6b8890';ctx.font='bold 14px "Courier New", monospace';
      ctx.fillText((selected?'▶ ':'')+label,x+7,422,99);
    });
  } else if (view.phase === 'item') {
    const rows=[...view.items.map(row=>`${row.name}${row.detail ? ' '+row.detail : ''}${row.count>1 ? ' ×'+row.count : ''}`),'← Back'];
    rows.slice(view.itemWindowStart,view.itemWindowStart+view.itemVisibleRows).forEach((label,i)=>{
      const selected=view.itemWindowStart+i===view.itemCursor;
      ctx.fillStyle=selected?'#d0e0d0':'#6b8890';ctx.font='bold 12px "Courier New", monospace';
      ctx.fillText((selected?'▶ ':'  ')+label,22,404+i*22,438);
    });
    ctx.fillStyle='#8ac8d8';ctx.font='12px "Courier New", monospace';
    if(view.itemWindowStart>0)ctx.fillText('↑',475,404);
    if(view.itemWindowStart+view.itemVisibleRows<rows.length)ctx.fillText('↓',475,448);
  }
  ctx.restore();
}

// ─── Combat Screen ────────────────────────────────────────────────────────────
function drawBattleBackground() {
  const W = 512;
  if(SHINGLE_CAVE_MAPS.some(m=>m.id===mapIdForRef(activeMap))){
    ctx.fillStyle='#10191d';ctx.fillRect(0,0,W,296);
    for(let i=0;i<12;i++){
      const x=i*48-16,depth=36+(i*37)%80;
      ctx.fillStyle=i%2?'#202c30':'#283438';ctx.fillRect(x,0,44,depth);
      ctx.fillRect(x+8,depth,28,20);ctx.fillRect(x+17,depth+20,10,22);
    }
    ctx.fillStyle='#1c2a2d';ctx.fillRect(0,188,W,108);
    for(let y=194;y<296;y+=14){ctx.fillStyle=y%28?'#29373a':'#233135';ctx.fillRect(0,y,W,2);}
    ctx.fillStyle='#53605c';for(const [x,y]of [[38,266],[93,282],[243,269],[382,280],[466,264]])ctx.fillRect(x,y,9,2);
    return;
  }
  // ── Battle field (y = 0..295) ──────────────────────────────────────────────

  // Sky — gradient bands deepening toward zenith
  ctx.fillStyle = '#070e18';  ctx.fillRect(0,   0, W,  50);
  ctx.fillStyle = '#09121e';  ctx.fillRect(0,  50, W,  50);
  ctx.fillStyle = '#0d1826';  ctx.fillRect(0, 100, W,  50);
  ctx.fillStyle = '#111e2e';  ctx.fillRect(0, 150, W,  38);

  // Stars — fixed positions, some twinkle asynchronously
  const STARS = [
    {x:  28, y: 15}, {x:  68, y:  7}, {x: 115, y: 30}, {x: 158, y: 11},
    {x: 204, y: 24}, {x: 248, y:  5}, {x: 288, y: 38}, {x: 332, y: 14},
    {x: 374, y:  9}, {x: 418, y: 28}, {x: 456, y: 18}, {x: 490, y: 42},
    {x:  52, y: 50}, {x: 138, y: 55}, {x: 196, y: 46}, {x: 274, y: 62},
    {x: 348, y: 44}, {x: 438, y: 58}, {x:  88, y: 66}, {x: 308, y: 76},
    {x: 174, y: 80}, {x: 388, y: 82}, {x:  14, y: 72}, {x: 500, y: 22},
    {x: 228, y: 98}, {x: 462, y: 92}, {x:  76, y: 94}, {x: 326, y:100},
  ];
  STARS.forEach(s => {
    // Each star twinkles on a different cycle offset
    const phase = ((tick >> 4) + (s.x * 7 + s.y * 3)) & 7;
    const bright = phase < 6;
    ctx.fillStyle = bright ? '#9ac8d8' : '#d4eef8';
    const sz = phase === 0 ? 2 : 1;
    ctx.fillRect(s.x, s.y, sz, sz);
  });

  // Crescent moon — upper right
  const mx = 434, my = 12;
  // Soft glow halo
  ctx.fillStyle = 'rgba(180,220,240,0.08)';
  ctx.beginPath();
  ctx.ellipse(mx + 8, my + 9, 20, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  // Moon disc
  ctx.fillStyle = '#ccdce8';
  ctx.fillRect(mx + 1, my,     14, 2);
  ctx.fillRect(mx,     my + 2, 16, 12);
  ctx.fillRect(mx + 1, my + 14, 14, 2);
  // Bite — sky colour overlay creates crescent
  ctx.fillStyle = '#09121e';
  ctx.fillRect(mx + 5, my - 2, 14, 20);
  // Inner crescent rim (soft shadow)
  ctx.fillStyle = '#a8c0d0';
  ctx.fillRect(mx + 1, my + 4,  2, 8);
  ctx.fillRect(mx + 2, my + 2,  2, 2);
  ctx.fillRect(mx + 2, my + 12, 2, 2);

  // Horizon glow — warmer tint
  ctx.fillStyle = '#1e3448';  ctx.fillRect(0, 184, W, 3);
  ctx.fillStyle = '#182c40';  ctx.fillRect(0, 187, W, 3);
  ctx.fillStyle = '#142438';  ctx.fillRect(0, 190, W, 2);

  // Ground — perspective stripes (narrow at horizon, wider in foreground)
  const stripes = [3,3,3,4,4,5,5,6,6,7,8,9,10,11,13,15];
  let gy = 192;
  for (let i = 0; i < stripes.length && gy < 296; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#18283a' : '#1c3044';
    ctx.fillRect(0, gy, W, stripes[i]);
    gy += stripes[i];
  }
  if (gy < 296) { ctx.fillStyle = '#1c3044'; ctx.fillRect(0, gy, W, 296 - gy); }

  // Ground scatter — faint pebble flecks near foreground
  ctx.fillStyle = '#243850';
  [[62,272],[140,284],[255,268],[338,278],[430,264],[190,290],[480,282]].forEach(([sx,sy]) => {
    ctx.fillRect(sx, sy, 3, 1);
  });
}

function drawCombat(formationView) {
  assertSinglePlayerExecution();
  // Explicit presentation-only entry. Normal render() still calls with no
  // arguments; this does not activate combat or acquire a session implicitly.
  if (arguments.length) return drawFormationCombat(formationView);
  const W = 512, H = 480;

  // White-flash transition for the first 8 frames
  if (combat.flashTimer > 0) {
    ctx.fillStyle = '#dceef8';
    ctx.fillRect(0, 0, W, H);
    return;
  }

  drawBattleBackground();

  // Enemy sprite — right side, elevated (floating)
  drawBattleEnemy(SINGLETON_ENEMY_BATTLE_LAYOUT.anchorX, SINGLETON_ENEMY_BATTLE_LAYOUT.anchorY);

  // Player battle sprite — left side, on the ground
  drawBattlePlayer(108, 254);

  // Polwick's fire cast — drawn over the sprites while the animation runs
  drawFireCast();

  // Enemy name + HP (top-left of battle field)
  drawSingletonEnemyBattleStatus(combat.enemy);

  // ── Combat UI panel (y = 297..477) ────────────────────────────────────────
  const PX = 8, PY = 297, PW = 496, PH = 175;
  const PAD = 14;

  ctx.fillStyle = '#08121e';
  ctx.fillRect(PX, PY, PW, PH);

  // Outer border
  ctx.strokeStyle = '#5a8a9a';
  ctx.lineWidth = 2;
  ctx.strokeRect(PX + 1, PY + 1, PW - 2, PH - 2);
  // Inner border
  ctx.strokeStyle = '#2a4e5e';
  ctx.lineWidth = 1;
  ctx.strokeRect(PX + 5, PY + 5, PW - 10, PH - 10);
  // Corner accents
  ctx.fillStyle = '#8ac8d8';
  ctx.fillRect(PX + 1,      PY + 1,      2, 2);
  ctx.fillRect(PX + PW - 3, PY + 1,      2, 2);
  ctx.fillRect(PX + 1,      PY + PH - 3, 2, 2);
  ctx.fillRect(PX + PW - 3, PY + PH - 3, 2, 2);

  // Message — word-wrapped to fit the panel. A single fillText() call here
  // used to let long lines (e.g. status-effect text like "Slithered! (SPD
  // randomized each turn)") run straight past the right edge of the box.
  // Capped at 2 lines (truncated with an ellipsis beyond that, though no
  // message in this game is currently long enough to hit it) so the layout
  // below can never grow without bound.
  const MSG_LINE_HEIGHT = 16;
  const MSG_MAX_LINES   = 2;
  const msgMaxWidth = PW - PAD * 2;
  ctx.fillStyle = '#ccd8cc';
  ctx.font = '14px "Courier New", monospace';
  let msgLines = wrapMonospaceText(ctx, combat.message, msgMaxWidth);
  if (msgLines.length > MSG_MAX_LINES) {
    const kept = msgLines.slice(0, MSG_MAX_LINES - 1);
    let rest = msgLines.slice(MSG_MAX_LINES - 1).join(' ');
    while (rest.length > 0 && ctx.measureText(rest + '\u2026').width > msgMaxWidth) {
      rest = rest.slice(0, -1);
    }
    kept.push(rest + '\u2026');
    msgLines = kept;
  }
  msgLines.forEach((line, i) => {
    ctx.fillText(line, PX + PAD, PY + 28 + i * MSG_LINE_HEIGHT);
  });
  // Everything below the message shifts down by however many extra lines it
  // took, so a wrapped 2-line message can't overlap the HP bar/status/menu.
  const shift = (msgLines.length - 1) * MSG_LINE_HEIGHT;

  // Rule
  ctx.fillStyle = '#1e3040';
  ctx.fillRect(PX + PAD, PY + 34 + shift, PW - PAD * 2, 1);

  // Player name + HP bar
  ctx.fillStyle = '#d0e0d0';
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillText(stats.name, PX + PAD, PY + 56 + shift);

  ctx.fillStyle = '#5a8898';
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.fillText('HP', PX + PAD + 54, PY + 56 + shift);

  const pSegs = 12, pSegW = 10, pSegGap = 2;
  const pBarX = PX + PAD + 80, pBarY = PY + 45 + shift;
  const pFilled    = Math.round(pSegs * stats.hp / stats.maxHp);
  const pPoisoned  = hasStatusEffect('poison');
  const pMuddied   = hasStatusEffect('muddied');
  const pSlithered = hasStatusEffect('slither');
  const pBurning   = hasStatusEffect('burn');
  const pDazzled   = hasStatusEffect('dazzled');
  const pFillColor = pFilled <= 3 ? '#a06820'
                   : pBurning      ? '#c85028'
                   : pPoisoned     ? '#7a9820'
                   : pMuddied      ? '#9a8430'
                   : pSlithered    ? '#4a9aaa'
                   : pDazzled      ? '#c8b850'
                   :                 '#4a9a62';
  for (let i = 0; i < pSegs; i++) {
    ctx.fillStyle = i < pFilled ? pFillColor : '#112820';
    ctx.fillRect(pBarX + i * (pSegW + pSegGap), pBarY, pSegW, 8);
  }
  ctx.fillStyle = '#8aaa98';
  ctx.font = '11px "Courier New", monospace';
  ctx.fillText(`${stats.hp} / ${stats.maxHp}`, pBarX + pSegs * (pSegW + pSegGap) + 5, PY + 55 + shift);
  let pStatusY = PY + 68 + shift;
  if (pPoisoned) {
    ctx.fillStyle = '#a0c830';
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.fillText('PSN', PX + PAD + 54, pStatusY);
    pStatusY += 11;
  }
  if (pMuddied) {
    ctx.fillStyle = '#c8a840';
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.fillText('MUD', PX + PAD + 54, pStatusY);
    pStatusY += 11;
  }
  if (pSlithered) {
    ctx.fillStyle = '#40c8c8';
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.fillText('SLI', PX + PAD + 54, pStatusY);
    pStatusY += 11;
  }
  if (pBurning) {
    // Flicker the burn tag warm so it reads as active fire.
    ctx.fillStyle = ((tick >> 3) & 1) ? '#f08028' : '#f0b040';
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.fillText('BRN', PX + PAD + 54, pStatusY);
    pStatusY += 11;
  }
  if (pDazzled) {
    ctx.fillStyle = '#e8d860';
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.fillText('DAZ', PX + PAD + 54, pStatusY);
  }

  // Rule
  ctx.fillStyle = '#1e3040';
  ctx.fillRect(PX + PAD, PY + 68 + shift, PW - PAD * 2, 1);

  if (combat.phase === 'choose') {
    // ── Action menu ──────────────────────────────────────────────────────────
    const actionLabels = { attack: 'Attack', item: 'Item', observe: 'Observe', run: 'Run' };
    const options  = combatOptions();
    const actions  = options.map(id => actionLabels[id]);
    const optionW  = Math.floor((PW - PAD * 2) / options.length);
    const boxTop   = PY + 82 + shift;
    const boxH     = 40;

    actions.forEach((label, i) => {
      const ox       = PX + PAD + i * optionW;
      const selected = combat.cursor === i;
      ctx.fillStyle   = selected ? '#0e2434' : '#080f1a';
      ctx.fillRect(ox, boxTop, optionW - 6, boxH);
      ctx.strokeStyle = selected ? '#5a9aaa' : '#1e3040';
      ctx.lineWidth   = 1;
      ctx.strokeRect(ox, boxTop, optionW - 6, boxH);
      if (selected) {
        ctx.fillStyle = '#8ac8d8';
        ctx.font = 'bold 13px "Courier New", monospace';
        ctx.fillText('\u25b6', ox + 6, boxTop + 26);
      }
      ctx.fillStyle = selected ? '#e0f0e8' : '#4a7888';
      ctx.font = selected ? 'bold 14px "Courier New", monospace' : '13px "Courier New", monospace';
      ctx.fillText(label, ox + (selected ? 22 : 14), boxTop + 26);
    });

    ctx.fillStyle = '#2a4858';
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('\u2190 \u2192 select  \u00b7  enter confirm', PX + PW - PAD, PY + PH - 10);
    ctx.textAlign = 'left';

  } else if (combat.phase === 'item') {
    // ── Item subscreen ───────────────────────────────────────────────────────
    ctx.fillStyle = '#0a1a28';
    ctx.fillRect(PX + PAD, PY + 74 + shift, PW - PAD * 2, PH - 88 - shift);

    ctx.fillStyle = '#5a8898';
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.fillText('ITEMS', PX + PAD + 8, PY + 90 + shift);

    ctx.fillStyle = '#1e3040';
    ctx.fillRect(PX + PAD + 8, PY + 94 + shift, PW - PAD * 2 - 16, 1);

    // Grouped view: multiples of the same item share one row (groupItems()),
    // matching the pause menu — a count suffix stands in for repeated rows.
    const battleItems = battleItemGroups();
    const ROW_H       = 22;
    const listTop     = PY + 110 + shift;
    const listBottom  = PY + PH - 14;           // bottom edge of the item box
    const maxVisible  = Math.max(1, Math.floor((listBottom - 5 - listTop) / ROW_H) + 1);
    const total       = battleItems.length + 1; // items + [ Back ]

    // Cursor-following window. Back is the last entry (index battleItems.length);
    // centering the cursor keeps the selected row \u2014 items or [ Back ] \u2014 visible
    // without needing persistent scroll state.
    let winStart = 0;
    if (total > maxVisible) {
      winStart = combat.itemCursor - Math.floor(maxVisible / 2);
      winStart = Math.max(0, Math.min(winStart, total - maxVisible));
    }
    const winEnd = Math.min(total, winStart + maxVisible);

    if (battleItems.length === 0) {
      ctx.fillStyle = '#2a4848';
      ctx.font = '12px "Courier New", monospace';
      ctx.fillText('no items', PX + PAD + 24, listTop);
    } else {
      for (let i = winStart; i < winEnd && i < battleItems.length; i++) {
        const { item, count } = battleItems[i];
        const label    = count > 1 ? `${item.name} ${count}` : item.name;
        const iy       = listTop + (i - winStart) * ROW_H;
        const selected = i === combat.itemCursor;
        if (selected) {
          ctx.fillStyle = '#0e2434';
          ctx.fillRect(PX + PAD + 6, iy - 13, PW - PAD * 2 - 12, 18);
          ctx.fillStyle = '#8ac8d8';
          ctx.font = 'bold 12px "Courier New", monospace';
          ctx.fillText('\u25b6', PX + PAD + 10, iy);
        }
        ctx.fillStyle = selected ? '#e0f0e8' : '#8aaaa0';
        ctx.font = selected ? 'bold 12px "Courier New", monospace' : '12px "Courier New", monospace';
        ctx.fillText(label, PX + PAD + 24, iy);
        ctx.fillStyle = '#4a8858';
        ctx.font = '11px "Courier New", monospace';
        ctx.fillText(`${itemStatParen(item)}`, PX + PAD + 24 + label.length * 7 + 4, iy);
      }
    }

    // [ Back ] entry \u2014 last in the list; drawn only when inside the window.
    const backIndex = battleItems.length;
    if (backIndex >= winStart && backIndex < winEnd) {
      const backIY  = listTop + (backIndex - winStart) * ROW_H;
      const backSel = combat.itemCursor === backIndex;
      if (backSel) {
        ctx.fillStyle = '#0e2434';
        ctx.fillRect(PX + PAD + 6, backIY - 13, PW - PAD * 2 - 12, 18);
        ctx.fillStyle = '#8ac8d8';
        ctx.font = 'bold 12px "Courier New", monospace';
        ctx.fillText('\u25b6', PX + PAD + 10, backIY);
      }
      ctx.fillStyle = backSel ? '#e0f0e8' : '#4a7888';
      ctx.font      = backSel ? 'bold 12px "Courier New", monospace' : '12px "Courier New", monospace';
      ctx.fillText('[ Back ]', PX + PAD + 24, backIY);
    }

    // Overflow indicators when the list scrolls beyond the visible window.
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.fillStyle = '#5a8898';
    ctx.textAlign = 'center';
    if (winStart > 0)     ctx.fillText('\u25b2', PX + PW / 2, listTop - 4);
    if (winEnd < total)   ctx.fillText('\u25bc', PX + PW / 2, listBottom - 2);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#2a4858';
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('\u2191\u2193 select  \u00b7  enter confirm', PX + PW - PAD, PY + PH - 10);
    ctx.textAlign = 'left';

  } else if (combat.phase === 'message') {
    // ── Message: show advance prompt ─────────────────────────────────────────
    if ((tick >> 4) & 1) {
      ctx.fillStyle = '#8ac8d8';
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('\u25b6 press ENTER', PX + PW - PAD, PY + PH - 10);
      ctx.textAlign = 'left';
    }

  } else if (combat.phase === 'victory') {
    // ── Victory overlay ──────────────────────────────────────────────────────
    ctx.fillStyle = 'rgba(0,30,10,0.82)';
    ctx.fillRect(PX + PAD, PY + 76 + shift, PW - PAD * 2, PH - 90 - shift);
    ctx.fillStyle = '#78e888';
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VICTORY', PX + PW / 2, PY + 112 + shift);
    ctx.fillStyle = '#b0d8b8';
    ctx.font = '13px "Courier New", monospace';
    const _nxt = xpForNextLevel();
    const _xpStr = _nxt !== null ? `XP: ${stats.xp} / ${_nxt}` : `XP: ${stats.xp}  (max level)`;
    ctx.fillText(`Lv. ${stats.level}   ${_xpStr}`, PX + PW / 2, PY + 136 + shift);
    if ((tick >> 4) & 1) {
      ctx.fillStyle = '#5aaa6a';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.fillText('[ press ENTER to continue ]', PX + PW / 2, PY + PH - 14);
    }
    ctx.textAlign = 'left';

  } else if (combat.phase === 'defeat') {
    // ── Defeat overlay ───────────────────────────────────────────────────────
    ctx.fillStyle = 'rgba(30,0,0,0.82)';
    ctx.fillRect(PX + PAD, PY + 76 + shift, PW - PAD * 2, PH - 90 - shift);
    ctx.fillStyle = '#e06060';
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DEFEATED', PX + PW / 2, PY + 112 + shift);
    ctx.fillStyle = '#c09898';
    ctx.font = '13px "Courier New", monospace';
    ctx.fillText('Gold lost. A day has passed.', PX + PW / 2, PY + 136 + shift);
    if ((tick >> 4) & 1) {
      ctx.fillStyle = '#aa5050';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.fillText('[ press ENTER to continue ]', PX + PW / 2, PY + PH - 14);
    }
    ctx.textAlign = 'left';
  }
}
