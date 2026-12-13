// meta.js — Ember Shard meta-progression: unlock catalogue, persistence, run awards.

const STORAGE_KEY = 'lanternfall-meta';

// Unlock catalogue. applyUnlocks() below defines what each id does:
//   start_gold_1/2  +50 / +75 starting gold (stack)
//   start_hp_1/2    +8 / +10 max HP (and current HP) at run start (stack)
//   potion_slot_1   +1 potion slot (player.potionSlots, base 2)
//   start_potion    flag player.startPotion — coordinator grants a random potion
//   relic_choice    flag player.relicChoice — coordinator offers a starting relic pick
//   upgrade_card    flag player.upgradeStartCard — one starting card begins upgraded
//   extra_energy    +1 max energy every combat
//   ascension       flag player.ascensionUnlocked — ascension levels selectable
export const META_UNLOCKS = [
  { id: 'start_gold_1', name: 'Ember Purse', cost: 30, desc: 'Start each run with +50 gold.' },
  { id: 'start_hp_1', name: 'Sturdy Wick', cost: 40, desc: 'Start each run with +8 max HP.' },
  { id: 'potion_slot_1', name: 'Second Flask', cost: 60, desc: 'Carry one extra potion.' },
  { id: 'start_potion', name: 'Kindled Flask', cost: 70, desc: 'Start each run with a random potion.' },
  { id: 'relic_choice', name: "Keeper's Charm", cost: 100, desc: 'Choose a starting relic at the spire gate.' },
  { id: 'start_gold_2', name: 'Deep Pockets', cost: 110, desc: 'Start each run with +75 more gold.' },
  { id: 'start_hp_2', name: 'Iron Lantern', cost: 120, desc: 'Start each run with +10 more max HP.' },
  { id: 'upgrade_card', name: 'Bright Memory', cost: 150, desc: 'One starting card begins upgraded.' },
  { id: 'extra_energy', name: 'Second Flame', cost: 250, desc: '+1 Energy every turn.' },
  { id: 'ascension', name: 'The Long Dark', cost: 80, desc: 'Unlock Ascension levels for harder climbs.' },
];

export function defaultMeta() {
  return { shards: 0, unlocked: [], runs: 0, wins: 0, bestFloor: 0, ascension: 0 };
}

// loadMeta() -> meta object; node-safe and corruption-safe.
export function loadMeta() {
  try {
    if (typeof localStorage === 'undefined') return defaultMeta();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultMeta();
    const parsed = JSON.parse(raw);
    return Object.assign(defaultMeta(), parsed);
  } catch (err) {
    return defaultMeta();
  }
}

// saveMeta(m) -> true on success, false when storage is unavailable.
export function saveMeta(m) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(m));
    return true;
  } catch (err) {
    return false;
  }
}

// awardShards(run) -> Ember Shards earned by a finished run.
// run: {won, floor, act, elitesKilled, bossesKilled, ascension}
// Formula: floor*2 + (act-1)*15 + elites*6 + bosses*20 + win 60,
// scaled +10% per ascension level. Pure calculation, mutates nothing.
export function awardShards(run) {
  const r = run || {};
  const floor = r.floor || 0;
  const act = r.act || 1;
  let shards =
    floor * 2 +
    Math.max(0, act - 1) * 15 +
    (r.elitesKilled || 0) * 6 +
    (r.bossesKilled || 0) * 20 +
    (r.won ? 60 : 0);
  const asc = r.ascension || 0;
  if (asc > 0) shards = Math.round(shards * (1 + asc * 0.1));
  return Math.max(0, Math.round(shards));
}

// buyUnlock(meta, id) -> {ok, reason?}; spends shards and records the unlock.
export function buyUnlock(meta, id) {
  const def = META_UNLOCKS.find((u) => u.id === id);
  if (!def) return { ok: false, reason: 'unknown-unlock' };
  if (!meta.unlocked) meta.unlocked = [];
  if (meta.unlocked.includes(id)) return { ok: false, reason: 'already-owned' };
  if ((meta.shards || 0) < def.cost) return { ok: false, reason: 'not-enough-shards' };
  meta.shards -= def.cost;
  meta.unlocked.push(id);
  return { ok: true };
}

// applyUnlocks(player, meta) — mutate a fresh run's starting player stats
// according to owned unlocks. Flag-style unlocks set fields the coordinator
// acts on (startPotion / relicChoice / upgradeStartCard / ascensionUnlocked).
export function applyUnlocks(player, meta) {
  const owned = new Set((meta && meta.unlocked) || []);
  if (player.potionSlots == null) player.potionSlots = 2;
  if (owned.has('start_gold_1')) player.gold = (player.gold || 0) + 50;
  if (owned.has('start_gold_2')) player.gold = (player.gold || 0) + 75;
  if (owned.has('start_hp_1')) { player.maxHp += 8; player.hp += 8; }
  if (owned.has('start_hp_2')) { player.maxHp += 10; player.hp += 10; }
  if (owned.has('potion_slot_1')) player.potionSlots += 1;
  if (owned.has('start_potion')) player.startPotion = true;
  if (owned.has('relic_choice')) player.relicChoice = true;
  if (owned.has('upgrade_card')) player.upgradeStartCard = true;
  if (owned.has('extra_energy')) {
    player.maxEnergy = (player.maxEnergy || 3) + 1;
    player.energy = (player.energy || 0) + 1;
  }
  if (owned.has('ascension')) player.ascensionUnlocked = true;
  return player;
}
