// "Never lose a run" in CI (top ten step 7, batch step 2), run as npm's postbuild step so no workflow file changes:
// GitHub's CI workflow already runs `npm run build`, and this runs after it there only (GITHUB_WORKFLOW "CI"), never
// on Netlify, the app-shell workflow or a local build. NEVER_LOSE=1 runs it anywhere.
//   1. tools/bosskillcheck.cjs: every launch boss killed in the 3D build at 390x844, seeds 1-3, three at a time.
//   2. tools/cooprejoincheck.cjs --at-boss: the guest drops during the boss fight, comes back, the party kills it.
// Both run side by side; either failing fails the build step (and so CI, and automerge waits).
const { spawn, execSync } = require('child_process');

const inCi = process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_WORKFLOW === 'CI';
if (!inCi && process.env.NEVER_LOSE !== '1') process.exit(0);

if (inCi) {
  // The runner has no Playwright browser yet: Chromium (the version package.json pins) and its system libraries.
  execSync('npx playwright install --with-deps chromium', { stdio: 'inherit' });
}

const run = (name, args, env = {}) => new Promise((done) => {
  const t0 = Date.now();
  const p = spawn(process.execPath, args, { env: { ...process.env, ...env } });
  const say = (d) => process.stdout.write(String(d).split('\n').filter(Boolean).map((l) => `[${name}] ${l}\n`).join(''));
  p.stdout.on('data', say);
  p.stderr.on('data', say);
  p.on('close', (code) => { console.log(`[${name}] exit ${code} after ${Math.round((Date.now() - t0) / 1000)} s`); done(code); });
});

(async () => {
  const codes = await Promise.all([
    run('boss-kill', ['tools/bosskillcheck.cjs'], { PAR: process.env.PAR || '3' }),
    run('coop-rejoin', ['tools/cooprejoincheck.cjs', '--at-boss']),
  ]);
  process.exit(codes.some((c) => c !== 0) ? 1 : 0);
})();
