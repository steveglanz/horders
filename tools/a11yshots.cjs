// Accessibility pass on the 3D build (batch 9 step 7; first written for the 2D build, roadmap L3). The real build
// (dist/ served whole, so the 3D view loads), phone sizes, deviceScaleFactor 2, with every display setting turned
// to its accessible end: Danger colours Colour-blind, Text size Large, Shake and flashes Off (Graphics Full).
// It shoots and checks:
//   town, settings, bags  the town of Wick, the Settings sheet and the Bags, with a text check on each;
//   <boss>-cb-standard / <boss>-cb-colorblind  three bosses (Kiln Mother, Dowager Bellows, Glass Heir) frozen with
//     their own attack circle, attack cone, soak circle and bloom laid round your hero, and the boss HUD line,
//     in both palettes. tools/cbsim.py then renders each as seen with deuteranopia, protanopia and tritanopia;
//   flash  Shake and flashes Off: a hard shake, the boss-kill and Glare washes, the Crack, hurt and frost flashes are
//     fired and nothing may move or flash; the same with the setting on Full must move and flash (the control);
//   end    the end screen after a win, with a text check.
// A text check fails on text cut off (clipped or ellipsed), text off the screen's edge, or two HUD blocks overlapping.
// Usage: npm run build && node tools/a11yshots.cjs <outDir> && python3 tools/cbsim.py <outDir>
//   (VPS=320x568,390x844 HERO=emberwright/hero-t10 SEED=5 BOSSES=kilnMother,maelra,lensmother; SEAL=1 plays with ?seal=1
//   and also checks the Court's First Seal's sheet)
const { chromium } = require('playwright');
const { shot } = require('./runlib.cjs');
const http = require('http'); const fs = require('fs'); const path = require('path');

const out = path.resolve(process.argv[2] || '/tmp/a11y3d');
fs.mkdirSync(out, { recursive: true });
const VPS = (process.env.VPS || '320x568,390x844').split(',').map((v) => v.split('x').map(Number));
const HERO = process.env.HERO || 'emberwright/hero-t10';
const SEED = Number(process.env.SEED || 5);
const ALL = { kilnMother: ['kiln', 3], maelra: ['foundry', 5], lensmother: ['glarewell', 7] };
const BOSSES = (process.env.BOSSES || 'kilnMother,maelra,lensmother').split(',');
const ACCESSIBLE = { palette: 'colorblind', text: 'large', shake: 'off', graphics: 'full' };
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let bad = 0;
const results = [];
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); results.push(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; return c; };

/** Text cut off, off the screen, or HUD blocks overlapping, inside the visible parts of `roots`. */
const textCheck = (page, roots, blocks = []) => page.evaluate(({ roots, blocks }) => {
  const vw = innerWidth, vh = innerHeight, probs = [];
  const shown = (e) => { if (!e || e.hidden) return false; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const name = (e) => (e.id ? `#${e.id}` : e.className && typeof e.className === 'string' ? `.${e.className.split(' ')[0]}` : e.tagName.toLowerCase());
  for (const sel of roots) {
    const root = document.querySelector(sel);
    if (!shown(root)) continue;
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (!shown(e)) continue;
      if (!e.checkVisibility()) continue; // what a closed fold holds (Bags' Delver's Craft) still has a box, but isn't on the screen
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) continue;
      // Every ancestor up to the root must show this one too.
      let a = e, vis = true; while (a && a !== root) { if (!shown(a)) { vis = false; break; } a = a.parentElement; }
      if (!vis) continue;
      const cs = getComputedStyle(e), r = e.getBoundingClientRect(), t = e.textContent.trim().slice(0, 40);
      // A scroll box (the sheets) is meant to hold more than shows: only the screen's sides count there.
      let scroller = false; for (let q = e.parentElement; q; q = q.parentElement) { const s = getComputedStyle(q); if (/auto|scroll/.test(s.overflowY) && q.scrollHeight > q.clientHeight + 1) { scroller = true; break; } }
      // The words themselves must run past the box: a chip's enlarged tap area (::before, inset -2px) also widens
      // scrollWidth, which read a chip wrapped whole on two lines ("Kiln Brand: stand in the gold circle!") as cut.
      const words = document.createRange(); words.selectNodeContents(e); const wr = words.getBoundingClientRect();
      const past = wr.right > r.right + 1 || wr.left < r.left - 1;
      if (cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1 && past) probs.push(`cut (${cs.textOverflow === 'ellipsis' ? 'ellipsis' : 'clipped'}) ${name(e)} "${t}"`);
      if (r.right > vw + 1 || r.left < -1) probs.push(`off the side ${name(e)} "${t}" (${Math.round(r.left)}-${Math.round(r.right)} of ${vw})`);
      if (!scroller && (r.bottom > vh + 1 || r.top < -1)) probs.push(`off the top/bottom ${name(e)} "${t}" (${Math.round(r.top)}-${Math.round(r.bottom)} of ${vh})`);
    }
  }
  const boxes = blocks.map((s) => [s, document.querySelector(s)]).filter(([, e]) => shown(e)).map(([s, e]) => [s, e.getBoundingClientRect()]);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [sa, a] = boxes[i], [sb, b] = boxes[j];
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 2 && h > 2) probs.push(`overlap ${sa} and ${sb} (${Math.round(w)}x${Math.round(h)} px)`);
  }
  return probs;
}, { roots, blocks });

const HUD_BLOCKS = ['#hud .row', '#fxRow', '#party', '#quests', '#target', '#actionbar', '#banner'];

async function run(browser, vw, vh) {
  const tag = `${vw}x${vh}`;
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const hero = fs.readFileSync(path.resolve(`tools/heroes/matrix/${HERO}.json`), 'utf8');
  await ctx.addInitScript(([h, d]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', d); sessionStorage.setItem('seeded', '1'); } }, [hero, JSON.stringify(ACCESSIBLE)]);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}${process.env.SEAL === '1' ? '&seal=1' : ''}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const set = await page.evaluate(() => ({ large: document.body.classList.contains('text-large'), calm: document.body.classList.contains('calm-fx'), saved: localStorage.getItem('horders.display.v1') }));
  ok(set.large && set.calm, `(${tag}) settings loaded: text-large ${set.large}, calm-fx ${set.calm} (${set.saved})`);

  // 1. Town, Settings, Bags.
  await page.evaluate(() => window.__ember.hub().go('town'));
  await page.waitForTimeout(500);
  await shot(page, { path: `${out}/${tag}-town.png` });
  let p = await textCheck(page, ['#title', '#tabbar']);
  ok(!p.length, `(${tag}) town text: ${p.length ? p.join('; ') : 'nothing cut, off screen or overlapping'}`);
  await page.evaluate(() => document.getElementById('setBtn').click());
  await page.waitForTimeout(400);
  await shot(page, { path: `${out}/${tag}-settings.png` });
  p = await textCheck(page, ['#settings']);
  ok(!p.length, `(${tag}) settings text: ${p.length ? p.join('; ') : 'nothing cut or off screen'}`);
  const rows = await page.evaluate(() => [...document.querySelectorAll('#hubOpts .opt-row > span')].map((e) => e.textContent));
  ok(rows.includes('Shake and flashes'), `(${tag}) settings rows: ${rows.join(', ')}`);
  await page.evaluate(() => { const b = document.querySelector('#settings .sheet-close, #settings [data-close], #settings button.close'); if (b) b.click(); else document.getElementById('settings').hidden = true; });
  await page.waitForTimeout(300);
  // Batch 10 step 3: with SEAL=1 (?seal=1), the sheet behind the Court's First Seal at Large text.
  if (process.env.SEAL === '1') {
    await page.evaluate(() => window.__ember.hub().openSeal());
    await page.waitForTimeout(400);
    await shot(page, { path: `${out}/${tag}-seal.png` });
    p = await textCheck(page, ['#sheet']);
    ok(!p.length, `(${tag}) Seal sheet text: ${p.length ? p.join('; ') : 'nothing cut or off screen'}`);
    await page.evaluate(() => { document.getElementById('sheet').hidden = true; });
  }
  await page.evaluate(() => window.__ember.hub().go('bags'));
  await page.waitForTimeout(500);
  await shot(page, { path: `${out}/${tag}-bags.png` });
  p = await textCheck(page, ['#bag']);
  ok(!p.length, `(${tag}) bags text: ${p.length ? p.join('; ') : 'nothing cut or off screen'}`);
  await page.evaluate(() => window.__ember.hub().go('town'));
  await page.waitForTimeout(300);

  // 2. Into a delve (3D), then each boss with its telegraphs.
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
  await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
  const is3d = await page.evaluate(() => !!window.__ember.scene().hd2d);
  ok(is3d, `(${tag}) the delve draws in 3D`);
  for (const boss of BOSSES) {
    const [dungeon, tier] = ALL[boss];
    await page.evaluate(({ dungeon, boss, tier, seed }) => {
      const s = window.__ember.scene();
      // The hub's own onEnd, kept from the first run, so the last fight's win shows the real end screen.
      window.__a11yEnd ??= s.onEnd;
      s.scene.restart({ opts: { seed, cls: 'emberwright', dungeon, route: [boss], tier, invulnerable: true }, hud: s.hud, onEnd: window.__a11yEnd });
    }, { dungeon, boss, tier, seed: SEED });
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running' && !!window.__ember.scene().hd2d, null, { timeout: 120000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 2; });
    const met = await page.waitForFunction((boss) => {
      const s = window.__ember.scene(); const w = s.world;
      const e = w.enemies.find((o) => o.alive && o.kind === boss);
      if (!e || w.time - e.spawnedAt < 3) return false;
      return Math.hypot(e.x - w.player.x, e.y - w.player.y) < 260 && !(s.warp = 0);
    }, boss, { timeout: 600000, polling: 200 }).then(() => true, () => false);
    if (!ok(met, `(${tag}) ${boss}: met in its room`)) continue;
    await page.evaluate((boss) => {
      const s = window.__ember.scene(); const w = s.world; const p = w.player;
      s.warp = 0;
      const bi = w.enemies.findIndex((o) => o.alive && o.kind === boss);
      for (const t of w.telegraphs) t.alive = false;
      for (const e of w.enemies) if (e.kind !== boss && e.alive) { e.alive = false; e.hp = 0; }
      const b = w.enemies[bi]; b.swingT = 0;
      // Her own marks round the hero: an attack circle, an attack cone from her, a soak and a bloom.
      w.addTelegraph('circle', p.x - 95, p.y + 10, 62, 0, 0, 10, 0, 'hit', bi);
      w.addTelegraph('cone', b.x, b.y, Math.hypot(p.x - b.x, p.y - b.y) + 90, Math.atan2(p.y - b.y, p.x - b.x) + 0.35, 0.7, 10, 0, 'hit', bi);
      w.addTelegraph('circle', p.x + 95, p.y + 15, 58, 0, 0, 10, 0, 'soak', bi);
      w.addTelegraph('circle', p.x + 5, p.y + 120, 55, 0, 0, 10, 0, 'bloom', bi);
      for (const t of w.telegraphs) if (t.alive) t.t = t.dur * 0.45;
      const bn = document.getElementById('banner'); if (bn) bn.style.visibility = 'hidden';
    }, boss);
    for (const pal of ['standard', 'colorblind']) {
      await page.evaluate((pal) => document.querySelector(`#pauseOpts [data-v="${pal}"]`).click(), pal);
      await page.waitForTimeout(700);
      await shot(page, { path: `${out}/${tag}-${boss}-cb-${pal}.png` });
    }
    p = await textCheck(page, ['#hud', '#actionbar'], HUD_BLOCKS);
    const line = await page.evaluate(() => [document.getElementById('tName').textContent, document.getElementById('tPhase').textContent, document.getElementById('tNext').hidden ? '' : document.getElementById('tNext').textContent].filter(Boolean).join(' | '));
    ok(!p.length, `(${tag}) ${boss} fight HUD at Large text ("${line}"): ${p.length ? p.join('; ') : 'nothing cut, off screen or overlapping'}`);
    await page.evaluate(() => { const bn = document.getElementById('banner'); if (bn) bn.style.visibility = ''; });
  }

  // 3. Shake and flashes: Off moves and flashes nothing; Full (the control) does.
  for (const mode of ['off', 'full']) {
    await page.evaluate((m) => document.querySelector(`#pauseOpts [data-v="${m}"]`).click(), mode);
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene();
      s.warp = 1;
      s.shake = 0.9; s.punch = 0.12; s.bossFlash = 1; s.glareFlash = 1;
      const v = document.getElementById('vignette'), fr = document.getElementById('frost');
      const anims = [];
      for (const cls of ['hurt big', 'crack']) {
        v.classList.remove('hurt', 'big', 'crack'); void v.offsetWidth; v.classList.add(...cls.split(' '));
        anims.push(getComputedStyle(v, '::after').animationName, getComputedStyle(v).animationName);
      }
      fr.classList.add('flash'); anims.push(getComputedStyle(fr, '::after').animationName); fr.classList.remove('flash');
      let shake = 0, wash = 0, zoom = 0;
      const z0 = s.cameras.main.zoom;
      // Sample after each drawn frame, at least 12 frames and 600 ms: a slow machine (a 2-core CI runner on
      // SwiftShader) can draw no frame at all in 600 ms of wall time, so a fixed 12 x 50 ms read nothing move.
      const t0 = performance.now();
      for (let i = 0; i < 12 || performance.now() - t0 < 600; i++) {
        await new Promise((ok) => { requestAnimationFrame(() => setTimeout(ok, 0)); setTimeout(ok, 2000); });
        shake = Math.max(shake, Math.abs(s.shakeX), Math.abs(s.shakeY));
        wash = Math.max(wash, +getComputedStyle(document.getElementById('flashFx')).opacity);
        zoom = Math.max(zoom, Math.abs(s.cameras.main.zoom / z0 - 1));
      }
      s.warp = 0; s.shake = 0; s.punch = 0; s.bossFlash = 0; s.glareFlash = 0;
      return { shake: +shake.toFixed(2), wash: +wash.toFixed(3), zoom: +zoom.toFixed(3), anims: anims.filter((a) => a && a !== 'none') };
    });
    const still = r.shake === 0 && r.wash === 0 && r.zoom === 0 && !r.anims.length;
    if (mode === 'off') ok(still, `(${tag}) Shake and flashes Off: shake ${r.shake}, wash ${r.wash}, punch zoom ${r.zoom}, CSS flashes [${r.anims.join(', ')}]`);
    else ok(r.shake > 0 && r.wash > 0 && r.anims.length === 3, `(${tag}) control, Full: shake ${r.shake}, wash ${r.wash}, punch zoom ${r.zoom}, CSS flashes [${r.anims.join(', ')}]`);
  }
  await page.evaluate(() => { document.querySelector('#pauseOpts [data-v="off"]').click(); document.querySelector('#pauseOpts [data-v="colorblind"]').click(); });

  // 4. The end screen after a win.
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 2; for (const e of s.world.enemies) if (e.alive && e.def.rank === 'boss') e.hp = 1; });
  const won = await page.waitForSelector('#end:not([hidden])', { timeout: 300000 }).then(() => true, () => false);
  if (ok(won, `(${tag}) the end screen shows`)) {
    await page.waitForTimeout(1500);
    await shot(page, { path: `${out}/${tag}-end.png` });
    p = await textCheck(page, ['#end']);
    ok(!p.length, `(${tag}) end screen text: ${p.length ? p.join('; ') : 'nothing cut or off screen'}`);
  }
  ok(!errs.length, `(${tag}) no page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { for (const [w, h] of VPS) await run(browser, w, h); } finally { await browser.close(); srv.close(); }
  fs.writeFileSync(path.join(out, 'results.txt'), results.join('\n') + '\n');
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
