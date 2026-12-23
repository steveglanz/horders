import { beforeAll, describe, expect, it } from 'vitest';
import { chestPick, moreLine } from '../client/winflow';
import { equip, newHero, treasureLines, type RunRewards, type TreasureNote } from '../sim/hero';
import { MYTHICS, TREASURES, TREASURE_IDS, WEAPON_FX, ruleId, treasureValue, type Item, type TreasureId } from '../sim/content/items';
import { SETS, SET_TUNING, type SetId } from '../sim/content/sets';
import { setChipTip } from '../sim/content/chiptips';
import { RANK_WORDS, effectText, ruleText, setBonusText, setShare } from '../sim/content/ruletext';

// The item card lives in the HUD module, which asks the page for its address as it loads.
let itemHtml: typeof import('../client/ui').itemHtml;
beforeAll(async () => {
  const g = globalThis as { location?: unknown };
  g.location ??= { search: '', hostname: 'localhost', href: 'http://localhost/' };
  ({ itemHtml } = await import('../client/ui'));
});

// Batch 16 step 5zzzn (5zzzm panel, veteran): "gear tells one story".
const item = (id: string, slot: Item['slot'], ilvl: number, extra: Partial<Item> = {}): Item =>
  ({ id, slot, rarity: 'epic', ilvl, name: `Piece ${id}`, stats: [{ stat: 'power', value: ilvl }], ...extra });
const treasure = (t: TreasureId, rank: number, id = 't', ilvl = 50): Item =>
  item(id, TREASURES[t].slot, ilvl, { treasure: t, rank, name: TREASURES[t].name, ...TREASURES[t].rule } as Partial<Item>);
const strip = (html: string) => html.replace(/<[^>]+>/g, ' ');
/** The words for a number, as digits. */
const digits = (s: string) => s.replace(/half (?=health|damage)/g, '50% ').replace(/half of/g, '50% of').replace(/twice/g, '2 times').replace(/doubled/g, '2 times').replace(/first small/g, 'first 1 small');
const nums = (s: string) => (digits(s).match(/\d+(\.\d+)?/g) ?? []).map(Number);
const byRule = TREASURE_IDS.map((t) => TREASURES[t]);

describe('a Treasure says one number for its effect, at every rank', () => {
  it('the effect line holds the number the rank line holds', () => {
    for (const t of byRule) {
      if ('set' in t.rule) continue;
      const id = ruleId(t.rule) as keyof typeof RANK_WORDS;
      for (const rank of [1, 2, 3]) {
        // "5th orb x3.75", "Execution doubles below 55%": the rank's own number is the last one in its line.
        const own = nums(t.rankText[rank - 1]).pop()!;
        expect(nums(effectText(id, rank)), `${t.name} rank ${rank}: ${effectText(id, rank)}`).toContain(own);
        const card = strip(itemHtml(treasure(t.id, rank)));
        expect(card).toContain(effectText(id, rank));
        // The rank line's number is the one the fight reads.
        const v = treasureValue(id, rank);
        expect([v, v * 100, (v - 1) * 100, (1 - v) * 100].some((x) => Math.abs(x - own) < 0.51), `${t.name}: ${v} vs ${own}`).toBe(true);
        if (rank > 1 && v !== treasureValue(id, 1)) expect(card).not.toContain(effectText(id, 1));
      }
    }
  });

  it('every rule has one spot in its text for the number, and rank 1 reads as the text', () => {
    for (const [id, [words, at]] of Object.entries(RANK_WORDS)) {
      const text = id in MYTHICS ? MYTHICS[id as keyof typeof MYTHICS].text : WEAPON_FX[id as keyof typeof WEAPON_FX].text;
      expect(text.split(words).length, id).toBe(2);
      expect(nums(at(treasureValue(id, 1))), id).toEqual(nums(words));
      expect(effectText(id as keyof typeof RANK_WORDS)).toBe(text);
    }
  });

  it('a rank 3 set Treasure prints its bonuses a quarter stronger, on the card, the chip and its tip', () => {
    for (const set of Object.keys(SETS) as SetId[]) {
      for (const k of [0, 1] as const) {
        expect(setBonusText(set, k, 2)).toBe(SETS[set].bonus[k]);
        const shares = [...SETS[set].bonus[k].matchAll(/([\d.]+)%/g)].map((m) => Number(m[1]) * 1.25);
        const top = [...setBonusText(set, k, 3).matchAll(/([\d.]+)%/g)].map((m) => Number(m[1]));
        // The Relayer's second bonus is only the ally's, at the ally's own rank.
        if (set === 'relay' && k === 1) expect(top).toEqual([SET_TUNING.rlDamage * 100]);
        else expect(Math.abs(top[0] - shares[0]), `${set} ${k}`).toBeLessThan(0.006);
      }
    }
    const card = strip(itemHtml(treasure('kilnMothersMitts', 3)));
    expect(card).toContain('+12.5% damage for 8s');
    expect(card).not.toContain('+10% damage');
    expect(setShare('kilnbreaker', SET_TUNING.kbDamage)).toBe('+10%');
    expect(setShare('kilnbreaker', SET_TUNING.kbDamage, 3)).toBe('+12.5%');
    expect(setChipTip('kilnbreaker', 0, false, 3)).toContain('+12.5%');
  });

  it('the Journal reads the held rank', () => {
    expect(ruleText(TREASURES.heirsPrism.rule, 3)).toBe('Your attacks deal 22% extra damage to a nearby foe.');
    expect(ruleText(TREASURES.queensQuilt.rule, 3)).toContain('22 Heat');
    expect(ruleText(TREASURES.stokersLastTongs.rule, 3)).toContain('3.75 times');
  });
});

describe('the chest says what you wear went up', () => {
  const tongs = (n: Partial<TreasureNote>): TreasureNote => ({ treasure: 'stokersLastTongs', rank: 3, ...n });
  function wearing(...worn: Item[]) {
    const h = newHero();
    h.inventory = [];
    h.equipped = {};
    for (const it of worn) { h.inventory.push(it); equip(h, it.id); }
    return h;
  }
  const win = (items: Item[], treasures: TreasureNote[]): RunRewards => ({ heroXp: 1, items, levelsGained: 0, embersGained: 1, treasures, chest: { kind: 'hoard', items } } as unknown as RunRewards);

  it("the veteran's Key +20: the weapon leads, the new ring is named under it", () => {
    const h = wearing(treasure('stokersLastTongs', 3, 'w', 55), item('r', 'ring', 60));
    const ring = treasure('tastersRing', 1, 'n', 40);
    h.inventory.push(ring);
    const p = chestPick(win([ring], [tongs({ embers: 35 }), tongs({ ilvl: [54, 55] }), tongs({ roll: 11 })]), h);
    expect(p).toMatchObject({ name: "The Stoker's Last Tongs", kind: 'Treasure weapon', up: 'Your weapon goes up: iLvl 54 to 55', newTreasure: "The Taster's Ring" });
    expect(moreLine(p)).toBe("New Treasure: The Taster's Ring. Also: 1 copy of a Treasure you already have");
  });

  it('a new Treasure that is for you still leads, and the worn piece that went up is said under it', () => {
    const h = wearing(treasure('stokersLastTongs', 3, 'w', 55), item('r', 'ring', 10));
    const ring = treasure('tastersRing', 1, 'n', 40);
    h.inventory.push(ring);
    const p = chestPick(win([ring], [tongs({ ilvl: [54, 55] })]), h);
    expect(p.name).toBe("The Taster's Ring");
    expect(p.also).toBe('Also up: your weapon, iLvl 54 to 55');
  });

  it('two worn pieces up: the better news leads, the other is under it; two copies of one read as one rise', () => {
    const h = wearing(treasure('stokersLastTongs', 3, 'w', 57), treasure('tastersRing', 2, 'r', 50));
    const p = chestPick(win([], [{ treasure: 'tastersRing', rank: 2 }, tongs({ ilvl: [54, 55] }), tongs({ ilvl: [55, 57] })]), h);
    expect(p.up).toBe('Your weapon goes up: iLvl 54 to 57');
    expect(p.also).toBe('Also up: your ring, rank 1 to 2');
    expect(moreLine(p)).toBe('');
  });

  it('a spare Treasure that went up does not push a new one off', () => {
    const h = wearing(item('w', 'weapon', 90), item('r', 'ring', 60));
    const ring = treasure('tastersRing', 1, 'n', 40);
    h.inventory.push(treasure('stokersLastTongs', 3, 's', 55), ring);
    expect(chestPick(win([ring], [tongs({ ilvl: [54, 55] })]), h).name).toBe("The Taster's Ring");
  });

  it('More: a Treasure that went up is not also "at its best"', () => {
    const lines = treasureLines([tongs({ embers: 35 }), tongs({ ilvl: [54, 55] }), tongs({ embers: 35 })]);
    expect(lines.length).toBe(2);
    expect(lines[0]).toMatch(/took a better copy: iLvl 54 to 55/);
    expect(lines[1]).toBe("2 more copies of your Stoker's Last Tongs: 70 embers instead.");
  });
});
