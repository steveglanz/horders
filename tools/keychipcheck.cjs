// Batch 7 fix step 9a: on the Delve sheet, every prep chip (Key, Notice Board, Omens, Dares...) must be tappable,
// never under the sticky Delve button. For each phone size: open the sheet on an hour-10 save, scroll each chip into
// view the way a thumb would (nearest edge), and check the element at its centre is the chip itself.
//
//   npm run build && node tools/keychipcheck.cjs [--hero <file>]   (default tools/heroes/hero-h10-keys.json)
// Exit 1 on any miss. Uses tools/playdriver.cjs (fake backend, 2D).
const { execFileSync } = require('child_process');
const path = require('path');
const hero = (() => { const i = process.argv.indexOf('--hero'); return i > 0 ? process.argv[i + 1] : 'tools/heroes/hero-h10-keys.json'; })();
const port = '7833';
const drive = (...a) => JSON.parse(execFileSync('node', [path.join(__dirname, 'playdriver.cjs'), ...a, '--port', port], { encoding: 'utf8', maxBuffer: 1 << 24 }));
const probe = `(() => {
  const chips = [...document.querySelectorAll('#tiers .prep-chip')];
  return JSON.stringify(chips.map((c) => {
    c.scrollIntoView({ block: 'nearest' });
    const b = c.getBoundingClientRect();
    const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    return { chip: c.textContent.trim(), ok: !!e && c.contains(e), hit: e ? (e.id || e.className || e.tagName) : null };
  }));
})()`;
let bad = 0;
for (const view of ['p320', 'p390', 'phone']) {
  drive('start', '--view', view, '--hero', hero, '--2d', '--out', `tools/shots/keychip-${view}`);
  try {
    drive('tap', 'css:#placePill');
    let rows = drive('eval', probe).result;
    while (typeof rows === 'string') rows = JSON.parse(rows);
    if (!rows.some((r) => /Key/.test(r.chip))) { console.log(`${view}: no Key chip (is the save past Keys?)`); bad++; }
    for (const r of rows) {
      console.log(`${view}: ${r.ok ? 'ok  ' : 'MISS'} ${r.chip}${r.ok ? '' : ` (tap lands on ${r.hit})`}`);
      if (!r.ok) bad++;
    }
  } finally { drive('stop'); }
}
console.log(bad ? `FAIL: ${bad} chip(s) not tappable` : 'PASS: every chip tappable at 320x568, 390x844, 430x932');
process.exit(bad ? 1 : 0);
