# Terms of the Will

## Walkthrough

1. Finish Voss’s MQ7 report, then read the notice at the Mornay Job Board in South Upper East. At Wold’s Gate Inn, in the West Gate district, speak to Tavish Vennick near the southeast corner of the ground floor (column 13, row 11). He offers 2,500 gold and gives the party written authority to enter his late uncle Aldred’s estate. A refusal leaves the offer open.
2. From Great Fen Bog Woodland at (0, −5), go west one square, north to (−1, −6), west to (−3, −6), then south into Western Wet Meadow at (−3, −5). Walk down the grass spur into the gate at column 13, row 11. Its private drive ends at Vennick House. All 238 mapped Wetwoods chunks are scenery. The estate uses this reachable frontage at the Wetwoods boundary. Returning through the gate puts the party in the same meadow at column 13, row 10.
3. The gallery opens west to the parlour and east to the dining room. The study is beyond the parlour and the kitchen is beyond the dining room. Face furnishings from below to inspect them. The parlour has the cup, coloured stones and Tavish’s notes. The dining room has the knife and the door he already unlocked. The fork is in the study and the spoon is in the kitchen. The four implements use protected key-item handling.
4. In the study, approach each stool from above and hold Down to push it south. Stand to the left of the desk and hold Right. Step into the space it leaves and inspect the wall recess. The slip reads “A toast to the host who boasts the most roast.” The notebook preserves the clue after discovery. Ring the bell at the west-side table to restore the furniture.
5. In the gallery, inspect the third portrait in the second row, the roast hog. Choose **Use an object → Cup → Use it**. Lély raises the cup. The compartment yields the Vennick Codicil and Toastmaster’s Cuff. An early deduction works as soon as the party owns the cup. Inspecting or cancelling is safe.
6. Take the codicil back to Tavish. He takes the proof and pays exactly 2,500 gold. The party keeps the cuff. Opening the compartment ends the examination immediately, including the interval before payment. On return you can inspect the portraits and furnishings. The stools and desk keep their final positions. Unclaimed tableware is put away, and the notebook retains the clue only if you discovered it during the examination. Unfinished house encounters and the optional chimney remain available.

## Battles and equipment

| Encounter | Group | XP per living active member | Shared gold |
|---|---|---:|---:|
| Parlour window seat | Two Lantern Moths and a Glasswing Bat | 815 | 16–36 |
| Dining-room sideboard | A Waspthra and two Marsh Rats | 958 | 22–44 |
| Kitchen pantry | Two Fen Rootworms and a Mudwrack Snapper | 1,186 | 42–72 |
| Incorrect confirmed answer | Two Glasswing Bats | 0 | 0 |

The first three fights pay once and use ordinary drop rolls. In a solo input regression, Lély killed the first Lantern Moth and escaped from the other moth and the bat twice. Each escape retained HP loss, awarded zero XP, gold or drops, and left both the reward ledger and room clearance unchanged across a save and reload. The subsequent victory paid 815 XP and 27 gold with no drops on that deterministic roll, recorded one clearance, and prevented replay. All six estate enemy types lack a departure ability. The existing exception for a defeated enemy in a fully cleared mixed formation, such as a Wisp alongside a departed Gull, still pays that defeated enemy’s spoils. Gallery fights skip XP, gold and drop rolls. The encounter policy leaves Glasswing Bat rewards elsewhere intact. In a deterministic balance simulation using basic attacks and fresh checkpoint resources, the kitchen fight left solo Lély with 13 of 120 HP.

**Toastmaster’s Cuff** occupies the accessory slot, grants +8 Speed and prevents Curse using the existing equipment ward. It drops once, from the compartment.

## The chimney

The vision triggers on the upward crossing near the middle of the kitchen chimney. The normal dream gateway restores the exact map, position and facing. Lély sees three white-screen pages.

> White, all the way out. A green line sweeps across a pane of glass.
>
> Something clicks each time the line passes through you.
>
> You step aside. The click comes from the place where you stood.

On return, a present, conscious Esla says, “Lély? Keep your foot there. You missed the rung.”

## Checkpoint and verification

Open the backtick developer menu, select **DEV: Story Checkpoint Lab → Terms of the Will**, then confirm **Apply**. This replaces the running session, establishes the Greybank and MQ7 completion receipts and starts Lély and Esla beside the board. Stored save slots keep their original contents until an explicit save. The optional quest does not advance the main story.

- The live Voss turn-in writes `lantern_stage = 8`. The board checks the terminal stage and its prerequisites. Version 5 persists stage, clue and vision receipts, the three encounter victories and furniture positions. The shared inventory owns the tableware and codicil.
- Suites 372–375 exercise all 64 confirmed uses, cancellations, refusal and reconsideration, early deduction, failed entry, solo and Fallen-member rules, combat terminals, repeated visits, save/load, stale callbacks and exact-once rewards. Held movement tests cover mistakes, reset, reloading a displaced stool, the exact chimney return and all 14 directed doors in both regional modes.
- All three gallery doors occupy the outer walls. The west and east doors at (0,6) and (15,6) return the party to inward-facing landings at (1,6) and (14,6). The south door to Alder Drive is at (7,14). Entering from the drive places Lély on ordinary gallery floor at (7,13), facing up. Leaving puts her on the drive at (7,6), facing down. Held input crossed each doorway both ways in continuous and legacy modes. On the southward crossing Lély’s centre reached pixel (240,448), with the four footprint corners inside the gallery. Both arrivals stayed put for another 121 frames, past the transition cooldown. Moving the lower door changed only the two directed Gallery–Drive records in the transition audit.
- A separate headless traversal started inside Mornay West Gate, took the ordinary town exit and walked 699 tile-to-tile moves across 43 regional maps. The accepted-contract fixture reached the driveway after 42 seams and 11,176 moving frames. The run used deterministic encounter rolls. The early Calwick walkability graph remains separate from the gate.
- The Chrome fixture loads the production `index.html` in an isolated profile. Its two walkthroughs cover the board and inn, every gallery description, the three house fights, a wrong answer, furniture reset, clue rereading, the optional vision, victory pose, payment and saves. A second route opens the recess, leaves its paper unread, takes only the cup, and solves the gallery. Both before and after payment, the unclaimed utensil sites render empty, the paper disappears, and the notebook contains no clue. The party can still view the portraits. On a previously read route the notebook keeps its original clue. [Paid revisit to the unread recess](paid-unread-recess-1x.png) · [Cup-only notebook](paid-cup-only-notebook-2x.png) The browser substitutes placement for the long interregional leg. Keyboard events drive local walking and choices, with reproducible combat rolls.
- The browser recorded 814 successful checks at 512×480 and 1024×960, zero errors and 32 captures. Six crossings in each direction between the gallery and Alder Drive checked the full landing footprint, facing and stability after the cooldown. [Browser evidence](browser-results.json) · [Tavish making the offer](tavish-offer-1x.png) · [Gallery at native resolution](gallery-1x.png) · [Gallery at 2×](gallery-2x.png) · [Exposed recess](study-recess-2x.png) · [Raised cup](cup-raised-1x.png)
- The full regression command `node --max-old-space-size=6144 test/run.js` passed 311 of 311 suites. An earlier run exhausted a 1,536 MB heap. All 86 changed or untracked JavaScript files passed `node --check`, including the earlier expansion. `git diff --check` passed.
- Data validation reports zero errors and six existing warnings. The transition audit byte-matches its generated artifact with 1,978 maps and 651 passing fixed destinations. This increment adds seven discrete maps and 14 directed doors. Existing regional grid deltas are zero, and the 1,692 regional fingerprints and 2,072 edge segments remain valid.

**Manual review.** In the [native gallery](gallery-1x.png), check that the west, east and south doors line up with the outer masonry. The [2× raised-cup view](cup-raised-2x.png) also shows both side doors. At native scale, compare all four centrepiece sizes in each row and check the desk scuffs before pushing. At 2×, inspect the raised cup beside the opened frame. During the chimney interruption, check the change from ordinary masonry to white and back. Automated browser captures are available above for comparison.


## Exact working-tree inventory

Branch `main`, HEAD `a34a27fd51470d7e3fdc1f9b24a7df354f20b5c7`, two local commits ahead of the existing `origin/main` tracking ref. There are no staged changes. All paths below are relative to the checkout. ` M` means modified in the worktree and `??` means untracked.

<details>
<summary>Quest increment (72 files)</summary>

```text
?? Art/qa/toast-estate/README.md
?? Art/qa/toast-estate/browser-results.json
?? Art/qa/toast-estate/chimney-vision-1x.png
?? Art/qa/toast-estate/chimney-vision-2x.png
?? Art/qa/toast-estate/cup-raised-1x.png
?? Art/qa/toast-estate/cup-raised-2x.png
?? Art/qa/toast-estate/dining-battle-1x.png
?? Art/qa/toast-estate/dining-battle-2x.png
?? Art/qa/toast-estate/drive-1x.png
?? Art/qa/toast-estate/drive-2x.png
?? Art/qa/toast-estate/gallery-1x.png
?? Art/qa/toast-estate/gallery-2x.png
?? Art/qa/toast-estate/kitchen-battle-1x.png
?? Art/qa/toast-estate/kitchen-battle-2x.png
?? Art/qa/toast-estate/notebook-clue-1x.png
?? Art/qa/toast-estate/notebook-clue-2x.png
?? Art/qa/toast-estate/nuisance-battle-1x.png
?? Art/qa/toast-estate/nuisance-battle-2x.png
?? Art/qa/toast-estate/object-chooser-1x.png
?? Art/qa/toast-estate/object-chooser-2x.png
?? Art/qa/toast-estate/paid-cup-only-notebook-1x.png
?? Art/qa/toast-estate/paid-cup-only-notebook-2x.png
?? Art/qa/toast-estate/paid-unread-recess-1x.png
?? Art/qa/toast-estate/paid-unread-recess-2x.png
?? Art/qa/toast-estate/parlour-battle-1x.png
?? Art/qa/toast-estate/parlour-battle-2x.png
?? Art/qa/toast-estate/stools-moved-1x.png
?? Art/qa/toast-estate/stools-moved-2x.png
?? Art/qa/toast-estate/study-before-1x.png
?? Art/qa/toast-estate/study-before-2x.png
?? Art/qa/toast-estate/study-recess-1x.png
?? Art/qa/toast-estate/study-recess-2x.png
?? Art/qa/toast-estate/tavish-offer-1x.png
?? Art/qa/toast-estate/tavish-offer-2x.png
 M activity-ownership.js
 M canonical-party-combat.js
?? content/maps/estate-maps.js
 M content/npcs/mornay-npcs.js
 M continuous-content.js
 M data.js
?? estate-chimney-vision.js
?? estate-house.js
 M index.html
 M input.js
 M interactions.js
 M items.js
 M mornay-jobs.js
 M movement.js
 M npcs.js
 M quests.js
 M render-mornay.js
 M render-ui.js
 M render.js
 M save.js
 M scripted-party-encounters.js
 M shingle-underpass.js
 M story-checkpoint-lab.js
 M test/cases/127-bronze-knife-equipment-prices.test.js
 M test/cases/155-formation-four-command-integration.test.js
 M test/cases/171-party-command-status-hardening.test.js
 M test/cases/192-story-checkpoint-lab.test.js
?? test/cases/372-toast-estate.test.js
?? test/cases/373-toast-estate-puzzle.test.js
?? test/cases/374-toast-combat.test.js
?? test/cases/375-estate-approach.test.js
 M test/cases/51-save-binding-registry-migration.test.js
?? test/toast-estate-browser.html
?? test/toast-estate-browser.js
 M test/transition-audit.js
?? toast-estate-combat.js
?? toast-estate.js
 M validation.js
```

</details>

<details>
<summary>Quest additions to files already modified by the world expansion (14 files)</summary>

```text
 M test/cases/100-east-causeway.test.js
 M test/cases/101-west-outfall-canal-tunnel.test.js
 M test/cases/102-north-basin-drowned-rim.test.js
 M test/cases/103-north-basin-mirewood.test.js
 M test/cases/104-eastern-reaches-abandoned-farmhouse.test.js
 M test/cases/201-travellers-rise-campsite.test.js
 M test/cases/207-travellers-rise-campfire-night.test.js
 M test/cases/218-mornay-exterior-topology.test.js
 M test/cases/367-world-border-expansion.test.js
 M test/cases/58-regional-content-split.test.js
 M test/cases/98-thornmere-upper-shallows-scenery.test.js
 M test/cases/99-thornmere-canal-head.test.js
 M test/fixtures/world-border-history.js
 M test/transition-audit-output.json
```

</details>

<details>
<summary>Pre-existing changes and untracked files (92 files)</summary>

```text
?? Art/experiments/sera-liora-skybloom-motion-v1/README.md
?? Art/experiments/sera-liora-skybloom-motion-v1/approved-wide.png
?? Art/experiments/sera-liora-skybloom-motion-v1/encode.swift
?? Art/experiments/sera-liora-skybloom-motion-v1/export-frames.js
?? Art/experiments/sera-liora-skybloom-motion-v1/motion.js
?? Art/experiments/sera-liora-skybloom-motion-v1/preview.html
?? Art/experiments/sera-liora-skybloom-motion-v1/review-0.png
?? Art/experiments/sera-liora-skybloom-motion-v1/review-36.png
?? Art/experiments/sera-liora-skybloom-motion-v1/review-71.png
?? Art/experiments/sera-liora-skybloom-motion-v1/skybloom-motion.mp4
?? Art/experiments/sera-liora-skybloom-motion-v1/verification.json
?? Art/experiments/sera-liora-skybloom-motion-v2/README.md
?? Art/experiments/sera-liora-skybloom-motion-v2/approved-wide.png
?? Art/experiments/sera-liora-skybloom-motion-v2/character-close-review-0.png
?? Art/experiments/sera-liora-skybloom-motion-v2/character-close-review-36.png
?? Art/experiments/sera-liora-skybloom-motion-v2/character-close-review-71.png
?? Art/experiments/sera-liora-skybloom-motion-v2/character-close.mp4
?? Art/experiments/sera-liora-skybloom-motion-v2/character-motion.js
?? Art/experiments/sera-liora-skybloom-motion-v2/character-wide-review-0.png
?? Art/experiments/sera-liora-skybloom-motion-v2/character-wide-review-36.png
?? Art/experiments/sera-liora-skybloom-motion-v2/character-wide-review-71.png
?? Art/experiments/sera-liora-skybloom-motion-v2/character-wide.mp4
?? Art/experiments/sera-liora-skybloom-motion-v2/checks-close.json
?? Art/experiments/sera-liora-skybloom-motion-v2/checks-wide.json
?? Art/experiments/sera-liora-skybloom-motion-v2/encode.swift
?? Art/experiments/sera-liora-skybloom-motion-v2/export-frames.js
?? Art/experiments/sera-liora-skybloom-motion-v2/motion.js
?? Art/experiments/sera-liora-skybloom-motion-v2/preview.html
?? Art/experiments/sera-liora-skybloom-motion-v2/verification.json
?? Art/experiments/sera-liora-skybloom-motion-v2/verify-controls.js
?? Art/experiments/sera-liora-skybloom-motion-v3/README.md
?? Art/experiments/sera-liora-skybloom-motion-v3/approved-wide.png
?? Art/experiments/sera-liora-skybloom-motion-v3/character-close-review-0.png
?? Art/experiments/sera-liora-skybloom-motion-v3/character-close-review-36.png
?? Art/experiments/sera-liora-skybloom-motion-v3/character-close-review-71.png
?? Art/experiments/sera-liora-skybloom-motion-v3/character-close.mp4
?? Art/experiments/sera-liora-skybloom-motion-v3/character-motion.js
?? Art/experiments/sera-liora-skybloom-motion-v3/character-wide-review-0.png
?? Art/experiments/sera-liora-skybloom-motion-v3/character-wide-review-36.png
?? Art/experiments/sera-liora-skybloom-motion-v3/character-wide-review-71.png
?? Art/experiments/sera-liora-skybloom-motion-v3/character-wide.mp4
?? Art/experiments/sera-liora-skybloom-motion-v3/checks-close.json
?? Art/experiments/sera-liora-skybloom-motion-v3/checks-wide.json
?? Art/experiments/sera-liora-skybloom-motion-v3/encode.swift
?? Art/experiments/sera-liora-skybloom-motion-v3/export-frames.js
?? Art/experiments/sera-liora-skybloom-motion-v3/motion.js
?? Art/experiments/sera-liora-skybloom-motion-v3/preview.html
?? Art/experiments/sera-liora-skybloom-motion-v3/verification.json
?? Art/experiments/sera-liora-skybloom-motion-v3/verify-controls.js
?? Art/experiments/sera-liora-skybloom-photoreal-v1/README.md
?? Art/experiments/sera-liora-skybloom-photoreal-v1/close-up.png
?? Art/experiments/sera-liora-skybloom-photoreal-v1/prompts.json
?? Art/experiments/sera-liora-skybloom-photoreal-v1/user-reference.jpg
?? Art/experiments/sera-liora-skybloom-photoreal-v1/verification.json
?? Art/experiments/sera-liora-skybloom-photoreal-v1/wide.png
 M Art/qa/claude-visual-atlas/overworld-atlas.html
 M Art/qa/regional-geography/inventory.json
 M Art/qa/regional-geography/overview.svg
?? ChatGPT Image Nov 14, 2026, 12_30_13 AM.png
?? ChatGPT Image Nov 14, 2026, 12_30_36 AM.png
?? ChatGPT Image Oct 23, 2026, 11_42_33 PM.png
 M OVERWORLD_ATLAS.md
 M PROJECT_STATUS.md
 M content/maps/mainland-maps.js
?? edit-this-image-keep.jpg
?? redraw-these-two-characters.jpg
 M test/cases/161-eastern-fens-route.test.js
 M test/cases/176-eastern-fens-envelope.test.js
?? test/cases/371-three-chunk-scenery.test.js
 M test/cases/69-world-view-and-drawmaptiles.test.js
 M test/cases/73-continuous-neighbour-content.test.js
 M test/cases/76-geographic-encounters.test.js
 M test/cases/77-map3-fen-seam-pilot.test.js
 M test/cases/78-verdant-vale-legacy-home.test.js
 M test/cases/83-map3n2-northbasin-seam-closure.test.js
 M test/cases/84-canonical-regional-position.test.js
 M test/cases/85-canonical-consumers-part2.test.js
 M test/cases/88-continuous-regional-production-default.test.js
 M test/cases/89-west-outfall-scenery-chunk.test.js
 M test/cases/90-north-basin-open-reservoir.test.js
 M test/cases/91-north-basin-open-reservoir-east.test.js
 M test/cases/92-north-basin-eastern-woods.test.js
 M test/cases/93-north-basin-open-reservoir-far-east.test.js
 M test/cases/94-north-basin-east-shore-reservoir.test.js
 M test/cases/95-north-basin-eastern-road.test.js
 M test/cases/96-eastern-canal-banks.test.js
 M test/cases/97-northern-thornmere-fen.test.js
 M test/fixtures/regional-grid-fingerprints.js
 M test/regional-atlas.js
 M test/world-atlas-browser.js
 M test/world-border-browser.js
 M test/world-map-infill-browser.js
```

</details>
