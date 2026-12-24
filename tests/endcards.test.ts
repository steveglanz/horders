import { describe, expect, it } from 'vitest';
import { deeperView, homeView, openingView, rushView, titleWords } from '../client/endcards';
import { LOSS_ICONS } from '../client/lossflow';
import { ART_W, LETTERS, wordWidth, type ChestPick } from '../client/winflow';
import { HOME_LINES, LOSS_LINES } from '../client/opening';

const NAMES = ['the Kiln Mother', 'Dowager Bellows', 'the Iron Uncle'];
const pick: ChestPick = { heading: 'RARE', kind: 'Rare helm', name: 'Ashen Hood', icon: 'head', more: 0 };

describe('small end screens (batch 17 step 6c)', () => {
  it('draws every title in letters it has, inside the picture', () => {
    for (const t of ['You fell', HOME_LINES.title, 'The Rush ends', 'Boss Rush done', 'Deeper, and back', 'The deep took you']) for (const w of titleWords(t)) {
      for (const ch of w.replace(/ /g, '')) expect(LETTERS[ch], ch).toBeDefined();
      expect(wordWidth(w), w).toBeLessThanOrEqual(ART_W - 6);
    }
    expect(titleWords('Deeper, and back')).toEqual(['DEEPER', 'AND BACK']);
  });

  it('the opening: what happened, how close it was, the skill to take back', () => {
    const base = { boiled: true, first: true, kept: false, skill: 'Combustion', key: '', boss: 'The Kiln Mother', left: 40, rolls: 1, stops: 2 };
    const v = openingView(base);
    expect(v.head).toBe('She boiled over.');
    expect(v.meter).toEqual({ name: 'The Kiln Mother', text: '40% left', share: 0.4 });
    expect(v.rows.map((r) => r.text)).toEqual(['1 dodge roll, 2 blue casts stopped', 'New skill unlocked: Combustion, a big hit on one target.']);
    const again = openingView({ ...base, first: false, boiled: false, boss: undefined, rolls: 0, stops: 0 });
    expect([again.head, again.meter, again.rows.map((r) => r.text), again.voice]).toEqual(['', undefined, [LOSS_LINES.again], LOSS_LINES.keeperAgain]);
  });

  it('the opening won: she falls, what the hero gained, the embers, then the Forge', () => {
    const v = homeView({ level: 'Hero level 2!', skills: 'New skill: Blink', spark: 'New Spark: Cinder Tide', item: { name: 'Ashen Hood', kind: 'Rare helm', color: '#5af' }, embers: 45, rolls: 2, stops: 1 });
    expect([v.word, v.lead, v.voice]).toEqual([['VICTORY'], 'The Kiln Mother falls.', 'Back in Wick, the Forge lights. "Bring more."']);
    expect(v.rows.map((r) => r.text)).toEqual(['Hero level 2! New skill: Blink', 'New Spark: Cinder Tide', 'Ashen Hood', HOME_LINES.embers(45), '2 dodge rolls, 1 blue cast stopped']);
    expect(v.rows.every((r) => LOSS_ICONS[r.icon!])).toBe(true);
    expect(homeView({ level: '', skills: '', embers: 1, rolls: 0, stops: 0 }).rows.map((r) => r.text)).toEqual([HOME_LINES.embers(1)]);
  });

  it('a Boss Rush: one row a boss, then the best time and the embers', () => {
    const lost = rushView({ felled: 1, of: 3, time: 39, legs: [39] }, { embers: 2, newBest: false }, NAMES, 57);
    expect(lost.lead).toBe('Dowager Bellows stopped you at boss 2 of 3.');
    expect(lost.rows.map((r) => r.value)).toEqual(['0:39', 'Fell here', 'Not reached', undefined, 'You have 57']);
    const done = rushView({ felled: 3, of: 3, time: 158, legs: [39, 54, 65] }, { embers: 6, newBest: true, best: 158 }, NAMES, 57);
    expect(done.rows.at(-2)).toMatchObject({ text: 'New best for 3 bosses', value: '2:38' });
    expect(done.rows.every((r) => r.num || LOSS_ICONS[r.icon!])).toBe(true);
  });

  it('the Deeper Door: the piece leads a win, the stake is told on a fall', () => {
    const won = deeperView({ won: true, embers: 14, lost: 0, items: [{}, {}] as never }, 57, pick);
    expect([won.head, won.lead]).toEqual(['The room past the boss is yours.', 'Ashen Hood']);
    expect(won.rows.map((r) => r.text)).toEqual(['+14 embers, stake included', '1 more piece in your Bags']);
    expect(deeperView({ won: false, embers: 0, lost: 1, items: [] }, 57).rows[0].text).toBe('You lost the 1 ember you staked at the door.');
    expect(deeperView({ won: false, embers: 0, lost: 0, items: [] }, 57).rows[0].text).toBe('Nothing lost at the door.');
  });
});
