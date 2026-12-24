/**
 * What the small end screens say in the loss screen's hand (batch 17 step 6c): the opening's lost fight, its won one (step
 * 6d), a Boss Rush and the Deeper Door's room. client/lossflow.ts draws them; client/ui.ts hands them what its own end screen says. The
 * words are the ones those screens had, with nothing added; only their shape changes.
 */
import type { LossRow, LossView } from './lossflow';
import { wordWidth, type ChestPick } from './winflow';
import { HOME_LINES, LOSS_LINES } from './opening';
import { RUSH_RUN, type RushDone, type RushRewards } from '../sim/content/bossrush';
import type { DeeperResult } from '../sim/hero';

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The widest word one line of the drawn letters holds beside its outline. */
const LINE_W = 120;

/** A title in the drawn letters (they have no comma), on two lines when it is too wide for one. */
export function titleWords(title: string): string[] {
  const up = title.toUpperCase().replace(/[^A-Z ]/g, '');
  if (wordWidth(up) <= LINE_W) return [up];
  const w = up.split(' ');
  // The break that leaves the shorter widest line.
  let best = [up], most = Infinity;
  for (let k = 1; k < w.length; k++) {
    const two = [w.slice(0, k).join(' '), w.slice(k).join(' ')];
    const wide = Math.max(...two.map(wordWidth));
    if (wide < most) { most = wide; best = two; }
  }
  return best;
}

/** The two answers the opening taught, as one row; none when neither was used. */
function answersRow(rolls: number, stops: number): LossRow[] {
  const did = [rolls ? count(rolls, 'dodge roll') : '', stops ? `${count(stops, 'blue cast')} stopped` : ''].filter(Boolean).join(', ');
  return did ? [{ icon: 'swords', text: did, spare: true }] : [];
}

/** The opening's lost fight: how close it was, then the skill the hero takes back to her door. */
export function openingView(i: {
  boiled: boolean; first: boolean; kept: boolean; skill: string; key: string; boss?: string; left: number; rolls: number; stops: number;
}): LossView {
  const [title, why] = (i.boiled ? LOSS_LINES.title : LOSS_LINES.titleEarly).split(': ');
  const rows = answersRow(i.rolls, i.stops);
  const line = i.first ? (i.kept ? LOSS_LINES.kept : LOSS_LINES.forge)(i.skill, i.key) : LOSS_LINES.again;
  rows.push({ icon: i.first ? 'spark' : 'flame', text: line.replace(/<\/?b>/g, ''), tone: i.first ? 'new' : undefined });
  return {
    word: titleWords(title), head: why ? `${why[0].toUpperCase()}${why.slice(1)}.` : '', lead: `"${LOSS_LINES.her}"`, rows,
    meter: i.boss ? { name: i.boss, text: `${i.left}% left`, share: i.left / 100 } : undefined,
    voice: i.first ? LOSS_LINES.keeper : LOSS_LINES.keeperAgain,
  };
}

/** The opening's won fight, on the way home: what the hero gained, her one item, and the embers the button is about. */
export function homeView(i: {
  level: string; skills: string; spark?: string; item?: { name: string; kind: string; color: string }; embers: number; rolls: number; stops: number;
}): LossView {
  // "The Kiln Mother falls." leads; "Back in Wick, the Forge lights." stands over the button that goes there.
  const [falls, forge] = HOME_LINES.sub.split(/(?<=\.) /);
  const rows: LossRow[] = [];
  const up = [i.level, i.skills].filter(Boolean).join(' ');
  if (up) rows.push({ icon: 'up', text: up, tone: 'new' });
  if (i.spark) rows.push({ icon: 'spark', text: i.spark });
  if (i.item) rows.push({ icon: 'piece', text: i.item.name, value: i.item.kind, color: i.item.color });
  rows.push({ icon: 'flame', text: HOME_LINES.embers(i.embers) }, ...answersRow(i.rolls, i.stops));
  return { word: titleWords(HOME_LINES.title), head: '', lead: falls, rows, voice: `${forge} "${HOME_LINES.keeper}"` };
}

/** A Boss Rush: a row per boss, then the best time and the embers. */
export function rushView(r: RushDone, res: RushRewards, names: string[], purse: number): LossView {
  const done = r.felled === r.of;
  const rows: LossRow[] = names.slice(0, r.of).map((n, k) => {
    const text = n.replace(/^the /, 'The ');
    return k < r.felled ? { num: k + 1, text, value: clock(r.legs[k] ?? 0), tone: 'felled' }
      : k === r.felled ? { num: k + 1, text, value: 'Fell here', tone: 'stopped' } : { num: k + 1, text, value: 'Not reached', tone: 'unseen' };
  });
  if (done && res.newBest) rows.push({ icon: 'flag', text: `New best for ${r.of} bosses`, value: clock(r.time), tone: 'new' });
  else if (res.best !== undefined) rows.push({ icon: 'flag', text: `Your best for ${r.of} bosses`, value: clock(res.best), spare: true });
  else if (!done) rows.push({ icon: 'flag', text: 'Finish all of them for a best time.', spare: true });
  rows.push(res.embers
    ? { icon: 'flame', text: `+${res.embers} embers, ${RUSH_RUN.embersPerBoss} a boss`, value: `You have ${purse}` }
    : { icon: 'flame', text: `No boss felled, no embers. Each boss you fell pays ${RUSH_RUN.embersPerBoss}.` });
  return {
    word: titleWords(done ? 'Boss Rush done' : 'The Rush ends'), head: '', rows,
    lead: done ? `${r.of} bosses in ${clock(r.time)}.` : `${(names[r.felled] ?? 'A boss').replace(/^the /, 'The ')} stopped you at boss ${r.felled + 1} of ${r.of}.`,
  };
}

/** The Deeper Door's room: the piece it gave (`pick`, winflow.ts chestPick), or what the fall cost. */
export function deeperView(res: DeeperResult, purse: number, pick?: ChestPick, treasures: string[] = []): LossView {
  const you = `You have ${purse}`;
  if (!res.won) {
    return {
      word: titleWords('The deep took you'), head: '', lead: "The boss's loot is still yours.",
      rows: [{ icon: 'flame', text: res.lost ? `You lost the ${count(res.lost, 'ember')} you staked at the door.` : 'Nothing lost at the door.', value: you }],
    };
  }
  const yours = 'The room past the boss is yours.';
  const rows: LossRow[] = [{ icon: 'flame', text: `+${count(res.embers, 'ember')}, stake included`, value: you }];
  // A Treasure copy that leads the screen has said its own line.
  if (res.items.length && !pick?.copy) treasures.forEach((t) => rows.push({ icon: 'piece', text: t, spare: true }));
  const more = res.items.length - (pick?.copy ? 0 : 1);
  if (more > 0) rows.push({ icon: 'piece', text: `${count(more, 'more piece')} in your Bags` });
  if (!pick) rows.push({ icon: 'piece', text: 'No item this time' });
  return { word: titleWords('Deeper, and back'), head: pick ? yours : '', lead: pick?.name ?? yours, rows };
}
