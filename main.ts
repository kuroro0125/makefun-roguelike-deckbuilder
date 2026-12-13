// LANTERNFALL hand-in (roguelike deckbuilder): copies game/ + screenshots/
// to the output dir and writes dossier.json via the kit's buildDossier.
// Deterministic across runs, no network, standard library only.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
// Clear previous contents entry-by-entry (the output dir itself may be a
// root-owned mount that cannot be removed).
for (const name of readdirSync(out)) {
  rmSync(join(out, name), { recursive: true, force: true });
}

for (const part of ['game', 'screenshots']) {
  const src = join(here, part);
  if (!existsSync(src)) throw new Error(`missing ${part}/ in repository`);
  cpSync(src, join(out, part), { recursive: true });
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
});
const dossierPath = join(out, 'dossier.json');
writeFileSync(dossierPath, dossier);
try { chmodSync(dossierPath, 0o644); } catch { /* best effort */ }
console.log(`LANTERNFALL hand-in complete: game + screenshots copied, dossier ${dossier.length} bytes`);
