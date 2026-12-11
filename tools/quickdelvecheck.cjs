// Quick Delve server check, end to end in a real browser (sim/quickcheck.ts, server/quick-delve.ts): plays today's
// Quick Delve in the built game (the game's own bot, 2D, warp 4), catches what the client posts to the quick-delve
// function (the backend is faked, nothing reaches the live game), and writes it to <out>/claim.json. Then replay it:
//   npx tsx tools/quickdelvecheck-replay.ts <out>/claim.json     (Node), and the bundled function under Deno.
// Checks: the post goes to /functions/v1/quick-delve with the player's token; the claim is the Quick Delve
// (bounty set, no boss Omen, no god mode) with an input log; the end screen shows the rank the reply carries.
// Usage: npm run build && node tools/quickdelvecheck.cjs <outDir>
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots/quickdelve';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`); if (!ok) bad++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  let posted = null; let postHeaders = null;
  await ctx.route('https://*.supabase.co/**', (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 'player-token', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/functions/v1/quick-delve') {
      // The real function answers CORS (server/quick-delve.ts reply), so the fake does too.
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors, body: '' });
      posted = req.postData(); postHeaders = req.headers();
      return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ ok: true, best: true, seconds: 100, rank: 3, checked: true }) });
    }
    if (u.pathname === '/rest/v1/rpc/submit_bounty') return json({ ok: false, reason: 'needs_check' });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
    return json([], 200);
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const url = `http://127.0.0.1:${srv.address().port}/?hd2d=0`;
  await page.goto(url); await page.waitForTimeout(800);
  await page.evaluate(() => {
    const h = window.__ember.hero();
    h.runs = Math.max(h.runs ?? 0, 3); h.maxTier = Math.max(h.maxTier, 2);
    localStorage.setItem('horders.hero.v1', JSON.stringify(h));
  });
  await page.goto(url); await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelector('[data-prep="board"]')?.click()); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('[data-bounty]').click()); await page.waitForTimeout(1500);
  const start = await page.evaluate(() => { const w = window.__ember.scene()?.world; return w ? { bounty: w.bounty, bossOmen: w.bossOmen ?? null } : null; });
  check(!!start && start.bounty !== undefined && start.bossOmen === null, `Quick Delve started, no boss Omen (${JSON.stringify(start)})`);
  await page.evaluate(() => { const sc = window.__ember.scene(); sc.autopilot = true; sc.autoPick = true; sc.warp = 4; });
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const st = await page.evaluate(() => window.__ember.scene()?.world?.state ?? 'none').catch(() => 'none');
    if (st === 'ended' || st === 'none') break;
    await page.waitForTimeout(1000);
  }
  for (let i = 0; i < 20 && !posted; i++) await page.waitForTimeout(500);
  const end = await page.evaluate(() => ({ victory: window.__ember.scene()?.world?.victory, time: window.__ember.scene()?.world?.time, rank: document.getElementById('qdRank')?.textContent ?? null }));
  check(end.victory === true, `the bot won (time ${end.time?.toFixed?.(1)} s)`);
  check(!!posted, 'the client posted to /functions/v1/quick-delve');
  if (posted) {
    const claim = JSON.parse(posted);
    fs.writeFileSync(path.join(out, 'claim.json'), posted);
    check(postHeaders.authorization === 'Bearer player-token', 'with the player token');
    check(claim.opts?.bounty !== undefined && !claim.opts.invulnerable && claim.opts.bossOmen === undefined, 'claim is the Quick Delve, plain solo');
    check(Array.isArray(claim.ops) && claim.ops.length > 10, `claim carries the input log (${claim.ops.length} ops, ${(posted.length / 1024).toFixed(0)} KB)`);
    check(Math.abs(claim.seconds - end.time) < 1e-9, 'claim time = the game clock');
    check(typeof claim.sim === 'string' && claim.sim !== 'dev', `claim names its sim (${claim.sim})`);
  }
  check(/3rd on today's board/.test(end.rank || ''), `end screen shows the rank (${end.rank})`);
  check(errs.length === 0, `no page errors ${errs.slice(0, 3).join(' | ')}`);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
