// Play driver for AI playtesters: one real browser running the built game, driven one command at a time.
// The game is FROZEN between commands (scene warp 0), so a slow tester never dies while thinking;
// each move/hold/cast command runs the game for the time it names, then freezes it again.
//
//   npm ci && npm run build                       (once; rebuild after every git pull)
//   node tools/playdriver.cjs start [--view phone|p390|se|p320|land|tablet|desk] [--fresh|--hero tools/heroes/hero-t6.json]
//                                   [--out <dir>] [--port 7811] [--2d|--flat] [--live] [--query "localparty=1&seed=5"]
//   3D is what players see: score fun and clarity in it (15 s of fight took 7-10 s real with three browsers up, 23 Dec 2026).
//   --2d is for bug hunts and menus.
//   --flat is the QA debug view (?flat=1, client/flatart.ts): flat shapes, no art, no 3D; it keeps working once the 2D art is gone.
//   node tools/playdriver.cjs look [name]        screenshot + what is on screen (overlays, buttons, HUD, nearby foes, run.lastHitName,
//                                                run.lastButtonNote: why the last ability press couldn't fire, for 5 game s;
//                                                run.maxHpNote: the last "Max health a → b: why" line, e.g. a Relic `auto` took, for 10 game s)
//   node tools/playdriver.cjs tap "<button text>" | tap css:<selector> | tap xy:<x>,<y>
//   node tools/playdriver.cjs move <up|down|left|right|up-left|...> <ms>   hold WASD for ms of GAME time (stops early on a draft or the end)
//   node tools/playdriver.cjs stick <dir> <ms>    drag the on-screen joystick (phones) for ms
//   node tools/playdriver.cjs cast <1-4> [ms]     press an ability key, then run ms (default 300)
//                                                   during an opening "Paused:" hold any cast presses the lit button
//                                                   refused while a Spark draft is open (tap the card by name)
//                                                   (Roll, Quench or the upgraded fire) and says so; move/wait return
//                                                   at once while a hold is up, with `hold` in the reply
//   node tools/playdriver.cjs key <Key> [ms]      press any key (Enter, Escape, p, 1...)
//   node tools/playdriver.cjs wait <ms>           run the game with no input
//   node tools/playdriver.cjs fight <seconds> [orders]   standing orders in a fight (batch 17 step 9): a pair of hands with a
//                                                   person's delay and mistakes follows them and gives the controls back at
//                                                   each new danger, a low bar, a Spark pick or the end of the fight, with a
//                                                   log of what it did. NOT the game's bot: it does only what you order.
//        stay:<nearest|biggest|boss|job|here|a foe's name|x,y>   who or where to fight (job = the ember, hearth or seal, once at most one foe is near)
//        range:<px>  how far from that foe        back:<px>  step away when a foe is this close (0 = never)
//        skills:3,1  press these when lit, first one first    low:2  press this one only under 40% health   (none = no skill)
//        dodge:<yes|no|walk|block>  step off red marks (walk = never Roll; block = a Bulwark's shield)
//        gold:<yes|no>  stand in gold rings and the green quarter       kick:<yes|no>  stop blue casts with skill 4
//        hp:35  stop when your health falls under 35% (and again at half that)
//        hands:<casual|average>  casual = 0.5 s late, misses 9 of 10 marks and casts; average = 0.3 s, misses 1 in 5
//        stops:<all|low>  low = don't stop at new dangers
//        e.g. fight 15 stay:Crock range:220 skills:3,1 dodge:yes hp:50     (orders left out use the defaults in the reply)
//        The one mark or cast it stopped at counts as seen: go on, and the hands dodge or stop that one if ordered to.
//        Later ones of the same kind they see or miss as `hands` says, so step off by `move` when you see one coming.
//   node tools/playdriver.cjs auto <seconds> [warp] [boss]  the game's own bot plays (to skip ahead); say so in reports;
//                                                   `boss` stops it the moment a boss is up
//   node tools/playdriver.cjs state               JSON state only (no screenshot)
//   node tools/playdriver.cjs scroll <css-selector|page> <dy>
//   node tools/playdriver.cjs eval "<js>"         bug hunters only: run JS in the page, prints the result
//   node tools/playdriver.cjs errors              page errors and console errors so far
//   node tools/playdriver.cjs stop
//
// Every command is appended to <out>/actions.log with game time, so a report can quote exact repro steps.
// The backend (Supabase) is faked: nothing is written to the live game. Phones use isMobile + touch.
const http = require('http'); const fs = require('fs'); const path = require('path');
const { spawn } = require('child_process');

const VIEWS = {
  phone: { width: 430, height: 932, mobile: true },   // iPhone 15 Pro Max (Steve's test phone)
  p390: { width: 390, height: 844, mobile: true },    // iPhone 12-16 size: store and cold-tester shots
  se: { width: 375, height: 667, mobile: true },
  p320: { width: 320, height: 568, mobile: true },
  land: { width: 932, height: 430, mobile: true },
  tablet: { width: 820, height: 1180, mobile: true },
  desk: { width: 1280, height: 800, mobile: false },
};
const DIRS = { up: ['w'], down: ['s'], left: ['a'], right: ['d'], 'up-left': ['w', 'a'], 'up-right': ['w', 'd'], 'down-left': ['s', 'a'], 'down-right': ['s', 'd'] };
const STATE_FILE = (port) => path.resolve(`tools/shots/.playdriver-${port}.json`);

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; o[k] = v; } else o._.push(a);
  }
  return o;
}

// ------------------------------------------------------------------ standing orders (`fight`, batch 17 step 9)

/** The hands: how late they see a red mark or a cast, how often they never do, how far a step goes wrong (rad). As tools/roomfeel.ts PLAYER=casual|avg. */
const HANDS = { casual: { react: 0.5, miss: 0.9, stepErr: 0.5 }, average: { react: 0.3, miss: 0.2, stepErr: 0.5 } };
const MELEE = ['duskblade', 'bulwark'];
const YES = { yes: true, no: false };

/** "stay:Crock range:220 skills:3,1" -> an orders object, or { error }. */
function parseOrders(words, cls) {
  // What wins about as often as roomfeel's casual with that class (tools/fightorders.ts, 22 Dec 2026).
  const mine = MELEE.includes(cls) ? { range: 60, back: 30, skills: [3, 1, 2], low: 0 } : cls === 'slagbinder' ? { range: 180, back: 60, skills: [1, 3], low: 0 } : { range: 220, back: 60, skills: [3, 1], low: 2 };
  const o = { stay: 'nearest', ...mine, dodge: 'yes', gold: true, kick: true, hp: 35, hands: 'casual', stops: 'all' };
  // A foe's name may have spaces ("stay:Urn Warden"): a word with no colon goes on with the order before it.
  const list = [];
  for (const x of words.join(' ').split(/\s+/).filter(Boolean)) { if (/^[a-z]+:/i.test(x) || !list.length) list.push(x); else list[list.length - 1] += ' ' + x; }
  for (const x of list) {
    const i = x.indexOf(':'); const k = i < 0 ? x : x.slice(0, i).toLowerCase(); const v = i < 0 ? '' : x.slice(i + 1).trim(); const lv = v.toLowerCase();
    const bad = (say) => ({ error: `order "${x}": ${say}` });
    if (k === 'stay') { if (!v) return bad('stay:<nearest|biggest|boss|job|here|a foe\'s name|x,y>'); o.stay = v; }
    else if (k === 'range' || k === 'back' || k === 'hp') { const n = Number(v); if (!v || !(n >= 0) || (k === 'hp' && n > 95)) return bad(`${k}:<a number>`); o[k] = n; }
    else if (k === 'skills' || k === 'low') { if (lv !== 'none' && !/^[1-4](,[1-4])*$/.test(v)) return bad(`${k}:<1-4> or none`); const ns = lv === 'none' ? [] : v.split(',').map(Number); if (k === 'low') o.low = ns[0] ?? 0; else o.skills = ns; }
    else if (k === 'dodge') { if (!['yes', 'no', 'walk', 'block'].includes(lv)) return bad('dodge:<yes|no|walk|block>'); o.dodge = lv; }
    else if (k === 'gold' || k === 'kick') { if (!(lv in YES)) return bad(`${k}:<yes|no>`); o[k] = YES[lv]; }
    else if (k === 'hands') { if (!HANDS[lv]) return bad('hands:<casual|average>'); o.hands = lv; }
    else if (k === 'stops') { if (!['all', 'low'].includes(lv)) return bad('stops:<all|low>'); o.stops = lv; }
    else return bad('no such order; orders: stay, range, back, skills, low, dodge, gold, kick, hp, hands, stops');
  }
  return { ...o, ...HANDS[o.hands] };
}

/**
 * One tick of the hands: what to press now, from the world as a player sees it and the orders `o`. `st` is their memory,
 * kept for the whole run ({} at the start). `st.stop` set = give the controls back, and why. Runs inside the page (its
 * source is sent there), so it must not use anything outside itself. It never asks sim/bot.ts: a tester's result has
 * to come from the tester's orders.
 */
function fightHands(w, o, st) {
  const p = w.player, now = w.time;
  const melee = w.cls === 'duskblade' || w.cls === 'bulwark';
  st.seen ??= {}; st.known ??= {}; st.lit ??= []; st.log ??= []; st.did ??= { skills: {}, rolls: 0, kicks: 0, dodges: 0, lost: {} };
  const say = (line) => { if (st.log.length < 60) st.log.push(`${now.toFixed(1)}s ${line}`); };
  const dist = (a) => Math.hypot(a.x - p.x, a.y - p.y);
  const out = { x: 0, y: 0 };
  // Their own dice, never the run's: the same mark is missed or seen for good.
  const dice = (a, b, c) => { let h = (Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263) ^ Math.imul(c + 13, 2246822519) ^ (w.seed | 0)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
  const tickAt = (age) => Math.round((now - age) * 30);
  const sees = (kind, i, age) => age >= o.react && (st.known[`${kind}:${i}:${tickAt(age)}`] === true || dice(kind, i, tickAt(age)) >= o.miss);
  const showed = (kind, i, age) => { st.known[`${kind}:${i}:${tickAt(age)}`] = true; };

  // Health lost since the last tick, by foe (Player.hurtBy starts again each fight).
  const by = p.hurtBy ?? {};
  for (const k in by) { const d = by[k] - (st.by0?.[k] ?? 0); if (d !== 0) st.did.lost[k] = (st.did.lost[k] ?? 0) + (d > 0 ? d : by[k]); }
  st.by0 = { ...by };
  if (p.hp <= 0) { if (!st.down) { st.down = true; st.stop = 'you are down: an ally has to pick you up'; } return out; }
  st.down = false;

  const foes = w.enemies.filter((e) => e.alive && now - e.spawnedAt >= o.react);
  const nameOf = (e) => e.def?.name ?? e.kind;
  const markName = (t) => t.blow || t.cause || (t.owner >= 0 && w.enemies[t.owner] ? `${nameOf(w.enemies[t.owner])}'s mark` : 'a red mark');
  const inside = (t, x, y, m) => {
    const dx = x - t.x, dy = y - t.y, d = Math.hypot(dx, dy);
    if (t.shape === 'circle') return d <= t.r + 6 + m;
    if (d > t.r + m) return false;
    let a = Math.atan2(dy, dx) - t.angle; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    return Math.abs(a) <= t.arc / 2 || (Math.abs(a) < t.arc / 2 + Math.PI / 2 && d * Math.sin(Math.abs(a) - t.arc / 2) < m);
  };
  const marks = w.telegraphs.map((t, i) => ({ t, i })).filter(({ t }) => t.alive);
  const red = marks.filter(({ t }) => t.kind !== 'soak');

  // ---- stops: a danger met for the first time this run, a low bar, the fight's end. Only what is near enough to be on screen.
  const ON = 480;
  const fresh = [];
  const meet = (key, line) => { if (!st.seen[key]) { st.seen[key] = true; fresh.push(line); } };
  for (const { t, i } of red) if (t.t >= o.react && dist(t) < ON + t.r) { const n = markName(t); if (o.stops === 'all' && !st.seen[`m:${n}`]) showed(1, i, t.t); meet(`m:${n}`, `red mark "${n}"${inside(t, p.x, p.y, 0) ? ', you stand in it' : ''}${w.enemies[t.owner]?.castId && w.enemies[t.owner].interruptible ? ' (skill 4 can stop its caster)' : ''}, lands in ${(t.dur - t.t).toFixed(1)} s`); }
  for (const { t, i } of marks) if (t.kind === 'soak' && t.t >= o.react) { if (o.stops === 'all' && !st.seen.gold) showed(3, i, t.t); meet('gold', `gold ring ${Math.round(dist(t))} away, ${(t.dur - t.t).toFixed(1)} s left: stand in it`); }
  for (const e of foes) if (dist(e) < ON) {
    if (e.castId && e.interruptible && e.castT >= o.react) { const n = e.castName || e.castId; if (o.stops === 'all' && !st.seen[`m:${n}`]) showed(2, w.enemies.indexOf(e), e.castT); meet(`m:${n}`, `${nameOf(e)} casts "${n}" (skill 4 can stop it), ${(e.castDur - e.castT).toFixed(1)} s left`); }
    if (e.def.rank !== 'normal') meet(`f:${nameOf(e)}`, `${e.def.rank === 'boss' ? 'boss' : 'big foe'} "${nameOf(e)}" ${Math.round(dist(e))} away`);
  }
  if (w.kmInKiln && (w.kmHeat.warn > 0 || w.kmHeat.on)) meet('green', 'the floor burns: only the green quarter is safe (gold:yes walks there)');
  if (w.emberJob) meet('job', 'a job: carry the embers to the brazier (stay:job)');
  if (w.hearthJob) meet('job', 'a job: hold the hearth (stay:job)');
  if (w.sealJob) meet('job', 'a job: break the seals (stay:job)');
  if (fresh.length) { say(`new: ${fresh.join('; ')}`); if (o.stops === 'all') st.stop = `new danger: ${fresh.join('; ')}`; }
  const hp = (p.hp / p.maxHp) * 100;
  if (st.hpLine === undefined || st.hpSet !== o.hp || hp > o.hp + 10) { st.hpLine = o.hp; st.hpSet = o.hp; }
  if (hp < st.hpLine) { st.stop = `low health: ${Math.round(p.hp)}/${Math.round(p.maxHp)}`; while (hp < st.hpLine) st.hpLine = st.hpLine > 5 ? st.hpLine / 2 : 0; }
  if (foes.length) st.fought = true;
  if (st.fought && w.phase !== 'fight' && !w.enemies.some((e) => e.alive)) { st.fought = false; st.stop = 'the room is clear'; }
  if (st.stop) return out;

  // ---- feet
  const walk = (dx, dy) => { const l = Math.hypot(dx, dy) || 1; out.x = dx / l; out.y = dy / l; };
  const seenRed = red.filter(({ t, i }) => sees(1, i, t.t));
  const inRed = seenRed.filter(({ t }) => inside(t, p.x, p.y, 0));
  let busy = false;
  if (inRed.length && o.dodge !== 'no') {
    const left = Math.min(...inRed.map(({ t }) => t.dur - t.t));
    if (o.dodge === 'block' && w.cls === 'bulwark' && w.holdVerbSlot === 1) {
      if (left < 0.25) { out.hold = 1; busy = true; if (!st.up) { st.up = true; say(`shield up for "${markName(inRed[0].t)}"`); } }
    } else {
      // The nearest spot out of every mark they see, straight there.
      let best = null;
      for (let r = 15; r <= 420 && !best; r += 15) for (let k = 0; k < 16; k++) {
        const a = (k / 16) * 2 * Math.PI, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        if (seenRed.some(({ t }) => inside(t, x, y, 8))) continue;
        const crowd = foes.reduce((s, e) => s + (Math.hypot(e.x - x, e.y - y) < e.def.radius + 45 ? 1 : 0), 0);
        if (!best || crowd < best.crowd) best = { a, r, crowd };
      }
      if (best) {
        walk(Math.cos(best.a), Math.sin(best.a)); busy = true;
        if (!st.off) { st.off = true; st.did.dodges++; say(`steps off "${markName(inRed[0].t)}"`); }
        if (o.dodge === 'yes' && w.rollReady && left < 0.35 && best.r > w.moveSpeed * left) { out.roll = true; st.did.rolls++; say(`rolls off "${markName(inRed[0].t)}"`); }
      }
    }
  } else { st.off = false; st.up = false; }
  let goal = null;
  // Standing in lava: out to the nearer side (walking through it to somewhere else is fine).
  if (!busy && o.dodge !== 'no' && w.inLava()) {
    for (const c of w.lava) {
      const vx = c.x2 - c.x1, vy = c.y2 - c.y1, l = Math.hypot(vx, vy) || 1, side = ((p.x - c.x1) * -vy + (p.y - c.y1) * vx) / l;
      if (Math.abs(side) > c.w / 2 + 12) continue;
      const sg = st.lavaSide ??= Math.sign(side) || 1;
      walk((-vy / l) * sg, (vx / l) * sg); busy = true; break;
    }
  } else if (!w.inLava()) st.lavaSide = undefined;
  if (!busy && o.gold) {
    const g = marks.filter(({ t, i }) => t.kind === 'soak' && sees(3, i, t.t) && !w.heroes.some((h, k) => k !== w.acting && h.player.hp > 0 && inside(t, h.player.x, h.player.y, 0))).sort((a, b) => dist(a.t) - dist(b.t))[0];
    // The Kiln Mother's burning floor: the quarter drawn green, seen as late as anything else.
    if (w.kmInKiln && w.kmHeat.safe !== st.green) { st.green = w.kmHeat.safe; st.greenAt = now; }
    if (w.kmInKiln && now - st.greenAt >= o.react && w.kmQuarter(p.x, p.y) !== st.green) goal = { x: Math.cos((st.green * Math.PI) / 2) * 130, y: Math.sin((st.green * Math.PI) / 2) * 130, near: 0, why: 'the green quarter' };
    if (g && dist(g.t) < w.moveSpeed * (g.t.dur - g.t.t) + g.t.r) goal = { x: g.t.x, y: g.t.y, near: g.t.r * 0.5, why: 'the gold ring' };
  }
  const biggest = { boss: 0, rare: 1, elite: 2, normal: 3 };
  const want = o.stay.toLowerCase();
  const near = [...foes].sort((a, b) => dist(a) - a.def.radius - (dist(b) - b.def.radius));
  if (!busy && !goal) {
    const xy = /^(-?\d+),(-?\d+)$/.exec(o.stay);
    if (xy) goal = { x: +xy[1], y: +xy[2], near: 20, why: o.stay };
    else if (want === 'job' && (w.carrying(w.acting) || near.filter((e) => e.kind !== 'courtSeal' && dist(e) < 320).length <= 1)) {
      const ups = (w.sealJob?.seals ?? []).map((i) => w.enemies[i]).filter((e) => e?.alive);
      if (w.hearthJob) goal = { x: w.hearthJob.bx, y: w.hearthJob.by, near: 60, why: 'the hearth' };
      else if (w.emberJob && w.carrying(w.acting)) goal = { x: w.emberJob.bx, y: w.emberJob.by, near: 0, why: 'the brazier' };
      else if (w.emberJob) { const m = w.emberJob.embers.filter((e) => !e.set && e.carrier < 0).sort((a, b) => dist(a) - dist(b))[0]; if (m) goal = { x: m.x, y: m.y, near: 0, why: 'an ember' }; }
      else if (ups.length) { const s = ups.sort((a, b) => dist(a) - dist(b))[0]; goal = { x: s.x, y: s.y, near: s.def.radius + (melee ? 30 : 170), why: 'a seal' }; }
    }
    if (!goal && want !== 'here' && near.length) {
      let e = near[0];
      if (want === 'biggest') e = [...near].sort((a, b) => biggest[a.def.rank] - biggest[b.def.rank])[0];
      else if (want === 'boss') e = near.find((x) => x.def.rank === 'boss') ?? e;
      else if (want !== 'nearest' && want !== 'job') { const n = near.find((x) => nameOf(x).toLowerCase().includes(want)); if (n) e = n; else if (st.noFoe !== want) { st.noFoe = want; say(`no "${o.stay}" up: fights the nearest foe`); } }
      goal = { x: e.x, y: e.y, near: e.def.radius + o.range, why: nameOf(e) };
    }
    // Step away from a foe right on you, then stand again: a ranged hero only shoots standing.
    if (o.back > 0 && near.length && want !== 'here') {
      const close = near.filter((e) => dist(e) - e.def.radius < o.back);
      if (st.backTill > now) goal = null;
      else if (close.length && now >= (st.standTill ?? 0)) { st.backTill = now + 0.6; st.standTill = now + 1.8; goal = null; }
      if (st.backTill > now) {
        let fx = 0, fy = 0;
        for (const e of near) { const d = dist(e) || 1; if (d < 260) { fx += (p.x - e.x) / (d * d); fy += (p.y - e.y) / (d * d); } }
        if (fx || fy) { walk(fx, fy); busy = true; }
      }
    }
    if (goal && !busy) {
      const d = dist(goal);
      // Stand once there; set off again only when it has moved off a good way.
      if (d <= goal.near) st.there = true; else if (d > goal.near * 1.25 + 20) st.there = false;
      if (st.there) goal = null;
    }
  }
  if (goal && !busy) walk(goal.x - p.x, goal.y - p.y);
  if (out.x || out.y) {
    // A step a little off, the same way for 0.4 s at a time.
    const a = o.stepErr * (2 * dice(7, 0, Math.floor(now / 0.4)) - 1), c = Math.cos(a), s = Math.sin(a);
    [out.x, out.y] = [out.x * c - out.y * s, out.x * s + out.y * c];
    // Against a wall or a stone: go along it a moment.
    st.path = (st.path ?? 0) + Math.hypot(p.x - (st.lx ?? p.x), p.y - (st.ly ?? p.y)); st.push = (st.push ?? 0) + 1 / 30;
    if (st.push >= 0.4) { if (st.path < w.moveSpeed * st.push * 0.35) { st.side = -(st.side ?? 1); st.slide = now + 0.5; } st.push = 0; st.path = 0; }
    if (st.slide > now) [out.x, out.y] = [-out.y * st.side, out.x * st.side];
    // Not into a red mark they see from outside it.
    if (!inRed.length && o.dodge !== 'no' && seenRed.some(({ t }) => inside(t, p.x + out.x * 30, p.y + out.y * 30, 0))) { out.x = 0; out.y = 0; }
  } else { st.push = 0; st.path = 0; }
  st.lx = p.x; st.ly = p.y;

  // ---- fingers: a button is pressed `react` s after it lights
  for (let k = 0; k < 4; k++) { if (!w.canCast(k)) st.lit[k] = undefined; else st.lit[k] ??= now; }
  const ready = (k) => st.lit[k] !== undefined && now - st.lit[k] >= o.react;
  const press = (k, why) => { out.cast = k; st.did.skills[k + 1] = (st.did.skills[k + 1] ?? 0) + 1; say(`presses ${k + 1} (${w.abilities[k]?.name ?? '?'})${why ? ` ${why}` : ''}`); };
  const caster = o.kick && ready(3) ? w.interruptTarget() : -1;
  const c = caster >= 0 ? w.enemies[caster] : null;
  if (c && sees(2, caster, c.castT)) { st.did.kicks++; press(3, `on ${nameOf(c)}'s "${c.castName || c.castId}"`); }
  else if (o.low && hp < 40 && ready(o.low - 1) && near.length && dist(near[0]) < 260) press(o.low - 1, `at ${Math.round(hp)}% health`);
  else {
    const reach = near.some((e) => dist(e) - e.def.radius < (e.def.rank === 'normal' ? 180 : 260));
    for (const n of o.skills) if (reach && n !== o.low && ready(n - 1)) { press(n - 1); break; }
  }
  return out;
}


// ------------------------------------------------------------------ client side

async function send(port, body) {
  return new Promise((res, rej) => {
    const data = JSON.stringify(body);
    const q = http.request({ host: '127.0.0.1', port, path: '/', method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) }, timeout: 600000 }, (r) => {
      let s = ''; r.on('data', (c) => (s += c)); r.on('end', () => res(s));
    });
    q.on('error', rej); q.end(data);
  });
}

async function client() {
  const a = args(process.argv.slice(2));
  const cmd = a._[0];
  const port = +(a.port || process.env.PLAYDRIVER_PORT || 7811);
  if (!cmd || cmd === 'help') { console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n')); return; }
  if (cmd === 'start') {
    if (!fs.existsSync('dist/index.html')) { console.error('dist/index.html missing: run npm ci && npm run build first'); process.exit(1); }
    fs.mkdirSync('tools/shots', { recursive: true });
    const log = fs.openSync(`tools/shots/.playdriver-${port}.log`, 'w');
    const child = spawn(process.execPath, [__filename, '__serve', ...process.argv.slice(3)], { detached: true, stdio: ['ignore', log, log] });
    child.unref();
    for (let i = 0; i < 120; i++) {
      await new Promise((r) => setTimeout(r, 500));
      try { const s = await send(port, { cmd: 'ping' }); console.log(s); return; } catch { /* not up yet */ }
    }
    console.error('driver did not start; see ' + `tools/shots/.playdriver-${port}.log`); process.exit(1);
  }
  try {
    console.log(await send(port, { cmd, a: a._.slice(1) }));
  } catch (e) {
    console.error(`no driver on port ${port} (${e.code}); run: node tools/playdriver.cjs start`); process.exit(1);
  }
}

// ------------------------------------------------------------------ server side

async function server() {
  const a = args(process.argv.slice(3));
  const port = +(a.port || process.env.PLAYDRIVER_PORT || 7811);
  const view = VIEWS[a.view || 'phone'] || VIEWS.phone;
  const out = path.resolve(a.out || `tools/shots/playtest-${Date.now()}`);
  fs.mkdirSync(out, { recursive: true });
  const live = !!a.live;
  const actions = path.join(out, 'actions.log');
  const dist = path.resolve('dist');
  const files = http.createServer((q, r) => {
    const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    const ext = path.extname(f);
    r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.json': 'application/json' }[ext] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  }).listen(0);

  const { chromium } = require('playwright');
  const browser = await chromium.launch({ args: a['2d'] ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 1, isMobile: view.mobile, hasTouch: view.mobile });
  if (a.hero && a.hero !== true) {
    const hero = fs.readFileSync(path.resolve(a.hero), 'utf8');
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  }
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  // Fake backend: the live Supabase project is never touched.
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
    if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
    if (u.pathname.endsWith('/strike_world_boss')) return json({ ok: true, name: 'Old Vorhulm', dealt: 4000, hp: 308000, max_hp: 500000, defeated: false });
    return json([], 200);
  });
  const qs = '?' + [a.flat ? 'flat=1' : a['2d'] ? 'hd2d=0' : '', a.query && a.query !== true ? a.query : ''].filter(Boolean).join('&');
  await page.goto(`http://127.0.0.1:${files.address().port}/${qs}`);
  await page.waitForTimeout(2000);
  const t0 = Date.now();
  let shotN = 0;

  // The opening's freezes (client/coach.ts CoachHold): the game waits on one lit button and game time stops,
  // so a run() that waits for game time would spin until its timeout (batch 7 panel: 30-50 s per command).
  const HOLD_KEYS = { roll: ['Space', 'Roll'], quench: ['F', 'Quench (cast 4)'], fire: ['R', 'the upgraded fire (cast 3)'] };
  const coachHold = () => page.evaluate(() => { const s = window.__ember?.scene(); const w = s?.world; return s?.sys?.isActive() && w && w.state === 'running' && w.firstDelve && !s.coop ? s.hud?.coachHold ?? null : null; }).catch(() => null);
  const holdNote = (h) => h && `paused: the opening waits on ${HOLD_KEYS[h][1]}; tap it, or any \`cast\` presses it`;
  const gameTime = () => page.evaluate(() => window.__ember?.scene()?.world?.time ?? null).catch(() => null);
  const freeze = (on) => page.evaluate((on) => { const s = window.__ember?.scene(); if (s && s.sys?.isActive()) s.warp = on ? 0 : 1; }, on).catch(() => {});
  /** Run the game for ms of game time (warp 1), then freeze it again unless --live. */
  // Game time, not wall time: headless 3D (SwiftShader) can run the game several times slower than real time.
  const run = async (ms) => {
    const want = Math.max(0, Math.min(+ms || 0, 60000)) / 1000;
    const start = await gameTime();
    await freeze(false);
    if (start == null) await page.waitForTimeout(want * 1000);
    else {
      const until = Date.now() + Math.max(want * 1000 * 20, 5000);
      while (Date.now() < until) {
        const t = await gameTime();
        if (t == null || t >= start + want) break;
        if (await coachHold()) break; // frozen on a hold: game time won't move until the lit button is pressed
        const ended = await page.evaluate(() => window.__ember?.scene()?.world?.state === 'ended' || !document.getElementById('draft').hidden).catch(() => true);
        if (ended) break;
        await page.waitForTimeout(40);
      }
    }
    if (!live) await freeze(true);
  };
  // Batch 16 step 5zzzzg (small phone, 3D panel: four `cast 4` in a row did nothing): the game keeps a press for 350 ms of
  // real time (GameScene.cast), which slow headless 3D can spend before one tick runs. Here a queued press is kept for
  // 350 ms of GAME time instead, as a phone at full speed gives it, and dropped after that.
  const runPress = async (ms) => {
    const hold = (on) => page.evaluate((on) => { const s = window.__ember?.scene(); if (s?.queued) { if (on) s.queued.until = Infinity; else if (s.queued.until === Infinity) s.queued = null; } }, on).catch(() => {});
    const want = +ms || 0;
    await hold(true); await run(Math.min(want, 350)); await hold(false);
    if (want > 350) await run(want - 350);
  };
  const log = async (line) => { const gt = await gameTime(); fs.appendFileSync(actions, `[real ${((Date.now() - t0) / 1000).toFixed(1)}s | game ${gt == null ? '-' : gt.toFixed(1) + 's'}] ${line}\n`); };

  const state = () => page.evaluate(() => {
    const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden]'); };
    const txt = (el) => (el?.innerText || el?.textContent || '').replace(/\s+/g, ' ').trim();
    const overlays = [...document.querySelectorAll('.overlay, .sheet, #hud, #actionbar, #tabbar, #banner')].filter((e) => vis(e) && (e.id !== 'banner' || e.classList.contains('show'))).map((e) => e.id || e.className);
    const buttons = [...document.querySelectorAll('button, summary, [role=button], a[href], input, select, .card, [data-tab]')].filter(vis).map((b) => {
      const r = b.getBoundingClientRect();
      if (r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight || (r.width > innerWidth * 0.9 && r.height > innerHeight * 0.8)) return '';
      return `${txt(b).slice(0, 40) || b.getAttribute('aria-label') || b.id || b.tagName}${b.id ? ' #' + b.id : ''} @${Math.round(r.x + r.width / 2)},${Math.round(r.y + r.height / 2)} ${Math.round(r.width)}x${Math.round(r.height)}${b.disabled ? ' (disabled)' : ''}`;
    }).filter((s, i, arr) => s && arr.indexOf(s) === i).slice(0, 60);
    // Batch 16 step 5d: a banner that timed out only loses its .show (it fades to opacity 0 and keeps its text), so the
    // 19 Dec panel read "The Urn Warden" as still up 10 s after its fight. Only a shown banner counts.
    const banEl = document.getElementById('banner');
    const banner = vis(banEl) && banEl.classList.contains('show') ? txt(banEl) : '';
    const toasts = [...document.querySelectorAll('#toasts > *')].filter(vis).map(txt).slice(0, 6);
    // Batch 16 step 5zp (5zl panel, casual: `look` gave ids like holdTheLine, `tap "Planted Heels"` needs the card's name):
    // the draft's names as its cards show them (the name line, without a Blueprint/New tag).
    const cardNames = () => { const n = [...document.querySelectorAll('#cards .card:not(.gone) .name')].map((e) => (e.firstChild?.textContent ?? e.textContent).trim()); return n.length ? n : null; };
    const s = window.__ember?.scene();
    const active = s && s.sys?.isActive();
    let run = null;
    if (active && s.world) {
      const w = s.world; const p = w.player;
      const foes = w.enemies.filter((e) => e.alive).map((e) => ({ name: e.def?.name || e.kind, rank: e.def?.rank, hp: `${Math.round(e.hp)}/${Math.round(e.maxHp)}`, ...(e.def?.rank === 'boss' && w.bossShare ? { bar: `${Math.ceil(100 * w.bossShare(e))}%` } : {}), dist: Math.round(Math.hypot(e.x - p.x, e.y - p.y)), dir: (() => { const dx = e.x - p.x, dy = e.y - p.y; const v = Math.abs(dy) > Math.abs(dx) * 0.5 ? (dy < 0 ? 'up' : 'down') : ''; const h = Math.abs(dx) > Math.abs(dy) * 0.5 ? (dx < 0 ? 'left' : 'right') : ''; return [v, h].filter(Boolean).join('-'); })() }))
        .sort((x, y) => x.dist - y.dist);
      run = { state: w.state, phase: w.phase, pos: [Math.round(p.x), Math.round(p.y)], dungeon: w.dungeonId, tier: w.tier, time: +w.time.toFixed(1), hp: `${Math.round(p.hp)}/${Math.round(p.maxHp)}`, level: p.level, kills: w.kills, cds: (p.cds || []).map((c) => +(+c).toFixed(1)), foesAlive: foes.length, nearest: foes.slice(0, 6), hallsRoom: w.halls ? w.hallsRoom ?? null : null, lastHitName: s.bigHitName ? { name: s.bigHitName, at: +s.bigHitAt.toFixed(1), secondsAgo: +(w.time - s.bigHitAt).toFixed(1) } : null, lastButtonNote: s.abNoteText && w.time >= s.abNoteAt && w.time - s.abNoteAt <= 5 ? { text: s.abNoteText, at: +s.abNoteAt.toFixed(1), secondsAgo: +(w.time - s.abNoteAt).toFixed(1) } : null, maxHpNote: s.maxHpNoteText && w.time >= s.maxHpNoteAt && w.time - s.maxHpNoteAt <= 10 ? { text: s.maxHpNoteText, at: +s.maxHpNoteAt.toFixed(1) } : null, draft: w.choices?.length ? cardNames() ?? w.choices.map((c) => c.name || c.id || JSON.stringify(c).slice(0, 60)) : undefined };
    }
    const heading = [...document.querySelectorAll('h1, h2, .eyebrow')].filter(vis).map(txt).filter(Boolean).slice(0, 6);
    return { overlays, heading, banner, toasts, run, buttons };
  });

  // Phones get real touches (pointerType 'touch'): a mouse would leave hover tooltips open that a phone never shows.
  const cdp = view.mobile ? await ctx.newCDPSession(page) : null;
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const press = async (x, y) => { if (view.mobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
  const resolveTap = async (target) => {
    if (target.startsWith('xy:')) { const [x, y] = target.slice(3).split(',').map(Number); await press(x, y); return `tapped ${x},${y}`; }
    if (target.startsWith('css:')) { const b = await page.locator(target.slice(4)).first().boundingBox({ timeout: 4000 }); if (!b) throw new Error(`${target} is not visible`); await press(b.x + b.width / 2, b.y + b.height / 2); return `tapped ${target}`; }
    // By text: an exact match wins; otherwise the text must match exactly one visible control.
    const pick = await page.evaluate((target) => {
      const norm = (x) => (x || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const t = norm(target);
      const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && cs.visibility !== 'hidden' && !el.closest('[hidden]'); };
      const els = [...document.querySelectorAll('button, summary, [role=button], a[href], .card, [data-tab], label')].filter(vis);
      const label = (el) => norm(el.innerText || el.textContent) || norm(el.getAttribute('aria-label'));
      const exact = els.filter((el) => label(el) === t);
      const part0 = els.filter((el) => label(el).includes(t));
      const part = part0.filter((el) => !part0.some((o) => o !== el && el.contains(o)));
      const hit = exact.length === 1 ? exact[0] : exact.length === 0 && part.length === 1 ? part[0] : null;
      if (!hit) return { many: (exact.length ? exact : part).map((el) => label(el).slice(0, 50)) };
      const r = hit.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, label: label(hit).slice(0, 50) };
    }, target);
    if (pick.many) throw new Error(pick.many.length ? `"${target}" matches ${pick.many.length} controls: ${pick.many.join(' | ')}. Use more of the text, css:<selector> or xy:x,y` : `nothing visible matches "${target}"`);
    await press(pick.x, pick.y);
    return `tapped "${pick.label}" at ${Math.round(pick.x)},${Math.round(pick.y)}`;
  };

  const withHold = async (res) => { const h = await coachHold(); return h ? { ...res, hold: h, note: holdNote(h) } : res; };
  const handlers = {
    ping: async () => ({ ok: true, out, view: a.view || 'phone', frozenBetweenCommands: !live, note: 'driver up; run: node tools/playdriver.cjs look' }),
    look: async ([name]) => {
      const file = path.join(out, `${String(++shotN).padStart(3, '0')}-${(name || 'look').replace(/[^a-z0-9-]/gi, '_')}.png`);
      await page.screenshot({ path: file });
      const st = await state();
      // Batch 16 step 5p: the last hit name floated over your hero (1.6 s on screen) and when, since looks often fall after it.
      const hn = st.run?.lastHitName;
      await log(`look -> ${path.basename(file)}${hn ? ` | last hit name "${hn.name}" at game ${hn.at}s` : ''}`);
      return withHold({ screenshot: file, ...st });
    },
    state: async () => withHold(await state()),
    // Batch 16 step 5n (new player, 20 Dec panel: "the first Quench tap after the pause only closed the pause"): a tap
    // in a frozen run queued its press (GameScene.cast, kept 350 ms) but no game time ran before it lapsed, so an
    // ability tap did nothing unless the opening's freeze took it. In a running delve a tap now runs 250 ms of game time.
    tap: async (rest) => {
      const target = rest.join(' ');
      const r = await resolveTap(target);
      const inRun = await page.evaluate(() => { const s = window.__ember?.scene(); return !!(s?.sys?.isActive() && s.world?.state === 'running'); }).catch(() => false);
      if (inRun) await runPress(250); else { await page.waitForTimeout(250); await freeze(!live); }
      // Batch 16 step 5zzzzzt: a run HUD tip closes after 6 s of real time while the game stands frozen, so a tester's next
      // look came too late and three of six reported that the level badge "does nothing". The tap says what it opened.
      const tip = await page.evaluate(() => { const t = document.getElementById('tip'); return t && !t.hidden ? t.innerText.trim() : ''; }).catch(() => '');
      await log(tip ? `${r}; a tip opened: "${tip.slice(0, 160)}"` : r); return tip ? { ok: r, tip } : { ok: r };
    },
    move: async ([dir, ms]) => {
      const ks = DIRS[dir]; if (!ks) return { error: `dir must be one of ${Object.keys(DIRS).join(', ')}` };
      for (const k of ks) await page.keyboard.down(k);
      await run(ms || 500);
      for (const k of ks) await page.keyboard.up(k);
      await log(`move ${dir} ${ms || 500}ms`); return withHold({ ok: true, run: (await state()).run });
    },
    stick: async ([dir, ms]) => {
      const ks = DIRS[dir]; if (!ks) return { error: 'bad dir' };
      const z = await page.evaluate(() => { const t = document.getElementById('touch'); const r = t?.getBoundingClientRect(); return r && r.width ? { x: r.x + r.width * 0.3, y: r.y + r.height * 0.75 } : null; });
      if (!z || !view.mobile) return { error: 'no #touch zone on screen (not in a run, or not a phone view; use move on desk)' };
      const dx = (ks.includes('a') ? -1 : ks.includes('d') ? 1 : 0) * 50; const dy = (ks.includes('w') ? -1 : ks.includes('s') ? 1 : 0) * 50;
      await touch('touchStart', z.x, z.y);
      for (let i = 1; i <= 4; i++) await touch('touchMove', z.x + (dx * i) / 4, z.y + (dy * i) / 4);
      await run(ms || 500);
      await touch('touchEnd', z.x + dx, z.y + dy);
      await log(`stick ${dir} ${ms || 500}ms`); return withHold({ ok: true, run: (await state()).run });
    },
    cast: async ([n, ms]) => {
      const h = await coachHold();
      if (h) {
        // Any cast answers the hold: a tester at the lit button means "press it" (roadmap fix 9d).
        await page.keyboard.press(HOLD_KEYS[h][0]);
        await page.waitForTimeout(120);
        const still = await coachHold();
        await run(ms || 300);
        await log(`cast ${n} -> pressed ${HOLD_KEYS[h][1]} for the ${h} hold${still === h ? ' (hold still up)' : ''}`);
        return { ok: true, released: still === h ? undefined : h, note: still === h ? holdNote(h) : `cast ${n} pressed ${HOLD_KEYS[h][1]}: the opening's ${h} hold is answered`, run: (await state()).run };
      }
      // Batch 16 step 5ze (5z panel: 4 of 8 testers lost a Spark pick when a room cleared under a `cast 1`, since the
      // number keys pick a card while a draft is open): `cast` refuses then and names the cards; tap one by its name.
      const draft = await page.evaluate(() => { const w = window.__ember.scene()?.world; const dom = [...document.querySelectorAll('#cards .card:not(.gone) .name')].map((n) => (n.firstChild?.textContent ?? n.textContent).trim()); return w && w.state === 'draft' && w.choices?.length ? (dom.length ? dom : w.choices.map((c) => c.name || c.id)) : null; });
      if (draft) { await log(`cast ${n} refused: a Spark draft is open (${draft.join(' | ')})`); return { error: `a Spark draft is open, cast ${n} would pick a card. Cards: ${draft.join(' | ')}. Tap the one you want by its name (tap <name>).`, draft }; }
      await page.keyboard.press(String(n)); await runPress(ms || 300); await log(`cast ${n}`); return withHold({ ok: true, run: (await state()).run });
    },
    key: async ([k, ms]) => { await page.keyboard.press(k); await run(ms || 200); await log(`key ${k}`); return withHold({ ok: true }); },
    // Batch 16 step 5zz (kid, 5zv panel: `wait 2000` three times at game 98.6 s said ok with the clock stuck): a wait
    // that moved no game time says why, so a tester doesn't read a frozen game as a quiet one.
    wait: async ([ms]) => {
      const t1 = await gameTime();
      await run(ms || 1000); await log(`wait ${ms || 1000}ms`);
      const t2 = await gameTime();
      const res = await withHold({ ok: true, run: (await state()).run });
      if (!res.note && t1 != null && t2 != null && t2 - t1 < 0.05) {
        const why = await page.evaluate(() => {
          const w = window.__ember?.scene()?.world; const shown = (id) => { const e = document.getElementById(id); return !!e && !e.hidden; };
          if (!w) return 'no fight is running';
          if (w.state === 'ended') return 'the delve has ended';
          if (shown('draft') || w.state === 'draft') return 'a Spark draft is open: tap a card';
          if (shown('pause')) return 'the pause menu is open';
          return `game state "${w.state}"`;
        }).catch(() => 'unknown');
        res.note = `game time did not move (still ${t2.toFixed(1)} s): ${why}`;
      }
      return res;
    },
    // Batch 17 step 9: standing orders. The hands (fightHands) sit where the stick and the buttons are read, once per game
    // tick, so they act the same at any frame rate; skills and Roll go through GameScene.cast, as a tap does.
    fight: async ([sec, ...words]) => {
      const secs = Number(sec);
      if (!(secs > 0)) return { error: 'fight <seconds> [orders], e.g. fight 15 stay:nearest skills:3,1 dodge:yes hp:50 (see help)' };
      const at = await page.evaluate(() => { const s = window.__ember?.scene(); const w = s?.world; return s?.sys?.isActive() && w ? { cls: w.cls, state: w.state, fight: w.phase === 'fight' || w.enemies.some((e) => e.alive) } : null; });
      if (!at || at.state === 'ended') return { error: 'no delve is running' };
      if (at.state === 'draft') return { error: 'a Spark draft is open: tap a card first' };
      const h = await coachHold(); if (h) return withHold({ error: 'the opening is paused' });
      if (!at.fight) return { error: 'no fight here: walk into a room first (move)', run: (await state()).run };
      const o = parseOrders(words, at.cls);
      if (o.error) return o;
      const cap = Math.min(secs, 30);
      await page.evaluate(([src, o, cap]) => {
        const sc = window.__ember.scene(), w = sc.world, hands = (0, eval)(`(${src})`);
        if (sc.__fight?.w !== w) sc.__fight = { w, st: {} };
        const f = sc.__fight, st = f.st;
        st.stop = ''; st.log = []; st.did = undefined; st.push = 0; st.path = 0; st.by0 = { ...w.player.hurtBy }; f.done = ''; f.t0 = w.time; f.hp0 = w.player.hp;
        f.k0 = w.kills;
        sc.readInput = () => {
          const halt = (why) => { f.done = why; sc.warp = 0; sc.acc = 0; delete sc.readInput; return { x: 0, y: 0, steer: true }; };
          if (f.done) return { x: 0, y: 0, steer: true };
          if (w.time - f.t0 >= cap) return halt('time is up');
          const inp = hands(w, o, st);
          if (st.stop) return halt(st.stop);
          if (inp.cast !== undefined) sc.cast(inp.cast);
          else if (inp.roll) sc.cast(4); // ROLL_SLOT, sim/world.ts
          return { x: inp.x, y: inp.y, steer: true, ...(inp.hold !== undefined ? { hold: inp.hold } : {}) };
        };
      }, [fightHands.toString(), o, cap]);
      // Three times as fast to watch, the same fight: the hands and the sim both go by ticks, not frames.
      await page.evaluate((k) => { const s = window.__ember.scene(); if (!s.__fight.done) s.warp = k; }, live ? 1 : 3);
      let why = '';
      const until = Date.now() + Math.max(cap * 20000, 5000);
      while (!why && Date.now() < until) {
        await page.waitForTimeout(40);
        why = await page.evaluate(() => { const s = window.__ember.scene(), f = s.__fight, w = f.w; return f.done || (w.state === 'ended' ? 'the delve has ended' : w.state === 'draft' ? 'a Spark pick: tap a card' : ''); }).catch(() => 'the page went away');
        if (!why && await coachHold()) why = 'the opening paused the game';
      }
      await freeze(!live);
      const r = await page.evaluate(() => {
        const s = window.__ember.scene(), f = s.__fight, w = f.w, d = f.st.did; delete s.readInput;
        const lost = Object.entries(d?.lost ?? {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k === 'Kindled Dead' ? 'Fire Circle' : k} ${Math.round(v)}`); // the Omen's hit, by the name the screen gives it
        return { seconds: +(w.time - f.t0).toFixed(1), health: `${Math.round(f.hp0)} -> ${Math.round(w.player.hp)} of ${Math.round(w.player.maxHp)}`, lostTo: lost, kills: w.kills - f.k0, presses: d?.skills ?? {}, castsStopped: d?.kicks ?? 0, dodges: d?.dodges ?? 0, rolls: d?.rolls ?? 0, did: f.st.log };
      });
      const { react, miss, stepErr, ...given } = o;
      const orders = Object.entries(given).map(([k, v]) => `${k}:${v === true ? 'yes' : v === false ? 'no' : Array.isArray(v) ? v.join(',') || 'none' : k === 'low' && !v ? 'none' : v}`).join(' ');
      await log(`fight ${cap}s [${orders}] -> ${r.seconds}s, stopped: ${why || 'timed out'}; health ${r.health}; lost to ${r.lostTo.join(', ') || 'nobody'}; kills ${r.kills}; presses ${JSON.stringify(r.presses)}; dodges ${r.dodges}, rolls ${r.rolls}, casts stopped ${r.castsStopped}`);
      return withHold({ ok: true, stopped: why || 'timed out', orders, ...r, run: (await state()).run });
    },
    auto: async ([sec, warp, until]) => {
      // `auto 60 4 boss`: hand the controls back the moment a boss is up, so a tester plays the boss fight by hand
      // (14 Dec panel: three testers' autos ran straight through the boss room).
      const s = Math.min(+sec || 10, 300); const wp = Math.min(+warp || 1, 8); const atBoss = until === 'boss';
      await page.evaluate((wp) => { const sc = window.__ember.scene(); if (sc && sc.sys?.isActive()) { sc.autopilot = true; sc.autoPick = true; sc.warp = wp; } }, wp);
      let stopped = '';
      for (const end = Date.now() + s * 1000; Date.now() < end;) {
        await page.waitForTimeout(Math.min(150, end - Date.now()));
        if (atBoss && await page.evaluate(() => { const w = window.__ember.scene()?.world; return !!w && w.state !== 'ended' && w.bossUp; })) { stopped = ' (stopped: boss up)'; break; }
      }
      await page.evaluate(() => { const sc = window.__ember.scene(); if (sc) { sc.autopilot = false; } });
      if (!live) await freeze(true);
      await log(`auto ${s}s warp ${wp}${stopped} (game bot played)`); return { ok: true, stopped: stopped || undefined, run: (await state()).run };
    },
    scroll: async ([sel, dy]) => { await page.evaluate(([sel, dy]) => { const el = sel === 'page' ? document.scrollingElement : document.querySelector(sel); if (el) el.scrollBy(0, +dy); else [...document.querySelectorAll('.overlay.screen:not([hidden]), .sheet:not([hidden]) .sheet-body, #sheetBody')].forEach((e) => e.scrollBy(0, +dy)); }, [sel, dy || 400]); await log(`scroll ${sel} ${dy}`); return { ok: true }; },
    eval: async (rest) => { const js = rest.join(' '); const v = await page.evaluate((js) => { try { return JSON.stringify((0, eval)(js))?.slice(0, 4000); } catch (e) { return 'error: ' + e.message; } }, js); await log(`eval ${js.slice(0, 120)}`); return { result: v }; },
    errors: async () => ({ errors: errs.slice(-40), total: errs.length }),
    stop: async () => { await log('stop'); setTimeout(async () => { await browser.close().catch(() => {}); files.close(); ctrl.close(); fs.rmSync(STATE_FILE(port), { force: true }); process.exit(0); }, 100); return { ok: 'stopped', out }; },
  };

  // Freeze runs as soon as one starts (the game ticks in real time otherwise).
  if (!live) setInterval(() => page.evaluate(() => { const s = window.__ember?.scene(); if (s && s.sys?.isActive() && s.world && s.__pdWorld !== s.world) { s.__pdWorld = s.world; s.warp = 0; } }).catch(() => {}), 150);

  let busy = Promise.resolve();
  const ctrl = http.createServer((q, r) => {
    let body = ''; q.on('data', (c) => (body += c)); q.on('end', () => {
      busy = busy.then(async () => {
        let res;
        try { const { cmd, a: rest = [] } = JSON.parse(body || '{}'); const h = handlers[cmd]; res = h ? await h(rest) : { error: `unknown command ${cmd}; commands: ${Object.keys(handlers).join(', ')}` }; } catch (e) { res = { error: String(e.message || e).slice(0, 500) }; }
        if (errs.length && res && typeof res === 'object' && !res.errors) res.newErrors = errs.length;
        r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(res, null, 1));
      });
    });
  }).listen(port, '127.0.0.1');
  fs.writeFileSync(STATE_FILE(port), JSON.stringify({ pid: process.pid, out }));
  fs.appendFileSync(actions, `# playdriver view=${a.view || 'phone'} ${a.fresh ? 'fresh player' : a.hero ? 'hero ' + a.hero : 'saved/default hero'} ${a.flat ? 'flat' : a['2d'] ? '2D' : '3D'} commit=${(() => { try { return require('child_process').execSync('git rev-parse --short HEAD').toString().trim(); } catch { return '?'; } })()}\n`);
}

if (require.main !== module) module.exports = { fightHands, parseOrders }; // tools/fightorders.ts plays the same hands in the sim
else if (process.argv[2] === '__serve') server().catch((e) => { console.error(e); process.exit(1); });
else client();
