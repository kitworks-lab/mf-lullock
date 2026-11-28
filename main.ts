import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

/**
 * Lullock's deterministic dossier hand-in:
 * resolves the directory of this module for locating the game files.
 */
const here = fileURLToPath(new URL('.', import.meta.url));
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: Math.min(1000, GAME_PATH_MAX_BYTES),
};

function dossierRefusals(error: unknown): { limit: string | null; message: string }[] {
  if (error instanceof DossierError) return [{ limit: error.limit, message: error.message }];
  return [{ limit: null, message: error instanceof Error ? error.message : String(error) }];
}

try {
  mkdirSync(out, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    const source = join(here, name);
    const target = join(out, name);
    rmSync(target, { recursive: true, force: true });
    if (existsSync(source)) cpSync(source, target, { recursive: true });
  }
  const bytes = buildDossier(out, caps);
  if (bytes.length > DOSSIER_MAX_BYTES) throw new DossierError(`dossier is ${bytes.length} bytes, past ${DOSSIER_MAX_BYTES}`);
  writeFileSync(join(out, 'dossier.json'), bytes);
  console.log(`dossier.json ${bytes.length} bytes (max images ${DOSSIER_MAX_IMAGES}, index.html max ${INDEX_HTML_MAX_BYTES})`);
} catch (error) {
  const refusals = dossierRefusals(error);
  for (const refusal of refusals) console.error(`dossier refused${refusal.limit ? ` [${refusal.limit}]` : ''}: ${refusal.message}`);
  process.exitCode = 1;
}
