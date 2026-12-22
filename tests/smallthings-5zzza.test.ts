// Batch 16 step 5zzza: small things from the 5zzw panel. The browser half is tools/smallthings5zzza.cjs.
import { describe, expect, it } from 'vitest';
import { WORD_LINES } from '../client/coach';
import { keyButton } from '../client/endbrief';
import { moreLine, type ChestPick } from '../client/winflow';
import { World } from '../sim/world';

describe('small things from the 5zzw panel', () => {
  it('a tough foe refilled by Shared Pain: the heal event names the Omen and its share', () => {
    const w = new World({ seed: 5, tier: 9, omens: ['sharedPain'] });
    for (let n = 0; n < 600 && w.state !== 'running'; n++) { if (w.state === 'draft') w.choose(0); w.step({ x: 0, y: 0 }); }
    w.enemies.forEach((e) => { e.alive = false; });
    const spawn = (kind: string, x: number, y: number) => (w as unknown as { spawn(k: string, x: number, y: number): number }).spawn(kind, x, y);
    const a = spawn('cinderBrute', w.player.x + 200, w.player.y), b = spawn('cinderBrute', w.player.x + 260, w.player.y);
    const e = w.enemies[b];
    // The casual's Split Pot: 55% before, 70% after.
    e.hp = e.maxHp * 0.55;
    w.events.length = 0;
    (w as unknown as { omensOnKill(e: unknown): void }).omensOnKill(w.enemies[a]);
    expect(e.hp / e.maxHp).toBeCloseTo(0.7);
    const heal = w.events.find((q) => q.type === 'heal') as { omen?: string; share?: number } | undefined;
    expect(heal?.omen).toBe('Shared Pain');
    expect(heal?.share).toBeCloseTo(0.15);
  });

  it('the Key button says "again" only for the same Key', () => {
    expect(keyButton(41, 41)).toBe('Key +41 again');
    expect(keyButton(41, 40)).toBe('Down to Key +40');
    expect(keyButton(41, 44)).toBe('On to Key +44');
  });

  it('the chest counts Treasure copies in plain words', () => {
    const p = { more: 0, copies: 1 } as ChestPick;
    expect(moreLine(p)).toBe('Also: 1 copy of a Treasure you already have');
    expect(moreLine({ ...p, copies: 3 })).toBe('Also: 3 copies of Treasures you already have');
  });

  it('no coach line on a foe\'s shield (it could only come after the fight); what fills the bar names the attack', () => {
    expect(WORD_LINES.warded).toBeUndefined();
    for (const cls of ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'] as const) {
      expect(WORD_LINES.heatHow(new World({ seed: 1, cls })), cls).toMatch(/each time your attack hits/);
    }
  });
});
