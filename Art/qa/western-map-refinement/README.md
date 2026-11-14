# Western map refinement — 2026-11-06

Implemented in the primary `main` checkout. Existing uncommitted work is preserved.

## Visible changes

- Western Wet Meadow blends into Wetwoods through uneven reed clearings and
  tree clusters spanning chunk seams. Fourteen scenery grids / 1,169 cells change.
- At world chunk **(-2,3)**, a west-facing, boat-scale masonry tunnel emerges
  from a low rock ridge at local **col 13 / row 5**. Its water extends west along
  row 5, widening into the existing western river in **(-3,3)**. Three scenery
  grids / 80 cells change, including the small ridge shoulder in **(-1,3)**.
  The tunnel reuses the original West Outfall's procedural art, mirrored.

All **17 grids / 1,249 cell changes** are listed in
[grid-deltas.json](grid-deltas.json). Every other **1,042 regional grid** is
byte-equivalent to this task's starting checkout. Existing water coverage is
retained; two drowned-tree cells are cleared to open water at the confluence.

All 489 placement-enabled chunks, metadata permissions, encounter pools,
structural seams, camera policies and tile definitions are unchanged. The only
metadata edit updates West Outfall's descriptive note to identify its now-authored
western exit. No interaction, NPC, item, crossing or persistent state is added.
SAVE_VERSION remains 5. The western river is separate from the CHAMBERI RIVER.

## Visual evidence

These are real Chromium Canvas renders using production tiles and decoration
routing. The scenery captures are read-only: they do not relocate the player or
spoof `activeMap`. Before captures reverse only the recorded deltas in detached
grids. They are automated renders and visually inspected images, not a human
playthrough.

| Area | Before | After |
|---|---|---|
| Meadow / woods | [Overview](meadow-woods-before.png) | [Overview](meadow-woods-overview.png) |
| Canal / river | [Overview](canal-river-before.png) | [Overview](canal-river-overview.png) |

[Meadow native](meadow-woods-native.png) · [Meadow 2×](meadow-woods-2x.png) ·
[Canal native](canal-exit-native.png) · [Canal 2×](canal-exit-2x.png)

Reproduce with:

```sh
VV_BROWSER_PAGE=western-map-browser.html VV_BROWSER_OUTPUT=Art/qa/western-map-refinement node test/run-browser-smoke.js
```

The final-checkout browser run passes four checks with eight captures and zero
errors. It checks production loading, unchanged canonical location after scenery
rendering, game-data validation, and browser errors.

## Verification

- Syntax checks pass for all thirteen changed/new JavaScript files.
- Focused suites 101, 317, 318, 322 and 365 pass. These cover the original portal,
  protected gameplay geography, story-route cut sets, cameras, scenery rejection,
  the new channel's water connectivity in both river directions, irregular
  treeline, deterministic/state-preserving decoration, and save/load in continuous
  and Legacy Regional Fallback modes.
- The full `node test/run.js` run completed **301 suites: 296 passed and five
  historical whole-world snapshot assertions rejected the approved new scenery**.
  Suites **323, 345, 348, 349 and 352** now use `western-map-history.js` to verify
  and reverse only the exact approved deltas on detached snapshots before their
  original invariant checks. Their original expected hashes remain unchanged.
  **All five complete suites pass on a focused rerun in the final checkout.**
  Thus every suite passes across the full run and corrected-suite rerun; the
  entire long-running suite was not repeated after these test-only changes.
- `validateGameData()` reports **0 errors / 6 existing warnings**.
- All **1,059 regional fingerprints** match; only the 17 changed grids' hashes
  update. The atlas inventory and vector overview are refreshed through the
  established generator, with no unrelated catch-up changes.
- The read-only transition audit matches its existing artifact: **589 fixed
  destinations, 8 preserved-coordinate transitions and 2,072 structural segments**.
- Pre-existing edits are preserved: 42 tracked files remain byte-equivalent;
  suite 349 retains its existing edits with only the historical normalization
  import/wrapper added. No save/schema, tile definition or transition change.
- `git diff --check` passes. Work remains unstaged and uncommitted; nothing was
  pushed or deployed.

## Short manual checklist

1. Open the read-only regional overview and follow the meadow/woods boundary
   across columns -7…-1, rows -5…-3; inspect the irregular tree/reed edge.
2. At row 3, follow the western river into the short canal and its west-facing
   tunnel in (-2,3); compare the existing eastern portal in West Outfall.
3. Check ordinary Blocked Path and early western boundaries remain blocked in
   continuous and Legacy Regional Fallback views; do not enable scenery access.

## Changed files

Production: `content/maps/mainland-maps.js`, `content/maps/drenwick-maps.js`,
`continuous-content.js`, `render-entities.js`.

Documentation/generated: `REGIONAL_GEOGRAPHY_PLAN.md`,
`test/fixtures/regional-grid-fingerprints.js`,
`Art/qa/regional-geography/inventory.json`,
`Art/qa/regional-geography/overview.svg`.

Tests/fixtures: `test/cases/323-valmere-shoreline.test.js`,
`test/cases/345-rocky-beach.test.js`, `test/cases/348-fen-caverns.test.js`,
`test/cases/349-wilderness-discoveries.test.js`,
`test/cases/352-greybank-geography.test.js`,
`test/cases/365-western-map-refinement.test.js`,
`test/fixtures/western-map-before.json`, `test/fixtures/western-map-history.js`,
`test/western-map-browser.html`, `test/western-map-browser.js`.

Evidence: this README, `grid-deltas.json` and the eight PNGs linked above, all in
`Art/qa/western-map-refinement/`.
