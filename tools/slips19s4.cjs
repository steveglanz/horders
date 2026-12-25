// Batch 19 step 4: the slips the third polish scoring found, in the real build.
//   falls   "X falls." on the detail end screen is one line for every place's boss
//   kept    a loss's "Kept N embers" is the number its Embers tile says, foe bags and all
//   arrow   the gold way arrow keeps clear of the Omen strip from wherever your hero stands (3D)
//   sign    past the caps the Forge's sign says Refire once
//   tip     eight Omens' tip is a line or two each and leaves most of the screen free
//   name    while a banner stands on the foe's name, the name is on its health bar, which nothing covers
// Usage: npm run build && node tools/slips19s4.cjs <outDir>   (KINDS=  SIZES=320x568,430x932  DIST=<dir>  DSF=1). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted, holdPhase } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/slips19s4');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const hero = (f) => fs.readFileSync(path.join(__dirname, 'heroes', `${f}.json`), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = (process.env.KINDS || 'falls,arrow,sign,name').split(','), SIZES = (process.env.SIZES || '320x568,430x932').split(',').map((s) => s.split('x').map(Number));
const EIGHT = ['quickened', 'warded', 'sharedPain', 'kindledDead', 'volatileGround', 'twiceFired', 'closeRanks', 'offTheLeash'];
// Every place's boss, by the name the headline uses (the words before the comma), read from the source.
const SRC = fs.readFileSync(path.join(__dirname, '../sim/content/dungeon.ts'), 'utf8');
const BOSSES = [...new Set([...SRC.matchAll(/\bboss: '(\w+)'/g)].map((m) => m[1]))].map((id) => new RegExp(`^  ${id}: \\{[\\s\\S]*?name: (['"])(.*?)\\1`, 'm').exec(SRC)?.[2].split(',')[0]).filter(Boolean);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function open(b, [W, H], view, save) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true });
  await ctx.route(/supabase\.co|challenges\.cloudflare\.com/, (r) => r.abort());
  await ctx.addInitScript((s) => { localStorage.setItem('horders.hero.v1', s); }, hero(save));
  const page = await ctx.newPage(); page.on('pageerror', (e) => ok(false, `page error ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hd2d=${view === '3d' ? 1 : 0}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  return { ctx, page };
}
/** A Kiln delve in play, with these Omens. */
async function run(b, size, view, save, omens) {
  const o = await open(b, size, view, save), page = o.page;
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 3; h.render(); document.getElementById('startBtn').click(); });
  await runStarted(page, { ticks: 3, timeout: 90000 });
  if (omens) {
    await page.evaluate((om) => { const s = window.__ember.scene(); window.__old = s.world; s.scene.restart({ opts: { seed: 7, cls: 'emberwright', dungeon: 'kiln', tier: 4, heroLevel: 8, unlockLevel: 12, runsDone: 30, omens: om, invulnerable: true, halls: true }, hud: s.hud, onEnd: () => {} }); }, omens);
    await page.waitForFunction((v3) => { const s = window.__ember.scene(); return s?.world && s.world !== window.__old && (!v3 || s.hd2d); }, view === '3d', { timeout: 60000 });
    await runStarted(page, { ticks: 3, timeout: 60000 });
  }
  return o;
}

const RUNS = {
  // falls and kept, on one page: the end screen drawn again for each boss.
  async falls(b, size, tag) {
    const o = await run(b, size, '2d', 'hero-t8'), page = o.page;
    const r = await page.evaluate((names) => {
      const sc = window.__ember.scene(), w = sc.world, h = window.__ember.hero(), sub = document.getElementById('endSub'), rows = [];
      sc.scene.pause();
      w.victory = true; w.state = 'ended'; w.time = 241;
      sc.hud.showEnd(w, { heroXp: 1, items: [], levelsGained: 0, carriedEmbers: 18, embersGained: 18 }, h);
      document.getElementById('winflow')?.setAttribute('hidden', '');
      const said1 = sub.textContent;
      for (const n of names) {
        sub.textContent = said1.replace('The Kiln Mother', n);
        const g = document.createRange(); g.selectNodeContents(sub);
        rows.push([sub.textContent, new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size]);
      }
      w.victory = false; w.player.lastHurtBy = 'Chimney Pot';
      sc.hud.showEnd(w, { heroXp: 120, items: [], levelsGained: 0, carriedEmbers: 12, bagEmbers: 4, embersGained: 16 }, h);
      const said = document.getElementById('lossflow')?.textContent ?? '';
      return { rows, kept: /Kept (\d+)/.exec(said)?.[1], tile: /\+(\d+)/.exec([...document.querySelectorAll('#stats > *')].map((e) => e.textContent).find((t) => /Embers/.test(t)) ?? '')?.[1] };
    }, BOSSES);
    ok(r.rows.length > 6 && r.rows.every(([, n]) => n === 1), `${tag} falls: ${r.rows.length} bosses, one line each${r.rows.filter(([, n]) => n > 1).map(([t, n]) => ` | ${n} lines: ${t}`).join('')}`);
    ok(!!r.kept && r.kept === r.tile, `${tag} kept: a loss says Kept ${r.kept}, its tile +${r.tile}`);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(out, `${tag}-kept.png`) });
    return o;
  },
  // arrow and tip: eight Omens between fights, your hero stood all round the map.
  async arrow(b, size, tag) {
    const o = await run(b, size, '3d', 'hero-t8', EIGHT), page = o.page;
    await holdPhase(page, 'fight'); await page.waitForTimeout(500); await holdPhase(page, 'cleared');
    await page.waitForFunction(() => !document.getElementById('omenChips').hidden, null, { timeout: 20000 });
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, p = w.player, frame = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
      const res = { up: 0, worst: null, gap: 1e9 };
      const room = w.halls.rooms[w.halls.packs[w.__held.k].room];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2, d = 60 + (i % 3) * 60;
        p.x = p.px = room.x + Math.cos(a) * d; p.y = p.py = room.y + Math.sin(a) * d;
        for (let k = 0; k < 6; k++) await frame();
        const el = document.getElementById('hallsArrow'), c = document.getElementById('omenChips').getBoundingClientRect();
        if (el.hidden || !c.height) continue;
        const m = new DOMMatrix(el.style.transform), ang = Math.atan2(m.b, m.a);
        // The drawn arrow's corners, at the far end of its nudge.
        const pts = [[-20, -11], [-20, 11], [14, 0], [-14, 0]].map(([x, y]) => m.transformPoint(new DOMPoint(x, y)));
        const l = Math.min(...pts.map((q) => q.x)), rr = Math.max(...pts.map((q) => q.x)), t = Math.min(...pts.map((q) => q.y));
        if (rr < c.left || l > c.right || Math.sin(ang) > -0.5) continue;
        res.up++;
        if (t - c.bottom < res.gap) { res.gap = Math.round(t - c.bottom); res.worst = [p.x, p.y]; }
      }
      if (res.worst) { p.x = p.px = res.worst[0]; p.y = p.py = res.worst[1]; for (let k = 0; k < 8; k++) await frame(); }
      return res;
    });
    await page.screenshot({ path: path.join(out, `${tag}-arrow.png`) });
    ok(r.up > 0 && r.gap >= 20, `${tag} arrow: under the Omen strip pointing up ${r.up} times of 24, never nearer than ${r.gap} px`);
    await page.evaluate(() => document.querySelector('#omenChips button').click());
    await page.waitForTimeout(250);
    const t = await page.evaluate(() => { const q = document.getElementById('tip'), z = q.getBoundingClientRect(); return { h: Math.round(z.height), share: z.height / innerHeight, words: q.textContent.split(/\s+/).length, fits: z.top >= 0 && z.bottom <= innerHeight }; });
    await page.screenshot({ path: path.join(out, `${tag}-tip.png`) });
    ok(t.fits && t.share < 0.62, `${tag} tip: eight Omens, ${t.h} px tall (${Math.round(t.share * 100)}% of the screen), ${t.words} words`);
    return o;
  },
  async sign(b, size, tag) {
    const o = await open(b, size, '2d', 'hero-h10-keys'), page = o.page;
    const text = await page.evaluate(() => {
      const h = window.__ember.hub(), me = window.__ember.hero(); me.embers = 99999;
      const worn = new Set(Object.values(me.equipped)); me.inventory = me.inventory.filter((i) => worn.has(i.id));
      h.render(); return document.querySelector('.town-plate[data-b="forge"]')?.innerText.replace(/\s+/g, ' ');
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, `${tag}-sign.png`) });
    ok((text?.match(/Refire/g) ?? []).length === 1, `${tag} sign: "${text}"`);
    return o;
  },
  async name(b, size, tag) {
    const o = await run(b, size, '2d', 'hero-t8'), page = o.page;
    await holdPhase(page, 'fight');
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, foe = w.__held.foe, p = w.player, box = (q) => document.querySelector(q).getBoundingClientRect();
      const e = w.enemies[w.spawn('kilnMother', p.x + 120, p.y - 60)]; Object.assign(e, { pack: foe.pack, stunT: 1e9 }); foe.def = { ...foe.def, rank: 'elite' };
      let seen = 0, bare = 0, over = 0;
      for (let i = 0; i < 40; i++) {
        if (i % 10 === 0) s.hud.banner('The Crock and its Hounds', '');
        await new Promise((f) => setTimeout(f, 60));
        const b = document.getElementById('banner'), t = document.getElementById('target');
        if (t.hidden || !b.classList.contains('show')) continue;
        const q = box('#banner'), n = box('#target .tname'), bar = box('#tBar');
        const hit = (z) => Math.min(q.right, z.right) - Math.max(q.left, z.left) > 1 && Math.min(q.bottom, z.bottom) - Math.max(q.top, z.top) > 1;
        seen++;
        if (hit(bar)) over++;
        if (hit(n) && (getComputedStyle(document.querySelector('#target .tname')).visibility !== 'hidden' || !document.getElementById('tPct').dataset.who)) bare++;
      }
      return { seen, bare, over };
    });
    await page.screenshot({ path: path.join(out, `${tag}-name.png`) });
    ok(r.seen > 5 && !r.bare && !r.over, `${tag} name: ${r.seen} looks with a banner and a foe frame up; on a name still showing ${r.bare}, on the health bar ${r.over}`);
    return o;
  },
};

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const size of SIZES) await Promise.all(KINDS.map(async (k) => {
    const tag = `${k}-${size[0]}`;
    try { const o = await RUNS[k](b, size, tag); await o.ctx.close(); } catch (e) { ok(false, `${tag}: ${e.message.split('\n')[0]}`); }
  }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
