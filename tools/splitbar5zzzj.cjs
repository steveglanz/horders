// Batch 16 step 5zzzj: Cousin Fork's bar carries on when she splits in two. In the real build, in 2D at 320x568 with Large text
// and 430x932, a bot party fights her from 53% down to her last Fury step (with two big hits on the way, to save time), and every frame of her frame is read:
//   her bar, its number and the "Next at" line never go up, through the split and after it;
//   the split is met, and the frame says "Two flames · one health".
// Usage: npm run build && node tools/splitbar5zzzj.cjs [outDir]   (DIST=<dir> SIZES=430x932,320x568)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/splitbar5zzzj'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

async function one(b, size) {
  const res = [], ok = (c, m) => res.push([!!c, `(${size}) ${m}`]);
  const [W, H] = size.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [SAVE, W < 400]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
  await page.evaluate(() => {
    const s = window.__ember.scene(); window.__old = s.world;
    s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'ashvents', tier: 9, omens: [], route: ['ysmeret'], fillBots: 3, party: [{ cls: 'bulwark', name: 'Bulwark (bot)' }, { cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }] }, hud: s.hud, onEnd: () => {} });
  });
  await page.waitForFunction(() => window.__ember.scene().world !== window.__old, null, { timeout: 30000 });
  await runStarted(page, { ticks: 3 });
  await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.phase === 'fight' && w.enemies[w.bossIndex]?.alive; }, null, { timeout: 60000 });
  await page.evaluate(() => {
    const s = window.__ember.scene(), w = s.world, boss = w.enemies[w.bossIndex], log = window.__log = [];
    boss.hp = boss.maxHp * 0.53; w.furyStep = 2; s.autopilot = s.autoPick = true;
    const f = () => {
      const t = document.getElementById('target'), e = w.enemies[s.hud.targetShown];
      if (!t.hidden && e?.alive && e.kind === 'ysmeret') {
        const next = document.getElementById('tNext');
        log.push({ t: +w.time.toFixed(2), stage: w.ysStage, step: w.furyStep, bar: parseFloat(document.getElementById('tFill').style.width), pct: parseInt(document.getElementById('tPct').textContent), next: next.hidden ? null : parseInt(next.textContent.replace(/\D+/, '')), state: document.getElementById('tPhase').textContent, clipped: next.scrollWidth > next.clientWidth + 1 });
        // Two big hits, on one flame each, so the bots need only play the ends: to just above her 40% step, then her 20% one.
        const n = window.__hits ?? 0, since = log.filter((r) => r.stage === 2).length;
        if (w.ysStage === 2 && window.__go && ((n === 0 && since > 40) || (n === 1 && w.furyStep === 3))) { e.hp = Math.min(e.hp, e.maxHp * (n ? 0.43 : 0.83)); window.__hits = n + 1; }
        // Hold the first frames either side of the split for a picture.
        if (!window.__held && w.ysStage === 2 && log.length > 2) { window.__held = true; s.warp = 0; }
      }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await page.waitForFunction(() => window.__log.some((r) => r.stage === 1), null, { timeout: 30000 });
  await page.screenshot({ path: path.join(out, `${size}-1-before.png`) });
  await page.waitForFunction(() => window.__held, null, { timeout: 300000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, `${size}-2-split.png`) });
  await page.evaluate(() => { window.__go = true; window.__ember.scene().warp = 3; });
  await page.waitForFunction(() => { const s = window.__ember.scene(); return s.world.furyStep >= 4 || s.world.state === 'over' || s.world.victory; }, null, { timeout: 400000 });
  await page.waitForTimeout(300);
  const log = await page.evaluate(() => window.__log);
  fs.writeFileSync(path.join(out, `${size}.json`), log.map((r) => JSON.stringify(r)).join('\n'));
  const at = log.findIndex((r) => r.stage === 2), rise = (k) => { const v = log.filter((r) => r[k] !== null), up = []; for (let i = 1; i < v.length; i++) if (v[i][k] > v[i - 1][k] + 0.05) up.push(`${v[i - 1][k]} -> ${v[i][k]} at ${v[i].t} s`); return up; };
  ok(at > 0 && log.slice(at).length > 20 && log.some((r) => r.step === 3) && log.at(-1).step >= 4, `the split and both later Fury steps are met (${log.length} frames, split ${log[at - 1]?.pct}% -> ${log[at]?.pct}%)`);
  for (const [k, name] of [['bar', 'her bar'], ['pct', 'its number'], ['next', 'the "Next at" line']]) { const up = rise(k); ok(!up.length, `${name} never goes up ${up.slice(0, 3).join(' | ')}`); }
  const step = log.find((r, i) => i && r.stage === 2 && r.step === 3 && log[i - 1].step === 2);
  ok(step && Math.abs(step.bar - 40) < 2, `Flame Bridge comes on its notch, 40% (bar ${step?.bar}%)`);
  ok(log.slice(at).some((r) => /Two flames/.test(r.state)), 'the frame says "Two flames · one health"');
  ok(!errs.length, `no page error ${errs.join(' | ')}`);
  await ctx.close();
  return res;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0;
  const all = await Promise.all(SIZES.map((s) => one(b, s).catch((e) => [[false, `(${s}) ${e.message.split('\n')[0]}`]])));
  for (const [c, m] of all.flat()) { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++; }
  console.log(fail ? `${fail} FAILED` : 'ALL PASS');
  await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
