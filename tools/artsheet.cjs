// Renders every procedural texture onto one contact sheet for art review.
// Usage: npm run build && node tools/artsheet.cjs [out.png]
// KEYS=a,b limits the sheet to those textures; ZOOM=3 draws each one 3x bigger.
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || 'tools/shots/artsheet.png';
const zoom = Number(process.env.ZOOM) || 1;
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  // Never the live game server: a check's hero is not a player (tests/live-server.test.ts).
  await page.route('https://*.supabase.co/**', (r) => r.abort());
  // A hero past the opening, else the first-ever delve's "Tap to wake" screen covers the Delve button.
  const hero = require('fs').readFileSync(path.resolve(__dirname, 'heroes/hero-t8.json'), 'utf8');
  await page.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), hero);
  await page.goto('file://' + path.resolve('dist/index.html') + '?seed=1&god=1');
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene() && window.__ember.scene().textures.exists('player'));
  const only = process.env.KEYS ? process.env.KEYS.split(',') : null;
  const imgs = await page.evaluate((only) => {
    const tm = window.__ember.scene().textures;
    const keys = only || ['slagCrone', 'lensbearer', 'shade', 'brandkeeper', 'twinLamp', 'lensmother', 'pillar', 'player', 'duskblade', 'lumen', 'bulwark', 'gate', 'portal', 'ashling', 'cinderhound', 'husk', 'cinderBrute', 'ashmaw', 'acolyte', 'kilnMother', 'glassWarden', 'emberTwin', 'emberTwinB', 'sluiceCrawler', 'maelra', 'vent', 'steam', 'water', 'rift', 'vein', 'loot', 'gem', 'bolt', 'hitstar', 'puff', 'ring', 'ground'];
    return keys.filter((k) => tm.exists(k)).map((k) => ({ k, src: tm.get(k).getSourceImage().toDataURL() }));
  }, only);
  const html = `<body style="margin:0;background:#18100e;color:#d9c3b0;font:12px system-ui;padding:16px;display:flex;flex-wrap:wrap;gap:18px;align-items:flex-end">${imgs
    .map((i) => `<figure style="margin:0;text-align:center"><img src="${i.src}" style="image-rendering:auto;zoom:${zoom};max-width:${(i.k === 'ground' ? 256 : 1240) / zoom}px"><figcaption>${i.k}</figcaption></figure>`)
    .join('')}</body>`;
  const p2 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p2.setContent(html);
  await p2.screenshot({ path: out, fullPage: true });
  await browser.close();
  console.log('wrote', out);
})();
