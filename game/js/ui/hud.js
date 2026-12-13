// LANTERNFALL HUD: top status bar, toast notifications, floating combat numbers.
import { relicEl, potionEl } from './cardview.js';

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
const ACT_NAMES = { 1: 'Act I', 2: 'Act II', 3: 'Act III' };

// hudEl(state, callbacks) — state fields (all optional except hp/maxHp):
//   classDef|cls|class {name,title,glyph} or className/classGlyph strings,
//   hp, maxHp, gold, shards, act, floor, deck (array) or deckCount,
//   relics [def objects or id strings], potions [def objects or null],
//   potionSlots, ascension, daily (bool), seed (string)
// callbacks: onDeck, onMap, onPotion(potion, index), onMute, onMenu, onHelp
//   (a button is rendered only when its callback is provided; Deck/Map always show)
export function hudEl(state, cb = {}) {
  const cls = state.classDef || state.cls || state.class || {};
  const hud = el('header', 'hud');

  const left = el('div', 'hud-left');
  left.appendChild(el('span', 'hud-class-glyph', cls.glyph || state.classGlyph || '🏮'));
  const names = el('div', 'hud-class-names');
  names.appendChild(el('div', 'hud-class-name', cls.name || state.className || 'Lantern-Keeper'));
  if (cls.title) names.appendChild(el('div', 'hud-class-title', cls.title));
  left.appendChild(names);
  hud.appendChild(left);

  const hpBox = el('div', 'hud-hp');
  hpBox.appendChild(el('span', 'hud-hp-label', 'HP'));
  const bar = el('div', 'hp-bar');
  const pct = state.maxHp > 0 ? Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100)) : 0;
  const fill = el('div', 'hp-fill' + (pct <= 30 ? ' low' : ''));
  fill.style.width = pct + '%';
  bar.appendChild(fill);
  bar.appendChild(el('span', 'hp-text', state.hp + ' / ' + state.maxHp));
  hpBox.appendChild(bar);
  hud.appendChild(hpBox);

  const gold = el('div', 'hud-stat gold');
  gold.title = 'Gold';
  gold.append(el('span', 'stat-icon', '◉'), document.createTextNode(String(state.gold != null ? state.gold : 0)));
  hud.appendChild(gold);

  if (state.shards != null) {
    const shards = el('div', 'hud-stat shards');
    shards.title = 'Ember Shards (meta-progression)';
    shards.append(el('span', 'stat-icon', '✦'), document.createTextNode(String(state.shards)));
    hud.appendChild(shards);
  }

  const floor = el('div', 'hud-stat floor');
  floor.title = 'Current floor';
  const actLabel = ACT_NAMES[state.act] || (state.act ? 'Act ' + state.act : '');
  floor.textContent = [actLabel, state.floor != null ? 'Floor ' + state.floor : '']
    .filter(Boolean).join(' · ') || 'The Hollow Spire';
  hud.appendChild(floor);

  const badges = el('div', 'hud-badges');
  if (state.ascension) badges.appendChild(el('span', 'badge ascension', 'Ascension ' + state.ascension));
  if (state.daily) badges.appendChild(el('span', 'badge daily', 'Daily'));
  if (state.seed) badges.appendChild(el('span', 'badge seed', '#' + state.seed));
  if (badges.children.length) hud.appendChild(badges);

  const relics = el('div', 'hud-relics');
  for (const r of state.relics || []) {
    relics.appendChild(typeof r === 'object' && r
      ? relicEl(r, { small: true })
      : (() => { const s = el('span', 'relic small'); s.title = String(r);
                 s.appendChild(el('span', 'relic-glyph', '✦')); return s; })());
  }
  hud.appendChild(relics);

  const potions = el('div', 'hud-potions');
  const slots = state.potionSlots != null ? state.potionSlots
    : Math.max(3, (state.potions || []).length);
  for (let i = 0; i < slots; i++) {
    const p = (state.potions || [])[i] || null;
    potions.appendChild(potionEl(p, {
      small: true,
      onClick: p && cb.onPotion ? () => cb.onPotion(p, i) : null,
    }));
  }
  hud.appendChild(potions);

  hud.appendChild(el('div', 'hud-spacer'));

  const actions = el('div', 'hud-actions');
  const deckCount = state.deckCount != null ? state.deckCount
    : Array.isArray(state.deck) ? state.deck.length : 0;
  const deckBtn = el('button', 'hud-btn deck-btn', '🂡 Deck (' + deckCount + ')');
  deckBtn.type = 'button';
  if (cb.onDeck) deckBtn.addEventListener('click', cb.onDeck);
  actions.appendChild(deckBtn);
  const mapBtn = el('button', 'hud-btn map-btn', '🗺 Map');
  mapBtn.type = 'button';
  if (cb.onMap) mapBtn.addEventListener('click', cb.onMap);
  actions.appendChild(mapBtn);
  if (cb.onHelp) {
    const b = el('button', 'hud-btn help-btn', '?');
    b.type = 'button'; b.title = 'How to play';
    b.addEventListener('click', cb.onHelp);
    actions.appendChild(b);
  }
  if (cb.onMute) {
    const b = el('button', 'hud-btn mute-btn', state.muted ? '🔇' : '🔊');
    b.type = 'button'; b.title = 'Toggle sound';
    b.addEventListener('click', cb.onMute);
    actions.appendChild(b);
  }
  if (cb.onMenu) {
    const b = el('button', 'hud-btn menu-btn', '☰');
    b.type = 'button'; b.title = 'Menu';
    b.addEventListener('click', cb.onMenu);
    actions.appendChild(b);
  }
  hud.appendChild(actions);
  return hud;
}

// toast(text, opts{kind:'good'|'bad'|'gold', ms}) — transient banner under the HUD.
export function toast(text, opts = {}) {
  let root = document.getElementById('toast-root');
  if (!root) {
    root = el('div');
    root.id = 'toast-root';
    document.body.appendChild(root);
  }
  const node = el('div', 'toast' + (opts.kind ? ' ' + opts.kind : ''), text);
  root.appendChild(node);
  const ms = opts.ms != null ? opts.ms : 2600;
  setTimeout(() => {
    node.classList.add('leaving');
    setTimeout(() => node.remove(), 380);
  }, ms);
  return node;
}

// floatNum(anchorEl, text, cls) — rising combat number over an element.
// cls: 'dmg' | 'big' | 'heal' | 'block' | 'gold' | 'status' | 'player' (combinable).
export function floatNum(anchorEl, text, cls = 'dmg') {
  const node = el('div', 'float-num ' + cls, String(text));
  let x = window.innerWidth / 2;
  let y = window.innerHeight / 3;
  if (anchorEl && anchorEl.getBoundingClientRect) {
    const r = anchorEl.getBoundingClientRect();
    x = r.left + r.width / 2 + (Math.random() * 44 - 22);
    y = r.top + r.height * 0.32;
  }
  node.style.left = x + 'px';
  node.style.top = y + 'px';
  document.body.appendChild(node);
  setTimeout(() => node.remove(), 1200);
  return node;
}
