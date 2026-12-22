// Batch 16 step 5zzk (5zze panel, 22 Dec 2026): the panel's small things a page shows, checked in the real build.
//   rows    a Lumen's party rows stay put when the foe's cast bar comes and goes (390, 320): it moved them 23 px under a tap
//   aim     an aimed heal at a full friend, then one out of reach: the friend's row says why (390, 320)
//   foot    320 Large text, end screen with "Try tier N" up: no button's words are cut ("Back to towr")
//   cb      Colour-blind on: "Red ground lands..." says pink
//   map     "Two doors: pick one" is hidden while the Map is open (390), and off the hero at 320x568
//   chip    430: a lone long chip ends short of the Map button
//   words   "Twist" on the chip, "Start Key +N" on the Key sheet, crit past 100% says so, "Bonus cleared!", Phoenix Feather's rise
//   vents   3D Ashvents entrance: the party isn't washed out (share of near-white pixels round your hero)
// Fails on a page error or a check below. Usage: npm run build && node tools/smallthings5zzk.cjs <outDir>
//   (KINDS=rows,aim,...  DIST=<dir> to test another build). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzk');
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
const P390 = [390, 844], P320 = [320, 568], P430 = [430, 932];
/** kind, size, save, place, tier, bots, display settings, 3D */
const RUNS = [
  ['rows', P390, LUMEN, 'ashvents', 9, true], ['rows', P320, LUMEN, 'ashvents', 9, true],
  ['aim', P390, LUMEN, 'ashvents', 9, true], ['aim', P320, LUMEN, 'ashvents', 9, true],
  ['foot', P320, T4, '', 0, false, { text: 'large' }], ['cb', P320, T4, '', 0, false, { palette: 'colorblind' }],
  ['map', P390, T4, 'kiln', 2, false], ['map', P320, T4, 'kiln', 2, false],
  ['chip', P430, T4, 'kiln', 3, false], ['words', P390, KEYS, 'kiln', 3, false],
  ['vents', P390, LUMEN, 'ashvents', 9, true, { graphics: 'full' }, true],
];
const KINDS = process.env.KINDS?.split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function one(b, [kind, [W, H], save, place, tier, bots, display, d3]) {
  const tag = `${kind} ${W}x${H}`;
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
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${d3 ? 1 : 0}&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${kind}${n}-${W}x${H}.png`) });
    const start = async () => {
      await page.evaluate(([d, t, f]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.fillBots = f; h.render(); document.getElementById('startBtn').click(); }, [place, tier, bots]);
      await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 5; }, null, { timeout: 200000, polling: 100 });
    };
    if (kind === 'words') {
      const r = await page.evaluate(async () => {
        const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.render();
        await new Promise((res) => setTimeout(res, 200));
        [...document.querySelectorAll('.prep-chip')].find((c) => c.dataset.prep === 'key')?.click();
        await new Promise((res) => setTimeout(res, 300));
        const lv = document.querySelector('#sheetBody .key-badge b')?.textContent ?? '';
        return { lv, btn: document.querySelector('#sheetBody [data-key]')?.textContent ?? '' };
      });
      await shot('-key');
      ok(r.btn === `Start Key ${r.lv}`, `(${tag}) the Key button says it starts the run ${JSON.stringify(r)}`);
      const c = await page.evaluate(() => {
        document.querySelector('.sheet-x')?.click();
        const hb = window.__ember.hub(), h = hb.hero(), it = h.inventory.find((i) => Object.values(h.equipped).includes(i.id)); it.stats[0] = { stat: 'crit', value: 150 }; hb.render();
        return document.querySelector('.hstat[data-st="crit"]').textContent;
      });
      ok(/Past 100% adds nothing/.test(c), `(${tag}) crit past 100% says so: "${c}"`);
    }
    if (place) await start();
    if (kind === 'rows') {
      const top = () => page.evaluate(() => Math.round(document.getElementById('party').getBoundingClientRect().top));
      const set = async (cast) => {
        await page.evaluate((cast) => {
          const w = window.__ember.scene().world, p = w.player;
          w.enemies.forEach((q) => { if (q.alive && q.id !== window.__e) q.alive = false; });
          const i = window.__i ??= w.spawn('cinderBrute', p.x + 60, p.y); const e = w.enemies[i];
          e.alive = true; e.stunT = 0; e.hp = e.maxHp; w.phase = 'fight';
          e.castId = cast ? 'test' : ''; e.castName = 'Ground Pound'; e.castT = 0.1; e.castDur = 99;
          window.__ember.scene().warp = 0;
        }, cast);
        await page.waitForFunction((c) => !document.getElementById('target').hidden && document.getElementById('tCast').hidden !== c, cast, { timeout: 15000 });
        await page.waitForTimeout(250);
      };
      await set(false); const a = await top(); await set(true); const c = await top(); await shot();
      const gap = await page.evaluate(() => document.getElementById('party').getBoundingClientRect().top - document.getElementById('target').getBoundingClientRect().bottom);
      await set(false); const d = await top();
      ok(a === c && c === d && gap >= 0, `(${tag}) party rows' top without, with and after a cast bar: ${a}, ${c}, ${d} (${Math.round(gap)} px under the frame)`);
    } else if (kind === 'aim') {
      for (const [what, hp, far, word] of [['full', 1, 0, 'Full health'], ['far', 0.4, 5000, 'Too far']]) {
        const j = await page.evaluate(([hp, far]) => {
          const w = window.__ember.scene().world; for (const e of w.enemies) e.alive = false;
          const k = w.heroes.findIndex((_, i) => i !== w.acting), q = w.heroData(k).player;
          q.hp = q.maxHp * hp; q.x = q.px = w.player.x + 30 + far; w.player.healAim = k; w.player.heat = 100; w.player.cds[0] = 0;
          window.__ember.scene().cast(0); return k;
        }, [hp, far]);
        await page.waitForTimeout(350);
        const r = await page.evaluate((k) => {
          const w = window.__ember.scene().world, el = document.querySelector(`#party .pf[data-h="${k}"]`), t = el.querySelector('.pfh');
          return { cast: w.player.cds[0] > 0, aim: w.player.healAim === k, word: t.textContent, seen: +getComputedStyle(t).opacity > 0.2 };
        }, j);
        await shot(`-${what}`);
        ok(r.cast && r.aim && r.word === word && r.seen, `(${tag}) ${what}: the row says "${word}" ${JSON.stringify(r)}`);
        await page.waitForTimeout(1500);
      }
    } else if (kind === 'foot') {
      const r = await page.evaluate(() => {
        document.getElementById('title').hidden = true;
        const e = document.getElementById('end'); e.hidden = false; e.className = e.className.replace(/\b(home|rush|deeper|openloss|more|win)\b/g, '');
        const l = document.getElementById('lowerBtn'); l.hidden = false; l.textContent = 'Try tier 3';
        document.getElementById('againBtn').textContent = 'Delve again';
        return [...document.querySelectorAll('#end .end-foot button')].filter((b) => b.getClientRects().length)
          .map((b) => ({ id: b.id, need: b.scrollWidth, has: b.clientWidth, r: Math.round(b.getBoundingClientRect().right) }));
      });
      await shot();
      ok(r.length >= 3 && r.every((x) => x.need <= x.has && x.r <= W), `(${tag}) every end button's words fit ${JSON.stringify(r)}`);
    } else if (kind === 'cb') {
      const t = await page.evaluate(async () => {
        const d = document.createElement('div'); d.textContent = 'Red ground lands where it shows. Red hits dodged'; document.body.appendChild(d);
        await new Promise((res) => setTimeout(res, 50)); return d.textContent;
      });
      ok(t === 'Pink ground lands where it shows. Pink hits dodged', `(${tag}) "${t}"`);
    } else if (kind === 'map') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world; const wait = (n) => new Promise((res) => setTimeout(res, n));
        s.warp = 0; s.hud.midPop(w, 'Two doors: pick one', 'Hard: extra rare loot · Easy: Carry the ember + a Spark', 60, 'gold');
        await wait(300);
        const q = document.getElementById('ipop').getBoundingClientRect(), c = s.cameras.main, g = s.game.canvas.getBoundingClientRect();
        const heroY = g.top + ((w.player.y - c.worldView.y) / c.worldView.height) * g.height, half = (30 / c.worldView.height) * g.height;
        window.__shut = getComputedStyle(document.getElementById('ipop')).visibility;
        return { popT: Math.round(q.top), popB: Math.round(q.bottom), heroT: Math.round(heroY - half), row: Math.round(document.getElementById('fxRow').getBoundingClientRect().bottom) };
      });
      await shot();
      const word = await page.evaluate(() => document.querySelector('.omen-word')?.textContent ?? '');
      if (word !== 'Omens') ok(word === 'Twist', `(${tag}) the delve's twist chip says "${word}"`);
      ok(r.popB <= r.heroT && r.popT >= r.row, `(${tag}) the "Two doors" line is under the chips and over the hero's head ${JSON.stringify(r)}`);
      const m = await page.evaluate(async () => {
        document.getElementById('hallsMapBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await new Promise((res) => setTimeout(res, 400));
        const o = { open: document.body.classList.contains('hallsMapOpen'), pop: getComputedStyle(document.getElementById('ipop')).visibility };
        return o;
      });
      await shot('-open');
      ok(m.open && m.pop === 'hidden', `(${tag}) the open Map hides it ${JSON.stringify(m)}`);
    } else if (kind === 'chip') {
      const r = await page.evaluate(() => {
        const s = window.__ember.scene(); s.warp = 0;
        const o = document.getElementById('omenChips'); o.hidden = false; o.innerHTML = '<button type="button" style="width:172px"></button>';
        const bf = document.getElementById('buffs'); bf.innerHTML = '<span class="buff">Wanderer\'s Wake is ready</span>';
        const c = bf.firstChild.getBoundingClientRect(), m = document.getElementById('hallsMapBtn').getBoundingClientRect();
        return { chipR: Math.round(c.right), mapL: Math.round(m.left), mapW: Math.round(m.width) };
      });
      await shot();
      ok(r.mapW > 0 && r.chipR <= r.mapL, `(${tag}) the chip ends short of the Map button ${JSON.stringify(r)}`);
    } else if (kind === 'words') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world; const wait = (n) => new Promise((res) => setTimeout(res, n));
        const chip = document.querySelector('.omen-word')?.textContent;
        w.events.push({ type: 'revive', hero: w.acting }); const k = w.halls.packs[0]; const was = [k.main, k.state]; k.main = false; k.state = 'cleared';
        w.events.push({ type: 'encounterClear', index: k.slot, id: k.enc });
        s.handleEvents(w.events); w.events.length = 0; await wait(60); [k.main, k.state] = was;
        return { chip, ding: document.getElementById('ding').textContent, pop: document.getElementById('ipop')?.textContent ?? '' };
      });
      await shot();
      ok(r.ding === 'Bonus cleared!', `(${tag}) a side room's clear says it is a bonus: "${r.ding}"`);
      ok(/^You rise again!/.test(r.pop) && /Phoenix Feather/.test(r.pop), `(${tag}) the Phoenix Feather's rise shows big: "${r.pop}"`);
    } else if (kind === 'vents') {
      await page.evaluate(() => {
        const w = window.__ember.scene().world, me = w.player, x = me.x, y = me.y + 60; window.__ember.scene().warp = 0;
        for (let i = 0; i < 4; i++) { const q = w.heroData(i).player; q.x = q.px = x + [0, 30, -30, 8][i]; q.y = q.py = y + [0, 8, 10, 30][i]; }
      });
      await page.evaluate((n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); }), 14);
      const f = await page.evaluate(() => { const s = window.__ember.scene(), p = s.world.player; return s.hd2d.project(p.x, p.y); });
      const png = (await page.screenshot({ clip: { x: Math.round(f.x - 90), y: Math.round(f.y - 90), width: 180, height: 150 } })).toString('base64');
      await shot();
      const share = await page.evaluate(async (b64) => {
        const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data; let k = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 190 && d[i + 2] > 130) k++;
        return (100 * k) / (d.length / 4);
      }, png);
      ok(share < 18, `(${tag}) washed-out pixels round the party: ${share.toFixed(1)}% (under 18%; it was 37%)`);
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
