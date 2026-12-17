import { afterEach, describe, expect, it } from 'vitest';
import { FREE_PART, atSeal, sealStands, sealed, setSealStands } from '../sim/content/freepart';
import { daresOpen } from '../sim/content/dares';
import { RUSH_RUN, rushOpen, rushPlaces } from '../sim/content/bossrush';
import { botFillBlocker } from '../sim/content/botfill';
import { DUNGEONS, DUNGEON_IDS, SOLO_DUNGEON_IDS } from '../sim/content/dungeon';
import { CLASS_IDS } from '../sim/content/classes';
import { playTop, startTier, topTier } from '../sim/content/scaling';
import { HeroProfile, keysOpen, newHero, placeOpen, resetProgress, switchClass } from '../sim/hero';
import { placeLock } from '../sim/journal';
import { wipeSave } from '../sim/savewipe';

/** A free hero who has won tier 6 everywhere free and has the level for every door (the Seal's moment). */
function atTheSeal(): HeroProfile {
  return { ...newHero(), level: 20, maxTier: FREE_PART.lastTier + 1, lastTier: FREE_PART.lastTier };
}

/** A hero far past the Seal: tier 15 beaten, level 20 (every door, Keys and Dares open without a Seal). */
function veteran(): HeroProfile {
  return { ...newHero(), level: 20, maxTier: 16, lastTier: 15 };
}

afterEach(() => setSealStands(false));

describe('the First Seal (batch 10 step 2, free-part.md)', () => {
  it('does nothing while the Seal does not stand (no product, no QA tool)', () => {
    expect(sealStands()).toBe(false);
    const h = veteran();
    expect(sealed(h, { tier: 15 })).toBe(false);
    expect(sealed(h, { cls: 'bulwark' })).toBe(false);
    expect(sealed(h, 'keys')).toBe(false);
    expect(playTop(h)).toBe(topTier(h.maxTier));
    expect(startTier(h)).toBe(15);
    expect(keysOpen(h)).toBe(true);
    expect(daresOpen(h.maxTier, h)).toBe(true);
    for (const d of DUNGEON_IDS) expect(placeOpen(h, d)).toBe(true);
    expect(atSeal(atTheSeal())).toBe(false);
  });

  describe('with the Seal up', () => {
    it('a free hero cannot start tier 7, though the ladder says 7 is open', () => {
      setSealStands(true);
      const h = atTheSeal();
      expect(sealed(h, { tier: FREE_PART.lastTier })).toBe(false);
      expect(sealed(h, { tier: FREE_PART.lastTier + 1 })).toBe(true);
      expect(playTop(h)).toBe(FREE_PART.lastTier);
      expect(startTier({ ...h, lastTier: 9 })).toBe(FREE_PART.lastTier);
      expect(h.maxTier).toBe(FREE_PART.lastTier + 1);
      expect(atSeal(h)).toBe(true);
      expect(atSeal({ ...h, maxTier: FREE_PART.lastTier })).toBe(false);
      // Below the Seal nothing moves.
      const early = { ...newHero(), maxTier: 4, lastTier: 3 };
      expect(playTop(early)).toBe(4);
      expect(startTier(early)).toBe(3);
    });

    it('a free hero cannot enter or host a party place, and the door says Sealed', () => {
      setSealStands(true);
      const h = atTheSeal();
      for (const d of DUNGEON_IDS) {
        const free = FREE_PART.places.includes(d);
        expect(sealed(h, { place: d }), d).toBe(!free);
        if (h.maxTier >= DUNGEONS[d].unlockTier) {
          expect(placeOpen(h, d), d).toBe(free);
          expect(placeLock(h, d), d).toBe(free ? '' : 'Sealed');
        }
      }
      // The free places are exactly the five solo places.
      expect([...FREE_PART.places].sort()).toEqual([...SOLO_DUNGEON_IDS].sort());
      // Bots fill nothing for a free hero: no free place takes bots, and every party place is sealed for bots too.
      for (const d of DUNGEON_IDS) if (!botFillBlocker(d)) expect(sealed(h, { botFill: d }), d).toBe(true);
    });

    it('a free hero cannot play a paid class, a Key or a Dare', () => {
      setSealStands(true);
      const h = { ...veteran(), maxTier: 16 };
      for (const c of CLASS_IDS) expect(sealed(h, { cls: c }), c).toBe(!['emberwright', 'duskblade'].includes(c));
      expect(sealed(h, 'keys')).toBe(true);
      expect(keysOpen(h)).toBe(false);
      expect(sealed(h, 'dares')).toBe(true);
      expect(daresOpen(h.maxTier, h)).toBe(false);
    });

    it('a free hero can join a friend\'s party anywhere', () => {
      setSealStands(true);
      const h = atTheSeal();
      for (const d of DUNGEON_IDS) expect(sealed(h, { join: d }), d).toBe(false);
    });

    it('keeps Boss Rush and its Hammerdeep bot leg open to a free hero', () => {
      setSealStands(true);
      const h = atTheSeal();
      expect(rushOpen(h.maxTier)).toBe(true);
      expect(rushPlaces(h.maxTier)).toEqual(RUSH_RUN.places);
      expect(rushPlaces(h.maxTier)).toContain('hammerdeep');
    });

    it('takes nothing: every item, level, ember and class character stays', () => {
      setSealStands(true);
      const h: HeroProfile = { ...veteran(), cls: 'bulwark', embers: 1234, inventory: [{ id: 'i1' } as never], equipped: { weapon: 'i1' } };
      const copy = JSON.parse(JSON.stringify(h));
      // Asking changes nothing on the hero.
      sealed(h, { tier: 9 }); playTop(h); keysOpen(h); placeOpen(h, 'crucible'); daresOpen(h.maxTier, h);
      expect(h).toEqual(copy);
      // Going back to a free class keeps the paid class's character in the roster, ready for when the Seal breaks.
      switchClass(h, 'emberwright');
      expect(h.roster?.bulwark?.level).toBe(20);
      expect(h.roster?.bulwark?.inventory).toHaveLength(1);
      expect(h.embers).toBe(1234);
      switchClass(h, 'bulwark');
      expect(h.level).toBe(20);
      expect(h.maxTier).toBe(16);
    });

    it('breaking the Seal opens everything', () => {
      setSealStands(true);
      const h = { ...veteran(), sealBroken: true };
      expect(sealed(h, { tier: 15 })).toBe(false);
      expect(playTop(h)).toBe(15);
      expect(keysOpen(h)).toBe(true);
      expect(daresOpen(h.maxTier, h)).toBe(true);
      for (const c of CLASS_IDS) expect(sealed(h, { cls: c })).toBe(false);
      for (const d of DUNGEON_IDS) expect(placeOpen(h, d), d).toBe(true);
      expect(atSeal({ ...atTheSeal(), sealBroken: true })).toBe(false);
    });
  });

  it('sealBroken is an account field: kept by a reset, the launch wipe and a class switch', () => {
    const h: HeroProfile = { ...veteran(), runs: 5, sealBroken: true };
    expect(resetProgress(h).sealBroken).toBe(true);
    expect(wipeSave(h, 1).sealBroken).toBe(true);
    expect(wipeSave({ ...h, sealBroken: undefined }, 1).sealBroken).toBeUndefined();
    switchClass(h, 'lumen');
    expect(h.sealBroken).toBe(true);
    expect(resetProgress({ ...newHero() }).sealBroken).toBeUndefined();
  });
});
