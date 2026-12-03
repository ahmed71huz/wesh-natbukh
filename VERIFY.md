# VERIFY.md: how to check the project

Simple steps to check that everything works. Run the commands in the project folder. Each command prints PASS or FAIL lines, or exits with a code: 0 means good, anything else means a problem.

## 1. Quick checks (no server, no build needed)

| What | Command | Good result |
|---|---|---|
| Code style | `npm run lint` | no errors printed |
| Types | `npm run typecheck` | no errors printed |
| Unit tests | `npx vitest run` | all tests passed, 0 failed |
| Data files | `npm run validate:data` | no errors |
| Emoji list | `npm run icons:audit` | no errors |
| All four of lint, typecheck, test, build | `npm run check` | finishes without errors |

## 2. Build, budget, e2e, Lighthouse

Several people (or agents) may verify at the same time. To not collide, each one uses its own PORT and its own DIST_DIR (build folder). Both are environment variables. DIST_DIR must be inside the project and should be under `.tmp/` (git ignores it).

| Who | PORT range | DIST_DIR |
|---|---|---|
| qa | 4200-4249 | `.tmp/dist-qa` |
| reviewer | 4250-4299 | `.tmp/dist-reviewer` |
| security | 4300-4349 | `.tmp/dist-security` |
| pentest | 4350-4399 | `.tmp/dist-pentest` |
| orchestrator gate | 4173 (default) | `dist` (default) |
| T-20 (docs, Lighthouse, budget) | 4230-4239 | `.tmp/dist-t20` |

Example for the qa agent (change the names and numbers for your own row):

```
DIST_DIR=.tmp/dist-qa npm run build
DIST_DIR=.tmp/dist-qa npm run budget
PORT=4200 DIST_DIR=.tmp/dist-qa npm run test:e2e
PORT=4201 DIST_DIR=.tmp/dist-qa npm run lighthouse
```

Rules:

- Build first (`npm run build`). The budget, e2e and Lighthouse commands read the build; they do not create it.
- Use a PORT that nobody else uses. If it is busy, the command stops and the message names `PORT`. Pick another number in your range.
- On Windows with Git Bash, put `MSYS_NO_PATHCONV=1` in front if a path value gets rewritten.
- Stop a server you started by its PID only (never kill all node processes). `test:e2e` and `lighthouse` start and stop their own server, so you normally have nothing to stop.
- Output goes to `.tmp/` (`.tmp/pw-<PORT>/`, `.tmp/lighthouse-<PORT>/`). Delete your own folders when you are done.

### 2.1 Size budget

```
DIST_DIR=.tmp/dist-qa npm run budget
```

It prints three PASS or FAIL lines:

- App-added JS: the main JavaScript file (gzip) minus the baseline of an empty React + ReactDOM build. Limit 30 KB.
- Data chunks: the JavaScript files that hold the recipes and prices (gzip, together). Limit 45 KB.
- CSS: all CSS (gzip). Limit 12 KB.

The numbers are in `scripts/budget.config.json`. `baselineJsGzBytes` is the gzip size of an empty React + ReactDOM page built with the same Vite. If a React or Vite version changes, measure it again: build a page that only does `createRoot(el).render(createElement('div'))` and gzip the one JS file (level 9), then write the number into the config. If the baseline is `null`, the command stops and says so.

### 2.2 Lighthouse

```
PORT=4201 DIST_DIR=.tmp/dist-qa npm run lighthouse
```

Method (do not change it): mobile preset, default simulated throttling, the production build served by `scripts/serve.mjs` (so the real security headers are in force), 3 runs per page, the median of the 3 runs per category. Pages: Welcome `/`, Results `/?seed=lunch-basic#/results`, Detail `/?seed=lunch-basic#/recipe/mujaddara`. It takes several minutes.

How to read the result:

- For each page and category (Performance, Accessibility, Best Practices, SEO) it shows the 3 runs, the median, and the margin to the gate (90) and to the target (93).
- Gate: every median must be 90 or more. If not, the command exits with code 1 and prints FAILED.
- Target: 93 or more. Below 93 prints a WARNING only; it is not a failure.
- It also prints LCP, CLS and TBT (medians) and writes `.tmp/lighthouse-<PORT>/summary.json`.
- Run it twice if you need to confirm. Never re-roll until a run passes, and never change the method or the thresholds.

### 2.3 Layout shift (no jumping)

The rule: a click, tap, stepper, slider move or page change must cause 0 raw layout shift at 375px width. It is tested in `tests/e2e/shift.spec.ts` (in the `mobile-375` project, without touch emulation so Chrome does not hide the shifts). Run it with the e2e command:

```
PORT=4200 DIST_DIR=.tmp/dist-qa npm run test:e2e
```

To run only that file: `PORT=4200 DIST_DIR=.tmp/dist-qa npx playwright test shift.spec.ts`. A failing test prints the shift value and the element.

## 3. Known decisions: do not report these again

These are on purpose and written in `ARCHITECTURE.md` section 14.

- SEO and CSP: the Lighthouse `robots-txt` audit fetches `robots.txt` from the page, and the CSP `connect-src 'none'` blocks that. SEO may be 91-92 although `public/robots.txt` is valid. The CSP is not weakened. The gate stays 90 and the target 93.
- Language switch and layout shift: switching language changes all text and the writing direction, so it is excluded from the zero-shift gate. Every other action must have 0 shift.
- `?seed=<id>` parameter: a small test-only start parameter (a fixed table of choices, removed from the URL after use). Lighthouse and e2e need it because the app keeps its choices in memory only and a reload goes back to Welcome.
- Lighthouse uses `scripts/serve.mjs`, not `vite preview`: same build files, but with the real CSP and headers.
- Hash routing (`#/results`) instead of path routing.
- Reload returns to the Arabic Welcome screen (no saved language, nothing is stored).
- Prices are SAMPLE prices (`isSample: true` in the file). Prices the owner has checked have `needs_review: false`; the rest keep `needs_review: true` and the results notice shows while any remain.
- Emoji icons look different on each device. This is accepted.
- No `.env.local` or `setup:env`: there are no secrets.
