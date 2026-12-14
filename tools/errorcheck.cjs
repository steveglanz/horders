// Roadmap batch 3 step 6: crash and error counts reach the play event log. The real build at 390x844, outside requests
// cut (nothing reaches the live backend; play events wait in their localStorage queue, as offline). Checks:
//  1. a forced uncaught error and a forced unhandled rejection are counted and ride the queued session_end when the
//     page is hidden (with message, place and the build id);
//  2. a reload in front is a clean exit (no late `gone` row next open);
//  3. a page that dies in front (the renderer crashed) sends a late session_end with `gone: true` at the next open.
// node tools/errorcheck.cjs   (after npm run build; exits 1 on a failure)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dist = path.resolve('dist');
const files = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.m4a': 'audio/mp4' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
let failed = false;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) { failed = true; process.exitCode = 1; } };
const EVENTS = 'horders.events.v1';
const queue = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), EVENTS);
const hide = (page) => page.evaluate(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new Event('visibilitychange'));
});

(async () => {
  const url = `http://127.0.0.1:${files.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route((u) => u.hostname !== '127.0.0.1', (route) => route.abort());
  await ctx.routeWebSocket((u) => u.hostname !== '127.0.0.1', (ws) => ws.close());
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => !!window.__ember, null, { timeout: 60000 });
  await page.waitForTimeout(1500);

  // 1. Forced errors, then the page goes to the background.
  await page.evaluate(() => {
    setTimeout(() => { throw new Error('errorcheck forced error'); }, 0);
    void Promise.reject(new Error('errorcheck forced rejection'));
  });
  await page.waitForTimeout(500);
  ok(pageErrors.some((m) => /forced error/.test(m)), `the forced error was uncaught (page errors: ${JSON.stringify(pageErrors)})`);
  await hide(page);
  await page.waitForTimeout(300);
  const q1 = await queue(page);
  const end = q1.filter((e) => e.event === 'session_end').pop();
  console.log('queued session_end:', JSON.stringify(end));
  ok(!!end && end.data.errors?.error === 1, 'session_end counts 1 uncaught error');
  ok(!!end && end.data.errors?.rejection === 1, 'session_end counts 1 unhandled rejection');
  ok(!!end && end.data.errors.first.some((s) => s.k === 'error' && s.m === 'Error: errorcheck forced error' && s.p === 'hub'), 'the error sample has its message and place (an error from page.evaluate has no script file, so no `f`)');
  ok(!!end && end.build && end.build !== 'dev', `session_end carries the build id (${end && end.build})`);

  // 2. A reload while in front is a clean exit: no late `gone` row.
  const page2 = await ctx.newPage();
  await page.close();
  await page2.goto(url);
  await page2.waitForFunction(() => !!window.__ember, null, { timeout: 60000 });
  await page2.waitForTimeout(800);
  const before = (await queue(page2)).filter((e) => e.data && e.data.late).length;
  await page2.reload();
  await page2.waitForFunction(() => !!window.__ember, null, { timeout: 60000 });
  await page2.waitForTimeout(800);
  const after = (await queue(page2)).filter((e) => e.data && e.data.late).length;
  ok(after === before, `a reload in front leaves no late row (late rows ${before} -> ${after})`);

  // 3. The page dies in front (renderer crash): the next open sends a late session_end with gone: true.
  const lastSession = await page2.evaluate((k) => JSON.parse(localStorage.getItem('horders.errors.v1') || 'null')?.s, 'x');
  await page2.goto('chrome://crash').catch(() => {});
  await new Promise((r) => setTimeout(r, 500));
  const page3 = await ctx.newPage();
  await page3.goto(url);
  await page3.waitForFunction(() => !!window.__ember, null, { timeout: 60000 });
  await page3.waitForTimeout(800);
  const gone = (await queue(page3)).filter((e) => e.event === 'session_end' && e.data.gone);
  console.log('late rows:', JSON.stringify(gone));
  ok(gone.some((e) => e.session === lastSession && e.data.late === true), 'a crashed page sends a late session_end with gone: true for its own session');

  await browser.close();
  files.close();
  console.log(failed ? 'SOME FAILED' : 'ALL PASS');
})().catch((e) => { console.error(e); process.exit(1); });
