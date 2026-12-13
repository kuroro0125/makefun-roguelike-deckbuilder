// rng.js — deterministic seeded RNG (mulberry32 + string hash) for runs, maps and rewards.

// Hash any string to a uint32 seed (xmur3-style avalanche).
export function hashSeed(str) {
  const s = String(str == null ? '' : str);
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

// Seed string for the daily run; same date string => same run for everyone.
export function dailySeed(dateStr) {
  const d = dateStr || new Date().toISOString().slice(0, 10);
  return 'lanternfall-daily:' + d;
}

// makeRng(seedStringOrNumber) -> deterministic rng object.
// next(): [0,1) float. int(lo,hi): inclusive integer. pick(arr): element.
// shuffle(arr): Fisher-Yates in place, returns the same array.
// chance(p): true with probability p. weighted(items, weightFn): one item.
export function makeRng(seed) {
  let state = (typeof seed === 'number' ? seed >>> 0 : hashSeed(seed)) >>> 0;
  if (state === 0) state = 0x9e3779b9;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  const rng = {
    next,
    int(lo, hi) {
      lo = Math.ceil(lo);
      hi = Math.floor(hi);
      if (hi < lo) { const tmp = lo; lo = hi; hi = tmp; }
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    pick(arr) {
      if (!arr || arr.length === 0) return undefined;
      return arr[Math.floor(next() * arr.length)];
    },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    },
    chance(p) {
      return next() < p;
    },
    weighted(items, weightFn) {
      if (!items || items.length === 0) return undefined;
      let total = 0;
      const weights = items.map((it) => {
        const w = Math.max(0, Number(weightFn(it)) || 0);
        total += w;
        return w;
      });
      if (total <= 0) return rng.pick(items);
      let roll = next() * total;
      for (let i = 0; i < items.length; i++) {
        roll -= weights[i];
        if (roll < 0) return items[i];
      }
      return items[items.length - 1];
    },
  };
  return rng;
}
