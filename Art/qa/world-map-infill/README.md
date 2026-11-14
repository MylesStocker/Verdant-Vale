# World-map scenery infill — 2026-11-06

## Outcome and exact scope

All **33 remaining gaps** in columns **-8…30**, rows **-15…12** are filled.
North is decreasing row y. The complete rectangle has **1,092 chunks**.
Only `content/maps/mainland-maps.js` changes production code: 33 inline records
are appended to its established definition fragment, totaling **7,920 tiles**.

Every one of the **1,059 existing chunk records is byte-identical**, including
its full grid, name, location, metadata and permissions. No existing-grid cell
changes. Earlier western meadow/woods and row-3 canal work is preserved.

The new land continues nearby fen, woodland, pasture, gravel and moraine shapes.
Adjoining existing tile runs are matched exactly except where two old chunks
disagree at a shared corner; each such corner matches one neighboring run.
New-to-new boundaries retain at least two-thirds identical tile pairs, with
ordinary shoreline/vegetation/ground transitions in the remainder.

Reservoir additions join the old North Basin and blend into the Great Fen:

| Chunk | Water tiles | Water coverage |
|---|---:|---:|
| (0,-3) | 160 / 240 | 66.7% |
| (0,-2) | 220 / 240 | 91.7% |
| (1,-2) | 161 / 240 | 67.1% |

Every water cell in those additions is connected to the existing reservoir.
Narrow reed shelves, wooded banks and a few submerged trunks use existing tiles.
The western river is still a separate catchment.

All additions are **scenery-only**: no access, encounters, items, NPCs, quests,
interactions, entrances, new landmarks or save state. The existing 489
placement-enabled chunks, 469 encounter-enabled chunks, all structural transitions,
camera bounds and SAVE_VERSION 5 remain unchanged. Total scenery is now 603.

[Exact 33 records, coordinates and hashes](added-chunks.json) ·
[Exact changed-file list](changed-files.json)

## Visual evidence

These are actual Chromium Canvas captures of production tile rendering, reviewed
visually. Before images omit only the 33 additions. Scenery rendering is read-only
and does not move the player or spoof their map. This is automated browser
verification and image review, not a human playthrough.

- World: [before](world-before.png) / [after](world-after.png)
- Reservoir: [before](reservoir-before.png) / [after](reservoir-after.png)
- Reservoir/fen shoreline: [native](reservoir-fen-native.png) / [2×](reservoir-fen-2x.png)
- [Northwestern fen](northwestern-fen.png), [northern sedge](northern-sedge.png),
  [western fen/woods](western-wetland-woods.png)
- [Eastern lakeshore](eastern-lakeshore.png), [eastern hills/channel](eastern-hills-channel.png)
- [Southern pastures](southern-pastures.png), [southern moraine](southern-moraine.png),
  [southeastern valley](southeastern-valley.png)

Reproduce:

```sh
VV_BROWSER_PAGE=world-map-infill-browser.html VV_BROWSER_OUTPUT=Art/qa/world-map-infill node test/run-browser-smoke.js
```

## Verification

- New suite 366 verifies precise coordinates, complete coverage, unchanged old
  record/metadata/edge/tile hashes, terrain-only content, neighboring-edge matching,
  connected water-majority reservoir, and no NPC ownership.
- Every new chunk rejects normal placement, canonical world-position commits,
  transitions, debug warps and edited save loads atomically, including on otherwise
  walkable scenery tiles. Valid existing saves load in continuous and Legacy
  Regional Fallback modes.
- Browser verification passes **7 checks, 14 captures, zero errors**, including
  state immutability and normal rendering in both presentation modes.
- Game-data validation: **zero errors, six unchanged warnings**.
- All **1,092 regional fingerprints** match. The old 1,059 hashes are unchanged.
- Transition audit is regenerated and then verified read-only. Unchanged:
  **589 fixed destinations, 8 preserved-coordinate transitions, 2,072 structural
  segments**. New placement coverage produces 4,368 directed edges: 4 intentional
  discrete, 2,662 blocked, 1,568 aligned, 134 outer-border edges.
- Historical whole-world hashes remain unchanged. Tests validate the exact new
  records before excluding them from older snapshots; current counts and terrain
  restrictions account only for this approved addition set.
- The broader standard browser smoke completes **86 checks**
  before stopping at `Exterior MORNAY_FLECK_POINT_MAP`. An isolated comparison
  with the exact pre-task terrain reproduces the same failure after the same
  checks. It is pre-existing and unrelated; no Mornay code was changed.
- The full final-production run completed **302 suites: 301 passed**. Suite 77
  stopped only on its historical blocked/border-edge counts (2502/162). Those
  expectations now match the independently verified 2662/134 totals, and the
  **entire suite 77 passes on a focused rerun**. Thus every suite passes across
  the full run and corrected-suite rerun. The complete long-running suite was
  not repeated after these two test-only count updates.
- All **43 changed/new JavaScript files** pass syntax checks; `git diff --check`
  passes. Existing uncommitted work is preserved.

## Manual checklist and limits

1. Compare the overview before/after: no blank coordinate remains inside the
   rectangle; the existing terrain and landmarks stay in place.
2. Inspect the northern reservoir at native and 2× scale, especially both new
   chunk joins and the reed shelves against the Great Fen.
3. Inspect the western wetland/woods, eastern shoreline/channel and southern
   moraine joins. Existing old terrain is deliberately not reshaped.
4. Travel the normal North Basin/ferry/Rise routes in both presentation modes.
   New scenery must remain unavailable in the debug destination list.

No new playable route is intended. There was no manual end-to-end playthrough.
Nothing is staged, committed, pushed or deployed. Concurrent unrelated work,
including new music assets, is not included in this change.
