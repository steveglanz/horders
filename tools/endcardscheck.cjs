// Batch 17 step 6c (23 Dec 2026): the opening's lost fight, its won one (step 6d), a Boss Rush and the Deeper Door in the loss screen's hand
// (client/lossflow.ts, words client/endcards.ts). KIND=opening plays a fresh save to the Kiln Mother and falls to her; KIND=home wins it;
// KIND=rush and KIND=deeper start a delve and draw their cases on it (Hud.showRushEnd / showDeeperEnd with every shape of
// result), then play the real way in once (deeper: win, Go deeper, fall, Delve again). On each phone size it checks: the
// layer lies over the end screen, the picture is drawn, every row is whole and on screen, buttons are 44 px with the end
// screen's own words, no scroll, only the pixel fonts, no text under 15 px, no page errors.
// Usage: npm run build && node tools/endcardscheck.cjs <outDir>   (KIND=opening|home|rush|deeper, default all, one after the
// other; about a minute each. VPS= LARGE=0 REDUCED=0 WAYS=0 LOOK=2d DIST= BEFORE=1 only takes pictures, for an old build)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/endcards');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), BEFORE = !!process.env.BEFORE;
const KINDS = (process.env.KIND || 'opening,home,rush,deeper').split(',');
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
  const vis = (e) => e.getClientRects().length > 0 && e.getBoundingClientRect().height > 0;
  const all = [...root.querySelectorAll('*')].filter(vis);
  const words = all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const btns = [...root.querySelectorAll('button')].filter(vis);
  const cv = root.querySelector('.lf-art'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let inked = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) inked++;
  const fonts = [...new Set(words.map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g, '')))];
  const on = (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); };
  return {
    shown: true, over: getComputedStyle(document.querySelector('#end .endwrap')).visibility === 'hidden', inked, art: Math.round(cv.getBoundingClientRect().width),
    words: words.map((e) => e.textContent.trim()), gone: [...root.querySelectorAll('.lf-line, .lf-xp')].filter((e) => !vis(e)).map((e) => `${e.classList.contains('spare') ? 'spare' : 'KEPT'}: ${e.textContent}`),
    btns: btns.map((b) => b.textContent.trim()), btnsOn: btns.every(on), small: btns.filter((b) => b.getBoundingClientRect().height < 44).length,
    off: all.filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map((e) => e.className),
    cut: words.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.className),
    fonts, loaded: fonts.every((f) => [...document.fonts].some((x) => x.family.replace(/"/g, '') === f && x.status === 'loaded')),
    tiny: words.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 15).length, scroll: root.scrollHeight - root.clientHeight, again: document.getElementById('againBtn').textContent.trim(),
  };
});
const judge = (tag, L, want) => {
  check(`${tag}: shows over the end screen`, L.shown && L.over);
  if (!L.shown) return;
  if (/^390x844 |^320x568 |FAIL/.test(tag)) console.log(tag, `art ${L.art}`, JSON.stringify(L.words), L.gone.length ? `gone ${JSON.stringify(L.gone)}` : '');
  check(`${tag}: the picture is drawn (${L.inked} px)`, L.inked > 1200);
  check(`${tag}: rows all there (${L.gone})`, !L.gone.some((g) => g.startsWith('KEPT')));
  check(`${tag}: art ${L.art} px wide`, L.art >= 100);
  check(`${tag}: the ways on (${L.btns})`, L.btnsOn && !L.small && L.btns.join() === [L.again, ...want].join());
  check(`${tag}: no scroll (${L.scroll}), nothing off screen (${L.off}) or cut (${L.cut})`, L.scroll <= 1 && !L.off.length && !L.cut.length);
  check(`${tag}: pixel fonts only (${L.fonts}), none under 15 px (${L.tiny})`, L.loaded && !L.tiny && L.fonts.every((f) => ['Wick Sign', 'Wick Head', 'Wick Text', 'Wick Body'].includes(f)));
};

/** Each kind's results: what is drawn, and the ways on under the big button. */
const NAMES = ['the Kiln Mother', 'Dowager Bellows', 'the Glass Heir', 'the Banked Queen', 'Aunt Ebb', 'the Iron Uncle'];
const CASES = {
  opening: { first: [], again: [] },
  home: { won: [] },
  rush: { lost: ['Back to town', 'See your Sparks'], none: ['Back to town', 'See your Sparks'], done: ['Back to town', 'See your Sparks'], six: ['Back to town', 'See your Sparks'] },
  deeper: { won: ['Back to town', 'See its stats'], full: ['Back to town', 'See their stats'], empty: ['Back to town'], fell: ['Back to town'] },
};
const draw = (page, kind, name) => page.evaluate(({ kind, name, NAMES }) => {
  const sc = window.__ember.scene(), w = sc.world, hud = sc.hud, hero = structuredClone(window.__ember.hero());
  if (kind === 'opening') {
    Object.defineProperty(w, 'rematch', { value: name === 'first' ? 0 : 1, configurable: true });
    hud.showEnd(...window.__args);
    return;
  }
  if (kind === 'home') { hud.showEnd(...window.__args); return; }
  hero.embers = 1124;
  if (kind === 'rush') {
    const [felled, of, res] = { lost: [1, 3, { embers: 2, newBest: false }], none: [0, 3, { embers: 0, newBest: false, best: 171 }], done: [3, 3, { embers: 6, newBest: true, best: 158 }], six: [4, 6, { embers: 8, newBest: false, best: 262 }] }[name];
    const legs = [39, 54, 65, 48, 71, 50].slice(0, felled), names = of === 3 ? [NAMES[0], NAMES[1], NAMES[5]] : NAMES;
    hud.showRushEnd(w, { felled, of, time: legs.reduce((a, b) => a + b, 0), legs }, res, names, hero);
    return;
  }
  const mk = (id, name, slot, rarity, ilvl) => ({ ...structuredClone(hero.inventory[0]), id, name, slot, rarity, ilvl, treasure: undefined, mythic: undefined });
  const a = mk('zz1', 'Gleaming Cinderplate Band', 'ring', 'epic', 24), b = mk('zz2', 'Ashen Hood', 'head', 'rare', 9);
  const items = { won: [b], full: [a, b], empty: [], fell: [] }[name];
  hero.inventory.push(...items);
  w.player.lastHurtBy = w.enemies.find((e) => e.def.rank !== 'boss')?.def.name;
  hud.showDeeperEnd(w, { won: name !== 'fell', embers: name === 'fell' ? 0 : 14, lost: name === 'fell' ? 6 : 0, items, treasures: [] }, hero);
  document.getElementById('lowerBtn').hidden = true;
}, { kind, name, NAMES });

const ready = (page) => page.waitForFunction(() => ['running', 'draft'].includes(window.__ember?.scene()?.world?.state), null, { timeout: 90000 });

async function run(b, kind) {
  const first = kind === 'opening' || kind === 'home';
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  if (!first) {
    const hero = fs.readFileSync(path.resolve('tools/heroes/matrix/emberwright/hero-t4.json'), 'utf8');
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  }
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=4${FLAT ? '&hd2d=0' : ''}`);
  if (first) {
    await page.waitForFunction(() => !!window.__ember && document.getElementById('wake')?.hidden === false, null, { timeout: 60000 });
    for (let k = 0; k < 6 && !(await page.evaluate(() => !!window.__ember.scene()?.world)); k++) { await page.touchscreen.tap(195, 500); await page.waitForTimeout(500); }
    await ready(page);
    await page.waitForFunction((win) => {
      const s = window.__ember.scene(), w = s.world;
      if (!window.__args) { const show = s.hud.showEnd.bind(s.hud); s.hud.showEnd = (...a) => { window.__args = a; return show(...a); }; window.__args = []; }
      s.autopilot = true; s.autoPick = true; s.warp = 6;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      const boss = w.enemies.find((e) => e.alive && e.def.rank === 'boss');
      if (win && w.state === 'running') { w.player.hp = w.player.maxHp; w.enemies.forEach((e, i) => { if (e.alive) w.damageEnemy(i, 60, false); }); } else if (boss && w.state === 'running') { boss.hp = Math.min(boss.hp, boss.maxHp * 0.4); w.player.hp = 0; } else if (w.state === 'running') w.enemies.forEach((e, i) => { if (e.alive) w.damageEnemy(i, 60, false); });
      return !document.getElementById('end').hidden;
    }, kind === 'home', { timeout: 200000, polling: 100 });
    await page.waitForTimeout(500);
    if (!BEFORE) judge(kind === 'home' ? 'the real win' : 'the real fall', await look(page), []);
  } else {
    await page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false, null, { timeout: 60000 });
    const boss = kind === 'rush';
    // A Rush opens at a boss's door; the Deeper Door's cases are drawn among a delve's first foes.
    if (boss) {
      await page.evaluate(() => { localStorage.setItem('horders.ui.board', '1'); document.querySelector('[data-prep="board"]')?.click(); });
      await page.waitForSelector('[data-rush]', { state: 'attached', timeout: 10000 });
      await page.evaluate(() => document.querySelector('[data-rush]').click());
    } else await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 3; h.render(); document.getElementById('startBtn').click(); });
    await ready(page);
    await page.waitForFunction((boss) => {
      const s = window.__ember.scene(), w = s.world;
      s.autopilot = true; s.autoPick = true; s.warp = 6; w.player.hp = w.player.maxHp;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      if (!boss) return w.time > 3 && w.enemies.some((e) => e.alive);
      const up = w.enemies.some((e) => e.alive && e.def.rank === 'boss');
      if (!up) w.enemies.forEach((e, i) => { if (e.alive) w.damageEnemy(i, 200, false); });
      return up;
    }, boss, { timeout: 200000, polling: 100 });
    if (boss && !BEFORE) {
      await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w.state === 'running') w.player.hp = 0; return !document.getElementById('end').hidden; }, null, { timeout: 60000, polling: 100 });
      await page.waitForTimeout(900);
      judge('390x844 the real Rush, lost at boss 1', await look(page), ['Back to town', 'See your Sparks']);
    }
  }
  // The room behind is still from here on: a software GPU takes seconds to redraw it for each picture.
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = false; s.warp = 1; s.game.loop.sleep(); });
  const runs = VPS.map(([W, H]) => ({ W, H }));
  if (process.env.LARGE !== '0' && !BEFORE) runs.push({ W: 390, H: 844, large: true }, { W: 320, H: 568, large: true });
  if (process.env.REDUCED !== '0' && !BEFORE) runs.push({ W: 390, H: 844, reduced: true });
  for (const { W, H, large, reduced } of runs) {
    const size = `${W}x${H}${large ? '-large' : ''}${reduced ? '-reduced' : ''}`;
    await page.setViewportSize({ width: W, height: H });
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.evaluate((l) => document.body.classList.toggle('text-large', !!l), large);
    for (const [name, want] of Object.entries(CASES[kind])) {
      await draw(page, kind, name);
      await page.waitForTimeout(BEFORE ? 4000 : 1000);
      if (!BEFORE) judge(`${size} ${kind} ${name}`, await look(page), want);
      await page.screenshot({ path: `${out}/${kind}-${name}-${size}.png` });
    }
  }
  if (process.env.WAYS !== '0' && !BEFORE) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => { document.body.classList.remove('text-large'); window.__ember.scene().game.loop.wake(); });
    if (kind === 'home') {
      await page.locator('#lossflow .lf-go').tap();
      await page.waitForTimeout(800);
      check('its one button goes home to the Forge', await page.evaluate(() => document.getElementById('lossflow').hidden && document.getElementById('end').hidden && !document.getElementById('title').hidden && document.querySelector('.hub').classList.contains('home1')));
    } else if (kind === 'opening') {
      await page.locator('#lossflow .lf-go').tap();
      await ready(page);
      check('its one button goes back to her door', await page.evaluate(() => window.__ember.scene().world.rematch === 1 && document.getElementById('end').hidden && document.getElementById('lossflow').hidden));
    } else if (kind === 'rush') {
      await draw(page, 'rush', 'lost');
      await page.locator('#lossflow .lf-more').tap();
      check('See your Sparks shows them', await page.evaluate(() => { const c = document.querySelector('#endTalents .chip'); return document.getElementById('lossflow').hidden && getComputedStyle(c).visibility === 'visible' && c.getClientRects().length > 0; }));
      await draw(page, 'rush', 'lost');
      await page.locator('#lossflow .lf-back').tap();
      await page.waitForTimeout(400);
      check('Back to town lands in town', await page.evaluate(() => document.getElementById('lossflow').hidden && !document.getElementById('title').hidden && !document.body.classList.contains('lf-on')));
    } else {
      await draw(page, 'deeper', 'won');
      await page.locator('#lossflow .lf-more').tap();
      await page.waitForTimeout(300);
      check('See its stats shows the piece on the end screen', await page.evaluate(() => { const i = document.querySelector('#rewards .item'); return document.getElementById('lossflow').hidden && getComputedStyle(i).visibility === 'visible' && i.getClientRects().length > 0; }));
      // The real way in: a won delve, Go deeper, a fall in the room, then Delve again.
      const next = () => ready(page);
      await page.evaluate(() => document.getElementById('againBtn').click());
      await next();
      await page.waitForFunction(() => { const s = window.__ember.scene(), w = s.world; if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; } return w.state === 'running'; }, null, { polling: 100 });
      const open = await page.evaluate(() => { const s = window.__ember.scene(), w = s.world; w.encounter = w.route.length - 1; w.victory = true; w.state = 'ended'; s.onEnd(w); return w.deeperOpen && !document.getElementById('endDeeper').hidden; });
      check('the Deeper Door is open after the win', open);
      if (open) {
        await page.evaluate(() => document.getElementById('deeperGo').click());
        await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.deeper !== 1) return false; if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); } else if (w.state === 'running') w.player.hp = 0; return document.getElementById('end').classList.contains('deeper') && !document.getElementById('end').hidden; }, null, { timeout: 60000, polling: 100 });
        await page.waitForTimeout(900);
        judge('390x844 the real room, fallen', await look(page), ['Back to town']);
        await page.screenshot({ path: `${out}/deeper-real.png` });
        await page.locator('#lossflow .lf-go').tap();
        await next();
        check('Delve again starts a delve', await page.evaluate(() => document.getElementById('lossflow').hidden && !window.__ember.scene().world.deeper));
      }
    }
  }
  check(`${kind}: page errors ${errs.join('; ')}`, !errs.length);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  for (const k of KINDS) await run(b, k).catch((e) => { console.log('FAIL', k, e.message); bad++; });
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
