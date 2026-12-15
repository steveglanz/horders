import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { ENTRY_BOSS, World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { bestKey, equippedItems, newHero, toTreasures } from '../sim/hero';
import { RUSH_RUN, applyRush, carryOf, rushOpen, rushOptions, rushPlaces, rushTier, type RushCarry } from '../sim/content/bossrush';
import { DUNGEONS } from '../sim/content/dungeon';
import { harderOff } from './harderoff';

harderOff();

describe('Boss Rush (top ten step 14)', () => {
  it('opens at the First Seal and holds every open launch place, at the last one\'s unlock tier', () => {
    expect(rushOpen(3)).toBe(false);
    expect(rushOpen(4)).toBe(true);
    // Unlock sooner (14 Dec 2026): the Glarewell opens at 3, the Coldmarrow at 4, the Wrackline at 5.
    expect(rushPlaces(4)).toEqual(['kiln', 'foundry', 'glarewell', 'coldmarrow', 'hammerdeep']);
    expect(rushPlaces(5)).toEqual(['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline', 'hammerdeep']);
    expect(rushPlaces(15)).toEqual(['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline', 'hammerdeep']);
    expect(rushTier(rushPlaces(4))).toBe(4);
    expect(rushTier(rushPlaces(15))).toBe(5);
    // Every leg is a solo place but the last, the Iron Uncle's, which brings a bot party (top ten step 12).
    expect(RUSH_RUN.places.map((d) => DUNGEONS[d].style)).toEqual(['solo', 'solo', 'solo', 'solo', 'solo', 'group']);
  });

  it('a leg starts at the boss door with the carried Sparks, level, the heal and its own picks', () => {
    const places = rushPlaces(13);
    const carry: RushCarry = { talents: { stoke: 2 }, hp: 0.4, level: 5, time: 50 };
    const w = new World(rushOptions({ seed: 7, cls: 'emberwright' }, places, 1, carry));
    expect(w.rush?.leg).toBe(1);
    expect(w.omens).toEqual([]);
    w.step({ x: 0, y: 0 });
    expect(w.halls?.done).toBe(true);
    expect(w.talents.stoke).toBe(2);
    expect(w.player.level).toBe(5 + RUSH_RUN.legLevels);
    expect(w.player.pendingLevels).toBe(RUSH_RUN.legLevels);
    expect(w.player.hp / w.player.maxHp).toBeCloseTo(0.4 + RUSH_RUN.heal, 5);
    // No Sealed Jar, and a leg sets no ladder best time.
    expect(w.jar).toBeFalsy();
    expect(bestKey(w.summary())).toBe('');
  });

  it('the first leg brings the door picks at full health', () => {
    const w = new World(rushOptions({ seed: 7, cls: 'bulwark' }, rushPlaces(4), 0));
    w.step({ x: 0, y: 0 });
    expect(w.player.pendingLevels).toBe(RUSH_RUN.doorLevels);
    expect(w.player.hp).toBe(w.player.maxHp);
  });

  it('the Iron Uncle leg brings a bot party at the hero\'s level, and his health share is partyBossHp', () => {
    const places = rushPlaces(4);
    const leg = places.indexOf('hammerdeep');
    const carry: RushCarry = { talents: {}, hp: 0.5, level: 5, time: 100 };
    const w = new World(rushOptions({ seed: 7, cls: 'emberwright' }, places, leg, carry));
    expect(w.rush?.leg).toBe(leg);
    expect(w.fillBots).toBe(3);
    expect(w.heroes.map((h) => h.cls)).toEqual(['emberwright', 'bulwark', 'lumen', 'duskblade']);
    expect(w.heroes.slice(1).every((h) => h.name.endsWith('(bot)'))).toBe(true);
    for (let i = 0; i < 3 && w.state !== 'draft'; i++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }) as never));
    const lv = 5 + RUSH_RUN.legLevels;
    for (let k = 0; k < 4; k++) expect(w.heroData(k).player.level).toBe(lv);
    expect(w.heroData(1).player.pendingLevels).toBe(lv - 1);
    expect(w.heroData(1).player.hp).toBe(w.heroData(1).player.maxHp);
    const solo = new World({ seed: 7, cls: 'emberwright', dungeon: 'hammerdeep', tier: 4, halls: true, omens: [], party: w.heroes.slice(1).map((h) => ({ cls: h.cls })), partySize: 4, fillBots: 3 });
    const hp = (x: World) => (x as unknown as { placeHp(b: boolean): number }).placeHp(true);
    // A Rush leg skips ENTRY_BOSS (batch 4 step 2), which the plain delve at that tier takes.
    expect(hp(w)).toBeCloseTo((hp(solo) / (ENTRY_BOSS.hammerdeep?.[4]?.hp ?? 1)) * RUSH_RUN.partyBossHp, 5);
  });

  const t4 = (c: string) => toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${c}/hero-t4.json`, import.meta.url), 'utf8')));
  it('a bot finishes the First Seal Rush, and the carry passes Sparks on', () => {
    const places = rushPlaces(4);
    let carry: RushCarry | undefined;
    let felled = 0;
    for (let leg = 0; leg < places.length; leg++) {
      // Matrix hero-t4 gear (the Iron Uncle leg's bots wear stand-in copies of it, as a hub bot fill does).
      // Seed 2 (was 3 until 11 Dec): the Hammerdeep leg sat at a wipe edge (the tank died near 60 s after Red Iron came in), so a
      // seed whose Lumen bot takes Haven flipped with any small change to its damage; partyBossHp 0.55 (11 Dec) eased that.
      const w = new World(rushOptions({ seed: 2, cls: 'bulwark', gear: equippedItems(t4('bulwark')), passives: t4('bulwark').passives }, places, leg, carry, (c) => ({ passives: t4(c).passives })));
      const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: 48 + leg + i * 101 }));
      while (w.state !== 'ended' && w.time < 400) {
        if (w.state === 'draft') {
          const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
          w.use(h); const pick = botChoose(w); w.use(0);
          w.choose(pick, h);
          continue;
        }
        w.step(w.heroes.map((_, i) => { w.use(i); const inp = drive[i](w); w.use(0); return inp; }));
      }
      const before = carry;
      carry = carryOf(w, carry);
      if (before) for (const [id, n] of Object.entries(before.talents)) expect(carry.talents[id as keyof typeof carry.talents] ?? 0).toBeGreaterThanOrEqual(n);
      if (!w.summary().victory) break;
      felled++;
    }
    expect(felled).toBe(places.length);
    expect(carry!.level).toBe(1 + RUSH_RUN.doorLevels + RUSH_RUN.legLevels * (places.length - 1));
  }, 30000);

  it('banks embers per boss and a best time only for a finished Rush', () => {
    const h = newHero();
    const e0 = h.embers;
    const lost = applyRush(h, { felled: 1, of: 2, time: 80, legs: [60] });
    expect(lost.embers).toBe(RUSH_RUN.embersPerBoss);
    expect(lost.newBest).toBe(false);
    expect(h.rushBest).toBeUndefined();
    const won = applyRush(h, { felled: 2, of: 2, time: 150.04, legs: [60, 90] });
    expect(won.newBest).toBe(true);
    expect(h.rushBest?.['2']).toBe(150);
    const slower = applyRush(h, { felled: 2, of: 2, time: 170, legs: [70, 100] });
    expect(slower.newBest).toBe(false);
    expect(slower.best).toBe(150);
    expect(h.embers).toBe(e0 + RUSH_RUN.embersPerBoss * 5);
  });
});
