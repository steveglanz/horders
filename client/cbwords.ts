// Batch 16 step 5zzd (5zza panel, small phone with Colour-blind on: "the words say red when the rings are magenta").
// The colour-blind palette (settings.ts palette()) draws danger marks in the Okabe-Ito reddish purple, so with it on
// every on-screen line that names a red mark says "pink" instead. One pass over the page's text, not a second copy of
// every line: the lines are written in many places (coach, banners, buff chips, room tips, Omen text).

/** "red mark", "Red on the floor", "Roll through the red!": red as the danger colour, not in other words. */
const RED = /\b([Rr])ed\b(?=( on the floor| ground\b| hits?\b| marks?\b| rings?\b| lines?\b| lanes?\b| circles?\b| cones?\b| zones?\b| dash(es)?\b|!))/g;

/** The words with the colour-blind palette's danger colour in place of red. Pure, so tests/cbwords.test.ts checks it. */
export function cbWords(text: string): string {
  return text.replace(RED, (_m, r: string) => (r === 'R' ? 'Pink' : 'pink'));
}

let observer: MutationObserver | undefined;

/**
 * Batch 16 step 5zzzl (small phone: "step aside on a pink li..."): the words as they will read. Whatever measures a line
 * to fit it asks this first: "pink" is wider than "red", and the pass below comes only after the fitting.
 */
export function asShown(text: string): string {
  return observer ? cbWords(text) : text;
}

function fixNode(n: Node): void {
  if (n.nodeType === Node.TEXT_NODE) {
    const t = n.nodeValue ?? '';
    if (t.includes('ed')) { const f = cbWords(t); if (f !== t) n.nodeValue = f; }
    return;
  }
  if (n.nodeType !== Node.ELEMENT_NODE) return;
  const el = n as Element;
  if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return;
  // Tooltips and labels read from attributes too.
  for (const a of ['title', 'aria-label', 'data-tip']) {
    const v = el.getAttribute(a);
    if (v && v.includes('ed')) { const f = cbWords(v); if (f !== v) el.setAttribute(a, f); }
  }
  for (const c of Array.from(el.childNodes)) fixNode(c);
}

/** Turns the pass on or off with the palette; call on load and on every display change. */
export function setCbWords(on: boolean, root: Node = document.body): void {
  if (!on) { observer?.disconnect(); observer = undefined; return; }
  if (observer) return;
  fixNode(root);
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') fixNode(m.target);
      else if (m.type === 'attributes') fixNode(m.target);
      else m.addedNodes.forEach(fixNode);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label', 'data-tip'] });
}
