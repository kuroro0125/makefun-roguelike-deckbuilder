// LANTERNFALL card view: builds card, relic, potion and pile DOM elements (no game logic).

const KEYWORDS = [
  ['exhaust', 'Exhaust'], ['ethereal', 'Ethereal'],
  ['innate', 'Innate'], ['retain', 'Retain'],
];
const CLS_LABEL = { warden: 'Warden', witch: 'Witch', tide: 'Tidecaller', neutral: 'Neutral' };

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

// cardEl(inst, def, opts{playable, selected, onClick, small, price, canAfford, disabled, sold})
// inst may be null (shop/reward preview) or {id, up, uid}. Returns a .card element.
export function cardEl(inst, def, opts = {}) {
  const up = !!(inst && inst.up);
  const rarity = def.rarity || 'common';
  const card = el('div', [
    'card', 'rarity-' + rarity, 'cls-' + (def.cls || 'neutral'),
    'type-' + (def.type || 'skill'),
    up ? 'upgraded' : '',
    opts.small ? 'small' : '',
    opts.selected ? 'selected' : '',
    opts.disabled ? 'disabled' : '',
    opts.sold ? 'sold' : '',
    opts.playable === false ? 'unplayable' : (opts.onClick ? 'playable' : 'hoverable'),
  ].filter(Boolean).join(' '));
  card.style.setProperty('--hue', String(def.hue != null ? def.hue : 40));
  card.dataset.cardId = def.id || '';
  if (inst && inst.uid != null) card.dataset.uid = String(inst.uid);
  card.title = def.name + (up ? '+' : '');

  const cost = def.cost;
  const costEl = el('div', 'card-cost' + (cost === -1 ? ' x-cost' : ''),
    cost === -1 ? 'X' : cost === -2 ? '✕' : String(cost));
  if (opts.canAfford === false) costEl.classList.add('unaffordable');
  card.appendChild(costEl);

  card.appendChild(el('div', 'card-name', def.name + (up ? '+' : '')));

  const art = el('div', 'card-art');
  art.appendChild(el('span', 'card-cls-gem'));
  art.appendChild(el('span', 'card-glyph', def.glyph || '✦'));
  card.appendChild(art);

  const type = el('div', 'card-type');
  const typeWord = (def.type || 'skill').replace(/^./, c => c.toUpperCase());
  type.append(document.createTextNode(typeWord + ' · '));
  type.appendChild(el('span', 'card-rarity-word', rarity === 'curse' ? 'Curse' : rarity));
  card.appendChild(type);

  const body = el('div', 'card-text');
  body.appendChild(el('span', 'card-rules', (up && def.upText) ? def.upText : (def.text || '')));
  const fx = (up && def.upFx) ? def.upFx : (def.fx || {});
  const kws = KEYWORDS.filter(([k]) => fx[k]).map(([, label]) => label);
  if (kws.length) {
    const row = el('span', 'card-keywords');
    for (const k of kws) row.appendChild(el('span', 'kw', k));
    body.appendChild(row);
  }
  card.appendChild(body);

  const foot = el('div', 'card-foot');
  foot.appendChild(el('span', 'card-cls-label', CLS_LABEL[def.cls] || 'Neutral'));
  foot.appendChild(el('span', 'card-target-label',
    def.target === 'all' ? 'All foes' : def.target === 'self' ? 'Self' : 'Foe'));
  card.appendChild(foot);

  if (opts.price != null) {
    card.appendChild(el('div',
      'price-tag' + (opts.canAfford === false ? ' cant-afford' : ''),
      '◉ ' + opts.price));
  }
  if (opts.onClick && !opts.disabled && !opts.sold) {
    card.addEventListener('click', ev => opts.onClick(ev, inst, def));
  }
  return card;
}

// relicEl(relic, opts{small, showName, showText, onClick, price, canAfford, sold})
export function relicEl(relic, opts = {}) {
  const root = el('div', [
    'relic', 'rarity-' + (relic.rarity || 'common'),
    opts.small ? 'small' : '', opts.onClick ? 'clickable' : '', opts.sold ? 'sold' : '',
  ].filter(Boolean).join(' '));
  root.dataset.relicId = relic.id || '';
  root.title = relic.name + (relic.text ? ' — ' + relic.text : '');
  root.appendChild(el('span', 'relic-glyph', relic.glyph || '✦'));
  if (opts.showName) root.appendChild(el('span', 'relic-name', relic.name));
  if (opts.showText && relic.text) root.appendChild(el('span', 'relic-text', relic.text));
  if (opts.price != null) {
    root.appendChild(el('span',
      'price-tag' + (opts.canAfford === false ? ' cant-afford' : ''), '◉ ' + opts.price));
  }
  if (opts.onClick && !opts.sold) root.addEventListener('click', ev => opts.onClick(ev, relic));
  return root;
}

// potionEl(potion|null, opts{small, showName, showText, onClick, price, canAfford, sold})
// A null potion renders an empty slot.
export function potionEl(potion, opts = {}) {
  if (!potion) {
    const empty = el('div', 'potion empty' + (opts.small ? ' small' : ''));
    empty.title = 'Empty potion slot';
    empty.appendChild(el('span', 'potion-glyph', '·'));
    return empty;
  }
  const root = el('div', [
    'potion', opts.small ? 'small' : '',
    opts.onClick ? 'clickable' : '', opts.sold ? 'sold' : '',
  ].filter(Boolean).join(' '));
  root.dataset.potionId = potion.id || '';
  root.title = potion.name + (potion.text ? ' — ' + potion.text : '');
  root.appendChild(el('span', 'potion-glyph', potion.glyph || '🧪'));
  if (opts.showName) root.appendChild(el('span', 'potion-name', potion.name));
  if (opts.showText && potion.text) root.appendChild(el('span', 'potion-text', potion.text));
  if (opts.price != null) {
    root.appendChild(el('span',
      'price-tag' + (opts.canAfford === false ? ' cant-afford' : ''), '◉ ' + opts.price));
  }
  if (opts.onClick && !opts.sold) root.addEventListener('click', ev => opts.onClick(ev, potion));
  return root;
}

const PILE_GLYPHS = { draw: '🂠', discard: '♻', exhaust: '🔥', deck: '🂡' };

// pileEl(label, count, onClick) — label like 'Draw' / 'Discard' / 'Exhaust' / 'Deck'.
export function pileEl(label, count, onClick) {
  const key = String(label).toLowerCase();
  const root = el('button', 'pile' + (key === 'exhaust' ? ' exhaust' : ''));
  root.type = 'button';
  root.title = label + ' pile — ' + count + ' cards';
  root.appendChild(el('span', 'pile-glyph', PILE_GLYPHS[key] || '🂠'));
  root.appendChild(el('span', 'pile-count', String(count)));
  root.appendChild(el('span', 'pile-label', label));
  if (onClick) root.addEventListener('click', ev => onClick(ev));
  return root;
}
