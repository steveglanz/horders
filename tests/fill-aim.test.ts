import { describe, expect, it } from 'vitest';
import { World, FILL_AIM, FILL_BOT_AIM } from '../sim/world';
import { botInput } from '../sim/bot';

// Batch 15 step 13a2 (docs/design/fight-danger.md): with Fill bots, part of each trash pack goes for the real hero.
type Inner = {
  spawn(kind: string, x: number, y: number): number;
  targetOf(i: number, dt: number): number;
  enemies: { aimReal?: boolean; aimBot?: number; x: number; y: number }[];
  acting: number;
  encounter: number;
  route: string[];
  fillBotInRoom(): boolean;
  heroPlayer(k: number): { hp: number; maxHp: number };
  startEncounter(): void;
  threat: { amounts: Record<string, number>; target: string | null }[];
  heroes: { id: string }[];
};

function party(fillBots: number): World {
  return new World({
    seed: 3, dungeon: 'hammerdeep', tier: 5, cls: 'emberwright', heroLevel: 9,
    party: [{ cls: 'bulwark', name: 'b1' }, { cls: 'lumen', name: 'b2' }, { cls: 'duskblade', name: 'b3' }], fillBots,
  } as never);
}

describe('FILL_AIM', () => {
  it('marks ranged/charging trash and every other walking trash foe, never a boss', () => {
    const w = party(3) as unknown as Inner;
    const charger = w.spawn('andiron', 300, 0);
    const a = w.spawn('ashling', 300, 40), b = w.spawn('ashling', 300, 80);
    expect(w.enemies[charger].aimReal).toBe(true);
    // Step 5b: one picked foe goes for a bot, so count both kinds of pick.
    expect([a, b].filter((k) => w.enemies[k].aimReal || w.enemies[k].aimBot !== undefined).length).toBe(1);
    expect(FILL_AIM.every).toBe(2);
  });

  it('an aimed foe goes for the real hero even when the bot tank holds its threat', () => {
    const w = party(3) as unknown as Inner;
    const i = w.spawn('andiron', 300, 0);
    w.threat[i].amounts[w.heroes[1].id] = 1e6; // the bot Bulwark is far ahead on threat
    w.threat[i].target = w.heroes[1].id;
    expect(w.targetOf(i, 0.016)).toBe(0);
  });

  it('a human party keeps threat: nothing is aimed', () => {
    const w = party(0) as unknown as Inner;
    const i = w.spawn('andiron', 300, 0);
    expect(w.enemies[i].aimReal).toBe(false);
    w.threat[i].amounts[w.heroes[1].id] = 1e6;
    expect(w.targetOf(i, 0.016)).toBe(1);
  });
});

// Batch 16 step 5b (docs/design/fight-danger.md "Step 5b built"): the Fill bots get hurt in the rooms too.
describe('FILL_BOT_AIM', () => {
  it('sends every second pick at a bot that does not tank, in turn, never at the bot Bulwark', () => {
    const w = party(3) as unknown as Inner;
    const picks = [0, 1, 2, 3, 4, 5].map((k) => w.spawn('andiron', 300, k * 30)); // Chargers: every one is picked
    const bots = picks.map((i) => w.enemies[i].aimBot);
    expect(bots.filter((b) => b === undefined).length).toBe(3);
    expect(bots.filter((b) => b !== undefined)).toEqual([2, 3, 2]); // the Lumen, the Duskblade, the Lumen
    expect(picks.filter((i) => w.enemies[i].aimReal).length).toBe(3);
    expect(FILL_BOT_AIM.every).toBe(2);
  });

  it('a foe sent at a bot goes for it over the bot tank\'s threat', () => {
    const w = party(3) as unknown as Inner;
    w.spawn('andiron', 300, 0);
    const i = w.spawn('andiron', 300, 40);
    expect(w.enemies[i].aimBot).toBe(2);
    w.threat[i].amounts[w.heroes[1].id] = 1e6;
    w.threat[i].target = w.heroes[1].id;
    expect(w.targetOf(i, 0.016)).toBe(2);
  });

  it('only Fill bots in a room count; a human party sends nothing at anyone', () => {
    const w = party(3) as unknown as Inner;
    w.acting = 0;
    expect(w.fillBotInRoom()).toBe(false);
    w.acting = 2;
    expect(w.fillBotInRoom()).toBe(true);
    w.acting = 0;
    const h = party(0) as unknown as Inner;
    const i = h.spawn('andiron', 300, 0);
    h.spawn('andiron', 300, 40);
    expect(h.enemies[i].aimBot).toBeUndefined();
    h.acting = 2;
    expect(h.fillBotInRoom()).toBe(false);
  });

  it('botInput still runs for a Fill bot in a room', () => {
    const w = party(3);
    w.use(2);
    const inp = botInput(w, 1);
    w.use(0);
    expect(Number.isFinite(inp.x) && Number.isFinite(inp.y)).toBe(true);
  });
});
