import { describe, expect, it } from 'vitest';
import { ARENA_EVENT_ORDER, type LayoutId, type WaveShape, World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { roomGap } from '../sim/halls';
import { DUNGEONS } from '../sim/content/dungeon';
import { EVENT_NAME, runShape } from '../sim/runshape';
import { metIn, seenKey, seenPool } from '../sim/seen';
import { harderOff } from './harderoff';

harderOff();

/**
 * Batch 17 step 11d (five places by hand, 23 Dec 2026): the end screen's "Hazards" chip named a Vent surge, Cave-in or
 * High water in 24 of 24 bot runs and none of them happened, and "Floors" named vents that never flared. They read the
 * arena route's rolls, not the map played. Each chip is checked here against what the run's own events showed.
 */
type Place = keyof typeof DUNGEONS;
const places = Object.keys(DUNGEONS) as Place[];
const SEEDS = [1, 2, 3, 4, 5, 6];
const FLOOR_WORD: Record<string, string> = { pillars: 'stone', channel: 'lava', vents: 'vent' };

/** A bot's delve as the client starts one, and what happened in it, read from the events and the floor under each fight. */
function play(dungeon: Place, seed: number) {
  const w = new World({ seed, tier: Math.max(4, DUNGEONS[dungeon].unlockTier), dungeon, halls: true, runsDone: 5 });
  const events = new Set<string>(), waves = new Set<WaveShape>();
  const floors = new Map<number, LayoutId>();
  let named = '';
  while (w.state !== 'ended' && w.time < 600) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w));
    const m = w.halls!;
    for (const ev of w.events) {
      if (ev.type === 'arenaEvent') events.add(ev.id);
      if (ev.type === 'waveShape' && w.waveShape === ev.id) waves.add(ev.id);
      if (ev.type === 'namedSpawn') named = ev.affix;
      if (ev.type === 'ventFlare' && !m.done) floors.set(m.vents.find((v) => v.x === ev.x && v.y === ev.y)!.room, 'vents');
    }
    if (m.done || w.phase !== 'fight') continue;
    for (const pk of m.packs) {
      if (pk.state !== 'awake') continue;
      if (w.stones.some((s) => roomGap(m.rooms[pk.room], s.x, s.y) > 0)) floors.set(pk.room, 'pillars');
      if (w.lava.some((l) => l.room === pk.room)) floors.set(pk.room, 'channel');
    }
  }
  return { w, events, waves, floors, named };
}

describe('step 11d: the end screen names only what the run met', () => {
  for (const place of places) {
    it(`${place}: every chip matches what happened, on ${SEEDS.length} seeds`, () => {
      for (const seed of SEEDS) {
        const { w, events, waves, floors, named } = play(place, seed);
        const at = `${place} seed ${seed}`;
        const shape = runShape(w);
        const chip = (kind: string) => shape.find((c) => c.kind === kind)?.label;
        const hazards = ARENA_EVENT_ORDER.filter((e) => events.has(e)).map((e) => EVENT_NAME[e]);
        expect(chip('event'), at).toBe(hazards.length ? `Hazards: ${hazards.join(', ')}` : undefined);
        if (!waves.size) expect(chip('wave'), at).toBeUndefined();
        if (named) expect(chip('mark'), at).toContain(`Tough foe: ${named}, `);
        else expect(chip('mark'), at).toBeUndefined();
        const said = Object.fromEntries((chip('floor') ?? '').replace('Floors: ', '').split(', ').filter(Boolean).map((p) => p.split(' ').reverse()));
        const met: Record<string, string> = {};
        for (const l of floors.values()) met[FLOOR_WORD[l]] = String(Number(met[FLOOR_WORD[l]] ?? 0) + 1);
        expect(said, at).toEqual(met);
        // Step 11i: whatever a run can meet is on the Journal's list for the place, so an entry taken off can't come back unlisted.
        const listed = seenPool(place).map((e) => seenKey(place, e.kind, e.id));
        expect(metIn(w).filter((k) => !listed.includes(k)), at).toEqual([]);
      }
    }, 120000);
  }

  it('a run that has met nothing yet names no floor, tough foe, hazard or wave', () => {
    for (const place of places) for (const seed of SEEDS) {
      const w = new World({ seed, tier: Math.max(4, DUNGEONS[place].unlockTier), dungeon: place, halls: true, runsDone: 5 });
      expect(runShape(w).map((c) => c.kind).filter((k) => ['floor', 'mark', 'event', 'wave'].includes(k)), `${place} ${seed}`).toEqual([]);
    }
  });
});
