# South Ruins darkness and Torch prototype

## Scope and baseline

Implemented in the assigned `empire-game` checkout on `main`, starting at
`180bc3896a169e4be1b0ad04a0115fe0fa22b38f`. The checkout started clean (then
one commit ahead of its remote tracking ref). Other worktrees were not edited.
This work is intentionally unstaged and uncommitted.

### Expanded scope — November 4, 2026

This follow-up began on the same HEAD with the prototype and unrelated equipment,
dialogue, map and discovery work already uncommitted. That existing work was
preserved. Darkness now covers **43 maps**, all through metadata:

| Area | Exact map IDs / authored set | Count |
|---|---|---:|
| South Ruins main descent | `DUNGEON_MAP`, `DUNGEON2_MAP` through `DUNGEON8_MAP` | 8 |
| Floor 3 side rooms | `DUNGEON3_TL_MAP`, `DUNGEON3_TR_MAP`, `DUNGEON3_ML_MAP`, `DUNGEON3_MC_MAP`, `DUNGEON3_MR_MAP`, `DUNGEON3_BL_MAP`, `DUNGEON3_BC_MAP`, `DUNGEON3_BR_MAP` | 8 |
| Inner Sunken Gallery | `SUNKEN_GALLERY_R0C0` through `SUNKEN_GALLERY_R4C4`, except R4C0 (the separately named entrance) | 24 |
| Fen Caverns | `FEN_CAVE_DESCENT_MAP`, `FEN_CAVE_POOL_MAP`, `FEN_CAVE_ROOTS_MAP` | 3 |

`DUNGEON_ENTRANCE_MAP` and `SUNKEN_GALLERY_MAP` remain normally lit. The Gallery
retains its existing no-save rule. Cave enemies, doors and save permissions are
unchanged. Further rooms authored through `FEN_CAVE_MAPS` inherit darkness;
future independent cave catalog entries should explicitly opt into `dark`.
This is an authoring policy, not a global rule inferred from names or terrain.

The horror boundary is **after `DUNGEON8_MAP`**, at the west/east passage doors.
`DUNGEON8_WEST_MAP`, `DUNGEON8_EAST_MAP`, both `_LOWER_MAP` rooms, both
`_LOWER2_MAP` rooms, `DUNGEON8_EAST_SECRET_MAP`, and all 36 `SOUTH_DEPTH_MAPS`
(including the vault) keep their existing full-room presentation and conserve
Torch fuel. These 43 maps declare `lightingArrivalNotice: 'south_ruins_unexplained'`.
The first idle exploration update in any one of them shows:

> There are no lamps here, and no cracks admitting daylight. Yet every surface is plainly visible.
>
> The room is inexplicably lit. You cannot tell where the light comes from.

One boolean, `south_ruins_unexplained_light_seen`, covers the whole horror
section. It is a defaulted, validated v5 binding: old saves default false,
checkpoints reset it, save/load retains it, and repeat visits do not replay it.
Arrival discovery is simulation-only; rendering, validation and placement do
not set it. Existing dialogue, menus, combat and temporary story/Lab owners
postpone discovery until ordinary exploration resumes. No quest progression,
rewards or explanation of the light's source was added.

No grids, doors, stairs, seams, camera policies or encounter pools changed in
this expansion. All 1,318 live grids match the task-start snapshot exactly.

## Settings and behavior

| Setting | Value |
|---|---|
| Unlit outer radius | 1.5 tiles / 48 pixels |
| Torch outer radius | 5 tiles / 160 pixels |
| Feather | Outer 35% of radius, transparent to opaque black |
| Fuel | 250 tile-equivalent walking units / 8,000 pixels |
| Warning | Once when crossing 50 fuel remaining |
| Price | 5g |
| Stock | Calwick merchant; Oda's Drenwick provision counter on workdays |

Torches stack in shared inventory. Field Items consumes one and lights the
party without selecting a character or changing equipment. An active light
blocks further Torch consumption/refilling. Leaving darkness extinguishes the
carried torch and conserves its remaining fuel. Re-entry does not relight it.
Choose **Relight Torch** in Items to spend 20 steps of fuel; this uses the held
torch rather than another inventory item. A remainder of 20 or less burns out
without providing light. Fresh torches still start at 250. Fuel consumption
pauses while unlit and in modal/temporary contexts. Shade Wraith's 15% Snuff
action also extinguishes the held torch instead of dealing damage. At zero, the opening shrinks, a toast explains replacement, and
walking/interactions remain possible. The HUD rounds remaining fuel upward;
the state and save retain exact fractional movement progress.

The existing shop controllers retain their buying behavior. Oda's existing
bait-choice shop gains a Torch choice, including balance, location, proximity
and Dayoff checks. No new merchant or shop infrastructure was introduced.

## Ownership and integration

- `carried-light.js` owns the sole `{source, remainingFuel, lit}` state, source/profile
  parameters, field use, distance consumption, warnings and read-only drawing.
- `movement.js` submits accepted X/Y displacement before automatic point
  transitions. Diagonals spend Euclidean distance; collisions spend only accepted
  displacement. Continuous seams compare canonical world positions. Legacy
  landings and debug warps are not mistaken for travel. `player.step`, poison,
  status and encounter timing retain their prior meaning and code paths.
- `render.js` passes the actual drawn player position, including the continuous
  renderer's camera transform. Light centres on the sprite, 12 pixels above its
  feet. Darkness covers terrain, sprites, pickups and world hints; dialogue,
  menus and other UI are drawn afterwards. No lighting RNG, cached gradient or
  renderer state enters gameplay/saves.
- The registered `field` item category can travel through combat inventories,
  but all combat Item menus and command/playback validators reject its use.
  Existing component exclusions remain intact. Solo and party field menus
  invoke the same carried-light owner.
- `save.js` stores the small light record in version 5. Missing records in old
  saves default to unlit; older two-field records retain their implicit lit state. Unknown sources, wrong types, extra keys, impossible
  source/fuel pairs and out-of-range fuel reject before any runtime commit.
  Loading neither consumes an item nor refills fuel. Bootstrap, new games and
  story checkpoints reset through the owner. Temporary story/Lab contexts
  preserve the exploration state and cannot use or consume it.
- `validation.js` checks explicit profile names and the known lit-arrival notice.
  Absence means normal lighting. `carriedLight.noticeArrival()` runs from the
  ordinary update path, with one save-bound boolean separate from fuel.

The campfire implementation (`travellers-rise-night.js`, `drawNight`) was
inspected. Its coarse elliptical blue shade, amber warmth, flame pulse and
scene fades are coupled to that authored scene. It offers no suitable shared
radial primitive, so it was left entirely unchanged. This prototype uses one
ordinary Canvas radial gradient instead of refactoring the campfire.

## Verification and presentation evidence

- Focused suite 361 follows real held keyboard movement, including blocked
  pushes, partial and diagonal distance, both entrance stair directions,
  ordinary field menus, Calwick buying and Oda's live conversation/choice.
- It also covers active-light rejection, burnout/low warning, old and malformed
  saves, exact fractional restoration, new-game/checkpoint resets, actual Lab
  and story-battle entry/exit, and rendering without gameplay mutation or RNG.
- Historical suites 154, 155, 171 and 172 retain their exhaustive item coverage:
  Torch is explicitly classified as unavailable in combat, including rejection
  of attempted commands. Their former component-only exclusions were extended
  to the new field category; combat item totals remain unchanged.
- Changed/new JavaScript syntax checks and `git diff --check` pass.
- `validateGameData()`: zero errors, six existing warnings (decorative notice
  tile, Fen Zolom attack value, Takomo generic art, unused Eastern Fens pool,
  and two existing long NPC pages).
- All **1,059** regional fingerprints match. The read-only transition audit
  matches the tracked artifact: 1,318 maps, 589 fixed destinations, eight
  preserved-coordinate routes, 2,072 edge segments and 42 house doors.
  No fingerprints or transition artifacts were regenerated.
- Initial prototype regression: **297/297**. Final expansion regression:
  **300/300**, including the two additional suites from preserved earlier work.
  The first expansion run exposed the stale save-binding snapshot; suite 51 now
  explicitly includes the new boolean and retains its complete round-trip checks.

`test/darkness-browser.html` / `.js`, run through `test/run-browser-smoke.js`,
now performs **442 checks**, captures 34 frames at 512×480 and 1024×960, and reports
zero errors. This was **scripted Chromium gameplay and Canvas inspection, not
an unscripted human playtest**. It used the existing Mornay-ready party checkpoint,
fixture Torches, real DOM keyboard input and authored dungeon geometry/combat.
Controlled encounter RNG selected a Bone Guard; extra encounters were suppressed
while measuring the endurance walk. No combat stats were altered. Both scales
completed the real full-fuel walking budget, nearby unlit conversation, retreat,
lit-area conservation, partial save/load, and a fight returning to exploration.

Original prototype images remain under `Art/qa/darkness-v1/`. Six new
representative Gallery, cave and horror-boundary images plus compact results
are retained under `Art/qa/darkness-v2/`. Suite 364 covers exact lighting scope,
both horror entrances in both movement modes, first/repeat arrival, invalid and
old saves, modal isolation, Gallery threshold controls and all cave fuel saves.
Suite 353 starts with the horror observation already seen so its existing deep
route assertions remain focused on navigation; suite 364 tests the observation.
Suite 51 includes the new boolean in its exact binding snapshot and full
save/load round-trip, with an explicit false default for older saves.
The updated browser expedition crosses Gallery, cave and horror boundaries
through real keys, including the first notice, its save/load and repeat visit. Visual inspection found the lit radius large enough to
read room junctions while preserving unseen edges. The unlit radius supports
nearby footing and conversation but intentionally requires cautious exploration.
Menus, combat and toasts remain readable. The initial settings were retained.
At the current 2-pixel update speed, 250 fuel corresponds to roughly 67 seconds
of uninterrupted 60-update/s walking; this is a calculation, not a timed human
run. Pauses, collisions and normal areas do not shorten that budget. This was initially a useful repeated-exploration allowance for one compact
floor. The larger rollout retains the approved budget; stock up for longer
expeditions. No separate dungeon-wide economy or fuel balance pass was made.

## Quick review route

1. Buy Torches from Calwick's merchant (or Oda at Drenwick's provision counter).
2. Use existing debug Warp → South Ruins — Entrance (`dungeon:entrance`). Walk
   north down the stairs. Observe unlit floor 1 and its small nearby opening.
3. Open field Items, use Torch, close the menu. Explore both sides, talk to Wen,
   open menus, fight normally, and save/load after some walking.
4. Walk north to floor 2; darkness and fuel use continue. For the new boundary,
   warp to Floor 8 (Drowned Chamber), approach either side door, and check the
   first lit-horror notice. Save/load or re-enter: the notice must not repeat.
5. Walk repeated loops on floor 1 to reach the low warning and burnout. Speak
   to Wen unlit, then retreat via the south exit to the daylit entrance.
6. Light a replacement, walk in the hall, then return below: fuel starts falling
   only underground. Visit Sunken Gallery — Stairhead and walk east into its
   dark inner room. Visit the Fen Caverns via Broken Rise and return outside.
   Repeat at native and doubled display size.

For a prepared party, use Story Checkpoints → MQ5 — Mornay Report Ready **before**
lighting a Torch (checkpoints deliberately reset carried light), then the existing
warp destinations above. No new debug checkpoint was necessary.

## Files and limits

Production: `carried-light.js` (owner/render helper), `data.js` (explicit lighting
metadata), `items.js`, `shops.js`, `npcs.js` (item/supply), `input.js`,
`party-field-menu.js` (field use), `combat.js` (field-item exclusion),
`movement.js`, `render.js` (distance/layer integration), `save.js`,
`persistent-party.js`, `bootstrap.js`, `story-checkpoint-lab.js` (persistence/reset),
`validation.js`, `index.html` (validation/load order).

Tests: four updated combat suites (154, 155, 171, 172), new suite 361 and the
browser HTML/JS above. Documentation: this report, `PROJECT_STATUS.md`,
`architecture.md`, and six QA screenshots plus the browser result record.

No line of sight, fog of war, stealth, combat penalty, lantern, spell or global
night cycle. Other dungeons and special scenes remain unchanged. Radial light can show nearby content
through walls by design. The browser checkpoint used an experienced party;
early-game combat difficulty and long-session player preference still warrant
human review. No changes were committed, merged, rebased or pushed by this task.


Expansion-only file changes: `data.js`, `carried-light.js`, `movement.js`,
`save.js`, `validation.js`; tests 51, 353, 361, new 364 and
`test/darkness-browser.js`; this report, `architecture.md`, `PROJECT_STATUS.md`,
and seven QA files in `Art/qa/darkness-v2/`. Other existing dirty work was preserved.
