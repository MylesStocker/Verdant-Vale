# Outer scenery border and western river — 2026-11-07

## Outcome

The map is **41 × 30 chunks**, x **-9…31**, y **-16…13**. Exactly **138 new
scenery-only chunks / 33,120 tiles** form one ring around the previous rectangle.
Current totals: **1,230 regional chunks / 1,489 maps**, with **489 placement-enabled**,
**741 scenery** and **469 encounter-enabled** chunks. No important content is added.

The western river's former head at **(-7,-5)** now bends northwest into sealed
column **-8** and runs off the northern edge. Its existing southern outlet also
runs through the new border. The old canal/tunnel connection and all old water
cells remain intact. Other edge waterways continue separately. The eventual
highland source, coast destination and flow direction remain undecided.

Only `content/maps/mainland-maps.js` changes production behavior: 138 inline
records plus **1,131 changed cells in 12 pre-existing scenery grids**. Every
other old grid, all pre-existing metadata and all playable terrain are preserved.
There are no NPCs, items, quests, entrances, interactions, encounters, seams,
access permissions or persistent state in the new areas. SAVE_VERSION remains 5.

[Added complete chunk records](added-chunks.json) · [Exact old-cell deltas](grid-deltas.json)
· [Pre-change snapshot](before.json) · [Changed files](changed-files.json)

Existing-grid deltas:

| Chunk | Changed cells |
|---|---:|
| (-8,-15) | 110 |
| (-8,-14) | 115 |
| (-8,-13) | 87 |
| (-8,-12) | 113 |
| (-8,-11) | 136 |
| (-8,-10) | 112 |
| (-8,-9) | 110 |
| (-8,-8) | 103 |
| (-8,-7) | 105 |
| (-8,-6) | 33 |
| (-7,-6) | 59 |
| (-7,-5) | 48 |

## Visual review

Astra inspected neighboring terrain before implementation, then reviewed actual
production-rendered PNGs across the new ring and river. One intermediate issue,
an accidentally reflected parallel river in the far-west strip, was removed.
The corrected images were rechecked and approved with no further terrain tweaks.

- [World before](world-before.png) / [world after](world-after.png)
- [Northwest](northwest-border.png), [northern fen](northern-fen-border.png)
- [Northern river run](river-northern-run.png), [former river head](river-former-head.png),
  [north exit](river-north-exit.png), [southern exit](river-southern-exit.png)
- [Western border](western-border.png), [eastern shore](eastern-lakeshore.png),
  [eastern tributary](eastern-tributary.png)
- [Southern pastures](southern-pastures.png), [moraine](southern-moraine.png),
  [southeastern valley](southeastern-valley.png)

The current [interactive atlas](../claude-visual-atlas/overworld-atlas.html) is
regenerated. Historical atlas artifacts, including the B3 Western Waterway atlas,
are unchanged. The interactive atlas is a schematic tile-color viewer; the PNGs
above are the actual production tile renderer.

Reproduce the current snapshots:

```sh
node Art/qa/claude-visual-atlas/generate-data.js "41 × 30 scenery border and western river extension"
node Art/qa/claude-visual-atlas/build-html.js
VV_BROWSER_PAGE=world-border-browser.html VV_BROWSER_OUTPUT=Art/qa/world-border-expansion node test/run-browser-smoke.js
VV_BROWSER_PAGE=world-atlas-browser.html node test/run-browser-smoke.js
```

`generate-border.js` records the one-time authoring procedure using `before.json`.
Runtime authority remains the explicit inline production definitions.

## Verification

- Production browser review: **7 checks, 14 captures, zero errors**, including
  unchanged canonical state and normal rendering in continuous and legacy modes.
- Interactive atlas: **12 checks, zero errors**. Covers all chunks/bounds, no voids,
  visible count, zoom in/out, pan/release, fit reset, region navigation, new-corner
  inspection and repeat-click unpin.
- Game-data validation: **zero errors, six unchanged warnings**.
- All **1,230 regional fingerprints** match; exactly 12 prior hashes change and
  all other **1,080 prior fingerprints** remain unchanged.
- Transition audit regenerated, then verified read-only: **589 fixed destinations,
  8 preserved-coordinate transitions, 2,072 structural segments**, all unchanged.
  Directed edges are now **4,920**: 4 intentional discrete, 3,206 blocked,
  1,568 aligned and 142 outer-border. There are zero hard incompatibilities.
- New suite 367 validates the full approved ring and exact old-cell changes;
  every prior metadata record and playable grid; original water and canal;
  river connectivity to both map edges; and blocked placement, debug warps,
  edited-save loading and save writes in both presentation modes.
- Historical expected hashes remain intact. Detached test normalization verifies
  every approved new record and cell value before reversing only this increment.
  Current aggregate counts and region bounds are updated for the larger rectangle.
- The standard broader browser smoke reproduces the already documented
  `Exterior MORNAY_FLECK_POINT_MAP` limitation after **86 checks / 17 captures**.
  That pre-existing Mornay issue is outside this change; Mornay maps/code were not
  edited. Border and atlas-specific browser checks pass independently.
- Full final regression: **303 tests, 303 passed, zero failed**. See [full run log](full-regression.log).
- Syntax checks and `git diff --check` pass.

## Manual checklist and limits

1. Open the regenerated interactive atlas, use Fit, and compare the new ring with
   adjacent terrain. Inspect both northern river bend and off-map exits.
2. Inspect the existing canal tunnel and its river junction; no new crossing
   should be present.
3. Travel existing Great Fen, ferry and Mornay routes in continuous and Legacy
   Regional Fallback modes. New scenery must remain unavailable to placement/debug
   warps, and existing saves should restore normally.

This is automated browser verification and reviewed production imagery, not a
manual end-to-end gameplay playthrough. Existing dirty work is preserved. Nothing
was staged, committed, pushed or deployed.
