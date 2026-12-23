// Batch 16 step 5zzp: the Key sheet's one loot promise, and what a lost lower Key says and offers. Real build, 2D, the
// hour-10 Key save made strong (worn iLvl 85, own Kiln Key +46), at 430x932 and 320x568, normal and Large text:
//   sheet  the loot line comes before every other hint and says the piece over worn gear, not "up to iLvl N"
//   loss   +40 picked and lost: "Own Key stays +46", nothing cut; "Try Key +30" fits the row and starts Kiln +30; own Key kept
// Usage: npx vite build && node tools/keywords5zzp.cjs <outDir>   (DIST=folder for another build). Exits 1 on a FAIL.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/keywords5zzp');
fs.mkdirSync(out, { recursive: true });
const h0 = JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes/hero-h10-keys.json'), 'utf8'));
h0.keys = { ...h0.keys, kiln: 46 }; h0.keyBest = { ...h0.keyBest, kiln: 45 }; h0.keyPick = { kiln: 40 };
for (const it of h0.inventory) if (Object.values(h0.equipped).includes(it.id)) it.ilvl = 85;
const save = JSON.stringify(h0);
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
}).listen(0);

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const [W, H, text] of [[430, 932, 'normal'], [320, 568, 'normal'], [320, 568, 'large']]) {
    const tag = `${W}x${H} ${text}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([sv, d]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', sv); sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.display.v1', JSON.stringify(d));
    }, [save, { text }]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const shot = (n) => page.screenshot({ path: path.join(out, `${W}x${H}-${text}-${n}.png`) });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.render(); document.querySelector('.prep-chip[data-prep="key"]').click(); });
    await page.waitForTimeout(400);
    const hints = await page.evaluate(() => [...document.querySelectorAll('#sheetBody .box.key .hint')].map((e) => e.innerText.replace(/\s+/g, ' ')));
    await shot('sheet');
    ok(/^About 87 in 100 wins: a piece 1 iLvl over one you wear\.$/.test(hints[0] ?? '') && !hints.join().includes('up to iLvl'), `(${tag}) the sheet leads with the promise: ${JSON.stringify(hints)}`);
    await page.locator('#sheetBody [data-key]').tap();
    const running = (not) => page.waitForFunction((n) => {
      const w = window.__ember.scene()?.world; if (!w || w === window.__old || w.state === 'ended') return false;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return w.state === 'running' && w.tick > 5;
    }, not, { timeout: 60000, polling: 200 });
    await running();
    const played = await page.evaluate(() => { const w = window.__old = window.__ember.scene().world; w.heroPlayer(0).hp = 0; return w.keyLevel; });
    await page.evaluate(() => { window.__t = setInterval(() => { const w = window.__old; if (w.state === 'ended') clearInterval(window.__t); else w.heroPlayer(0).hp = 0; }, 100); });
    await page.waitForSelector('#end:not([hidden])', { timeout: 60000 });
    await page.waitForTimeout(1500);
    const e = await page.evaluate(() => {
      const l = document.getElementById('lowerBtn'), q = l.getBoundingClientRect();
      const foot = [...document.querySelectorAll('.end-foot button')].filter((x) => !x.hidden && x.getBoundingClientRect().width);
      return {
        brief: [...document.querySelectorAll('#endBrief > div')].map((d) => d.textContent).join('\n'), cut: [...document.querySelectorAll('#endBrief *')].filter((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth).length,
        lower: l.hidden ? '' : l.textContent, again: document.getElementById('againBtn').textContent,
        fits: foot.every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1 && x.scrollWidth <= x.clientWidth + 1; }), h: Math.round(q.height),
      };
    });
    await shot('loss');
    ok(played === 40 && /Own Key stays \+46/.test(e.brief) && !/Key down/.test(e.brief) && !e.cut, `(${tag}) +${played} lost: "${e.brief.replace(/\n/g, ' / ')}"${e.cut ? ' CUT' : ''}`);
    ok(e.lower === 'Try Key +30' && e.fits && e.h >= 44, `(${tag}) buttons "${e.lower}" / "${e.again}", ${e.h} px${e.fits ? '' : ' DO NOT FIT'}`);
    if (e.lower) {
      await page.locator('#lossflow .lf-lower').tap(); // batch 17 step 4: the loss screen lies over the end screen
      await running();
      const n = await page.evaluate(() => { const w = window.__ember.scene().world, h = window.__ember.hero(); return [w.dungeonId, w.keyLevel, h.keys.kiln, h.keyPick?.kiln]; });
      ok(JSON.stringify(n) === '["kiln",30,46,30]', `(${tag}) the button starts ${JSON.stringify(n)} (place, Key, own, picked)`);
    }
    ok(!errs.length, `(${tag}) no page error ${errs[0] ?? ''}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
