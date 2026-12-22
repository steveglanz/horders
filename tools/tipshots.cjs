// Screenshots L1's first-time tips: the first red hit circle near the hero, the first gold soak circle, and
// a party with no true interrupter when a boss starts a cast (Lumen + Slagbinder at the Kiln Mother).
// Each moment is made in a fight, where the coach only notes it, and its tip is said once the fight is won (batch 16 step
// 5zzj); the shot is of that. Fails if a tip speaks in the fight, never comes after it, or the page throws.
// Usage: npm run build && node tools/tipshots.cjs <outDir> [phone]
const { chromium, devices } = require('playwright');
const { runStarted, holdPhase } = require('./runlib.cjs');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
const phone = process.argv.includes('phone');
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve(process.env.DIST || 'dist', 'index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);

// Each scene drops its circle beside the hero (a slam's red, a soak's gold) so the shot doesn't wait on the AI.
const SCENES = [
  { name: 'tip-red', tip: 'red', opts: { cls: 'emberwright' }, until: 'red', kind: 'hit', dx: 40 },
  { name: 'tip-nokick', tip: 'nokick', opts: { cls: 'lumen', party: [{ cls: 'slagbinder' }], partySize: 2 }, until: 'interrupt', kind: 'bossCast' },
  { name: 'tip-gold', tip: 'gold', opts: { cls: 'bulwark' }, until: 'gold', kind: 'soak', dx: 160 },
];

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const tag = phone ? 'phone' : 'desk';
  let bad = 0;
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
  const ctx = await b.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 720 } });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  // A ?seed= run skips the first-delve coach; tips=1 still shows the first-time tips.
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&god=1&hd2d=0&tips=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  // By script, not a tap: a fresh browser shows the title's "Tap to wake" over the button.
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  const coach = () => page.evaluate(() => { const el = document.getElementById('coach'); return el && !el.hidden ? { kind: el.dataset.kind, text: el.textContent } : null; });
  for (const sc of SCENES) {
    await page.evaluate((o) => {
      const s = window.__ember.scene();
      s.scene.restart({ opts: { seed: 5, dungeon: 'kiln', tier: 1, invulnerable: true, halls: true, ...o }, hud: s.hud, onEnd: () => {} });
    }, sc.opts);
    await page.waitForTimeout(700);
    await runStarted(page);
    // Every other line counts as said, so only this one can come.
    await page.evaluate((tip) => {
      const c = window.__ember.scene().hud.coach;
      c.seenTips = new Set(['red', 'gold', 'nokick', 'plant', 'plant2', 'plant3', 'parry', 'heat', 'heatHow', 'overheat', 'stopsCast', 'omens', 'twist', 'shielded', 'stored', 'ward', 'gear', 'planted'].filter((k) => k !== tip));
      c.step = 'done'; c.tip = ''; c.queue.length = 0; c.gapTips = 0;
    }, sc.tip);
    await holdPhase(page, 'fight');
    await page.evaluate((sc) => {
      const w = window.__ember.scene().world; const p = w.player;
      if (sc.kind === 'bossCast') {
        // An interruptible cast on the boss, as its own kickable casts are.
        const e = w.enemies[w.spawn('kilnMother', p.x + 130, p.y - 60)];
        Object.assign(e, { castId: 'tipshot', castName: 'Tip shot', castT: 0, castDur: 4, interruptible: true });
        return;
      }
      w.addTelegraph('circle', p.x + sc.dx, p.y, sc.kind === 'soak' ? 55 : 115, 0, 0, 4, 0, sc.kind, sc.kind === 'soak' ? -2 : -1);
    }, sc);
    let early = '';
    for (let k = 0; k < 10; k++) { await page.waitForTimeout(100); early ||= (await coach())?.text ?? ''; }
    check(!early, `${sc.name}: nothing said in the fight ${early}`);
    // The fight is won.
    await page.evaluate(() => { const w = window.__ember.scene().world; for (const e of w.enemies) e.alive = false; for (const t of w.telegraphs) t.alive = false; });
    await holdPhase(page, 'cleared');
    let said = null;
    for (let k = 0; k < 50 && !said; k++) { await page.waitForTimeout(100); const c = await coach(); if (c && c.kind === 'tip' && c.text.toLowerCase().includes(sc.until)) said = c; }
    check(!!said, `${sc.name}: after the fight "${said ? said.text : ''}"`);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/${tag}-${sc.name}.jpg`, quality: 80 });
  }
  check(!errs.length, `no page errors ${errs.slice(0, 3).join(' | ')}`);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
