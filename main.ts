/* main.ts — Stardust Voyage entrypoint (Node 22 stdlib only, erasable TypeScript).
   Copies game/ and screenshots/ from this repository to the output directory
   and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
   Two runs write the same bytes: no timestamps, no randomness, sorted walks.
   Fails loudly instead of handing in a bad entry: the output directory must
   never be the repository itself, and the dossier must fit the 1.5 MiB cap. */
import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

if (outDir === repoRoot || outDir.startsWith(repoRoot + '/')) {
  throw new Error(`refusing to write output inside the repository: ${outDir}`);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

for (const name of ['game', 'screenshots']) {
  const src = join(repoRoot, name);
  if (!existsSync(src)) throw new Error(`missing ${name}/ in repository`);
  cpSync(src, join(outDir, name), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
if (dossier.length > 1572864) {
  throw new Error(`dossier.json is ${dossier.length} bytes, over the 1.5 MiB cap`);
}
const dossierPath = join(outDir, 'dossier.json');
writeFileSync(dossierPath, dossier);
console.log(`wrote ${dossierPath} (${statSync(dossierPath).size} bytes)`);
