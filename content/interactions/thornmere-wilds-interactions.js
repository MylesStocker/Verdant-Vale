'use strict';

// Thornmere Wilds interactions: smuggler fort, Thornmere stone, East Sluice, Mire Vault, Takomo, Falls hamlet, Fen Brewery.
// Interaction functions moved verbatim from interactions.js by the regional-content-split.
// Loaded BEFORE interactions.js, which keeps the generic engine, MAP_FEATURES merge,
// and the INTERACT_HANDLERS / OVERWORLD_INTERACT_HANDLERS tables that reference these.

// Contemporary Unshackled Flame propaganda concealed in his back-room cargo.
// Its claims are faction rhetoric, not an objective statement of canon.
const POLWICK_FLAME_TRACT_PAGES = [
  [
    'They teach the Century War as a warning.',
    'They show ruined walls, fields of graves, cities emptied by hunger. They speak solemnly of reconciliation, as if the war were a sickness that passed and the Empire the physician that cured it.',
    'They never ask what made people willing to burn a century for freedom.',
    'The official history begins with violence because that is where the Empire requires your attention to begin. Start earlier.',
  ],
  [
    'Begin with rareborn strength commanded by ordinary rulers. Begin with gifts catalogued, feared, purchased, married, and deployed. Begin with generations told that nature had placed extraordinary power in their bodies but ordinary authority above their heads.',
    'The war was terrible. All births are terrible from inside the womb.',
    'It was not meaningless.',
    'Our forebears understood something their descendants have been trained to forget: coexistence under commonborn terms is submission. A people cannot be free while its children are registered by another people, its gifts interpreted by another people, and its acceptable ambitions bounded by another people\u2019s fear.',
    'The Century War did not fail because its cause was unjust. It failed because exhaustion was renamed wisdom.',
  ],
  [
    'Those who accepted peace were promised integration. What followed? Lanterns, ceremonies, Academy honours, carefully allotted offices\u2014and the register. The old chains were not destroyed. They were melted down and worked into delicate links.',
    'Now we are encouraged to marry into forgetfulness, to treat our Threads as charming variations, to become citizens first and rareborn only in private. Dilution is praised as harmony. Surrender is praised as maturity. Every generation remembers less, until power that once understood itself becomes an ornament at an Imperial festival.',
  ],
  [
    'This was not peace.',
    'It was the slow victory of the other side.',
    'Do not be distracted by the rareborn who prosper within the arrangement. Every conquered people produces interpreters, overseers, and decorated exceptions. Their success proves only that the Empire rewards those who make rareborn power safe for commonborn rule.',
    'We say what they dare not:',
    'The Eight Threads were not born to bow before dull hands. Nor were those rarest souls who shine across the Threads born to become Imperial curiosities. Power carries its own claim. A world shaped by those who can barely touch its deeper forces is a world governed by fear, waste, and mediocrity.',
  ],
  [
    'We do not mourn the Century War because our ancestors resisted.',
    'We mourn because they stopped.',
    'The next struggle need not resemble the last. An empire has a thousand seams. Its registers depend upon compliance. Its institutions depend upon rareborn who continue serving them. Its peace depends upon our belief that we are isolated.',
    'We are not isolated.',
  ],
  [
    'Remember what integration asks you to forget. Refuse the register. Refuse the whistle. Carry knowledge outside approved halls. Recognize the obedient cage even when its door stands open.',
    'They say the Flame threatens peace.',
    'Yes.',
    'Peace is the name they gave our defeat.',
    'Let it end.',
  ],
];

// Reclaimer literature hidden beneath a Wend brewery vat. Like the Flame tract
// above, this is faction rhetoric rather than objective narration.
const BREWERY_RECLAIMER_TRACT_PAGES = [
  [
    'The miller owns the wheel, but did he divert the river?',
    'The merchant owns the grain, but did she plough the field?',
    'The lord owns the forest, though his family did not plant it. He owns the mine, though he has never descended into it. He owns the village road because an ancestor drew a line across a map. Along the aetherrail, men who have never swung a hammer own the stations while those who laid the track returned home with bent backs and empty purses.',
    'This theft is so old that they have taught us to call it order.',
  ],
  [
    'A hungry labourer who takes one loaf is dragged before a magistrate. A wealthy house that takes one coin from ten thousand labourers calls the result prosperity. The first theft is punished because it is small. The second is honoured because it is vast.',
    'They tell you wealth is the reward for cleverness. Certainly the rich are clever. They have devised rents upon homes they did not build, tolls upon roads they do not repair, and debts that continue earning while the debtor sleeps. Their greatest cleverness was persuading working people that poverty is a personal failure rather than a public arrangement.',
  ],
  [
    'Look around you. There is enough.',
    'There is enough grain, but some grain must remain locked away until its price rises. There are enough rooms, but families sleep crowded beneath leaking roofs while upper floors stand empty. There are enough hands to mend every road in the Arc, but those hands cannot work unless someone with a seal expects a profit.',
    'We do not suffer from scarcity alone. We suffer from permission.',
  ],
  [
    'The moderate will ask for a kinder lord, an honest merchant, another elected chair in a distant chamber. These things may ease a season. They do not answer the question.',
    'Why should anyone own what an entire community requires to live?',
    'The Reclaimer answer is simple: they should not.',
    'Let the mill belong to those who work it and those whom it feeds. Let the mine belong to those who descend. Let villages hold their fields, forests, and waters in common. Let workshops choose their own stewards. Let no person grow rich merely by possessing what another must use.',
  ],
  [
    'They will say common ownership rewards idleness. Yet who is idle now? The washerwoman standing before dawn, or the heir collecting rents at noon? Who understands the worth of labour better: those who perform it, or those who purchase it as cheaply as fear allows?',
    'No solitary worker can break this arrangement. That is why they teach us to face hardship alone and blame the neighbour who has one crust more.',
    'Stand together instead.',
  ],
  [
    'Share accounts. Refuse secret terms. Feed families whose wages are withheld. Let no village bargain alone and no worker be punished alone. Every act of solidarity teaches the powerful the truth they have spent centuries concealing:',
    'They possess the titles.',
    'We possess everything that makes those titles valuable.',
  ],
];

// Polwick's lighthouse side quest reuses his established spared-state fort NPC
// and action path. The shared quest authority owns MQ4/outcome/exclusion logic;
// this function owns only Polwick's dialogue and physical-availability fact.
function polwickLighthouseDialogue(npc) {
  if (lighthouseQuestInvariantErrors().length) return false;

  // 1. Valid objective turn-in.
  if (canTurnInLighthouseQuest('polwick')) {
    dialogue.name = 'Polwick';
    dialogue.pages = [
      ['Polwick takes the gem and holds it toward the nearest slit of daylight.',
       '“Still clean. Better than I expected from that place.”'],
      ['“I know who’ll move it.” He pockets the stone.',
       '“Eight hundred. Your share of the proceeds, paid early because you took the risk.”'],
      ['He counts the coin into your hand.',
       '“Pleasure doing business with someone who understands quiet work.”'],
    ];
    dialogue.callbacks = [function () { completeLighthouseQuest('polwick'); }];
    dialogue.open = true;
    dialogue.page = 0;
    return true;
  }

  // 2. Accepted quest reminder.
  if (lighthouseQuestRoute() === 'polwick' &&
      lighthouse_quest_stage === LIGHTHOUSE_QUEST_STAGE.POLWICK_ACCEPTED) {
    dialogue.name = 'Polwick';
    dialogue.pages = [
      ['“The gem’s in the abandoned lighthouse in Thornmere Shallows.”',
       '“Find the loose stone behind the old lens frame. The recess should still be sound, assuming the things from the shallows haven’t torn the inside apart.”'],
      ['“Bring it here. I sell it, you get eight hundred as your share. Simple arrangement.”'],
    ];
    dialogue.callbacks = null;
    dialogue.open = true;
    dialogue.page = 0;
    return true;
  }

  // 3. Eligible offer. No day/time condition: availability is exactly the
  // existing allied NPC path at the old fort.
  const offerContext = {
    giver: 'polwick',
    polwickAlliedAvailable: !!npc && inSmugglerFort && activeMap === SMUGGLER_FORT_MAP &&
      npc.map === 'smuggler_fort',
  };
  if (getLighthouseQuestOfferRoute(offerContext) === 'polwick') {
    dialogue.name = 'Polwick';
    dialogue.pages = [
      ['Polwick glances past you toward the door before lowering his voice.',
       '“There’s an old account we could still close profitably.”'],
      ['“A gem from a smuggling run. We stashed it in the lighthouse out in Thornmere Shallows when the road got watched too closely.”',
       '“The lighthouse is abandoned now. There’s a loose stone behind the old lens frame; the recess behind it should still hold the gem.”'],
      ['“Problem is, unpleasant creatures have come out of the shallows and made the place theirs.”',
       '“You recover the gem. I find the buyer.”'],
      ['“Eight hundred gold to you — your share of the profits.”',
       '“Enough for the risk, and enough that neither of us needs to discuss who owned it first.”'],
    ];
    dialogue.callbacks = [function () {
      choice.title = "The Smuggler's Share";
      choice.options = ['Recover the gem', 'Leave it buried'];
      choice.cursor = 0;
      choice.callbacks = [
        function acceptGemQuest() {
          if (!acceptLighthouseQuest('polwick', offerContext)) return;
          dialogue.name = 'Polwick';
          dialogue.pages = [
            ['“Good. Abandoned lighthouse, Thornmere Shallows. Loose stone behind the old lens frame. Find the stashed gem and bring it back here.”'],
            ['“I handle the sale. Eight hundred is your share. Whatever is living inside the lighthouse is your part of the arrangement.”'],
          ];
          dialogue.callbacks = null;
          dialogue.open = true;
          dialogue.page = 0;
        },
        function declineGemQuest() {},
      ];
      choice.open = true;
    }];
    dialogue.open = true;
    dialogue.page = 0;
    return true;
  }

  return false;
}

// The ordinary party can revisit after the fort report. Unresolved stage 5
// retains the arrest/leave choice. This counter affects only ambient dialogue;
// it never selects an outcome or alters the existing lighthouse quest.
function polwickEslaDialogue(npc, repeat = false) {
  if (!inSmugglerFort || activeMap !== SMUGGLER_FORT_MAP || !npc ||
      npc.id !== 'polwick' || npc.map !== 'smuggler_fort' || fort_quest_stage !== 6 ||
      !persistentParty.getActiveMember('esla')) return false;
  const stage = Math.min(polwick_esla_visit_stage, 3);
  if (stage >= 3 && !repeat) return false;
  const exchanges = [
    [
      {speakerId:'polwick', lines:['“Esla. Registry business again? Your friend and I have already sorted things out.”']},
      {speakerId:'esla', lines:['“Scraped freight marks. Broken excise seals. A second ledger behind the wall. You haven’t sorted anything out. You’ve found someone willing to look away.”']},
      {speakerId:'polwick', lines:['“Goods still have to move. Especially now.”']},
      {speakerId:'esla', lines:['“Lély made a choice, and I’m not dragging him back through it. For his sake, I’ll leave this alone. Don’t mistake that for approval.”']},
      {speakerId:'polwick', lines:['“Wouldn’t dream of it.”']},
    ],
    [
      {speakerId:'polwick', lines:['“Between ourselves, some of us still follow the Flame. A gift like yours shouldn’t have to answer to dull hands. The last war didn’t prove they were right.”']},
      {speakerId:'esla', lines:['“My Thread doesn’t make me better than Lély. Or anyone carrying your crates. Find someone else for that speech.”']},
      {speakerId:'polwick', lines:['“Only saying there are people who understand.”']},
      {speakerId:'esla', lines:['“I understand perfectly. Drop it.”']},
    ],
    [
      {speakerId:'polwick', lines:['“Still no rain. The shallow runs are mud, and the boatmen want paying twice to drag their loads through it.”']},
      {speakerId:'esla', lines:['“The farms could use the water too.”']},
      {speakerId:'polwick', lines:['“Aye. Bad year all round.”']},
    ],
  ];
  dialogue.name = '';
  setSpeakerDialoguePages(exchanges[Math.min(stage, 2)]);
  dialogue.page = 0;
  dialogue.open = true;
  dialogue.callbacks = stage < 3 ? [function () {
    // Commit only a fully read exchange, once, while its speaker is available.
    if (polwick_esla_visit_stage === stage && npc.map === 'smuggler_fort' &&
        inSmugglerFort && activeMap === SMUGGLER_FORT_MAP &&
        persistentParty.getActiveMember('esla')) {
      polwick_esla_visit_stage = stage + 1;
      syncQuestFlagsToWindow();
    }
  }] : null;
  return true;
}

// ─── Smuggler fort interaction ────────────────────────────────────────────────
function interactSmugglerFort() {
  if (fort_quest_stage === 0 || fort_quest_stage === 5) {
    // Polwick confrontation — triggers when near his position (col 7 row 4)
    const px = player.x - 7.5 * TILE;
    const py = player.y - 4.5 * TILE;
    if (Math.sqrt(px * px + py * py) < TALK_RADIUS) {
      dialogue.name = 'Polwick';
      dialogue.pages = [
        ['A broad man in a grey coat looks up from a table spread with ledgers.'],
        ['\u201cYou\u2019re not one of mine.\u201d',
         'He doesn\u2019t move. His voice is flat and careful.'],
        ['\u201cSo either you\u2019re lost,\u201d he says,',
         '\u201cor you came looking for something.',
         'Which is it?\u201d'],
      ];
      dialogue.callbacks = [function() {
        choice.title   = 'Polwick';
        choice.options = ['Make an arrest', 'Leave them be'];
        choice.cursor  = 0;
        choice.callbacks = [
          scriptedCombatEntry.callback('startFortGuardCombat', function arrest() {
            dialogue.name  = 'Polwick';
            dialogue.pages = [
              ['\u201cAn investigator.\u201d',
               'He sets down the ledger slowly.',
               '\u201cI thought you might be.\u201d'],
              ['\u201cGuard.\u201d'],
            ];
            queueDialogueEncounter('fort_guard');
            dialogue.open = true;
            dialogue.page = 0;
          }),
          function leave() {
            fort_quest_stage = 5;
            syncQuestFlagsToWindow();
            dialogue.name  = 'Polwick';
            dialogue.pages = [
              ['\u201cSmart.\u201d',
               'He goes back to his ledger.',
               '\u201cWe were never here.\u201d'],
            ];
            dialogue.open = true;
            dialogue.page = 0;
          },
        ];
        choice.open = true;
      }];
      dialogue.open = true;
      dialogue.page = 0;
      return;
    }
  }
  // Retry — fleeing or losing a fight leaves fort_quest_stage stuck mid-
  // sequence (1: guard, 2: Polwick, 3: Essa). The relevant opponent stays
  // put and re-engages on approach, same proximity-retrigger pattern as the
  // Briar Warden / Den Wraith fights.
  if (fort_quest_stage === 1) {
    const gx = player.x - 6.5 * TILE;
    const gy = player.y - 9.5 * TILE;
    if (Math.sqrt(gx * gx + gy * gy) < TALK_RADIUS) {
      if (!scriptedCombatEntry.dialogue('fort_guard')) return;
      dialogue.name  = '';
      dialogue.pages = [['The guard hasn\u2019t moved from the door.', 'He doesn\u2019t look inclined to let this go.']];
      queueDialogueEncounter('fort_guard');
      dialogue.open  = true;
      dialogue.page  = 0;
      return;
    }
  } else if (fort_quest_stage === 2) {
    const px = player.x - 7.5 * TILE;
    const py = player.y - 4.5 * TILE;
    if (Math.sqrt(px * px + py * py) < TALK_RADIUS) {
      if (!scriptedCombatEntry.dialogue('fort_polwick')) return;
      dialogue.name  = '';
      dialogue.pages = [['Polwick is still on his feet.', 'He doesn\u2019t look like a man who considers this settled.']];
      queueDialogueEncounter('fort_polwick');
      dialogue.open  = true;
      dialogue.page  = 0;
      return;
    }
  } else if (fort_quest_stage === 3) {
    const ex = player.x - 9.5 * TILE;
    const ey = player.y - 6.5 * TILE;
    if (Math.sqrt(ex * ex + ey * ey) < TALK_RADIUS) {
      if (!scriptedCombatEntry.dialogue('fort_essa')) return;
      dialogue.name  = '';
      dialogue.pages = [['Essa is still between you and the door.', 'She\u2019s not going to ask twice.']];
      queueDialogueEncounter('fort_essa');
      dialogue.open  = true;
      dialogue.page  = 0;
      return;
    }
  }

  // A nearby character takes priority over the concealed crate clue. This
  // keeps Polwick interactable from the tile beside his crate.
  if (interactSimpleNPCs()) return;

  // Folded pamphlet hidden among the cargo in the back room. It is
  // repeatable, available on every fort route, and adds no persistent state.
  const tractDx = player.x - POLWICK_FLAME_TRACT.x;
  const tractDy = player.y - POLWICK_FLAME_TRACT.y;
  if (Math.sqrt(tractDx * tractDx + tractDy * tractDy) < TALK_RADIUS * 1.5) {
    choice.title     = 'Something in the crate';
    choice.options   = ['Read it', 'Leave it'];
    choice.cursor    = 0;
    choice.callbacks = [
      function readFlameTract() {
        accordPanel.title = 'THE WRONG SIDE WON';
        accordPanel.pages = POLWICK_FLAME_TRACT_PAGES;
        accordPanel.page  = 0;
        accordPanel.theme = 'flame';
        accordPanel.open  = true;
      },
      function leaveFlameTract() {},
    ];
    choice.open = true;
    return;
  }
  if (Math.hypot(player.x - FORT_SMUGGLING_LEDGER.x, player.y - FORT_SMUGGLING_LEDGER.y) < TALK_RADIUS * 1.5) {
    dialogue.name = 'Altered freight records';
    dialogue.pages = [
      ['One ledger lists lamp oil and dried fish. Beneath it, the same numbered loads are entered as untaxed spirits and wrapped blades.'],
      ['Excise seals have been cut from the crates. Fresh labels cover scraped shipping marks; spare seals and a knife lie beside the ink.'],
      ['A note in the margin: No lantern at the landing. Use the reed channel after the patrol passes.'],
    ];
    dialogue.callbacks = null; dialogue.page = 0; dialogue.open = true;
  }
}

// ── MAP4 — Thornmere standing stone (prefix check, may not consume) ──────────
function interactThornmereStone() {
  // ── Thornmere Standing Stone (MAP4 — Thornmere) ─────────────────────────
  if (activeMap === MAP4) {
    const sdx = player.x - THORNMERE_STONE.x;
    const sdy = player.y - THORNMERE_STONE.y;
    if (Math.sqrt(sdx * sdx + sdy * sdy) < TALK_RADIUS) {
      choice.title   = 'Standing Stone';
      choice.options = ['Read the inscription', 'Leave it'];
      choice.cursor  = 0;
      choice.callbacks = [
        function readStone() {
          dialogue.name  = '';
          dialogue.pages = [
            [
              'Upon the final shore, where the black sea gnawed at the bones of the world,',
              'the last champions of mankind gathered beneath a sky that no longer belonged',
              'to them — for the Sky Dynasties had come, and they did not come in peace.'
            ],
            [
              'For long years humanity had raised armies and sent them screaming into the',
              'dark. For long years the Sky Dynasties had laughed. The earth itself grew',
              'tired of burying the dead.'
            ],
            [
              'There was a warrior among men called DeRozan who had carried the burden',
              'longer than most could bear. He had bled for his people, and they had loved',
              'him, and still the darkness had not retreated. It was time for another way.'
            ],
            [
              'The elders of the great city of Toronto — golden city on the inland sea,',
              'whose towers caught the light of a sun they feared they might lose — convened',
              'in the high chamber and spoke of desperate measures.'
            ],
            [
              '"We cannot win this war with those who love us,"',
              'said the eldest, her voice worn smooth as river stone.',
              '"We must find one who does not need to."'
            ],
            [
              'And so they sent out the call across every road and sea-lane, into the',
              'wilderness beyond maps, and in time there came to them a figure who walked',
              'out of the western mist as though he had always been there.'
            ],
            [
              'He was called Leonard of the Mercenary Path. He did not smile. His eyes were',
              'deep-space mirrors — they reflected everything and revealed nothing. His hands',
              'were forged in dead stellar furnaces.'
            ],
            [
              'He was the largest thing in any room that had ever contained him,',
              'and yet he moved without sound, without ceremony, without the slightest',
              'acknowledgment that the world found him remarkable.'
            ],
            [
              'The covenant: One year. One campaign. One chance for mankind.',
              'Leonard would lead the Last Company into battle against the Sky Dynasties.',
              'He asked for nothing. He promised nothing. He simply nodded, and it was done.'
            ],
            [
              'The Last Company assembled around him — Lowry the Indomitable, who had',
              'fought in every hall; Siakam the Risen, who had come from nothing and become',
              'terrible; Gasol the Anchor, whose wisdom held the line when all else failed.'
            ],
            [
              'And with them: Ibaka the Immovable, who had turned back armies at the gate;',
              'VanVleet who had never been chosen and had chosen himself instead;',
              'and Green, who was chaos made purposeful and fury made precise.'
            ],
            [
              'Their first great trial came in Philadelphia, city of brotherly pride,',
              'where the Embiid-clan and their kin believed themselves the destined inheritors',
              'of the age. They were large and righteous and very sure of themselves.'
            ],
            [
              'There came a moment — the moment the songs remember most — when the battle',
              'hung suspended between one world and the next. The Holy Sphere, launched by',
              'Leonard himself from the furthest reach of his mortal arm, struck the iron',
              'rim of fate once.'
            ],
            [
              'Then again. Then again. Then a fourth time.',
              'And on the fourth strike it fell through, and Philadelphia fell with it,',
              'and the crowd stood in silence for the first time in their lives.',
              'Even time itself seemed to pause to consider what had just occurred.'
            ],
            [
              'Then came Milwaukee, where the Antlered Titan stood — Giannis, monster of',
              'the northern marches, who had never known defeat and could not conceive of it.',
              'He was singular and enormous and the world bent slightly in his direction.'
            ],
            [
              'But Leonard had not come to be impressed. He had come to win.',
              'And behind him, the Wall formed — Lowry and Ibaka and Gasol standing',
              'shoulder to shoulder, refusing every inch, grinding the Titan\'s advances',
              'to powder until at last Milwaukee fell silent.'
            ],
            [
              'The final trial: the Alien Hordes from the western coast — the Golden State',
              'Warriors, who had unmade three generations of challengers. They arrived',
              'trailing glory and assumption, certain that history belonged to them.',
              'They were not entirely wrong. They had Durant, who was a force of nature.',
            ],
            [
              'They had Curry, whose gifts were inexplicable and possibly divine.',
              'They had Thompson, who could vanish for an hour and then destroy everything',
              'in thirty seconds. They had Green, whose mouth was a weapon they had perhaps',
              'never learned to fully control.'
            ],
            [
              'The series was long and it was brutal and there were moments when humanity\'s',
              'candle guttered. Durant fell in battle. Thompson fell. And still the Hordes',
              'pushed forward, because they had not lost in so long they had forgotten how.'
            ],
            [
              'But Toronto did not break. VanVleet, who had never been chosen, chose himself',
              'so loudly the rafters shook. Siakam was relentless. Lowry bled for every inch.',
              'And Leonard — Leonard simply continued to do what Leonard did,',
              'which was everything, and all of it with that same terrible calm.'
            ],
            [
              'On the final night, in the house of their enemies, with the whole of mankind',
              'watching from a thousand years of exhaustion, the Last Company prevailed.',
              'The Sky Dynasties did not kneel — they did not know how — but they retreated.',
              'And that was enough.'
            ],
            [
              'Humanity survived. The stars themselves seemed to exhale.',
              'The golden city on the inland sea erupted into a joy so vast it became',
              'indistinguishable from disbelief. People wept in the streets, not because',
              'they were sad, but because they had forgotten what it felt like to win.'
            ],
            [
              'They offered Leonard everything: feasts, titles, lands, a seat among the',
              'council of elders, a statue in the grand plaza, whatever form of permanence',
              'he desired. He declined it all. No feast could bind him.',
              'No city could hold him. The covenant had been fulfilled.'
            ],
            [
              'He walked back into the western mist from which he had come,',
              'and was not seen again in Toronto.',
              '',
              '"Ha. Ha. Ha. Ha."',
              '',
              'Thus mankind was granted another million years.'
            ],
          ];
          dialogue.open  = true;
          dialogue.page  = 0;
        },
        function leave() {},
      ];
      choice.open = true;
      return true;
    }
  }
  return interactionUiOpened();
}

function interactSluiceInterior() {
  const sluiceChests = sluiceFloor === 1 ? [SLUICE_CHEST]
                     : sluiceFloor === 2 ? [SLUICE_LEVEL2_CHEST, SLUICE_SECRET_CHEST]
                     : sluiceFloor === 3 ? [SLUICE_LEVEL3_CHEST, SLUICE_DEEP_CHEST]
                     :                     []; // sluiceFloor 4 (Sealed Room) has no chests
  for (const chest of sluiceChests) {
    if (!chest.opened) {
      const cx = player.x - chest.x;
      const cy = player.y - chest.y;
      if (Math.sqrt(cx * cx + cy * cy) < TALK_RADIUS) {
        chest.opened = true;
        const it = chest.item;
        if (chest.gold !== undefined) {
          dialogue.name = '';
          if (hasStatusEffect('cursed')) {
            dialogue.pages = [['Cursed! You trip on the latch mechanism.',
              'The coins scatter into the channel water below.', 'A soft glug. Gone.']];
          } else {
            stats.gold += chest.gold;
            dialogue.pages = [['Chest opened.', `${chest.gold} gold — added to your purse.`]];
          }
        } else if (hasStatusEffect('cursed')) {
          dialogue.name  = '';
          dialogue.pages = [['Cursed! You trip on the latch mechanism.', `The ${it.name} tumbles into the channel water below.`, 'A soft glug. It\u2019s gone.']];
        } else {
          grantItem(it.name);
          dialogue.name  = '';
          dialogue.pages = [['Chest opened.', `${it.name}  ${itemStatParen(it)}  \u2014 added to items.`]];
        }
        dialogue.open  = true;
        dialogue.page  = 0;
        return true;
      }
    }
  }
  if (sluice_job_started && !sluice_fixed) {
    const gx = player.x - SLUICE_GATE.x;
    const gy = player.y - SLUICE_GATE.y;
    if (Math.sqrt(gx * gx + gy * gy) < TALK_RADIUS) {
      dialogue.name  = 'West Gate';
      dialogue.pages = [
        ['The sluice gate is partially blocked.', 'Compacted reed debris, wedged in the frame.'],
        ['You clear it out.', 'Flow should normalise.'],
      ];
      dialogue.callbacks = [function() { sluice_fixed = true; }];
      dialogue.open  = true;
      dialogue.page  = 0;
      return true;
    }
  }
  // ── Environmental notes — floor 2: old work order ──────────────────────
  if (sluiceFloor === 2) {
    if (nearPlayer(7.5 * TILE, 3.5 * TILE)) {
      openDialogue('Work Order', [
        ['A folded paper pinned to a support beam.',
         'Ink run in places. Most of it is still legible.'],
        ['EAST SLUICE \u2014 LOWER WORKS',
         'Task list, inspection cycle [date illegible]:',
         '1. Clear silt from south intake. \u2714',
         '2. Re-seal north gate housing. \u2714',
         '3. Inspect deep-works junction. \u2014 NOT DONE.'],
        ['Below task 3, in different handwriting:',
         'Do not proceed past the lower level.',
         'Chamber pressure unread since fen expansion.',
         'Work suspended pending survey. Survey not yet scheduled.'],
        ['No date on the addendum.',
         'The paper is brittle.'],
      ]);
      return true;
    }
  }
  // ── Environmental notes — floor 3: carved initials ──────────────────────
  if (sluiceFloor === 3) {
    if (nearPlayer(3.5 * TILE, 5.5 * TILE)) {
      openDialogue('', [
        ['Names carved into the stone at shoulder height.',
         'Not placed with any ceremony.',
         'Just a habit people get into when they spend time somewhere.'],
        ['Three sets of initials, and a date',
         'that could be anywhere in the last forty years.'],
        ['Below them, newer and cut deeper,',
         'as though whoever did it wanted to be certain it would last:',
         'IT HELD.'],
      ]);
      return true;
    }
  }
  interactSimpleNPCs();
  return interactionUiOpened();
}

function interactMireVault() {
  // ── Environmental: inscribed stone wall (row 1, col 4 area) ───────────
  if (nearPlayer(4.5 * TILE, 1.5 * TILE)) {
    openDialogue('', [
      ['A smooth section of wall, different from the surrounding stone.',
       'Deliberately shaped. Older than the rest.'],
      ['Glyphs run in a horizontal band at chest height.',
       'The script is pre-Imperial. Not decorative \u2014 administrative.',
       'A list of names, or decisions.'],
      ['At the end of the band, cut shallower, a later addition:',
       '\u2018We came to this place to be heard equally.\u2019',
       '\u2018We were not.\u2019',
       '\u2018We came anyway.\u2019'],
    ]);
    return true;
  }
  // ── Mirethyst NPC ──────────────────────────────────────────────────────
  interactSimpleNPCs();
  return interactionUiOpened();
}

function interactTakomoChamber() {
  // ── Takomo encounter — check cultists first, then Takomo ─────────────────
  // interactSimpleNPCs handles Preth and Rena; priority goes to whichever is
  // closer. If a cultist dialogue fires, we return so Takomo isn't also triggered.
  if (interactSimpleNPCs()) return true;
  if (!TAKOMO.defeated) {
    const tx = player.x - TAKOMO.x;
    const ty = player.y - TAKOMO.y;
    if (Math.sqrt(tx * tx + ty * ty) < TALK_RADIUS) {
      if (!scriptedCombatEntry.dialogue('takomo')) return false;
      dialogue.name  = '';
      dialogue.pages = [
        ['The figure at the centre of the chamber does not turn around.',
         'You can feel the heat from here.',
         'It\u2019s coming from him.'],
        ['He turns.',
         'Whatever expression he is wearing, it is not surprise.',
         '\u201cI wondered when someone would find this place.\u201d'],
        ['\u201cYou shouldn\u2019t be here.\u201d',
         'He rolls his neck once, slowly.',
         '\u201cBut here we are.\u201d'],
      ];
      dialogue.open  = true;
      dialogue.page  = 0;
      queueDialogueEncounter('takomo');
    }
  } else {
    // Post-defeat: the chamber is quiet except for the two remaining cultists
    const tx = player.x - TAKOMO.x;
    const ty = player.y - TAKOMO.y;
    if (Math.sqrt(tx * tx + ty * ty) < TALK_RADIUS) {
      dialogue.name  = '';
      dialogue.pages = [['The chamber is still.',
                         'The warmth that was here before is gone.']];
      dialogue.open  = true;
      dialogue.page  = 0;
    }
  }
  return interactionUiOpened();
}

function interactHamletInterior() {
  // ── Falls hamlet interior — NPCs in their three rooms ───────────────────
  interactSimpleNPCs();
  return interactionUiOpened();
}

// ── Northern Fen — one-time Mire Toad spawning site ─────────────────────────
// The stable world-item record is the single authority for position, sparkle,
// and persisted completion. Declining consumes nothing; only the third victory
// marks the record picked (combat.js), which removes the sparkle permanently.
function interactMireToadSpawnSite() {
  const mapId = (typeof regionalActiveMapId === 'function')
    ? regionalActiveMapId()
    : mapIdForRef(activeMap);
  if (mapId !== 'MAP3_N1') return false;

  const site = (typeof PICKUP_REGISTRY !== 'undefined')
    ? PICKUP_REGISTRY.pickup_map3n1_mire_toad_spawn
    : null;
  if (!site || site.picked || !nearPlayer(site.x, site.y, TALK_RADIUS)) return false;

  dialogue.name = '';
  dialogue.pages = [
    ['The reeds have been pressed into a damp, circular bed. The mud is stippled with webbed tracks and strings of dark spawn.'],
    ['A Mire Toad spawning site. Something large has been moving beneath the reed mat.'],
  ];
  dialogue.callbacks = [function offerMireToadInvestigation() {
    choice.title = 'Mire Toad spawning site';
    choice.options = ['Investigate', 'Leave it alone'];
    choice.cursor = 0;
    choice.callbacks = [
      scriptedCombatEntry.callback('startMireToadSpawnCombat', function investigateMireToadSpawn() {
        dialogue.name = '';
        dialogue.pages = [
          ['You ease the flattened reeds apart. The black water underneath trembles.'],
          ['A broad, slick shape drives up through the spawning bed. Then another answers from deeper in the marsh.'],
        ];
        dialogue.callbacks = null;
        dialogue.open = true;
        dialogue.page = 0;
        queueDialogueEncounter('mire_toad_spawn');
      }, 2),
      function leaveMireToadSpawn() {},
    ];
    choice.open = true;
  }];
  dialogue.open = true;
  dialogue.page = 0;
  return true;
}

// ── THORNMERE_WILDS_MAP_FEATURES: region-owned MAP_FEATURES entries (merged in interactions.js) ──
const THORNMERE_WILDS_MAP_FEATURES = {
  // ── The Fourteenth File (side quest) clues ─────────────────────────────────
  // Three drought-exposed clues on far-flung but accessible maps, each gated to
  // while the case is being worked (fourteenth_file_stage === 1) and each
  // recording a window-native `flag` the Supervisor reads back at report time
  // (reportFourteenthFile). Coordinates verified walkable / non-transition /
  // clear of NPCs on the live maps. Same clue-report pattern as the Sunken
  // Gallery observer clues above.
  MAP5: [
    {
      id: 'ff_skiff', type: 'inspect', x: 8.5, y: 7.5, label: 'A foundered skiff', flag: 'ff_clue_skiff',
      condition: () => fourteenth_file_stage === 1,
      pages: [
        ['The drought has walked the shallows back and left a boat sitting on cracked mud where open water used to be.',
         'A patrol skiff — flat-bottomed, iron-shod, the kind the district issued its fen constables. It has been under a long time.'],
        ['Silt fills the hull to the thwarts. Wedged beneath the bench, a tin patrol tally-book, swollen shut; you work a few pages open.',
         'A constable’s hand, dutiful and dull: reed counts, toll checks, a name at the head of each page. HALDEN MARSH.'],
        ['The last legible entries stop being about reeds. A works barge logged where no barge was scheduled. A night count that doesn’t match the day’s. A line: “raise it with the Warden direct.”',
         'The final page is torn out at the spine. Whatever Marsh meant to raise, he carried it into the water with him — fourteen years ago, by the dates.'],
      ],
      repeatPages: [
        ['The skiff sits in the dried mud. Marsh’s tally-book is back under the bench where you found it — its last page still gone.'],
      ],
    },
  ],
  MAP3: [
    {
      id: 'ff_dedication', type: 'inspect', x: 8.5, y: 12.5, label: 'A dedication stone', flag: 'ff_clue_dedication',
      condition: () => fourteenth_file_stage === 1,
      pages: [
        ['A dedication stone set into the bank where the fen road meets the old sluice — the works that keep the south marsh from taking the road each wet season.',
         'Someone keeps it clean. Fresh reeds are laid at its foot, the way they’re laid for the respected dead.'],
        ['RAISED FOR THE SAFETY OF THE DISTRICT — BY REEVE CALLIS, WARDEN — AND COMPLETED IN HIS OWN HAND.',
         '“That the fen may hold while the water lets it,” the old town blessing, cut deep. Below it, smaller and newer: “In memory. — his daughter.”'],
        ['A good man’s monument, tended by a daughter with no reason to doubt it: the Warden who saved the fen from the flood.',
         'Only the completion date sits wrong now. It’s the season the drainage fund closed short — and the season a fen constable went into the water with a torn-out page.'],
      ],
      repeatPages: [
        ['Callis’s dedication stone stands clean at the sluice, fresh reeds at its foot. His daughter still tends it.'],
      ],
    },
  ],

  // \u2500\u2500 East Sluice \u2014 Sealed Room (SLUICE_SECRET_MAP, behind the L3 false
  // walls) \u2500\u2500 Four inspectables, all anchored to their own visible tiles
  // (95-98). Floor features use radius 24 (fire only while standing on the
  // tile); wall features use radius 40 (fire from the adjacent floor tile).
  // The geometry was chosen so no two features are in range at once \u2014
  // nothing here relies on array order to disambiguate. Deliberately no
  // feature, no hint, and no changed tile at the L3 false walls or the
  // hidden entrance: the passage is findable only by walking into it.
  SLUICE_SECRET_MAP: [
    {
      id: 'sluice_sealed_bloodstain', type: 'inspect', x: 7.5, y: 9.5, radius: 24, label: 'Old stain',
      pages: [
        ['A stain, soaked deep into the slab and the joints around it.',
         'Old enough to have gone black. Wide enough that you stop trying to think of it as anything but what it is.'],
        ['Someone scrubbed at the edges once. Only the edges.',
         'Either they gave up, or they only ever meant to make room to kneel.'],
      ],
    },
    {
      id: 'sluice_sealed_journal', type: 'inspect', x: 5.5, y: 10.5, radius: 24, label: 'Abandoned journal',
      pages: [
        ['A journal lies against the wall, cover warped with damp, strap still buckled.',
         'The hand inside is neat, provincial \u2014 a works clerk\u2019s hand.'],
        ['\u201cThe survey says this level is thirty-one years old. The survey is correct about the level.',
         'It is not correct about this room. The brick courses do not meet ours. Ours were laid around these.\u201d'],
        ['\u201cNo drain serves it. No conduit passes through it. It holds nothing, feeds nothing, drains nothing.',
         'A room with no purpose, sealed on every side, under twenty feet of working stone.',
         'Except nobody seals a room that has no purpose.\u201d'],
        ['\u201cI have asked the district for the pre-works plans. The district says there are no pre-works plans.',
         'Not lost. Says there never were any. A thing was built here and there was never a plan for it.\u201d'],
        ['\u201cI keep coming back to the marks on the east wall. I have stopped showing them to people.',
         'The foreman looked at them and put me on the north gates for a month.\u201d'],
        ['\u201cEleven cuts in the south wall. Made with a blade, patient, all the same depth.',
         'Eleven of what? I have counted everything I can think to count down here.',
         'Nothing in the Deep Works comes to eleven.\u201d'],
        ['\u201cWhat was any of it for? That is the whole of what I want to know.',
         'What was this for, and why did whoever knew make so certain the knowing would not keep?\u201d'],
        ['The remaining pages are blank.',
         'The last entry is not signed. None of them are.'],
      ],
    },
    {
      id: 'sluice_sealed_markings', type: 'inspect', x: 10.5, y: 9.5, radius: 40, allowUnwalkable: true, label: 'Carved markings',
      pages: [
        ['The east wall is carved, shoulder to waist height, with lines of short strokes.',
         'Deliberate. Spaced like writing. Not the Empire\u2019s script, and not anything the Empire replaced.'],
        ['The cuts are older than the mortar around them \u2014 the brick was trimmed to fit the carving, not the other way round.',
         'Whoever built the sluice found this wall already here, and chose to keep it.'],
        ['Near the floor, one line has been struck through with a single deeper cut.',
         'It is impossible to know whether that was the carver, or a reader.'],
      ],
    },
    {
      id: 'sluice_sealed_notches', type: 'inspect', x: 7.5, y: 11.5, radius: 40, allowUnwalkable: true, label: 'Eleven notches',
      pages: [
        ['A row of notches, cut into the brick at shoulder height.',
         'Even spacing. Even depth. A patient blade.'],
        ['You count them twice.',
         'Eleven, both times.'],
        ['Not a tally that trails off \u2014 a tally that stopped.',
         'There is room on the wall for a twelfth.'],
      ],
    },
  ],

  // ── Roddon Way — the old creek-bed ridge ─────────────────────────────
  // Ordinary regional geography, not a mystery: every entry here describes
  // something the player can see from where they're standing. No onceFlag
  // on any of these -- plain repeatable inspect text, not a discovery worth
  // a persistent flag. Only 'roddon_way_viewpoint' explains the word
  // itself; the rest just describe what's in front of the player.
  RODDON_WAY_MAP: [
    {
      id: 'roddon_way_viewpoint', type: 'inspect', x: 6.5, y: 2.5, label: 'Viewpoint',
      pages: [
        ['A slight rise in the ridge here, just enough to see over the reeds.',
         'Below, a shallow hollow of standing water and sedge — and around you, the ground you’re standing on, paler and firmer than anywhere near it.'],
        ['“Roddon” is the old word for it: the silt bed of a creek that used to run here, packed firm while it flowed.',
         'The creek is long gone. The peat around it has been sinking for longer than anyone’s kept a record. The silt never did.'],
        ['The ridge you’re walking is what’s left standing.'],
      ],
    },
    {
      id: 'roddon_way_bank', type: 'inspect', x: 8.5, y: 3.5, label: 'Exposed bank',
      pages: [
        ['Where the ridge drops away toward the hollow, the cut edge is bare.',
         'A band of grey-brown silt sits cleanly over black peat beneath it — two different grounds, stacked.'],
        ['The silt band doesn’t waver. It holds the same width the whole visible length of the bank.',
         'Whatever laid it down did the same work, the same way, for a long time.'],
      ],
    },
    {
      id: 'roddon_way_channel_curve', type: 'inspect', x: 3.5, y: 2.5, label: 'Old channel bend',
      pages: [
        ['The ridge bends here — not at an angle, but in a long, easy curve, the way water turns rather than the way a road does.',
         'Nothing was built to make it do that. It simply never straightened out.'],
        ['Following the curve with your eye, it’s not hard to see the creek that used to fill it.'],
      ],
    },
    {
      id: 'roddon_way_survey_post', type: 'inspect', x: 3.5, y: 1.5, label: 'Leaning post',
      pages: [
        ['A wooden marker post, driven in at the ridge’s high point. It leans hard, though nothing looks to have pushed it.',
         'A District Drainage stamp is still legible near the base, and a scored line above it, roughly waist height.'],
        ['The line likely marked the ground level once.',
         'The ground it marked is a long way below it now — not from this year’s dry spell. Settling like this takes decades, not a season.'],
      ],
    },
    {
      id: 'roddon_way_eel_stakes', type: 'inspect', x: 6.5, y: 11.5, label: 'Old eel stakes',
      pages: [
        ['A row of split stakes stands along the bank, evenly spaced, backed with old cord.',
         'An eel run, set to funnel a catch along the bank — into water that no longer reaches them.'],
        ['The pool has drawn back a stake’s width, maybe two.',
         'Whoever set these expected the water to stay put.'],
      ],
    },
    {
      id: 'roddon_way_cracked_peat', type: 'inspect', x: 6.5, y: 8.5, label: 'Cracked peat',
      pages: [
        ['Below the ridge, the low ground is duller and softer underfoot — proper peat, not silt.',
         'It’s cracked into loose plates here, the pattern of ground that’s been wet longer than it’s been dry.'],
        ['Three rainless months will do that to the topmost inch.',
         'The ridge above it hasn’t changed at all.'],
      ],
    },
    {
      // The Fourteenth File — the drainage-fund ledger (implicating clue).
      id: 'ff_ledger', type: 'inspect', x: 13.5, y: 13.5, label: 'A works coffer', flag: 'ff_clue_ledger',
      condition: () => fourteenth_file_stage === 1,
      pages: [
        ['Half-sunk in the peat where the old crossing runs down to the reaches: a district works coffer, iron-banded, its lock long rusted through.',
         'The subsidence that bared the roddon bared this with it. It hasn’t been opened in a very long time.'],
        ['Inside, dry enough to have survived: a drainage-fund ledger — the improvement account for the fen works. Two hands keep it.',
         'One is a clerk’s, even and honest. The other signs off the totals in a broad, confident stroke: R. CALLIS, District Warden.'],
        ['The clerk’s columns and the Warden’s totals disagree, and they disagree the same way every season — gold drawn for stone and labour the works never received.',
         'Skimmed steadily, signed clean, for years. The account was closed the season the Warden’s great sluice was “completed.” The same season, by the dates, a fen constable was logged presumed lost.'],
      ],
      repeatPages: [
        ['The works coffer stands open in the peat. Callis’s totals still don’t add up to the clerk’s columns, and never will now.'],
      ],
    },
  ],

  // ── Eastern Reaches — abandoned eastern farmhouse ────────────────
  // Repeatable, non-quest observations. Together they establish an ordinary
  // farm household that packed up and left without assigning a definitive
  // cause; there are deliberately no fantastical implications.
  ABANDONED_FARMHOUSE_MAP: [
    {
      id: 'abandoned_farmhouse_child_clothes', type: 'inspect', x: 4.5, y: 4.5, radius: 40, allowUnwalkable: true, label: 'Children’s clothes', name: 'Children’s clothes',
      pages: [
        ['A shallow crate holds children’s clothes: two small linen shirts, patched trousers, and wool stockings gone stiff with damp.',
         'Every piece has been mended more than once. They were useful clothes, kept useful for as long as they could be.'],
        ['Most of the household was packed or sold. These were left behind.',
         'There is no note to say whether the family meant to come back for them.'],
      ],
    },
    {
      id: 'abandoned_farmhouse_cold_hearth', type: 'inspect', x: 11.5, y: 3.5, radius: 40, allowUnwalkable: true, label: 'Cold hearth', name: 'Cold hearth',
      pages: [
        ['The hearth is cold and swept. The kettle is gone; so are the good iron hooks.',
         'A cracked crock and a little cooking salt remain in the cupboard beside it.'],
        ['They did not flee in the middle of supper. Someone chose what was worth carrying and cleaned up before they shut the door.'],
      ],
    },
    {
      id: 'abandoned_farmhouse_tally', type: 'inspect', x: 5.5, y: 6.5, radius: 40, allowUnwalkable: true, label: 'Farm tally', name: 'Farm tally',
      pages: [
        ['A farm tally lies pinned beneath a chipped cup. Seed, lamp oil, boot leather, the cooper’s work — ordinary costs marked down and crossed through.',
         'The figures get tighter toward the bottom of the page, but every settled account is carefully struck.'],
        ['The final lines list a cart, two days’ hire, and six miles east.',
         'No reason is written beside them.'],
      ],
    },
    {
      id: 'abandoned_farmhouse_floor_reeds', type: 'inspect', x: 10.5, y: 9.5, label: 'Reeds through the floor', name: 'Reeds through the floor',
      pages: [
        ['Three floorboards have bowed apart beneath the window. Black soil shows in the gap, wet enough for a thick patch of reeds.',
         'Their newest shoots are pale in the dim room; last year’s dry stalks already reach the sill.'],
        ['Outside, reeds press close around the yard. In here they are taking the house back one board at a time.'],
      ],
    },
  ],

};

// ─── Abandoned Lighthouse ────────────────────────────────────────────────────
// The exterior landmark remains a blocking regional tile. SPACE from its only
// safe landward approach (west, facing the visible door) uses the ordinary
// discrete-location transition authority; the lighthouse is enterable without
// accepting either quest.
function interactLighthouseExterior() {
  if (inLighthouse || activeMap !== MAP5 || player.facing !== 'right' ||
      player.x >= 9 * TILE || !nearPlayer(9.5 * TILE, 7.5 * TILE, TALK_RADIUS * 1.5)) return false;
  enterLighthouse();
  return true;
}

function openLighthouseDialogue(name, pages) {
  dialogue.name = name;
  dialogue.pages = pages;
  dialogue.callbacks = null;
  dialogue.open = true;
  dialogue.page = 0;
}

// The lens is now guarded by the scripted Lensweb Spider event. This function is
// the interaction FRONT for that event; the battle lifecycle, the pending item,
// and the persistent lighthouse_spider_resolved flag all live in combat.js.
// getActiveLighthouseObjective() remains the SINGLE route/item authority — this
// never reads the quest stage or Polwick outcome directly, and it never grants
// the route item during the unresolved-spider path (victory/escape do that).
function interactLighthouseLens() {
  if (!nearPlayer(LIGHTHOUSE_LENS.x, LIGHTHOUSE_LENS.y, TALK_RADIUS * 1.5)) return false;

  const objective = getActiveLighthouseObjective();

  // No accepted route, completed route, or malformed state → atmosphere only.
  // May hint at the webbing and a suggestion of movement, but offers no choice,
  // no item, and starts no battle.
  if (!objective) {
    openLighthouseDialogue('Broken Lens', [
      ['The great lens is cracked and clouded, its frame seized with salt.',
       'It could no longer gather the light well enough to throw a proper beam across the shallows.'],
      ['Thick grey webbing has grown over the mounting. Something behind it shifts once, then goes still.'],
    ]);
    return true;
  }

  const held = stats.items.some(function (item) { return item && item.name === objective; });

  // Accepted route with the matching item already held → grant nothing, start no
  // battle, and preserve the existing already-searched response (route-specific).
  if (held) {
    openLighthouseDialogue('Broken Lens', objective === 'Old Engagement Ring'
      ? [['The lower mounting plate hangs loose where you searched it.',
          'There is nothing else hidden behind it.']]
      : [['The loose stone behind the old lens frame sits open over an empty recess.',
          'There is nothing else hidden there.']]);
    return true;
  }

  // Spider already resolved, route still active, item somehow absent → restore
  // exactly one matching objective with no poison and no battle (anti-soft-lock
  // replacement). The disturbed web is empty; the spider has withdrawn.
  if (lighthouse_spider_resolved) {
    grantItem(objective);
    openLighthouseDialogue('Broken Lens', objective === 'Old Engagement Ring'
      ? [['The web over the lens hangs torn and empty. Whatever guarded it has drawn back into cracks in the assembly you can’t reach.'],
         ['You retrieve the ring from behind the lower mounting plate.', 'Found: Old Engagement Ring.']]
      : [['The web over the lens hangs torn and empty. Whatever guarded it has drawn back into cracks in the assembly you can’t reach.'],
         ['You retrieve the wrapped gem from the recess behind the loose stone.', 'Found: Stashed Gem.']]);
    return true;
  }

  // Accepted route, item absent, spider unresolved → describe the route-specific
  // objective and the spider behind the web, then ask to reach through.
  const sightPage = objective === 'Old Engagement Ring'
    ? ['Behind a thick grey web, a small ring rests near the lower mounting plate of the old lens.',
       'A large spider is crouched inside the web, close over the ring. It watches your hand and does not move. It looks angry.']
    : ['Behind a thick grey web, the wrapped gem sits in a recess behind a loose stone in the lens frame.',
       'A large spider is crouched inside the web, close over the recess. It watches your hand and does not move. It looks angry.'];
  dialogue.name = 'Broken Lens';
  dialogue.pages = [
    ['The great lens is cracked and clouded, its frame furred with salt and hung with old webbing.'],
    sightPage,
  ];
  dialogue.callbacks = [function openReachChoice() {
    choice.title   = 'Reach through the web?';
    choice.options = ['Reach through the web', 'Leave it'];
    choice.cursor  = 0;
    choice.callbacks = [
      scriptedCombatEntry.callback('startLenswebSpiderCombat', function reachThrough() {
        // Player-facing: snatch the objective, get bitten, combat begins Poisoned.
        // The item is NOT granted here — it is snapshotted battle-local at combat
        // start (startLenswebSpiderCombat) and finalized only on victory or a
        // successful Observe-gated escape, so a defeat can't become an item exploit.
        dialogue.name = 'Broken Lens';
        dialogue.pages = [
          objective === 'Old Engagement Ring'
            ? ['You push your hand through the web and close your fingers around the ring.']
            : ['You push your hand through the web and close your fingers around the wrapped gem.'],
          ['The spider strikes — fangs sink into the back of your hand. A cold sting spreads up your wrist.'],
        ];
        dialogue.callbacks = null;
        queueDialogueEncounter('lensweb_spider');
        dialogue.open = true;
        dialogue.page = 0;
      }),
      function leaveIt() {
        // Decline: no item, no poison, no combat, no state change. The lens can be
        // examined and the choice made again later.
      },
    ];
    choice.open = true;
  }];
  dialogue.open = true;
  dialogue.page = 0;
  return true;
}

function interactLighthouseInterior() {
  if (!inLighthouse) return false;

  if (activeMap === LIGHTHOUSE_GROUND_MAP) {
    if (nearPlayer(LIGHTHOUSE_TABLE.x, LIGHTHOUSE_TABLE.y, TALK_RADIUS * 1.5)) {
      openLighthouseDialogue('Lightkeeper\u2019s Table', [
        ['A salt-bleached table stands against the wall. Damp logbook pages have swollen together into a single unreadable block.'],
      ]);
      return true;
    }
    if (nearPlayer(LIGHTHOUSE_CABINET.x, LIGHTHOUSE_CABINET.y, TALK_RADIUS * 1.5)) {
      if (!lighthouse_cabinet_looted) {
        lighthouse_cabinet_looted = true;
        grantItem('Elixir');
        grantItem('Reed Remedy');
        syncQuestFlagsToWindow();
        openLighthouseDialogue('Lightkeeper\u2019s Cabinet', [
          ['The cabinet doors drag against the warped frame. Behind mouldered cloth, two sealed supplies remain from the last lightkeeper.'],
          ['Found: Elixir, Reed Remedy.'],
        ]);
      } else {
        openLighthouseDialogue('Lightkeeper\u2019s Cabinet', [
          ['The warped cabinet stands open. Nothing useful remains inside.'],
        ]);
      }
      return true;
    }
  }

  if (activeMap === LIGHTHOUSE_LANDING_1_MAP) {
    if (nearPlayer(LIGHTHOUSE_WALL_LAMP.x, LIGHTHOUSE_WALL_LAMP.y, TALK_RADIUS * 1.5)) {
      if (!lighthouse_drawer_looted) {
        lighthouse_drawer_looted = true;
        grantItem('Sapper Charge');
        syncQuestFlagsToWindow();
        openLighthouseDialogue('Wall Lamp', [
          ['The lamp is cold. A loose brass plate behind its wick slides aside; someone has tucked an oilcloth-wrapped demolition charge into the hollow bracket.'],
          ['Found: Sapper Charge.'],
        ]);
      } else {
        openLighthouseDialogue('Wall Lamp', [
          ['An empty recess lies behind the lamp’s loose brass plate.'],
        ]);
      }
      return true;
    }
  }

  if (activeMap === LIGHTHOUSE_LANTERN_MAP) {
    if (nearPlayer(LIGHTHOUSE_BED.x, LIGHTHOUSE_BED.y, TALK_RADIUS * 1.5)) {
      openLighthouseDialogue('Old Bed', [
        ['The narrow bed has sagged nearly to the floor. Its blanket is stiff with salt and age.'],
      ]);
      return true;
    }
    return interactLighthouseLens();
  }

  return false;
}

// Split out of the former interactWildsAndOutposts() by the regional-content-split;
// original branch order preserved. Reached as an OVERWORLD_INTERACT_HANDLERS entry.
function interactThornmereWilds() {
  if (inLighthouse) return interactLighthouseInterior();
  if (activeMap === MAP5 && interactLighthouseExterior()) return true;
  // Smuggler fort — all interaction routed through interactSmugglerFort
  if (activeMap === SMUGGLER_FORT_MAP) { interactSmugglerFort(); return true; }
  // Fen Brewery \u2014 Gorrit sells freshly made mushroom wine by the bottle or case
  if (inFenBrewery) {
    const gorrit = SIMPLE_NPCS.find(n => n.id === 'gorrit_wend');
    if (gorrit) {
      const gwx = player.x - gorrit.x;
      const gwy = player.y - gorrit.y;
      if (Math.sqrt(gwx * gwx + gwy * gwy) < TALK_RADIUS) {
        dialogue.name  = 'Gorrit';
        dialogue.pages = [
          ['\u201cFresh batch, just strained.\u201d',
           'He nods at the row of corked bottles beside the vats.'],
          ['\u201cBottle\u2019s twelve gold.\u201d',
           '\u201cCase of twelve\u2019s a hundred thirty-two \u2014 buy eleven, twelfth\u2019s on the house.\u201d'],
        ];
        dialogue.callbacks = [function() {
          choice.title     = 'Gorrit';
          choice.options   = ['Buy a Bottle (12g)', 'Buy a Case of 12 (132g)', 'Leave'];
          choice.cursor    = 0;
          choice.callbacks = [
            function buyBottle() {
              if (stats.gold >= 12) {
                stats.gold -= 12;
                grantItem('Bottle of Mushroom Wine');
                dialogue.name  = 'Gorrit';
                dialogue.pages = [
                  ['\u201cThere you go.\u201d',
                   'He corks it and sets it down carefully.',
                   '\u201cMind the road on the way back.\u201d'],
                ];
              } else {
                dialogue.name  = 'Gorrit';
                dialogue.pages = [['\u201cTwelve gold.\u201d', '\u201cYou\u2019re short.\u201d']];
              }
              dialogue.open  = true;
              dialogue.page  = 0;
            },
            function buyCase() {
              if (stats.gold >= 132) {
                stats.gold -= 132;
                grantItem('Case of Mushroom Wine');
                dialogue.name  = 'Gorrit';
                dialogue.pages = [
                  ['\u201cA whole case.\u201d',
                   'He looks briefly, genuinely pleased.',
                   '\u201cDon\u2019t see that order much. Careful carrying it \u2014 heavier than it looks.\u201d'],
                ];
              } else {
                dialogue.name  = 'Gorrit';
                dialogue.pages = [['\u201cHundred thirty-two.\u201d', '\u201cNot today, looks like.\u201d']];
              }
              dialogue.open  = true;
              dialogue.page  = 0;
            },
            function leave() {},
          ];
          choice.open = true;
        }];
        dialogue.open  = true;
        dialogue.page  = 0;
        return true;
      }
    }
    // Toby patrols the eastern workspace; talking to him at his live position
    // (freeze/face/resume) is handled generically by interactSimpleNPCs() now
    // that it routes any moving NPC through patrolNpcTalk().
    if (interactSimpleNPCs()) return true;

    const tractDx = player.x - BREWERY_RECLAIMER_TRACT.x;
    const tractDy = player.y - BREWERY_RECLAIMER_TRACT.y;
    if (Math.sqrt(tractDx * tractDx + tractDy * tractDy) < TALK_RADIUS * 1.5) {
      choice.title     = 'Something beneath the vat';
      choice.options   = ['Read it', 'Leave it'];
      choice.cursor    = 0;
      choice.callbacks = [
        function readReclaimerTract() {
          accordPanel.title = 'EVERYTHING THEY OWN WAS MADE BY SOMEONE ELSE';
          accordPanel.pages = BREWERY_RECLAIMER_TRACT_PAGES;
          accordPanel.page  = 0;
          accordPanel.theme = 'reclaimer';
          accordPanel.open  = true;
        },
        function leaveReclaimerTract() {},
      ];
      choice.open = true;
      return true;
    }
    return true;
  }
  interactSimpleNPCs();
  return interactionUiOpened();
}
