// Batch 16 step 5zzza (5zzw panel, 22 Dec 2026): small things, checked in the real build.
//   ward   a shielded foe's frame says "Break its shield" while the shield is up, inside the screen; after the fight no
//          coach line speaks of a shield that is gone
//   pain   a tough foe's death under Shared Pain floats "Shared Pain +15%" over the foe it heals (one line, inside the view)
//   mark   in a party your own red mark has a solid line in the danger colour and no green on it (2D; 3D is a picture too)
//   key    a lost Key whose next one is lower says "Down to Key +N", and the end buttons fit
//   heat   a tap short of the resource: the bar's own small words say what builds it, clear of the number, then go back
// Fails on a page error or a check below. Usage: npm run build && node tools/smallthings5zzza.cjs <outDir>
//   (KINDS=ward,pain,...  DIST=<dir> to test another build  VIEWS=2d,3d). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzza');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes', f), 'utf8'));
const T4 = read('hero-t4.json'), KEYS = read('hero-h10-keys.json');
KEYS.keys = { ...(KEYS.keys ?? {}), kiln: 46 }; KEYS.keyBest = { ...(KEYS.keyBest ?? {}), kiln: 46 }; KEYS.keyPick = { kiln: 41 };
const CUTWICK = { ...T4, cls: 'duskblade' };
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const P320 = [320, 568], P430 = [430, 932], LARGE = { text: 'large' };
const RUNS = [
  ['mark', P430, KEYS, '3d'],
  ['ward', P430, T4, '2d'], ['ward', P320, T4, '2d', LARGE], ['pain', P430, T4, '2d'], ['pain', P320, T4, '2d', LARGE],
  ['mark', P430, KEYS, '2d'], ['key', P430, KEYS, '2d'], ['key', P320, KEYS, '2d', LARGE],
  ['heat', P430, T4, '2d'], ['heat', P320, T4, '2d', LARGE], ['heat', P430, CUTWICK, '2d'], ['heat', P320, CUTWICK, '2d', LARGE],
];
const KINDS = process.env.KINDS?.split(','), VIEWS = process.env.VIEWS?.split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function one(b, [kind, [W, H], save, view, display]) {
  const tag = `${kind} ${W}x${H} ${view}${display ? ' Large' : ''}${save.cls === 'duskblade' ? ' Cutwick' : ''}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, d]) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
    localStorage.setItem('horders.display.v1', JSON.stringify(d));
  }, [JSON.stringify(save), display ?? {}]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  try {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}${kind === 'key' ? '' : '&god=1'}${kind === 'ward' ? '&tips=1' : ''}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag.replace(/ /g, '-')}${n}.png`) });
    await page.evaluate((k) => {
      const h = window.__ember.hub(); h.dungeon = k === 'mark' ? 'ashvents' : 'kiln'; h.tier = k === 'mark' ? 9 : 3; h.fillBots = k === 'mark'; h.render();
      if (k === 'key') h.onKey(); else document.getElementById('startBtn').click();
    }, kind);
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 5; }, null, { timeout: 200000, polling: 100 });
    if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 60000 });
    if (kind === 'ward') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, p = w.player, wait = (n) => new Promise((res) => setTimeout(res, n));
        const c = s.hud.coach; for (const id of ['heat', 'heatHow', 'red', 'gold', 'parry', 'plant', 'plant2', 'plant3', 'gear', 'shielded', 'ward', 'stored', 'planted', 'omens', 'twist', 'stopsCast', 'overheat']) c.seenTips.add(id);
        c.step = 'done'; c.queue.length = 0; c.tip = '';
        w.enemies.forEach((q) => { q.alive = false; }); w.phase = 'fight'; s.warp = 0;
        const i = w.spawn('cinderBrute', p.x + 90, p.y), e = w.enemies[i]; e.named = 0; e.affix = 1; e.hp = e.maxHp * 0.5; e.ward = e.maxHp * 0.2;
        await wait(500);
        const t = document.getElementById('target').getBoundingClientRect(), q = document.getElementById('tPhase'), b = q.getBoundingClientRect(), ti = document.getElementById('tTitle').getBoundingClientRect();
        const up = { title: document.getElementById('tTitle').textContent, says: q.textContent, tip: q.dataset.tip ?? '', fits: b.left >= t.left && b.right <= t.right && b.bottom <= t.bottom && !(ti.right > b.left && ti.left < b.right && ti.bottom > b.top + 1 && ti.top < b.bottom - 1), h: Math.round(t.height) };
        // The Warded Omen's foe is not named: its job line and the state word share the frame.
        e.named = -1; await wait(300); up.omen = { title: document.getElementById('tTitle').textContent, says: q.textContent, h: Math.round(document.getElementById('target').getBoundingClientRect().height), in: q.getBoundingClientRect().right <= t.right };
        window.__after = async () => {
          e.ward = 0; await wait(200); const down = q.textContent;
          e.alive = false; w.phase = 'cleared'; c.gapTips = 0; const said = [];
          for (let n = 0; n < 30; n++) { await wait(100); w.phase = 'cleared'; const k = document.getElementById('coach'); if (k && !k.hidden) said.push(k.textContent); }
          return { down, late: said.find((x) => /shield/i.test(x)) ?? '' };
        };
        return up;
      });
      await shot();
      const a = await page.evaluate(() => window.__after());
      ok(r.says === 'Break its shield' && r.title === 'Named' && !!r.tip && r.fits && r.omen.says === r.says && r.omen.in && r.omen.h <= r.h + 1, `(${tag}) shield up: ${JSON.stringify(r)}`);
      ok(!/shield/i.test(a.down) && !a.late, `(${tag}) shield gone: frame "${a.down}", coach after the fight "${a.late}"`);
    } else if (kind === 'pain') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, p = w.player, wait = (n) => new Promise((res) => setTimeout(res, n));
        w.enemies.forEach((q) => { q.alive = false; }); w.phase = 'fight'; s.warp = 0; if (!w.omens.includes('sharedPain')) w.omens.push('sharedPain');
        const a = w.spawn('cinderBrute', p.x - 70, p.y - 60), b = w.spawn('cinderBrute', p.x + 60, p.y - 90), c = w.spawn('cinderBrute', p.x + 95, p.y - 60);
        for (const i of [b, c]) w.enemies[i].hp = w.enemies[i].maxHp * 0.55;
        w.events.length = 0; w.enemies[a].alive = false; w.omensOnKill(w.enemies[a]);
        s.handleEvents(w.events); w.events.length = 0;
        await wait(350);
        const v = s.cameras.main.worldView, f = s.floats.filter((q) => q.life > 0 && q.txt.visible).map((q) => ({ t: q.txt.text, in: q.txt.x - q.txt.displayWidth / 2 >= v.x && q.txt.x + q.txt.displayWidth / 2 <= v.right }));
        return { f, hp: Math.round(100 * w.enemies[b].hp / w.enemies[b].maxHp) };
      });
      await shot();
      ok(r.hp === 70 && r.f.filter((q) => q.t === 'Shared Pain +15%' && q.in).length === 1 && !r.f.some((q) => /^\+/.test(q.t)), `(${tag}) ${JSON.stringify(r)}`);
    } else if (kind === 'mark') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, wait = (n) => new Promise((res) => setTimeout(res, n));
        s.warp = 0; w.enemies.forEach((q) => { q.alive = false; });
        const p = w.heroData(0).player; w.tgPlanted = true; w.tgSpotX = p.x; w.tgSpotY = p.y; w.tgMarkT = 2.5;
        for (let k = 1; k < w.heroes.length; k++) { const q = w.heroData(k).player; q.x = q.px = p.x + [-150, 150, 0][k - 1]; q.y = q.py = p.y + [-90, -90, 190][k - 1]; }
        await wait(900);
        const green = s.youGfx ? s.youGfx.commandBuffer.filter((n) => n === 0x5dff8a).length : -1, lines = s.youGfx?.commandBuffer.length ?? 0;
        return { heroes: w.heroes.length, green, lines };
      });
      await shot();
      ok(r.heroes === 4 && r.green === 0 && r.lines > 0, `(${tag}) your own red mark ${JSON.stringify(r)}`);
    } else if (kind === 'key') {
      await page.evaluate(() => { const w = window.__old = window.__ember.scene().world; window.__t = setInterval(() => { if (w.state === 'ended') clearInterval(window.__t); else w.heroPlayer(0).hp = 0; }, 100); });
      await page.waitForSelector('#end:not([hidden])', { timeout: 60000 }); await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const foot = [...document.querySelectorAll('.end-foot button')].filter((x) => !x.hidden && x.getBoundingClientRect().width);
        return { played: window.__old.keyLevel, pick: window.__ember.hero().keyPick?.kiln, buttons: foot.map((x) => x.textContent.trim()), again: document.getElementById('againBtn').textContent,
          fits: foot.every((x) => { const q = x.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth && x.scrollWidth <= x.clientWidth + 1; }) };
      });
      await shot();
      ok(r.played === 41 && r.pick === 40 && r.again === 'Down to Key +40' && r.fits, `(${tag}) ${JSON.stringify(r)}`);
    } else if (kind === 'heat') {
      const read = () => page.evaluate(() => { const t = document.getElementById('heatText'), i = t.querySelector('i'), n = t.querySelector('b').getBoundingClientRect(), q = i.getBoundingClientRect(), bar = document.getElementById('heat').getBoundingClientRect(); return { words: i.textContent, gap: Math.round(n.left - q.right), inside: t.getBoundingClientRect().left >= bar.left - 5 && n.right <= bar.right + 5 }; });
      const was = await read();
      await page.evaluate(async () => { const s = window.__ember.scene(), w = s.world; w.enemies.forEach((q) => { q.alive = false; }); w.phase = 'fight'; w.player.cds = [0, 0, 0, 0]; w.player.heat = 0; s.cast(0); await new Promise((res) => setTimeout(res, 400)); });
      const now = await read(); await shot();
      const t0 = await page.evaluate(() => window.__ember.scene().world.time);
      await page.waitForFunction((t) => window.__ember.scene().world.time > t + 2.6, t0, { timeout: 60000 });
      const then = await read();
      ok(now.words === 'hits build it' && now.gap >= 2 && now.inside && then.words !== now.words && then.words === was.words, `(${tag}) ${JSON.stringify({ was, now, then })}`);
    }
  } catch (e) { ok(false, `(${tag}) ${e.message.split('\n')[0]}`); }
  ok(!errs.length, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  const todo = RUNS.filter((r) => (!KINDS || KINDS.includes(r[0])) && (!VIEWS || VIEWS.includes(r[3])));
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(b, todo.shift()); }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
