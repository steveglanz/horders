// Batch 18 step 4: every place's floor, in play. Takes the first fight's room, a corridor and the boss room of each place at
// 390x844 (no HUD), with four heroes, and prints the draws of each frame (budget 96).
//   npm run build && node tools/floors18s4.cjs <outDir>    (DIST=<dir>; PLACES=foundry,flue; KINDS=room,corridor,boss,fight; DSF=2; SOLO=1; HUD=1)
// fight (batch 18 row 9, only when asked for): the bot plays the boss, and three moments with a danger mark on the floor are shot.
// All 12 places take 4 to 5 minutes in one run; split them with PLACES and run two or three side by side.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/floors18s4'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const ALL = {
  kiln: ['kilnMother', 3], foundry: ['maelra', 5], glarewell: ['lensmother', 7], coldmarrow: ['nhevra', 10], wrackline: ['hessa', 13], hammerdeep: ['ondrel', 5],
  ashvents: ['ysmeret', 9], pressworks: ['oskel', 11], crucible: ['grandmotherSlag', 9], hoard: ['vorhulm', 10], smeltery: ['colossus', 11], flue: ['regent', 12],
};
const PLACES = (process.env.PLACES || Object.keys(ALL).join()).split(','), KINDS = (process.env.KINDS || 'room,corridor,boss').split(',');
const srv = http.createServer((q, r) => {
  const f = new URL(q.url, 'http://x').pathname === '/hd2d.js' ? 'hd2d.js' : 'index.html';
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(path.join(dist, f)));
}).listen(0);
let bad = 0;

async function place(b, name) {
  const [boss, tier] = ALL[name];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript((h) => { localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); localStorage.setItem('horders.hero.v1', h); }, fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'));
  const page = await ctx.newPage(); page.on('pageerror', (e) => { bad++; console.log('FAIL page error', name, e.message); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world, null, { timeout: 120000 });
  for (const kind of KINDS) {
    await page.evaluate(([kind, dungeon, boss, tier, solo]) => {
      const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
      const o = { cls: 'emberwright', dungeon, tier, invulnerable: true, seed: 3, ...(kind === 'boss' || kind === 'fight' ? { route: [boss], halls: false } : { halls: true }) };
      if (!solo) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
      s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} });
    }, [kind, name, boss, tier, !!process.env.SOLO]);
    await page.waitForFunction(() => {
      const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old) return false;
      if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0);
      return w.state === 'running' && w.tick > 5 && s.hd2d;
    }, null, { timeout: 120000, polling: 100 });
    if (kind === 'fight') { await fight(page, name); continue; }
    await page.evaluate((kind) => {
      const s = window.__ember.scene(), w = s.world; s.warp = 0; s.autopilot = false;
      const still = () => w.heroes.map(() => ({ x: 0, y: 0 }));
      const put = (x, y) => w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
      const go = (n) => { for (let k = 0; k < n; k++) { if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); w.step(still()); } };
      const chief = () => w.enemies.find((e) => e.alive && e.def?.rank === 'boss');
      if (kind === 'boss') { for (let k = 0; k < 1500 && !chief(); k++) go(1); const e = chief(); if (e) { e.x = e.px = 0; e.y = e.py = -60; } put(20, 130); go(20); }
      else if (kind === 'corridor') { const c = w.halls.corridors[0], a = w.halls.rooms[c.a], z = w.halls.rooms[c.b]; put((a.x + z.x) / 2, (a.y + z.y) / 2); go(2); }
      else { const p = w.halls.packs[0]; put(p.x, p.y + 130); go(40); }
      s.warp = 1;
    }, kind);
    await page.waitForTimeout(1500);
    const calls = await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; return s.hd2d.stats().calls; });
    if (calls > 96) bad++;
    console.log(`${calls > 96 ? 'FAIL' : 'ok  '} ${name} ${kind}: ${calls} draws`);
    const st = process.env.HUD ? null : await page.addStyleTag({ content: '*{visibility:hidden !important} canvas{visibility:visible !important}' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/${name}-${kind}.png` });
    await st?.evaluate((e) => e.remove());
  }
  await ctx.close();
}

/** Three moments of a played fight with a mark on the floor, or the boss's move, half-way to landing (or seven seconds on: the Furnace Regent draws his own way): does the floor under it let it read? */
async function fight(page, name) {
  const st = await page.addStyleTag({ content: '*{visibility:hidden !important} canvas{visibility:visible !important}' });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 3; window.__next = s.world.tick + 60; });
  for (let n = 0; n < 3; n++) {
    const got = await page.waitForFunction(() => {
      const s = window.__ember.scene(), w = s.world;
      if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0);
      if (w.tick < window.__next || !(w.telegraphs.some((t) => t.alive && t.t / t.dur > 0.4) || w.tick > window.__next + 420 || w.enemies.some((e) => e.alive && e.def?.rank === 'boss' && e.castId && e.castT / e.castDur > 0.5))) return false;
      s.warp = 0; window.__next = w.tick + 240; return true;
    }, null, { timeout: 25000, polling: 30 }).catch(() => null);
    if (!got) { bad++; console.log(`FAIL ${name} fight: no danger mark seen for shot ${n}`); break; }
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/${name}-fight${n}.png` });
    await page.evaluate(() => { window.__ember.scene().warp = 3; });
  }
  console.log(`ok   ${name} fight`);
  await st.evaluate((e) => e.remove());
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const p of PLACES) { try { await place(b, p); } catch (e) { bad++; console.log('FAIL', p, e.message.slice(0, 200)); } }
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
