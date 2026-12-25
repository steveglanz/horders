import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World, TOGETHER, type SimEvent, type WorldOptions } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { RAID_BOSS } from '../sim/world';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { DUNGEONS } from '../sim/content/dungeon';

/**
 * Top ten steps 9-10 (TOGETHER): one together-or-apart move per launch boss, with a solo version. A gold ring the heroes
 * share (stack) or a red mark round every hero (spread); no share of either takes more than TOGETHER.cap of a hero.
 */
function fight(dungeon: WorldOptions['dungeon'], tier: number, cls: 'emberwright' | 'lumen', heroFile?: string, seed = 3) {
  const hero: HeroProfile | null = heroFile ? toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${cls}/${heroFile}.json`, import.meta.url), 'utf8'))) : null;
  const w = new World({
    seed, dungeon, tier, omens: [], cls, halls: true,
    ...(hero ? { gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId } : {}),
  });
  const names: string[] = [];
  let rings = 0, ringsOk = 0, bursts = 0, marked = 0, worst = 0;
  const proto = w as unknown as { hurtPlayer(a: number, s?: number, u?: boolean, c?: string): void; player: { maxHp: number } };
  const hurt = proto.hurtPlayer.bind(w);
  proto.hurtPlayer = (a, s, u, c) => {
    if (c && names.includes(c)) worst = Math.max(worst, a / proto.player.maxHp);
    hurt(a, s, u, c);
  };
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w));
    if (w.tgMarkT > 0) marked++;
    for (const ev of w.events as SimEvent[]) {
      if (ev.type === 'castDone' && ev.id === 'together') names.push(ev.name);
      if (ev.type === 'soak' && ev.owner === TOGETHER.ringOwner) { rings++; if (ev.ok) ringsOk++; }
      if (ev.type === 'tgBurst') bursts++;
    }
  }
  return { w, names, rings, ringsOk, bursts, marked, worst };
}

/** A 4-bot raid (as tools/matrix.ts drives a party): the raid's own hit share (RAID_BOSS.hit) must not lift a share past the cap. */
function raid(dungeon: WorldOptions['dungeon'], tier: number, seed: number) {
  const party = ['bulwark', 'lumen', 'emberwright', 'duskblade'] as const;
  const hf = (c: string) => toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${c}/hero-t6.json`, import.meta.url), 'utf8')));
  const m = hf(party[0]);
  const w = new World({
    seed, dungeon, tier, omens: [], cls: party[0], halls: true, gear: equippedItems(m), passives: m.passives, heroLevel: m.level, nextItemId: m.nextItemId,
    party: party.slice(1).map((c, k) => { const h = hf(c); return { cls: c, name: c + k, gear: equippedItems(h), passives: h.passives }; }),
  } as WorldOptions);
  const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + i }));
  const names: string[] = [];
  let worst = 0, rings = 0;
  const all = new Set(Object.values(TOGETHER.moves).map((v) => v?.name));
  const proto = w as unknown as { hurtPlayer(a: number, s?: number, u?: boolean, c?: string): void; player: { maxHp: number }; bossFightMult: number; boilMult: number };
  const hurt = proto.hurtPlayer.bind(w);
  proto.hurtPlayer = (a, s, u, c) => {
    if (c && all.has(c)) worst = Math.max(worst, (a * proto.bossFightMult) / proto.boilMult / proto.player.maxHp);
    hurt(a, s, u, c);
  };
  while (w.state !== 'ended' && w.time < 1200) {
    if (w.state === 'draft') { const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(h); const pk = botChoose(w); w.use(0); w.choose(pk, h); continue; }
    const inputs = w.heroes.map((_, i) => { w.use(i); const inp = drive[i](w); w.use(0); return inp; });
    w.step(inputs);
    for (const ev of w.events as SimEvent[]) {
      if (ev.type === 'castDone' && ev.id === 'together') names.push(ev.name);
      if (ev.type === 'soak' && ev.owner === TOGETHER.ringOwner) rings++;
    }
  }
  return { names, worst, rings };
}

describe('TOGETHER: together-or-apart boss moves', () => {
  // The fights run while the file is collected (as the Fury tests do), so a slow CI runner can't time an it() out.
  // Seed 4: since LAST_FOE (5zzzzzj) reshuffled the rolls, seed 3's fight ends without a ring (1 of 16 seeds; the rest have 2-8).
  const bellows = fight('foundry', 4, 'emberwright', 'hero-t4', 4);
  const kiln = fight('kiln', 2, 'lumen');
  it('every launch place boss has one, and no share of it can pass the 40% cap', () => {
    for (const id of ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline', 'hammerdeep'] as const) {
      const boss = DUNGEONS[id].boss;
      expect(boss, id).toBeTruthy();
    }
    const kinds = Object.keys(TOGETHER.moves);
    expect(kinds.sort()).toEqual(['colossus', 'grandmotherSlag', 'hessa', 'kilnMother', 'lensmother', 'maelra', 'nhevra', 'ondrel', 'oskel', 'regent', 'vorhulm', 'ysmeret']);
    for (const m of Object.values(TOGETHER.moves)) if (m?.hit !== undefined) expect(m.hit).toBeLessThanOrEqual(TOGETHER.cap);
    const S = TOGETHER.stack;
    expect(TOGETHER.cap).toBe(0.4);
    for (const v of [S.solo, S.miss, S.share / S.need, TOGETHER.spread.hit, TOGETHER.spread.solo, TOGETHER.spread.planted]) expect(v).toBeLessThanOrEqual(TOGETHER.cap);
  });

  it('the Dowager Bellows: Heavy Draught, a gold ring a solo hero walks into', () => {
    const r = bellows;
    expect(r.w.summary().victory).toBe(true);
    expect(r.names.length).toBeGreaterThan(0);
    expect(new Set(r.names)).toEqual(new Set(['Heavy Draught']));
    expect(r.rings).toBeGreaterThan(0);
    expect(r.ringsOk).toBeGreaterThan(0);
    expect(r.bursts).toBe(0);
    expect(r.worst).toBeGreaterThan(0);
    expect(r.worst).toBeLessThanOrEqual(TOGETHER.cap);
  });

  it('the Kiln Mother: Hot Mark, a red mark that bursts round the hero (solo: planted where you stood, the bot steps off)', () => {
    const r = kiln;
    expect(r.w.summary().victory).toBe(true);
    expect(new Set(r.names)).toEqual(new Set(['Hot Mark']));
    expect(r.bursts).toBeGreaterThan(0);
    expect(r.marked).toBeGreaterThan(0);
    expect(r.rings).toBe(0);
    // Batch 16 step 5za: alone the mark stays where it showed; the bot walks off it, so it never pays the planted share.
    expect(r.worst).toBeLessThan(TOGETHER.spread.planted);
  });

  it('alone, the planted mark costs a hero who stands still TOGETHER.spread.planted and one who walks off nothing (step 5za)', () => {
    for (const still of [true, false]) {
      const w = new World({ seed: 3, dungeon: 'kiln', tier: 2, omens: [], cls: 'lumen', halls: true });
      let paid = 0, bursts = 0;
      const proto = w as unknown as { hurtPlayer(a: number, s?: number, u?: boolean, c?: string): void; player: { maxHp: number } };
      const hurt = proto.hurtPlayer.bind(w);
      proto.hurtPlayer = (a, s, u, c) => { if (c === 'Hot Mark') paid += a / proto.player.maxHp; hurt(a, s, u, c); };
      let spot: { x: number; y: number } | null = null;
      while (w.state !== 'ended' && w.time < 900 && !bursts) {
        if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
        const inp = botInput(w);
        if (w.tgMarkT > 0) {
          expect(w.tgPlanted).toBe(true);
          spot ??= { x: w.tgSpotX, y: w.tgSpotY };
          // The spot stays put while the hero moves.
          expect([w.tgSpotX, w.tgSpotY]).toEqual([spot.x, spot.y]);
        }
        w.step(w.tgMarkT > 0 && still ? { x: 0, y: 0 } : inp);
        for (const ev of w.events as SimEvent[]) if (ev.type === 'tgBurst') bursts++;
      }
      expect(bursts).toBe(1);
      if (still) expect(paid).toBeGreaterThanOrEqual(TOGETHER.spread.planted - 1e-6);
      else expect(paid).toBe(0);
    }
  });

  it('never in the opening fight (the first delve is tuned to be lost, then won)', { timeout: 30000 }, () => {
    const w = new World({ seed: 2, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright', halls: true, firstDelve: true } as WorldOptions);
    let n = 0;
    while (w.state !== 'ended' && w.time < 400) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(botInput(w));
      for (const ev of w.events as SimEvent[]) if (ev.type === 'castDone' && ev.id === 'together') n++;
    }
    expect(n).toBe(0);
  });

  it('raid bosses too: Grandmother Slag\'s Full Ladle, its share kept under the cap through the Crucible\'s raid hits', () => {
    expect(RAID_BOSS.hit.crucible).toBeGreaterThan(1);
    const r = raid('crucible', 8, 1);
    expect(r.names.length).toBeGreaterThan(0);
    expect(new Set(r.names)).toEqual(new Set(['Full Ladle']));
    expect(r.rings).toBeGreaterThan(0);
    expect(r.worst).toBeGreaterThan(0);
    expect(r.worst).toBeLessThanOrEqual(TOGETHER.cap + 1e-9);
  });
});
