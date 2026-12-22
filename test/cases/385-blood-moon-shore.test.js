'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { fresh, J } = require('./301-mornay-manifest.test');

function setup() {
  const g = fresh();
  g.run(`
    const clips = [];
    const sheets = [], actorDraws = [[],[]];
    let deferArt = false;
    window.Image = class {
      set src(path) {
        this.path = path;
        this.naturalWidth = 2432;
        this.naturalHeight = 320;
        sheets.push(this);
        if (!deferArt) this.onload();
      }
    };
    ctx.drawImage = (img, x, y) => {
      if (sheets.includes(img)) actorDraws[y/160].push(x/128);
    };
    let overlay, focused = 0;
    canvas.focus = () => focused++;
    document.body = { append(el) { overlay = el; } };
    document.createElement = tag => {
      if (tag === 'figure') return {
        append(stage, caption) { this.stage = stage; this.caption = caption; },
        remove() { overlay = null; }
      };
      if (tag === 'figcaption') return {};
      if (tag === 'div') return {append() {}, prepend(el) { this.video = el; }};
      if (tag === 'canvas') return {getContext() { return ctx; }};
      if (tag !== 'video') throw Error(tag);
      const clip = {
        currentTime: 0, readyState: 4, videoWidth: 960, videoHeight: 640, plays: 0,
        play() { this.plays++; return { catch: fail => { this.reject = fail; } }; },
        pause() { this.paused = true; },
        removeAttribute(name) { delete this[name]; },
        load() { this.released = !this.src; },
        remove() { this.removed = true; }
      };
      clips.push(clip);
      return clip;
    };
    combat.cooldown = 123;
  `);
  return g;
}

function select(g) {
  g.press('`');
  for (let i = 0; i < 15; i++) g.press('ArrowDown');
  assert.equal(g.run('debugMenu.cursor'), 15);
  assert.equal(g.run('clips.length'), 0);
  assert.equal(g.run('sheets.length'), 0);
}

function world(g) {
  return g.run(`JSON.stringify({stats, player, day, tick, dialogue, party:persistentParty.getView(),
    flags:QUEST_FLAG_BINDINGS.map(binding=>binding.get()), cooldown:combat.cooldown,
    position:regionalWorldPosition, map:regionalActiveMapId(), debugMode})`);
}

function returned(g) {
  assert.deepEqual(J(g,'activityOwnership.active()'), ['debug']);
  assert.equal(g.run('debugMenu.cursor === 15 && !overlay && canSaveHere()'), true);
  assert.equal(g.run('clips.every(c => c.removed && c.paused && c.released)'), true);
  assert.ok(g.run('focused') > 0);
}

module.exports = {
  name: 'Blood Moon Shore — interactive dialogue and looping surf, exclusivity, disposal and recovery',
  run() {
    const g = setup();
    assert.equal(g.run('debugShorePreview.open()'), false);
    g.renderFrame();
    select(g);
    g.run('dialogue.open = true');
    assert.equal(g.run('debugShorePreview.open()'), false);
    g.run('dialogue.open = false');
    const before = world(g);
    g.hold('Enter');
    g.keydown('Enter', {repeat:true});
    g.release('Enter');
    const src = 'assets/previews/Blood-Moon-Beach.mp4';
    assert.equal(g.run('clips[0].src'), src);
    assert.equal(createHash('sha256').update(readFileSync(path.resolve(__dirname,'../..',src))).digest('hex'),
      '2a150eadaf999cc96b2b84ca6f51efcd060bf86bab5dabd33d55118d00e5bac7');
    assert.deepEqual(J(g,'activityOwnership.active()'), ['shore_preview','debug']);
    assert.equal(g.run('canSaveHere() || saveGame() || loadGame() || debugPromisePreview.open()'), false);
    assert.equal(g.run('activityOwnership.combatPreparationConflicts(false).includes("shore_preview")'), true);
    assert.equal(g.run('activityOwnership.legacyExecutionConflicts().includes("shore_preview")'), true);
    assert.equal(g.run('clips[0].loop && clips[0].volume > 0'), true);
    const view = () => J(g,'debugShorePreview.getView()');
    g.press(' ');
    assert.equal(view().phase,'loading');
    g.run('clips[0].onplaying()');
    g.frames(185); g.renderFrame();
    assert.equal(view().phase,'entrance');
    g.run('clips[0].currentTime=1; update(0,5.5)');
    assert.deepEqual(view(), {phase:'dialogue', page:0});
    g.hold('ArrowDown');
    for (const key of ['m','i','ArrowUp']) g.press(key);
    g.frames(80); g.renderFrame();
    assert.equal(g.run('clips.length === 1 && clips[0].plays === 1'), true);
    assert.equal(world(g), before);
    for (let page = 0; page < 13; page++) {
      g.renderFrame();
      assert.deepEqual(view(), {phase:'dialogue',page});
      // Repeated playing events and currentTime wrapping must not reset the page.
      g.run('clips[0].currentTime=7.9; update(0,7); clips[0].currentTime=.1; clips[0].onplaying(); update(0,.2)');
      assert.equal(view().page, page);
      g.hold(' ');
      g.keydown(' ', {repeat:true});
      g.hold(' ');
      g.release(' ');
      if (page !== 12) assert.equal(view().page, page+1);
    }
    assert.equal(view().phase, 'ending');
    g.renderFrame();
    g.run('update(0,1.6)');
    returned(g);
    assert.equal(g.run('keys.ArrowDown'), false);
    g.release('ArrowDown');
    assert.equal(world(g), before);

    g.press(' ');
    g.run('const staleEnd = clips[1].onended, staleError = clips[1].onerror');
    g.press('Escape'); // loading
    returned(g);
    g.press('Enter');
    g.run('staleEnd(); staleError(); clips[1].reject()');
    assert.equal(g.run('overlay.stage.video === clips[2] && !clips[2].removed'), true);
    g.run('clips[2].reject()'); // blocked play
    assert.match(g.run('overlay.caption.textContent'), /retry/);
    g.press('Enter');
    g.run('clips[3].onerror()'); // missing media
    assert.match(g.run('overlay.caption.textContent'), /unavailable/);
    g.press(' ');
    g.run('clips[4].onplaying(); update(0, 10); clips[4].currentTime = 3; update(0, 3); update(0, 11)');
    assert.equal(g.run('!!clips[4].removed'), false);
    g.run('update(0, 1)');
    assert.match(g.run('overlay.caption.textContent'), /stalled/);
    g.press('b');
    returned(g);
    g.press('Enter');
    g.run('clips[5].onplaying()');
    g.press(' ');
    assert.equal(view().page,0,'skipping the entrance shows the first page');
    g.press('Enter');
    assert.equal(view().page,1);
    g.press('`');
    returned(g);
    g.press('Enter');
    g.run('clips[6].videoWidth=0; clips[6].onplaying()');
    assert.equal(view().phase, 'error', 'a soundtrack without pictures fails safely');
    g.press('Escape');
    returned(g);
    g.press('Enter');
    g.run('clips[7].onplaying(); ctx.drawImage=()=>{ throw Error("media decode failure"); }');
    g.renderFrame();
    assert.equal(view().phase, 'error');
    g.press('Escape');
    returned(g);
    assert.equal(world(g), before);
    assert.equal(g.run('sheets.length'), 1, 'successful sheet stays cached across replays');

    const art = setup();
    select(art);
    const snapshot = world(art);
    art.run('deferArt=true');
    art.press('Enter');
    assert.equal(art.run('sheets[0].path'), 'assets/previews/Blood-Moon-Classic.png');
    art.run('clips[0].onplaying(); update(0,3)');
    assert.equal(art.run('debugShorePreview.getView().phase'), 'loading');
    art.run('sheets[0].onerror(); update(0,.01)');
    assert.match(art.run('overlay.caption.textContent'), /Character art unavailable/);
    art.press('Enter');
    art.run('clips[1].onplaying(); clips[1].currentTime=4; update(0,13)');
    assert.match(art.run('overlay.caption.textContent'), /timed out/);
    art.press(' ');
    art.run('sheets[1].onload(); clips[2].onplaying(); update(0,1)');
    assert.equal(art.run('debugShorePreview.getView().phase'), 'loading', 'stale sheet ignored');
    art.run('sheets[2].onload(); update(0,.01); update(0,3)');
    for (let i=0; i<360; i++) { art.frames(1); art.renderFrame(); }
    for (let i=0; i<13; i++) { art.renderFrame(); art.press(' '); }
    for (const columns of J(art,'actorDraws')) {
      assert.deepEqual([...new Set(columns)].sort((a,b)=>a-b), Array.from({length:19},(_,i)=>i),
        'both actors use front, back, profile and all sixteen walk frames');
    }
    art.press('Escape');
    returned(art);
    assert.equal(world(art), snapshot);
  },
};
