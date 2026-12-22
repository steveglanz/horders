// Batch 16 step 5zz (5zv panel, 21 Dec 2026): the small things, shot and checked at 320x568 with Large text, 2D.
//   liga   the chest's flavour font (Pixelify Sans) draws "firings" with no "fi" ligature (it read "Arings", vet-020-chest2.png)
//   runlv  the Run level tip no longer says "Starts at 1" (saved heroes open a two-fight delve on Run Lv 2-3; fixed by 5zx)
//   names  2D foe names pinned at the top of the view never print over the HUD's top row (clock, pause) or chip row (sp-015-r2b.png)
//   note   "Ready in N s" sits on the tile's top half, clear of the skill's name (sp-011-r1c.png)
//   chip   a save one delve in (hero page not open): a tap on the shut hero chip lists the hero's skills
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallthings5zz.cjs <outDir>
//   (KINDS=liga,runlv,...  SIZE=320x568  TEXT=large|normal  DIST=<dir> to test another build)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zz');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['liga', 'runlv', 'names', 'note', 'chip'];
const [W, H] = (process.env.SIZE || '320x568').split('x').map(Number);
const TEXT = process.env.TEXT || 'large';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const kind of KINDS) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    let save = hero;
    if (kind === 'chip') { const h = JSON.parse(hero); Object.assign(h, { cls: 'emberwright', runs: 1, wins: 1, level: 2, maxTier: 1, roster: {} }); save = JSON.stringify(h); }
    await ctx.addInitScript(([s, text]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.display.v1', JSON.stringify({ text }));
    }, [save, TEXT]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    const tag = `${kind} ${W}x${H} ${TEXT}`;
    const shot = () => page.screenshot({ path: path.join(out, `${kind}-${W}x${H}-${TEXT}.png`) });
    const startRun = async () => {
      await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'coldmarrow'; hb.tier = 4; hb.render(); document.getElementById('startBtn').click(); });
      await page.waitForFunction(() => {
        const w = window.__ember.scene()?.world; if (!w) return false;
        if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
        return w.state === 'running' && w.tick > 20;
      }, null, { timeout: 120000, polling: 200 });
    };
    if (kind === 'liga') {
      // The same word in the chest's flavour line style, ligatures as the page sets them vs forced on: if the page's
      // rule works the two draw differently (Pixelify Sans's "fi" glyph is the one that read as an A).
      await page.evaluate(async () => {
        let wf = document.getElementById('winflow'); if (!wf) { wf = document.createElement('div'); wf.id = 'winflow'; document.body.appendChild(wf); } wf.hidden = false;
        wf.innerHTML = '<p id="lgA" style="display:inline-block">firings flint</p><br><p id="lgB" style="display:inline-block;font-feature-settings:\'liga\' 1">firings flint</p>';
        await document.fonts.load("400 17px 'Pixelify Sans'"); await document.fonts.ready;
      });
      await sleep(300);
      const a = await page.locator('#lgA').screenshot(), c = await page.locator('#lgB').screenshot();
      const ffs = await page.evaluate(() => getComputedStyle(document.getElementById('lgA')).fontFeatureSettings);
      await shot();
      ok(!a.equals(c) && /"liga" 0/.test(ffs), `(${tag}) "firings" drawn without the fi ligature (feature settings ${ffs})`);
    } else if (kind === 'runlv') {
      await startRun();
      const r = await page.evaluate(() => ({ tip: document.getElementById('level').getAttribute('data-tip'), lv: window.__ember.scene().world.player.level }));
      ok(!!r.tip && !/Starts at 1/.test(r.tip) && /Starts over each delve/.test(r.tip), `(${tag}) Run level tip true on a saved hero at Run Lv ${r.lv}: "${r.tip}"`);
    } else if (kind === 'names') {
      await startRun();
      // Autopilot to the first awake room, then pin every near foe (out of its pack, so 2D names it) along the view's top.
      await page.waitForFunction(() => {
        const sc = window.__ember.scene(); const w = sc.world;
        sc.autopilot = true; sc.autoPick = true; sc.warp = 2;
        if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
        const near = w.enemies.filter((e) => e.alive && e.def.rank !== 'boss' && Math.hypot(e.x - w.player.x, e.y - w.player.y) < 500).length;
        if (near < 2) return false;
        sc.autopilot = false; sc.warp = 1;
        return true;
      }, null, { timeout: 180000, polling: 200 });
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene(); const w = sc.world; const cam = sc.cameras.main;
        const foes = w.enemies.filter((e) => e.alive && e.def.rank !== 'boss' && Math.hypot(e.x - w.player.x, e.y - w.player.y) < 500).slice(0, 3);
        foes.forEach((e) => { e.pack = undefined; });
        // All but the last along the view's top right (under the clock and pause); the last lower down, which keeps its name.
        const pin = () => { const v = cam.worldView; foes.forEach((e, i) => { e.hp = e.maxHp; const low = i === foes.length - 1; e.x = e.px = low ? v.centerX + 60 : v.right - 30 - i * 60; e.y = e.py = low ? v.y + v.height * 0.6 : v.y + 24 + e.def.radius; }); };
        for (let i = 0; i < 40; i++) { pin(); await new Promise((res) => setTimeout(res, 30)); }
        const c = sc.game.canvas.getBoundingClientRect(), v = cam.worldView;
        const row = document.querySelector('#hud > .row').getBoundingClientRect(), fx = document.getElementById('fxRow').getBoundingClientRect();
        const sx = (wx) => c.left + ((wx - v.x) / v.width) * c.width, sy = (wy) => c.top + ((wy - v.y) / v.height) * c.height;
        const shown = sc.plates.filter((t) => t.visible && t.text).map((t) => ({ text: t.text, l: Math.round(sx(t.x - t.displayWidth / 2)), r: Math.round(sx(t.x + t.displayWidth / 2)), top: Math.round(sy(t.y - t.displayHeight)), b: Math.round(sy(t.y)) }));
        const hits = (p, q) => p.r > q.left && p.l < q.right && p.b > q.top && p.top < q.bottom;
        return { framed: w.enemies.indexOf(foes[foes.length - 1]) === sc.hud.targetShown, foes: foes.length, low: foes[foes.length - 1].def.name, rowB: Math.round(row.bottom), fx: [Math.round(fx.left), Math.round(fx.top), Math.round(fx.right), Math.round(fx.bottom)], over: shown.filter((p) => p.top < row.bottom || (fx.height && hits(p, fx))).map((p) => p.text), shown };
      });
      await shot();
      ok(r.foes >= 2 && !r.over.length && (r.framed || r.shown.some((p) => p.text.includes(r.low))), `(${tag}) no foe name over the HUD row or chips, the lower foe still named (or in the foe frame): ${JSON.stringify(r)}`);
    } else if (kind === 'note') {
      await startRun();
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene(); sc.warp = 0;
        const slot = 0, btn = sc.hud.abButtons[slot];
        sc.hud.abNote(slot, 'Ready in 3 s');
        await new Promise((res) => setTimeout(res, 300));
        const n = document.querySelector(`.abnote[data-slot="${slot}"]`).getBoundingClientRect();
        const nm = btn.querySelector('.n').getBoundingClientRect(), t = btn.getBoundingClientRect();
        return { noteB: Math.round(n.bottom), noteT: Math.round(n.top), nameTop: Math.round(nm.top), tileT: Math.round(t.top) };
      });
      await shot();
      ok(r.noteT >= r.tileT && r.noteB <= r.nameTop, `(${tag}) "Ready in 3 s" over the tile's top half, clear of its name ${JSON.stringify(r)}`);
    } else if (kind === 'chip') {
      await page.waitForTimeout(400);
      await page.locator('#heroChip').tap();
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => { const t = document.getElementById('tip'); const c = document.getElementById('heroChip'); return { shut: c.classList.contains('shut'), tip: t && !t.hidden ? t.innerText.replace(/\s+/g, ' ') : '', say: document.getElementById('townSay').innerText.replace(/\s+/g, ' ') }; });
      await shot();
      ok(r.shut && /Flame Wave/.test(r.tip) && /Blink/.test(r.tip) && /bar/.test(r.tip), `(${tag}) tap on the shut hero chip lists the skills ${JSON.stringify(r)}`);
    }
    ok(errs.length === 0, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
