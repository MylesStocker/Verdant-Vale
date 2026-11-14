# Shingle Underpass — MQ7 expansion verification

Built on the existing dirty `main` checkout. The original Lantern House investigation, nine rooms, cast, history, voluntary departure, private conversation and one-time 175g report remain. After the intake, Orren asks for an escape route for residents who want to leave Neris's influence. This opens a journey east into twenty new dark cave rooms: fourteen on the main course and six optional rooms, with two loops and a deeper spur.

Three physical carts move when the player holds ordinary movement against them along their rails. Two block the main route and one guards an optional branch. There are no hints, tooltips, inspect actions or dialogue explaining pushing. Wheels and rails are the visual cues. All permitted positions are reversible, and positions survive saving. Puzzle rooms do not roll encounters. Torches use the existing lighting system; running out cannot trap the player.

The three new random enemies are Blindstone Crawler, Glasswing Bat and Silt Leech. Hollowback is the new boss, alternating a protective shell, a sweeping attack and an exposed underside. These use shared combat and capability systems, with new programmatic pixel sprites and a cave battle backdrop. The main course becomes quiet after the boss and far exit; optional depths remain inhabited.

The Flame is explicitly prohibited, aggrieved and supremacist. Neris's familiarity with Esla does not become friendship with the party or a faction alliance. Helping residents escape is distinct from endorsing her. Esla rejects her claim to rule; Voss knowingly protects useful connections, and the party acknowledges its limited authority.

## Exact existing-grid changes

Coordinates below are zero based. The full list is [grid-deltas.json](grid-deltas.json).

| Regional map | Row | Column | Before | After |
|---|---:|---:|---|---|
| MAINLAND_C21R0_MAP | 4 | 10 | GRASS (0) | INTERIOR_EXIT (20) |
| MAINLAND_C22R0_MAP | 5 | 9 | GRASS (0) | INTERIOR_EXIT (20) |

The cave crosses beneath the tidal cleft between (21,0) and (22,0). No original Lantern House grids, regional seams, borders or tile IDs change. Twenty discrete 15×16 rooms add 48 directed doors. The original 18 directed doors remain. [Added map metadata](added-metadata.json) records the new maps.

## State and compatibility

`SAVE_VERSION` remains 5. Six defaulted persistent fields record three cart positions, the briefing, passage clearance and supply receipts. `lantern_wins` gains the authenticated Hollowback bit. Cart pressure is transient. Invalid placements and malformed save values fail atomically. Completed pre-expansion quests stay complete; an in-progress stage-5 quest includes the expedition. Completed players can return to Orren for the optional expedition. The reward remains one-time.

`shingle-underpass.js` owns cart collision, movement and drawing. `lantern-house.js` retains quest scenes and doors. Shared encounter metadata controls passage clearance; no regional movement exception or new map alias is introduced. Validation, save guards and shared combat capability registries are updated. Strict inventory tests and generated transition/fingerprint artifacts reflect the added maps and enemies; historical grid fixtures normalize only these two recorded entrance cells.

## Verification

- **305/305 suites pass**, including the expanded original MQ7 suite and six new Shingle Underpass test groups.
- All 45 changed/new JavaScript files pass syntax checks. `git diff --check` passes.
- `validateGameData()`: zero errors, six existing warnings; 1,509 maps and 1,230 regional chunks.
- Transition audit matches its generated artifact: 637 fixed transitions, eight preserved-coordinate transitions, 2,072 edge segments, 42 house doors; reset isolation passes.
- All 1,230 regional grid fingerprints match. All 228,225 exhaustive combat formation preparations pass.
- Automated movement covers both regional presentation modes, all 48 new doors, cart reversal at every rail position, quiet puzzle rooms, all three random fauna, boss victory/defeat retry, Esla absence, one-time supplies and save/load compatibility.
- Separate reachability checks confirm the closed carts block their intended passages until moved.
- Scripted Chromium walkthrough: 6,983 checks, no browser errors, 124 captures at native and 2× scale. Uses real DOM keyboard events, Canvas text measurements and full shared battles. Hollowback takes nine rounds in both checkpoint runs, ending with Lély at 88 HP and Esla at 16 HP.
- Screens visually inspected include the western cave entrance, cart before/after, dialogue, boss and the three-creature battle composition. This is automated browser testing plus screenshot inspection, not a human blind playtest.
- Hash comparison against the pre-task snapshot found no changes to unrelated files.

Machine-readable results: [verification.json](verification.json). Exact task-owned file inventory: [changed-files.json](changed-files.json). Screenshots: [screens](screens/). The inventory distinguishes this expansion from unrelated changes already present on `main`.

## Player review and limitations

1. From an MQ7 checkpoint, finish the intake and speak to Orren, then follow his directions to the isolated cave.
2. Discover how to move the first cart using ordinary movement; judge whether its wheels/rails feel fair without a prompt.
3. Save with a cart moved, reload, reverse it, and try the optional branches with torchlight and without it.
4. Fight the new fauna and Hollowback, then reach the far mouth and return for the political conversation and report.
5. Check whether Neris's hostility, the residents' differing motives and Voss's corruption read clearly without flattening the existing personal history.

The browser quest walkthrough suppresses random encounters for reproducibility; random encounters have separate real-movement tests. Optional rooms use explicit screenshot fixtures in addition to the door/movement tests. Difficulty evidence comes from the authored MQ7 checkpoint, not every possible player build. Hollowback permits withdrawal before engagement; the battle itself uses the existing boss escape lock and can be retried after defeat. Discovery fairness and pacing still benefit from a human playthrough.

All work remains unstaged and uncommitted on `main`. No commit, push or deployment was performed.

## Payment and Root Well follow-up

See [follow-up.md](follow-up.md) for the subsequently requested payment dialogue, optional vision and their verification.
