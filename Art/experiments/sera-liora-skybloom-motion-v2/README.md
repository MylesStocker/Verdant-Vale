# Skybloom — character motion experiment

## Review

- `character-close.mp4`: locked-camera close framing, character motion only.
- `character-wide.mp4`: full scene, character motion, restrained push and seeds.
- `preview.html`: standalone play/pause/replay/scrub with independent toggles
  for character motion, camera, seeds and close framing. Starts with the camera
  and seeds disabled so character movement can be judged separately.

Both videos are silent H.264, 1280×720, exactly 72 frames at 24 fps / 3 seconds.
Open the MP4s in a normal video player. Open the HTML locally for comparison.

## What actually moves

An animated sampling displacement moves interior areas of torso fabric and
loose hair from the approved photograph. The two breathing motions have
separate phases. Motion is approximately one to two source pixels, intentionally
restrained. Character silhouettes, faces, hands, feet and contact points stay
anchored. There are no new poses, facial expressions, blinks or head turns.

This is a limited 2D motion test, not skeletal character animation. Keeping
silhouettes anchored avoids inventing the background behind them, but limits
how convincingly the entire person can move. Hair interiors move while their
outer contours remain fixed. This can still read as a living photograph; user
visual review determines whether it is useful. No new imagegen assets or 3D
reconstruction were made. The approved reference pixels remain the source.

## Removal and preservation

Everything new is in this folder. Delete this folder to remove the whole v2
experiment. There are no game references, runtime/debug registrations, packages,
remote dependencies or saved state. The earlier approved references and v1
seed/camera experiment remain byte-identical. No rejected 3D work was restored.
No changes were committed or pushed. No tracked game file was changed.

## Coordinated work

Three GPT-6.1 Sol Medium agents worked without nested delegation:

1. `character_motion`: wrote only `character-motion.js`, the deterministic
   inverse-displacement renderer. Root integrated it and owns the final version.
2. `motion_visual_review`: inspected the approved plate, identified anatomical
   anchors and motion limits, then spotchecked frames 0, 18 and 54. No conspicuous
   doubled edges, mask spill or broken contact found in those stills.
3. `motion_verification`: audited the exporter and final code read-only. Accepted
   fixes include serving the new renderer, unique valid PNG checks, safer process
   cleanup, loading-control protection and permanent static fallback after GPU
   context loss. It also prompted protected-region checks in both framings.

Root added the comparison controls, fixed Canvas readback path switching,
exported both clips, inspected source and decoded frames, and verified preservation.

## Evidence and limits

- `checks-close.json` and `checks-wide.json`: automated Chrome render checks.
- With camera and particles off, all 72 character frames are distinct and
  reversing frame order yields exactly the same pixels for each frame.
- Turning character motion off produces an identical static plate at every
  sampled time. This distinguishes the new motion from camera or particles.
- Sampled face, linked-hand, railing-hand and architecture regions have zero
  changed pixels in locked wide and close views; wide-view feet also stay fixed.
  Torso and hair regions demonstrably change. These checks cover named sample
  regions, not a proof that every facial boundary pixel is invariant.
- First export correctly failed with GPU disabled, rather than silently
  accepting a static fallback. Normal Chrome graphics support works.
- Native AVFoundation decoded both clips and checked all 72 timestamps,
  dimensions and three-second duration. Review PNGs are decoded video samples.
- Source frames 0 and 36 and a decoded close frame were inspected by root;
  the independent visual agent inspected source frames 0, 18 and 54.
- `node verify-controls.js` checks early-loading interactions, play/pause,
  repeated replay, Space, scrub cancellation and completion using a stubbed
  renderer. Actual pixel rendering is checked separately in Chrome.
- All four JavaScript files passed syntax checks. Preservation hashes cover
  every tracked file, approved reference, and earlier experiment file.
- No manual real-time playback judgment is claimed. Static inspection and
  automated frame verification do not establish how natural the motion feels.
- Game regression was not rerun for isolated art/preview work. SAVE_VERSION,
  game content, cutaway and game scripts are unchanged.

## Rebuild without installing dependencies

From this folder, choose fresh temporary frame directories and fresh output names:

```sh
node export-frames.js /tmp/vv-character-close-new close
node export-frames.js /tmp/vv-character-wide-new wide
swift -module-cache-path /tmp/vv-motion-swift-cache encode.swift /tmp/vv-character-close-new "$PWD/close-new.mp4"
swift -module-cache-path /tmp/vv-motion-swift-cache encode.swift /tmp/vv-character-wide-new "$PWD/wide-new.mp4"
node verify-controls.js
```

Uses installed Node, Chrome and native macOS AVFoundation. Chrome requires local
server/graphics access; the video encoder needs access to OS encoding services.
The exporter rejects nonempty frame directories. The encoder refuses to overwrite
an existing video. Review PNG filenames derive from each video's basename.
