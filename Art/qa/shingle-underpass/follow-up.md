# MQ7 follow-up: inadequate payment and Root Well vision

Voss still pays 175g once. Esla now challenges how absurdly small that is for the road, intake and cavern. Voss declares the additional work discretionary; Esla answers, “I keep expecting someone in this city to take responsibility. That is becoming a very expensive mistake.” Older saves without cavern clearance receive an accurate road/intake version of the complaint.

The optional Root Well (room 16), local tile (7,8), now triggers a one-time Lély vision through ordinary walking. A suspended water drop gives way to the familiar white space and an unexplained glimpse of another self waiting. On return, Esla notices Lély stopped answering and gives her time to recover. The event works without Esla, with neutral aftermath only. It grants no healing, rewards, quest progression or elapsed day.

## Implementation and compatibility

The existing Lantern House scene owner and dream gateway handle interruption and exact location/facing restoration. Saving, loading and movement remain blocked during white space. The one new default-false lexical binding, `lantern_cave_vision_seen`, records successful return. Save version remains 5. Reset exits an interrupted dream and invalidates stale callbacks; old saves default unseen and malformed receipts fail atomically. No map cells, doors, enemy definitions, reward values or dependencies changed.

## Verification

- 305/305 suites pass; 0 failures.
- Focused suites 369, 354 and 51 pass, including both companion states, walk-only discovery, no encounter RNG on entry, frozen resources, exact return, interrupted/reset and stale callbacks, save/reload, legacy defaults, malformed data and one-time payment.
- All eight changed JavaScript files pass syntax checking; `git diff --check` passes.
- Scripted Chromium walkthrough passes 7,103 checks with zero browser errors at native and 2× scale. It captured 130 images; the six relevant new images are in [follow-up-screens](follow-up-screens/).
- White-space, cavern-return and payment screenshots were visually inspected. This is scripted browser verification and screenshot inspection, not a human playthrough.
- Data validation: zero errors and six existing warnings. Map, seam and regional fingerprint files are untouched.

Exact changed-file inventory and machine-readable results: [follow-up.json](follow-up.json). The earlier expansion evidence remains in [README.md](README.md).

## Short player check

Walk through the optional Root Well beside the pool, advance the vision, and verify the return feels like a brief lapse with Esla's concern. Revisit after saving to confirm it does not repeat. Complete MQ7 and read Voss's evasive response and Esla's objection; the payment should remain 175g, once.

All changes remain unstaged and uncommitted on main. Nothing was pushed or deployed.
