import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { DUNGEONS, DungeonId } from '../sim/content/dungeon';
import { KILN_RUN, TWO_FIGHT_TUNE } from '../sim/halls';

/**
 * Batch 16 step 5zzzr: the door guard pays the delve's power alone. Its level and Spark come earlier: at the entrance where
 * a run opens on one Spark, else with the first room's clear.
 */
type Inner = { spawn(kind: string, x: number, y: number): number; killEnemy(i: number): void; damageEnemy(i: number, dmg: number, canCrit: boolean): void; openDraft(): void };
const inner = (w: World) => w as unknown as Inner;
const PLACES: DungeonId[] = ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline', 'hammerdeep', 'ashvents', 'pressworks', 'crucible', 'hoard', 'smeltery', 'flue'];

/** Plays a bot run to the boss door; every card screen as [time, 'spark' or 'relic', takes]. */
function screens(place: DungeonId, seed: number, party = false) {
  const w = new World({ seed, dungeon: place, tier: Math.max(2, DUNGEONS[place].unlockTier), halls: true, runsDone: 5, invulnerable: true, ...(party ? { party: [{ cls: 'lumen', name: 'l' }] } : {}) });
  const at: [number, string, number][] = [];
  while (w.state !== 'ended' && !w.halls!.done && w.time < 600) {
    if (w.state === 'draft') {
      const h = w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0);
      w.use(h);
      if (h === 0 && !w.player.dealTook) at.push([w.time, w.choices[0].relic ? 'relic' : 'spark', w.player.dealTakes ?? 1]);
      const pick = botChoose(w);
      w.use(0);
      w.choose(pick, h);
    } else if (party) w.step(w.heroes.map((_, i) => { w.use(i); const x = botInput(w); w.use(0); return x; }));
    else w.step(botInput(w));
  }
  return { w, at };
}

describe('the last room pays one card screen', () => {
  for (const place of PLACES) {
    it(`${place}: Sparks, Sparks, then the power alone, and never two screens in a row`, () => {
      for (const seed of [1, 2, 3]) {
        const { w, at } = screens(place, seed);
        expect(w.halls!.done, `seed ${seed}`).toBe(true);
        // The Sealed Jar, which a hero breaks by standing on it, may add one more after the power.
        const rooms = at.filter((_, i) => i <= at.findIndex((a) => a[1] === 'relic'));
        expect(rooms.map((a) => a[1]), `seed ${seed}`).toEqual(['spark', 'spark', 'relic']);
        expect(rooms[0][2], 'two Sparks at the entrance').toBe(2);
        for (let i = 1; i < at.length; i++) expect(at[i][0] - at[i - 1][0], `seed ${seed}, screen ${i + 1}`).toBeGreaterThan(0.5);
        // The same level at the boss as before: the entrance's own Sparks and one for each of the two clears.
        expect(w.player.level).toBe(1 + (TWO_FIGHT_TUNE[place]?.sparks ?? KILN_RUN.startSparks) + 2);
      }
    });
  }

  it('in a party every hero gets the same', () => {
    const { w, at } = screens('hammerdeep', 2, true);
    expect(at.map((a) => a[1])).toEqual(['spark', 'spark', 'relic']);
    expect(w.heroes.map((_, i) => w.hero(i).player.level)).toEqual([5, 5]);
    expect(w.heroes.every((_, i) => !!w.hero(i).player.relic)).toBe(true);
  });

  it('a tough foe in the door guard\'s room raises a held Spark with no card', () => {
    const w = new World({ seed: 1, dungeon: 'kiln', tier: 2, halls: true, runsDone: 5, invulnerable: true });
    const guard = w.halls!.packs.find((p) => p.guard)!;
    while (guard.state !== 'awake' && w.time < 300) { if (w.state === 'draft') w.choose(botChoose(w)); else w.step(botInput(w)); }
    expect(guard.state).toBe('awake');
    const ranks = () => Object.values(w.talents).reduce((a, r) => a + (r ?? 0), 0);
    const before = ranks();
    inner(w).killEnemy(inner(w).spawn('cinderBrute', w.player.x + 90, w.player.y));
    expect(w.player.pendingLevels).toBe(0);
    expect(ranks()).toBe(before + 1);
  });

  it('three Sparks waiting are one deal', () => {
    const w = new World({ seed: 5, dungeon: 'glarewell', tier: 7, halls: true, runsDone: 5 });
    w.step({ x: 0, y: 0 });
    w.choose(0); w.choose(0);
    w.player.pendingLevels = 3;
    inner(w).openDraft();
    const deal = w.choices.map((c) => c.id);
    expect(w.player.dealTakes).toBe(3);
    w.choose(1); w.choose(w.choices.findIndex((c) => c.id === deal[2]));
    expect(w.state).toBe('draft');
    expect(w.choices.every((c) => deal.includes(c.id))).toBe(true);
    w.choose(0);
    expect(w.state).toBe('running');
    expect(w.player.pendingLevels).toBe(0);
  });
});

it("a Glass Warden struck dead by the Bulwark's block in the middle of a blow dies once", () => {
  // Her Mirror Ward hits back during the blow, the block turns that on her, and then the blow itself lands. Killed twice,
  // she left aliveEnemies one short, so the boss's fight read as cleared as she walked in.
  const w = new World({ seed: 5, dungeon: 'foundry', tier: 4, cls: 'bulwark', halls: true, runsDone: 5 });
  w.step({ x: 0, y: 0 });
  while (w.state === 'draft') w.choose(0);
  w.talents.thornwall = 1; // turns back a share of every hit
  w.player.maxHp = w.player.hp = 1e9;
  const i = inner(w).spawn('glassWarden', w.player.x + 60, w.player.y);
  const e = w.enemies[i];
  e.hp = 1; e.aux2 = 5; // ward up
  const alive = w.aliveEnemies, kills = w.kills;
  inner(w).damageEnemy(i, 1000, false);
  expect(e.alive).toBe(false);
  expect(w.kills).toBe(kills + 1);
  expect(w.aliveEnemies).toBe(alive - 1);
});
