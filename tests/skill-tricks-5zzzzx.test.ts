// Batch 16 step 5zzzzx (docs/design/loot-chase.md section 45): won Keys past the caps teach a class's two skill tricks
// first, 5 wins each; the hero wears one, and it plays in every run without its Fusion's Sparks.
import { describe, expect, it } from 'vitest';
import { KEYS } from '../sim/content/keys';
import { FUSIONS, TALENTS, type ClassId, type TalentId } from '../sim/content/emberwright';
import { ALT_OPTIONS, CLASS_IDS } from '../sim/content/classes';
import { TRICKS, trickFor } from '../sim/content/tricks';
import { SLOTS } from '../sim/content/items';
import { makeItem, newHero, switchClass, type HeroProfile } from '../sim/hero';
import { keyFxOdds, offerKeyFx, steerKeyFx, tricksOpen } from '../sim/keyfx';
import { keyFxSheetLine, steerLine } from '../sim/progressline';
import { Rng } from '../sim/rng';
import { World, type RunSummary } from '../sim/world';

const win = { victory: true, tier: 15, dungeon: 'kiln', keyLevel: 43, talents: {} } as unknown as RunSummary;
function capped(cls: ClassId = 'emberwright'): HeroProfile {
  const h = newHero();
  Object.assign(h, { cls, level: 20, maxTier: 16, keys: { kiln: 43 } });
  SLOTS.forEach((sl, n) => {
    const it = makeItem(new Rng(n + 1), `i${900 + n}`, sl, 'mythic', 77, cls);
    delete it.ringFx;
    h.inventory.push(it);
    h.equipped[sl] = it.id;
  });
  return h;
}
const offer = (h: HeroProfile, seed: number) => offerKeyFx(h, seed, win, 43)!;

describe('skill tricks', () => {
  it('every Fusion is a trick with its own words, and no other card is', () => {
    expect(Object.keys(TRICKS).sort()).toEqual(CLASS_IDS.flatMap((c) => FUSIONS[c]).sort());
    for (const t of Object.values(TRICKS)) expect(t!.short.length).toBeLessThanOrEqual(34);
  });

  it('both tricks come first, then the last one beside an effect, then two effects', () => {
    for (const cls of CLASS_IDS) {
      const h = capped(cls), [a, b] = FUSIONS[cls];
      expect(keyFxSheetLine(h, 'kiln', 43)).toBe('Every win: pick a skill trick to work on. 5 wins teach it.');
      for (let n = 1; n <= 5; n++) {
        const st = offer(h, n);
        expect(st.cards.map((c) => c.id)).toEqual([a, b]);
        steerKeyFx(h, st, b);
        expect(steerLine(st)).toBe(n < 5 ? `${TALENTS[b].name}: ${n} of 5 wins` : `Learned: ${TALENTS[b].name}`);
      }
      expect(h.tricks).toEqual({ known: [b], on: b });
      expect(h.fxWork).toBeUndefined();
      expect(keyFxSheetLine(h, 'kiln', 43)).toBe(`Every win: pick a skill trick or an effect to work on, 5 wins each.`);
      for (let n = 1; n <= 5; n++) {
        const st = offer(h, 20 + n);
        expect(st.cards.map((c) => 'trick' in c)).toEqual([true, false]);
        steerKeyFx(h, st, a);
      }
      // The second one waits in town: the first stays worn.
      expect(h.tricks).toEqual({ known: [b, a], on: b });
      expect(offer(h, 40).cards.some((c) => 'trick' in c)).toBe(false);
    }
  });

  it('with every trick and effect held nothing is offered', () => {
    const h = capped();
    h.tricks = { known: [...FUSIONS.emberwright], on: 'brushFire' };
    (['secondFiring', 'thickGlaze', 'firstScore', 'hotRim'] as const).forEach((id, n) => { h.inventory[n].keyFx = { id, rank: 3 }; });
    expect(keyFxOdds(h, 'kiln', 43)).toBe(0);
    expect(offer(h, 1)).toBeUndefined();
    delete h.tricks;
    expect(keyFxOdds(h, 'kiln', 43)).toBe(100);
  });

  it('moving a win off a trick it just taught leaves no trace', () => {
    for (const tricks of [undefined, { known: ['brushFire' as TalentId], on: 'brushFire' as TalentId }]) {
      const h = capped();
      h.fxWork = { pokerStep: KEYS.fxWins - 1 };
      if (tricks) h.tricks = structuredClone(tricks);
      const st = offer(h, 3);
      expect(h.tricks?.known).toContain('pokerStep');
      const was = structuredClone(h);
      steerKeyFx(h, st, st.cards[1].id === 'pokerStep' ? st.cards[0].id : st.cards[1].id);
      expect(h.tricks).toEqual(tricks);
      expect(h.fxWork!.pokerStep).toBe(KEYS.fxWins - 1);
      steerKeyFx(h, st, 'pokerStep');
      expect(h).toEqual(was);
    }
  });

  it('each class keeps its own', () => {
    const h = capped();
    h.tricks = { known: ['pokerStep'], on: 'pokerStep' };
    switchClass(h, 'lumen');
    expect(tricksOpen(h)).toEqual(FUSIONS.lumen);
    switchClass(h, 'emberwright');
    expect(h.tricks).toEqual({ known: ['pokerStep'], on: 'pokerStep' });
  });

  it('a run takes its own class\'s trick, and only with the skill it plays on', () => {
    expect(trickFor('emberwright', 'pokerStep')).toBe('pokerStep');
    expect(trickFor('lumen', 'pokerStep')).toBeUndefined();
    expect(trickFor('emberwright', 'conflagration')).toBeUndefined();
    const q = ALT_OPTIONS.emberwright.find((o) => o.slot === 0)!.id;
    expect(trickFor('emberwright', 'brushFire', [q])).toBeUndefined();
    expect(trickFor('emberwright', 'pokerStep', [q])).toBe('pokerStep');
  });

  it('the worn trick works without its Sparks, for each hero its own, and its Fusion is not drafted', () => {
    const w = new World({ seed: 3, trick: 'pokerStep', party: [{ cls: 'lumen', trick: 'noonFlash' }, { cls: 'bulwark', trick: 'pokerStep' }] });
    expect(w.rank('pokerStep')).toBe(1);
    expect(w.rank('brushFire')).toBe(0);
    expect(w.talents).toEqual({});
    expect(w.heroes[1].player.trick).toBe('noonFlash');
    expect(w.heroes[2].player.trick).toBeUndefined();
    for (const trick of [undefined, 'pokerStep']) {
      const s = new World({ seed: 3, trick });
      s.talents = { quickcast: 1, phoenixLance: 1 };
      expect(s.rollDraft().some((c) => c.id === 'pokerStep')).toBe(!trick);
    }
  });
});
