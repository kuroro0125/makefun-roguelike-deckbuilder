// Run state: creation, save/load, scoring. One run = one climb of the Spire.
import { makeRng } from './systems/rng.js';
import { genMap } from './systems/mapgen.js';
import { CLASS_BY_ID } from './data/classes.js';
import { RELIC_BY_ID } from './data/relics.js';
import { POTIONS } from './data/potions.js';

let uidCounter = 1;
export function cardInst(id, up = false) {
  return { id, up, uid: uidCounter++ };
}

export function newRun(clsId, seed, opts = {}) {
  const cls = CLASS_BY_ID[clsId];
  const rng = makeRng(seed);
  const player = {
    cls: clsId, hp: cls.hp, maxHp: cls.hp, gold: cls.gold,
    energy: cls.energy, maxEnergy: cls.energy,
    block: 0, str: 0, dex: 0, weak: 0, vuln: 0, burn: 0, poison: 0,
    deck: cls.deck.map((id) => cardInst(id)),
    hand: [], drawPile: [], discardPile: [], exhaustPile: [],
    potions: [rng.pick(POTIONS).id], potionSlots: 3, relics: [cls.relic],
  };
  const startRelic = RELIC_BY_ID[cls.relic];
  if (startRelic && startRelic.hook === 'maxHp') {
    player.maxHp += startRelic.value; player.hp += startRelic.value;
  }
  if (startRelic && startRelic.hook === 'startGold') player.gold += startRelic.value;
  if (startRelic && startRelic.hook === 'potionSlot') player.potionSlots += startRelic.value;
  const run = {
    cls: clsId, seed, daily: !!opts.daily, ascension: opts.ascension || 0,
    act: 1, floor: 0, player, rng,
    map: genMap(rng, 1), pos: null, visited: [],
    kills: 0, elites: 0, cardsPlayed: 0, turns: 0, score: 0,
    startedAt: Date.now(), over: false, won: false,
  };
  return run;
}

export function nextAct(run) {
  run.act += 1;
  run.map = genMap(run.rng, run.act);
  run.pos = null;
  run.visited = [];
  // A breath between acts: heal 35% of max HP.
  const heal = Math.floor(run.player.maxHp * 0.35);
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + heal);
  return heal;
}

export function computeScore(run) {
  const p = run.player;
  let s = run.floor * 120 + run.kills * 45 + run.elites * 160;
  s += (run.act - 1) * 900;
  s += p.deck.length * 12 + p.relics.length * 90 + p.gold;
  s += Math.max(0, p.hp) * 4;
  if (run.won) s += 2500 + p.hp * 10;
  s += run.ascension * 300;
  run.score = s;
  return s;
}

const SAVE_KEY = 'lanternfall-run';
export function saveRun(run) {
  try {
    const { rng, ...rest } = run;
    localStorage.setItem(SAVE_KEY, JSON.stringify(rest));
  } catch { /* storage unavailable: run continues unsaved */ }
}
export function loadRun() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const run = JSON.parse(raw);
    if (!run || run.over) return null;
    run.rng = makeRng(run.seed + ':f' + run.floor + ':a' + run.act);
    uidCounter = 10000 + run.player.deck.length;
    return run;
  } catch { return null; }
}
export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}

const LEDGER_KEY = 'lanternfall-ledger';
export function loadLedger() {
  try { return JSON.parse(localStorage.getItem(LEDGER_KEY) || '[]'); }
  catch { return []; }
}
export function recordRun(run, shards) {
  try {
    const ledger = loadLedger();
    ledger.unshift({
      cls: run.cls, act: run.act, floor: run.floor, score: run.score,
      won: run.won, daily: run.daily, ascension: run.ascension,
      shards, date: new Date().toISOString().slice(0, 10),
    });
    localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger.slice(0, 30)));
  } catch { /* ignore */ }
}
