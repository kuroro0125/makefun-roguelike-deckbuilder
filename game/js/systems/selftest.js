// selftest.js — pure-logic self tests for rng, mapgen, combat, rewards and meta (no DOM).
import { makeRng, hashSeed, dailySeed } from './rng.js';
import { genMap, reachableFrom } from './mapgen.js';
import { createCombat, startTurn, playCard, endTurn, enemyIntent, isWon, isLost, usePotion } from './combat.js';
import { rollCardChoices, rollRelic, rollPotion, combatGold, shopStock } from './rewards.js';
import { META_UNLOCKS, loadMeta, saveMeta, awardShards, applyUnlocks, buyUnlock } from './meta.js';
import { ALL_CARDS, cardDef } from '../data/cards.js';
import { ENEMIES } from '../data/enemies.js';
import { RELICS } from '../data/relics.js';
import { POTIONS } from '../data/potions.js';
import { CLASSES } from '../data/classes.js';

let uidCounter = 1;
function inst(id, up) {
  return { id, up: !!up, uid: uidCounter++ };
}

function makePlayer(deckIds, extra) {
  return Object.assign(
    {
      hp: 80, maxHp: 80, energy: 3, maxEnergy: 3, block: 0, str: 0, dex: 0,
      weak: 0, vuln: 0, burn: 0, poison: 0,
      deck: deckIds.map((id) => inst(id)),
      hand: [], drawPile: [], discardPile: [], exhaustPile: [],
      potions: [], relics: [], gold: 99,
    },
    extra || {}
  );
}

// Harmless synthetic enemy defs so combat tests do not depend on balance data.
function dummyDef(moves, hp) {
  return {
    id: 'test_dummy', name: 'Test Dummy', tier: 'normal', act: 1,
    hp: [hp || 60, hp || 60], glyph: '◇', hue: 0, desc: 'test',
    moves: moves || [{ name: 'Tap', kind: 'attack', dmg: 6, hits: 1, weight: 1, text: '' }],
  };
}

function findCard(pred) {
  return (ALL_CARDS || []).find(pred);
}

function repeat(id, n) {
  return Array.from({ length: n }, () => id);
}

// runSelfTests() -> [{name, ok, detail}] — every test is isolated in try/catch.
export function runSelfTests() {
  const results = [];
  const test = (name, fn) => {
    try {
      const detail = fn();
      results.push({ name, ok: true, detail: detail == null ? '' : String(detail) });
    } catch (err) {
      results.push({ name, ok: false, detail: String(err && err.message ? err.message : err) });
    }
  };
  const assert = (cond, msg) => { if (!cond) throw new Error(msg || 'assertion failed'); };

  // ---- rng
  test('rng determinism', () => {
    const a = makeRng('lantern');
    const b = makeRng('lantern');
    const seqA = [a.next(), a.int(1, 100), a.pick(['x', 'y', 'z']), a.next()];
    const seqB = [b.next(), b.int(1, 100), b.pick(['x', 'y', 'z']), b.next()];
    assert(JSON.stringify(seqA) === JSON.stringify(seqB), 'same seed, different sequence');
    assert(hashSeed('lantern') === hashSeed('lantern'), 'hashSeed unstable');
    return seqA.join(',');
  });

  test('rng int bounds and chance', () => {
    const rng = makeRng('bounds');
    for (let i = 0; i < 500; i++) {
      const v = rng.int(3, 7);
      assert(v >= 3 && v <= 7 && Number.isInteger(v), 'int out of bounds: ' + v);
    }
    assert(rng.chance(1) === true && rng.chance(0) === false, 'chance extremes wrong');
    return '500 rolls in [3,7]';
  });

  test('rng shuffle and weighted', () => {
    const rng = makeRng('shuffle');
    const arr = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = rng.shuffle(arr.slice());
    assert(out.slice().sort((x, y) => x - y).join() === '1,2,3,4,5,6,7,8', 'shuffle lost elements');
    const heavy = makeRng('weighted').weighted(['a', 'b'], (x) => (x === 'b' ? 100000 : 1));
    assert(heavy === 'b', 'weighted ignored weights');
    return out.join(',');
  });

  test('daily seed stable', () => {
    assert(dailySeed('2026-12-13') === dailySeed('2026-12-13'), 'daily seed unstable');
    assert(dailySeed('2026-12-13') !== dailySeed('2026-12-14'), 'daily seeds collide');
    return dailySeed('2026-12-13');
  });

  // ---- mapgen
  test('map shape and fixed rows', () => {
    const map = genMap(makeRng('map1'), 1);
    assert(map.rows === 15, 'rows !== 15');
    const boss = map.nodes.find((n) => n.id === map.bossId);
    assert(boss && boss.row === 14 && boss.type === 'boss', 'boss node wrong');
    assert(map.nodes.filter((n) => n.row === 14).length === 1, 'row14 must be single boss');
    for (const n of map.nodes) {
      if (n.row === 0) assert(n.type === 'combat', 'row0 not combat');
      if (n.row === 8) assert(n.type === 'treasure', 'row8 not treasure');
      if (n.row === 13) assert(n.type === 'rest', 'row13 not rest');
      if (n.row < 4) assert(!['elite', 'shop', 'rest'].includes(n.type), 'early ' + n.type);
      if (n.row < 14) assert(n.next.length > 0, 'dead-end node ' + n.id);
    }
    assert(map.startIds.length >= 3, 'too few starts');
    return map.nodes.length + ' nodes';
  });

  test('map fully reachable, boss reachable', () => {
    for (const seed of ['alpha', 'beta', 'gamma']) {
      for (let act = 1; act <= 3; act++) {
        const map = genMap(makeRng(seed + act), act);
        const reach = new Set(map.startIds);
        for (const s of map.startIds) for (const id of reachableFrom(map, s)) reach.add(id);
        assert(reach.size === map.nodes.length, seed + act + ': unreachable nodes');
        assert(reach.has(map.bossId), seed + act + ': boss unreachable');
      }
    }
    return '9 maps fully reachable';
  });

  // ---- combat basics
  const attackCard = findCard(
    (cd) => cd.type === 'attack' && cd.fx && cd.fx.dmg && !cd.fx.dmgPerBlock && !cd.fx.dmgPerBurn &&
      cd.cost >= 0 && cd.cost <= 2 && (cd.target === 'enemy' || cd.target === 'all')
  );
  const blockCard = findCard((cd) => cd.fx && cd.fx.block && cd.cost >= 0 && cd.cost <= 2);

  test('combat start draws 5 with full energy and intents', () => {
    assert(attackCard, 'no simple attack card in data');
    const player = makePlayer(repeat(attackCard.id, 12));
    const c = createCombat({ player, enemies: [dummyDef()], rng: makeRng('c1'), relics: [] });
    assert(player.hand.length === 5, 'hand=' + player.hand.length);
    assert(player.energy === player.maxEnergy, 'energy not full');
    assert(enemyIntent(c.enemies[0]), 'enemy has no intent');
    assert(!isWon(c) && !isLost(c), 'combat already over');
    startTurn(c); // double-call must be a no-op
    assert(player.hand.length === 5 && c.turn === 1, 'startTurn double-started');
    return 'hand 5, energy ' + player.energy;
  });

  test('playing an attack damages the enemy', () => {
    const player = makePlayer(repeat(attackCard.id, 12));
    const c = createCombat({ player, enemies: [dummyDef()], rng: makeRng('c2'), relics: [] });
    player.energy = 99;
    const before = c.enemies[0].hp;
    const res = playCard(c, 0, 0);
    assert(res.ok, 'playCard failed: ' + res.reason);
    assert(c.enemies[0].hp < before, 'enemy took no damage');
    assert(res.events.some((e) => e.kind === 'hit'), 'no hit event');
    return before + ' -> ' + c.enemies[0].hp;
  });

  test('block card grants block that absorbs enemy attack', () => {
    assert(blockCard, 'no block card in data');
    const player = makePlayer(repeat(blockCard.id, 12));
    const c = createCombat({ player, enemies: [dummyDef()], rng: makeRng('c3'), relics: [] });
    player.energy = 99;
    const res = playCard(c, 0, 0);
    assert(res.ok, 'playCard failed: ' + res.reason);
    assert(player.block > 0, 'no block gained');
    const hpBefore = player.hp;
    const blockBefore = player.block;
    endTurn(c); // dummy attacks for 6
    const lost = hpBefore - player.hp;
    assert(lost === Math.max(0, 6 - blockBefore), 'block absorption wrong: lost ' + lost);
    return 'block ' + blockBefore + ', hp lost ' + lost;
  });

  test('end turn discards, enemy acts, new hand drawn', () => {
    const player = makePlayer(repeat(attackCard.id, 15));
    const c = createCombat({ player, enemies: [dummyDef()], rng: makeRng('c4'), relics: [] });
    const hpBefore = player.hp;
    const res = endTurn(c);
    assert(res.ok, 'endTurn failed');
    assert(c.turn === 2, 'turn did not advance');
    assert(player.hp === hpBefore - 6, 'enemy did not attack for 6');
    assert(player.hand.length === 5, 'new hand not drawn');
    assert(player.discardPile.length === 5, 'old hand not discarded');
    assert(enemyIntent(c.enemies[0]), 'no fresh intent');
    return 'turn 2, hp ' + player.hp;
  });

  test('burn and poison tick then decrement', () => {
    const player = makePlayer(repeat(attackCard.id, 15));
    const c = createCombat({
      player,
      enemies: [dummyDef([{ name: 'Wait', kind: 'defend', block: 0, weight: 1, text: '' }])],
      rng: makeRng('c5'), relics: [],
    });
    c.enemies[0].burn = 4;
    c.enemies[0].poison = 3;
    const eHp = c.enemies[0].hp;
    player.poison = 5;
    const pHp = player.hp;
    endTurn(c); // enemy ticks 4+3 at its turn start; player ticks 5 at turn start
    assert(c.enemies[0].hp === eHp - 7, 'enemy tick wrong: ' + c.enemies[0].hp);
    assert(c.enemies[0].burn === 3 && c.enemies[0].poison === 2, 'enemy stacks not decremented');
    assert(player.hp === pHp - 5, 'player poison tick wrong');
    assert(player.poison === 4, 'player poison not decremented');
    return 'enemy -7, player -5';
  });

  test('weak and vulnerable math', () => {
    // Weak on enemy: 6 dmg attack -> floor(6*0.75)=4.
    const p1 = makePlayer(repeat(attackCard.id, 15));
    const c1 = createCombat({ player: p1, enemies: [dummyDef()], rng: makeRng('c6'), relics: [] });
    c1.enemies[0].weak = 2;
    endTurn(c1);
    assert(p1.hp === 80 - 4, 'weak math wrong: hp ' + p1.hp);
    // Vulnerable on enemy: attack damage x1.5 (floor).
    const p2 = makePlayer(repeat(attackCard.id, 12));
    const c2 = createCombat({ player: p2, enemies: [dummyDef(null, 200)], rng: makeRng('c7'), relics: [] });
    p2.energy = 99;
    const base = (attackCard.fx.dmg || 0) * (attackCard.fx.hits || 1);
    c2.enemies[0].vuln = 2;
    const before = c2.enemies[0].hp;
    playCard(c2, 0, 0);
    const dealt = before - c2.enemies[0].hp;
    const perHit = Math.floor((attackCard.fx.dmg || 0) * 1.5);
    assert(dealt === perHit * (attackCard.fx.hits || 1), 'vuln math wrong: ' + dealt + ' vs base ' + base);
    return 'weak 6->4, vuln dealt ' + dealt;
  });

  test('win and lose detection', () => {
    const p1 = makePlayer(repeat(attackCard.id, 12));
    const c1 = createCombat({ player: p1, enemies: [dummyDef(null, 1)], rng: makeRng('c8'), relics: [] });
    p1.energy = 99;
    playCard(c1, 0, 0);
    assert(isWon(c1) && c1.over, 'win not detected');
    const p2 = makePlayer(repeat(attackCard.id, 12), { hp: 3, maxHp: 80 });
    const c2 = createCombat({ player: p2, enemies: [dummyDef()], rng: makeRng('c9'), relics: [] });
    endTurn(c2);
    assert(isLost(c2) && c2.over, 'lose not detected');
    return 'win and lose both detected';
  });

  test('curse unplayable, energy gate, reshuffle', () => {
    const curse = findCard((cd) => cd.rarity === 'curse' || cd.cost === -2);
    const player = makePlayer(repeat(attackCard.id, 6));
    const c = createCombat({ player, enemies: [dummyDef(null, 500)], rng: makeRng('c10'), relics: [] });
    player.energy = 0;
    if (attackCard.cost > 0) {
      const res = playCard(c, 0, 0);
      assert(!res.ok && res.reason === 'not-enough-energy', 'energy gate failed');
    }
    if (curse) {
      player.hand.push(inst(curse.id));
      player.energy = 99;
      const res = playCard(c, player.hand.length - 1, 0);
      assert(!res.ok && res.reason === 'unplayable', 'curse was playable');
    }
    // Exhaust the draw pile, then end turns until a reshuffle must occur.
    player.energy = 3;
    endTurn(c);
    endTurn(c);
    assert(player.hand.length > 0, 'hand empty after reshuffle turns');
    return curse ? 'curse blocked, reshuffle ok' : 'no curse in data, reshuffle ok';
  });

  test('x-cost, power persistence, relic hooks, potion', () => {
    const details = [];
    const xCard = findCard((cd) => cd.cost === -1 && cd.fx && (cd.fx.dmg || cd.fx.block));
    if (xCard) {
      const player = makePlayer(repeat(xCard.id, 12));
      const c = createCombat({ player, enemies: [dummyDef(null, 500)], rng: makeRng('c11'), relics: [] });
      player.energy = 3;
      const eBefore = c.enemies[0].hp;
      const bBefore = player.block;
      const res = playCard(c, 0, 0);
      assert(res.ok && player.energy === 0, 'x-cost did not spend all energy');
      assert(c.enemies[0].hp < eBefore || player.block > bBefore, 'x-cost had no scaled effect');
      details.push('x-cost ok');
    } else details.push('no x-cost card in data');
    const power = findCard(
      (cd) => cd.type === 'power' && cd.fx && (cd.fx.turnBlock || cd.fx.turnDraw || cd.fx.turnEnergy || cd.fx.burnOnHit)
    );
    if (power) {
      const player = makePlayer(repeat(power.id, 15));
      const c = createCombat({
        player,
        enemies: [dummyDef([{ name: 'Wait', kind: 'defend', block: 0, weight: 1, text: '' }], 500)],
        rng: makeRng('c12'), relics: [],
      });
      player.energy = 99;
      const res = playCard(c, 0, 0);
      assert(res.ok, 'power play failed');
      assert(
        c.powers.turnBlock + c.powers.turnDraw + c.powers.turnEnergy + c.powers.burnOnHit > 0,
        'power not stored persistently'
      );
      assert(player.exhaustPile.length === 1, 'power card not exhausted');
      details.push('power ok');
    } else details.push('no persistent power in data');
    const startBlockRelic = (RELICS || []).find((r) => r.hook === 'combatStartBlock');
    if (startBlockRelic) {
      const player = makePlayer(repeat(attackCard.id, 12));
      createCombat({ player, enemies: [dummyDef()], rng: makeRng('c13'), relics: [startBlockRelic.id] });
      assert(player.block >= (startBlockRelic.value || 1), 'combatStartBlock relic inactive');
      details.push('relic ok');
    } else details.push('no combatStartBlock relic in data');
    const dmgPotion = (POTIONS || []).find((pt) => pt.fx && pt.fx.dmg);
    if (dmgPotion) {
      const player = makePlayer(repeat(attackCard.id, 12));
      player.potions = [dmgPotion.id];
      const c = createCombat({ player, enemies: [dummyDef(), dummyDef()], rng: makeRng('c14'), relics: [] });
      const before = c.enemies.map((e) => e.hp);
      const res = usePotion(c, dmgPotion.id, 0);
      assert(res.ok, 'usePotion failed');
      assert(c.enemies[0].hp < before[0] && c.enemies[1].hp < before[1], 'potion dmg not AoE');
      assert(player.potions.length === 0, 'potion not consumed');
      details.push('potion ok');
    } else details.push('no damage potion in data');
    return details.join('; ');
  });

  test('enemy intent never repeats 3x', () => {
    const def = dummyDef([
      { name: 'A', kind: 'attack', dmg: 1, weight: 100, text: '' },
      { name: 'B', kind: 'defend', block: 1, weight: 1, text: '' },
    ], 500);
    const player = makePlayer(repeat(attackCard.id, 30), { hp: 500, maxHp: 500 });
    const c = createCombat({ player, enemies: [def], rng: makeRng('c15'), relics: [] });
    const seen = [c.enemies[0].intent.name];
    for (let i = 0; i < 12; i++) {
      endTurn(c);
      seen.push(c.enemies[0].intent.name);
    }
    for (let i = 2; i < seen.length; i++) {
      assert(!(seen[i] === seen[i - 1] && seen[i] === seen[i - 2]), 'same intent 3x: ' + seen.join());
    }
    return seen.join('');
  });

  // ---- rewards
  test('card choices shape and rarity filter', () => {
    const cls = CLASSES && CLASSES[0] ? CLASSES[0].id : 'warden';
    const choices = rollCardChoices(makeRng('r1'), cls, 1, 3);
    assert(choices.length === 3, 'expected 3 choices, got ' + choices.length);
    assert(new Set(choices).size === 3, 'choices not distinct');
    for (const id of choices) {
      const def = cardDef(id);
      assert(def, 'unknown card id ' + id);
      assert(['common', 'uncommon', 'rare'].includes(def.rarity), 'bad rarity ' + def.rarity);
      assert(def.cls === cls || def.cls === 'neutral', 'wrong class pool: ' + def.cls);
    }
    return choices.join(',');
  });

  test('relic, potion, gold and shop rolls', () => {
    const rng = makeRng('r2');
    const allRelicIds = (RELICS || []).map((r) => r.id);
    assert(rollRelic(rng, allRelicIds) === null, 'relic pool should be exhausted');
    const relicId = rollRelic(rng, []);
    assert(relicId && allRelicIds.includes(relicId), 'bad relic roll');
    const potionId = rollPotion(rng);
    assert(potionId && (POTIONS || []).some((pt) => pt.id === potionId), 'bad potion roll');
    const g = combatGold(rng, 'elite', 2);
    assert(g >= 40 && g <= 60, 'elite gold out of range: ' + g);
    const cls = CLASSES && CLASSES[0] ? CLASSES[0].id : 'warden';
    const stock = shopStock(makeRng('r3'), cls, 1, []);
    assert(stock.cards.length === 5, 'shop cards ' + stock.cards.length);
    assert(stock.relics.length >= 1 && stock.potions.length === 3, 'shop stock incomplete');
    assert(stock.removePrice > 0, 'remove price missing');
    for (const item of stock.cards.concat(stock.relics, stock.potions)) {
      assert(item.id && item.price > 0, 'shop item missing id/price');
    }
    return 'relic ' + relicId + ', potion ' + potionId + ', elite gold ' + g;
  });

  // ---- meta
  test('meta unlocks, shards, apply, persistence guard', () => {
    assert(META_UNLOCKS.length >= 8, 'fewer than 8 unlocks');
    const win = awardShards({ won: true, floor: 45, act: 3, elitesKilled: 6, bossesKilled: 3 });
    const lose = awardShards({ won: false, floor: 5, act: 1, elitesKilled: 0, bossesKilled: 0 });
    assert(win > lose && lose > 0, 'shard awards wrong: ' + win + '/' + lose);
    const player = { hp: 70, maxHp: 70, gold: 99, maxEnergy: 3, energy: 3 };
    applyUnlocks(player, { unlocked: ['start_gold_1', 'start_hp_1', 'potion_slot_1', 'extra_energy'] });
    assert(player.gold === 149, 'gold unlock wrong');
    assert(player.maxHp === 78 && player.hp === 78, 'hp unlock wrong');
    assert(player.potionSlots === 3, 'potion slot unlock wrong');
    assert(player.maxEnergy === 4, 'energy unlock wrong');
    const meta = { shards: 1000, unlocked: [] };
    assert(buyUnlock(meta, 'start_gold_1').ok, 'buyUnlock failed');
    assert(!buyUnlock(meta, 'start_gold_1').ok, 'double buy allowed');
    const loaded = loadMeta(); // must not throw in node
    assert(loaded && Array.isArray(loaded.unlocked), 'loadMeta shape wrong');
    saveMeta(loaded); // must not throw in node
    return 'win ' + win + ' shards, lose ' + lose;
  });

  test('data sanity for systems', () => {
    assert((ALL_CARDS || []).length >= 42, 'cards ' + (ALL_CARDS || []).length);
    assert((ENEMIES || []).length >= 15, 'enemies ' + (ENEMIES || []).length);
    assert((RELICS || []).length >= 18, 'relics ' + (RELICS || []).length);
    assert((POTIONS || []).length >= 8, 'potions ' + (POTIONS || []).length);
    assert((CLASSES || []).length === 3, 'classes ' + (CLASSES || []).length);
    return 'cards ' + ALL_CARDS.length + ', enemies ' + ENEMIES.length +
      ', relics ' + RELICS.length + ', potions ' + POTIONS.length;
  });

  return results;
}
