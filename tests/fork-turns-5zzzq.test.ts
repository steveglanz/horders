import { describe, expect, it } from 'vitest';
import { World, type SimEvent } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { FORK_LINES, ForkWords } from '../client/forkwords';
import { asksUp } from '../tools/forkasks';

/** Batch 16 step 5zzzq (5zzzm panel, casual): Cousin Fork asks for one thing at a time, and each move says its answer once. */
const party = [{ cls: 'lumen' as const, name: 'l' }, { cls: 'emberwright' as const, name: 'e' }, { cls: 'duskblade' as const, name: 'd' }];

describe('Cousin Fork, one thing to do at a time', () => {
  it('no two of her moves are ever up together, through all four Fury steps, and none is starved out', () => {
    const w = new World({ seed: 5, dungeon: 'ashvents', tier: 9, omens: [], cls: 'bulwark', party, route: ['ysmeret'], invulnerable: true } as never);
    const met = new Set<string>(), named = new Set<string>();
    let most = 0, up = 0, t2 = 0;
    // Held at each health band for a while, so every Fury move gets its turns.
    const bands = [0.9, 0.78, 0.58, 0.45, 0.38, 0.18];
    let from = -1;
    while (w.time < 260 && w.state !== 'ended') {
      if (w.state === 'draft') { const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(h); const pick = botChoose(w); w.use(0); w.choose(pick, h); continue; }
      w.step(w.heroes.map((_, i) => { w.use(i); const inp = botInput(w, 1); w.use(0); return inp; }));
      const b = w.enemies.filter((e) => e.alive && e.kind === 'ysmeret');
      if (!b.length) continue;
      if (from < 0) from = w.time;
      const share = bands[Math.min(bands.length - 1, Math.floor((w.time - from) / 35))];
      const q = w as unknown as { ysPool: number };
      if (w.ysStage === 2) { t2 += 1 / 30; q.ysPool = Math.max(1, b[0].maxHp * share * 2); for (const e of b) e.hp = Math.min(e.maxHp, q.ysPool); } else b[0].hp = b[0].maxHp * share;
      const asks = asksUp(w); asks.delete('alone');
      for (const a of asks) met.add(a);
      for (const ev of w.events as SimEvent[]) if (ev.type === 'castStart' && w.enemies[ev.index]?.kind === 'ysmeret') named.add(ev.name);
      most = Math.max(most, asks.size); if (asks.size) up++;
    }
    expect(most).toBe(1);
    expect(up).toBeGreaterThan(1000);
    expect(t2).toBeGreaterThan(60);
    for (const a of ['vents', 'slam', 'scatter', 'mark', 'tines', 'bridge', 'lash'] as const) expect(met.has(a), a).toBe(true);
    for (const n of named) expect(n in FORK_LINES, n).toBe(true);
  });

  it('a move says its answer once a fight, and again after it has taken a big hit out of you', () => {
    const w = new World({ seed: 5, dungeon: 'ashvents', tier: 9, omens: [], cls: 'bulwark', party });
    const words = new ForkWords();
    for (const move of Object.keys(FORK_LINES)) {
      expect(words.line(w, move, move === 'Split Flame' ? 'Step off' : ''), move).toMatch(/\w/);
      expect(words.line(w, move), move).toBe('');
    }
    words.hit('Third Tine ×2!');
    words.hit('Bellow Slam!');
    expect(words.line(w, 'Third Tine')).toBe(FORK_LINES['Third Tine']);
    expect(words.line(w, 'Bellow Slam')).toBe('');
    expect(words.line(w, 'Glare')).toBeUndefined();
  });
});
