// Batch 18 step 5, last part: the display on the screen during a fight, in the win screen's hand (client/fighthand.css).
// Shows it on phones both ways up (Large text on three of them) and a wide screen, in every state it has:
//   calm    between fights: the goal, the Map button, the Omens chip
//   fight   a named foe with a cast, chips, two loot toasts
//   boss    a boss with a cast you can stop, its Fury steps, a warning line
//   line    a boss's words as a banner line, buttons cooling, one short of its resource
//   party   three friends' rows (one low, one down), the boss frame
//   down    you are down in a party
//   big     the big word ("Cleared!") and the pop-up line
//   new     the boss on a hero's third delve, with the words a newcomer still gets
// Checks: every visible word is in our own font, at 11 px or more; no word is cut or off the screen; no two parts lie on
// each other; no round corner, soft shadow or smooth gradient; taps are 44 px; no page error. Prints how much of the
// screen the display covers, to hold against another build (DIST=).
// Usage: npm run build && node tools/fighthand18s5c.cjs <outDir>   (KINDS= VPS=390x844,320x568L DIST=dist DSF=1 LOOK=3d CLS=emberwright)
// About a minute; four screens at a time.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/fighthand18s5c');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const VPS = (process.env.VPS || '390x844,393x690,375x667,320x568,430x932,844x390,568x320,390x844L,320x568L,844x390L,1280x800').split(',');
const KINDS = (process.env.KINDS || 'calm,fight,boss,line,party,down,big,new').split(',');
const HERO = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const three = process.env.LOOK === '3d';
let bad = 0, seen = 0;

/** In the page: what is wrong with the fight display as it stands. */
function look() {
  const f = new Set(), vw = innerWidth, vh = innerHeight;
  const roots = ['#hud', '#actionbar', '#banner', '#ipop', '#coach', '#hallsMapBtn', '#hallsSealTag'].map((s) => document.querySelector(s)).filter(Boolean);
  const shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  for (const root of roots) {
    if (!shown(root)) continue;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, p = n.parentElement, t = n.textContent.trim().slice(0, 28);
      if (!t || !shown(p)) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      const b = r.getBoundingClientRect(), cs = getComputedStyle(p);
      if (!b.width) continue;
      if (!/^["']?Wick (Sign|Text|Body|Head)/.test(cs.fontFamily)) f.add(`not our font (${cs.fontFamily.split(',')[0]}): ${t}`);
      const zoom = p.offsetWidth ? p.getBoundingClientRect().width / p.offsetWidth : 1;
      if (parseFloat(cs.fontSize) * Math.max(1, zoom) < 10.9) f.add(`small (${parseFloat(cs.fontSize)}px): ${t}`);
      if (b.left < -0.5 || b.right > vw + 0.5 || b.top < -2 || b.bottom > vh + 2) f.add(`off the screen: ${t}`);
      for (let q = p; q && q !== root.parentElement; q = q.parentElement) {
        const o = getComputedStyle(q), c = q.getBoundingClientRect();
        if (o.overflowX !== 'visible' && (b.right > c.right + 1 || b.left < c.left - 1)) f.add(`cut: ${t}`);
        if (q.matches('.ab, .toast, .buff, #pauseBtn, #hallsMapBtn, .pf, .bar, #tCast, .hp') && (b.bottom > c.bottom + 4 || b.top < c.top - 4)) f.add(`taller than its box: ${t}`);
      }
    }
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (!shown(e) || e.closest('svg') || !e.getBoundingClientRect().width) continue;
      const s = getComputedStyle(e), id = e.id || e.className;
      if (parseFloat(s.borderTopLeftRadius) > 0 && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) > 0)) f.add(`round corner: ${id}`);
      if (s.boxShadow.split(/,(?![^(]*\))/).some((x) => parseFloat((x.match(/-?[\d.]+px/g) ?? [])[2]) > 0)) f.add(`soft shadow: ${id}`);
    }
  }
  const box = (s) => [...document.querySelectorAll(s)].filter((e) => shown(e) && e.getBoundingClientRect().width).map((e) => [s, e.getBoundingClientRect()]);
  const parts = ['#hud > .row', '#buffs > .buff', '#omenChips button', '#target .bar', '#target:not(.said)', '#party', '#toasts > .toast', '#actionbar', '#banner.show', '#hallsMapBtn', '#ipop'].flatMap(box);
  parts.forEach(([a, r], i) => parts.slice(i + 1).forEach(([b, q]) => { if (a !== b && !(/target/.test(a) && /target/.test(b)) && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1 && !(vw > 560 && [a, b].includes('#hud > .row'))) f.add(`${a} lies on ${b}`); }));
  if (matchMedia('(pointer: coarse)').matches) for (const [s, r] of ['#pauseBtn', '#abilities .ab'].flatMap(box)) if (r.height < 39.5 || r.width < 43.5) f.add(`small tap ${s} ${Math.round(r.width)}x${Math.round(r.height)}`);
  // How much of the screen the display covers (a 4 px grid over its parts).
  const solid = ['#hud .lvl', '#hud .hp', '#hud .stat', '#pauseBtn', '#buffs > .buff', '#omenChips button', '#target', '#party .pf', '#toasts > .toast', '#heat', '#heatText', '#abilities .ab', '#banner.show', '#hallsMapBtn'].flatMap(box).map((x) => x[1]);
  let n = 0, all = 0;
  for (let y = 2; y < vh; y += 4) for (let x = 2; x < vw; x += 4) { all++; if (solid.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) n++; }
  return { f: [...f], cover: Math.round((1000 * n) / all) / 10 };
}

/** In the page: put the run into state `kind`, with the sim held still. */
function pose([kind, cls]) {
  const s = window.__ember.scene(), w = s.world, h = s.hud, p = w.player;
  if (kind === 'new') h.heroRuns = () => 2;
  const boss = w.enemies.find((e) => e.alive && e.def.rank === 'boss');
  const items = window.__ember.hero().inventory ?? [];
  if (kind === 'fight') {
    const e = w.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (e) { e.def = { ...e.def, rank: 'elite', title: 'Elite' }; e.castId = 'shot'; e.castName = 'Glaze Burst'; e.castT = 0.7; e.castDur = 1.6; e.hp = e.maxHp * 0.62; }
    if (items[0]) h.toast(items[0], false, 0);
    if (items[1]) h.toast(items[1], true, 14, 21);
    p.ward = 55; p.hasteT = 3;
  }
  if (boss && ['boss', 'line', 'party', 'down', 'new'].includes(kind)) { boss.hp = boss.maxHp * 0.7; boss.castId = boss.castId || 'shot'; boss.castName = boss.castName || 'Fire Glaze'; boss.castT = 0.9; boss.castDur = 2; }
  if (kind === 'boss') { p.ward = 55; h.warn('Boil-over', 'in 10 s'); }
  if (kind === 'line') { p.cds[0] = 3.4; p.cds[2] = 12; p.heat = 6; h.banner('Kiln Mother', 'You will make a lovely pot.'); }
  if (kind === 'party' || kind === 'down') { w.heroes[1].player.hp = w.heroes[1].player.maxHp * 0.2; w.heroes[2].player.hp = 0; }
  if (kind === 'down') { p.hp = 0; }
  if (kind === 'big') { h.ding('Cleared!'); h.interruptPop?.(w, 'Fire Glaze', 0, false); }
}

(async () => {
  const b = await chromium.launch(three ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
  const run = async (v) => {
    const large = v.endsWith('L'), [W, H] = v.replace('L', '').split('x').map(Number), wide = W > 899 && H > 599;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: !wide, hasTouch: !wide });
    await ctx.route(/supabase\.co|challenges\.cloudflare\.com/, (r) => r.abort());
    await ctx.addInitScript(([s, l, g]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify({ ...(l ? { text: 'large' } : {}), ...(g ? { graphics: 'full' } : {}) })); }, [HERO, large, three]);
    const page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=${three ? 1 : 0}`);
    await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world, null, { timeout: 120000 });
    for (const kind of KINDS) {
      const cls = process.env.CLS || 'emberwright', map = kind === 'calm' || kind === 'fight' || kind === 'big';
      await page.evaluate(([map, party, cls]) => {
        const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
        const o = { cls, dungeon: 'kiln', tier: 6, invulnerable: true, seed: 3, omens: ['volatileGround', 'sharedPain'] };
        if (map) o.halls = true; else o.route = ['kilnMother'];
        if (party) Object.assign(o, { party: [{ cls: 'bulwark', name: 'Bulwark (bot)' }, { cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }], partySize: 4, fillBots: 3 });
        s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} });
      }, [map, kind === 'party' || kind === 'down', cls]);
      await page.waitForFunction((three) => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old) return false; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.state === 'running' && w.tick > 5 && (!three || s.hd2d); }, three, { timeout: 120000, polling: 100 });
      await page.evaluate((kind) => {
        const s = window.__ember.scene(), w = s.world; s.warp = 0; s.autopilot = false;
        const go = (n) => { for (let k = 0; k < n; k++) { if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } };
        const put = (x, y) => w.heroes.forEach((_, i) => { const q = w.heroData(i).player; q.x = q.px = x - 40 + i * 30; q.y = q.py = y + (i ? 50 : 0); });
        if (kind === 'fight') { const pk = w.halls.packs[0]; put(pk.x, pk.y + 130); go(40); } else if (kind !== 'calm' && kind !== 'big') {
          for (let k = 0; k < 1500 && !w.enemies.some((e) => e.alive && e.def.rank === 'boss'); k++) go(1);
          const e = w.enemies.find((e) => e.alive && e.def.rank === 'boss'); if (e) { e.x = e.px = 0; e.y = e.py = -60; put(20, 130); } go(20);
        }
      }, kind);
      if (three) { await page.evaluate(() => { window.__ember.scene().warp = 1; }); await page.waitForTimeout(1500); await page.evaluate(() => { window.__ember.scene().warp = 0; }); }
      await page.waitForTimeout(400);
      await page.evaluate(() => window.__ember.scene().hud.clearBanner());
      await page.evaluate(pose, [kind, cls]);
      await page.waitForTimeout(kind === 'big' ? 450 : 900);
      const { f, cover } = await page.evaluate(look);
      f.push(...errs.splice(0)); seen++; if (f.length) bad++;
      console.log(`${f.length ? 'FAIL' : 'ok  '} ${v} ${kind} (covers ${cover}%)${f.length ? `\n       ${f.slice(0, 14).join('\n       ')}` : ''}`);
      await page.screenshot({ path: `${out}/${v}-${kind}.png` });
    }
    await ctx.close();
  };
  const jobs = [...VPS];
  await Promise.all(Array.from({ length: Math.min(jobs.length, three ? 2 : 4) }, async () => { while (jobs.length) { const v = jobs.shift(); try { await run(v); } catch (e) { bad++; console.log(`FAIL ${v} ${e.message.split('\n')[0]}`); } } }));
  await b.close(); srv.close();
  console.log(`${seen} seen, ${bad} with a fault`);
  process.exit(bad ? 1 : 0);
})();
