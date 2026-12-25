// Batch 16 step 5zzzzzp (5zzzzzl panel, 25 Dec 2026): the slips that panel found, in the real build.
//   town   every sign is at least 30 px tall at 320 wide (26 past it), none lies on another, and at least 28 px of height answers a tap (2D)
//   draft  two picks over two cards or three over three say so; after a tap the title moves on and the taken card shows a tick (2D)
//   chest  a "Chest: Ward, rank 2" held back by Spark cards comes up without its old rank (2D)
//   quench the count on the button takes its tag's place (2D)
//   party  a lost party's picture has the others in it (3D)
//   crack  the Wall Crack beside your hero: a picture only (3D)
// Poker Step's look: tools/tricklook5zzzzz.cjs. A big word over the ember line: KINDS=chip tools/slips5zzzzzk.cjs.
// Usage: npm run build && node tools/slips5zzzzzp.cjs <outDir>   (KINDS=  SIZES=320x568,430x932  DIST=<dir>  DSF=2). Under a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/slips5zzzzzp');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const HERO = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = (process.env.KINDS || 'town,draft,chest,quench,party,crack').split(','), SIZES = (process.env.SIZES || '320x568,430x932').split(',').map((s) => s.split('x').map(Number));
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function open(b, [W, H], view, past) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true });
  await ctx.route(/supabase\.co|challenges\.cloudflare\.com/, (r) => r.abort());
  const hero = JSON.parse(HERO); if (past !== undefined) hero.runs = past;
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [JSON.stringify(hero), W < 390]);
  const page = await ctx.newPage(); page.on('pageerror', (e) => ok(false, `page error ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  return { ctx, page };
}
async function run(b, size, view, place = 'kiln', tier = 3, bots = false) {
  const o = await open(b, size, view);
  await o.page.evaluate(([d, t, f]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.fillBots = f; h.render(); document.getElementById('startBtn').click(); }, [place, tier, bots]);
  await runStarted(o.page, { ticks: 3, timeout: 90000 });
  if (view === '3d') await o.page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
  return o;
}

const RUNS = {
  async town(b, size, tag) {
    const o = await open(b, size, '2d'), page = o.page;
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/${tag}-town.png` });
    const r = await page.evaluate(() => {
      const el = [...document.querySelectorAll('#townPlates .town-plate')], box = el.map((e) => e.getBoundingClientRect());
      return el.map((e, i) => {
        const q = box[i], x = q.left + q.width / 2; let tap = 0;
        for (let y = q.top - 24; y < q.bottom + 24; y++) if (document.elementFromPoint(x, y)?.closest('.town-plate') === e) tap++;
        return { name: e.querySelector('.tn').firstChild.textContent, tall: Math.round(q.height), tap, on: box.some((p, k) => k !== i && p.left < q.right && p.right > q.left && p.top < q.bottom && p.bottom > q.top) };
      });
    });
    ok(r.length > 4 && r.every((s) => s.tall >= (size[0] < 390 ? 30 : 26) && s.tap >= 28 && !s.on), `(${tag}) town: ${r.map((s) => `${s.name} ${s.tall} tall, ${s.tap} tap${s.on ? ', on another' : ''}`).join('; ')}`);
    return o;
  },
  async draft(b, size, tag) {
    const o = await run(b, size, '2d'), page = o.page;
    const deal = (n) => page.evaluate(async (n) => {
      const s = window.__ember.scene(), w = s.world, hud = s.hud; s.autopilot = false;
      w.player.pendingLevels = 0; w.choices = []; hud.hideDraft();
      const ids = ['searingBurn', 'emberCarpet', 'flicker'];
      ids.forEach((id) => { delete w.talents[id]; });
      w.state = 'draft'; w.player.pendingLevels = n; w.player.dealTakes = n; w.player.dealTook = undefined;
      w.choices = ids.map((id) => ({ id, nextRank: 1 })); hud.showDraft(w);
      await new Promise((f) => setTimeout(f, 500));
      return document.getElementById('draftTitle').textContent;
    }, n);
    const two = await deal(2), three = await deal(3);
    await page.screenshot({ path: `${out}/${tag}-draft1.png` });
    await page.locator('#cards .card').first().tap(); await page.waitForTimeout(700);
    const after = await page.evaluate(() => { const c = document.querySelector('#cards .card'); return { title: document.getElementById('draftTitle').textContent, taken: c.classList.contains('taken'), tick: getComputedStyle(c.querySelector('.tglyph'), '::after').width, fits: document.getElementById('draftTitle').scrollWidth <= innerWidth }; });
    await page.screenshot({ path: `${out}/${tag}-draft2.png` });
    ok(two === 'Catch two Sparks' && three === 'All three, or one twice' && after.title === 'Now two more' && after.taken && after.tick === '6px' && after.fits, `(${tag}) draft: "${two}", "${three}", then ${JSON.stringify(after)}`);
    return o;
  },
  async chest(b, size, tag) {
    const o = await run(b, size, '2d'), page = o.page;
    const said = await page.evaluate(async () => {
      const s = window.__ember.scene(), hud = s.hud, w = s.world, seen = []; s.autopilot = false; s.warp = 0;
      await new Promise((f) => setTimeout(f, 1700));
      const was = hud.ding.bind(hud); hud.ding = (t) => { seen.push(t); was(t); };
      const draft = document.getElementById('draft');
      hud.ding('Chest: Ward, rank 2'); draft.hidden = false; hud.tickDing(); draft.hidden = true;
      for (let k = 0; k < 60 && seen.length < 2; k++) { hud.clearBanner(); document.getElementById('ipop').hidden = true; hud.tickDing(); await new Promise((f) => setTimeout(f, 100)); }
      return seen;
    });
    ok(said[1] === 'Chest: Ward', `(${tag}) chest: ${said.join(' | ')}`);
    return o;
  },
  async quench(b, size, tag) {
    const o = await open(b, size, '2d', 1), page = o.page;
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 3; h.render(); document.getElementById('startBtn').click(); });
    await runStarted(page, { ticks: 3, timeout: 90000 });
    const r = await page.evaluate(async () => {
      const w = window.__ember.scene().world, t = document.querySelector('#actionbar .ftag'), at = () => t && getComputedStyle(t).visibility;
      w.player.cds[3] = 0; await new Promise((f) => setTimeout(f, 300)); const ready = at();
      w.player.cds[3] = 10; await new Promise((f) => setTimeout(f, 300)); return { ready, cooling: at() };
    });
    await page.screenshot({ path: `${out}/${tag}-quench.png` });
    ok(r.ready === 'visible' && r.cooling === 'hidden', `(${tag}) quench: ${JSON.stringify(r)}`);
    return o;
  },
  async party(b, size, tag) {
    const o = await run(b, size, '3d', 'hammerdeep', 6, true), page = o.page;
    await page.evaluate(() => { const w = window.__ember.scene().world; for (const h of w.heroes) { const p = h.player ?? h; p.hp = 0; } });
    const over = () => { const l = document.getElementById('lossflow'); const w = window.__ember.scene()?.world; if (w && l?.hidden !== false) w.heroes.forEach((_, i) => { w.heroData(i).player.hp = 0; }); return l && !l.hidden; };
    await page.waitForFunction(over, null, { timeout: 40000, polling: 50 });
    await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${tag}-party.png` });
    const n = await page.evaluate(() => { const s = window.__ember.scene(), h = s?.hud?.lossArt?.(); return { others: h?.others?.length ?? 0, title: document.getElementById('endTitle').textContent }; });
    ok(n.others === 3 && /all fell/.test(n.title), `(${tag}) party: ${JSON.stringify(n)}`);
    return o;
  },
  async crack(b, size, tag) {
    const o = await run(b, size, '3d'), page = o.page;
    const up = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, p = w.player; s.autopilot = false;
      const i = w.spawn('rift', p.x + 20, p.y + 150), e = w.enemies[i], step = w.step.bind(w);
      w.step = (...a) => { const r = step(...a); p.hp = p.maxHp; e.hp = e.maxHp; e.alive = true; return r; };
      await new Promise((f) => setTimeout(f, 1500)); return e.alive;
    });
    await page.screenshot({ path: `${out}/${tag}-crack.png` });
    ok(up, `(${tag}) crack: picture`);
    return o;
  },
};
(async () => {
  const b = await chromium.launch();
  const jobs = SIZES.flatMap((s) => KINDS.map((k) => [s, k]));
  // Three pages side by side: the 3D ones share one machine's CPU.
  await Promise.all([0, 1, 2].map(async () => {
    for (let j; (j = jobs.shift());) {
      const tag = `${j[0][0]}`;
      try { await (await RUNS[j[1]](b, j[0], tag)).ctx.close(); } catch (e) { ok(false, `(${tag}) ${j[1]}: ${e.message.split('\n')[0]}`); }
    }
  }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
