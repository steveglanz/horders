// Batch 16 step 5zk (casual, 5zf panel: "RESOLVE skills spend it100", the number touched the words, cas-008-stuck.png).
// Starts a Kiln delve with the casual Bulwark save (Resolve) and the hero-t4 Emberwright (Heat) at 320x568, 390x844 and
// 430x932, normal and Large text, sets the bar to 100 (Emberwright 79, under Overheat) and checks the words end at least 4 px before the number and
// neither runs out of the bar.
//   npx vite build && node tools/resbar5zk.cjs [outDir]     (DIST=<dir> to test another build)
const { chromium } = require('playwright');
const { runStarted } = require('./runlib.cjs');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/resbar5zk'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
const HEROES = {
  bulwark: '/mnt/project-files/horders/playtesters/reports/2026-12-19-batch16/heroes/casual-bulwark-l10.json',
  emberwright: 'tools/heroes/hero-t4.json',
};
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
(async () => {
  const browser = await chromium.launch();
  try {
    for (const [cls, file] of Object.entries(HEROES)) {
      const hero = fs.readFileSync(path.resolve(file), 'utf8');
      for (const [W, H] of [[320, 568], [390, 844], [430, 932]]) {
        const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true });
        await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
        await ctx.route('https://*.supabase.co/**', (r) => r.abort());
        await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
        const page = await ctx.newPage();
        const errs = []; page.on('pageerror', (e) => errs.push(e.message));
        await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&god=1&seed=7`);
        await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
        await page.waitForTimeout(1000);
        await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.tier = 3; hb.render(); document.getElementById('startBtn').click(); });
        await runStarted(page, { timeout: 120000 });
        for (const large of [false, true]) {
          await page.evaluate(([lg, cls]) => { document.body.classList.toggle('text-large', lg); const w = window.__ember.scene().world; w.player.heat = cls === 'emberwright' ? 79 : 100; }, [large, cls]);
          await page.waitForTimeout(400);
          const m = await page.evaluate(() => {
            const t = document.getElementById('heatText'); const s = t.querySelector('span'); const b = t.querySelector('b'); const bar = document.getElementById('heat');
            const rs = s.getBoundingClientRect(), rb = b.getBoundingClientRect(), rr = bar.getBoundingClientRect();
            // The words' own ink: the span may be clipped, so measure its text range.
            const rg = document.createRange(); rg.selectNodeContents(s.firstChild); /* the word in the bar; what it is for stands over the bar (batch 18 step 5) */ const ink = rg.getBoundingClientRect();
            return { text: t.textContent, gap: Math.round(rb.left - Math.min(rs.right, ink.right)), inkOver: Math.round(ink.right - rs.right), left: Math.round(rs.left - rr.left), right: Math.round(rr.right - rb.right) };
          });
          await page.screenshot({ path: path.join(out, `${cls}-${W}${large ? '-large' : ''}.png`), clip: await page.evaluate(() => { const r = document.getElementById('heat').getBoundingClientRect(); return { x: Math.max(0, r.x - 10), y: Math.max(0, r.y - 20), width: r.width + 20, height: r.height + 30 }; }) });
          check(m.gap >= 4 && m.inkOver <= 0 && m.left >= -1 && m.right >= -1, `${cls} ${W}x${H}${large ? ' Large text' : ''}: "${m.text}" words end ${m.gap} px before the number (ink past its box ${m.inkOver}, in bar ${m.left}/${m.right})`);
        }
        // Momentum (Cutwick), the longest word, says "skill fuel" (ui.ts HEAT_BAR_SHORT): swapped in with the run paused.
        if (cls === 'bulwark') {
          const m = await page.evaluate(() => {
            window.__ember.scene().scene.pause();
            const t = document.getElementById('heatText'); t.innerHTML = '<span>Momentum<i>skill fuel</i></span><b>100</b>';
            const s = t.querySelector('span'); const b = t.querySelector('b'); const bar = document.getElementById('heat');
            const rs = s.getBoundingClientRect(), rb = b.getBoundingClientRect(), rr = bar.getBoundingClientRect();
            const rg = document.createRange(); rg.selectNodeContents(s.firstChild); /* the word in the bar; what it is for stands over the bar (batch 18 step 5) */ const ink = rg.getBoundingClientRect();
            return { gap: Math.round(rb.left - Math.min(rs.right, ink.right)), inkOver: Math.round(ink.right - rs.right), right: Math.round(rr.right - rb.right) };
          });
          check(m.gap >= 4 && m.inkOver <= 0 && m.right >= -1, `momentum ${W}x${H} Large text: words end ${m.gap} px before the number (ink past its box ${m.inkOver}, right ${m.right})`);
        }
        check(!errs.length, `${cls} ${W}: no page errors ${errs.slice(0, 2).join(' | ')}`);
        await ctx.close();
      }
    }
  } finally { await browser.close(); srv.close(); }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
