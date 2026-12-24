import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { JOB_ROLL } from '../sim/halls';
import { BATCH, ERROR_MSG, EVENT_NAMES, ErrorLog, EventQueue, MAX_QUEUE, NEW_SESSION_MS, QUIT_AFTER_MS, QueuedEvent, RunWatch, STALL_MS, Sender, Telemetry, WatchedWorld, platformOf, beatWorn, trimMessage, watchErrors, wornScores } from '../client/telemetry';
import { applyRun, equippedItems, keyLevelOf, keyPlayed, newHero, pickKey, type HeroProfile } from '../sim/hero';
import { buyCraft, craftRank, CRAFT_RANKS } from '../sim/content/craft';
import { CHEST_KINDS } from '../sim/content/chests';

function memStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}
function sender(result: { ok: boolean; offline: boolean }) {
  const sent: QueuedEvent[][] = [];
  const send: Sender = async (b) => { sent.push(b); return result; };
  return { sent, send };
}

describe('play event queue', () => {
  it('keeps at most 200 events, oldest dropped, and survives a reload', () => {
    const store = memStore();
    const q = new EventQueue(sender({ ok: true, offline: false }).send, store, 'b1');
    for (let i = 0; i < MAX_QUEUE + 25; i++) q.push('fight_end', { i });
    expect(q.items).toHaveLength(MAX_QUEUE);
    expect(q.items[0].data.i).toBe(25);
    const again = new EventQueue(sender({ ok: true, offline: false }).send, store, 'b1');
    expect(again.items).toHaveLength(MAX_QUEUE);
  });

  it('sends in batches of 50 and empties on success', async () => {
    const s = sender({ ok: true, offline: false });
    const q = new EventQueue(s.send, memStore(), 'b1', 'web');
    for (let i = 0; i < 120; i++) q.push('run_start');
    await q.flush();
    expect(s.sent.map((b) => b.length)).toEqual([BATCH, BATCH, 20]);
    expect(q.items).toHaveLength(0);
    const e = s.sent[0][0];
    expect(e.session).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(e).toMatchObject({ event: 'run_start', build: 'b1', platform: 'web' });
    expect('tries' in e).toBe(false);
  });

  it('keeps events offline and drops a refused batch after 3 tries', async () => {
    const off = sender({ ok: false, offline: true });
    const q = new EventQueue(off.send, memStore());
    q.push('app_open');
    for (let i = 0; i < 5; i++) await q.flush();
    expect(q.items).toHaveLength(1);
    const no = sender({ ok: false, offline: false });
    const r = new EventQueue(no.send, memStore());
    r.push('app_open');
    await r.flush();
    await r.flush();
    expect(r.items).toHaveLength(1);
    await r.flush();
    expect(r.items).toHaveLength(0);
  });

  it('Off clears what is waiting and sends nothing', async () => {
    const store = memStore();
    const s = sender({ ok: true, offline: false });
    const q = new EventQueue(s.send, store);
    q.push('app_open');
    q.enabled = false;
    expect(q.items).toHaveLength(0);
    q.push('run_start');
    await q.flush();
    expect(s.sent).toHaveLength(0);
    expect(new EventQueue(s.send, store).enabled).toBe(false);
    q.enabled = true;
    q.push('run_start');
    expect(q.items).toHaveLength(1);
  });

  it('platform is web unless the store app says ios or android', () => {
    expect(platformOf({})).toBe('web');
    expect(platformOf({ Capacitor: { getPlatform: () => 'ios' } })).toBe('ios');
    expect(platformOf({ Capacitor: { getPlatform: () => 'electron' } })).toBe('web');
  });
});

type Pack = NonNullable<WatchedWorld['halls']>['packs'][number];
function hallsWorld(packs: Pack[]): WatchedWorld & { halls: { packs: Pack[] } } {
  return { time: 0, hallsOn: true, halls: { packs }, events: [] };
}

describe('RunWatch', () => {
  it('times each Halls pack from awake to cleared, as tools/matrix.ts', () => {
    const out: Record<string, unknown>[] = [];
    const r = new RunWatch('r1', (_e, d) => out.push(d));
    const w = hallsWorld([
      { enc: 'a', role: 'A', state: 'asleep' },
      { enc: 'c', role: 'C', state: 'asleep' },
      { enc: 'x', role: 'B', state: 'asleep' }, // a fork door that left without a fight
      { enc: 'shrine', role: 'B', state: 'asleep' },
    ]);
    w.time = 5; w.halls.packs[0].state = 'awake'; r.watch(w);
    w.time = 12.34; w.halls.packs[0].state = 'cleared'; r.watch(w);
    w.time = 20; w.halls.packs[1].state = 'awake'; w.halls.packs[2].state = 'cleared'; w.halls.packs[3].state = 'awake'; r.watch(w);
    w.time = 50; w.halls.packs[1].state = 'cleared'; w.halls.packs[3].state = 'cleared'; r.watch(w);
    expect(out).toEqual([
      { run: 'r1', kind: 'trash', enc: 'a', secs: 7.3, won: true },
      { run: 'r1', kind: 'named', enc: 'c', secs: 30, won: true },
    ]);
    w.time = 60; w.events = [{ type: 'bossSpawn' }]; r.watch(w);
    w.time = 140; w.events = []; r.end(w, true);
    expect(out[2]).toEqual({ run: 'r1', kind: 'boss', enc: 'boss', secs: 80, won: true });
    expect(r.fights).toBe(3);
  });

  it('a loss logs the fight it was lost in', () => {
    const out: Record<string, unknown>[] = [];
    const r = new RunWatch('r2', (_e, d) => out.push(d));
    const w = hallsWorld([{ enc: 'a', role: 'A', gate: 'named', state: 'asleep' }]);
    w.time = 3; w.halls.packs[0].state = 'awake'; r.watch(w);
    w.time = 9; r.end(w, false);
    expect(out).toEqual([{ run: 'r2', kind: 'named', enc: 'a', secs: 6, won: false }]);
  });

  it('arena fights (a run with no map) come from encounter events', () => {
    const out: Record<string, unknown>[] = [];
    const r = new RunWatch('r3', (_e, d) => out.push(d));
    const w: WatchedWorld = { time: 1, hallsOn: false, events: [{ type: 'encounterStart', index: 0, id: 'e1' }] };
    r.watch(w);
    w.time = 4; w.events = [{ type: 'namedSpawn', index: 0 }]; r.watch(w);
    w.time = 21; w.events = [{ type: 'encounterClear', index: 0, id: 'e1' }]; r.watch(w);
    expect(out).toEqual([{ run: 'r3', kind: 'named', enc: 'e1', secs: 20, won: true }]);
  });
});

describe('Telemetry', () => {
  function setup() {
    let t = 1_000_000;
    const store = memStore();
    const s = sender({ ok: true, offline: false });
    const tel = new Telemetry(s.send, store, 'b1', 'web', () => t);
    const names = () => tel.queue.items.map((e) => e.event);
    return { tel, store, names, advance: (ms: number) => { t += ms; }, s };
  }
  const run = { dungeon: 'kiln', tier: 1, cls: 'emberwright', heroes: 1, bots: 0, mode: 'delve' as const, omens: [], opening: false };
  const world = (time: number): WatchedWorld => ({ time, hallsOn: true, halls: { packs: [] }, events: [] });

  it('marks only the first open on a device as first', () => {
    const { tel, store } = setup();
    tel.appOpen('portrait', '3d');
    const again = new Telemetry(async () => ({ ok: true, offline: false }), store, 'b1');
    again.appOpen('landscape', '2d');
    expect(tel.queue.items[0].data).toEqual({ first: true, view: 'portrait', renderer: '3d' });
    expect(again.queue.items.at(-1)!.data.first).toBe(false);
  });

  it('a delve: run_start, picks, run_end with the cause only on a loss', () => {
    const { tel, names } = setup();
    tel.pick(['a'], 'a'); // no run yet: not logged
    tel.startRun(run);
    tel.pick(['a', 'b', 'c'], 'b');
    tel.endRun(world(95.4), { won: false, fights: 2, level: 4, cause: 'Ashbuck', embers: 6, opening: false });
    expect(names()).toEqual(['run_start', 'draft_pick', 'run_end']);
    const end = tel.queue.items[2].data;
    expect(end).toMatchObject({ won: false, secs: 95, fights: 2, level: 4, cause: 'Ashbuck', embers: 6 });
    expect(end.run).toBe(tel.queue.items[0].data.run);
    expect(tel.runId).toBeNull();
    tel.startRun(run);
    tel.endRun(world(80), { won: true, fights: 5, level: 6, cause: 'Ashbuck', embers: 9, opening: false });
    expect('cause' in tel.queue.items.at(-1)!.data).toBe(false);
    expect('blueprint' in tel.queue.items.at(-1)!.data).toBe(false);
  });

  it('run_end names the Blueprint the run found (1.0 CP4 step 5), and the privacy page says so', () => {
    const { tel } = setup();
    tel.startRun(run);
    tel.endRun(world(70), { won: true, fights: 5, level: 3, embers: 8, opening: false, blueprint: 'kilnWash' });
    expect(tel.queue.items.at(-1)!.data).toMatchObject({ won: true, blueprint: 'kilnWash' });
    expect(readFileSync('client/public/privacy.html', 'utf8')).toMatch(/any Blueprint found/);
    // main.ts passes the rewards' Blueprint into run_end.
    expect(readFileSync('client/main.ts', 'utf8')).toMatch(/blueprint: rewards\.blueprint/);
  });

  it('hidden a minute mid-delve counts as a quit; a short look away does not', () => {
    const { tel, names, advance } = setup();
    tel.startRun(run);
    tel.hidden(30);
    advance(QUIT_AFTER_MS - 1000);
    tel.shown('portrait', '3d');
    expect(names()).toEqual(['run_start', 'session_end']);
    tel.hidden(40);
    advance(QUIT_AFTER_MS);
    tel.shown('portrait', '3d');
    expect(names().at(-1)).toBe('quit_mid_run');
    expect(tel.queue.items.at(-1)!.data).toMatchObject({ secs: 40, fight: 0 });
  });

  it('away half an hour starts a new session with its own id', () => {
    const { tel, advance } = setup();
    tel.appOpen('portrait', '3d');
    const first = tel.queue.session;
    tel.hidden();
    advance(NEW_SESSION_MS);
    tel.shown('portrait', '3d');
    expect(tel.queue.session).not.toBe(first);
    expect(tel.queue.items.at(-1)).toMatchObject({ event: 'app_open', data: { first: false } });
  });

  it('closing the page mid-delve is a quit', () => {
    const { tel, names } = setup();
    tel.startRun(run);
    tel.closing(12);
    expect(names()).toEqual(['run_start', 'quit_mid_run']);
  });
});

describe('server and privacy page match the client', () => {
  const sql = readFileSync('supabase/migrations/0010_play_events.sql', 'utf8');
  it('the table and log_events take the same event names', () => {
    const lists = [...sql.matchAll(/event[^\n]* in \(([^)]+)\)/g)].map((m) => [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]));
    expect(lists.length).toBe(2);
    for (const l of lists) expect(l).toEqual([...EVENT_NAMES]);
  });
  it('Delete my account clears play events, and the table has no ip column', () => {
    expect(sql).toMatch(/delete from public\.play_events\s+where user_id = uid;/);
    const table = sql.slice(sql.indexOf('create table public.play_events'), sql.indexOf(');', sql.indexOf('create table public.play_events')));
    const cols = [...table.matchAll(/^\s+([a-z_]+)\s+[a-z]/gm)].map((m) => m[1]);
    expect(cols).toEqual(['id', 'user_id', 'session', 'event', 'build', 'platform', 'data', 'at']);
    expect(sql).toMatch(/interval '13 months'/);
  });
  it('the privacy page names play statistics, the off switch and 13 months', () => {
    const page = readFileSync('client/public/privacy.html', 'utf8');
    expect(page).not.toMatch(/no analytics/);
    expect(page).toMatch(/<h2>Play statistics<\/h2>/);
    expect(page).toMatch(/<b>Play stats<\/b> to <b>Off<\/b>/);
    expect(page).toMatch(/kept for 13 months/);
  });
});

// Batch step 3 (roadmap "Next batch", 11 Dec 2026): run_start's `dares` and run_end's jar, job room, Fusions, Boss Rush
// legs and Deeper Door, read from a scripted run. Data fields only, so the table (migration 0010) is unchanged.
describe('the event log sees the new systems', () => {
  function setup() {
    const store = memStore();
    const tel = new Telemetry(async () => ({ ok: true, offline: false }), store, 'b1', 'web');
    const data = (e: string) => tel.queue.items.filter((i) => i.event === e).map((i) => i.data);
    return { tel, data, names: () => tel.queue.items.map((i) => i.event) };
  }
  const run = { dungeon: 'kiln', tier: 3, cls: 'slagbinder', heroes: 1, bots: 0, mode: 'delve' as const, omens: [], opening: false };
  const play = (w: World, tel: Telemetry, until: number) => {
    while (w.state !== 'ended' && w.time < until) {
      if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
      w.step(botInput(w));
      tel.watch(w);
    }
  };

  it('a scripted Kiln delve: dares on run_start; jar, job room, Fusions and the Deeper Door on run_end', () => {
    JOB_ROLL.force = 'ember';
    try {
      const { tel, data, names } = setup();
      // Seed 14 (an even one; the bot loses 12 since the cannon's reach is 340, 24 Dec): the bot takes the fork's easy door, the job room. The sim keeps the Dare (a solo delve).
      const w = new World({ seed: 14, dungeon: 'kiln', tier: 3, cls: 'slagbinder', halls: true, omens: [], dares: ['closeRanks'] });
      tel.startRun(run);
      expect(names()).toEqual([]); // run_start waits for the first sim step
      play(w, tel, 1500);
      expect(w.summary().victory).toBe(true);
      expect(data('run_start')[0].dares).toEqual(['closeRanks']);
      // A Fusion the hero took (the bot's draft may not reach one; the field reads the run's Sparks).
      w.talents.crackLine = 1;
      tel.endRun(w, { won: true, fights: 5, level: w.player.level, embers: 7, opening: false, deeper: w.deeperOpen });
      expect(w.deeperOpen).toBe(true);
      expect(names()).not.toContain('run_end'); // waits for the Deeper Door's card
      tel.deeper('taken', w);
      expect(w.goDeeper()).toBe(true);
      const at = w.time;
      play(w, tel, w.time + 300);
      tel.deeperEnd(w, w.deeperWon);
      const end = data('run_end');
      expect(end).toHaveLength(1);
      expect(end[0].run).toBe(data('run_start')[0].run);
      expect(end[0].jar).toBe(w.jar?.result ?? 'sealed');
      expect(['spark', 'relic', 'embers', 'cracked', 'sealed']).toContain(end[0].jar);
      const job = end[0].job as { kind: string; secs: number; done: boolean };
      expect(job.kind).toBe('ember');
      expect(job.done).toBe(true);
      expect(job.secs).toBeGreaterThan(5);
      expect(job.secs).toBeLessThan(120);
      expect(end[0].fusions).toEqual(['crackLine']);
      expect(end[0].deeper).toBe(w.deeperWon ? 'won' : 'lost');
      expect(end[0].deeperSecs).toBeCloseTo(w.time - at, 0);
      expect('legs' in end[0]).toBe(false);
      // Small enough for the table's 1 KB check on `data`.
      expect(JSON.stringify(end[0]).length).toBeLessThan(600);
    } finally {
      JOB_ROLL.force = '';
    }
  });

  it('no Dares kept by the sim (a party) means no dares field', () => {
    const { tel, data } = setup();
    const w = new World({ seed: 1, tier: 4, party: [{ cls: 'lumen' }], dares: ['warded'] });
    tel.startRun(run);
    tel.watch(w);
    expect('dares' in data('run_start')[0]).toBe(false);
  });

  it('run_start still goes out if the run ends before a sim step, and before any other event', () => {
    const { tel, names } = setup();
    tel.startRun(run);
    tel.hidden(0);
    expect(names()).toEqual(['run_start', 'session_end']);
  });

  it('the Deeper Door: left sends at once; no choice sends "offered" when the next run starts or the page hides', () => {
    const w: WatchedWorld = { time: 200, hallsOn: true, halls: { packs: [] }, events: [] };
    const a = setup();
    a.tel.startRun(run);
    a.tel.endRun(w, { won: true, fights: 5, level: 5, embers: 4, opening: false, deeper: true });
    a.tel.deeper('left');
    expect(a.data('run_end')[0].deeper).toBe('left');
    a.tel.startRun(run);
    a.tel.endRun(w, { won: true, fights: 5, level: 5, embers: 4, opening: false, deeper: true });
    a.tel.startRun(run);
    expect(a.data('run_end')[1].deeper).toBe('offered');
    a.tel.endRun(w, { won: true, fights: 5, level: 5, embers: 4, opening: false, deeper: true });
    a.tel.deeper('taken', w);
    a.tel.hidden(0);
    expect(a.data('run_end')[2].deeper).toBe('taken');
    // A loss or a run with no door never waits, and carries no deeper field.
    a.tel.startRun(run);
    a.tel.endRun(w, { won: false, fights: 2, level: 5, embers: 1, opening: false, deeper: false });
    expect('deeper' in a.data('run_end')[3]).toBe(false);
  });

  it('a job room lost in, an unreached jar, and Boss Rush legs', () => {
    const { tel, data } = setup();
    tel.startRun(run);
    const packs: NonNullable<WatchedWorld['halls']>['packs'] = [{ enc: 'kilnB', role: 'B', state: 'asleep', job: { kind: 'hearth' } }];
    const w = (time: number, jar: WatchedWorld['jar']): WatchedWorld => ({ time, hallsOn: true, halls: { packs }, events: [], jar });
    tel.watch(w(10, { state: 'hidden' }));
    packs[0].state = 'awake';
    tel.watch(w(20, { state: 'hidden' }));
    tel.endRun(w(32.44, { state: 'hidden' }), { won: false, fights: 1, level: 2, embers: 1, opening: false });
    const end = data('run_end')[0];
    expect(end.job).toEqual({ kind: 'hearth', secs: 12.4, done: false });
    expect('jar' in end).toBe(false);
    expect('fusions' in end).toBe(false);
    tel.startRun({ ...run, mode: 'rush' });
    tel.endRun(w(50, null), { won: true, fights: 2, level: 9, embers: 20, opening: false, legs: [61.26, 74.04] });
    expect(data('run_end')[1].legs).toEqual([61.3, 74]);
    expect(readFileSync('client/main.ts', 'utf8')).toMatch(/legs: done\.legs/);
  });

  it('the privacy page names the new fields', () => {
    const page = readFileSync('client/public/privacy.html', 'utf8');
    expect(page).toMatch(/Dares/);
    expect(page).toMatch(/Sealed Jar/);
    expect(page).toMatch(/Deeper Door/);
    expect(page).toMatch(/job room/);
    expect(page).toMatch(/Fusions/);
    expect(page).toMatch(/Boss Rush/);
  });
});

// Batch 17 step 8: the chest's kind, the Key's level and whether it was a lower pick, whether anything won beat what was
// worn, Refires since the last delve and Delver's Craft ranks. Fields in `data` only: no new event name, no migration.
describe('the event log sees the loot chase (batch 17 step 8)', () => {
  function setup(store = memStore()) {
    const tel = new Telemetry(async () => ({ ok: true, offline: false }), store, 'b1', 'web');
    const data = (e: string) => tel.queue.items.filter((i) => i.event === e).map((i) => i.data);
    return { tel, data, store };
  }
  const run = { dungeon: 'kiln', tier: 15, cls: 'emberwright', heroes: 1, bots: 0, mode: 'keys' as const, omens: [], opening: false };
  const hero = (): HeroProfile => {
    const h = newHero();
    Object.assign(h, { cls: 'emberwright', level: 20, maxTier: 15, embers: 5000, keys: { kiln: 9 }, keyBest: { kiln: 8 } });
    return h;
  };

  it('a scripted Key run: level, lower pick and Craft on run_start; chest and better on run_end', () => {
    const h = hero();
    buyCraft(h);
    buyCraft(h);
    pickKey(h, 'kiln', 4);
    const level = keyPlayed(h, 'kiln');
    const { tel, data } = setup();
    const w = new World({ seed: 4, dungeon: 'kiln', tier: 15, cls: 'emberwright', halls: true, omens: [], keyLevel: level, gear: equippedItems(h), invulnerable: true });
    tel.startRun({ ...run, key: level, keyLower: level < keyLevelOf(h, 'kiln'), craft: craftRank(h) });
    for (let i = 0; i < 30; i++) { if (w.state === 'draft') w.choose(botChoose(w), 0); else w.step(botInput(w)); tel.watch(w); }
    expect(data('run_start')[0]).toMatchObject({ mode: 'keys', key: 4, keyLower: true, craft: 2 });
    expect('refires' in data('run_start')[0]).toBe(false);
    // The delve is won: banked as main.ts does.
    const before = wornScores(h);
    const rewards = applyRun(h, 4, { ...w.summary(), victory: true }, false, [], []);
    tel.endRun(w, { won: true, fights: 3, level: 6, embers: 9, opening: false, chest: rewards.chest?.kind, better: beatWorn(before, h, rewards.items) });
    const end = data('run_end')[0];
    expect(CHEST_KINDS).toContain(end.chest);
    expect(end.chest).toBe(rewards.chest!.kind);
    expect(end.better).toBe(true); // a hero wearing nothing: any piece is better
  });

  it('logs each delve once: the first sim step sends one run_start, not two', () => {
    const { tel, data } = setup();
    tel.startRun({ ...run, craft: 0 });
    for (let i = 0; i < 3; i++) tel.watch({ time: i, hallsOn: true, halls: { packs: [] }, events: [] });
    expect(data('run_start')).toHaveLength(1);
  });

  it('own Key has no keyLower, a plain delve no key, and a run with no gear neither chest nor better', () => {
    const { tel, data } = setup();
    const w: WatchedWorld = { time: 60, hallsOn: true, halls: { packs: [] }, events: [] };
    tel.startRun({ ...run, key: 9, keyLower: false, craft: 0 });
    tel.endRun(w, { won: false, fights: 1, level: 3, embers: 2, opening: false });
    expect(data('run_start')[0]).toMatchObject({ key: 9, craft: 0 });
    expect('keyLower' in data('run_start')[0]).toBe(false);
    expect('chest' in data('run_end')[0]).toBe(false);
    expect('better' in data('run_end')[0]).toBe(false);
    tel.startRun({ ...run, mode: 'delve', craft: 0 });
    tel.watch(w);
    expect('key' in data('run_start')[1]).toBe(false);
  });

  it('beatWorn: worse gear is no, a better piece in the Bags, one put on and a raised worn piece are yes', () => {
    // A won Key gives a real piece to compare with; `strong` wears it, `weak` wears the same piece much weaker.
    const src = hero();
    const [it] = applyRun(src, 4, { ...new World({ seed: 4, dungeon: 'kiln', tier: 15 }).summary(), victory: true, keyLevel: 9 }, false, [], []).items;
    const at = (id: string, k: number) => ({ ...it, id, treasure: undefined, ilvl: Math.round(it.ilvl * k), stats: it.stats.map((s) => ({ ...s, value: s.value * k })) });
    const wearing = (k: number, won: number) => {
      const h = hero();
      const [a, b] = [at('worn', k), at('won', won)];
      h.inventory = [a, b];
      h.equipped = { [it.slot]: 'worn' };
      return { h, a, b };
    };
    const worse = wearing(2, 1);
    expect(beatWorn(new Map([...wornScores(worse.h)]), worse.h, [worse.b])).toBe(false);
    const better = wearing(1, 2);
    const was = wornScores(better.h);
    expect(beatWorn(was, better.h, [better.b])).toBe(true);
    better.h.equipped = { [it.slot]: 'won' };
    expect(beatWorn(was, better.h, [better.b])).toBe(true);
    const raised = wearing(1, 1);
    const then = wornScores(raised.h);
    expect(beatWorn(then, raised.h, [])).toBe(false);
    raised.a.stats = raised.a.stats.map((s) => ({ ...s, value: s.value * 2 }));
    expect(beatWorn(then, raised.h, [])).toBe(true);
  });

  it('Refires are counted over a page load, sent once with the next run_start, and forgotten with Play stats Off', () => {
    const w: WatchedWorld = { time: 1, hallsOn: true, halls: { packs: [] }, events: [] };
    const a = setup();
    a.tel.refired();
    a.tel.refired();
    const b = setup(a.store); // the page loaded again
    b.tel.refired();
    b.tel.startRun({ ...run, craft: 5 });
    b.tel.watch(w);
    b.tel.startRun({ ...run, craft: 5 });
    b.tel.watch(w);
    expect(b.data('run_start').map((d) => d.refires)).toEqual([3, undefined]);
    b.tel.refired();
    b.tel.enabled = false;
    b.tel.refired();
    expect(a.store.m.has('horders.refires.v1')).toBe(false);
  });

  it('main.ts and hub.ts pass them, the privacy page names them, and a full row stays under 1 KB', () => {
    const main = readFileSync('client/main.ts', 'utf8');
    expect(main).toMatch(/chest: rewards\.chest\?\.kind, better: /);
    expect(main).toMatch(/key: runOpts\.keyLevel, keyLower: /);
    expect(main.match(/craft: craftRank\(hero\)/g)).toHaveLength(2);
    expect(readFileSync('client/hub.ts', 'utf8')).toMatch(/if \(ok && refire\) telemetry\.refired\(\)/);
    const page = readFileSync('client/public/privacy.html', 'utf8');
    for (const words of [/Delver's Key run's level and whether you picked a lower Key/, /Delver's Craft ranks/, /Refires you bought/, /kind of chest you won/, /better than what you wore/]) expect(page).toMatch(words);
    expect(CRAFT_RANKS).toHaveLength(5);
  });
});

describe('crash and error counts (roadmap batch 3 step 6)', () => {
  function setup(store = memStore(), build = 'b1') {
    const tel = new Telemetry(async () => ({ ok: true, offline: false }), store, build, 'web');
    const ends = () => tel.queue.items.filter((i) => i.event === 'session_end');
    return { tel, store, ends };
  }
  const run = { dungeon: 'glarewell', tier: 3, cls: 'lumen', heroes: 1, bots: 0, mode: 'delve' as const, omens: [], opening: false };
  /** A fake page: listeners by type, frames run by hand. */
  function page() {
    const on: Record<string, ((e: unknown) => void)[]> = {};
    let next: ((t: number) => void) | null = null;
    let visible = true;
    return {
      p: {
        addEventListener: (t: string, fn: (e: never) => void) => { (on[t] ??= []).push(fn as (e: unknown) => void); },
        requestAnimationFrame: (fn: (t: number) => void) => { next = fn; },
        visible: () => visible,
      },
      fire: (t: string, e: unknown = {}) => (on[t] ?? []).forEach((f) => f(e)),
      frame: (t: number) => next?.(t),
      setVisible: (v: boolean) => { visible = v; },
    };
  }

  it('reads the counts from a forced error into session_end, then starts again from zero', () => {
    const { tel, ends } = setup();
    tel.appOpen('portrait', '3d');
    try {
      throw new TypeError('forced: hero is undefined');
    } catch (e) {
      tel.error('error', e, 'index-abc.js:1:2345');
    }
    tel.startRun(run);
    tel.error('rejection', new Error('boom'));
    tel.error('rejection', new Error('boom'));
    tel.hidden();
    const errors = ends()[0].data.errors as ErrorLog;
    expect(errors).toEqual({
      error: 1, rejection: 2,
      first: [
        { k: 'error', m: 'TypeError: forced: hero is undefined', p: 'hub', f: 'index-abc.js:1:2345' },
        { k: 'rejection', m: 'Error: boom', p: 'glarewell' },
      ],
    });
    tel.shown('portrait', '3d');
    tel.hidden();
    expect('errors' in ends()[1].data).toBe(false);
    // Small enough for the table's 1 KB check on `data`, even with every kind and three long samples.
    for (let i = 0; i < 9; i++) tel.error((['error', 'rejection', 'glLost', 'stall'] as const)[i % 4], 'x'.repeat(200) + i, 'a'.repeat(60) + '.js:99999:99999');
    tel.hidden();
    expect((ends()[2].data.errors as ErrorLog).first).toHaveLength(3);
    expect(JSON.stringify(ends()[2].data).length).toBeLessThan(700);
  });

  it('trims messages to one line, cuts web addresses to the file name, and skips ResizeObserver noise', () => {
    expect(trimMessage('Failed to fetch https://abc.supabase.co/rest/v1/rpc/log_events?x=1\n  at foo')).toBe('Failed to fetch log_events at foo');
    expect(trimMessage('y'.repeat(300))).toHaveLength(ERROR_MSG);
    expect(trimMessage({ code: 7 })).toBe('{"code":7}');
    const { tel } = setup();
    tel.error('error', 'ResizeObserver loop completed with undelivered notifications.');
    expect(tel.errors.error).toBeUndefined();
  });

  it('page events: script errors, rejections, a lost WebGL context and a frame over 2 s in front', () => {
    const { tel } = setup();
    const pg = page();
    watchErrors(tel, pg.p);
    pg.fire('error', { message: 'Uncaught Error: forced', error: new Error('forced'), filename: 'https://horders.app/assets/index-9f.js?v=1', lineno: 3, colno: 40 });
    pg.fire('error', { target: 'an <img> that failed to load' });
    pg.fire('unhandledrejection', { reason: 'nope' });
    pg.fire('webglcontextlost');
    pg.frame(1000);
    pg.frame(1016);
    pg.frame(1016 + STALL_MS + 500);
    // Hidden, then back: the long gap is the tab in the background, not a stall.
    pg.setVisible(false);
    pg.fire('visibilitychange');
    pg.setVisible(true);
    pg.frame(60_000);
    pg.frame(60_016);
    expect(tel.errors).toMatchObject({ error: 1, rejection: 1, glLost: 1, stall: 1 });
    expect(tel.errors.first[0]).toEqual({ k: 'error', m: 'Error: forced', p: 'hub', f: 'index-9f.js:3:40' });
  });

  it('a page that died in front sends a late session_end for its own session and build at the next open', () => {
    const store = memStore();
    const a = setup(store, 'old');
    a.tel.appOpen('portrait', '3d');
    a.tel.error('glLost', 'WebGL context lost');
    const oldSession = a.tel.queue.session;
    // No hidden(): the page was killed. Next open, on a new build:
    const b = setup(store, 'new');
    b.tel.appOpen('portrait', '3d');
    const late = b.ends();
    expect(late).toHaveLength(1);
    expect(late[0]).toMatchObject({ session: oldSession, build: 'old', data: { late: true, gone: true, errors: { glLost: 1 } } });
    // A clean exit (hidden) leaves nothing late.
    b.tel.hidden();
    const c = setup(store, 'new');
    c.tel.appOpen('portrait', '3d');
    expect(c.ends().filter((e) => e.data.late)).toHaveLength(1); // only b's earlier late row, kept in the stored queue
  });

  it('Play stats Off forgets the counts kept on the device', () => {
    const { tel, store } = setup();
    tel.appOpen('portrait', '3d');
    tel.error('error', 'x');
    expect(store.m.has('horders.errors.v1')).toBe(true);
    tel.enabled = false;
    expect(store.m.has('horders.errors.v1')).toBe(false);
    tel.error('error', 'y');
    expect(store.m.has('horders.errors.v1')).toBe(false);
  });

  it('the privacy page says errors are counted', () => {
    const page = readFileSync('client/public/privacy.html', 'utf8');
    expect(page).toMatch(/errors and crashes/i);
  });
});
