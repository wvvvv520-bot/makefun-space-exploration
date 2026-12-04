/* main.ts — Stardust Voyage entrypoint (Node 22 stdlib only, erasable TypeScript).
   Copies game/ and screenshots/ from this repository to the output directory
   and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
   Two runs write the same bytes: no timestamps, no randomness, sorted walks.
   Fails loudly instead of handing in a bad entry: the output directory must
   never be the repository itself, and the dossier must fit the 1.5 MiB cap.
   Grader-safe: /output is a mount point the program may not remove, rename
   or chmod, so only its entries are cleared, never the directory itself;
   files copied out of the read-only repository keep read-only modes, so
   stale copies are made writable before removal and fresh copies are left
   readable by any user. */
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

if (outDir === repoRoot || outDir.startsWith(repoRoot + '/')) {
  throw new Error(`refusing to write output inside the repository: ${outDir}`);
}

mkdirSync(outDir, { recursive: true });

// Make every entry under a path writable (files 0644, directories 0755),
// so a stale copy left by an earlier run can be removed and the fresh
// output stays readable by any user, as the grader requires.
function makeWritable(path: string): void {
  const st = statSync(path);
  if (st.isDirectory()) {
    chmodSync(path, 0o755);
    for (const entry of readdirSync(path)) makeWritable(join(path, entry));
  } else {
    chmodSync(path, 0o644);
  }
}

// Clear only the entries inside the output directory, never the directory
// itself: in the grader /output is a mount point the program may not remove,
// rename or chmod (rmSync('/output') fails with EACCES and exits 1).
// It starts empty there, so this is a no-op in grading and a real clean-up
// for local runs that reuse an output folder.
for (const entry of readdirSync(outDir)) {
  const child = join(outDir, entry);
  makeWritable(child);
  rmSync(child, { recursive: true, force: true });
}

for (const name of ['game', 'screenshots']) {
  const src = join(repoRoot, name);
  if (!existsSync(src)) throw new Error(`missing ${name}/ in repository`);
  cpSync(src, join(outDir, name), { recursive: true });
}

// Copies out of the read-only repository keep read-only modes; leave them
// readable (and directories enterable) by any user.
makeWritable(join(outDir, 'game'));
makeWritable(join(outDir, 'screenshots'));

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
