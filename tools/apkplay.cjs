// Installs the debug APK on a running Android emulator, opens the app, and plays one delve with the
// autopilot inside the app's own WebView (roadmap 1.0 M7 "done when"). Used by the App shell
// workflow's android-play job. Fails if the delve does not end, if the end screen does not show,
// or if the page throws.
//
// Batch 8 step 7 ("back from a phone call"): mid-delve it also sends the app to the background with the HOME key,
// waits 30 s and brings it back (the delve must show paused at the same tick, then play on after a tap on Resume),
// then force-stops the app and opens it again (the delve must come back paused from its saved input log, client/resume.ts,
// then play on). The delve then plays to its end as before.
//
// Batch 9 step 8 ("no dead ends"): Android's back button (@capacitor/app, client/appback.ts) is pressed once in a
// sheet (back on the first screen asks "Leave the game?", a second back closes the ask and the app stays) and once in
// the delve (it must pause, not close the app; Resume plays on).
//
// Usage: node tools/apkplay.cjs <apk> <outDir>      (needs adb and a booted emulator)
//        node tools/apkplay.cjs --desktop <outDir>  (same delve in desktop Chromium on dist/, for a
//                                                    quick check of this script without an emulator)
//
// Driven by Playwright's Android support (playwright-core `_android`), which talks to the app's
// WebView over the DevTools socket. Capacitor turns WebView debugging on in debug builds.
const fs = require('fs');
const path = require('path');

const PKG = 'com.steveglanz.horders';
const desktop = process.argv[2] === '--desktop';
const apk = desktop ? null : process.argv[2];
const out = process.argv[3] || 'tools/shots/apk';
fs.mkdirSync(out, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function openPage() {
  if (desktop) {
    const { chromium } = require('playwright');
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    // Served over http, not file://, so the 3D file and the music load as they do in the app.
    const mime = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4', '.webmanifest': 'application/manifest+json' };
    const srv = require('http').createServer((q, r) => {
      const f = path.join(path.resolve('dist'), decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
      fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
    });
    await new Promise((res) => srv.listen(0, '127.0.0.1', res));
    const url = `http://127.0.0.1:${srv.address().port}/index.html?seed=1`;
    await page.goto(url);
    // Desktop stand-ins for the phone's HOME key and force-stop: headless Chromium never hides a page, so the page is
    // told it is hidden (visibilityState + the visibilitychange event the game listens to); a crashed renderer (no
    // pagehide, like a killed app) and a fresh page in the same context (same localStorage) reopen it.
    const seen = (hidden) => dev.page.evaluate((h) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    const dev = {
      page, close: async () => { srv.close(); await b.close(); }, logcat: async () => '',
      shot: (f) => dev.page.screenshot({ path: f }), tapEl: (sel) => dev.page.tap(sel),
      front: async () => 'desktop',
      background: () => seen(true),
      pressBack: () => dev.page.evaluate(() => { window.__ember.back(); }),
      clearDialogs: async () => 0,
      foreground: () => seen(false),
      kill: async () => {
        const cdp = await dev.page.context().newCDPSession(dev.page);
        // Page.crash never answers (the renderer it would answer from is gone), so don't wait on it.
        cdp.send('Page.crash').catch(() => {});
        await new Promise((res) => setTimeout(res, 3000));
        dev.page = await dev.page.context().newPage();
        await dev.page.goto(url);
        return dev.page;
      },
    };
    return dev;
  }
  const { _android } = require('playwright-core');
  const [device] = await _android.devices();
  if (!device) throw new Error('no Android device found by adb');
  log('device', device.model(), device.serial());
  log('android', (await device.shell('getprop ro.build.version.release')).toString().trim(),
    'webview', (await device.shell('dumpsys package com.google.android.webview')).toString().match(/versionName=(\S+)/)?.[1] ?? '?');
  await device.installApk(fs.readFileSync(apk));
  log('installed', apk);
  await device.shell('logcat -c');
  // Stream the device log to a file on the host as well: if the emulator itself goes away, logcat -d can't be read.
  try {
    const lf = fs.openSync(`${out}/logcat-stream.txt`, 'w');
    require('child_process').spawn('adb', ['-s', device.serial(), 'logcat', '-v', 'time'], { stdio: ['ignore', lf, lf], detached: true }).unref();
  } catch (e) { log('no logcat stream:', e.message); }
  await device.shell(`am start -W -n ${PKG}/.MainActivity`);
  const webview = await device.webView({ pkg: PKG }, { timeout: 120000 });
  const page = await webview.page();
  const dev = {
    page,
    pid: webview.pid(),
    /** How often each app's "isn't responding" dialog has come up (clearDialogs). */
    hung: {},
    close: () => device.close(),
    // Back from a phone call (batch 8 step 7): HOME sends the app to the background as a player's call would; the
    // launcher intent brings the same activity back (singleTask), the WebView and its page still alive.
    background: async () => { await dev.clearDialogs(); await device.shell('input keyevent KEYCODE_HOME'); },
    // Android's back button (batch 9 step 8): the app's back handler (client/appback.ts) gets it. A system "isn't
    // responding" dialog over the app would take the key instead (run 50087896631, 17 Dec), so clear those first.
    pressBack: async () => { await dev.clearDialogs(); await device.shell('input keyevent KEYCODE_BACK'); },
    /**
     * Batch 11 step 3: on the slow CI emulator, other apps (Pixel Launcher, System UI) go "isn't responding" during the
     * first minutes after boot, and Android puts that dialog over our app. It takes the next key or tap, so a back press
     * meant for the game closed the dialog instead (17 Dec run 50087896631: shot 9-failed.png). Tap Wait on any such
     * dialog. If the same app's dialog comes back, Wait won't help: a launcher that is really stuck put it up again
     * ~5 s after every Wait for over 3 minutes (22 Dec run 51194921173), so tap Close app; Android starts the launcher
     * again when it is next needed. Never on our own app: if the game hangs, the check must fail. Returns how many it
     * answered.
     */
    clearDialogs: async () => {
      let n = 0;
      for (let k = 0; k < 4; k++) {
        await device.shell('uiautomator dump /sdcard/ui.xml');
        const xml = (await device.shell('cat /sdcard/ui.xml')).toString();
        const title = xml.match(/text="([^"]*isn(?:'|&apos;)t responding[^"]*)"/);
        if (!title) return n;
        const name = title[1].replace(/&apos;/g, "'");
        const again = (dev.hung[name] = (dev.hung[name] ?? 0) + 1) > 1 && !/^horders\b/i.test(name);
        const press = again ? 'Close app' : 'Wait';
        const btn = xml.match(new RegExp(`text="${press}"[^>]*?bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`));
        if (!btn) return n;
        const bx = (+btn[1] + +btn[3]) >> 1, by = (+btn[2] + +btn[4]) >> 1;
        log('system dialog over the app:', name, '- tapping', press, 'at', bx, by);
        await device.shell(`input tap ${bx} ${by}`);
        n++;
        await new Promise((res) => setTimeout(res, 2000));
      }
      return n;
    },
    // Which activity Android has in front, for the log: says whether HOME really put the app in the background.
    front: async () => (await device.shell('dumpsys activity activities')).toString().split('\n')
      .filter((l) => /ResumedActivity|mFocusedApp/.test(l)).map((l) => l.trim()).join(' | '),
    foreground: () => device.shell(`am start -W -n ${PKG}/.MainActivity`),
    // Force-stop kills the app's process with no pagehide (as Android does to a background app it needs memory from);
    // opening it again starts a new process, so a new WebView with a new pid, and a new page to drive.
    kill: async () => {
      await device.shell(`am force-stop ${PKG}`);
      await device.shell(`am start -W -n ${PKG}/.MainActivity`);
      const until = Date.now() + 180000;
      for (;;) {
        const wv = device.webViews().find((v) => v.pkg() === PKG && v.pid() !== dev.pid);
        if (wv) { dev.pid = wv.pid(); dev.page = await wv.page(); return dev.page; }
        if (Date.now() > until) throw new Error('no new WebView within 3 minutes of reopening the app');
        await new Promise((res) => setTimeout(res, 1000));
      }
    },
    // The device log, kept with the shots: it says why the app or its WebView went away (a crash, the renderer
    // killed for memory, a GPU fault) when the page closes under the script.
    logcat: async () => (await device.shell('logcat -d -v time')).toString(),
    // CDP mouse and touch input hangs in the emulator's WebView (26 Nov: page.click timed out on
    // "performing click action"), so tap the real screen through adb, the way a finger would.
    // The WebView's bounds on screen come from the Android view tree; the element's box is in CSS px.
    tapEl: async (sel) => {
      await dev.clearDialogs();
      // uiautomator dump, not device.info(), which needs Playwright's separate driver APK.
      // On the CI emulator a system dialog (26 Nov: package "android", over the app; likely a
      // "System UI isn't responding" prompt on a slow first boot) can cover the app, so answer
      // Wait on it and look again.
      let wv = null;
      for (let k = 0; k < 8 && !wv; k++) {
        await device.shell('uiautomator dump /sdcard/ui.xml');
        const xml = (await device.shell('cat /sdcard/ui.xml')).toString();
        const m = xml.match(/class="android\.webkit\.WebView"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
        if (m) { wv = { bounds: { x: +m[1], y: +m[2], width: m[3] - m[1], height: m[4] - m[2] } }; break; }
        const texts = [...xml.matchAll(/text="([^"]+)"/g)].map((t) => t[1]);
        log('no WebView on screen yet; texts:', JSON.stringify(texts));
        const btn = xml.match(/text="(Wait|OK|Close)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
        if (btn) {
          const bx = (+btn[2] + +btn[4]) >> 1, by = (+btn[3] + +btn[5]) >> 1;
          log('tapping system dialog button', btn[1], 'at', bx, by);
          await device.shell(`input tap ${bx} ${by}`);
        }
        await new Promise((res) => setTimeout(res, 3000));
      }
      if (!wv) throw new Error('no WebView in the view tree after 8 tries');
      const r = await dev.page.evaluate((q) => { const b = document.querySelector(q).getBoundingClientRect();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2, dpr: devicePixelRatio }; }, sel);
      const x = Math.round(wv.bounds.x + r.x * r.dpr), y = Math.round(wv.bounds.y + r.y * r.dpr);
      log('tap', sel, 'at', x, y, 'webview bounds', JSON.stringify(wv.bounds));
      await device.shell(`input tap ${x} ${y}`);
    },
    // The device screenshot shows the whole screen as a player sees it, WebGL included.
    shot: async (f) => fs.writeFileSync(f, await device.screenshot()),
  };
  return dev;
}

let dev = null;
const errors = [];
// Page errors fail the check; every page the script drives (a reopened app gives a new one) is watched.
const watch = (p) => {
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  p.on('close', () => log('the page closed'));
};
// What the page shows, for the log when a wait fails: which screens are up and whether a run is ticking.
const pageState = (page) => page.evaluate(() => {
  const vis = (id) => { const e = document.getElementById(id); return !!e && !e.hidden && !!e.offsetParent; };
  const sc = window.__ember?.scene?.();
  return { wake: document.querySelector('#wake')?.dataset.step, wakeShown: vis('wake'), title: vis('title'), end: vis('end'),
    scene: sc ? (sc.constructor?.name ?? 'scene') : null, tick: sc?.world?.tick ?? null, look3d: window.__ember?.look3d?.() ?? null,
    shown: [...document.querySelectorAll('body > *')].filter((e) => !e.hidden && e.offsetParent).map((e) => e.id || e.className).slice(0, 12) };
}).catch((x) => 'no state: ' + x.message);
// Batch 8 step 7, "back from a phone call". Both halves leave the delve running under the autopilot at warp 10.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
// A page in the background may have its timers stopped, so a read there gets a time limit instead of hanging the script.
const within = (p, ms) => Promise.race([p, sleep(ms).then(() => 'no answer in ' + ms + ' ms')]);
const runState = (p) => p.evaluate(() => { const sc = window.__ember?.scene?.(), w = sc?.world;
  const pause = document.getElementById('pause');
  return { vis: document.visibilityState, tick: w?.tick ?? null, state: w?.state ?? null, t: w ? Math.round(w.time) : null,
    paused: !!sc?.paused, pauseMenu: !!pause && !pause.hidden, wake: !document.querySelector('#wake')?.hidden,
    saved: (() => { try { const r = JSON.parse(localStorage.getItem('horders.resume.v1') || 'null'); return r && { tick: r.check.tick, ops: r.ops.length }; } catch { return null; } })() };
});
/**
 * Batch 11 step 3: what the 3D look costs on this device. Graphics setting, whether Auto has dropped to Light (body.saver),
 * the WebGL renderer (software on the emulator), the render scale, and frames drawn over `ms` of wall time (median gap).
 */
const gfxState = (p, ms = 3000) => within(p.evaluate((ms) => new Promise((res) => {
  let gl = null; try { gl = document.createElement('canvas').getContext('webgl2'); } catch { /* none */ }
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER) ?? null;
  let setting = null; try { setting = JSON.parse(localStorage.getItem('horders.display.v1') || 'null')?.graphics ?? null; } catch { /* none */ }
  const ts = []; const t0 = performance.now();
  const tick = (t) => { ts.push(t); if (t - t0 < ms) requestAnimationFrame(tick); else done(); };
  const done = () => { const g = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
    res({ setting, light: document.body.classList.contains('saver'), dpr: getComputedStyle(document.documentElement).getPropertyValue('--dpr').trim(),
      renderer, frames: ts.length, medianMs: g.length ? Math.round(g[g.length >> 1]) : null, worstMs: g.length ? Math.round(g[g.length - 1]) : null }); };
  requestAnimationFrame(tick);
}), ms), ms + 30000);
/** Wait until the game has played to game time `t` (s) or ended. */
async function playUntil(page, t) {
  for (;;) {
    const s = await runState(page);
    if (s.state === 'ended' || s.t >= t) return s;
    await sleep(1000);
  }
}
/** Tap Resume in the pause menu (a real tap through adb on the phone) and check the delve plays on from `tick`. */
async function tapResume(page, tick, what) {
  await dev.tapEl('#resumeBtn');
  await page.waitForFunction((k) => { const sc = window.__ember.scene(); return !sc.paused && sc.world.tick > k; }, tick, { timeout: 120000 })
    .catch(() => { throw new Error(`${what}: the delve did not play on after Resume`); });
  log(what, 'plays on after Resume', JSON.stringify(await runState(page)));
}
async function backFromACall() {
  let page = dev.page;
  // At real speed while checking, so the short opening delve doesn't end first (the autopilot keeps playing).
  await page.evaluate(() => { window.__ember.scene().warp = 1; });
  // 1. HOME mid-delve, 30 s away, back. The page lives on; the delve must be paused at the tick it was hidden on.
  let s = await playUntil(page, 20);
  if (s.state === 'ended') throw new Error('the delve ended before the background check');
  log('home: before', JSON.stringify(s));
  await dev.background();
  // Android's WebView keeps the page "visible" in the background (16 Dec run 49889893170), so the app's own
  // onPause event pauses the delve there (MainActivity.java); wait for the pause, not for visibilityState.
  // Poll on a timer, not on animation frames: a page in the background draws no frames, so a frame-polled wait can miss a
  // pause that already happened (main runs 50094524742 and 50094534657, 17 Dec: timed out, then read paused: true).
  const gone = await page.waitForFunction(() => window.__ember.scene()?.paused, null, { timeout: 30000, polling: 1000 }).then(() => true, () => false);
  log('home: in front', await dev.front());
  if (!gone) {
    // Say what the page did instead: still visible, and did the game go on ticking while the app was away?
    log('home: not paused', JSON.stringify(await within(runState(page), 10000)));
    await dev.shot(`${out}/2a-home-not-paused.png`);
    throw new Error('home: the delve did not pause when the app went to the background');
  }
  const hidden = await runState(page);
  log('home: away', JSON.stringify(hidden));
  if (!hidden.saved || hidden.saved.tick !== hidden.tick) throw new Error('home: the delve was not saved as the app went to the background');
  await sleep(30000);
  log('home: after 30 s away', JSON.stringify(await within(runState(page), 10000)));
  await dev.foreground();
  await page.waitForFunction(() => document.visibilityState === 'visible', null, { timeout: 60000 })
    .catch(() => { throw new Error('home: the page did not show again after reopening the app'); });
  await sleep(3000);
  log('home: in front', await dev.front());
  const back = await runState(page);
  log('home: back', JSON.stringify(back));
  await dev.shot(`${out}/2b-back-paused.png`);
  if (!back.paused || !back.pauseMenu) throw new Error('home: the delve is not paused (with its pause menu) after coming back');
  if (back.tick !== hidden.tick) throw new Error(`home: the delve moved while away (tick ${hidden.tick} -> ${back.tick})`);
  await tapResume(page, back.tick, 'home:');

  // 2. Force-stop mid-delve and reopen. The delve must come back from its saved input log (client/resume.ts), paused,
  // at or past the last save (saved every 5 s and on the way to the background; a kill gets no pagehide).
  s = await playUntil(page, Math.max(40, (s.t ?? 0) + 15));
  if (s.state === 'ended') throw new Error('the delve ended before the force-stop check');
  await sleep(6000);
  const before = await runState(page);
  log('kill: before', JSON.stringify(before));
  log('kill: graphics before', JSON.stringify(await gfxState(page)));
  if (!before.saved || before.state === 'ended') throw new Error('kill: no saved delve on the device before the force-stop');
  page = await dev.kill();
  watch(page);
  log('kill: reopened', page.url());
  // The reopen is a full cold start on the software GPU: on main run 50009116373 (17 Dec) the game's page took over
  // 120 s to come up after the kill, and 47 s later it was there with the delve at its saved tick.
  const reopenAt = Date.now();
  await page.waitForFunction(() => !!window.__ember, null, { timeout: 8 * 60 * 1000 });
  log('kill: game script up', Math.round((Date.now() - reopenAt) / 1000), 's after the reopen');
  // The replay and the 3D load take minutes on this emulator's software GPU (a cold start's first tick was ~290 s).
  const until = Date.now() + 8 * 60 * 1000;
  let said = 0;
  for (;;) {
    const r = await runState(page).catch((x) => ({ err: x.message }));
    if (r.tick > 0 && r.paused) break;
    // Where the reopen spends its time (batch 11 step 3): one line every ~20 s.
    if (Date.now() - said > 20000) { said = Date.now(); log('kill: waiting', Math.round((Date.now() - reopenAt) / 1000), 's', JSON.stringify(r), JSON.stringify(await pageState(page))); }
    if (r.wake || (r.state === null && r.saved === null)) throw new Error('kill: the app opened without the delve (save dropped): ' + JSON.stringify(r));
    if (Date.now() > until) throw new Error('kill: the delve did not come back within 8 minutes: ' + JSON.stringify(r));
    await sleep(5000);
  }
  // The 3D view may still be drawing its first frame behind "Picking up your delve".
  await page.waitForFunction(() => document.getElementById('hd2dLoad')?.hidden !== false, null, { timeout: 8 * 60 * 1000 }).catch(() => log('kill: loading screen still up'));
  await sleep(2000);
  const again = await runState(page);
  log('kill: resumed', Math.round((Date.now() - reopenAt) / 1000), 's after the reopen', JSON.stringify(again));
  log('kill: resumed 3D', JSON.stringify(await page.evaluate(() => window.__ember.scene()?.hd2dTimes ?? null)), JSON.stringify(await gfxState(page)));
  await dev.shot(`${out}/2c-resumed-paused.png`);
  if (!again.paused || !again.pauseMenu) throw new Error('kill: the resumed delve is not paused with its pause menu');
  if (again.tick < before.saved.tick) throw new Error(`kill: resumed at tick ${again.tick}, before the last save's ${before.saved.tick}`);
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 1; });
  await tapResume(page, again.tick, 'kill:');
  await page.evaluate(() => { window.__ember.scene().warp = 10; });
  log('OK: back from a phone call (HOME 30 s, then force-stop) resumed the delve paused both times');
}

/** Batch 9 step 8: back on the first screen asks before leaving (a sheet); back again closes the ask; the app stays. */
async function backInASheet(page) {
  const shown = () => page.evaluate(() => { const s = document.getElementById('sheet');
    return { sheet: !s.hidden, title: document.getElementById('sheetTitle').textContent, wake: !document.querySelector('#wake')?.hidden }; });
  await dev.pressBack();
  const asked = (ms) => page.waitForFunction(() => !document.getElementById('sheet').hidden, null, { timeout: ms }).then(() => true, () => false);
  // A system dialog that came up after the press took the key (PR #1345's run: Pixel Launcher went "isn't responding"
  // three times in a minute): answer it and press again, a few times, each logged by clearDialogs.
  let ok = await asked(30000);
  for (let k = 0; !ok && k < 4 && await dev.clearDialogs(); k++) { await dev.pressBack(); ok = await asked(15000); }
  if (!ok) throw new Error('back: the first back did not open the leave ask (the app may have closed)');
  const a = await shown();
  log('back: first screen', JSON.stringify(a));
  await dev.shot(`${out}/1a-back-asks.png`);
  if (a.title !== 'Leave the game?') throw new Error(`back: the sheet says "${a.title}", not the leave ask`);
  await dev.pressBack();
  const closed = (ms) => page.waitForFunction(() => document.getElementById('sheet').hidden, null, { timeout: ms }).then(() => true, () => false);
  // As above: only a press that a system dialog took is pressed again (22 Dec run 51194921173 lost this one).
  ok = await closed(30000);
  for (let k = 0; !ok && k < 4 && await dev.clearDialogs(); k++) { ok = await closed(2000); if (!ok) { await dev.pressBack(); ok = await closed(15000); } }
  if (!ok) throw new Error('back: back in the leave ask did not close it');
  log('back: in the sheet closed it, app still up', JSON.stringify(await shown()), dev.pid ? `pid ${dev.pid}` : '');
}
/** Batch 9 step 8: back mid-delve pauses it (never closes the app); Resume plays on. */
async function backInDelve() {
  const page = dev.page;
  await page.evaluate(() => { window.__ember.scene().warp = 1; });
  const s = await playUntil(page, 50);
  if (s.state === 'ended') throw new Error('the delve ended before the back check');
  await dev.pressBack();
  await page.waitForFunction(() => window.__ember.scene()?.paused && !document.getElementById('pause').hidden, null, { timeout: 30000 })
    .catch(() => { throw new Error('back: back in the delve did not pause it'); });
  await sleep(1500);
  const p = await runState(page);
  log('back: in the delve', JSON.stringify(p));
  await dev.shot(`${out}/2d-back-paused.png`);
  if (p.state === 'ended') throw new Error('back: the delve ended on back');
  await tapResume(page, p.tick, 'back:');
  await page.evaluate(() => { window.__ember.scene().warp = 10; });
  log('OK: back pauses the delve and the app stays');
}

(async () => {
  dev = await openPage();
  const { close, shot, tapEl } = dev;
  let page = dev.page;
  watch(page);
  log('url', page.url());
  await page.waitForFunction(() => !!window.__ember, null, { timeout: 120000 });
  const info = await page.evaluate(() => ({ ua: navigator.userAgent, w: innerWidth, h: innerHeight, dpr: devicePixelRatio,
    webgl: !!document.createElement('canvas').getContext('webgl2') }));
  log('page', JSON.stringify(info));
  // A fresh install has never delved, so it opens on the wake screen (client/opening.ts, since 27 Nov), not the hub:
  // one tap, then the two Hearthkeeper lines move on by themselves and the opening run starts. A save that has
  // delved opens on the hub, where Delve starts the run.
  await page.waitForFunction(() => !document.querySelector('#wake')?.hidden || !!document.querySelector('#startBtn')?.offsetParent,
    null, { timeout: 60000 });
  // Batch 11 step 3: a freshly booted emulator's own apps (Pixel Launcher) go "isn't responding" for the first minute or
  // two and their dialog takes keys meant for the game. Wait until none has shown for 20 s (at most 3 minutes).
  for (let quiet = Date.now(), until = Date.now() + 180000; Date.now() - quiet < 20000 && Date.now() < until;) {
    if (await dev.clearDialogs()) quiet = Date.now();
    await sleep(5000);
  }
  const wake = await page.evaluate(() => !document.querySelector('#wake')?.hidden);
  await page.waitForTimeout(1500);
  await shot(`${out}/1-${wake ? 'wake' : 'hub'}.png`);
  await backInASheet(page);
  await tapEl(wake ? '#wake' : '#startBtn');
  for (let k = 0; ; k++) {
    const ok = await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 15000 }).then(() => true, () => false);
    if (ok) break;
    log('no run yet', JSON.stringify(await pageState(page)));
    if (k === 1) await shot(`${out}/1b-waiting.png`);
    if (k >= 7) throw new Error('the run did not start within 2 minutes of the tap');
  }
  // Batch 8 step 2a (cold start): this emulator's numbers, page load to the run's first tick, the run's 3D build and
  // first frame, and the title's 3D warm-up (null when the run started before it drew). Software GPU: report only.
  log('coldstart', JSON.stringify(await page.evaluate(() => { const sc = window.__ember.scene();
    return { firstTickMs: Math.round(performance.now()), run3d: sc.hd2dTimes ?? null, warm3d: window.__ember.warm3d?.() ?? null }; })));
  await page.waitForTimeout(3000);
  await shot(`${out}/2-delve.png`);
  const st = () => page.evaluate(() => { const w = window.__ember.scene().world;
    return { t: Math.round(w.time), state: w.state, lvl: w.player.level, hp: Math.round(w.player.hp), kills: w.kills, dungeon: w.dungeonId }; });
  log('start', JSON.stringify(await st()), '3D look:', await page.evaluate(() => window.__ember.look3d()));
  log('graphics at start', JSON.stringify(await gfxState(page)));
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 10; });
  await backFromACall();
  await backInDelve();
  page = dev.page;
  // Never the live world boss: a check's hero is not a player (tests/live-server.test.ts). The app's own WebView can't
  // have its requests stubbed from the start like a desktop page, so the one call that strikes is taken out here.
  await page.evaluate(() => { window.__ember.cloud.strike = async () => null; });
  let midShot = false;
  const deadline = Date.now() + 20 * 60 * 1000;
  let s = await st();
  for (let k = 0; s.state !== 'ended' && Date.now() < deadline; k++) {
    await page.waitForTimeout(2000);
    s = await st();
    if (k % 15 === 0) log('run', JSON.stringify(s));
    if (!midShot && s.t >= 120) { midShot = true; await shot(`${out}/3-mid.png`); }
  }
  if (s.state !== 'ended') throw new Error('the delve did not end within 20 minutes: ' + JSON.stringify(s));
  const sum = await page.evaluate(() => window.__ember.scene().world.summary());
  log('ended', JSON.stringify({ victory: sum.victory, time: Math.round(sum.time), kills: sum.kills, level: sum.level, fights: sum.fightsCleared }));
  await page.locator('#end').waitFor({ state: 'visible', timeout: 30000 });
  await page.waitForTimeout(1500);
  await shot(`${out}/4-end.png`);
  log(errors.length ? 'page errors:\n' + errors.join('\n') : 'no page errors');
  await close();
  if (sum.kills <= 0) throw new Error('the delve ended with no kills');
  if (errors.some((e) => e.startsWith('pageerror'))) throw new Error('the page threw during the delve');
  log('OK: played a delve in the app');
})().catch(async (e) => {
  console.error(e);
  if (dev) {
    log('state at failure', JSON.stringify(await pageState(dev.page)));
    await dev.shot(`${out}/9-failed.png`).catch(() => {});
  }
  if (errors.length) console.error('page errors and console errors:\n' + errors.slice(-40).join('\n'));
  // Keep the device log for the artifact, and print the lines that say what killed the app or its WebView.
  const lc = dev ? await dev.logcat().catch((x) => 'logcat failed: ' + x.message) : '';
  if (lc && lc.split('\n').length < 5 && fs.existsSync(`${out}/logcat-stream.txt`)) {
    const tail = fs.readFileSync(`${out}/logcat-stream.txt`, 'utf8').split('\n').filter((l) => !/willReadFrequently/.test(l)).slice(-80);
    console.error('the device is gone; last lines of the streamed logcat:\n' + tail.join('\n'));
  }
  if (lc) {
    fs.writeFileSync(`${out}/logcat.txt`, lc);
    const hits = lc.split('\n').filter((l) => /FATAL|AndroidRuntime|crash|Crash|SIGSEGV|SIGABRT|signal \d|lowmemorykiller|Low on memory|died|Killing|renderer|Render process|OutOfMemory|tombstone|ActivityManager: (Process|Start)/.test(l));
    console.error(`logcat (${lc.split('\n').length} lines, ${out}/logcat.txt), lines that matter:\n` + hits.slice(-120).join('\n'));
  }
  process.exit(1);
});
