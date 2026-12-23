// Batch 17 step 4 (22 Dec 2026): the loss screen (client/lossflow.ts). Plays a Kiln tier 2 delve (hero-t4 save) until the
// first foes fell the hero, then draws harder cases on the same screen (a full one: Key, level, Grit, a better piece, a
// long tip, Try tier; a hazard; the Foundry's two-line title), and on each checks:
//  - it lies over the end screen, the picture is drawn, and what felled you, the tip and the kept embers are in words;
//  - every line endbrief.ts chose is there (a spare one may give way on a short phone), none cut or off screen;
//  - Delve again, Back to town, Try tier and More are on screen, 44 px tall, with the end screen's own words; no scroll;
//  - no font but the three pixel fonts, all loaded from the app; no text under 15 px;
//  - More lifts the layer and opens the whole end screen; Try tier and Delve again start a delve; Back to town lands in
//    the town; no page errors. A won delve never shows it.
// Usage: npm run build && node tools/lossflowcheck.cjs <outDir>   (VPS=390x844,393x690,... LOOK=2d LARGE=0 REDUCED=0 CLS=bulwark)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/lossflow');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VPS = (process.env.VPS || '390x844,430x932,393x690,375x553,320x568,568x320').split(',').map((v) => v.split('x').map(Number));
const FLAT = process.env.LOOK === '2d';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok) => { if (!ok) { console.log('FAIL', what); bad++; } else if (process.env.V) console.log('ok  ', what); };

const look = (page) => page.evaluate(() => {
  const root = document.getElementById('lossflow');
  if (!root || root.hidden) return { shown: false };
  const vis = (e) => !!e && e.getClientRects().length > 0 && e.getBoundingClientRect().height > 0;
  const text = (s) => { const e = root.querySelector(s); return vis(e) ? e.textContent.trim() : ''; };
  const onScreen = (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); };
  const cv = root.querySelector('.lf-art');
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let inked = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) inked++;
  const all = [...root.querySelectorAll('*')].filter(vis);
  const words = all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const btns = [...root.querySelectorAll('button')].filter(vis);
  return {
    shown: true, over: getComputedStyle(document.querySelector('#end .endwrap')).visibility === 'hidden',
    inked, art: Math.round(cv.getBoundingClientRect().width), lead: text('.lf-lead'), head: text('.lf-head'), tip: text('.lf-tip span'),
    rows: [...root.querySelectorAll('.lf-line')].map((e) => ({ t: e.textContent, on: vis(e), spare: e.classList.contains('spare') })), xp: text('.lf-xp'),
    btns: btns.map((b) => b.textContent.trim()), btnsOn: btns.every(onScreen), small: btns.filter((b) => b.getBoundingClientRect().height < 44).map((b) => b.className),
    off: all.filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map((e) => e.className),
    cut: words.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.className),
    fonts: [...new Set(words.map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g, '')))],
    loaded: [...new Set(words.map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g, '')))].every((f) => [...document.fonts].some((x) => x.family.replace(/"/g, '') === f && x.status === 'loaded')),
    tiny: words.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 15).map((e) => e.className), scroll: root.scrollHeight - root.clientHeight,
    end: { again: document.getElementById('againBtn').textContent.trim(), lower: document.getElementById('lowerBtn').hidden ? '' : document.getElementById('lowerBtn').textContent.trim(),
      brief: [...document.querySelectorAll('#endBrief > div')].map((e) => e.textContent) },
  };
});
const judge = (tag, L) => {
  console.log(tag, JSON.stringify({ art: L.art, head: L.head, lead: L.lead, tip: L.tip, rows: L.rows?.map((r) => (r.on ? '' : '(gone) ') + r.t), xp: L.xp, btns: L.btns }));
  check(`${tag}: shows over the end screen`, L.shown && L.over);
  if (!L.shown) return;
  check(`${tag}: the picture is drawn (${L.inked} px)`, L.inked > 1500);
  check(`${tag}: says what felled you`, !!L.lead);
  const gone = L.end.brief.filter((b) => b !== L.lead && !L.rows.some((r) => r.t === b && (r.on || r.spare)));
  check(`${tag}: every line of the end screen kept (${gone})`, !gone.length);
  check(`${tag}: the kept embers show`, L.rows.some((r) => r.on && /ember/.test(r.t)));
  check(`${tag}: buttons on screen (${L.btns})`, L.btnsOn && L.btns.includes(L.end.again) && L.btns.includes('Back to town') && (!L.end.lower || L.btns.includes(L.end.lower)));
  check(`${tag}: buttons 44 px (${L.small})`, !L.small.length);
  check(`${tag}: no scroll (${L.scroll})`, L.scroll <= 1);
  check(`${tag}: nothing off screen (${L.off}) or cut (${L.cut})`, !L.off.length && !L.cut.length);
  check(`${tag}: only pixel fonts (${L.fonts})`, L.loaded && L.fonts.every((f) => ['Wick Sign', 'Wick Head', 'Wick Text', 'Wick Body'].includes(f)));
  check(`${tag}: no text under 15 px (${L.tiny})`, !L.tiny.length);
};

/** A harder case drawn on the same end screen, as main.ts would leave it. */
const CASES = {
  full: { cause: 'boss', blow: 'Ground Pound', key: true },
  hazard: { cause: 'lava' },
  tide: { cause: 'the Tide', place: 'foundry' },
};
const draw = (page, c) => page.evaluate((c) => {
  const sc = window.__ember.scene(), w = sc.world, saved = window.__ember.hero();
  const hero = structuredClone(saved);
  const p = w.player;
  p.castsMissed = 6; p.interrupts = 0; p.lastSwing = false;
  p.lastBlow = c.blow; p.lastHurtBy = c.cause === 'boss' ? w.enemies.find((e) => e.def.name)?.def.name : c.cause;
  const was = w.dungeonId;
  if (c.place) Object.defineProperty(w, 'dungeonId', { value: c.place, configurable: true, writable: true });
  let rewards = { heroXp: 120, items: [], levelsGained: 0, carriedEmbers: 6 };
  if (c.key) {
    const wornId = hero.equipped.ring ?? Object.values(hero.equipped)[0];
    const worn = hero.inventory.find((i) => i.id === wornId);
    const better = { ...structuredClone(worn), id: 'zz1', ilvl: worn.ilvl + 9, stats: worn.stats.map((s) => ({ ...s, value: s.value * 2 })) };
    hero.inventory.push(better);
    rewards = { heroXp: 1454, items: [better, ...hero.inventory.slice(0, 1)], levelsGained: 1, carriedEmbers: 118, keyFrom: 40, keyTo: 39, newTry: true, tryNow: { p: 2.5, fight: 3, of: 3 } };
  }
  sc.hud.showEnd(w, rewards, hero);
  const l = document.getElementById('lowerBtn');
  l.hidden = !c.key; if (c.key) { l.textContent = 'Try Key +38'; document.getElementById('againBtn').textContent = 'Down to Key +39'; } else document.getElementById('againBtn').textContent = 'Delve again';
  if (c.place) Object.defineProperty(w, 'dungeonId', { value: was, configurable: true, writable: true });
}, c);

(async () => {
  const b = await chromium.launch();
  const cls = process.env.CLS || 'emberwright';
  const hero = fs.readFileSync(path.resolve(`tools/heroes/matrix/${cls}/hero-t4.json`), 'utf8');
  // One lost delve, then every size and case is drawn from it: a phone turned or resized redraws the same way.
  const runs = VPS.map(([W, H]) => ({ W, H }));
  if (process.env.LARGE !== '0') runs.push({ W: 390, H: 844, large: true }, { W: 320, H: 568, large: true });
  if (process.env.REDUCED !== '0') runs.push({ W: 390, H: 844, reduced: true });
  const ctx = await b.newContext({ viewport: { width: runs[0].W, height: runs[0].H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const started = () => page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running' || window.__ember.scene()?.world?.state === 'draft', null, { timeout: 120000 });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=4${FLAT ? '&hd2d=0' : ''}`);
  await page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false, null, { timeout: 60000 });
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 2; h.render(); document.getElementById('startBtn').click(); });
  await started();
  await page.waitForFunction(() => {
    const s = window.__ember.scene(), w = s?.world; if (!w) return false;
    if (!window.__args) { const show = s.hud.showEnd.bind(s.hud); window.__args = []; s.hud.showEnd = (...a) => { window.__args = a; return show(...a); }; }
    if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
    // Walk to the first foes, then stand there on the last point of health until one lands a blow.
    const near = w.enemies.some((e) => e.alive && Math.hypot(e.x - w.player.x, e.y - w.player.y) < 130);
    s.autopilot = !near; s.autoPick = true; s.warp = 4;
    if (w.time > 3 && near) w.player.hp = Math.min(w.player.hp, 1);
    return !document.getElementById('end').hidden;
  }, null, { timeout: 200000, polling: 100 });
  const names = await page.evaluate(() => ({ again: document.getElementById('againBtn').textContent, lower: document.getElementById('lowerBtn').textContent, cause: window.__ember.scene().world.player.lastHurtBy, blow: window.__ember.scene().world.player.lastBlow }));
  // The room behind is still from here on: a software GPU takes seconds to redraw it for each picture.
  await page.evaluate(() => window.__ember.scene().game.loop.sleep());
  for (const { W, H, large, reduced } of runs) {
    const tag = `${W}x${H}${large ? '-large' : ''}${reduced ? '-reduced' : ''}`;
    await page.setViewportSize({ width: W, height: H });
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.evaluate((l) => document.body.classList.toggle('text-large', !!l), large);
    let n = 1;
    for (const [name, c] of [['real', null], ...Object.entries(CASES)]) {
      if (c) await draw(page, c);
      else await page.evaluate((o) => {
        const s = window.__ember.scene(), p = s.world.player; p.lastHurtBy = o.cause; p.lastBlow = o.blow;
        s.hud.showEnd(...window.__args.slice(0, 3)); // redrawn as the delve left it
        document.getElementById('againBtn').textContent = o.again; const l = document.getElementById('lowerBtn'); l.textContent = o.lower; l.hidden = false;
      }, names);
      if (!c) await page.evaluate(() => { window.__real ??= window.__args; });
      await page.waitForTimeout(1000);
      const L = await look(page);
      judge(`${tag} ${name}`, L);
      if (name === 'full') check(`${tag} full: the better piece can be worn`, L.btns?.includes('Wear the better piece'));
      await page.screenshot({ path: `${out}/${tag}-${n++}-${name}.png` });
      if (name === 'full') {
        await page.evaluate(() => { window.__eq = 0; document.querySelector('#rewards .eqUp')?.addEventListener('click', () => { window.__eq++; }); });
        await page.locator('#lossflow .lf-wear').tap();
        check(`${tag} full: Wear presses the end screen's own button once`, await page.evaluate(() => window.__eq === 1 && document.querySelector('#lossflow .lf-wear').disabled && !document.getElementById('lossflow').hidden));
      }
    }
    await page.evaluate(() => { window.__args = window.__real; });
    await page.locator('#lossflow .lf-more').tap();
    await page.waitForTimeout(300);
    check(`${tag}: More shows the whole end screen`, await page.evaluate(() => document.getElementById('lossflow').hidden && getComputedStyle(document.querySelector('#end .endwrap')).visibility === 'visible' && (document.getElementById('end').classList.contains('more') || innerWidth > 560)));
  }
  await page.evaluate(() => window.__ember.scene().game.loop.wake());
  // The ways on, each from a fresh loss (WAYS=0 skips them).
  if (process.env.WAYS !== '0') {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => document.body.classList.remove('text-large'));
  await page.setViewportSize({ width: 390, height: 844 });
  const fall = async () => {
    await started();
    await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); } else if (w.state === 'running') w.heroPlayer(0).hp = 0; return !document.getElementById('end').hidden; }, null, { timeout: 60000, polling: 100 });
    await page.waitForTimeout(400);
  };
  await page.evaluate(() => document.getElementById('againBtn').click());
  await fall();
  await page.locator('#lossflow .lf-go').tap();
  await page.waitForTimeout(500);
  check('Delve again starts a delve', await page.evaluate(() => document.getElementById('end').hidden && document.getElementById('lossflow').hidden && !document.body.classList.contains('lf-on')));
  await fall();
  const low = await page.evaluate(() => (document.getElementById('lowerBtn').hidden ? '' : document.getElementById('lowerBtn').textContent));
  check('Try tier 1 is offered after tier 2', low === 'Try tier 1');
  await page.locator('#lossflow .lf-lower').tap();
  await started();
  check(`"${low}" starts it`, await page.evaluate(() => window.__ember.scene().world.tier === 1));
  await fall();
  await page.locator('#lossflow .lf-back').tap();
  await page.waitForTimeout(500);
  check('Back to town lands in town', await page.evaluate(() => document.getElementById('end').hidden && document.getElementById('lossflow').hidden && !document.getElementById('title').hidden && !document.body.classList.contains('lf-on')));
  // A win never shows it.
  await page.evaluate(() => document.getElementById('startBtn').click());
  await started();
  await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; } return true; }, null, { polling: 100 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.world.victory = true; s.world.state = 'ended'; s.onEnd(s.world); });
  await page.waitForTimeout(400);
  check('a win shows the win screen, not this one', await page.evaluate(() => !document.getElementById('winflow').hidden && document.getElementById('lossflow').hidden));
  }
  check(`page errors ${errs.join('; ')}`, !errs.length);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
