// The app shell has no dead ends (roadmap batch 9 step 8, Checkpoint 7's "native-feeling shell with no dead links").
// In the 3D web build at 390x844 (touch), with a saved hero who has every town building lit, it:
//   town      taps every lit building plate; the screen it opens must have something in it and a way back on screen
//             (a close button, the bags' back, the town's back arrow or the tab bar), and Android's back
//             (window.__ember.back(), what client/appback.ts runs on the real button) must step back to the bare town,
//             one layer a press;
//   sheets    in each building's screen, taps every button that opens the shared sheet (one level deep): the sheet must
//             have a title, body text and its close button, and back must close it;
//   settings  opens Settings: every row has text, every How to play / Credits box opens with text, and back closes it;
//   links     every link in the page: outside links must open outside the app (target _blank) and answer 200 (a page on
//             horders.netlify.app must also be in this build's dist/); in-app links are listed;
//   leave     back on the town asks before leaving (Stay and Leave, tappable over the town); back closes the ask; Leave
//             closes the app (counted in the web build); the same on a fresh save's wake screen;
//   delve     back in a running delve pauses it, back on the pause menu keeps it paused, back on a Spark pick keeps
//             the pick up, back on the end screen goes to the town;
//   404s      any request to the build that answers 400+ or fails fails the check, and so does a page error.
//   csp       the build is served with dist/_headers (tools/headers.cjs: the Content-Security-Policy Netlify sends);
//             any CSP violation the page reports (a new host, an inline script, eval) fails the check.
// Usage: npx vite build && npx vite build -c vite.hd2d.config.ts && node tools/shellcheck.cjs [outDir]
//        (HERO=emberwright/hero-t13 SEED=3; NETWORK=0 skips fetching outside links; SEAL=1 plays with ?seal=1)
const { chromium, request } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const out = path.resolve(process.argv[2] || '/tmp/shellcheck');
fs.mkdirSync(out, { recursive: true });
const HERO = process.env.HERO || 'emberwright/hero-t13';
const SEED = Number(process.env.SEED || 3);
const NETWORK = process.env.NETWORK !== '0';
const dist = path.resolve('dist');
// The headers Netlify sends for every path (dist/_headers, written by tools/headers.cjs at the end of npm run build).
const siteHeaders = {};
if (fs.existsSync(path.join(dist, '_headers'))) {
  for (const line of fs.readFileSync(path.join(dist, '_headers'), 'utf8').split('\n')) {
    const h = /^\s+([A-Za-z-]+):\s*(.+)$/.exec(line);
    if (h) siteHeaders[h[1]] = h[2];
  }
}
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { ...siteHeaders, 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
const base = () => `http://127.0.0.1:${srv.address().port}`;

let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; return c; };
let shotN = 0;
const shot = (page, name) => page.screenshot({ path: `${out}/${String(++shotN).padStart(2, '0')}-${name}.png` });

/** What is on screen: the open layers, and for the top one its text and the ways back that are visible. */
const screen = (page) => page.evaluate(() => {
  const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const id = (i) => document.getElementById(i);
  const hub = window.__ember.hub();
  const town = hub.tabs?.matches === false ? 'delve' : 'town';
  const s = {
    title: vis(id('title')), wake: vis(id('wake')), tab: document.querySelector('.hub')?.dataset.tab ?? null, town,
    bag: vis(id('bag')), sheet: vis(id('sheet')), settings: vis(id('settings')), pause: vis(id('pause')), draft: vis(id('draft')),
    end: vis(id('end')),
    sheetTitle: id('sheetTitle')?.textContent.trim() ?? '',
  };
  // The top layer and what it holds.
  const top = s.sheet ? id('sheet') : s.settings ? id('settings') : s.bag ? id('bag') : s.title ? document.querySelector('.hub') : null;
  const pane = s.title && !s.sheet && !s.settings && !s.bag ? document.querySelector(`.hub [data-pane="${s.tab}"]`) : null;
  s.text = ((pane && vis(pane) ? pane : top)?.innerText ?? '').replace(/\s+/g, ' ').trim().length;
  // Ways back from the top layer, visible and inside the window.
  const inView = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const backs = s.sheet ? ['#sheet .sheet-x'] : s.settings ? ['#settings .sheet-x'] : s.bag ? ['#bagBack', '#tabbar'] : ['#townBack', '#tabbar'];
  s.ways = backs.filter((q) => { const e = document.querySelector(q); return vis(e) && inView(e); });
  s.atTown = s.title && !s.bag && !s.sheet && !s.settings && s.tab === s.town;
  return s;
});
const back = async (page) => { const did = await page.evaluate(() => window.__ember.back()); await page.waitForTimeout(450); return did; };
/** Press back until the bare town shows (at most n presses); each press must change what's on screen. */
async function backToTown(page, what, n = 5) {
  for (let k = 0; k < n; k++) {
    const s = await screen(page);
    if (s.atTown) return true;
    const did = await back(page);
    const t = await screen(page);
    const same = ['bag', 'sheet', 'settings', 'tab', 'sheetTitle'].every((f) => s[f] === t[f]);
    if (!ok(!same, `${what}: back (${did}) stepped back a layer (${layers(s)} -> ${layers(t)})`)) return false;
  }
  return ok((await screen(page)).atTown, `${what}: back reached the town in ${n} presses`);
}
const layers = (s) => [s.title && `hub:${s.tab}`, s.bag && 'bags', s.settings && 'settings', s.sheet && `sheet "${s.sheetTitle}"`].filter(Boolean).join('+') || 'nothing';

/** The screen is a dead end if it holds no text or has no way back. */
function notDead(s, what) {
  ok(s.text >= 20, `${what}: ${layers(s)} has content (${s.text} chars)`);
  ok(s.ways.length > 0, `${what}: a way back is on screen (${s.ways.join(', ') || 'none'})`);
}

// Buttons that start a delve, spend the save away or reach the network are not tapped by the sheet crawl.
// "Quick join" too: it joined the live Quick join lobby, and when another run of this check was hosting at the same
// time (CI runs PRs side by side) the page became that party's guest, Delve read "Waiting for the host" and the delve
// step timed out (17 Dec, #1312/#1315).
const SKIP = /^(Delve|Salvage|Reset|Delete|Get a link code|Link|Sell|Host|Join|Quick join|Fill|Leave|Start|Upgrade|Refire|Equip|Wear|Fuse|Buy|Post)/i;

async function crawlSheets(page, what, reopen) {
  // Buttons in the open screen (not the tab bar or the hub's top row), by index so they can be found again.
  const list = await page.evaluate(() => {
    const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
    const root = !document.getElementById('bag').hidden ? document.getElementById('bag')
      : !document.getElementById('sheet').hidden ? null : document.querySelector(`.hub [data-pane="${document.querySelector('.hub').dataset.tab}"]`);
    if (!root) return [];
    const all = [...root.querySelectorAll('button, [role="button"], summary')];
    return all.map((b, i) => ({ i, t: (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40), v: vis(b) && !b.disabled }))
      .filter((b) => b.v);
  });
  let opened = 0;
  for (const b of list.slice(0, 40)) {
    if (SKIP.test(b.t)) continue;
    const before = await screen(page);
    if (before.sheet) break;
    const hit = await page.evaluate((i) => {
      const root = !document.getElementById('bag').hidden ? document.getElementById('bag') : document.querySelector(`.hub [data-pane="${document.querySelector('.hub').dataset.tab}"]`);
      const e = [...root.querySelectorAll('button, [role="button"], summary')][i];
      if (!e) return false;
      e.click();
      return true;
    }, b.i);
    if (!hit) continue;
    await page.waitForTimeout(300);
    const s = await screen(page);
    if (s.sheet && !before.sheet) {
      opened++;
      const body = await page.evaluate(() => document.getElementById('sheetBody').innerText.replace(/\s+/g, ' ').trim().length);
      ok(s.sheetTitle.length > 0 && body >= 10 && s.ways.length > 0, `${what} > "${b.t}": sheet "${s.sheetTitle}" has a title, ${body} chars and its close button`);
      if (opened === 1) await shot(page, `${what}-sheet`.replace(/\W+/g, '-'));
      await back(page);
      const t = await screen(page);
      ok(!t.sheet, `${what} > "${b.t}": back closed the sheet`);
    }
    // Whatever the tap did, come back to the screen being crawled.
    const now = await screen(page);
    if (now.sheet || now.settings || now.tab !== before.tab || now.bag !== before.bag) {
      await backToTown(page, `${what} > "${b.t}" (going back)`);
      await reopen();
    }
  }
  console.log(`     ${what}: ${list.length} buttons, ${opened} opened a sheet`);
}

async function openHero(browser, hero) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
  if (hero) await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  // No sockets leave the machine either (page.route doesn't see WebSockets): the party lobby is Supabase Realtime.
  await ctx.routeWebSocket((u) => u.hostname !== '127.0.0.1', (ws) => ws.close());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(false, `page error: ${e.message}`));
  page.on('console', (m) => { if (/Content Security Policy|Refused to (load|connect|execute|evaluate|apply|frame|create)/.test(m.text())) ok(false, `csp: ${m.text().slice(0, 300)}`); });
  page.on('response', (r) => { if (r.url().startsWith(base()) && r.status() >= 400) ok(false, `404s: ${r.status()} ${r.url()}`); });
  // Changing the song (client/audio/tracks.ts sets a new src) makes the browser drop the old song's download if it is
  // still loading: that is ERR_ABORTED on /music/, not a dead link. A missing song still fails, on its 404 above.
  const songSwap = (r) => r.failure()?.errorText === 'net::ERR_ABORTED' && new URL(r.url()).pathname.startsWith('/music/');
  page.on('requestfailed', (r) => { if (r.url().startsWith(base()) && !songSwap(r)) ok(false, `404s: request failed ${r.url()} (${r.failure()?.errorText})`); });
  await page.goto(`${base()}/?seed=${SEED}${process.env.SEAL === '1' ? '&seal=1' : ''}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  return { ctx, page };
}

async function leave(page, what) {
  const did = await back(page);
  let s = await screen(page);
  ok(did === 'ask' && s.sheet && s.sheetTitle === 'Leave the game?', `${what}: back asks "${s.sheetTitle}" (${did})`);
  await shot(page, `${what}-leave-ask`);
  // The ask must be on top: a real tap reaches its buttons.
  const stay = await page.locator('#sheetBody [data-lv-no]').tap({ timeout: 3000 }).then(() => true, () => false);
  s = await screen(page);
  ok(stay && !s.sheet, `${what}: Stay is tappable and closes the ask`);
  await back(page);
  s = await screen(page);
  ok(s.sheet, `${what}: back asks again`);
  await back(page);
  s = await screen(page);
  ok(!s.sheet, `${what}: back on the ask closes it (stays in the game)`);
  await back(page);
  const exits = await page.evaluate(() => window.__ember.exits());
  const go = await page.locator('#sheetBody [data-lv-go]').tap({ timeout: 3000 }).then(() => true, () => false);
  ok(go && (await page.evaluate(() => window.__ember.exits())) === exits + 1, `${what}: Leave closes the app (web build: counted)`);
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  // The matrix heroes have felled only the Kiln Mother; a second place's boss lights the Journal, so every building is lit.
  const h = JSON.parse(fs.readFileSync(path.resolve(`tools/heroes/matrix/${HERO}.json`), 'utf8'));
  h.deeds = { ...h.deeds, bosses: { foundry: 2, ...h.deeds?.bosses } };
  const hero = JSON.stringify(h);
  const { page } = await openHero(browser, hero);
  await page.evaluate(() => window.__ember.hub().go('town'));
  await page.waitForTimeout(400);
  let s = await screen(page);
  ok(s.atTown, `starts on the town (${layers(s)})`);
  await shot(page, 'town');

  // Town: every lit building, then the sheets inside it.
  const plates = await page.evaluate(() => [...document.querySelectorAll('#townPlates [data-b]')].map((b) => b.dataset.b));
  ok(plates.length === 5, `town: ${plates.length} of 5 buildings lit (${plates.join(', ')})`);
  for (const b of plates) {
    const reopen = async () => { await page.locator(`#townPlates [data-b="${b}"]`).tap(); await page.waitForTimeout(500); };
    await reopen();
    s = await screen(page);
    ok(!s.atTown, `town > ${b}: tapping the plate opened ${layers(s)}`);
    notDead(s, `town > ${b}`);
    await shot(page, `building-${b}`);
    // The Forge may open an item card over the bags; crawl the bags under it.
    if (s.sheet) { await back(page); }
    await crawlSheets(page, `town > ${b}`, reopen);
    await backToTown(page, `town > ${b}`);
  }

  // Settings.
  await page.locator('#setBtn').tap();
  await page.waitForTimeout(400);
  s = await screen(page);
  notDead(s, 'settings');
  const rows = await page.evaluate(() => {
    const box = document.querySelector('#settings .sheet-panel');
    const empty = [...box.querySelectorAll('.opts > *, .sec-h, details, .linkbox, .aboutbox, .start-over > *')].filter((e) => !e.innerText.trim()).map((e) => e.className || e.tagName);
    const det = [...box.querySelectorAll('details')].map((d) => { d.open = true; return { s: d.querySelector('summary').innerText.trim(), n: d.innerText.replace(d.querySelector('summary').innerText, '').trim().length }; });
    return { n: box.querySelectorAll('.opts > *').length, empty, det };
  });
  ok(rows.n > 0 && rows.empty.length === 0, `settings: ${rows.n} option rows, empty rows: ${rows.empty.join(', ') || 'none'}`);
  for (const d of rows.det) ok(d.n >= 20, `settings: "${d.s}" opens with ${d.n} chars`);
  await shot(page, 'settings');
  // Batch 11 step 7: About shows the build, and Copy bug report copies a block (nothing sent) and stays in Settings.
  const about = await page.evaluate(() => document.getElementById('aboutBuild')?.innerText.trim() ?? '');
  ok(/^Horders \S+ .*\(\w+\), (web|iPhone app|Android app)$/.test(about), `settings > About: "${about}"`);
  await page.locator('#bugCopyBtn').scrollIntoViewIfNeeded();
  await page.locator('#bugCopyBtn').tap();
  await page.waitForTimeout(300);
  const bug = await page.evaluate(async () => ({
    msg: document.getElementById('bugMsg')?.innerText.trim() ?? '',
    clip: await navigator.clipboard.readText().catch(() => document.getElementById('bugText')?.value ?? ''),
  }));
  ok(/^Horders bug report\nBuild: /.test(bug.clip) && bug.msg.length > 0, `settings > Copy bug report: "${bug.msg}", ${bug.clip.split('\n').length} lines copied`);
  ok((await screen(page)).settings, 'settings > Copy bug report: Settings still open');
  await shot(page, 'settings-bugreport');
  // Settings' own buttons that open a sheet (Reset, Delete my account): opened and backed out of, never confirmed.
  for (const q of ['#startOver button', '#deleteAcctBtn']) {
    const n = await page.locator(q).count();
    for (let i = 0; i < n; i++) {
      const el = page.locator(q).nth(i);
      const t = (await el.innerText()).trim();
      await el.click();
      await page.waitForTimeout(300);
      const a = await screen(page);
      if (a.sheet) {
        ok(a.ways.length > 0 && a.sheetTitle, `settings > "${t}": sheet "${a.sheetTitle}" with its close button`);
        await back(page);
        ok(!(await screen(page)).sheet, `settings > "${t}": back closed it`);
      } else console.log(`     settings > "${t}": no sheet (${layers(a)})`);
      if (!(await screen(page)).settings) { await page.locator('#setBtn').tap(); await page.waitForTimeout(300); }
    }
  }
  await back(page);
  ok(!(await screen(page)).settings, 'settings: back closed it');

  // Links anywhere in the page (Settings, the pause menu's credits, the end screen).
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => ({ id: a.id, text: a.innerText.trim().slice(0, 40), href: a.getAttribute('href'), target: a.target })));
  const api = NETWORK ? await request.newContext({ ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), ignoreHTTPSErrors: false }) : null;
  const seen = new Set();
  const report = [];
  for (const l of links) {
    if (seen.has(l.href)) continue;
    seen.add(l.href);
    if (/^https?:/.test(l.href)) {
      ok(l.target === '_blank', `links: "${l.text}" ${l.href} opens outside the app (target ${l.target || 'none'})`);
      const u = new URL(l.href);
      if (u.hostname === 'horders.netlify.app') ok(fs.existsSync(path.join(dist, u.pathname)), `links: ${u.pathname} is in this build's dist/`);
      let st = 'not fetched';
      if (api) {
        st = await api.get(l.href, { timeout: 20000, maxRedirects: 5 }).then((r) => r.status(), (e) => `no answer (${e.message.split('\n')[0]})`);
        if (typeof st === 'number') ok(st === 200, `links: ${l.href} answers ${st}`);
        else console.log(`WARN links: ${l.href} ${st} (network, not a dead link)`);
      }
      report.push(`${l.href} | ${l.text} | ${st}`);
    } else {
      // In-app links: the stress test link starts a stress delve in place (its click is taken over in main.ts).
      ok(l.href === '?stress=1' && l.id === 'stressLink', `links: in-app link "${l.text}" (${l.href}) is a known one`);
      report.push(`${l.href} | ${l.text} | in-app`);
    }
  }
  fs.writeFileSync(`${out}/links.txt`, report.join('\n') + '\n');
  console.log('     links:\n       ' + report.join('\n       '));

  // Back on the town asks before leaving.
  await leave(page, 'town');

  // A delve: back pauses, keeps paused, keeps a Spark pick up, and the end screen goes to the town.
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
  // The Kiln run opens on a Spark pick at the entrance (KILN_RUN.startSparks, 21 Dec 2026): take it, as a player would.
  await page.waitForFunction(() => {
    const sc = window.__ember.scene(), w = sc?.world;
    if (w?.state === 'draft' && w.tick < 30 && w.choices.length) sc.pick(0);
    return w?.state === 'running' && w.tick > 30;
  }, null, { timeout: 120000, polling: 250 }).catch(async (e) => {
    // Say why: a disabled Delve (a party, a seal) or a run that never got going.
    console.log('     delve did not start:', JSON.stringify(await page.evaluate(() => {
      const b = document.getElementById('startBtn'); const w = window.__ember.scene()?.world;
      return { delve: b.textContent, disabled: b.disabled, party: window.__ember.coop()?.role ?? null, state: w?.state, tick: w?.tick, loading: !document.getElementById('hd2dLoad').hidden };
    }).catch((x) => String(x))));
    throw e;
  });
  let did = await back(page);
  s = await screen(page);
  ok(did === 'pause' && s.pause, `delve: back paused it (${did})`);
  ok(await page.locator('#resumeBtn').isVisible() && await page.locator('#quitBtn').isVisible(), 'delve: the pause menu shows Resume and Quit run');
  const tick = await page.evaluate(() => window.__ember.scene().world.tick);
  await shot(page, 'delve-paused');
  did = await back(page);
  s = await screen(page);
  ok(did === 'stay' && s.pause && !s.title && (await page.evaluate(() => window.__ember.scene().world.tick)) === tick, `delve: back on the pause menu keeps it paused, no quit (${did})`);
  await page.locator('#resumeBtn').tap();
  await page.evaluate(() => { const sc = window.__ember.scene(); sc.autopilot = true; sc.autoPick = false; sc.warp = 4; });
  const draft = await page.waitForFunction(() => !document.getElementById('draft').hidden, null, { timeout: 240000 }).then(() => true, () => false);
  if (ok(draft, 'delve: a Spark pick came up')) {
    did = await back(page);
    s = await screen(page);
    ok(did === 'stay' && s.draft, `delve: back on a Spark pick keeps the pick up (${did})`);
    await shot(page, 'delve-draft');
  }
  // To the end screen fast: the hero falls (no god mode here).
  await page.evaluate(() => { const sc = window.__ember.scene(); sc.autoPick = true; sc.world.player.hp = 0; });
  const end = await page.waitForFunction(() => !document.getElementById('end').hidden, null, { timeout: 60000 }).then(() => true, () => false);
  if (ok(end, 'delve: the end screen came up')) {
    await page.waitForTimeout(800);
    s = await screen(page);
    await shot(page, 'delve-end');
    did = await back(page);
    await page.waitForTimeout(600);
    s = await screen(page);
    ok(did === 'town' && s.title && !s.end, `delve: back on the end screen went to the town (${did}, ${layers(s)})`);
  }

  // A fresh save opens on the wake screen: back asks there too.
  const fresh = await openHero(browser, null);
  s = await screen(fresh.page);
  ok(s.wake, 'fresh save: the wake screen is up');
  await leave(fresh.page, 'wake');

  await browser.close();
  srv.close();
  if (api) await api.dispose();
  ok(!!siteHeaders['Content-Security-Policy'], `csp: served with dist/_headers (${Object.keys(siteHeaders).length} headers)`);
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
