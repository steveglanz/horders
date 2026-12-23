import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { ALT_OPTIONS, CLASSES, CLASS_IDS } from '../sim/content/classes';
import type { ClassId } from '../sim/content/emberwright';
import * as D from '../sim/content/dungeon';
import { BOSS_BRIEFS, SHORT_TIP } from '../client/shorttips';
import { partyHitLine, ROLE_BRIEF, tankHitLine } from '../client/herowords';

// Batch 17 step 11e: a call in a fight names something the hero you play can do now.
const party = (cls: ClassId, mates: ClassId[]) => new World({ seed: 5, dungeon: 'hammerdeep', tier: 6, cls, party: mates.map((c) => ({ cls: c })), partySize: mates.length + 1 });
const ready = (w: World) => { w.player.heat = 100; w.player.gcd = 0; w.player.cds = w.player.cds.map(() => 0); };
/** Every skill name any class can carry on its bar. */
const SKILLS = CLASS_IDS.flatMap((c) => [...CLASSES[c].abilities.map((a) => a.name), ...ALT_OPTIONS[c].map((o) => o.def.name)]);

describe('words for this hero, now', () => {
  it('a line names only skills on this hero\'s own bar, whoever the blow is on', () => {
    for (const cls of CLASS_IDS) {
      const w = party(cls, ['bulwark', 'lumen', 'duskblade']);
      const mine = w.abilities.map((a) => a.name);
      for (const full of [true, false]) {
        if (full) ready(w); else { w.player.heat = 0; w.player.cds = w.player.cds.map(() => 9); }
        for (let t = 0; t < w.heroes.length; t++) for (const line of [tankHitLine(w, t, 'him'), tankHitLine(w, t, 'her', true), partyHitLine(w)]) {
          for (const s of SKILLS) if (line.includes(s)) { expect(mine, `${cls}: ${line}`).toContain(s); expect(full || line.includes(`ave ${s} for these`), `${cls}: ${line}`).toBe(true); }
          expect(line).not.toMatch(/Tanks:|Healers:|\(bot\)/);
          expect(line.length, line).toBeLessThanOrEqual(66);
        }
      }
    }
  });
  it('the tank is told the guard while it is ready, and something true when it is not', () => {
    const w = party('bulwark', ['lumen']);
    ready(w);
    expect(tankHitLine(w, 0, 'him')).toBe("It's on you: Anvil Skin now");
    w.player.cds[2] = 9;
    expect(tankHitLine(w, 0, 'him')).toBe("It's on you: stay near your healer. Save Anvil Skin for these");
    w.heroData(1).player.hp = 0;
    expect(tankHitLine(w, 0, 'him')).toBe("It's on you: save Anvil Skin for these");
  });
  it('a tank who can take the boss back is told to', () => {
    const w = party('bulwark', ['lumen']);
    Object.defineProperty(w, 'tauntCue', { value: true });
    expect(tankHitLine(w, 1, 'him')).toMatch(/: (Shield Toss|Charge) takes him back$/);
  });
  it('the healer is told who to heal, the rest keep hitting or cover them', () => {
    const heal = party('lumen', ['bulwark']);
    expect(tankHitLine(heal, 1, 'him')).toBe(`It's on ${heal.heroes[1].name.replace(/ \(bot\)$/, '')}: heal them`);
    expect(partyHitLine(heal)).toContain('heal');
    const ember = party('emberwright', ['bulwark']);
    ready(ember);
    expect(tankHitLine(ember, 1, 'him')).toMatch(/: keep hitting him$/);
    const slag = party('slagbinder', ['bulwark']);
    ready(slag);
    expect(tankHitLine(slag, 1, 'her')).toMatch(/: Cooling Shell beside them$/);
  });
  it('a role\'s own boss brief is one short line, for a boss that has one', () => {
    for (const [id, by] of Object.entries(ROLE_BRIEF)) {
      expect(BOSS_BRIEFS.some((b) => b.boss === id), id).toBe(true);
      for (const s of Object.values(by)) { expect(s.length, s).toBeLessThanOrEqual(36); expect(s).toMatch(/^[A-Z][^.!?]*[.!]$/); }
    }
  });
  it('the words the 23 Dec panel did not understand are out of the fight tips', () => {
    const tips = [...Object.values(D.ENCOUNTERS).map((e) => e.tip), ...Object.entries(D).filter(([k, v]) => k.endsWith('_TIP') && typeof v === 'string').map(([, v]) => v as string),
      ...Object.values(D.BOSS_VERSION).flatMap((b) => Object.values(b.v).map((v) => v.does)), ...Object.values(D.DUNGEONS).map((d) => d.blurb)];
    for (const t of [...tips, ...Object.values(SHORT_TIP)]) expect(t).not.toMatch(/\bkit(e|ing)\b|\bTemper\b|\bdrag (the|her|him|each)\b/i);
    for (const e of Object.values(D.ENCOUNTERS)) if (e.tip.includes('Mirror Ward') && !e.tip.startsWith('Two casts:') && e.id !== 'brushesCrier') expect(e.tip, e.id).toContain('your own hits hurt you');
  });
});
