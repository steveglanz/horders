import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { KILN_RUN, KILNTRASH, KILNTRASH_ONE, TRASH_ON, TWO_FIGHTS, kilnPackSize, packFoes } from '../sim/halls';
import { DUNGEONS, ENCOUNTERS, VISITORS } from '../sim/content/dungeon';

// KILNTRASH (design 25 Nov, /mnt/project-files/horders/design/halls/kiln-trash-plan.md): the Kiln map's opener packs are
// trash: twice the foes (the Rift and the Ashwall stay at one), each at 30% health, and no bag. The level stays.
// It is always on (no switch); a test builds the same map without trash by emptying TRASH_ON for one World.
type Q = { hallsWake(k: number): void; hallsClear(k: number): void };
const bare = <T>(f: () => T): T => {
  const keep = [...TRASH_ON];
  TRASH_ON.length = 0;
  try { return f(); } finally { TRASH_ON.push(...keep); }
};
const kiln = (seed: number, trash: boolean) => {
  const make = () => new World({ seed, dungeon: 'kiln', tier: 2, halls: true, cls: 'duskblade' });
  return trash ? make() : bare(make);
};

describe('KILNTRASH: Kiln opener packs as trash', () => {
  it('is on for every Kiln map run, and only the TRASH_ON dungeons get it (a group dungeon keeps full packs)', () => {
    for (let seed = 1; seed <= 10; seed++) expect(kiln(seed, true).halls!.packs.some((p) => p.trash), `seed ${seed}`).toBe(true);
    for (let seed = 1; seed <= 10; seed++) expect(kiln(seed, false).halls!.packs.some((p) => p.trash)).toBe(false);
    const g = new World({ seed: 3, dungeon: 'hammerdeep', tier: 6, halls: true, cls: 'bulwark' });
    expect(g.halls!.packs.some((p) => p.trash)).toBe(false);
  });

  it('only opener packs off a named gate are trash, with about twice the foes (the run\'s pack size) except the single special one', () => {
    let trash = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const on = kiln(seed, true), off = kiln(seed, false);
      on.halls!.packs.forEach((p, k) => {
        const q = off.halls!.packs[k];
        expect(p.enc).toBe(q.enc);
        const want = p.gate !== 'named' && DUNGEONS.kiln.openers.includes(p.enc);
        expect(!!p.trash, `seed ${seed} pack ${k} ${p.enc}`).toBe(want);
        // The door guard's escort (KILN_ESCORT, fewer bigger fights 21 Dec 2026) comes with the trash and is trash itself.
        if (!want) { expect(p.foes.filter((f) => !f.trash).length).toBe(q.foes.length); return; }
        trash++;
        for (const sp of ENCOUNTERS[p.enc].spawns) {
          const n = p.foes.filter((f) => f.kind === sp.kind).length;
          // Design, 29 Nov 2026: on the Kiln run each trash pack has its own size (kilnPackSize), x2 on average.
          expect(n, `${p.enc} ${sp.kind}`).toBe(KILNTRASH_ONE.includes(sp.kind) ? sp.n : Math.round(sp.n * kilnPackSize(seed, p.role)));
        }
      });
    }
    expect(trash).toBeGreaterThanOrEqual(20);
    // The Rift stays one; its hounds double.
    expect(packFoes(1, 0, 'riftfall', 0, 0, true).map((f) => f.kind).sort()).toEqual(['cinderhound', 'cinderhound', 'cinderhound', 'cinderhound', 'rift']);
  });

  it('a trash pack wakes at KILNTRASH.hp (30%) health per foe, and its clear gives the level but no bag', () => {
    const on = kiln(4, true), off = kiln(4, false);
    const k = on.halls!.packs.findIndex((p) => p.trash);
    const hp = (w: World) => { (w as unknown as Q).hallsWake(k); return w.enemies.filter((e) => e.alive && e.pack === k).map((e) => [e.kind, e.maxHp] as const); };
    const a = hp(on), b = hp(off);
    expect(a.length).toBeGreaterThan(b.length);
    for (const [kind, m] of a) expect(m).toBeCloseTo(b.find((x) => x[0] === kind)![1] * KILNTRASH.hp, 3);
    for (const w of [on, off]) {
      for (const e of w.enemies) e.alive = false;
      const lvl = w.player.level, bags = w.drops.filter((d) => d.alive).length;
      (w as unknown as Q).hallsClear(k);
      expect(w.player.level).toBe(lvl + 1);
      expect(w.drops.filter((d) => d.alive).length - bags).toBe(w === on ? 0 : 1);
    }
  });

  it('every clear on the trash map gives one level, trash or not (design, 25 Nov: the XP step was dropped); the door guard\'s comes at the entrance (batch 16 step 5zzzr)', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const w = kiln(seed, true);
      const m = w.halls!;
      // Fewer, bigger fights (21 Dec 2026): C, F and E, after the entrance's Spark (KILN_RUN.startSparks).
      for (const k of (['C', 'F', 'E'] as const).map((r) => m.packs.findIndex((p) => p.role === r))) {
        const before = w.player.level;
        (w as unknown as Q).hallsClear(k);
        expect(w.player.level - before, `seed ${seed} ${m.packs[k].role}`).toBe(m.packs[k].guard ? 0 : 1);
      }
      expect(w.player.level).toBe(1 + KILN_RUN.startSparks + 3);
    }
  });

  it('KILNTRASH.named (0.8): the other packs\' foes get that share of health on a trash map, never off it', () => {
    expect(KILNTRASH.named).toBe(0.8);
    {
      for (let seed = 1; seed <= 6; seed++) {
        const on = kiln(seed, true), base = kiln(seed, false);
        const k = on.halls!.packs.findIndex((p) => !p.trash && p.foes.length > 0);
        const hp = (w: World) => { (w as unknown as Q).hallsWake(k); return w.enemies.filter((e) => e.alive && e.pack === k).map((e) => e.maxHp); };
        const a = hp(on), b = hp(base);
        expect(a.length).toBe(b.length);
        a.forEach((m, j) => expect(m, `seed ${seed}`).toBeCloseTo(b[j] * 0.8, 3));
      }
    }
  });
});

// Trash rollout (design 25 Nov, /mnt/project-files/horders/design/halls/trash-rollout-plan.md): the Foundry is next,
// with the Kiln's numbers (grid: engineering/foundry-trash-grid.md). Its single special foes stay at one. On for every
// run since Steve's "Nothing should be a switch" (25 Nov).
describe('Trash rollout: the Drowned Foundry', () => {
  // Fewer, bigger fights (batch F): the Foundry's map is two fights now (tests/twofights.test.ts); this block checks the
  // trash rule on the full four-fight map, which the shared generator still rolls without TWO_FIGHTS.
  const twoKeep = [...TWO_FIGHTS];
  beforeAll(() => { TWO_FIGHTS.length = 0; });
  afterAll(() => { TWO_FIGHTS.push(...twoKeep); });
  const foundry = (seed: number, trash = true) => {
    const make = () => new World({ seed, dungeon: 'foundry', tier: 4, halls: true, cls: 'duskblade' });
    return trash ? make() : bare(make);
  };
  it('is on for every run, as the Kiln is; group dungeons and raids keep full packs', () => {
    expect(TRASH_ON).toEqual(['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline']);
    for (let seed = 1; seed <= 10; seed++) expect(foundry(seed).halls!.packs.some((p) => p.trash), `seed ${seed}`).toBe(true);
    for (const d of Object.keys(DUNGEONS) as (keyof typeof DUNGEONS)[]) if (DUNGEONS[d].style !== 'solo' || DUNGEONS[d].raid) expect(TRASH_ON, d).not.toContain(d);
  });

  it('only its opener packs off a named gate are trash, with twice the foes except the single special one', () => {
    let trash = 0;
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const on = foundry(seed), off = foundry(seed, false);
      on.halls!.packs.forEach((p, k) => {
        const q = off.halls!.packs[k];
        expect(p.enc).toBe(q.enc);
        const want = p.gate !== 'named' && DUNGEONS.foundry.openers.includes(p.enc);
        expect(!!p.trash, `seed ${seed} pack ${k} ${p.enc}`).toBe(want);
        // The door guard's escort (KILN_ESCORT, fewer bigger fights 21 Dec 2026) comes with the trash and is trash itself.
        if (!want) { expect(p.foes.filter((f) => !f.trash).length).toBe(q.foes.length); return; }
        trash++;
        seen.add(p.enc);
        for (const sp of ENCOUNTERS[p.enc].spawns) {
          const n = p.foes.filter((f) => f.kind === sp.kind).length;
          expect(n, `${p.enc} ${sp.kind}`).toBe(KILNTRASH_ONE.includes(sp.kind) ? sp.n : sp.n * KILNTRASH.foes);
        }
      });
    }
    expect(trash).toBeGreaterThan(40);
    expect(seen.size).toBeGreaterThanOrEqual(5);
    // The list design checks: per opener, what a trash pack holds.
    const held = (enc: Parameters<typeof packFoes>[2]) => packFoes(1, 0, enc, 0, 0, true).map((f) => f.kind).sort();
    // 1.0 CP5 (docs/design/foundry-foes.md): the Foundry's own packs.
    expect(held('twinsKettle')).toEqual(['ashbuck', 'ashbuck', 'emberTwin', 'emberTwin']);
    expect(held('glassKettle')).toEqual(['ashbuck', 'ashbuck', 'glassWarden']);
    expect(held('crawlerCharge')).toEqual(['ashbuck', 'ashbuck', 'sluiceCrawler']);
    expect(held('ashwall')).toEqual(['ashwall', 'sluiceCrawler']);
    expect(held('ballast')).toEqual(['ashbuck', 'ashbuck', 'ballast']);
    // Shared fights other places still use.
    expect(held('glass')).toEqual(['cinderhound', 'cinderhound', 'cinderhound', 'cinderhound', 'glassWarden']);
    expect(held('riftfall')).toEqual(['cinderhound', 'cinderhound', 'cinderhound', 'cinderhound', 'rift']);
  });

  it('a trash pack wakes at 30% health per foe and drops no bag; the other packs get 80%', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const on = foundry(seed), off = foundry(seed, false);
      for (const k of [on.halls!.packs.findIndex((p) => p.trash), on.halls!.packs.findIndex((p) => !p.trash && p.foes.length > 0)]) {
        const share = on.halls!.packs[k].trash ? KILNTRASH.hp : KILNTRASH.named;
        const hp = (w: World) => { (w as unknown as Q).hallsWake(k); return w.enemies.filter((e) => e.alive && e.pack === k).map((e) => [e.kind, e.maxHp] as const); };
        const a = hp(on), b = hp(off);
        // Variety V5: a visitor pair joins trash packs only, so it has no match in the trash-off run (tests/visitors.test.ts).
        const visit = on.halls!.packs[k].visit ? VISITORS[on.halls!.packs[k].visit!].kind : undefined;
        for (const [kind, m] of a) {
          const o = b.find((x) => x[0] === kind);
          if (!o && kind === visit) continue;
          expect(m, `seed ${seed} ${kind}`).toBeCloseTo(o![1] * share, 3);
        }
        for (const w of [on, off]) for (const e of w.enemies) e.alive = false;
      }
      const k = on.halls!.packs.findIndex((p) => p.trash);
      const bags = on.drops.filter((d) => d.alive).length, lvl = on.player.level;
      (on as unknown as Q).hallsClear(k);
      expect(on.drops.filter((d) => d.alive).length).toBe(bags);
      expect(on.player.level).toBe(lvl + 1);
    }
  });
});

// 1.0 M3 (design, 25 Nov): the Glarewell's openers are trash too, with the same numbers. Its Lensbearer, Brandkeeper and
// Lampeye are each their pack's one mechanic, so they stay at one.
describe('Trash rollout: the Glarewell', () => {
  it('its opener packs off a named gate are trash, with twice the foes except the single special one', () => {
    let trash = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const w = new World({ seed, dungeon: 'glarewell', tier: 7, halls: true, cls: 'duskblade' });
      for (const p of w.halls!.packs) {
        const want = p.gate !== 'named' && DUNGEONS.glarewell.openers.includes(p.enc);
        expect(!!p.trash, `seed ${seed} ${p.enc}`).toBe(want);
        if (want) trash++;
      }
    }
    expect(trash).toBeGreaterThan(20);
    const held = (enc: Parameters<typeof packFoes>[2]) => packFoes(1, 0, enc, 0, 0, true).map((f) => f.kind).sort();
    expect(held('lensbearer')).toEqual(['lensbearer', 'shade', 'shade', 'shade', 'shade']);
    expect(held('brandkeeper')).toEqual(['brandkeeper', 'shade', 'shade', 'shade', 'shade']);
    expect(held('lampeye')).toEqual(['lampeye', 'shade', 'shade', 'shade', 'shade', 'shade', 'shade']);
    // CP5 (glarewell-foes.md): the Twin Lamps stay a pair (the beam runs between the first two), the Inkpots double.
    expect(held('lampsInk')).toEqual(['shade', 'shade', 'shade', 'shade', 'twinLamp', 'twinLamp']);
    expect(held('lampeyeBrand')).toEqual(['brandkeeper', 'lampeye']);
  });
});

// 1.0 M3 (design, 25 Nov): the Coldmarrow's openers are trash too. Its Hoarfrost Weaver, Dimhorn and Frost Warden are
// each their pack's one mechanic, so they keep their count (the Frost Wardens pair stays two); hounds and Snuffers double.
describe('Trash rollout: the Coldmarrow', () => {
  it('its opener packs off a named gate are trash, with twice the foes except the special ones', () => {
    let trash = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const w = new World({ seed, dungeon: 'coldmarrow', tier: 10, halls: true, cls: 'duskblade' });
      for (const p of w.halls!.packs) {
        const want = p.gate !== 'named' && DUNGEONS.coldmarrow.openers.includes(p.enc);
        expect(!!p.trash, `seed ${seed} ${p.enc}`).toBe(want);
        if (want) trash++;
      }
    }
    expect(trash).toBeGreaterThan(20);
    const held = (enc: Parameters<typeof packFoes>[2]) => packFoes(1, 0, enc, 0, 0, true).map((f) => f.kind).sort();
    expect(held('rimepack')).toEqual(Array(10).fill('rimehound'));
    expect(held('snuffers')).toEqual(['rimehound', 'rimehound', 'rimehound', 'rimehound', 'snuffer', 'snuffer', 'snuffer', 'snuffer']);
    expect(held('frostwardens')).toEqual(['frostWarden', 'frostWarden']);
    expect(held('wardenPack')).toEqual(['frostWarden', ...Array(6).fill('rimehound')]);
    expect(held('weaverSnuffers')).toEqual(['hoarfrostWeaver', 'snuffer', 'snuffer', 'snuffer', 'snuffer']);
    expect(held('dimhorn')).toEqual(['dimhorn', 'snuffer', 'snuffer', 'snuffer', 'snuffer']);
  });
});

// 1.0 M3 (design, 25 Nov): the Wrackline's openers are trash too. Its Barge Hauler and Conchblower (and the Rift) are each
// their pack's one mechanic, so they stay at one; Lurkers, hounds, spitters, Hollow Wardens and Ashbucks double.
describe('Trash rollout: the Wrackline', () => {
  it('its opener packs off a named gate are trash, with twice the foes except the single special one', () => {
    let trash = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const w = new World({ seed, dungeon: 'wrackline', tier: 13, halls: true, cls: 'duskblade' });
      for (const p of w.halls!.packs) {
        const want = p.gate !== 'named' && DUNGEONS.wrackline.openers.includes(p.enc);
        expect(!!p.trash, `seed ${seed} ${p.enc}`).toBe(want);
        if (want) trash++;
      }
    }
    expect(trash).toBeGreaterThan(20);
    const held = (enc: Parameters<typeof packFoes>[2]) => packFoes(1, 0, enc, 0, 0, true).map((f) => f.kind).sort();
    expect(held('haulers')).toEqual(['bargeHauler', 'shoalLurker', 'shoalLurker', 'shoalLurker', 'shoalLurker']);
    expect(held('conch')).toEqual(['conchblower', 'shoalLurker', 'shoalLurker', 'shoalLurker', 'shoalLurker']);
    expect(held('shoalRift')).toEqual(['rift', 'shoalLurker', 'shoalLurker', 'shoalLurker', 'shoalLurker']);
    expect(held('lurkers')).toHaveLength(10);
    expect(held('wardenShoal')).toEqual(['bollard', 'bollard', 'bollard', 'bollard', ...Array(6).fill('shoalLurker')]);
    expect(held('bollardPots')).toEqual(['bilgePot', 'bilgePot', 'bilgePot', 'bilgePot', 'bollard', 'bollard']);
  });
});

describe('Trash rollout: the Ember Twins keep their pair, and Rekindle keeps the fallen twin\'s health', () => {
  type C = { finishCast(i: number): void };
  it('a trash twin comes back at half of its own (30%) maxHp, not half of a fresh one', () => {
    let checked = 0;
    for (let seed = 1; seed <= 40 && !checked; seed++) {
      const w = new World({ seed, dungeon: 'foundry', tier: 4, halls: true, cls: 'duskblade' });
      const k = w.halls!.packs.findIndex((p) => p.trash && p.enc === 'twinsKettle');
      if (k < 0) continue;
      (w as unknown as Q).hallsWake(k);
      const twins = w.enemies.map((e, i) => [e, i] as const).filter(([e]) => e.alive && e.kind === 'emberTwin');
      expect(twins).toHaveLength(2);
      const [[a, ai], [b, bi]] = twins;
      const full = a.maxHp;
      a.hp = 0;
      (w as unknown as { killEnemy(i: number): void }).killEnemy(ai);
      expect(b.castId).toBe('rekindle');
      (w as unknown as C).finishCast(bi);
      const back = w.enemies.filter((e) => e.alive && e.kind === 'emberTwin' && e !== b);
      expect(back).toHaveLength(1);
      expect(back[0].maxHp).toBeCloseTo(full, 6);
      expect(back[0].hp).toBeCloseTo(full * 0.5, 6);
      checked++;
    }
    expect(checked).toBe(1);
  });
});
