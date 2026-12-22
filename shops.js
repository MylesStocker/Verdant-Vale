'use strict';

// ─── Shop stock ───────────────────────────────────────────────────────────────
// Item properties live in ITEM_REGISTRY (items.js, loaded before this file);
// these lists choose what each shop carries. Stock entries are fresh
// createItem() instances so display code can read prices/stats directly. The
// travelling salesman applies a shop-only premium to equipment; canonical item
// values remain the authority for inventory, rewards, pickups, and resale.
const MERCHANT_STOCK = [
  'Potion', 'Iron Sword', 'Leather Armor', 'Steel Sword', 'Iron Shield', 'Swift Bangle', 'Throwing Knife', 'Torch',
].map(createItem);

const TRAVELLER_EQUIPMENT_TYPES = ['weapon', 'armor', 'shield', 'accessory'];
function createTravellerStockItem(name) {
  const item = createItem(name);
  if (TRAVELLER_EQUIPMENT_TYPES.includes(item.type)) {
    item.price *= name === 'Dragon Blade' ? 3 : 2;
  }
  return item;
}

const TRAVELLER_STOCK = [
  'Elixir', 'Battle Axe', 'Dragon Blade', 'Shadow Cloak', 'Mithril Shield', 'Wraithband', 'Fen Mask', 'Sapper Charge',
].map(createTravellerStockItem);

// Mornay shops reuse registered goods and the ordinary purchase/sale controller.
// The fishing rod is deliberately absent: its registered identity is a quest item.
const MORNAY_SHOPS = Object.freeze({
  hidden_supplies:Object.freeze({id:'mornay_hidden_supplies',label:'HENRIC’S PRIVATE STOCK',stock:['Serpentsmoke','Trollbane','Reed Remedy','Towpath Axe','Rigger’s Mail','Pitch Locket'].map(createItem)}),
  fleck_tavern:Object.freeze({id:'mornay_fleck_tavern',label:'THE CROOKED OAR',stock:['Smoked Lake Fish','Mushroom Wine'].map(createItem)}),
  fleck_smoker:Object.freeze({id:'mornay_fleck_smoker',label:'NERYS SMOKEHOUSE',stock:['Smoked Lake Fish','Bait'].map(createItem)}),
  provisioner: Object.freeze({id:'mornay_provisioner',label:'KELM PROVISIONS',stock:['Potion','Bait'].map(createItem)}),
  apothecary: Object.freeze({id:'mornay_apothecary',label:'STERN APOTHECARY',stock:['Potion','Elixir','Reed Remedy','Amethyst Dust','Dart Seed'].map(createItem)}),
  workgear: Object.freeze({id:'mornay_workgear',label:'SORN WORK GEAR',stock:['Bronze Knife','Leather Armor','Iron Shield','Iron Sword','Fen Cowl','Riveted Cutlass','Quilted Coat','Braced Buckler','Lock Blade','Quay Coat','Dock Sabre'].map(createItem)}),
  chandler: Object.freeze({id:'mornay_chandler',label:'VENN CHANDLERY',stock:['Bait','Throwing Knife','Leather Armor','Swift Bangle','Hauler’s Bangle','Pilot’s Bangle','Bullet Time','Reed Brooch'].map(createItem)})
});

// ─── Shop registry ────────────────────────────────────────────────────────────
// Additive/reference-only: gameplay code has not yet been migrated to use this.
const SHOP_REGISTRY = {
  reedbank_provisions:{id:'reedbank_provisions',label:'REEDBANK PROVISIONS',stock:['Potion','Bait','Reed Remedy'].map(createItem)},
  ...Object.fromEntries(Object.values(MORNAY_SHOPS).map(s => [s.id,s])),
  merchant:  { id: 'merchant',  label: 'Merchant',             stock: MERCHANT_STOCK  },
  traveller: { id: 'traveller', label: 'Travelling Salesman',  stock: TRAVELLER_STOCK },
};

// ─── Expose to global scope ───────────────────────────────────────────────────
window.MERCHANT_STOCK  = MERCHANT_STOCK;
window.TRAVELLER_STOCK = TRAVELLER_STOCK;
window.SHOP_REGISTRY   = SHOP_REGISTRY;

// Repeatable quantity choice for small dialogue-run vendors. No stock, quantity
// or callback state is persisted; the final purchase rechecks the actual seller.
const quantityPurchase=(()=>{
  let active=null;
  const nearby=npc=>npc.map===currentContentLocationKey()&&Math.hypot(player.x-npc.x,player.y-npc.y)<TALK_RADIUS;
  function paint(){
    const a=active;if(!a)return;
    choice.title=a.item.name+' · ←/→ quantity';choice.cursor=0;
    choice.options=['Buy '+a.quantity+' — '+a.quantity*a.item.price+'g','Back'];
    choice.callbacks=[()=>{
      if(active!==a||choice.callbacks!==a.callbacks||!nearby(a.npc))return;active=null;
      const cost=a.quantity*a.item.price;
      if(stats.gold<cost)openDialogue(a.npc.name,[['“You are short of coin for that many.”']],[a.back]);
      else {
        stats.gold-=cost;for(let i=0;i<a.quantity;i++)grantItem(a.item.name);
        openDialogue(a.npc.name,[[`Bought ${a.quantity} ${a.item.name}. Paid ${cost}g.`]],[a.back]);
      }
    },()=>{if(active!==a)return;active=null;if(nearby(a.npc))a.back();}];
    a.callbacks=choice.callbacks;choice.open=true;
  }
  return Object.freeze({
    open(npc,name,back){const item=ITEM_REGISTRY[name];if(!nearby(npc)||!item||!Number.isSafeInteger(item.price)||item.price<=0)return false;
      active={npc,item,back,quantity:1};paint();return true;},
    cancel(){active=null;},
    handleInput(key){if(!active||!choice.open||choice.callbacks!==active.callbacks)return false;
      if(!['ArrowLeft','ArrowRight','a','d','A','D'].includes(key))return false;
      active.quantity=Math.max(1,Math.min(99,active.quantity+(['ArrowRight','d','D'].includes(key)?1:-1)));paint();return true;},
  });
})();
