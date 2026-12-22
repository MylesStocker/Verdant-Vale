'use strict';

// Call only from the owning stage's guarded completion. One receipt covers
// both fee and experience. Eligibility and growth stay with persistentParty.
function payChapterTwoJob(id, gold, xp) {
  const result = persistentParty.awardRewards({id:'job_'+id, gold, xp, items:[]});
  if (result.applied) {
    const levels = result.members.filter(m=>m.after.level>m.before.level)
      .map(m=>m.after.name+' Lv.'+m.after.level);
    showWorldToast([gold ? gold+'g' : '', xp+' XP', ...levels].filter(Boolean).join(' · '));
  }
}

// ─── Quest flags ──────────────────────────────────────────────────────────────
// Mutable quest-progress state shared across main.js and interactions.js.
// Loaded after data.js and before main.js so all scripts see the same bindings.

// Set true when the Weight Discrepancy quest's countersigned note actually
// gets filed in the Calwick office cabinet (see weight_note_signed below and
// the Filing Cabinet interaction in interactions.js). Gates the "files have
// been disturbed" line on the cabinet itself, plus small reactive lines from
// Esla and the Supervisor once it's set.
let cabinetCaseFlag      = false;
let sluice_job_started      = false;
let sluice_fixed            = false;
let sluice_pay_ticket_ready = false;
let sluice_reward_given     = false;
let MainQuest            = 0;    // tracks player progress through the main story

let toast_stage=0; // untaken, authorized, codicil found, fee paid
let toast_clue_seen=false;
let toast_vision_seen=false;
let toast_battle_wins=0;
let estate_furniture=0;
let meat_paw_stage=0; // 0 unaccepted, 1 hunting, 2 cleared, 3 paid
let lantern_stage=0, lantern_wins=0, lantern_cache_taken=false;
let lantern_passage_started=false, lantern_passage_clear=false, lantern_cave_supplies=0;
let lantern_cart_a=0, lantern_cart_b=0, lantern_cart_c=0;
let lantern_cave_vision_seen=false;
let greybank_stage=0, greybank_wins=0, greybank_vision_seen=false, greybank_cache_taken=false;
let mq5_report_delivered = false; // MQ5 resolution; does not start the next mission.

// MQ5 assignment owns canonical recruitment. Validate
// the same prerequisites again at dialogue completion; party initialization
// validates all candidate state before mutation. Only then advance MainQuest.
function mq5AssignmentReady() {
  return Number.isInteger(MainQuest) && MainQuest >= 0 && MainQuest < 5 &&
    fort_quest_stage === 6 && reservoir_quest_started && reservoir_report_filed &&
    !!window.gallery_body_found && sera_liora_opening_complete;
}

function completeMq5Assignment() {
  if (!mq5AssignmentReady()) return false;
  const seeds=Array.from({length:10},()=>createItem('Dart Seed'));
  persistentParty.joinEsla({level: 11});
  stats.items.push(...seeds);
  MainQuest = 5;
  syncQuestFlagsToWindow();
  refreshJobBoard();
  return true;
}

// ─── Starting kit requisition ──────────────────────────────────────────────────
// The player no longer starts with equipment already in their pack. The
// Supervisor issues a requisition slip alongside the sluice job (the first
// assignment); Aldric (Calwick office) exchanges it for the starting kit
// (Bronze Knife + Leather Armor) on next visit, then reverts to his normal
// dialogue for all later visits.
let equipment_ticket_ready = false;
// ─── Side quest: The Long Way Round ──────────────────────────────────────────
// Dessa (drenwick_west_a) searches for her rareborn sister Yael.
// Orwen (apt_1, Calwick) is a former transfer clerk who remembers the file.
// 0=unstarted, 1=met Dessa, 2=met Orwen, 3=Dessa gave letters,
// 4=letters with Orwen, 5=Dessa got emotional reveal, 6=Orwen gave address, 7=complete
let letter_quest_stage = 0;

// ─── Side quest: Buddy's Secret ────────────────────────────────────────────────
// The player's cat, Buddy, has been going out at night
// and dragging things home. The player discovers the stash in stages.
// 0=normal, 1=first rest done (cat will drop a coin next visit),
// 2=coin seen (cat will show the stash corner next visit), 3=stash found (done)
let cat_quest_stage = 0;

// ─── Side quest: Removal Contract (Briar Warden) ─────────────────────────────
let warden_quest_started  = false; // player accepted contract from Mault
let warden_quest_defeated = false; // Briar Warden defeated in the hidden spring meadow (NW corner of the vale)
let warden_quest_rewarded = false; // Mault has paid the 120g reward

// ─── Quest: Dispatch Letter ────────────────────────────────────────────────────
// Supervisor asks player to carry a letter to the Drenwick district office.
// dispatch_quest_started → letter given; dispatch_delivered → Drenwick received it;
// dispatch_rewarded → Calwick paid return reward (MainQuest → 2)
let dispatch_quest_started    = false;
let dispatch_delivered        = false;
let dispatch_pay_ticket_ready = false;
let dispatch_rewarded         = false;

// ─── Side quest: Schilling the Bear ──────────────────────────────────────────
// Pip (Calwick school, appears day 2+) lost his teddy bear Schilling to Wrongteeth.
// Player recovers Schilling by defeating or hugging Wrongteeth (dungeon floor 2).
// Returning Schilling rewards the cat-shaped key, used later in the cat-quest arc.
let schilling_quest_started = false;
let schilling_returned      = false;

// ─── Quest: The Unmarked Post ─────────────────────────────────────────────────
// Supervisor sends player to investigate an unregistered guard post south of
// Drenwick (MAP3_N1). The post is a smuggler's front.
// fort_quest_stage: 0=unconfonted, 1=guard fight, 2=polwick fight, 3=essa fight,
//   4=all defeated, 5=spared, 6=reported/denied to supervisor
let fort_quest_started       = false; // supervisor gave the investigation assignment
let fort_quest_stage         = 0;     // tracks fight/spare/report progress
// Optional Mornay jobs: 0 new, 1 accepted, 2 cleared, 3 paid.
let mornay_peat_hunt = 0;
let mornay_ridge_hunt = 0;
let mornay_calendar_claims = 0; // Five stable one-time calendar opportunity bits.
let mornay_dayoff_music = 0; // 0 new, 1 Enna, 2 Hessa, 3 return to Vessa, 4 paid
let fenmark_post_stage = 0; // 0 new, 1 witness, 2 site, 3 bag, 4 letter, 5 address, 6 receipt, 7 paid
let mornay_knock = 0; // Fleck House, including partial rope sequence
let mornay_bell = 0; // West Gate pack train
let mornay_hoist_errand = 0; // 0 new, 1–4 packet deliveries, 5 paid
let two_jorans_stage = 0; // 0 new, 1 evidence, 2 cleared, 3 key given, 4 supplies claimed
let two_jorans_evidence = 0; // Beck, Perris, Varda, Alden: bits 1/2/4/8
let fine_needlework_stage = 0; // 0 new, 1 carrying, 2 delivered, 3 withdrawn, 4/5 reunited
let polwick_esla_visit_stage = 0;     // completed companion exchanges: illicit cargo, Flame, drought (saturates at 3)
let fort_pay_ticket_ready    = false; // supervisor issued pay ticket after report
let fort_pay_ticket_reduced  = false; // true if the ready ticket is the reduced "Found nothing" rate (15g) rather than the full 200g
let smugglers_dead           = false; // true once smugglers are eliminated (fought or Imperial follow-up)
let smugglers_execution_day  = 0;     // >0: the day Empire arrives (day reported + 5); 0 = not scheduled
// True if the player told the supervisor the truth about the old fort
// ("Report what I found", killed or spared); false if they claimed to have
// found nothing. Distinguishes what the SUPERVISOR knows from what actually
// happened (smugglers_dead) — a player who killed everyone and then claimed
// "found nothing" gets neutral wording later, not killed-aware wording.
let fort_report_filed        = false;

// ─── Main story: rest week + reservoir bed assignment (post-MainQuest 3) ──────
// After the old fort pay ticket is processed (MainQuest = 3), the supervisor
// closes out the Polwick matter and stands the player down for the rest of the
// week. The next main assignment (the exposed reservoir bed north of Drenwick,
// the MainQuest-4 arc) is only offered from the first workday after the next
// Dayoff. mq4_available_day is that workday's day number, computed when the
// rest order is given (0 = rest order not yet given). The assignment itself
// only sets reservoir_quest_started; MainQuest stays 3 until the reservoir
// quest is actually completed (same pattern as every earlier main step).
let mq4_available_day        = 0;     // day the reservoir assignment unlocks; 0 = rest order not yet given
let reservoir_quest_started  = false; // supervisor gave the reservoir bed assignment
let basin_pay_slip = 0; // Locked gold tier, cleared by Petra. Older reports were already paid.
let warp_town_visits = 0; // Drenwick 1, Mornay 2. Lély begins in Calwick.
let reservoir_report_filed   = false; // player has reported the Sunken Gallery findings back to the supervisor
let gallery_deeper_stair_seen = false;
let gallery_receiver_defeated = false;

// The story-entry Sera/Liora cutaway has finished and control has returned to
// Lely at the Drenwick infirmary. This is deliberately distinct from
// basin_chamber_dream_done, which is set before the dream begins, and from the
// progression-neutral debug preview of the same scene.
let sera_liora_opening_complete = false;

// ─── MQ5 road: Travellers' Rise ambush ───────────────────────────────────────
// Completion and the optional surrender payment are independent receipts.
// The payment amount is retained so a later retry/save-load can prove the
// party was charged once without presenting a second demand.
let travellers_rise_ambush_complete = false;
let travellers_rise_ambush_paid = false;
let travellers_rise_ambush_payment = 0;
// 0: introduction pending; 1: rest agreed, night available; 2: night completed.
// The camp introduction writes 1. Stage 2 is the sole persisted receipt for
// completion of the entire ambush/camp sequence; it is written only after the
// overnight rest and the fade back to morning have both finished.
let travellers_rise_camp_stage = 0;

function travellersRiseSequenceComplete(source) {
  const stage=source
    ?(Object.prototype.hasOwnProperty.call(source,'travellers_rise_camp_stage')?source.travellers_rise_camp_stage:0)
    :travellers_rise_camp_stage;
  return stage===2;
}

// The demand receipt is independent from victory, but its amount cannot exist
// without the receipt. This pure check accepts a candidate save payload so
// loadGame can reject contradictions before changing live quest state.
function travellersRiseAmbushInvariantErrors(source) {
  const read=(key,current,fallback)=>source&&Object.prototype.hasOwnProperty.call(source,key)
    ?source[key]:(source?fallback:current);
  const complete=read('travellers_rise_ambush_complete',travellers_rise_ambush_complete,false);
  const paid=read('travellers_rise_ambush_paid',travellers_rise_ambush_paid,false);
  const payment=read('travellers_rise_ambush_payment',travellers_rise_ambush_payment,0);
  const stage=read('travellers_rise_camp_stage',travellers_rise_camp_stage,0);
  const errors=[];
  if(!Number.isInteger(stage)||stage<0||stage>2)errors.push('invalid Travellers Rise camp stage');
  if(stage>0&&complete!==true)errors.push('camp stage requires authenticated ambush victory');
  const campMap=source?source.location?.mapId==='TRAVELLERS_RISE_CAMP_MAP':activeMap===TRAVELLERS_RISE_CAMP_MAP;
  if(campMap&&stage<1)errors.push('stable campsite save requires rest agreement');
  if(stage>0){
    if(read('MainQuest',MainQuest,0)<5)errors.push('camp stage requires MQ5');
    const esla=source?source.party?.order?.includes('esla'):persistentParty.getMember('esla');
    if(!esla)errors.push('camp stage requires canonical Esla membership');
  }
  if(typeof complete!=='boolean')errors.push('travellers_rise_ambush_complete must be a boolean');
  if(typeof paid!=='boolean')errors.push('travellers_rise_ambush_paid must be a boolean');
  if(!Number.isSafeInteger(payment)||payment<0||payment>100)
    errors.push('travellers_rise_ambush_payment must be a safe integer from 0 through 100');
  if(paid===false&&payment!==0)errors.push('an ambush payment amount requires its receipt');
  return errors;
}

// ─── Side quest: The Weight Discrepancy ───────────────────────────────────────
// A cargo weight mismatch between Drenwick harbormaster records and Calwick
// district ledgers requires a neutral party to carry paperwork between offices.
// 0=unstarted, 1=Renn briefed (go to Aldric in Calwick),
// 2=Aldric done (go to Corvin), 3=Corvin signed (return to Renn), 4=paid/done
let weight_quest_stage = 0;
// True once Corvin countersigns the correction (still within stage 2) — the
// note then has to actually be filed before the quest can advance to stage 3.
// Aldric asks the player to file it themselves (he's backlogged); the real
// choice, and where cabinetCaseFlag flips, happens at the filing cabinet
// itself. Refusing at the cabinet just leaves the note unfiled — the quest
// cannot reach stage 3 (and Renn's payoff) until cabinetCaseFlag is set.
let weight_note_signed = false;

// ─── Side quest: Between Posts ────────────────────────────────────────────────
// Sena (Calwick) and Davan (Drenwick) are separated. They send notes through
// the player across four exchanges — the tone shifts from clipped and defensive
// to something softer. Tev, their kid, is at school on work days and with Sena
// on Dayoff.
// 0=unstarted, 1=carrying note 1 to Davan, 2=carrying reply to Sena,
// 3=carrying note 3 to Davan, 4=carrying final note to Sena, 5=complete
let drama_stage = 0;

// ─── Side quest: The Pale Sentry ──────────────────────────────────────────────
// A large pale creature has been reported at the old blocked pass north of
// Drenwick. Constable Tarvec only hands out the contract once the player has
// seen the removal notice on the Drenwick board (sentry_seen_on_board). The
// creature appears on MAP_N2 once accepted, with 500 HP that persists across
// encounters until it is killed.
let sentry_seen_on_board  = false;
let sentry_quest_started  = false;
let sentry_quest_done     = false;
let sentry_quest_rewarded = false;
let pale_sentry_hp        = 500;

// ─── Side quest: Still Water ──────────────────────────────────────────────────
// Mabel (hamlet elder, MAP3_N1) lost her fen sickle at the north bank of the bog
// pond two seasons ago. She gives the recovery quest herself; the sickle remains
// hidden and non-interactive until that conversation. Gridd (eel fisher,
// nearby) warns the player not to wake the rainfish nesting under the north
// bank overhang. Heeding this advice (talking to Gridd before retrieving the
// sickle) produces a cleaner recovery and a better reward.
// The quest is not about rainfish — it's about recovering a treasured personal tool.
// 0=unstarted, 1=quest given (sickle at pond), 2=retrieved clean, 3=retrieved churned, 4=complete
let sickle_quest_stage    = 0;
let gridd_rainfish_warned = false; // true after Gridd gives the "don't wake the rainfish" warning
let rainfish_woken        = false; // true once the player steps in the bog-edge danger zone and fights begin

// ─── Side quest: The Unoccupied Property (Den Wraith) ─────────────────────────
// A creature has manifested in the empty house west_i (west Calwick residential).
// Pek (the resident) has vacated. District inspector Morden posted the job on the
// Calwick board. The wraith only manifests fully on Dayoff.
// den_wraith_quest_started → player accepted the job
// den_wraith_defeated      → wraith eliminated in west_i
// den_wraith_rewarded      → Morden paid the 200g fee
let den_wraith_quest_started = false;
let den_wraith_defeated      = false;
let den_wraith_rewarded      = false;

// ─── Letter: Netto ────────────────────────────────────────────────────────────
// Player's older brother Netto sends a letter from Halcyra (imperial capital).
// Arrives via district post after day 6; supervisor holds it and hands it over
// on the player's next visit. Entirely non-quest: family news, capital weather,
// book recommendations, jokes.
let netto_letter_received = false;

// ─── Dessa rapport flag ───────────────────────────────────────────────────────
// True after the player has had an introductory conversation with Dessa.
// Dessa will not offer her quest on first contact — she needs one visit first.
let dessa_met = false;

// ─── Rareborn spotting-rhyme flag ─────────────────────────────────────────────
// True once the player has heard the schoolyard rhyme about telling rareborn by
// hair colour (from the Calwick school child). A Drenwick school child checks
// this: if the player already knows the rhyme, that child starts it, realises
// the player has heard it, and trails off instead of reciting the whole thing.
let rareborn_rhyme_heard = false;

// ─── Esla one-shot commentary flags ───────────────────────────────────────────
// Esla (Calwick office) reacts to fresh developments exactly once each; these
// record that the reaction has been shown so it never repeats on later visits
// (her old dialogue appended event commentary to every conversation forever).
// Set via dialogue callbacks in interactions.js's Esla block.
let esla_said_sluice          = false; // commented on the cleared sluice (MainQuest >= 1)
let esla_said_dispatch        = false; // commented on the same-day Drenwick dispatch (MainQuest >= 2)
let esla_said_cabinet         = false; // noticed Aldric's cabinet was disturbed (cabinetCaseFlag)
let esla_said_polwick_pending = false; // spoke about Polwick awaiting the district's decision
let esla_said_polwick_dead    = false; // grieved Polwick's death (killed or executed)
let esla_said_basin           = false; // opened up about the drying basin + her Bloommarked affinity (reservoir_quest_started)
// Bespoke in-progress asides, one per main-quest step, keyed to the player's
// CURRENT state rather than its completion (sluice/dispatch/fort pending,
// rest week, gallery body found, MQ4 wait) — each picks one of three authored
// variants at random every visit (randomCabinetPages()'s pattern), with no
// one-shot flag: the condition itself is the only gate, so she stays
// relevant for however long the step actually takes. See interactions.js.

// ─── Daily office greetings ───────────────────────────────────────────────────
// The Supervisor and Esla open the player's FIRST conversation of each day in
// the Calwick office with a "good morning" page. These record the last day
// each greeted, so it happens once per day (0 = never greeted yet).
let supervisor_greet_day = 0;
let esla_greet_day       = 0;

// ─── North-bridge early crossing (pre-MQ4 admonishment) ───────────────────────
// The Imperial toll bridge north of Drenwick (MAP3_N2) is the only crossing of
// the canal, and the North Basin beyond it is deliberately reachable before the
// reservoir assignment exists. If the player crosses north before
// reservoir_quest_started is set, the Calwick supervisor lightly admonishes them
// the next time they report in (that ground isn't on any assignment yet).
// crossed_early records the fact (set in exitBridgeNorth(), world-transitions.js);
// scolded gates the one-time line (set in interactSupervisor(), interactions.js).
// Both are monotonic — once true, they stay true, so re-crossing never re-scolds.
let north_bridge_crossed_early = false;
let north_bridge_scolded       = false;

// One-time: the supervisor's flood-evacuation backstory, offered once after the
// reservoir assignment exists (reservoir_quest_started). Set synchronously in
// interactSupervisor() like north_bridge_scolded, so it can't collide with a
// branch's own dialogue callback.
let supervisor_said_flood      = false;

// ─── Side quest: The Fourteenth File ──────────────────────────────────────────
// Offered by the Supervisor at the Calwick inn on a Dayoff, at a 1/3 chance each
// Dayoff (rolled once per Dayoff and remembered, so re-talking the same day is
// stable). The drought has exposed a foundered patrol skiff; reconstructing it
// reopens the first unresolved case of his Calwick posting — a patrolman filed
// "presumed lost" who was in fact silenced by the revered, now-dead drainage
// Warden Callis to bury his skimming. The player searches three far-flung but
// accessible areas (the exposed skiff, a drainage-fund ledger, Callis's
// dedication plaque), then reports; if the implicating clues were found, the
// player chooses whether to file the truth or seal it to spare Callis's family.
//   stage: 0 not offered/started, 1 assigned/investigating, 2 filed (done)
//   offer_day / offered: the once-per-Dayoff 1/3 availability roll (persisted so
//     save/load and re-talking within a Dayoff are stable)
//   outcome: 0 none, 1 filed accurately (truth on record), 2 sealed (family spared)
// The three clue flags (ff_clue_*) are window-native MAP_FEATURES `flag` fields,
// like the gallery_clue_* set — normalized below, in QUEST_FLAG_SCHEMA, and
// restored via window.* in loadGame().
let fourteenth_file_stage     = 0;
let fourteenth_file_offer_day = 0;
let fourteenth_file_offered   = false;
let fourteenth_file_outcome   = 0;

// ─── Side quest: A Bottle for Her Father ──────────────────────────────────────
// Offered only once MainQuest >= 2 (the Drenwick dispatch done); before that
// Fenna only frets about the drought reaching the fen mushroom beds.
// Fenna (Calwick, apt_2) asks the player to carry mushroom wine from the Wend
// family's fen brewery to her father Sael, who lives alone in a Drenwick
// apartment (corridor B2, unit 1) — she's too scared of the road to go herself.
// wine_quest_gift records which tier Sael actually received ('bottle'/'case'),
// since Fenna's reward later depends on it.
let wine_quest_started   = false; // accepted from Fenna
let wine_quest_gift      = null;  // 'bottle' | 'case' — set once Sael receives the wine
let wine_quest_delivered = false; // Sael has the wine and gave the player a note for Fenna
let wine_quest_rewarded  = false; // Fenna has paid out for the returned note

// ─── Side quest: The Struck Entry ─────────────────────────────────────────────
// Corvin — district ledger clerk, canal family from past Drenwick — carries one
// record he is forbidden to fix: his father kept the third lock on the old
// Drenwick canal, and a clerk struck the name from the keeper's roll when the
// canals were wound down. Corvin reconciles the district's numbers for a living
// but cannot touch this one (his hand on it voids the correction — the same
// neutral-party principle the Weight Discrepancy runs on), so he asks the player
// to recover the original towpath tally that still carries his father's mark.
// Offered off the clock at the Calwick inn on a Dayoff, at a 1/3 chance each
// Dayoff (rolled once per Dayoff and remembered, so re-talking the same day — or
// a save/load — is stable), mirroring the Fourteenth File's availability roll.
//
// Sedge Hollow rescue and delivery are owned by struck-entry.js. Completion
// unlocks Corvin’s countersignature; the existing filing choice remains separate.
let corvin_favor_started   = false; // Corvin asked the player, off the clock at the inn
let corvin_favor_done      = false; // player restored the entry from Heddra’s original tally
let struck_entry_stage = 0;
let struck_entry_wins = 0;
let struck_entry_cache = false;
let struck_entry_supplies = false;
let corvin_favor_offer_day = 0;     // day the once-per-Dayoff 1/3 availability roll last ran
let corvin_favor_offered   = false; // result of that roll (persisted so re-talk/save-load is stable)

// ─── Side quests: Thornmere lighthouse (mutually exclusive routes) ─────
// One stage value is the complete route + progress authority. It cannot encode
// both routes at once:
//   0 = neither accepted, 1 = Supervisor accepted, 2 = Supervisor completed,
//   3 = Polwick accepted,  4 = Polwick completed.
// The lighthouse interior must consult getActiveLighthouseObjective()
// rather than reading this stage or the Polwick outcome flags independently.
const LIGHTHOUSE_QUEST_STAGE = Object.freeze({
  NONE: 0,
  SUPERVISOR_ACCEPTED: 1,
  SUPERVISOR_COMPLETED: 2,
  POLWICK_ACCEPTED: 3,
  POLWICK_COMPLETED: 4,
});
const LIGHTHOUSE_OBJECTIVE_BY_ROUTE = Object.freeze({
  supervisor: 'Old Engagement Ring',
  polwick: 'Stashed Gem',
});
let lighthouse_quest_stage = LIGHTHOUSE_QUEST_STAGE.NONE;
let lighthouse_cabinet_looted = false;
let lighthouse_drawer_looted = false;
// Set true once the Lensweb Spider guarding the lens has been dealt with — by
// defeating it, or by escaping after Observe revealed the safe retreat. Persistent
// (save-bound, default false). It gates ONLY the boss event: it does not encode
// whether the route item was found or the quest completed (the item can also be
// restored once as anti-soft-lock, and synthetic tests may hold the item without
// ever triggering the spider), so it is deliberately independent of the quest stage.
let lighthouse_spider_resolved = false;

function lighthouseSourceValue(source, key, liveValue, defaultValue) {
  if (!source) return liveValue;
  return Object.prototype.hasOwnProperty.call(source, key) ? source[key] : defaultValue;
}

// Pure classification of the established Polwick outcome authorities. The
// allied outcome is the terminal spared-and-concealed state that keeps Polwick
// available at the fort; killed and truthfully reported is a valid killed
// state, not a contradiction. Impossible mixtures return 'invalid'.
function polwickLighthouseOutcome(source) {
  const stage = lighthouseSourceValue(source, 'fort_quest_stage', fort_quest_stage, 0);
  const dead = lighthouseSourceValue(source, 'smugglers_dead', smugglers_dead, false);
  const reported = lighthouseSourceValue(source, 'fort_report_filed', fort_report_filed, false);
  const executionDay = lighthouseSourceValue(source, 'smugglers_execution_day', smugglers_execution_day, 0);

  if (!Number.isInteger(stage) || stage < 0 || stage > 6 ||
      typeof dead !== 'boolean' || typeof reported !== 'boolean' ||
      !Number.isInteger(executionDay) || executionDay < 0) return 'invalid';

  if (stage < 4) return (!dead && !reported && executionDay === 0) ? 'unresolved' : 'invalid';
  if (stage === 4) return (dead && !reported && executionDay === 0) ? 'unresolved' : 'invalid';
  if (stage === 5) return (!dead && !reported && executionDay === 0) ? 'unresolved' : 'invalid';

  // stage 6 is the only terminal state from which MQ4 can be assigned.
  if (dead) return executionDay === 0 ? 'killed' : 'invalid';
  if (reported) return executionDay > 0 ? 'reported' : 'invalid';
  return executionDay === 0 ? 'allied' : 'invalid';
}

// Pure invariant used by runtime eligibility, validation, and save preflight.
// A source object is a candidate save payload; absent new fields receive their
// declared old-save defaults without mutating the payload or live state.
function lighthouseQuestInvariantErrors(source) {
  const errors = [];
  const stage = lighthouseSourceValue(source, 'lighthouse_quest_stage', lighthouse_quest_stage, LIGHTHOUSE_QUEST_STAGE.NONE);
  const mq4Assigned = lighthouseSourceValue(source, 'reservoir_quest_started', reservoir_quest_started, false);
  const outcome = polwickLighthouseOutcome(source);

  // Type-only check on the boss-event binding. It is deliberately NOT correlated
  // with the quest stage or the item: a completed route need not have passed
  // through the spider (the item can be restored, and synthetic turn-ins grant it
  // directly), so requiring resolved===true for a completed route would be a false
  // invariant. Malformed (non-boolean) fails closed so getActiveLighthouseObjective()
  // returns null and the lens grants nothing.
  const spiderResolved = lighthouseSourceValue(source, 'lighthouse_spider_resolved', lighthouse_spider_resolved, false);
  if (typeof spiderResolved !== 'boolean') errors.push('lighthouse_spider_resolved must be a boolean');

  if (!Number.isInteger(stage) || stage < LIGHTHOUSE_QUEST_STAGE.NONE || stage > LIGHTHOUSE_QUEST_STAGE.POLWICK_COMPLETED) {
    errors.push('lighthouse_quest_stage must be an integer from 0 through 4');
    return errors;
  }
  if (outcome === 'invalid') errors.push('Polwick outcome flags are mutually incompatible');
  if (stage !== LIGHTHOUSE_QUEST_STAGE.NONE && mq4Assigned !== true) {
    errors.push('a lighthouse route exists before the MQ4 assignment');
  }
  if ((stage === LIGHTHOUSE_QUEST_STAGE.SUPERVISOR_ACCEPTED || stage === LIGHTHOUSE_QUEST_STAGE.SUPERVISOR_COMPLETED) &&
      outcome !== 'killed' && outcome !== 'reported') {
    errors.push('the Supervisor lighthouse route conflicts with the Polwick outcome');
  }
  if ((stage === LIGHTHOUSE_QUEST_STAGE.POLWICK_ACCEPTED || stage === LIGHTHOUSE_QUEST_STAGE.POLWICK_COMPLETED) &&
      outcome !== 'allied') {
    errors.push('the Polwick lighthouse route conflicts with the Polwick outcome');
  }
  return errors;
}

function lighthouseQuestRoute() {
  if (lighthouseQuestInvariantErrors().length) return null;
  if (lighthouse_quest_stage === LIGHTHOUSE_QUEST_STAGE.SUPERVISOR_ACCEPTED ||
      lighthouse_quest_stage === LIGHTHOUSE_QUEST_STAGE.SUPERVISOR_COMPLETED) return 'supervisor';
  if (lighthouse_quest_stage === LIGHTHOUSE_QUEST_STAGE.POLWICK_ACCEPTED ||
      lighthouse_quest_stage === LIGHTHOUSE_QUEST_STAGE.POLWICK_COMPLETED) return 'polwick';
  return null;
}

// The one offer authority for both givers. Callers supply only facts owned by
// their existing physical interaction scene; this function owns every shared
// MQ4/outcome/mutual-exclusion decision.
function getLighthouseQuestOfferRoute(context) {
  if (!context || lighthouseQuestInvariantErrors().length ||
      lighthouse_quest_stage !== LIGHTHOUSE_QUEST_STAGE.NONE || !reservoir_quest_started) return null;
  const outcome = polwickLighthouseOutcome();
  if (context.giver === 'supervisor' && context.supervisorDrinkingAtDayoffInn === true &&
      (outcome === 'killed' || outcome === 'reported')) return 'supervisor';
  if (context.giver === 'polwick' && context.polwickAlliedAvailable === true && outcome === 'allied') return 'polwick';
  return null;
}

function acceptLighthouseQuest(route, context) {
  if (getLighthouseQuestOfferRoute(context) !== route) return false;
  lighthouse_quest_stage = route === 'supervisor'
    ? LIGHTHOUSE_QUEST_STAGE.SUPERVISOR_ACCEPTED
    : LIGHTHOUSE_QUEST_STAGE.POLWICK_ACCEPTED;
  syncQuestFlagsToWindow();
  return true;
}

// Pure interior contract: exactly one name while an accepted route is
// active; never before acceptance, after completion, or in invalid state.
function getActiveLighthouseObjective() {
  if (lighthouseQuestInvariantErrors().length) return null;
  if (lighthouse_quest_stage === LIGHTHOUSE_QUEST_STAGE.SUPERVISOR_ACCEPTED)
    return LIGHTHOUSE_OBJECTIVE_BY_ROUTE.supervisor;
  if (lighthouse_quest_stage === LIGHTHOUSE_QUEST_STAGE.POLWICK_ACCEPTED)
    return LIGHTHOUSE_OBJECTIVE_BY_ROUTE.polwick;
  return null;
}

function canTurnInLighthouseQuest(giver) {
  const objective = getActiveLighthouseObjective();
  return lighthouseQuestRoute() === giver && objective !== null &&
    stats.items.some(function (item) { return item && item.name === objective; });
}

// Single reward authority for both routes. Revalidates at callback time,
// removes one matching item, completes first, and pays once. A second copy may
// remain in a synthetic inventory, but the completed stage makes every later
// call inert.
function completeLighthouseQuest(giver) {
  if (!canTurnInLighthouseQuest(giver)) return null;
  const objective = getActiveLighthouseObjective();
  const itemIndex = stats.items.findIndex(function (item) { return item && item.name === objective; });
  if (itemIndex < 0) return null;

  const reward = giver === 'supervisor' ? 300 : 800;
  lighthouse_quest_stage = giver === 'supervisor'
    ? LIGHTHOUSE_QUEST_STAGE.SUPERVISOR_COMPLETED
    : LIGHTHOUSE_QUEST_STAGE.POLWICK_COMPLETED;
  stats.items.splice(itemIndex, 1);
  stats.gold += reward;
  syncQuestFlagsToWindow();
  return { route: giver, objective: objective, reward: reward };
}

// ─── Window sync ─────────────────────────────────────────────────────────────
// window.* values are for debugging and console inspection only — gameplay code
// uses the let bindings directly. Call syncQuestFlagsToWindow() after any
// gameplay change to keep the window properties current.
function syncQuestFlagsToWindow() {
  window.mornay_peat_hunt = mornay_peat_hunt;
  window.mornay_ridge_hunt = mornay_ridge_hunt;
  window.mornay_calendar_claims = mornay_calendar_claims;
  window.mornay_dayoff_music = mornay_dayoff_music;
  window.fenmark_post_stage = fenmark_post_stage;
  window.mornay_knock = mornay_knock;
  window.mornay_bell = mornay_bell;
  window.mornay_hoist_errand = mornay_hoist_errand;
  window.two_jorans_stage = two_jorans_stage;
  window.two_jorans_evidence = two_jorans_evidence;
  window.fine_needlework_stage = fine_needlework_stage;
  window.polwick_esla_visit_stage = polwick_esla_visit_stage;
  window.cabinetCaseFlag      = cabinetCaseFlag;
  window.sluice_job_started      = sluice_job_started;
  window.sluice_fixed            = sluice_fixed;
  window.sluice_pay_ticket_ready = sluice_pay_ticket_ready;
  window.sluice_reward_given     = sluice_reward_given;
  window.MainQuest            = MainQuest;
  window.equipment_ticket_ready = equipment_ticket_ready;
  window.letter_quest_stage    = letter_quest_stage;
  window.cat_quest_stage       = cat_quest_stage;
  window.warden_quest_started  = warden_quest_started;
  window.warden_quest_defeated = warden_quest_defeated;
  window.warden_quest_rewarded = warden_quest_rewarded;
  window.dispatch_quest_started    = dispatch_quest_started;
  window.dispatch_delivered        = dispatch_delivered;
  window.dispatch_pay_ticket_ready = dispatch_pay_ticket_ready;
  window.dispatch_rewarded         = dispatch_rewarded;
  window.fort_quest_started      = fort_quest_started;
  window.fort_quest_stage        = fort_quest_stage;
  window.fort_pay_ticket_ready   = fort_pay_ticket_ready;
  window.fort_pay_ticket_reduced = fort_pay_ticket_reduced;
  window.smugglers_dead          = smugglers_dead;
  window.smugglers_execution_day = smugglers_execution_day;
  window.fort_report_filed       = fort_report_filed;
  window.mq4_available_day       = mq4_available_day;
  window.reservoir_quest_started = reservoir_quest_started;
  window.basin_pay_slip=basin_pay_slip;
  window.warp_town_visits=warp_town_visits;
  window.reservoir_report_filed  = reservoir_report_filed;
  window.gallery_deeper_stair_seen = gallery_deeper_stair_seen;
  window.gallery_receiver_defeated = gallery_receiver_defeated;
  window.sera_liora_opening_complete = sera_liora_opening_complete;
  window.travellers_rise_ambush_complete = travellers_rise_ambush_complete;
  window.travellers_rise_ambush_paid = travellers_rise_ambush_paid;
  window.travellers_rise_ambush_payment = travellers_rise_ambush_payment;
  window.travellers_rise_camp_stage = travellers_rise_camp_stage;
  window.schilling_quest_started = schilling_quest_started;
  window.schilling_returned      = schilling_returned;
  window.drama_stage             = drama_stage;
  window.weight_quest_stage      = weight_quest_stage;
  window.weight_note_signed      = weight_note_signed;
  window.sentry_seen_on_board    = sentry_seen_on_board;
  window.sentry_quest_started    = sentry_quest_started;
  window.sentry_quest_done       = sentry_quest_done;
  window.sentry_quest_rewarded   = sentry_quest_rewarded;
  window.pale_sentry_hp          = pale_sentry_hp;
  window.sickle_quest_stage      = sickle_quest_stage;
  window.gridd_rainfish_warned   = gridd_rainfish_warned;
  window.rainfish_woken          = rainfish_woken;
  window.den_wraith_quest_started = den_wraith_quest_started;
  window.den_wraith_defeated      = den_wraith_defeated;
  window.den_wraith_rewarded      = den_wraith_rewarded;
  window.netto_letter_received    = netto_letter_received;
  window.dessa_met                = dessa_met;
  window.rareborn_rhyme_heard     = rareborn_rhyme_heard;
  window.esla_said_sluice          = esla_said_sluice;
  window.esla_said_dispatch        = esla_said_dispatch;
  window.esla_said_cabinet         = esla_said_cabinet;
  window.esla_said_polwick_pending = esla_said_polwick_pending;
  window.esla_said_polwick_dead    = esla_said_polwick_dead;
  window.esla_said_basin           = esla_said_basin;
  window.supervisor_greet_day      = supervisor_greet_day;
  window.esla_greet_day            = esla_greet_day;
  window.north_bridge_crossed_early = north_bridge_crossed_early;
  window.north_bridge_scolded       = north_bridge_scolded;
  window.supervisor_said_flood      = supervisor_said_flood;
  window.fourteenth_file_stage      = fourteenth_file_stage;
  window.fourteenth_file_offer_day  = fourteenth_file_offer_day;
  window.fourteenth_file_offered    = fourteenth_file_offered;
  window.fourteenth_file_outcome    = fourteenth_file_outcome;
  window.wine_quest_started   = wine_quest_started;
  window.wine_quest_gift      = wine_quest_gift;
  window.wine_quest_delivered = wine_quest_delivered;
  window.wine_quest_rewarded  = wine_quest_rewarded;
  window.struck_entry_stage = struck_entry_stage;
  window.struck_entry_wins = struck_entry_wins;
  window.struck_entry_cache = struck_entry_cache;
  window.struck_entry_supplies = struck_entry_supplies;
  window.corvin_favor_started   = corvin_favor_started;
  window.corvin_favor_done      = corvin_favor_done;
  window.corvin_favor_offer_day = corvin_favor_offer_day;
  window.corvin_favor_offered   = corvin_favor_offered;
  window.lighthouse_quest_stage = lighthouse_quest_stage;
  window.lighthouse_cabinet_looted = lighthouse_cabinet_looted;
  window.lighthouse_drawer_looted = lighthouse_drawer_looted;
  window.lighthouse_spider_resolved = lighthouse_spider_resolved;
  // Window-native MAP_FEATURES onceFlags (Upper Reach pass) -- window[name]
  // is the source of truth (interactions.js sets it directly), so these
  // lines only normalize undefined -> false. They must NEVER assign from a
  // let-binding: that would clobber a flag the player just earned before
  // saveGame() reads it.
  window.vale_tutorial_seen   = !!window.vale_tutorial_seen;
  window.tev_elixir_given     = !!window.tev_elixir_given;
  window.upper_reach_seen     = !!window.upper_reach_seen;
  window.basin_chamber_seen   = !!window.basin_chamber_seen;
  window.sunken_gallery_seen  = !!window.sunken_gallery_seen;
  // Count of times the player has walked OUT of the unmarked chamber; the
  // second exit triggers the one-time dream sequence. Window-native counter
  // (not a boolean), normalized undefined -> 0 so saveGame() never writes undefined.
  window.basin_chamber_exits  = window.basin_chamber_exits || 0;
  window.basin_chamber_dream_done = !!window.basin_chamber_dream_done;
  window.wilderness_dream_shingle_seen = !!window.wilderness_dream_shingle_seen;
  window.wilderness_dream_fen_seen = !!window.wilderness_dream_fen_seen;
  window.wilderness_dream_river_seen = !!window.wilderness_dream_river_seen;
  window.wilderness_dream_woods_seen = !!window.wilderness_dream_woods_seen;
  window.wilderness_dream_pasture_seen = !!window.wilderness_dream_pasture_seen;
  // Sunken Gallery investigation flags -- window-native, set directly by the
  // gallery interaction handlers; only normalized undefined -> false here.
  window.sunken_gallery_recess_opened = !!window.sunken_gallery_recess_opened;
  window.sunken_gallery_drowned_freed = !!window.sunken_gallery_drowned_freed;
  window.sunken_gallery_drowned_slain = !!window.sunken_gallery_drowned_slain;
  window.sunken_gallery_gift_taken    = !!window.sunken_gallery_gift_taken;
  // Observer-clue investigation flags (set by MAP_FEATURES `flag`) -- window is
  // the source of truth; only normalize undefined -> false so saveGame() never
  // writes undefined for a clue the player hasn't reached yet.
  window.gallery_clue_silt     = !!window.gallery_clue_silt;
  window.gallery_clue_satchel  = !!window.gallery_clue_satchel;
  window.gallery_clue_survey   = !!window.gallery_clue_survey;
  window.gallery_clue_gauge    = !!window.gallery_clue_gauge;
  window.gallery_clue_reliefs  = !!window.gallery_clue_reliefs;
  window.gallery_clue_visitor  = !!window.gallery_clue_visitor;
  window.gallery_clue_notebook = !!window.gallery_clue_notebook;
  window.gallery_clue_stair    = !!window.gallery_clue_stair;
  window.gallery_body_found    = !!window.gallery_body_found;
  window.ff_clue_skiff         = !!window.ff_clue_skiff;
  window.ff_clue_ledger        = !!window.ff_clue_ledger;
  window.ff_clue_dedication    = !!window.ff_clue_dedication;
}
window.syncQuestFlagsToWindow = syncQuestFlagsToWindow;

// ── Notebook content ─────────────────────────────────────────────────────────
// Read-only source of truth for the quest journal. Returns a fresh array of
// notebook entries in display order:
//   { title, body }  — a quest note
//   { header }       — a section divider
// The renderer (drawMenu(), render-ui.js) owns only layout/scrolling; all
// quest-state conditions, objective text, and the special-item description
// table live here so rendering doesn't reach into quest-domain logic.
// One-line notebook descriptions for quest-flagged (questItem) inventory. Shown
// in the SPECIAL ITEMS list AND used as the default inspect text (see
// getSpecialItemInspectPages) for any item without richer read-content below.
const SPECIAL_ITEM_NOTES = {
  'Estate Cup':'Silver drinking cup from the Vennick parlour. The rim has left a ring on the napkin.',
  'Estate Knife':'A table knife from the dining room, sharpened and carried with a cork over its point.',
  'Estate Fork':'A dinner fork borrowed from a desk in the Vennick study.',
  'Estate Spoon':'A long-handled silver spoon from the Vennick kitchen.',
  'Vennick Codicil':'An envelope bearing Aldred Vennick’s unbroken seal. Take it to Tavish at Wold’s Gate Inn.',
  'Fenmark Mailbag': 'Recovered private post. Return the bag to Merrin at Fenmark’s Drenwick office with every envelope sealed.',
  'Fenmark Sealed Letter': 'Ariana’s intact envelope reads: “The herb-keeper, Reedbank Rooms, Calwick.” Ask Merta at Hollis Farmstead about the outdated address.',
  'Fenmark Delivery Receipt': 'Wrenna’s signed receipt, with her current cottage address. Return it to Merrin at Fenmark Post Company in Drenwick for the agreed 150g.',
  'Hoist Inspection Packet': 'Gessa’s condemned-hoist inspection, covering request and harbour acknowledgement. Follow A Copy of a Copy in Quests for the next desk. Not a permit to use the hoist.',
  'Embroideries Parcel': 'Chuggie’s tied parcel for Polwick. Return it to Chuggie at Wold’s Gate Inn if you withdraw.',
  'Warp Stone':         'A dark, warm reservoir-stone. Inspect it to return to a familiar town.',
  'Letter from Netto':  'A letter from home. Inspect it to read it.',
  "Doctor's Letter":    'A former Drenwick doctor\u2019s warning about the cases the fen sends back wrong. Inspect it to read it.',
  'Dispatch Letter':    "Routine correspondence for the Drenwick district office.",
  'Sealed Letter':      'A redacted transit authorization, fished from the canal. Sender unknown.',
  'Mushroom Wine':      "Wend's brew, from the fen settlements.",
  'Schilling':          "Pip's teddy bear. He's waiting for it back.",
  'Tarnished Coin':     'An old pre-Empire coin the cat dropped at your feet. Worn smooth and no longer worth anything.',
  'Bent Iron Key':      'A small, slightly bent iron key from the cat. It fits nothing you own.',
  'Third Lock Towpath Tally': 'A tally from the third lock on the Drenwick canal, saved when its old office was emptied. Heddra brought it to Sedge Hollow with her belongings. It carries Corvin’s father’s mark. Bring it to Corvin with the boat.',
  'Carved Canal Boat': 'A small wooden boat made by Corvin’s father, with a clumsy repair worn smooth. Heddra kept it with the tally. It has no magical properties.',
  'Joran’s Supply Key': 'Given freely by Joran Beck. Opens his supply box against the Old Fort’s south wall, east of the opening.',
  'Cat-Shaped Key':     "Doesn't fit anything you own. Yet.",
  'Old Fishing Rod':    'A battered rod found in an abandoned Drenwick apartment. The worst rod there is — but it casts. Needed to fish the Drenwick waterfront.',
  'Bottle of Mushroom Wine': "Fresh from Wend's brewery. Meant for Sael, not for drinking on the road.",
  'Case of Mushroom Wine':   "A full case from Wend's brewery. Heavy, but Sael will appreciate it.",
  'Thank-You Note':          "From Sael. Fenna will want to see this.",
  "The Drowned's Gift":     'A hideous little thank-you, made with enormous care.',
  'Old Engagement Ring':     'The Supervisor asked for this back for personal reasons.',
  'Stashed Gem':             "Polwick's share from an old smuggling job.",
};

// Rich, multi-page "read" content for special items whose whole point is their
// text — letters especially. Inspecting one of these in the notebook reads the
// full thing instead of showing the one-line note. Each entry is a function
// returning an array of pages (lazy so stats.name resolves at read time); each
// page is an array of lines (pre-wrapped for the narrow menu box).
const SPECIAL_ITEM_READS = {
  "Doctor's Letter": () => [
    ['You unfold the letter. Its wax seal is already broken, and the hand is old and careful.'],
    ['\u201cTo whoever keeps this room after me \u2014\u201d',
     '\u201cYou will manage the cuts and the fevers and the drownings well enough. Those are honest work, and I have taught Fisk what I can.\u201d'],
    ['\u201cIt is the other cases I cannot hand over. The ones the fen sends back wrong. A cold no stove will touch. A sleep that is not sleep. People who have been somewhere and cannot say where.\u201d'],
    ['\u201cI mended what bodies I could. I never learned to mend what they had heard out there, and I am too old now to keep listening for it.\u201d'],
    ['\u201cDo not go looking for the source of it. That is the one prescription I am sure of.\u201d',
     '\u201c\u2014 Yeddin\u201d'],
  ],
  'Letter from Netto': () => [
    ['You unfold the letter. A Halcyra postmark, and your brother Netto’s',
     'careful hand.'],
    [stats.name + ' —',
     'Hope this reaches you. Post from the capital',
     'has been slow — they’ve reorganised the',
     'sorting office again. Third time this fiscal',
     'year. Someone on the floor calls it an',
     'efficiency measure. I don’t question those.'],
    ['I’m doing well enough. Work is fine.',
     'They moved me to correspondence review',
     'last month, which means I now spend the',
     'day reading other people’s letters and',
     'deciding whether to forward them.',
     'I’m aware of the irony in writing to you',
     'to tell you this.'],
    ['Stepdad’s knees are the same.',
     'He says “managing.”',
     'He has been saying “managing” since at',
     'least the year you left, possibly longer.',
     'I’ve started to think “managing” is just',
     'the word knees use for themselves now.'],
    ['He’s still going in to the depot three',
     'days a week. They don’t technically need',
     'him anymore but no one has said so to',
     'his face, and he seems content.',
     'He sends his regards. He also asks you',
     'to eat properly. He said to include that',
     'twice. I’ve included it once and will',
     'exercise my editorial discretion on the second.'],
    ['The weather here has been mild.',
     'We had four consecutive days of light rain',
     'last week, which people in the capital',
     'discussed with the energy usually reserved',
     'for festivals. I attended a gathering where',
     'the main topic was whether this year’s rain',
     'was heavier than last year’s rain.',
     'No consensus was reached. We stayed anyway.'],
    ['I’m about three quarters of the way through',
     'The Practical Administrator’s Guide to',
     'Maritime Grain Accounting, which I know',
     'sounds tedious and mostly is, but chapter',
     'four — moisture variance in coastal storage',
     '— kept me reading past the second bell.',
     'Twice. Chapter five is about forms.',
     'There are eight forms.',
     'I have not forgiven chapter five.'],
    ['The other book everyone here is reading is',
     'A Season in the Provinces.',
     'It’s a novel about a man from Halcyra who',
     'takes an administrative posting in a quiet',
     'rural town and finds it peaceful and slightly',
     'dull. It was a bestseller last spring.',
     'I cannot explain why it appealed to people',
     'in the capital. No one I’ve asked can either.'],
    ['Joke from the office: why did the census',
     'clerk sit outside? He wanted to count',
     'fresh air. I told this to Henris from',
     'Processing. He nodded once.',
     'I’m choosing to interpret that as laughter.',
     'Another one: what do you call a grain',
     'inspector who also reads poetry?',
     'Optimistic. Henris nodded at that one too.',
     'He is a man of measured enthusiasm.'],
    ['Write when you get a chance. Or don’t —',
     'I know how postings go. Things get busy,',
     'then they get quiet, and sometimes you',
     'forget what day it is.',
     'That’s fine.',
     'Stay warm. Eat properly.',
     '(That one’s from me, not stepdad.',
     'I’ve absorbed it by now.)',
     '— Netto'],
  ],
};

// The pages shown when a special item is inspected in the notebook: the full
// read for letter-like items, otherwise a single page carrying its one-line note.
function getSpecialItemInspectPages(name) {
  const read = SPECIAL_ITEM_READS[name];
  if (read) return read();
  return [[SPECIAL_ITEM_NOTES[name] || 'A quest item.']];
}

// A few special items DO something when inspected instead of just reading — e.g.
// the Warp Stone opens the player warp menu. Maps item name -> an action id the
// notebook input handler dispatches (input.js). Items without an action fall
// back to getSpecialItemInspectPages().
const SPECIAL_ITEM_INSPECT_ACTIONS = {
  'Warp Stone': 'warp',
};
function getSpecialItemInspectAction(name) {
  return SPECIAL_ITEM_INSPECT_ACTIONS[name] || null;
}

// Pure: reads quest flags / stats.items / day but mutates nothing.
function getActiveQuestNotes() {
  const petraHint = chit => isDayOff()
    ? 'Take the ' + chit + ' to Petra in the Calwick office tomorrow, after Dayoff.'
    : 'Take the ' + chit + ' to Petra in the Calwick office.';
  const notes = [];
  notes.push(...mornayJobs.notes(),...mornayCalendar.notes(),...fenmarkPost.notes());
  const willNote=toastEstate.note();
  if(willNote)notes.push(willNote);
  if(meatPaw.note())notes.push(meatPaw.note());
  const joransNote=twoJorans.note();if(joransNote)notes.push(joransNote);
  const needleworkNote=[null,'carrying','deliveredAwaitingReunion','withdrawnAwaitingReunion','completed','withdrawn'][fine_needlework_stage];
  if(needleworkNote)notes.push({title:FINE_NEEDLEWORK_CONTENT.title,body:FINE_NEEDLEWORK_CONTENT.journal[needleworkNote]});
  // Dispatch quest
  if (dispatch_quest_started && !dispatch_delivered) {
    notes.push({ title: "Supervisor's Errand", body: "Deliver the Dispatch Letter to Officer Veth at the Drenwick district office." });
  } else if (dispatch_delivered && !dispatch_pay_ticket_ready && !dispatch_rewarded) {
    notes.push({ title: "Supervisor's Errand", body: "Return to your supervisor in Calwick — the letter reached Drenwick." });
  } else if (dispatch_pay_ticket_ready && !dispatch_rewarded) {
    notes.push({ title: "Supervisor's Errand", body: petraHint('pay chit') });
  }
  // Sluice job
  if (sluice_job_started && !sluice_fixed) {
    notes.push({ title: 'Sluice Repair', body: "Fix the flow valve in the East Sluice beneath Calwick." });
  } else if (sluice_fixed && !sluice_pay_ticket_ready && !sluice_reward_given) {
    notes.push({ title: 'Sluice Repair', body: "Report back — the East Sluice valve is repaired." });
  } else if (sluice_pay_ticket_ready && !sluice_reward_given) {
    notes.push({ title: 'Sluice Repair', body: petraHint('work chit') });
  }
  // Briar Warden contract
  if (warden_quest_started && !warden_quest_defeated) {
    notes.push({ title: 'Warden Contract', body: "Defeat the Briar Warden. It dens in the hidden spring meadow at the vale's far northwest corner — push through the overgrown tree/grass nook to reach it." });
  } else if (warden_quest_defeated && !warden_quest_rewarded) {
    notes.push({ title: 'Warden Contract', body: "Return to Mault at Calwick Inn on Dayoff — the Briar Warden is dead." });
  }
  // Fort investigation
  if (fort_quest_started && fort_quest_stage < 4 && fort_quest_stage !== 5) {
    notes.push({ title: 'Fort Investigation', body: "Investigate reports of strange night fires at the disused fort south of Drenwick, and shipments missing nearby." });
  } else if (fort_quest_stage === 4 || fort_quest_stage === 5) {
    notes.push({ title: 'Fort Investigation', body: "Report your findings to your supervisor in Calwick." });
  } else if (fort_quest_stage === 6 && fort_pay_ticket_ready) {
    notes.push({ title: 'Fort Investigation', body: petraHint('pay ticket') });
  }
  // Rest week after the old fort case, then the reservoir bed assignment
  if (mq4_available_day > 0 && day < mq4_available_day) {
    notes.push({ title: 'Stood Down', body: "The old fort matter is closed. The supervisor has taken you off the roster — rest until after Dayoff." });
  } else if (mq4_available_day > 0 && !reservoir_quest_started) {
    notes.push({ title: 'Stood Down', body: "The rest week is over. Report to the supervisor at the Calwick office for the next assignment." });
  }
  if(basin_pay_slip)notes.push({title:'Reservoir pay slip',body:'Collect the '+basin_pay_slip+'g basin field allowance from Petra in the Calwick office on a working day.'});
  const copies=[DUNGEON3_TL_ITEMS,DUNGEON3_ML_ITEMS,DUNGEON3_BL_ITEMS,DUNGEON7_ITEMS].flat()
    .filter(i=>i.type==='inscription'&&i.picked).map(i=>i.lore.at(-1)[0].replace(/<i>(.*?)<\/i>/g,(_,w)=>w.toUpperCase()));
  if(copies.length)notes.push({title:'Ruins marginalia',body:copies.join('  ')});
  if (reservoir_quest_started && !reservoir_report_filed) {
    notes.push({
      title: 'Reservoir Bed',
      body: !window.gallery_body_found
        ? "Continue searching the Sunken Gallery for the missing observers. Dreyfuss and Garrick were last seen below the reservoir bed."
        : gallery_receiver_defeated
          ? "Report Dreyfuss's death and what you found in the Sunken Gallery to the supervisor at the Calwick office."
          : "Dreyfuss is found. Finish investigating the Sunken Gallery, then return to the supervisor in Calwick.",
    });
  }
  if (window.gallery_body_found && sera_liora_opening_complete && MainQuest < 5) {
    notes.push({
      title: 'Beyond Local Authority',
      body: "Report to the supervisor at the Calwick office. The Gallery findings and Dreyfuss's death require a larger office.",
    });
  } else if (MainQuest >= 5) {
    notes.push({
      title: 'Request for Assistance',
      body: mq5_report_delivered
        ? 'Completed: Magistrate Voss received the Supervisor’s signed request and heard your account. Dreyfuss’s death and Garrick’s disappearance are acknowledged; no assistance or timetable was promised.' +
          (greybank_stage===0 ? ' Ask Voss at the Mornay regional office what work is holding up your request.' : '')
        : persistentParty.getAbsence('esla')
        ? 'Deliver the Supervisor’s request to Magistrate Voss at Mornay’s Regional IJC Office. You can report alone; Esla is waiting at the Ledger House.'
        : travellers_rise_ambush_complete
        ? (travellers_rise_camp_stage===0 ? "Inspect the ambushers’ campsite at Travellers’ Rise."
          : travellers_rise_camp_stage===1 ? "Settle in with Esla at the Travellers’ Rise campfire."
          : "Continue east to the Mornay regional office with Esla. Deliver the sealed report and request qualified assistance.")
        : persistentParty.getMember('esla')
        ? "Lely and Esla should take the ferry at the broken causeway and carry the sealed report east to Mornay. Give your firsthand account at the regional office and request qualified assistance."
        : "Carry the supervisor's sealed report east, give your firsthand account at the regional office, and request qualified assistance. Your assignment authorizes the ferry at the broken causeway.",
    });
  }
  // Schilling
  if (schilling_quest_started && !schilling_returned) {
    notes.push({ title: 'Missing “Person”', body: "Find Schilling and bring him back." });
  }
  // The Struck Entry
  const lanternNote=lanternHouse.note();if(lanternNote)notes.push(lanternNote);
  const millNote=greybank.note();if(millNote)notes.push(millNote);
  const struckNote=struckEntry.note();if(struckNote)notes.push(struckNote);
  if (corvin_favor_started && !corvin_favor_done && !struckNote) {
    notes.push({ title: 'The Struck Entry', body: "Find Corvin's father's original towpath tally. Check the old canal-office papers in Drenwick’s district office (northeast shelf), or ask on Mornay’s lower western waterfront where the papers went." });
  }
  // The Weight Discrepancy
  if (weight_quest_stage === 1) {
    notes.push({ title: 'The Weight Discrepancy', body: "Take Harbormaster Renn's cargo query to Aldric at the Calwick district office." });
  } else if (weight_quest_stage === 2 && !weight_note_signed) {
    notes.push({ title: 'The Weight Discrepancy', body: corvin_favor_started && !corvin_favor_done
      ? (struck_entry_stage>=3 ? "Give Corvin the news about Heddra at the Calwick office, then speak to him again about Renn’s note."
        : "Corvin is waiting for word of Heddra. Follow The Struck Entry, then ask Corvin to countersign Renn’s correction at the Calwick office.")
      : "Ask Corvin to countersign Renn's cargo-weight correction at the Calwick district office." });
  } else if (weight_quest_stage === 2) {
    notes.push({ title: 'The Weight Discrepancy', body: "File Corvin's countersigned note in his section of the cabinet by the window at the Calwick district office." });
  } else if (weight_quest_stage === 3) {
    notes.push({ title: 'The Weight Discrepancy', body: "Return to Harbormaster Renn at the Drenwick waterfront office with the filed correction." });
  }
  // Pale Sentry
  if (sentry_quest_started && !sentry_quest_done) {
    notes.push({ title: 'Pale Sentry', body: "Defeat the Pale Sentry blocking the fen road near Drenwick." });
  } else if (sentry_quest_done && !sentry_quest_rewarded) {
    notes.push({ title: 'Pale Sentry', body: "Collect the bounty from Constable Tarvec at the Drenwick guard post." });
  }
  // Sena and Davan's carried correspondence is represented by drama_stage.
  if (drama_stage === 1 || drama_stage === 3) {
    notes.push({ title: "Sena's Letter", body: "Deliver Sena's letter to Davan by the east stalls at the Drenwick market." });
  } else if (drama_stage === 2 || drama_stage === 4) {
    notes.push({ title: "Davan's Reply", body: "Bring Davan's reply to Sena in the Calwick square." });
  }
  // Mabel's sickle
  if (sickle_quest_stage === 1) {
    notes.push({ title: "Mabel's Sickle", body: "Find the lost fen sickle near the north bank of the bog." });
  }
  // Den Wraith
  if (den_wraith_quest_started && !den_wraith_defeated) {
    notes.push({ title: 'Den Wraith', body: "Clear Pek’s house at 9 West Ward on Dayoff." });
  } else if (den_wraith_defeated && !den_wraith_rewarded) {
    notes.push({ title: 'Den Wraith', body: "Find Morden east of the notice board, below the Calwick office. He is waiting there even on Dayoff." });
  }
  // Mutually exclusive Thornmere lighthouse route
  const lighthouseObjective = getActiveLighthouseObjective();
  if (lighthouseObjective === LIGHTHOUSE_OBJECTIVE_BY_ROUTE.supervisor) {
    const hasRing = stats.items.some(function (item) { return item && item.name === lighthouseObjective; });
    notes.push({
      title: 'A Ring in the Shallows',
      body: hasRing
        ? 'Return the Old Engagement Ring to the Supervisor.'
        : 'Recover the Old Engagement Ring from the abandoned lighthouse in Thornmere Shallows. Creatures from the shallows have reportedly taken up residence inside.',
    });
  } else if (lighthouseObjective === LIGHTHOUSE_OBJECTIVE_BY_ROUTE.polwick) {
    const hasGem = stats.items.some(function (item) { return item && item.name === lighthouseObjective; });
    notes.push({
      title: "The Smuggler's Share",
      body: hasGem
        ? 'Return the Stashed Gem to Polwick at the old fort.'
        : 'Recover the Stashed Gem from the abandoned lighthouse in Thornmere Shallows. Creatures from the shallows have taken up residence inside.',
    });
  }
  // A Bottle for Her Father
  if (wine_quest_started && !wine_quest_delivered) {
    notes.push({ title: "Fenna's Father", body: "Buy mushroom wine at Wend's brewery in the fen and bring it to Sael, Fenna's father, in Drenwick." });
  } else if (wine_quest_delivered && !wine_quest_rewarded) {
    notes.push({ title: "Fenna's Father", body: "Bring Sael's note back to Fenna in Calwick." });
  }

  // The Fourteenth File — the drought-exposed patrol skiff ("the boat in the
  // shallows") reopened an old "presumed lost" case. Active ONLY at stage 1 (0 =
  // not accepted / offered-but-declined, 2 = filed and done). Reads the three
  // established clue flags (window.ff_clue_*) purely — no mutation — and directs
  // the player by what is still MISSING: the skiff anchors it, then the remaining
  // records, then back to the Supervisor once all three are in hand. Every partial
  // combination is covered and no already-found clue is ever reported as missing.
  if (fourteenth_file_stage === 1) {
    const ffSkiff  = !!window.ff_clue_skiff;
    const ffLedger = !!window.ff_clue_ledger;
    const ffDed    = !!window.ff_clue_dedication;
    let ffBody;
    if (!ffSkiff) {
      ffBody = "The drought has laid a foundered patrol skiff bare out in the Thornmere Shallows. Go and look it over — start there.";
    } else if (ffLedger && ffDed) {
      ffBody = "The skiff reopened an old “presumed lost” case, and you have the rest of it now — the drainage-fund ledger and Warden Callis's dedication plaque. Take it all back to the Supervisor and decide what to put on the record.";
    } else {
      const ffRemaining = [];
      if (!ffLedger) ffRemaining.push('the district drainage-fund ledger');
      if (!ffDed)    ffRemaining.push("Warden Callis's dedication plaque");
      ffBody = "The foundered skiff reopened an old “presumed lost” case. Chase down what's left: " + ffRemaining.join(' and ') + ".";
    }
    notes.push({ title: 'The Fourteenth File', body: ffBody });
  }

  // Special Items — quest-flagged items (stats.items with questItem: true)
  // get their own section here so they don't just blend into the regular
  // ITEMS list above with everything else being carried. Descriptions live in
  // the module-scope SPECIAL_ITEM_NOTES table (shared with the inspect reader).
  const seenSpecial = new Set();
  const lighthouseItemNames = new Set(Object.values(LIGHTHOUSE_OBJECTIVE_BY_ROUTE));
  const specialItems = stats.items.filter(function (it) {
    if (!it.questItem || seenSpecial.has(it.name)) return false;
    // Synthetic/wrong-route lighthouse items must not leak the excluded route
    // into the journal. Only the currently active objective may be listed.
    if (lighthouseItemNames.has(it.name) && it.name !== lighthouseObjective) return false;
    seenSpecial.add(it.name);
    return true;
  });
  // Cat keepsakes already persist through the existing quest stage. Derive
  // their notebook rows so old saves gain the keepsakes without new inventory
  // records or a second saved authority.
  if (cat_quest_stage >= 2 && !seenSpecial.has('Tarnished Coin')) {
    specialItems.push({ name: 'Tarnished Coin' });
  }
  if (cat_quest_stage >= 3 && !seenSpecial.has('Bent Iron Key')) {
    specialItems.push({ name: 'Bent Iron Key' });
  }
  if (specialItems.length > 0) {
    notes.push({ header: 'SPECIAL ITEMS' });
    specialItems.forEach(it => {
      notes.push({ title: it.name, body: SPECIAL_ITEM_NOTES[it.name] || 'A quest item.' });
    });
  }

  return notes;
}
window.getActiveQuestNotes = getActiveQuestNotes;
window.getSpecialItemInspectPages = getSpecialItemInspectPages;
window.getSpecialItemInspectAction = getSpecialItemInspectAction;
window.LIGHTHOUSE_QUEST_STAGE = LIGHTHOUSE_QUEST_STAGE;
window.LIGHTHOUSE_OBJECTIVE_BY_ROUTE = LIGHTHOUSE_OBJECTIVE_BY_ROUTE;
window.polwickLighthouseOutcome = polwickLighthouseOutcome;
window.lighthouseQuestInvariantErrors = lighthouseQuestInvariantErrors;
window.travellersRiseAmbushInvariantErrors = travellersRiseAmbushInvariantErrors;
window.travellersRiseSequenceComplete = travellersRiseSequenceComplete;
window.lighthouseQuestRoute = lighthouseQuestRoute;
window.getLighthouseQuestOfferRoute = getLighthouseQuestOfferRoute;
window.acceptLighthouseQuest = acceptLighthouseQuest;
window.getActiveLighthouseObjective = getActiveLighthouseObjective;
window.canTurnInLighthouseQuest = canTurnInLighthouseQuest;
window.completeLighthouseQuest = completeLighthouseQuest;

syncQuestFlagsToWindow();
