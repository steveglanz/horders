// Batch 18 step 8: the reward screen (client/winflow.ts) and YOU FELL (client/lossflow.ts), mounted by themselves with made-up
// results, so every chest and every kind of piece shows in seconds: the splash, each chest shut and open, a loss to a
// fire, a loss to water, and a won room's prize.
// Checks on every size: no scroll in any state, the shut chest and its line on the screen, the picture painted from edge
// to edge, the ways on on the screen once open, and no page error. winflowcheck.cjs and lossflowcheck.cjs play the real game.
// Usage: node tools/rewardscreen18s8.cjs <outDir>   (VPS=390x844,393x690 KINDS=wooden,iron,gilded,hoard,embers,fire,water,prize DSF=2 SRC=another checkout)
const { chromium } = require('playwright');
const esbuild = require('esbuild'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/rewardscreen18s8');
fs.mkdirSync(out, { recursive: true });
const src = path.resolve(process.env.SRC || path.join(__dirname, '..'));
const VPS = (process.env.VPS || '390x844,396x740,393x690,375x667,375x553,320x568,844x390,568x320,1280x800').split(',');
const KINDS = (process.env.KINDS || 'wooden,iron,gilded,hoard,embers,fire,water,prize').split(',');
const PIECES = { wooden: ['uncommon', 'Brick Ring', 'ring'], iron: ['rare', "The Sweep's Helm", 'head'], gilded: ['epic', 'Cinder Coat', 'chest'], hoard: ['legendary', "The Taster's Ring", 'ring'] };
const code = `
import './client/lettering.css'; import './client/clay.css';
import { showWinFlow, hideWinFlow } from './client/winflow'; import { showEndCard, showLossFlow, hideLossFlow } from './client/lossflow';
const PIECES = ${JSON.stringify(PIECES)};
// A plain figure with a glowing crack: these layers only need something to stand there.
const body = (w, h, col) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(w * 0.2, 0, w * 0.6, h); g.fillRect(0, h * 0.3, w, h * 0.4); g.fillStyle = '#ff9440'; g.fillRect(w >> 1, h * 0.35, 2, h * 0.3); return c; };
window.win = (look) => { hideLossFlow(); const p = PIECES[look];
  const it = p && { id: 'a', name: p[1], slot: p[2], rarity: p[0], ilvl: 12, stats: { damage: 8 }, affixes: [] };
  const world = { dungeonDef: { boss: 'maelra' }, summary: () => ({ time: 251, kills: 64, damageDealt: 48211 }) };
  showWinFlow({ world, look: p ? look : 'wooden', boss: body(70, 80, '#8a4a30'), heroArt: body(26, 40, '#a03a2d'), rewards: { items: it ? [it] : [], treasures: [], embersGained: 42, heroXp: 310, chest: it && { kind: look, items: [it] } } }); };
window.lose = (cause) => { hideWinFlow(); showLossFlow({ title: 'You fell', sub: 'So close. The Kiln Mother still stands.', blow: '', lines: ['Level 6: a new Spark'], embers: 31, pieces: '1 piece', better: 0, cause, heroArt: body(26, 40, '#a03a2d'), lay: true }); };
window.prize = () => { hideWinFlow(); showEndCard({ title: 'Room won', won: true, prize: { icon: 'ring', color: '#b06ee8' }, heroArt: body(26, 40, '#a03a2d'), view: { word: ['ROOM WON'], head: 'Epic ring', lead: 'The Ash Band', rows: [] } }); };
`;
const bundle = esbuild.buildSync({ stdin: { contents: code, resolveDir: src, loader: 'ts' }, bundle: true, write: false, format: 'iife', outfile: '/x/a.js', loader: { '.woff2': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl' } }).outputFiles;
const js = bundle.find((f) => f.path.endsWith('.js')).text, css = bundle.find((f) => f.path.endsWith('.css')).text;
const page0 = `<!doctype html><meta name="viewport" content="width=device-width"><style>*{box-sizing:border-box}body{margin:0;background:#3a2018}</style><style>${css}</style>
<div id="game"></div><div id="end"><div class="end-foot"><button id="againBtn">Delve again</button><button id="menuBtn">Back to town</button><button id="lowerBtn" hidden>Try tier 2</button></div></div>`;
let bad = 0, seen = 0;
(async () => {
  const b = await chromium.launch();
  const jobs = VPS.flatMap((v) => KINDS.map((k) => [v, k]));
  const look = (page, root) => page.evaluate((root) => {
    const r = document.querySelector(root), cv = r.querySelector('canvas'), box = (e) => e.getBoundingClientRect(), f = [];
    if (r.scrollHeight > r.clientHeight + 1) f.push(`scrolls ${r.scrollHeight - r.clientHeight} px`);
    const a = box(cv);
    if (a.top < -1 || a.bottom > innerHeight + 1 || a.left < -1 || a.right > innerWidth + 1) f.push('the picture runs off the screen');
    for (const e of r.querySelectorAll('.wf-hint, .wf-go, .wf-back, .wf-more, .lf-go, .lf-back')) if (e.checkVisibility({ visibilityProperty: true })) { const q = box(e); if (q.bottom > innerHeight + 1 || q.top < 0) f.push(`off the screen: ${e.className}`); if (q.top < a.bottom - 1 && innerHeight > innerWidth) f.push(`on the picture: ${e.className}`); }
    return f;
  }, root);
  const say = async (page, name, root, shot = true) => {
    const f = [...await look(page, root), ...page.errs]; seen++; if (f.length) bad++;
    console.log(`${f.length ? 'FAIL' : 'ok  '} ${name}${f.length ? `: ${f.join('; ')}` : ''}`);
    if (shot) await page.screenshot({ path: `${out}/${name}.png` });
  };
  await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) {
    const [v, k] = j, [w, h] = v.split('x').map(Number);
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1) });
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', (e) => page.errs.push(e.message));
    await page.setContent(page0); await page.addScriptTag({ content: js }); await page.evaluate(() => document.fonts.ready);
    if (k === 'fire' || k === 'water') { await page.evaluate((c) => window.lose(c), k === 'water' ? 'Rising water' : 'Fire'); await page.waitForTimeout(1500); await say(page, `${v}-${k}`, '#lossflow'); }
    else if (k === 'prize') { await page.evaluate(() => window.prize()); await page.waitForTimeout(1500); await say(page, `${v}-${k}`, '#lossflow'); }
    else {
      await page.evaluate((l) => window.win(l), k); await page.waitForTimeout(700);
      await say(page, `${v}-${k}-splash`, '#winflow', k === 'wooden');
      // A tap on the splash, unless it moved on by itself meanwhile.
      await page.evaluate(() => { const e = document.querySelector('.wf-splash'); if (!e.hidden) e.click(); }); await page.waitForTimeout(750);
      await say(page, `${v}-${k}-shut`, '#winflow');
      await page.click('#winflow .wf-chest');
      await page.waitForTimeout(k === 'gilded' || k === 'hoard' ? 950 : 290);
      await page.screenshot({ path: `${out}/${v}-${k}-burst.png` });
      await page.waitForTimeout(2300);
      await say(page, `${v}-${k}-open`, '#winflow');
    }
    await ctx.close();
  } }));
  await b.close();
  console.log(bad ? `${bad} FAILED of ${seen}` : `ALL PASS (${seen} pictures)`);
  process.exit(bad ? 1 : 0);
})();
