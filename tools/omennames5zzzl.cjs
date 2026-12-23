// Batch 16 step 5zzzl, last item: the Key sheet's Omens say their names. The real build, 2D, the hour-10 Key save (Kiln at +11,
// every Omen in). At 390x844 and 320x568, normal and Large text, and 1280x800:
//   button  the count and one icon per Omen sit in one button, at least 44 px to tap, nothing off the side
//   tip     a tap (a mouse resting on it) lists each Omen's icon, name and what to do, all on screen; a second tap closes it
//   slide   a lower Key's list has that Key's Omens, and moving the Key closes the list
// Fails on a page error or a check below (main has no button). Usage: npx vite build && node tools/omennames5zzzl.cjs <outDir> (~10 s)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/omennames5zzzl');
fs.mkdirSync(out, { recursive: true });
const h0 = JSON.parse(fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8'));
h0.keys = { ...h0.keys, kiln: 10 }; h0.keyBest = { ...h0.keyBest, wrackline: 14 };
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  const one = async ([W, H, text]) => {
    const tag = `${W}x${H} ${text}`, touch = W < 900;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: touch, hasTouch: touch });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([sv, d]) => { localStorage.setItem('horders.hero.v1', sv); localStorage.setItem('horders.display.v1', d); }, [JSON.stringify(h0), JSON.stringify({ text })]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.render(); hb.openPrep('key', []); });
    await page.waitForTimeout(400);
    const shot = (n) => page.screenshot({ path: path.join(out, `${W}x${H}-${text}-${n}.png`) });
    const btn = page.locator('#sheetBody [data-key-omens]');
    if (!await btn.count()) { await shot('sheet'); ok(false, `(${tag}) no Omens button on the Key sheet`); return ctx.close(); }
    // A mouse opens it by resting on it, as every tip here does (a click would then close it).
    const tap = async (l) => { if (touch) return l.tap(); await page.mouse.move(2, 2); await page.waitForTimeout(50); await l.hover(); await page.waitForTimeout(400); };
    const read = () => page.evaluate(() => {
      const e = document.querySelector('#sheetBody [data-key-omens]'), q = e.getBoundingClientRect(), t = document.getElementById('tip');
      // How tall the button really is to a finger: every pixel down its middle that lands on it.
      let hit = 0; for (let y = q.top - 30; y < q.bottom + 30; y++) if (e.contains(document.elementFromPoint(q.left + 12, y))) hit++;
      const open = !!t && !t.hidden && t.getBoundingClientRect(), rows = open ? [...t.querySelectorAll('.tip-omen')] : [];
      return {
        words: e.innerText.trim(), icons: e.querySelectorAll('.gtile').length, hit, left: Math.round(q.left), right: Math.round(q.right),
        over: [...document.querySelectorAll('#sheetBody .box.key *')].filter((x) => x.getBoundingClientRect().right > innerWidth + 1).length,
        tip: open && [open.left, open.top, open.right, open.bottom].map(Math.round), names: rows.map((r) => r.querySelector('b').innerText), does: rows.filter((r) => r.querySelector('i').innerText && r.querySelector('.gtile')).length,
      };
    });
    const a = await read(); await shot('sheet');
    ok(a.icons === 8 && /^8 Omens/.test(a.words) && a.hit >= 44 && a.right <= W && !a.over, `(${tag}) one button: "${a.words}", ${a.icons} icons, ${a.hit} px to tap`);
    await tap(btn); await page.waitForTimeout(400);
    const c = await read(); await shot('names');
    ok(c.names.length === 8 && new Set(c.names).size === 8 && c.does === 8, `(${tag}) names: ${c.names.join(', ')}`);
    ok(c.tip && c.tip[0] >= 0 && c.tip[1] >= 0 && c.tip[2] <= W && c.tip[3] <= H, `(${tag}) the list is all on screen ${JSON.stringify(c.tip)}`);
    // The list may lie over the button on a small phone: a tap on it closes it too.
    if (touch) await page.touchscreen.tap((c.tip[0] + c.tip[2]) / 2, (c.tip[1] + c.tip[3]) / 2); else await btn.click();
    await page.waitForTimeout(200);
    ok(!(await read()).tip, `(${tag}) a second tap closes it`);
    await tap(btn); await page.waitForTimeout(200);
    await page.evaluate(() => { const s = document.querySelector('#sheetBody [data-key-pick]'); s.value = '1'; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); });
    await page.waitForTimeout(200);
    const d = await read(); await shot('lower');
    ok(!d.tip, `(${tag}) moving the Key closes the list`);
    await tap(btn); await page.waitForTimeout(400);
    const e = await read();
    ok(e.icons < 8 && e.names.length === e.icons && e.words.startsWith(`${e.icons} Omen`), `(${tag}) Key +1: "${e.words}": ${e.names.join(', ')}`);
    ok(!errs.length, `(${tag}) no page error ${errs[0] ?? ''}`);
    await ctx.close();
  };
  await Promise.all([[390, 844, 'normal'], [390, 844, 'large'], [320, 568, 'normal'], [320, 568, 'large'], [1280, 800, 'normal']].map(one));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
