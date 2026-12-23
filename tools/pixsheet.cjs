// Every hand-pixeled icon (client/pixicons.ts) at 16 and 32 px in the colour the game gives it, on one contact sheet.
// Read from the source through Vite, so the sheet can't drift from the game. No network.
//   node tools/pixsheet.cjs <out.png>
const { chromium } = require('playwright');
const { createServer } = require('vite');
const path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/pixicons.png');

(async () => {
  const vite = await createServer({ server: { middlewareMode: true, watch: null }, appType: 'custom', logLevel: 'error' });
  const { pix, gridSvg } = await vite.ssrLoadModule('/pixicons.ts');
  const I = await vite.ssrLoadModule('/icons.ts');
  const { ICONS, IPAL } = await vite.ssrLoadModule('/winflow.ts');
  const { PING_ICON } = await vite.ssrLoadModule('/botpings.ts');
  await vite.close();
  const of = (m, color) => Object.entries(m).map(([k, v]) => (typeof v === 'string' ? [k, v, color] : [k, v.px, v.color]));
  const groups = {
    Omens: of(I.OMEN_ICON), Heats: of(I.HEAT_ICON), Classes: of(I.CLASS_ICON), 'Named foes': of(I.AFFIX_ICON),
    'Arena events, waves, stirs': [...of(I.EVENT_ICON), ...of(I.WAVE_ICON), ...of(I.STIR_ICON), ['boss version', I.BOSS_VERSION_ICON.px, I.BOSS_VERSION_ICON.color]],
    Sets: of(I.SET_ICON, I.SET_COLOR), Mythics: of(I.MYTHIC_ICON, '#ffc861'), 'Weapon effects': of(I.WEAPON_FX_ICON, '#ff8a3d'),
    Medals: of(I.ACHIEVEMENT_ICON), 'Talent branches': of(I.BRANCH_ICON, '#ff9b4a'), 'Bot pings': of(PING_ICON),
    'Item slots (the win screen\'s pieces)': ['weapon', 'head', 'chest', 'hands', 'ring', 'trinket'].map((s) => [s, null, '#fff', ICONS[s]]),
    'Menus and marks': ['book', 'medal', 'pack', 'party', 'gear', 'bolt', 'bot', 'botBadge', 'partyBadge'].map((k) => [k, k, '#ddb255']),
  };
  const svg = (e, s) => (e[3] ? gridSvg(e[3], s, IPAL, false) : pix(e[1], s));
  const html = Object.entries(groups).map(([g, es]) => `<h2>${g}</h2><div>${es.map((e) => `<figure style="color:${e[2]}">${svg(e, 32)}${svg(e, 16)}<figcaption>${e[0]}</figcaption></figure>`).join('')}</div>`).join('');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 2 });
  await p.setContent(`<style>body{margin:0;padding:12px 16px;background:#2a2023;color:#efe5d6;font:11px sans-serif}h2{font-size:13px;margin:12px 0 4px}div{display:flex;flex-wrap:wrap;gap:6px}figure{margin:0;width:92px;text-align:center}svg{margin:0 3px;vertical-align:bottom}figcaption{color:#cbbfb2;font-size:10px;overflow-wrap:anywhere}</style>${html}`);
  await p.screenshot({ path: out, fullPage: true });
  await b.close();
  console.log(out);
})().catch((e) => { console.error(e); process.exit(1); });
