/**
 * FILE: scripts/lighthouse.mjs
 * PURPOSE: Official Lighthouse run (ARCHITECTURE section 10): mobile preset, default simulated
 *          throttling, 3 runs per page, median per category. Serves the build with the real CSP.
 * USED BY: `npm run lighthouse`, the verify round (VERIFY.md).
 *
 * Environment variables (both optional):
 *   PORT      port for the temporary server (default 4173)
 *   DIST_DIR  build folder inside the project (default "dist")
 * Output: a table in the terminal and .tmp/lighthouse-<PORT>/summary.json
 * Exit code: 0 = every median >= 90, 1 = a median below 90 or a problem.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { readDistDir, readPort, startServer } from './serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const GATE = 90; // every category must reach this (AC-G2)
const TARGET = 93; // aim for this (headroom, L-33)
const RUNS = 3;

// The pages from ARCHITECTURE section 10. ?seed= fills the choices; the app removes it from the URL.
const PAGES = [
  { name: 'Welcome', path: '/' },
  { name: 'Results', path: '/?seed=lunch-basic#/results' },
  { name: 'Detail', path: '/?seed=lunch-basic#/recipe/mujaddara' },
];
const CATEGORIES = [
  ['performance', 'Performance'],
  ['accessibility', 'Accessibility'],
  ['best-practices', 'Best Practices'],
  ['seo', 'SEO'],
];

const USAGE = `Usage: npm run lighthouse
  Runs Lighthouse 3 times on 3 pages (mobile preset, default simulated throttling) and
  prints the median score per category. Exit code 1 if any median is below ${GATE}.
  Env: PORT      port for the temporary server (default 4173)
       DIST_DIR  build folder inside the project (default "dist")
  Example: PORT=4231 DIST_DIR=.tmp/dist-t20 npm run lighthouse
  Output: .tmp/lighthouse-<PORT>/summary.json`;

/** Median of a list of numbers. */
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Turns one Lighthouse result (lhr) into plain numbers. */
function pick(lhr) {
  const scores = {};
  for (const [id] of CATEGORIES) scores[id] = Math.round((lhr.categories[id]?.score ?? 0) * 100);
  const failedSeo = (lhr.categories.seo?.auditRefs ?? [])
    .map((ref) => lhr.audits[ref.id])
    .filter((a) => a && a.score !== null && a.score < 1 && a.scoreDisplayMode !== 'notApplicable' && a.scoreDisplayMode !== 'manual')
    .map((a) => a.id);
  return {
    scores,
    lcp: lhr.audits['largest-contentful-paint']?.numericValue ?? 0,
    cls: lhr.audits['cumulative-layout-shift']?.numericValue ?? 0,
    tbt: lhr.audits['total-blocking-time']?.numericValue ?? 0,
    failedSeo,
    runtimeError: lhr.runtimeError ? lhr.runtimeError.code + ": " + lhr.runtimeError.message : null,
  };
}

/** Best-effort delete of a Chrome profile folder (Windows may keep files locked for a moment). */
async function cleanup(dir) {
  for (let i = 0; i < 5; i++) {
    try {
      rmSync(dir, { recursive: true, force: true });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

async function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    process.stdout.write(USAGE + '\n');
    return 0;
  }
  const port = readPort();
  const distDir = readDistDir();
  const outDir = path.join(root, '.tmp', `lighthouse-${port}`);
  mkdirSync(outDir, { recursive: true });

  let server;
  try {
    server = await startServer({ port, distDir });
  } catch (err) {
    if (err && err.code === 'EADDRINUSE') throw new Error(`PORT ${port} is already in use. Choose another PORT.`);
    throw err;
  }

  const results = [];
  try {
    const base = `http://127.0.0.1:${port}`;
    for (const page of PAGES) {
      const runs = [];
      for (let i = 1; i <= RUNS; i++) {
        const profile = path.join(outDir, `profile-${page.name}-${i}`);
        // chrome-launcher needs the profile folder to exist already, otherwise it hangs.
        mkdirSync(profile, { recursive: true });
        const chrome = await chromeLauncher.launch({
          chromePath: chromium.executablePath(),
          userDataDir: profile,
          chromeFlags: ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run'],
        });
        try {
          // No config and no throttling flags: Lighthouse defaults = mobile + simulated throttling.
          const result = await lighthouse(base + page.path, {
            port: chrome.port,
            output: 'json',
            logLevel: 'error',
            onlyCategories: CATEGORIES.map(([id]) => id),
          });
          if (!result) throw new Error(`No Lighthouse result for ${page.name}`);
          runs.push(pick(result.lhr));
        } finally {
          await chrome.kill();
          await cleanup(profile);
        }
      }
      results.push({ page: page.name, url: base + page.path, runs });
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  // Build the summary and the table.
  let failed = false;
  const warnings = [];
  const summary = { port, distDir: path.relative(root, distDir), gate: GATE, target: TARGET, pages: [] };
  const lines = [];
  for (const r of results) {
    const medians = {};
    for (const [id] of CATEGORIES) medians[id] = median(r.runs.map((x) => x.scores[id]));
    const metrics = {
      lcpMs: Math.round(median(r.runs.map((x) => x.lcp))),
      cls: Number(median(r.runs.map((x) => x.cls)).toFixed(4)),
      tbtMs: Math.round(median(r.runs.map((x) => x.tbt))),
    };
    summary.pages.push({ page: r.page, url: r.url, runs: r.runs, medians, metrics });
    lines.push(`${r.page} (${r.url})`);
    for (const [id, label] of CATEGORIES) {
      const m = medians[id];
      const runList = r.runs.map((x) => x.scores[id]).join('/');
      let flag = 'ok';
      if (m < GATE) {
        flag = 'FAIL (below gate)';
        failed = true;
      } else if (m < TARGET) {
        flag = 'warning (below target)';
        warnings.push(`${r.page} ${label}: ${m}`);
      }
      lines.push(
        `  ${label.padEnd(15)} runs ${runList.padEnd(9)} median ${String(m).padStart(3)}  gate margin ${String(m - GATE).padStart(3)}  target margin ${String(m - TARGET).padStart(3)}  ${flag}`,
      );
    }
    lines.push(`  LCP ${metrics.lcpMs} ms, CLS ${metrics.cls}, TBT ${metrics.tbtMs} ms`);
    const seoFails = new Set(r.runs.flatMap((x) => x.failedSeo));
    if (seoFails.size > 0) {
      lines.push(`  SEO audits not fully passed: ${[...seoFails].join(', ')}`);
      if (seoFails.size === 1 && seoFails.has('robots-txt')) {
        lines.push(
          '  Note: only robots-txt fails. Cause: the audit fetches robots.txt from the page and the CSP connect-src none blocks it. public/robots.txt is valid. Known and documented (ARCHITECTURE sections 10 and 14); the CSP is not weakened.',
        );
      }
    }
  }
  process.stdout.write(lines.join('\n') + '\n');
  if (warnings.length > 0) process.stdout.write(`WARNING: below the target ${TARGET}: ${warnings.join('; ')}\n`);
  writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  process.stdout.write(`Summary written to ${path.relative(root, path.join(outDir, 'summary.json'))}\n`);
  process.stdout.write(failed ? `Lighthouse FAILED: a median is below ${GATE}.\n` : `Lighthouse OK: every median >= ${GATE}.\n`);
  return failed ? 1 : 0;
}

try {
  process.exitCode = await main();
} catch (err) {
  process.stderr.write(`Lighthouse failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
}
