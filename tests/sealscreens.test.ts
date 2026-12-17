import { afterEach, describe, expect, it } from 'vitest';
import { FREE_PART, setSealStands } from '../sim/content/freepart';
import { MAX_TIER } from '../sim/content/scaling';
import { newHero, type HeroProfile } from '../sim/hero';
import { KEEPER_LINES, keeperLine } from '../sim/keeper';
import { SEAL_END_LINE, endBrief } from '../client/endbrief';
import { SEAL_BROKEN_HEAD, SEAL_NOT_ON_SALE, sealBehind, sealSettingsHtml, sealSheetHtml } from '../client/sealsheet';

// Batch 10 step 3 (docs/design/free-part.md "What the player sees" 1-3): the Court's First Seal's words and screens.

/** A free hero who has just won tier 6 (the ladder says 7): the Seal's moment. */
function atTheSeal(): HeroProfile {
  return { ...newHero(), level: 20, maxTier: FREE_PART.lastTier + 1, lastTier: FREE_PART.lastTier, runs: 12, wins: 10 };
}

afterEach(() => setSealStands(false));

describe('the First Seal screens (batch 10 step 3)', () => {
  it('the keeper says "The Court sealed tier 7." once the Seal stands at tier 7, and never while it does not', () => {
    const line = KEEPER_LINES.find((l) => l.id === 'seal')!;
    expect(line.text).toBe(`The Court sealed tier ${FREE_PART.lastTier + 1}. Its Seal hangs on the Delve tab.`);
    expect(keeperLine(atTheSeal(), new Set())?.id).not.toBe('seal');
    setSealStands(true);
    expect(keeperLine(atTheSeal(), new Set())?.id).toBe('seal');
    // Not before the tier 6 win, and not once the Seal is broken.
    expect(line.when({ ...atTheSeal(), maxTier: FREE_PART.lastTier })).toBe(false);
    expect(line.when({ ...atTheSeal(), sealBroken: true })).toBe(false);
  });

  it('a door behind the Seal is not announced as open while it stands', () => {
    const h = { ...atTheSeal(), maxTier: 13, level: 20 };
    const said = new Set(KEEPER_LINES.filter((l) => !l.id.startsWith('open')).map((l) => l.id));
    expect(keeperLine(h, said)?.id).toMatch(/^open/);
    setSealStands(true);
    const next = keeperLine(h, said);
    expect(['openHammerdeep', 'openAshvents', 'openPressworks', 'openCrucible', 'openStrongroom', 'openSmeltery', 'openFlue']).not.toContain(next?.id);
  });

  it('the end screen leads with "Tier 7 is sealed." after a level, on the short phone screen', () => {
    expect(SEAL_END_LINE).toBe(`Tier ${FREE_PART.lastTier + 1} is sealed.`);
    const lines = endBrief({ victory: true, seal: true, carried: 12, treasures: ['Your Kilnstopper is now rank 2'] });
    expect(lines[0]).toBe(SEAL_END_LINE);
    expect(endBrief({ victory: true, level: { level: 9 }, seal: true, best: 'New best time: 1:52' })).toEqual(['Level 9!', SEAL_END_LINE]);
    expect(endBrief({ victory: true, carried: 12 })).not.toContain(SEAL_END_LINE);
  });

  it("the sheet lists what's behind the Seal from the rules, with no price until a store answers", () => {
    const behind = sealBehind();
    expect(behind[0]).toBe(`Nine harder tiers (${FREE_PART.lastTier + 1} to ${MAX_TIER}), then Delver's Keys and Dares`);
    expect(behind[1]).toBe('Three more heroes: Bulwark, Lumen and Slagbinder');
    expect(behind[2]).toBe('Seven new places to play as a team: the Hammerdeep, the Ashvents, the Pressworks and four raids');
    const html = sealSheetHtml();
    expect(html).toContain(`Break the Seal · ${SEAL_NOT_ON_SALE}`);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('Not now');
    expect(html).toContain('Restore purchases');
    expect(html).toContain('Everything you have stays yours, Seal or not.');
    expect(html).not.toMatch(/[$€£]\s*\d/);
  });

  it('Settings shows Sealed or Broken, Restore always, and the offline line', () => {
    const shut = sealSettingsHtml({});
    expect(shut).toContain('Sealed');
    expect(shut).toContain('data-seal-open');
    const broken = sealSettingsHtml({ sealBroken: true });
    expect(broken).toContain('Broken');
    expect(broken).not.toContain('data-seal-open');
    for (const s of [shut, broken]) {
      expect(s).toContain('Restore purchases');
      expect(s).toContain('Offline, the Seal stays as it was');
    }
  });
});

describe('the Seal sheet wired to the store shop (batch 10 step 9)', () => {
  it('with no shop (the web build), Break the Seal reads "Not on sale yet" and is off', async () => {
    const { sealButtonFor } = await import('../client/sealsheet');
    expect(sealButtonFor(null)).toEqual({ label: `Break the Seal · ${SEAL_NOT_ON_SALE}`, enabled: false, note: '' });
  });

  it("with a shop, the button is the shop's: the store's price and on, or its own words", async () => {
    const { sealButtonFor } = await import('../client/sealsheet');
    const shop = (b: { label: string; enabled: boolean; note: string }) =>
      ({ state: 'ready', note: '', button: () => b, buy: async () => {}, restore: async () => {} });
    expect(sealButtonFor(shop({ label: 'Break the Seal · $4.99', enabled: true, note: '' })).label).toBe('Break the Seal · $4.99');
    expect(sealButtonFor(shop({ label: SEAL_NOT_ON_SALE, enabled: false, note: '' })).label).toBe(`Break the Seal · ${SEAL_NOT_ON_SALE}`);
    expect(sealButtonFor(shop({ label: 'The Seal is broken', enabled: false, note: 'x' }))).toEqual({ label: 'The Seal is broken', enabled: false, note: 'x' });
  });
});

describe('batch 10 panel fixes 9a, 9c, 9d (17 Dec)', () => {
  it('9a: the end screen\'s Seal line is a button to the sheet', async () => {
    const { sealEndButton } = await import('../client/endbrief');
    const b = sealEndButton();
    expect(b).toMatch(/^<button [^>]*data-seal-end/);
    expect(b).toContain(SEAL_END_LINE);
    expect(b).toContain("See what's behind");
  });

  it("9d: no line of the sheet's list leads with a word the 17 Dec kid didn't know", () => {
    const unknown = /^(Delver|Dare|Key|the Hammerdeep|the Ashvents|the Pressworks|Hammerdeep|Ashvents|Pressworks|Bots?|raids?|four raids|Bulwark|Lumen|Slagbinder|Tiers? \d)/i;
    for (const l of sealBehind()) expect(l).not.toMatch(unknown);
  });

  it('9c: the broken sheet says what opened, Close instead of Not now, and no Restore line', () => {
    const shut = sealSheetHtml();
    expect(shut).toContain('Not now');
    expect(shut).toContain('>Behind it<');
    expect(shut.indexOf('id="sealMsg"')).toBeLessThan(shut.indexOf('data-seal-no'));
    const broken = sealSheetHtml(true);
    expect(broken).toContain(SEAL_BROKEN_HEAD);
    expect(broken).toContain('>Open now<');
    expect(broken).toContain('>Close<');
    expect(broken).toMatch(/class="seal-restore" hidden/);
  });
});
