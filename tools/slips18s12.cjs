// Batch 18 step 12, the small slips: the hub's Long Hall page (no drawing behind "Back to town"), the town's porter with his
// crate over a whole round trip, and pause for every class with its own moves and with its options. (Rafts and the boss
// rooms' near edge: tools/floors18s4.cjs, PLACES=wrackline KINDS=room,boss.)
// Checks: no furnace drawing shows on the Long Hall page; no two moves in a pause list share a picture; no page error.
// Usage: npm run build && node tools/slips18s12.cjs <outDir>   (KINDS=hall,town,pause DIST=dist VP=390x844 DSF=2)
// Under a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/slips18s12');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => {
  const f = new URL(q.url, 'http://x').pathname === '/hd2d.js' ? 'hd2d.js' : 'index.html';
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(path.join(dist, f)));
}).listen(0);
const [w, h] = (process.env.VP || '390x844').split('x').map(Number);
const KINDS = (process.env.KINDS || 'hall,town,pause').split(',');
const HERO = JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'));
let bad = 0;
const check = (what, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more && !ok ? `: ${more}` : ''}`); };

(async () => {
  const b = await chromium.launch();
  const open = async () => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true });
    await ctx.route(/supabase\.co|challenges\.cloudflare\.com/, (r) => r.abort());
    await ctx.addInitScript((s) => localStorage.setItem('horders.hero.v1', JSON.stringify(s)), HERO);
    const page = await ctx.newPage(); page.on('pageerror', (e) => check('no page error', false, e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
    return page;
  };
  const JOBS = {
    async hall() {
      const page = await open();
      await page.click('#townPlates [data-b="long"]'); await page.waitForTimeout(500);
      check('the Long Hall page has its way back', await page.isVisible('#townBack'));
      check('nothing is drawn behind it', await page.evaluate(() => ![...document.querySelectorAll('#title .backdrop svg, #title .backdrop .sigil')].some((e) => e.checkVisibility())));
      await page.screenshot({ path: `${out}/hall.png` });
    },
    async town() {
      const page = await open();
      const c = await page.locator('#townCanvas').boundingBox(), k = c.width / 192;
      // The square in front of the fire, every quarter second for a round trip.
      for (let i = 0; i < 48; i++) {
        await page.screenshot({ path: `${out}/town-${String(i).padStart(2, '0')}.png`, clip: { x: c.x + 50 * k, y: c.y + 95 * k, width: 120 * k, height: 110 * k } });
        await page.waitForTimeout(180);
      }
    },
    async pause() {
      const page = await open();
      await page.evaluate(() => { const g = window.__ember.hub(); g.dungeon = 'kiln'; g.tier = 3; g.render(); document.getElementById('startBtn').click(); });
      await runStarted(page, { ticks: 5, timeout: 90000 });
      const sets = { emberwright: ['whiteHeat', 'emberWard'], duskblade: ['hamstring'], bulwark: ['muster', 'gather'], lumen: ['glowPool', 'canopy'], slagbinder: ['slagSpray', 'slagMortar', 'cinderSump'] };
      for (const [cls, alts] of Object.entries(sets)) for (const own of [[], alts]) {
        await page.evaluate(([cls, alts]) => {
          const s = window.__ember.scene(); window.__old = s.world; s.paused = false;
          s.scene.restart({ opts: { cls, dungeon: 'kiln', tier: 3, seed: 3, alts, heroLevel: 20, invulnerable: true }, hud: s.hud, onEnd: () => {} });
        }, [cls, own]);
        await page.waitForFunction(() => { const x = window.__ember.scene()?.world; return x && x !== window.__old && x.tick > 3; }, null, { timeout: 60000 });
        const got = await page.evaluate(() => {
          const s = window.__ember.scene(); s.paused = true; s.hud.setPaused(false, s.world); s.hud.setPaused(true, s.world);
          return [...document.querySelectorAll('#pause .pab')].filter((e) => !e.hidden).map((e) => [e.querySelector('b').textContent, e.querySelector('svg').innerHTML]);
        });
        const twins = got.filter(([, p], i) => got.findIndex(([, q]) => q === p) !== i).map(([n]) => n);
        check(`pause, ${cls}${own.length ? ' with options' : ''}: ${got.map(([n]) => n).join(', ')}`, got.length === 4 && !twins.length, `${got.length} moves, shares a picture: ${twins.join(', ')}`);
        await page.screenshot({ path: `${out}/pause-${cls}${own.length ? '-options' : ''}.png` });
      }
    },
  };
  await Promise.all(KINDS.map((k) => JOBS[k]().catch((e) => check(k, false, e.message.split('\n')[0]))));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
