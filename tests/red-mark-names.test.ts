import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';

/**
 * Batch 15 step 9 (polish.md F1): every red mark has an owner or a named cause (Telegraph.cause, PR #930), so the loss
 * screen never says "red marks on the floor". tools/fightcheck.ts found eight that had neither: the Kiln Mother's Lob
 * and Last Firing lob, her older basic attacks, a Smoldering or Vengeful named foe's fire, and a Glarewell pillar's
 * crack. This reads every addTelegraph call in sim/world.ts: a 'hit' mark (the default kind) must pass an owner other
 * than -1, or a cause.
 */
const src = readFileSync(new URL('../sim/world.ts', import.meta.url), 'utf8');

/** The top-level arguments of each `this.addTelegraph(` call. */
function calls(): { line: number; args: string[] }[] {
  const out: { line: number; args: string[] }[] = [];
  const re = /this\.addTelegraph\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let depth = 1, k = m.index + m[0].length, cur = '';
    const args: string[] = [];
    for (; k < src.length && depth > 0; k++) {
      const c = src[k];
      if (c === '(' || c === '[' || c === '{') depth++;
      if (c === ')' || c === ']' || c === '}') depth--;
      if (depth === 0) break;
      if (c === ',' && depth === 1) { args.push(cur.trim()); cur = ''; } else cur += c;
    }
    if (cur.trim()) args.push(cur.trim());
    out.push({ line: src.slice(0, m.index).split('\n').length, args });
  }
  return out;
}

describe('red marks are owned or named', () => {
  it('finds the calls', () => {
    expect(calls().length).toBeGreaterThan(40);
  });
  it('every hit mark passes an owner or a cause', () => {
    const bad = calls().filter(({ args }) => {
      const kind = args[8] ?? "'hit'";
      if (kind !== "'hit'") return false;
      const owner = args[9] ?? '-1';
      return owner === '-1' && !args[10];
    }).map((c) => `sim/world.ts:${c.line} ${c.args.slice(6, 8).join(', ')}`);
    expect(bad).toEqual([]);
  });
});
