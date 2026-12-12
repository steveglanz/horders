import { describe, expect, it } from 'vitest';
import { BOT_PING, BotPings, type PingWorld } from '../client/botpings';
import { World } from '../sim/world';

/** A 4-hero party, the last two Fill with bots stand-ins. */
function party(): PingWorld & { players: { hp: number; maxHp: number; interrupts?: number; healsGiven?: number }[]; threat: { forced: string | null; forcedT: number }[] } {
  const players = [0, 1, 2, 3].map(() => ({ hp: 100, maxHp: 100 }));
  return {
    fillBots: 2,
    heroes: ['a', 'b', 'c', 'd'].map((id) => ({ id })),
    threat: [{ forced: null, forcedT: 0 }],
    players,
    heroData: (k: number) => ({ player: players[k] }),
  };
}

describe('bot pings', () => {
  it('shows a kick, a heal and a taunt on the bot that did it, and nothing for real heroes', () => {
    const w = party();
    const bp = new BotPings();
    expect(bp.update(w, 0)).toEqual([]);
    w.players[2].interrupts = 1;
    w.players[3].healsGiven = 1;
    w.players[1].interrupts = 1; // a real ally: no ping
    expect(bp.update(w, 0.1)).toEqual([{ hero: 2, kind: 'kick', t: 0 }, { hero: 3, kind: 'heal', t: 0 }]);
    w.threat[0] = { forced: 'd', forcedT: 3 };
    const p = bp.update(w, 3);
    expect(p).toEqual([{ hero: 3, kind: 'taunt', t: 0 }]);
    // The taunt ticking down is not a new taunt.
    w.threat[0].forcedT = 2.5;
    expect(bp.update(w, 3.5).map((x) => x.kind)).toEqual(['taunt']);
    expect(bp.update(w, 3 + BOT_PING.life + 0.01)).toEqual([]);
  });

  it('throttles heals, lets a kick cut in, and marks a low bot until it is healed or down', () => {
    const w = party();
    const bp = new BotPings();
    bp.update(w, 0);
    w.players[3].healsGiven = 1;
    expect(bp.update(w, 1)[0].kind).toBe('heal');
    w.players[3].healsGiven = 2;
    bp.update(w, 3);
    // Second heal 2 s later is inside BOT_PING.again.heal: the first ping just runs out.
    expect(bp.update(w, 1 + BOT_PING.life + 0.01)).toEqual([]);
    w.players[3].interrupts = 1;
    expect(bp.update(w, 3.1)[0]).toMatchObject({ hero: 3, kind: 'kick' });
    w.players[2].hp = 20;
    expect(bp.update(w, 10)).toEqual([{ hero: 2, kind: 'low', t: -1 }]);
    w.players[2].hp = 0;
    expect(bp.update(w, 10.1)).toEqual([]);
  });

  it('the sim counts a heal landed on an ally (Player.healsGiven)', () => {
    const w = new World({ seed: 7, dungeon: 'hammerdeep', tier: 4, omens: [], cls: 'lumen', halls: true, party: [{ cls: 'bulwark', name: 'Bulwark' }] } as never);
    const healer = w.heroData(0).player;
    const tank = w.heroData(1).player;
    tank.hp = tank.maxHp * 0.5;
    w.healAllies(healer.x, healer.y, 5000, 20);
    expect(healer.healsGiven).toBe(1);
    tank.hp = tank.maxHp;
    w.healAllies(healer.x, healer.y, 5000, 20);
    expect(healer.healsGiven).toBe(1);
  });
});
