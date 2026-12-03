/**
 * FILE: scripts/check-budget.mjs
 * PURPOSE: Checks the size of the built site against the budget (ARCHITECTURE section 10).
 * USED BY: `npm run budget`, the verify round (VERIFY.md).
 *
 * Environment variable (optional):
 *   DIST_DIR  folder with the build, must be inside the project (default "dist")
 *
 * Numbers come from scripts/budget.config.json. All sizes are gzip level 9, in bytes.
 *   app-added JS = (entry chunk gz) - baselineJsGzBytes   must be <= appAddedMaxBytes
 *   data chunks  = (all other JS chunks gz, together)      must be <= dataMaxBytes
 *   CSS          = (all CSS files gz, together)            must be <= cssMaxBytes
 * Exit code 0 = within budget, 1 = a breach or a problem.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { readDistDir } from './serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.join(root, 'scripts', 'budget.config.json');

const USAGE = `Usage: npm run budget
  Checks the gzip size of the built files against scripts/budget.config.json.
  Env: DIST_DIR  build folder inside the project (default "dist")
  Example: DIST_DIR=.tmp/dist-qa npm run budget
  Exit code 0 = within budget, 1 = breach or problem.`;

/** Gzip size in bytes of one file. */
function gzSize(file) {
  return gzipSync(readFileSync(file), { level: 9 }).length;
}

/** Lists the files of <dist>/assets with one extension. */
function listAssets(distDir, ext) {
  const dir = path.join(distDir, 'assets');
  return readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f));
}

/** Finds the entry chunk: the script that index.html loads. */
function findEntry(distDir) {
  const html = readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const match = /<script[^>]+src="([^"]+\.js)"/.exec(html);
  if (!match || !match[1]) throw new Error('index.html has no script tag with a .js file');
  return path.resolve(distDir, match[1]);
}

function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    process.stdout.write(USAGE + '\n');
    return 0;
  }
  const distDir = readDistDir();
  const cfg = JSON.parse(readFileSync(configPath, 'utf8'));

  const entry = findEntry(distDir);
  const entryGz = gzSize(entry);
  const dataGz = listAssets(distDir, '.js')
    .filter((f) => path.resolve(f) !== entry)
    .reduce((sum, f) => sum + gzSize(f), 0);
  const cssGz = listAssets(distDir, '.css').reduce((sum, f) => sum + gzSize(f), 0);

  if (typeof cfg.baselineJsGzBytes !== 'number') {
    process.stderr.write(
      `baselineJsGzBytes in scripts/budget.config.json is null. The entry chunk is ${entryGz} bytes gz, but the baseline must be the size of an EMPTY React + ReactDOM build (see VERIFY.md, "Budget baseline"). Set it, then run again.\n`,
    );
    return 1;
  }
  const appAdded = entryGz - cfg.baselineJsGzBytes;

  const rows = [
    ['App-added JS (entry - baseline)', appAdded, cfg.appAddedMaxBytes],
    ['Data chunks (JS, gz)', dataGz, cfg.dataMaxBytes],
    ['CSS (gz)', cssGz, cfg.cssMaxBytes],
  ];
  process.stdout.write(`Build: ${path.relative(root, distDir)}\n`);
  process.stdout.write(`Entry chunk ${path.basename(entry)}: ${entryGz} B gz, baseline ${cfg.baselineJsGzBytes} B gz\n`);
  let failed = false;
  for (const [name, size, max] of rows) {
    const ok = size <= max;
    if (!ok) failed = true;
    process.stdout.write(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${size} B of ${max} B (${(size / 1024).toFixed(1)} KB of ${(max / 1024).toFixed(1)} KB)\n`);
  }
  process.stdout.write(failed ? 'Budget BREACHED.\n' : 'Budget OK.\n');
  return failed ? 1 : 0;
}

try {
  process.exitCode = main();
} catch (err) {
  process.stderr.write(`Budget check failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
}
