const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const out = process.argv[2];
  for (const [s, w, h, dpr] of [['home',390,844,2],['full',390,844,2],['sheet',390,844,2],['full',320,568,2],['home',320,568,2]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
    const errs=[];p.on('pageerror',e=>errs.push(e.message));
    await p.goto('file://' + __dirname + '/mock.html?s=' + s);
    await p.waitForTimeout(200);
    await p.screenshot({ path: `${out}/town-${s}-${w}x${h}.png` });
    console.log(s, w, h, errs.join(';') || 'ok');
    await p.close();
  }
  await b.close();
})();
