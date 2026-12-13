// LANTERNFALL main: screen flow (title/map/combat/reward/shop/rest/event),
// run orchestration, keyboard, and engineered ?shot= screenshot scenes.
import { CLASSES, CLASS_BY_ID } from './data/classes.js';
import { cardDef, cardsForClass } from './data/cards.js';
import { NEUTRAL_CARDS } from './data/cards-neutral.js';
import { ENEMIES, ENEMY_BY_ID } from './data/enemies.js';
import { RELICS, RELIC_BY_ID } from './data/relics.js';
import { POTION_BY_ID } from './data/potions.js';
import { EVENTS } from './data/events.js';
import { makeRng, dailySeed } from './systems/rng.js';
import { createCombat, playCard, endTurn, usePotion, isWon, isLost } from './systems/combat.js';
import { rollCardChoices, rollRelic, rollPotion, combatGold, shopStock } from './systems/rewards.js';
import { META_UNLOCKS, loadMeta, saveMeta, awardShards, applyUnlocks } from './systems/meta.js';
import { runSelfTests } from './systems/selftest.js';
import { cardEl, pileEl, relicEl, potionEl } from './ui/cardview.js';
import { hudEl, toast, floatNum } from './ui/hud.js';
import { enemyArt, lanternSvg, bgScene, keeperSvg } from './ui/art.js';
import { sfx, setMuted } from './ui/audio.js';
import { newRun, nextAct, computeScore, saveRun, loadRun, clearSave, cardInst, loadLedger, recordRun } from './state.js';

const app = document.getElementById('app');
let run = null;          // current run (state.js shape)
let combat = null;       // current combat (combat.js shape)
let combatCtx = null;    // {tier, nodeId}
let selectedHand = -1;   // hand index awaiting a target
let light = 6;           // Lantern Light: decays each turn, exhaust/kills feed it
let meta = loadMeta();
let muted = false;
let chosenAscension = 0;

const $ = (tag, cls, html) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html !== undefined) el.innerHTML = html;
  return el;
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function setBg(act) {
  const bg = document.getElementById('bg-scene');
  if (bg) bg.innerHTML = bgScene(act || 1);
}
function topHud() {
  if (!run) return $('div');
  computeScore(run);
  return hudEl({
    run, player: run.player, cls: CLASS_BY_ID[run.cls], classDef: CLASS_BY_ID[run.cls],
    hp: run.player.hp, maxHp: run.player.maxHp, gold: run.player.gold,
    act: run.act, floor: run.floor, deck: run.player.deck,
    ascension: run.ascension, daily: run.daily, seed: run.seed,
    potionSlots: run.player.potionSlots, shards: meta.shards || 0,
    relics: run.player.relics.map((id) => RELIC_BY_ID[id]).filter(Boolean),
    potions: run.player.potions.map((id) => POTION_BY_ID[id]).filter(Boolean),
    score: run.score,
  }, {
    onDeck: () => showDeck(),
    onMap: () => { if (!combat) showMap(); else toast('Finish the fight first.'); },
    onPotion: (potion, i) => drinkPotion(i),
    onMute: () => { muted = !muted; setMuted(muted); toast(muted ? 'Sound off' : 'Sound on'); },
  });
}
function screen(clsName) {
  app.innerHTML = '';
  const s = $('div', 'screen ' + (clsName || ''));
  app.appendChild(s);
  return s;
}

// ---------------------------------------------------------------- title
function showTitle() {
  combat = null;
  setBg(1);
  const s = screen('title-screen');
  const saved = loadRun();
  const head = $('div', 'title-head');
  head.innerHTML = `<div class="title-lantern">${lanternSvg()}</div>
    <h1 class="game-title">LANTERNFALL</h1>
    <p class="tagline">Burn your memories. Keep the light alive. Climb the Hollow Spire.</p>
    <p class="scope-line">3 classes · 51 cards · 15 foes · 24 relics · 10 events · 3 acts · daily run · ascension</p>`;
  s.appendChild(head);

  const row = $('div', 'class-row');
  for (const cls of CLASSES) {
    const card = $('button', 'class-card');
    card.style.setProperty('--hue', cls.hue);
    const starter = RELIC_BY_ID[cls.relic];
    card.innerHTML = `<div class="class-glyph">${cls.glyph}</div>
      <h2>${esc(cls.name)}</h2><p class="class-title">${esc(cls.title)}</p>
      <p class="class-desc">${esc(cls.desc)}</p>
      <p class="class-stats">❤ ${cls.hp} &nbsp; ⚡ ${cls.energy}/turn &nbsp; 🪙 ${cls.gold}</p>
      <p class="class-relic">${starter ? starter.glyph + ' ' + esc(starter.name) : ''}</p>
      <span class="class-begin">Begin the climb</span>`;
    card.onclick = () => { sfx('click'); startRun(cls.id, 'run-' + Date.now(), { ascension: chosenAscension }); };
    row.appendChild(card);
  }
  s.appendChild(row);

  const bar = $('div', 'title-menu');
  const today = new Date().toISOString().slice(0, 10);
  const dailyBtn = $('button', 'btn', `🌒 Daily climb — ${today} (same Spire for everyone)`);
  dailyBtn.onclick = () => { sfx('click'); startRun(CLASSES[0].id, dailySeed(today), { daily: true, pickClass: true }); };
  bar.appendChild(dailyBtn);
  if (saved) {
    const cont = $('button', 'btn', `▶ Continue — Act ${saved.act}, Floor ${saved.floor}, ${CLASS_BY_ID[saved.cls].name}`);
    cont.onclick = () => { run = saved; sfx('click'); showMap(); };
    bar.appendChild(cont);
  }
  const ledgerBtn = $('button', 'btn', `📜 Ember ledger (${meta.shards || 0} shards)`);
  ledgerBtn.onclick = () => showLedger();
  bar.appendChild(ledgerBtn);
  if ((meta.ascension || 0) > 0 && (meta.unlocked || []).includes('ascension')) {
    const ascBtn = $('button', 'btn', `🌑 Ascension ${chosenAscension} (tap to change, max ${meta.ascension})`);
    ascBtn.onclick = () => {
      chosenAscension = (chosenAscension + 1) % ((meta.ascension || 0) + 1);
      ascBtn.textContent = `🌑 Ascension ${chosenAscension} (tap to change, max ${meta.ascension})`;
      sfx('click');
    };
    bar.appendChild(ascBtn);
  }
  const howBtn = $('button', 'btn', '❓ How to play');
  howBtn.onclick = () => showHow();
  bar.appendChild(howBtn);
  s.appendChild(bar);

  const foot = $('p', 'title-stats',
    `${(meta.runs || 0) === 0 ? 'Your first climb awaits — every death earns Ember Shards.' : `Ascension unlocked: ${meta.ascension || 0} · Runs: ${meta.runs || 0} · Victories: ${meta.wins || 0}`}` +
    (meta.bestScore ? ` · Best score: ${meta.bestScore}` : ''));
  s.appendChild(foot);
}

function startRun(clsId, seed, opts = {}) {
  if (opts.pickClass) {
    // Daily: still let the player choose a class, seed stays the daily seed.
    const s = screen('title-screen');
    s.appendChild($('h1', 'wordmark small', '🌒 Daily climb'));
    s.appendChild($('p', 'title-tag', 'One Spire, one seed, today only. Choose your keeper.'));
    const row = $('div', 'class-row');
    for (const cls of CLASSES) {
      const b = $('button', 'class-card');
      b.style.setProperty('--hue', cls.hue);
      b.innerHTML = `<div class="class-glyph">${cls.glyph}</div><h2>${esc(cls.name)}</h2><p class="class-desc">${esc(cls.desc)}</p><span class="class-begin">Begin</span>`;
      b.onclick = () => startRun(cls.id, seed, { daily: true });
      row.appendChild(b);
    }
    s.appendChild(row);
    return;
  }
  run = newRun(clsId, seed, opts);
  applyUnlocks(run.player, meta);
  if (run.player.startPotion) gainPotion(rollPotion(run.rng));
  if (run.player.upgradeStartCard) {
    const cands = run.player.deck.filter((c) => !c.up);
    if (cands.length) run.rng.pick(cands).up = true;
  }
  if (run.ascension > 0) run.player.hp = Math.max(1, run.player.hp - run.ascension * 3);
  saveRun(run);
  toast(`${CLASS_BY_ID[clsId].name} lights the lantern. Act I — the Flooded Steps.`);
  if (run.player.relicChoice) return showRelicChoice();
  showMap();
}

function showRelicChoice() {
  setBg(1);
  const s = screen('reward-screen');
  s.appendChild(topHud());
  s.appendChild($('h2', 'screen-title', "🏮 Keeper's Charm — choose a starting relic"));
  const row = $('div', 'rest-options');
  const offered = [];
  while (offered.length < 3) {
    const id = rollRelic(run.rng, [...run.player.relics, ...offered]);
    if (!id) break;
    offered.push(id);
  }
  for (const id of offered) {
    const r = RELIC_BY_ID[id];
    const b = $('button', 'rest-option', `<span class="choice-glyph">${r.glyph}</span><h3>${esc(r.name)}</h3><p>${esc(r.text)}</p>`);
    b.onclick = () => { gainRelic(id); sfx('relic'); saveRun(run); showMap(); };
    row.appendChild(b);
  }
  s.appendChild(row);
}

// ---------------------------------------------------------------- map
const NODE_GLYPH = { combat: '⚔️', elite: '💀', event: '❓', shop: '🪙', rest: '🔥', treasure: '🎁', boss: '👑' };
const ACT_NAMES = { 1: 'Act I — The Flooded Steps', 2: 'Act II — The Drowned Library', 3: 'Act III — The Ember Crown' };

function availableNodes() {
  const map = run.map;
  if (!run.pos) return map.startIds.slice();
  const cur = map.nodes.find((n) => n.id === run.pos);
  return cur ? cur.next.slice() : [];
}

function showMap() {
  combat = null;
  setBg(run.act);
  const s = screen('map-screen');
  s.appendChild(topHud());
  const head = $('div', 'map-head');
  head.innerHTML = `<h2>${ACT_NAMES[run.act]}</h2>
    <p>Floor ${run.floor} · Score ${run.score} · Choose your next step — the dark is patient.</p>`;
  s.appendChild(head);

  const wrap = $('div', 'map-wrap');
  const W = 880, H = 560, rows = run.map.rows, cols = 7;
  const pos = (n) => ({
    x: 70 + (n.col / (cols - 1)) * (W - 140),
    y: H - 40 - (n.row / (rows - 1)) * (H - 80),
  });
  let paths = '';
  for (const n of run.map.nodes) {
    const a = pos(n);
    for (const nid of n.next) {
      const m = run.map.nodes.find((x) => x.id === nid);
      if (!m) continue;
      const b = pos(m);
      const walked = run.visited.includes(n.id) && (run.visited.includes(m.id) || run.pos === m.id);
      paths += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="map-path${walked ? ' visited' : ''}"/>`;
    }
  }
  const svg = $('div');
  svg.innerHTML = `<svg class="map-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${paths}</svg>`;
  wrap.appendChild(svg);

  const avail = availableNodes();
  for (const n of run.map.nodes) {
    const p = pos(n);
    const b = $('button', 'map-node');
    b.style.left = (p.x / W * 100) + '%';
    b.style.top = (p.y / H * 100) + '%';
    const revealed = run.player.relics.some((id) => RELIC_BY_ID[id] && RELIC_BY_ID[id].hook === 'mapReveal');
    const known = revealed || run.visited.includes(n.id) || avail.includes(n.id) || n.type === 'boss' || n.type === 'combat';
    b.classList.add(known ? 'type-' + n.type : 'unknown');
    b.innerHTML = `<span class="node-glyph">${known ? NODE_GLYPH[n.type] : '❔'}</span>`;
    b.title = known ? n.type : 'unknown — a Glass Eye would reveal this';
    if (run.visited.includes(n.id)) b.classList.add('visited');
    if (run.pos === n.id) b.classList.add('current');
    if (avail.includes(n.id)) {
      b.classList.add('available');
      b.onclick = () => enterNode(n);
    } else {
      b.disabled = true;
    }
    wrap.appendChild(b);
  }
  s.appendChild(wrap);
  const legend = $('p', 'map-legend',
    '⚔️ fight · 💀 elite (relic!) · ❓ event · 🪙 shop · 🔥 rest (heal / upgrade) · 🎁 treasure · 👑 boss · ❔ unrevealed (Glass Eye reveals all)');
  s.appendChild(legend);
  saveRun(run);
}

function enterNode(node) {
  sfx('click');
  run.pos = node.id;
  run.visited.push(node.id);
  run.floor += 1;
  const type = node.type;
  if (type === 'combat' || type === 'elite' || type === 'boss') startCombat(type);
  else if (type === 'shop') showShop();
  else if (type === 'rest') showRest();
  else if (type === 'event') showEvent();
  else if (type === 'treasure') showTreasure();
  else showMap();
}

// ---------------------------------------------------------------- combat
function pickEnemies(tier) {
  const pool = ENEMIES.filter((e) => e.act === run.act && e.tier === (tier === 'combat' ? 'normal' : tier));
  const rng = run.rng;
  if (tier === 'boss' || tier === 'elite') return [rng.pick(pool)];
  const count = run.floor <= 3 ? 1 : (rng.chance(0.35) ? 2 : 1) + (run.act === 3 && rng.chance(0.25) ? 1 : 0);
  const out = [];
  for (let i = 0; i < count; i++) out.push(rng.pick(pool));
  return out;
}

function startCombat(tier) {
  const defs = pickEnemies(tier);
  // Ascension + act scaling is baked into enemy data; ascension adds teeth.
  const hpF = (tier === 'boss' ? 0.7 : 0.78) * (1 + run.ascension * 0.06);
  const dmgF = 0.9 * (1 + run.ascension * 0.04);
  const scaled = defs.map((d) => ({
    ...d,
    hp: [Math.round(d.hp[0] * hpF), Math.round(d.hp[1] * hpF)],
    moves: d.moves.map((m) => ({ ...m, dmg: m.dmg ? Math.max(1, Math.round(m.dmg * dmgF)) : m.dmg })),
  }));
  combatCtx = { tier };
  light = 6;
  combat = createCombat({ player: run.player, enemies: scaled, rng: run.rng, relics: run.player.relics });
  selectedHand = -1;
  sfx(tier === 'boss' ? 'boss' : 'turn');
  renderCombat(tier === 'boss' ? '👑 The guardian of the Crown stirs…' :
    tier === 'elite' ? '💀 An elite bars the way — a relic glints in the dark.' : '⚔️ Something moves in the flooded dark.');
}

function modifiedDmg(e, m) {
  let d = (m.dmg || 0) + (e.str || 0);
  if (e.weak) d = Math.floor(d * 0.75);
  if (run && run.player.vuln) d = Math.floor(d * 1.5);
  return Math.max(0, d);
}
function intentBadge(e) {
  const m = e.intent;
  if (!m) return '';
  if (m.kind === 'attack') return `⚔️ ${modifiedDmg(e, m)}${m.hits > 1 ? '×' + m.hits : ''}`;
  if (m.kind === 'defend') return `🛡️ ${m.block || ''}`;
  if (m.kind === 'buff') return `⬆️ +${m.str || 1} str`;
  if (m.kind === 'debuff') return '⬇️ ' + [m.weak && `weak ${m.weak}`, m.vuln && `vuln ${m.vuln}`, m.burn && `burn ${m.burn}`, m.poison && `poison ${m.poison}`].filter(Boolean).join(' ') || '⬇️ hex';
  if (m.kind === 'charge') return `💢 charging +${m.str || 2}`;
  if (m.kind === 'summon') return '👥 summon';
  return esc(m.name);
}

function statusChips(u) {
  const chips = [];
  if (u.block > 0) chips.push(`<span class="status-chip str">🛡️ ${u.block}</span>`);
  if (u.str) chips.push(`<span class="status-chip str">💪 ${u.str}</span>`);
  if (u.dex) chips.push(`<span class="status-chip str">🌀 ${u.dex}</span>`);
  if (u.burn) chips.push(`<span class="status-chip burn">🔥 ${u.burn}</span>`);
  if (u.poison) chips.push(`<span class="status-chip poison">☠️ ${u.poison}</span>`);
  if (u.weak) chips.push(`<span class="status-chip weak">weak ${u.weak}</span>`);
  if (u.vuln) chips.push(`<span class="status-chip vuln">vuln ${u.vuln}</span>`);
  return chips.join(' ');
}

function renderCombat(logLine) {
  const s = screen('combat-screen');
  s.appendChild(topHud());
  const p = run.player;

  const stage = $('div', 'combat-stage');
  // Player side
  const hero = $('div', 'hero-panel');
  const cls = CLASS_BY_ID[run.cls];
  hero.innerHTML = `<div class="hero-glyph" style="--hue:${cls.hue}">${keeperSvg(cls.hue, 118)}</div>
    <div class="hero-name">${esc(cls.name)}</div>
    <div class="hp-bar"><div class="hp-fill" style="width:${Math.max(0, p.hp / p.maxHp * 100)}%"></div>
    <span class="hp-text">❤ ${Math.max(0, p.hp)} / ${p.maxHp}</span></div>
    <div class="status-row">${statusChips(p)}</div>
    <div class="energy-orb">⚡ ${p.energy}<small>/${p.maxEnergy}</small></div>
    <div class="light-meter" style="color:${light <= 2 ? '#ff8a7a' : light >= 8 ? '#ffe28a' : '#ffd9a0'}" title="Lantern Light: -1 each turn; exhausting a card or felling a foe feeds the flame (+2). At 8+ light you gain +1 energy. At 0, darkness bites for 3.">
      🏮 Light <span class="light-pips">${'●'.repeat(Math.max(0, Math.min(10, light)))}${'○'.repeat(Math.max(0, 10 - Math.min(10, light)))}</span> ${light}/10</div>`;
  stage.appendChild(hero);

  // Enemies
  const foes = $('div', 'enemy-row');
  combat.enemies.forEach((e, i) => {
    const def = ENEMY_BY_ID[e.defId] || e;
    const el = $('div', 'enemy' + (e.alive ? '' : ' dead') + (combatCtx && combatCtx.tier === 'boss' ? ' boss' : combatCtx && combatCtx.tier === 'elite' ? ' elite' : '') +
      (selectedHand >= 0 && e.alive ? ' targetable' : ''));
    el.innerHTML = `<div class="intent-badge ${e.intent ? e.intent.kind : ''}" title="${esc(e.intent ? e.intent.text || e.intent.name : '')}">${e.alive ? intentBadge(e) : '💀'}</div>
      <div class="enemy-art">${enemyArt({ ...def, ...e })}</div>
      <div class="enemy-plate"><div class="enemy-name">${esc(e.name)}</div>
      <div class="hp-wrap">${e.block > 0 ? `<span class="block-badge">🛡️ ${e.block}</span>` : ''}
      <div class="hp-bar"><div class="hp-fill" style="width:${Math.max(0, e.hp / e.maxHp * 100)}%"></div>
      <span class="hp-text">${Math.max(0, e.hp)} / ${e.maxHp}</span></div></div></div>
      <div class="status-row">${statusChips(e)}</div>`;
    if (e.alive) el.onclick = () => {
      if (selectedHand >= 0) doPlayCard(selectedHand, i);
    };
    foes.appendChild(el);
  });
  stage.appendChild(foes);
  s.appendChild(stage);

  if (logLine) s.appendChild($('div', 'combat-log', esc(logLine)));
  if (combat.powers && Object.keys(combat.powers).length) {
    const pw = Object.entries(combat.powers).filter(([, v]) => v)
      .map(([k, v]) => `${k} ${v}`).join(' · ');
    if (pw) s.appendChild($('div', 'powers-line', '✨ Powers: ' + esc(pw)));
  }

  // Hand + piles + end turn
  const bottom = $('div', 'combat-bottom');
  bottom.appendChild(pileEl('Draw', p.drawPile.length, () => showPile('Draw pile', p.drawPile)));
  const hand = $('div', 'hand');
  p.hand.forEach((inst, i) => {
    const def = cardDef(inst.id);
    const playable = def.cost === -1 || (def.cost >= 0 && def.cost <= p.energy);
    const el = cardEl(inst, def, {
      playable, selected: i === selectedHand,
      onClick: () => onHandClick(i),
    });
    el.dataset.handIdx = i;
    const mid = (p.hand.length - 1) / 2;
    el.style.setProperty('--rot', ((i - mid) * 4) + 'deg');
    el.style.setProperty('--lift', (Math.abs(i - mid) * 7) + 'px');
    hand.appendChild(el);
  });
  if (!p.hand.length) hand.appendChild($('div', 'hand-empty', 'No cards in hand — end the turn.'));
  bottom.appendChild(hand);
  const right = $('div', 'combat-right');
  right.appendChild(pileEl('Discard', p.discardPile.length, () => showPile('Discard pile', p.discardPile)));
  right.appendChild(pileEl('Exhaust', p.exhaustPile.length, () => showPile('Exhausted', p.exhaustPile)));
  const incoming = combat.enemies.filter((e) => e.alive && e.intent && e.intent.kind === 'attack')
    .reduce((sum, e) => sum + modifiedDmg(e, e.intent) * (e.intent.hits || 1), 0);
  const endBtn = $('button', 'btn primary end-turn-btn', incoming ? `End turn ⏭ (incoming ⚔️ ${incoming}, after Block ${Math.max(0, incoming - run.player.block)})` : 'End turn ⏭');
  endBtn.onclick = () => doEndTurn();
  right.appendChild(endBtn);
  bottom.appendChild(right);
  s.appendChild(bottom);
}

function onHandClick(i) {
  const inst = run.player.hand[i];
  const def = cardDef(inst.id);
  if (def.cost === -2) { toast('A curse cannot be played. It just… sits there.'); return; }
  if (def.cost > run.player.energy && def.cost !== -1) { toast('Not enough energy ⚡'); sfx('error'); return; }
  if (def.target === 'enemy' && combat.enemies.filter((e) => e.alive).length > 1) {
    selectedHand = selectedHand === i ? -1 : i;
    renderCombat(selectedHand >= 0 ? `Choose a target for ${def.name}.` : '');
    return;
  }
  const target = def.target === 'enemy' ? combat.enemies.findIndex((e) => e.alive) : -1;
  doPlayCard(i, target);
}

function showFloats(events) {
  requestAnimationFrame(() => {
    for (const ev of events || []) {
      if (ev.kind === 'hit') {
        const el = ev.target === 'player' ? document.querySelector('.hero-panel')
          : document.querySelectorAll('.enemy')[ev.target];
        if (el) { floatNum(el, ev.n > 0 ? '-' + ev.n : '🛡️ Blocked!', ev.n > 0 ? 'dmg' : 'block'); el.classList.add('hit-flash'); }
      } else if (ev.kind === 'heal' && ev.n) {
        const el = document.querySelector('.hero-panel');
        if (el) floatNum(el, '+' + ev.n, 'heal');
      } else if (ev.kind === 'block' && ev.n) {
        const el = document.querySelector('.hero-panel');
        if (el) floatNum(el, '🛡️ +' + ev.n, 'block');
      }
    }
  });
}
function applyEvents(events) {
  const lines = [];
  for (const ev of events || []) {
    if (ev.kind === 'log') lines.push(ev.text);
    else if (ev.kind === 'hit') lines.push(ev.n > 0 ? `💥 ${ev.n} damage${ev.blocked ? ' through Block' : ''}.` : '🛡️ Fully blocked.');
    else if (ev.kind === 'heal') lines.push(`💚 Healed ${ev.n}.`);
    else if (ev.kind === 'status') lines.push(ev.text);
  }
  return lines.slice(-3).join(' ');
}

function doPlayCard(handIdx, targetIdx) {
  const playedDef = cardDef(run.player.hand[handIdx].id);
  const before = combat.enemies.filter((e) => e.alive).length;
  const res = playCard(combat, handIdx, targetIdx);
  if (!res.ok) { toast(res.reason || 'Cannot play that.'); return; }
  run.cardsPlayed += 1;
  selectedHand = -1;
  sfx(playedDef.type === 'attack' ? 'hit' : (playedDef.fx && playedDef.fx.block) ? 'block' : 'card');
  const after = combat.enemies.filter((e) => e.alive).length;
  if (playedDef.fx && playedDef.fx.exhaust) light = Math.min(10, light + 2);
  if (playedDef.type === 'power') light = Math.min(10, light + 1);
  if (after < before) { run.kills += before - after; light = Math.min(10, light + 2); sfx('death'); }
  if (isWon(combat)) return combatWon();
  if (isLost(combat)) return runOver(false);
  renderCombat(applyEvents(res.events));
  showFloats(res.events);
}

function doEndTurn() {
  selectedHand = -1;
  run.turns += 1;
  const res = endTurn(combat);
  light = Math.max(0, light - 1);
  let lightNote = '';
  if (light === 0 && !isLost(combat)) {
    run.player.hp -= 3;
    lightNote = ' 🌑 Darkness bites: -3 HP. Feed the flame!';
  } else if (light >= 8 && !isWon(combat)) {
    run.player.energy += 1;
    lightNote = ' 🏮 Bright flame: +1 energy.';
  }
  sfx('hit');
  if (isLost(combat)) return runOver(false);
  if (isWon(combat)) return combatWon();
  renderCombat((applyEvents(res && res.events) || 'Your turn. The lantern gutters, then steadies.') + lightNote);
  showFloats(res && res.events);
}

function drinkPotion(i) {
  const id = run.player.potions[i];
  if (!id) return;
  if (!combat) {
    // Outside combat only healing potions make sense; keep it simple.
    const def = POTION_BY_ID[id];
    if (def.fx && def.fx.heal) {
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + def.fx.heal);
      run.player.potions.splice(i, 1);
      sfx('heal'); toast(`Drank ${def.name}.`);
      showMap();
    } else toast('Save that for a fight.');
    return;
  }
  const target = combat.enemies.findIndex((e) => e.alive);
  const res = usePotion(combat, id, target);
  if (res && res.ok === false) { toast(res.reason || 'Cannot use.'); return; }
  run.player.potions.splice(i, 1);
  sfx('potion');
  if (isWon(combat)) return combatWon();
  renderCombat(`🧪 ${POTION_BY_ID[id].name}! ` + applyEvents(res && res.events));
}

function combatWon() {
  const tier = combatCtx.tier;
  if (tier === 'elite') run.elites += 1;
  // Relic: heal after combat / elite gold.
  for (const id of run.player.relics) {
    const r = RELIC_BY_ID[id];
    if (!r) continue;
    if (r.hook === 'healAfterCombat') run.player.hp = Math.min(run.player.maxHp, run.player.hp + r.value);
    if (r.hook === 'eliteRewardGold' && tier === 'elite') run.player.gold += r.value;
  }
  run.player.block = 0; run.player.weak = 0; run.player.vuln = 0;
  run.player.burn = 0; run.player.poison = 0; run.player.str = 0; run.player.dex = 0;
  combat = null;
  sfx('win');
  if (tier === 'boss') {
    if (run.act >= 3) { run.won = true; return runOver(true); }
    const heal = nextAct(run);
    toast(`👑 Guardian felled! ${ACT_NAMES[run.act]} — rested, +${heal} HP.`);
    return showReward('boss');
  }
  showReward(tier);
}

// ---------------------------------------------------------------- rewards
function gainRelic(id) {
  if (!id || run.player.relics.includes(id)) return null;
  run.player.relics.push(id);
  const r = RELIC_BY_ID[id];
  if (r.hook === 'maxHp') { run.player.maxHp += r.value; run.player.hp += r.value; }
  if (r.hook === 'startGold') run.player.gold += r.value;
  if (r.hook === 'potionSlot') run.player.potionSlots += r.value;
  return r;
}
function gainPotion(id) {
  if (!id) return false;
  if (run.player.potions.length >= run.player.potionSlots) return false;
  run.player.potions.push(id);
  return true;
}

function showReward(tier) {
  setBg(run.act);
  const s = screen('reward-screen');
  s.appendChild(topHud());
  const gold = combatGold(run.rng, tier === 'boss' ? 'elite' : tier, run.act);
  run.player.gold += gold;
  const lines = [`🪙 +${gold} gold`];
  let relic = null;
  if (tier === 'elite' || tier === 'boss') {
    relic = gainRelic(rollRelic(run.rng, run.player.relics, tier === 'boss' ? 'boss' : undefined));
    if (relic) lines.push(`${relic.glyph} Relic: ${relic.name} — ${relic.text}`);
  }
  if (run.rng.chance(0.4)) {
    const pid = rollPotion(run.rng);
    if (gainPotion(pid)) lines.push(`🧪 Potion: ${POTION_BY_ID[pid].name}`);
  }
  s.appendChild($('h2', 'screen-title', tier === 'boss' ? '👑 The way up opens' : '✨ Spoils of the dark'));
  s.appendChild($('div', 'reward-lines', lines.map((l) => `<p>${esc(l)}</p>`).join('')));
  s.appendChild($('p', 'reward-prompt', 'Add a memory to your deck — or travel light (+15 gold to skip).'));

  const choices = rollCardChoices(run.rng, run.cls, run.act, 3);
  const row = $('div', 'card-row');
  for (const id of choices) {
    const def = cardDef(id);
    const el = cardEl(cardInst(id), def, {
      playable: true,
      onClick: () => {
        run.player.deck.push(cardInst(id));
        sfx('coin'); toast(`Added ${def.name} to your deck (${run.player.deck.length} cards).`);
        showMap();
      },
    });
    row.appendChild(el);
  }
  s.appendChild(row);
  const skip = $('button', 'btn', 'Skip — take 15 gold instead');
  skip.onclick = () => { run.player.gold += 15; sfx('coin'); showMap(); };
  s.appendChild(skip);
  saveRun(run);
}

// ---------------------------------------------------------------- shop
function showShop() {
  setBg(run.act);
  const s = screen('shop-screen');
  s.appendChild(topHud());
  s.appendChild($('h2', 'screen-title', '🪙 The Drowned Merchant'));
  s.appendChild($('p', 'shop-flavor', '“Memories for sale, keeper. Yours look… warm.”'));
  const price = (n) => n; // shopStock already applies the Merchant Badge discount
  const stock = shopStock(run.rng, run.cls, run.act, run.player.relics);
  const grid = $('div', 'shop-grid');

  const buyBtn = (label, cost, fn) => {
    const b = $('button', 'btn small', `${label} — 🪙 ${cost}`);
    b.disabled = run.player.gold < cost;
    b.onclick = () => {
      if (run.player.gold < cost) return;
      run.player.gold -= cost; sfx('coin'); fn(); showShopRefresh(s, stock, price);
    };
    return b;
  };
  // Cards
  for (const item of stock.cards) {
    if (item.sold) continue;
    const def = cardDef(item.id);
    const cell = $('div', 'shop-item');
    cell.appendChild(cardEl(cardInst(item.id), def, { playable: true, small: true }));
    cell.appendChild(buyBtn('Buy', price(item.price), () => {
      item.sold = true; run.player.deck.push(cardInst(item.id));
      toast(`Bought ${def.name}.`);
    }));
    grid.appendChild(cell);
  }
  for (const item of stock.relics) {
    if (item.sold) continue;
    const r = RELIC_BY_ID[item.id];
    if (!r) continue;
    const cell = $('div', 'shop-item');
    cell.innerHTML = `<div class="shop-icon">${r.glyph}</div><h3>${esc(r.name)}</h3><p>${esc(r.text)}</p>`;
    cell.appendChild(buyBtn('Buy relic', price(item.price), () => {
      item.sold = true; gainRelic(item.id); toast(`Relic gained: ${r.name}.`);
    }));
    grid.appendChild(cell);
  }
  for (const item of stock.potions) {
    if (item.sold) continue;
    const p = POTION_BY_ID[item.id];
    if (!p) continue;
    const cell = $('div', 'shop-item');
    cell.innerHTML = `<div class="shop-icon">${p.glyph}</div><h3>${esc(p.name)}</h3><p>${esc(p.text)}</p>`;
    cell.appendChild(buyBtn('Buy potion', price(item.price), () => {
      if (gainPotion(item.id)) { item.sold = true; toast(`Potion: ${p.name}.`); }
      else { run.player.gold += price(item.price); toast('Potion belt is full.'); }
    }));
    grid.appendChild(cell);
  }
  // Card removal service
  const rmCell = $('div', 'shop-item');
  rmCell.innerHTML = `<div class="shop-icon">✂️</div><h3>Forget a memory</h3><p>Remove one card from your deck, forever.</p>`;
  rmCell.appendChild(buyBtn('Remove a card', price(stock.removePrice || 75), () => {
    pickDeckCard('Choose a card to forget', (idx) => {
      const [gone] = run.player.deck.splice(idx, 1);
      toast(`Forgot ${cardDef(gone.id).name}. The light feels lighter.`);
      showShopRefresh(s, stock, price);
    }, () => { run.player.gold += price(stock.removePrice || 75); showShopRefresh(s, stock, price); });
  }));
  grid.appendChild(rmCell);
  s.appendChild(grid);
  const leave = $('button', 'btn primary', 'Leave the merchant →');
  leave.onclick = () => showMap();
  s.appendChild(leave);
  saveRun(run);
  // Stash for refresh (same stock, re-render).
  s._shop = { stock, price };
}
function showShopRefresh(oldScreen, stock, price) {
  // Re-render shop with the same stock by temporarily monkey-seeing: simplest
  // is a fresh shop render that reuses stock via closure on the element.
  const s = screen('shop-screen');
  s.appendChild(topHud());
  s.appendChild($('h2', 'screen-title', '🪙 The Drowned Merchant'));
  s.appendChild($('p', 'shop-flavor', `Gold: 🪙 ${run.player.gold}`));
  const grid = $('div', 'shop-grid');
  const addBuy = (cell, label, cost, fn) => {
    const b = $('button', 'btn small', `${label} — 🪙 ${cost}`);
    b.disabled = run.player.gold < cost;
    b.onclick = () => { if (run.player.gold >= cost) { run.player.gold -= cost; sfx('coin'); fn(); showShopRefresh(s, stock, price); } };
    cell.appendChild(b);
  };
  for (const item of stock.cards) {
    if (item.sold) continue;
    const def = cardDef(item.id);
    const cell = $('div', 'shop-item');
    cell.appendChild(cardEl(cardInst(item.id), def, { playable: true, small: true }));
    addBuy(cell, 'Buy', price(item.price), () => { item.sold = true; run.player.deck.push(cardInst(item.id)); toast(`Bought ${def.name}.`); });
    grid.appendChild(cell);
  }
  for (const item of stock.relics) {
    if (item.sold) continue;
    const r = RELIC_BY_ID[item.id]; if (!r) continue;
    const cell = $('div', 'shop-item');
    cell.innerHTML = `<div class="shop-icon">${r.glyph}</div><h3>${esc(r.name)}</h3><p>${esc(r.text)}</p>`;
    addBuy(cell, 'Buy relic', price(item.price), () => { item.sold = true; gainRelic(item.id); toast(`Relic: ${r.name}.`); });
    grid.appendChild(cell);
  }
  for (const item of stock.potions) {
    if (item.sold) continue;
    const p = POTION_BY_ID[item.id]; if (!p) continue;
    const cell = $('div', 'shop-item');
    cell.innerHTML = `<div class="shop-icon">${p.glyph}</div><h3>${esc(p.name)}</h3><p>${esc(p.text)}</p>`;
    addBuy(cell, 'Buy potion', price(item.price), () => {
      if (gainPotion(item.id)) { item.sold = true; toast(`Potion: ${p.name}.`); }
      else { run.player.gold += price(item.price); toast('Potion belt is full.'); }
    });
    grid.appendChild(cell);
  }
  const rmCell = $('div', 'shop-item');
  rmCell.innerHTML = `<div class="shop-icon">✂️</div><h3>Forget a memory</h3><p>Remove one card from your deck, forever.</p>`;
  addBuy(rmCell, 'Remove a card', price(stock.removePrice || 75), () => {
    pickDeckCard('Choose a card to forget', (idx) => {
      const [gone] = run.player.deck.splice(idx, 1);
      toast(`Removed ${cardDef(gone.id).name}.`);
      showShopRefresh(s, stock, price);
    }, () => { run.player.gold += price(stock.removePrice || 75); showShopRefresh(s, stock, price); });
  });
  grid.appendChild(rmCell);
  s.appendChild(grid);
  const leave = $('button', 'btn primary', 'Leave the merchant →');
  leave.onclick = () => showMap();
  s.appendChild(leave);
  saveRun(run);
}

// ---------------------------------------------------------------- rest / event / treasure
function showRest(restState) {
  setBg(run.act);
  const s = screen('rest-screen');
  s.appendChild(topHud());
  const bonus = run.player.relics.reduce((b, id) => {
    const r = RELIC_BY_ID[id];
    return r && r.hook === 'restHealBonus' ? b + r.value : b;
  }, 0);
  const healAmt = Math.floor(run.player.maxHp * 0.35) + bonus;
  const alsoUpgrade = run.player.relics.some((id) => RELIC_BY_ID[id] && RELIC_BY_ID[id].hook === 'restUpgradeAlso');
  s.appendChild($('h2', 'screen-title', '🔥 A dry ledge, a small fire'));
  s.appendChild($('p', 'flavor', 'The lantern rests. So do you. Choose one' + (alsoUpgrade ? ' — your relic lets you do both.' : '.')));
  const row = $('div', 'rest-options');
  let healed = !!(restState && restState.healed), upgraded = !!(restState && restState.upgraded);
  const done = () => { if (alsoUpgrade ? (healed && upgraded) : (healed || upgraded)) showMap(); };
  const healBtn = $('button', 'rest-option', `<span class="choice-glyph">💤</span><h3>Rest</h3><p>Heal ${healAmt} HP (${run.player.hp}/${run.player.maxHp})</p>`);
  healBtn.onclick = () => {
    run.player.hp = Math.min(run.player.maxHp, run.player.hp + healAmt);
    healed = true; healBtn.disabled = true; sfx('heal');
    toast(`Rested. HP ${run.player.hp}/${run.player.maxHp}.`);
    if (!alsoUpgrade) showMap(); else done();
  };
  const upBtn = $('button', 'rest-option', `<span class="choice-glyph">🔨</span><h3>Sharpen a memory</h3><p>Upgrade one card in your deck.</p>`);
  upBtn.onclick = () => {
    pickDeckCard('Choose a card to upgrade', (idx) => {
      run.player.deck[idx].up = true; upgraded = true; upBtn.disabled = true; sfx('coin');
      toast(`Upgraded ${cardDef(run.player.deck[idx].id).name}+.`); sfx('upgrade');
      if (!alsoUpgrade) showMap(); else { showRest({ healed, upgraded }); }
    }, () => showRest({ healed, upgraded }), (inst) => !inst.up && cardDef(inst.id).rarity !== 'curse');
  };
  row.appendChild(healBtn); row.appendChild(upBtn);
  s.appendChild(row);
  if (alsoUpgrade) {
    const leave = $('button', 'btn', 'Leave when ready →');
    leave.onclick = () => showMap();
    s.appendChild(leave);
  }
  saveRun(run);
}


function showEvent() {
  setBg(run.act);
  const s = screen('event-screen');
  s.appendChild(topHud());
  const ev = run.rng.pick(EVENTS);
  s.appendChild($('div', 'event-glyph', ev.glyph));
  s.appendChild($('h2', 'screen-title', esc(ev.name)));
  s.appendChild($('p', 'event-text', esc(ev.text)));
  const col = $('div', 'choice-list');
  for (const choice of ev.choices) {
    const b = $('button', 'choice-btn', `<strong>${esc(choice.label)}</strong><span>${esc(choice.detail || '')}</span>`);
    const cost = choice.outcome && choice.outcome.gold < 0 ? -choice.outcome.gold : 0;
    if (cost > run.player.gold) { b.disabled = true; b.title = `Needs ${cost} gold`; }
    b.onclick = () => resolveEvent(choice);
    col.appendChild(b);
  }
  s.appendChild(col);
  saveRun(run);
}

function resolveEvent(choice) {
  const o = choice.outcome || {};
  const p = run.player;
  const notes = [];
  if (o.gold) { p.gold = Math.max(0, p.gold + o.gold); notes.push(`${o.gold > 0 ? '+' : ''}${o.gold} gold`); }
  if (o.hp) { p.hp += o.hp; notes.push(`${o.hp > 0 ? '+' : ''}${o.hp} HP`); }
  if (o.maxHp) { p.maxHp += o.maxHp; p.hp += o.maxHp; notes.push(`+${o.maxHp} max HP`); }
  if (o.healPct) { const h = Math.floor(p.maxHp * o.healPct / 100); p.hp = Math.min(p.maxHp, p.hp + h); notes.push(`healed ${h}`); }
  if (o.shards) { meta.shards = (meta.shards || 0) + o.shards; saveMeta(meta); notes.push(`+${o.shards} ember shards`); }
  if (o.curse) {
    const pool = NEUTRAL_CARDS.filter((c) => c.rarity === 'curse');
    if (pool.length) { const c = run.rng.pick(pool); p.deck.push(cardInst(c.id)); notes.push(`cursed: ${c.name}`); }
  }
  if (o.card) {
    let ids = rollCardChoices(run.rng, run.cls, run.act, 3);
    if (o.card === 'rare') {
      const rares = ids.filter((id) => cardDef(id).rarity === 'rare');
      const uncommons = ids.filter((id) => cardDef(id).rarity === 'uncommon');
      ids = rares.length ? rares : (uncommons.length ? uncommons : ids);
    }
    if (ids[0]) { p.deck.push(cardInst(ids[0])); notes.push(`gained ${cardDef(ids[0]).name}`); }
  }
  if (o.relic) { const r = gainRelic(rollRelic(run.rng, p.relics)); if (r) notes.push(`relic: ${r.name}`); }
  if (o.potion) { const pid = rollPotion(run.rng); if (gainPotion(pid)) notes.push(`potion: ${POTION_BY_ID[pid].name}`); }
  if (o.upgradeRandom) {
    const cands = p.deck.filter((c) => !c.up && cardDef(c.id).rarity !== 'curse');
    if (cands.length) { const c = run.rng.pick(cands); c.up = true; notes.push(`upgraded ${cardDef(c.id).name}+`); }
  }
  if (notes.length) toast(notes.join(' · '));
  sfx('coin');
  if (p.hp <= 0) return runOver(false);
  if (o.removeCard) {
    return pickDeckCard('Choose a card to remove', (idx) => {
      const [gone] = p.deck.splice(idx, 1);
      toast(`Removed ${cardDef(gone.id).name}.`);
      showMap();
    }, () => showMap());
  }
  if (o.fight) return startCombat(o.fight === 'elite' ? 'elite' : 'combat');
  showMap();
}

function showTreasure() {
  setBg(run.act);
  const s = screen('treasure-screen');
  s.appendChild(topHud());
  s.appendChild($('div', 'event-glyph', '🎁'));
  s.appendChild($('h2', 'screen-title', 'A keeper’s cache'));
  const gold = 40 + run.rng.int(0, 40) + run.act * 15;
  const relic = gainRelic(rollRelic(run.rng, run.player.relics));
  run.player.gold += gold;
  const lines = [`🪙 +${gold} gold`];
  if (relic) lines.push(`${relic.glyph} ${relic.name} — ${relic.text}`);
  const pid = rollPotion(run.rng);
  if (gainPotion(pid)) lines.push(`🧪 ${POTION_BY_ID[pid].name}`);
  s.appendChild($('div', 'reward-lines', lines.map((l) => `<p>${esc(l)}</p>`).join('')));
  const b = $('button', 'btn primary', 'Take it and climb →');
  b.onclick = () => showMap();
  s.appendChild(b);
  sfx('coin');
  saveRun(run);
}

// ---------------------------------------------------------------- overlays
function overlay(title) {
  const back = $('div', 'overlay');
  const panel = $('div', 'modal');
  panel.innerHTML = `<h2>${esc(title)}</h2>`;
  const close = $('button', 'btn small modal-close', '✕ Close');
  close.onclick = () => back.remove();
  panel.appendChild(close);
  back.appendChild(panel);
  back.onclick = (e) => { if (e.target === back) back.remove(); };
  document.body.appendChild(back);
  return panel;
}
function showDeck() {
  if (!run) return;
  const panel = overlay(`Deck — ${run.player.deck.length} cards`);
  const grid = $('div', 'deck-grid');
  const sorted = run.player.deck.slice().sort((a, b) =>
    cardDef(a.id).name.localeCompare(cardDef(b.id).name));
  for (const inst of sorted) grid.appendChild(cardEl(inst, cardDef(inst.id), { playable: true, small: true }));
  panel.appendChild(grid);
}
function showPile(title, pile) {
  const panel = overlay(`${title} — ${pile.length}`);
  const grid = $('div', 'deck-grid');
  for (const inst of pile) grid.appendChild(cardEl(inst, cardDef(inst.id), { playable: true, small: true }));
  if (!pile.length) grid.appendChild($('p', '', 'Empty.'));
  panel.appendChild(grid);
}
function pickDeckCard(title, onPick, onCancel, filter) {
  const s = screen('pick-screen');
  s.appendChild(topHud());
  s.appendChild($('h2', 'screen-title', esc(title)));
  const grid = $('div', 'deck-grid pick-grid');
  run.player.deck.forEach((inst, idx) => {
    if (filter && !filter(inst)) return;
    const el = cardEl(inst, cardDef(inst.id), { playable: true, small: true, onClick: () => onPick(idx) });
    grid.appendChild(el);
  });
  s.appendChild(grid);
  const cancel = $('button', 'btn', '← Back');
  cancel.onclick = () => (onCancel ? onCancel() : showMap());
  s.appendChild(cancel);
}

function showHow() {
  const panel = overlay('How to play LANTERNFALL');
  panel.appendChild($('div', 'how-text', `
    <p>🏮 You are a <strong>lantern-keeper</strong> climbing the flooded Hollow Spire.
    Pick a class, then climb a branching map through <strong>3 acts</strong> to the Ember Crown.</p>
    <p>⚔️ In combat you draw 5 cards and gain ⚡ energy each turn. Play cards, then
    <strong>End turn</strong>. The badge above each enemy is its <strong>intent</strong> — plan around it.</p>
    <p>🛡️ Block absorbs damage and fades at turn start. 🔥 Burn and ☠️ Poison tick at
    the start of the victim's turn. Weak = −25% damage dealt, Vulnerable = +50% taken.</p>
    <p>💀 Elites and 🎁 caches grant <strong>relics</strong> (permanent powers). 🧪 Potions are
    one-shot — click them in the top bar. 🔥 Rest sites heal or upgrade a card.
    🪙 Shops sell cards, relics, potions, and forgetting.</p>
    <p>After each fight, add one of three cards — or skip for gold. A lean deck is a bright lantern.</p>
    <p>🏮 <strong>Lantern Light</strong> fades by 1 each turn. Exhausting a card or felling a foe feeds the flame (+2). At 8+ light you gain +1 energy; at 0 the darkness bites for 3 HP. Sometimes the right play is to burn a memory just to see.</p>
    <p>Death is not the end: every run earns <strong>Ember Shards</strong> for permanent unlocks
    in the ledger. Win to raise your <strong>Ascension</strong>. The 🌒 Daily climb is the same
    Spire for everyone, today only.</p>
    <p>Keys: 1–9 play a card · Space end turn · D deck · Esc close.</p>`));
}

function showLedger() {
  const s = screen('ledger-screen');
  setBg(1);
  s.appendChild($('h1', 'wordmark small', '📜 Ember Ledger'));
  s.appendChild($('p', 'title-tag', `Ember Shards: 🔶 ${meta.shards || 0} · Runs ${meta.runs || 0} · Victories ${meta.wins || 0} · Ascension unlocked ${meta.ascension || 0}`));
  const grid = $('div', 'meta-grid');
  const owned = new Set(meta.unlocked || []);
  for (const u of META_UNLOCKS) {
    const cell = $('div', 'unlock-card' + (owned.has(u.id) ? ' owned' : ''));
    cell.innerHTML = `<h3>${esc(u.name)}</h3><p>${esc(u.desc)}</p>`;
    if (owned.has(u.id)) cell.appendChild($('span', 'unlock-owned', '✓ Lit'));
    else {
      const b = $('button', 'btn small', `Unlock — 🔶 ${u.cost}`);
      b.disabled = (meta.shards || 0) < u.cost;
      b.onclick = () => {
        meta.shards -= u.cost;
        meta.unlocked = [...(meta.unlocked || []), u.id];
        saveMeta(meta); sfx('coin'); showLedger();
      };
      cell.appendChild(b);
    }
    grid.appendChild(cell);
  }
  s.appendChild(grid);
  const ledger = loadLedger();
  if (ledger.length) {
    s.appendChild($('h2', 'screen-title', 'Past expeditions'));
    const table = $('div', 'ledger-table');
    table.innerHTML = ledger.map((r) =>
      `<div class="ledger-row"><span>${r.date}</span><span>${esc((CLASS_BY_ID[r.cls] || {}).name || r.cls)}</span>
       <span>${r.won ? '👑 Crown lit' : '💀 Act ' + r.act + ' · Floor ' + r.floor}</span>
       <span>Score ${r.score}</span><span>🔶 ${r.shards}</span>${r.daily ? '<span>🌒 daily</span>' : ''}</div>`).join('');
    s.appendChild(table);
  }
  const back = $('button', 'btn primary', '← Back to the lantern');
  back.onclick = () => showTitle();
  s.appendChild(back);
}

// ---------------------------------------------------------------- run end
function runOver(won) {
  run.over = true;
  run.won = won;
  computeScore(run);
  const shards = awardShards(run);
  meta.shards = (meta.shards || 0) + shards;
  meta.runs = (meta.runs || 0) + 1;
  if (won) {
    meta.wins = (meta.wins || 0) + 1;
    meta.ascension = Math.max(meta.ascension || 0, run.ascension + 1);
  }
  meta.bestScore = Math.max(meta.bestScore || 0, run.score);
  saveMeta(meta);
  recordRun(run, shards);
  clearSave();
  combat = null;
  setBg(won ? 3 : run.act);
  const s = screen('end-screen');
  s.innerHTML = `<div class="end-glyph">${won ? '👑' : '🏮'}</div>
    <h1 class="game-title">${won ? 'THE CROWN IS LIT' : 'THE LIGHT GUTTERS'}</h1>
    <p class="tagline">${won
      ? 'Dawn pours down the Spire like warm water. The floods recede. You remember everything.'
      : `The dark takes another keeper on Act ${run.act}, floor ${run.floor}. The shards remember the way.`}</p>
    <div class="end-stats">
      <div><strong>${run.score}</strong><span>Score</span></div>
      <div><strong>${run.floor}</strong><span>Floors climbed</span></div>
      <div><strong>${run.kills}</strong><span>Foes felled</span></div>
      <div><strong>${run.player.deck.length}</strong><span>Cards in deck</span></div>
      <div><strong>${run.player.relics.length}</strong><span>Relics</span></div>
      <div><strong>🔶 ${shards}</strong><span>Shards earned</span></div>
    </div>`;
  const again = $('button', 'btn primary', '🏮 Restart — light another lantern');
  again.onclick = () => showTitle();
  s.appendChild(again);
  const ledgerBtn = $('button', 'btn', '📜 Ember ledger');
  ledgerBtn.onclick = () => showLedger();
  s.appendChild(ledgerBtn);
  sfx(won ? 'win' : 'lose');
}

// ---------------------------------------------------------------- shots
// Engineered screenshot scenes: ?shot=title|map|combat|reward|deck|boss
// Each drives the real game into a real, dense, mid-run state.
function shotSetup(clsId) {
  run = newRun(clsId, 'shot-seed-lanternfall', {});
  run.floor = 9; run.act = 2; run.kills = 11; run.elites = 1;
  run.map = run.map; // act-1 map shape is fine visually; regenerate for act 2
  const extra = ['w_avalanche', 'w_bastion', 'n_guardian_angel'];
  for (const id of extra) { try { if (cardDef(id)) run.player.deck.push(cardInst(id, id === 'w_avalanche')); } catch { /* data ids may differ */ } }
  run.player.hp = Math.floor(run.player.maxHp * 0.72);
  run.player.gold = 214;
  for (const id of ['r_ember_vial', 'r_tide_lens', 'r_stone_heart', 'r_glass_eye']) { try { gainRelic(id); } catch { /* ignore */ } }
  if (!run.player.potions.length) { try { gainPotion(rollPotion(run.rng)); gainPotion(rollPotion(run.rng)); } catch { /* ignore */ } }
  computeScore(run);
}
function runShot(name) {
  if (name === 'title') { showTitle(); return; }
  shotSetup('warden');
  if (name === 'map') {
    run.pos = run.map.startIds[0];
    run.visited = [run.pos];
    showMap();
  } else if (name === 'combat' || name === 'boss') {
    const tier = name === 'boss' ? 'boss' : 'elite';
    if (name === 'boss') { run.act = 3; run.floor = 41; }
    startCombat(tier);
    // Play a block card if present so block/status/score visibly live.
    const idx = run.player.hand.findIndex((c) => (cardDef(c.id).fx || {}).block);
    if (idx >= 0) { playCard(combat, idx, -1); run.cardsPlayed += 1; }
    renderCombat(name === 'boss' ? '👑 The Ember Crown guardian — burn it down, keeper.' :
      '💀 Elite fight — read its intent, spend your block wisely, finish it.');
  } else if (name === 'reward') {
    showReward('elite');
  } else if (name === 'deck') {
    showMap();
    showDeck();
  } else if (name === 'shop') {
    showShop();
  } else {
    showTitle();
  }
}

// ---------------------------------------------------------------- boot
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const back = document.querySelector('.overlay');
    if (back) back.remove();
    if (selectedHand >= 0 && combat) { selectedHand = -1; renderCombat(''); }
    return;
  }
  if (!combat || !run) {
    if ((e.key === 'd' || e.key === 'D') && run) showDeck();
    return;
  }
  if (e.key === ' ') { e.preventDefault(); doEndTurn(); }
  else if (/^[1-9]$/.test(e.key)) {
    const i = Number(e.key) - 1;
    if (selectedHand >= 0) { if (combat.enemies[i] && combat.enemies[i].alive) doPlayCard(selectedHand, i); }
    else if (i < run.player.hand.length) onHandClick(i);
  } else if (e.key === 'd' || e.key === 'D') showDeck();
});

const params = new URLSearchParams(location.search);
if (params.has('selftest')) {
  const results = runSelfTests();
  const s = screen('selftest-screen');
  const passed = results.filter((r) => r.ok).length;
  s.innerHTML = `<h1>LANTERNFALL self-test: ${passed}/${results.length}</h1>` +
    results.map((r) => `<p>${r.ok ? '✅' : '❌'} ${esc(r.name)} ${r.detail ? '— ' + esc(r.detail) : ''}</p>`).join('');
  document.title = `selftest ${passed}/${results.length}`;
} else if (params.has('shot')) {
  runShot(params.get('shot'));
} else {
  showTitle();
}
