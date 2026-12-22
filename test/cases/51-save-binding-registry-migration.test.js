'use strict';
// Covers: the schema-driven quest-flag binding registry and the versioned
// save-migration layer (save.js).
//
//   • QUEST_FLAG_BINDINGS is the single source of truth: unique keys, a stable
//     ordered key set, and QUEST_FLAG_SCHEMA is DERIVED from it (not a second
//     hand-maintained list).
//   • saveGame()/loadGame() read/write every binding generically, so a complete
//     round-trip restores all registered flags — lexical, window-native, numeric,
//     nullable — plus their window mirrors.
//   • A save missing a field falls back to that binding's declared default and
//     never inherits the current (possibly dirtied) runtime value.
//   • migrateSave() upgrades an old (v1) save forward, backs the original up,
//     and rewrites the normal key to v2 — and NEVER silently deletes a save it
//     cannot understand (malformed / future / unversioned / missing step all
//     return false and leave the file untouched).
//
// The "load-bearing verification" section (F) deliberately breaks each guarantee
// in-process and asserts the corresponding check then FAILS, so a future
// regression can't pass this test unnoticed. Every break is undone in a
// `finally` so a thrown assertion can't leave the context corrupted.

const assert = require('assert/strict');
const { createContext } = require('../harness');

// The complete, ordered set of persistent flag keys as of this test's authoring
// A binding added or removed without
// updating this snapshot fails section A — the point is that growing the save
// schema is a deliberate, reviewed act.
const EXPECTED_KEYS = [
  'cabinetCaseFlag', 'sluice_job_started', 'sluice_fixed', 'sluice_pay_ticket_ready',
  'sluice_reward_given', 'MainQuest', 'sera_liora_opening_complete',
  'travellers_rise_ambush_complete', 'travellers_rise_ambush_paid', 'travellers_rise_ambush_payment', 'travellers_rise_camp_stage',
  'equipment_ticket_ready', 'letter_quest_stage',
  'cat_quest_stage', 'warden_quest_started', 'warden_quest_defeated', 'warden_quest_rewarded',
  'schilling_quest_started', 'schilling_returned', 'drama_stage', 'weight_quest_stage',
  'weight_note_signed', 'sentry_seen_on_board', 'sentry_quest_started', 'sentry_quest_done', 'sentry_quest_rewarded',
  'pale_sentry_hp', 'sickle_quest_stage', 'gridd_rainfish_warned', 'rainfish_woken',
  'dispatch_quest_started', 'dispatch_delivered', 'dispatch_pay_ticket_ready', 'dispatch_rewarded',
  'fort_quest_started', 'fort_quest_stage', 'toast_stage', 'toast_clue_seen', 'toast_vision_seen', 'toast_battle_wins', 'estate_furniture', 'meat_paw_stage', 'mornay_peat_hunt', 'mornay_ridge_hunt', 'mornay_calendar_claims', 'mornay_dayoff_music', 'fenmark_post_stage', 'mornay_knock', 'mornay_bell', 'mornay_hoist_errand', 'two_jorans_stage', 'two_jorans_evidence', 'fine_needlework_stage', 'polwick_esla_visit_stage', 'fort_pay_ticket_ready', 'fort_pay_ticket_reduced',
  'smugglers_dead', 'smugglers_execution_day', 'fort_report_filed', 'mq4_available_day',
  'reservoir_quest_started', 'lighthouse_quest_stage', 'lighthouse_cabinet_looted', 'lighthouse_drawer_looted', 'lighthouse_spider_resolved', 'den_wraith_quest_started', 'den_wraith_defeated', 'den_wraith_rewarded',
  'netto_letter_received', 'dessa_met', 'rareborn_rhyme_heard', 'vale_tutorial_seen', 'tev_elixir_given',
  'esla_said_sluice', 'esla_said_dispatch', 'esla_said_cabinet', 'esla_said_polwick_pending',
  'esla_said_polwick_dead', 'esla_said_basin', 'supervisor_greet_day', 'esla_greet_day',
  'north_bridge_crossed_early', 'north_bridge_scolded', 'supervisor_said_flood', 'wine_quest_started',
  'wine_quest_gift', 'wine_quest_delivered', 'wine_quest_rewarded',
  'struck_entry_stage', 'struck_entry_wins', 'struck_entry_cache', 'struck_entry_supplies',
  'corvin_favor_started', 'corvin_favor_done', 'corvin_favor_offer_day', 'corvin_favor_offered',
  'upper_reach_seen',
  'basin_chamber_seen', 'sunken_gallery_seen', 'south_ruins_unexplained_light_seen', 'basin_chamber_exits', 'basin_chamber_dream_done',
  'wilderness_dream_shingle_seen', 'wilderness_dream_fen_seen', 'wilderness_dream_river_seen',
  'wilderness_dream_woods_seen', 'wilderness_dream_pasture_seen',
  'sunken_gallery_recess_opened', 'sunken_gallery_drowned_freed', 'sunken_gallery_drowned_slain', 'sunken_gallery_gift_taken',
  'gallery_clue_silt', 'gallery_clue_satchel', 'gallery_clue_survey', 'gallery_clue_gauge',
  'gallery_clue_reliefs', 'gallery_clue_visitor', 'gallery_clue_notebook', 'gallery_clue_stair',
  'gallery_body_found', 'lantern_passage_started', 'lantern_passage_clear', 'lantern_cave_supplies', 'lantern_cart_a', 'lantern_cart_b', 'lantern_cart_c', 'lantern_cave_vision_seen', 'lantern_stage', 'lantern_wins', 'lantern_cache_taken', 'greybank_stage', 'greybank_wins', 'greybank_vision_seen', 'greybank_cache_taken', 'mq5_report_delivered', 'basin_pay_slip', 'warp_town_visits', 'reservoir_report_filed', 'gallery_deeper_stair_seen', 'gallery_receiver_defeated', 'fourteenth_file_stage', 'fourteenth_file_offer_day',
  'fourteenth_file_offered', 'fourteenth_file_outcome', 'ff_clue_skiff', 'ff_clue_ledger',
  'ff_clue_dedication',
];

module.exports = {
  name: 'save binding registry + versioned migration: derive, round-trip, migrate, never delete',
  run() {
    const g = createContext();
    g.press('Enter');
    g.press('Enter'); // close intro dialogue

    const G = (code) => g.run(code);
    // Assert that running `fn` throws an AssertionError — used by section F to
    // prove a check is load-bearing (it must fail once its guarantee is broken).
    const expectAssertFails = (fn, why) => {
      let threw = false;
      try { fn(); } catch (e) { threw = e && e.name === 'AssertionError'; }
      assert.equal(threw, true, 'load-bearing check should have failed but did not: ' + why);
    };

    // ── A. Binding-registry contract ────────────────────────────────────────
    assert.equal(G('typeof SAVE_VERSION'), 'number');
    assert.equal(G('SAVE_VERSION'), 5, 'SAVE_VERSION is 5');
    assert.equal(G('Array.isArray(window.QUEST_FLAG_BINDINGS)'), true, 'registry is exposed as an array');

    const keys = JSON.parse(G('JSON.stringify(window.QUEST_FLAG_BINDINGS.map(function(b){return b.key;}))'));
    assert.equal(keys.length, EXPECTED_KEYS.length, 'binding count matches the snapshot (' + EXPECTED_KEYS.length + ')');
    assert.deepEqual(keys, EXPECTED_KEYS, 'binding keys match the ordered snapshot exactly');
    assert.equal(new Set(keys).size, keys.length, 'binding keys are unique (no duplicates)');

    // QUEST_FLAG_SCHEMA is DERIVED from the binding keys, not a parallel list.
    assert.equal(
      G('JSON.stringify(QUEST_FLAG_SCHEMA) === JSON.stringify(window.QUEST_FLAG_BINDINGS.map(function(b){return b.key;}))'),
      true, 'QUEST_FLAG_SCHEMA is derived from the binding keys');
    assert.equal(G('window.QUEST_FLAG_SCHEMA === QUEST_FLAG_SCHEMA'), true, 'window.QUEST_FLAG_SCHEMA is the same derived array');

    // Every binding is structurally complete: has a `default`, callable get/set,
    // and a kind of 'lexical' or 'window'.
    const structuralProblems = JSON.parse(G(`JSON.stringify(
      window.QUEST_FLAG_BINDINGS.filter(function(b){
        return !('default' in b) || typeof b.get !== 'function' || typeof b.set !== 'function'
            || (b.kind !== 'lexical' && b.kind !== 'window');
      }).map(function(b){ return b.key; })
    )`));
    assert.deepEqual(structuralProblems, [], 'every binding has a default, callable get/set, and a valid kind');

    // Representative defaults across the three value shapes the schema uses.
    const defOf = (k) => JSON.parse(G(`JSON.stringify(window.QUEST_FLAG_BINDINGS.find(function(b){return b.key==='${k}';}).default)`));
    assert.equal(defOf('cabinetCaseFlag'), false, 'boolean default');
    assert.equal(defOf('south_ruins_unexplained_light_seen'), false, 'old saves have not seen the unexplained-light notice');
    assert.equal(defOf('pale_sentry_hp'), 500, 'numeric (non-zero) default');
    assert.equal(defOf('mornay_knock'), 0, 'old saves start before the rope job');
    assert.equal(defOf('mornay_bell'), 0, 'old saves start before the mule job');
    assert.equal(defOf('MainQuest'), 0, 'numeric stage default');
    assert.equal(defOf('basin_chamber_exits'), 0, 'window-native counter default');
    assert.equal(defOf('wine_quest_gift'), null, 'nullable default');
    // Both binding kinds are present.
    assert.equal(G("window.QUEST_FLAG_BINDINGS.some(function(b){return b.kind==='lexical';})"), true, 'has lexical bindings');
    assert.equal(G("window.QUEST_FLAG_BINDINGS.some(function(b){return b.kind==='window';})"), true, 'has window bindings');
    assert.equal(G("window.QUEST_FLAG_BINDINGS.filter(function(b){return b.kind==='lexical';}).length"), 119, '119 lexical bindings, including the two post-Greybank jobs');
    assert.equal(G("window.QUEST_FLAG_BINDINGS.filter(function(b){return b.kind==='window';}).length"), 28, '28 window bindings (five optional wilderness dreams)');

    // ── B. Complete flag round-trip (all bindings, generically) ─────────────
    // Assign each binding a value distinct from its default, save, reset every
    // binding to its default, load, and confirm each restored to the saved
    // value. `__rt` stashes the expected value on the binding for comparison.
    G(`window.QUEST_FLAG_BINDINGS.forEach(function(b){
        var v;
        if (typeof b.default === 'boolean') v = !b.default;          // false -> true
        else if (typeof b.default === 'number') v = b.default + 137; // distinctive number
        else if (b.default === null) v = '<<rt-sentinel>>';          // nullable -> string
        else v = b.default;
        b.__rt = v; b.set(v);
      });
      // Keep the deliberately non-default snapshot coherent with the shared
      // lighthouse/Polwick invariant so saveGame() is authorized to persist it.
      toast_stage=1;toast_clue_seen=true;toast_vision_seen=true;toast_battle_wins=3;estate_furniture=6;
      mornay_calendar_claims=21;mornay_dayoff_music=2;fenmark_post_stage=2;basin_pay_slip=75;warp_town_visits=3;meat_paw_stage=2;mornay_peat_hunt=1;mornay_ridge_hunt=2;mornay_hoist_errand=5;
      mornay_knock=5;mornay_bell=4;
      fine_needlework_stage = 0;two_jorans_stage=1;two_jorans_evidence=7;
      lantern_cave_vision_seen=true;lantern_stage=8;lantern_wins=63;lantern_cache_taken=true;lantern_passage_started=true;lantern_passage_clear=true;lantern_cave_supplies=7;lantern_cart_a=1;lantern_cart_b=2;lantern_cart_c=3;
      greybank_stage=4;greybank_wins=31;greybank_vision_seen=true;greybank_cache_taken=true;
      struck_entry_stage=4;struck_entry_wins=31;struck_entry_cache=true;struck_entry_supplies=true;
      fort_quest_stage = 6; smugglers_dead = true; fort_report_filed = true;
      smugglers_execution_day = 0; reservoir_quest_started = true; lighthouse_quest_stage = 1;
      travellers_rise_ambush_payment = 73;travellers_rise_camp_stage=1;persistentParty.joinEsla({level:11});
      ['toast_stage','toast_clue_seen','toast_vision_seen','toast_battle_wins','estate_furniture','lantern_cave_vision_seen','lantern_passage_started','lantern_passage_clear','lantern_cave_supplies','lantern_cart_a','lantern_cart_b','lantern_cart_c','meat_paw_stage','lantern_stage','lantern_wins','lantern_cache_taken','greybank_stage','greybank_wins','greybank_vision_seen','greybank_cache_taken','mornay_peat_hunt','mornay_ridge_hunt','mornay_calendar_claims','mornay_dayoff_music','fenmark_post_stage','basin_pay_slip','warp_town_visits','mornay_knock','mornay_bell','mornay_hoist_errand','struck_entry_stage','struck_entry_wins','struck_entry_cache','struck_entry_supplies','two_jorans_stage','two_jorans_evidence','fine_needlework_stage','fort_quest_stage','smugglers_dead','fort_report_filed','smugglers_execution_day',
       'reservoir_quest_started','lighthouse_quest_stage','travellers_rise_ambush_payment','travellers_rise_camp_stage'].forEach(function(k){
        var b = window.QUEST_FLAG_BINDINGS.find(function(x){return x.key===k;}); b.__rt = b.get();
      });`);
    G('saveGame();');
    // Reset everything to defaults so a stale value can't masquerade as restored.
    G('window.QUEST_FLAG_BINDINGS.forEach(function(b){ b.set(b.default); });');
    assert.equal(G('MainQuest'), 0, 'sanity: reset applied before load');
    assert.equal(G('loadGame()'), true, 'loadGame() succeeds on the round-trip save');

    const rtMismatches = JSON.parse(G(`JSON.stringify(
      window.QUEST_FLAG_BINDINGS.filter(function(b){
        return JSON.stringify(b.get()) !== JSON.stringify(b.__rt);
      }).map(function(b){ return b.key; })
    )`));
    assert.deepEqual(rtMismatches, [], 'every binding round-trips back to its saved value');

    // Window mirrors reflect restored lexical values (MainQuest is mirrored by
    // syncQuestFlagsToWindow), and window-native flags carry their own value.
    assert.equal(G('window.MainQuest'), G('MainQuest'), 'lexical MainQuest mirror updated after load');
    assert.equal(G('window.MainQuest'), 137, 'lexical mirror reflects the restored value');
    assert.equal(G('window.gallery_clue_silt'), true, 'window-native flag restored to saved value');
    assert.equal(G('window.basin_chamber_exits'), 137, 'window-native counter restored (not coerced to boolean)');
    assert.equal(G('wine_quest_gift'), '<<rt-sentinel>>', 'nullable flag restored to a non-null value');

    // ── C. Missing-field defaults never inherit the current session ─────────
    // A save that lacks a field must fall back to the binding default, even when
    // the in-memory value was dirtied to something else before loading.
    G('localStorage.clear(); saveGame();');
    G(`(function(){
        var d = JSON.parse(localStorage.getItem('verdantVale_save'));
        delete d.mornay_knock;
        delete d.mornay_bell;
        delete d.travellers_rise_camp_stage; // new closed numeric stage also defaults cleanly
        delete d.cabinetCaseFlag;   // boolean
        delete d.pale_sentry_hp;    // numeric (non-zero default)
        delete d.wine_quest_gift;   // nullable
        delete d.vale_tutorial_seen;// window-native boolean
        localStorage.setItem('verdantVale_save', JSON.stringify(d));
      })();`);
    G('cabinetCaseFlag = true; pale_sentry_hp = 777; wine_quest_gift = "DIRTY"; window.vale_tutorial_seen = true;');
    G('loadGame();');
    assert.equal(G('mornay_knock'),0,'old saves do not inherit rope progress');
    assert.equal(G('mornay_bell'),0,'old saves do not inherit a missing mule');
    assert.equal(G('travellers_rise_camp_stage'),0,'missing camp stage defaults without inheriting the prior session');
    assert.equal(G('cabinetCaseFlag'), false, 'missing boolean flag defaults to false, not the dirtied true');
    assert.equal(G('pale_sentry_hp'), 500, 'missing numeric flag defaults to 500, not the dirtied 777');
    assert.equal(G('wine_quest_gift'), null, 'missing nullable flag defaults to null, not the dirtied string');
    assert.equal(G('window.vale_tutorial_seen'), false, 'missing window-native flag defaults to false, not the dirtied true');

    // ── D. v5 clean break: NO migration, NO backup; older/other versions rejected ─
    G("localStorage.clear();");
    G("stats.gold = 4242; day = 9; MainQuest = 4; toast_stage=0;toast_clue_seen=false;toast_vision_seen=false;toast_battle_wins=0;estate_furniture=0;meat_paw_stage=0; mq5_report_delivered = false; lantern_cave_vision_seen=false;lantern_stage=0;lantern_wins=0;lantern_cache_taken=false;lantern_passage_started=false;lantern_passage_clear=false;lantern_cave_supplies=0;lantern_cart_a=0;lantern_cart_b=0;lantern_cart_c=0;greybank_stage=0;greybank_wins=0;greybank_vision_seen=false;greybank_cache_taken=false; player.facing = 'up'; resetLocationState(); activeMap = MAP; player.x = 7.5*TILE; player.y = 9.5*TILE; __reconcileCanonicalForTest();");
    G("saveGame();");
    const rawCur = G("localStorage.getItem('verdantVale_save')");
    assert.equal(JSON.parse(rawCur).version, G("SAVE_VERSION"), "a fresh save is the current version");
    // A current-version save loads and is NOT rewritten or backed up.
    assert.equal(G("loadGame()"), true, "a current-version save loads");
    assert.equal(G("localStorage.getItem('verdantVale_save')"), rawCur, "a current-version load does not rewrite the save");
    assert.equal(G("localStorage.getItem('verdantVale_save_backup_v3')"), null, "no migration backup is ever created");
    assert.equal(G("migrateSave(JSON.parse(localStorage.getItem('verdantVale_save'))).migratedFrom"), null, "a current save needs no migration");
    // A downgraded (older-version) payload is rejected cleanly and left untouched.
    G("(function(){ var d = JSON.parse(localStorage.getItem('verdantVale_save')); d.version = 3; localStorage.setItem('verdantVale_save', JSON.stringify(d)); })();");
    const rawOld = G("localStorage.getItem('verdantVale_save')");
    assert.equal(G("loadGame()"), false, "a version-3 (or any non-current) save is rejected — there is no migration path");
    assert.equal(G("localStorage.getItem('verdantVale_save')"), rawOld, "the rejected older save is left untouched on disk");
    assert.equal(G("localStorage.getItem('verdantVale_save_backup_v3')"), null, "a rejected older save creates no backup");

    // ── E. Never silently delete a save it cannot understand ────────────────
    const preserves = (label, corrupt) => {
      G('localStorage.clear(); saveGame();');
      G(corrupt);
      const before = G("localStorage.getItem('verdantVale_save')");
      const ok = G('loadGame()');
      const after = G("localStorage.getItem('verdantVale_save')");
      assert.equal(ok, false, label + ': loadGame() returns false');
      assert.equal(after, before, label + ': the save on disk is left untouched');
    };
    preserves('malformed JSON', "localStorage.setItem('verdantVale_save', '{ this is not json');");
    preserves('future version',
      `(function(){var d=JSON.parse(localStorage.getItem('verdantVale_save')); d.version=SAVE_VERSION+1; localStorage.setItem('verdantVale_save', JSON.stringify(d));})();`);
    preserves('no/invalid version',
      `(function(){var d=JSON.parse(localStorage.getItem('verdantVale_save')); delete d.version; localStorage.setItem('verdantVale_save', JSON.stringify(d));})();`);
    preserves('older version (v3, no migration path)',
      `(function(){var d=JSON.parse(localStorage.getItem('verdantVale_save')); d.version=3; localStorage.setItem('verdantVale_save', JSON.stringify(d));})();`);

    // ── F. Load-bearing verification (break → confirm failure → restore) ────
    // F1. Break a binding's setter: the round-trip restore must then fail.
    G('localStorage.clear(); MainQuest = 5; saveGame(); MainQuest = 0;');
    const mqIdx = Number(G("window.QUEST_FLAG_BINDINGS.findIndex(function(b){return b.key==='MainQuest';})"));
    G(`window.__origSet = window.QUEST_FLAG_BINDINGS[${mqIdx}].set;
       window.QUEST_FLAG_BINDINGS[${mqIdx}].set = function(){};`); // swallow the write
    try {
      expectAssertFails(() => {
        G('loadGame()');
        assert.equal(G('MainQuest'), 5, 'MainQuest should restore to 5');
      }, 'a no-op setter must break the flag round-trip');
    } finally {
      G(`window.QUEST_FLAG_BINDINGS[${mqIdx}].set = window.__origSet; delete window.__origSet;`);
    }
    G('loadGame()');
    assert.equal(G('MainQuest'), 5, 'round-trip restore works again once the setter is restored');

    // F3. Break the future-version guard: with migrateSave stubbed to accept any
    // version, a future save would (wrongly) load — proving the "returns false"
    // guard in section E is what protects future saves.
    G('localStorage.clear(); saveGame();');
    G(`(function(){var d=JSON.parse(localStorage.getItem('verdantVale_save')); d.version=SAVE_VERSION+1; localStorage.setItem('verdantVale_save', JSON.stringify(d));})();`);
    G('window.__origMigrate = migrateSave;');
    G('migrateSave = function(parsed){ return { ok: true, data: parsed, migratedFrom: null }; };'); // no guards
    try {
      expectAssertFails(() => {
        assert.equal(G('loadGame()'), false, 'a future-version save should be refused');
      }, 'without the future-version guard, a future save is no longer refused');
    } finally {
      G('migrateSave = window.__origMigrate; delete window.__origMigrate;');
    }
    assert.equal(G('loadGame()'), false, 'a future-version save is refused again once the guard is restored');

    g.renderFrame();
  },
};
