# Skybloom — stronger character motion (v3)

Start with `character-close.mp4`: camera and seeds are off, so the character
motion can be judged directly. `character-wide.mp4` adds the camera and seeds.
Both are silent 1280×720 H.264, 72 frames, 24 fps, exactly three seconds.
`preview.html` provides playback, scrubbing and separate effect toggles.

## Changes from v2

The user found the previous motion imperceptible. This version moves the heads
and upper torso together, rather than keeping faces fixed on screen. Head
translation is roughly five source pixels vertically at the main extremes,
about nine output pixels in the close view. Hair displacement is several times
larger than v2 and shoulder/torso motion uses wider masks. Facial cores use
uniform translation to retain proportions; hand contact points and feet stay
anchored. The two women have separate motion phases.

The head outlines taper inward over seven source pixels. This was added after
a read-only visual reviewer spotted overhead flowers and nearby scenery moving
with the first draft's broad head masks. Additional sample-region checks now
protect the overhead canopy. Initial v3 draft videos were replaced by the
corrected exports in this folder only.

This remains deformation of a photograph, not skeletal animation or new poses.
There are no blinks, head turns, altered expressions or generated intermediate
poses. Bigger movement can look elastic; static image inspection cannot decide
whether its cadence feels natural. Background immediately beside displaced
outlines is a remaining limitation, even with tighter masks. A longer breathing
cycle was suggested by the reviewer; this comparison retains the earlier
three-second duration so its motion can be compared directly.

## Isolation

Delete this folder to remove v3 entirely. All tracked game files, approved
images and prior experiments remain byte-identical. No integration, debug-menu
registration, runtime changes, new packages, image generation or Git operations.

## Verification

- Actual Chrome/WebGL renders, camera/seeds disabled: 72 distinct frames;
  identical pixels for each frame when rendered again in reverse order.
- Character motion disabled: identical static plate at all sampled times.
- Both heads/torso/hair show measurable changes. Faces intentionally move now;
  v2's fixed-face pixel assertions were replaced to reflect that design change.
- Hand, architecture, canopy and foot sample regions remain unchanged in locked
  wide views; hand/architecture/canopy checks also pass in close framing.
- `checks-close.json` and `checks-wide.json` record the automated evidence.
- Native AVFoundation decoded both videos and checked timestamps, sample count,
  duration and dimensions. Review PNGs are decoded samples.
- Four JavaScript files pass syntax checks; `verify-controls.js` passes loading,
  play/pause, scrub, Space, completion and repeated-replay checks with a stubbed
  renderer. Actual pixel behavior is separately verified in Chrome.
- GPT-6.1 Sol Medium visual reviewer inspected first-draft frames 0,18,54 and
  provided head outlines for the correction. Root inspected corrected frame18.
  No manual real-time playback judgment is claimed.
- Preservation hashes confirm no earlier files changed. No full game regression
  rerun for this standalone experiment. No save/version/map/production changes.

Rebuild with installed Node, Chrome and macOS Swift, using empty frame folders
and new video names (video encoder refuses to overwrite):

```sh
node export-frames.js /tmp/vv-v3-close-new close
swift -module-cache-path /tmp/vv-motion-swift-cache encode.swift /tmp/vv-v3-close-new "$PWD/close-new.mp4"
node verify-controls.js
```

Chrome requires local server/graphics access. Native encoding requires OS video
service access. No dependencies are installed. Nothing is committed or pushed.
