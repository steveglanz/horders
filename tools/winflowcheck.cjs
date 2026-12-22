// Hand-crafted UI step 1 (20 Dec 2026): the win screen (client/winflow.ts). Plays a Kiln tier 1 delve (seeded hero-t4
// save, autopilot, foes cut to 1 health so it ends fast) to a win in the 3D look, then on each screen checks:
//  - Victory shows first, with the boss and the hero drawn on its pixel canvas, and moves on to the chest by itself;
//  - the chest waits for a tap; tapping it shows the piece's name, its line of use and the run's numbers;
//  - Delve again, Back to town and More about this delve are on screen without a scroll, at least 44 px tall;
//  - nothing runs off the screen sideways, the three pixel fonts loaded from the app itself (no font CDN);
//  - More about this delve lifts the layer and shows the whole end screen; reduced motion skips the shake and the wait;
//  - Back to town lands in the town with the layer gone; no page errors.
// Usage: npm run build && node tools/winflowcheck.cjs <outDir>     (VPS=390x844,396x740,393x690,375x553,320x568,568x320 SEED=4 LARGE=1 REDUCED=1)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/winflow');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
// 396x740, 393x690 and 375x553: an iPhone 15 and an iPhone SE inside the browser, its address bar and toolbar showing (Steve's
// 20 Dec playtest was in the browser, not from the Home Screen).
const VPS = (process.env.VPS || '390x844,396x740,393x690,375x553,320x568,568x320').split(',').map((v) => v.split('x').map(Number));
const SEED = process.env.SEED || '4';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };

const look = (page) => page.evaluate(() => {
  const root = document.getElementById('winflow');
  const vis = (e) => !!e && !!e.offsetParent && e.getBoundingClientRect().height > 0;
  const onScreen = (sel) => { const e = root?.querySelector(sel); if (!vis(e)) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); };
  const cv = root?.querySelector('.wf-art');
  let inked = 0;
  if (cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) inked++; }
  const off = root ? [...root.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && vis(e) && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.className) : [];
  const small = root ? [...root.querySelectorAll('button')].filter((b) => vis(b) && b.getBoundingClientRect().height < 44).map((b) => b.className) : [];
  const tiny = root ? [...root.querySelectorAll('p, b, span, button')].filter((e) => vis(e) && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 15).map((e) => e.className || e.tagName) : [];
  return {
    shown: vis(root) || (root && !root.hidden), splash: vis(root?.querySelector('.wf-voice')), voice: root?.querySelector('.wf-voice')?.textContent,
    chest: vis(root?.querySelector('.wf-chest')), name: vis(root?.querySelector('.wf-name')) ? root.querySelector('.wf-name').textContent : '',
    kind: root?.querySelector('.wf-kind')?.textContent, up: root?.querySelector('.wf-up')?.textContent,
    go: onScreen('.wf-go'), goText: root?.querySelector('.wf-go')?.textContent, back: onScreen('.wf-back'), more: onScreen('.wf-more'),
    inked, off, small, tiny, scroll: root ? root.scrollHeight - root.clientHeight : 0,
    endHidden: getComputedStyle(document.querySelector('#end .endwrap')).visibility === 'hidden' && getComputedStyle(document.getElementById('end')).visibility === 'visible',
    fonts: ['Jersey 10', 'Pixelify Sans', 'Silkscreen'].map((f) => [...document.fonts].some((ff) => ff.family.replace(/"/g, '') === f && ff.status === 'loaded')),
    menu: document.getElementById('menuBtn').textContent,
  };
});

(async () => {
  const b = await chromium.launch();
  const hero = fs.readFileSync(path.resolve('tools/heroes/matrix/emberwright/hero-t4.json'), 'utf8');
  const runs = VPS.map(([W, H]) => ({ W, H, large: false, reduced: false }));
  if (process.env.LARGE !== '0') runs.push({ W: 390, H: 844, large: true, reduced: false });
  if (process.env.REDUCED !== '0') runs.push({ W: 390, H: 844, large: false, reduced: true });
  for (const { W, H, large, reduced } of runs) {
    const phone = W <= 560 || H <= 520;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: phone, hasTouch: phone, reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await ctx.addInitScript(([h, large]) => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('horders.hero.v1', h);
        if (large) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' }));
        sessionStorage.setItem('seeded', '1');
      }
    }, [hero, large]);
    const page = await ctx.newPage();
    const errs = [];
    const fontAsks = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('request', (q) => { if (/fonts\.(googleapis|gstatic)/.test(q.url())) fontAsks.push(q.url()); });
    // A fake cloud (winshots.cjs's), so the hub's world boss card has a boss to draw.
    await page.route('https://*.supabase.co/**', async (route) => {
      const req = route.request(); const u = new URL(req.url());
      const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
      if (u.pathname === '/rest/v1/hero_saves' && req.method() !== 'GET') return route.fulfill({ status: 201, body: '' });
      if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
      if (u.pathname.endsWith('/strike_world_boss')) return json({ ok: true, dealt: 4200, hp: 307800, max_hp: 500000, name: 'Old Vorhulm' });
      return json([]);
    });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}`);
    await page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false, null, { timeout: 60000 });
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
    await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
      s.autopilot = true; s.autoPick = true; s.warp = 10;
      for (const h of w.heroes) h.player.hp = h.player.maxHp;
      for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return !document.querySelector('#end').hidden;
    }, null, { timeout: 600000, polling: 250 });
    const tag = `${W}x${H}${large ? '-large' : ''}${reduced ? '-reduced' : ''}`;
    await page.waitForTimeout(500);
    // Read before the screenshot: a 3D screenshot here can take longer than Victory stands (2.6 s).
    const A = await look(page);
    await page.screenshot({ path: `${out}/${tag}-1-victory.png` });
    console.log(tag, 'victory:', JSON.stringify({ voice: A.voice, inked: A.inked, splash: A.splash }));
    check(`${tag} the win screen shows over the end screen`, A.shown && A.endHidden);
    check(`${tag} Victory first, with a line of voice`, A.splash && /is broken\.$/.test(A.voice ?? ''));
    check(`${tag} boss, hero and VICTORY drawn (${A.inked} px)`, A.inked > 1800);
    check(`${tag} end screen button reads Back to town`, A.menu === 'Back to town');
    if (reduced) {
      await page.waitForTimeout(3200);
      check(`${tag} reduced motion: Victory waits for a tap`, (await look(page)).splash);
      await page.mouse.click(W / 2, H / 2);
    }
    await page.waitForTimeout(reduced ? 600 : 2600);
    const B = await look(page);
    check(`${tag} the chest replaces Victory`, B.chest && !B.splash);
    await page.waitForTimeout(1200);
    check(`${tag} the chest waits for a tap`, (await look(page)).chest);
    await page.screenshot({ path: `${out}/${tag}-2-chest.png` });
    const box = await page.locator('#winflow .wf-chest').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
    await page.waitForTimeout(reduced ? 300 : 450);
    await page.screenshot({ path: `${out}/${tag}-3-opening.png` });
    await page.waitForTimeout(1400);
    const C = await look(page);
    console.log(tag, 'loot:', JSON.stringify({ kind: C.kind, name: C.name, up: C.up, go: C.goText, scroll: C.scroll, off: C.off, small: C.small, tiny: C.tiny, fonts: C.fonts }));
    check(`${tag} the piece is named`, !!C.name && !!C.kind && !!C.up);
    check(`${tag} Delve again, Back to town, More all on screen without a scroll`, C.go && C.back && C.more);
    // Steve's 20 Dec iPhone playtest: he had to scroll to reach Back to town. The layer itself must not scroll at all.
    check(`${tag} the loot screen does not scroll (${C.scroll} px over)`, C.scroll <= 1);
    check(`${tag} nothing off screen sideways`, !C.off.length);
    check(`${tag} every button 44 px or taller (${C.small.join(',')})`, !C.small.length);
    check(`${tag} no text under 15 px (${C.tiny.join(',')})`, !C.tiny.length);
    check(`${tag} pixel fonts loaded from the app (${C.fonts})`, C.fonts.every(Boolean) && !fontAsks.length);
    await page.screenshot({ path: `${out}/${tag}-4-loot.png` });
    // More about this delve: the layer lifts and the end screen shows its whole length.
    await page.locator('#winflow .wf-more').click();
    await page.waitForTimeout(500);
    const D = await page.evaluate(() => ({ flow: !document.getElementById('winflow').hidden, end: getComputedStyle(document.getElementById('end')).visibility, more: document.getElementById('end').classList.contains('more') || innerWidth > 560 }));
    check(`${tag} More about this delve shows the whole end screen`, !D.flow && D.end === 'visible' && D.more);
    await page.screenshot({ path: `${out}/${tag}-5-more.png` });
    await page.locator('#menuBtn').click();
    await page.waitForTimeout(800);
    const E = await page.evaluate(() => ({ end: document.getElementById('end').hidden, flow: document.getElementById('winflow').hidden, title: !document.getElementById('title').hidden }));
    check(`${tag} Back to town lands in town`, E.end && E.flow && E.title);
    check(`${tag} page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
