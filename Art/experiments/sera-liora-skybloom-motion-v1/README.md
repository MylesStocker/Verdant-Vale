# Skybloom — isolated motion study

Open `skybloom-motion.mp4` for the three-second silent video, or open
`preview.html` locally for play/pause, replay and frame scrubbing.

This is an intact approved photographic still with a 3.8% camera push and 26
deterministic, gently rising seed overlays. It does not animate the characters'
gestures, faces, hair or clothes. Existing seeds painted into the source remain
part of that still. This is a motion study, not a completed character FMV.

## Source and isolation

`approved-wide.png` is a byte-identical copy of the approved `wide.png` in
`../sera-liora-skybloom-photoreal-v1/`, generated earlier from the user's uploaded
reference. No new image generation or 3D reconstruction was used for this pass.
The user's original uploads and all approved references remain unchanged.

Everything for this study lives in this folder. Delete this folder to remove
the entire new test. It has no game references, debug registration, dependencies,
save state, production integration or remote requests. Nothing was committed.

At the user's request, the two rejected experimental folders
`sera-liora-skybloom-3d-v1` and `sera-liora-skybloom-3d-v2` were removed, including
their scenes, source assets, renders and experiment notes. No approved artwork
or existing production animation was removed.

## Rebuild

From this folder, using installed Chrome, Node and native macOS Swift:

```sh
node export-frames.js /tmp/vv-skybloom-motion-frames
swift -module-cache-path /tmp/vv-motion-swift-cache encode.swift /tmp/vv-skybloom-motion-frames "$PWD/skybloom-motion-new.mp4"
```

Chrome/local serving and the native video encoder need appropriate OS access.
No packages are installed. The encoder refuses to overwrite an existing video.
Temporary frames and the temporary browser profile are outside the project.
The HTML works locally without a server for playback; exporting uses a temporary
loopback server. The exporter captures the same deterministic Canvas renderer.

## Verification

- Chrome rendered all 72 distinct PNG frames at 1280×720.
- Native AVFoundation decoded the exported H.264 video: 72 samples, timestamps
  spaced exactly 1/24 second, duration exactly 3 seconds, resolution 1280×720.
- Opening/final source frames and the decoded middle frame were visually inspected.
- `review-0.png`, `review-36.png`, `review-71.png` are decoded video samples.
- JavaScript syntax and isolated controller checks passed; preservation hashes
  confirm every tracked game file and approved reference is unchanged.
- Interactive browser opening was blocked by the browser tool's local-file URL
  policy. No manual real-time playback review is claimed. Automated Chromium
  frame export is separate from that attempted interactive review.
- No game regression rerun: no game file or integration changed. SAVE_VERSION
  remains untouched.

For visual review, play the MP4 twice, then scrub the HTML preview. Check whether
the push-in is restrained enough and the seed movement reads naturally. Review
actual character animation separately before deciding on a larger FMV.
