// Batch 20 step 3: the chest's words on the built page, for a hero at the top level (tools/heroes/hero-h15-rings.json).
//   town   a browser that never told of a door doesn't point Delve at one of several (it opened on a raid)
//   key    the Key sheet says why a Key sits where it does
//   chest  a trade names the effect it costs and says "firepower", not "damage"; no XP at the top level; a tap explains it
//   end    the end screen's trade button says the same words and fits
// DIST=<dir> SRC=<its checkout> runs another build (main e5e7858 fails all four). Usage: npm run build && node tools/chestwords20s3.cjs <out>   (~30 s)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { buildSync } = require('esbuild');
const out = path.resolve(process.argv[2] || 'tools/shots/chestwords20s3'), dist = path.resolve(process.env.DIST || 'dist');
fs.mkdirSync(out, { recursive: true });
const src = path.resolve(process.env.SRC || '.');
const hero = fs.readFileSync('tools/heroes/hero-h15-rings.json', 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
let bad = 0;
const check = (what, ok, said = '') => { console.log(ok ? 'ok  ' : 'FAIL', what, said); if (!ok) bad++; };
(async () => {
  // A real won run on the saved hero whose chest leads with a trade that costs an effect.
  const kit = buildSync({
    stdin: { contents: "export { showWinFlow } from './client/winflow'; export { applyRun, toTreasures, equippedItems } from './sim/hero'; export { effectsLost } from './sim/content/words5n';", resolveDir: src, loader: 'ts' },
    bundle: true, write: false, format: 'iife', globalName: '__kit', logLevel: 'error', define: { 'import.meta.env': '{}' },
    loader: { '.css': 'empty', '.mp3': 'empty', '.png': 'empty', '.webp': 'empty', '.woff2': 'empty' },
  }).outputFiles[0].text;
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dist, u === '/' ? 'index.html' : u);
    if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
  }).listen(0);
  const b = await chromium.launch();
  const one = async (W, H, large) => {
    const tag = `${W}x${H}${large ? '-large' : ''}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    await ctx.route(/supabase\.co|challenges\.cloudflare/, (r) => r.abort());
    await ctx.addInitScript(([h, l]) => { localStorage.setItem('horders.hero.v1', h); if (l) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' })); }, [hero, large]);
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub() && !document.getElementById('startBtn').disabled, null, { timeout: 30000 });
    const start = await page.evaluate(() => document.getElementById('startBtn').textContent.trim());
    await page.screenshot({ path: `${out}/${tag}-town.png` });
    check(`${tag} town: Delve stays on a place with a Key`, /Kiln/.test(start) && !/New/.test(start), start);
    // Foundry's own Key (43) sits over its floor; one lost down to +20 shows the floor's line.
    const line = await page.evaluate(() => {
      const h = window.__ember.hub(), me = window.__ember.hero();
      me.keys.foundry = 20; h.dungeon = 'foundry'; h.render(); document.querySelector('[data-prep="key"]')?.click();
      return [...document.querySelectorAll('.box.key .hint')].map((e) => e.textContent).find((t) => /\+49/.test(t)) ?? '';
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${tag}-key.png` });
    check(`${tag} key: the floor is said`, line === 'You won a +49, so no Key goes under +46.', line);
    await page.evaluate(() => { document.getElementById('sheet').hidden = true; const h = window.__ember.hub(); h.dungeon = 'kiln'; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 30000 });
    await page.evaluate(kit + ';window.__kit = __kit;');
    const lost = await page.evaluate((raw) => {
      const K = window.__kit, sc = window.__ember.scene(), w = sc.world;
      sc.scene.pause();
      for (let seed = 1; seed < 400; seed++) {
        const h = K.toTreasures(JSON.parse(raw)), was = K.equippedItems(h);
        const rw = K.applyRun(h, seed, { victory: true, tier: 15, time: 133, kills: 88, level: 15, damageDealt: 214000, talents: {}, fightsCleared: 3, dungeon: 'wrackline' }, false);
        const it = h.inventory.find((i) => i.id === rw.rival), cur = it && was.find((i) => i.slot === it.slot);
        const gone = cur ? K.effectsLost(it, cur) : [];
        if (!gone.length || rw.treasures?.length || !rw.heroXp) continue;
        w.victory = true; w.state = 'ended'; w.time = 133;
        sc.hud.showEnd(w, rw, h);
        K.showWinFlow({ world: w, rewards: rw, hero: h, boss: null, heroArt: null, still: true });
        return gone[0].split(':')[0];
      }
      return '';
    }, hero);
    await page.waitForTimeout(500);
    await page.touchscreen.tap(W / 2, 20);
    await page.waitForTimeout(500);
    const box = await page.locator('#winflow .wf-chest').boundingBox();
    if (box) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.7);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${tag}-chest.png` });
    const c = await page.evaluate(() => {
      const root = document.getElementById('winflow'), t = (s) => root?.querySelector(s)?.textContent ?? '';
      const off = [...(root?.querySelectorAll('.wf-item p, button') ?? [])].some((e) => { const q = e.getBoundingClientRect(); return q.width && (q.left < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1); });
      return { up: t('.wf-up'), pay: t('.wf-embers'), off: off || !root || root.scrollHeight > root.clientHeight + 1 };
    });
    check(`${tag} chest: names what it costs, one word for one thing`, !!lost && c.up.includes(`loses ${lost}`) && /firepower/.test(c.up) && !/damage/.test(c.up), c.up);
    check(`${tag} chest: no XP at the top level`, /embers/.test(c.pay) && !/XP/.test(c.pay), c.pay);
    check(`${tag} chest: nothing cut`, !c.off);
    await page.locator('#winflow .wf-up').tap();
    await page.waitForTimeout(300);
    const tip = await page.evaluate(() => { const e = document.getElementById('tip'); return e && e.checkVisibility({ visibilityProperty: true }) ? e.textContent : ''; });
    await page.screenshot({ path: `${out}/${tag}-tip.png` });
    check(`${tag} chest: a tap explains firepower`, /attack speed and crits/.test(tip), tip);
    await page.touchscreen.tap(4, 4);
    await page.waitForTimeout(200);
    await page.locator('#winflow .wf-more').tap();
    await page.waitForTimeout(600);
    const e = await page.evaluate(() => { const q = document.querySelector('#rewards .eqUp'); q?.scrollIntoView({ block: 'center' }); const r = q?.getBoundingClientRect(); return { text: q?.textContent ?? '', fits: !!r && r.left >= 0 && r.right <= innerWidth && q.scrollWidth <= q.clientWidth + 1 }; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/${tag}-end.png` });
    check(`${tag} end: the button says the same and fits`, e.text.includes(`loses ${lost}`) && !/damage/.test(e.text) && e.fits, e.text);
    check(`${tag} no page errors`, !errs.length, errs.join('; '));
    await ctx.close();
  };
  try { await Promise.all([[390, 844], [320, 568], [320, 568, true], [568, 320]].map(([w, h, l]) => one(w, h, !!l).catch((e) => check(`${w}x${h} ran`, false, e.message)))); } finally { await b.close(); srv.close(); }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
