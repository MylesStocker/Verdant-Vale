# Project Status Checkpoint

Browser JRPG, plain `<script>` tags, no build step. This is a
snapshot, not a full report — see `architecture.md` for how everything
actually fits together.

## Current state

### Chapter Two progression from Mornay

Sorn Work Gear carries affordable upgrades on arrival. Hesta points to Henric upstairs for heavier gear and a curse ward. Venn carries speed and poison protection. See [the shop and job tables](MORNAY_TOWN_PLAN.md#shops-services-and-institutions). Ordinary wandering encounters and the journey to Mornay retain their budgets. Greybank and Lantern House have stronger local leaders and victory bonuses. Job and investigation payments use the existing party reward receipts, with XP only for present, living members. Existing paid stages stay paid under save version 5. No side job or purchase gates either investigation. MQ7 remains the last implemented main report.

After the Greybank report, the South Upper East board lists **The Third Knock** at Fleck House and **One Bell Short** at West Gate. The Story Checkpoint Lab entry **MQ7 — Missing Practitioner Ready** opens this window. The jobs stay available during and after Lantern House. Both use existing residents, a notebook trail and a guarded fight. Observe hints at the scent that draws the Blackbriar Hound and the Reedbinder’s exposed knot without naming either counter. Players can use either tactic from memory. Mavis and Porrin issue one relevant supply each on acceptance. Venn sells replacements.

### 55 × 46 mainland and visual atlas

The [interactive atlas](Art/qa/claude-visual-atlas/overworld-atlas.html)
covers columns −16 through 38 and rows −24 through 21. Four new columns on
each side and five rows at each end extend the fen, western river, wooded
channels, Valmere shore and southern moraine. The initial expansion added 838
scenery screens. The subsequent open-country pass connected 913 previously
scenic screens across the old and new terrain. Ordinary travel reaches 857 of
these. The remaining 56 extend only the sealed bank of the southern reserve.
In total 1,402 screens allow placement. The save format remains version 5.

The Great Fen extends to the northern and western edges. Two timber crossings
in Willow Basin at (−8,−14) and (−8,−12) lead into the western reed beds.
The regional renderer varies tussocks and wet peat by world tile. The existing
two approaches, ferry, Rise encounter and Ridgeback toll still govern travel.
See [the inventory](OVERWORLD_ATLAS.md), [the original bounds test](test/cases/391-outer-mainland.test.js)
and [the terrain and crossing checks](test/cases/392-open-country.test.js).

The [shore and landmark checks](test/cases/393-visible-banks.test.js) cover
the next pass. Banks now read as barriers where the neighbouring map is
scenery. On accessible land, 171 further crossing positions have safe
two-way landings. Existing story barriers and all old walkable cells remain.
Wetwoods pools, Reedbank spurs, shore gravel and the northern water divide
change 1,651 tiles in 65 existing grids. There are 521 revised screen names.
White cotton grass marks the north timber crossing and purple irises the
south one. The Peat-Bed Maw clearing lies in the Southern Reed Beds.

The [narrow-bank checks](test/cases/394-narrow-banks.test.js) cover another
1,269 crossing positions on 603 shared boundaries in both camera modes.
Seven short reed spits add 42 walkable tiles to the western meadow. The
channel beyond remains closed. Pools, trees and rock break up the far west
edge. These changes affect 2,008 cells in 38 grids and preserve all prior
playable footing, screen permissions and story gates.

The [southern terrain checks](test/cases/395-southern-relief.test.js)
cover five wooded pools along Pasture Hollows and a winding ridge with
a wooded saddle in Kettle Country. The 1,528 changed tiles span 39 grids.
All playable footing, exits and encounter locations are unchanged.

The [waterway checks](test/cases/396-waterway-banks.test.js) cover three
stretches of shoreline in the Eastern Fens, Southern Mixed Woods and Upper
Chamberi. The new banks add 50 walkable tiles on existing routes. The
channel and river still separate their banks, and Mornay Threshold and
the inlet opposite remain unchanged. The pass edits 398 cells in 17 grids.

### Chapter 2 playtest follow-up

- The notebook follows Voss’s next assignments, Corvin’s dependency on Heddra
  and Orren’s intake route. The ferry, inns and carts give situational advice.
- Mornay prioritizes active and timely notices and marks paid errands. Sorn
  sells a Dock Sabre. Venn sells the Pilot’s Bangle and Bullet Time.
  Both shops show equipment comparisons.
- Meat Paw has 720 HP and announces its next strike before commands.
  Deep South Ruins encounters thin as the party opens coffers. Both use
  existing progression and save version 5. See `MEAT_PAW_BOUNTY.md`,
  `SOUTH_RUINS_DEPTHS.md` and `test/cases/388-chapter-two-playtest.test.js`.

### Chapter 1 playtest 21–30: Dayoff contracts, vendors and lighthouse

- Davan's letter scene now says he speaks quietly while looking at the letter;
  it never refers to “the player”. Orren at Drenwick Inn explains Thornbacks'
  close-range guard/counter and recommends thrown knives or charges.
- Mault appears at Calwick Inn only on Dayoff. From Day 5 the Calwick board
  advertises his contract and explains his full-time travelling schedule,
  whether or not the player has met him. Existing contract/reward flags remain.
- Nora's Henbane, Jackbane and Trollbane choices offer quantities 1–99, default
  1, using left/right or A/D. Receipts return to stock without another spiel.
- Lighthouse Landing 1's staircase drawer is now a cold wall lamp at (292,208).
  Its concealed Sapper Charge keeps `lighthouse_drawer_looted`; no grid or stair
  changes. Lighthouse payments are **300g** (Supervisor) and **800g** (Polwick).
- Mirethyst uses a reusable grey-haired old-woman sprite and casually dismisses
  the silt hags. Overt uncanny/immunity hints were removed; tea, bangle and
  vault encounters remain unchanged.
- Active Pale Sentry recovers **30 HP per elapsed day**, capped at 500; dead or
  completed Sentries never revive. Loading a saved day does not heal it.
- Oda already sold Torches for 5g; her sales dialogue now explicitly advertises
  them. Her store remains closed on Dayoff.
- The initial Struck Entry note is shortened to Heddra at Sedge Hollow and
  Iswen on Mornay's lower western waterfront, preserving their actual locations.

Focused suite 381 exercises actual input for Mault, quantities and the lamp;
rest/save behavior, rendering purity and dialogue/notes are also checked. Suites
36, 106, 140, 325 and 334 retain their lifecycle assertions with the new reward/recovery
amounts, added Thornback advice and concise notebook directions. Automated Chrome keyboard checks and inspected 512×480 / pixel-doubled
1024×960 captures cover the inn, Nora, lamp, Mirethyst, Thornback advice and Oda.
These are automated browser checks, not a human playthrough.

Verification: the completed full run exercised **317 suites**: **315 passed**;
the remaining two expected the former long notebook sentence and Orren's old
page count. Those content expectations were updated; suites **36 and 334** and
the new **381** all pass on the final rerun. No unresolved assertion failures
remain. An earlier full-run attempt exited with Node status 139; suite 150,
where it stopped, passed independently and in the completed rerun. **24**
batch JavaScript files pass syntax checks; validation reports **0 errors / 6
unchanged warnings**. All **1,692** regional fingerprints match, and the
transition artifact matches read-only. No artifacts were regenerated, no map
grids or save fields changed, and `SAVE_VERSION` remains **5**. Diff checks are
clean. All **1,736** files outside this batch retain their starting hashes.

Manual follow-up: visit Mault on Day 5 and a workday; buy/cancel several reagent
quantities; inspect the landing lamp; claim either lighthouse payment; visit
Mirethyst; injure/escape the Sentry, rest and return; buy Oda's torch.

Batch file scope (all left unstaged): `combat.js`,
`content/interactions/calwick-interactions.js`,
`content/interactions/drenwick-interior-interactions.js`,
`content/interactions/thornmere-wilds-interactions.js`,
`content/maps/thornmere-wilds-maps.js`,
`content/npcs/drenwick-interior-npcs.js`,
`content/npcs/thornmere-wilds-npcs.js`, `input.js`, `interactions.js`, `npcs.js`,
`persistent-party.js`, `quests.js`, `render-entities.js`, `render-interiors.js`,
`shops.js`, `state.js`, `struck-entry.js`, `validation.js`,
`test/cases/36-flag-dependent-dialogue.test.js`,
`test/cases/106-thornmere-lighthouse-dual-quests.test.js`,
`test/cases/140-combat-persistence-and-handoffs.test.js`,
`test/cases/325-fine-needlework.test.js`,
`test/cases/334-struck-entry-navigation.test.js`,
`test/cases/381-playtest-vendors-and-dayoff.test.js`, `architecture.md`, and this
status file. Other existing dirty files are outside this batch.

### Chapter 1 playtest: item advice, torch relighting and ruins actions

Damage-item labels now describe one/all targets and damage type without numeric
damage. Esla at the Calwick office offers Talk / Ask About Item: item advice is
repeatable, inventory-derived and separate from story dialogue, including Polwick
outcomes. Inn conversations no longer append unsolicited Fen Mask advice.

Leaving darkness or Shade Wraith's Snuff extinguishes the torch; re-entry leaves
it unlit. Items provides Relight Torch at a cost of 20 remaining fuel, while fresh
torches retain 250. The optional `lit` field in the existing v5 light record keeps
unlit saves unlit; old two-field records load compatibly. Both uncommon ruins
actions use the approved **15% per enemy turn**: Snuff replaces damage; Bone
Guard's Throw Bone deals 10–20 piercing damage with ordinary evasion. Shared
round/replay validation owns mechanics, the world adapter alone owns torch
extinction, and procedural effects are read-only. Solo ruins encounters now use
the established canonical engine when their pool includes these capabilities.

Schilling's notebook title is Missing “Person”. The fort assignment concerns a
known disused fort, strange night fires and missing nearby shipments. Ascending
Sluice 3→2 lands at (400,368), facing down, outside the secret corridor; the
ordinary west aisle remains open. No grids, encounter weights or rewards changed.
Suites 379–380 cover input, relight/save lifecycle, voluntary advice, stairs,
15% boundaries, armour/evasion, authenticated replay and story-light isolation.

#### Active playtest pass file scope

Final verification: **316/316** regression suites pass; **55** changed/new
JavaScript files pass `node --check`; `validateGameData()` reports zero errors
and the same six pre-existing warnings. All **1,692** regional fingerprints
match. Transition audit matches its regenerated artifact; `SAVE_VERSION` stays
**5**. `git diff --check` and conflict-marker searches are clean. Automated
Chrome input checks cover Esla choices, torch exit/re-entry/relight, both enemy
effects and the Sluice return. Native and nearest-neighbour 2× captures were
visually inspected; this is automated browser evidence, not a human playthrough.

Suggested human walkthrough: talk to Merta before soup; push against farmhouse
beds/tables and read the solid Drenwick desk; compare early Wisp/Hound fights;
ask Esla about an item separately from Polwick; leave/re-enter darkness and
relight; encounter Bone Guard/Wraith; ascend from Sluice 3 without entering the
secret corridor. Historical combat fixtures retain their original arithmetic;
new live-data tests cover the changed stats and actions. No terrain cells,
encounter weights, story rewards or permanent dialogue flags changed in this pass.
The hidden Northern Road pickup alone changes from Potion to Sapper Charge,
retaining its existing save-facing pickup ID.

All changes remain unstaged and uncommitted on `main`; pre-existing estate,
geography and animation work is preserved. No grid fingerprints changed. The
transition artifact was regenerated only for Sluice 3→2's landing and escape directions.

Runtime: `canonical-party-combat.js`, `carried-light.js`, `combat.js`, `content/interactions/calwick-interactions.js`, `content/interactions/drenwick-interior-interactions.js`, `content/npcs/calwick-npcs.js`, `content/npcs/drenwick-interior-npcs.js`, `data.js`, `enemy-capabilities.js`, `input.js`, `maps.js`, `movement.js`, `npcs.js`, `party-field-menu.js`, `quests.js`, `render-entities.js`, `render-interiors.js`, `render-party-battle.js`, `render-ui.js`, `state.js`, `world-transitions.js`.

Tests and fixtures: `test/cases/124-small-meaningful-polish.test.js`, `test/cases/14-cabinet-case-weight-quest.test.js`, `test/cases/145-formation-state-initialization.test.js`, `test/cases/146-formation-basic-attack-resolver.test.js`, `test/cases/147-formation-event-playback.test.js`, `test/cases/148-formation-session-controller.test.js`, `test/cases/150-formation-combat-input.test.js`, `test/cases/154-formation-command-rounds.test.js`, `test/cases/155-formation-four-command-integration.test.js`, `test/cases/157-void-shard-consumable.test.js`, `test/cases/160-drenwick-observer-concern.test.js`, `test/cases/166-party-combat-lab-adapter.test.js`, `test/cases/179-mq5-esla-recruitment.test.js`, `test/cases/186-enemy-capability-migration.test.js`, `test/cases/187-brace-capability-party-combat.test.js`, `test/cases/188-status-specials-party-combat.test.js`, `test/cases/195-mq5-esla-walk-and-dialogue-style.test.js`, `test/cases/197-singleton-enemy-party-layout.test.js`, `test/cases/201-travellers-rise-campsite.test.js`, `test/cases/207-travellers-rise-campfire-night.test.js`, `test/cases/27-post-fort-rest-week.test.js`, `test/cases/271-early-playtest-content.test.js`, `test/cases/274-hollis-soup.test.js`, `test/cases/275-esla-words-style.test.js`, `test/cases/28-sluice-sealed-room.test.js`, `test/cases/361-carried-light.test.js`, `test/cases/377-dialogue-narration-colour.test.js`, `test/cases/378-chapter-one-playtest.test.js`, `test/cases/379-playtest-items-light-and-stairs.test.js`, `test/cases/380-ruins-enemy-actions.test.js`, `test/cases/52-stable-persistence-ids.test.js`, `test/cases/55-drenwick-content-pass.test.js`, `test/fixtures/historical-combat-context.js`, `test/fixtures/world-border-history.js`.

Documentation and generated evidence: `DARKNESS_TORCH_PROTOTYPE.md`, `ENEMY_CAPABILITY_AUDIT.md`, `PROJECT_STATUS.md`, `architecture.md`, `test/transition-audit-output.json`.

### Chapter 1 playtest: early encounters and household/office interactions

Merta now greets the player before opening the existing soup choice; healing,
status cures and post-soup wording are unchanged. Hollis’s and Wrenna’s drawn
tables/beds and the Drenwick reference desk now use solid overlay bounds without
changing room grids or artwork. The reference interaction is aligned to that desk
and titled “Reference Desk.” Existing tile-based farmhouse furniture stays solid.
Veth, Holt and Sable lead with concern about their two missing colleagues, including
before MQ4 and on Dayoff; private body discovery still does not inform the office.

Early Marsh Wisp/Briar Hound and sluice-top Wisp stats now target 2–3 ordinary
landed Bronze Knife hits at level 1, and deal more than 1 damage against issued
Leather Armor. Normal Wisp/Hound variants follow the same target; the Hound hits
harder than the Wisp and remains less durable than the Stone Crawler. Sluice Slime
is the low-damage exception. Damage arithmetic, encounter pools and rewards are
unchanged. The Northern Road hidden sparkle grants Sapper Charge, retaining
`pickup_map_n1_hollow_potion` internally for collected-save compatibility.
Test 378 covers movement controls, desk interaction, first-visit knowledge,
starter-equipment damage ranges and one-time pickup persistence. SAVE_VERSION is 5.

### Dialogue speech and stage directions

The dialogue renderer now separates spoken text from narration with colour runs.
Speech keeps its existing colour (including Esla's green); actions outside quotes
and explicit narration pages are grey, with a darker grey on Sera's light panel.
Quote context survives wrapping and page breaks. Unquoted named speech remains
supported, and the white-field cutaway presentation, wording, callbacks and save
format are unchanged. Test 377 covers the shared speech/narration presentation.
Visible chests also no longer carry an overhead "Chest" label; their SPACE prompt
and reward interactions remain intact.

### Mornay equipment and guarded discovery rewards

Sorn now adds Riveted Cutlass (+11 ATK, 420g), Quilted Coat (+7 DEF,
340g) and Braced Buckler (+5 DEF, 280g); Venn adds Hauler’s Bangle
(+7 SPD, 450g). These improve ordinary early gear without surpassing Esla’s
weapon/coat/shield. Her bangle choice gains 2 SPD but loses her equipped poison
ward; the party equip target screen now previews stats and ward changes.
The Crooked Oar also sells repeatable 8g Mushroom Wine.

Four existing wilderness sites now vary their rewards: the wicker-case gremlin
trades one cup/bottle of wine for Wraithband; the river parcel’s three-symbol
lock opens to Void Shard; the toad bundle grants Bullet Time; the logging tin
grants Sapper Charge. Battle groups/safe alternatives and the hidden woodland
cache remain intact. Wrong lock attempts and missing wine are freely retryable;
all collection uses existing pickup IDs and version-5 saves. Collected old sites
remain collected with their original inventory rewards. MQ4’s highest report
praise now acknowledges exceeding the cautious briefing. No MQ7/story expansion,
map geometry, NPC schedules, encounter tuning or save-schema changes.

Focused suites 349, 362 and 363 cover rewards, purchases/resale, equipment
tradeoffs, retries, stale callbacks and save/load. The updated isolated browser
fixture covers both regional presentations at native/2x size and captures the
new dialogue, puzzle choices, stock and equipment preview: 586 Chromium checks
passed with 39 captures; selected final captures were visually inspected. Full
regression: 299/299 suites passed. Validation: zero errors/six existing warnings;
syntax and diff checks pass. No new artwork.
Changes remain unstaged and uncommitted; earlier local work is preserved.

### Expanded dungeon darkness and Torch lighting

Darkness now covers South Ruins floors 1–8 plus floor-3 side rooms (16 maps),
the 24 inner Sunken Gallery rooms, and all three existing Fen Caverns. Both
entrance halls stay lit. The horror passages beyond the Drowned Chamber and
all later distorted depths retain normal presentation. One saved first-arrival
message notes their inexplicable light, without explaining it or moving a quest.
The validated boolean defaults false in older v5 saves and resets at checkpoints.
Torches still cost 5g, show a five-tile opening and last 250 tiles of successful
walking; unlit radius remains 1.5 tiles. No geography, encounters or camera edits.
Focused checks and 442 scripted Chromium checks at native/2× pass. All 1,318 grids
match the task-start snapshot; 1,059 fingerprints and the transition artifact
match unchanged. Full regression: 300/300 suites pass. Validation has zero errors
and six existing warnings; all 41 changed/new JavaScript syntax checks and diff
checks pass. SAVE_VERSION remains 5. Unstaged/uncommitted for review.
See `DARKNESS_TORCH_PROTOTYPE.md` and `Art/qa/darkness-v2/`.

### Mornay calendar opportunities and Dayoff supper

Mornay public shops, school and offices now close on Dayoff; continuous services
and all return doors remain available. Existing Vessa, Enna and Hessa run a
Dayoff-offered, 60g supper-request sidequest, completable on later workdays.
A defaulted v5 stage prevents repeat payment. Five existing residents now offer
one-time activities: early finds through Days 10/14 and later unlocks from Days
16/21/26. A second v5 binding tracks five claim bits; the board gives dates and
locations. No new NPCs, grids, item definitions or MainQuest changes. See
MORNAY_CALENDAR.md for rewards, locations and review evidence. Verification:
296/296 full suites; 1,891 scripted Chromium checks at native/2×; zero validation
errors; transition artifact and all regional fingerprints match. Uncommitted.

### Meat Paw — optional post-MQ7 bounty

The Mornay board posts a 5000g bear removal after MQ7 completion. Walking into
the narrow southwest grass at (27,3) triggers an exclusive emergence and a
no-escape canonical battle. Paw/Claw use maximum-HP damage with 50/100 floors;
Pounce fells one target. Normal evasion applies. One defaulted v5 bounty stage
records acceptance, authenticated victory and payment. No geographic edits.
See [MEAT_PAW_BOUNTY.md](MEAT_PAW_BOUNTY.md) for mechanics and review evidence.

### MQ7 — The Missing Practitioner

The common-room cabinet at Lantern House now holds the optional Flame credo
**NEVER FORGET · NEVER FORGIVE**, reproduced in full in `LORE.md`. Its four
truths and eightfold path use ordinary paginated reading, explicitly attributed
to the Unshackled Flame. Reading is repeatable and grants no item, reward, flag
or quest progress; existing MQ7 progression and Esla requirements are unchanged.
Creed verification: 306/306 regression suites and 7,307 scripted Chromium checks
at native/2× pass, including complete text pagination and cabinet access. Title
and attribution captures were visually inspected. Validation: zero errors/six
existing warnings; syntax and diff checks pass. No grids, geographic artifacts
or save fields changed; SAVE_VERSION remains 5. Unstaged/uncommitted.

MQ7 keeps its original nine-room Lantern House investigation and adds the twenty-room Shingle Underpass after the water intake. Orren asks for a safe route for residents who want to leave. The cave connects the unused headland at (21,0) to the opposite shore at (22,0), with two returning branches, an optional supply spur and a service shortcut after the boss.

Three rail-bound handcarts respond to sustained ordinary movement, without a tooltip, interaction prompt or spoken solution. Their positions persist through six new defaulted v5 bindings covering carts, expedition briefing/completion and cave supplies. Older completed MQ7 saves remain complete. Darkness uses the existing torch system. Three new random enemies and the Hollowback boss use shared combat; the main passage becomes encounter-free once the far mouth is reached, while optional depths remain dangerous.

Neris supports the prohibited, supremacist Unshackled Flame. Her selective welcome is strained and controlling. Esla rejects her politics; helping residents leave does not endorse the house. Voss knowingly shelters its useful connections. Existing history, private conversation, 175g payment and MQ7 identity remain.

Only two additional regional cells change, both grass to entrance markers; no regional seams, borders, camera policies or tile IDs change. See [the expansion walkthrough](MQ7_MISSING_PRACTITIONER.md) and [current verification evidence](Art/qa/shingle-underpass/README.md). Work remains unstaged and uncommitted.


### South Ruins — post-MQ6 exploration

Six deeper floors now open after Greybank Mill's paid report. The entrance is
in West Passage, Deeper at (6,11), reached through the original South Ruins.
Thirty-five main rooms span three columns per floor, with one descent per floor
and a small final treasure vault. Six distorted variants of existing horror
enemies have 240–720 HP; three saved coffers reward floors two, four and six.
Existing ruins, camera, overworld and save version are preserved. See
[SOUTH_RUINS_DEPTHS.md](SOUTH_RUINS_DEPTHS.md) for rewards, ownership and playtest route.
Verification: 289/289 full suites, 639 automated Chromium checks at native/2×,
zero validation errors, matching transition audit and all 1059 regional fingerprints.

### MQ6 — The Greybank Mill

Implemented after the completed MQ5 audience: a separate deliberate conversation
with Marit Voss offers a 150g commission. Acceptance activates MainQuest 6;
turn-in completes its own stage and pays once, without starting MQ7. One marker
at chunk (21,7), local (10,7), leads to six connected mill maps. Tent search
introduces Brenna and exactly two supporters, granting access without recruitment
or combat. Four required shared-engine encounters expose withheld public relief
grain, unpaid workers and Voss's distribution interest; a fifth optional fight
guards ordinary supplies. A mandatory two-page white vision returns to the exact
scene once. Solo Fine Needlework absence and Esla's green dialogue remain valid.

The southern river is named CHAMBERI RIVER; no drainage, canal, structural seam,
camera or progression boundary changes. Four registry bindings retain SAVE_VERSION
5. See [implementation, full dialogue and review walkthrough](MQ6_GREYBANK_MILL.md)
and [verification evidence](Art/qa/greybank/README.md). Work remains uncommitted.

### MQ5 — Request for Assistance

Lély can now finish MQ5 by reporting to existing Regional Magistrate Marit Voss
in Mornay’s Regional IJC Office. Voss receives the signed request and firsthand
account, acknowledges Dreyfuss’s death and Garrick’s disappearance, and promises
no personnel or timetable. Completion is the single registered lexical
`mq5_report_delivered` flag; `MainQuest` stays 5 and no next mission starts.
The journal records delivery instead of continuing to direct it. Esla appears
beside Lély when available and speaks on her own green pages; Fine Needlework
absence, cargo and return location survive a solo audience. No rewards, time,
resources, party changes, terrain or travel restrictions are introduced.

The Story Checkpoint Lab now offers **MQ5 — Mornay Report Ready**, using the
existing recruitment/resource profiles and a coherent completed road/camp state.
It changes the live session only. SAVE_VERSION remains 5; older version-5 saves
without the new flag default to undelivered. Report-specific office followups
no longer impose the obsolete certificate/copy loop; the existing Serpentsmoke
shop tip remains. See [full dialogue, ownership and walkthrough](MQ5_MORNAY_REPORT.md).
Verification: 286/286 regression suites, 12 focused lifecycle checks, 567 automated
Chromium checks at native/2× scale, 26 JavaScript syntax checks; validation zero
errors/six existing warnings. This increment is left unstaged and uncommitted
for review.

### Expanded-wilderness discoveries

Ten examinable sparkles now mark six supply finds, three optional risk/reward
encounters and a hidden woodland cache. The cache at world (24,2) lies behind
existing tree-looking WORLD_HOLLOW tiles, with a repeatable bootmark clue.
Safe choices resolve their site for a smaller reward; leaving, escaping or
losing preserves it. Shared authenticated combat handles all three fights,
including solo Lély. Stable pickup IDs preserve completion without new save
fields or a version change. Six terrain cells change; no seams/cameras or
progression boundaries change. Final verification: 285/285 regression suites,
543 automated browser checks, 13 JavaScript syntax checks; validation 0 errors
and 6 existing warnings, fingerprints and transition audit pass. Left uncommitted.
See [locations, exact deltas and review](Art/qa/wilderness-discoveries/README.md).

### Broken Rise and Fen Caverns

The missing overworld chunk (3,-1) now contains a ruined wooded rise above the
reservoir. Three traversable cave chambers connect its stair at local (8,4) to
Blackwater Flats, chunk (-3,-14), local (7,2). The rise has closed surface borders;
existing early-game routes, cameras and progression barriers stay unchanged.
Four old terrain cells change at the northern opening; the former opening at
(3,-9) is restored to its original trees and grass. No new tiles, enemies,
items, quests, state fields or save-version change. Both cave ends are usable;
all new locations support save/load. This is a quiet exploration branch.
See [terrain deltas, screenshots and verification](Art/qa/fen-caverns/README.md).
Final verification: 284/284 suites, 559 automated browser checks, 47 JavaScript
syntax checks; validation zero errors/six existing warnings. All 1059 fingerprints
and the regenerated transition audit verify. Left unstaged/uncommitted on main.


### Optional wilderness dreams

Five one-time walking visions are authored for Shingle Shore, Great Fen,
River Lowlands, Southern Mixed Woods and Pasture Hollows. They reuse the white
dream map and exact-return gateway, with Esla's conditional check-in afterward.
No terrain, camera, route, reward or quest progression changes. Five independent
seen flags use existing version-5 save bindings; older saves default them false.
See [sites, full writing and walkthrough](Art/qa/wilderness-dreams/README.md).

Focused suite 347 passes in continuous and legacy modes, solo and with Esla.
Automated Chromium: 103 checks at native/2× scale. Save version remains 5.
Full regression: 283/283 pass. Validation: zero errors, six existing warnings.
Syntax checks, transition audit and regional fingerprint verification pass.
Changes remain unstaged/uncommitted; prior Rocky Beach work is preserved.


### Rocky Beach — Valmere

New terrain ID 134 covers 603 existing walkable cells across 23 shoreline
chunks. Roads, water, trees, camera settings, entrances, metadata and seams
remain unchanged. A registered standing-terrain encounter profile selects
Shingleback Crab (Brace) or Storm Gull (steal-and-flee), each with animated
programmatic graphics and Observe text. All inland pools and rare overrides
remain unchanged. No new persistent state; SAVE_VERSION remains 5.
See [the exact terrain delta and review](Art/qa/rocky-beach/README.md).

Verification: 282/282 regression suites pass, including new suites 345/346;
59 automated Chromium checks pass at native/2× scale. All 30 changed JavaScript
files pass syntax checks. Validation: zero errors, six existing warnings. The
transition audit matches without regeneration; all 1058 fingerprints verify
(23 intentionally updated). Diff/conflict checks pass.
Changes are unstaged/uncommitted on main; nothing pushed.

### Grounded Sera/Liora battle presentation

Both Bethany fights now crop the existing background to its clear floor, stage
Sera/Liora left and beetles right, and draw contact shadows at planted feet.
The existing three-frame beetle animation runs in battle with offset timing;
defeated beetles stop moving. Target cursors and Resonance effects follow the
new positions. No image assets, stats, combat rules, rewards, retries, carryover,
quest progression, map geometry or saves change. SAVE_VERSION remains 5.
The presentation clock is session-only and does not enter combat history.
Final verification: 268/268 regression suites pass; all seven changed/new JS
files pass syntax checks; validation reports zero errors and six unchanged
warnings; `git diff --check` passes. Automated Chromium review passes 276
assertions at native/2× scale. Suite 276 now excludes only the ambient clock
from its held-event equality check, while requiring the clock to advance and
preserving every damage, history, Strain, target and exact-duration assertion.
Work remains unstaged/uncommitted on `main`; nothing merged or pushed.
Automated browser checks exercise both fights and the ending at native/2× scale;
this is controlled browser automation, not a manual playthrough.
Playtest via **DEV: Story Checkpoint Lab → Sera/Liora — Breakfast Battle**:
watch the idle poses, target each beetle, win through to the flour-bin fight,
and check Eclipse and the defeated poses.

This increment changes `render-battle.js`, `render-party-battle.js`,
`sera-liora-breakfast-battle.js`, `test/cases/267-breakfast-story-battle.test.js`,
`test/cases/276-offensive-resonance-visuals.test.js`,
`test/cases/332-bethany-grounded-battles.test.js`,
`test/beetle-grounding-browser.html`, `test/beetle-grounding-browser.js`,
`architecture.md` and this file. Existing unrelated changes are retained.
The shared story adapter, combat engine, enemy definitions and character builds
are unchanged. No geographic audit artifacts require regeneration.

### Two Jorans — optional watchhouse case

Anric offers a local mistaken-record case at the South Mornay Watchhouse.
Interview Beck, Perris at the Old Fort, and Varda and Alden at Fen Warehouse;
return the four accounts to Anric for 500 gold and 3,400 XP. Beck is released and gives his supply key at
the fort. The locked box yields five existing Sapper Charges exactly once.
Esla contributes only when available. MQ5 and party membership stay unchanged.
Two default-zero quest bindings use the existing version-5 save contract.
See `MORNAY_TWO_JORANS_PLAN.md` for the case, state rules and verification.
Final checks: 267/267 regression suites, zero validation errors (six unchanged
warnings), matching read-only transition audit, and 101 automated Chromium
checks at native/2× scale. No geographic artifact regeneration.

### Reedbank river wrestling

Overworld `(22,3)` now leads to Reedbank: seven homestead facades, three mushroom
plots, seven residents, a provisions shop and repeatable river-wrestling bouts.
Practice is free; paid bouts stake 10g and return 20g on victory. Real-time
footwork, bracing, grips, shoves, breaks and throws use transient sport state.
First shoulders to water wins; no strikes or party combat-state changes.
The existing save schema remains version 5. See `RIVER_WRESTLING_PLAN.md` for
controls, map deltas, ownership, tests and the walkthrough. Verification:
265/265 regression suites pass, validation has zero errors and the six existing
warnings, and native/2× automated browser win/loss/navigation checks pass.

### Fine Needlework — optional Mornay delivery

Chuggie in Wold's Gate Inn offers a protected parcel only for the existing
spared-and-concealed Polwick alliance. Esla objects visibly, then waits at Ledger
House if Lély accepts. Delivery pays 1,500g once; withdrawal pays nothing and can
be retried after reunion. Completed delivery cannot be repeated. Neither path
advances MQ5. Parcel contents remain unspecified.

Persistent-party availability now separates recruited history from active travel.
Esla's exact record survives the solo journey, including injury, equipment,
progression and statuses. Active combat, XP, menus, care, rest and defeat recovery
exclude her. The optional v5 absence data and ordinary quest-stage binding are
cross-validated with cargo before save/load writers. Existing v5 saves default to
no absence/unstarted quest; SAVE_VERSION remains 5. No maps, encounter tables,
camera policies or geographic artifacts change. Detailed contract, dialogue and
verification are recorded in `MORNAY_FINE_NEEDLEWORK_PLAN.md`.

Verification: 262/262 regression suites pass; validation has zero errors and the
six existing warnings. Real Chromium local interaction/departure/reunion checks
pass at native and 2× sizes, and all 24 dialogue pages fit measured Canvas bounds.
This is automated browser coverage, not a manual wilderness round trip.


### Runtime maintenance follow-up

Shared travel/story ownership checks close direct combat-entry bypasses.
Ordinary reward history is bounded by retaining its latest ordinal receipt, with
separate story receipts preserved and existing v5 histories accepted. Quickbloom
rendering is read-only; Quickbloom and ferry duration now use elapsed presentation
time. Enemy catalog registration is extracted unchanged from combat.js.

Transition verification now requires a committed placement and exercises school
stairs through movement; its CLI is read-only unless `--write` is explicit.
Dead migration execution is removed. Test discovery rejects duplicate numbers;
the former duplicate house/cat test is now 252. Headless Canvas rejects unknown
methods, and an isolated real-Chromium smoke runner checks Canvas text/layout,
speaker styling and travel at native/2× display sizes. Reviewed validation
warnings remain visible and are guarded against new unreviewed warnings.

Verification: 216/216 discovered suites pass, including the 74,409-case immutable
formation matrix. Validation reports zero errors and the 12 reviewed warnings;
all 115 regional fingerprints match. Read-only transition verification covers
234 maps, 308 fixed transitions, eight preserved-coordinate routes, 240 edge
segments and 42 house doors. Its generated report changes only four school-stair
probe strings, with identical destinations/topology. All five historical combat
capture digests match. Real headless Chromium smoke passes at native/2× display
sizes; this is automated coverage, not a manual playthrough.

These changes introduce no new gameplay content, balance, geographic grids or
save fields. The combat monolith still contains execution controllers; this pass
extracts its catalog only. Bespoke art for generic enemies remains deferred.


### Five manual save slots

The field menu's Save Game and Load Game commands show five slots. The original
browser save is Slot 1. Occupied slots require an explicit Yes to overwrite.
Mercury Lake uses the same slots from its pause screen. Existing save restrictions,
the Sudden Spots warning and the version-5 payload are unchanged. Test 400 covers
slot isolation, load and overwrite controls, storage failures and gallery saves.

### Save and runtime failure hardening

Load now preflights registry-derived quest value types and non-quest world
values before any live writer. Unknown inventory items or unsupported instance
fields reject atomically, while supported stale metadata rehydrates from the
current item registry. No inventory capacity, map dimensions or quest-stage
maxima are hard-coded. Existing quest/location invariants and restoration
exceptions remain authoritative.

Browser storage failures return safe results and display menu feedback without
losing the existing save. Unexpected update/render failures retain the first
exception, freeze gameplay and save/load, and present a reload diagnostic rather
than silently stopping the frame loop or retrying partial actions. This latch
and menu results are transient; SAVE_VERSION and payload remain unchanged.
Suite 251 covers these boundaries. Test 33 replaces its obsolete unknown-item
acceptance expectation with atomic rejection while retaining stale registered
metadata, key-item and equipment restoration coverage. Test 63 now uses the
authored string Voss outcome instead of an invalid numeric sentinel; its complete
location round-trip and rejection coverage remains. No gameplay content,
geography, combat formulas or normal rendering is changed.


### MQ5 and Eastern Fens content integration

The MQ5 presentation/ambush and geographic bridge are integrated with seven
Eastern Fens templates and 32 weighted records (16 compositions, two weight
tables). Case 200 now exercises all 32 through the real geographic selector and
canonical entry for each of one, two and three members, preserving content
assertions. The integrated route now enables exactly 22 chunks: 11 easy and
11 hard; the Rise, campsite and six peninsula chunks remain encounter-disabled.
The registry contains 70 templates:
52 ordinary, 12 token-owned canonical scripted and six pre-recruitment legacy.
Case 191 covers 74,409 immutable ordinary preparations. The seven new templates
retain their authored generic sprites; validation includes those seven warnings
and the intentional unrouted-pool warning in addition to the established four.
The reviewed moraine, bog, drainage, Valmere and peninsula geography is retained.
Only the three documented Rise cells change in the final natural-choke fix.
Mornay has 17 enterable exterior areas behind two paired land gates; the
population-and-services MVP below fills that approved skeleton. Its upper four
overworld marker cells remain solid. SAVE_VERSION is
5; main's approved
column-11/right-facing Esla walk is retained.

### Mornay exterior skeleton

Mornay is registered through the existing legacy-town authorities as 17
fixed-screen 16×15 exteriors: four South, eight Middle, four west-offset North
and Old Fort Mornay at the northwestern tip. A single layout registry supplies
the exact irregular adjacency graph and descriptive IDs. Both southern gates
reach every exterior; every internal transition is reciprocal and lands on a
walkable street. Exposed edges use visible walls, dense building fabric or
Valmere water. The denser Middle cross streets, older North harbour ward,
southern yards and weathered fort establish topology and reserved footprints.
The population MVP adds the ordinary public doors and residents described below.

The regional crown is now a 2×3 marker: upper cells `(7,1)`, `(8,1)`, `(7,2)`
and `(8,2)` are solid; `(7,3)` enters `MORNAY_WEST_GATE_MAP` and `(8,3)` enters
`MORNAY_EAST_GATE_MAP`. Each gate returns one tile south of its corresponding marker, to `(7,4)` or
`(8,4)`, facing down. Controller suite 300 covers continued departure, deliberate
re-entry, gate save/load and debug arrival in both regional presentations.
Mornay uses legacy town rendering, permits ordinary field saves, disables
encounters and adds one West Gate debug warp. Its visually reserved ferry and
story-ship berths are inert. Mornay Island, ferry operation, ships, quests and
further story progression remain deferred; interiors, NPCs, shops and services
are implemented in the population MVP below.

Historical skeleton verification: focused case 218 passed with the 213/213 regression
suite. `validateGameData()` checks 234 maps with 0 errors and the same 12
warnings. All 115 regional fingerprints pass; only the intentionally edited
Town Approach crown hash changes, to
`a3c35824f82f349a588c0e7746cb95b7f880945c22b2546517b0094fbc8fd074`.
The generated transition audit passes 308 fixed destinations, 8 preserved-
coordinate transitions, 240 edge segments and 42 house doors. SAVE_VERSION is
5 and historical combat compatibility suites remain green.

### Geographic formation bridge (review increment)

Approved MQ5 dialogue/Tomas/Quickbloom presentation, the Travellers’ Rise ambush
and its mandatory eastward-exit reachability gate were checkpointed as
`5a37beecc6b107f36ab8aeeae2daf90fd42ec853` after 198/198 suites and unchanged
historical captures/artifacts. The gate preserves local exploration and inert
loading while preventing an unresolved ambush from being bypassed toward Mornay.

The canonical geographic starter now validates whole tables and actual candidate
formations before RNG, selects exactly once through `encounterFormations`, resolves
ordered registry IDs and installs one complete enemy side. Flat pools retain their
selection mapping. Weighted immutable `{id, enemies, weight}` records support
one to three enemies and duplicates. Donkey and generated 23 replace the whole
selection, in that order; the last successful override wins. Existing eligibility,
probabilities, generation order and cooldown/finalization behavior remain intact.
Suite 194 adds 23 deterministic bridge checks without using the 200+ content range.
Final verification: 199/199 suites, including 48,642 immutable formation
preparations; 0 data errors and 4 established warnings; 115/115 fingerprints;
read-only transition audit matches the tracked artifact; all five historical
capture digests unchanged. SAVE_VERSION remains 5. No browser test was performed.

**Claude handoff:** once merged to main through a separately authorized integration,
Claude can author weighted pools/map assignments without changing combat entry.
Formation weights, geographic assignment, rates and map permissions remain Claude's
scope. No Eastern Fens random content or encounter permission was added here.
No pool, grid, transition, fingerprint, enemy definition or SAVE_VERSION change.

### Canonical party completion policy — Pass 6 (uncommitted)

Pass 5 checkpoint: `4512eabc75d4a194e72f14ce98589822e6e4d59a` (verified 190/190).
Full XP now goes to every living terminal member; Fallen members receive none
and remain at zero after victory. Shared rewards stay once per defeated instance.
Independent multi-level notices precede existing story aftermath. No-survivor
defeat wins terminal ties and recovers every member once under existing policy.
Fallen Lely remains operational in the field with a living companion. Stable
all-Fallen saves reject atomically; existing rest/treatment restores Lely, while
items and Quickbloom cannot revive. Takomo uses the existing generic party sprite.
Case 191 exhausts 48,642 dry formation preparations plus 132 installations and
simulates actual MQ1–MQ5 callbacks, Receiver, recruitment, backtracking battle,
Fallen field/save/ferry and full-party recovery. See `CANONICAL_PARTY_COMBAT.md`
for ownership, cleanup, route totals and the manual checklist. No new content,
geography, save fields, version increment or browser-testing claim. Verification:
191/191 suites, 25 new checks, 0 data errors / 4 established warnings, 107/107
fingerprints, read-only transition audit and all five historical capture digests
unchanged. All 14 changed/new JavaScript syntax checks and diff checks pass.

### Scripted canonical-party encounter migration — Pass 5

Pass 4C is checkpointed at `f2ed970fe6990fbafe66346ce5aefce03f6cb6a5`.
Pass 5 adds one authenticated story-lifecycle owner around the existing canonical
party engine. The post-MQ5 routes for Briar Warden, Pale Sentry, Rainfish, Takomo,
Den Wraith, Kolm, Wrongteeth, Lensweb Spider and Mimic Potion now accept one to
three canonical members. Mulholland, the Mire Toad spawning chain and the trapped
Drowned use the same boundary. Pre-recruitment calls still use their existing
singleton implementation.

The fort guard/Polwick/Essa chain and Receiver/Caller/Keeper Formation are proven
pre-recruitment requirements and remain isolated. The capability inventory is 54
mechanically supported templates, with nine requiring an authenticated story
token and six retained on pre-MQ5 legacy owners. Entry dry-runs the complete
canonical preparation before choices/callbacks commit activation state. Outcomes
write story flags, persistent Sentry HP, wagers, guaranteed rewards and chain
callbacks exactly once after canonical writeback and ordinary rewards.

Rainfish and Mire Toad remain separate chained battles with save-blocking,
origin-bound callbacks and fresh identities. Lensweb preserves poison and its
Observe-gated guaranteed escape; Kolm preserves the spent stake on non-victory;
Mimic preserves activation-time trap consumption. No maps, pools, stats, quests,
dialogue, save fields or production formations changed. SAVE_VERSION remains 5.

### Unusual ordinary-enemy migration — Pass 4C

Pass 4B is checkpointed as `10d2f27eeb2061cfa24a301207ef53010fabdb4f`
(`feat(combat): support status specials in canonical party battles`). Verification
passed 188/188 regression suites and 50 focused suites, with 0 validation errors,
4 established warnings, 107 regional fingerprints, read-only transition checks
and all five supplied historical capture digests unchanged. SAVE_VERSION is 5.

Pass 4C implements the eight remaining unusual ordinary-enemy templates: 45
mechanically supported, zero special-capability pending, 15 scripted lifecycles
still guarded. The Seep uses an authenticated separate successor; Trolls heal from
round-end HP; Thornbacks counter immediately against each melee attacker; Toads
retain per-instance poison/Observe/reagents; Gulls steal gold and allow a full
subsequent round before flight; generated 23 requires authenticated selected data.
The user explicitly approved defeated-enemy-only rewards after mixed-formation
Gull departure; voluntary Run still pays nothing. Pass 6 policies are now described above.

Suite 189 tests all eight templates at all nine side sizes, deterministic mechanics,
duplicates, historical playback, malformed data, ownership, rewards and handoffs.
Pass 4C is checkpointed at `f2ed970fe6990fbafe66346ce5aefce03f6cb6a5`. Geography, production pools/formations,
legacy singleton/Formation behavior, artifact authorities and SAVE_VERSION 5 are
unchanged. Same-slot replacement remains deferred; the scripted lifecycle state
is superseded by the Pass 5 section above.
Verification: 189/189 full suites, 68 focused suites, 22 new grouped checks,
15 JavaScript syntax checks, 0 validation errors/4 established warnings, 107
fingerprints, exact read-only transition audit, and all five historical capture
digests unchanged. Full details are in CANONICAL_PARTY_COMBAT.md.
No browser test was performed.

### Status/offensive capability migration — Pass 4B

Pass 4A was verified at 187/187 and checkpointed as
`74d8990dab042c167f90daedf9e4fa75edd3324d`
(`feat(combat): support brace in canonical party battles`). The completed Pass 4B
increment is now checkpointed as recorded above.

Canonical standard sessions now execute the existing landed-hit mechanics for
Shade Wraith, Corpse Slug, Void Walker, Dripping Maw, Fen Witch, Lantern Moth and
Dust-Drowned. At the Pass 4B checkpoint the counts were 37 supported, eight special pending
and 15 scripted-only; Pass 4C above supersedes that inventory. Slither, poison and Curse retain
exact-member ownership and existing ward/cure/writeback behavior. Void shard burst,
Dazzled and corrosion preserve their established chances, damage/modifiers and
combat-only cleanup. Capability decisions and state belong to exact runtime enemy
and canonical member identities; duplicates remain independent.

Suite 188 adds deterministic matrix, mechanic, targeting, playback, rendering and
lifecycle coverage (18 grouped checks). Full verification evidence is recorded in
the completion report. No production formations, enemy stats/rewards, pools, maps,
quests, dialogue, save fields or terrain changed. SAVE_VERSION remains 5. The
remaining special capabilities and scripted outcomes stay deferred to Pass 4C and
Pass 5. This increment is headless; no browser test was performed.

### Ordinary-enemy capability migration — Pass 3 checkpoint

Pass 2 was verified at 185/185 and checkpointed as
`5a26974ab277cfd5bdbf8d30031f6b9520d08c`
(`feat(combat): add canonical battle envelope`). The following records the
completed Pass 3 checkpoint before Brace support.

Canonical enemy compatibility now follows a closed mechanic contract rather than
the removed `PARTY_ATTACK_TEMPLATE_IDS` identity list. All 60 registered templates
have deterministic frozen metadata. The supported mechanic set is basic Attack,
standard Observe, standard rewards and metadata-driven boss escape lock. The full
[capability audit](ENEMY_CAPABILITY_AUDIT.md) classifies 22 ordinary compatible
templates, 23 special-capability templates and 15 scripted-only lifecycle
templates. Thirteen formerly rejected ordinary templates now enter existing
post-recruitment canonical encounters; pools remain single-enemy and keep their
authored probabilities and selection RNG.

Every ordinary template prepares against one, two and three canonical members and
works as one to three independent enemy instances, including duplicate A/B/C
labels and mixed test formations. Unsupported fields, hidden legacy branches,
unknown capabilities, malformed metadata and unsafe actual state still reject
before battle RNG, identities or mutation. Receiver and Formation retain their
separate legacy authority. Scripted starters remain under the Pass 1 roster guard.

Pass 2's structural envelope remains unchanged: all nine 1–3 by 1–3 combinations,
fixed Fallen slots, six-actor scheduling, detached playback and immutable authored
formations. Quickbloom still declares `elements: ['bloommarked']`; `firelit`
remains a future identifier only. Mire Toad is structurally valid but blocked by
poison/reagent mechanics; Waspthra and Botfly remain unregistered test spellings.
No production group, geography, generated artifact, save field, stats, rewards or
balance changed. `SAVE_VERSION` remains 5.

Suite 186 contains 17 grouped checks. The complete regression is 186/186 and the
43-suite combat focus passes. Validation is 0 errors / 4 established warnings;
all 107 fingerprints, the transition audit, save/load checks and all five combat
capture digests are unchanged. This pass is headless; no browser test was run.

### Scripted entry atomicity — Pass 1

The 15 dedicated singleton starters plus the inline Pale Sentry override are
audited in [SCRIPTED_COMBAT_ENTRY_AUDIT.md](SCRIPTED_COMBAT_ENTRY_AUDIT.md).
Predictable rejection now precedes combat-specific staging and callback/choice
consumption. The trapped Drowned is marked slain only by authenticated victory;
fort arrest, Kolm stake, Mimic consumption and Rainfish wake writes wait for
successful activation. Repeated rewards/recovery and forged Lensweb finalization
are guarded. Suite 184 adds deterministic caller, rejection and lifecycle coverage.
Pass 1 suite count: 184; baseline: 183. No additional enemies become party
compatible. Save version 5, geography and generated authorities remain unchanged.

### Canonical party combat integration

Supported ordinary encounters now use the canonical party after MQ5 recruitment.
One-member rosters retain singleton combat. The explicit boundary supports one to
three approved enemies, imports personal equipment/statuses and shared inventory,
and enables Esla's existing Quickbloom/Strain through the standard controller.
Lely remains non-Rareborn. The approved party presentation is shared with the Lab;
canonical input, outcomes and rewards have independent lifecycle ownership.

Authenticated terminal writeback, full XP for living terminal members, shared rewards,
escape and full-party defeat recovery are one-time operations. Failures retain
diagnostics and prohibit retry or saving/loading. No save fields, maps, terrain,
enemy stats, balance, quest/dialogue or new content changed; `SAVE_VERSION` is 5.
Unadapted enemy capabilities and scripted encounters fail closed after recruitment.
The complete 60-template inventory, verification evidence and manual checklist are
in [CANONICAL_PARTY_COMBAT.md](CANONICAL_PARTY_COMBAT.md). Suite 183 was used because
181 and 182 already belonged to the lifecycle and field-menu suites.

The following integration checkpoint describes the synchronized baseline; its
182-suite count predates suites 183–188 (current total: 188).

### Eastern terrain and party integration

The integrated repository has 208 maps and metadata entries, 107 regional chunks
(60 accessible, 47 scenery-only), 144 directed eligible seam segments / 72 pairs,
and 182 regression suite files. The two newer party suites were renumbered to
181 (lifecycle) and 182 (field menu); terrain suites 175–178 are retained. The
pre-existing duplicate prefix 61 remains unchanged.

Eastern terrain now includes the envelope, off-road pockets, NW open fen,
northern water and Mornay approach/headland. Source coordinates are preserved:
the region spans chunk columns 0–18 and rows −2–5, using placed negative-coordinate
support rather than a ten-row rebase. Deep Reeds is walkable and encounter-eligible;
eastern map permissions still prevent encounters.
The native 512×480 camera test checks negative rows as well as nonnegative rows.
No grid, seam, placement or runtime mechanic was changed during reconciliation.

Codex's version-5 party schema, MQ5 level-11 Esla recruitment, canonical field
menus and Lab-only Quickbloom/Strain coexist with Claude's terrain and pre-join
Esla tutorial rotation. Ordinary encounters remain Lely-only. The original script
order is retained, including Resonance before combat and persistent party/field
menu after combat. LORE.md retains recruitment and Quickbloom canon.

Fresh-context validation reports 0 errors and the same 4 warnings. The transition
audit covers 208 maps, 256 fixed destinations, 8 preserved-coordinate transitions,
224 edge segments, 42 house doors and 49 transition tile constants. Its 428
physical edges classify as ALIGNS 124 / BORDER 66 / BLOCKED 234 /
INTENTIONAL_DISCRETE 4, with no incompatibilities or remaps. Regenerating the audit
produces the existing merged artifact unchanged; all 107 grid fingerprints match
without regeneration. Historical suites 139–141 retain 52 traces, 387 checkpoints,
482 RNG values and digest
`2034f8f2639c78e6d8b69d4d25a47f7d9e8ec53548f4227376faa30a8b288a66`.
The complete 182-suite regression run and 39 focused suites pass; syntax checks
pass for all 112 changed/new JavaScript files. Six combined simulations preserve
MQ5 party state when loading negative-coordinate approach placements, render the
party menu in both presentation modes, and retain the authored no-save policy on
all three approach maps. Browser appearance and manual play remain untested.

### Resonance MVP — Party Combat Lab and canonical encounters

Quickbloom remains Esla's sole technique: ordinary Bloommarked healing
of one living wounded ally for one fifth of maximum HP (floor, minimum one,
clamped), with no action RNG, cure or revival. Authored definitions explicitly
mark Esla Rareborn/Bloommarked and Lely non-Rareborn. Optional battle preparation
bindings preserve every older non-Resonance result shape and capability gate.

The Lab presents Attack / Item / Observe / Run for Lely; Observe compensates for
her lack of Rareborn abilities. Esla instead sees Attack / Resonance / Item / Run;
Observe is absent while she acts. Her Resonance command remains visible but is
dimmed/skipped without an eligible target or at positive Strain. The technique
list shows Quickbloom and its one-round cost. Successful use applies Strain 1;
the application round is exempt and the following completed round clears it.
Playback shows historical HP/Strain without applying effects again. The wounded
showcase supports immediate testing. The approved sprites, baseline and fixed
left/centre placement remain unchanged.

The controller exposes its exact disabled reason in the immutable command view.
A full-health first party battle reports `No wounded ally`; positive Strain
reports `Strained`; a Fallen Rareborn record reports that actor as Fallen. The
renderer retains its established dimmed-command behavior because the approved
battle layout has no existing short-reason region. Quickbloom targeting, healing,
Strain timing, playback and RNG are unchanged.

The shared combined contract now requires separate explicit participant choices
and one initiative entry at minimum effective participant Speed (story Pass 3).
Synthetic VM fixtures retain two-/three-person healing coverage and cancel once
without cost if a participant becomes unavailable. Eclipse supplies the first
production combined definition, for story-bound Sera/Liora only; no Lely/Esla
combination or new disable status exists.

Test 180 covers definitions, exact IDs, atomic rejection, deterministic healing,
Strain boundaries, combined reservations, historical playback, navigation and
recording-canvas bounds. No browser-control tool is available in this session;
manual visual inspection at native and 2× scale remains outstanding.
Broader affinities/effects and combined content remain deferred.
Field menus, MQ5 dialogue, saves (v5), maps, singleton combat,
Formation Lab and Receiver are unchanged. Earlier implementation notes below
retain the historical four-command/Attack-only checkpoints.

### Canonical MQ5 Esla recruitment

The existing Supervisor assignment now includes Esla's explicit decision to
accompany Lely to Mornay. `completeMq5Assignment()` rechecks the existing
fort/report/body/canonical-cutaway prerequisites, validates and installs Esla
through `persistentParty.joinEsla({level:11})`, then advances MainQuest to 5.
Failed preparation cannot advance the quest. Repeated conversations neither
recruit again nor reset personal state. No recruitment flag, item grant or save
schema change was added.

Esla starts at level 11, 29,200 XP, full 80 HP, ATK 16 / DEF 7 / SPD 11, with
her field kit of `Reed Sabre`, `Waxed Field Coat`, `Willow Buckler`, and
`Charcoal Veil`. The kit preserves +12 ATK, +14 DEF, +5 SPD, poison protection and the previous resale values. Existing saves retain her equipped items.
Membership automatically activates the canonical field menu, updates the joint
ferry/report objective, and removes Esla's independent Calwick office/Dayoff and
Drenwick infirmary NPC projections. Her ordinary pre-join dialogue wording is
unchanged and now resolves through stable speaker ID `esla`, whose named
`esla_light_green` presentation uses speech `#a8e89c` and neutral name/prompt
`#8ac8d8`. Supervisor and other ordinary speech retain the default colour;
narration uses grey, selected independently on every page.

Esla's Dreyfuss line now states that she does not know what happened to him and
will not let it happen to anyone else in the office; it remains an Esla-attributed
green page. Tomas retains every existing day-cycle and dispatch-delivered page,
then appends one concise arrival acknowledgement only when canonical party
membership actually contains Esla. Fallen membership and save/load retain the
branch; the Assignment Ready checkpoint restores his original pre-recruitment text.

The MQ5 scene now shows rather than narrates Esla coming to the desk. After the
unchanged briefing, dialogue yields to a deterministic two-leg office route:
`(4.5,9.5) → (11.5,9.5) → (11.5,3.5)`, ending right-facing beside the Supervisor's
desk. The real Esla projection uses the shared walking cadence; no duplicate actor
or pathfinder exists. Input, menus and save/load remain locked until arrival,
then the remaining attributed conversation resumes. Final acknowledgement alone
calls the existing assignment/recruitment authority, so MainQuest, membership and
the ferry still change exactly once. The route and speaker metadata are transient,
consume no RNG and add no save field. Tests 179, 195 and 198 cover recruitment,
prerequisites, page styling, route geometry, exclusive ownership, reset/repeat
behavior, world NPCs, field-menu targeting and version-5 saves.

Successful recorded Quickbloom playback now draws six compact rising leaf motes
in `#3f8f52`, `#78c86f` and `#a8e89c`, followed by a pale sparkle, around the exact
healed slot at x=108, 256 or 404. The shared canonical/Lab renderer owns the
24-frame presentation timer and briefly gates only player playback advance after
the first rendered frame. Zero-heal execution still animates; wait, cancellation,
Strain and other events do not. Cleanup and event advancement clear the timer.
Combat state, historical reels, RNG, saves and Quickbloom mechanics are unchanged.

**Current boundary:** approved ordinary western encounters use canonical party
combat. Unsupported specials and optional scripted encounters reject explicitly;
their capabilities and quest outcomes have not been adapted. Eastern Fens remains
encounter-free.
Browser inspection of the updated walk and per-speaker colours remains outstanding.

### Canonical multi-member field menu

`party-field-menu.js` replaces the recruited party's stacked HP summaries with a
paged character sheet. Opening always selects Lely; L/R wraps through
stable canonical slots while preserving the highlighted command. Each page uses
the same geometry for name/page count, Level, current/maximum HP and meter,
cumulative XP and next-level progress, effective ATK/DEF/SPD, persistent status,
and Weapon/Armor/Shield/Accessory. Fallen members retain their page, and the same
controller/layout supports the test-only third slot.

Unequip and Status open directly for the displayed member and return to the
same page. Unequip presents the selected member's fixed Weapon, Armor, Shield
and Accessory slots; an occupied slot returns one item to shared inventory and
refreshes the character sheet immediately, while an empty slot is inert. Equipment
installation remains in Items with explicit member targeting. Status shares the
page's selected-member authority. Item use continues
to require a separate explicit target and never infers that target from the page.
Selection is a transient stable character ID owned by the controller and is not
saved. Solo and party inventory now share a two-column, four-row grid: arrows
or WASD navigate items, and L/R switches the displayed party member. Quantities
remain inside each cell, with selected-item details below. Direct solo item use,
explicit party targeting, Notebook and save/load semantics are unchanged. Eight
recording-canvas baselines cover the updated solo layout; test 376 exercises grid
navigation, scrolling, shrinking inventories, targeting and cell bounds.

Targeted field healing/cures and equipment exchanges use `persistentParty`, with
shared inventory and independent personal state. Fallen members retain pages and
may change equipment; ordinary healing cannot revive them. Three-member capacity
is tested using a test-only authored fixture. Test 193 covers paging, identical
member geometry, direct Unequip/Status routing, explicit item targeting, the
MQ5 checkpoint/recruitment state, read-only switching and both supported scales.
Save format remains version 5 and
contains no menu state. No third character, artwork, Lab changes or combat route
was added.

The menu responds to canonical membership; the MQ5 completion authority above
now supplies the story-owned join call. The menu itself cannot recruit anyone.
Browser inspection remains outstanding; automated geometry is tested at native
and 2× scale.

### Persistent party lifecycle foundation (headless)

`persistent-party.js` now owns canonical ordered membership (capacity three),
non-Lely personal state and idempotent reward receipts. New games are Lely-only;
Esla joins through the MQ5 completion authority above. Lely remains backed by
her existing stats/status/equipment authorities. Shared inventory/gold stay in
`stats`. Esla has isolated provisional level progression, anchored at level 5 to
50 HP / 10 ATK / 4 DEF / 8 SPD, and an authored ordinary MQ5 recruitment loadout.

Full XP reaches every living active member; Fallen members receive none.
Victory retains Fallen HP at zero, while full recovery restores all
HP and clears ordinary removable statuses. Private combat tickets bind the real
generalized session and reject stale, incomplete, substituted, Lab and replayed
results. Canonical state is unchanged until one atomic acknowledged commitment;
rewards are separate. The canonical encounter owner now calls this bridge.

`SAVE_VERSION` is now **5**, with no v4 migration. Ordered IDs, non-Lely records,
reward receipts and Lely's Slither sample are saved; runtime combat identities,
Labs, playback and drafts are not. Complete party candidate validation precedes
load mutation. Test 181 covers canonical ownership, third-slot structural capacity,
independent XP/equipment, save rejection/round trips, combat commitment and replay
protection. See architecture.md for APIs, schema and the post-MQ5 encounter audit.
Earlier save-version references in historical checkpoint notes below describe the
version at that increment; the current format is v5.

Further enemy specials, cutaway parties and broader magic remain deferred;
the shared Resonance MVP is described above. The lifecycle foundation
introduced no art, maps, lore or Chapter One presentation changes.

### Developer Story Checkpoint Lab

Open **Story Checkpoint Lab** from the backtick menu and choose **Chapter 2 —
Ready to Depart**. Apply starts in the Calwick office on day 6 with MQ5
accepted, the ferry available and the ambush ahead. The party has 1,000g,
15 Potions, 5 Elixirs, 2 Sapper Charges and 10 Dart Seeds.

The departure preset closes twelve Chapter 1 side quests, including Fenmark’s
delivery, Pek’s house and Polwick’s lighthouse route. Fenna’s father received a
bottle and the Supervisor filed the Fourteenth File accurately. **The Struck
Entry** points to Heddra in Sedge Hollow. **The Weight Discrepancy** awaits
Corvin’s countersignature once the tally is recovered. Chapter 2 quest givers
can still offer their jobs. Day 6 is deliberate so early Mornay rewards remain
available alongside this completed quest history.

Lély is level 9 with 11,200 XP and 110 HP. Her Dragon Blade, Shadow Cloak,
Mithril Shield and Fen Mask give her 36 ATK, 32 DEF and 16 SPD with average
level growth. Esla joins at level 11 through her recruitment profile with a
Reed Sabre, Waxed Field Coat, Willow Buckler and Charcoal Veil.

Assignment Ready opens before the Supervisor’s briefing. In that checkpoint
the seeds arrive with Esla during recruitment. The later Chapter 2 checkpoints
install the same party and supplies directly. Apply replaces the current
session. A deliberate Save writes the resulting state to the chosen manual slot.

The Campfire Ready developer checkpoint uses the same level-9 Lély, shared
inventory, 1,000 gold and day 6 as Assignment Ready. It includes canonical
level-11 Esla (29,200 XP, 80/80 HP and her production recruitment equipment),
sets MQ5 to 5 and the ambush victory flag to complete, with no payment receipt
and camp stage 0. Placement is Travellers’ Rise `(336,240)`, at the completed
ambush position. The normal automatic campsite introduction starts on the next
world update; afterward, interact with the cold fire ring to begin the night.
It neither replays combat rewards nor skips the campsite argument. Up/Down
selects either fixture; Apply/Cancel and no-automatic-save behavior are shared.
Esla’s immutable recruitment-profile preview and normal join authority validate
and install her loadout without a separate checkpoint character definition.
Suite 192 covers both checkpoint choices and the full night path. Caller audits
in suites 179, 181 and 182 permit exactly one guarded developer-checkpoint join
in addition to MQ5; ordinary recruitment and menu ownership remain unchanged.


### Headless player-party state foundation

`combatPlayerState` now permits explicit, inactive preparation of exactly two
noncanonical test combatants. It owns ordered stable identities and independent
HP/status state behind immutable inspection views. Preparation has one isolated
developer-Lab caller plus the headless persistent bridge above; no encounters or canonical gameplay entry. Enemy `combat.mode`
remains independent; all existing live battles still use canonical Lely's
`stats`, equipment, inventory and statuses.

Strict preparation validation and one shared execution guard prevent this state
from entering current combat, item/status processing, rewards, recovery,
formation sessions/playback or battle rendering. Input and simulation remain
inert during preparation. Cleanup preserves Lely and enemy state; runtime IDs
are not reused. Saves exclude the authority entirely (`SAVE_VERSION` 4): saving
preparation is refused and successful load discards it after validation.

The scheduler increment below supplies explicit headless Attack commands.
The session below collects headless Attack commands. Canonical UI, persistent inventory/equipment policy,
canonical multi-member combat and broader Rareborn systems remain deferred; the Lab-only Resonance MVP is described above. Canonical roster/recruitment and the field menu are implemented above.
The focused regression suite uses only local fixtures; no canon or content was
added. The only browser-visible route is the backtick Party Combat Lab described below.

### Headless Attack-only party scheduler

Prepared pairs can now explicitly resolve an Attack-only round against one
inactive supported enemy or a two/three-member formation. Every living actor
requires an exact actor/target command. Pure weighted initiative draws without
replacement use snapshotted effective Speed (minimum weight 1 for legal zero),
with exactly N−1 rolls for N living actors. Safe cumulative weights validate before
RNG; the final actor costs no draw. Immutable draw records expose the weights and
selected intervals. Deterministic and seeded statistical tests cover 2–6 actors,
including synthetic 3v3; this compatibility preparation still has exactly two allies.
Each executing attack uses three further rolls and existing damage/evasion arithmetic with
that actor's own stats. Death skips, dead-target cancellations and terminal
truncation never retarget. One completed sequence advances one private round.
Returned plans, events and final snapshots are detached and deeply immutable.

The gated headless session below is the only scheduler caller; its only UI is the
isolated developer Lab, never an encounter entry. The ordinary eight-template formation subset is supported; the Receiver and bespoke
mechanics are excluded. This compatibility path remains Attack-only; the separate
headless command authority below owns temporary inventory/effects. Rewards,
recovery and persistent equipment/inventory policy remain deferred. All existing gameplay/saving guards remain;
`SAVE_VERSION` is 4 and no round data is serialized. Existing singleton and
formation schedulers are unchanged.

### Generalized headless party commands

`initializeCommandParty({members, inventory, escape})` prepares one to three
fixture members against one to three already-prepared ordinary enemies.
`resolveRound({type:'party-round', allyActions, enemyActions})` accepts mixed
Attack, Item, Observe and Run commands for each living ally. The isolated Party
Combat Lab is the only production preparation caller; its standard session is
the only resolver caller. No encounter or canonical party route reaches it.

Inventory is a detached shared list of registry item IDs. Equipment and Bullet
Time belong to the selected member (equipment must target its user); each user's
Bomb binds an exact enemy and ticks once per round. Items reuse existing registry,
classification, healing, damage and cure authorities. Observe uses authored text
and exact enemy-instance progress. Run occupies its chosen ally's action alongside
the other allies' commands; encounter-time boss evidence and existing escape policy block escape.
Three ordinary Attack draws and N−1 weighted initiative draws remain unchanged.
Every successful round, including Run and early terminal rounds, counts once.

The new result carries frozen before/after inventory, loadout, status, effect,
HP and observation snapshots for generalized playback. Invalid commitments
reject before RNG or mutation; unexpected execution errors retain effects and
lock the preparation. Cursed uses the explicitly approved party-only Curse-first
rule: one 25% fumble check; a fumble deals 1 damage without variance/critical/evasion
rolls, while a proceeding Attack uses those three rolls afterward. Singleton and
one-player Formation Curse behavior remains unchanged. Checks use execution-time
status, so an earlier cure removes the later check.

Slither has one private sampled Speed per affected member. Preparation supplies
validated existing samples via optional `slither:[{slot,speed}]` (1–20). Attack and
Observe resample once in stable ally-slot order before initiative; Item, Run and
passive allies retain their stored sample, matching existing command timing.
Initiative, evasion and Run share that owned value. There is no authored Slither
cure or timed expiry; cleanup discards it. No supported enemy/item applies Slither
mid-round. Results record samples and Curse checks as frozen historical evidence.

Suites 170–171 cover these boundaries and all 52 item definitions: all 38
combat-selectable items retain established semantics, including deliberate no-ops;
14 key items reject. Both preparation APIs share the same membership, identity,
HP/status and cleanup authority. The full stable-ID parity matrix is recorded in
architecture.md and suite 171. Visible command integration, persistent parties,
rewards and recovery remain deferred. No save changes.

### Detached generalized command playback

`createRoundPlayback()` / `projectRoundPlaybackFrame()` now validate and project
frozen mixed-command round results for the explicit standard session below.
Frame zero copies
the recorded before snapshot; every event adds one immutable historical frame.
Item/equipment snapshots, status/effect annotations, Curse checks, Slither samples,
observation, Run and delayed ticks are checked for exact identity and continuity.
Outcome appears at its recorded boundary; only the final round-end frame completes
and advances the displayed round count. Final state must equal the resolver's
authoritative after snapshot. No formulas, RNG or live combat state are consulted.

Suite 172 covers every selectable item, 1–3 members per side, 3v3, malformed
histories and independence from later rounds/cleanup/replacement/save-load.
Existing Attack playback is unchanged. The isolated debug Lab now presents these
histories; canonical gameplay integration remains deferred. No save changes.

### Generalized headless party sessions

`combatPlayerState.session.begin({commandSet:'standard'})` now collects Attack,
Item, Observe or Run for each of one to three prepared allies/enemies.
This is an explicit gated entry mode in the existing session closure. The
playable Party Combat Lab is its only caller; the no-argument Attack-only mode
remains available for compatibility tests.

The controller owns command/item/target cursors, exact runtime-ID drafts, shared
inventory reservations and deterministic cancellation/backtracking. Normal rounds
and Run both require separate commitment. Full resolver validation precedes enemy
target RNG: one draw per living enemy with multiple living allies, none with one.
One resolver call is immediately followed by one immutable playback creation.
Frame zero, one-event advancement and separate final acknowledgement are preserved.
Ongoing acknowledgement restarts at the first living slot; victory/defeat/escape
retain their historical final frame. Post-RNG faults retain evidence and lock retry.

Standard views expose frozen historical inventory, equipment, statuses, effects,
Slither ownership, observation and HP throughout playback. Suite 173 covers these
flows, reservations, all supported party sizes and failure/isolation boundaries.
Rewards, recovery, canonical party membership and save changes remain excluded.

### Detached multi-actor Attack playback

The scheduler result is now a closed, tested data contract. Explicit
`combatPlayerState.createAttackRoundPlayback()` validates its frozen history and
reconstructs immutable event frames solely from final snapshots and recorded HP
transitions. `projectAttackRoundPlaybackFrame()` supports repeatable arbitrary
frame reads. Frame zero precedes all events; only the final `round_end` frame
reveals outcome and completed-round count. No RNG, live HP, identities or gameplay
state is consumed or changed, and cleanup/later rounds cannot change a reel.

Structural fixtures verify one-to-three members per side, including 3v3, without
expanding the exactly-two-member preparation contract. The headless session below
is the only production-source caller. Animation timing, save persistence and
canonical party content remain deferred.

### Gated headless multi-member session

`combatPlayerState.session` now owns an explicit Attack-only command/playback
cycle for two prepared allies versus one to three supported inactive enemies.
It collects exact commands in living ally slot order, permits backtracking before
commit, and retains zero-HP members in their slots. A minimal target planner draws
uniformly from living allies once per living enemy at commit when both allies
live; a sole survivor is targeted deterministically without a target draw. It
retains frozen explicit actions with no retargeting. This is not a broader enemy
AI system.

A commit validates all possible target arithmetic before RNG, invokes the existing
scheduler once and immediately creates frame-zero playback. Frame stepping changes
only the playback cursor. A separate final-frame acknowledgement resumes collection
for an ongoing round or locks victory/defeat. Deeply immutable views show historical
frame HP. Stale/replaced state, wrong phases, duplicate commits and unresolved
playback reject. Unexpected failures retain consumed RNG/applied HP and lock retries
with diagnostic evidence. Explicit existing preparation cleanup can abandon a
session; there is no automatic cleanup, reward or recovery.

The scheduler's validation was extracted for shared read-only use; weighted
initiative, damage, result schema and old combat paths remain unchanged. Suite 165
covers the controller; existing caller-isolation assertions permit only its gated
scheduler/playback calls. The isolated Lab below is the sole controller caller.
Its input/render adapters are confined to that developer Lab; other commands,
canonical parties, saves and gameplay entry remain excluded (`SAVE_VERSION` 4).

### Isolated Lely/Esla Party Combat Lab

`partyCombatLab` is an isolated lifecycle adapter with five frozen scenarios:
Lely and Esla against one Marsh Wisp, against a Marsh Wisp and Briar Hound, or
against a Reed Grappler, Silt Lurker and Sluice Slime, plus a durable command/status
showcase and a Lab-local Mulholland boss-lock check. It is the only production
caller for generalized party preparation and standard session start. It forwards
all command, item, target, reservation and playback operations to the controller;
the adapter owns only scenario selection and lifecycle. The backtick debug menu
exposes all five scenarios; no encounter or normal-gameplay caller exists.

Lab Lely is a detached snapshot of canonical current HP/max HP and the established
`effectiveAtk()`, `effectiveDef()` and `effectiveSpd()` values. Canonical stats,
equipment and inventory remain untouched. Entry rejects unsupported canonical
statuses, special gear capabilities and active/pending combat. Esla's Lab-only
provisional profile is 50 HP, 10 ATK, 4 DEF
and 8 SPD; it is adapter data, not canonical progression or a Rareborn ability.

The adapter validates scenarios, all possible attack arithmetic and complete
initiative weight sums before installing enemy or party identities. It uses the
real party session, including its minimal enemy target planner and immutable
playback. Normal exit and emergency abort abandon temporary party/session and
enemy membership through their existing cleanup authorities. They never run a
finalizer, reward, recovery or transition and consume no cleanup RNG. Runtime
identities remain monotonic so immediate re-entry receives fresh IDs; they are
transient provenance, not restored canonical state.

Every scenario receives a detached Lab inventory containing healing, cure,
Bullet Time, immediate and delayed throwables, Void Shard, the established Bait
no-op, and ordinary weapon/shield equipment. Quantities are intentionally mixed
so controller reservations are visible. The showcase starts both allies wounded,
with Lely Cursed and Esla carrying prepared Slither Speed; none of this persists.

Prepared-party guards freeze simulation and refuse saves. `loadGame()` now also
refuses while this Lab is active, rather than clearing the Lab through the normal
prepared-state load boundary. Unexpected controller errors are reported in the
scenario submenu after guarded cleanup and are never retried. Suite
166 covers all three enemy capacities, authoritative stat derivation, real round flow,
victory/defeat, mid-command and mid-playback cleanup, exact canonical restoration,
save isolation, failure diagnostics and immediate re-entry. Suite 168 covers the
debug submenu, exact target selection, keyboard routing, render routing and safe
terminal exit. Canonical party integration remains separate.

### Read-only Party Combat Lab renderer and debug route

`render-party-combat-lab.js` supplies a 512×480 presentation for the isolated Lab.
Its only combat-state read is
one immutable `partyCombatLab.getView()` snapshot. It validates that snapshot
before drawing, then reuses the ordinary battle background, frame, typography,
segmented HP meters and command boxes. Lely keeps her ordinary battle position;
Esla reuses her established green-haired figure at the matching battle scale.
The three-capacity ally layout keeps fixed left, centre and right positions while
the current Lab fills only the first two. Exactly one enemy now uses the classic
Chapter One composition: its authentic sprite is anchored at 358/168 on the
upper right, while its unsuffixed name and 130×7 HP strip occupy the original
top-left geometry. Two- and three-enemy encounters retain their Formation slots,
clipping, labels and HP strips unchanged. Every layout preserves stable runtime
slots, defeated/departed presentation, mechanic badges, historical playback HP
and the pale target cursor.

The main render path calls it exclusively while the Party Lab is active. It does
not advance playback, acknowledge frames, read live combatants, rerun
arithmetic, allocate identities or consume RNG. Suite 167 records its canvas
operations and proves deterministic slot geometry, historical-frame fidelity,
terminal-frame retention and zero state mutation. Suite 169 locks the visual
convergence, three-ally layout capacity and unchanged singleton/Formation/
Receiver render sources. Suite 197 locks the one-enemy shared geometry,
Lab/canonical parity, one-to-three ally fit and unchanged legacy/multi-enemy draw
records. The adapter owns exact target selection by enemy runtime
identity; the renderer adds one pale cursor only during exact ally/enemy targeting.
Input uses the existing physical-key latch. Left/Right or A/D move commands and
targets, Up/Down or W/S move the three-row item list, Enter/Space confirms, and
Escape/B cancels, backtracks or exits at safe boundaries. All four commands are
active in the Lab. Playback formats recorded Attack, Item, equipment, Observe,
Run, Curse, Slither and delayed-effect events without recalculation. Suite 174
covers visible routing, reservations, all scenarios, historical presentation,
terminal cleanup and canonical-state isolation.

### MQ5 and the eastern Valmere road

The canonical Sera/Liora cutaway now records completion only when its normal
story entry returns Lely to the Drenwick infirmary; debug previews remain
progression-neutral. The journal then directs Lely to the Calwick supervisor.
Finding Dreyfuss through the existing `gallery_body_found` authority is required
before the Receiver can arm and before the Gallery report can grant its reward or
complete MQ4. After that report and the cutaway, the Supervisor assignment advances
`MainQuest` from 4 to 5, entrusts Lely with the sealed report for Mornay's
regional office, and recruits Esla through the canonical completion operation
above. MQ5 itself remains the ferry authorization. The assignment and repeat
conversation are idempotent. The existing cutaway completion flag and canonical
roster are saved in version 5; recruitment adds no flag or schema change.

At MQ5, one ferry operator and a small government cable scow appear at the
broken East Causeway. Its Imperial guard clears eastbound official travel without
a fare; westbound return costs 10g. Esla objects to the exploitation when present,
but the guard insists. Players may pay or decline; insufficient funds prevent
boarding. The route controller checks the fare before travel and settles it once
on successful arrival, leaving rejected or aborted trips uncharged. Ordinary WATER collision continues to block the
washed-out span.
Before MQ5, no ferry element exists; the original top-right broken-causeway
inspect remains available with its established text and collision. That inspect
also remains independently available after the ferry arrives.
The reusable `waterTravelController` now preflights the complete authored route,
owns input for a 105-frame (1.75-second) deterministic cable-scow tableau, and
calls the shared `transitionToLocation()` path exactly once at arrival rather
than creating a conditional regional seam. The party is hidden while aboard;
water, a one-pixel bob and a restrained wake animate without RNG or world time.
Saving, loading, menus and debug actions are unavailable in transit. Progress is
session-only, while the parked bank remains derived from the active lawful ferry
endpoint, so version-5 saves and the save payload are unchanged. The 15×16
`EASTERN_BANK_MAP` at regional `(5,2)` provides a quiet,
encounter-free landing. Its maintained road now continues through twenty-three
terrain-only Eastern Fens chunks to a safe unfinished Valmere threshold at
`(18,0)`. The reliable road first runs east on old embankments through deep fen,
then reaches a managed navigable channel at `(15,4)` and follows it north to the
Valmere. A shorter eastern leg follows the inland sea's southern shore toward the
unbuilt port. The shortest valid walk from the ferry spawn is 400 tile steps,
25 normal 512px viewport widths, and traverses all 24 route chunks including
Eastern Bank. The future camp reservation is now the dry Travellers’ Rise at
`(12,3)`, 215 steps or about 53.8% through that shortest walk. Its deliberate
road trigger stages the MQ5 ambush: two human impostors bracket Lely and Esla
while a cloaked traveller is revealed as a conditioned Bridled Hollow, then the
fixed three-member formation enters canonical party combat. Esla refuses the
demand; rude threats lead directly to combat without a payment choice or charge.
Historical paid receipts remain loadable. Escape and defeat permit retry.
Authenticated victory alone removes the actors, completes the event and changes
the journal objective to inspecting the ambushers’ campsite. Once combat rewards
and level-up pages are acknowledged, the campsite introduction now starts
automatically. Both Lely and Esla walk to the one-tile rest marker at Rise
column 6, row 4 and enter a registered 16×15 local clearing. They walk to opposite
sides of its low ember ring; Esla argues against travelling exhausted through the
fen after dark, and Lely agrees to leave at first light. Esla uses her canonical
green speaker style. The rest site is the ambushers’ former camp, not an office,
settlement or new regional chunk. Its `(6,4)` entrance is distinct from the
ambush trigger `(10,7)` and unavoidable eastward-exit gate. Two decorative log
seats with bark and cut ends sit north/south of the retained fire; all three
abandoned bedrolls remain. There is no sitting system, random encounter, enemy
spawn, combat trigger or hostile NPC in the campsite.

`travellers-rise-camp.js` owns transient routes/projection and input; the existing
fixed placement, NPC walking, party and save authorities retain their roles.
The one closed save-bound stage is 0 (not introduced), 1 (rest agreed/night
pending), or 2 (night complete). The introduction writes only stage 1, after the
final line; it grants no reward and changes no HP, status, equipment, inventory,
XP, gold, day or MainQuest. The journal then says “Settle in with Esla at the
Travellers’ Rise campfire.” Saving inside afterward is permitted; active
presentation is unsavable and a pre-introduction victory save resumes safely.
The exit marker at camp `(7,12)` returns to Rise `(6.5,5.5)`; subsequent entry
uses the same fixed destination `(7.5,8.5)` without replaying the argument.
Eastward progress remains blocked until authenticated night completion,
but camp exit, local exploration and westward retreat remain open.

The campfire night is now implemented below. Mornay population and services are
implemented in the dedicated branch described at the end of this document; further
MQ5 progression remains deferred. The new local
map brings totals to 217 maps and 258 fixed transitions; 115 regional chunks,
8 preserved-coordinate transitions, 240 edge segments and 42 doors are unchanged.
All existing grids, placements, pools and encounter permissions are unchanged;
only the transition audit artifact gains this map and its two fixed landings.
SAVE_VERSION stays 5. The port is canonically unserved by rail.

Campsite verification: suite 201 has 21 grouped checks; the complete regression
passes 201/201 after a clean 200/200 integrated baseline. Validation retains zero
errors and the integrated baseline’s 12 warnings. All 115 fingerprints and all
five historical combat capture digests are unchanged. The transition audit
contains only the additional local map and its two fixed destinations. Browser
playtesting has not been performed; native and 2× geometry, speaker pagination,
movement, input ownership, real ambush outcomes and save/load are covered
headlessly. Test number 201 was unused; the pre-existing duplicate prefix 61 is
unchanged.

### Travellers’ Rise campfire night

After rest agreement, deliberate interaction with the cold fire ring starts a
single private conversation. Both characters visibly gather fuel and rebuild the
fire using dry material and flint; Esla’s practical knowledge is not flame magic.
They sit on opposite log seats while a local dark-blue treatment and animated
warm firelight make the camp visibly night. Esla recounts her established history
without expanding it; Lely admits her current fear about the report. The final
promise is warm and platonic: the future secret remains undefined.

The scene waits for the final “I promise.” acknowledgement, fades completely
black, applies one ordinary rest through a sealed persistent-party receipt and
advances the day once. Camp stage 1 remains authoritative through the black hold
and dawn fade; existing camp stage 2 is written only when morning completes and
is the sole persisted receipt for the entire ambush/camp sequence. No second
completion flag is stored. The rest restores full HP and
clears Poison, Muddied, Slither and Curse only; it preserves the ordinary rest
rule for other statuses and stored Speed. It grants no reward or XP and leaves
MainQuest at 5. Dawn restores control, the journal points to Mornay’s regional
office, and the eastward gate opens. Morning embers can be examined without replay.

Preparation and completion validate before mutation; stale callbacks are inert.
Save/load is blocked while active. Before completion, faults leave stage 1 and
safe retry; an unexpected failure after the rest boundary retains diagnostic
evidence and blocks saving/replay until load or checkpoint recovery. Stable
saves use the existing camp-stage field only, at SAVE_VERSION 5. No new geography,
map/transition artifact, random content, ordinary sprite or combat rule changed.
The entrance remains `(6,4)`, distinct from the ambush trigger and onward choke.

The approved introduction was checkpointed as `0819708`. Suite 207 covers the
night (202–206 are reserved by the visible concurrent terrain-work filenames).
Verification: 21 focused night checks, 8 focused one-time/dialogue checks and
203/203 complete suites; all 74,409
immutable formation preparations, syntax and diff checks pass. Validation retains
0 errors and 12 established warnings; 115 regional fingerprints, the read-only
transition audit and all five historical combat digests are unchanged. Suite 201’s
only expectation change is the requested cold fire before deliberate lighting;
its entrance, staging, dialogue, save and boundary checks remain. Browser
playtesting remains required for pacing and final pixel appearance.

Post-MQ5 ambient dialogue now recognizes the travelling pair at ten selected,
plausibly informed contacts: the Calwick Supervisor, Tomas, Aldric, Petra,
Corvin and Oswin, plus Drenwick's Veth, Holt, Sable and Renn. Every existing
quest/day page remains first. The additions require `MainQuest >= 5` and
canonical Esla membership, including Fallen membership; malformed numeric
progress without Esla remains on legacy dialogue. Mixed pages use the shared
speaker metadata, so Esla is green and every other speaker remains default.
No ordinary resident learns the ambush, camp conversation or sealed findings,
and no new dialogue/save framework is involved.

### Reservoir balance-lock reward

The Warden Blade (+10 ATK, unchanged) now comes from an optional, unmarked
12/7/5 water-transfer puzzle in the reservoir's eastern reed pocket. Its shortest
solution takes eleven transfers. Attempts are transient, with free reset/exit;
only the compartment's opened chest ID persists. The old Sluice false-wall chest
now contains 55 gold and retains its existing one-time/cursed-loot behaviour.
No map cells, paths, quest requirements, or save version changed.

### Receiver playable vertical slice

The reservoir assignment now requires finding Dreyfuss in R1C4 before the
three-member Receiver ambush can appear at the Gallery exit. The body is reachable
before returning to that exit. Real room arrival in R0C4 records
`gallery_deeper_stair_seen`, independently of inspecting the stair clue, but
approaching the exit remains inert until `gallery_body_found` is true. Once it is,
assigned players who have seen that room may back away from the exit warning to
prepare, but cannot leave normally until acknowledged victory records
`gallery_receiver_defeated`. The Calwick report requires both flags before it can
issue a pay slip, file the report, or complete MQ4. Petra redeems the slip at the Calwick office.

`gallery-receiver.js` owns staging, canonical activation and aftermath; the
existing formation controller/resolver/playback/input/renderer run the battle.
Formation battles now expose Attack, Item, Observe and Run through one shared
round resolver, session controller and immutable playback. Existing combat items,
equipment exchange, supported player statuses, Bullet Time and Bomb use the
existing effect authorities. Durations advance once per round, with no decrement
on the application round. Boss-template metadata locks formation escape for the
entire encounter; existing singleton escape rules remain unchanged.

The Receiver is a full boss encounter: Receiver has 300 HP, Caller 105 HP and
Keeper 135 HP (each reduced by 25% after playtesting). The trio retains its
existing attack, defence, speed and coordination mechanics. Victory pays 500 XP and 500g once for the encounter. Its
authored trio now coordinates: Caller spends an action signalling a next-round
double-damage strike; killing Caller breaks that pending signal. Keeper halves
damage to Receiver while alive (rounded up), including offensive items/Bomb.
Signals cannot re-arm on the release round. Normal defeat/home recovery creates
fresh members on retry. Player-facing role labels, tactical instructions and
mechanical Observe tips are absent; Lely sees only physical behaviour, attack
results and diegetic observations. Map staging reveals Receiver first, then both helpers; separate
programmatic battle art and historical signal/guard poses replace the placeholders.
Browser playtesting remains deferred. Native/2x software
raster previews were inspected; they are not browser gameplay verification.
The Lab remains separately inactive, adds a Receiver boss-lock test scenario,
and restores inventory, equipment, statuses and temporary speed as well as HP
and animation tick on exit, escape or emergency abort.
Both flags are save-bound; live encounter/formation state is not. SAVE_VERSION
remains 4. No map grids or existing encounter pools changed. Browser appearance
still needs native/scaled manual inspection.

### World and existing routes

Playable start-to-endgame content across Calwick, Drenwick, the fen
wilderness, the South Ruins dungeon (10 floors, including a horror branch),
East Sluice (3 levels **plus the hidden Sealed Room — see the newest pass
below**), Mirethyst's Vault, the hidden meadow (Verdant Vale NW nook), and
the newer North Basin/causeway region (16 placed chunks: eleven accessible and five
scenery-only), and the 23-chunk accessible Eastern Fens route beyond the ferry
(plus the unmarked chamber and the Sunken Gallery hanging off the Upper Reach;
see the newer passes below).
Every link *between* North Basin maps uses `EDGE_TRANSITIONS` rather than
point-tile doors (the region's entry from Drenwick is still a point-tile).
208 registered maps total in `MAP_REGISTRY`/`MAP_METADATA` (kept in exact
agreement by `validateGameData()`). Of those 208 IDs, 24 are the generated
Sunken Gallery grid rooms (`SUNKEN_GALLERY_R#C#`); the remaining 184 are the
individually-authored base maps. (Earlier notes here said "77 registered
maps" — that was the base-map count, from before the Sunken Gallery grid
rooms were added to the registry.)

- **Continuous regional overworld is the production default.** The scrolling
  camera, seamless eligible-edge movement, neighbouring-chunk content, regional
  NPC simulation, geographic encounters, and world-aware cross-seam interactions
  are the normal behaviour on placed `'continuous'` regional chunks — with **no
  debug mode and no toggle**. Presentation is chosen by canonical location + chunk
  metadata (`continuousWorldViewActive()`, the single shared choke point): a
  `legacy_screen` chunk (only **Verdant Vale / MAP**, deliberately fixed-screen), a
  discrete/nonregional map, or a broken canonical invariant falls back to the legacy
  single-screen path. The one manual control is a session-only debug fallback,
  `[ Legacy Regional Fallback ]` (`forceLegacyRegionalView`, default OFF, never
  saved), which forces coherent legacy behaviour for comparison/recovery. Geographic
  encounters and canonical position do not depend on presentation mode. Verified
  render bound: ≤ 4 visible chunks and ≤ `17×16 = 272` tile draws per 512×480 frame
  (chunk-indexed, no double-draw); **browser frame-time profiling still pending**.
- **107 regional chunks** are placed: 60 player-accessible wilderness chunks and
  47 scenery-only chunks within the sparse `'overworld'` coordinate envelope
  from `(0,-2)` through `(18,5)`. The twenty-three Eastern Fens chunks form a
  single winding reciprocal route east and then north of `EASTERN_BANK_MAP`;
  touching switchback adjacencies remain deliberately blocked so they cannot
  become shortcuts. The
  accessible **North Basin — Flooded Rim**
  (`NORTH_BASIN_NW2_MAP`, chunk (0,0)) is a 49.6%-WATER drowned woodland of
  encounter-eligible BASIN_MUD, REEDS, and three EXPOSED_STONE remnants. Six
  blocking `TREE_IN_WATER` tiles (stable tile 120) use the ordinary tile-property,
  collision, validation, and procedural renderer paths. Its north/west outer rim
  and its east adjacency to Upper Reach stay blocked. Upper Reach's former solid
  west TREE wall now replaces exactly seven of fourteen trees with clustered
  WATER, BASIN_MUD, and TREE_IN_WATER cells while remaining seam-free. Two reciprocal structural
  south ranges, `[3,6]` and `[9,12]`, join West Mire. West Mire's west regional
  boundary remains fully blocked but now alternates TREE/WATER instead of a solid
  tree wall. Seven chunks are **inaccessible scenery only** (`playerAccessible: false`):
  they render as neighbour terrain but no seam/border/transition lets the player in, and the
  shared placement authority (`mapPlayerAccessible()` via `validatePlacement()` +
  `commitRegionalWorldPosition()`) fail-closes every warp/transition/save/canonical
  placement; none owns items/NPCs/encounters:
  - **Drenwick West Outfall** (`DRENWICK_WEST_OUTFALL_MAP`, chunk (1,3)) — a drought-exposed
    canal settling ground with a static, boat-scale canal-tunnel portal; the surface water
    enters a wooded rocky hill ridge and continues underground toward the coast. The ridge
    uses blocking `HILLS` terrain (tile 119), rendered as contiguous coordinate-locked strata.
  - **North Basin Open Reservoir** (`NORTH_BASIN_N_MAP`, chunk (2,0)) — the deep open water
    NORTH of the receding reservoir (`NORTH_BASIN_C_MAP`), ~94% WATER with two small
    BASIN_MUD/TREE islets; only existing terrain types.
  - **North Basin Open Reservoir (East)** (`NORTH_BASIN_NE_MAP`, chunk (3,0)) — the reservoir
    continuing east of `NORTH_BASIN_N_MAP`, same style; its west edge exactly mirrors
    `NORTH_BASIN_N_MAP`'s east edge; north/south/east stay open-water borders.
  - **North Basin Open Reservoir** (`NORTH_BASIN_NE2_MAP`, chunk (4,0)) — the reservoir
    continuing east of `NORTH_BASIN_NE_MAP`; its west edge exactly mirrors that chunk's east
    edge, while its north/east borders remain open water and its south edge matches the East
    Shore reservoir scenery.
  - **North Basin Eastern Woods** (`NORTH_BASIN_E_MAP`, chunk (3,1)) — south of the Open
    Reservoir East: top half almost all WATER, bottom half almost all forest (TREE). Its north
    edge mirrors `NORTH_BASIN_NE_MAP`'s south edge and its west edge mirrors
    `NORTH_BASIN_C_MAP`'s east edge; its forested south edge is blocked against the
    playable South Reservoir Road.
  - **North Basin Open Reservoir (East Shore)** (`NORTH_BASIN_E2_MAP`, chunk (4,1)) — south
    of the Far East reservoir and east of the Eastern Woods; its north/west edges exactly
    mirror those nonwalkable neighbours; east remains reservoir scenery and south is a
    blocked exact match against East Causeway.
  - **Thornmere — Upper Shallows** (`THORNMERE_UPPER_SHALLOWS_MAP`, chunk (4,4)) —
    90% open WATER scenery east of Northern Thornmere Fen and north of Thornmere
    Shallows. Three sparse REEDS/TREE remnants break up the water; the explicitly
    agreed southwest REEDS corner is the sole mismatch against both neighbouring
    edge sequences. No transition or content enters the chunk.

  The final accessible **North Basin — Mirewood**
  (`NORTH_BASIN_MIREWOOD_MAP`, chunk (0,2)) is a quiet flooded woodland using
  the existing `north_basin` encounter profile. Its one 85-cell connected
  walkable mass occupies only rows 1–9 and consists of REEDS, BASIN_MUD, and one
  EXPOSED_STONE remnant; WATER, TREE, and 20 TREE_IN_WATER tiles block the north,
  west, and entire bottom third. Two reciprocal structural east ranges, `[1,4]`
  and `[6,9]`, join Silt Flats. It has no content, alias, point transition, or
  map-specific runtime handling.

  The new accessible **North Basin — South Reservoir Road** (`NORTH_BASIN_SE_MAP`,
  chunk (3,2)) continues the South Approach road east through a reciprocal rows 7–8
  continuous seam: a REEDS shoulder widens the entrance while the PATH road remains
  one tile wide on row 8. The irregular GRASS/REEDS fen uses the harder `upper_reach`
  encounter profile, and there is no southbound road. Its north boundary remains
  blocked; a new reciprocal `[6,10]` east seam carries the one-tile row-8 PATH and
  four REEDS shoulders into East Causeway. Its broad south edge enters only the
  northern bank of Eastern Canal Banks.

  The accessible **East Causeway** (`EAST_CAUSEWAY_MAP`, chunk (4,2)) continues
  that road into the Eastern Reaches through a broad five-tile fen opening. Its
  western 73 walkable cells form one component, while ordinary mud/stone subsidence
  and WATER completely interrupt the road from column 11 eastward. The present
  blockage remains ordinary impassable terrain, and its established top-right
  examination remains available before and after MQ5. At MQ5, deterministic decoration
  and one active-bank operator expose an Empire-provided cable scow; `MainQuest >= 5`
  is the authorization, with no inventory token or duplicate ferry flag.

  The accessible **Eastern Bank** (`EASTERN_BANK_MAP`, chunk (5,2)) is the ferry's
  modest east-side threshold. Its full west edge remains WATER, so there is no
  ordinary movement seam across the washed-out span. A planked landing meets a
  maintained PATH continuing visibly to the east border. The map is safe and
  saveable, with no encounters, items, shops, dungeon, major NPC cast, or onward
  quest content; the ferry provides the safe return to East Causeway.

  The accessible **Eastern Canal Banks** (`DRENWICK_EAST_CANAL_MAP`, chunk (3,3))
  continues the Drenwick canal straight east with uninterrupted WATER across row 5.
  Its GRASS/REEDS fen has exactly two disconnected walkable components. The broad
  north seam is `[1,14]`; the west edge has independently seamless north-bank
  `[1,4]` and south-bank `[6,13]` ranges, leaving canal row 5 blocked. It uses the
  existing `far` profile / exact `FAR_ENEMY_TEMPLATES` reference on both banks. No
  PATH, bridge, NPC, item, quest, interaction, landmark, or decoration is authored.
  Its corrected east shoreline is `T W R R R W R R R W T W T W T`; reciprocal
  `[2,4]` and `[6,8]` REEDS openings now enter Canal Head without joining its banks.

  The accessible **Thornmere — Canal Head** (`THORNMERE_CANAL_HEAD_MAP`, chunk
  (4,3)) is a broad-water lake outlet where the uninterrupted row-5 canal widens
  directly east into Thornmere. Its two disconnected 10-cell REEDS shoreline
  shelves occupy only columns 0–3, use the existing `thornmere` profile / exact
  `THORNMERE_ENEMY_TEMPLATES` reference, and leave north/east/south nonwalkable.
  The south edge matches Upper Shallows exactly; no transition enters that scenery.

  The accessible **Northern Thornmere Fen** (`THORNMERE_NORTH_FEN_MAP`, chunk
  (3,4)) extends the south bank into a one-component rough fen loop joining
  Northern Fen and Thornmere. It uses the existing `thornmere` profile and has
  broad north `[1,14]` and west `[1,13]` seams plus split Thornmere shoreline
  ranges `[1,2]` and `[13,14]`. A broad irregular WATER inlet penetrates from
  the east into the now-authored inaccessible Upper Shallows; its WATER/TREE
  boundary remains entirely blocked. No PATH, item, NPC, quest, interaction,
  building, landmark, decoration, point crossing, or compatibility alias exists.

  Audit: 428 directed physical edges → ALIGNS 124 / BORDER 66 / BLOCKED 234 /
  INTENTIONAL_DISCRETE 4. Continuous eligibility counts segment entries instead:
  144 directed entries / 72 reciprocal segment pairs. See architecture.md
  "Scenery-only (inaccessible) chunks" and "Continuous seams".

- **Eastern Reaches’ second farmhouse is enterable.** The dedicated safe
  `ABANDONED_FARMHOUSE_MAP` is a quiet, saveable interior with no NPCs, items,
  encounters, quest hook, or supernatural framing. Four repeatable inspectables
  show children’s clothes left in a crate, a swept cold hearth, an ordinary farm
  tally ending with cart hire, and reeds forcing their way through bowed
  floorboards. Seven GRASS cells immediately around the MAP2 farmhouse are now
  REEDS; no regional edge, seam, or other established terrain changed.
- **The abandoned Thornmere lighthouse is enterable.** Its existing MAP5
  landmark at c9 r7 now opens from the safe west-side approach into five
  saveable, encounter-free discrete floors: a 5×5 ground room, three cramped
  3×3 stair landings, and a 4×4 lantern room. The lightkeeper’s cabinet grants
  one Elixir and one Reed Remedy through the persisted default-false
  `lighthouse_cabinet_looted` binding. The broken lens consults only
  `getActiveLighthouseObjective()`, granting the accepted route’s ring or gem
  at most one at a time and nothing before acceptance, after completion, or in
  malformed state. No regional grid or fingerprint changed; enemies remain
  deferred.
- **Small usability/content polish.** The debug menu is wide enough for its
  Legacy Regional Fallback row; Verdant Vale's field potion is now represented
  by the established inspectable sparkle and described as dropped in the grass;
  Aldric now explains carried-gold loss, home-chest storage, and the absurdly
  profitable monster economy.
- **Northern Fen Mire Toad spawning site.** A sparkle at tile (6,6) identifies
  a spawning bed and offers a repeatable investigate/leave choice. Investigating
  starts three consecutive Mire Toad fights, with jack/hen sex selected afresh
  for each fight. The sparkle persists after declining or defeat; after all
  three victories it grants one Reed Remedy and is removed through the stable
  pickup-id save path. No terrain grid, fingerprint, or save version changed.
- **Small player-facing clarity pass.** Merta's Sour Mushroom Soup now heals
  5 HP with an explicit message; Schilling's notice names the South Ruins;
  the broken causeway and the available Drowned gift sparkle; the gift has a
  specific notebook description; the Sunken Gallery cupboard/chest rewards are
  swapped; infirmary Esla uses her established sprite; Corvin's active favour
  has a notebook entry; curse-caused mishaps begin with “Cursed!”; and the
  on-screen debug-menu key hint is hidden. No grid, topology, or save change.
- **Faction tracts.** The Unshackled Flame's “The Wrong Side Won” is hidden in
  a cargo crate in Polwick’s back room, while the Reclaimers' “Everything They Own
  Was Made by Someone Else” is tucked beneath the Wend brewery's central vat.
  Small inspectable sparkles reveal both locations; both tracts open repeatably
  in distinct treatments of the established full-page parchment reader. Neither
  is a pickup or adds a flag, grid, topology, or save change.
- **Bounded ordinary player-defense mitigation.** Enemy-to-player attacks now
  cap normal mitigation at `floor(live enemy ATK * 0.80)` through one combat
  helper used by Attack, item response, Run consequence, and Observe paths.
  Cat Armor remains +99 DEF and is the sole declarative
  `defenseCapBypass: true` exception, preserving its legacy uncapped behavior
  against Takomo. That mitigation rule does not retune Takomo or existing
  equipment bonuses; player outgoing damage and `SAVE_VERSION` 4 are unchanged.
- **Starter weapon and equipment economy.** Aldric now issues Lély a Bronze
  Knife (+2 ATK) with the starting Leather Armor instead of an Iron Sword. All
  positive prices on wearable weapons, armor, shields, and accessories are
  doubled; consumables, quest objects, and zero-value/key items are unchanged.
  Existing saves rehydrate equipment prices from `ITEM_REGISTRY`; `SAVE_VERSION`
  remains 4.
- **South Ruins Rovan placement and continuity.** Rovan stands one tile east of
  his former entrance-hall position, leaving both stair tiles clear, and now
  recognizes Lély's three years in the fens instead of treating her as a new
  arrival. No grid, topology, quest, or save change.
- **Quest notebook/source polish.** The Weight Discrepancy now has a
  stage-accurate active notebook entry; Still Water is offered only by Mabel,
  with the Fen Sickle remaining hidden and non-interactive until that
  conversation; and the Doctor's Letter has a specific Special Items summary
  and can be reread there in full. No grid, topology, or save change.
- **Historical checkpoint (through suite 128):** the following audit and validation
  totals describe that earlier increment. Current merged totals are above.
- **128 tests** (`test/cases/01-…128-`), `node test/run.js` — all passing at that checkpoint.
- **Transition audit**, `node test/transition-audit.js` — reset-state
  isolation pass (26 fields including the active-map check), 125 maps, 254 fixed-destination transitions, 8
  preserved-coordinate transitions, 42 house doors (0 problems), 49 tile
  constants cross-referenced — clean, no findings.
- **`validateGameData()`** (call from the browser console or the debug
  menu's "Validate Data" row) — **0 errors, 4 warnings**, all intentional
  (see below), across 125 maps, 125 metadata entries, 30,000 tile cells, 148
  edge transitions, 180 NPCs, 122 item placements, 129 enemy templates, 629
  dialogue/text entries, 189 save-flag checks, 68 map features, 77 pickup ids,
  19 chest ids.

## The 4 current warnings, and why none needs fixing

1. **`NOTICE_BOARD` is `isDecorative` and walkable** (`Tile Properties`
   group) — intentional, documented in `TILE_PROPERTIES`'s own `notes`
   field: it's a stand-in-front-of-it interactable, not a blocker, unlike
   most decorative tiles.
2. **`Takomo` has no dedicated battle sprite** (`Enemies` group) — a real,
   long-standing gap that was previously invisible: the old `validateEnemies()`
   only checked pooled templates + Pale Sentry, so scripted bosses like Takomo
   were a blind spot. The #4 enemy-template registry now structurally checks
   every template, which correctly surfaces that Takomo falls back to the
   generic battle sprite (`drawBattleGenericEnemy()`). It renders fine; giving
   it a bespoke sprite is a deliberately separate art task (out of scope for the
   identity/validation pass), so the warning is left as an honest TODO.
3. **One dialogue line (`npc.student_a1`) is 549 characters** (`Dialogue`
   group) — the renderer word-wraps it fine; flagged only because it's a
   genuine outlier against the rest of the game's dialogue (median ~57
   chars). Cosmetic, not broken.
4. **One apartment description line (`npc.apt_desca`) is 346 characters**
   (`Dialogue` group) — it likewise word-wraps correctly and is only flagged
   for being longer than the validator's review threshold.

(The ten pooled enemy templates that once warned for missing sprites — Hollow,
Fen Shade, Tomb Sentry, Crypt Revenant, Wall Tendril, Dripping Maw, The Seep,
Pale Drowned, Silt Hag, Pale Sentry — all got bespoke sprites earlier; and the
old "scripted/boss enemies validateEnemies structurally can't see" blind spot is
now gone — the #4 registry checks them all, which is exactly how Takomo's gap
finally became visible.)

## Recently completed infrastructure (this development arc)

In roughly the order built:

1. **North Basin region** — 4 new maps (South Approach, Reservoir, Silt
   Flats, and the Badlands skeleton — since fleshed out and renamed
   West Shore, see the content pass below), the region's first real
   random-encounter content (Silt Crab, Mudflat Strider).
2. **`EDGE_TRANSITIONS`** (`world-transitions.js`) — a second, additive
   transition mechanism for broad open borders between adjacent maps,
   alongside (not replacing) the original one-tile point-transition system.
   Retired 4 point-transition tile ids (84–87) in favor of it for the North
   Basin links.
3. **`MAP_METADATA`** (`data.js`) — central per-map bookkeeping (display
   name, region, type, items, encounter pool, save/encounter permissions),
   migrating `locationName()`/`currentItemList()`/combat's pool selection
   for plain outdoor maps off hand-written per-map branches.
4. **Debug map inspector / warp tool** — a non-modal HUD overlay (`I` key)
   showing live map/tile/encounter/transition info, plus a debug-menu-driven
   warp-to-any-map tool with bounds/walkability validation.
5. **Expanded `validateGameData()`** — from a flat registry-presence check
   into a ten-category content linter with error/warning severity, grouped
   output, and a structured `{errors, warnings, counts, errorList,
   warningList}` return object.
6. **`TILE_PROPERTIES`** (`tiles.js`) — per-tile metadata (name, category,
   tags, encounter eligibility, water/road/wall/transition/decorative/
   secret flags) layered on top of the existing numeric tile constants and
   `WALKABLE[]`, plus 8 helper functions (`isTileWalkable`,
   `isTileEncounterEligible`, `tileHasTag`, etc). `WALKABLE[]` itself is
   unchanged and remains the actual source of truth for collision.
7. **`MAP_FEATURES`** (`interactions.js`) — replaced the
   `INTERACTION_REGISTRY` pilot entirely with a general `inspect`/`trigger`
   content-authoring system (conditional text, once-only flags, debug
   inspector integration, full validation coverage). See `architecture.md`'s
   "Interactions" section for the complete design.
8. **Quest-flag save binding registry + versioned migration** (`save.js`) —
   replaced the hand-maintained `QUEST_FLAG_SCHEMA` string list and the
   ~85-line manual `loadGame()` restore block with a single authoritative
   `QUEST_FLAG_BINDINGS` registry (key / default / get / set / lexical-vs-
   window kind per flag). `QUEST_FLAG_SCHEMA` is now *derived* from it, and
   `saveGame()`/`loadGame()` read/write the registry generically (missing
   fields fall back to declared defaults, never to current-session state).
   Added a real `SAVE_VERSION`=2 layer: a per-step `SAVE_MIGRATIONS` registry
   and `migrateSave()` coordinator that upgrades an old (v1) save forward,
   backs the original up under `verdantVale_save_backup_v1` (never
   overwritten) and rewrites the normal key to v2 — while **never** deleting a
   save it can't understand (malformed / future / unversioned / missing-step
   all return false and leave the file on disk untouched). `validateSaveFlags()`
   now checks the registry structurally instead of a copied list. Covered by
   the new **test 51**. See `architecture.md`'s "Save/flags" section.
9. **Stable identity for pickups, chests, and enemies + version-3 save**
   (`data.js`/`maps.js`/`combat.js`/`save.js`) — every persistent placed pickup
   (47), openable chest (9) and enemy template (53 = 40 pooled + 12 scripted + 1
   inline "23") now carries an authored, immutable id (`pickup_`/`chest_`/`enemy_`
   `<snake>`). Runtime registries: `PICKUP_REGISTRY` (discovered from
   `MAP_METADATA.items`), `CHEST_REGISTRY` (from `OPENABLE_CHESTS`), and
   `ENEMY_TEMPLATE_REGISTRY`; enemy clones into `combat.enemy` carry the id, so
   the two identically-named Mire Toads (and several cross-pool duplicates) stay
   distinguishable. `SAVE_VERSION` is now **3**: pickups/chests persist as
   `collectedPickupIds` / `openedChestIds` (stable ids), NOT array positions or
   per-chest fields, so reordering or adding a pickup never changes an existing
   save. A sequential `SAVE_MIGRATIONS[2]` converts v2 → v3 via frozen legacy
   snapshots (positional field → ordered ids; per-chest field → id); v1 saves run
   v1→v2→v3, backing up only the original source version write-once. Unknown ids
   are preserved (not erased) and never touch gameplay. New registry-driven
   pickup/chest/enemy validation (the enemy check removed the old special-enemy
   blind spot — which is how Takomo's missing sprite finally surfaced). That pass
   was identity + validation only; a later pass (**item 17**) makes those stable
   ids authoritative at runtime — combat/render/Observe dispatch now key on id,
   not name. One incidental fix: the Roddon Way potion (`pickup_roddon_way_potion`),
   previously omitted from persistence entirely, now persists like every other
   pickup. Covered by the new **test 52** (test 51 extended to the v1→v3 chain).
   See `architecture.md`'s "Save/flags" section.
10. **Canonical location-transition boundary** (`world-transitions.js`) — one
    authoritative `LOCATION_STATE_BINDINGS` registry of the ~25 mutable
    location-context fields (each with a neutral default + get/set), and one
    `transitionToLocation({ mapId, x, y, facing, state, cooldown })` helper that
    validates the whole destination (map/coords/facing/state-keys/invariants)
    then resets all location state to neutral, applies the destination's
    explicit overrides, moves the map, lands the player, and sets cooldown — all
    atomically (an invalid destination changes nothing). Every normal runtime
    transition (dungeon floors + rooms, sluice floors + Sealed Room, Sunken
    Gallery, towns/districts/buildings/houses/school stairs, bridge both ways,
    edge transitions, debug warp, defeat relocation) is now a thin wrapper over
    it that keeps only its own story side effects. **Debug warp and the
    transition-audit reset now share the registry** — no more hand-copied
    flag lists (the class of bug that once dropped `inBasinChamber`/
    `inSunkenGallery`). No save-format change (still v3, no migration), no
    player-visible change. Covered by the new **test 53**; the transition audit
    (25-field reset isolation, 236 fixed / 20 preserved / 42 door landings) all
    stays clean. See `architecture.md`'s "The canonical transition boundary".

Each of the above shipped with its own new/updated `test/cases/*.test.js`
file (23 through 26 cover the debug tools, tile properties, and map
features; 51 covers the save binding registry + migration; 52 covers stable
persistence ids; 53 covers the canonical location-transition boundary) and a
full `validateGameData()`/regression/transition-audit pass before being
considered done.

## Latest content & gameplay pass

Built on top of the infrastructure above; each item shipped with a regression
test update and a clean `validateGameData()`/audit pass.

1. **North Basin — West Shore** — the region's 4th map, previously the
   "Badlands" skeleton, fleshed out into the reservoir's west bank: an uneven
   eastern shoreline (the water edge ripples between roughly cols 11–14 rather
   than a straight vertical wall), a reeds/mud fringe, stranded waterline
   stakes, and a fisher's hut near the shore (reuses the `TRAPPER_HUT` tile —
   no fisher-specific tile added for one prop). 4 new `MAP_FEATURES`
   inspectables (fisher's hut, reservoir shore, waterline posts, west warning
   stakes). Its south link to the Silt Flats was the **last remaining North
   Basin point-tile transition** (tiles 90/91, `NORTH_BASIN_W_EXIT/ENTRANCE`)
   and is now an open `EDGE_TRANSITIONS` crossing (cols 1–10, x preserved;
   cols 11–14 stay border because the Silt Flats' reservoir finger, WATER,
   backs onto that side — an open edge there would soft-lock). Tiles 90/91 are
   now unused/dead: left defined (not formally retired in `TILE_PROPERTIES`
   like 84–87) as a conservative choice to stay off the tiles/rendering/
   movement machinery — safe to retire later. Renamed `data.js`/`MAP_REGISTRY`
   label Badlands → West Shore; test renamed `20-north-basin-badlands` →
   `20-north-basin-west-shore`.
2. **Burn status effect + Polwick's fire attack** (`state.js`, `combat.js`,
   `movement.js`, `render-battle.js`) — a combat-only damage-over-time status,
   **Burn**: a random 0–20 HP each turn with its own message line, cleared
   when the battle ends (it can't exist outside combat, so it needs no save
   persistence). Polwick — a firelit rareborn — now sometimes casts a fire
   attack when he lands a hit: extra scorch damage plus Burn, with a short
   fireball cast animation and a flickering `BRN` HUD tag. Polwick-only; no
   broad combat-balance change.
3. **Key items (`keyItem` flag)** (`state.js`, `combat.js`, `input.js`,
   `render-ui.js`, `render-entities.js`) — quest items flagged `keyItem: true`
   are filtered out of the equippable/usable/sellable inventory (via a shared
   `inventoryItems()` helper) while still shown in the notebook's Special Items
   section. Applied to the 2nd MainQuest's **Dispatch Letter** (was an
   equippable "accessory" — you could accidentally equip or sell the quest
   letter) and the new **Tweezers** item.
4. **Small content additions:**
   - **Rareborn spotting-rhyme** — a Calwick school child recites a
     hair-vs-eye-colour rhyme (canon: interesting *hair* colour signals a
     rareborn thread; interesting *eye* colour is purely cosmetic). A Drenwick
     school child starts the same rhyme and trails off if the player has
     already heard it (`rareborn_rhyme_heard` save flag; both children were
     previously filler-only).
   - **Abandoned Drenwick apartment** (`drenwick_apt_c1_u4`) — former resident
     (Ossian) removed; a searchable dresser (yields a Potion + Reed Remedy,
     once) and a floor sparkle that grants the **Tweezers** key item once.
     New save flags `abandonedAptDresserLooted` / `abandonedAptSparkleTaken`.
   - Player's-house window moved from the east to the north wall (cosmetic).

New save flags this pass: `rareborn_rhyme_heard`, `abandonedAptDresserLooted`,
`abandonedAptSparkleTaken` (all added to `QUEST_FLAG_SCHEMA`/`saveGame()`).

## Newest pass — main-story pacing + the East Sluice Sealed Room

1. **Post-MainQuest-3 rest week + reservoir assignment gate** — after Petra
   pays the fen post ticket (`MainQuest = 3`), the supervisor closes out the
   Polwick/Essa matter in outcome-aware wording (killed / reported /
   claimed-nothing — what he was *told*, via the new `fort_report_filed`
   flag, not what actually happened), orders the rest of the week off, and
   only offers the next main assignment (the drought-exposed reservoir bed
   north of Drenwick — a missing basin observer, and the supervisor plainly
   acknowledging the job is dangerous) from the first workday after the next
   Dayoff
   (`mq4_available_day = day + (5 - day % 5) + 1`). One main-story path in
   all three cases; the assignment sets `reservoir_quest_started` and
   `MainQuest` stays 3 until that quest (not yet built) completes. Notebook
   entries cover resting, returning, and the assignment. New save flags:
   `fort_report_filed`, `mq4_available_day`, `reservoir_quest_started`.
2. **East Sluice Sealed Room** — a hidden room now exists below the Deep
   Works. It is a **separate registered map, `SLUICE_SECRET_MAP`**
   ("East Sluice — Sealed Room", treated as `sluiceFloor` 4), reached only
   by walking through two `FALSE_WALL` tiles at Deep Works r7 c12-c13 (the
   east pocket's dead end) onto `SLUICE_SECRET_ENTRANCE` (tile 99, renders
   as plain sluice wall — deliberately zero indication); `SLUICE_SECRET_EXIT`
   (tile 100) returns to the pocket. The room contains **the Tallyman
   encounter** — `SLUICE_SECRET_ENEMY_TEMPLATES`, rolled at 1/64
   (`SLUICE_SECRET_ENCOUNTER_CHANCE`) via `inSluiceSealedRoom()`
   (movement.js/combat.js); atk 55 outclasses every boss, fleeing is the
   intended response — **and four related inspectables** on bespoke visible
   tiles 95-98: carved markings, eleven notches, an old blood stain, and an
   unsigned works clerk's journal (`MAP_FEATURES.SLUICE_SECRET_MAP`).
   **Lore boundary:** the room is deliberately unexplained (pre-war erasure
   tone); LORE.md was intentionally *not* updated and should stay untouched
   unless the room becomes story-important.
3. **Fenna's wine quest gate** — "A Bottle for Her Father" is now offered
   only at `MainQuest >= 2`; below that Fenna worries about the drought
   reaching the fen mushroom beds instead (seeding the quest's ingredients).
4. **Outdoor-map water edges (cosmetic)** — border TREE tiles were swapped
   to WATER where the adjacent interior tile is water or reeds (both tiles
   are impassable, so collision/encounters/transitions are untouched):
   MAP3 (north lake runs off the NW edge; south marsh drains off the
   bottom), MAP4 (the Thornmere opens off-map on the lower west/east and
   the whole south edge), MAP5 (open sea on all sides of the spit except
   the west landing), MAP3_N2 (the Drenwick canal now flows off both map
   edges instead of dead-ending into trees; the NE bog continues off-map
   under the causeway). Other outdoor maps keep tree borders — no interior
   water reaches their edges (and North Basin's dry edges are the drought
   story; the hidden meadow's tree ring is deliberate).
5. **Rest-week inn reactions** — on the Dayoff(s) between the fen post
   close-out and the reservoir assignment, the office staff at the Calwick
   inn get outcome-aware dialogue about the Polwick matter: Supervisor,
   Petra, and Corvin key on the filed report (`fort_report_filed` — they
   never magically know about an unreported kill), Esla keys on
   `smugglers_dead` itself (she closes the registry files, matching her
   office dialogue). Found-nothing playthroughs and post-assignment Dayoffs
   get the ordinary lines.
6. **Drenwick Dayoff closures** — `isClosedToday()` now covers
   `provision_store`; the Canal/Docks store door shows a closed notice on
   Dayoff instead of entering. The Drenwick school was already gated (same
   `isClosedToday('school')` as Calwick's); the inn/tavern deliberately
   stay open — Dayoff drinking is canon.
7. **Drenwick staff Dayoff relocation** — the office and school staff no
   longer vanish on Dayoff (`map: null`): Officer Veth, Holt, and Ms. Farne
   appear at the Drenwick inn, Officer Sable and Mr. Oben at the wash
   house, each with new off-duty dialogue (workday positions and dialogue
   untouched, including Veth's post-fort-quest commentary). Sable's old
   "absent on dayoff, coordinating northeast" comment was replaced — her
   new lines nod at it ("the Registry's northeast office doesn't answer on
   Dayoff either"). Test 30 sweeps the Dayoff inn/wash-house crowd for
   overlapping NPC positions.
8. **Daily office greetings** — the Supervisor and Esla open the player's
   first conversation of each day in the Calwick office with a
   "good morning" page (new save flags `supervisor_greet_day` /
   `esla_greet_day` record the last day each greeted). Implemented by
   prepending a page after the branch logic runs — safe because dialogue
   callbacks fire on the LAST page — via a thin `interactSupervisor()`
   wrapper around the renamed `supervisorDialogueBody()`, and at the Esla
   office block's single exit point (spread, not unshift: her rotation
   pages are shared array literals).
9. **The dream map (`DREAM_MAP`)** — the weekly strange dreams (rest in own
   bed, day % 7 === 3) now play with the player standing in a registered,
   all-white map: walkable `DREAM_FLOOR` (101) interior inside an invisible
   blocking `DREAM_EDGE` (102) ring (both tiles render identical pure
   white; the vignette overlay is skipped there so the white is total).
   `enterDream()`/`exitDream()` (world-transitions.js) stash and restore
   the waking world — map, position, facing, and the
   inTown/townBuilding/currentHouseId flags render.js keys its overlays on
   — with exitDream() wired as the dream dialogue's close callback. The
   stash is deliberately transient: the menu (hence saving) can't open
   during the dream dialogue. Movement is currently locked by the open
   dialogue, but the map is real and first-class specifically so the
   player can later walk around in it.
10. **Guild Hall furnished** — the Drenwick Guild Hall had NPCs (Foss,
    Cae) and a posting-board interact but rendered as a completely bare
    room: unlike every other Drenwick interior it had neither TABLE (33)
    blockers in its map nor a furniture overlay function. It now has both
    (`drawGuildHallFurniture()`, wired in render.js): north archive shelf,
    registrar's desk beside Foss, long members' table, and a visible
    freestanding posting board at r2 c13 — one tile north of the
    (unchanged) `GUILD_HALL_BOARD` reading spot, so the existing interact
    still works from where the player can actually stand (TALK_RADIUS 28 <
    a full tile). Also added Senna, a workday apprentice-post applicant
    planted in front of the board, echoing Ms. Farne's two-notices-where-
    there-were-nine placement lore.

11. **Calwick flavor pass + Basin Gull** — the starting town finally has
    environmental text: five new `MAP_FEATURES` inspectables (charter
    stone and public cistern on `TOWN_MAP`, water gauge and reed-drying
    racks on `EAST_TOWN_MAP`, a tenants' notice in
    `APARTMENT_CORRIDOR_MAP` — all Calwick-gated with the same
    `currentTownId` condition convention as the west survey marker, all on
    walkable street/grass/floor tiles clear of NPC/market/door
    positions). The cistern and gauge deliberately carry the drought
    story (three rainless months, "drought" now official, "same story up
    north"). Plus a third North Basin enemy, the **Basin Gull** —
    scavenger gull come inland for the die-offs on the exposed bed; now hp 28
    / atk 26 / spd 18 as part of the tougher MQ4 reservoir pool, with its own bespoke
    battle sprite (`drawBattleBasinGull()`, registered by id in
    `ENEMY_SPRITE_DISPATCH`). Test 34 covers all of it end-to-end.

12. **The Upper Reach, the unmarked chamber, and the Sunken Gallery** — the
    North Basin's 5th square (`NORTH_BASIN_NW_MAP`, north of the West Shore
    via a new cols-1-10 `EDGE_TRANSITIONS` crossing — the "one-line change
    later" the West Shore's row-0 border comment reserved) plus two areas
    hanging off it, both built on the full safe-entrance-area pattern (own
    flags `inBasinChamber`/`inSunkenGallery`, 8 new tiles 103–110):
    - **The Upper Reach** — the drained NW arm, exposed bed border to
      border, deliberately liminal: no NPCs, with normal wilderness
      encounters on BASIN_MUD and EXPOSED_STONE using its physical chunk's
      `UPPER_REACH_ENEMY_TEMPLATES` pool. Saving IS allowed here
      (`allowSave: true` — see the audit-pass note below for why). 6
      `MAP_FEATURES` entries carry the wrongness (fence line across open
      water, a too-high waterline, a pool that won't ripple, first-entry
      narration).
    - **The unmarked chamber** (`BASIN_CHAMBER_MAP`) — through a
      freestanding doorframe (`CHAMBER_DOOR`, r3 c12; renders as clean
      masonry with a flat black opening — and stays flat black from every
      angle and from both sides, per the audit-pass fix below; nothing is
      visible through it in either direction). Perfectly square room,
      seamless surfaces, no vignette (render.js skips it like the dream),
      locationName "No Recorded Location". Saving is blocked here. Same
      lore boundary as the Sealed Room: deliberately unexplained, LORE.md
      untouched.
    - **The Sunken Gallery** (`SUNKEN_GALLERY_MAP`) — the drought-uncovered
      dungeon, down `SUNKEN_STAIR` (r9 c4). Half the hall still flooded;
      encounters via `MAP_METADATA.encounterPool` fall-through (zero
      combat.js changes) using `SUNKEN_GALLERY_ENEMY_TEMPLATES` — Pale
      Drowned/Silt Hag at their exact Mire Vault stats (same creatures,
      existing sprites). Saving is blocked here too. Bootless footprints
      walk out of the water and end at the stair — deliberately
      unresolved environmental strangeness, same register as the rest of
      this area; not documented anywhere as the missing basin observer or
      any other specific person/thing (see the audit-pass note below).
    - **First pass, two mechanics**: `MAP_METADATA.allowSave: false` was
      runtime-enforced for the first time (input.js save-confirm guard +
      a "The record won't hold here." banner) across all three new maps.
      A later audit pass (below) corrected this to just the two interiors
      — see that entry for the authoritative `canSaveHere()` version. The
      three first-entry narration onceFlags are the first *persisted*
      `MAP_FEATURES` flags: window-native flags in `QUEST_FLAG_SCHEMA`,
      normalized (never clobbered) by `syncQuestFlagsToWindow()`, restored
      via explicit `window.*` lines in `loadGame()`.
    Test 35 covers the whole chain: real-movement edge crossing both ways,
    structural silence, trigger once-firing, chamber worst-case-RNG
    no-encounter guarantee, gallery pool wiring + combat render, and (as
    extended by the later audit pass) save-allowed-on-the-Reach plus
    menu-level *and* direct-`saveGame()` save-refusal in the two interiors,
    a round trip on the Reach, and pre-MQ4 accessibility/persistence
    proof. Test 20's "north edge is border" assertion was updated to
    expect the new open edge.

13. **Flag-dependent dialogue pass** — seven previously-static NPCs
    converted to the established `get dialogue()` pattern: base pages
    unchanged, flag-gated pages appended after them. Test 36 proves the
    base prefix is unaffected by which flags are set (with vs. without,
    at current runtime) — it does *not* prove, and was never meant to
    prove, that the base text is byte-identical to whatever the static
    array literally read before this pass's conversion; no pre-conversion
    snapshot was ever captured to compare against.
    - **Maren** (guard post): reacts to `fort_report_filed` (what was
      *filed*, never an unreported kill — same convention as the rest-week
      inn reactions) and to `reservoir_quest_started` (road advice).
    - **Edda / Orren / Foss** key on `reservoir_quest_started` — the job
      posting that skipped the board, an inn rumor seeding the missing
      basin observer, and the guild's documentation-class-three pedantry
      for uncovered masonry.
    - **Cres** keys on the permanent `window.basin_chamber_seen` discovery
      flag via a plausible reaction that isn't perishable evidence — the
      player's own decision not to ask the records clerk about a
      structure with no file.
    - **Rhen / Kest** originally keyed on the permanent
      `window.upper_reach_seen` / `sunken_gallery_seen` discovery flags
      too (pale basin mud on the player's boots, the smell of
      channel-bottom) — a bug, fixed in the audit pass below: physical
      evidence that repeated forever isn't plausible. See that entry for
      the corrected same-day behavior.
    Side effect: test 24's dialogue-overflow check needed a plain
    assignable dialogue array and had been borrowing Maren's — it now uses
    Tern (still static) instead.
14. **Roddon Way** — one new 16×15 outdoor fen map (`RODDON_WAY_MAP`),
    modeling a roddon: the raised, silt-filled bed of a long-dead creek,
    left standing as the surrounding peat drained and subsided over a much
    longer span than the current three-month dry spell. No settlement,
    dungeon, quest, boss, or new enemy — deliberately in scope-only for a
    single map square.
    - **Attachment point**: MAP3_N1's (Northern Fen) west edge, rows 4-9,
      via a new reciprocal `EDGE_TRANSITIONS` pair. That edge was entirely
      unused border (plain `TREE` for all 15 rows) before this, and the
      chosen row range sits with a full buffer row clear of the Mire
      Entrance (col 1, row 3) and the hamlet farmhouses (col 1, rows
      10-12) on the MAP3_N1 side — no existing entrance, house, or pickup
      touched.
    - **One new tile, `RODDON_SILT`** (111) — the ridge itself: walkable,
      deliberately *not* encounter-eligible (the safe route through),
      visually distinct from `BASIN_MUD`/`EXPOSED_STONE` on purpose (those
      already carry specific North Basin drought-terrain meaning
      elsewhere; reusing them here would blur two unrelated stories).
      Registered everywhere the architecture requires: `WALKABLE[]`,
      `TILE_PROPERTIES`, `window.*` export, `DEBUG_TILE_NAMES`, a
      `drawRoddonSilt()` case in `render-tiles.js`, and
      `RENDERABLE_TILE_IDS`.
    - **Layout**: the ridge enters at the crossing's full width (rows
      4-9), tapers to its normal 2-3 tile width, and winds northwest
      through two bends to a small rounded terminus/viewpoint — a
      winding fossil watercourse shape, not a straight road. Surrounding
      wet fen mixes `GRASS` (peat), `REEDS` (reed/sedge, concentrated in
      the lower ground), two small `WATER` pools, and a few single-tile
      `TREE` scrub clumps, none of which enclose any ground. Reuses
      `FAR_ENEMY_TEMPLATES` — MAP3_N1's own pool — for encounters; no new
      enemies. `allowSave: true`, ordinary rules, no special-casing.
    - **Six inspectables** (`MAP_FEATURES`, no `onceFlag` on any of them —
      ordinary observational text, not worth a persistent flag): a
      viewpoint that explains "roddon" in-world and is the only one that
      does; an exposed bank showing silt over peat; a curved old channel
      bend in the ridge itself; a leaning District Drainage survey post
      (subsidence predates the current dry spell — explicit); stranded
      eel stakes above a shrunken pool; and cracked peat in the low
      ground, whose caption is careful to blame *only* the current
      three-month dry spell for the surface cracking, not the ridge
      itself. No `LORE.md` changes.
    - A design-time bug worth recording: the first hand-transcription of
      the map grid accidentally opened the *west* border (col 0, rows
      4-9) instead of leaving it sealed — a copy/paste artifact from
      simultaneously editing MAP3_N1's own crossing tiles. Test 37's
      border-sealed check (not just the flood-fill) caught it immediately
      before this ever reached a save file; fixed by re-checking the
      transcription against the connectivity script's original output.
15. **Audit pass over items 11-13** — six targeted corrections, no new
    content, all existing behavior preserved except where explicitly
    listed below:
    - **Chamber visuals vs. text** — the standing doorframe and the
      chamber threshold render as flat black openings (`drawChamberDoor()`/
      `drawChamberExit()`, render-tiles.js — unchanged), but their
      inspect text (interactions.js) said the exterior mudflat was
      visible through them. Rewritten so nothing is visible through
      either opening, in either direction, with no depth/reflection/light
      cue — still restrained, still unexplained.
    - **Rhen/Kest physical evidence made temporary** — `window.
      upper_reach_seen`/`sunken_gallery_seen` are permanent discovery
      flags; keying Rhen's mud comment and Kest's smell comment on them
      directly meant those lines repeated in every conversation forever
      after one visit. Both now key on new same-day markers,
      `window.upper_reach_visit_day`/`sunken_gallery_visit_day`
      (movement.js, written every frame the player is physically present,
      compared with `=== day`) — session-only, not in
      `QUEST_FLAG_SCHEMA`, and explicitly cleared at the top of
      `loadGame()` (save.js) so a same-day load from an older save can't
      leak a "visited today" marker into a timeline where the visit never
      happened. Resting always increments `day` (three `rest()` functions
      in interactions.js, one defeat-handler in combat.js), so the
      comparison expires on its own the moment a day passes. Test 38
      covers same-day firing, expiry on rest, expiry across a load, and
      re-arming on a fresh visit. Cres's permanent chamber reaction (a
      remembered decision, not perishable evidence) was intentionally
      left alone.
    - **Five Calwick inspectables made visible** — the Charter Stone,
      Public Cistern, Water Gauge, Reed-Drying Racks, and Apartment
      Notice sat on plain street/floor/reed/grass tiles with nothing
      marking them. Four new small walkable decorative tiles
      (`CHARTER_STONE`/`CISTERN`/`WATER_GAUGE`/`REED_RACK`, 112-115) now
      sit at each inspectable's exact interaction coordinate, following
      the same walkable-prop convention `NOTICE_BOARD` already
      established. The fifth (`APT_NOTICE`, 116) is a dedicated tile
      rather than a reuse of `NOTICE_BOARD` itself: that tile's draw
      function hard-codes a town-market cobblestone base, which would
      render wrong inside an interior corridor. None of the five set
      `isDecorative: true` (that flag only feeds a cosmetic debug label
      and would otherwise multiply `validateGameData()`'s one documented
      "isDecorative + walkable" warning fivefold for no benefit — the
      convention is documented in each tile's `notes` field instead, same
      as `BASIN_MUD`/`EXPOSED_STONE`). Test 39 proves the coordinate
      match, walkability, renderability, real-keypress interaction, and
      that no NPC or house door was displaced — automated coverage stops
      there; **actual visual appearance in a browser has not been
      manually checked in this pass.**
    - **Save restriction narrowed to the two interiors** — "no safe
      haven" was over-applied to the entire outdoor Upper Reach in the
      original pass. Re-read as "no town/bed/healing/shelter," not "the
      whole region refuses to save": `NORTH_BASIN_NW_MAP.allowSave` is
      now `true`; `BASIN_CHAMBER_MAP`/`SUNKEN_GALLERY_MAP` stay `false`.
      A new single authoritative helper, `canSaveHere()` (save.js, based
      on `MAP_METADATA...allowSave`), replaces the inline check that used
      to live only in input.js — the save-confirm menu still consults it
      for the banner, and `saveGame()` itself now also calls it as its
      first line, refusing to write *before touching localStorage* on any
      blocked map regardless of caller. Test 35 (extended) proves saving
      succeeds on the Reach via a real `saveGame()` call and a full
      round trip, and proves refusal in both interiors at both the
      menu level and via a direct `saveGame()` call, with the stored save
      byte-for-byte unchanged after every refusal.
    - **Pre-MQ4 flexibility confirmed, not newly built** — nothing in the
      code ever gated the Reach/chamber/gallery on
      `reservoir_quest_started` (no `condition` on the `EDGE_TRANSITIONS`
      crossing, no check in any tile trigger); this was already true, just
      unproven. Test 35 now explicitly asserts
      `reservoir_quest_started === false` before the walkthrough starts
      and again after the save/load round trip, and confirms all three
      discovery flags are in `QUEST_FLAG_SCHEMA` for a future reservoir
      quest to read back. The reservoir chapter itself is still not
      built.
    - **Gallery footprints un-canonized** — the footprints' own inspect
      text (interactions.js) was already appropriately ambiguous ("They
      are not yours. They are not wearing boots.") and untouched; only
      this file's *description* of them as "a soft, unwired hook for the
      MQ4 missing-observer quest" was overreaching, and is corrected
      above (item 12) to describe them as unresolved environmental
      strangeness. No code or player-visible text change was needed for
      this one — a documentation-only correction.
    - **Stale documentation corrected** — the Schilling sequence-break
      entry (recommended-tasks, below) and test 36's description (item 13
      above) were both inaccurate; both fixed above rather than left as
      separate entries.
    Tests 38, 39, 40 are new; tests 20, 24, 35, 36 were updated in place
    (not superseded) to match the corrected behavior.
16. **Pre-MQ4 north-bridge admonishment** — reactive dialogue, no new
    map/quest/lore. The Imperial toll bridge north of Drenwick (MAP3_N2)
    is the only crossing of the canal onto the basin road, and the North
    Basin is deliberately reachable before the reservoir assignment
    exists. If the player crosses NORTH before `reservoir_quest_started`,
    `exitBridgeNorth()` (world-transitions.js) sets a new monotonic flag
    `north_bridge_crossed_early`; the next time they report to the Calwick
    office supervisor, `interactSupervisor()` (interactions.js) prepends a
    one-time light admonishment (he asks why they went up there and tells
    them off, mildly), gated by a second flag `north_bridge_scolded` so it
    never repeats. Both flags are ordinary `quests.js` let-bindings —
    synced, in `QUEST_FLAG_SCHEMA`, restored in `loadGame()`, and mirrored
    in validation.js's cross-check list — following the `supervisor_greet_day`
    / `esla_said_*` pattern exactly. The scold is gated on
    `!reservoir_quest_started`, so it never fires once the basin actually
    *is* the assignment; it's set synchronously (like the daily greeting),
    not via `dialogue.callbacks`, so it can't collide with a branch's own
    callback (e.g. the MQ4 assignment). The bridge remains the sole
    chokepoint north (the canal is impassable WATER except the gate), so
    the one hook reliably captures every northward crossing. Test 41
    covers the real northward crossing arming the flag, the one-time
    admonishment firing and not repeating, save/load persistence, and the
    four negative cases (after assignment, already-assigned, never-crossed,
    and a southbound crossing).
17. **Stable enemy ids made authoritative at runtime**
    (`combat.js`/`render-battle.js`/`validation.js`) — the authored, immutable
    `enemy_<snake>` template ids (from item 9) are now the **sole** runtime
    identity of an enemy; `enemy.name` is presentation only. Renaming an enemy's
    display name no longer changes its battle sprite, its Observe/lore, or its
    special combat behaviour. Battle-sprite selection moved from a
    `combat.enemy.name` if/else chain (and the `BATTLE_SPRITE_NAMES` name Set) to
    an id-keyed `ENEMY_SPRITE_DISPATCH` table (`id → { draw, dy }`), with an
    explicit `ENEMY_GENERIC_SPRITE_IDS` opt-in for the one enemy (`enemy_takomo`)
    that intentionally reuses the generic silhouette — so a missing/unregistered
    id is now a *diagnosable* case (`console.warn`), not a silent fallback.
    `ENEMY_OBSERVATIONS` is re-keyed by id (shared-identity variants aliased onto
    one entry), and the id-keyed special branches (Corpse Slug / Shade Wraith
    slither, Fen Witch poison, Mire Toad / Den Wraith flavour, Tallyman / Swamp
    Donkey intros) replaced their name checks. `validateEnemies()` now proves
    every registered id resolves to exactly one of sprite/generic, that
    sprite/generic/Observe entries only reference registered ids, and guards
    against name-keyed dispatch returning. No enemy stats, pools, weights,
    rewards, AI, dialogue, lore, map content, or save behaviour changed — the
    change is architectural only. Covered by the new **test 56** (load-bearing
    rename + break-then-restore checks); tests 19/28/34/35 migrated from
    `BATTLE_SPRITE_NAMES` to the id-keyed table.

18. **Regional content split** (`content/`) — the three largest authored files
    were split by region into 16 thin content files, strictly code-neutral (no
    gameplay/behaviour change): `maps.js` 2528→357, `npcs.js` 5844→2505,
    `interactions.js` 6373→2030 lines. Region grids/NPCs/interactions now live in
    `content/{maps,npcs,interactions}/*`, loaded before their facade in
    `index.html`. The facades keep the authoritative aggregates: `MAP_REGISTRY`
    (unchanged literal), `SIMPLE_NPCS`/`NPC_REGISTRY`, `MAP_FEATURES` (now built by
    `mergeMapFeatureFragments([...])`, which throws on duplicate map ownership),
    and the `INTERACT_HANDLERS`/`OVERWORLD_INTERACT_HANDLERS` priority tables.
    `interactWildsAndOutposts()` was split into the four consecutively-registered
    `interact{CalwickVale,ThornmereWilds,DrenwickApproach,NorthBasinWilds}()`
    handlers. Proven behaviour-neutral by a before/after equivalence manifest
    (MAP_REGISTRY, map tile hashes, per-map NPC order + NPC fingerprints,
    `NPC_REGISTRY`, per-map `MAP_FEATURES` order, handler tables, stable-ID
    inventories, transition audit, save version/bindings all identical). Covered
    by **test 58**. `SAVE_VERSION` unchanged (3); the only structural delta is the
    mandated 20→23 `OVERWORLD_INTERACT_HANDLERS` entries from the wilds split. See
    architecture.md "Regional content files".
19. **Enemy validation + balance report unified on the pool registries** —
    strictly code-neutral tooling/validation refactor (no enemy, encounter, map,
    combat, reward, or balance change). `ENEMY_TEMPLATE_POOLS` (combat.js) became
    the **sole** encounter-pool inventory, an array of `{ id, label, templates }`
    with stable authored `pool_<snake>` ids (16 pools). Both consumers now read it
    directly: `validateEnemies()` dropped its hand-maintained `*_ENEMY_TEMPLATES`
    list and iterates the live registry (adding pool-id/one-array-per-id/empty/
    reachability checks against `MAP_METADATA` both ways), and
    `test/balance-report.js` deleted its parallel `POOLS`/`SPECIALS` tables,
    deriving pools + scripted enemies from the registries and referencing them in
    scenarios by **id** (validated before simulation; unknown id → non-zero exit).
    Every registered pool/scripted enemy now appears automatically — curated
    scenario or a default auto-coverage run — which newly surfaced the 5
    previously-uncovered pools (Sluice top/sealed, North Basin, Sunken Gallery,
    Upper Reach) and Swamp Donkey; **all pre-existing balance numbers are
    byte-identical**. The report is now importable (helpers exported; CLI guarded
    by `require.main`). Also fixed a latent duplicate-id check so a template
    repeated for spawn weight / shared across pools is no longer miscounted.
    Covered by **test 59** (9 contract points + 6 break-then-restore checks).
    `SAVE_VERSION` unchanged (3). See architecture.md "Stable identity …" and
    "Validation".
20. **"The Struck Entry" — Corvin's favour (side quest, partial)** — Corvin, the
    district ledger clerk (canal family from past Drenwick), carries one record
    he's barred from fixing himself: his father's name was struck from the old
    Drenwick canal keeper's roll, and correcting a record he has a personal stake
    in would void it (the same neutral-party rule the Weight Discrepancy runs on).
    He asks the player, off the clock at the Calwick inn on a Dayoff, to recover
    the original towpath tally — offered at a **1/3 chance rolled once per Dayoff
    and remembered** (mirroring the Fourteenth File availability roll). New flags
    (quests.js, saved + window-synced): `corvin_favor_started` / `corvin_favor_done`
    / `corvin_favor_offer_day` / `corvin_favor_offered`. **Crucially cross-wired
    into Aldric's Weight Discrepancy**: Corvin now only countersigns the correction
    once `corvin_favor_done` — before that he deflects (pointing the player to the
    inn), so Aldric's quest can't reach its clean finish. His work-day office
    dialogue gains an in-progress line once the favour is given, plus a dormant
    resolved line and a reciprocity beat at the signature. **Intentionally partial:
    the resolution isn't built — nothing sets `corvin_favor_done` yet**, so
    Corvin's quest has no completion and the Weight Discrepancy's best ending is
    gated pending future work. Covered by **test 60** (offer roll, accept/decline,
    the signature gate, flag round-trip); tests 14 and 51 updated for the new
    precondition and flag snapshot. `SAVE_VERSION` unchanged (3).

Each item shipped with tests (27-30, 34-41, 56, 58, 59, 60), a clean `validateGameData()`
run, and a clean transition audit (all new enter/exit functions and
transition tiles are registered in `test/transition-audit.js`).

## Known risks / caveats

- **`validateEnemies()`'s old battle-sprite blind spot is now closed** (item 17).
  The sprite check no longer scans templates pool-by-pool and match-by-name (a
  path that couldn't see the scripted/boss templates defined outside the pools).
  It now iterates the **`ENEMY_TEMPLATE_REGISTRY`** — which already contains every
  pooled *and* scripted/special template plus the inline "23" — and requires each
  registered id to resolve to exactly one of `ENEMY_SPRITE_DISPATCH` (bespoke art)
  or `ENEMY_GENERIC_SPRITE_IDS` (intentional generic silhouette). A scripted enemy
  added without a sprite is therefore now an **error**, not an unnoticed gap.
  `drawBattleGenericEnemy()` remains the safety net, but leaning on it silently is
  no longer possible: a missing/unregistered id at combat time logs a
  `console.warn`, and the only enemy on the generic silhouette by choice
  (`enemy_takomo`) is explicitly listed and still raises the standing "deserves
  its own look" *warning*. When you add an enemy, wire its **id** into
  `ENEMY_SPRITE_DISPATCH` (or the generic set) — the validator enforces it.
- **`handleInteract()` (`interactions.js`) has been refactored** from a single
  giant `if`/`else if` chain into a priority orchestrator over named location
  handlers held in two dispatch tables (`INTERACT_HANDLERS` /
  `OVERWORLD_INTERACT_HANDLERS`; first matching location wins, mirroring the
  old else-if dispatch). Consumption is now **explicit**: a
  handler returns `true` to consume the interact press (inside a handler
  body, `return true` is what the old chain's bare `return` was), and the
  `MAP_FEATURES` fallback runs only when nothing consumed — guarded by
  `interactionUiOpened()` (dialogue/choice/shop/reading panels), no longer
  by `dialogue.open` alone. The old failure mode ("a scripted interaction
  that opens a choice menu but not dialogue lets MAP_FEATURES open a
  competing dialogue underneath") is fixed structurally. Remaining caveat:
  the individual handler bodies are still long hand-written proximity-check
  sequences — the refactor changed the dispatch/fallback skeleton, not the
  per-location content.
- **`movement.js`'s `update()` has a proven brace-counting trap** right
  after the world-item pickup loop — see `architecture.md`'s "Movement"
  section. Any future edit in that vicinity should be verified against a
  map with an *empty* item list, not just one with items on it.
- **`onceFlag` persistence is opt-in, not automatic** — a `MAP_FEATURES`
  entry's `onceFlag` works within the current session unconditionally, but
  silently does *not* survive save/load unless its name is also added to
  `QUEST_FLAG_SCHEMA` (`save.js`). `validateGameData()` warns when this is
  the case; it's not a bug, just something to check before assuming a
  once-only trigger/sign is meant to be permanent.
- **`RENDERABLE_TILE_IDS`/`ENEMY_SPRITE_DISPATCH` are hand-maintained**,
  not derived from `drawTile()`'s actual `case` statements or (for enemies)
  from any name (can't parse a file's own source from inside a
  running browser). They currently agree with reality; nothing but
  `validateGameData()` catches future drift.
- **Git history is sparse** — a repo now exists, but with only a couple of
  commits and no branch discipline; commit (or at least stage) before large or
  destructive changes rather than assuming you can cleanly undo.
- Two historical audit docs (`TRANSITION_AUDIT.md`, `QUEST_TRACE.md`) have
  been moved to `Archived : Stale md files/` and are no longer maintained
  or linked from current docs — their *findings* were fixed and folded
  into this file and `architecture.md` at the time, but don't treat the
  archived files themselves as current.

## Recommended next tasks

Roughly in priority order:

1. ~~Draw dedicated battle sprites for the 4 remaining scripted bosses~~ —
   **done**: Smuggler Guard (plain steel-armored guard, sword and shield),
   Polwick (copper-red Firelit hair, dirty tunic, bare-knuckle swagger), Essa (long
   brown hair, fire-red eyes, drawn bow), and Rainfish (translucent,
   drippy, deliberately quizzical-looking rather than threatening) all now
   have dedicated sprites. Every enemy in the game has a bespoke battle
   sprite as of this pass — see "Known risks" above.
2. ~~Expand `MAP_FEATURES` content for existing maps that have little or
   no environmental flavor text yet~~ — **done**: 8 new `inspect` signs
   added across 5 previously-uncovered maps (Drenwick West Residential,
   East Outskirts, and Waterfront — all three had zero NPCs and zero
   environmental text before this — plus South Ruins floors 1 and 6).
   The East Outskirts drainage notice and the Waterfront canal notice both
   deliberately continue the North Basin drought/water-level story
   ("consistent with reports from the northern basin district"), and the
   floor-6 sign references the same seepage lore already established in
   Fen Shade's "Observe" flavor text. `MAP_FEATURES` covered 7 maps / 17
   entries after that pass (now 17 maps / 49 entries, after the West Shore
   shoreline set, the Sealed Room set, the Calwick flavor pass — item 11
   above, which finally gave the starting town itself, its east side, and
   its apartment corridor their first environmental text — the Upper Reach
   pass — item 12, the Upper Reach/chamber/gallery signage — and Roddon
   Way — item 14, six inspectables). Still uncovered if more is wanted:
   Calwick's interiors, the rest of Drenwick's interiors, most dungeon
   floors, and most of the Thornmere fen proper (MAP3/MAP4/MAP5).
3. ~~Consider a dedicated regression test for the Schilling-the-bear
   sequence-break~~ — **fixed** (turned out to already be fixed in the
   underlying quest logic, just never confirmed by a test or reflected
   here): defeating or hugging Wrongteeth awards Schilling gated only on
   `!schilling_returned` (interactions.js's `killWrongteeth()`/
   `hugWrongteeth()`), never on `schilling_quest_started`, and Pip's
   `action()` (npcs.js) checks `stats.items.some(i => i.name ===
   'Schilling')` *before* checking whether the quest was ever started. A
   player who resolves Wrongteeth first, without ever having met Pip, can
   still turn the bear in and complete the quest normally. Test 40 proves
   this end to end (both the kill and hug branches) through the real
   boss-choice and NPC-interaction code paths, not just by granting the
   item directly.
4. **A full multi-district Drenwick walkthrough test**, and a save/load
   round-trip test for a specific mid-stage quest — both were suggested by
   earlier audits and never added; still open.

## Task difficulty guide for future coding assistants

**Safe for a lighter-weight/faster model, low architectural risk:**
- Drawing new battle sprites and adding the enemy's **id** to `ENEMY_SPRITE_DISPATCH`.
- Adding new `MAP_FEATURES` `inspect` entries (signs/plaques/notices) to
  existing maps — the system is generalized, validated, and the priority
  guarantee is already proven; a new inspect-only entry can't break
  anything else.
- Adding new tile ids for an existing `TILE_PROPERTIES` category (another
  wall/floor/decorative-blocker variant) as long as the checklist in
  `architecture.md`'s "safe entrance area" section is followed exactly
  (constant, `WALKABLE[]`, `TILE_PROPERTIES`, `window.X` export,
  `drawTile()` case, `RENDERABLE_TILE_IDS`).
- Writing additional regression tests that follow an existing test file's
  pattern closely (there are 32 to copy from).
- Adding new enemy templates to an *existing* pool with reasonable stats
  (validated automatically by `validateEnemies()`).

**Reserve for a stronger/more careful model:**
- Changing `handleInteract()`'s dispatch tables or consumption semantics
  (`INTERACT_HANDLERS` order, `interactionUiOpened()`, the
  matched-but-not-consumed fallthrough). Adding a proximity check *inside*
  an existing location handler is now a normal, lower-risk task — just
  `return true` once handled — but reordering handlers or touching the
  orchestrator loop can still silently change which interaction wins a
  press.
- Anything editing inside or near `movement.js`'s `update()` function body,
  especially near/after the world-item pickup loop.
- Any new "safe entrance area" (full 17-step pattern in `architecture.md`)
  — many small, easy-to-forget touchpoints across ~8 files, several of
  which fail silently rather than throwing if skipped.
- Save-schema changes (`QUEST_FLAG_SCHEMA`, `saveGame()`/`loadGame()`'s
  legacy-fallback branch) — real risk of breaking old-save compatibility.
- Changes to `validateGameData()`'s own architecture (new severity rules,
  new groups, changes to how `TILE_PROPERTIES`/`WALKABLE` cross-validate) —
  this is the safety net for everything else; a subtle bug here can hide
  real problems rather than just reporting a false positive.
- Anything reconciling `EDGE_TRANSITIONS` and point transitions, or
  changing how either resolves a landing coordinate — collision/soft-lock
  risk, and this exact area has had real, previously-shipped bugs (a water
  soft-lock, an asymmetric-range clamp) before this arc's fixes.

Travellers’ Rise reachability originally depended on the east-exit guard
because walkable off-road terrain bypassed (10,7). The integrated natural-choke
correction below closes that route while retaining the guard in both movement
modes. Test 199 searches the full regional graph with the trigger removed and
proves no onward route exists; stage 2 opens the ordinary route after the night.
Loading remains inert and the separate campsite entrance stays at (6,4).

### Integrated Mornay peninsula identity cleanup

The six peninsula map IDs now use NECK_ROAD, WESTERN_COVE, EASTERN_SHORE,
HARBOUR_SHORE, TOWN_APPROACH and EASTERN_POINT under EASTERN_FENS_MORNAY.
All production catalogues, placement/seam references, debug/save lookup and
source-derived evidence agree. Only names changed in that checkpoint: every
grid, coordinate, encounter permission and pool was retained. The current Mornay
exterior-skeleton section above supersedes its then-reserved marker.
No aliases or save migration are added: regional saves store canonical world
coordinates, which still resolve to the same placements under the renamed IDs.
The six maps retain their existing save restriction; malformed explicit retired
IDs still fail existing atomic validation.
SAVE_VERSION stays 5. The local campsite and all reviewed MQ5 story work are
integrated with the 22 enabled route chunks (11 easy and 11 hard profiles).

### Travellers’ Rise natural ambush choke

Three cells close the former staging shortcut: (11,4) grass → hills (119),
(11,5) rushes (89) → tree (3), and (11,6) grass → hills (119). All other grids,
seams, camp entry (6,4), return (6,5), pools and permissions are unchanged.
Removing trigger (10,7) from the tile graph leaves 121 reachable western cells
and no eastern-road access; retaining it connects 163 cells and all east exits.
The Impostor begins at (8.5,4.5), the cloaked Hollow at (10.5,3.5), and the
Handler retains (14.5,4.5). Their destinations remain (8.5,7.5), (10.5,5.5),
and (12.5,7.5). Preflight validates terrain, occupied cells, trigger exclusion,
all simultaneous actor positions and endpoint agreement before presentation.
Esla's post-victory campsite route uses row 6 to avoid the existing scrub at
(7,7). The original defensive east gate still blocks ambush/camp bypass and
opens after the existing stage-2 receipt. Load stays inert until deliberate
movement. Suite 217 covers graph and actual continuous/legacy input, while
199/201/207/208 retain payment, retry, save/load and one-time story coverage.

### Sera/Liora shared character scale and scene depth

The Bethany cutaway uses `SERA_LIORA_SCENE_METRICS` in `sera-liora-scene.js` for
normalized actor canvases, foot anchors, measured peer proportions and gait.
Sera's 146-pixel and Liora's 148-pixel neutral silhouettes differ by 1.37%; shared
facial landmarks are approximately 20 pixels. The nine Sera frames cover actual
four-direction room movement (left mirrors right), with a 0.20-second
gait and idle on dialogue/stop. The opening's existing 40-frame reveal projects a
validated floor approach (350,285) → (350,345), ending at the prior anchor.

`scene-depth.js` validates the complete draw plan before drawing: rear background,
world objects/actors sorted by finite ground depth, always-foreground effects,
then UI. Equal depths retain supplied order. It retains no state and consumes no
RNG. Bethany supplies exact-pixel bed masks at depth 350; actors behind draw first,
actors in front draw afterward. Collision remains owned by the unchanged room
movement authority. Waking Liora uses transparent poses behind original cover
pixels, never a resized opaque room patch.

No story text, trigger, save data, map grid or control handoff changes. Versioned
character assets and QA captures are documented in `Art/qa/sera-liora/depth-v2/`;
the supplied reference is QA only. Suite 260 covers pixels, scale, depth, animation,
route legality and rendering isolation. Existing cutaway tests retain lifecycle,
asset-failure, master-preservation and free-walk coverage with updated runtime
asset expectations.

The playable Bethany room now has four deterministic, repeatable interactions:
Liora, the breakfast-table starflowers, the window and the upper-right writing
desk. Authored position/facing approaches are validated against the transient
room collision owner; dialogue, active cutscene ownership and invalid approaches
fail closed. The same records and the existing door zone supply the familiar
blinking `SPACE` prompt only when their exact position-and-facing interaction is legal. Sera and Liora use
their stable speaker metadata, while room
observations use the ordinary narration style. No interaction changes flags,
rewards, saves or Lely's state.

The upper-right desk is reachable through the real gap between the breakfast
table and Liora's bed. The existing scene-depth primitive hides Sera behind the
bed on that rear route and restores her to the front on the near floor. The
post-wake `standing` phase selects a deterministic unmade-bed overlay with a
displaced pillow, loose diagonal sheet and gathered blanket, avoiding a second
bed-state flag. Sera's gait is now 0.20 seconds per frame (5 fps), 30%
slower in animation rate than 0.14 seconds, while her 90 px/s displacement and
40-update opening route remain unchanged. Suite 261 and native/2× captures in
`Art/qa/sera-liora/bedroom-v1/` cover the complete increment.

### Mornay public rooms — integrated main

The integrated Mornay town now contains 44 accessible rooms in 23 establishments, with input-driven reciprocal doors and save/load coverage for every room. The catalogue now contains 407 maps, including the three shop homes and the Eastern Fens expansion already on main. All 244 regional chunk fingerprints from that expansion are unchanged by the Mornay merge. The original 17 exterior topology and both safe gate returns remain intact. See `MORNAY_TOWN_PLAN.md` for the complete population, institution and story-reservation plan.

### Mornay population and services MVP

The populated town has 101 exterior and 199 interior speaking characters, 12 deterministic street patrols, four shops using existing inventory, two operational inns (30/40 gold), and a 15-character infirmary with ordinary staff, eight beds and one registered resonance healer. The corrected comparable Drenwick benchmark is 99 distinct non-party town characters; Mornay is 3.03 times that count. Nine residents have meaningful Reclaimer network ties, including three author-only confirmed members, distributed across eight districts. Three Imperial/watch staff address the movement. No new quest, reward, faction state or save flag was introduced.

The Civic Collegium is visibly walled and inaccessible; the hydrographic office, Old Fort rooms, story berth, island ferry and suspected meeting stair stay inert. Canonical faction terminology is Reclaimers throughout runtime dialogue and lore. No legacy faction identifier needed retention. Automated Chromium review exercises both gate routes, every door, shops, inns and treatment at 512×480 and 1024×960, with real-font dialogue checks and captured Canvas output; it is not a manual playthrough.

### Mornay residential refinement

Six houses, three four-flat blocks and four Hume boarding rooms now provide accessible domestic examples. Twelve closed residential frontages imply twenty further dwellings. The 24 added room maps preserve the 17-area street topology and all services/story reservations. All 300 identities remain; two pupils use existing workday/Dayoff schedules. Public rooms and households have role-specific furniture, directional/seated residents, short partitions and a room-only depth renderer. Interior names use the existing HUD title; useful exterior signs and flat numbers remain. SAVE_VERSION stays 5. See `MORNAY_TOWN_PLAN.md` for inventory, exact grid deltas, review decisions and verification.

### Mornay entrance orientation and shop homes

Eight south-entered buildings now arrive at their north interior doors, facing into the room. Historical saves at their former southern arrival remain walkable. Three of four shops—Kelm Provisions, Stern Apothecary and Sorn Work Gear—have accessible furnished family rooms upstairs, with wooden stairs and four relocated existing residents. All keepers remain operational downstairs. The inventory is now 21 accessible self-contained dwellings, twenty implied dwellings and four boarding rooms; population remains 300. No exterior grid, gate contract, service price, story hook or saved authority changes. See `MORNAY_TOWN_PLAN.md` for exact grid changes, navigation verification and representative screenshots.

### Regional mainland geography pass — Codex branch

The mainland pass extends the local authored window to columns -8…30 and rows -15…12. Live regional data contains 934 chunks (481 explorable / 453 scenery), including 174 explorable Great Fen chunks, 96 in the Southern Moraine, 67 in the Southern Countryside and 49 in the Eastern Mainland. Valmere remains extensive impassable freshwater with an irregular near shore; Mornay's footprint, gates and harbour stay in place. The new river arrives from the southeast, passes through a moraine gap and enters Valmere east of Mornay, with two ordinary timber crossings. Existing ferry, Rise ambush, camp sequence, canal and reservoir authorities are preserved. SAVE_VERSION remains 5. `REGIONAL_GEOGRAPHY_PLAN.md` records exact changes, drainage, limits, checks and walkthrough; `OVERWORLD_ATLAS.md` and its overview are generated from live data.

Final geography verification: 238/238 regression suites; 58 JavaScript syntax checks; validator zero errors and 14 baseline warnings; fingerprints and transition artifact match. Automated browser review passes 110 geography checks and 7,119 existing lifecycle checks, with zero browser errors. See the plan and `Art/qa/regional-geography/verification.json` for exact evidence and limitations.


### Overworld ownership performance correction — Codex branch

The expanded world exposed per-NPC whole-catalogue enumeration in `physicalMapIdForNpc()`. A revision-aware reverse content-key index removes that work while preserving explicit/ambiguous ownership, movement and encounters. The final matching Chromium comparison measures native grass walking at 59.98 fps / 119.96 pixels per second (previously 40.73 / 81.47), with mean render cost reduced from 23.061 to 1.089 ms; 2× render cost is 0.677 ms. The initial native post-fix sample's missed slots are retained and discussed in `Art/qa/overworld-performance/README.md`. Verification: 239/239 regression suites, zero validation errors / 14 existing warnings, 934 unchanged fingerprints, matching transition artifact, SAVE_VERSION 5, plus 82 targeted / 110 geography / 7,119 lifecycle browser checks. No geography or gameplay timing rule changed; the unrelated untracked visual atlas is preserved.


### Early-region camera framing and Thornmere closure

Northern Road/Blocked Path again clamp at their western edge; Eastern Reaches/Thornmere Fen again clamp at their southern edge. The wider geography and other cameras remain intact. MAP3 row 13 columns 9–12 and row 14 columns 10–12 are now water, and both directions of the former southern seam are removed. Myles confirmed that the southwestern bank should remain sealed for this pass; existing saves there need debug warp to leave. No replacement route or persistent authority is added. See `Art/qa/early-region/README.md` for exact deltas and verification. SAVE_VERSION remains 5.

Early-region verification passes 240/240 regression suites, 32 JavaScript syntax checks and 130 automated browser checks; validator zero errors / 14 existing warnings, all 934 fingerprints and the regenerated transition artifact match. This pass is delivered as a local checkpoint on `agent/codex`; it is not merged into main or pushed.


### Sera/Liora Part 2 — Bethany courtyard (review)

The bedroom door now enters a generated guesthouse courtyard with initial solo Sera control. Liora calls, walks from the doorway and joins a brief breakfast/Bethany/Skybloom exchange before the unchanged Drenwick infirmary awakening. This remains their last full Bethany day; deeper relationship insecurities, Lely/dream connections, breakfast gameplay, town exploration and battles are not introduced. Party, resources, regional grids and SAVE_VERSION 5 are unchanged. Verification passes 241/241 suites, 21 JavaScript syntax checks, zero validation errors / 14 existing warnings, unchanged fingerprints/transition artifact and 174 automated native/2× browser checks. Generated assets, all dialogue, twelve captures, exact files and manual checklist are documented in `Art/qa/sera-liora/courtyard-v1/README.md`. Work remains unstaged/uncommitted on `agent/codex`.

Courtyard text follow-up: mixed-speaker pagination now measures each page in its own speaker font, preventing Liora’s monospace text from overflowing after measurement in Sera’s italic font. The browser check measures emitted text directly; suite 43 covers differing fonts and speaker-preserving pagination. Dialogue and graphics are unchanged.


### Sera/Liora Part 3 — interrupted breakfast (review)

The approved courtyard now continues through a bounded paired walk into the adjacent breakfast terrace. A temporary keeper, empty table, separated kitchen yard/stores, inner access gate and two independently animated Buzzy Beetle scene actors establish a domestic interruption. Both protagonists volunteer; the keeper opens access and they walk into confrontation positions. The single pre-battle handoff then fades to the existing Esla infirmary awakening. No combat, enemy data, reward, Resonance technique, party membership, save schema or regional grid changes are introduced. Verification passes 242/242 suites, 24 syntax checks, zero validation errors / 14 existing warnings, unchanged fingerprints/transition artifact and 3,291 automated native/2× browser checks with zero combat starts. Asset provenance, final dialogue, captures, exact incremental files and visual limitations are in `Art/qa/sera-liora/breakfast-v1/README.md`. All work remains unstaged/uncommitted on `agent/codex`.

### Sera/Liora story-battle infrastructure — Pass 1 (review)

A reusable session-only story context now accepts authored party profiles, temporary inventory, registered encounters, a presentation label and once-only outcome handlers. Sera/Liora opening profiles start at 220/290 HP with four real equipment definitions using ordinary shared combat arithmetic. Existing sprites are registered with the shared read-only battle renderer. The canonical party/resources and SAVE_VERSION 5 are unchanged. The breakfast scene still fades before combat; playable encounter, spells, cooperative Tech, menus, retry/aftermath and second fight remain deferred. Mechanics and builds are recorded in `STORY_BATTLES.md`; Pass 1 evidence and file inventory are recorded in `Art/qa/sera-liora/story-battle-pass1/README.md`.

### Independent offensive Resonance — story Pass 2 (review)

Null and Rainbow extend the shared Resonance effect, target and immutable-history
contracts. Explicit private story bindings give Sera/Liora Attack / Resonance /
Item / Run, with only their respective spell. Void/Prism metadata, deterministic
power-minus-DEF damage, exact living-enemy targeting, Strain 1 and copied damage
presentation reuse the existing command authority. Canonical Quickbloom,
ordinary initiative, Lely resources, SAVE_VERSION 5 and the breakfast fade remain
unchanged. No Buzzy Beetle combat stats exist; actual lethality/tuning, playable
handoff, cooperative Tech/scheduling, retry/aftermath and second fight are deferred.
Mechanics/bounds are in `STORY_BATTLES.md`; scoped verification and limits are in
`Art/qa/sera-liora/story-battle-pass2/README.md`.


### Explicit Eclipse consent — story Pass 3 (review)

Eclipse now appears through shared Resonance for both Sera and Liora. Each must
confirm her own compatible choice; no partner action is auto-drafted. The two
choices schedule one combined action at their minimum effective Speed, including
gear, Muddied and retained Slither. One simultaneous all-enemy damage witness
uses the existing deterministic formula (provisional power 120) and applies
Strain 1 each; participant unavailability cancels once without cost or fallback.
Strict historical checks cover consent, initiative and exact surviving target
sets. Lely's state, SAVE_VERSION 5, ordinary action scheduling, prior assets and
breakfast behavior remain unchanged. No beetle combat templates/playable battle
handoff, retry/aftermath or second fight is added. All work remains unstaged and
uncommitted on agent/codex for Dot's review. See
`Art/qa/sera-liora/story-battle-pass3/README.md` for verification and limits.


Pass 3 eligibility follow-up: every participant must explicitly know the selected
technique through static authored `knownTechniques` metadata. Sera knows
Null/Eclipse, Liora Rainbow/Eclipse and Esla Quickbloom. Affinity/identity alone
never grant a technique. The shared participant check gates menu availability,
raw preflight and detached replay; no save/capability schema changes. Suite 266
adds an otherwise eligible partner lacking Eclipse, with atomic rejection and
canonical-state checks. Changes remain uncommitted for Dot's review.


### First playable breakfast battle — story Pass 4 (review)

Breakfast now enters the shared two-allies/two-Buzzy-Beetles command engine after
the existing confrontation. The authored beetle is HP64/ATK2/DEF4/SPD4, XP/gold0,
with ordinary capabilities and no random pool. Actual endpoint tests prove two
landed noncritical hits, possible earlier critical kills, one-spell kills and
1–2 HP incoming damage. Explicit Eclipse consent/minimum effective Speed,
Strain, items, Run, immutable playback and outcome acknowledgement use existing
authorities. Victory gives a short aftermath and the established one-time
infirmary return. Escape/defeat retry only the temporary encounter; faults retain
diagnostics. A direct scene checkpoint preserves canonical resources. Approved
art is reused with sunny background/clear sprite separation. No Lely resource,
new reward/quest flag, save-schema or second-fight change. SAVE_VERSION5 remains.
Scoped evidence and native/2× browser captures are under
`Art/qa/sera-liora/story-battle-pass4/`. Work remains unstaged and uncommitted on
agent/codex, stopped for Dot's review before further work.


### Sera/Liora storeroom continuation — stage 1, awaiting Dot review

The first victory now leads through the keeper's cautious question and a storeroom
crash to a larger easy Buzzy Beetle among flour bins. A warning and Sera's Eclipse
suggestion leave ordinary commands and both explicit cooperative selections intact.
The same story context carries HP, persistent statuses, equipment and inventory;
local retries restore only the current fight's entry. The generated storeroom
background includes flour bins, spilled flour and scattered flowers, using the
approved courtyard/breakfast plates as references. First-fight mechanics and
existing artwork remain unchanged. Flour-covered supplies and the server's
question lead to an inert review boundary. Courtyard return, improvised breakfast,
pinky promise, eating hold and final hospital completion remain deferred until
Dot's review. No Lely resource, save-schema/version or random-pool change.
See `Art/qa/sera-liora/storeroom-stage1/README.md` for evidence and walkthrough.
Work remains unstaged and uncommitted on `agent/codex`.

Follow-up: both Sera/Liora fights now use the shared blocked escape policy. Run
remains visible but cannot escape or trigger a retry; defeat retries remain local.

Visual follow-up: acknowledged storeroom victory now selects a separately
registered flour-covered breakfast-supplies plate. Both plates load before room
entry; the battle keeps its approved original plate. Rendering reads the existing
secondCleared state only. Mechanics and the pending final-breakfast stage are unchanged.


### Sera/Liora final courtyard breakfast — stage 2, pending final review

Dot's stage-1 review passed. After the flour-covered supplies/server scene, the
travellers now return to the approved sunny breakfast terrace. Bread, fruit and
tea accompany quieter plans for their remaining Bethany day, returning in time
for Skybloom, and a pinky promise to stay together as always. New generated stills
show them seated and eating, then linking pinkies. A two-second hold on the
promise precedes the fade into Lely's unchanged infirmary awakening; the former
post-promise eating animation is removed.

Accepted battles, blocked Run, shared-context carryover/current-fight retries and
the visual flour reveal are unchanged. Natural completion occurs exactly once;
only a true story entry sets the existing opening-complete flag. Debug replay,
held-input protection, callback invalidation and Lely resource isolation are
covered by suite 269 and the native/2× browser route. SAVE_VERSION remains 5.
Evidence, dialogue and the walkthrough are under
`Art/qa/sera-liora/breakfast-ending-stage2/`. Work remains unstaged/uncommitted
on `agent/codex`, stopped for final review.


## Playtest refinements — early assignments through Bethany breakfast

Supervisor directions identify the East Sluice hatch. Esla explicitly explains
first-level sluice safety, optional treasure/HP and road encounter safety; only
her spoken words are green, with neutral narration and UI. She also explains an
owned Fen Mask rather than crowding its shop stat label. Merta tends a visible
soup pot at Hollis’s northeast hearth. Mabel names the gold received. Sena’s
correspondence and the cat’s picked-up coin/key appear in the Notebook through
existing quest stages; no new saved flags or inventory duplicates exist. The
MQ3 Calwick board points to Pip at school.

Polwick’s guard remains after sparing him; reconsideration remains possible until
the final “found nothing” report. Highwaymen answer ordinary interaction and are
labelled Highwayman. The ambush’s existing rewards now have a visible receipt.
The campsite’s 72 blocked WATER perimeter cells become blocked TREE cells, with
identical walkability, interior cells and exit. No regional grid changes occur.
Trollbane prevents regeneration for the whole combat. Eight Fens enemies have
authored creature sprites and measured formation bounds, removing their eight
missing-art warnings. Validation has six existing warnings and no errors.

Null/Rainbow/Eclipse effects and the seated-breakfast/pinky-promise stills retain
the accepted shared-engine mechanics, current-fight retries, blocked Run and
Lely isolation. The promise pauses for two seconds before exactly-once hospital
completion. Runtime remains SAVE_VERSION 5. Changes are local and uncommitted.

### Cutaway arrow controls and Chapter 2

Arrow keys now share the cutaway’s WASD movement, facing, animation and collision
path in all three playable areas; held aliases clear when scripted control ends.
After the final promise/fade, an owned three-second “Chapter 2” card appears before
Lély’s infirmary awakening. Input/save ownership and the existing completion flag
remain with the scene until the card finishes. No maps or save fields change.

### Mornay Regional Office dead end and South Rows tenement

The Regional Office now refuses meaningful help at MQ5: Magistrate Marit Voss, two idle investigators and administrators send the party between Records, copying, requisitions and Maura's local harbour desk. Fourteen existing NPCs have MQ5-specific responses concerning Dreyfuss's death and Garrick's disappearance; Esla objects through the established green speaker metadata. The errands are repeatable dialogue only, per user direction. No report handover, quest/reward/faction flag or MQ5 advancement is added.

South Rows now has three floors of eight units, with four units per floor empty on workdays and occupied by existing workers on Dayoff. Four existing children keep house instead of going to school. There are 300 distinct residents (95 exterior / 205 interior on workdays), 67 Mornay rooms and 1130 total maps. Twenty new tiny flats, two landings and a hidden attic are registered through existing room authorities; original room IDs and saved positions remain valid. The attic visibly houses covert Reclaimer printing, mutual aid and disputed criminal logistics, without identifying members or resolving the missing men. Other story reservations remain closed. See the current-pass errand ledger, housing matrix and exact eight-cell grid delta in MORNAY_TOWN_PLAN.md. SAVE_VERSION stays 5.

## Wetwoods / Thornmere terrain refinement (2026-10-25, uncommitted)

Primary `main` working tree: 114 new inaccessible western woodland chunks; 28 existing scenery/reserved-south grids refined (4,874 cells), including a substantial Thornmere basin connected to its old northern shallows. Uses existing tiles only. No camera code, settings or global bounds changed; no new starting-area access. All 454 ordinary-play/protected regional grids and the exact early/ferry/onward reachable tile sets are unchanged. Four completely submerged reserve chunks become scenery-only; stable IDs remain. Regional inventory: 1,058 chunks (477 placement-enabled / 581 scenery), 1,244 total maps including the previously uncommitted Mornay rooms. SAVE_VERSION 5. See the current section of `REGIONAL_GEOGRAPHY_PLAN.md` and `Art/qa/wetwoods-thornmere/README.md` for exact deltas, artifact provenance, verification and review locations. Existing Mornay work is preserved; no commit or push requested.


## Valmere wilderness shoreline (2026-10-25, uncommitted)

Scenery-only refinement: 45 existing grids / 4,321 cells now form irregular fen banks, a rounded wilderness spit and gravel coves along the far eastern lake shore. Every playable grid, Mornay’s peninsula/harbour and all town content, camera settings, access permissions, seams and encounters remain unchanged. No new tiles or chunks; SAVE_VERSION 5. Counts remain 1,058 regional chunks / 1,244 total maps. See `Art/qa/valmere-shoreline/README.md` for exact incremental files, deltas, rendered comparison and verification. Earlier uncommitted work is preserved.


## Polwick’s back room and Esla visits (2026-10-25, uncommitted)

The fort has a rear cargo room northwest of Polwick, entered through (4,3). Eighteen former wall cells become floor/a ledger table; every original floor, exit and NPC position is retained. Four additional solid cargo crates have altered labels and broken seals. Two freight ledgers expose smuggling; the existing Flame tract now sits in the rear crate at (1,4), unchanged and repeatably readable. No loot or quest effect is attached to either inspection.

After the fort report, a living Polwick speaks with recruited Esla in three completed conversations: she recognizes the illicit trade but lets it go for Lély, rejects a coded Flame overture, then answers small talk about the drought. Only Esla’s words receive her green speaker style. One ambient counter, `polwick_esla_visit_stage`, uses the established save binding registry, defaults to 0 in older v5 saves and saturates at 3 on dialogue completion. SAVE_VERSION remains 5. The earlier arrest/retry choice and all death/execution rules are unchanged; the existing lighthouse dialogue resumes after these three exchanges. If no lighthouse dialogue applies, drought talk repeats. No MainQuest, outcome, reward or faction state changes. See `Art/qa/polwick-fort/README.md` for verification and walkthrough.

## South Mornay Watchhouse and Jail (uncommitted)

Added `MORNAY_WATCHHOUSE_MAP`, entered from South Upper East (12,10), immediately north of East Gate. Booking, staff, notices and waiting benches are accessible; two communal cells, two singles (ten beds total) and a yard/privy are visible behind a locked screen. Existing Hadrin, Anric and Vannic identities staff it; Vannic returns to Wold's Inn on Dayoff. Old Fort redirects custody enquiries here. No bribe transaction, confiscation inventory, prisoner quest, MQ5 advancement or new save state. Mornay has 68 rooms / 17 exteriors; global catalogue 1245 maps. Only one existing grid cell changes (building → door); no regional or camera change. See MORNAY_TOWN_PLAN.md for layout, staff and walkthrough; suite 327 covers input navigation, sealed rear, repeatable interactions and save/load departure.

Watchhouse verification: **263/263 regression suites pass**; 48 changed/untracked JS files pass syntax; validation **0 errors / 6 existing warnings**; all 1058 regional fingerprints unchanged; transition audit regenerated only for the new room and verified read-only. Automated Chromium 1×/2× controls and visual inspection pass, including 17 text pages fitting actual Canvas bounds. SAVE_VERSION 5. Work remains unstaged/uncommitted.


## The Struck Entry / Sedge Hollow (2026-10-26, uncommitted)

Implemented Corvin's remaining favour as a human rescue expedition. Iswen Dorr, his childhood friend on Mornay's Middle Lower West waterfront, directs the party to her mother Heddra at Sedge Hollow. The old Drenwick-office shelf remains an alternative lead; no address-fetch prerequisite was added. Seven discrete maps branch from Great Fen Gravel Spur (8,-3), with four required visible fights and one optional harder cache fight. All use existing enemies, sprites and canonical combat, including solo Lely and temporary Esla absence. Existing regional grids, camera and main-story gates are untouched.

Rescued Heddra moves to Wold's Gate Inn and injured Belric to Mornay Infirmary, preserving one identity each. The original tally and a carved childhood boat lead to Corvin's restrained family scene and restoration of his father's name. His countersignature, the player's cabinet-filing choice and Renn's 60g reward remain separate. Four defaulted save bindings use SAVE_VERSION 5; clearance, rescue and one-time loot persist. No party recruitment/equipment writes, escort engine or new bureaucratic chain. See `STRUCK_ENTRY_PLAN.md` for exact locations, formations, rewards, state ownership, verification and file inventory.

Initial expedition verification (before the geography correction below): **270/270 regression suites pass**; **909 browser assertions** cover both display scales through rescue, delivery, filing and Renn's payout. Syntax checks pass for all 96 currently changed/untracked JS files; validation is **0 errors / 6 existing warnings**. Transition audit regenerated for seven maps/thirteen local doors and verified read-only; regional fingerprints unchanged. Catalogue now 1,254 maps / 497 NPCs / 149 items, SAVE_VERSION 5. No commit, merge or push; earlier uncommitted work remains preserved.

Geography correction: Heddra moved from Drenwick to Sedge Hollow after her canal-crew cooking work ended, carrying papers saved from the emptied office. Iswen’s childhood and present Mornay waterfront work explain the lead. Sedge Hollow now has natural channels, a timber footbridge, cottages, kitchen gardens, drying reeds and peat; it is not a canal outpost. Drenwick’s modest canal to the western river and its locks remain unchanged. Existing internal IDs and historical tally name stay stable; the four rescue battles, optional cache fight and Corvin resolution are preserved.

Correction verification: **270/270 full regression suites pass**; focused suites 333/334 pass all **16 lifecycle/navigation scenarios**, including the new forwarding-address and footbridge save/load checks. The browser fixture passes **909 checks** at 512×480 and 1024×960 through all five fights, rescue, delivery and filing; no browser errors. Automated route replay is distinct from manual marker entry/exit and visual inspection of the hamlet, footbridge and dialogue. All 96 dirty/new JavaScript files pass syntax. Validation: **0 errors / 6 existing warnings**. Transition audit matches read-only; no artifact regeneration or fingerprint edits. SAVE_VERSION **5**. All other pre-existing file bytes are preserved. Branch remains `main` at `d2861931401ccb6256137ae76646610cecb48084`; nothing staged, committed or pushed. Shared checkout now has 77 modified tracked paths and 37 untracked paths, including earlier work.

## Pinky-promise animation study (2026-10-27, uncommitted)

The debug menu has a separate **Pinky Promise Animation** entry: a three-second, 24-pose illustrated study playing at 8 frames per second across four six-pose sheets, generated from the existing breakfast promise art. Enter/Space replays; Escape/backtick returns to the menu. It freezes gameplay and writes no story/save state. The actual Sera/Liora cutaway, its stills and timing remain unchanged. This is limited-frame animation with some generated detail drift, for art review rather than automatic production adoption. See `assets/previews/sera-liora/README.md` for provenance, exact prompts and controls.

Preview verification: **271/271 regression suites passed**, 15 JavaScript syntax checks passed, validation **0 errors / 6 existing warnings**. Real-browser debug entry, replay, distinct animation poses and Escape return checked. Save version 5, maps and geographic artifacts unchanged. No production cutaway file or original artwork changed. Work is uncommitted.

24-pose verification: **271/271 full regression suites passed**; focused suites 133/335 pass, including all 24 poses at 125 ms and delayed/failed sheet loading. All 15 dirty/new JavaScript files pass syntax checks; validation reports **0 errors / 6 existing warnings**. Native browser controls exercised playback, replay, movement isolation and Escape return. The original production still hash remains unchanged; no production cutaway, map, geographic artifact or SAVE_VERSION 5 change. Four generated six-pose sheets replace the old preview registration; the old sheet is preserved. Everything remains unstaged and uncommitted.


## The Fleck (2026-10-28, uncommitted)

Mornay now extends north from North Upper East into Net Lane, then east to Water Steps: two irregular, mostly-water town screens. The Crooked Oar tavern, Fleck House (two main-floor and two flood-prone lower apartments), smoking shed sales hatch, uneven landing, tethered rowboats and eleven residents are implemented. Nerys sells bait and smoked fish; Brenna sells food. The existing fishing game has a harder Fleck profile with more valuable perch/pike catches. Drenwick tuning is unchanged. No new travel/quest route, regional terrain, camera setting or save field; SAVE_VERSION remains 5. See `MORNAY_TOWN_PLAN.md` and `Art/qa/mornay/fleck-v1/README.md` for inventory, precise grid delta, verification and walkthrough. Earlier uncommitted pinky-promise preview work is preserved.

Fleck verification: **272/272 full regression suites pass**; 46 changed/new JavaScript syntax checks pass; validation **0 errors / 6 existing warnings**. All 1,058 regional fingerprints remain unchanged. The regenerated transition artifact adds nine maps/eighteen fixed transitions and matches read-only. Native browser movement, casting/timeout, stair descent/return and 1×/2× visual review completed; successful fishing/shop economics and exhaustive room save/load are harness tests. A new test RNG-isolation leak was corrected and the entire suite rerun. Existing preview work is preserved. Nothing staged, committed, merged or pushed; main remains at `4f45e8a608775cabaff6c25e25dd071b2f73eab4`.


### Mornay overworld approach and settlement marker — 2026-10-28

The lakeward road through the channel, Valmere shore and Mornay peninsula is now at most two tiles wide. Former excess paving becomes walkable grass; the road meets the town only at the paired southern gates. Four solid wall-marker cells now depict dense roofs, a northwestern fort and western harbour using appended tile IDs 131–133. This changes 200 cells in twelve existing chunks (196 path-to-grass, four solid-marker substitutions); all walkability, structural seams, camera policies, town maps and gate coordinates remain unchanged. Grass verges follow ordinary existing encounter-terrain rules where encounters are already permitted; pool assignments are unchanged. SAVE_VERSION remains 5.

Suite 337 checks exact terrain scope, width/connectivity, deterministic read-only rendering, and input-driven approaches, save/load and both gate exits in continuous/Legacy presentation. Historical geography checks retain their original hashes and reverse only the recorded later changes on detached copies. The atlas and twelve fingerprints are regenerated; the transition artifact is identical to its pre-pass Fleck version. QA evidence and the exact file/cell inventory are in `Art/qa/mornay/overworld-marker-v1/README.md`. Existing Fleck and debug-animation work is preserved; this pass remains uncommitted.

Final verification for this pass: **273/273 regression suites passed**, all 57 changed/new JavaScript syntax checks passed, validation zero errors/six existing warnings, all 1,058 fingerprints match, transition audit matches, and diff/conflict-marker checks pass. Native browser gate round trips and 1×/2× visual review are recorded separately from the 163 automated regional browser checks.


### Mornay marker shifted north — 2026-10-28

Follow-up to the road/marker pass: the two-by-three marker moves one row north within `EASTERN_FENS_MORNAY_TOWN_APPROACH_MAP` (now rows 0–2, columns 7–8). Its gates are at row 2; the former gate cells on row 3 become road. Water replaces grass at row 2, columns 6 and 9, preventing lateral entry. Nine tile values change in this follow-up; no other regional grid changes. Return landings remain (240,144)/(272,144), now two rows south of the gates, facing down. Town maps, cameras, seams and SAVE_VERSION 5 are unchanged. Exact deltas are in `test/fixtures/mornay-north-shift.json`; suite 338 tests side collisions, southern gate round trips/save-load and connected shore ground. See `Art/qa/mornay/north-shift-v1/README.md` for evidence.

North-shift verification: **274/274 regression suites passed**; 59 JavaScript syntax checks passed; validation zero errors/six existing warnings; all fingerprints match; transition audit matches. Manual browser checks confirmed blocked lateral approaches, both gate round trips and 1×/2× appearance. Nothing staged, committed or pushed.


### Mornay job board — 2026-10-29

South Upper East now has a notice board directing players to existing Iset,
Torlin and Gessa. Iset offers a 1,750g removal deep in the western Great Fen;
Torlin offers a 2,050g removal deep in the eastern Upper River Valley. Both use
shared canonical combat with existing monster artwork, explicit engagement and
ordinary retreat. Gessa's 350g inspection-packet errand goes back and forth through
Arlis and Maura. All three persist in the notebook, pay once and leave MQ5
unchanged. No NPC, map grid, camera or route changes. SAVE_VERSION remains 5 with
three defaulted stage bindings. See `MORNAY_TOWN_PLAN.md` and
`Art/qa/mornay/jobs-v1/README.md` for locations, verification and walkthrough.

Verification: 275/275 regression suites passed; validation reports 0 errors and
6 existing warnings. All 1,058 regional fingerprints and the transition audit
artifact remain unchanged. Native/2× browser captures are in the QA folder;
full wilderness journeys and balance tuning remain manual playtest items.

### Peat-Bed Maw damage race — 2026-10-29

The optional western removal boss is now a giant mouth in the peat. It has
480 HP and uses Swallow after six complete rounds if still alive, defeating the
party through normal recovery. Sixth-round attacks and Bomb damage can win
before Swallow; retreat is still allowed. Dedicated programmatic art, an
on-screen countdown and a two-second engulfing animation replace the rootworm
presentation. Iset, Esla, field warnings, Observe and notebook explain the danger.
The Snapper, delivery job, terrain, locations, reward and quest/save stages remain
unchanged. See `Art/qa/mornay/maw-swallow-v1/README.md` for precise rule, tests,
balance evidence, screenshots and changed-file inventory.

Swallow verification: 276/276 full regression suites pass; validation has
0 errors / 6 existing warnings; all 28 changed/new JavaScript files pass syntax.
Chrome keyframe review and two-second playback checked at native/2× scale.
No save version, grid or geographic artifact changes. Work remains uncommitted.

### Great Fen tactical random encounters

Six stronger enemies and ten weighted formations now occupy the existing 174
encounter-enabled Great Fen chunks. Peatback is a plain tank; Drownlight rewards
Observe; Blackbriar Hound marks and lunges; Bell-Throated Toad charges Deep Toll
or the interruptible Witchlight Chorus with a Drownlight; Reedbinder binds;
Bladder Leech reacts to healing and ruptures when struck swollen. All have
programmatic sprites and idle motion, plus battle-view tactical cues.
No terrain, camera, access, Zolom, road, town, quest or save-schema changes.
SAVE_VERSION remains 5. Specs and walkthrough: GREAT_FEN_ENCOUNTERS.md.

### Valmere shoreline access and Serpentsmoke (2026-10-29)

The full land-bearing shore in columns 9–10 north of row 0 now has connected
foot access: 88 tree cells opened across 13 grids and 11 formerly scenic chunks
made playable, with ordinary Eastern Fens hard encounters on those new chunks.
Existing Great Fen pools remain unchanged. Camera settings and water are unchanged.
Zolom remains at (7,0), preceded by a session-only entry warning; (8,0) now uses
ordinary hard encounters. Henric sells Serpentsmoke for 60g upstairs at Sorn Work
Gear, with Messa's MQ5 paperwork dialogue supplying the tip. One use escapes a
Zolom-only fight without rewards. It cannot unlock other bosses. MQ5 and save
version 5 are unchanged. Exact deltas and verification: Art/qa/valmere-access/README.md.

MQ7 final verification: **290/290 full regression suites**, 72 JS syntax checks,
zero validation errors/six existing warnings, 1,059 matching fingerprints and
matching transition artifact. Automated native/2× Chromium walkthrough: 4,830
checks and 62 captures. No human manual full-world playtest claimed.


### Esla Seed Dart — uncommitted review

Level-11 Esla now has a Bloommarked, exact-target offensive Resonance ability:
Seed Dart costs one ordinary Dart Seed and applies Strain 1. Damage is
`max(1,75-target.def)`, using shared offensive Resonance. Ten seeds accompany
production MQ5 recruitment once; existing recruited characters learn through
level authority without re-recruitment. Stern Apothecary sells seeds for 4g;
two examine-only seed pods use ordinary stable pickup persistence. No terrain,
quest progression, enemy reward rolls or save schema changed. Reagent-free
techniques retain their result shapes; shared reservation and historical
inventory witnesses support canonical, Lab and story owners. See `SEED_DART.md`.

Seed Dart final verification: **293/293 full regression suites**, 99 changed/new
JavaScript syntax checks, zero validation errors/six existing warnings, all
1,059 fingerprints and the transition artifact unchanged. Automated Chrome
passed 124 assertions with ten native/2× captures. SAVE_VERSION remains 5;
work is unstaged and uncommitted. Full evidence and file list: `SEED_DART.md`.


### Esla Wildspore — uncommitted review

Wildspore is a starting Bloommarked Resonance spell: one living enemy's normal
hit chance is reduced by 75% for its next two action rounds; Esla takes Strain 3.
No reagent, damage rider or persistent flag. Ordinary attacks, counters and
Meat Paw's strikes use the same existing hit rolls with reduced hit probability.
Guaranteed effects keep their existing behavior. Cleanup/retry and historical
playback are covered; Save version 5, geography and Seed Dart supply are unchanged.
See `WILDSPORE.md` for mechanics, evidence and the exact incremental file list.

Wildspore final verification: **294/294 full regression suites**, 11 incremental
JavaScript syntax checks, zero validation errors/six existing warnings; 160
Wildspore and 124 Seed Dart automated browser assertions passed. Native/2×
menu and message captures inspected. Save version 5 and geographic artifacts
unchanged. Left unstaged/uncommitted; evidence and exact files in `WILDSPORE.md`.

## 2026-11-07 — Outer scenery border and western river

The regional map is now 41 × 30 (x=-9…31, y=-16…13): 138 new inaccessible,
encounter-free, unsaveable scenery chunks with neighboring terrain continued.
The western river extends north from its former (-7,-5) head through sealed
western scenery and south through the added border. All existing playable grids,
canal/tunnel connection, structural seams, content and save schema are preserved.
The eventual river source/coast remains undecided. Current interactive atlas
regenerated. Exact terrain changes and verification:
`Art/qa/world-border-expansion/README.md`.

## MQ7 follow-up — payment and Root Well vision

The 175g fee remains deliberately insulting. Esla challenges it, Voss calls the additional work discretionary, and Esla openly loses confidence in Mornay’s officials. The optional Root Well now has a one-time walking vision using the existing white dream space, exact return and a concerned Esla aftermath when she is present. Default-false `lantern_cave_vision_seen` preserves the receipt in v5 saves. No grids, enemies, reward values or dependencies change. Evidence: `Art/qa/shingle-underpass/follow-up.md`.

## Wildseed Tonic

Added a battle consumable that raises one random combat stat (Attack, Defence or Speed) of a chosen living party member by 1–5 points for the current battle. Repeated doses stack; victory, escape and defeat cleanup remove the bonuses. It cannot be used from the field inventory and does not change saved base stats. Existing Greybank guarded supplies, the deep South Ruins vault and Shingle Underpass’s cart-locked Abandoned Siding each include one tonic, using their existing one-time receipts. Existing rewards remain; already claimed caches stay claimed. No maps or shop stock changed. Details and verification: WILDSEED_TONIC.md.

## 2026-11-21 — Three-chunk mainland scenery extension

The overworld covers columns −12 through 34 and rows −19 through 16. The 462 new scenery chunks continue the western river, its separate southern woodland channel, Valmere’s shore and the adjoining biomes. All 1,230 previous chunk records and the travel graph are preserved. The 1,692 chunks include 489 placement-enabled chunks and 1,203 scenery chunks. See [the interactive atlas](Art/qa/claude-visual-atlas/overworld-atlas.html).


## The Last Collection — Fenmark Post Company (uncommitted)

Merrin in Drenwick’s Fenmark office offers an optional 150g recovery and delivery
job on behalf of Ariana the archaeologist. Ariana’s sealed letter is addressed to
the herb-keeper in Calwick. If Esla is present at acceptance, the two discuss
a name stone and the fen custom of water burial. Jost at the canal docks, or the relay clerk’s copy of his report, points to
two Fen Lurkers guarding a mailbag beside the Northern Road’s eastern pond.
Return the bag to Merrin, identify a recipient from an outdated envelope address
(with Merta’s optional help), deliver the sealed letter to Wrenna, and return her
receipt. No deadline or main-quest progression; Esla contributes when present.
The bag, sealed letter and receipt appear in Special Items at their respective
stages. Combat uses existing enemies and rewards; escape/defeat permit retry.

Verification: the complete regression ran 318 suites: 317 passed and the
exhaustive item-parity list required the three new key papers. That list was
extended without weakening assertions; its rerun passed all 122 checks. The
new quest suite exercises solo/party and continuous/legacy input routes,
save/load, older v5 saves, malformed-data atomic rejection, forged battle
completion, escape/defeat, absent scheduled witnesses and duplicate callbacks.
Browser automation used keyboard events at each site, debug travel between
sites and boosted combat stats for brevity; it completed and paid 150g.
Native 512×480 and 2× captures were inspected for dialogue and scene readability.
This is automated browser evidence, not a human balance playtest.
Final checks: 12 JavaScript syntax checks passed; validation reports zero errors
and six existing warnings; all 1,692 regional fingerprints match; the read-only
transition audit matches its existing artifact; `git diff --check` is clean.
No artifacts were regenerated. Checkpoint reset coverage also passed. A SHA-256
comparison against the task-start snapshot found no changes outside these 15
files. Everything remains unstaged on main, with its starting HEAD unchanged.

Incremental files (earlier uncommitted edits in shared files are preserved):
`fenmark-post.js`, `index.html`, `interactions.js`, `items.js`, `npcs.js`,
`quests.js`, `render.js`, `save.js`, `scripted-party-encounters.js`, `validation.js`,
`test/cases/51-save-binding-registry-migration.test.js`,
`test/cases/171-party-command-status-hardening.test.js`,
`test/cases/382-fenmark-last-collection.test.js`, `architecture.md`,
`PROJECT_STATUS.md`. No terrain, camera, NPC placement, enemy balance or generated
geography artifact changes belong to this quest. SAVE_VERSION remains 5.

Manual walkthrough: speak to Merrin off Drenwick Market’s east lane; ask Jost
at the docks (try the relay clerk on Dayoff); walk from the Northern Road east
to the eastern pond’s east bank and inspect the bag; win or escape/retry; return
to Merrin; ask Merta in Hollis Farmstead; deliver to Wrenna southwest of Hollis;
return to Merrin for payment. Check Special Items and reload with each paper.


## Chapter 1 playtest, notes 32–38

Four numbered marginal notes in the South Ruins point to the hidden vault in
the deeper east passage. The notebook preserves the words from inscriptions
already read. Morden waits below the Calwick office, east of the board, even on
Dayoff once the wraith is dead. Pek stays away until the inspector clears his
house. The 210 HP Den Wraith can cast the Void Walker’s wardable splinter.

The Receiver awards 500 XP and 500g on acknowledged victory. The Calwick
Supervisor records Dreyfuss’s death and leaves Garrick missing on Drenwick’s
roster. Filing the report fixes the value of a pay slip. Petra pays 20, 75, 150
or 250g in her office on working days, including the Elixir or Warp Stone for
the two upper tiers. Already-paid reports in older saves remain settled.

The stone returns to Calwick and to Drenwick or Mornay after a visit. Older
saves can prove visits through a completed local delivery or their saved town.
A town without evidence unlocks on the next ordinary entry. Debug travel retains
its full catalogue. No map grids or save version changes.

Files touched by notes 32–38 (other pending edits in shared files predate this pass)

`PROJECT_STATUS.md`, `architecture.md`, `combat.js`, `content/interactions/calwick-interactions.js`, `data.js`, `debug-warp.js`, `enemy-capabilities.js`, `enemy-catalog.js`, `gallery-receiver.js`, `input.js`, `npcs.js`, `quests.js`, `render-ui.js`, `save.js`, `scripted-party-encounters.js`, `test/cases/51-save-binding-registry-migration.test.js`, `test/cases/122-warp-stone-reward.test.js`, `test/cases/143-explicit-combat-bindings.test.js`, `test/cases/153-gallery-receiver-encounter.test.js`, `test/cases/383-ruins-marginalia-pek.test.js`, `world-transitions.js`, `test/fixtures/world-border-history.js`.


## Chapter 1 playtest, notes 39–40

Esla brings a Reed Sabre, Waxed Field Coat, Willow Buckler and Charcoal Veil
when she takes the MQ5 assignment. With that equipment she has 28 ATK, 21 DEF
and 16 SPD. The veil wards poison. Each piece uses the existing slot, trade and
save rules. Players who have already recruited her keep her saved equipment.

Lély and Esla use one cumulative XP table. Levels 1–8 are unchanged. After
level 8 each additional level costs 50% more XP than the previous one, rounded
to a whole point. Level 9 requires 11,200 total XP, level 10 requires 18,400,
and Esla joins at level 11 with 29,200. The old late-game curve flattened out.
Continuing the new rule through level 20 raises the total at the cap from
400,000 to 1,242,376. Loading a version-5 save keeps earned XP and levels.
The next ordinary XP reward grants any level-ups now due.

For a browser check, load the MQ5 Assignment Ready checkpoint, speak to the
Supervisor, open the menu and press R to see Esla’s sheet. For a pacing check,
win a fight just below 18,400 XP at level 9 and check Lély’s level and XP.

Files touched by this pass

- Runtime and docs — `data.js`, `persistent-party.js`, `items.js`, `combat.js`, `PROJECT_STATUS.md`, `architecture.md`, `SEED_DART.md`.
- Tests — `test/wilderness-discoveries-browser.js` and these files under `test/cases/`:
  `127-bronze-knife-equipment-prices.test.js`, `155-formation-four-command-integration.test.js`,
  `171-party-command-status-hardening.test.js`, `179-mq5-esla-recruitment.test.js`,
  `191-universal-party-combat-compatibility.test.js`, `192-story-checkpoint-lab.test.js`, `193-paged-party-field-menu.test.js`,
  `196-party-unequip-and-resonance-availability.test.js`, `357-seed-dart-owners.test.js`,
  `362-mornay-equipment.test.js` and `384-chapter-one-levelling.test.js`.

## Travellers’ Rise ambush balance

The Highwayman now acts ahead of a typical level-9 Lély in a Fen Mask. The
Handler has the lowest HP, and the slower Bridled Hollow hits hardest and
retains its 20% Brace chance. The two humans carry 300g between them. Victory
awards 1,200 XP to each surviving member, one sixth of Lély’s 9→10 gap.
Escape, retry, item drops, random encounter pools and campsite progression are
unchanged. No map, save version or combat-engine changes were needed.

In 24 paired seeded battles, a level-9 Lély with average stat growth, Dragon
Blade, Shadow Cloak, Mithril Shield and Fen Mask fought alongside level-11
Esla in her recruitment kit. Raising only the Bridled Hollow’s DEF from 13 to
22 reduced basic-attack wins in formation order from 16/24 to 4/24. The same
24 seeds (7919 times trial number, starting at one) still yielded 24 victories
when focusing the Handler and using Seed Dart when available, without healing.
These trials compare strategies under controlled conditions.

For a playtest, cross the road trigger at Travellers’ Rise, try the Handler
first, and check the reward message before the camp scene. The encounter data
is in `enemy-catalog.js`. Regression coverage is in
`test/cases/199-travellers-rise-ambush.test.js` and
`test/cases/273-polwick-and-rise-playtest.test.js`.
