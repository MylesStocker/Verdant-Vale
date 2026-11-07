# Claude-published interactive visual atlas

This is the generator for the interactive, pan/zoom overworld map that gets
published to a claude.ai Artifact. It is a separate, unofficial tool and is
**not** part of the project's authoritative atlas pipeline:

- `OVERWORLD_ATLAS.md` and `Art/qa/regional-geography/` (including
  `visual-atlas.html`, a deliberately preserved historical snapshot) are
  generated and owned by `test/regional-atlas.js --write`. That is the
  canonical atlas evidence checked by the project's own tooling.
- The files here only read live game data to build a standalone HTML page;
  they are not wired into `test/run.js`, `validateGameData()`, or any CI
  check, and nothing in the test suite depends on their output.

## What's here

- `generate-data.js` — loads the live game via `test/harness.js`, flattens
  `REGIONAL_CHUNK_CATALOG` into one tile grid, RLE-encodes it, and writes
  `atlas-data.json` (chunk list, tile legend, region list, snapshot label).
- `build-html.js` — reads `atlas-data.json` and inlines it into a
  self-contained `overworld-atlas.html`: a canvas renderer with pan/zoom,
  click-to-inspect chunk info, a terrain legend, and a region jump list.
- `overworld-atlas.html` — the last build's output, kept here for reference.
  Regenerate it rather than hand-editing it.
- `atlas-data.json` is a regenerable intermediate and is not committed.

## Regenerating

From the repository root:

```sh
node Art/qa/claude-visual-atlas/generate-data.js "Short label for this snapshot"
node Art/qa/claude-visual-atlas/build-html.js
```

Then publish `overworld-atlas.html` as a claude.ai Artifact.

If `generate-data.js` reports a new tile legend entry, check `build-html.js`'s
`PALETTE` object — any `debugName` without an entry there silently falls back
to a grey placeholder (`#555555`) in the render instead of failing the build.
