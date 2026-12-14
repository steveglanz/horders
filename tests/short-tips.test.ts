import { describe, expect, it } from 'vitest';
import * as D from '../sim/content/dungeon';
import { SHORT_TIP, SHORT_TITLE } from '../client/shorttips';

// Short phones (13 Dec 2026): a fight's banner is one line, so every fight tip needs a few-word version, or the banner
// cuts the full tip mid-sentence. tools/shorttips.cjs checks they fit beside their titles at 320x568.
describe('short phone fight tips', () => {
  const tips = [
    ...Object.values(D.ENCOUNTERS).map((e) => e.tip),
    ...Object.entries(D).filter(([k, v]) => k.endsWith('_TIP') && typeof v === 'string').map(([, v]) => v as string),
  ];
  it('every fight tip and boss-version tip has a one-line phone version', () => {
    expect(tips.length).toBeGreaterThan(100);
    for (const t of tips) expect(SHORT_TIP[t], t).toBeTruthy();
  });
  it('they stay short and whole: a sentence, no "…"', () => {
    for (const s of Object.values(SHORT_TIP)) {
      expect(s.length, s).toBeLessThanOrEqual(30);
      expect(s, s).toMatch(/^[A-Z].*[.!]$/);
      expect(s).not.toContain('…');
    }
  });
  it('short titles are for real fights and are shorter', () => {
    for (const [id, t] of Object.entries(SHORT_TITLE)) {
      const e = D.ENCOUNTERS[id as D.EncounterId];
      expect(e, id).toBeTruthy();
      expect(t!.length).toBeLessThan(e.name.length);
    }
  });
  it('visitors have a short line too', () => {
    for (const v of Object.values(D.VISITORS)) {
      expect(v.short.length).toBeLessThanOrEqual(26);
      expect(D.visitorBanner(v.id, 'shrine', true).short).toBe(`${v.n} ${v.name}: ${v.short}`);
    }
  });
});
