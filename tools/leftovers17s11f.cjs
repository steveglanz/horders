// Batch 17 step 11f, small leftovers from the five hand-played places, in the real build on a phone:
//   death  the boss falls with a gold ring up: no "stand in the gold circle!" chip and no route tag with her name over her last words
//   ebb    a room cleared under "The Ebb!": the warning goes with it and the water lies still
//   maxhp  a Spark that raises max health, then Spare Wick: "Max health <raised> → <now>: Spare Wick", and said once; a Relic with no health cost shows its pick-up line
//   names  a hit's name or a boss's call that comes up under the buttons is moved off them, whole and on the screen
// Usage: npm run build && node tools/leftovers17s11f.cjs [outDir]   (DIST=<dir> VIEWS=2d,3d SIZES=320x568,430x932 KINDS=...)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted, holdPhase } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/leftovers17s11f'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '320x568,430x932').split(',');
const KINDS = (process.env.KINDS || 'death,ebb,maxhp,names').split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const HELP = () => {
  const T = window.__t = { words: [], log: false };
  T.frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
  T.up = (e) => !!e && !e.hidden && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().height > 0;
  T.text = (sel) => [...document.querySelectorAll(sel)].filter(T.up).map((e) => e.textContent).join(' | ');
  T.banner = () => (document.getElementById('banner').classList.contains('show') ? document.getElementById('bannerTitle').textContent : '');
  // 3D: the words its overlay writes, in page px.
  const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...a) {
    if (T.log && this.canvas.className === 'hd2d-edge') { const c = this.canvas.getBoundingClientRect(), w = this.measureText(s).width, h = parseFloat(/([\d.]+)px/.exec(this.font)[1]), b = this.textBaseline === 'bottom' ? y : this.textBaseline === 'top' ? y + h : y + h / 2; T.words.push({ s, l: c.left + x - w / 2, r: c.left + x + w / 2, t: c.top + b - h, b: c.top + b }); }
    return ft.call(this, s, x, y, ...a);
  };
};

async function one(b, view, size) {
  const res = [], ok = (c, m) => res.push([!!c, `(${view} ${size}) ${m}`]);
  const [W, H] = size.split('x').map(Number), tag = `${view}-${size}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [SAVE, W < 400]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(HELP);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
  const shot = (n) => page.screenshot({ path: path.join(out, `${tag}-${n}.png`) });
  const start = async (opts) => {
    await page.evaluate((o) => {
      const s = window.__ember.scene(); window.__old = s.world; s.scene.resume();
      s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'kiln', tier: 5, halls: true, ...o }, hud: s.hud, onEnd: () => {} });
    }, opts);
    await page.waitForFunction(() => window.__ember.scene().world !== window.__old, null, { timeout: 30000 });
    await runStarted(page, { ticks: 3 });
  };
  for (const kind of KINDS) {
    if (view === '3d' && (kind === 'maxhp')) continue; // the same page elements and words in both views
    try {
      if (kind === 'death') {
        await start({ dungeon: 'foundry' });
        await page.evaluate(() => window.__ember.scene().world.hallsEnterBoss());
        await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.state === 'running' && w.bossIndex >= 0 && w.phase === 'fight'; }, null, { timeout: 60000, polling: 100 });
        const before = await page.evaluate(async () => {
          const T = window.__t, w = window.__ember.scene().world, p = w.player;
          w.telegraphs.forEach((t) => { t.alive = false; });
          const t = w.addTelegraph('circle', p.x + 60, p.y, 60, 0, 0, 30, 0, 'soak', -4, 'Heavy Draught');
          t.owner = -4; await T.frames(6);
          return { chip: T.text('#buffs .buff.debuff'), kinds: t.kind };
        });
        // Inside a step, as a blow would: what is pushed between steps is wiped by the next one.
        await page.evaluate(() => { const w = window.__ember.scene().world, step = w.step.bind(w); w.step = (...a) => { const r = step(...a); if (w.bossIndex >= 0 && !w.victory) w.killEnemy(w.bossIndex); return r; }; });
        const r = await page.evaluate(async () => {
          const T = window.__t, w = window.__ember.scene().world, seen = { chip: '', tag: '', here: false, n: 0 };
          for (let i = 0; i < 400 && w.state !== 'ended'; i++) await T.frames(1);
          await T.frames(2); // the HUD's own tick for that step
          const t0 = performance.now();
          while (performance.now() - t0 < 900) { await T.frames(1); seen.n++; seen.chip ||= T.text('#buffs .buff.debuff'); seen.tag ||= T.text('#quests .q.now'); seen.here ||= window.__ember.scene().soakText.visible; }
          return { ...seen, won: w.victory, state: w.state };
        });
        await shot('death');
        ok(/gold circle/.test(before.chip), `death: the gold circle chip was up before (${before.chip})`);
        ok(r.won && r.n > 2 && !r.chip && !r.tag && !r.here, `death: nothing tells you to fight on ${JSON.stringify(r)}`);
      }
      if (kind === 'ebb') {
        await start({ dungeon: 'wrackline' });
        await holdPhase(page, 'fight');
        await page.waitForFunction(() => window.__ember.scene().world.phase === 'fight', null, { timeout: 20000 });
        const had = await page.evaluate(async () => {
          const T = window.__t, w = window.__ember.scene().world; w.tideClockT = 0; w.ebbT = 0; w.ebbWarnT = 0;
          for (let i = 0; i < 300 && T.banner() !== 'The Ebb!'; i++) await T.frames(1);
          return T.banner();
        });
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), w = s.world;
          for (const e of w.enemies) if (e.alive) e.alive = false;
          for (let i = 0; i < 300 && w.phase === 'fight'; i++) await T.frames(1);
          await T.frames(3);
          return { phase: w.phase, frozen: +w.ebbWarnT.toFixed(1), banner: T.banner(), lit: s.raftImgs.filter((q) => q.rim.visible).length };
        });
        await shot('ebb');
        ok(had === 'The Ebb!', `ebb: the warning was up in the fight (${had})`);
        ok(r.phase !== 'fight' && r.banner !== 'The Ebb!' && !r.lit, `ebb: gone with the room ${JSON.stringify(r)}`);
      }
      if (kind === 'maxhp') {
        await start({});
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, p = w.player;
          await T.frames(5);
          const hp0 = Math.round(p.maxHp), dings = []; const d = s.hud.ding; s.hud.ding = function (t, ...a) { dings.push(t); return d.call(this, t, ...a); };
          p.pendingLevels = 1; p.relicPick = true; w.state = 'draft'; w.choices = [{ id: 'thickHide', nextRank: 1 }]; await T.frames(3);
          s.pick(0); await T.frames(3); const hp1 = Math.round(p.maxHp);
          w.choices = [{ id: 'relic', nextRank: 1, relic: 'spareWick' }]; await T.frames(3);
          s.pick(0); for (let i = 0; i < 200 && !/^Max/.test(s.maxHpNoteText); i++) await T.frames(1);
          await T.frames(2); const hp2 = Math.round(p.maxHp), both = dings.length;
          w.state = 'draft'; p.relicPick = true; w.choices = [{ id: 'relic', nextRank: 1, relic: 'looseLid' }]; p.relic = undefined; await T.frames(3);
          s.pick(0); for (let i = 0; i < 200 && dings.length === both; i++) await T.frames(1);
          s.hud.ding = d;
          return { hp0, hp1, hp2, line: s.maxHpNoteText, both, dings };
        });
        await shot('maxhp');
        ok(r.hp1 === r.hp0 + 30 && r.line === `Max health ${r.hp1} → ${r.hp2}: Spare Wick`, `maxhp: ${JSON.stringify(r)}`);
        ok(r.both === 0 && r.dings.length === 1, `maxhp: a Relic with no health cost says its pick-up line, Spare Wick is said once ${JSON.stringify(r.dings)}`);
      }
      if (kind === 'names') {
        await start({ dungeon: 'hammerdeep', cls: 'bulwark', party: ['lumen', 'duskblade', 'emberwright'].map((cls) => ({ cls, name: `${cls} (bot)` })), fillBots: 3 });
        await holdPhase(page, 'fight');
        await page.waitForTimeout(900);
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, bad = []; let n = 0, under = 0;
          const bar = () => document.getElementById('actionbar').getBoundingClientRect();
          const c = s.game.canvas.getBoundingClientRect(), v = () => s.cameras.main.worldView;
          // The page point of a world point, and back by search (3D has no inverse here).
          const at = (x, y) => { const q = s.hd2d ? s.hd2d.project(x, y) : { x: (x - v().x) * c.width / v().width, y: (y - v().y) * c.height / v().height }; return q && { x: q.x + c.left, y: q.y + c.top }; };
          for (const [name, word] of [[true, 'Red Iron!'], [false, 'Hammer Sweep!'], [true, 'Ground Pound ×3!']]) for (const [fx, fy] of [[0.05, 0.25], [0.3, 0.1], [0.5, 0.5], [0.1, 0.75], [0.8, 0.3]]) {
            const b0 = bar(), want = { x: b0.left + b0.width * fx, y: b0.top + b0.height * fy };
            let x = w.player.x, y = w.player.y;
            for (let i = 0; i < 40; i++) { const q = at(x, y); if (!q) break; x += (want.x - q.x) * 0.5; y += (want.y - q.y) * 0.5; }
            s.floats.forEach((f) => { f.life = 0; f.txt.setVisible(false); });
            const f = s.floatText(x, y, word, '#ff8a6a', 17, false, 1.6); if (name) f.name = true;
            const q0 = at(f.txt.x, f.txt.y); if (q0 && q0.x > b0.left && q0.y > b0.top) under++;
            for (let k = 0; k < 6; k++) {
              T.words.length = 0; T.log = true; await T.frames(1); T.log = false;
              if (f.life <= 0) break;
              let q = T.words.filter((o) => o.s === word).pop();
              if (!s.hd2d) { const g = f.txt.getBounds(), z = c.width / v().width; q = { l: c.left + (g.left - v().x) * z, r: c.left + (g.right - v().x) * z, t: c.top + (g.top - v().y) * z, b: c.top + (g.bottom - v().y) * z }; }
              if (!q) continue;
              n++;
              const bb = bar(), over = Math.min(q.r, bb.right) - Math.max(q.l, bb.left) > 1.5 && Math.min(q.b, bb.bottom) - Math.max(q.t, bb.top) > 1.5, off = q.l < -1 || q.r > innerWidth + 1;
              if (over || off) { bad.push(`${word} ${over ? 'under the buttons' : 'off the screen'} at ${[q.l, q.t, q.r, q.b].map(Math.round)}`); break; }
            }
          }
          const b1 = bar(), p = at(w.player.x, w.player.y);
          return { n, under, bad, bar: [b1.left, b1.top].map(Math.round), p: [p.x, p.y].map(Math.round) };
        });
        await page.evaluate(async () => { const s = window.__ember.scene(), p = s.world.player; const f = s.floatText(p.x + 40, p.y + 20, 'Red Iron!', '#ff8a6a', 17, false, 1.6); f.name = true; await window.__t.frames(3); });
        await shot('names');
        ok(r.under >= 10 && r.n > 15 && !r.bad.length, `names: ${r.bad.length} of 15 words printed under the buttons or off the screen, ${r.n} looks ${r.bad.slice(0, 3).join(' | ')} ${JSON.stringify({ under: r.under, bar: r.bar })}`);
      }
    } catch (e) { ok(false, `${kind}: ${e.message.split('\n')[0]}`); await shot(`${kind}-error`).catch(() => {}); }
  }
  ok(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
  return res;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fails = 0;
  const todo = VIEWS.flatMap((v) => SIZES.map((s) => [v, s]));
  // Two pages at a time: more starve each other on a small machine.
  await Promise.all([0, 1].map(async () => { for (let q; (q = todo.shift());) for (const [c, m] of await one(b, ...q).catch((e) => [[false, `${q.join(' ')}: ${e.message.split('\n')[0]}`]])) { console.log(`${c ? 'ok    ' : 'FAILED'} ${m}`); if (!c) fails++; } }));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})();
