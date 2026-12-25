// Runs any browser check (tools/*.cjs) in Safari's engine instead of Chromium (batch 20 step 8). Do it before each publish:
// Chromium misses Safari-only errors (17 Dec: requestIdleCallback; 25 Dec: no 'change' event after a touch on a slider).
//   PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb npx playwright install --with-deps webkit      (once per machine)
//   npm run build && PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb node -r ./tools/webkit.cjs tools/<check>.cjs <outDir>
// It is WebKit on Linux, not a real iPhone: no Safari toolbar, no audio session, a software GPU.
// Two WebKit messages are not the game failing, and are printed as notes instead of page errors: "ResizeObserver loop"
// (client/telemetry.ts ignores it too) and "due to access control checks", a check's own fake backend refusing a fetch.
const Module = require('node:module');
const load = Module._load;
const NOISE = /^ResizeObserver loop|due to access control checks/;

const quiet = (page) => {
  const on = page.on.bind(page);
  page.on = (ev, fn) => on(ev, ev === 'pageerror' ? (e) => (NOISE.test(e.message) ? console.log('note:', e.message) : fn(e)) : fn);
  return page;
};
const wrap = (webkit) => ({
  name: () => 'webkit',
  async launch(opts = {}) {
    const { args, executablePath, channel, ...rest } = opts; // Chromium's own switches
    const browser = await webkit.launch(rest);
    console.log(`engine: WebKit ${browser.version()}`);
    const newContext = browser.newContext.bind(browser), newPage = browser.newPage.bind(browser);
    browser.newContext = async (o) => {
      const ctx = await newContext(o), page = ctx.newPage.bind(ctx);
      ctx.newPage = async () => quiet(await page());
      return ctx;
    };
    browser.newPage = async (o) => quiet(await newPage(o));
    return browser;
  },
});

Module._load = function (request, ...rest) {
  const m = load.call(this, request, ...rest);
  return request === 'playwright' ? { ...m, chromium: wrap(m.webkit) } : m;
};
