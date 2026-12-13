// LANTERNFALL audio: tiny WebAudio synth sound effects, no audio files.

let ctx = null;
let master = null;
let muted = false;
try { muted = localStorage.getItem('lanternfall-muted') === '1'; } catch (e) { /* private mode */ }

function ensureCtx() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function setMuted(value) {
  muted = !!value;
  try { localStorage.setItem('lanternfall-muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
  return muted;
}
export function isMuted() { return muted; }

// One oscillator blip with pitch slide and decay envelope.
function tone(freq, dur, { type = 'sine', vol = 0.25, slideTo = null, delay = 0 } = {}) {
  if (!ensureCtx()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Filtered noise burst (paper, impacts, fire).
function noise(dur, { vol = 0.2, freq = 1200, q = 0.8, delay = 0, type = 'bandpass' } = {}) {
  if (!ensureCtx()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

const RECIPES = {
  click() { tone(660, 0.07, { type: 'triangle', vol: 0.16, slideTo: 520 }); },
  select() { tone(523, 0.1, { type: 'triangle', vol: 0.18 }); tone(784, 0.14, { type: 'triangle', vol: 0.16, delay: 0.06 }); },
  card() { noise(0.16, { vol: 0.22, freq: 2400, q: 0.6 }); tone(880, 0.09, { type: 'triangle', vol: 0.07, slideTo: 620, delay: 0.02 }); },
  draw() { noise(0.12, { vol: 0.14, freq: 3000, q: 0.5 }); },
  hit() { noise(0.18, { vol: 0.34, freq: 500, q: 0.7, type: 'lowpass' }); tone(150, 0.2, { type: 'square', vol: 0.14, slideTo: 60 }); },
  hurt() { tone(220, 0.24, { type: 'sawtooth', vol: 0.13, slideTo: 110 }); noise(0.14, { vol: 0.18, freq: 700, type: 'lowpass' }); },
  block() { tone(392, 0.16, { type: 'triangle', vol: 0.2 }); tone(587, 0.2, { type: 'triangle', vol: 0.14, delay: 0.04 }); noise(0.08, { vol: 0.08, freq: 3600 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.34, { type: 'sine', vol: 0.15, delay: i * 0.09 })); },
  coin() { tone(1319, 0.09, { type: 'square', vol: 0.09 }); tone(1760, 0.22, { type: 'square', vol: 0.09, delay: 0.07 }); },
  potion() { tone(440, 0.3, { type: 'sine', vol: 0.18, slideTo: 880 }); noise(0.25, { vol: 0.07, freq: 1600 }); },
  relic() { [659, 880, 1175].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.16, delay: i * 0.1 })); },
  upgrade() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.36, { type: 'triangle', vol: 0.16, delay: i * 0.08 })); },
  burn() { noise(0.4, { vol: 0.2, freq: 900, q: 0.4 }); tone(196, 0.35, { type: 'sawtooth', vol: 0.06, slideTo: 98 }); },
  death() { tone(330, 0.55, { type: 'sawtooth', vol: 0.14, slideTo: 55 }); noise(0.5, { vol: 0.16, freq: 400, type: 'lowpass' }); },
  turn() { tone(440, 0.12, { type: 'triangle', vol: 0.14 }); tone(587, 0.16, { type: 'triangle', vol: 0.12, delay: 0.08 }); },
  error() { tone(185, 0.18, { type: 'square', vol: 0.1 }); tone(156, 0.22, { type: 'square', vol: 0.1, delay: 0.1 }); },
  boss() { tone(98, 0.9, { type: 'sawtooth', vol: 0.2, slideTo: 73 }); tone(147, 0.9, { type: 'triangle', vol: 0.16, delay: 0.12 }); noise(0.7, { vol: 0.1, freq: 300, type: 'lowpass' }); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.55, { type: 'triangle', vol: 0.18, delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, { type: 'sine', vol: 0.18, delay: i * 0.2 })); },
};

// sfx(name): card, hit, block, heal, coin, death, win, click, turn (+ extras above).
export function sfx(name) {
  if (muted) return;
  const recipe = RECIPES[name];
  if (recipe) { try { recipe(); } catch (e) { /* audio is decorative */ } }
}
