// Ember Ice — the entrypoint the grader runs (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library, no
// network request). This program hands it in: it checks every game script
// parses, copies game/ and screenshots/ from beside this file to /output,
// and writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every .js file under game/src, by relative path. */
function gameScripts(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) found.push(...gameScripts(join(dir, entry.name), rel));
    else if (entry.isFile() && entry.name.endsWith('.js')) found.push(rel);
  }
  return found.sort();
}

/**
 * Fail loudly when a game script does not parse: the grader runs the game,
 * so a broken script is a broken entry, and this is where it is caught.
 * `node --input-type=module --check` parses the file from stdin as a module.
 */
function checkScripts(scripts: string[]): string[] {
  const broken: string[] = [];
  for (const rel of scripts) {
    try {
      execFileSync('node', ['--input-type=module', '--check'], {
        input: readFileSync(join(here, 'game', 'src', rel)),
        stdio: ['pipe', 'ignore', 'pipe'],
      });
    } catch (err) {
      const detail = (err as { stderr?: Buffer }).stderr?.toString().trim().split('\n')[0] ?? 'does not parse';
      broken.push(`game/src/${rel}: ${detail}`);
    }
  }
  return broken;
}

/** What is wrong with the output directory, in plain lines, for the report. */
function whatsWrong(): string[] {
  const wrong: string[] = [];
  const gameDir = join(out, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) wrong.push('game/index.html is missing (the page a browser opens)');
  else if (statSync(join(gameDir, 'index.html')).size > INDEX_HTML_MAX_BYTES) wrong.push('game/index.html is over 1 MiB');
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) wrong.push('screenshots/ is missing (it holds the PNG or JPEG screenshots)');
  else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length === 0) wrong.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > DOSSIER_MAX_IMAGES) wrong.push(`screenshots/ has ${shots.length} files (max ${DOSSIER_MAX_IMAGES})`);
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > DOSSIER_MAX_BYTES) wrong.push(`screenshots/${name} is ${bytes} bytes (max ${DOSSIER_MAX_BYTES})`);
    }
  }
  return wrong;
}

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// 1. The game's scripts must parse before anything is copied.
const scripts = gameScripts(join(here, 'game', 'src'));
if (scripts.length === 0) fail('game/src/ holds no scripts — nothing to hand in.');
const broken = checkScripts(scripts);
if (broken.length > 0) {
  fail(`the game does not parse (${broken.length} broken script${broken.length === 1 ? '' : 's'}):\n  ${broken.join('\n  ')}`);
}

// 2. Copy the game and its screenshots to the output directory.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// 3. Write the dossier, or say plainly why it cannot be written.
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = whatsWrong();
  const lines = [
    'main.ts: no dossier.json written: buildDossier refuses this entry.',
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ];
  fail(lines.join('\n'));
}

const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.')).sort();
console.log(`ember-ice: ${scripts.length} scripts, ${shots.length} screenshots (${shots.join(', ')}), dossier written to ${join(out, 'dossier.json')}`);
