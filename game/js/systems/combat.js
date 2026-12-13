// combat.js — turn-based card combat engine: energy, block, statuses, intents, relics, potions.
import { cardDef } from '../data/cards.js';
import { RELIC_BY_ID } from '../data/relics.js';
import { ENEMIES, ENEMY_BY_ID } from '../data/enemies.js';
import { POTION_BY_ID } from '../data/potions.js';

// ---------------------------------------------------------------- helpers
function relicDef(id) {
  if (!id) return null;
  if (typeof id === 'object') return id;
  return (RELIC_BY_ID && RELIC_BY_ID[id]) || null;
}

function relicIdsOf(list) {
  return (list || []).map((r) => (typeof r === 'object' ? r.id : r)).filter(Boolean);
}

// Sum of `value` over owned relics with the given hook (default value 1).
function hookSum(c, hook) {
  let total = 0;
  for (const id of c.relics) {
    const def = relicDef(id);
    if (def && def.hook === hook) total += def.value == null ? 1 : def.value;
  }
  return total;
}

function hasHook(c, hook) {
  return c.relics.some((id) => {
    const def = relicDef(id);
    return def && def.hook === hook;
  });
}

function log(events, text) {
  events.push({ kind: 'log', text });
}

function statusEv(events, target, text) {
  events.push({ kind: 'status', target, text });
}

function aliveEnemies(c) {
  return c.enemies.filter((e) => e.alive);
}

export function isWon(c) {
  return c.enemies.length > 0 && c.enemies.every((e) => !e.alive);
}

export function isLost(c) {
  return c.player.hp <= 0;
}

export function enemyIntent(e) {
  return e ? e.intent : null;
}

// ------------------------------------------------------------- enemy setup
function instantiateEnemy(c, def) {
  const hp = Array.isArray(def.hp) ? c.rng.int(def.hp[0], def.hp[1]) : def.hp || 10;
  const e = {
    defId: def.id,
    def,
    name: def.name,
    tier: def.tier || 'normal',
    act: def.act || 1,
    glyph: def.glyph,
    hue: def.hue,
    hp,
    maxHp: hp,
    block: 0,
    str: 0,
    weak: 0,
    vuln: 0,
    burn: 0,
    poison: 0,
    intent: null,
    alive: true,
    _history: [],
  };
  pickIntent(c, e);
  return e;
}

// Weighted intent choice; never the same move three times in a row.
function pickIntent(c, e) {
  const moves = (e.def && e.def.moves) || [];
  if (moves.length === 0) {
    e.intent = { name: 'Wait', kind: 'defend', block: 0, weight: 1, text: '' };
    return e.intent;
  }
  let pool = moves;
  const h = e._history;
  if (h.length >= 2 && h[h.length - 1] === h[h.length - 2] && moves.length > 1) {
    const filtered = moves.filter((m) => m.name !== h[h.length - 1]);
    if (filtered.length > 0) pool = filtered;
  }
  e.intent = c.rng.weighted(pool, (m) => (m.weight == null ? 1 : m.weight));
  return e.intent;
}

// ------------------------------------------------------------ damage core
// Apply damage to an enemy instance; block absorbs first. Returns hp lost.
function damageEnemy(c, events, e, raw, opts) {
  opts = opts || {};
  if (!e.alive || raw <= 0) return 0;
  let amount = raw;
  if (!opts.bypassBlock && e.block > 0) {
    const blocked = Math.min(e.block, amount);
    e.block -= blocked;
    amount -= blocked;
    events.push({ kind: 'hit', target: c.enemies.indexOf(e), n: amount, blocked });
  } else {
    events.push({ kind: 'hit', target: c.enemies.indexOf(e), n: amount, blocked: 0 });
  }
  e.hp -= amount;
  if (e.hp <= 0 && e.alive) {
    e.hp = 0;
    e.alive = false;
    log(events, e.name + ' is snuffed out.');
    const heal = hookSum(c, 'killHeal');
    if (heal > 0) healPlayer(c, events, heal);
    const gold = hookSum(c, 'killGold');
    if (gold > 0) {
      c.player.gold = (c.player.gold || 0) + gold;
      log(events, 'Relic: +' + gold + ' gold.');
    }
  }
  return amount;
}

// Apply damage to the player; block absorbs first unless bypassed.
function damagePlayer(c, events, raw, opts) {
  opts = opts || {};
  const p = c.player;
  if (p.hp <= 0 || raw <= 0) return 0;
  let amount = raw;
  if (!opts.bypassBlock && p.block > 0) {
    const blocked = Math.min(p.block, amount);
    p.block -= blocked;
    amount -= blocked;
    events.push({ kind: 'hit', target: 'player', n: amount, blocked });
  } else {
    events.push({ kind: 'hit', target: 'player', n: amount, blocked: 0 });
  }
  p.hp = Math.max(0, p.hp - amount);
  return amount;
}

function healPlayer(c, events, n) {
  const p = c.player;
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + n);
  const gained = p.hp - before;
  if (gained > 0) {
    events.push({ kind: 'heal', target: 'player', n: gained });
    log(events, 'You recover ' + gained + ' HP.');
  }
  return gained;
}

function gainBlock(c, events, n) {
  if (n <= 0) return 0;
  c.player.block += n;
  events.push({ kind: 'block', target: 'player', n });
  return n;
}

// Apply burn stacks to an enemy, honouring the burnBonus relic.
function applyBurn(c, events, e, stacks) {
  if (!e.alive || stacks <= 0) return;
  const total = stacks + hookSum(c, 'burnBonus');
  e.burn += total;
  statusEv(events, c.enemies.indexOf(e), 'Burn +' + total);
}

// Draw n cards, reshuffling the discard pile when the draw pile runs out.
function drawCards(c, events, n) {
  const p = c.player;
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (p.drawPile.length === 0) {
      if (p.discardPile.length === 0) break;
      p.drawPile = c.rng.shuffle(p.discardPile.slice());
      p.discardPile = [];
      log(events, 'Discard pile reshuffled into the deck.');
    }
    p.hand.push(p.drawPile.pop());
    drawn++;
  }
  return drawn;
}

// Burn/poison tick at the start of the owner's turn, then decrement by 1.
// Status damage bypasses block.
function tickStatusesPlayer(c, events) {
  const p = c.player;
  if (p.burn > 0) {
    log(events, 'Burn sears you for ' + p.burn + '.');
    damagePlayer(c, events, p.burn, { bypassBlock: true });
    p.burn = Math.max(0, p.burn - 1);
  }
  if (p.poison > 0 && p.hp > 0) {
    log(events, 'Poison courses through you for ' + p.poison + '.');
    damagePlayer(c, events, p.poison, { bypassBlock: true });
    p.poison = Math.max(0, p.poison - 1);
  }
}

function tickStatusesEnemy(c, events, e) {
  if (e.burn > 0 && e.alive) {
    log(events, e.name + ' burns for ' + e.burn + '.');
    damageEnemy(c, events, e, e.burn, { bypassBlock: true });
    e.burn = Math.max(0, e.burn - 1);
  }
  if (e.poison > 0 && e.alive) {
    log(events, e.name + ' suffers ' + e.poison + ' poison.');
    damageEnemy(c, events, e, e.poison, { bypassBlock: true });
    e.poison = Math.max(0, e.poison - 1);
  }
}

// ------------------------------------------------------------- createCombat
// createCombat({player, enemies, rng, relics})
//   player: contract shape; deck is the master deck of {id,up,uid} cardInsts.
//           Combat-only fields (str/dex/block/statuses) are reset here and
//           hp/gold are mutated in place so the run state can read them back.
//   enemies: array of enemy DEF objects (ids also accepted).
//   relics: array of relic ids (defaults to player.relics).
// The first player turn is started immediately; calling startTurn again
// while the player phase is already running is a harmless no-op.
export function createCombat(opts) {
  const player = opts.player;
  const rng = opts.rng;
  const c = {
    player,
    rng,
    enemies: [],
    relics: relicIdsOf(opts.relics || player.relics),
    turn: 0,
    phase: 'init',
    powers: { turnBlock: 0, turnDraw: 0, turnEnergy: 0, burnOnHit: 0 },
    events: [],
    cardsPlayedTotal: 0,
    cardsPlayedThisTurn: 0,
    firstAttackUsed: false,
    lowHpStrApplied: false,
    over: false,
    won: false,
    maxEnergy: player.maxEnergy || 3,
    bonusDraw: 0,
    _vulnGrace: false,
  };
  player.relics = c.relics.slice();

  // Reset combat-only player fields.
  player.block = 0;
  player.str = 0;
  player.dex = 0;
  player.weak = 0;
  player.vuln = 0;
  player.burn = 0;
  player.poison = 0;
  player.hand = [];
  player.discardPile = [];
  player.exhaustPile = [];
  player.drawPile = rng.shuffle((player.deck || []).slice());
  if (player.gold == null) player.gold = 0;
  if (!player.potions) player.potions = [];

  for (const entry of opts.enemies || []) {
    const def = typeof entry === 'string' ? ENEMY_BY_ID[entry] : entry;
    if (def) c.enemies.push(instantiateEnemy(c, def));
  }

  const events = [];
  // Combat-start relic hooks.
  const startBlock = hookSum(c, 'combatStartBlock');
  if (startBlock > 0) {
    gainBlock(c, events, startBlock);
    log(events, 'Relic: gain ' + startBlock + ' Block.');
  }
  const startStr = hookSum(c, 'combatStartStr');
  if (startStr > 0) {
    player.str += startStr;
    log(events, 'Relic: gain ' + startStr + ' Strength.');
  }
  c.maxEnergy += hookSum(c, 'energyEveryTurn');
  c.bonusDraw += hookSum(c, 'drawEveryTurn');
  c._startDraw = hookSum(c, 'combatStartDraw');
  c._startEnergy = hookSum(c, 'combatStartEnergy');
  checkLowHpStr(c, events);

  c.events.push.apply(c.events, events);
  const turnEvents = startTurn(c).events;
  return Object.assign(c, { startEvents: events.concat(turnEvents) });
}

function checkLowHpStr(c, events) {
  if (c.lowHpStrApplied) return;
  const bonus = hookSum(c, 'lowHpStr');
  if (bonus > 0 && c.player.hp <= c.player.maxHp / 2) {
    c.player.str += bonus;
    c.lowHpStrApplied = true;
    log(events, 'Relic: low HP — gain ' + bonus + ' Strength.');
    statusEv(events, 'player', 'Strength +' + bonus);
  }
}

// ---------------------------------------------------------------- startTurn
export function startTurn(c) {
  if (c.phase === 'player' || c.over) return { ok: true, events: [] };
  const p = c.player;
  const events = [];
  c.turn += 1;
  c.phase = 'player';
  c.cardsPlayedThisTurn = 0;

  // Block resets, unless a blockRetain relic keeps a percentage.
  // Turn 1 keeps combat-start block.
  if (c.turn > 1) {
    const retainPct = hookSum(c, 'blockRetain');
    p.block = retainPct > 0 ? Math.floor((p.block * Math.min(100, retainPct)) / 100) : 0;
  }

  tickStatusesPlayer(c, events);
  if (isLost(c)) {
    c.over = true;
    log(events, 'The lantern goes dark...');
    c.events.push.apply(c.events, events);
    return { ok: true, events };
  }
  checkLowHpStr(c, events);

  // Energy refill (+ persistent power / first-turn relic energy).
  p.energy = c.maxEnergy + c.powers.turnEnergy + (c.turn === 1 ? c._startEnergy || 0 : 0);
  p.maxEnergyDisplay = p.energy;

  // Turn-start block: relic + power.
  const turnBlock = hookSum(c, 'turnStartBlock') + c.powers.turnBlock;
  if (turnBlock > 0) gainBlock(c, events, turnBlock);

  // Draw: 5 base + relic/power bonuses. Innate cards come first on turn 1.
  let drawCount = 5 + c.bonusDraw + c.powers.turnDraw + (c.turn === 1 ? c._startDraw || 0 : 0);
  if (c.turn === 1) {
    const innate = [];
    p.drawPile = p.drawPile.filter((inst) => {
      const def = cardDef(inst.id);
      const fx = def ? (inst.up && def.upFx ? def.upFx : def.fx) || {} : {};
      if (fx.innate) { innate.push(inst); return false; }
      return true;
    });
    for (const inst of innate) p.hand.push(inst);
    drawCount = Math.max(0, drawCount - innate.length);
  }
  drawCards(c, events, drawCount);

  log(events, '— Turn ' + c.turn + ' —');
  c.events.push.apply(c.events, events);
  return { ok: true, events };
}

// ----------------------------------------------------------------- playCard
// playCard(c, handIdx, targetIdx) -> {ok, events, reason?}
// X-cost cards (cost -1) spend all remaining energy; dmg/block/draw scale
// per energy spent. Curses (cost -2) are unplayable.
export function playCard(c, handIdx, targetIdx) {
  const p = c.player;
  const events = [];
  if (c.over || isWon(c) || isLost(c)) return { ok: false, events, reason: 'combat-over' };
  const inst = p.hand[handIdx];
  if (!inst) return { ok: false, events, reason: 'no-card' };
  const def = cardDef(inst.id);
  if (!def) return { ok: false, events, reason: 'unknown-card' };
  const fx = (inst.up && def.upFx ? def.upFx : def.fx) || {};
  const cost = def.cost == null ? 0 : def.cost;
  if (cost === -2) return { ok: false, events, reason: 'unplayable' };

  let spent = 0;
  if (cost === -1) {
    spent = p.energy;
  } else {
    if (p.energy < cost) return { ok: false, events, reason: 'not-enough-energy' };
    spent = cost;
  }

  // Resolve target for single-enemy cards.
  let target = null;
  if (def.target === 'enemy') {
    if (targetIdx != null && c.enemies[targetIdx] && c.enemies[targetIdx].alive) {
      target = c.enemies[targetIdx];
    } else if (targetIdx != null && c.enemies[targetIdx] && !c.enemies[targetIdx].alive) {
      return { ok: false, events, reason: 'target-dead' };
    } else {
      target = aliveEnemies(c)[0] || null;
    }
    if (!target) return { ok: false, events, reason: 'no-target' };
  }

  p.energy -= spent;
  p.hand.splice(handIdx, 1);
  c.cardsPlayedTotal += 1;
  c.cardsPlayedThisTurn += 1;
  log(events, 'You play ' + def.name + (inst.up ? '+' : '') + '.');

  const isX = cost === -1;
  const scale = isX ? spent : 1;

  // Persistent power effects.
  if (fx.turnBlock) c.powers.turnBlock += fx.turnBlock;
  if (fx.turnDraw) c.powers.turnDraw += fx.turnDraw;
  if (fx.turnEnergy) c.powers.turnEnergy += fx.turnEnergy;
  if (fx.burnOnHit) c.powers.burnOnHit += fx.burnOnHit;
  if (def.type === 'power') {
    const parts = [];
    if (fx.turnBlock) parts.push(fx.turnBlock + ' Block each turn');
    if (fx.turnDraw) parts.push('draw +' + fx.turnDraw + ' each turn');
    if (fx.turnEnergy) parts.push('+' + fx.turnEnergy + ' Energy each turn');
    if (fx.burnOnHit) parts.push('attacks apply ' + fx.burnOnHit + ' Burn');
    if (parts.length) statusEv(events, 'player', parts.join(', '));
  }

  // Immediate self effects.
  if (fx.str) { p.str += fx.str; statusEv(events, 'player', 'Strength +' + fx.str); }
  if (fx.dex) { p.dex += fx.dex; statusEv(events, 'player', 'Dexterity +' + fx.dex); }
  if (fx.selfDmg) {
    log(events, 'You pay ' + fx.selfDmg + ' HP.');
    damagePlayer(c, events, fx.selfDmg, { bypassBlock: true });
  }
  if (fx.block || fx.blockPerCard) {
    let block = (fx.block || 0) * scale;
    if (fx.blockPerCard) block += p.hand.length * 2;
    block = Math.max(0, block + p.dex);
    if (block > 0) gainBlock(c, events, block);
  }
  if (fx.energy) p.energy += fx.energy;
  if (fx.heal) healPlayer(c, events, fx.heal);
  if (fx.gold) {
    p.gold += fx.gold;
    log(events, 'Gain ' + fx.gold + ' gold.');
  }
  if (fx.maxHp) {
    p.maxHp += fx.maxHp;
    p.hp += fx.maxHp;
    events.push({ kind: 'heal', target: 'player', n: fx.maxHp });
    log(events, 'Max HP +' + fx.maxHp + '.');
  }
  if (fx.removeDebuff) {
    p.weak = 0; p.vuln = 0; p.burn = 0; p.poison = 0;
    statusEv(events, 'player', 'Debuffs cleansed');
    log(events, 'Your afflictions burn away.');
  }
  if (fx.discardDraw) {
    const discarded = p.hand.length;
    for (const card of p.hand) p.discardPile.push(card);
    p.hand = [];
    log(events, 'Discard ' + discarded + ', draw ' + (discarded + 1) + '.');
    drawCards(c, events, discarded + 1);
  }
  if (fx.draw) drawCards(c, events, fx.draw * scale);

  // Offensive effects. Damage first, then statuses, so a card does not
  // benefit from its own Vulnerable.
  const targets = def.target === 'all' ? aliveEnemies(c) : target ? [target] : [];
  if (fx.dmg != null && targets.length > 0) {
    const hits = fx.hits || 1;
    let firstAttackBonus = 0;
    if (def.type === 'attack' && !c.firstAttackUsed) {
      firstAttackBonus = hookSum(c, 'firstAttackBonus');
      c.firstAttackUsed = true;
    }
    for (const e of targets) {
      if (!e.alive) continue;
      let base = fx.dmg * scale + firstAttackBonus;
      if (fx.dmgPerBlock) base += p.block;
      if (fx.dmgPerBurn) base += e.burn * 2;
      for (let h = 0; h < hits; h++) {
        if (!e.alive) break;
        let dmg = base + p.str;
        if (p.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
        dmg = Math.max(0, dmg);
        log(events, def.name + ' hits ' + e.name + ' for ' + dmg + '.');
        damageEnemy(c, events, e, dmg);
        if (e.alive && c.powers.burnOnHit > 0 && def.type === 'attack') {
          applyBurn(c, events, e, c.powers.burnOnHit);
        }
      }
    }
  }
  for (const e of targets) {
    if (!e.alive) continue;
    const idx = c.enemies.indexOf(e);
    if (fx.weak) { e.weak += fx.weak; statusEv(events, idx, 'Weak +' + fx.weak); }
    if (fx.vuln) { e.vuln += fx.vuln; statusEv(events, idx, 'Vulnerable +' + fx.vuln); }
    if (fx.burn) applyBurn(c, events, e, fx.burn);
    if (fx.poison) { e.poison += fx.poison; statusEv(events, idx, 'Poison +' + fx.poison); }
  }
  if (fx.aoeBurn) {
    for (const e of aliveEnemies(c)) applyBurn(c, events, e, fx.aoeBurn);
  }

  // Card-played relic: every nth card grants 4 Block.
  for (const id of c.relics) {
    const rdef = relicDef(id);
    if (rdef && rdef.hook === 'cardPlayedBlockEvery') {
      const nth = rdef.value == null ? 3 : rdef.value;
      if (nth > 0 && c.cardsPlayedTotal % nth === 0) {
        gainBlock(c, events, 4);
        log(events, 'Relic: gain 4 Block.');
      }
    }
  }

  // Where does the card go? Powers and exhaust cards leave the deck cycle.
  if (def.type === 'power' || fx.exhaust) p.exhaustPile.push(inst);
  else p.discardPile.push(inst);

  if (isWon(c)) {
    c.over = true;
    c.won = true;
    log(events, 'Victory — the light holds.');
  }
  if (isLost(c)) {
    c.over = true;
    log(events, 'The lantern goes dark...');
  }
  c.events.push.apply(c.events, events);
  return { ok: true, events };
}

// ------------------------------------------------------------------ potions
// usePotion(c, potionId, targetIdx) -> {ok, events}
// fx.dmg hits ALL enemies (flat, Vulnerable applies, Strength does not).
// Debuff fx (weak/vuln/burn/poison/aoeBurn) apply to all enemies; the rest
// is self. Removes the potion from player.potions if it is found there
// (ids or {id} objects); if not found the coordinator owns the inventory
// and the potion still applies.
export function usePotion(c, potionId, targetIdx) {
  const p = c.player;
  const events = [];
  if (c.over || isWon(c) || isLost(c)) return { ok: false, events, reason: 'combat-over' };
  const def = typeof potionId === 'object' ? potionId : POTION_BY_ID && POTION_BY_ID[potionId];
  if (!def) return { ok: false, events, reason: 'unknown-potion' };
  const fx = def.fx || {};

  const invIdx = (p.potions || []).findIndex(
    (it) => it === def.id || (it && typeof it === 'object' && it.id === def.id)
  );
  if (invIdx >= 0) p.potions.splice(invIdx, 1);

  log(events, 'You use ' + def.name + '.');
  if (fx.dmg) {
    for (const e of aliveEnemies(c)) {
      let dmg = fx.dmg;
      if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
      log(events, def.name + ' hits ' + e.name + ' for ' + dmg + '.');
      damageEnemy(c, events, e, dmg);
    }
  }
  for (const e of aliveEnemies(c)) {
    const idx = c.enemies.indexOf(e);
    if (fx.weak) { e.weak += fx.weak; statusEv(events, idx, 'Weak +' + fx.weak); }
    if (fx.vuln) { e.vuln += fx.vuln; statusEv(events, idx, 'Vulnerable +' + fx.vuln); }
    if (fx.burn) applyBurn(c, events, e, fx.burn);
    if (fx.poison) { e.poison += fx.poison; statusEv(events, idx, 'Poison +' + fx.poison); }
  }
  if (fx.aoeBurn) for (const e of aliveEnemies(c)) applyBurn(c, events, e, fx.aoeBurn);
  if (fx.block) gainBlock(c, events, Math.max(0, fx.block + p.dex));
  if (fx.heal) healPlayer(c, events, fx.heal);
  if (fx.energy) p.energy += fx.energy;
  if (fx.draw) drawCards(c, events, fx.draw);
  if (fx.str) { p.str += fx.str; statusEv(events, 'player', 'Strength +' + fx.str); }
  if (fx.dex) { p.dex += fx.dex; statusEv(events, 'player', 'Dexterity +' + fx.dex); }
  if (fx.gold) p.gold += fx.gold;
  if (fx.maxHp) { p.maxHp += fx.maxHp; p.hp += fx.maxHp; }
  if (fx.removeDebuff) {
    p.weak = 0; p.vuln = 0; p.burn = 0; p.poison = 0;
    statusEv(events, 'player', 'Debuffs cleansed');
  }

  if (isWon(c)) { c.over = true; c.won = true; log(events, 'Victory — the light holds.'); }
  if (isLost(c)) { c.over = true; log(events, 'The lantern goes dark...'); }
  c.events.push.apply(c.events, events);
  return { ok: true, events };
}

// ------------------------------------------------------------------ endTurn
// Discard non-retain hand (ethereal exhausts), enemies act in order, then
// the next player turn starts. Returns {ok, events} covering both phases.
export function endTurn(c) {
  const p = c.player;
  const events = [];
  if (c.over || c.phase !== 'player') return { ok: false, events, reason: 'not-player-turn' };
  c.phase = 'enemy';

  const kept = [];
  for (const inst of p.hand) {
    const def = cardDef(inst.id);
    const fx = def ? (inst.up && def.upFx ? def.upFx : def.fx) || {} : {};
    if (fx.ethereal) {
      p.exhaustPile.push(inst);
      log(events, (def ? def.name : inst.id) + ' flickers out (Ethereal).');
    } else if (fx.retain) {
      kept.push(inst);
    } else {
      p.discardPile.push(inst);
    }
  }
  p.hand = kept;

  // Player Weak expires after the player's turn; enemy Vulnerable expires
  // after the player's turn too (it boosted this turn's attacks).
  if (p.weak > 0) p.weak -= 1;
  for (const e of c.enemies) if (e.vuln > 0) e.vuln -= 1;

  // Enemies act in order (snapshot: summons join next round).
  const actors = c.enemies.slice();
  for (const e of actors) {
    if (isLost(c)) break;
    if (!e.alive) continue;
    e.block = 0; // enemy block lasts through the player turn only
    tickStatusesEnemy(c, events, e);
    if (!e.alive) continue;
    enemyAct(c, events, e);
    e._history.push(e.intent ? e.intent.name : '');
    if (e._history.length > 4) e._history.shift();
  }

  // Enemy Weak expires after the enemy phase (it weakened their attacks).
  for (const e of c.enemies) if (e.weak > 0) e.weak -= 1;
  // Player Vulnerable expires after the enemy phase, but not in the same
  // phase it was applied — a 1-turn Vulnerable must threaten one attack.
  if (p.vuln > 0) {
    if (c._vulnGrace) c._vulnGrace = false;
    else p.vuln -= 1;
  }

  // Fresh intents for the coming round.
  for (const e of c.enemies) {
    if (e.alive && !e._justSummoned) pickIntent(c, e);
    e._justSummoned = false;
  }

  if (isWon(c)) {
    c.over = true;
    c.won = true;
    log(events, 'Victory — the light holds.');
    c.events.push.apply(c.events, events);
    return { ok: true, events };
  }
  if (isLost(c)) {
    c.over = true;
    log(events, 'The lantern goes dark...');
    c.events.push.apply(c.events, events);
    return { ok: true, events };
  }

  c.events.push.apply(c.events, events);
  const next = startTurn(c);
  return { ok: true, events: events.concat(next.events) };
}

// Execute one enemy's intent move. Fields are applied generically so data
// can combine e.g. attack + weak, or defend + str, in a single move.
function enemyAct(c, events, e) {
  const p = c.player;
  const move = e.intent || { name: 'Wait', kind: 'defend' };
  log(events, e.name + ' uses ' + move.name + (move.text ? ' — ' + move.text : '.'));

  if (move.kind === 'summon') {
    summon(c, events, e);
  }
  if (move.kind === 'charge') {
    const gain = move.str == null ? 3 : move.str;
    e.str += gain;
    statusEv(events, c.enemies.indexOf(e), 'Strength +' + gain);
    log(events, e.name + ' is gathering power...');
  } else if (move.str) {
    e.str += move.str;
    statusEv(events, c.enemies.indexOf(e), 'Strength +' + move.str);
  }
  if (move.block) {
    e.block += move.block;
    events.push({ kind: 'block', target: c.enemies.indexOf(e), n: move.block });
  }
  if (move.heal) {
    const before = e.hp;
    e.hp = Math.min(e.maxHp, e.hp + move.heal);
    if (e.hp > before) events.push({ kind: 'heal', target: c.enemies.indexOf(e), n: e.hp - before });
  }
  if (move.dmg) {
    const hits = move.hits || 1;
    for (let h = 0; h < hits; h++) {
      if (p.hp <= 0) break;
      let dmg = move.dmg + e.str;
      if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
      if (p.vuln > 0) dmg = Math.floor(dmg * 1.5);
      dmg = Math.max(0, dmg);
      log(events, e.name + ' hits you for ' + dmg + '.');
      damagePlayer(c, events, dmg);
    }
  }
  if (p.hp > 0) {
    if (move.weak) { p.weak += move.weak; statusEv(events, 'player', 'Weak +' + move.weak); }
    if (move.vuln) {
      p.vuln += move.vuln;
      c._vulnGrace = true;
      statusEv(events, 'player', 'Vulnerable +' + move.vuln);
    }
    if (move.burn) { p.burn += move.burn; statusEv(events, 'player', 'Burn +' + move.burn); }
    if (move.poison) { p.poison += move.poison; statusEv(events, 'player', 'Poison +' + move.poison); }
  }
  checkLowHpStr(c, events);
}

// Summon a copy of the weakest normal enemy of the same act, if fewer than
// 3 enemies are alive; the field is capped at 4 living enemies.
function summon(c, events, summoner) {
  const alive = aliveEnemies(c).length;
  if (alive >= 3 || alive >= 4) {
    log(events, summoner.name + ' calls out, but nothing answers.');
    return;
  }
  const act = summoner.act || 1;
  const normals = (ENEMIES || []).filter((d) => d.tier === 'normal' && d.act === act);
  const pool = normals.length > 0 ? normals : (ENEMIES || []).filter((d) => d.tier === 'normal');
  if (pool.length === 0) return;
  const weakest = pool.slice().sort((a, b) => {
    const ah = Array.isArray(a.hp) ? a.hp[0] : a.hp;
    const bh = Array.isArray(b.hp) ? b.hp[0] : b.hp;
    return ah - bh;
  })[0];
  const spawned = instantiateEnemy(c, weakest);
  spawned._justSummoned = true;
  c.enemies.push(spawned);
  log(events, summoner.name + ' summons ' + spawned.name + '!');
  statusEv(events, c.enemies.indexOf(spawned), 'Summoned');
}
