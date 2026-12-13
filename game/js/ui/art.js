// LANTERNFALL art: original inline-SVG creatures, lantern and act backdrops (no image files).

let uid = 0;
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Palette derived from an enemy's hue; eyes always lantern-amber for readability.
function pal(hue) {
  const h = ((hue % 360) + 360) % 360;
  return {
    body: `hsl(${h},42%,34%)`, dark: `hsl(${h},48%,17%)`, deep: `hsl(${h},55%,10%)`,
    light: `hsl(${h},62%,58%)`, glow: `hsl(${h},95%,68%)`,
    eye: '#ffd27a', ink: '#0a1420',
  };
}
const eyes = (p, x, y, gap, r = 5) =>
  `<circle cx="${x - gap}" cy="${y}" r="${r}" fill="${p.eye}"/><circle cx="${x + gap}" cy="${y}" r="${r}" fill="${p.eye}"/>` +
  `<circle cx="${x - gap}" cy="${y}" r="${r * 2.1}" fill="${p.eye}" opacity=".22"/><circle cx="${x + gap}" cy="${y}" r="${r * 2.1}" fill="${p.eye}" opacity=".22"/>`;

const SHAPES = {
  wisp: p => `
    <path d="M100 14 C126 52 148 78 148 116 a48 46 0 1 1 -96 0 C52 78 74 52 100 14Z" fill="${p.body}"/>
    <path d="M100 44 C116 70 128 88 128 114 a28 27 0 1 1 -56 0 C72 88 84 70 100 44Z" fill="${p.light}" opacity=".75"/>
    <path d="M66 150 q-16 20 -34 16 q16 -6 20 -24Z" fill="${p.body}"/>
    <path d="M134 150 q16 20 34 16 q-16 -6 -20 -24Z" fill="${p.body}"/>
    <path d="M84 164 q4 16 -6 24 q14 -4 16 -20Z" fill="${p.light}" opacity=".8"/>
    <path d="M116 164 q-4 16 6 24 q-14 -4 -16 -20Z" fill="${p.light}" opacity=".8"/>
    ${eyes(p, 100, 108, 17, 6)}
    <ellipse cx="100" cy="128" rx="7" ry="9" fill="${p.deep}"/>`,
  brute: p => `
    <path d="M52 62 q-30 -26 -44 -8 q20 4 26 26Z" fill="${p.dark}"/>
    <path d="M148 62 q30 -26 44 -8 q-20 4 -26 26Z" fill="${p.dark}"/>
    <path d="M46 84 q-34 26 -26 74 l26 6 q-4 -44 12 -64Z" fill="${p.dark}"/>
    <path d="M154 84 q34 26 26 74 l-26 6 q4 -44 -12 -64Z" fill="${p.dark}"/>
    <circle cx="30" cy="166" r="17" fill="${p.body}"/><circle cx="170" cy="166" r="17" fill="${p.body}"/>
    <path d="M58 58 h84 l14 108 a10 10 0 0 1 -10 12 H54 a10 10 0 0 1 -10 -12Z" fill="${p.body}"/>
    <path d="M58 58 h84 l5 40 H53Z" fill="${p.light}" opacity=".55"/>
    <path d="M72 128 h56 l4 34 H68Z" fill="${p.dark}" opacity=".55"/>
    ${eyes(p, 100, 88, 19, 5.5)}
    <path d="M70 108 h60 l-6 18 H76Z" fill="${p.deep}"/>
    <path d="M78 108 l5 12 5 -12 M98 108 l5 12 5 -12 M116 108 l4 10 4 -10" fill="#f2e3c2"/>`,
  serpent: p => `
    <path d="M38 172 q62 -34 118 -8 q18 8 10 18 q-64 22 -124 4 q-14 -6 -4 -14Z" fill="${p.dark}"/>
    <path d="M100 168 C58 140 132 118 104 84 C88 64 92 44 112 30" fill="none" stroke="${p.body}" stroke-width="34" stroke-linecap="round"/>
    <path d="M100 168 C58 140 132 118 104 84 C88 64 92 44 112 30" fill="none" stroke="${p.light}" stroke-width="12" stroke-linecap="round" opacity=".5" stroke-dasharray="4 15"/>
    <path d="M84 96 q-30 -6 -40 -30 q24 2 36 18Z" fill="${p.glow}" opacity=".8"/>
    <path d="M118 66 q26 -14 30 -38 q-22 8 -30 26Z" fill="${p.glow}" opacity=".8"/>
    <ellipse cx="122" cy="34" rx="27" ry="20" fill="${p.body}" transform="rotate(-18 122 34)"/>
    <path d="M140 44 q22 4 30 16 l-26 2Z" fill="${p.dark}"/>
    <path d="M166 58 l16 8 M166 58 l18 -2" stroke="#ff7a6b" stroke-width="3.5" stroke-linecap="round"/>
    ${eyes(p, 118, 28, 11, 4.5)}`,
  moth: p => `
    <path d="M94 92 C46 40 8 44 12 88 C15 122 58 124 92 110Z" fill="${p.body}"/>
    <path d="M106 92 C154 40 192 44 188 88 C185 122 142 124 108 110Z" fill="${p.body}"/>
    <path d="M92 116 C56 112 34 132 46 156 C56 176 86 162 94 138Z" fill="${p.dark}"/>
    <path d="M108 116 C144 112 166 132 154 156 C144 176 114 162 106 138Z" fill="${p.dark}"/>
    <circle cx="52" cy="84" r="13" fill="${p.glow}" opacity=".85"/><circle cx="52" cy="84" r="6" fill="${p.deep}"/>
    <circle cx="148" cy="84" r="13" fill="${p.glow}" opacity=".85"/><circle cx="148" cy="84" r="6" fill="${p.deep}"/>
    <circle cx="70" cy="140" r="7" fill="${p.light}" opacity=".8"/><circle cx="130" cy="140" r="7" fill="${p.light}" opacity=".8"/>
    <path d="M92 52 q-22 -30 -42 -34 M108 52 q22 -30 42 -34" fill="none" stroke="${p.light}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="48" cy="17" r="6" fill="${p.glow}"/><circle cx="152" cy="17" r="6" fill="${p.glow}"/>
    <ellipse cx="100" cy="112" rx="21" ry="56" fill="${p.light}"/>
    <path d="M82 92 h36 M80 112 h40 M82 132 h36" stroke="${p.dark}" stroke-width="4" opacity=".5"/>
    ${eyes(p, 100, 66, 10, 6)}`,
  golem: p => `
    <path d="M40 96 l-22 52 24 10 16 -46Z" fill="${p.dark}"/><path d="M160 96 l22 52 -24 10 -16 -46Z" fill="${p.dark}"/>
    <rect x="14" y="150" width="34" height="30" rx="7" fill="${p.body}"/><rect x="152" y="150" width="34" height="30" rx="7" fill="${p.body}"/>
    <path d="M56 66 h88 l10 96 a8 8 0 0 1 -8 9 H54 a8 8 0 0 1 -8 -9Z" fill="${p.body}"/>
    <path d="M66 30 h68 l8 38 H58Z" fill="${p.light}"/>
    <path d="M56 66 h88 l3 30 H53Z" fill="${p.dark}" opacity=".45"/>
    <path d="M100 100 l-12 26 16 12 -8 30" fill="none" stroke="${p.glow}" stroke-width="4" stroke-linecap="round"/>
    <path d="M70 116 l-14 18 M134 110 l12 22" stroke="${p.glow}" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <circle cx="100" cy="122" r="11" fill="${p.glow}"/><circle cx="100" cy="122" r="20" fill="${p.glow}" opacity=".25"/>
    ${eyes(p, 100, 50, 16, 5)}
    <path d="M82 60 h36" stroke="${p.deep}" stroke-width="5" stroke-linecap="round"/>`,
  eye: p => `
    <path d="M64 138 q-10 30 -28 40 M88 146 q-4 30 -16 42 M112 146 q4 30 16 42 M136 138 q10 30 28 40" fill="none" stroke="${p.dark}" stroke-width="11" stroke-linecap="round"/>
    <path d="M100 22 C146 22 178 62 182 96 C164 132 134 150 100 150 C66 150 36 132 18 96 C22 62 54 22 100 22Z" fill="#e9e2d2"/>
    <path d="M100 22 C146 22 178 62 182 96 C150 74 50 74 18 96 C22 62 54 22 100 22Z" fill="${p.body}"/>
    <circle cx="100" cy="94" r="40" fill="${p.glow}"/><circle cx="100" cy="94" r="40" fill="none" stroke="${p.dark}" stroke-width="5"/>
    <circle cx="100" cy="94" r="19" fill="${p.deep}"/><circle cx="93" cy="86" r="6" fill="#fff" opacity=".9"/>
    <path d="M40 52 l-14 -16 M74 34 l-6 -20 M126 34 l6 -20 M160 52 l14 -16" stroke="${p.dark}" stroke-width="6" stroke-linecap="round"/>
    <path d="M52 128 q48 22 96 0" fill="none" stroke="#c0453e" stroke-width="3" opacity=".55"/>`,
  crab: p => `
    <path d="M48 138 l-34 26 M56 152 l-26 30 M152 138 l34 26 M144 152 l26 30" stroke="${p.dark}" stroke-width="10" stroke-linecap="round"/>
    <path d="M44 104 q-40 -8 -42 -44 q30 -8 44 18 q20 -20 34 -6 q-14 26 -36 32Z" fill="${p.body}"/>
    <path d="M156 104 q40 -8 42 -44 q-30 -8 -44 18 q-20 -20 -34 -6 q14 26 36 32Z" fill="${p.body}"/>
    <path d="M34 168 a66 52 0 0 1 132 0Z" fill="${p.body}"/>
    <path d="M52 140 a50 38 0 0 1 96 0Z" fill="${p.light}" opacity=".6"/>
    <path d="M100 96 v58 M66 108 q10 24 6 46 M134 108 q-10 24 -6 46" stroke="${p.dark}" stroke-width="4" fill="none" opacity=".55"/>
    <path d="M84 98 q-4 -26 -16 -36 M116 98 q4 -26 16 -36" stroke="${p.dark}" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="66" cy="58" r="11" fill="${p.eye}"/><circle cx="134" cy="58" r="11" fill="${p.eye}"/>
    <circle cx="66" cy="58" r="5" fill="${p.deep}"/><circle cx="134" cy="58" r="5" fill="${p.deep}"/>
    <path d="M82 158 h36" stroke="${p.deep}" stroke-width="5" stroke-linecap="round"/>`,
  shade: p => `
    <path d="M100 12 C140 34 156 84 162 178 q-30 -14 -62 -14 q-32 0 -62 14 C44 84 60 34 100 12Z" fill="${p.dark}"/>
    <path d="M100 12 C126 30 140 70 146 150 q-22 -10 -46 -10 q-24 0 -46 10 C60 70 74 30 100 12Z" fill="${p.body}" opacity=".8"/>
    <ellipse cx="100" cy="66" rx="30" ry="36" fill="${p.deep}"/>
    ${eyes(p, 100, 64, 12, 5)}
    <path d="M88 88 q12 7 24 0" fill="none" stroke="${p.glow}" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M56 116 q-26 10 -34 34 M144 116 q26 10 34 34" fill="none" stroke="${p.dark}" stroke-width="13" stroke-linecap="round"/>
    <path d="M24 150 l-8 22 M176 150 l8 22" stroke="${p.glow}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="100" cy="126" r="9" fill="#ffb347"/><circle cx="100" cy="126" r="19" fill="#ffb347" opacity=".28"/>
    <path d="M100 104 v13 M88 140 h24" stroke="#ffb347" stroke-width="3.5" stroke-linecap="round"/>`,
  bloom: p => `
    <path d="M100 176 C96 140 96 118 100 96" stroke="#2e6b3e" stroke-width="13" fill="none" stroke-linecap="round"/>
    <path d="M98 150 q-40 4 -56 -22 q34 -8 54 8Z" fill="#35794a"/>
    <path d="M102 162 q40 4 56 -22 q-34 -8 -54 8Z" fill="#2e6b3e"/>
    ${[0, 45, 90, 135, 180, 225, 270, 315].map(a =>
      `<ellipse cx="100" cy="34" rx="17" ry="34" fill="${p.body}" transform="rotate(${a} 100 74)"/>`).join('')}
    ${[22, 112, 202, 292].map(a =>
      `<ellipse cx="100" cy="44" rx="12" ry="25" fill="${p.light}" transform="rotate(${a} 100 74)"/>`).join('')}
    <circle cx="100" cy="74" r="31" fill="${p.glow}"/>
    <circle cx="100" cy="74" r="31" fill="none" stroke="${p.dark}" stroke-width="4" opacity=".5"/>
    ${eyes(p, 100, 70, 11, 4.5)}
    <path d="M86 86 q14 10 28 0" fill="none" stroke="${p.deep}" stroke-width="4" stroke-linecap="round"/>
    <path d="M92 90 l4 10 5 -9 M106 90 l4 10 5 -9" fill="#fff"/>`,
  crown: p => `
    <path d="M52 178 L66 92 h68 l14 86 q-48 -14 -96 0Z" fill="${p.dark}"/>
    <path d="M66 92 h68 l6 54 q-40 -12 -80 0Z" fill="${p.body}"/>
    <path d="M100 96 l-14 62 h28Z" fill="${p.glow}" opacity=".75"/>
    <path d="M58 108 q-30 16 -34 48 M142 108 q30 16 34 48" fill="none" stroke="${p.dark}" stroke-width="14" stroke-linecap="round"/>
    <circle cx="24" cy="162" r="13" fill="${p.glow}"/><circle cx="24" cy="162" r="24" fill="${p.glow}" opacity=".25"/>
    <path d="M176 156 v-74 M162 96 q14 -20 28 0" stroke="#e9b93c" stroke-width="6" fill="none" stroke-linecap="round"/>
    <ellipse cx="100" cy="66" rx="29" ry="33" fill="#e9e2d2"/>
    <path d="M64 44 L58 8 l24 20 L100 2 l18 26 24 -20 -6 36Z" fill="#e9b93c"/>
    <circle cx="58" cy="8" r="6" fill="#ffd24d"/><circle cx="100" cy="2" r="7" fill="#ffd24d"/><circle cx="142" cy="8" r="6" fill="#ffd24d"/>
    <circle cx="100" cy="34" r="7" fill="#c0453e"/>
    ${eyes(p, 100, 64, 12, 4.5)}
    <path d="M86 84 h28" stroke="${p.deep}" stroke-width="4" stroke-linecap="round"/>`,
};

// enemyArt(def, size) -> inline SVG string for def.shape/hue/glyph.
export function enemyArt(def, size = 212) {
  const p = pal(def.hue != null ? def.hue : 200);
  const shape = SHAPES[def.shape] || SHAPES.wisp;
  const id = 'aura' + (++uid);
  const glyph = def.glyph
    ? `<circle cx="172" cy="172" r="16" fill="#0e1e2b" stroke="#ffb347" stroke-width="2"/>` +
      `<text x="172" y="178" text-anchor="middle" font-size="16">${esc(def.glyph)}</text>`
    : '';
  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="${esc(def.name || 'enemy')}">` +
    `<defs><radialGradient id="${id}" cx="50%" cy="46%" r="55%">` +
    `<stop offset="0%" stop-color="${p.glow}" stop-opacity=".38"/>` +
    `<stop offset="62%" stop-color="${p.glow}" stop-opacity=".10"/>` +
    `<stop offset="100%" stop-color="${p.glow}" stop-opacity="0"/></radialGradient></defs>` +
    `<circle cx="100" cy="100" r="96" fill="url(#${id})"/>` +
    `<ellipse cx="100" cy="186" rx="66" ry="10" fill="#000" opacity=".45"/>` +
    shape(p) + glyph + `</svg>`;
}

// lanternSvg(size) -> the keeper's lantern, amber glass with a living flame.
export function lanternSvg(size = 118) {
  const id = 'lamp' + (++uid);
  return `<svg viewBox="0 0 120 150" width="${size}" height="${Math.round(size * 1.25)}" role="img" aria-label="lantern">` +
    `<defs><radialGradient id="${id}" cx="50%" cy="54%" r="52%">` +
    `<stop offset="0%" stop-color="#fff3cf"/><stop offset="42%" stop-color="#ffb347"/>` +
    `<stop offset="100%" stop-color="#e07f1f" stop-opacity=".15"/></radialGradient></defs>` +
    `<circle cx="60" cy="82" r="56" fill="url(#${id})" opacity=".5"/>` +
    `<path d="M60 4 v14" stroke="#8a744c" stroke-width="4" stroke-linecap="round"/>` +
    `<circle cx="60" cy="24" r="8" fill="none" stroke="#c9a45c" stroke-width="4"/>` +
    `<path d="M34 48 L60 30 L86 48Z" fill="#2b3f4f" stroke="#c9a45c" stroke-width="2.5"/>` +
    `<path d="M38 48 h44 l6 62 H32Z" fill="url(#${id})" stroke="#c9a45c" stroke-width="3"/>` +
    `<path d="M60 60 C70 76 74 86 74 96 a14 13 0 1 1 -28 0 C46 86 50 76 60 60Z" fill="#fff3cf"/>` +
    `<path d="M60 78 C65 87 67 92 67 97 a7 7 0 1 1 -14 0 C53 92 55 87 60 78Z" fill="#e07f1f"/>` +
    `<path d="M46 48 l-3 62 M74 48 l3 62 M34 79 h52" stroke="#2b3f4f" stroke-width="3.5" opacity=".8"/>` +
    `<rect x="30" y="110" width="60" height="9" rx="3" fill="#2b3f4f" stroke="#c9a45c" stroke-width="2"/>` +
    `<path d="M60 119 v10 M52 140 q8 6 16 0" stroke="#c0453e" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
}

// keeperSvg(hue, glyph) -> hooded lantern-keeper silhouette for class screens.
export function keeperSvg(hue = 170, size = 160) {
  const p = pal(hue);
  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="lantern keeper">` +
    `<ellipse cx="100" cy="188" rx="58" ry="9" fill="#000" opacity=".45"/>` +
    `<path d="M92 26 C124 44 134 96 140 184 q-40 -12 -80 0 C66 96 62 46 92 26Z" fill="${p.dark}"/>` +
    `<path d="M92 26 C112 40 120 84 124 150 q-24 -8 -48 0 C78 84 76 42 92 26Z" fill="${p.body}"/>` +
    `<ellipse cx="94" cy="62" rx="24" ry="28" fill="${p.deep}"/>` +
    eyes(p, 94, 60, 10, 4) +
    `<path d="M122 104 q30 4 38 26" fill="none" stroke="${p.dark}" stroke-width="12" stroke-linecap="round"/>` +
    `<g transform="translate(138,118) scale(.52)">${lanternSvg(120).replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g>` +
    `</svg>`;
}

// Deterministic pseudo-random in [0,1) from an integer seed.
const prand = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function stars(n, seed) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = (prand(seed + i) * 1280).toFixed(0);
    const y = (prand(seed + i + 900) * 380).toFixed(0);
    const r = (0.8 + prand(seed + i + 1800) * 1.7).toFixed(1);
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#dfeaf2" opacity="${(0.25 + prand(seed + i + 2700) * 0.6).toFixed(2)}"/>`;
  }
  return s;
}
function windows(x0, y0, cols, rows, dx, dy, seed, lit = 0.45) {
  let s = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (prand(seed + r * 31 + c * 7) > lit) continue;
    s += `<rect x="${x0 + c * dx}" y="${y0 + r * dy}" width="7" height="11" rx="3" fill="#ffb347" opacity="${(0.45 + prand(seed + r + c) * 0.55).toFixed(2)}"/>`;
  }
  return s;
}

// bgScene(act) -> full-bleed backdrop SVG string (1280x720, slice-cropped).
export function bgScene(act = 1) {
  const id = 'sky' + (++uid);
  const ember = act === 3;
  let mid = '';
  if (act === 1) { // flooded steps
    mid = `<path d="M340 640 L420 520 h440 l80 120Z" fill="#10222f"/>` +
      `<path d="M420 520 L480 430 h320 l60 90Z" fill="#13293a"/>` +
      `<path d="M480 430 L530 350 h220 l50 80Z" fill="#162f40"/>` +
      `<path d="M585 350 v-150 h110 v150Z" fill="#1a3648"/>` +
      `<path d="M575 200 L640 128 L705 200Z" fill="#0e2233"/>` +
      windows(606, 222, 4, 6, 20, 21, 41) + windows(548, 368, 9, 2, 22, 26, 97, 0.35) +
      `<rect x="0" y="640" width="1280" height="80" fill="#0a2536"/>` +
      [0, 1, 2, 3, 4, 5].map(i =>
        `<path d="M${140 + i * 190} ${662 + (i % 3) * 16} h${90 + (i % 2) * 60}" stroke="#7fc4e8" stroke-width="2.5" opacity=".28" stroke-linecap="round"/>`).join('') +
      `<path d="M612 648 h56 M626 672 h30" stroke="#ffb347" stroke-width="3" opacity=".5" stroke-linecap="round"/>`;
  } else if (act === 2) { // spiral spire
    let spiral = '';
    for (let i = 0; i < 26; i++) {
      const t = i / 25, y = 640 - t * 470, x = 640 + Math.sin(t * Math.PI * 3.2) * (86 - t * 46);
      spiral += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(4.5 - t * 1.6).toFixed(1)}" fill="#ffb347" opacity="${(0.35 + t * 0.6).toFixed(2)}"/>`;
    }
    mid = `<path d="M548 720 L596 210 q44 -34 88 0 L732 720Z" fill="#13293a"/>` +
      `<path d="M596 210 L640 96 L684 210Z" fill="#0e2233"/>` +
      `<circle cx="640" cy="88" r="13" fill="#ffb347"/><circle cx="640" cy="88" r="30" fill="#ffb347" opacity=".25"/>` +
      windows(606, 250, 4, 16, 20, 27, 53, 0.3) + spiral +
      `<path d="M430 720 L486 470 h52 L560 720Z" fill="#0f2434"/>` +
      `<path d="M850 720 L794 470 h-52 L720 720Z" fill="#0f2434"/>` +
      windows(492, 500, 2, 7, 20, 27, 71, 0.35) + windows(752, 500, 2, 7, 20, 27, 83, 0.35);
  } else { // ember crown
    let embers = '';
    for (let i = 0; i < 46; i++) {
      embers += `<circle cx="${(prand(i + 5) * 1280).toFixed(0)}" cy="${(720 - prand(i + 505) * 640).toFixed(0)}" r="${(1.2 + prand(i + 1005) * 2.6).toFixed(1)}" fill="#ff9a3c" opacity="${(0.3 + prand(i + 1505) * 0.65).toFixed(2)}"/>`;
    }
    mid = `<path d="M520 720 L572 300 h136 L760 720Z" fill="#1c1a26"/>` +
      `<path d="M556 300 L540 196 l52 44 L640 150 l48 90 52 -44 -16 104Z" fill="#2a1c20"/>` +
      `<circle cx="540" cy="192" r="9" fill="#ff9a3c"/><circle cx="640" cy="144" r="11" fill="#ffb347"/><circle cx="740" cy="192" r="9" fill="#ff9a3c"/>` +
      `<circle cx="640" cy="262" r="17" fill="#ff7a3c"/><circle cx="640" cy="262" r="36" fill="#ff7a3c" opacity=".28"/>` +
      windows(596, 340, 5, 12, 20, 29, 61, 0.4) + embers +
      `<path d="M380 720 L452 520 h44 L520 720Z" fill="#141420"/>` +
      `<path d="M900 720 L828 520 h-44 L760 720Z" fill="#141420"/>`;
  }
  return `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0%" stop-color="${ember ? '#1d1420' : '#10263a'}"/>` +
    `<stop offset="58%" stop-color="${ember ? '#140f1c' : '#0b1a28'}"/>` +
    `<stop offset="100%" stop-color="#07111a"/></linearGradient></defs>` +
    `<rect width="1280" height="720" fill="url(#${id})"/>` +
    stars(90, act * 131) +
    `<circle cx="1086" cy="112" r="42" fill="#e9e2d2" opacity=".92"/>` +
    `<circle cx="1068" cy="100" r="38" fill="${ember ? '#1d1420' : '#10263a'}" opacity=".55"/>` +
    `<circle cx="1086" cy="112" r="74" fill="#e9e2d2" opacity=".10"/>` +
    `<path d="M0 720 L0 560 L150 470 L300 560 L430 500 L560 590 L720 520 L880 600 L1020 510 L1160 580 L1280 530 L1280 720Z" fill="#0a1a28" opacity=".8"/>` +
    mid +
    `<ellipse cx="320" cy="636" rx="380" ry="42" fill="#bcd6e4" opacity=".07"/>` +
    `<ellipse cx="980" cy="672" rx="420" ry="46" fill="#bcd6e4" opacity=".06"/>` +
    `</svg>`;
}
