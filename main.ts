// Ember Ice — hand-in program (Node 22, standard library only).
//
// Checks every game script parses, copies game/ and screenshots/ to the
// output directory, and writes /output/dossier.json with buildDossier
// from vendor/makefun-game.ts. Exits 0 on a valid entry, 1 naming the
// broken file otherwise.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// `new URL('.', import.meta.url)` already resolves to this file's
// directory (with a trailing slash); no dirname call — dirname would
// strip the last path segment.
const REPO_DIR = fileURLToPath(new URL('.', import.meta.url));
const GAME_DIR = join(REPO_DIR, 'game');
const SHOTS_DIR = join(REPO_DIR, 'screenshots');
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Every .js / .mjs under game/ must parse as a module. A broken file
// fails the hand-in and names the file.
function collectScripts(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) collectScripts(path, out);
    else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.mjs'))) out.push(path);
  }
  return out;
}

function checkParses(path) {
  const code = readFileSync(path, 'utf8');
  const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: code,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    const detail = (result.stderr || 'parse error').trim().split('\n').slice(0, 3).join(' ');
    fail(`broken script: ${relative(REPO_DIR, path)} — ${detail}`);
  }
}

// Make an entry writable before removing it, bottom-up: directories
// 0o700, files 0o600, children before their parent.
function chmodTree(path) {
  const stats = lstatSync(path);
  if (stats.isDirectory()) {
    for (const entry of readdirSync(path)) chmodTree(join(path, entry));
    chmodSync(path, 0o700);
  } else {
    chmodSync(path, 0o600);
  }
}

// Clear only the entries inside the output directory, never the
// directory itself.
function clearOutput(dir) {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    chmodTree(path);
    rmSync(path, { recursive: true, force: true });
  }
}

const scripts = collectScripts(GAME_DIR, []).sort();
if (scripts.length === 0) fail('no game scripts found under game/');
for (const script of scripts) checkParses(script);

clearOutput(OUTPUT_DIR);
cpSync(GAME_DIR, join(OUTPUT_DIR, 'game'), { recursive: true });
cpSync(SHOTS_DIR, join(OUTPUT_DIR, 'screenshots'), { recursive: true });

let dossier;
try {
  dossier = buildDossier(OUTPUT_DIR, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
} catch (error) {
  fail(`dossier refused: ${error instanceof Error ? error.message : String(error)}`);
}
writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
console.log(`main.ts: wrote ${scripts.length} scripts, game/, screenshots/ and dossier.json to ${OUTPUT_DIR}`);
