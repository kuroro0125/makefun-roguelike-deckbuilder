// Potions: one-shot consumables; fx.dmg hits all enemies, everything else targets you.
export const POTIONS = [
  { id:'p_healing', name:'Healing Draught', glyph:'❤️', text:'Heal 15 HP.', fx:{heal:15} },
  { id:'p_fire', name:'Fire Flask', glyph:'🔥', text:'Deal 20 damage to ALL enemies.', fx:{dmg:20} },
  { id:'p_block', name:'Stone Skin Tonic', glyph:'🛡️', text:'Gain 15 Block.', fx:{block:15} },
  { id:'p_energy', name:'Spark Elixir', glyph:'⚡', text:'Gain 2 Energy.', fx:{energy:2} },
  { id:'p_draw', name:'Clarity Brew', glyph:'🧠', text:'Draw 3 cards.', fx:{draw:3} },
  { id:'p_strength', name:'Giant Serum', glyph:'💪', text:'Gain 3 Strength.', fx:{str:3} },
  { id:'p_dexterity', name:'Eel Oil', glyph:'🐍', text:'Gain 3 Dexterity.', fx:{dex:3} },
  { id:'p_antidote', name:'Purifying Salt', glyph:'🧂', text:'Remove all debuffs. Heal 5 HP.', fx:{removeDebuff:true,heal:5} },
  { id:'p_gold', name:'Liquid Luck', glyph:'🍀', text:'Gain 60 Gold.', fx:{gold:60} },
  { id:'p_frost', name:'Frost Bomb', glyph:'❄️', text:'Deal 12 damage to ALL enemies and apply 2 Weak to ALL enemies.', fx:{dmg:12,weak:2} },
];

export const POTION_BY_ID = Object.fromEntries(POTIONS.map((p) => [p.id, p]));
