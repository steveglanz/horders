// Batch 16 step 5zzzl (5zzzb panel, 23 Dec 2026): small things, checked in the real build on a phone.
//   quench  Quench pressed in the first half second of a cast at tier 10 (Hard Casts) says it was too soon, inside the screen; with no cast up it still says so
//   pink    with the colour-blind colours on, every "Visitors" banner shows its last word (320 with Large text)
//   chip    "Phoenix Feather" beside three Omens and the Map button is whole (320 with Large text)
//   key     a won lower Key (+14, your own is +19) says "Back up to Key +15" on the win screen and the end screen, and fits
//   word    a lost Key: no line on what a Key is for a hero who has won one; the line still comes for one who hasn't
// The chest's own piece named under a foe's find is tools/bestfind5zzn.cjs's `ready` case and tests/winflow.test.ts.
// Usage: npm run build && node tools/smallthings5zzzl.cjs <outDir>   (KINDS=quench,pink,...  VIEWS=2d,3d  DIST=<dir>). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted, holdPhase } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzzl');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes', f), 'utf8'));
const T8 = read('hero-t8.json'), KEYS = read('hero-h10-keys.json');
const WON = { ...KEYS, keys: { kiln: 19 }, keyBest: { kiln: 22 }, keyPick: { kiln: 14 } };
const NEW = { ...KEYS, keys: { kiln: 1 }, keyBest: {}, keyPick: undefined };
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const P320 = [320, 568], P430 = [430, 932];
const RUNS = [
  ['quench', P320, T8, '3d'], ['quench', P430, T8, '3d'],
  ['quench', P320, T8, '2d'], ['quench', P430, T8, '2d'], ['pink', P320, T8, '2d'], ['pink', P430, T8, '2d'], ['chip', P320, T8, '2d'], ['chip', P430, T8, '2d'],
  ['key', P320, WON, '2d'], ['key', P430, WON, '2d'], ['word', P430, WON, '2d'], ['word', P320, NEW, '2d', 'new'],
];
const KINDS = process.env.KINDS?.split(','), VIEWS = process.env.VIEWS?.split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function one(b, [kind, [W, H], save, view, who]) {
  const tag = `${kind} ${W}x${H} ${view}${W < 400 ? ' Large' : ''}${who ? ` ${who}` : ''}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, d]) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
    localStorage.setItem('horders.display.v1', d);
  }, [JSON.stringify(save), JSON.stringify({ ...(W < 400 ? { text: 'large' } : {}), ...(kind === 'pink' ? { palette: 'colorblind' } : {}) })]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag.replace(/ /g, '-')}${n}.png`) });
  const isKey = kind === 'key' || kind === 'word';
  try {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}${isKey ? '&tips=1' : '&god=1'}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    await page.evaluate((key) => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.render(); if (key) h.onKey(); else document.getElementById('startBtn').click(); }, isKey);
    await runStarted(page, { ticks: 5, timeout: 200000 });
    if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 60000 });
    if (kind === 'quench') {
      await holdPhase(page, 'fight');
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, p = w.player, wait = (n) => new Promise((res) => setTimeout(res, n));
        if (!w.rules.includes('hardCasts')) w.rules.push('hardCasts');
        s.warp = 0; s.autopilot = false;
        const note = async (cast) => {
          document.querySelectorAll('.abnote').forEach((n) => n.remove());
          w.enemies.forEach((e) => { if (e !== w.__held.foe) e.alive = false; });
          const e = w.__held.foe; let n = null;
          // A press waits 350 ms of real time for its turn, which a slow machine's frames can outlast: press again.
          for (let tries = 0; tries < 8 && !n; tries++) {
            e.x = e.px = p.x + 90; e.y = e.py = p.y; e.stunT = cast ? 0 : 1e9;
            Object.assign(e, cast ? { castId: 'groundPound', castName: 'Ground Pound', castDur: 2, castT: 0.1, interruptible: true } : { castId: null, castT: 0 });
            p.cds = [0, 0, 0, 0]; s.warp = 1; s.cast(3);
            for (let k = 0; k < 60 && !(n = document.querySelector('.abnote')); k++) await wait(10);
          }
          s.warp = 0;
          if (n) n.style.animation = 'none'; // (whole for the picture: it fades in 1.4 s)
          const q = n?.getBoundingClientRect();
          return { says: n?.textContent, inside: !!q && q.left >= 0 && q.right <= innerWidth };
        };
        const none = await note(false); const early = await note(true);
        return { none, early };
      });
      await shot();
      ok(/^Too soon/.test(r.early.says ?? '') && r.early.inside && r.none.says === 'No cast to stop', `(${tag}) ${JSON.stringify(r)}`);
    } else if (kind === 'pink') {
      await holdPhase(page, 'fight');
      for (const [id, n, name, short] of [['hounds', 2, 'Hounds', 'step aside on a red line.'], ['andirons', 2, 'Andirons', 'step aside on a red line.'], ['kettles', 2, 'Kettles', 'step out of their lanes.'], ['twinJugs', 2, 'Twin Jugs', 'kill both close together.'], ['spouts', 2, 'Spouts', 'run them down.']]) {
        const r = await page.evaluate(async ([n, name, short]) => {
          const h = window.__ember.scene().hud;
          h.banner('Visitors', `${n} ${name} from the Kiln. A longer line that a phone leaves to the pause menu, on a red line.`, false, undefined, { short: `${n} ${name}: ${short}`, oneLine: true });
          await new Promise((res) => setTimeout(res, 250));
          const e = document.getElementById('bannerSub'), g = document.createRange(); g.selectNodeContents(e);
          const a = g.getBoundingClientRect(), q = e.getBoundingClientRect(), b = document.getElementById('banner').getBoundingClientRect();
          return { says: e.textContent, over: Math.round((a.right - q.right) * 10) / 10, tall: Math.round((a.bottom - q.bottom) * 10) / 10, inside: b.left >= 0 && b.right <= innerWidth };
        }, [n, name, short]);
        await shot(`-${id}`);
        ok(r.over <= 0.1 && r.tall <= 1 && r.inside && !/\bred\b/.test(r.says), `(${tag}) ${JSON.stringify(r)}`);
      }
    } else if (kind === 'chip') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world;
        w.loadout.mythics = ['phoenixFeather']; w.omens.length = 0; w.omens.push('warded', 'sharedPain', 'twiceFired'); w.phase = 'cleared';
        await new Promise((res) => setTimeout(res, 700));
        const c = [...document.querySelectorAll('#buffs > .buff')].find((e) => /Phoenix/.test(e.textContent)), map = document.getElementById('hallsMapBtn');
        if (!c) return { map: !map.hidden, chip: null };
        const g = document.createRange(); g.selectNodeContents(c);
        const a = g.getBoundingClientRect(), q = c.getBoundingClientRect(), z = q.width / c.offsetWidth, cs = getComputedStyle(c);
        return { map: !map.hidden, omens: document.querySelectorAll('#omenChips button > span:not(.omen-word)').length, chip: c.textContent, past: Math.round((a.right - (q.right - (parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth)) * z)) * 10) / 10, clear: q.right <= map.getBoundingClientRect().left };
      });
      await shot();
      ok(r.map && r.chip === 'Phoenix Feather' && r.past <= 0.5 && r.clear, `(${tag}) ${JSON.stringify(r)}`);
    } else {
      await page.evaluate((won) => {
        const w = window.__old = window.__ember.scene().world;
        // A plain piece from a foe, worse than what is worn, so the loot folds to "1 piece, not better" and names the next Key.
        w.runDrops.push({ id: `i${w.nextItemId++}`, slot: 'ring', rarity: 'common', ilvl: 2, name: 'Bent Ring', stats: [{ stat: 'power', value: 1 }] });
        if (won) { w.victory = true; w.time = 100; } else window.__t = setInterval(() => { if (w.state === 'ended') clearInterval(window.__t); else w.heroPlayer(0).hp = 0; }, 100);
      }, kind === 'key');
      await page.waitForSelector('#end:not([hidden])', { state: 'attached', timeout: 60000 });
      await page.waitForFunction(() => !document.getElementById('end').hidden, null, { timeout: 60000 });
      await page.waitForTimeout(800);
      if (kind === 'word') {
        const r = await page.evaluate(() => ({ played: window.__old.keyLevel, chase: document.querySelector('.lootChase')?.textContent ?? '', line: [...document.querySelectorAll('#rewards .firstSight')].map((e) => e.textContent).join(' ') }));
        await shot();
        // Batch 16 step 5zzzzu: nobody past their first delves is told what a Key is.
        ok(!!r.chase && !/A Key is/.test(r.line), `(${tag}) ${JSON.stringify(r)}`);
      } else {
        const at = await page.evaluate(() => ({ played: window.__old.keyLevel, end: document.getElementById('againBtn').textContent, pick: window.__ember.hero().keyPick?.kiln }));
        await page.locator('#winflow').click({ position: { x: 20, y: 20 } });
        await page.waitForTimeout(300);
        await page.locator('#winflow .wf-chest').click();
        await page.waitForTimeout(700);
        const go = await page.evaluate(() => { const e = document.querySelector('#winflow .wf-go'), q = e.getBoundingClientRect(); return { says: e.textContent, fits: e.scrollWidth <= e.clientWidth + 1 && q.left >= 0 && q.right <= innerWidth, h: Math.round(q.height) }; });
        await shot();
        ok(at.played === 14 && at.end === `Back up to Key +${at.pick}` && go.says === at.end && go.fits, `(${tag}) ${JSON.stringify({ at, go })}`);
      }
    }
  } catch (e) { ok(false, `(${tag}) ${e.message.split('\n')[0]}`); await shot('-error').catch(() => {}); }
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
