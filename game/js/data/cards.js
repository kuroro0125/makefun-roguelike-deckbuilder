// Card registry: aggregates every class pool plus neutrals, with id lookup helpers.
import { WARDEN_CARDS } from './cards-warden.js';
import { WITCH_CARDS } from './cards-witch.js';
import { TIDE_CARDS } from './cards-tide.js';
import { NEUTRAL_CARDS } from './cards-neutral.js';

export const ALL_CARDS = [...WARDEN_CARDS, ...WITCH_CARDS, ...TIDE_CARDS, ...NEUTRAL_CARDS];

export const CARD_BY_ID = Object.fromEntries(ALL_CARDS.map((c) => [c.id, c]));

export function cardDef(id) {
  return CARD_BY_ID[id] || null;
}

// Cards a class can be offered: its own pool plus non-curse neutrals.
export function cardsForClass(cls) {
  return ALL_CARDS.filter((c) => c.cls === cls || (c.cls === 'neutral' && c.rarity !== 'curse'));
}
