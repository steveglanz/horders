// Stress test: 600 enemies, measure frame rate with and without CPU throttling.
// CHECK=1 (CI's art job, batch 12 step 4): only the 1x runs, no shot, and exit 1 if any of them has a page error, fewer
// than 550 foes alive or game code over GAME_MS (default 16, one 60 fps frame) ms a frame. On 22 Dec the CI runner
// read 5-10.5 ms (this container 4.3-4.5), so 8 ms failed there: the limit catches a large slowdown of the game code,
// not a small one. Frame rate is printed but never judged: the runner draws on software WebGL (SwiftShader), so its fps
// says nothing about a phone; game code time is CPU only.
// A busy runner can only make a reading slower (the same build read 16.5 ms, then 4.7 ms, on one view, 22 Dec 2026), so a
// view over the limit is measured again on a fresh page, up to TRIES readings, and fails only if all of them are over.
const { chromium } = require('playwright');
const path = require('path');
const CHECK = !!process.env.CHECK;
const GAME_MS = +(process.env.GAME_MS || 16);
const TRIES = 3;
(async () => {
  let failed = false;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const throttle of CHECK ? [1] : [1, 4]) {
    for (const [tag, vp, dsf] of [['phone 390x844', { width: 390, height: 844 }, 1], ['phone 390x844 @2x', { width: 390, height: 844 }, 2], ['desktop 1280x720', { width: 1280, height: 720 }, 1]]) {
      for (let n = 1; n <= TRIES; n++) {
        const page = await browser.newPage({ viewport: vp, deviceScaleFactor: dsf });
        // Never the live game server: a check's hero is not a player (tests/live-server.test.ts).
        await page.route('https://*.supabase.co/**', (r) => r.abort());
        const errs = []; page.on('pageerror', (e) => errs.push(e.message));
        const cdp = await page.context().newCDPSession(page);
        await page.goto('file://' + path.resolve('dist/index.html') + '?stress=1&seed=3');
        await page.waitForFunction(() => window.__ember.scene() && window.__ember.scene().world.aliveEnemies >= 550, null, { timeout: 30000 });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
        await page.waitForTimeout(12000); // fill the 240-frame window after throttling
        const r = await page.evaluate(() => { const s = window.__ember.scene(); const f = s.fps(); let onScreen = 0; const v = s.cameras.main.worldView; for (const e of s.world.enemies) if (e.alive && v.contains(e.x, e.y)) onScreen++; return { fps: f.avg.toFixed(1), p95ms: f.p95ms.toFixed(1), gameCodeMs: s.workMs().toFixed(2), enemies: s.world.aliveEnemies, onScreen }; });
        console.log(`${tag}, CPU throttle ${throttle}x: ${JSON.stringify(r)}`);
        if (CHECK) {
          const bad = [];
          if (errs.length) bad.push(`page errors: ${errs.slice(0, 3).join(' | ')}`);
          if (r.enemies < 550) bad.push(`only ${r.enemies} foes alive`);
          const slow = +r.gameCodeMs > GAME_MS;
          if (slow && !bad.length && n < TRIES) {
            console.log(`SLOW ${tag}: game code ${r.gameCodeMs} ms a frame, over ${GAME_MS}; reading ${n} of ${TRIES}, measuring again`);
            await page.close();
            continue;
          }
          if (slow) bad.push(`game code ${r.gameCodeMs} ms a frame, over ${GAME_MS} on ${n} reading${n > 1 ? 's' : ''}`);
          console.log(bad.length ? `FAIL ${tag}: ${bad.join('; ')}` : `PASS ${tag}`);
          if (bad.length) failed = true;
        }
        if (!CHECK && throttle === 1 && tag.startsWith('phone')) await page.screenshot({ path: 'tools/shots/stress-phone.png' });
        await page.close();
        break;
      }
    }
  }
  await browser.close();
  if (CHECK) { console.log(failed ? 'SOME FAILED' : 'ALL PASS'); process.exitCode = failed ? 1 : 0; }
})().catch((e) => { console.error(e); process.exit(1); });
