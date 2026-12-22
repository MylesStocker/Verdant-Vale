'use strict';

// Mercury Lake • two bars of wooden keys, then the same two bars in glass.
// The score is mixed once per visit. A single source keeps the four-second
// reply sample-accurate through pauses, slow frames and the loop seam.
const sl2Music = (() => {
  const rate = 16000;
  const beat = .5;
  const reply = 8 * beat;

  // Bass and harp voicings. Notes are MIDI pitches.
  const D = [38, 57, 62, 66, 69], G = [43, 59, 62, 67, 71];
  const Bm = [35, 54, 59, 62, 66], A = [45, 57, 61, 64, 69];
  const Em = [40, 55, 59, 64, 67];
  // Two chords, then pairs of [beat, pitch]. The little pickups leave
  // room at the ends of the phrases for the reply to come into focus.
  const score = [
    [D, G,  [0,74,.75,76,1,78,2,81,2.5,78,3,74,4,71,5,74,5.75,76,6,79]],
    [Em,A,  [0,76,1,74,1.5,71,2,67,3,71,4,73,4.75,74,5,76,6,69]],
    [D, Bm, [0,66,.5,69,1,74,2,78,3,76,3.5,74,4,71,5.5,73,6,74,6.5,78]],
    [G, A,  [.5,79,1,78,1.5,76,2,74,3,71,4,69,5,73,5.5,76,6,81]],
    [Bm,G,  [0,83,1,81,1.5,78,2.5,74,3,78,4,79,4.5,78,5,74,6,71]],
    [Em,A,  [0,67,.5,71,1,76,2,79,2.75,78,3,76,4.5,73,5,76,6,81,6.5,79]],
    [G, A,  [0,79,.75,78,1,76,2,74,2.5,71,3,67,4,69,5,73,5.75,74,6,76]],
    [D, D,  [0,78,1,81,1.5,78,2,76,3,74,4,69,4.75,73,5,74,6,86]]
  ];

  function arrange(context) {
    const track = context.createBuffer(2, score.length * 2 * reply * rate, rate);
    const left = track.getChannelData(0), right = track.getChannelData(1);
    const samples = new Map();
    function strike(at, pitch, voice, level, pan) {
      const key = pitch + voice;
      let sample = samples.get(key);
      if (!sample) {
        // Attack and partial decay give the glass its fine bright edge and
        // let the bass ring under the short off-beat harp figures.
        const [length, attack, ratio, overtone] = {
          wood: [.78, .012, 3, .22], glass: [1.28, .007, 4.02, .25],
          harp: [.60, .016, 2, .35], bass: [1.2, .026, 2, .48]
        }[voice];
        const step = Math.PI * 2 * 440 * Math.pow(2, (pitch - 69) / 12) / rate;
        sample = new Float32Array(Math.round(rate * length));
        for (let i = 0; i < sample.length; i++) {
          const ring = 1 - i / sample.length;
          const env = Math.min(1, i / (rate * attack)) * ring * ring;
          sample[i] = env * (Math.sin(step*i) + overtone * ring*ring*ring * Math.sin(step*i*ratio));
        }
        samples.set(key, sample);
      }
      const start = Math.round(at * rate);
      for (let i = 0; i < sample.length; i++) {
        const j = (start + i) % track.length;
        left[j] += sample[i] * level * (1 - pan);
        right[j] += sample[i] * level * (1 + pan);
      }
    }
    score.forEach(([first, second, notes], phrase) => {
      const call = phrase * 2 * reply;
      for (let i = 0; i < notes.length; i += 2) {
        const t = call + notes[i] * beat;
        const level = notes[i] % 1 ? .078 : .106;
        strike(t, notes[i+1], 'wood', level, -.26);
        strike(t + reply, notes[i+1], 'glass', level * .78, .26);
      }
      [first, second, first, second].forEach((chord, bar) => {
        const t = call + bar * 4 * beat;
        strike(t, chord[0], 'bass', .086, 0);
        strike(t + beat*2, chord[0] + (bar % 2 ? 12 : 7), 'bass', .057, 0);
        const pattern = bar < 2 ? [1,2,3,2] : [2,3,4,1];
        pattern.forEach((v,i) => strike(t + (i+.5)*beat, chord[v], 'harp', .035, i%2 ? -.15 : .15));
      });
    });
    return track;
  }

  let player = null;
  function stop() {
    if (!player) return;
    const {context, source} = player;
    player = null;
    try { source?.stop(); } catch (_) {}
    try { source?.disconnect(); } catch (_) {}
    try { context.close().catch(() => {}); } catch (_) {}
  }
  function pause(paused) {
    const current = player;
    if (!current) return;
    const failed = () => { if (player === current) stop(); };
    try {
      const operation = paused ? current.context.suspend() : current.context.resume();
      operation.catch(failed);
    } catch (_) { failed(); }
  }
  function start() {
    if (player) { pause(false); return; }
    if (typeof AudioContext !== 'function') return;
    try {
      const context = new AudioContext();
      player = {context};
      const source = player.source = context.createBufferSource();
      source.buffer = arrange(context);
      source.loop = true;
      source.connect(context.destination);
      source.start();
      pause(false);
    } catch (_) { stop(); } // Audio is optional, including in the test harness.
  }
  return Object.freeze({start, pause, stop});
})();
