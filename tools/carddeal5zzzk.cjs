// Batch 16 step 5zzzk, two Sparks from one deal, in the real build on a phone:
//   deal   the entrance: "Catch two Sparks", three cards; after the first tap the taken card keeps its place, marked Taken,
//          the other two don't move, "Now one more"; the second tap starts the run
//   chest  a fight's second tough-foe chest says which Spark it raised, and no third card screen follows the fight
// Usage: npm run build && node tools/carddeal5zzzk.cjs [outDir]   (DIST=<dir> SIZES=320x568,430x932)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/carddeal5zzzk'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const SIZES = (process.env.SIZES || '320x568,430x932').split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const look = (page) => page.evaluate(() => {
  const up = !document.getElementById('draft').hidden;
  const cards = [...document.querySelectorAll('#cards .card')].map((c) => { const b = c.getBoundingClientRect(); return { name: c.querySelector('.name').firstChild.textContent, taken: c.classList.contains('taken'), rank: c.querySelector('.rank')?.textContent ?? '', y: Math.round(b.top), bottom: Math.round(b.bottom), x: Math.round(b.left) }; });
  return { up, title: document.getElementById('draftTitle').textContent, level: document.getElementById('draftLevel').innerText, cards, state: window.__ember.scene().world.state };
});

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
  const start = async (opts) => {
    await page.evaluate((o) => {
      const s = window.__ember.scene(); window.__old = s.world; s.scene.resume();
      s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', halls: true, runsDone: 5, ...o }, hud: s.hud, onEnd: () => {} });
    }, opts);
    await page.waitForFunction(() => window.__ember.scene().world !== window.__old && window.__ember.scene().world.state === 'draft' && !document.getElementById('draft').hidden, null, { timeout: 30000 });
    await page.waitForTimeout(700);
  };
  const shot = (n) => page.screenshot({ path: path.join(out, `${size}-${n}.png`) });
  await start({ dungeon: 'glarewell', tier: 7 });
  const a = await look(page); await shot('deal1');
  ok(a.up && a.cards.length === 3 && a.title === 'Catch two Sparks', `deal: three cards, "${a.title}" / ${a.level}`);
  ok(a.cards.every((c) => c.bottom <= H), `deal: every card is on the screen (${a.cards.map((c) => c.bottom)} of ${H})`);
  await page.locator('#cards .card').nth(1).tap(); await page.waitForTimeout(400);
  const c = await look(page); await shot('deal2');
  ok(c.up && c.cards.length === 3 && c.cards[1].taken && /^Taken · again for rank 2$/.test(c.cards[1].rank) && c.cards.filter((k) => k.taken).length === 1, `deal: the taken card stays, marked (${JSON.stringify(c.cards.map((k) => [k.name, k.taken]))})`);
  ok(c.cards.map((k) => k.name).join() === a.cards.map((k) => k.name).join(), 'deal: the same three cards in the same order');
  ok(Math.max(...c.cards.map((k, i) => Math.abs(k.y - a.cards[i].y))) <= 1, `deal: no card moves (${a.cards.map((k) => k.y)} -> ${c.cards.map((k) => k.y)})`);
  ok(c.title === 'Now one more' && /spark 2 of 2/i.test(c.level), `deal: "${c.title}" / ${c.level.replace(/\n/g, ' / ')}`);
  await page.locator('#cards .card').nth(2).tap(); await page.waitForTimeout(400);
  const d = await look(page);
  ok(!d.up && d.state === 'running', 'deal: the second tap starts the run');
  const held = await page.evaluate(() => window.__ember.scene().world.talents);
  ok(Object.keys(held).length === 2, `deal: two Sparks held (${JSON.stringify(held)})`);

  // A double tap takes a card once; a play-changer taken has no rank left and goes quiet.
  await start({ dungeon: 'glarewell', tier: 7 });
  await page.evaluate(() => { document.querySelectorAll('#cards .card')[2].click(); });
  await page.waitForTimeout(60);
  await page.evaluate(() => { document.querySelectorAll('#cards .card')[2].click(); });
  await page.waitForTimeout(200);
  ok((await look(page)).state === 'draft', 'deal: a double tap takes the card once');
  await page.waitForTimeout(400);
  await page.locator('#cards .card').nth(2).tap(); await page.waitForTimeout(300);
  ok(Object.values(await page.evaluate(() => window.__ember.scene().world.talents)).join() === '2', 'deal: the taken card again is rank 2');
  await start({ dungeon: 'glarewell', tier: 7 });
  await page.locator('#cards .card').nth(0).tap(); await page.waitForTimeout(300);
  const g = await look(page); await shot('deal-changer');
  ok(g.cards.length === 3 && g.cards[0].taken && g.cards[0].rank === 'Taken', `deal: a play-changer taken stays, spent (${JSON.stringify(g.cards.map((k) => [k.name, k.rank]))})`);
  await page.locator('#cards .card').nth(1).tap(); await page.waitForTimeout(300);

  // The chest: two tough foes fall in one fight.
  const ding = await page.evaluate(async () => {
    const w = window.__ember.scene().world, step = w.step.bind(w); let n = 0, text = '';
    w.step = (...x) => { const r = step(...x); if (n < 2) { w.killEnemy(w.spawn('cinderBrute', w.player.x + 80, w.player.y)); n++; } return r; };
    for (let i = 0; i < 90; i++) { await new Promise((r) => requestAnimationFrame(r)); const e = document.getElementById('ding'); if (/^Chest: /.test(e.textContent)) { text = e.textContent; break; } }
    return { text, n };
  });
  await shot('chest');
  ok(/^Chest: \S/.test(ding.text), `chest: the second one says its Spark ("${ding.text}")`);
  ok(!errs.length, `no page errors ${errs.slice(0, 2)}`);
  await ctx.close();
  return res;
}

(async () => {
  const b = await chromium.launch();
  const all = (await Promise.all(SIZES.map((s) => one(b, s).catch((e) => [[false, `(${s}) ${e.message}`]])))).flat();
  await b.close(); srv.close();
  for (const [c, m] of all) console.log(c ? 'PASS' : 'FAIL', m);
  console.log(all.every(([c]) => c) ? 'ALL PASS' : 'SOME FAIL');
  process.exit(all.every(([c]) => c) ? 0 : 1);
})();
