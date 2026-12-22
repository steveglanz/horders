// "Never lose a run" in CI (top ten step 7, batch step 2), run as npm's postbuild step so no workflow file changes:
// GitHub's CI workflow already runs `npm run build`, and this runs after it there only (GITHUB_WORKFLOW "CI"), never
// on Netlify, the app-shell workflow or a local build. NEVER_LOSE=1 runs it anywhere.
//   1. tools/bosskillcheck.cjs: every launch boss killed in the 3D build at 390x844, seed 1 in CI (SEEDS/PAR override).
//   2. tools/cooprejoincheck.cjs --at-boss: the guest drops during the boss fight, comes back, the party kills it.
//   3. tools/lightcheck.cjs (Kiln job): Graphics: Light's frames at most 70% of Full's, Auto's drop to Light.
//   5. tools/doorcheck.ts (batch 4 step 5, in each place's job): the walk from "door opens" to the boss room, under 10 s.
//   4. tools/openingcheck.cjs (batch 3 step 1, in the coop-rejoin job, the shortest): the opening tutorial in the real
//      build at 320x568, seed 7: the roll / Quench / Combustion freezes, fight 1 won, the Home card, the hub after it,
//      quitting mid-opening, and the lost-opening retry card and rematch. So the next opening change can't break it unseen.
// Top ten step 15 ("Steady on every phone") rides on 1: each place first plays 60 s at real speed, frames judged; and
// tools/buildsize.cjs prints the build's download size at the top of the log.
// They run one after the other; either failing fails the build step (and so CI, and automerge waits).
// CI time (13 Dec): run one after the other in the `test` job these took ~9 of its ~13 minutes, so ci.yml now runs
// each as its own `never-lose` job side by side, picked with NEVER_LOSE_PART: a launch place (that place's boss kill
// only) or coop-rejoin. NEVER_LOSE_PART=none (the `test` job) skips the browser checks. Unset runs everything as
// before (local: NEVER_LOSE=1 npm run build).
const { spawn, execSync } = require('child_process');

const inCi = process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_WORKFLOW === 'CI';
if (!inCi && process.env.NEVER_LOSE !== '1') process.exit(0);

const part = process.env.NEVER_LOSE_PART || '';
// The download size (step 15) prints once: in the `test` job (part none), or in a local run of everything.
if (part === 'none' || !part) execSync(`"${process.execPath}" tools/buildsize.cjs`, { stdio: 'inherit' });
if (part === 'none') process.exit(0);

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
  // One after the other, one browser at a time: the CI runner has no GPU, and its first run (12 Dec) with five browsers
  // at once drew frames at 400-800 ms and timed out loads. Seeds 1-3 every boss is the local soak (SEEDS=1,2,3 PAR=3).
  const codes = [];
  // Batch 4 step 5: the door check (tools/doorcheck.ts, a sim run, ~10 s a place): from "door opens" to the boss room
  // under 10 s on 5 seeds, following the arrow and walking straight at the door. In each place's job, before the browser.
  if (part !== 'coop-rejoin') for (const walk of ['guide', 'straight']) {
    const t0 = Date.now();
    let code = 0;
    try { execSync('npx --yes tsx@4.20.6 tools/doorcheck.ts', { stdio: 'inherit', env: { ...process.env, WALK: walk, ...(part ? { PLACES: part } : {}) } }); }
    catch { code = 1; }
    console.log(`[door-${walk}] exit ${code} after ${Math.round((Date.now() - t0) / 1000)} s`);
    codes.push(code);
  }
  if (part !== 'coop-rejoin') {
    const env = { PAR: process.env.PAR || '1', SEEDS: process.env.SEEDS || '1' };
    if (part) env.PLACES = part;
    codes.push(await run('boss-kill', ['tools/bosskillcheck.cjs'], env));
  }
  // Batch 3 step 7: Graphics: Light draws a frame in at most 70% of Full's time, and Auto drops to it on slow frames
  // (tools/lightcheck.cjs, about 2 minutes), in the Kiln job.
  if (!part || part === 'kiln') codes.push(await run('light', ['tools/lightcheck.cjs']));
  if (!part || part === 'coop-rejoin') codes.push(await run('coop-rejoin', ['tools/cooprejoincheck.cjs', '--at-boss']));
  // Batch 3 step 1: the opening tutorial check (about 2.5 min, 2D), at the smallest phone so a coach line that runs off
  // the screen fails too. Shots go to a temp folder, not the repo's docs/art/opening-cp3/run.
  if (!part || part === 'coop-rejoin') {
    const shots = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'opening-'));
    codes.push(await run('opening', ['tools/openingcheck.cjs', shots], { VP: process.env.OPENING_VP || '320x568' }));
  }
  process.exit(codes.some((c) => c !== 0) ? 1 : 0);
})();
