import { describe, expect, it } from 'vitest';
import { castLine, quenchReady } from '../client/abnote';
import { INTERRUPT_SLOT } from '../client/icons';
import { KILN_HINT } from '../client/kilnhint';
import { SEALED_JAR, jarSign } from '../sim/content/sealedjar';
import { KILN_LOCK_LINE, kilnFrameLine } from '../sim/content/words5e';
import { World } from '../sim/world';

// Batch 16 step 5zzzzp (5zzzzm panel, 23 Dec 2026): one fight order at a time; the screens are in tools/fightwords5zzzzp.cjs.
describe('the Kiln Mother in her kiln', () => {
  it('her frame gives one order, or none while another speaks, and always says she cannot be hurt', () => {
    expect(kilnFrameLine(true)).toBe("<b>Can't be hurt:</b> break the gold-marked bellows");
    expect(kilnFrameLine(false)).toBe(KILN_LOCK_LINE);
    expect(kilnFrameLine(false)).not.toMatch(/break|stand|behind/i);
  });
  it('a blow on her names the bellows only when that is the order', () => {
    expect(KILN_HINT.text).toMatch(/bellows/);
    expect(KILN_HINT.bare).toBe('No effect');
  });
});

it('the coach leaves "Tap to Quench" to the cast bar exactly when the bar asks for it', () => {
  const w = new World({ seed: 1, cls: 'emberwright' });
  const asks = () => /tap Quench!/.test(castLine(w, 'Frost Lace', true));
  w.player.heat = 100; w.player.cds[INTERRUPT_SLOT] = 0;
  expect([asks(), quenchReady(w)]).toEqual([true, true]);
  w.player.cds[INTERRUPT_SLOT] = 5;
  expect([asks(), quenchReady(w)]).toEqual([false, false]);
  expect(castLine(w, 'Frost Lace', true)).toBe('Frost Lace · Quench in 5 s');
});

it("the Sealed Jar's odds always show; its first line waits while the banner says it", () => {
  for (const narrow of [true, false]) {
    expect(jarSign(narrow, true)).not.toMatch(/stand on it/);
    expect(jarSign(narrow)).toMatch(/^Sealed Jar · stand on it to break\n/);
    for (const [, p] of SEALED_JAR.odds) expect(jarSign(narrow, true)).toContain(`${Math.round(p * 100)}%`);
  }
});
