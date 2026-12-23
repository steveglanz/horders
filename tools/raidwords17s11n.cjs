// Batch 17 step 11n (panel, 23 Dec 2026): each line at the raid bosses is true for the hero you play, at that moment.
// In the real build, 2D, at 430x932 and 320x568 with Large text, one class at a time in a bot party.
//   brief   every version of the four raid bosses opens with what is true from the start; only a hero who can stop
//           Uncle Glut's Gorge is told to
//   wheel   the Colossus's Wheel, and the banner of the phase that starts it, to a tank and to the others
//   quench  a real press by you, then by a friend, on Uncle Glut's Gorge: "Quenched!" is yours, "Cutwick Quenched!" a friend's
//   lid     the Loose Lid card and the boss's plate use the same words for his clock
// Fails on a page error, a cut line or a check below. Usage: npx vite build && node tools/raidwords17s11n.cjs <outDir>
//   (KINDS=, SIZES=430x932,320x568, CLS=, DIST=<dir> to test another build: main fails each kind)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/raidwords17s11n');
fs.mkdirSync(out, { recursive: true });
const HERO = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = (process.env.KINDS || 'brief,wheel,quench,lid').split(',');
const SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const CLS = (process.env.CLS || 'bulwark,lumen,emberwright,slagbinder').split(',');
const NAME = { bulwark: 'Bulwark', lumen: 'Lumen', emberwright: 'Emberwright', duskblade: 'Cutwick' };
const mates = (cls) => Object.keys(NAME).filter((c) => c !== cls).slice(0, 3).map((c) => ({ cls: c, name: `${NAME[c]} (bot)` }));
const RAIDS = [['crucible', 'grandmotherSlag', ['pour', 'brim', 'flow'], 0x6a09e667, 0x9e3779b1], ['hoard', 'vorhulm', ['spill', 'bank', 'inhale'], 0x510e527f, 0x85ebca6b],
  ['smeltery', 'colossus', ['wheel', 'shift', 'mill'], 0x9b05688c ^ 0x1f83d9ab, 0xc2b2ae35], ['flue', 'regent', ['ash', 'court', 'tithe'], 0x5be0cd19, 0xcc9e2d51]];
/** The first seed that rolls this version (as World.rollVorhulmVariant and its likes hash it); the game's own bossVariant is checked too. */
const seedOf = ([, , all, x, m], v) => {
  for (let seed = 5; ; seed++) { let h = Math.imul(seed ^ x, m) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f) >>> 0; if (all[(h >>> 4) % 3] === v) return seed; }
};

async function one(b, size) {
  const [W, H] = size.split('x').map(Number);
  const res = []; const ok = (c, m) => { res.push(!!c); console.log(`${c ? 'ok    ' : 'FAILED'} ${size} ${m}`); };
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([sv, large]) => { localStorage.setItem('horders.hero.v1', sv); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [HERO, W < 400]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(false, `page error: ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&seed=5`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await runStarted(page);
  const start = async (cls, raid, variant) => {
    const [place, boss] = raid;
    await page.evaluate((o) => {
      const s = window.__ember.scene(), hud = s.hud;
      // Every banner as it goes up, with the one line it is sent as.
      window.__said = [];
      hud.__banner ??= hud.banner;
      hud.banner = function (t, sub, a, next, short) { window.__said.push({ t, line: short?.short ?? sub }); return hud.__banner.call(this, t, sub, a, next, short); };
      s.scene.restart({ opts: { invulnerable: true, ...o }, hud, onEnd: () => {} });
    }, { cls, dungeon: place, tier: 15, route: [boss], fillBots: 3, party: mates(cls), seed: seedOf(raid, variant) });
    await page.waitForTimeout(400);
    await runStarted(page, { ticks: 30 });
    await page.waitForFunction(() => window.__ember.scene().world.bossIndex >= 0, null, { timeout: 30000 });
  };
  /** The banner as a player reads it, once `title` shows; `cut` when any of its words run out of the box or the screen. */
  const banner = async (title) => {
    await page.waitForFunction((t) => document.getElementById('banner').classList.contains('show') && document.getElementById('bannerTitle').textContent.startsWith(t), title, { timeout: 8000 }).catch(() => {});
    return page.evaluate(() => {
      const s = document.getElementById('bannerSub'), r = document.createRange(); r.selectNodeContents(s); const q = r.getBoundingClientRect();
      return { title: document.getElementById('bannerTitle').textContent, sub: s.textContent, cut: s.scrollHeight > s.clientHeight + 2 || q.right > innerWidth + 1 || q.left < -1 };
    });
  };
  const shot = (n) => page.screenshot({ path: path.join(out, `${size}-${n}.png`) });

  if (KINDS.includes('brief')) for (const cls of CLS) for (const raid of RAIDS) {
    const said = [];
    for (const v of raid[2]) {
      await start(cls, raid, v);
      said.push(await page.evaluate((id) => {
        const w = window.__ember.scene().world, name = w.enemies[w.bossIndex].def.name;
        return { v: w.bossVariant, line: window.__said.find((x) => x.t.startsWith(name.split(',')[0]) || x.t.includes(name))?.line ?? '' };
      }, raid[1]));
    }
    const lines = new Set(said.map((x) => x.line)), line = said[0].line;
    const stops = cls === 'bulwark' || cls === 'emberwright';
    ok(line && lines.size === 1 && new Set(said.map((x) => x.v)).size === raid[2].length && (raid[1] !== 'vorhulm' || /Gorge/.test(line) === stops), `brief ${cls} ${raid[1]}: ${said.map((x) => `${x.v} "${x.line}"`).join(', ')}`);
  }

  if (KINDS.includes('wheel')) for (const cls of ['bulwark', 'emberwright']) {
    await start(cls, RAIDS[2], 'wheel');
    await page.evaluate(() => { const s = window.__ember.scene(), w = s.world, i = w.bossIndex; w.cancelCast(i); w.enemies[i].hp = w.enemies[i].maxHp * 0.55; });
    const ph = await banner('Phase 2');
    await shot(`wheel-${cls}-phase`);
    const tank = cls === 'bulwark';
    ok(ph.title.startsWith('Phase 2') && !ph.cut && (tank ? /never on you/.test(ph.sub) : /step out of the red/.test(ph.sub)), `wheel ${cls} phase banner: ${JSON.stringify(ph)}`);
    const wh = await banner('Wheel!');
    await shot(`wheel-${cls}`);
    ok(wh.title === 'Wheel!' && !wh.cut && (tank ? /a friend/.test(wh.sub) : /step out of the red/.test(wh.sub)) && !/his front/.test(wh.sub), `wheel ${cls} call: ${JSON.stringify(wh)}`);
  }

  if (KINDS.includes('quench')) {
    await start('emberwright', RAIDS[1], 'spill');
    for (const by of [0, 3]) {
      const who = await page.evaluate((by) => {
        const w = window.__ember.scene().world, i = w.bossIndex, step = w.step.bind(w);
        document.getElementById('ipop')?.setAttribute('hidden', '');
        // Inside a step, so the event reaches the page like any other: his real cast, and that hero's own press.
        w.step = (inp) => {
          step(inp); w.step = step;
          w.cancelCast(i); w.enemies[i].stunT = 0; w.startCast(i, 'coalGorge', 'Gorge', 3, true);
          w.enemies[i].castT = 1.5; // past Hard Casts' lock (a tier rule)
          const at = w.acting; w.use(by); w.player.x = w.enemies[i].x + 60; w.player.y = w.enemies[i].y; w.player.cds[3] = 0; w.quench(); w.use(at);
        };
        return w.heroes[by].name.replace(' (bot)', '');
      }, by);
      await page.waitForFunction(() => { const e = document.getElementById('ipop'); return e && !e.hidden; }, null, { timeout: 8000 }).catch(() => {});
      const pop = await page.evaluate(() => { const e = document.getElementById('ipop'); if (!e) return { text: '' }; const r = document.createRange(); r.selectNodeContents(e.children[0]); const q = r.getBoundingClientRect(); return { text: e.children[0].textContent, cut: q.left < 0 || q.right > innerWidth }; });
      await shot(`quench-${by ? 'friend' : 'you'}`);
      ok(pop.text === `${by ? `${who} ` : ''}Quenched!` && !pop.cut, `quench by ${by ? who : 'you'}: ${JSON.stringify(pop)}`);
      await page.waitForTimeout(1800);
    }
  }

  if (KINDS.includes('lid')) {
    await start('emberwright', RAIDS[1], 'spill');
    const plate = await page.evaluate(async () => {
      const w = window.__ember.scene().world, e = w.enemies[w.bossIndex];
      e.spawnedAt = w.time - w.boilAfter(e.kind) + 25;
      await new Promise((r) => setTimeout(r, 500));
      return document.getElementById('tPhase').textContent;
    });
    const card = await page.evaluate(async () => {
      const w = window.__ember.scene().world, p = w.player;
      w.state = 'draft'; p.pendingLevels = 0; p.relic = undefined; p.relicPick = true; w.choices = [{ id: 'relic', nextRank: 1, relic: 'looseLid' }, { id: 'relic', nextRank: 1, relic: 'sandGlass' }];
      for (let i = 0; i < 40 && !/Loose Lid/.test(document.getElementById('draft').textContent); i++) await new Promise((r) => setTimeout(r, 100));
      return document.getElementById('draft').innerText;
    });
    await page.waitForTimeout(700);
    await shot('lid');
    ok(/Hits harder in/.test(plate) && /Loose Lid/.test(card) && /starts hitting harder 30 s sooner/.test(card) && !/boils over/.test(card), `lid: plate "${plate}", card ${JSON.stringify(card.replace(/\s+/g, ' ').slice(0, 300))}`);
  }
  await ctx.close();
  return res;
}
(async () => {
  const b = await chromium.launch();
  const res = (await Promise.all(SIZES.map((s) => one(b, s)))).flat();
  console.log(res.every(Boolean) ? `ALL PASS (${res.length})` : `${res.filter((x) => !x).length} FAILED of ${res.length}`);
  await b.close(); srv.close();
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
