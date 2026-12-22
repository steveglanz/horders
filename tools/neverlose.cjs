// "Never lose a run" in CI (top ten step 7, batch step 2), run as npm's postbuild step so no workflow file changes:
// GitHub's CI workflow already runs `npm run build`, and this runs after it there only (GITHUB_WORKFLOW "CI"), never
// on Netlify, the app-shell workflow or a local build. NEVER_LOSE=1 runs it anywhere.
//   1. tools/bosskillcheck.cjs: every launch boss killed in the 3D build at 390x844, seed 1 in CI (SEEDS/PAR override).
//   2. tools/cooprejoincheck.cjs --at-boss: the guest drops during the boss fight, comes back, the party kills it.
//   3. tools/lightcheck.cjs (Kiln job): Graphics: Light's frames at most 70% of Full's, Auto's drop to Light.
//   4. tools/openingcheck.cjs (batch 3 step 1, in the coop-rejoin job, the shortest): the opening tutorial in the real
//      build at 320x568, seed 7: the roll / Quench / Combustion freezes, fight 1 won, the Home card, the hub after it,
//      quitting mid-opening, and the lost-opening retry card and rematch. So the next opening change can't break it unseen.
//   5. tools/shellcheck.cjs (batch 9 step 8, coop-rejoin job): no dead ends or dead links in the app shell, Android's back.
//   6. tools/coopcheck.cjs (batch 14 fix 7d, coop-rejoin job): host and guest delve together; the Group tab's bot line.
//   7. tools/losstiercheck.cjs (batch 16 step 5zzg, coop-rejoin job): the end screen's buttons start the tier they say.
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
  if (part !== 'coop-rejoin') {
    const env = { PAR: process.env.PAR || '1', SEEDS: process.env.SEEDS || '1' };
    if (part) env.PLACES = part;
    codes.push(await run('boss-kill', ['tools/bosskillcheck.cjs'], env));
  }
  // Batch 3 step 7: Graphics: Light draws a frame in at most 70% of Full's time, and Auto drops to it on slow frames
  // (tools/lightcheck.cjs, about 2 minutes), in the Kiln job.
  if (!part || part === 'kiln') codes.push(await run('light', ['tools/lightcheck.cjs']));
  // Batch 8 step 2: title to play on a cold start (tools/coldstart.cjs), one run each way, printed next to the build size.
  // Report only, never fails the job: the runner has no GPU, and its software GPU (SwiftShader) adds seconds of shader
  // compiles and frame commits a phone's GPU doesn't (see the tool's header).
  if (!part || part === 'kiln') await run('cold-start', ['tools/coldstart.cjs'], { RUNS: '1' });
  if (!part || part === 'coop-rejoin') codes.push(await run('coop-rejoin', ['tools/cooprejoincheck.cjs', '--at-boss']));
  // Batch 14 fix 7d: two players link by code and delve together, and the Long Hall's Group tab says where bots fill
  // seats (tools/coopcheck.cjs, about 2 min). It had stopped running unseen when the town hub hid the class buttons.
  if (!part || part === 'coop-rejoin') {
    const shots = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'coop-'));
    codes.push(await run('coop', ['tools/coopcheck.cjs', shots]));
  }
  // Batch 3 step 1: the opening tutorial check (about 2.5 min, 2D), at the smallest phone so a coach line that runs off
  // the screen fails too. Shots go to a temp folder, not the repo's docs/art/opening-cp3/run.
  if (!part || part === 'coop-rejoin') {
    const shots = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'opening-'));
    codes.push(await run('opening', ['tools/openingcheck.cjs', shots], { VP: process.env.OPENING_VP || '320x568' }));
  }
  // Batch 9 step 8: no dead ends in the app shell (tools/shellcheck.cjs, about 2 min, 3D): every building, sheet and
  // Settings row has content and a way back, Android's back steps back (pauses a delve, asks before leaving the town),
  // every outside link answers 200 and opens outside the app, no request to the build 404s.
  if (!part || part === 'coop-rejoin') {
    const shots = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'shell-'));
    codes.push(await run('shell', ['tools/shellcheck.cjs', shots]));
  }
  // Batch 16 step 5zzg: "Delve again" and "Try tier N" start the place and tier they say (tools/losstiercheck.cjs, 2D).
  if (!part || part === 'coop-rejoin') codes.push(await run('loss-tier', ['tools/losstiercheck.cjs']));
  process.exit(codes.some((c) => c !== 0) ? 1 : 0);
})();
