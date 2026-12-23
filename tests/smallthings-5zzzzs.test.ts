import { describe, expect, it } from 'vitest';
import { amuletLine } from '../sim/content/items';
import { RELICS } from '../sim/content/relics';
import { cacheLine } from '../sim/content/cache';
import { endNote, worldStrikeLine } from '../sim/content/words5e';
import { castJob } from '../client/abnote';
import { World } from '../sim/world';

/** Batch 16 step 5zzzzs: small things from the 5zzzzm panel (docs/design/first-sight.md). */
describe('small things, step 5zzzzs', () => {
  it('names no key on a phone', () => {
    expect(amuletLine({ slot: 1, kind: 'cd', pct: 8 }, 'Charge', true)).toBe('Charge is ready 8% sooner.');
    expect(amuletLine({ slot: 1, kind: 'cd', pct: 8 }, 'Charge')).toBe('Charge (E) is ready 8% sooner.');
    expect(amuletLine({ slot: 2, kind: 'cost', pct: 12 }, undefined, true)).toBe('Your third skill costs 12% less.');
    for (const r of Object.values(RELICS)) expect(r.text).not.toMatch(/\b[QEF]\b/);
  });

  it('a caster asks for Quench only when it can work', () => {
    const w = new World({ seed: 3, cls: 'emberwright', tier: 4, omens: [], heroLevel: 12, unlockLevel: 12 });
    const e = w.enemies[(w as unknown as { spawn(k: string, x: number, y: number): number }).spawn('cinderBrute', 100, 0)];
    const has = w.hasRule.bind(w);
    w.hasRule = (r) => r === 'hardCasts' || has(r);
    expect(castJob(w, e)).toBeUndefined();
    Object.assign(e, { castId: 'pound', castT: 0, castDur: 3, interruptible: true });
    expect(castJob(w, e)).toBe('Casts: Quench once blue');
    e.castT = 2;
    expect(castJob(w, e)).toBeUndefined();
    e.interruptible = false;
    expect(castJob(w, e)).toBe("This cast can't be stopped");
  });

  it('a cleared room says the health each hero got back', () => {
    const w = new World({ seed: 4, cls: 'emberwright', dungeon: 'coldmarrow', tier: 4, halls: true, omens: [], heroLevel: 12, unlockLevel: 12 });
    const k = w.halls!.packs.findIndex((p) => p.main);
    w.player.hp = Math.round(w.player.maxHp * 0.3);
    const was = w.player.hp;
    (w as unknown as { hallsClear(k: number): void }).hallsClear(k);
    const ev = w.events.find((e) => e.type === 'encounterClear');
    expect(ev && 'healed' in ev && ev.healed).toEqual([Math.round(w.player.hp - was)]);
    expect(w.player.hp).toBeGreaterThan(was);
  });

  it('an end note has its name in gold and the rest plain', () => {
    expect(endNote('<b>New Spark unlocked: Grudge. Every 4th hit you lash out.</b>')).toBe('<b>New Spark unlocked: Grudge</b><span class="nd">Every 4th hit you lash out.</span>');
    expect(endNote(`<b>${cacheLine(1)}</b>`)).toMatch(/^<b>Weekly Cache opened<\/b>/);
    expect(endNote('<b>Carried home +18 embers</b>')).toBe('<b>Carried home +18 embers</b>');
    expect(endNote('<b>Hero level 5! New ability: Blink</b>')).toBe('<b>Hero level 5! New ability: Blink</b>');
  });

  it('the world boss line says who it is', () => {
    expect(worldStrikeLine('Uncle Glut', 308000)).toBe("<b>Uncle Glut</b> is this week's world boss. Every player's delves wear it down: 308,000 health left.");
  });
});
