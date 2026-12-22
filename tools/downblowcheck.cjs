// Batch 16 step 5c: "know what hurt you, in the fight". A scripted death in two places with a bot party: the hero is
// left at 1 health and put in the middle of the first red mark (circle or cone) a boss's named cast drew (World Telegraph.blow), and the
// down banner's title must name that cast ("Felled by Fire Rings (Smolderhusk)"). One solo run does the same and the end
// screen's first line must name it too. Phone size (the down banner shows on phones), real build, no network.
// Usage: npx vite build && node tools/downblowcheck.cjs <outDir>   (~2 min)
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/downblow');
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const party = [{ cls: 'lumen', name: 'Lumen 6' }, { cls: 'emberwright', name: 'Emberwright 6' }, { cls: 'duskblade', name: 'Duskblade 6' }];
const CASES = [
  { tag: 'kiln-party', dungeon: 'kiln', route: ['kilnMother'], tier: 3, cls: 'bulwark', party },
  { tag: 'hammerdeep-party', dungeon: 'hammerdeep', route: ['ondrel'], tier: 6, cls: 'emberwright', party },
  { tag: 'kiln-solo', dungeon: 'kiln', route: ['kilnMother'], tier: 3, cls: 'emberwright', party: [] },
];
let failed = 0;
// (Each case runs in its own page, so window.__downAt starts unset.)
const fail = (m) => { console.log('FAIL', m); failed++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const c of CASES) {
    const ctx = await b.newContext({ ...devices['iPhone 13'] });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    // A seasoned hero (past the opening, so no wake screen over the run and a real end screen), then the hub's start.
    const base = `http://127.0.0.1:${srv.address().port}/?seed=7`;
    await page.goto(base);
    await page.waitForFunction(() => !!window.__ember?.hero); await page.waitForTimeout(600);
    await page.evaluate((cls) => {
      const h = window.__ember.hero();
      h.cls = cls; h.runs = Math.max(h.runs ?? 0, 20); h.wins = Math.max(h.wins ?? 0, 12); h.maxTier = Math.max(h.maxTier ?? 1, 12); h.level = Math.max(h.level ?? 1, 14);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    }, c.cls);
    await page.goto(base);
    await page.waitForFunction(() => !!window.__ember?.hub); await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
    await page.evaluate((c) => {
      const s = window.__ember.scene();
      window.__ended = false;
      // The game's own run end (main.ts runEnded) shows the end screen; the check only notes that it came.
      const orig = s.onEnd;
      s.scene.restart({ opts: { seed: 7, cls: c.cls, dungeon: c.dungeon, route: c.route, tier: c.tier, heroName: 'Hero', party: c.party }, hud: s.hud, onEnd: (w) => { window.__ended = true; orig(w); } });
    }, c);
    await page.waitForTimeout(700);
    // The bot plays (and stays up: full health each look) until a named cast's red mark is out, then the hero stands in it at 1 health.
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 2; });
    const set = await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s.world; const p = w.player;
      if (w.state !== 'running') return null;
      const t = w.bossUp && w.time > 4 ? w.telegraphs.find((q) => q.alive && q.kind === 'hit' && q.blow && q.dur - q.t > 0.25) : undefined;
      if (!t) { p.hp = p.maxHp; return null; }
      s.autopilot = false; s.warp = 1;
      const d = t.shape === 'cone' ? t.r * 0.5 : 0; p.x = t.x + Math.cos(t.angle) * d; p.y = t.y + Math.sin(t.angle) * d; p.px = p.x; p.py = p.y; p.hp = 1; p.shieldT = 0;
      return { blow: t.blow, cause: t.cause ?? w.enemies[t.owner]?.def.name ?? '', at: Math.round(w.time) };
    }, null, { timeout: 150000, polling: 'raf' }).then((h) => h.jsonValue()).catch(() => null);
    if (!set) { fail(`${c.tag}: no named red mark came`); await ctx.close(); continue; }
    // Hold the hero in the mark until it lands.
    await page.evaluate(() => { const w = window.__ember.scene().world; window.__pin = setInterval(() => { const p = w.player; if (p.hp > 0) { p.hp = Math.min(p.hp, 1); } }, 5); });
    const got = await page.waitForFunction((solo) => {
      const s = window.__ember.scene(); const w = s.world; const p = w.player;
      const q = (sel) => { const e = document.querySelector(sel); return e && !e.hidden && getComputedStyle(e).display !== 'none' ? e.textContent.trim() : ''; };
      if (solo) return window.__ended && q('#end') ? { by: p.lastHurtBy ?? '', blow: p.lastBlow ?? '', line: q('#endBrief') || q('#endSub') } : null;
      if (p.hp > 0) return null;
      // The HUD looks every 100 ms: give it a moment to put the down banner up (a boss's low-health taunt may be there first).
      const ban = document.querySelector('#banner')?.classList.contains('show') ? q('#bannerTitle') : '';
      window.__downAt = window.__downAt ?? performance.now();
      if (!ban.startsWith('Felled by') && performance.now() - window.__downAt < 1500) return null;
      return ban ? { by: p.lastHurtBy ?? '', blow: p.lastBlow ?? '', line: `${ban} | ${q('#bannerSub')}` } : null;
    }, c.party.length === 0, { timeout: 30000, polling: 'raf' }).then((h) => h.jsonValue()).catch(() => null);
    await page.evaluate(() => clearInterval(window.__pin));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(out, `${c.tag}.png`) });
    if (!got) fail(`${c.tag}: no down banner / end screen`);
    else {
      console.log(`${c.tag}: mark "${set.blow}" by ${set.cause} at t=${set.at}s -> felled by ${got.by} / ${got.blow}: ${got.line}`);
      if (!got.blow) fail(`${c.tag}: the blow's name was not recorded (lastBlow empty)`);
      else if (!got.line.includes(`Felled by ${got.blow}`)) fail(`${c.tag}: the ${c.party.length ? 'down banner' : 'end screen'} does not name "${got.blow}"`);
    }
    if (errs.length) fail(`${c.tag}: page errors ${errs.join(' / ')}`);
    await ctx.close();
  }
  console.log(failed ? `${failed} FAIL` : 'ALL PASS');
  process.exitCode = failed ? 1 : 0;
  await b.close(); srv.close();
})();
