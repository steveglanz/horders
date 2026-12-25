import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { ENEMIES } from '../sim/content/enemies';
import { FIRST_DELVE, OPENING_LINES } from '../sim/content/firstdelve';
import { kilnTaunt } from '../sim/content/kilnmother';
import { OpeningCoach } from '../client/coach';
import { botChoose, botInput } from '../sim/bot';

// CP3 opening, PR 2 (docs/design/opening.md "What engineering builds" 2): the opening run itself.
type Inner = {
  hurtPlayer(amount: number, src?: number): void;
  spawn(kind: string, x: number, y: number): number;
  damageEnemy(i: number, amount: number, canCrit: boolean): void;
  startCast(i: number, id: string, name: string, dur: number, interruptible: boolean): boolean;
  quench(): void;
  dropLoot(x: number, y: number, source: string): void;
  hallsWake(k: number): void;
  drops: { alive: boolean }[];
};
const opening = (extra: Record<string, unknown> = {}) => new World({ seed: 5, dungeon: 'kiln', tier: 1, cls: 'emberwright', firstDelve: true, halls: true, unlockLevel: 1, ...extra });
const inner = (w: World) => w as unknown as Inner;

describe('the opening run', () => {
  it("its rooms can't be lost: the hero holds at 1 health, and the blows that would have felled it are counted", () => {
    const w = opening();
    // (Second Wind, the novice aid, may heal it straight after, as in any tier 1-3 run.)
    inner(w).hurtPlayer(99999);
    expect(w.player.hp).toBeGreaterThanOrEqual(1);
    inner(w).hurtPlayer(99999);
    expect(w.player.hp).toBe(1);
    expect(w.summary().floorSaves).toBe(2);
    // Any other run still goes down.
    const b = new World({ seed: 5, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true });
    inner(b).hurtPlayer(99999);
    expect(b.player.hp).toBeLessThanOrEqual(0);
    expect('floorSaves' in b.summary()).toBe(false);
  });

  it('has no world-boss bonus fight, no Omens and no bags from foes', () => {
    const w = opening({ worldBoss: 'Old Vorhulm', bossOmen: 'frenzy', omens: ['frenzy'] });
    expect(w.worldBoss).toBe('');
    expect(w.omens).toEqual([]);
    expect(w.relicsOn).toBe(false);
    inner(w).dropLoot(0, 0, 'elite');
    expect(inner(w).drops.some((d) => d.alive)).toBe(false);
    expect(new World({ seed: 5, dungeon: 'kiln', tier: 1, worldBoss: 'Old Vorhulm' }).worldBoss).toBe('Old Vorhulm');
  });

  it("R1's three hounds are bigger and slower, and don't lunge", () => {
    const w = opening();
    inner(w).hallsWake(0);
    const hounds = w.enemies.filter((e) => e.alive && e.kind === 'cinderhound');
    expect(hounds).toHaveLength(3);
    for (const h of hounds) {
      expect(h.def.speed).toBeCloseTo(ENEMIES.cinderhound.speed * FIRST_DELVE.hound.speed);
      expect(h.def.radius).toBeGreaterThan(ENEMIES.cinderhound.radius);
      expect(h.def.size).toBe(FIRST_DELVE.hound.size);
    }
    // The shared Cinderhound is untouched.
    expect(ENEMIES.cinderhound.size).toBeUndefined();
    const pk = w.halls!.packs[0];
    w.player.x = w.player.px = pk.x;
    w.player.y = w.player.py = pk.y + 150;
    // Kiting them round the room for 20 s: they chase the hero, but never lunge.
    let lunged = false;
    for (let k = 0; k < 60 * 20 && w.state === 'running'; k++) {
      const a = Math.floor(k / 90) * (Math.PI / 2);
      w.step({ x: Math.cos(a), y: Math.sin(a) });
      if (w.enemies.some((e) => e.alive && (e.lungeW > 0 || e.lungeD > 0))) lunged = true;
    }
    expect(lunged).toBe(false);
  });

  it("R5: a Quenched cast staggers the caster, so it takes double damage for 3 s", () => {
    const w = opening({ unlockLevel: 4 });
    const x = inner(w);
    const i = x.spawn('cinderBrute', w.player.x + 40, w.player.y);
    const e = w.enemies[i];
    x.startCast(i, 'groundPound', 'Ground Pound', 1.4, true);
    x.quench();
    expect(e.castId).toBe('');
    expect(e.staggerT).toBe(FIRST_DELVE.stagger.time);
    expect(w.events.some((ev) => ev.type === 'staggered')).toBe(true);
    const before = e.hp;
    x.damageEnemy(i, 100, false);
    expect(before - e.hp).toBeCloseTo(100 * FIRST_DELVE.stagger.taken, 0);
    // Outside the opening, a Quench stuns as before, with no stagger.
    const n = new World({ seed: 5, dungeon: 'kiln', tier: 2, cls: 'emberwright' });
    const j = inner(n).spawn('cinderBrute', n.player.x + 40, n.player.y);
    inner(n).startCast(j, 'groundPound', 'Ground Pound', 1.4, true);
    inner(n).quench();
    expect(n.enemies[j].staggerT ?? 0).toBe(0);
  });

  it('a bot always reaches her door, never needs the floor more than a few times, and wins fight 1 once Combustion lights', () => {
    // Steve 14 Dec: fight 1 isn't a sure loss any more. At half her health (FIRST_DELVE.midFire) the Forge's upgrade
    // lights mid-fight, ready to press, and the bot wins with it.
    const slot = FIRST_DELVE.upgrade.slot;
    for (const seed of [1, 2, 3]) {
      const w = new World({ seed, dungeon: 'kiln', tier: 1, cls: 'emberwright', firstDelve: true, halls: true, unlockLevel: 1 });
      let litAt = -1, hpAtLit = 1, unlockedBefore = true;
      while (w.state !== 'ended' && w.time < 400) {
        if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
        const before = w.unlocked(slot);
        w.step(botInput(w));
        if (w.events.some((e) => e.type === 'slotLit' && e.slot === slot)) {
          litAt = w.time;
          unlockedBefore = before;
          const b = w.enemies.find((e) => e.def.rank === 'boss')!;
          hpAtLit = b.hp / b.maxHp;
          expect(w.canCast(slot) || w.player.gcd > 0).toBe(true);
        }
      }
      expect(w.halls!.done).toBe(true);
      expect(w.summary().floorSaves).toBeLessThan(5);
      expect(litAt).toBeGreaterThan(0);
      expect(w.midFireAt).toBeCloseTo(litAt);
      expect(unlockedBefore).toBe(false);
      expect(hpAtLit).toBeLessThanOrEqual(FIRST_DELVE.midFire.at);
      expect(hpAtLit).toBeGreaterThan(FIRST_DELVE.midFire.at - 0.05);
      expect(w.summary().victory).toBe(true);
    }
  }, 20000);

  it('Combustion never lights mid-fight in a rematch (it has it from the start) or outside the opening', () => {
    const r = opening({ seed: 2, rematch: 1, bonusSlots: [FIRST_DELVE.upgrade.slot] });
    expect(r.kmLoseFight).toBe(false);
    const n = new World({ seed: 2, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true });
    for (const w of [r, n]) {
      while (w.state !== 'ended' && w.time < 300) {
        if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
        w.step(botInput(w));
        expect(w.events.some((e) => e.type === 'slotLit')).toBe(false);
      }
      expect(w.midFireAt).toBe(-1);
    }
  }, 20000);

  it('her fight has no floor: a blow that fells the hero there fells it', () => {
    const w = opening();
    // (In a run her door starts it: startEncounter calls kmOpenStart.)
    w.kmOpen = 1;
    inner(w).hurtPlayer(99999);
    expect(w.player.hp).toBeLessThanOrEqual(0);
    expect(w.summary().floorSaves).toBe(0);
  });

  it('the rematch starts at her door with the door level to pick, Combustion lit, and wins', () => {
    const w = opening({ seed: 2, rematch: 1, bonusSlots: [FIRST_DELVE.upgrade.slot] });
    expect(w.unlocked(FIRST_DELVE.upgrade.slot)).toBe(true);
    expect(opening().unlocked(FIRST_DELVE.upgrade.slot)).toBe(false);
    w.step({ x: 0, y: 0 } as never);
    expect(w.halls!.done).toBe(true);
    expect(w.player.level).toBe(1 + FIRST_DELVE.rematch.levels);
    expect(w.state).toBe('draft');
    while (w.state !== 'ended' && w.time < 300) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(botInput(w));
    }
    expect(w.summary().victory).toBe(true);
    expect(w.summary().rematch).toBe(1);
    // A rematch only means something in the opening.
    expect(new World({ seed: 2, dungeon: 'kiln', tier: 1, halls: true, rematch: 2 }).rematch).toBe(0);
  });
});

describe("the opening's short Kiln Mother", () => {
  it('fights in two stages: Swipes, then Swipes and one blue cast to Quench; her Fury steps bring Hounds and her two Fury lines; her own Boil-over', () => {
    // Played as the rematch (fight 1 is lost to her Boil-over, so it doesn't get through her stages).
    const w = opening({ seed: 1, rematch: 1, bonusSlots: [FIRST_DELVE.upgrade.slot] });
    let bossAt = 0;
    const casts = new Set<string>(), lines: string[] = [], phases: number[] = [], spawns = new Set<string>();
    let boil = false;
    while (w.state !== 'ended' && w.time < 500) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(botInput(w));
      for (const ev of w.events) {
        if (ev.type === 'bossSpawn') bossAt = w.time;
        if (!bossAt) continue;
        if (ev.type === 'castStart') casts.add(ev.id);
        if (ev.type === 'bossSay') lines.push(ev.line);
        if (ev.type === 'phase') phases.push(ev.phase);
        if (ev.type === 'boilOver') boil = true;
      }
      if (bossAt) for (const e of w.enemies) if (e.alive && e.kind !== 'kilnMother') spawns.add(e.kind);
      if (bossAt && w.kmOpen === 0) throw new Error('the opening fight is off');
    }
    expect(w.summary().victory).toBe(true);
    expect(bossAt).toBeGreaterThan(0);
    // Hers are the Swipe and the blue cast; her Fury Hounds may Snap too.
    expect([...casts].filter((c) => c !== 'snap').sort()).toEqual(['cataclysm', 'kmSwipe']);
    expect(phases).toEqual([2]);
    // Epic bosses (BOSS_FURY): her 80% step says its line and brings two Hounds; Last Firing says its own at 20%.
    expect(lines).toEqual([FIRST_DELVE.says.enter, kilnTaunt('fury', 1), FIRST_DELVE.says.stage2, kilnTaunt('lastFiring', 1), FIRST_DELVE.says.sheFalls]);
    // Her Boil-over can come in a long rematch; her own 150 s enrage never does.
    void boil;
    expect(w.bossEnraged).toBe(false);
    expect([...spawns]).toEqual(['cinderhound']);
    // Her Boil-over in the opening comes at FIRST_DELVE.boil.at (this win beat it).
    expect(w.boilAfter('kilnMother')).toBe(FIRST_DELVE.boil.at);
  });

  it('only the opening plays it: the second delve meets the remade fight', () => {
    const w = new World({ seed: 2, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true });
    inner(w).spawn('kilnMother', 0, 0);
    expect(w.kmOpen).toBe(0);
    expect(w.boilAfter('kilnMother')).toBeDefined();
  });
});

describe('the opening coach', () => {
  const button = () => ({ hidden: false, classList: { contains: () => false }, querySelector: () => null }) as unknown as HTMLElement;
  it('teaches move, cast, then the roll on the first red and Quench on the first blue cast', () => {
    const w = opening({ unlockLevel: 4 });
    const c = new OpeningCoach(true);
    const bar = [button(), button(), button(), button()];
    const roll = button();
    expect(c.tick(w, bar, roll)?.text).toBe('Drag anywhere to move.');
    w.player.x += 200;
    w.phase = 'fight';
    // Batch 4 step 4: the first cast line says what Heat is for.
    expect(c.tick(w, bar, roll)).toMatchObject({ kind: 'cast', text: 'Heat is your skill fuel. It builds as you fight: tap to spend it.' });
    w.player.cds[0] = 3;
    expect(c.tick(w, bar, roll)).toBeNull();
    expect(c.step).toBe('roll');
    // The slammer's red lands near the hero.
    const t = w.telegraphs[0];
    Object.assign(t, { alive: true, kind: 'hit', shape: 'circle', x: w.player.x, y: w.player.y, r: 115 });
    const say = c.tick(w, bar, roll);
    expect(say?.text).toBe(OPENING_LINES.roll);
    expect(say?.anchor).toBe(roll);
    // The red is on the hero with the roll ready: the game freezes on Roll until it's pressed (Steve 12 Dec).
    expect(say?.hold).toBe('roll');
    expect(c.hold).toBe('roll');
    expect(c.tick(w, bar, roll)?.hold).toBe('roll');
    c.release();
    expect(c.hold).toBeNull();
    w.player.rollT = 0.3;
    c.tick(w, bar, roll);
    expect(c.step).toBe('quench');
    expect(c.owes('roll')).toBe(false);
    t.alive = false;
    const x = inner(w);
    const i = x.spawn('cinderBrute', w.player.x + 40, w.player.y);
    x.startCast(i, 'groundPound', 'Ground Pound', 1.4, true);
    const q = c.tick(w, bar, roll);
    expect(q?.text).toBe(OPENING_LINES.quench('Quench'));
    expect(q?.anchor).toBe(bar[3]);
    // Not frozen again straight after the roll's freeze (the Ground Pound is red and blue at once)...
    expect(q?.hold).toBeUndefined();
    // ...but a moment later, with the cast in Quench's reach, it freezes on Quench.
    w.time += 3;
    expect(c.tick(w, bar, roll)?.hold).toBe('quench');
    c.release();
    w.player.interrupts = 1;
    c.tick(w, bar, roll);
    expect(c.finished).toBe(true);
  });

  it('without F, it ends after the roll', () => {
    // F opens at level 1 for every class now (#898); a hero without it is kept as a fallback.
    const w = opening();
    (w as unknown as { unlocked: (s: number) => boolean }).unlocked = () => false;
    const c = new OpeningCoach(true);
    c.step = 'quench';
    expect(c.tick(w, [button(), button(), button(), button()], button())).toBeNull();
    expect(c.finished).toBe(true);
  });
});

// CP3 opening, PR 4 (docs/design/opening.md "What engineering builds" 4): Home.
describe('the opening ends at home', () => {
  it('a won opening gives one item (hers), the embers it carried home, and counts the rolls and Quenches', async () => {
    const { applyRun, newHero, savedRuns } = await import('../sim/hero');
    const { homeHub, isHome, HOME_LINES } = await import('../client/opening');
    const h = newHero();
    expect(homeHub(h)).toBe(false);
    const w = opening({ seed: 1, firstClear: true, heroLevel: 1, nextItemId: h.nextItemId, rematch: 1, bonusSlots: [FIRST_DELVE.upgrade.slot] });
    while (w.state !== 'ended' && w.time < 400) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(botInput(w));
    }
    expect(isHome(w)).toBe(true);
    const before = h.embers;
    const r = applyRun(h, 1, w.summary(), w.eliteKilled, w.runDrops, w.runEquipped);
    expect(r.items).toHaveLength(1);
    // Her first-clear item: Rare at least (the boss table can roll higher; the rematch's rolls differ from fight 1's).
    expect(['rare', 'epic', 'legendary', 'mythic']).toContain(r.items[0].rarity);
    expect(r.embersGained).toBe(h.embers - before);
    expect(r.embersGained).toBeGreaterThan(0);
    expect(HOME_LINES.embers(r.embersGained!)).toBe(`You carried home ${r.embersGained} embers. The Forge turns them into stronger gear.`);
    // The hub after it is Delve and the Forge only, until the second delve.
    expect(savedRuns(h)).toBe(1);
    expect(homeHub(h)).toBe(true);
    // Design ruling 30 Nov: the home hub points at a first Forge buy the opening's embers cover (Upgrade her item).
    const { homeForgeBuy, HOME_HUB_LINES } = await import('../client/opening');
    const buy = homeForgeBuy(h);
    expect(buy?.item.id).toBe(r.items[0].id);
    expect(buy!.cost).toBeLessThanOrEqual(r.embersGained!);
    expect(HOME_HUB_LINES.forge(buy!.item.name, buy!.cost)).toContain(`Upgrade costs ${buy!.cost}.`);
    const purse = h.embers;
    h.embers = buy!.cost - 1;
    expect(homeForgeBuy(h)).toBeUndefined();
    h.embers = purse;
    // The class pick (Steve 23 Dec 2026): another class still lands on the same home hub, all five offered.
    const { switchClass } = await import('../sim/hero');
    const { pickClasses, PICK_LINES } = await import('../client/opening');
    expect(pickClasses(h)).toEqual(Object.keys(PICK_LINES));
    for (const l of Object.values(PICK_LINES)) expect(l).not.toContain('!');
    switchClass(h, 'lumen');
    expect([homeHub(h), h.level, h.maxTier]).toEqual([true, 1, 1]);
    switchClass(h, 'emberwright');
    h.runs++;
    expect(homeHub(h)).toBe(false);
  });

  it('counts every roll the hero starts (the card says Dodge rolls N)', () => {
    const w = opening();
    expect(w.player.rolls ?? 0).toBe(0);
    w.step({ x: 1, y: 0, roll: true } as never);
    expect(w.player.rolls).toBe(1);
  });

  it("any other won Kiln tier 1 run keeps its end chest and isn't the Home card", async () => {
    const { applyRun, newHero } = await import('../sim/hero');
    const { isHome } = await import('../client/opening');
    const h = newHero();
    h.runs = 1;
    h.wins = 1;
    // A seed the bot wins (it loses about 1 in 10; LAST_FOE, 5zzzzzj, reshuffled seed 1 into a loss to a Hound at the boss).
    const w = new World({ seed: 2, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true, unlockLevel: 1, nextItemId: h.nextItemId });
    while (w.state !== 'ended' && w.time < 900) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(botInput(w));
    }
    expect(isHome(w)).toBe(false);
    expect(w.summary().victory).toBe(true);
    const r = applyRun(h, 1, w.summary(), w.eliteKilled, w.runDrops, w.runEquipped);
    // Batch L step L1: the end chest is the won delve's chest (2 pieces at tiers 1-5).
    expect(r.chest).toBeDefined();
    expect(r.chest!.items.length).toBeGreaterThanOrEqual(2);
    expect(r.items.length).toBe(w.runDrops.length + r.chest!.items.length);
  });
});

describe('the lost opening (epic bosses step 2)', () => {
  it('ends on the Forge card, and the save then has Combustion before level 3', async () => {
    const { bonusSlots, isHome, isOpeningLoss, LOSS_LINES } = await import('../client/opening');
    const { newHero } = await import('../sim/hero');
    expect(isOpeningLoss({ firstDelve: true, victory: false })).toBe(true);
    expect(isOpeningLoss({ firstDelve: true, victory: true })).toBe(false);
    expect(isOpeningLoss({ firstDelve: false, victory: false })).toBe(false);
    expect(isHome({ firstDelve: true, victory: false })).toBe(false);
    const h = newHero();
    expect(bonusSlots(h)).toBeUndefined();
    h.openingFire = true;
    expect(bonusSlots(h)).toEqual([FIRST_DELVE.upgrade.slot]);
    expect(LOSS_LINES.take('Combustion')).toBe('Take Combustion');
  });

  it('the boiling kiln reaches every wall once she boils over', () => {
    const w = opening();
    const k = inner(w).spawn('kilnMother', 0, 0);
    const x = w as unknown as { bossIndex: number; boilStart: number; kmOpenBoil(dt: number): void; telegraphs: { alive: boolean; r: number; dmg: number }[] };
    x.bossIndex = k;
    x.boilStart = w.time;
    x.kmOpenBoil(0.1);
    const ring = x.telegraphs.find((t) => t.alive);
    expect(ring?.r).toBeGreaterThan(1000);
    expect(ring?.dmg).toBe(FIRST_DELVE.boil.pulseDamage);
  });
});
