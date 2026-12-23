// Top ten step 6 (docs/design/top-ten.md idea 7): the Deeper Door, one hard room past the boss at +1 tier.
import { describe, expect, it } from 'vitest';
import { DEEPER, World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { DEEPER_EMBERS, applyDeeper, deeperStake, newHero, payDeeperStake } from '../sim/hero';
import { DUNGEONS } from '../sim/content/dungeon';
import type { Item } from '../sim/content/items';

const play = (w: World, until = 2000) => {
  while (w.state !== 'ended' && w.time < until) {
    if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
    w.step(botInput(w));
  }
};

describe('The Deeper Door (top ten step 6)', () => {
  it('opens only on a won solo delve on the map, once', () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 3, cls: 'slagbinder', halls: true, omens: [] });
    expect(w.deeperOpen).toBe(false);
    play(w);
    expect(w.summary().victory).toBe(true);
    expect(w.deeperOpen).toBe(true);
    expect(DUNGEONS.kiln.hard).toContain(w.deeperFight());
    // Closed for the opening, the ease-in, a Quick Delve, a key run and a party.
    // ...and below DEEPER.fromTier (first hour, batch 3 step 8: the first Foundry win, tier 2, had too much on its screen).
    for (const o of [{ firstDelve: true, tier: 1 }, { runsDone: 1, tier: 1 }, { bounty: 5 }, { keyLevel: 2 }, { party: [{ cls: 'lumen' as const }], partySize: 2 }, { tier: DEEPER.fromTier - 1 }]) {
      const x = new World({ seed: 3, dungeon: 'kiln', tier: 3, cls: 'slagbinder', halls: true, omens: [], ...o });
      x.state = 'ended';
      x.victory = true;
      expect(x.deeperOpen).toBe(false);
    }
  });

  it('plays one hard fight at the next tier, then ends as a win with a Rare or better item', () => {
    // Seed 4 (was 3): batch 16 step 5za planted the Kiln Mother's solo Hot Mark, and seed 3's bot then lost the hard room
    // (seeds 1-16: 11 of 12 hard rooms won, 13 of 13 before). This tests the door, not the balance.
    // Seed 10 (step 5zzzr: the cards come in another order; seeds 1-14 win 10 as on main, and all 10 hard rooms).
    const w = new World({ seed: 10, dungeon: 'kiln', tier: 3, cls: 'slagbinder', halls: true, omens: [] });
    play(w);
    const g = w.tierGrowth.hp, drops = w.runDrops.length;
    expect(w.goDeeper()).toBe(true);
    expect(w.goDeeper()).toBe(false);
    expect(w.state).toBe('running');
    expect(w.victory).toBe(false);
    expect(w.player.hp).toBe(w.player.maxHp);
    expect(w.tierGrowth.hp).toBeGreaterThan(g);
    expect(w.events.some((e) => e.type === 'deeper' && e.stage === 'start')).toBe(true);
    play(w, w.time + 300);
    expect(w.state).toBe('ended');
    expect(w.deeperWon).toBe(true);
    expect(w.summary().victory).toBe(true);
    expect(w.deeperFrom).toBe(drops);
    const found = w.runDrops.slice(w.deeperFrom);
    expect(found.some((it) => ['rare', 'epic', 'legendary', 'mythic'].includes(it.rarity))).toBe(true);
    expect(w.deeperOpen).toBe(false);
  });

  it('its heat rolls through the room from DEEPER.heat.at, so a hero who stands still falls', () => {
    // Seed 10 (step 5zzzr): on a few seeds the Sparks alone clear the room before the heat (seed 4 on main, 3 since).
    const w = new World({ seed: 10, dungeon: 'kiln', tier: 3, cls: 'slagbinder', halls: true, omens: [] });
    play(w);
    // A hero no foe could fell in time: only the heat (a share of max health) brings them down.
    w.player.maxHp = 1e6;
    w.goDeeper();
    let heat = -1;
    const t0 = w.time;
    while (w.state !== 'ended' && w.time < t0 + 400) {
      if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
      w.step({ x: 0, y: 0 });
      if (heat < 0 && w.events.some((e) => e.type === 'deeper' && e.stage === 'heat')) heat = w.time - t0;
    }
    expect(w.state).toBe('ended');
    expect(w.deeperWon).toBe(false);
    expect(w.summary().victory).toBe(false);
    expect(heat).toBeGreaterThan(DEEPER.heat.at);
  });

  it('the stake: half the carried embers go in, a win pays them back and the carried embers again', () => {
    expect(deeperStake(9)).toBe(4);
    const h = newHero();
    h.embers = 30;
    const stake = payDeeperStake(h, 10);
    expect(stake).toBe(10 * DEEPER_EMBERS.lose);
    expect(h.embers).toBe(25);
    const lost = applyDeeper(h, false, 10, stake, []);
    expect(lost).toMatchObject({ won: false, embers: 0, lost: 5, items: [] });
    expect(h.embers).toBe(25);
    const h2 = newHero();
    h2.embers = 30;
    const s2 = payDeeperStake(h2, 10);
    const id = h2.nextItemId;
    const item = { id: 'i999', slot: 'weapon', rarity: 'rare', name: 'Test', ilvl: 5, stats: {} } as unknown as Item;
    const won = applyDeeper(h2, true, 10, s2, [item]);
    expect(won.embers).toBe(s2 + 10);
    expect(h2.embers).toBe(30 + 10);
    expect(won.items[0].id).toBe(`i${id}`);
    expect(h2.nextItemId).toBe(id + 1);
  });
});
