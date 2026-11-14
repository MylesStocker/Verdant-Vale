# Wildseed Tonic

Use the battle Item menu and choose a living ally. One bottle raises one equally likely combat stat—Attack, Defence or Speed—by an equally likely 1, 2, 3, 4 or 5 points for the remainder of that battle. The battle message names the recipient, stat and exact increase. Solo use targets Lély. Repeated doses stack.

The tonic is battle-only, with no shop stock. Selecting, inspecting or cancelling does not roll or consume it. A fallen recipient cancels the dose without spending the bottle. Successful execution consumes one bottle and the actor's turn. Speed applies to later initiative calculations; Slither continues to override ordinary speed while active. Max HP is not in the roll pool.

## Three placements in the current Mornay quest arc

| Location | Existing access and receipt | Added reward |
|---|---|---|
| Greybank Mill guarded repair chest, store room | Optional guardian win and `greybank_cache_taken` | One tonic alongside two Elixirs and two Sapper Charges |
| South Ruins deep vault, `SOUTH_DEPTH_VAULT_MAP` | Post-MQ6 depths; `chest_south_depth_6` | One tonic alongside its existing gold and treasures |
| Shingle Underpass Abandoned Siding, room 18 | Optional cart obstacle; supply receipt bit 4 | One tonic alongside two Elixirs and a Reed Remedy |

Existing rewards and all receipt IDs remain. Previously collected caches stay collected; they do not refill in older saves. No terrain, entrances, enemies, shop prices or quest payments change.

## State and save safety

Bonuses live in battle effects, separate from the characters' base stats and equipment. Victory, defeat and escape cleanup discard them, and the next battle begins without a tonic bonus. Saving afterward persists consumed inventory, never the temporary stat increase. Replay validates the recorded two draws without rerolling.

All three combat paths are covered: canonical party battles, legacy singleton battles and legacy formations. `combat.js` owns the effect, targeting, arithmetic and replay; `fen-combat.js` preserves temporary Speed during its recalculation; both battle renderers report the result. Field menus use their existing battle-only restriction.

SAVE_VERSION remains 5. Read compatibility for optional companion `statBoosts` from the short-lived permanent implementation is retained, including preservation through level-up. There is no new writer for permanent bonuses, and previously saved gains are not silently removed.

## Verification

- Full regression, executed in two segments: 304/306 suites passed initially. Both outdated exact-count assertions were corrected and their suites rerun successfully; all 306 suites are verified across the full run and targeted reruns.
- All 18 changed/new JavaScript files pass syntax checks; `git diff --check` passes.
- Data validation: zero errors, six existing warnings.
- Scripted Chromium: 90 assertions, ten captures, zero browser errors.
- No grids or transitions changed, so audit/fingerprint artifacts were not regenerated.

The focused tonic suite covers all 30 recipient/stat/amount combinations, stacking, later rounds, cancellation, dead targets, muddy penalties, replay tampering, each battle outcome, save/load, next-battle cleanup, legacy battle paths, prior-save compatibility and the three one-time rewards. Scripted Chromium checks actual keyboard targeting, cancellation, the result, victory and a fresh battle at 1× and 2×. These are automated checks and screenshot inspection, not a human playthrough.

Current screenshots: [battle-screens](Art/qa/wildseed-tonic/battle-screens/). Older images in `screens/` document the superseded permanent implementation and are not current evidence. Exact changed-file inventory and verification results: [verification.json](Art/qa/wildseed-tonic/verification.json).

## Short manual checklist

- Open one of the three unopened caches and confirm it gives one bottle only.
- In battle, choose Wildseed Tonic, select an ally, cancel, then select and confirm it.
- Read the exact stat gain. Use another bottle to check stacking if one is available.
- Finish or flee the fight and confirm the next battle starts without the bonus.

No map grids, transitions, entrances, enemies or shop stock change. The repository remains on main; changes are unstaged and uncommitted. Nothing was pushed or deployed.
