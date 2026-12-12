'use strict';

// Drenwick's three office staff track the same missing-observer case in their
// own voices. Their concern follows the existing saved calendar and reacts to
// the completed basin report, never private discovery, without adding state.

const assert = require('assert/strict');
const { createContext } = require('../harness');

function context() {
  const g = createContext();
  g.press('Enter');
  g.press('Enter');
  return g;
}

function dialogue(g, id, day, bodyFound = false, reportFiled = false) {
  g.run(`day=${day};reservoir_quest_started=true;window.gallery_body_found=${bodyFound};reservoir_report_filed=${reportFiled};`);
  return g.run(`SIMPLE_NPCS.find(function(n){return n.id===${JSON.stringify(id)};}).dialogue.flat().join(' ')`);
}

module.exports = {
  name: 'Drenwick office: Veth, Holt, and Sable grow worried about Garrick and Dreyfuss through day twenty',
  run() {
    const g = context();
    const ids = ['district_officer', 'drenwick_clerk', 'thread_officer'];

    g.run('day=9;reservoir_quest_started=false;window.gallery_body_found=false;');
    for (const id of ids) {
      const ordinary = g.run(`SIMPLE_NPCS.find(function(n){return n.id===${JSON.stringify(id)};}).dialogue.flat().join(' ')`);
      assert.match(ordinary, /Garrick/);
      assert.match(ordinary, /Dreyfuss/);
      assert.match(ordinary, /six/i, id + ' acknowledges two absent colleagues out of six before MQ4');
      assert.doesNotMatch(ordinary, /Dreyfuss.*(?:dead|death|deceased)/i);
    }

    for (const id of ids) {
      const early = dialogue(g, id, 9);
      const worried = dialogue(g, id, 11);
      const grim = dialogue(g, id, 16);
      const fatalistic = dialogue(g, id, 21);
      for (const text of [early, worried, grim, fatalistic]) {
        assert.match(text, /Garrick/);
        assert.match(text, /Dreyfuss/);
      }
      assert.notEqual(early, worried, id + ' changes after day 10');
      assert.notEqual(worried, grim, id + ' changes after day 15');
      assert.notEqual(grim, fatalistic, id + ' changes after day 20');
      assert.match(fatalistic, /day twenty|After day twenty/i, id + ' becomes explicitly fatalistic after day 20');

      for (const date of [9, 11, 16, 21, 45]) {
        const missing = dialogue(g, id, date);
        assert.equal(dialogue(g, id, date, true), missing,
          id + ' cannot learn a private discovery on day ' + date);
      }
      const afterBody = dialogue(g, id, 21, true, true);
      assert.match(afterBody, /Dreyfuss/);
      assert.match(afterBody, /Garrick/);
      assert.match(afterBody, /dead|body|ending/i);
      assert.doesNotMatch(afterBody, /Garrick and Dreyfuss.*still coming back/i);
    }

    assert.equal(g.run('reservoir_quest_started'), true);
    assert.equal(g.run('window.gallery_body_found'), true);
    assert.equal(g.run('day'), 21);

    // Discovery and a report still being read do not disclose the death.
    const h = context();
    h.run('day=21;MainQuest=3;reservoir_quest_started=true;window.gallery_body_found=true;gallery_receiver_defeated=true;');
    const before = h.run('JSON.stringify([drenwickObserverConcernPages("veth"),drenwickObserverConcernPages("holt"),drenwickObserverConcernPages("sable")])');
    h.run('saveGame();reservoir_report_filed=true;');
    assert.equal(h.run('loadGame()'), true);
    assert.equal(h.run('reservoir_report_filed'), false);
    assert.equal(h.run('JSON.stringify([drenwickObserverConcernPages("veth"),drenwickObserverConcernPages("holt"),drenwickObserverConcernPages("sable")])'), before);
    h.run('reportBasinFindings();');
    assert.equal(h.run('reservoir_report_filed'), false);
    assert.equal(h.run('JSON.stringify([drenwickObserverConcernPages("veth"),drenwickObserverConcernPages("holt"),drenwickObserverConcernPages("sable")])'), before);
    for (let i=0; h.run('dialogue.open'); i++) { assert.ok(i<60); h.press('Enter'); }
    assert.equal(h.run('reservoir_report_filed'), true);
    const after = h.run('JSON.stringify([drenwickObserverConcernPages("veth"),drenwickObserverConcernPages("holt"),drenwickObserverConcernPages("sable")])');
    assert.notEqual(after, before);
    assert.match(after, /Dreyfuss is dead/);
    const gold = h.run('stats.gold');
    h.run('reportBasinFindings();');
    assert.equal(h.run('stats.gold'), gold, 'revisiting does not pay twice');
    h.run('saveGame();reservoir_report_filed=false;');
    assert.equal(h.run('loadGame()'), true);
    assert.equal(h.run('reservoir_report_filed'), true);
    assert.equal(h.run('JSON.stringify([drenwickObserverConcernPages("veth"),drenwickObserverConcernPages("holt"),drenwickObserverConcernPages("sable")])'), after);

  },
};
