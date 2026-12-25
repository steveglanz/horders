// Shared by the hand checks (tools/*.cjs) and the nightly draw sweep (docs/art/rim-draws/sweep.cjs).
//   const { runStarted, holdPhase, pastWin, shot } = require('./runlib.cjs');

/**
 * Waits until a delve is really being played: running, past tick `ticks`.
 * Every delve opens on a Spark pick at the entrance (sim/halls.ts KILN_RUN.startSparks and TWO_FIGHT_TUNE, 21 Dec 2026).
 * While the cards are up the run sits in state 'draft' at tick 1, so a script that only waits for a later tick, or for
 * state 'running', waits forever. This takes the first card, as a tap on it does, until the run plays.
 */
async function runStarted(page, { ticks = 20, timeout = 60000 } = {}) {
  await page.waitForFunction((n) => {
    const w = window.__ember.scene()?.world;
    if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0);
    return w?.state === 'running' && w.tick > n;
  }, ticks, { timeout, polling: 100 });
}

/**
 * Puts a Halls run in a fight ('fight') or back between fights ('cleared'). The coach's tips are noted in a fight and said
 * once it is won (batch 16 step 5zzj), so a check of one needs both sides of that line. The fight is one the sim itself
 * keeps up: the heroes in the first room, awake, with one foe standing stunned off to the side. (Setting World.phase alone
 * lasts one step: with no room awake the sim ends the fight and wipes every mark and cast. A room its heroes are not in
 * falls asleep again after a second or two.)
 */
async function holdPhase(page, phase) {
  await page.evaluate((ph) => {
    const w = window.__ember.scene().world, held = w.__held;
    if (ph === 'fight') {
      const k = held ? held.k : w.halls.packs.findIndex((q) => q.state === 'asleep' && !q.guard);
      const pack = w.halls.packs[k], room = w.halls.rooms[pack.room];
      w.heroes.forEach((_, h) => { const q = w.heroData(h).player; q.x = q.px = room.x + h * 40; q.y = q.py = room.y; });
      const foe = w.enemies[w.spawn('cinderBrute', room.x - 200, room.y)];
      Object.assign(foe, { pack: k, maxHp: 1e9, hp: 1e9, stunT: 1e9 });
      pack.state = 'awake';
      w.__held = { k, foe };
    } else if (held) {
      held.foe.alive = false;
      w.halls.packs[held.k].state = 'cleared';
      // A Spark the room gave opens its cards a moment later: take the first, so the run goes on.
      w.__pick ??= setInterval(() => { if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); }, 100);
    }
    w.phase = ph;
  }, phase);
}

/**
 * A win opens on Victory and a chest (client/winflow.ts) over the end screen, which stays hidden under them: goes through
 * them as a player does, by taps, then "More about this delve". Returns what it met ('victory', 'chest', 'more').
 */
async function pastWin(page) {
  const { width, height } = page.viewportSize();
  const met = [];
  for (let k = 0; k < 20; k++) {
    const at = await page.evaluate(() => {
      const f = document.getElementById('winflow');
      if (!f || f.hidden || getComputedStyle(f).display === 'none') return 'gone';
      const shown = (q) => { const e = f.querySelector(q); return !!e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }); };
      return shown('.wf-more') ? 'more' : shown('.wf-chest') ? 'chest' : 'victory';
    });
    if (at === 'gone') return met;
    if (met[met.length - 1] !== at) met.push(at);
    if (at === 'more') await page.locator('#winflow .wf-more').tap();
    else if (at === 'chest') { const c = await page.locator('#winflow .wf-chest').boundingBox(); if (c) await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height * 0.7); }
    else await page.touchscreen.tap(width / 2, height / 2);
    await page.waitForTimeout(1200);
  }
  throw new Error(`the win screen never went away: ${met.join(' > ')}`);
}

/**
 * page.screenshot, taken once more if it times out (batch 20 step 5). On a runner's software GPU a picture now and then
 * never comes back (uxaudit at 390, 25 Dec 2026, after 40 clean screens), which says nothing about the game. A second
 * time-out in a row, or any other error, fails as before.
 */
async function shot(page, options) {
  try { return await page.screenshot(options); }
  catch (e) {
    if (e.name !== 'TimeoutError') throw e;
    console.log(`note: the picture ${options.path ?? ''} hung, taken again`);
    return page.screenshot(options);
  }
}

module.exports = { runStarted, holdPhase, pastWin, shot };
