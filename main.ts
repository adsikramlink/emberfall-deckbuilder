// Emberfall — Roguelike Deckbuilder: entry packager.
//
// The playable game lives in game/ as one self-contained page that a desktop
// browser opens offline. This program's only job is to hand that game in:
// it stages game/ and screenshots/ into the output directory and asks the
// vendored make.fun library to summarise them into dossier.json, which is
// the document the judge reads.
//
// Where the files land:
//   - in the grader: /output
//   - on a dev machine: whatever MAKEFUN_OUTPUT_DIR points at, e.g.
//       MAKEFUN_OUTPUT_DIR=/tmp/deck-out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// Directory this file sits in, so the entry works from any working directory.
const entryRoot = dirname(fileURLToPath(import.meta.url));

// The grader's gate values for this bounty. text_max_bytes decides how much
// source the dossier carries; the rest mirror the scorer's refusal caps, so
// a local run fails exactly where the scorer would.
const GATE = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

/** Copy one folder of the entry into the staging area, creating it first. */
function stageFolder(name: 'game' | 'screenshots', staging: string): void {
  const from = join(entryRoot, name);
  const to = join(staging, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  }
}

function main(): void {
  const staging = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  mkdirSync(staging, { recursive: true });

  stageFolder('game', staging);
  stageFolder('screenshots', staging);

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(staging, GATE);
  } catch (err) {
    if (err instanceof DossierError) {
      // A refused entry: say why in plain words and fail the run, so the
      // problem is fixed here instead of discovered by the scorer.
      console.error(`Emberfall entry refused: ${err.message}`);
      if (err.limit) console.error(`  cap that refused it: ${err.limit}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }

  const dossierPath = join(staging, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  console.log(`Emberfall staged in ${staging} (dossier.json ${dossier.length} bytes)`);
}

main();
