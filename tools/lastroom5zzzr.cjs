// Batch 16 step 5zzzr, one card screen after the last room, in the real build on a phone:
//   kiln   two Sparks at the entrance, two after the first room (its own and a chest's), and the door guard pays the delve's
//          power alone, even with a chest in its room (the chest raises a held Spark and says which)
//   three  a deal of three Sparks: "Catch three Sparks", "Now two more", "Now one more"; every card taken says so
// Usage: npm run build && node tools/lastroom5zzzr.cjs [outDir]   (DIST=<dir> SIZES=320x568,430x932)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/lastroom5zzzr'); fs.mkdirSync(out, { recursive: true });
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
  const up = () => page.waitForFunction(() => !document.getElementById('draft').hidden, null, { timeout: 30000 }).then(() => page.waitForTimeout(700));
  const tap = async (i) => { await page.locator('#cards .card').nth(i).tap(); await page.waitForTimeout(500); };
  // Empties a room: puts the hero in it, waits for its pack, then fells `tough` tough foes and every foe in it.
  const clear = (role, tough) => page.evaluate(async ([r, n]) => {
    const w = window.__ember.scene().world, m = w.halls, k = m.packs.findIndex((p) => (r === 'guard' ? p.guard : p.role === r)), pk = m.packs[k];
    const frame = () => new Promise((x) => requestAnimationFrame(x));
    const p = w.player; p.x = p.px = pk.x; p.y = p.py = pk.y + 60;
    for (let i = 0; i < 300 && pk.state === 'asleep'; i++) await frame();
    // Inside a step, whose events the screen reads (one pushed between steps is cleared unseen).
    const step = w.step.bind(w); let left = n;
    w.step = (...x) => { const r = step(...x); if (left-- > 0) w.killEnemy(w.spawn('cinderBrute', p.x + 80, p.y)); return r; };
    for (let i = 0; i < 60 && left > 0; i++) await frame();
    let ding = '';
    for (let i = 0; i < 400 && pk.state !== 'cleared'; i++) {
      if (w.emberJob) for (const e of w.emberJob.embers) e.set = true;
      w.enemies.forEach((e, j) => { if (e.alive && e.pack >= 0) w.killEnemy(j); });
      const d = document.getElementById('ding').textContent; if (/^Chest: /.test(d)) ding = d;
      await frame();
    }
    return { state: pk.state, ding };
  }, [role, tough]);

  await start({ dungeon: 'kiln', tier: 4 });
  const a = await look(page);
  ok(a.title === 'Catch two Sparks', `kiln, entrance: "${a.title}" / ${a.level}`);
  await tap(1); await tap(2);
  const c = await clear('C', 1); await up();
  const r1 = await look(page); await shot('first-room');
  ok(c.state === 'cleared' && r1.title === 'Catch two Sparks', `kiln, first room with a chest: "${r1.title}" / ${r1.level}`);
  await tap(1); await tap(2);
  ok((await look(page)).state === 'running', 'kiln: the run goes on after one screen');
  const g = await clear('guard', 1); await up();
  const r2 = await look(page); await shot('door-guard');
  ok(r2.title === 'Pick a power for this delve' && r2.cards.length === 2, `kiln, door guard: the power comes first and alone ("${r2.title}", ${r2.cards.map((x) => x.name)})`);
  await tap(0);
  // Batch 16 step 5zzzzs: the words the cards covered are said once the cards are gone.
  const chest = await page.waitForFunction(() => { const d = document.getElementById('ding'); return d.classList.contains('show') && /^Chest: \S/.test(d.textContent) && d.textContent; }, null, { timeout: 8000 }).then((x) => x.jsonValue()).catch(() => g.ding);
  ok(/^Chest: \S/.test(chest), `kiln, door guard: its chest says its Spark ("${chest}")`);
  await page.waitForTimeout(300);
  const r3 = await look(page);
  ok(!r3.up && r3.state === 'running', 'kiln, door guard: no second screen behind it');

  // A deal of three (a group place's first room with a chest).
  await start({ dungeon: 'glarewell', tier: 7 });
  await tap(0); await tap(1);
  await page.evaluate(() => { window.__ember.scene().world.player.pendingLevels = 3; }); await up();
  const d1 = await look(page); await shot('three1');
  ok(d1.title === 'Catch three Sparks' && /spark 1 of 3/i.test(d1.level) && d1.cards.length === 3, `three: "${d1.title}" / ${d1.level}`);
  ok(d1.cards.every((x) => x.bottom <= H), `three: every card is on the screen (${d1.cards.map((x) => x.bottom)} of ${H})`);
  await tap(1);
  const d2 = await look(page); await shot('three2');
  ok(d2.title === 'Now two more' && /spark 2 of 3/i.test(d2.level) && d2.cards.filter((x) => x.taken).length === 1, `three: "${d2.title}" / ${d2.level}`);
  await tap(2);
  const d3 = await look(page); await shot('three3');
  ok(d3.title === 'Now one more' && /spark 3 of 3/i.test(d3.level), `three: "${d3.title}" / ${d3.level}`);
  ok(d3.cards.map((x) => x.taken).join() === 'false,true,true' && d3.cards.filter((x) => x.taken).every((x) => /^Taken/.test(x.rank)), `three: both cards taken say so (${JSON.stringify(d3.cards.map((x) => [x.name, x.rank]))})`);
  ok(d3.cards.map((x) => x.name).join() === d1.cards.map((x) => x.name).join(), 'three: the same cards in the same places');
  await tap(0);
  ok((await look(page)).state === 'running', 'three: the third tap starts the run again');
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
