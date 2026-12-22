// Batch 16 step 5zzq (5zzl panel, 22 Dec 2026): small phone and small things, checked in the real build (2D).
//   tier    delve chooser as it opens: the tier row is in sight above the Delve button, and stays in reach scrolled to the end
//   names   a damage number landing on a hit name steps clear of it, in the open and pinned under the foe frame
//   chips   beside the Map button no chip is cut: 430 with a Key's eight Omens, 320 with Large text
//   rows    friends' names are whole beside "Heal!" and "Pressed"
//   mark    Cinder Mark: the warning line and the chip after it give the same order, alone and in a party
//   down    down in a party: what felled you is on screen for as long as you wait
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallphone5zzq.cjs <outDir>
//   (KINDS=tier,names,...  DIST=<dir> to test another build). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallphone5zzq');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes', f), 'utf8'));
const T4 = read('hero-t4.json'), KEYS = read('hero-h10-keys.json');
const LUMEN = { ...T4, cls: 'lumen', level: 10, maxTier: 9 };
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const P390 = [390, 844], P320 = [320, 568], P375 = [375, 667], P430 = [430, 932], LARGE = { text: 'large' };
/** kind, size, save, place, tier, bots, display settings */
const RUNS = [
  ['tier', P320, T4], ['tier', P320, T4, '', 0, false, LARGE], ['tier', P320, KEYS], ['tier', P375, KEYS], ['tier', P430, KEYS],
  ['names', P320, T4, 'kiln', 3, false], ['names', P430, T4, 'kiln', 3, false],
  ['chips', P430, KEYS, 'kiln', 15, false], ['chips', P320, T4, 'kiln', 3, false, LARGE], ['chips', P320, T4, 'kiln', 3, false],
  ['rows', P390, LUMEN, 'ashvents', 9, true], ['rows', P320, LUMEN, 'ashvents', 9, true, LARGE], ['rows', P430, LUMEN, 'ashvents', 9, true],
  ['mark', P390, T4, 'kiln', 3, false], ['mark', P390, LUMEN, 'ashvents', 9, true],
  ['down', P430, LUMEN, 'ashvents', 9, true], ['down', P320, LUMEN, 'ashvents', 9, true],
];
const KINDS = process.env.KINDS?.split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function one(b, [kind, [W, H], save, place, tier, bots, display]) {
  const tag = `${kind} ${W}x${H}${save === KEYS ? ' keys' : ''}${bots ? ' party' : ''}${display ? ' Large' : ''}`;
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
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag.replace(/ /g, '-')}${n}.png`) });
    const start = async () => {
      await page.evaluate(([d, t, f]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.fillBots = f; h.render(); document.getElementById('startBtn').click(); }, [place, tier, bots]);
      await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 5; }, null, { timeout: 200000, polling: 100 });
    };
    if (kind === 'tier') {
      const seen = () => page.evaluate(() => {
        const r = document.querySelector('.tierrow').getBoundingClientRect(), on = document.querySelector('.tierrow button.on').getBoundingClientRect();
        const foot = document.querySelector('.hub-foot').getBoundingClientRect(), at = document.elementFromPoint(on.left + on.width / 2, on.top + on.height / 2);
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), foot: Math.round(foot.top), tap: !!at?.closest('.tierrow button.on'), h: Math.round(on.height) };
      });
      await page.evaluate(() => document.getElementById('placePill').click());
      await page.waitForFunction(() => document.querySelector('.tierrow')?.getClientRects().length, null, { timeout: 10000 });
      await page.waitForTimeout(400);
      const a = await seen(); await shot();
      ok(a.bottom <= a.foot && a.tap && a.h >= 44, `(${tag}) the tier row is in sight as the chooser opens ${JSON.stringify(a)}`);
      await page.evaluate(() => { const g = document.querySelector('.hub-grid'); g.scrollTop = 1e6; });
      await page.waitForTimeout(150); await shot('-end');
      const last = await page.evaluate(() => {
        const row = document.querySelector('.tierrow').getBoundingClientRect(), g = document.querySelector('.hub-grid').getBoundingClientRect();
        const chips = [...document.querySelectorAll('.prep-chip')].filter((c) => c.getClientRects().length).map((c) => c.getBoundingClientRect());
        return { chips: chips.length, under: chips.filter((c) => c.top < row.bottom - 1 && c.bottom > row.top + 1).length, past: chips.filter((c) => c.bottom > g.bottom + 1).length };
      });
      ok(last.under === 0 && last.past === 0, `(${tag}) scrolled to the end, the row covers no chip ${JSON.stringify(last)}`);
    }
    if (place) await start();
    if (kind === 'names') {
      for (const pinned of [false, true]) {
        const r = await page.evaluate(async (pinned) => {
          const s = window.__ember.scene(), w = s.world, p = w.player, hits = [];
          w.enemies.forEach((q) => { q.alive = false; });
          const e = w.enemies[w.spawn('cinderBrute', p.x + 60, p.y)]; e.castId = 'test'; e.castName = 'Ground Pound'; e.castT = 0.1; e.castDur = 99; w.phase = 'fight'; s.warp = 0;
          await new Promise((res) => setTimeout(res, 700));
          for (const f of s.floats) { f.life = 0; f.txt.setVisible(false); }
          const top = s.cameras.main.worldView.y, y = pinned ? top + 40 : p.y - 72;
          const name = s.floatText(p.x, y, 'Ground Pound!', '#ff8a6a', 17, false, 1.6); name.name = true;
          const num = s.floatText(p.x - 10, y + 4, '125', '#ffffff', 18, false, 1.6), num2 = s.floatText(p.x + 14, y - 6, '88', '#ffffff', 18, false, 1.6);
          const box = (o) => ({ l: o.txt.x - o.txt.displayWidth / 2, r: o.txt.x + o.txt.displayWidth / 2, t: o.txt.y - o.txt.displayHeight / 2, b: o.txt.y + o.txt.displayHeight / 2 });
          await new Promise((res) => { let n = 0; const f = () => {
            if (name.life <= 0.2 || n++ > 60) return res();
            const a = box(name);
            if (n > 1) for (const q of [num, num2]) { const b = box(q); if (q.life > 0 && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) hits.push(q.txt.text); }
            requestAnimationFrame(f); }; requestAnimationFrame(f); });
          const nb = box(name), bb = box(num);
          return { frames: hits.length, gap: Math.round(Math.max(nb.t - bb.b, bb.t - nb.b)), life: +name.life.toFixed(2) };
        }, pinned);
        await shot(pinned ? '-pinned' : '');
        ok(r.frames === 0, `(${tag}) ${pinned ? 'under the foe frame' : 'in the open'}: no number is drawn over the hit name ${JSON.stringify(r)}`);
      }
    } else if (kind === 'chips') {
      // Each long chip alone beside as many Omens as the testers had: three on the small phone, a Key's eight at 430.
      await page.evaluate((n) => { const b = document.querySelector('#omenChips button'), g = b.querySelector('span:not(.omen-word)'); b.querySelectorAll('span:not(.omen-word)').forEach((x) => x.remove()); for (let i = 0; i < n; i++) b.append(g.cloneNode(true)); }, W === 430 ? 8 : 3);
      for (const words of ["Wanderer's Wake", 'Combustion ready', 'Phoenix Feather']) {
        const r = await page.evaluate(async (words) => {
          const s = window.__ember.scene(), h = s.hud; s.warp = 0;
          for (const f of Object.keys(h)) if (f === 'buffsHtml') h[f] = '?';
          h.updateBuffs = () => { h.orderHtml = ''; h.chipsHtml = `<span class="buff" style="--bc:#ff9a3d">${words}</span>`; };
          await new Promise((res) => setTimeout(res, 400));
          const m = document.getElementById('hallsMapBtn').getBoundingClientRect();
          return { omens: document.querySelectorAll('#omenChips button > span:not(.omen-word)').length, map: Math.round(m.left), mapW: Math.round(m.width), chips: [...document.querySelectorAll('#buffs > *')].map((c) => { const q = c.getBoundingClientRect(); return { t: c.textContent, need: c.scrollWidth, has: c.clientWidth, r: Math.round(q.right), h: Math.round(q.height) }; }) };
        }, words);
        await shot('-' + words.split(/\W/)[0]);
        ok(r.mapW > 0 && r.chips.every((c) => c.need <= c.has + 1 && c.r <= r.map), `(${tag}) "${words}" is whole or left off ${JSON.stringify(r)}`);
        ok(r.chips.length === 1, `(${tag}) "${words}" shows`);
      }
    } else if (kind === 'rows') {
      for (const cls of ['low', 'pressed']) {
        const r = await page.evaluate(async (cls) => {
          const s = window.__ember.scene(), w = s.world; s.warp = 0; w.player.healAim = -1;
          for (let k = 0; k < w.heroes.length; k++) { const q = w.heroData(k).player; q.hp = k === w.acting ? q.maxHp : q.maxHp * (cls === 'low' ? 0.2 : 1); }
          await new Promise((res) => setTimeout(res, 400));
          if (cls === 'pressed') document.querySelectorAll('#party .pf').forEach((e) => { e.classList.add('pressed'); e.querySelector('.pfd').textContent = 'Pressed'; });
          return [...document.querySelectorAll('#party .pf')].map((e) => { const n = e.querySelector('.pfn b'), q = e.getBoundingClientRect(); return { n: n.textContent, tag: e.querySelector('.pfd').textContent, need: n.scrollWidth, has: n.clientWidth, r: Math.round(q.right), bar: Math.round(e.querySelector('.pfbar').getBoundingClientRect().width) }; });
        }, cls);
        await shot('-' + cls);
        ok(r.length >= 3 && r.every((x) => x.tag && x.need <= x.has && x.bar >= 20 && x.r < W * 0.7), `(${tag}) names whole beside the word ${JSON.stringify(r)}`);
      }
    } else if (kind === 'mark') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world; const wait = (n) => new Promise((res) => setTimeout(res, n));
        w.enemies.forEach((q) => { q.alive = false; }); w.spawn('cinderBrute', w.player.x + 60, w.player.y); w.phase = 'fight'; s.warp = 0;
        w.tgMarkT = 3; w.tgName = 'Cinder Mark'; w.tgPlanted = true;
        w.events.push({ type: 'castDone', id: 'together', name: 'Cinder Mark', x: w.player.x, y: w.player.y }); s.handleEvents(w.events); w.events.length = 0;
        await wait(250); const warn = document.getElementById('bannerSub').textContent;
        for (let i = 0; i < 80 && !document.querySelector('#buffs .debuff'); i++) await wait(100);
        return { warn, chip: document.querySelector('#buffs .debuff')?.textContent ?? '' };
      });
      await shot();
      const strip = (t) => t.replace(/^.*?s: /, '').replace(/!$/, '').toLowerCase();
      ok(/red mark/i.test(r.warn) && strip(r.chip) === strip(r.warn), `(${tag}) one order: "${r.warn}" then "${r.chip}"`);
    } else if (kind === 'down') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, p = w.player; const wait = (n) => new Promise((res) => setTimeout(res, n));
        w.enemies.forEach((q) => { q.alive = false; }); w.spawn('cinderBrute', p.x + 60, p.y); w.phase = 'fight'; s.warp = 0;
        p.hp = 0; p.lastHurtBy = 'Cousin Stamp'; p.lastBlow = 'Mirror Ward'; p.reviveT = 0.53 * w.reviveSeconds;
        const up = (e) => !!e && e.getClientRects().length > 0 && +getComputedStyle(e).opacity > 0.5 && getComputedStyle(e).visibility !== 'hidden';
        let quiet = 0, twice = 0, n = 0; await wait(500);
        for (; n < 90; n++) {
          const b = document.getElementById('banner');
          const says = [b.classList.contains('show') && !b.classList.contains('hush') && /Mirror Ward/.test(b.textContent), [...document.querySelectorAll('#buffs > *')].some((c) => up(c) && /Mirror Ward/.test(c.textContent))].filter(Boolean).length;
          if (!says) quiet++; if (says > 1) twice++;
          await wait(100);
        }
        const chips = [...document.querySelectorAll('#buffs > *')].map((c) => ({ t: c.textContent, need: c.scrollWidth, has: c.clientWidth }));
        return { n, quiet, twice, hp: document.getElementById('hpText').textContent, chips };
      });
      await shot();
      ok(r.quiet <= 2 && r.twice <= 2 && r.chips.every((c) => c.need <= c.has + 1), `(${tag}) what felled you shows all the while, once ${JSON.stringify(r)}`);
    }
  } catch (e) { ok(false, `(${tag}) ${e.message.split('\n')[0]}`); }
  ok(!errs.length, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  const todo = RUNS.filter((r) => !KINDS || KINDS.includes(r[0]));
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(b, todo.shift()); }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
