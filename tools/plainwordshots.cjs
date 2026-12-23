// Step 4 of the 11 Dec batch (roadmap.md "Next batch", plain words): a won and a lost delve's end screen with every
// chip the step renamed (Rooms, Took, Carried, Packs) plus the mastery card's new best, on an iPhone 15 Pro Max and at
// 320 x 568. Checks: the old words are gone, the new ones show, no chip runs off the screen, no page errors.
// Usage: npm run build && node tools/plainwordshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok) => { console.log(what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
const SIZES = { pro: { ...devices['iPhone 15 Pro Max'] }, p320: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const OLD = /\b(Route|Door|Relic|Waves|Rolled|Quenched):|Pincer|over par|Emberhold/;
(async () => {
  const b = await chromium.launch();
  for (const [tag, opt] of Object.entries(SIZES)) {
    for (const won of [true, false]) {
      const ctx = await b.newContext(opt);
      await ctx.route('https://*.supabase.co/**', (r) => r.abort());
      const page = await ctx.newPage();
      const errs = []; page.on('pageerror', (e) => errs.push(e.message));
      const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1&hd2d=0`;
      await page.goto(url);
      await page.waitForTimeout(600);
      await page.evaluate(() => {
        const h = window.__ember.hero();
        h.runs = Math.max(h.runs, 12); h.wins = Math.max(h.wins ?? 0, 6); h.maxTier = 5; h.level = Math.max(h.level, 10);
        localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      });
      await page.goto(url);
      await page.waitForTimeout(800);
      await page.evaluate(() => document.getElementById('startBtn')?.click());
      await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
      const L = await page.evaluate((won) => new Promise((res) => {
        const sc = window.__ember.scene(); const w = sc.world; sc.warp = 0;
        document.getElementById('title').hidden = true;
        // Every renamed chip: a hard door taken, a Relic carried, packs from both sides and one surrounded.
        w.halls = { ...(w.halls ?? {}), packs: [{ fork: 'hard', enc: w.route[1], skipped: false, state: 'done' }] };
        w.player.relic = 'fireBrick';
        w.wavesMet = 1 | 2; // World.WAVE_BIT: pincer, ring
        const s0 = w.summary.bind(w);
        w.summary = () => ({ ...s0(), victory: won, time: 251 });
        const hero = window.__ember.hero();
        const rewards = { heroXp: 340, items: [], levelsGained: 0, embersGained: 9, carriedEmbers: 9, ...(won ? { newBest: true, bestBefore: 298, keyFrom: 3, keyTo: 3 } : {}) };
        sc.hud.showEnd(w, rewards, hero);
        document.getElementById('endMore').click();
        setTimeout(() => {
          const end = document.querySelector('#end');
          const off = [...end.querySelectorAll('.shape, .m-tiles span, .m-best')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.textContent);
          res({ chips: [...document.querySelectorAll('#endShape .shape')].map((e) => e.innerText.replace(/\s+/g, ' ')), text: end.innerText, off });
        }, 400);
      }), won);
      const name = `${tag}-${won ? 'win' : 'loss'}`;
      console.log(name, JSON.stringify(L.chips));
      check(`${name}: no old words`, !OLD.test(L.text));
      check(`${name}: new words`, ['Rooms:', 'door:', 'Your power:', 'Foes came:'].every((k) => L.chips.some((c) => c.includes(k))));
      if (won) check(`${name}: new best line`, /New best for/.test(L.text));
      check(`${name}: nothing off screen ${L.off.join('|')}`, !L.off.length);
      await page.screenshot({ path: `${out}/${name}.png` });
      const el = page.locator('#endShape');
      if (await el.count()) await el.screenshot({ path: `${out}/${name}-chips.png` });
      check(`${name}: page errors ${errs.join('; ')}`, !errs.length);
      await ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
