'use strict';
const assert = require('node:assert/strict');
const { fresh, place, dismiss, J } = require('./301-mornay-manifest.test');
const { walk } = require('./311-mornay-furnished-door-walks.test');

const fort = 'MORNAY_OLD_FORT_MAP';
const snapshot = g => g.run('JSON.stringify([stats,persistentParty.serialize(),day,QUEST_FLAG_BINDINGS.map(b=>b.get()),snapshotLocationState(),player])');

module.exports = {
  name: 'Old Fort Mornay: two readable commonborn memorials, courtyard access and separate lockup',
  run() {
    for (const legacy of [false, true]) {
      const g = fresh(legacy);
      if (legacy) g.run('persistentParty.joinEsla()');
      place(g, fort);
      const stones = J(g, 'currentMapFeatures().filter(f=>f.memorial)');
      assert.equal(stones.length, 2);
      for (const [id, x, event] of [
        ['mornay_century_war_memorial', 256, /Century War/i],
        ['mornay_net_stakes_memorial', 160, /86 AC.*sea monsters/i],
      ]) {
        const stone = stones.find(f => f.id === id);
        assert.ok(stone);
        assert.equal(g.run('tileAt(' + x + ',92) === TOWN_BUILDING'), true);
        walk(g, x, 112, id);
        const before = snapshot(g);
        for (const key of [' ', 'Enter']) {
          g.press(key);
          assert.ok(g.run('dialogue.open'));
          assert.deepEqual(J(g, 'dialogue.pages'), stone.pages);
          const text = stone.pages.flat().join(' ');
          assert.match(text, /commonborn/i);
          assert.match(text, event);
          if (stone.memorial === 'boat') {
            assert.doesNotMatch(text, /Century War/i);
            assert.match(text, /later hand.*rareborn/i);
          }
          g.run('ctx.measureText=s=>({width:s.length*8.4});drawDialogue()');
          assert.equal(g.run('dialogue.pages.length'), 3);
          dismiss(g);
          assert.equal(snapshot(g), before);
        }
      }
      walk(g, 336, 112, 'lockup notice');
      g.press(' ');
      assert.match(g.run('dialogue.pages[0][0]'), /FORMER LOCKUP/);
      dismiss(g);
      // The north side of the wall has a walkable strip along the water.
      for (const stone of stones) {
        place(g, fort, stone.x * 32, 54);
        assert.ok(g.run('canWalk(player.x,player.y)'));
        g.press(' ');
        assert.equal(g.run('dialogue.open'), false, 'no reading through the wall');
      }
    }
  },
};
