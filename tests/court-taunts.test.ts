import { describe, expect, it } from 'vitest';
import { World, TICK, BOIL_TAUNT, type SimEvent } from '../sim/world';
import { DUNGEONS } from '../sim/content/dungeon';
import { KILN_TAUNTS } from '../sim/content/kilnmother';
import { COURT_TAUNTS, courtTaunt, type CourtBoss, type CourtSay } from '../sim/content/court';

/** Batch 5 step 5 (roadmap.md): every boss has a voice. The Court's voice rules are world.md's voice guide. */
const BANNED = /\b(ancient|eldritch|arcane|void|titan|abyss|abyssal|celestial|infernal|primal|primordial|ethereal|mystic|mystical|nexus|essence|realm|destiny|chosen|forsaken|cursed|unholy|everlasting|eternal|legend|legendary|epic|unleash|embark|journey|adventure)\b|shadow/i;
const BOSSES = Object.keys(COURT_TAUNTS) as CourtBoss[];
const firstSentence = (l: string): string => /^.*?[.!?](?=\s|$)/.exec(l)?.[0] ?? l;

describe('the Court speaks (batch 5 step 5)', () => {
  const all = BOSSES.flatMap((b) => Object.values(COURT_TAUNTS[b]).flat());

  it('the eleven silent bosses each have about 8 lines on every moment, in the Court\'s voice, none repeated', () => {
    expect(BOSSES).toHaveLength(11);
    // Every place's boss but the Kiln Mother.
    expect(new Set(BOSSES)).toEqual(new Set(Object.values(DUNGEONS).map((d) => d.boss).filter((b) => b !== 'kilnMother')));
    for (const b of BOSSES) {
      const lines = Object.values(COURT_TAUNTS[b]).flat();
      expect(lines.length, b).toBeGreaterThanOrEqual(8);
      for (const say of ['enter', 'fury', 'last', 'heroLow', 'heroFalls', 'falls', 'boil'] as CourtSay[]) expect(COURT_TAUNTS[b][say].length, `${b} ${say}`).toBeGreaterThan(0);
    }
    for (const l of all) {
      expect(l.split(/\s+/).length, l).toBeLessThanOrEqual(12);
      expect(l, l).not.toMatch(/!|—|\.\.\.|…/);
      expect(l, l).not.toMatch(BANNED);
      // A short phone shows the first sentence on one line beside the boss's name (client/ui.ts banner). A rough guard:
      // tools/tauntfit.cjs measures the real banner at 320x568 (every line passed at 38 chars or fewer).
      expect(firstSentence(l).length, l).toBeLessThanOrEqual(38);
    }
    const every = [...all, ...Object.values(KILN_TAUNTS).flat(), BOIL_TAUNT.kilnMother];
    expect(new Set(every).size).toBe(every.length);
    // The vision's launch count is about 100 boss taunts.
    expect(every.length).toBeGreaterThanOrEqual(100);
  });

  it('a line is picked from the seed alone, and every line can come up', () => {
    for (const b of BOSSES) for (const say of Object.keys(COURT_TAUNTS[b]) as CourtSay[]) {
      expect(courtTaunt(b, say, 7)).toBe(courtTaunt(b, say, 7));
      const seen = new Set<string>();
      for (let seed = 1; seed < 200; seed++) seen.add(courtTaunt(b, say, seed));
      expect(seen.size, `${b} ${say}`).toBe(COURT_TAUNTS[b][say].length);
    }
  });

  for (const d of Object.values(DUNGEONS).filter((x) => x.boss !== 'kilnMother')) {
    const boss = d.boss as CourtBoss;
    it(`${d.name}: ${boss} says at least 3 different lines in a seeded fight, in its name, and none twice`, () => {
      const w = new World({ seed: 5, dungeon: d.id, tier: Math.max(d.unlockTier, 3), omens: [], route: [boss], invulnerable: true });
      const said: { say: string; line: string; who?: string }[] = [];
      const step = (s: number, until?: () => boolean) => {
        for (let n = 0; n < s / TICK && w.state !== 'ended' && !(until?.()); n++) {
          if (w.state === 'draft') { w.choose(0); continue; }
          // Uncle Glut digests a swallowed hero even when invulnerable: no swallowing here, so the fight ends on the boss.
          (w as unknown as { swallowT: number }).swallowT = 99;
          w.step({ x: 0, y: 0 });
          for (const ev of w.events as SimEvent[]) if (ev.type === 'bossSay') said.push({ say: ev.say, line: ev.line, who: ev.who });
        }
      };
      step(90, () => w.bossSpawned);
      expect(w.bossSpawned).toBe(true);
      const q = w as unknown as { damageEnemy(i: number, a: number, c: boolean): void };
      step(4);
      // Knock her down in steps (Fury bosses step at 80/60/40/20%), and let each line come out.
      for (const to of [0.7, 0.5, 0.3, 0.15]) {
        const b = w.enemies[w.bossIndex];
        if (!b.alive) break;
        if (b.hp > b.maxHp * to) q.damageEnemy(w.bossIndex, b.hp - b.maxHp * to, false);
        step(8);
      }
      for (let k = 0; k < 20 && w.state !== 'ended'; k++) {
        const b = w.enemies[w.bossIndex];
        if (b?.alive) q.damageEnemy(w.bossIndex, b.hp + 1, false);
        step(0.5);
      }
      const lines = said.map((s) => s.line);
      expect(new Set(lines).size, lines.join(' | ')).toBe(lines.length);
      expect(lines.length, lines.join(' | ')).toBeGreaterThanOrEqual(3);
      for (const s of said) {
        expect(COURT_TAUNTS[boss][s.say as CourtSay], s.say).toContain(s.line);
        expect(s.who).toBe(w.enemies[w.bossIndex].def.name);
      }
      expect(said[0].say).toBe('enter');
      expect(said.map((s) => s.say)).toContain('falls');
    });
  }
});
