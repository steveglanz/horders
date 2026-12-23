// The end screen's buttons start the tier they say (batch 16 step 5zzg, 22 Dec 2026).
//
// The 22 Dec panel lost Kiln tier 1 on a fresh save, tapped "Delve again" and got tier 2. The run's end is the first time
// the hub may pick a newly opened place (hub.tellNewPlace: the Foundry, door tier 2), which raises hub.tier to that
// place's door; "Delve again" put the place back but not the tier. And a loss at a place's door offered "Try tier N"
// below it, which the hub then raised back to the door. Passes, each on its own page, side by side:
//   again / enter   fresh save, opening won, Kiln tier 1 lost, then "Delve again" / the Enter key: Kiln tier 1 again
//   lower           a tier-4 save loses Kiln tier 2 while the hub's pick is another place: "Try tier 1" starts Kiln tier 1
//   door            the same save loses the Coldmarrow at its door (tier 4): no "Try tier" button; "Delve again" is tier 4
// 2D (hd2d=0). Losses are set (hp 0), so no fight has to go a certain way.
//
//   npm run build && node tools/losstiercheck.cjs [dist folder]
// Prints ok/FAIL lines; exits 1 on any FAIL.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const T4 = fs.readFileSync(path.join(__dirname, 'heroes/matrix/emberwright/hero-t4.json'), 'utf8');
const dist = path.resolve(process.argv[2] || 'dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let bad = 0;

async function pass(browser, name, hero, play) {
  const out = [];
  const check = (ok, what) => { out.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    if (hero) await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(60000);
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&seed=7`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(1000);
    const click = (id) => page.evaluate((i) => document.getElementById(i).click(), id);
    const t = {
      page, check, click,
      /** Waits for a delve other than the last one seen, and says where it is. */
      run: async () => {
        await page.waitForFunction(() => { const w = window.__ember.scene()?.world; return w && w !== window.__lastWorld && w.state !== 'ended'; });
        return page.evaluate(() => { const w = window.__lastWorld = window.__ember.scene().world; return `${w.dungeonId} t${w.tier}`; });
      },
      /** Ends the delve: a win, or the hero's death. Returns what the end screen offers. */
      end: async (won) => {
        await page.evaluate((v) => {
          const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true;
          window.__end = setInterval(() => { const w = window.__lastWorld; if (w.state === 'ended') clearInterval(window.__end); else if (v) w.victory = true; else w.heroPlayer(0).hp = 0; }, 100);
        }, won);
        await page.waitForSelector('#end:not([hidden])');
        await page.waitForTimeout(500);
        return page.evaluate(() => { const l = document.getElementById('lowerBtn'), h = window.__ember.hub(); return { again: document.getElementById('againBtn').textContent, lower: l.hidden ? '' : l.textContent, hub: `${h.dungeon} t${h.tier}` }; });
      },
      /** The hub's place picker, by hand. */
      pick: (d, tier) => page.evaluate(([d, n]) => { document.querySelector(`#tiers [data-d="${d}"]`).click(); document.querySelector(`#tiers [data-t="${n}"]`).click(); }, [d, tier]),
    };
    await play(t);
    check(!errs.length, `no page errors ${errs.slice(0, 3).join(' | ')}`);
  } catch (e) { check(false, `stopped: ${e.message.split('\n')[0]}`); } finally { await ctx.close(); }
  console.log(`-- ${name}\n${out.join('\n')}`);
}

const fresh = (again) => async (t) => {
  // A real tap wakes the title (its own button; #startBtn under it would leave the hub covered and never drawn).
  await t.page.locator('#wake').tap();
  const opening = await t.run();
  const won = await t.end(true);
  t.check(opening === 'kiln t1' && won.again === 'Back to Wick', `the opening (${opening}) is won; the button says "${won.again}"`);
  await t.click('againBtn');
  await t.page.waitForSelector('#title:not([hidden])');
  // The class pick after the first win (client/classpick.ts): Enter starts nothing under it, a tap picks.
  await t.page.waitForSelector('#classPick:not([hidden])');
  await t.page.keyboard.press('Enter');
  await t.page.waitForTimeout(300);
  t.check(await t.page.evaluate(() => !document.getElementById('classPick').hidden && !document.getElementById('title').hidden), 'Enter does not start a delve under the class pick');
  await t.page.click('#classPick [data-pick="emberwright"]');
  await t.click('startBtn');
  const first = await t.run();
  t.check(first === 'kiln t1', `delve 2 is ${first}`);
  const lost = await t.end(false);
  t.check(!lost.hub.startsWith('kiln'), `the loss ends with the hub on its new pick, ${lost.hub} (else this pass proves nothing)`);
  t.check(lost.lower === '', `no "Try tier" button at tier 1${lost.lower && `: "${lost.lower}"`}`);
  await again(t);
  const next = await t.run();
  t.check(next === first, `"${lost.again}" starts ${next} (lost ${first})`);
};

(async () => {
  const browser = await chromium.launch();
  try {
    await Promise.all([
      pass(browser, 'fresh save, "Delve again"', null, fresh((t) => t.click('againBtn'))),
      pass(browser, 'fresh save, Enter', null, fresh((t) => t.page.evaluate(() => { document.activeElement?.blur(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); }))),
      pass(browser, 'Kiln tier 2, "Try tier 1"', T4, async (t) => {
        await t.pick('kiln', 2);
        await t.click('startBtn');
        const first = await t.run();
        t.check(first === 'kiln t2', `the delve is ${first}`);
        const lost = await t.end(false);
        t.check(lost.lower === 'Try tier 1', `the loss offers "${lost.lower}"`);
        // As after a loss that let the hub pick a new place.
        await t.page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'coldmarrow'; h.render(); });
        await t.click('lowerBtn');
        const next = await t.run();
        t.check(next === 'kiln t1', `"${lost.lower}" starts ${next}`);
      }),
      pass(browser, 'the Coldmarrow at its door', T4, async (t) => {
        await t.pick('coldmarrow', 4);
        await t.click('startBtn');
        const first = await t.run();
        t.check(first === 'coldmarrow t4', `the delve is ${first}`);
        const lost = await t.end(false);
        t.check(lost.lower === '', `no "Try tier" button at the door${lost.lower && `: "${lost.lower}"`}`);
        await t.click('againBtn');
        const next = await t.run();
        t.check(next === first, `"${lost.again}" starts ${next}`);
      }),
    ]);
  } finally { await browser.close(); srv.close(); }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
