// Lantern League — make.fun entry program (Node 22, standard library only).
//
// The game itself is the static site in game/ (canvas, ES modules, no
// network, no library). This program hands it in: it empties the output
// folder's contents (never the folder itself, and never chmods it — the
// grader runs as another user), copies game/ and screenshots/ across, and
// writes dossier.json with the vendored make.fun library so the judge
// reads exactly the files that were handed in.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB, at most 993 entries
// and 48 MiB under game/, paths under game/ at most 1000 bytes, and the
// dossier text budget that shapes the outline the judge reads.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function emptyContentsOnly(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyEntryInto(outputDir: string): void {
  emptyContentsOnly(outputDir);
  cpSync(join(here, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
}

copyEntryInto(out);

const screenshotCount = existsSync(join(out, 'screenshots'))
  ? readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.')).length
  : 0;
if (screenshotCount < 3 || screenshotCount > 4) {
  console.error(`main.ts: screenshots/ holds ${screenshotCount} images; the entry needs 3 or 4`);
  process.exitCode = 1;
} else {
  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(
      `Lantern League handed in: game/, ${screenshotCount} screenshots and dossier.json (${dossier.length} bytes) in ${out}`,
    );
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
