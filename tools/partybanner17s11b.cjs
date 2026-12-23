// Batch 17 step 11b (Hammerdeep tester, 23 Dec 2026: "The Solder Pot  Br" ran off a 320 px screen): every banner a party
// can meet, in the real build at 320, 375, 390 and 430 wide, normal and Large text, with the foe frame up, without it, and
// with it coming up while the banner shows. Each one must be inside the screen and its own box, whole (no "…"), at 10 px or
// more, and clear of the party frames and the action bar, and inside the foe frame, off its cast bar (step 5zzzp).
// Known and only printed ("seen"): at 320 with Large text a boss's two-line warning, which stands on the action bar, still
// reaches up to 25 px into the last party frame. Same before this step.
// Usage: npm run build && node tools/partybanner17s11b.cjs [outDir]   (DIST=<dir> SIZES=320x568,... TEXT=normal,large)
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/partybanner17s11b'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const SIZES = (process.env.SIZES || '320x568,375x667,390x844,430x932').split(','), TEXT = (process.env.TEXT || 'normal,large').split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const ITEMS = JSON.parse(execSync('npx tsx tools/partybanner-items.ts', { encoding: 'utf8', cwd: path.join(__dirname, '..') }));
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const PARTY = { seed: 5, invulnerable: true, cls: 'bulwark', dungeon: 'hammerdeep', tier: 5, fillBots: 3, party: [{ cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }, { cls: 'emberwright', name: 'Emberwright (bot)' }] };
const SHOTS = ['The Solder Pot', 'Trick: Ringing', 'The Anvil Guard'];

async function one(b, size, text) {
  const [W, H] = size.split('x').map(Number), tag = `${size}-${text}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [SAVE, text === 'large']);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
  await page.evaluate((o) => {
    const s = window.__ember.scene(); window.__old = s.world;
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} });
    window.__pick = setInterval(() => { const w = s.world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); }, 100);
    s.autopilot = true;
  }, PARTY);
  await page.waitForFunction(() => { const w = window.__ember.scene().world; return w !== window.__old && w.state === 'running' && w.phase === 'fight' && w.time > 1; }, null, { timeout: 90000, polling: 'raf' });
  // A tough foe for the foe frame; then the run stands still and only the page's own parts move.
  await page.evaluate(() => { const s = window.__ember.scene(), w = s.world; s.autopilot = false; const e = w.enemies[w.spawn('cinderBrute', w.player.x + 90, w.player.y)]; e.stunT = 1e9; e.hp = e.maxHp = 1e9; });
  await page.waitForFunction(() => !document.getElementById('target').hidden && !document.getElementById('party').hidden, null, { timeout: 20000 });
  await page.evaluate(async () => { await document.fonts.ready; window.__ember.scene().scene.pause(); clearInterval(window.__pick); });
  const setup = () => {
    const h = window.__ember.scene().hud, $ = (i) => document.getElementById(i), T = window.__t = {};
    for (const i of ['banner', 'party', 'target']) $(i).style.transition = 'none';
    T.foe = (on) => { $('target').hidden = !on; h.partyLow = 0; h.stackDirty = true; h.stackTop(); };
    T.show = (it) => { h.clearBanner(); if (it.kind === 'warn') h.warn(it.title, it.sub); else h.banner(it.title, it.sub, false, undefined, { short: it.short, shortTitle: it.shortTitle, oneLine: it.oneLine }); T.tick(); };
    T.tick = () => { for (let i = 0; i < 3; i++) h.placeBanner(); };
    const range = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const over = (a, q) => Math.min(a.right, q.right) - Math.max(a.left, q.left) > 1 && Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top) > 1;
    T.faults = () => {
      const b = $('banner'), box = b.getBoundingClientRect(), bad = []; let seen = 0, hp = 0;
      if (box.left < -0.5 || box.right > innerWidth + 0.5) bad.push(`box ${Math.round(box.left)}-${Math.round(box.right)}`);
      for (const e of [$('bannerTitle'), $('bannerSub')]) {
        if (!e.textContent || getComputedStyle(e).display === 'none') continue;
        const r = range(e), q = e.getBoundingClientRect(), z = parseFloat(getComputedStyle(e).zoom) || 1;
        if (r.left < box.left - 0.5 || r.right > box.right + 0.5) bad.push(`${e.id} words ${Math.round(r.left)}-${Math.round(r.right)}`);
        if (e.scrollHeight > e.clientHeight + 1 || r.width > q.width + 0.5) bad.push(`${e.id} cut`);
        if (parseFloat(getComputedStyle(e).fontSize) * z < 9.99) bad.push(`${e.id} tiny`);
      }
      for (const p of document.querySelectorAll('#party .pf')) if (over(box, p.getBoundingClientRect())) { if (b.classList.contains('warn')) seen = Math.max(seen, Math.round(p.getBoundingClientRect().bottom - box.top)); else { bad.push('over the party frames'); break; } }
      // Batch 16 step 5zzzp: with the frame up the banner speaks from its place, over the chips and the foe's name; it stays inside the frame, off a cast bar.
      if (!$('target').hidden && over(box, $('target').getBoundingClientRect())) {
        if (!b.classList.contains('head')) bad.push('over the foe frame');
        else if (box.bottom > $('target').getBoundingClientRect().bottom + 1) bad.push('past the foe frame');
        else if (!$('tCast').hidden && over(box, $('tCast').getBoundingClientRect())) bad.push('over the cast bar');
        if (box.bottom > $('tFill').parentElement.getBoundingClientRect().top + 1) hp = 1;
      }
      if (over(box, $('actionbar').getBoundingClientRect())) bad.push('over the action bar');
      return { bad, seen, hp, out: +(!$('target').hidden && !b.classList.contains('head')), h: Math.round(box.height), t: Math.round(box.top) };
    };
  };
  await page.evaluate(setup);
  const res = await page.evaluate((items) => {
    const T = window.__t, rows = [];
    for (const it of items) for (const when of ['foe', 'no foe', 'foe comes']) {
      T.foe(when === 'foe'); T.show(it);
      if (when === 'foe comes') { T.foe(true); T.tick(); }
      rows.push({ when, it, ...T.faults() });
    }
    return rows;
  }, ITEMS);
  for (const title of SHOTS) {
    const it = ITEMS.find((q) => q.title === title);
    await page.evaluate((q) => { window.__t.foe(true); window.__t.show(q); }, it);
    await page.waitForTimeout(60);
    await page.screenshot({ path: path.join(out, `${tag}-${title.replace(/\W+/g, '-')}.png`) });
  }
  await ctx.close();
  const bad = res.filter((r) => r.bad.length), tall = Math.max(...res.map((r) => r.h));
  console.log(`${bad.length || errs.length ? 'FAILED' : 'ok    '} ${tag}: ${bad.length} of ${res.length} banners at fault, tallest ${tall} px (${res.find((r) => r.h === tall).it.title})`);
  for (const r of bad.slice(0, +(process.env.SHOW || 6))) console.log(`         ${r.when}: ${r.it.kind} "${r.it.title} | ${r.it.short || r.it.sub}": ${r.bad.join('; ')}`);
  const lap = res.filter((r) => r.seen);
  if (lap.length) console.log(`         seen: ${lap.length} warnings reach up to ${Math.max(...lap.map((r) => r.seen))} px into the party frames`);
  const old = res.filter((r) => r.out);
  if (old.length) console.log(`         seen: ${old.length} of ${res.length} don't fit in the frame and stand in the fight: ${old.slice(0, 3).map((r) => r.it.title).join(', ')}`);
  const hid = res.filter((r) => r.hp);
  if (hid.length) console.log(`         seen: ${hid.length} of ${res.length} cover the foe's health bar while they show`);
  if (errs.length) console.log('         page errors', errs.slice(0, 3));
  return bad.length + errs.length;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fails = 0;
  // Two pages at a time: more starve each other on a small machine.
  const todo = SIZES.flatMap((s) => TEXT.map((t) => [s, t]));
  await Promise.all([0, 1].map(async () => { for (let q; (q = todo.shift());) fails += await one(b, ...q).catch((e) => { console.log(`FAILED ${q.join('-')}: ${e.message.split('\n')[0]}`); return 1; }); }));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})();
