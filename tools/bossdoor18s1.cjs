// Batch 18 step 1 (roadmap.md, "A real boss door and iron gates"): the boss door shut, its seal close up, the door open,
// and a sealed room's gate, in every place's map rooms, plus the draw calls each view costs with 4 heroes.
// The world is frozen (warp 0) and the door's and gates' states are set by hand, so no shot depends on a fight.
// Fails if any view draws more than 96 calls at 320x568 with 4 heroes, or the page throws.
//
// Usage: npm run build && node tools/bossdoor18s1.cjs <outDir>
//   PLACES=kiln,flue  VIEWS=shut,close,gate,warn,side,open (open last: the door takes a second to shut again; also opening, right after close, and lift: halfway)  DIST=dist  DSF=2 (pictures for people)  DRAWS=0 (pictures only) or only
//   JOBS=3 (places at a time)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || '/tmp/bossdoor18s1';
const dist = process.env.DIST || 'dist';
const PLACES = (process.env.PLACES || 'kiln,foundry,glarewell,coldmarrow,wrackline,hammerdeep,ashvents,pressworks,crucible,hoard,smeltery,flue').split(',');
const VIEWS = (process.env.VIEWS || 'shut,close,gate,warn,side,open').split(',');
const DRAWS = process.env.DRAWS || '1';
const BAR = 96;
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(f)));
}).listen(0);
const hero = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const fails = [];

async function run(b, place, party) {
  const size = party ? { width: 320, height: 568 } : { width: 390, height: 844 };
  const ctx = await b.newContext({ viewport: size, deviceScaleFactor: party ? 1 : Number(process.env.DSF || 1), isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript((h) => { localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); localStorage.setItem('horders.hero.v1', h); }, hero);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fails.push(`${place}: ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world, null, { timeout: 120000 });
  await page.evaluate(([dungeon, party]) => {
    const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
    const opts = { cls: 'bulwark', dungeon, tier: 12, invulnerable: true, seed: 3, halls: true };
    if (party) Object.assign(opts, { party: [{ cls: 'emberwright' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts, hud: s.hud, onEnd: () => {} });
  }, [place, party]);
  await page.waitForFunction(() => {
    const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old) return false;
    if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0);
    return w.state === 'running' && w.tick > 5 && s.hd2d;
  }, null, { timeout: 120000, polling: 100 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  await page.addStyleTag({ content: '*{visibility:hidden !important} canvas{visibility:visible !important}' });
  for (const view of VIEWS) {
    // The state of the view: where the heroes stand, whether the guard is down, which room is sealed and for how long.
    await page.evaluate((view) => {
      const w = window.__ember.scene().world, m = w.halls, d = m.door, guard = m.packs.find((p) => p.guard);
      const g = m.rooms[guard.room];
      window.__was ??= guard.state;
      guard.state = view.startsWith('open') ? 'cleared' : window.__was;
      const seal = { gate: 3, warn: 0.6, side: 3 }[view];
      // `side`: the room with a doorway nearest due east or west; the others look north at the guard room's door.
      let room = guard.room, at = { shut: [d.x, d.y + 250], close: [d.x + 60, d.y + 120], open: [d.x + 30, d.y + 220], opening: [d.x + 60, d.y + 120], lift: [g.x + 30, g.y - g.r * 0.45], gate: [g.x + 30, g.y - g.r * 0.45], warn: [g.x + 30, g.y - g.r * 0.45] }[view];
      if (!at) {
        let best = 0;
        m.corridors.forEach((c) => [[c.a, c.b], [c.b, c.a]].forEach(([i, j]) => {
          const a = m.rooms[i], o = m.rooms[j], L = Math.hypot(o.x - a.x, o.y - a.y), k = Math.abs(o.x - a.x) / L;
          if (k > best && a.id !== 'door') { best = k; room = i; at = [a.x + ((o.x - a.x) / L) * a.r * 0.6, a.y + ((o.y - a.y) / L) * a.r * 0.6]; }
        }));
      }
      m.rooms.forEach((r, i) => { r.lock = seal && i === room ? seal : -1; r.lifted = view === 'lift' && i === room ? 0.12 : undefined; });
      w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = at[0] + (i % 2 ? 40 : -40) * Math.ceil(i / 2); p.y = p.py = at[1] + (i ? 30 : 0); });
    }, view);
    // The camera eases over and the door swings: count frames, not time (software WebGL draws a few a second).
    await page.evaluate((n) => new Promise((ok) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : ok()); go(); }), party ? 8 : { side: 45, opening: 7 }[view] ?? 24);
    if (party) {
      const n = await page.evaluate(() => window.__ember.scene().hd2d.stats().calls);
      console.log(`${place} ${view}: ${n} draws`);
      if (n > BAR) fails.push(`${place} ${view}: ${n} draws, over ${BAR}`);
    } else await page.screenshot({ path: `${out}/${place}-${view}.png` });
  }
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = PLACES.flatMap((p) => [...(DRAWS !== 'only' ? [[p, false]] : []), ...(DRAWS !== '0' ? [[p, true]] : [])]);
  await Promise.all(Array.from({ length: Number(process.env.JOBS || 3) }, async () => {
    for (let j; (j = jobs.shift());) await run(b, ...j).catch((e) => fails.push(`${j[0]}: ${e.message.split('\n')[0]}`));
  }));
  await b.close(); srv.close();
  console.log(fails.length ? `FAIL\n${fails.join('\n')}` : 'ok');
  process.exit(fails.length ? 1 : 0);
})();
