// rewards.js — card/relic/potion reward rolls, combat gold and shop stock.
import { ALL_CARDS } from '../data/cards.js';
import { RELICS, RELIC_BY_ID } from '../data/relics.js';
import { POTIONS } from '../data/potions.js';

// Rarity weights for card rewards; deeper acts tilt slightly toward rare.
function rarityWeight(rarity, act) {
  const a = act || 1;
  if (rarity === 'common') return 62 - a * 2;
  if (rarity === 'uncommon') return 30;
  if (rarity === 'rare') return 8 + a * 2;
  return 0;
}

// rollCardChoices(rng, cls, act, n=3) -> array of distinct card ids drawn
// from the class pool plus neutral cards (starters and curses excluded).
export function rollCardChoices(rng, cls, act, n) {
  n = n == null ? 3 : n;
  const pool = (ALL_CARDS || []).filter(
    (card) =>
      (card.cls === cls || card.cls === 'neutral') &&
      (card.rarity === 'common' || card.rarity === 'uncommon' || card.rarity === 'rare')
  );
  const chosen = [];
  const used = new Set();
  let guard = 0;
  while (chosen.length < n && guard++ < 200) {
    const available = pool.filter((card) => !used.has(card.id));
    if (available.length === 0) break;
    const card = rng.weighted(available, (cd) => rarityWeight(cd.rarity, act));
    used.add(card.id);
    chosen.push(card.id);
  }
  return chosen;
}

// rollRelic(rng, ownedIds, rarity?) -> relic id not already owned, or null
// when the pool is exhausted. Boss relics only roll when rarity==='boss'
// is requested explicitly.
export function rollRelic(rng, ownedIds, rarity) {
  const owned = new Set(ownedIds || []);
  let pool = (RELICS || []).filter((r) => !owned.has(r.id));
  if (rarity) {
    pool = pool.filter((r) => r.rarity === rarity);
  } else {
    pool = pool.filter((r) => r.rarity !== 'boss');
  }
  if (pool.length === 0) return null;
  const weights = { common: 55, uncommon: 30, rare: 15, boss: 10 };
  const relic = rng.weighted(pool, (r) => weights[r.rarity] || 10);
  return relic ? relic.id : null;
}

// rollPotion(rng) -> random potion id (null if no potion data).
export function rollPotion(rng) {
  if (!POTIONS || POTIONS.length === 0) return null;
  return rng.pick(POTIONS).id;
}

// combatGold(rng, tier, act) -> gold dropped by a fight of the given tier.
export function combatGold(rng, tier, act) {
  const a = act || 1;
  if (tier === 'boss') return rng.int(80, 120) + a * 10;
  if (tier === 'elite') return rng.int(30, 50) + a * 5;
  if (tier === 'treasure') return rng.int(25, 45) + a * 5;
  return rng.int(10, 20) + a * 3;
}

function jitter(rng, base) {
  return Math.max(1, Math.round(base * rng.int(90, 110) / 100));
}

// shopStock(rng, cls, act, ownedRelicIds) ->
//   {cards:[{id,price} x5], relics:[{id,price} x3], potions:[{id,price} x3],
//    removePrice}
// A shopDiscount relic among ownedRelicIds reduces every price.
export function shopStock(rng, cls, act, ownedRelicIds) {
  const owned = ownedRelicIds || [];
  let discountPct = 0;
  for (const id of owned) {
    const def = RELIC_BY_ID && RELIC_BY_ID[id];
    if (def && def.hook === 'shopDiscount') discountPct += def.value == null ? 20 : def.value;
  }
  const price = (base) => Math.max(1, Math.round(jitter(rng, base) * (100 - Math.min(90, discountPct)) / 100));

  const cardPrices = { common: 50, uncommon: 80, rare: 150 };
  const cardIds = rollCardChoices(rng, cls, act, 5);
  const byId = new Map((ALL_CARDS || []).map((card) => [card.id, card]));
  const cards = cardIds.map((id) => ({
    id,
    price: price(cardPrices[byId.get(id) ? byId.get(id).rarity : 'common'] || 50),
  }));

  const relicPrices = { common: 150, uncommon: 250, rare: 350, boss: 500 };
  const relics = [];
  const takenRelics = owned.slice();
  for (let i = 0; i < 3; i++) {
    const id = rollRelic(rng, takenRelics);
    if (!id) break;
    takenRelics.push(id);
    const def = RELIC_BY_ID && RELIC_BY_ID[id];
    relics.push({ id, price: price(relicPrices[def ? def.rarity : 'common'] || 150) });
  }

  const potions = [];
  for (let i = 0; i < 3; i++) {
    const id = rollPotion(rng);
    if (id) potions.push({ id, price: price(50) });
  }

  return { cards, relics, potions, removePrice: price(75) };
}
