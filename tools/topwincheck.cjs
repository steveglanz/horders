// Batch L step L7c (21 Dec panel): at tier 15 the win screen said "Win the next tier for better loot." while the Delve
// sheet says "Tier 15 is the top", and the chest's kind (Wooden/Iron/Gilded/Hoard) was only drawn on the art. Plays a
// Kiln tier 15 delve and a Kiln Key run with the hour-10 save (tools/heroes/hero-h10-keys.json, past the caps), foes cut
// to 1 health, then on each phone size checks:
//  - the chest layer and its button name the chest's kind ("Your Hoard chest", "Open your Gilded chest");
//  - the end screen gives this seasoned hero no lesson, so nothing says "next tier";
//  - no page errors. Shots of the chest and the More view for each run.
// Usage: npm run build && node tools/topwincheck.cjs <outDir>     (VPS=390x844,320x568 SEED=4)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/topwin');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const VPS = (process.env.VPS || '390x844,320x568').split(',').map((v) => v.split('x').map(Number));
const SEED = process.env.SEED || '4';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
const hero = fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8');

(async () => {
  const b = await chromium.launch();
  for (const [W, H] of VPS) for (const key of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await ctx.addInitScript((h) => {
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); }
    }, hero);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('https://*.supabase.co/**', (route) => {
      const u = new URL(route.request().url());
      if (u.pathname === '/auth/v1/signup') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } }) });
      // A world boss to draw (winflowcheck.cjs's fake cloud): the hub's boss card needs one.
      if (u.pathname.endsWith('/world_boss_status')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] }) });
      if (u.pathname.endsWith('/strike_world_boss')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, dealt: 4200, hp: 307800, max_hp: 500000, name: 'Old Vorhulm' }) });
      if (u.pathname === '/rest/v1/hero_saves' && route.request().method() !== 'GET') return route.fulfill({ status: 201, body: '' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false, null, { timeout: 60000 });
    await page.evaluate((key) => {
      const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 15; h.render();
      if (key) h.onKey(); else document.getElementById('startBtn').click();
    }, key);
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
    const run = await page.evaluate(() => { const w = window.__ember.scene().world; return { tier: w.tier, key: w.keyLevel ?? 0 }; });
    await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
      s.autopilot = true; s.autoPick = true; s.warp = 10;
      for (const h of w.heroes) h.player.hp = h.player.maxHp;
      for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return !document.querySelector('#end').hidden;
    }, null, { timeout: 600000, polling: 250 });
    const tag = `${W}x${H}-${key ? 'key' : 't15'}`;
    await page.waitForFunction(() => !document.querySelector('#winflow .wf-chest')?.hidden, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const A = await page.evaluate(() => ({
      layer: document.getElementById('winflow')?.getAttribute('aria-label'),
      btn: document.querySelector('#winflow .wf-chest')?.getAttribute('aria-label'),
      lesson: document.querySelector('#endMastery .m-lesson')?.textContent ?? '',
    }));
    console.log(tag, JSON.stringify({ ...run, ...A }));
    await page.screenshot({ path: `${out}/${tag}-1-chest.png` });
    check(`${tag} run is ${key ? 'a Key run' : 'tier 15'} (tier ${run.tier}, key ${run.key})`, key ? run.key > 0 : run.tier === 15 && !run.key);
    check(`${tag} the chest layer names its kind ("${A.layer}")`, /^Your (Wooden|Iron|Gilded|Hoard) chest$/.test(A.layer ?? ''));
    check(`${tag} the chest button names its kind ("${A.btn}")`, /^Open your (Wooden|Iron|Gilded|Hoard) chest$/.test(A.btn ?? ''));
    // Batch 16 step 5zzzzu: this hero is past their first delves, so the card teaches nothing (a clean run may say so).
    check(`${tag} no lesson, and no next tier ("${A.lesson}")`, /^(Clean run\.|Hurt (most|only) by .*)?$/.test(A.lesson));
    const box = await page.locator('#winflow .wf-chest').boundingBox();
    if (box) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
      await page.waitForTimeout(1900);
      await page.screenshot({ path: `${out}/${tag}-2-loot.png` });
      await page.locator('#winflow .wf-more').click();
      await page.waitForTimeout(500);
      await page.evaluate(() => document.querySelector('#endMastery')?.scrollIntoView());
      await page.screenshot({ path: `${out}/${tag}-3-more.png` });
    }
    check(`${tag} page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
