// Batch 16 step 5zzn (5zzl panel, 22 Dec 2026, all 3 party testers): the win screen names the best thing you won. Plays a
// Kiln tier 1 delve to a win in the real build (foes cut to 1 health, 2D), hands the run a crafted find just before the
// end the way a foe's drop arrives (World.pickUp), opens the chest and reads it. Cases, each at 430x932 and 320x568:
//   worn    a better Epic ring with less health, which the run puts on by itself: it leads the chest screen (or is named
//           on it, when the chest's own piece is for you), is never "in your Bags", and the lost max health is said with
//           the Hero tab's numbers
//   ready   a better Epic helm left in the bag: named, and a Wear button on the same screen that puts it on
//   both    the two together, the fullest the screen gets: the helm leads, the ring is named under it with the health
// "In your Bags" counts exactly the new pieces that are neither worn nor named. In every case the screen fits without a scroll, nothing runs off sideways, and there is no page error.
// Usage: npx vite build && node tools/bestfind5zzn.cjs <outDir>     (KINDS=worn,ready,both VPS=430x932,320x568 LARGE=1 DIST=<dir>)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/bestfind5zzn');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = (process.env.KINDS || 'worn,ready,both').split(',');
const VPS = (process.env.VPS || '430x932,320x568').split(',').map((v) => v.split('x').map(Number));
const NAME = { worn: "The Sweep's Ring", ready: "Cousin Fork's Hood", both: "Cousin Fork's Hood" };

// A hero whose six worn pieces beat anything a Kiln tier 1 chest holds, so the chest's own piece is one you won't wear.
const hero = JSON.parse(fs.readFileSync(path.resolve('tools/heroes/matrix/emberwright/hero-t4.json'), 'utf8'));
hero.inventory = ['weapon', 'head', 'chest', 'hands', 'ring', 'trinket'].map((slot, k) => ({
  id: `i${k + 1}`, slot, rarity: 'rare', ilvl: 30, name: `Old ${slot}`, stats: [{ stat: 'power', value: 30 }, { stat: 'vitality', value: 90 }],
}));
hero.equipped = Object.fromEntries(hero.inventory.map((i) => [i.slot, i.id]));

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  const one = async (kind, W, H) => {
    const tag = `${kind} ${W}x${H}${process.env.LARGE ? ' large' : ''}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([h, large]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1');
      if (large) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' }));
    }, [JSON.stringify(hero), !!process.env.LARGE]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=4&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    const hp = () => page.evaluate(() => window.__bfHp);
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 60000 });
    await page.evaluate(([kind, names]) => {
      const w = window.__ember.scene().world;
      const from = w.player.maxHp;
      const it = (slot, name) => ({ id: `i${w.nextItemId++}`, slot, rarity: 'epic', ilvl: 45, name, stats: [{ stat: 'power', value: 260 }] });
      if (kind !== 'ready') w.pickUp(it('ring', names.worn));
      if (kind !== 'worn') w.runDrops.push(it('head', names.ready));
      window.__bfHp = [Math.round(from), Math.round(w.player.maxHp)];
    }, [kind, NAME]);
    await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
      s.autopilot = true; s.autoPick = true; s.warp = 10;
      for (const h of w.heroes) h.player.hp = h.player.maxHp;
      for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return !document.querySelector('#end').hidden;
    }, null, { timeout: 180000, polling: 100 });
    await page.waitForTimeout(400);
    await page.locator('#winflow').click({ position: { x: 20, y: 20 } });
    await page.waitForTimeout(300);
    await page.locator('#winflow .wf-chest').click();
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const root = document.getElementById('winflow');
      const vis = (e) => !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility === 'visible';
      const shown = [...root.querySelectorAll('.wf-item > *')].filter(vis);
      const t = (s) => { const e = root.querySelector(s); return vis(e) ? e.textContent : ''; };
      return {
        name: t('.wf-name'), kind: t('.wf-kind'), up: t('.wf-up'), hp: t('.wf-hp'), also: t('.wf-also'), wear: t('.wf-wear'), more: t('.wf-moreitems'),
        all: shown.map((e) => e.textContent).join(' | '), scroll: root.scrollHeight - root.clientHeight,
        off: [...root.querySelectorAll('*')].filter((e) => vis(e) && (e.getBoundingClientRect().left < -1 || e.getBoundingClientRect().right > innerWidth + 1)).map((e) => e.className),
        back: root.querySelector('.wf-back').getBoundingClientRect().bottom <= innerHeight + 1,
      };
    });
    console.log(tag, JSON.stringify(r));
    await page.screenshot({ path: path.join(out, `${kind}-${W}x${H}${process.env.LARGE ? '-large' : ''}.png`) });
    ok(r.all.includes(NAME[kind]), `(${tag}) the best find is named on the chest screen`);
    const waiting = await page.evaluate((all) => {
      const h = JSON.parse(localStorage.getItem('horders.hero.v1'));
      // A name on the screen speaks for one piece: a second with the same name is still counted.
      const named = new Set();
      return h.inventory.filter((i) => !/^Old /.test(i.name) && h.equipped[i.slot] !== i.id && !(all.includes(i.name) && !named.has(i.name) && named.add(i.name))).length;
    }, r.all);
    // (Batch 16 step 5zzzl: under a foe's piece the chest's own is named, "From the chest: X and 2 more".)
    const said = [...r.more.matchAll(/(?<=^From the chest: .* and |From foes: )(\d+) more|(\d+) (?:more )?(?:from the chest|found on foes)/g)].reduce((a, m) => a + Number(m[1] ?? m[2]), 0);
    // (Landscape phones have no such line.)
    ok(W > H ? !r.more : said === waiting, `(${tag}) "in your Bags" counts what waits there: says ${said}, save has ${waiting}`);
    ok(!/you wear (is|are) better/.test(r.up), `(${tag}) the piece that leads is one for you (${r.up})`);
    if (kind === 'both') ok(r.also.includes(NAME.worn), `(${tag}) the ring on you is named too (${r.also})`);
    if (kind !== 'ready') {
      const [from, to] = await hp();
      ok(to < from && `${r.hp} ${r.also}`.toLowerCase().includes(`max health ${from} to ${to}`), `(${tag}) the lost max health is said: "${r.hp || r.also}" (run: ${from} to ${to})`);
    }
    if (kind !== 'worn') {
      ok(/^Wear/.test(r.wear), `(${tag}) a Wear button on the same screen (${r.wear})`);
      if (r.wear) await page.locator('#winflow .wf-wear').click();
      const on = await page.evaluate((name) => { const h = JSON.parse(localStorage.getItem('horders.hero.v1')); return h.inventory.find((i) => i.id === h.equipped.head)?.name === name; }, NAME[kind]);
      ok(on, `(${tag}) it puts the piece on`);
    }
    ok(r.scroll <= 1 && r.back && !r.off.length, `(${tag}) fits the screen (${r.scroll} px over, off: ${r.off})`);
    ok(!errs.length, `(${tag}) no page errors ${errs.join('; ')}`);
    await ctx.close();
  };
  const jobs = KINDS.flatMap((kind) => VPS.map(([W, H]) => () => one(kind, W, H)));
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()(); }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
