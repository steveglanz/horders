/**
 * First-delve coach: three light prompts for a brand-new player, then it never shows again.
 *   1. Move: "Drag anywhere to move" (touch) or "WASD to move", until the hero has walked a bit.
 *   2. Cast: once the first ability is affordable, a pulse and "Tap to cast" on it, until it is used.
 *   3. Interrupt: the first time an enemy starts an interruptible cast, a pulse on the interrupt button.
 * Each step also times out, so the coach never nags. Done is stored per browser.
 * After that, L1's first-time tips: the first red hit circle near the hero and the first gold
 * soak circle each get one line, once per browser (see docs/design/first-delve.md). A ranged hero (PLANT) gets one line
 * the third time it shoots on the move (the opening too, between its own lines): stand still for full power. A party with no
 * true interrupter gets one line the first time a boss starts a cast it can't stop (the interrupt split).
 *
 * The opening (CP3, docs/design/opening.md) has its own steps, every time it plays: move, cast, then the roll on R3's
 * first slam and Quench on R5's first blue cast, each lit on its button (OpeningCoach below).
 */
import { OVERHEAT, PLANT, PLAYER_RADIUS, type World } from '../sim/world';
import { MAX_HEAT } from '../sim/content/emberwright';
import { SET_TUNING } from '../sim/content/sets';
import { HEATS } from '../sim/content/heat';
import { MYTHICS } from '../sim/content/items';
import { effectText } from '../sim/content/ruletext';
import { CHIP_TIPS } from '../sim/content/chiptips';
import { INTERRUPT_SLOT } from './icons';
import { CLASSES } from '../sim/content/classes';
import { FIRST_DELVE, OPENING_LINES } from '../sim/content/firstdelve';

const KEY = 'horders.coach.v1';
const TIPS_KEY = 'horders.tips.v1';
/** L1 first-time tips: shown once each, for this long. */
const TIPS: Record<string, string> = {
  red: 'Red on the floor is a hit coming. Step out before it fills.',
  gold: 'Gold circles want someone inside. Stand in it until it fills, or it blasts you.',
  // The interrupt split (#841): in a party a boss shrugs off the Lumen's and Slagbinder's stun.
  nokick: 'In a party, bosses shrug off stuns. Bring a Bulwark, Cutwick or Emberwright to interrupt.',
  // Plant to shoot (PLANT, 13 Dec 2026): the first time a ranged hero keeps shooting on the move, in the opening too.
  // Batch 16 step 5zzv (kid, 5zzr panel: "Stand still" and "Roll away" read as two orders): it says when to do which,
  // as the opening's first room does (coachLine).
  plant: 'Stand still to shoot: your attack fires only while you stop. Roll out of trouble, then stand again.',
  // Batch 14 step 3 (CP2 panel, 27 Nov: a veteran tapped E three times and got Charge): the Bulwark's Parry is a hold on
  // the Charge button, and only the pause help said so. Said once per browser, the first time a red mark lands on a
  // Bulwark after the red-circle line. `{b}` is the button's name ("Charge"), `{k}` its key.
  parry: 'Hold {b} as a red hit lands: you Parry it, no damage.',
  parryKeys: 'Hold {k} ({b}) as a red hit lands: you Parry it, no damage.',
};
const TIP_TIME = 5;
/** Batch 16 step 5e: a room banner on screen that names Quench (group rooms: "the rest Quench"). */
function quenchBanner(): boolean {
  const b = document.getElementById('banner');
  return !!b && b.classList.contains('show') && /Quench/.test(b.textContent ?? '');
}
/** The word lines are longer than the tips: a little more time to read. */
const WORD_TIME = 6;
/**
 * Batch 16 step 5zt (5zr panel, min-maxer: "Shielded" still up with no shield on the hero, the Heat line still up after
 * casting; "I expected hints to go away once I'd used the thing"): a word line whose thing is over closes once it has
 * been up this long, instead of its full WORD_TIME. A roll's guard lasts a fraction of a second, so its line used to
 * outlive it by 5 s.
 */
export const WORD_MIN = 3;
/** Batch 16 step 5zt: when a word line's thing is over or used (see WORD_MIN); `cds` is the cooldowns as the line came. */
export const WORD_DONE: Record<string, (w: World, cds: readonly number[]) => boolean> = {
  heat: (w, cds) => spentSince(w, cds),
  heatHow: (w, cds) => spentSince(w, cds),
  stopsCast: (w, cds) => (w.player.cds[INTERRUPT_SLOT] ?? 0) > (cds[INTERRUPT_SLOT] ?? 0) + 0.05,
  shielded: (w) => w.player.shieldT <= 0,
  ward: (w) => w.player.ward <= 0.5,
  planted: (w) => !w.player.planted,
  stored: (w) => w.player.brilliance < 1,
};
/** A skill (not Quench) went on cooldown since `cds` was taken: the hero spent the resource the line was about. */
function spentSince(w: World, cds: readonly number[]): boolean {
  return w.player.cds.some((c, i) => i !== INTERRUPT_SLOT && (c ?? 0) > (cds[i] ?? 0) + 0.05);
}

/**
 * Batch 14 fix 7f (all-8 panel, 18 Dec: 6 testers met these words with no line): one plain line the first time each
 * shows in a fight, once per browser like the tips above. Words open to Steve's veto (docs/design/first-sight.md).
 * Each says what the thing on screen is; `w` fills in the hero's own names.
 */
export const WORD_LINES: Record<string, (w: World) => string> = {
  // The resource bar ("HEAT skills spend it 77"): what the number is, and its top. The opening's cast line said "builds".
  heat: (w) => {
    const r = w.classDef.resource;
    // Batch 16 step 5zzzza (small phone: "it says it fuels skills but not what builds it"): what builds it, not what the number is.
    // Batch 16 step 5zzzzk (small phone: "Your hits build it", then it filled on an empty walk and read as a bug): it also fills by itself.
    // Batch 16 step 5q (new player, kid: "is more good or bad?"; the kid read Heat as a meter that hurts when full).
    return `${r} is fuel for your skills: more is better. It fills on its own, faster with every hit, up to ${MAX_HEAT}.`
      + (w.cls === 'emberwright' ? ` From ${OVERHEAT.from}, your fire hits twice as hard; full, it burns you.` : '');
  },
  // Batch 16 step 5zp (5zl panel, small phone: tapped "Needs 30 Heat" for 10 s with no word on what builds it): the first
  // time a skill can't fire for want of the resource (Coach.resourceDenied). Every class's bar fills on its own (World's
  // per-tick drift); the Emberwright's orb hits add 4 Heat each. Words open to Steve's veto.
  heatHow: (w) => {
    const r = w.classDef.resource;
    // Batch 16 step 5zzza: every class's basic attack feeds its bar, not only the Emberwright's.
    return `${r} fills on its own, and faster each time your attack hits: ${PLANT.classes.includes(w.cls) ? 'stand still so it fires' : 'keep hitting foes'}, then tap again.`;
  },
  // Batch 16 step 5zu (5zr panel, kid: read "Overheat!" over his hero as trouble, and nothing said what to do). The first
  // time full Heat scorches the Emberwright (World: OVERHEAT.scorch of max health, hurtBy 'Overheat'), say why and the
  // answer. Words open to Steve's veto.
  // Batch 16 step 5zzzzh (small phone: read at 11 Heat as a warning about now): it is said once the fight is over, so it speaks of that fight.
  overheat: (w) => `In that fight your Heat hit full and burned you: an Overheat. Next time, tap ${w.abilities[0]?.name ?? 'Flame Wave'} before the bar fills.`,
  // The F tile's "Stops cast" / "Stuns" tag, the first time a foe starts a cast it could stop.
  stopsCast: (w) => {
    const name = w.abilities[INTERRUPT_SLOT]?.name ?? 'Quench';
    // Batch 16 step 5e (co-op duo, kid: "Quench" in room banners read as a guess): the line names the verb the banners use.
    // Batch 16 step 5q (co-op duo, kid: "Stuns" / "Quench" / "Interrupted!" read as three things): one verb, Quench,
    // the word on every F button's tag, every room banner and the pop.
    if (name === 'Quench') return 'Quench stops a cast: tap it while a foe\'s blue bar fills, and its move never lands.';
    return w.classDef.kick ? `${name} is your Quench: tap it while a foe's blue bar fills, and its move never lands.`
      : `${name} is your Quench: tap it while a foe's blue bar fills to stun it and stop the cast.`;
  },
  // The round chips under the health bar (Omens, and the Court's Mood).
  // Batch 15 step 13e: one chip since step 3, and it can hold only the floor's mood (the kid's "clock icon" in the
  // Foundry), so the line names the chip, not "round icons" and not only Omens.
  // Batch 16 step 5q (veteran, min-maxer, small phone, survivors fan: the icons stayed unread; the line came mid-fight).
  omens: () => 'The icons under your health are Omens: this delve\'s foe tricks. Tap them to read each one.',
  // Batch 16 step 5zzv (small phone, 5zzr panel: the Omens line on a delve whose chip said "Twist", a bonus).
  twist: (w) => `The icon under your health is this delve's twist${w.heat && HEATS[w.heat] ? `, ${HEATS[w.heat].name}` : ''}. Tap it to read what it does.`,
  // The buff chips players named (Shielded after every roll; the Wrackrider set's Planted).
  shielded: () => 'Shielded: while it shows, most hits can\'t hurt you.',
  // Batch 16 step 5x (5t panel: co-op duo "Stored dmg" / "Ward", each chip answers a tap since 5l, but nobody
  // tapped): one line the first time each shows in a fight. ("Warded" had one too, but lines wait for the fight to end,
  // so it spoke of a shield in an empty corridor: since step 5zzza the foe's own frame says what to do, Hud.updateTarget.)
  stored: () => 'Stored dmg: healing past full health is saved, and your basic attacks spend it as extra damage.',
  ward: () => 'Ward: a shield on you. The number is how much damage it takes before your health does.',
  // Batch 16 step 5ze (5z panel: "Phoenix Feather" chip for the small phone and the casual, "Banked Heart" for the
  // veteran, never tapped): the first gear-power chip says it is a power on your gear and what it does, once.
  gear: (w) => { const m = gearChip(w); return m ? CHIP_TIPS.gear(MYTHICS[m].name, effectText(m, w.loadout.ranks?.[m])) : ''; },
  planted: () => `Planted: you stood still, so your Wrackrider set cuts the damage you take. It ends ${SET_TUNING.wrHold} s after you move.`,
};
/** The first gear power standing as a chip under the health bar (client/ui.ts buffs), if any. */
export function gearChip(w: World): keyof typeof MYTHICS | undefined {
  return w.loadout.mythics.find((m) => !MYTHICS[m].court && !(m === 'phoenixFeather' && w.revived));
}

/**
 * The basic coach's first line. Batch 16 step 5x (kid, survivors fan, both Emberwright: "Your attack fires on its own"
 * then "Stand still to shoot" read as two rules): a ranged hero (PLANT) shoots only while standing, so its line says so.
 */
export function moveLine(touch: boolean, ranged: boolean): string {
  const move = touch ? 'Drag anywhere to move.' : 'WASD to move.';
  return `${move} ${ranged ? 'Stop, and your attack fires on its own.' : 'Your attack fires on its own.'}`;
}
/** Plant to shoot's line: said up to this many times per browser (one key each), the later ones after PLANT_AGAIN s held. */
export const PLANT_KEYS = ['plant', 'plant2', 'plant3'] as const;
export const PLANT_AGAIN = 6;

function loadTips(): Set<string> {
  const q = new URLSearchParams(location.search);
  if (q.has('seed') || q.has('god') || q.has('stress')) return new Set(q.get('tips') === '1' ? [] : [...Object.keys(TIPS), ...PLANT_KEYS, ...Object.keys(WORD_LINES)]);
  try { return new Set(JSON.parse(localStorage.getItem(TIPS_KEY) ?? '[]') as string[]); } catch { return new Set(); }
}
/**
 * Batch 16 step 5zzj (Steve, 22 Dec: keep the UI tight; 3 of 8 testers would take the tip box off first; a hero with 372
 * delves was told what Heat is). Tips wait for the fight to end (Coach.queue), and a hero with this many delves gets no
 * beginner lines and no "Drag to move" steps, whatever browser it is on. The rest (gear powers, Ward, stored damage...)
 * can first turn up later, so they still show once.
 */
export const PAST_RUNS = 10;
export const BEGINNER: ReadonlySet<string> = new Set(['red', 'gold', 'parry', ...PLANT_KEYS, 'heat', 'heatHow', 'overheat', 'stopsCast', 'omens', 'twist', 'shielded']);
/** At most this many tips in one quiet stretch between fights. */
export const TIPS_PER_GAP = 2;
const askedFor = (k: string) => new URLSearchParams(location.search).get(k) === '1';
type Step = 'move' | 'cast' | 'kick' | 'done';
/** World units from the hero within which a foe is near enough for "Tap to cast" (about what a phone shows). */
export const CAST_NEAR = 340;
/** Batch 16 step 5zzzzh (small phone: "Tap to cast" on an empty walk): a fight is on and a foe is near. */
export function foeNear(w: Pick<World, 'phase' | 'player' | 'enemies'>): boolean {
  return w.phase === 'fight' && w.enemies.some((e) => e.alive && Math.hypot(e.x - w.player.x, e.y - w.player.y) < CAST_NEAR);
}

function loadDone(): boolean {
  // Test and screenshot runs (?seed=, ?god=, ?stress) never see the coach.
  const q = new URLSearchParams(location.search);
  if (q.has('seed') || q.has('god') || q.has('stress')) return q.get('coach') !== '1';
  try { return localStorage.getItem(KEY) === 'done'; } catch { return false; }
}

export class Coach {
  private step: Step = loadDone() ? 'done' : 'move';
  private start: { x: number; y: number } | null = null;
  private stepAt = 0;
  /** Game time at the last tick (the Map's hold). */
  private lastT = 0;
  private el: HTMLDivElement | null = null;
  private touch = matchMedia('(pointer: coarse)').matches;

  /** Delves this hero has played (Hud.heroRuns): past PAST_RUNS there are no beginner lines. */
  runs = 0;
  /** Something more pressing is on screen (Hud.oneMessage): the opening's "stand still" line waits for a quiet moment. */
  busy = false;
  /** The foe frame's cast bar asks for Quench right now (Hud.barAsksQuench). */
  barAsks = false;
  /** The Sealed Jar's banner is up (Hud.jarSaid): a tip not yet begun waits, as the jar has words enough. */
  jarSaid = false;
  /** Tips whose moment came in a fight, said once it ends, oldest first, with the class they came up for. */
  private queue: { id: string; cls: string }[] = [];
  private gapTips = 0;
  private forceTips = askedFor('tips');
  private forceSteps = askedFor('coach');

  /** What the line on screen is, for Hud.oneMessage; undefined while none shows. */
  get voice(): 'hold' | 'urgent' | 'coach' | undefined {
    if (!this.el || this.el.hidden) return undefined;
    if (this.hold) return 'hold';
    return ['roll', 'quench', 'fire', 'kick'].includes(this.el.dataset.kind ?? '') ? 'urgent' : 'coach';
  }
  /** Hides the line's words while something more pressing speaks; the lit button stays lit. */
  mute(on: boolean): void { this.el?.classList.toggle('mute', on); }

  private opening: OpeningCoach | null = null;
  private openingWorld: World | null = null;

  /** The opening's freeze (OpeningCoach.hold): GameScene doesn't step the world while this is set. */
  get hold(): CoachHold | null { return this.opening?.hold ?? null; }
  /** The opening still owes this freeze (a bot driven by a check holds back from answering it early). */
  owes(h: CoachHold): boolean { return !!this.opening?.owes(h); }
  /** The held button was pressed. */
  release(): void { this.opening?.release(); }

  /** Call once per HUD tick. `buttons` are the action bar buttons, in slot order; `roll` the Roll button. */
  tick(w: World, buttons: HTMLElement[], roll?: HTMLElement | null): void {
    if (w.stress) return this.hide();
    if (w.firstDelve) {
      if (!this.opening) this.opening = new OpeningCoach(this.touch);
      // A quit (or a rematch) mid-hold starts a new World: the hold belonged to the old one.
      if (this.openingWorld !== w) { this.openingWorld = w; this.opening.hold = null; }
      const say = this.opening.tick(w, buttons, roll ?? null);
      // Plant to shoot: said in the opening's quiet moments; any opening line (and every freeze) comes first.
      if (!say && this.plantTip(w)) return this.show('tip', TIPS.plant);
      if (!say) return this.hide();
      if (this.opening.finished && this.step !== 'done') this.next('done', w.time, w);
      return this.show(say.kind, say.text, say.anchor, !!say.hold);
    }
    // Batch 16 step 5zzzzh (both small phones, 5zzzzg panel: a tip lay over "You" on the open Map): nothing is said over the
    // Map, and a line up as it opened keeps its time for when it shuts.
    const gone = Math.max(0, w.time - this.lastT);
    this.lastT = w.time;
    if (document.body.classList.contains('hallsMapOpen')) {
      this.stepAt += gone; this.tipAt += gone; this.tipUntil += gone;
      return this.hide();
    }
    // Batch 16 step 5zp: the line on what fills the resource, asked for by a tap, shows over the basic coach's steps too.
    this.fightCuts(w);
    if (this.tip === 'heatHow' && this.tipDue(w)) return this.show('tip', this.tipText(w, 'heatHow'));
    if (this.step === 'done' || (this.runs >= PAST_RUNS && !this.forceSteps)) return this.tickTips(w);
    const p = w.player;
    const now = w.time;
    if (!this.start) { this.start = { x: p.x, y: p.y }; this.stepAt = now; }
    // Batch 16 step 5ze (5z panel, new player: the bar went 8 -> 29 while walking before any word said whether more is
    // good): the resource line comes first, before the move line, as the fight starts.
    if (this.step === 'move' && this.heatFirst(w)) return;
    if (this.step === 'move') {
      const moved = Math.hypot(p.x - this.start.x, p.y - this.start.y) > 90;
      if (moved || now - this.stepAt > 20) return this.next('cast', now, w);
      return this.show('move', moveLine(this.touch, PLANT.classes.includes(w.cls)));
    }
    // Batch 16 step 5e (min-maxer: the Heat line reached a saved hero at 2:06): once the move line is done, the
    // resource line comes before "Tap to cast", since that tap spends it.
    if (this.step === 'cast' && this.heatFirst(w)) return;
    if (this.step === 'cast') {
      const b = buttons[0];
      const used = (p.cds[0] ?? 0) > 0;
      if (used || now - this.stepAt > 40) return this.next('kick', now, w);
      if (!foeNear(w)) { this.stepAt += gone; return this.quiet(w); }
      if (b && !b.classList.contains('nores')) return this.show('cast', this.touch ? 'Tap to cast' : `Press ${b.querySelector('.k')?.textContent ?? 'Q'} to cast`, b);
      return this.quiet(w);
    }
    if (this.step === 'kick') {
      const b = buttons[INTERRUPT_SLOT];
      // F opens at character level 1 (SLOT_UNLOCK); a hero without it (none today) has no interrupt to teach.
      if (!w.unlocked(INTERRUPT_SLOT)) return this.next('done', now, w);
      if (now - this.stepAt > 120) return this.next('done', now, w);
      if (b && b.classList.contains('hot')) {
        if (!this.kickSince) this.kickSince = now;
        if (now - this.kickSince > 5) return this.next('done', now, w);
        // The Lumen's and Slagbinder's F is a stun (the interrupt split): it breaks the cast all the same.
        const verb = 'Quench that cast'; // batch 16 step 5q: one verb for every class (was interrupt / stun)
        // Batch 16 step 5zzzzp (both small phones, 5zzzzm panel: this line lay over the hero while the foe's cast bar said
        // "tap Quench!"): when the bar asks, the button is lit and the words are left to the bar.
        if (this.barAsks) return this.light(b);
        return this.show('kick', this.touch ? `Tap to ${verb}!` : `${verb}!`, b);
      }
      if (this.kickSince) return this.next('done', now, w);
      return this.quiet(w);
    }
  }

  /**
   * A basic-coach step with nothing to say (the kick step can wait up to 120 s for a hot interrupt): the plant-to-shoot
   * and word lines may show meanwhile (tickTips), so a hero from a save on a new browser isn't kept from them.
   */
  private quiet(w: World): void {
    // Batch 16 step 5e (min-maxer, 19 Dec: on a saved hero in a new browser the Heat line came at 2:06, as the boss
    // died): the basic coach's cast and kick steps can wait up to 160 s, and the word lines waited behind them. They
    // now speak in those quiet moments too, so the resource line lands in the first fight.
    this.tickTips(w);
  }

  private kickSince = 0;
  private seenTips = loadTips();
  private tip = '';
  private tipUntil = 0;
  /** When the tip on screen came, and the hero's cooldowns then (WORD_DONE). */
  private tipAt = 0;
  private tipCds: number[] = [];
  /** What TIPS_KEY keeps for it (the "stand still" line has three keys). */
  private tipKey = '';
  /** Its moment was in the last fight: the thing it names is over by now, so WORD_DONE doesn't close it. */
  private tipLate = false;
  /** Starts tip `id` now, for `secs`. */
  private startTip(w: World, id: string, secs: number, late = false): void {
    this.tip = id;
    this.tipLate = late;
    this.tipKey = id === 'plant' ? this.plantKey() : id;
    this.markSeen(this.tipKey);
    this.tipAt = w.time;
    this.tipUntil = w.time + secs;
    this.tipCds = w.player.cds.slice();
  }
  /** Batch 16 step 5zt: the tip on screen is still due (a word line whose thing is over closes after WORD_MIN s). */
  private tipDue(w: World): boolean {
    if (!this.tip || w.time >= this.tipUntil) return false;
    const done = this.tipLate ? undefined : WORD_DONE[this.tip];
    if (done && w.time - this.tipAt >= WORD_MIN && done(w, this.tipCds)) { this.tipUntil = w.time; return false; }
    return true;
  }

  private heldSince = -1;
  private lastMovingShot = -1;
  private plantUntil = 0;

  /**
   * Plant to shoot: true while the "stand still" line should show. It starts once the hero has kept moving for a second
   * with its basic attack ready and a foe in reach (World.movingShotAt: the shot is held on the move), once per browser
   * (TIPS_KEY), and shows TIP_TIME s.
   */
  private plantTip(w: World): boolean {
    if (this.plantUntil > 0) {
      if (w.time < this.plantUntil) return true;
      this.plantUntil = 0;
      return false;
    }
    if (this.busy || !this.plantDue(w)) return false;
    this.plantUntil = w.time + TIP_TIME;
    this.markSeen(this.plantKey());
    return true;
  }

  /** The next "stand still" telling not said yet on this browser. */
  private plantKey(): string { return PLANT_KEYS.find((k) => !this.seenTips.has(k)) ?? PLANT_KEYS[0]; }

  /** The hero has kept moving with its shot held long enough for the "stand still" line. */
  private plantDue(w: World): boolean {
    // Batch 14 step 4c (batch 12 panel, kid): one line once was not enough. The kid circled the opening's Crock for ~50 s
    // with no shot landing. So the line comes back, up to PLANT_SAYS times per browser, each later time only after the
    // hero has kept moving PLANT_AGAIN s with the shot held (a player who stands now and then never sees it again).
    const said = PLANT_KEYS.findIndex((k) => !this.seenTips.has(k));
    if (said < 0 || !PLANT.classes.includes(w.cls)) return false;
    const at = w.movingShotAt[w.acting] ?? -1;
    if (at < 0 || at === this.lastMovingShot) return false;
    if (this.heldSince < 0 || at - this.lastMovingShot > 0.25) this.heldSince = at;
    this.lastMovingShot = at;
    if (at - this.heldSince < (said === 0 ? 1 : PLANT_AGAIN)) return false;
    this.heldSince = -1;
    return true;
  }

  private markSeen(id: string): void {
    this.seenTips.add(id);
    this.saveSeen();
  }
  private saveSeen(): void {
    try { localStorage.setItem(TIPS_KEY, JSON.stringify([...this.seenTips])); } catch { /* storage blocked: shows again next visit */ }
  }
  /** Tip `id` has been said, waits its turn, or is a beginner's line for a hero past them. */
  private known(id: string): boolean {
    return this.seenTips.has(id) || this.queued(id) || this.past(id);
  }
  private queued(id: string): boolean { return this.queue.some((q) => q.id === id); }
  private past(id: string): boolean { return BEGINNER.has(id) && this.runs >= PAST_RUNS && !this.forceTips; }
  private holdForLater(w: World, id: string): void {
    if (!this.queued(id)) this.queue.push({ id, cls: w.cls });
  }
  /** A fight starts: the tip on screen goes. One cut off before it could be read (WORD_MIN) is said again after the fight. */
  private fightCuts(w: World): void {
    if (w.phase !== 'fight') return;
    this.gapTips = 0;
    if (!this.tip) return;
    const id = this.tip;
    this.tip = '';
    if (w.time - this.tipAt < WORD_MIN && w.time < this.tipUntil) {
      this.seenTips.delete(this.tipKey);
      this.saveSeen();
      this.queue.unshift({ id, cls: w.cls });
    }
  }

  /**
   * L1: one line the first time a red hit circle lands near the hero, a gold soak circle appears, or a new word shows.
   * Batch 16 step 5zzj: a tip whose moment comes in a fight is held until the fight is won.
   */
  private tickTips(w: World): void {
    if (this.tipDue(w)) return this.show('tip', this.tipText(w, this.tip));
    this.tip = '';
    const found = this.findTip(w);
    if (w.state === 'running' && w.phase === 'fight') {
      if (found) this.holdForLater(w, found);
      return this.hide();
    }
    if (w.state !== 'running' || w.victory || this.jarSaid || this.gapTips >= TIPS_PER_GAP) return this.hide();
    let id = found, late = false;
    while (!id && this.queue.length) {
      const q = this.queue.shift()!;
      if (q.cls === w.cls && this.tipText(w, q.id)) { id = q.id; late = true; }
    }
    if (!id) return this.hide();
    this.gapTips++;
    this.startTip(w, id, WORD_LINES[id] ? WORD_TIME : TIP_TIME, late);
    this.show('tip', this.tipText(w, id));
  }

  /** The first tip whose moment is now and that is still to be said, or ''. */
  private findTip(w: World): string {
    const p = w.player;
    // (Said up to three times per browser, so known('plant') alone would stop the later ones: plantDue counts them.)
    if (!this.past('plant') && !this.queued('plant') && this.plantDue(w)) return 'plant';
    for (const t of w.telegraphs) {
      if (!t.alive) continue;
      if (t.kind === 'soak' && !this.known('gold')) return 'gold';
      if (t.kind === 'hit' && !this.known('red') && Math.hypot(t.x - p.x, t.y - p.y) < t.r + 60) return 'red';
    }
    // The Bulwark's Parry (a hold on its Charge button), the first time a red mark is on it after the red line was said.
    if (!this.known('parry') && this.known('red') && w.cls === 'bulwark' && w.holdVerbSlot >= 0
      && w.telegraphs.some((t) => t.alive && t.kind === 'hit' && Math.hypot(t.x - p.x, t.y - p.y) < t.r + PLAYER_RADIUS)) return 'parry';
    // A party with no true interrupter, the first time a boss starts a cast that someone could otherwise stop.
    if (!this.known('nokick') && w.heroes.length > 1 && !w.heroes.some((h) => CLASSES[h.cls].kick)
      && w.enemies.some((e) => e.alive && e.def.rank === 'boss' && e.castId && e.interruptible)) return 'nokick';
    return this.firstSight(w);
  }

  /** Batch 16 step 5zp: a skill tap that couldn't fire for want of the resource: say what fills it, once per browser. */
  resourceDenied(w: World): void {
    if (this.known('heatHow') || this.tip === 'heatHow') return;
    // The tile itself says "Needs 30 Heat" at once; how it fills can wait for the fight to end (5zzj).
    if (w.phase === 'fight' || w.firstDelve) return this.holdForLater(w, 'heatHow');
    this.startTip(w, 'heatHow', WORD_TIME);
    this.show('tip', this.tipText(w, 'heatHow'));
  }

  /** Batch 16 step 5e: the resource line, said (or still showing) during the basic coach's cast step. */
  private heatFirst(w: World): boolean {
    if (this.tip === 'heat' && this.tipDue(w)) { this.show('tip', this.tipText(w, 'heat')); return true; }
    if (this.known('heat') || !this.heatShown(w)) return false;
    if (w.phase === 'fight') { this.holdForLater(w, 'heat'); return false; }
    this.gapTips++;
    this.startTip(w, 'heat', WORD_TIME);
    this.show('tip', this.tipText(w, 'heat'));
    return true;
  }

  /**
   * The resource bar is up: running, outside the intro and draft (rooms walked between count too). Batch 16 step 5ze:
   * no longer waits for 10 on the bar, so the line comes before the bar first moves.
   */
  private heatShown(w: World): boolean {
    return w.state === 'running' && (w.phase === 'fight' || w.phase === 'cleared') && !!w.classDef.resource;
  }

  /** Fix 7f: the first word on screen that has had no line yet (WORD_LINES), or ''. Fights only, never the opening. */
  private firstSight(w: World): string {
    const not = (id: string) => !this.known(id);
    // Batch 16 step 5e: the Heat line also between rooms (a Halls delve walks with phase 'cleared').
    if (not('heat') && this.heatShown(w)) return 'heat';
    // Batch 16 step 5q: the Omens line also out of a fight (walking a Halls map, an intro), so it isn't read mid-fight.
    const id = w.omens.length ? 'omens' : 'twist';
    if (not(id) && w.state === 'running') { const c = document.getElementById('omenChips'); if (c && !c.hidden && c.childElementCount) return id; }
    if (w.state !== 'running' || w.phase !== 'fight') return '';
    const p = w.player;
    if (not('stopsCast') && w.unlocked(INTERRUPT_SLOT) && (w.enemies.some((e) => e.alive && e.castId && e.interruptible) || quenchBanner())) return 'stopsCast';
    if (not('overheat') && (p.hurtBy?.Overheat ?? 0) > 0) return 'overheat';
    if (not('shielded') && p.shieldT > 0) return 'shielded';
    if (not('gear') && gearChip(w)) return 'gear';
    if (not('planted') && p.planted && w.setCount('wrackrider') >= 2) return 'planted';
    if (not('stored') && p.brilliance >= 1) return 'stored';
    if (not('ward') && p.ward > 0.5) return 'ward';
    return '';
  }

  /** A tip's line; the Parry line names the hero's own button (and key, off touch). */
  private tipText(w: World, id: string): string {
    if (WORD_LINES[id]) return WORD_LINES[id](w);
    if (id !== 'parry') return TIPS[id];
    const slot = w.holdVerbSlot;
    const a = w.abilities[slot];
    const line = this.touch ? TIPS.parry : TIPS.parryKeys;
    return line.replace('{b}', a?.name ?? 'Charge').replace('{k}', a?.key ?? 'E');
  }

  private next(step: Step, now: number, _w: World): void {
    this.step = step;
    this.stepAt = now;
    this.hide();
    if (step === 'done') {
      try { localStorage.setItem(KEY, 'done'); } catch { /* storage blocked: shows again next visit */ }
    }
  }

  private dim: HTMLDivElement | null = null;

  /**
   * The freeze's dim: the whole screen darkens except a lit hole round the held button. pointer-events none, so the tap
   * goes straight through to the button. Above the action bar (z 11), under the coach line (z 13).
   */
  private showDim(anchor?: HTMLElement): void {
    if (!this.dim) {
      this.dim = document.createElement('div');
      this.dim.id = 'coachDim';
      this.dim.setAttribute('aria-hidden', 'true');
      document.body.appendChild(this.dim);
    }
    const d = this.dim;
    if (anchor) {
      const r = anchor.getBoundingClientRect();
      const rad = Math.round(Math.max(r.width, r.height) * 0.5 + 14);
      d.style.setProperty('--x', `${Math.round(r.left + r.width / 2)}px`);
      d.style.setProperty('--y', `${Math.round(r.top + r.height / 2)}px`);
      d.style.setProperty('--r', `${rad}px`);
    } else d.style.setProperty('--r', '0px');
    d.hidden = false;
  }

  private show(kind: string, text: string, anchor?: HTMLElement, hold = false): void {
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.id = 'coach';
      this.el.setAttribute('role', 'status');
      document.body.appendChild(this.el);
    }
    const el = this.el;
    const fresh = el.dataset.kind !== kind || el.textContent !== text || el.hidden;
    if (el.dataset.kind !== kind || el.textContent !== text) {
      el.dataset.kind = kind;
      el.innerHTML = kind === 'move' && this.touch ? `<i class="ch-drag" aria-hidden="true"></i><span></span>` : '<span></span>';
      el.querySelector('span')!.textContent = text;
    }
    el.hidden = false;
    el.classList.toggle('hold', hold);
    if (hold) this.showDim(anchor);
    else if (this.dim) this.dim.hidden = true;
    document.querySelectorAll('.ab.coach').forEach((b) => { if (b !== anchor) b.classList.remove('coach'); });
    if (anchor) {
      anchor.classList.add('coach');
      if (fresh) el.style.maxWidth = '';
      const r = anchor.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      // Above the whole action bar, not just this button: over a bottom-row button it covered the names of the
      // two buttons above it (QA, 23 Nov). The button itself is lit (.coach), so it still points the way.
      const bar = anchor.closest('#actionbar');
      let edge = bar ? Math.min(r.top, bar.getBoundingClientRect().top) : r.top;
      // A room's banner on phones sits right over the action bar too: there "Tap to cast" covered half its tip (kid
      // playtest, 12 Dec), so while one shows the line goes above it instead.
      const left = Math.max(8, Math.min(window.innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2));
      el.style.left = `${Math.round(left)}px`;
      const bn = document.getElementById('banner');
      if (bn && bn.classList.contains('show')) {
        const q = bn.getBoundingClientRect();
        if (q.height && q.bottom > edge - b.height - 8 && q.top < edge && q.right > left && q.left < left + b.width) edge = Math.min(edge, q.top);
      }
      el.style.top = `${Math.round(edge - b.height - 8)}px`;
      el.style.bottom = '';
    } else if (fresh) {
      el.style.left = '';
      el.style.top = '';
      el.style.maxWidth = '';
      // Batch 15 step 13f (new player, 19 Dec: the delve 2 Heat line sat over Roll at 390x844). On phones a tip lies in
      // the corner by the stick, at most 100vw - 172 px wide (index.html), but the action bar has grown since (its tiles
      // are 21vw each): the line now ends 8 px short of the bar, whatever its width. Measured once per line, not per tick.
      const bar = document.getElementById('actionbar');
      if (bar && !bar.hidden && (kind === 'tip' || kind === 'move')) {
        const q = bar.getBoundingClientRect();
        const t = el.getBoundingClientRect();
        if (q.width && t.width && t.left < q.right && q.left < t.right && t.top < q.bottom && q.top < t.bottom) {
          const room = t.left < q.left ? q.left - t.left - 8 : t.right - q.right - 8;
          el.style.maxWidth = `${Math.max(120, Math.floor(room))}px`;
        }
      }
    }
    if (fresh) this.liftToasts();
  }

  /**
   * Batch 16 step 5zt (5zr panel, small phone 320x568: the "Frozen Locket to bags" toast drew under the Omens line): on
   * phones a tip and the loot toasts both lie in the bottom corner by the stick, so while a line shows there the toasts
   * stand just above it (body.coachLift, index.html), and drop back when it goes.
   */
  private liftToasts(): void {
    const b = document.body;
    const el = this.el;
    let lift = 0;
    if (el && !el.hidden && (el.dataset.kind === 'tip' || el.dataset.kind === 'move') && matchMedia('(max-width: 560px), (max-height: 520px)').matches) {
      const r = el.getBoundingClientRect();
      const left = !b.classList.contains('lefty');
      if (r.height > 0 && r.bottom > innerHeight * 0.6 && (left ? r.left < innerWidth / 2 : r.right > innerWidth / 2)) lift = Math.round(innerHeight - r.top + 6);
    }
    if (lift) b.style.setProperty('--coachLift', `${lift}px`);
    if (b.classList.contains('coachLift') !== !!lift) b.classList.toggle('coachLift', !!lift);
  }

  /** Lights a button with no words: the foe's cast bar already says them. */
  private light(b: HTMLElement): void {
    this.hide();
    b.classList.add('coach');
  }

  hide(): void {
    if (this.el && !this.el.hidden) { this.el.hidden = true; this.liftToasts(); }
    if (this.dim) this.dim.hidden = true;
    document.querySelectorAll('.ab.coach').forEach((b) => b.classList.remove('coach'));
  }
}

type OpeningStep = 'move' | 'cast' | 'roll' | 'quench' | 'done';
/**
 * `hold`: the game waits (frozen) until this button is pressed: the opening's first dodge and first Quench (Steve, 12 Dec),
 * and Combustion the moment it lights at half the Kiln Mother's health in fight 1 (FIRST_DELVE.midFire, Steve 14 Dec).
 */
export type CoachHold = 'roll' | 'quench' | 'fire';
interface Say { kind: string; text: string; anchor?: HTMLElement; hold?: CoachHold }

/** Once a hold has been answered on this browser it never freezes the game again (a quit or a reload replays the opening). */
const HOLD_KEY = 'horders.coach.hold.v1';
function loadHeld(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(HOLD_KEY) ?? '[]') as string[]); } catch { return new Set(); }
}

/**
 * The opening's coach (opening.md, beat by beat): one answer per room, each said at the moment it's needed.
 *   move: "Drag anywhere to move." until the hero has walked a bit (R0).
 *   cast: "Heat builds as you fight. Tap to spend it." on the first button once it's ready (R1; the room's banner says
 *         when). A button that costs nothing says "Tap to cast".
 *   roll: on the first red circle on the floor (R3's slammer): the line, with the Roll button lit. The first time the red
 *         covers the hero (and the roll is ready) the game FREEZES (hold 'roll'): the screen dims around the Roll button
 *         and nothing moves until the player rolls. Moves on once the hero rolls, or 8 s after the first red if the hero
 *         was never in it (then the freeze still comes the first time red covers the hero, later in the opening).
 *   quench: on the first blue (stoppable) cast once F is open: the line, with F lit. The first time a blue cast is in
 *         Quench's reach the game freezes the same way (hold 'quench') until the player presses F. Done once it's stopped
 *         or 8 s pass (and the freeze, if it never came, waits for the next blue cast in reach).
 *   fire:  fight 1 only, whatever the step: the moment Combustion lights at half her health (World.midFireAt), the game
 *         freezes on its button (hold 'fire') until the player presses it.
 * The game (GameScene) reads `hold` and stops stepping; the press that answers it starts the game again on that tick.
 * Solo only: the opening never runs in co-op (World.firstDelve needs a party of one), and a co-op game never freezes.
 */
export class OpeningCoach {
  step: OpeningStep = 'move';
  private at = 0;
  private start: { x: number; y: number } | null = null;
  /** When this step's moment came (the first red, the first blue cast), or -1 while it waits. */
  private seen = -1;
  private quenchesAt = 0;
  /** Holds still owed: answered ones leave (and are stored), so each freezes once. */
  private owed = new Set<CoachHold>((['roll', 'quench', 'fire'] as CoachHold[]).filter((h) => !loadHeld().has(h)));
  /**
   * No second freeze within 2.5 s of the last one: the Crock's Ground Pound is red AND blue, so after the roll freeze the
   * Quench freeze waits for its next cast instead of stopping the game again mid-roll.
   */
  private gapUntil = 0;
  private justLet = false;
  /** The hold the game is frozen on right now, if any. */
  hold: CoachHold | null = null;
  constructor(private touch: boolean) {}

  get finished(): boolean { return this.step === 'done'; }

  /** True while this hold hasn't been answered yet (on this browser). */
  owes(h: CoachHold): boolean { return this.owed.has(h); }

  /** The player pressed the held button: the game runs again and this hold never comes back. */
  release(): void {
    if (!this.hold) return;
    this.owed.delete(this.hold);
    this.justLet = true;
    try { const s = loadHeld(); s.add(this.hold); localStorage.setItem(HOLD_KEY, JSON.stringify([...s])); } catch { /* storage blocked: may freeze again next visit */ }
    this.hold = null;
  }

  private rollLine(roll: HTMLElement | null): Say {
    const flick = !roll || roll.hidden;
    const text = flick ? OPENING_LINES.rollFlick : this.touch ? OPENING_LINES.roll : OPENING_LINES.rollKeys;
    return { kind: 'roll', text, anchor: flick ? undefined : roll };
  }

  /** Batch 4 step 4: the first cast line also says what the resource bar is for (Heat), when the button spends it. */
  private castLine(w: World, b: HTMLElement): string {
    const key = b.querySelector('.k')?.textContent ?? 'Q';
    const res = w.classDef.resource;
    if (w.abilityCost(0) <= 0 || !res) return this.touch ? 'Tap to cast' : `Press ${key} to cast`;
    return this.touch ? OPENING_LINES.cast(res) : OPENING_LINES.castKeys(res, key);
  }

  private quenchLine(w: World, b: HTMLElement | undefined): Say {
    const name = w.abilities[INTERRUPT_SLOT]?.name ?? 'Quench';
    const key = b?.querySelector('.k')?.textContent ?? 'F';
    return { kind: 'quench', text: this.touch ? OPENING_LINES.quench(name) : OPENING_LINES.quenchKeys(name, key), anchor: b };
  }

  private fireLine(w: World, b: HTMLElement | undefined): Say {
    const name = w.abilities[FIRST_DELVE.upgrade.slot]?.name ?? 'Combustion';
    const key = b?.querySelector('.k')?.textContent ?? 'R';
    return { kind: 'fire', text: this.touch ? OPENING_LINES.fire(name) : OPENING_LINES.fireKeys(name, key), anchor: b };
  }

  /** Red circle on the hero, roll ready: the moment a dodge is needed. */
  private inRed(w: World): boolean {
    const p = w.player;
    if (!w.rollReady) return false;
    return w.telegraphs.some((t) => t.alive && t.kind === 'hit' && t.shape === 'circle' && Math.hypot(t.x - p.x, t.y - p.y) < t.r + PLAYER_RADIUS);
  }

  /** A blue cast Quench would stop right now (in reach), with F ready. */
  private quenchable(w: World): boolean {
    return w.unlocked(INTERRUPT_SLOT) && (w.player.cds[INTERRUPT_SLOT] ?? 0) <= 0 && w.interruptTarget() >= 0;
  }

  tick(w: World, buttons: HTMLElement[], roll: HTMLElement | null): Say | null {
    const p = w.player;
    const now = w.time;
    // Frozen: the same line, lit, until the press comes (GameScene calls release()).
    if (this.hold === 'roll') return { ...this.rollLine(roll), hold: 'roll' };
    if (this.hold === 'quench') return { ...this.quenchLine(w, buttons[INTERRUPT_SLOT]), hold: 'quench' };
    if (this.hold === 'fire') return { ...this.fireLine(w, buttons[FIRST_DELVE.upgrade.slot]), hold: 'fire' };
    if (!this.start) { this.start = { x: p.x, y: p.y }; this.at = now; }
    if (this.justLet) { this.justLet = false; this.gapUntil = now + 2.5; }
    const go = (s: OpeningStep) => { this.step = s; this.at = now; this.seen = -1; };
    const running = w.state === 'running' && w.phase === 'fight' && now >= this.gapUntil;
    // Fight 1's turn (FIRST_DELVE.midFire): Combustion just lit. Freezes once per browser, ahead of any other line.
    if (running && w.midFireAt >= 0 && this.owed.has('fire') && w.unlocked(FIRST_DELVE.upgrade.slot)) {
      this.hold = 'fire';
      return { ...this.fireLine(w, buttons[FIRST_DELVE.upgrade.slot]), hold: 'fire' };
    }
    // A hold still owed after its step moved on comes the first time it's needed, whatever step the coach is on.
    if (running && this.step !== 'move' && this.step !== 'cast' && this.step !== 'roll' && this.owed.has('roll') && this.inRed(w)) {
      this.hold = 'roll';
      return { ...this.rollLine(roll), hold: 'roll' };
    }
    if (running && this.step !== 'move' && this.step !== 'cast' && this.step !== 'roll' && this.step !== 'quench' && this.owed.has('quench') && this.quenchable(w)) {
      this.hold = 'quench';
      return { ...this.quenchLine(w, buttons[INTERRUPT_SLOT]), hold: 'quench' };
    }
    if (this.step === 'move') {
      if (Math.hypot(p.x - this.start.x, p.y - this.start.y) > 90 || now - this.at > 20) go('cast');
      else return { kind: 'move', text: this.touch ? 'Drag anywhere to move.' : 'WASD to move.' };
    }
    if (this.step === 'cast') {
      const b = buttons[0];
      if ((p.cds[0] ?? 0) > 0 || now - this.at > 40) go('roll');
      else if (b && !b.classList.contains('nores') && w.phase === 'fight') return { kind: 'cast', text: this.castLine(w, b), anchor: b };
      else return null;
    }
    if (this.step === 'roll') {
      // Waits for R3's first slam: the first red circle on the floor (R1's hounds snap in cones). Anywhere in the room, so
      // a hero keeping its distance still hears it.
      const red = w.telegraphs.some((t) => t.alive && t.kind === 'hit' && t.shape === 'circle');
      if (this.seen < 0 && red) this.seen = now;
      if (this.seen >= 0) {
        const rolled = (p.rollT ?? 0) > 0;
        if (rolled) { this.owed.delete('roll'); go('quench'); }
        else if (running && this.owed.has('roll') && this.inRed(w)) { this.hold = 'roll'; return { ...this.rollLine(roll), hold: 'roll' }; }
        else if (now - this.seen > 8) go('quench');
        else return this.rollLine(roll);
      } else return null;
    }
    if (this.step === 'quench') {
      // Without F (it opens at level 1 with opening PR 5) there's nothing to teach yet: R5's banner says step out instead.
      if (!w.unlocked(INTERRUPT_SLOT)) { this.owed.delete('quench'); go('done'); return null; }
      const b = buttons[INTERRUPT_SLOT];
      const blue = w.enemies.some((e) => e.alive && e.castId && e.interruptible);
      if (this.seen < 0 && blue) { this.seen = now; this.quenchesAt = p.interrupts ?? 0; }
      if (this.seen >= 0) {
        if ((p.interrupts ?? 0) > this.quenchesAt) { this.owed.delete('quench'); go('done'); return null; }
        if (running && this.owed.has('quench') && this.quenchable(w)) { this.hold = 'quench'; return { ...this.quenchLine(w, b), hold: 'quench' }; }
        if (now - this.seen > 8) { go('done'); return null; }
        return this.quenchLine(w, b);
      }
      return null;
    }
    return null;
  }
}
