'use strict';

// Only the beach and surf are recorded. The two actors and the dialogue box
// are painted by the game. All positions and pages belong to this preview.
const debugShorePreview = (() => {
  const lines = [
    ['lely', 'Look at the surf. It’s so pretty when it curls over like that. Reminds me of home.'],
    ['esla', 'Full moon. The waves will be calm tonight.'],
    ['lely', 'You can tell by the moon?'],
    ['esla', 'The weaker the moon, the stronger the waves.'],
    ['esla', 'Years ago, on a night with no moon, I saw a sneaker wave sweep a couple out to sea.'],
    ['esla', 'I wanted to go in after them. By the time I got close enough, they were gone.'],
    ['lely', 'Did anyone find them?'],
    ['esla', 'I heard later they’d found the man alive in a fishing village along the shore.'],
    ['esla', 'They never found the woman.'],
    ['lely', 'I wonder what happened to her.'],
    ['esla', 'So do I. I still wonder.'],
    ['lely', 'I could watch it for hours. I hate cold water, though.'],
    ['esla', 'So do I. This is quite close enough.'],
  ];
  const entranceSeconds = 8.5;
  const sheetId = 'debug_shore_classic';
  const sheet = IMAGE_ASSET_REGISTRY[sheetId];
  let beachPlaying = false;
  let screen, stage, caption, video, paint, conversation;
  let phase = 'closed', age = 0, lastPosition = 0, stalled = 0;
  const isOpen = () => phase !== 'closed';

  function setPhase(next, hint) {
    phase = next;
    age = 0;
    caption.textContent = hint;
  }

  function releaseVideo() {
    const old = video;
    video = null; // ignore late events and rejected play promises from this attempt
    if (!old) return;
    old.onended = old.onerror = old.onplaying = null;
    old.pause();
    old.removeAttribute('src');
    old.load();
    old.remove();
  }

  function close() {
    if (!screen) return;
    releaseVideo();
    screen.remove();
    screen = stage = caption = paint = conversation = null;
    phase = 'closed';
    reconcileFormationLabKeys();
    canvas.focus();
  }

  function fail(reason) {
    releaseVideo();
    stage.hidden = true;
    setPhase('error', reason + '   Enter: retry   Esc: back');
  }

  function checkReady() {
    if (phase !== 'loading') return;
    if (imageAssetRuntime(sheetId).status === 'error') { fail('Character art unavailable.'); return; }
    if (beachPlaying && loadedImageAsset(sheetId)) {
      stage.hidden = false;
      setPhase('entrance', 'Space: skip entrance   ·   Esc: back');
    }
  }

  function play() {
    beachPlaying = false;
    loadImageAsset(sheetId, {retry:true});
    const clip = document.createElement('video');
    video = clip;
    lastPosition = stalled = 0;
    setPhase('loading', 'Loading Blood Moon Shore…   Esc: back');
    const unavailable = () => { if (video === clip) fail('Beach unavailable.'); };
    clip.playsInline = true;
    clip.disablePictureInPicture = true;
    clip.loop = true;
    clip.volume = 0.7;
    clip.onended = clip.onerror = unavailable;
    clip.onplaying = () => {
      if (video !== clip || phase !== 'loading') return;
      if (!clip.videoWidth || !clip.videoHeight) { unavailable(); return; }
      beachPlaying = true;
      checkReady();
    };
    stage.prepend(clip);
    clip.src = 'assets/previews/Blood-Moon-Beach.mp4';
    // Keep the first audible play call in the physical key event.
    try { clip.play().catch(unavailable); } catch (_) { unavailable(); }
  }

  function open() {
    if (isOpen() || !debugMenu.open || activityOwnership.conflicts(['debug']).length) return false;
    conversation = {open:true, page:0, presentation:'box'};
    setSpeakerDialoguePages(lines.map(([speakerId, text]) => ({speakerId, lines:['“' + text + '”']})), conversation);
    reconcileFormationLabKeys();
    screen = document.createElement('figure');
    screen.id = 'shore-preview';
    stage = document.createElement('div');
    stage.hidden = true;
    const layer = document.createElement('canvas');
    layer.width = 1280;
    layer.height = 1024;
    paint = layer.getContext('2d');
    stage.append(layer);
    caption = document.createElement('figcaption');
    screen.append(stage, caption);
    document.body.append(screen);
    play();
    return true;
  }

  function startDialogue() {
    conversation.page = 0;
    setPhase('dialogue', 'Space / Enter: next   ·   Esc: back');
  }

  function keyDown(key) {
    if (['Escape','`','b','B'].includes(key)) { close(); return; }
    if (key !== 'Enter' && key !== ' ') return;
    if (phase === 'error') play();
    else if (phase === 'entrance') startDialogue();
    else if (phase === 'dialogue') {
      if (conversation.page + 1 < conversation.pages.length) {
        conversation.page++;
        age = 0;
      } else setPhase('ending', 'Esc: back');
    }
  }

  function update(dt = 1 / 60) {
    if (!video || !Number.isFinite(dt) || dt < 0) return;
    if (video.currentTime !== lastPosition) {
      lastPosition = video.currentTime;
      stalled = 0;
    } else if ((stalled += dt) >= 12) {
      fail('Surf stalled.');
      return;
    }
    age += dt;
    if (phase === 'loading') {
      checkReady();
      if (phase === 'loading' && age >= 12) fail('Scene loading timed out.');
      return;
    }
    if (phase === 'entrance' && age >= entranceSeconds) startDialogue();
    else if (phase === 'ending' && age >= 1.5) close();
  }

  function pose(lely) {
    const t = phase === 'entrance' ? age : entranceSeconds;
    const start = lely ? 2.06 : 2.64, stopX = lely ? 742 : 609;
    const x = Math.min(stopX, -55 + (t - start) * 160);
    const y = 687 - .13*x - .00012*x*x + (lely ? 1 : -6);
    const moving = x < stopX;
    let facing = 'right';
    if (!moving) {
      if (phase === 'entrance') {
        const rest = t - start - (stopX + 55) / 160;
        if (rest > .55) facing = 'left';
        else if (rest > .23) facing = 'down';
      } else if (phase === 'ending') facing = lely ? 'up' : 'left';
      else {
        const page = conversation.page;
        if (lely) facing = [1, 8, 11].includes(page) || (page === 10 && age > 2.5) ? 'up' : 'left';
        else if (page === 4 || page === 11) facing = 'up';
        else if ([0, 3, 5, 8, 9].includes(page) || (page === 10 && age > 2.3)) facing = 'left';
      }
    }
    // About seven pixels per frame, with slightly different stride lengths
    // to keep the pair from marching in lockstep. Count back from
    // the passing pose at arrival so neither actor stops mid-stride.
    const remaining = (stopX - x) * 4 / 3;
    const step = (4 - Math.round(remaining / (lely ? 7.1 : 6.85))) & 15;
    const column = moving ? 3 + step : facing === 'down' ? 0 : facing === 'up' ? 1 : 2;
    return {x:Math.round(x*4/3), y:Math.round(y*4/3), facing, moving, step, column};
  }

  function drawActor(image, lely) {
    const {x,y,facing,moving,step,column} = pose(lely);
    const {frameWidth:w,frameHeight:h} = sheet;
    paint.save();
    try {
      paint.translate(x, y);
      // Broad cast shadow and a smaller, denser patch beneath the planted boot.
      const contact = moving ? 28 - 7*(step % 8) : 0;
      paint.fillStyle = 'rgba(6,4,18,.32)';
      paint.beginPath();
      paint.ellipse(6, 1, moving ? 41 : 31, 7, -.14, 0, Math.PI*2);
      paint.fill();
      paint.fillStyle = 'rgba(4,3,14,.44)';
      paint.beginPath();
      paint.ellipse(contact, -contact*.17, moving ? 14 : 20, 4, -.12, 0, Math.PI*2);
      paint.fill();
      if (facing === 'left') paint.scale(-1,1);
      paint.drawImage(image, column*w, lely ? 0 : h, w,h, -w/2,-152,w,h);
    } finally {
      paint.restore();
    }
  }

  // The approved 3:2 background fills the width. Continue its dry sand below
  // the frame for the walk-in and dialogue, without stretching the horizon.
  function drawSand() {
    paint.save();
    try {
      paint.translate(1280, 1024);
      paint.rotate(Math.PI);
      paint.drawImage(video, 560, 526, 400, 114, 0, 0, 1280, 235);
    } finally {
      paint.restore();
    }
    // Feather into the last 64 pixels of the beach, including at low tide.
    const blend = paint.createLinearGradient(0, 789, 0, 853);
    blend.addColorStop(0, 'transparent');
    blend.addColorStop(1, '#000');
    paint.globalCompositeOperation = 'destination-in';
    paint.fillStyle = blend;
    paint.fillRect(0, 789, 1280, 235);
    paint.globalCompositeOperation = 'source-over';
    const shade = paint.createLinearGradient(0, 853, 0, 1024);
    shade.addColorStop(0, 'rgba(13,15,28,0.16)');
    shade.addColorStop(1, 'rgba(13,15,28,0.72)');
    paint.fillStyle = shade;
    paint.fillRect(0, 853, 1280, 171);
  }

  function draw() {
    if (!video || phase === 'loading' || video.readyState < 2) return;
    paint.clearRect(0, 0, 1280, 1024);
    try { drawSand(); } catch (_) { fail('Beach unavailable.'); return; }
    const image = loadedImageAsset(sheetId);
    try {
      drawActor(image, true);
      drawActor(image, false);
    } catch (_) { fail('Character art unavailable.'); return; }
    if (phase === 'dialogue') {
      paint.save();
      paint.setTransform(2, 0, 0, 2, 128, 60);
      drawDialogueOn(paint, conversation, Math.floor(age * 60));
      paint.restore();
    }
  }

  const getView = () => Object.freeze({phase, page:phase === 'dialogue' ? conversation.page : null});
  return Object.freeze({ isOpen, open, keyDown, update, draw, getView });
})();
