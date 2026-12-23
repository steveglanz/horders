// Batch 16 step 5zzb (Steve's pick, 22 Dec 2026): the lower Key picker on the Key sheet, in the real build, 2D, with the
// hour-10 Key save (Kiln floored to +11 by a +14 in the Wrackline). At 390x844 and 320x568, normal and Large text:
//   sheet   opens at the own Key; + is off there; the slider's track is a 44 px target; nothing runs off the side; the slider does not move
//   drag    a tap on the track (a real pointer) picks a lower Key: badge, embers, foe numbers and the note follow, the
//           Kiln's chip says it, and the pick survives a reload; the own Key is unchanged
//   run     Use the key plays the picked Key; a win moves the pick, not the own Key; the end button names the pick
// Fails on a page error or a check below. Usage: npx vite build && node tools/keypickcheck.cjs <outDir>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/keypickcheck');
fs.mkdirSync(out, { recursive: true });
const h0 = JSON.parse(fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8'));
h0.keys = { ...h0.keys, kiln: 10 }; h0.keyBest = { ...h0.keyBest, wrackline: 14 };
const save = JSON.stringify(h0);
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
  for (const [W, H, text] of [[390, 844, 'normal'], [390, 844, 'large'], [320, 568, 'normal'], [320, 568, 'large']]) {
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
    const tag = `${W}x${H} ${text}`;
    const shot = (n) => page.screenshot({ path: path.join(out, `${W}x${H}-${text}-${n}.png`) });
    const open = async () => {
      await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
      await page.waitForTimeout(800);
      await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.render(); document.querySelector('.prep-chip[data-prep="key"]').click(); });
      await page.waitForTimeout(400);
    };
    const read = () => page.evaluate(() => {
      const body = document.getElementById('sheetBody'); const s = body.querySelector('[data-key-pick]');
      const h = window.__ember.hero();
      return {
        value: s && Number(s.value), max: s && Number(s.max), badge: body.querySelector('.key-badge b')?.innerText, pay: body.querySelector('.pay')?.innerText,
        text: body.innerText.replace(/\s+/g, ' ').slice(0, 700), up: body.querySelector('[data-key-step="1"]')?.disabled,
        chip: document.querySelector('.prep-chip[data-prep="key"]')?.innerText.trim(), pick: h.keyPick?.kiln, own: h.keys?.kiln,
        sizes: [...body.querySelectorAll('.key-pick > *')].map((e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.right), Math.round(q.height)]; }),
        over: [...body.querySelectorAll('.box.key *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length,
      };
    });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0&god=1`);
    await open();
    const a = await read();
    await shot('own');
    ok(a.value === 11 && a.max === 11 && a.badge === '+11' && a.up === true && a.pick === undefined, `(${tag}) opens at the own Key +11, + off ${JSON.stringify([a.value, a.max, a.badge, a.up])}`);
    ok(a.over === 0 && a.sizes.every(([l, r, h]) => l >= 0 && r <= W && h >= 44), `(${tag}) the picker fits, 44 px targets ${JSON.stringify(a.sizes)}`);
    const box = await page.locator('#sheetBody [data-key-pick]').boundingBox();
    await page.touchscreen.tap(box.x + box.width * 0.4, box.y + box.height / 2);
    await page.waitForTimeout(200);
    const c = await read();
    ok(c.value > 1 && c.value < 11 && c.badge === `+${c.value}` && c.pay === `+${8 * c.value} embers` && c.own === 10, `(${tag}) a tap on the track picks +${c.value}: ${c.badge}, ${c.pay}`);
    ok(/Easier than your own \+11/.test(c.text) && /−1 on a loss/.test(c.text) && !/lifts this one/.test(c.text) && c.chip.includes(`+${c.value}`), `(${tag}) note, ladder and chip follow: ${c.chip} | ${c.text}`);
    await page.locator('#sheetBody [data-key-step="-1"]').tap();
    await page.waitForTimeout(150);
    const d = await read();
    const box2 = await page.locator('#sheetBody [data-key-pick]').boundingBox();
    ok(Math.abs(box2.y - box.y) < 1, `(${tag}) the slider stays under the finger (${Math.round(box.y)} -> ${Math.round(box2.y)})`);
    ok(d.value === c.value - 1 && d.pick === d.value && d.over === 0, `(${tag}) − goes one lower: +${d.value}`);
    await shot('lower');
    await page.reload();
    await open();
    const e = await read();
    ok(e.value === d.value && e.badge === `+${d.value}`, `(${tag}) kept after a reload: ${e.badge}`);
    await page.locator('#sheetBody [data-key]').tap();
    await page.waitForFunction(() => {
      const w = window.__ember.scene()?.world; if (!w) return false;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return w.state === 'running' && w.tick > 5;
    }, null, { timeout: 60000, polling: 200 });
    const lvl = await page.evaluate(() => { const w = window.__ember.scene().world; const k = w.keyLevel; w.victory = true; w.time = 100; return k; });
    await page.waitForFunction(() => !document.getElementById('end').hidden, null, { timeout: 20000 });
    await page.waitForTimeout(1500);
    const f = await page.evaluate(() => ({ again: document.getElementById('againBtn').textContent, note: document.querySelector('#endXp .keynote')?.textContent.trim(), pick: window.__ember.hero().keyPick?.kiln, own: window.__ember.hero().keys?.kiln }));
    await shot('end');
    ok(lvl === d.value && f.own === 10 && f.pick > d.value && f.again === `Back up to Key +${f.pick}` && /your own Key here stays \+11/.test(f.note ?? ''), `(${tag}) played +${lvl}, then ${JSON.stringify(f)}`);
    ok(!errs.length, `(${tag}) no page error ${errs[0] ?? ''}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
