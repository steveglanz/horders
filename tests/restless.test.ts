import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { World, RESTLESS } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

/** The opening's Kiln Mother, just spawned (bot play up to her). */
function openingBoss(): World {
  const w = new World({ seed: 1, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true, firstDelve: true, unlockLevel: 1 });
  while (w.state !== 'ended' && w.time < 600 && !(w.bossIndex >= 0 && w.enemies[w.bossIndex].alive)) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w));
  }
  expect(w.bossIndex).toBeGreaterThanOrEqual(0);
  return w;
}

describe('RESTLESS (Steve, 11 Dec: a boss nobody lets hit them does something)', () => {
  it('the opening Kiln Mother, not let to land a hit for 10 s, warns, then calls Hounds and walks faster', () => {
    const w = openingBoss();
    const b = w.enemies[w.bossIndex];
    const seen: string[] = [];
    let warnAt = 0, goAt = 0;
    // Test-only: nothing she does lands, so she never calms.
    const proto = World.prototype as any;
    const hurt = proto.hurtPlayer;
    proto.hurtPlayer = function () { /* nothing lands */ };
    try {
      while (w.state === 'running' && w.time < 200 && !goAt) {
        w.step({ x: 0, y: 0 });
        for (const ev of w.events) if (ev.type === 'bossRestless') {
          seen.push(ev.stage);
          if (ev.stage === 'warn' && !warnAt) warnAt = w.time;
          if (ev.stage === 'go') goAt = w.time;
        }
      }
    } finally { proto.hurtPlayer = hurt; }
    expect(seen).toEqual(['warn', 'go']);
    expect(goAt - warnAt).toBeGreaterThan(0.5);
    const hounds = w.enemies.filter((e) => e.alive && e.restHound);
    expect(hounds.length).toBe(RESTLESS.hounds.first);
    expect(b.restN).toBe(1);
  });

  it('a hit she lands calms her: count back to 0', () => {
    const w = openingBoss();
    const b = w.enemies[w.bossIndex];
    b.restN = 2;
    b.restCalm = 9;
    (w as any).hurtPlayer(5, w.bossIndex);
    expect(b.restN).toBe(0);
    expect(b.restCalm).toBe(0);
  });
});

describe('RESTLESS on the Dowager Bellows: Bellows Draw', () => {
  it('not let to land a hit for 10 s, she pulls the hero in and shows her fire cone at them', () => {
    const hero: HeroProfile = toTreasures(JSON.parse(readFileSync(new URL('../tools/heroes/matrix/emberwright/hero-t4.json', import.meta.url), 'utf8')));
    const w = new World({ seed: 3, dungeon: 'foundry', tier: 4, omens: [], cls: 'emberwright', halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId });
    while (w.state !== 'ended' && w.time < 900 && !w.bossSpawned) {
      if (w.state === 'draft') w.choose(botChoose(w));
      else w.step(botInput(w));
    }
    expect(w.enemies[w.bossIndex].kind).toBe('maelra');
    const b = w.enemies[w.bossIndex];
    const proto = World.prototype as any;
    const hurt = proto.hurtPlayer;
    proto.hurtPlayer = function () { /* nothing lands */ };
    let go = '';
    try {
      while (w.state === 'running' && w.time < 900 && !go) {
        w.step({ x: 0, y: 0 });
        for (const ev of w.events) if (ev.type === 'bossRestless' && ev.stage === 'go') go = ev.name;
      }
      expect(go).toBe('Bellows Draw');
      const cone = w.telegraphs.find((t) => t.alive && t.shape === 'cone' && t.owner === w.bossIndex && t.r === RESTLESS.draw.reach);
      expect(cone).toBeDefined();
      const d0 = Math.hypot(w.player.x - b.x, w.player.y - b.y);
      for (let k = 0; k < 20; k++) w.step({ x: 0, y: 0 });
      const d1 = Math.hypot(w.player.x - b.x, w.player.y - b.y);
      if (d0 > b.def.radius + 40) expect(d1).toBeLessThan(d0);
    } finally { proto.hurtPlayer = hurt; }
    expect(b.restN).toBe(1);
  });
});

/** The Glarewell 7 boss fight (the Glass Heir), a geared Emberwright bot played up to her. */
function glassHeir(): World {
  const hero: HeroProfile = toTreasures(JSON.parse(readFileSync(new URL('../tools/heroes/matrix/emberwright/hero-t6.json', import.meta.url), 'utf8')));
  const w = new World({ seed: 2, dungeon: 'glarewell', tier: 7, omens: [], cls: 'emberwright', halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId });
  while (w.state !== 'ended' && w.time < 900 && !w.bossSpawned) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w));
  }
  return w;
}

describe('RESTLESS on the Glass Heir: Glass Doubles', () => {
  it('not let to land a hit for 10 s, she stands Glass Doubles in the hero\'s path; they beam, and one hit breaks one', () => {
    const w = glassHeir();
    expect(w.enemies[w.bossIndex].kind).toBe('lensmother');
    const proto = World.prototype as any;
    const hurt = proto.hurtPlayer;
    proto.hurtPlayer = function () { /* nothing lands */ };
    let go = '';
    try {
      while (w.state === 'running' && w.time < 900 && !go) {
        w.step({ x: 0, y: 0 });
        for (const ev of w.events) if (ev.type === 'bossRestless' && ev.stage === 'go') go = ev.name;
      }
      expect(go).toBe('Glass Doubles');
      const doubles = () => w.enemies.map((e, i) => ({ e, i })).filter(({ e }) => e.alive && e.kind === 'glassDouble');
      expect(doubles().length).toBe(RESTLESS.glass.first);
      // Test-only: the hero's own autos would break them at once; keep them standing to see them beam.
      for (const { e } of doubles()) e.hp = e.maxHp = 1e9;
      // Each beams at the hero within a few seconds (unless a Glare or a gold circle holds it), as its own red cone.
      let beam = false;
      for (let k = 0; k < 240 && !beam && w.state === 'running'; k++) {
        w.step({ x: 0, y: 0 });
        beam = w.telegraphs.some((t) => t.alive && t.shape === 'cone' && t.owner >= 0 && w.enemies[t.owner]?.kind === 'glassDouble');
      }
      expect(beam).toBe(true);
      // One hit breaks it, and its beam goes with it.
      const rest = doubles().slice(1).map(({ i }) => i);
      const { i, e: d } = doubles()[0];
      d.hp = d.maxHp = 1;
      (w as any).damageEnemy(i, 1, false);
      expect(w.enemies[i].alive).toBe(false);
      expect(w.telegraphs.some((t) => t.alive && t.owner === i)).toBe(false);
      // Left alone, the rest shatter by themselves.
      for (let k = 0; k < Math.ceil(RESTLESS.glass.life * 30) + 5; k++) w.step({ x: 0, y: 0 });
      for (const k of rest) expect(w.enemies[k].alive && w.enemies[k].kind === 'glassDouble').toBe(false);
    } finally { proto.hurtPlayer = hurt; }
  });

  it('a Glass Double\'s beam that lands calms her', () => {
    const w = glassHeir();
    const b = w.enemies[w.bossIndex];
    const j = (w as any).spawn('glassDouble', w.player.x + 100, w.player.y);
    b.restN = 2;
    b.restCalm = 9;
    (w as any).hurtPlayer(1, j);
    expect(b.restN).toBe(0);
    expect(b.restCalm).toBe(0);
  });
});

describe('RESTLESS on the Banked Queen: Snuffer Hunt', () => {
  it('not let to land a hit for 10 s, Snuffers rise round the hero and hunt them; not while a gold ring is up', () => {
    const hero: HeroProfile = toTreasures(JSON.parse(readFileSync(new URL('../tools/heroes/matrix/emberwright/hero-t10.json', import.meta.url), 'utf8')));
    const w = new World({ seed: 2, dungeon: 'coldmarrow', tier: 10, omens: [], cls: 'emberwright', halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId });
    while (w.state !== 'ended' && w.time < 900 && !w.bossSpawned) {
      if (w.state === 'draft') w.choose(botChoose(w));
      else w.step(botInput(w));
    }
    const b = w.enemies[w.bossIndex];
    expect(b.kind).toBe('nhevra');
    const proto = World.prototype as any;
    const hurt = proto.hurtPlayer;
    proto.hurtPlayer = function () { /* nothing lands */ };
    try {
      // A gold ring is up when her warning runs out: she holds the move.
      b.restCalm = RESTLESS.after;
      (w as any).addTelegraph('circle', w.player.x + 200, w.player.y, 60, 0, 0, 30, 0, 'soak');
      let go = '';
      for (let k = 0; k < 150 && !go; k++) {
        w.step({ x: 0, y: 0 });
        for (const ev of w.events) if (ev.type === 'bossRestless' && ev.stage === 'go') go = ev.name;
      }
      expect(go).toBe('');
      expect(b.restWarn).toBeGreaterThan(0);
      for (const t of w.telegraphs) if (t.kind === 'soak') t.alive = false;
      for (let k = 0; k < 60 && !go; k++) {
        w.step({ x: 0, y: 0 });
        for (const ev of w.events) if (ev.type === 'bossRestless' && ev.stage === 'go') go = ev.name;
      }
      expect(go).toBe('Snuffer Hunt');
      const hunt = w.enemies.filter((e) => e.alive && e.restHound && e.kind === 'snuffer');
      expect(hunt.length).toBe(RESTLESS.snuffers.first);
      for (const s of hunt) expect(Math.hypot(s.x - w.player.x, s.y - w.player.y)).toBeLessThan(RESTLESS.snuffers.ring + 40);
    } finally { proto.hurtPlayer = hurt; }
  });
});
