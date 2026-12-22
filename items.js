'use strict';

// ─── Item registry ────────────────────────────────────────────────────────────
// The single authoritative source for inventory-item properties. Every item
// that can enter stats.items or an equipment slot is defined here, keyed by
// item name. Runtime code must not hand-write item objects — use
// createItem(name) / grantItem(name) below. Placed world/chest records in
// data.js keep only their positional/mutable fields (x, y, picked, opened)
// plus the item name; loadGame() re-creates saved items from these
// definitions so stale saved metadata never survives a load.
//
// Inscriptions (type 'inscription') are lore text, never enter the inventory,
// and are intentionally not registered.
const ITEM_REGISTRY = {
  'Torch': {name:'Torch',type:'field',price:5},
  'Wildseed Tonic': {name:'Wildseed Tonic',type:'buff',randomStatBoost:true,battleOnly:true,price:0},
  // Starting issue (not sold by either shop)
  'Bronze Knife':  { name: 'Bronze Knife',  type: 'weapon',    bonus: 2,  price: 80  },
  // Esla brings these from Calwick. They keep the value and combat effects of her original kit.
  'Reed Sabre': {name:'Reed Sabre',type:'weapon',bonus:12,price:700},
  'Waxed Field Coat': {name:'Waxed Field Coat',type:'armor',bonus:8,price:560},
  'Willow Buckler': {name:'Willow Buckler',type:'shield',bonus:6,price:440},
  'Charcoal Veil': {name:'Charcoal Veil',type:'accessory',bonus:5,price:800,preventsPoison:true},
  // Cutaway profiles only: ordinary equipment, no canonical grants or stock.
  'Fine Sabre': { name:'Fine Sabre', type:'weapon', bonus:28, price:0 },
  'Balanced Staff': { name:'Balanced Staff', type:'weapon', bonus:26, price:0 },
  'Reinforced Travel Coat': { name:'Reinforced Travel Coat', type:'armor', bonus:22, price:0 },
  'Woven Guard Coat': { name:'Woven Guard Coat', type:'armor', bonus:24, price:0 },
  // Merchant (Calwick) stock — see SHOP_REGISTRY in shops.js for who sells what
  'Potion':        { name: 'Potion',        type: 'potion',    heals: 20, price: 30  },
  'Iron Sword':    { name: 'Iron Sword',    type: 'weapon',    bonus: 4,  price: 160 },
  'Leather Armor': { name: 'Leather Armor', type: 'armor',     bonus: 3,  price: 120 },
  'Steel Sword':   { name: 'Steel Sword',   type: 'weapon',    bonus: 7,  price: 300 },
  'Iron Shield':   { name: 'Iron Shield',   type: 'shield',    bonus: 3,  price: 140 },
  'Swift Bangle':  { name: 'Swift Bangle',  type: 'accessory', bonus: 2,  price: 180 },
  // Travelling Salesman stock
  'Elixir':         { name: 'Elixir',         type: 'potion',    heals: 50, price: 80  },
  'Battle Axe':     { name: 'Battle Axe',     type: 'weapon',    bonus: 9,  price: 500 },
  'Dragon Blade':   { name: 'Dragon Blade',   type: 'weapon',    bonus: 12, price: 700 },
  'Shadow Cloak':   { name: 'Shadow Cloak',   type: 'armor',     bonus: 8,  price: 560 },
  'Mithril Shield': { name: 'Mithril Shield', type: 'shield',    bonus: 6,  price: 440 },
  'Wraithband':     { name: 'Wraithband',     type: 'accessory', bonus: 4,  price: 400 },
  // Mornay expedition kit. Paid armour stops below the Third Lock coat.
  'Lock Blade': {name:'Lock Blade',type:'weapon',bonus:16,price:520},
  'Quay Coat': {name:'Quay Coat',type:'armor',bonus:12,price:440},
  'Towpath Axe': {name:'Towpath Axe',type:'weapon',bonus:24,price:1250},
  'Rigger’s Mail': {name:'Rigger’s Mail',type:'armor',bonus:17,price:1100},
  'Pitch Locket': {name:'Pitch Locket',type:'accessory',bonus:6,price:820,preventsCursed:true},
  'Reed Brooch': {name:'Reed Brooch',type:'accessory',bonus:7,price:850,preventsPoison:true},
  // Both plain bangles trade any equipped ward for speed. The older budget
  // cutlass, quilted coat and buckler still sit below Esla's issued set.
  'Dock Sabre': { name:'Dock Sabre', type:'weapon', bonus:22, price:1050 },
  'Pilot’s Bangle': { name:'Pilot’s Bangle', type:'accessory', bonus:10, price:900 },
  'Riveted Cutlass': { name:'Riveted Cutlass', type:'weapon', bonus:11, price:420 },
  'Quilted Coat': { name:'Quilted Coat', type:'armor', bonus:7, price:340 },
  'Braced Buckler': { name:'Braced Buckler', type:'shield', bonus:5, price:280 },
  'Hauler’s Bangle': { name:'Hauler’s Bangle', type:'accessory', bonus:7, price:450 },
  // Chest-only items (not sold in any shop)
  'Warden Blade':   { name: 'Warden Blade',   type: 'weapon',    bonus: 10, price: 440 },
  // One combat use strikes every living enemy: 60 minus DEF, floored at 50.
  // Encounter protection still applies after that damage calculation.
  'Void Shard':     { name: 'Void Shard', type: 'throwable', damage: 60, minDamage: 50, targetsAll: true, battleOnly: true, price: 360 },
  'Resonant Targe': { name: 'Resonant Targe', type: 'shield',    bonus:  8, price: 360 },
  // A sealed reed-and-wax field mask. Sold by the Travelling Salesman and also
  // found in the sluice annex; while equipped it prevents new poison status.
  'Fen Mask':       { name: 'Fen Mask',       type: 'accessory', bonus:  5, price: 800, preventsPoison: true },
  // Secret dev/reward accessory — hidden in the East Deeper Chamber's concealed
  // vault (DUNGEON8_EAST_SECRET_MAP). Deliberately broken: while equipped, the
  // player evades EVERY incoming attack (see evadeChance() in combat.js). Not
  // sold anywhere and price 0 so it can never enter shop economy math.
  'EvadeAll':       { name: 'EvadeAll',       type: 'accessory', bonus:  0, price:   0, evadeAll: true },
  'Cat Armor':    { name: 'Cat Armor',    type: 'armor',     bonus: 99, price:   0, defenseCapBypass: true },
  // Herbalist items
  'Reed Remedy':  { name: 'Reed Remedy',  type: 'potion', heals: 0, curesPoison: true, price: 50 },
  // Combat-only consumable buff: on use in battle, raises the player's evade
  // rate to 90% for the next 3 turns (see combat.js's item branch + the evade
  // roll on every incoming enemy hit). type 'buff' has no equip slot, so like a
  // reagent it does nothing outside combat; battleOnly makes that explicit.
  'Bullet Time':  { name: 'Bullet Time',  type: 'buff', evadeRate: 0.90, evadeTurns: 3, battleOnly: true, price: 150 },
  // Combat-only throwable: an imperial sapper's demolition charge. On use in
  // battle it detonates for a flat `damage` that IGNORES the target's DEF, then is
  // consumed (see the 'throwable' branch in combat.js). battleOnly keeps it out of
  // the field menu. Sold by the Travelling Salesman; one is also stashed in the
  // warped drawer on the Abandoned Lighthouse's first floor.
  'Sapper Charge': { name: 'Sapper Charge', type: 'throwable', damage: 50, ignoresDef: true, impactVerb: 'detonates against', battleOnly: true, price: 200 },
  // Cheap early combat throwable sold by the Calwick merchant. A mundane thrown
  // blade: ~30 damage REDUCED by the target's DEF (no ignoresDef), consumed on use.
  'Throwing Knife': { name: 'Throwing Knife', type: 'throwable', damage: 30, impactVerb: 'sinks into', battleOnly: true, price: 35 },
  // Combat-only DELAYED throwable. Using it spends the turn but does nothing yet;
  // it detonates on the player's third turn after use for `damage`, ignoring DEF
  // (see combat.js's fuse handling / bombFuseEntry). Not sold anywhere — a test
  // item stashed in the East Hidden Vault beside the EvadeAll chest.
  'Bomb':          { name: 'Bomb',          type: 'throwable', damage: 80, fuse: 3, ignoresDef: true, battleOnly: true, price: 0 },
  // Hidden meadow chest (MEADOW_CHEST, data.js) — the one curse-cure item.
  // Amethyst is the established anti-curse material (cf. Amethyst Bangle).
  'Amethyst Dust': { name: 'Amethyst Dust', type: 'potion', heals: 0, curesCursed: true, price: 60 },
  // Tavern items
  'Mushroom Wine': { name: 'Mushroom Wine', type: 'potion', heals: 5, questItem: true, price: 8 },
  // Fishing — Drenwick Waterfront. A rod (type 'rod') is required to fish at
  // all; its fishingPower shifts the odds toward useful catches (see
  // bestFishingPower()/rollFishingOutcome() below and interactions.js). Rods are
  // key items — they live in the Special Items notebook and can't be sold, so
  // you never lose your only rod. Old Fishing Rod is the worst (power 1); higher
  // fishingPower rods can be added later without touching the fishing logic.
  'Old Fishing Rod': { name: 'Old Fishing Rod', type: 'rod', fishingPower: 1, price: 0, questItem: true, keyItem: true },
  // Improved rods — defined for future use but NOT currently obtainable (no
  // purchase option yet, by design). A higher fishingPower makes the fishing
  // minigame (fishing.js) more forgiving: shorter prompt sequences and a wider
  // timing window. Key items, so a rod can never be lost once granted.
  "Fen Angler's Rod": { name: "Fen Angler's Rod", type: 'rod', fishingPower: 2, price: 120, questItem: true, keyItem: true },
  'Waxwood Rod':      { name: 'Waxwood Rod',      type: 'rod', fishingPower: 3, price: 320, questItem: true, keyItem: true },
  // Bait — the per-cast cost of fishing. One is consumed each time you cast. An
  // ordinary stackable consumable (not a key item); sold at the Drenwick
  // Provision Store (Oda). ~6g each.
  'Dart Seed': {name:'Dart Seed',type:'component',price:4},
  'Bait':          { name: 'Bait',          type: 'bait', price: 6 },
  'River Smelt':   { name: 'River Smelt',   type: 'potion', heals:  8, price:  4 },
  'Canal Eel':     { name: 'Canal Eel',     type: 'potion', heals: 20, price: 12 },
  'Valmere Perch': { name: 'Valmere Perch', type: 'potion', heals: 24, price: 22 },
  'Lake Pike': { name: 'Lake Pike', type: 'potion', heals: 36, price: 38 },
  'Smoked Lake Fish': { name: 'Smoked Lake Fish', type: 'potion', heals: 20, price: 18 },
  'Old Boot':      { name: 'Old Boot',      type: 'accessory', bonus: 0, price: 0 },
  // Pure flavor/quest artifact (a voided transit letter fished up) — keyItem so
  // it lives in the Special Items notebook only, never the equip/use list.
  'Embroideries Parcel': { name:'Embroideries Parcel', type:'accessory', bonus:0, price:0, questItem:true, keyItem:true },
  'Sealed Letter': { name: 'Sealed Letter', type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },
  // Warp Stone — the rare reward for the best outcome of the reservoir arc (MQ4).
  // keyItem so it lives in the Special Items notebook only; inspecting it there
  // opens the player warp menu (getSpecialItemInspectAction, quests.js).
  'Warp Stone':    { name: 'Warp Stone',    type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },
  // Fenna's reward for delivering a full case to her father (A Bottle for Her
  // Father) — her late mother's hooded fen-cowl; practical reward-tier armor.
  'Fen Cowl':        { name: 'Fen Cowl',        type: 'armor',  bonus: 4, price: 240 },
  // Mirethyst's Vault floor pickup (the Mirestone Blade chest was removed — the
  // vault's mid-hall is reserved for a future secret crypt entrance)
  'Ember Root':      { name: 'Ember Root',       type: 'potion', heals: 15, causesMuddied: true, price: 20 },
  // Sex-specific fen reagents (folk toad-banes sold cheap in Drenwick). Used in
  // combat: a matched reagent instantly drops the target (see combat.js's item
  // branch); the wrong one, or one used on anything but a sexed enemy, is wasted
  // and costs the turn. Henbane kills the hen (female); Jackbane the jack (male).
  'Henbane Sprig':   { name: 'Henbane Sprig',    type: 'reagent', sexBane: 'female', price: 8 },
  'Jackbane Vial':   { name: 'Jackbane Vial',    type: 'reagent', sexBane: 'male',   price: 8 },
  // Battle-only scent cover: consumed even on the wrong creature. No field flag.
  'Serpentsmoke': {name:'Serpentsmoke',type:'reagent',escapeEnemyId:'enemy_fen_zolom',battleOnly:true,price:60},
  // Trollbane — a cheap fen bane that seizes up a regenerating brute (the Rotwood
  // Troll). Used in combat: it staggers the enemy for the turn (no counter) and
  // prevents self-healing for the rest of the battle (see
  // combat.js's 'stun' item branch + enemyRegenEntry). Wasted on anything that
  // doesn't regenerate. battleOnly keeps it out of the field-use menu.
  // Retain the old duration field for existing saved inventory; combat no longer
  // reads it. The battle-local heal-lock above is the runtime authority.
  'Trollbane':       { name: 'Trollbane',        type: 'stun',    stunTurns: 3, battleOnly: true, price: 15 },
  // Fen Brewery — Gorrit Wend sells freshly made mushroom wine directly (distinct
  // from the tavern's by-the-cup 'Mushroom Wine'); bought as a gift, not a heal item.
  'Bottle of Mushroom Wine': { name: 'Bottle of Mushroom Wine', type: 'accessory', bonus: 0, price: 12,  questItem: true },
  'Case of Mushroom Wine':   { name: 'Case of Mushroom Wine',   type: 'accessory', bonus: 0, price: 132, questItem: true },
  // Mirethyst's gift (her late husband's amethyst, said to ward the bog-curse) —
  // real equipment, not a flavor-only key item, so it isn't questItem-flagged.
  'Amethyst Bangle': { name: 'Amethyst Bangle', type: 'accessory', bonus: 3, price: 800, preventsCursed: true },
  // One-off quest/event key items — questItem + keyItem so they live in the
  // Special Items notebook, never equippable, usable, or sold. (keyItem is
  // never inferred from questItem — the mushroom wines above stay ordinary.)
  'Thank-You Note':    { name: 'Thank-You Note',    type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },
  'Schilling':         { name: 'Schilling',         type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },
  'Toastmaster’s Cuff': {name:'Toastmaster’s Cuff',type:'accessory',bonus:8,price:800,preventsCursed:true},
  ...Object.fromEntries(['Estate Cup','Estate Knife','Estate Fork','Estate Spoon','Vennick Codicil'].map(name=>[
    name,{name,type:'accessory',bonus:0,price:0,questItem:true,keyItem:true}
  ])),
  ...Object.fromEntries(['Fenmark Mailbag','Fenmark Sealed Letter','Fenmark Delivery Receipt'].map(name=>[name,{name,type:'accessory',bonus:0,price:0,questItem:true,keyItem:true}])),
  'Hoist Inspection Packet': {name:'Hoist Inspection Packet',type:'accessory',bonus:0,price:0,questItem:true,keyItem:true},
  'Third Lock Towpath Tally': {name:'Third Lock Towpath Tally',type:'accessory',bonus:0,price:0,questItem:true,keyItem:true},
  'Carved Canal Boat': {name:'Carved Canal Boat',type:'accessory',bonus:0,price:0,questItem:true,keyItem:true},
  'Joran’s Supply Key': {name:'Joran’s Supply Key',type:'accessory',bonus:0,price:0,questItem:true,keyItem:true},
  'Cat-Shaped Key':    { name: 'Cat-Shaped Key',    type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },
  'Letter from Netto': { name: 'Letter from Netto', type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },
  'Dispatch Letter':   { name: 'Dispatch Letter',   type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },
  "Doctor's Letter":   { name: "Doctor's Letter",   type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },  // picked from the Drenwick infirmary counter
  "The Drowned's Gift": { name: "The Drowned's Gift", type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true }, // left at the freed Pale Drowned's pool, post-MQ4 (Sunken Gallery R1C2)
  // Thornmere lighthouse objectives. Registry-only in this increment: the
  // future interior will place exactly one through the active-route authority.
  'Old Engagement Ring': { name: 'Old Engagement Ring', type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },
  'Stashed Gem':         { name: 'Stashed Gem',         type: 'accessory', bonus: 0, price: 0, questItem: true, keyItem: true },
};

// Returns a fresh instance of the named item. Never hands out (or mutates)
// the registry definition itself.
function createItem(name) {
  const def = ITEM_REGISTRY[name];
  if (!def) throw new Error('createItem: unknown item "' + name + '" — add it to ITEM_REGISTRY (items.js)');
  return { ...def };
}

// Creates the named item, adds it to the player's inventory, and returns it.
function grantItem(name) {
  const item = createItem(name);
  stats.items.push(item);
  return item;
}

// ─── Fishing ──────────────────────────────────────────────────────────────────
// Fishing at the Drenwick waterfront requires a rod (an item of type 'rod'). The
// best rod the player holds sets the fishingPower used for the catch odds; with
// no rod, fishing isn't possible at all. Returns 0 when the player holds no rod.
function bestFishingPower() {
  let best = 0;
  for (const it of stats.items) {
    if (it && it.type === 'rod' && typeof it.fishingPower === 'number' && it.fishingPower > best) best = it.fishingPower;
  }
  return best;
}

// (The old probability-only rollFishingOutcome was retired when fishing became
// the real-time QTE minigame — see fishing.js. The catch is now decided by the
// player's performance in the minigame, with rod power scaling difficulty via
// bestFishingPower(); the outcome roll lives in resolveFishingCatch() there.)

window.ITEM_REGISTRY = ITEM_REGISTRY;
window.createItem    = createItem;
window.grantItem     = grantItem;
window.bestFishingPower   = bestFishingPower;
