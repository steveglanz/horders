import { weekOf } from '../sim/content/omens';
import { applyFeelParams } from './feel';
import './clay.css';
import './townhand.css';
import './bagshand.css';
import './wakehand.css';
import './runhand.css';
import './hallshand.css';
import './prephand.css';
import './endhand.css';
import './herohand.css';
import './fighthand.css';
import './sealhand.css';
import './lettering.css';
import { easierKey, keyOmens, keyTier } from '../sim/content/keys';
import { bountyFor, dayOf } from '../sim/content/bounty';
import { heatForRun } from '../sim/content/heat';
import { placeFloorTier, playTop, startTier } from '../sim/content/scaling';
import { atSeal, sealed, setSealStands } from '../sim/content/freepart';
import Phaser from 'phaser';
import { GameScene } from './GameScene';
import { Hud } from './ui';
import { openInspect } from './inspect';
import { installTips } from './tips';
import { Hub, openSheet } from './hub';
import { backAction, listenAndroidBack, LEAVE_GO, LEAVE_STAY, LEAVE_TITLE, type BackDo } from './appback';
import { loadHero, resetHero, saveHero } from './save';
import { metIn, recordSeen } from '../sim/seen';
import { botTree } from '../sim/content/trees';
import { wipeSave } from '../sim/savewipe';
import { CHEST_A } from '../sim/content/chests';
import { craftRank } from '../sim/content/craft';
import { BOSS_SHARE, bossShare, altsOn, firstClearHere, applyDeeper, applyRun, peekChest, payDeeperStake, blueprintMark, equippedItems, HeroProfile, newHero, newerHero, resetProgress, gritFor, rekeyDrops, keyLevelOf, keyPlayed, keysOpen, pickKey, placeOpen, savedRuns, shareEmbers, switchClass, toTree } from '../sim/hero';
import { steerKeyFx } from '../sim/keyfx';
import { noteProgress } from '../sim/progressline';
import { DUNGEONS, raidCountsTriple, worldBossLabel } from '../sim/content/dungeon';
import { worldStrikeLine } from '../sim/content/words5e';
import { ALT_OPTIONS, CLASSES } from '../sim/content/classes';
import { FIRST_DELVE } from '../sim/content/firstdelve';
import { botNames, standInGear } from '../sim/content/botfill';
import { CoopSession, HeroCard } from './net/coop';
import { Lobby, LISTEN_MS, makeLobby, pickParty, roleOf, shouldMerge } from './net/lobby';
import { MAX_PARTY } from './net/party';
import { BOT_ICON, CLASS_ICON } from './icons';
import { pix } from './pixicons';
import { showFlatBadge } from './flatart';
import { easeRuns } from '../sim/hero';
import { asksPick, clearPick, pickDue, showClassPick } from './classpick';
import { bonusSlots, homeHub, opensOnWake, retryCard, showWake, Wake } from './opening';
import { hd2dModule, hd2dMounted, hd2dWanted, hd2dWarmMs, loadHd2d, lookWanted, prefetchHd2d } from './hd2d/api';
import { startTextures } from './textures';
import { makePropArtLater } from './propart';
import { prewarm3d } from './prewarm3d';
import { display, mountCredits, mountDisplayOptions, onDisplayChange } from './settings';
import { setCbWords } from './cbwords';
import { lightNow } from './gfxauto';
import { cloud, cloudBackOnline, queueCloudSave, SUPABASE } from './cloud';
import { DEEPER, World, WorldOptions } from '../sim/world';
import { applyRush, carryOf, rushOpen, rushOptions, rushPlaces, type RushCarry } from '../sim/content/bossrush';
import { ENEMIES } from '../sim/content/enemies';
import type { DungeonId } from '../sim/content/dungeon';
import { checkOf, replayRun, RunLog, sameCheck, type RunOp } from '../sim/runlog';
import type { QuickClaim } from '../sim/quickcheck';
import { BUILD_ID, clearRun, loadRun, resumeBlocker, SavedRun, SIM_HASH, storeRun } from './resume';
import { beatWorn, platformOf, telemetry, watchErrors, wornScores } from './telemetry';
import { BUG_WORDS, bugReport, buildInfo, buildLine, copyText } from './bugreport';
import { audio } from './audio';
import { cloudSealServer, nativePlatform, pickStore, SealShop } from './seal';
import { deviceRateAsk } from './rateask';
import { bossesFelled } from '../sim/journal';
import { installSoundControls } from './audio/controls';
import { quickPostNote } from './quickpost';
import { reopenWinFlow, showWinFlow } from './winflow';
import { newcomer } from './mystery';
import { reopenLossFlow } from './lossflow';
import { keyButton } from './endbrief';

const el = (id: string) => document.getElementById(id)!;
audio.install();
installSoundControls();
// The hub plays its own theme whenever the main menu is showing. Seasons are off at launch (roadmap "Next batch" step 5),
// so it is always the plain hub theme; Season 1 brings back hubThemeFor (client/audio/music.ts).
{
  const title = document.getElementById('title')!;
  const follow = () => { if (!title.hidden) audio.theme('hub'); };
  new MutationObserver(follow).observe(title, { attributes: true, attributeFilter: ['hidden'] });
  follow();
}
const params = new URLSearchParams(location.search);
// CP2 feel kit test: ?feelstop=<ms> tries another hit-stop length for heavy hits (client/feel.ts).
applyFeelParams(location.search);
// ?flat=1: the QA debug view (client/flatart.ts) marks itself on screen.
showFlatBadge();
// Batch 10 step 2: ?seal=1 is a QA tool (like ?flat=1) that puts up the Court's First Seal (sim/content/freepart.ts).
// Otherwise the Seal stands only once the store returns the horders.seal product (step 4); the web build never sells.
if (params.get('seal') === '1') setSealStands(true);
let stress = params.has('stress');
installTips();
const hud = new Hud();
hud.showPerf = stress || params.has('debug');
let hero: HeroProfile = loadHero();
const save = () => {
  saveHero(hero);
  queueCloudSave(() => hero);
};
hud.onGearChange = save;
hud.heroRuns = () => hero.runs ?? 0;
hud.tipSeen = (id) => !!hero.tipsSeen?.includes(id);
// 1.0 CP4 step 2: a held Blueprint's draft card is marked until it has been picked once (applyRun records picks).
hud.bpMark = (id) => blueprintMark(hero, id);
hud.markTip = (id) => { if (hero.tipsSeen?.includes(id)) return; (hero.tipsSeen ??= []).push(id); save(); };
const hub = new Hub(() => hero, save);
hub.tier = startTier(hero);
// Cold start fix 3d: a save that opens on the wake screen doesn't draw the hub under it (Hub.covered); it is drawn when
// the wake screen closes without a delve (wakeFollowsSave) or after the opening (finishRun's hub.render).
let wakeAhead = opensOnWake(hero, stress);
hub.covered = () => wakeAhead || !el('wake').hidden;
hub.render();

// The play event log (client/telemetry.ts, docs/design/event-log.md): anonymous play stats, off in Settings.
const viewNow = (): 'portrait' | 'landscape' => (window.innerWidth > window.innerHeight ? 'landscape' : 'portrait');
const rendererNow = (): '3d' | '2d' => (hd2dWanted() ? '3d' : '2d');
if (!stress) {
  telemetry.appOpen(viewNow(), rendererNow());
  telemetry.startTimer();
  // Batch 3 step 6: uncaught errors, unhandled rejections, a lost WebGL context and frames over 2 s, sent with session_end.
  watchErrors(telemetry, {
    addEventListener: (t, fn, capture) => window.addEventListener(t, fn as EventListener, capture),
    requestAnimationFrame: (fn) => window.requestAnimationFrame(fn),
    visible: () => document.visibilityState === 'visible',
  });
}
/** The live delve's sim seconds, while a logged run is going (the quit event's `secs`). */
function liveRunSecs(): number | undefined {
  const w = (game.scene.getScene('game') as GameScene | null)?.world;
  return telemetry.runId && w && w.state !== 'ended' ? w.time : undefined;
}

// Pull the cloud save (if any) and keep whichever copy has made more progress. It runs at start,
// whenever the game comes back to the front on the hub (another place may have played since), and
// after a link code joins this place to another place's hero. Returns the copy kept.
type Kept = 'cloud' | 'here' | 'none';
function mergeCloud(loaded: HeroProfile | null): Kept {
  // P5: a cloud save from before the shared purse folds its per-class embers in too.
  // Batch 7 step 6: a cloud copy from before the launch epoch is wiped the same way as a local one (title kept), so it
  // still wins over a fresh hero made on this device after the wipe. Off while SAVE_WIPE.epoch is 0.
  const remote = loaded && loaded.version === 1 && Array.isArray(loaded.inventory) ? wipeSave(toTree(shareEmbers(loaded))) : loaded;
  let kept: Kept = 'none';
  if (remote && remote.version === 1 && Array.isArray(remote.inventory)) {
    const best = newerHero(hero, remote);
    const broken = !!hero.sealBroken;
    if (best === remote && el('title').hidden === false) {
      // After a reset on another device, take that copy alone: spreading this one under it would bring back its classes.
      hero = (remote.resets ?? 0) > (hero.resets ?? 0) ? { ...newHero(), ...remote } : { ...hero, ...remote };
      // Batch 10 step 2: a broken First Seal is never re-sealed by taking the other copy (step 5's server row decides refunds).
      if (broken) hero.sealBroken = true;
      saveHero(hero);
      hub.tier = startTier(hero);
      kept = 'cloud';
    } else if (best !== remote) {
      void cloud.saveHero(hero);
      kept = 'here';
    }
  } else if (cloud.online) {
    void cloud.saveHero(hero);
    kept = 'here';
  }
  // Batch 10 step 5: the server's word (load_save's `seal`, migration 0013) breaks the Seal on a phone linked to a buyer.
  // Only the shop's refund check (client/seal.ts) ever re-seals.
  if (cloud.sealOnServer === true && !hero.sealBroken) {
    hero.sealBroken = true;
    saveHero(hero);
    hub.tier = startTier(hero);
  }
  hub.render();
  return kept;
}
void (async () => {
  mergeCloud(await cloud.loadHero());
  wakeFollowsSave();
  await hub.refreshBoss();
})();
let pulling = false;
async function pullCloud(): Promise<void> {
  if (pulling || el('title').hidden) return;
  pulling = true;
  try {
    const loaded = await cloud.loadHero();
    if (!el('title').hidden) mergeCloud(loaded);
  } finally {
    pulling = false;
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void pullCloud();
});
// Solo play works with no network (roadmap next batch step 8, tools/offlinecheck.cjs): saves stay local and play events
// wait in their queue. When the network comes back, send what waited without a reload. At the hub the cloud copy is
// compared first, as on boot (mergeCloud sends ours when it is newer); in a run only the waiting save goes up.
window.addEventListener('online', () => {
  if (stress) return;
  void telemetry.queue.flush();
  if (el('title').hidden) cloudBackOnline();
  else void pullCloud();
});

// Render at device resolution, capped at 2x for fill-rate; ?lowres=1 opts out and
// ?hires=1 lifts the cap to 3x (store screenshots, tools/storeshots.cjs).
// The Light graphics setting also renders at 1x (it no longer caps at 30 fps as Battery saver did: older phones want
// every frame they can draw). On Auto, a phone that still runs
// slow with the light effects steps the render scale down (autoScale, see lowerRes below).
let autoScale = 1;
const fullDpr = () => (params.has('lowres') || lightNow(display.graphics) ? 1
  : Math.max(1, Math.min(params.has('hires') ? 3 : 2, Math.max(1, window.devicePixelRatio || 1)) * (display.graphics === 'auto' ? autoScale : 1)));
let DPR = fullDpr();
document.documentElement.style.setProperty('--dpr', String(DPR));

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#120b0a',
  // The 3D look lays this canvas's floor layer on its 3D floor (the floor bridge), which needs a see-through canvas.
  // #game paints the same dark colour behind it, so the 2D look is unchanged.
  transparent: hd2dWanted(),
  scale: { mode: Phaser.Scale.NONE, width: window.innerWidth * DPR, height: window.innerHeight * DPR, zoom: 1 / DPR },
  render: { antialias: true, powerPreference: 'high-performance' },
  fps: { target: 60 },
  banner: false,
});
// NONE scale mode: follow the window ourselves so the backing store stays at device resolution.
const fit = () => game.scale.resize(Math.round(window.innerWidth * DPR), Math.round(window.innerHeight * DPR));
window.addEventListener('resize', fit);
window.visualViewport?.addEventListener('resize', fit);
// Display settings that live outside the scene: render scale, frame cap and button side.
const applyDisplay = () => {
  document.body.classList.toggle('lefty', display.hand === 'left');
  document.body.classList.toggle('saver', lightNow(display.graphics));
  document.body.classList.toggle('text-large', display.text === 'large');
  // Batch 9 step 7: Shake and flashes Off also stops the screen-wide flashes (client/index.html body.calm-fx).
  document.body.classList.toggle('calm-fx', display.shake === 'off');
  // Batch 16 step 5zzd: with the colour-blind palette, lines that say "red mark" say "pink mark" (client/cbwords.ts).
  setCbWords(display.palette === 'colorblind');
  document.body.classList.toggle('cb', display.palette === 'colorblind');
  const next = fullDpr();
  if (next !== DPR) {
    DPR = next;
    document.documentElement.style.setProperty('--dpr', String(DPR));
    game.scale.setZoom(1 / DPR);
    fit();
  }
};
applyDisplay();
onDisplayChange(applyDisplay);
// Graphics on Auto dropped to Light mid-run (client/gfxauto.ts): the game canvas renders at 1x too.
game.registry.set('gfxLight', applyDisplay);
/**
 * The Look setting (3D or 2D) is fixed for a page load (hd2dWanted), so a new choice reloads the page, but only on the
 * main menu and outside a party (a reload would leave it). Picked mid-run or in a party, it applies on the next load.
 */
/** Batch 11 step 6: the store rating ask, held from a delve's end to the way back to town. */
const rateAsk = deviceRateAsk(nativePlatform);
const reloadForLook = () => {
  if (lookWanted(display.look) === hd2dWanted() || el('title').hidden || coop) return;
  location.reload();
};
onDisplayChange(reloadForLook);
/**
 * L2: Graphics on Auto, and a run still under 36 fps with the light effects already on. Most
 * phones that slow are limited by pixels drawn (tools/partyperf.cjs: 18 fps at 2x against 47 at
 * 1x under software WebGL), so draw fewer: 2x, then 1.5x, then 1x. It holds for the session.
 * Returns false once there is nothing left to lower.
 */
game.registry.set('lowerRes', (): boolean => {
  if (display.graphics !== 'auto' || DPR <= 1) return false;
  autoScale = autoScale > 0.75 ? 0.75 : 0.5;
  applyDisplay();
  return DPR > 1;
});
// The hub is an opaque screen over the canvas, so nothing the game draws there can be seen.
// The game loop sleeps while it shows (tools/hubperf.cjs: the idle hub's main-thread time on a
// phone drops from about a third to the CSS embers alone) and wakes when a run takes over.
{
  const title = document.getElementById('title')!;
  const follow = () => {
    if (title.hidden) {
      if (!game.loop.running) { game.loop.resetDelta(); game.loop.wake(); }
    } else game.loop.sleep();
  };
  new MutationObserver(follow).observe(title, { attributes: true, attributeFilter: ['hidden'] });
  // Phaser starts its loop after boot, so the first check waits for its first frame.
  game.events.once('poststep', follow);
}

/**
 * A run's seed: random, or ?seed=N for checks. With ?seedstep=1 the Nth run started on this page gets N + (runs before
 * it), so a check that plays many delves (tools/firsthour.cjs) stays repeatable without every delve rolling the same
 * draft wheel, rooms and Omens, which no player sees.
 */
let seedRuns = 0;
function seed(): number {
  const s = params.get('seed');
  const step = params.get('seedstep') ? seedRuns++ : 0;
  return s ? (Number(s) + step) >>> 0 : (Math.random() * 2 ** 32) >>> 0;
}

let runSeed = 0;
let runApplied = true;
let lastBounty = false;
let lastKey = false;
/** The Key that run was played at (keyButton). */
let lastKeyLevel = 1;
/** The hero's own Key there when that run was on a lower picked one (keyButton). */
let lastKeyOwn: number | undefined;
/**
 * Batch 16 step 4a (19 Dec panel): the place the last plain or Key delve was in, so "Delve again" goes back there. The
 * hub's once-only "New" pick of a place (hub.tellNewPlace) hands the Delve button back to the player's own pick as soon
 * as the run's Seen log shows the new place, which happens at the run's end: without this, a win in a place the town
 * had just picked (the Ashvents, bot-filled) started the next delve in the Kiln.
 */
let lastPlace: DungeonId | null = null;
/** The place "Delve again" starts: the last delve's, while it is still open (else the hub's pick). */
function againPlace(): DungeonId {
  return lastPlace && !lastBounty && placeOpen(hero, lastPlace) ? lastPlace : hub.dungeon;
}
/**
 * Batch 16 step 5zzg (22 Dec panel): the hub's tier for that delve, moved up by a win that opens the next one. The hub's
 * "New" pick at a run's end also raises hub.tier to the new place's door, so a fresh save that lost Kiln tier 1 got
 * tier 2 from "Delve again" (the Drowned Foundry's door).
 */
let lastDelveTier: number | null = null;
/** Points the hub back at the last delve (its place, and its tier or the one given), for the end screen's buttons. */
function backToLast(tier = lastBounty ? null : lastDelveTier): void {
  const place = againPlace();
  if (hub.dungeon === place && (tier ?? hub.tier) === hub.tier) return;
  hub.dungeon = place;
  hub.tier = tier ?? hub.tier;
  hub.render();
}
/** Pause/resume (client/resume.ts): what the live solo delve is saved with, and the log its scene records into. */
let runInfo: Omit<SavedRun, 'at' | 'ops' | 'check'> | null = null;
let runLog: RunLog | null = null;
const heroSig = () => ({ cls: hero.cls ?? 'emberwright', runs: savedRuns(hero), nextItemId: hero.nextItemId });

/** Banks a finished (or abandoned, `quit`) run into the saved hero, once. */
function finishRun(w: World, quit = false) {
  // A Quick Delve win goes to the server check with the run's options and inputs (sim/quickcheck.ts).
  const played = runInfo?.bounty && runLog ? { opts: runInfo.opts, ops: runLog.ops } : null;
  // An ended or abandoned delve can't be picked up again (pause/resume, client/resume.ts).
  runInfo = null;
  runLog = null;
  clearRun();
  if (runApplied || w.stress) return undefined;
  runApplied = true;
  let summary = w.summary();
  // Epic bosses step 2: a lost opening isn't a run (the save still opens on the opening): it counts the loss, lights the
  // Forge's one upgrade (Combustion), and the next start is the rematch at her door. A quit never gets here (quitBtn).
  if (summary.firstDelve && !summary.victory) {
    hero.openingLosses = (hero.openingLosses ?? 0) + 1;
    hero.openingFire = true;
    save();
    telemetry.endRun(w, { won: false, fights: summary.fightsCleared ?? 0, level: summary.level, cause: w.player.lastHurtBy, embers: 0, opening: true, quit: false });
    return undefined;
  }
  // Won anyway on the first try: the upgrade is lit all the same, and the rematch is skipped.
  if (summary.firstDelve) hero.openingFire = true;
  let drops = w.runDrops;
  let equipped = w.runEquipped;
  if (coop?.role === 'guest') {
    // Drops carry the host's item ids: give them ours. And a delve the host
    // chose above your own ladder unlocks at most your next tier.
    ({ drops, equipped } = rekeyDrops(hero, drops, equipped));
    summary = { ...summary, tier: Math.min(summary.tier ?? 1, playTop(hero)) };
  }
  if (summary.firstDelve) pickDue();
  const topBefore = hero.maxTier;
  const felledBefore = bossesFelled(hero).length;
  const wornBefore = wornScores(hero);
  const rewards = applyRun(hero, runSeed, summary, w.eliteKilled, drops, equipped);
  telemetry.endRun(w, {
    won: summary.victory, fights: summary.fightsCleared ?? 0, level: summary.level, cause: w.player.lastHurtBy,
    embers: rewards.embersGained ?? 0, opening: !!summary.firstDelve, quit: quit && !summary.victory, blueprint: rewards.blueprint,
    // Batch 17 step 8: the loot chase, the chest's kind and whether anything won beat what was worn.
    chest: rewards.chest?.kind, better: rewards.items.length || rewards.treasures?.length ? beatWorn(wornBefore, hero, rewards.items) : undefined,
    // Batch step 3: run_end waits for the Deeper Door's card (deeperCard below shows it on the same test).
    deeper: w.deeperOpen && coop?.role !== 'guest',
  });
  // A win that opens the next tier moves the delve up to it, when you were on your top tier (a playtester's new player
  // replayed tier 1 five times: the tier was only picked at page load). A lower tier you chose to replay stays picked.
  // The opening is the exception: the delve after it is delve 2, the normal Kiln tier 1 run (opening.md beat 4:10).
  // Batch 10 step 2: playTop holds this at the First Seal's last free tier while the Seal stands (no move up past it).
  const before = playTop({ maxTier: topBefore, sealBroken: hero.sealBroken });
  if (!summary.firstDelve && playTop(hero) > before && hub.tier === before) hub.tier = playTop(hero);
  // The hub opens on this tier next time (startTier), so a reload doesn't put you on the tier you haven't beaten yet.
  if (!lastBounty) hero.lastTier = lastDelveTier = hub.tier;
  // Phase 15 Y4: what this delve met goes in the Seen log; the end screen marks the first meetings.
  rewards.seenNew = recordSeen(hero, metIn(w));
  // Batch 8 fix 9b: the past-the-caps line, remembered on the hero (pastSeen) so "Refire ready" isn't said twice.
  rewards.progress = noteProgress(hero, summary.victory, rewards);
  // Batch 11 step 6: a win that fells a third (or later) place's boss for the first time asks for a rating on the way home.
  rateAsk.ended({ won: summary.victory, felledBefore, felledAfter: bossesFelled(hero).length });
  // Batch 10 step 3: the win that reached the Court's First Seal says so on the end screen, once (free-part.md 1).
  if (summary.victory && atSeal(hero) && !atSeal({ maxTier: topBefore, sealBroken: hero.sealBroken })) rewards.sealReached = true;
  save();
  hub.render();
  // P3: a beaten key goes on the dungeon's leaderboard (solo key runs only).
  if (summary.victory && summary.keyLevel && summary.dungeon && !coop) void submitKey(summary.dungeon, summary.keyLevel, summary.time);
  // R7: a won daily bounty goes on that day's board for its tier (solo runs only).
  if (summary.victory && summary.bounty !== undefined && summary.dungeon && !coop) void submitBounty(summary.bounty, summary.tier ?? 1, summary.dungeon, summary.time, played);
  const shadow = summary.shadowDamage ?? 0;
  if (raidCountsTriple(summary.dungeon, hub.boss?.name, w.fillBots)) {
    void strikeBoss(summary.damageDealt - shadow, summary.time - (summary.shadowTime ?? 0), shadow, summary.shadowTime ?? 0);
  } else {
    // W3: this raid's boss isn't the live world boss, so its hits count once, as ordinary delve damage.
    // Top ten step 12: a bot-filled raid counts once too, even in its boss's week.
    void strikeBoss(summary.damageDealt, summary.time, 0, 0, w.fillBots ? 'bots' : DUNGEONS[summary.dungeon!].worldBoss);
  }
  return rewards;
}

/** 1 -> "1st", 22 -> "22nd", 13 -> "13th". */
function ordinal(n: number): string {
  const t = n % 100;
  const suf = t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${suf}`;
}

/**
 * Records a Quick Delve win on that day's board (solo runs only). The server plays the run again from its inputs
 * first (server/quick-delve.ts), so only a time it saw for itself is posted. A run with no input log can't be checked.
 */
async function submitBounty(day: number, tier: number, dungeon: string, seconds: number, played: { opts: WorldOptions; ops: RunOp[] } | null): Promise<void> {
  const claim: QuickClaim | null = played ? { sim: SIM_HASH, opts: played.opts, ops: played.ops, seconds, name: myCard().name } : null;
  const r = await cloud.submitQuickDelve(claim, day, tier, dungeon, hero.cls ?? 'emberwright', seconds, myCard().name);
  const at = document.getElementById('qdRank');
  if (!r?.ok) {
    // Say why the time isn't on the board when the check turned it down (not for offline or a rate limit).
    // Batch 9 step 4: an app on an older sim than the board's check (wrong_build) is told to update; the time stays
    // on the hero's Quick Delve card (applyRun kept it) and the claim is dropped (client/quickpost.ts).
    const note = quickPostNote(r?.reason);
    if (at && note) at.textContent = note;
    return;
  }
  hub.bountyBoardStale();
  // The end screen's Quick Delve line gets your place on today's board (your best time's rank, which the reply carries).
  if (at && r.rank) at.textContent = ` · ${ordinal(r.rank)} on today's board`;
}

/** Records a timed key clear on the Delver's Keys leaderboard (solo runs only). */
async function submitKey(dungeon: string, level: number, seconds: number): Promise<void> {
  const r = await cloud.submitKey(dungeon, hero.cls ?? 'emberwright', level, seconds, weekOf(Date.now()), myCard().name);
  if (r?.ok) hub.keyBoardStale(dungeon);
}

/** The end screen's line on this hero's own share of the world boss just struck (sim/hero.ts BOSS_SHARE). */
function bossShareLine(id?: number): string {
  const b = hub.boss;
  if (!b || b.id !== id) return '';
  const at = bossShare(hero, b);
  if (at === 'paid') return '';
  return `<div class="meter danger" style="margin-top:6px"><div style="width:${Math.min(100, (100 * b.my_damage) / BOSS_SHARE)}%"></div></div>`
    + `<div style="margin-top:6px">${at === 'ready' ? '<b style="color:var(--gold)">Your Epic is ready.</b> Claim it from the world boss in town.'
      : `${b.my_damage.toLocaleString()} of ${BOSS_SHARE.toLocaleString()} for its Epic.`}</div>`;
}

/** Sends a finished delve's damage to the shared world boss. */
async function strikeBoss(damage: number, seconds: number, shadowDamage: number, shadowSeconds: number, offBoss?: string): Promise<void> {
  const out = el('endBoss');
  out.innerHTML = '';
  el('endAlso').append(out);
  if (damage + shadowDamage <= 0) return;
  const r = await cloud.strike(damage, seconds, shadowDamage, shadowSeconds);
  // First, so the card below counts this strike in this hero's own total.
  if (r) await hub.refreshBoss();
  // Batch 18 step 13: your hit stands in the head; who the boss is and what counted wait behind a tap. News (a kill, a
  // refused strike) has no fold.
  const card = (right: string, body: string, cls = '') => cls
    ? `<details class="fold"><summary class="top"><b>World boss</b><span class="${cls}">${right}</span><i class="chev" aria-hidden="true"></i></summary>${body}</details>`
    : `<div class="top"><b>World boss</b><span>${right}</span></div>${body}`;
  if (!r) {
    out.innerHTML = cloud.online === false ? card('Offline', 'This delve only counted locally.') : '';
  } else if (r.ok) {
    out.innerHTML = r.defeated
      ? card('Killing blow!', `<b style="color:var(--gold)">Your delve felled ${worldBossLabel(r.name ?? '')}!</b>${r.id !== undefined && hero.bossPaid?.includes(r.id) ? '' : ' Claim your reward from the world boss in town.'}`)
      // Batch 15 step 13e (small phone): a red "−4,000" read as something you lost. It is the boss's health your delve
      // took, so it says so, in gold.
      : card(`You hit ${(r.dealt ?? 0).toLocaleString()}`, `<div>${worldStrikeLine(worldBossLabel(r.name ?? ''), r.shadow)}</div>`
        + bossShareLine(r.id)
        + (offBoss === 'bots' ? '<div class="muted" style="margin-top:4px">Bots came along, so the raid\'s hits counted once, not triple. A party of real heroes counts triple.</div>'
          : offBoss ? `<div class="muted" style="margin-top:4px">${offBoss} isn't the world boss this week, so the raid's hits counted once, not triple.</div>` : ''), 'hit');
  } else if (r.reason === 'too_soon') {
    out.innerHTML = card('Recovering', 'The world boss is recovering. Your next delve can strike it again.');
  } else if (r.reason === 'day_cap') {
    // Security batch S step 7 (migration 0017): one hero's credit is capped per UTC day.
    out.innerHTML = card('Rested', "You've struck the world boss as hard as one hero can today. Strikes count again tomorrow.");
  }
  if (!out.innerHTML) return;
  // Batch 16 step 5zzzzzf: a hit is one more line under Also earned; the killing blow is news and stands on the page.
  if (r?.ok && r.defeated) el('endXp').after(out);
  else el('endAlso').hidden = false;
}

function startRun(bounty = false, key = false): void {
  // In someone else's party, the host starts the delves.
  if (coop?.role === 'guest') return;
  // A group dungeon needs a party (the hub shows why and disables Delve).
  if (!bounty && !stress && hub.partyBlocker()) return;
  // Batch 10 step 2: nothing behind the First Seal starts (the hub never offers it; this is the last word).
  if (!stress && (sealed(hero, { cls: hero.cls ?? 'emberwright' }) || (!bounty && (sealed(hero, { tier: hub.tier }) || sealed(hero, { place: hub.dungeon }))))) return;
  if (game.scene.getScene('game')) game.scene.stop('game');
  rateAsk.drop();
  runSeed = seed();
  hub.bossNote = "";
  runApplied = false;
  const opts: WorldOptions = {
    seed: runSeed,
    stress,
    invulnerable: params.has('god'),
    gear: equippedItems(hero),
    passives: hero.passives,
    heroLevel: hero.level,
    nextItemId: hero.nextItemId,
    tier: hub.tier,
    week: weekOf(Date.now()),
    day: dayOf(Date.now()),
    dungeon: hub.dungeon,
    grit: gritFor(hero, hub.dungeon, hub.tier),
    // Batch 4 fix step 6c: every solo place pays its own first win at the best beaten tier too (firstClearHere).
    firstClear: firstClearHere(hero, hub.dungeon, hub.tier),
    // The opening (opening.md rule 6): a save's first delve on any class gets the teaching route (the sim checks Kiln,
    // tier 1, solo). A second class's first run is a normal Kiln tier 1 run.
    firstDelve: !stress && savedRuns(hero) === 0,
    // Epic bosses step 2: after a lost opening boss fight, the opening comes back as a rematch at her door
    // (World.rematch), with the Forge's one upgrade lit (bonusSlots: Combustion before level 3).
    rematch: !stress && savedRuns(hero) === 0 ? hero.openingLosses ?? 0 : undefined,
    bonusSlots: bonusSlots(hero),
    // The ease-in (World.easeIn): a save's 2nd and 3rd delves get smaller Kiln tier 1 packs, no Court's Mood and no boss Omen.
    // Each class gets its own (easeRuns): a class first picked at delve 10 starts as gently as one picked at delve 2.
    runsDone: easeRuns(hero),
    cls: hero.cls ?? 'emberwright',
    stance: hero.stance,
    alts: altsOn(hero.cls ?? 'emberwright', hero),
    // 1.0 CP4: Blueprints add Sparks to the draft pool (the sim keeps this class's own).
    blueprints: hero.blueprints,
    trick: hero.tricks?.on,
    // Abilities unlock over the first character levels (SLOT_UNLOCK, class progression 25 Nov).
    unlockLevel: hero.level,
    // Only count boss hits triple when the world boss is actually reachable.
    worldBoss: cloud.online && hub.boss ? hub.boss.name : undefined,
    bossOmen: hub.bossOmen(),
  };
  if (bounty) {
    // Same fights, spawns and twist for everyone today; only the tier is the hero's own.
    const b = bountyFor(dayOf(Date.now()), hero.maxTier);
    runSeed = b.seed;
    Object.assign(opts, { seed: b.seed, tier: b.tier, dungeon: b.dungeon, route: [...b.route], omens: [b.twist], bounty: b.day, grit: 0, bossOmen: undefined });
  }
  // P3: a Delver's Key run, solo only: the key's tier, Omens and level for the picked dungeon.
  key = key && !bounty && !stress && keysOpen(hero) && DUNGEONS[hub.dungeon].style === 'solo' && !(coop && coop.roster.length > 1);
  if (key) {
    const level = keyPlayed(hero, hub.dungeon);
    const tier = keyTier(hero.maxTier);
    Object.assign(opts, { tier, omens: keyOmens(tier, weekOf(Date.now()), level), keyLevel: level, grit: 0, firstClear: false });
  }
  // V4 / Phase 14 X1: this delve's Heat in the picked dungeon (variety V4, 12 Dec: per delve, from the hero's delve count, so
  // the hub shows the same one); the sim keeps it only in a solo dungeon, and never for a bounty or key run.
  if (!bounty && !key) opts.heat = heatForRun(hero.runs ?? 0, hub.dungeon);
  // Top ten step 13: the Dares picked on the delve screen (the sim keeps them only on a solo delve).
  if (!bounty && !key && !stress) {
    const dares = hub.daresOn();
    if (dares.length) opts.dares = dares;
  }
  lastBounty = bounty;
  lastKey = key;
  if (!bounty) hub.keyNext = key ? hub.dungeon : null;
  if (!bounty) { lastPlace = hub.dungeon; lastDelveTier = hub.tier; hub.played(hub.dungeon); }
  const hosting = coop?.role === 'host' && coop.roster.length > 1 && !stress;
  // ?botparty=bulwark,lumen,duskblade: bot allies in a local party, for performance checks (tools/partyperf.cjs).
  const botParty = params.get('botparty')?.split(',').filter((c): c is keyof typeof CLASSES => c in CLASSES).slice(0, 3);
  // They are bots, so they count as a bot fill: the same loot limits, and no party quest.
  if (!hosting && botParty?.length) Object.assign(opts, { party: botParty.map((cls) => ({ cls })), partySize: 1 + botParty.length, fillBots: botParty.length });
  // Fill with bots (sim/content/botfill): bot allies in stand-in copies of this hero's gear.
  // V7: an online party's host can fill too (up to BOT_FILL.partySize); guests never start runs.
  const fill = !botParty?.length && !bounty && !stress && (hosting || !(coop && coop.roster.length > 1)) ? hub.fillParty() : [];
  if (fill.length) {
    const gear = standInGear(equippedItems(hero));
    const names = botNames(fill);
    Object.assign(opts, { party: fill.map((cls, i) => ({ cls, name: names[i], gear, passives: botTree(cls, hero.level - 1), unlockLevel: hero.level })), partySize: 1 + fill.length, fillBots: fill.length });
  }
  // Phase 18 Halls: every dungeon with a map (sim/halls.ts HALLS_ON) is played on it, solo, bot-filled and hosted online
  // co-op alike (the map reaches guests in netsync's Snapshot.halls). Its trash packs (TRASH_ON), and the staged Kiln
  // Mother, Ondrel, Ysmeret and Oskel, are always on in World: no switch and no URL flag (Steve, 25 Nov: "Nothing should
  // be a switch"). The first delve is a small tutorial map with its teaching fights (World, sim/halls.ts genTutorial).
  if (!stress) opts.halls = true;
  const runOpts = hosting ? coop!.startRun(opts) : opts;
  syncLobby();
  // Pause/resume: a solo delve logs its inputs so it survives the page closing. Not online co-op or ?stress.
  // Top ten step 7 ("never lose a run"): the opening too, so a first-time player who switches apps isn't sent back
  // to the title (the opening and its rematch are plain solo Worlds; their options carry firstDelve and rematch).
  clearRun();
  const logged = !hosting && !stress;
  runLog = logged ? new RunLog() : null;
  if (!stress) {
    const bots = runOpts.fillBots ?? 0;
    telemetry.startRun({
      dungeon: runOpts.dungeon ?? 'kiln', tier: runOpts.tier ?? 1, cls: runOpts.cls ?? 'emberwright',
      heroes: Math.max(1, (runOpts.partySize ?? 1) - bots), bots, mode: bounty ? 'daily' : key ? 'keys' : 'delve',
      omens: [...(runOpts.omens ?? [])], opening: !!runOpts.firstDelve, craft: craftRank(hero),
      key: runOpts.keyLevel, keyLower: !!runOpts.keyLevel && runOpts.keyLevel < keyLevelOf(hero, hub.dungeon),
    });
  }
  // Security batch S step 7: the server sees the delve start, so its world boss strike can count (migration 0017).
  if (!stress) void cloud.startRun();
  runInfo = logged ? { build: BUILD_ID, opts: JSON.parse(JSON.stringify(runOpts)) as WorldOptions, runSeed, bounty, key, hero: heroSig() } : null;
  liveOpts = runOpts;
  game.scene.start('game', {
    opts: runOpts,
    hud,
    glow: hero.wear?.glow,
    trail: wornTrail(hero),
    coop: hosting ? coop! : undefined,
    log: runLog ?? undefined,
    onEnd: runEnded,
    onBoss: bounty || hosting || runOpts.firstDelve ? undefined : doorPeek,
  });
}

/**
 * Batch L step L6, Door Peek (Delver's Craft rank 2): as the boss comes up, say which chest a win opens. It is the end
 * chest's own first roll (peekChest), so a win opens it or better. Solo and Fill runs only: the run's seed is the loot's.
 */
function doorPeek(w: World): void {
  const s = w.summary();
  const kind = peekChest(runSeed, s, hero);
  if (kind) hud.ding(`Playing for ${CHEST_A[kind]}`);
}

/** The loss screen's picture, and the small end screens' (client/lossflow.ts): the 3D look's own figures, else the 2D sheets'. */
hud.lossArt = (who = 'felled') => {
  const m = hd2dModule();
  const scene = game.scene.getScene('game') as GameScene | null;
  const w = scene?.world;
  if (!scene || !w) return {};
  const won = who === 'broken' || who === 'alone';
  const key = who === 'alone' ? null : who === 'felled' ? scene.fellerTex() : scene.bossTex();
  const foe3d = key ? m?.standingFrame?.(key) ?? null : null;
  const down = won ? null : m?.standingFrame?.(`down:${w.cls}`) ?? null;
  return {
    // Every figure's art faces right, toward the hero.
    foe: foe3d ?? (key ? scene.flatFrame(key) : null),
    heroArt: down ?? m?.standingFrame?.(`hero:${w.cls}`) ?? scene.flatFrame('hero'), lay: !won && !down,
    // A party's loss shows who went down with you.
    others: who === 'felled' ? w.heroes.flatMap((h, i) => (i === w.acting ? [] : [m?.standingFrame?.(`down:${h.cls}`) ?? null])).filter((f): f is HTMLCanvasElement => !!f) : undefined,
    still: display.shake === 'off',
  };
};

function runEnded(w: World): void {
  lastKeyLevel = w.summary().keyLevel ?? 1;
  const rewards = finishRun(w);
  lastKeyOwn = rewards?.keyOwn;
  hud.showEnd(w, rewards, hero);
  // finishRun's hub.render labelled the button while #end still had a Boss Rush's class (QA 11 Dec: a delve after a
  // Rush ended on "Rush again"); showEnd took it off, so label it again.
  coopButton();
  // Top ten step 6: a won solo delve may go on through the Deeper Door (World.deeperOpen says which).
  deeperCarried = rewards?.carriedEmbers ?? 0;
  hud.deeperCard(w, stress || coop?.role === 'guest' ? undefined : rewards, sealed(hero, { tier: w.tier + DEEPER.tiers }));
  offerLowerTier(w);
  // Hand-crafted UI step 1 (Steve 20 Dec, "the loot is the prize"): a won delve opens on Victory and a chest that opens
  // on a tap (client/winflow.ts), over this end screen, which stays underneath for More about this delve. Not the
  // opening's Home card (its own one-button card), a Boss Rush or ?stress.
  const flow = !!rewards && w.victory && !stress && !el('end').classList.contains('home');
  audio.rewards(rewards, !flow);
  if (flow) {
    const m = hd2dModule();
    const key = (game.scene.getScene('game') as GameScene | null)?.bossTex?.() ?? null;
    showWinFlow({
      world: w, rewards, hero,
      boss: key ? m?.standingFrame?.(key) ?? null : null,
      heroArt: m?.standingFrame?.(`hero:${w.cls}`) ?? null,
      onOpen: (p) => audio.chestOpened(p.rarity),
      // Batch 16 step 5zzzzl: the won Key goes to another of the effects it offered.
      onSteer: (id) => { if (rewards?.keySteer && steerKeyFx(hero, rewards.keySteer, id)) { save(); hub.render(); hud.steered(rewards.keySteer, hero.tricks?.on); } },
      // Batch 20 step 2: the trick this chest taught, put on from the chest.
      onTrick: (id) => { if (hero.tricks?.known.includes(id)) { hero.tricks.on = id; save(); hub.render(); hud.trickOn(rewards?.trick, hero); } },
      still: display.shake === 'off',
      past: !newcomer(hero.wins ?? 0),
      // The loot design's chest (sim/content/chests.ts, PR #1486): wooden, iron, gilded or hoard.
      look: rewards?.chest?.kind,
    });
  }
}

/**
 * Top ten step 14, Boss Rush (sim/content/bossrush.ts, docs/design/boss-rush.md): the open launch places' bosses back to
 * back, one short World per boss, solo only. A leg never goes through applyRun (no loot, tier, Grit or win); the whole
 * Rush is banked once at the end (applyRush). Not resumable: a page closed mid-Rush ends it with nothing banked.
 */
let rush: { places: DungeonId[]; leg: number; seed: number; carry?: RushCarry; legs: number[] } | null = null;

function startRush(): void {
  if (coop && coop.roster.length > 1) return;
  if (!rushOpen(hero.maxTier)) return;
  if (game.scene.getScene('game')) game.scene.stop('game');
  rush = { places: rushPlaces(hero.maxTier), leg: 0, seed: seed(), legs: [] };
  rushLeg();
}

function rushLeg(): void {
  const r = rush!;
  // Legs aren't runs: finishRun never banks them, and there is no input log to resume.
  runApplied = true;
  runInfo = null;
  runLog = null;
  clearRun();
  lastBounty = false;
  lastKey = false;
  const cls = hero.cls ?? 'emberwright';
  const opts = rushOptions({
    seed: r.seed, stress: false, invulnerable: params.has('god'), gear: equippedItems(hero), passives: hero.passives,
    heroLevel: hero.level, nextItemId: hero.nextItemId, week: weekOf(Date.now()), day: dayOf(Date.now()), cls,
    stance: hero.stance, alts: altsOn(cls, hero), blueprints: hero.blueprints, trick: hero.tricks?.on, unlockLevel: hero.level, bonusSlots: bonusSlots(hero),
  }, r.places, r.leg, r.carry, (c) => ({ passives: botTree(c, hero.level - 1), unlockLevel: hero.level }));
  if (r.leg === 0) telemetry.startRun({ dungeon: opts.dungeon ?? 'kiln', tier: opts.tier ?? 1, cls, heroes: 1, bots: 0, mode: 'rush', omens: [], opening: false, craft: craftRank(hero) });
  liveOpts = opts;
  game.scene.start('game', { opts, hud, glow: hero.wear?.glow, trail: wornTrail(hero), onEnd: rushLegEnded });
}

/** A Rush boss fell (the next leg starts at its door) or the hero did (the Rush is banked and its end screen shows). */
function rushLegEnded(w: World): void {
  const r = rush;
  if (!r) return;
  const won = w.summary().victory;
  r.carry = carryOf(w, r.carry);
  if (won) r.legs.push(w.time);
  if (won && r.leg + 1 < r.places.length) {
    r.leg++;
    rushLeg();
    return;
  }
  rush = null;
  const done = { felled: r.legs.length, of: r.places.length, time: r.carry.time, legs: r.legs };
  const res = applyRush(hero, done);
  telemetry.endRun(w, { won: done.felled === done.of, fights: done.felled, level: w.player.level, cause: w.player.lastHurtBy, embers: res.embers, opening: false, quit: false, legs: done.legs });
  save();
  hub.render();
  const names = r.places.map((d) => ENEMIES[DUNGEONS[d].boss as keyof typeof ENEMIES]?.name.replace(/^The /, 'the ') ?? d);
  hud.showRushEnd(w, done, res, names, hero);
  el('lowerBtn').hidden = true;
}

/** The Deeper Door (top ten step 6): the embers the run carried home, and the stake taken going in. */
let deeperCarried = 0;
let deeperRun: { carried: number; stake: number } | null = null;
/** The options the live delve started with (the scene wants them again when the Deeper Door reopens the same World). */
let liveOpts: WorldOptions | null = null;

el('endDeeper').addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.id === 'deeperLeave') { el('endDeeper').hidden = true; telemetry.deeper('left'); return; }
  if (t.id !== 'deeperGo') return;
  const scene = game.scene.getScene('game') as GameScene | null;
  const w = scene?.world;
  if (!w || !liveOpts || !w.deeperOpen || coop?.role === 'guest') return;
  // The stake leaves the purse now, so a page closed in the room counts as a fall (hero.ts DEEPER_EMBERS).
  deeperRun = { carried: deeperCarried, stake: payDeeperStake(hero, deeperCarried) };
  save();
  hub.render();
  if (!w.goDeeper()) { deeperRun = null; return; }
  telemetry.deeper('taken', w);
  el('end').hidden = true;
  game.scene.start('game', { opts: liveOpts, world: w, hud, glow: hero.wear?.glow, trail: wornTrail(hero), onEnd: deeperEnded });
});

/** The Deeper Door's room is over: pay (or keep) the stake, bank the room's finds on a win, and show the end screen. */
function deeperEnded(w: World): void {
  const d = deeperRun;
  deeperRun = null;
  telemetry.deeperEnd(w, w.deeperWon);
  if (!d) return;
  const res = applyDeeper(hero, w.deeperWon, d.carried, d.stake, w.runDrops.slice(w.deeperFrom), w.dungeonId);
  save();
  hub.render();
  hud.showDeeperEnd(w, res, hero);
  el('lowerBtn').hidden = true;
}

/** Pause/resume: saves the live solo delve to this device (going to the background, pagehide, every few seconds). */
function saveDelve(): void {
  const scene = game.scene.getScene('game') as GameScene | null;
  if (!runInfo || !runLog || runApplied || scene?.log !== runLog || !scene.world || scene.world.state === 'ended') return;
  storeRun({ ...runInfo, at: Date.now(), ops: runLog.ops, check: checkOf(scene.world) });
}
window.addEventListener('pagehide', saveDelve);
window.setInterval(saveDelve, 5000);

/**
 * Pause/resume: the page was closed mid-delve. Replay the saved inputs on a fresh World (a short "Picking up your
 * delve" screen; a long run is a couple of seconds of sim, spread over frames), check it landed where the save says,
 * and open the delve paused. Anything off (a replay that doesn't match the save): drop it and go on as a fresh load.
 */
function resumeDelve(r: SavedRun): void {
  const screen = el('hd2dLoad');
  const say = () => {
    screen.hidden = false;
    screen.classList.remove('failed');
    screen.querySelector('.hl-title')!.textContent = 'Picking up your delve';
    screen.querySelector('.hl-note')!.textContent = 'Back where you left it';
  };
  say();
  const go = async () => {
    if (hd2dWanted() && !hd2dMounted()) { await loadHd2d(DUNGEONS[r.opts.dungeon ?? 'kiln']?.name); say(); }
    const w = new World(JSON.parse(JSON.stringify(r.opts)) as WorldOptions);
    let at = { op: 0, done: 0 };
    while (at.op < r.ops.length) {
      at = replayRun(w, r.ops, at, 1500);
      await new Promise((res) => requestAnimationFrame(res));
    }
    if (!sameCheck(checkOf(w), r.check) || w.state === 'ended') {
      clearRun();
      screen.hidden = true;
      if (opensOnWake(hero, stress)) openWake();
      return;
    }
    if (!r.bounty && !r.key) { hub.dungeon = r.opts.dungeon ?? hub.dungeon; hub.tier = r.opts.tier ?? hub.tier; }
    if (!r.bounty) { lastPlace = r.opts.dungeon ?? hub.dungeon; lastDelveTier = hub.tier; hub.played(lastPlace); }
    runSeed = r.runSeed;
    runApplied = false;
    lastBounty = r.bounty;
    lastKey = r.key;
    if (r.key) hub.dungeon = hub.keyNext = r.opts.dungeon ?? hub.dungeon;
    runLog = new RunLog();
    runLog.ops = r.ops;
    runInfo = { build: r.build, opts: r.opts, runSeed: r.runSeed, bounty: r.bounty, key: r.key, hero: r.hero };
    const scene = game.scene.getScene('game') as GameScene;
    scene.events.once(Phaser.Scenes.Events.CREATE, () => {
      scene.togglePause(true);
      if (!hd2dWanted() || !hd2dMounted()) screen.hidden = true;
    });
    liveOpts = r.opts;
    game.scene.start('game', { opts: r.opts, world: w, log: runLog, hud, glow: hero.wear?.glow, trail: wornTrail(hero), onEnd: runEnded, onBoss: r.bounty || r.opts.firstDelve ? undefined : doorPeek });
  };
  if (game.isBooted && game.scene.getScene('game')) void go();
  else game.events.once(Phaser.Core.Events.READY, () => void go());
}

/**
 * CP2 Kiln panel (27 Nov): after a loss, players either quit or replayed the same tier out of spite. A loss above tier 1
 * now offers the tier below beside "Delve again" (plain delves only: keys and bounties have their own ladders).
 * Batch 16 step 5zzg: never below the place's door (placeFloorTier): the hub would start the door tier again.
 * Batch 16 step 5zzp: a lost Key offers a lower one the same way (easierKey); it only picks, so the own Key stays.
 */
function offerLowerTier(w: World): void {
  const b = el('lowerBtn') as HTMLButtonElement;
  delete b.dataset.key;
  if (lastKey && !lastBounty) {
    const k = easierKey(w.summary().keyLevel ?? 1);
    b.hidden = w.summary().victory || !k || !keysOpen(hero) || coop?.role === 'guest';
    b.textContent = `Try Key +${k}`;
    b.dataset.key = String(k);
    return;
  }
  const t = w.summary().tier ?? hub.tier;
  b.hidden = w.summary().victory || t <= placeFloorTier(hero, DUNGEONS[w.dungeonId].unlockTier) || lastBounty || lastKey || coop?.role === 'guest';
  b.textContent = `Try tier ${t - 1}`;
  b.dataset.t = String(t - 1);
}

/** Runs `fn` once in the browser's next quiet moment (a short timeout where there is no idle callback). */
function idleOnce(fn: () => void): void {
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(fn, { timeout: 3000 }); else setTimeout(fn, 300);
}

game.events.once(Phaser.Core.Events.READY, () => {
  game.scene.add('game', GameScene, false);
  if (stress) startRun();
  // HD-2D look test: fetch the 3D file quietly once the title is up, so Delve waits less.
  prefetchHd2d();
  // Batch 8 step 2a: once that file is in, the coming delve's 3D view draws once out of sight, so its shaders are
  // compiled while the title (or the hub) waits and Delve only draws (client/prewarm3d.ts).
  if (!stress) prewarm3d(game, warmOpts);
  // Batch 8 step 2 / batch 9 step 3 (cold start): queue the code-drawn textures; each draws when first asked for (the
  // 3D warm-up above, then the run), and the rest in idle slices once the first delve is up (client/textures.ts).
  startTextures({ textures: game.textures } as Phaser.Scene);
  // Cold start fix 3b: the props' pixel art (client/propart.ts) in quiet moments behind the title, not in the first
  // delve's GameScene create (the go tap). Batch 13 fix 1a: one prop a quiet moment (all at once was a ~0.2 s block
  // in the way of a wake tap); a prop the run shows before then is drawn when it first shows (GameScene.prop).
  if (!stress) makePropArtLater({ textures: game.textures } as Phaser.Scene, idleOnce);
});

/**
 * The options the 3D warm-up's stand-in World uses (client/prewarm3d.ts): the delve the player is about to start, as
 * startRun builds it (a fresh save: the opening, the Kiln tier 1 as the Emberwright). Only what changes what the 3D view
 * draws matters (place, map, class, the opening's route), not the seed or the rewards. None for a party.
 */
function warmOpts(): WorldOptions | null {
  if (stress || (coop && coop.roster.length > 1)) return null;
  const opening = opensOnWake(hero, stress), runs = savedRuns(hero);
  const dungeon = opening ? 'kiln' : hub.dungeon;
  if (DUNGEONS[dungeon]?.style !== 'solo' && !opening) return null;
  return {
    seed: 1, dungeon, tier: opening ? 1 : hub.tier, halls: true,
    firstDelve: runs === 0, rematch: runs === 0 ? hero.openingLosses ?? 0 : undefined, runsDone: easeRuns(hero),
    cls: opening ? 'emberwright' : hero.cls ?? 'emberwright', stance: hero.stance,
    heroLevel: hero.level, unlockLevel: hero.level, gear: equippedItems(hero), passives: hero.passives, bonusSlots: bonusSlots(hero),
    week: weekOf(Date.now()), day: dayOf(Date.now()),
  };
}

/** The Delve button: the 3D file loads the first time you delve (a short loading screen), never before. */
function delve(): void {
  stress = params.has('stress');
  hud.showPerf = stress || params.has('debug');
  if (hd2dWanted() && !hd2dMounted()) { void loadHd2d(DUNGEONS[hub.dungeon]?.name).then(() => startRun()); return; }
  startRun();
}
el('startBtn').addEventListener('click', () => (hub.keyOffered() ? hub.onKey() : delve()));

// CP3 opening, PR 1 (docs/design/opening.md): a save that has never delved opens on the title ("Tap to wake."),
// then two Hearthkeeper lines, then straight into the Kiln. No hub on the way in. ?stress runs skip it.
let wake: Wake | null = null;
function openWake(): void {
  telemetry.tutorial('wake');
  const retry = retryCard(hero, CLASSES.emberwright.abilities[FIRST_DELVE.upgrade.slot].name);
  wake = showWake(el('wake'), () => {
    // The opening is the Kiln, tier 1, as the Emberwright (opening.md rule 3; the sim gives a save's first delve the
    // teaching route). A save that has never delved can still have picked another class on the hub: back to the Emberwright.
    if ((hero.cls ?? 'emberwright') !== 'emberwright') { switchClass(hero, 'emberwright'); save(); hub.render(); }
    hub.dungeon = 'kiln';
    hub.tier = 1;
    delve();
  }, retry);
}
const savedDelve = stress ? null : loadRun();
if (savedDelve && !resumeBlocker(savedDelve, heroSig(), Date.now())) resumeDelve(savedDelve);
else {
  if (savedDelve) clearRun();
  if (opensOnWake(hero, stress)) openWake();
}
wakeAhead = false;
hub.uncover();
/** The cloud brought back a hero who has delved before (a new device or a cleared browser): the hub, not the opening. */
function wakeFollowsSave(): void {
  if (wake?.open() && !opensOnWake(hero, stress)) { wake.close(); hub.uncover(); }
}
// Batch 14 fix 5d: the stress test is a tool for us, not a player's line: Settings shows it with ?debug=1 only.
el('stressLink').hidden = !params.has('debug');
el('stressLink').addEventListener('click', (e) => {
  e.preventDefault();
  stress = true;
  hud.showPerf = true;
  startRun();
});
// Settings > Start over > Reset all progress (confirmed in hub.confirmReset): a brand new hero here and
// in the cloud save, then a reload so the first-delve coach and tips come back. The account, leaderboard times and
// display settings stay. newerHero prefers the copy with more resets, so an old copy can't undo it.
hub.onResetAll = () => {
  hero = resetProgress(hero);
  try {
    localStorage.removeItem('horders.coach.v1');
    localStorage.removeItem('horders.tips.v1');
  } catch {
    // Nothing stored to clear.
  }
  saveHero(hero);
  // Reload once the cloud copy is replaced (or the call gave up offline), so the tutorial coach starts fresh too.
  void cloud.saveHero(hero).finally(() => location.reload());
};
// Link codes (migration 0009): every storage area (a browser, an iPhone Home Screen app, the store
// app) is its own anonymous player, so a code from one place joins another place to the same save.
const linkMsg = (t: string) => { el('linkMsg').textContent = t; };
const shortCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;
el('linkMakeBtn').addEventListener('click', async () => {
  const btn = el('linkMakeBtn') as HTMLButtonElement;
  if (btn.disabled) return;
  btn.disabled = true;
  linkMsg('');
  // The code points at the cloud save, so put this hero there first.
  await cloud.saveHero(hero);
  const r = await cloud.makeLinkCode();
  btn.disabled = false;
  if (!r?.ok) {
    el('linkCode').textContent = '';
    linkMsg(cloud.online === false ? 'Could not reach the server. Go online and try again.' : 'Linking is not ready yet. Try again later.');
    return;
  }
  el('linkCode').textContent = shortCode(r.code);
  linkMsg(`Type this code in the other place within ${Math.round(r.expires_in / 60)} minutes. It works once.`);
});
el('linkUseBtn').addEventListener('click', async () => {
  const btn = el('linkUseBtn') as HTMLButtonElement;
  const input = el('linkInput') as HTMLInputElement;
  const code = input.value.replace(/[^a-z0-9]/gi, '').toUpperCase();
  if (btn.disabled) return;
  if (code.length !== 8) {
    linkMsg('A link code has 8 letters and numbers.');
    return;
  }
  btn.disabled = true;
  linkMsg('Linking...');
  const r = await cloud.redeemLinkCode(code);
  btn.disabled = false;
  if (!r) {
    linkMsg(cloud.online === false ? 'Could not reach the server. Go online and try again.' : 'Linking is not ready yet. Try again later.');
    return;
  }
  if (!r.ok) {
    linkMsg('That code is wrong or has run out. Get a new one in the other place.');
    return;
  }
  input.value = '';
  el('linkCode').textContent = '';
  const kept = mergeCloud(r.hero ?? null);
  linkMsg(r.same ? 'This place already shares that hero.'
    : kept === 'cloud' ? 'Linked. This place now plays the hero from the other place.'
    : 'Linked. Both places now share this hero, since it has made more progress.');
});
// Delete my account (store rule, 1.0 M6): erases the online account and every row it owns, then the
// hero and tips in this browser. It takes a second tap; display settings stay.
let deleteArmed: ReturnType<typeof setTimeout> | null = null;
el('deleteAcctBtn').addEventListener('click', async () => {
  const btn = el('deleteAcctBtn') as HTMLButtonElement;
  if (btn.disabled) return;
  if (!deleteArmed) {
    btn.textContent = 'Tap again to delete your hero and online data for good';
    deleteArmed = setTimeout(() => { deleteArmed = null; btn.textContent = 'Delete my account'; }, 5000);
    return;
  }
  clearTimeout(deleteArmed);
  deleteArmed = null;
  btn.disabled = true;
  btn.textContent = 'Deleting...';
  if (!(await cloud.deleteAccount())) {
    btn.disabled = false;
    btn.textContent = 'Could not reach the server. Go online and try again';
    setTimeout(() => { btn.textContent = 'Delete my account'; }, 5000);
    return;
  }
  hero = resetHero();
  // Play stats still waiting on this device go too (the server's rows went with the account).
  telemetry.queue.clear();
  telemetry.forgetErrors();
  try {
    localStorage.removeItem('horders.coach.v1');
    localStorage.removeItem('horders.tips.v1');
    localStorage.removeItem('horders.firstOpen.v1');
    clearPick();
  } catch {
    // Nothing stored to clear.
  }
  location.reload();
});
/**
 * Steve 23 Dec 2026: the class pick comes right after the first win, over the town, once (client/classpick.ts). Also on
 * load, for an app closed on the opening's end card.
 */
function askClass(): void {
  if (!asksPick(hero)) return;
  showClassPick(el('classPick'), hero, (cls) => {
    if (cls !== (hero.cls ?? 'emberwright')) switchClass(hero, cls);
    hub.tier = startTier(hero);
    save();
    telemetry.tutorial(`pick_${cls}`);
    hub.render();
  });
}
askClass();
// After the opening, its Home card's one button goes home to Wick: the hub of Delve and the Forge only (homeHub), so
// the player sees the Forge light and can spend the embers before delve 2 (CP3 panel, 27 Nov: Delve again skipped it,
// and that hub only showed after a reload). From there Delve starts delve 2.
el('againBtn').addEventListener('click', () => {
  // A lost opening's Forge card: its one button takes the upgrade (lit with the loss) and goes back to her door.
  if (el('end').classList.contains('openloss')) startRun();
  else if (el('end').classList.contains('rush')) startRush();
  else if (homeHub(hero) && el('end').classList.contains('home')) { toHub(); askClass(); }
  else {
    // The place and tier just played, not the hub's pick of the moment (batch 16 steps 4a and 5zzg).
    backToLast();
    startRun(lastBounty, lastKey);
  }
});
el('lowerBtn').addEventListener('click', (e) => {
  const { t, key } = (e.currentTarget as HTMLElement).dataset;
  if (key) {
    pickKey(hero, againPlace(), Number(key));
    save();
    backToLast();
    startRun(false, true);
    return;
  }
  backToLast(Math.max(1, Number(t) || 1));
  startRun();
});
// A claimed world boss reward is an Epic: the hub's biggest chime (it respects mute like every sound).
hub.onClaimed = () => audio.play('bossClaim');
hub.onBounty = () => {
  stress = false;
  startRun(true);
};
hub.onRush = () => {
  stress = false;
  startRush();
};
hub.onKey = () => {
  stress = false;
  startRun(false, true);
};
/** From the end screen back to the hub (Main menu, and the opening's Home card). */
function toHub(): void {
  if (coop?.role === 'host') coop.endRun();
  syncLobby();
  game.scene.stop('game');
  el('end').hidden = true;
  hud.hideRun();
  // Batch 6 step 2 (15 Dec panel): Main menu lands in the town, not in the place picker the delve started from, so the
  // town's plates and a newly opened place's "New" pill are what the player sees (wide screens: the Delve pane).
  hub.go('town');
  el('title').hidden = false;
  // Batch 11 step 6: the store's review sheet, only right after a delve that earned it (client/rateask.ts).
  void rateAsk.homeward();
  reloadForLook();
}
el('menuBtn').addEventListener('click', toHub);
// Batch 10 fix 9a (17 Dec panel): "Tier 7 is sealed." on the end screen is a button to the Seal's sheet, over Wick.
el('end').addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('[data-seal-end]')) return;
  toHub();
  hub.openSeal();
});
// Kid playtest 13 Dec: on a phone the end screen opens short; this shows (or hides again) the stats, world boss, run chips and Sparks.
el('endMore').addEventListener('click', () => {
  const more = el('end').classList.toggle('more');
  el('endMore').setAttribute('aria-expanded', String(more));
  el('endMore').textContent = more ? 'Show less' : 'More about this delve';
  el('endMore').dataset.short = more ? 'Less' : 'More';
  el('endMore').setAttribute('aria-label', el('endMore').textContent!);
  // Batch 16 step 5zzzzf: opened from the win or loss screen, Show less goes back to it.
  if (!more && (reopenWinFlow() || reopenLossFlow())) return;
  // The button sits in the sticky button row, so bring the first row it opened into view.
  if (more) [...el('end').querySelectorAll<HTMLElement>('#stats, #endAll')].find((e) => e.offsetHeight)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
});
// Batch 16 step 5zzzzzd (casual, 5zzzzy panel: "See the 2 pieces" only turned its arrow): what a line on the end screen
// opens comes up above the buttons that stay at the bottom.
el('end').addEventListener('click', (e) => {
  const line = (e.target as HTMLElement).closest<HTMLElement>('.fold > summary, .lootFold');
  const box = line?.closest<HTMLElement>('.fold') ?? line?.parentElement?.querySelector<HTMLElement>('.lootRows');
  if (!line || !box) return;
  // (A <details> opens after its click.)
  setTimeout(() => {
    if (box instanceof HTMLDetailsElement ? !box.open : box.hidden) return;
    const foot = el('end').querySelector<HTMLElement>('.end-foot')!, sc = scroller(box);
    if (!sc) return;
    const top = line.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12;
    const down = box.getBoundingClientRect().bottom + 10 - foot.getBoundingClientRect().top;
    // As far as it all shows, or until its own line is at the top.
    if (down > 0) sc.scrollBy({ top: Math.min(down, Math.max(0, top)), behavior: 'smooth' });
  }, 0);
});
/** The box that scrolls `e`. */
function scroller(e: HTMLElement): HTMLElement | null {
  let p = e.parentElement;
  while (p && !(p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
  return p;
}
el('quitBtn').addEventListener('click', () => {
  if (coop?.role === 'host') coop.endRun();
  syncLobby();
  // Leaving early still keeps the loot and experience earned so far.
  const scene = game.scene.getScene('game') as GameScene | null;
  // The opening (opening.md rule 6): quitting it mid-way doesn't count as a run, so it plays again from the title.
  const opening = !!scene?.world?.firstDelve && scene.world.state !== 'ended';
  if (scene?.world && !opening) finishRun(scene.world, true);
  // A quit opening is never banked, but its resume save must go, or a reload would bring the quit delve back.
  if (opening) { runInfo = null; runLog = null; clearRun(); }
  if (scene?.world && opening) telemetry.endRun(scene.world, { won: false, fights: scene.world.summary().fightsCleared ?? 0, level: scene.world.player.level, embers: 0, opening: true, quit: true });
  game.scene.stop('game');
  el('pause').hidden = true;
  hud.hideRun();
  el('title').hidden = false;
  if (opening && opensOnWake(hero, stress)) { openWake(); return; }
  reloadForLook();
});
window.addEventListener('keydown', (e) => {
  // The class pick lies over the town: a focused row takes its own Enter, and nothing starts under it.
  if (e.key !== 'Enter' || !el('classPick').hidden) return;
  if (!el('title').hidden && el('bag').hidden) startRun();
  // Enter on the end screen presses its big button, so it goes where the button does. A focused button takes its own Enter,
  // and the win's chest layer (client/winflow.ts) the one that opens the chest.
  else if (!el('end').hidden && !e.defaultPrevented && !(e.target as Element).closest?.('button')) el('againBtn').click();
});

// Pause automatically when the tab or app goes to the background. Android's WebView never hides the page when the app
// goes to the background, so the Android app also sends "horders:hidden" / "horders:shown" from its activity's
// onPause/onResume (android/.../MainActivity.java, batch 8 step 7). `away` keeps the two from counting one trip twice.
let away = false;
function goneAway(hidden: boolean): void {
  if (hidden) {
    const scene = game.scene.getScene('game') as GameScene | null;
    if (scene && game.scene.isActive('game')) { scene.togglePause(true); scene.wentAway(); }
    saveDelve();
  }
  if (hidden === away) return;
  away = hidden;
  if (stress) return;
  if (hidden) telemetry.hidden(liveRunSecs());
  else telemetry.shown(viewNow(), rendererNow());
}
document.addEventListener('visibilitychange', () => goneAway(document.hidden));
document.addEventListener('horders:hidden', () => goneAway(true));
document.addEventListener('horders:shown', () => { if (!document.hidden) goneAway(false); });
window.addEventListener('pagehide', () => { if (!stress) telemetry.closing(liveRunSecs()); });

// Android's back button (client/appback.ts, batch 9 step 8): closes the top layer, pauses a delve (never quits it), and
// asks before leaving the game from the town. In the web build nothing listens; checks call __ember.back() instead, and
// the leave sheet's Leave only counts (`exits`) there.
let exits = 0;
const exitApp = listenAndroidBack(() => { appBack(); }) ?? (() => { exits++; });
function appBack(): BackDo {
  const scene = game.scene.getScene('game') as GameScene | null;
  const vis = (id: string) => !el(id).hidden;
  const act = backAction({
    layer: hub.backOpen(), sheet: vis('sheet') || vis('settings'), run: !!scene && game.scene.isActive('game'),
    end: vis('end'), draft: vis('draft'), paused: vis('pause'), home: vis('title') || vis('wake'),
  });
  if (act === 'layer') hub.backLayer();
  // The shared sheet sits over Settings, so it closes first.
  else if (act === 'sheet') el(vis('sheet') ? 'sheet' : 'settings').querySelector<HTMLButtonElement>('.sheet-x')!.click();
  else if (act === 'town') toHub();
  else if (act === 'pause') scene!.togglePause(true);
  else if (act === 'ask') askLeave();
  return act;
}
function askLeave(): void {
  openSheet(LEAVE_TITLE, `<div class="sheet-acts"><button class="sbtn" data-lv-no data-sfx="back">${LEAVE_STAY}</button>`
    + `<button class="sbtn" data-lv-go data-sfx="click">${LEAVE_GO}</button></div>`);
  // Over the wake screen too (#sheet[data-leave] in index.html).
  el('sheet').dataset.leave = '1';
  el('sheet').dataset.hand = 'leave';
  el('sheetBody').querySelector('[data-lv-no]')!.addEventListener('click', () => { el('sheet').hidden = true; });
  el('sheetBody').querySelector('[data-lv-go]')!.addEventListener('click', () => { el('sheet').hidden = true; exitApp(); });
}

mountDisplayOptions(el('pauseOpts'));
mountDisplayOptions(el('hubOpts'));
mountCredits(el('pauseCredits'));
mountCredits(el('hubCredits'));

// Batch 11 step 7 (client/bugreport.ts): Settings > About shows the build; Copy bug report copies one block and sends
// nothing. In the store apps the line adds the app's own build number once @capacitor/app answers.
let aboutBuild = buildInfo(platformOf());
el('aboutBuild').textContent = buildLine(aboutBuild);
if (aboutBuild.platform !== 'web') {
  void import('@capacitor/app').then(({ App }) => App.getInfo()).then((i) => {
    aboutBuild = buildInfo(aboutBuild.platform, i.build);
    el('aboutBuild').textContent = buildLine(aboutBuild);
  }).catch(() => { /* No plugin: the line stays without the app build. */ });
}
el('bugCopyBtn').addEventListener('click', async () => {
  const code = el('linkCode').textContent?.trim() || null;
  const text = bugReport({
    build: aboutBuild, userAgent: navigator.userAgent, screen: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1 },
    linkCode: code, lastDelve: telemetry.lastDelve(), errors: telemetry.recentErrors(), now: Date.now(),
  });
  const box = el('bugText') as HTMLTextAreaElement;
  if (await copyText(text)) {
    box.hidden = true;
    el('bugMsg').textContent = BUG_WORDS.copied;
  } else {
    box.value = text;
    box.hidden = false;
    box.select();
    el('bugMsg').textContent = BUG_WORDS.manual;
  }
});

// Batch 10 step 4 (client/seal.ts): the store's First Seal. In the store apps the plugin asks for horders.seal and the
// Seal stands only if the store returns it; ?store=fake is the QA store; the web build has no store. Every resume
// checks purchases (settles pending ones, retries acknowledgements, asks the server about refunds).
// Step 5: the store apps talk to seal-verify (client/cloud.ts sealVerify), which 404s until Steve deploys it.
const sealPick = pickStore(location.search, (() => { try { return localStorage; } catch { return null; } })(),
  cloudSealServer((b) => cloud.sealVerify(b)), () => cloud.playerId());
const sealShop = new SealShop(sealPick.store, sealPick.server, {
  broken: () => !!hero.sealBroken,
  breakSeal: () => { hero.sealBroken = true; save(); hub.tier = startTier(hero); hub.render(); },
  reseal: () => { hero.sealBroken = false; save(); hub.tier = startTier(hero); hub.render(); },
  online: () => navigator.onLine,
  log: (kind) => telemetry.seal(kind),
});
hub.sealShop = sealShop;
const afterSeal = () => { if (sealed(hero, { tier: hub.tier })) hub.tier = startTier(hero); hub.render(); };
void sealShop.start().then(afterSeal);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void sealShop.check().then(afterSeal);
});

// Hook for automated checks.
(window as unknown as { __ember: unknown }).__ember = {
  /** For tests and panels (batch 10 step 4): the store shop and, with ?store=fake, the fake store's controls. */
  seal: () => sealShop,
  fakeStore: () => sealPick.fake,
  scene: () => game.scene.getScene('game') as GameScene | null,
  hero: () => hero,
  hub: () => hub,
  audio,
  /** For tools/cooprejoincheck.cjs: the co-op session, to cut its link. */
  coop: () => coop,
  /** For tools/apkplay.cjs: whether this page load uses the 3D look and its view is up. */
  look3d: () => hd2dWanted() && hd2dMounted(),
  /** For tools/soakcheck.cjs (batch 16 step 2): the shared 3D renderer's live geometries/textures/programs, null before 3D. */
  gpu: () => hd2dModule()?.memory?.() ?? null,
  /** For tools/coldstart.cjs: the title's 3D warm-up (mount and first frame ms), null until it has drawn. */
  warm3d: () => hd2dWarmMs,
  /** For tools/shellcheck.cjs and tools/apkplay.cjs --desktop: one press of Android's back button, and what it did. */
  back: () => appBack(),
  /** For tools/shellcheck.cjs: times the leave sheet's Leave was tapped in the web build (the app closes there). */
  exits: () => exits,
  /** For tools/firsthour.cjs (batch 11 step 6): the rating asks that came due, and whether the store sheet was called. */
  rateAsks: () => rateAsk.log,
  /** For tools/wordshots.cjs (batch 15 step 13e): the end screen's world boss card, with a stubbed cloud.strike. */
  strikeBoss,
  cloud,
};

// ------------------------------------------------------------------ co-op

let coop: CoopSession | null = null;
let coopNote = '';

/** The season trail this hero wears and the stage earned, for the party to see. */
function wornTrail(h: HeroProfile): HeroCard['trail'] {
  const id = h.wear?.trail;
  const stage = id ? h.trails?.[id] ?? 0 : 0;
  return id && stage >= 1 ? { id, stage } : undefined;
}

function myCard(): HeroCard {
  const cls = hero.cls ?? 'emberwright';
  return { name: `${CLASSES[cls].name} ${hero.level}`, cls, stance: cls === 'slagbinder' ? hero.stance : undefined, alt: altsOn(cls, hero).includes(ALT_OPTIONS[cls][0].id), alts: altsOn(cls, hero), blueprints: hero.blueprints, trick: hero.tricks?.on, level: hero.level, gear: equippedItems(hero), passives: { ...hero.passives }, title: hero.wear?.title, glow: hero.wear?.glow, trail: wornTrail(hero), pid: playerId() };
}

/** This device's player id, kept in storage so a dropped guest can rejoin their delve (CoopSession.resume). */
let pidCache = '';
function playerId(): string {
  if (pidCache) return pidCache;
  const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-4);
  try {
    const kept = localStorage.getItem(PID_KEY);
    pidCache = kept && /^[a-z0-9]{8,16}$/.test(kept) ? kept : fresh();
    localStorage.setItem(PID_KEY, pidCache);
  } catch {
    pidCache = fresh(); // private mode: one id for this visit
  }
  return pidCache;
}
const PID_KEY = 'horders.pid';

/**
 * A guest whose link to the host drops mid-delve tries to rejoin the same party a
 * few times before giving up; the host hands their hero back (CoopSession.resume).
 */
const REJOIN_TRIES = 3;
const REJOIN_WAIT_MS = 8000;
let rejoin: { code: string; tries: number; timer: number } | null = null;

function tryRejoin(code: string): void {
  coop?.close();
  coop = null;
  rejoin ??= { code, tries: 0, timer: 0 };
  clearTimeout(rejoin.timer);
  if (rejoin.tries >= REJOIN_TRIES) { giveUpRejoin(); return; }
  rejoin.tries++;
  hud.banner('Connection lost', `Reconnecting to the party (${rejoin.tries} of ${REJOIN_TRIES})`);
  coop = CoopSession.join(code, myCard(), SUPABASE.url, SUPABASE.key, coopEvents);
  rejoin.timer = window.setTimeout(() => tryRejoin(code), REJOIN_WAIT_MS);
}

/** Snapshots come several times a second; this long without one mid-delve means the host is gone or cut off. */
const HOST_QUIET_MS = 10000;
window.setInterval(() => {
  if (coop?.role !== 'guest' || rejoin || coop.quietMs < HOST_QUIET_MS) return;
  const scene = game.scene.getScene('game') as GameScene | null;
  if (scene?.world && game.scene.isActive('game') && scene.world.state !== 'ended') coopEvents.onEnded('hostLeft');
}, 1000);

function giveUpRejoin(): void {
  if (rejoin) clearTimeout(rejoin.timer);
  rejoin = null;
  const scene = game.scene.getScene('game') as GameScene | null;
  if (scene?.world && game.scene.isActive('game') && scene.world.state !== 'ended') {
    finishRun(scene.world);
    backToMenu();
  }
  leaveParty('Lost the connection to the party.');
}

/** Party size at the last roster update, for the join and leave chimes. */
let rosterSize = 0;

function leaveParty(note = ''): void {
  if (rejoin) { clearTimeout(rejoin.timer); rejoin = null; }
  rosterSize = 0;
  coop?.close();
  coop = null;
  coopNote = note;
  coopOpen = false;
  coopQuick = false;
  syncLobby();
  renderCoop();
}

// Quick join: open parties advertise in a shared lobby (client/net/lobby.ts).
/** The host's party shows up for Quick join. */
let coopOpen = false;
/** This party came from Quick join, so it may fold into another lone open party. */
let coopQuick = false;
let lobby: Lobby | null = null;
let seeking = false;

/** Advertise the host's party while it is open, between delves and not full; otherwise drop the ad. */
function syncLobby(): void {
  const advertising = coop?.role === 'host' && coopOpen;
  if (!advertising) {
    if (lobby && !seeking) {
      lobby.close();
      lobby = null;
    }
    return;
  }
  if (!lobby) {
    lobby = makeLobby(SUPABASE.url, SUPABASE.key);
    lobby.onChange = foldLoneParty;
    lobby.ready.catch(() => {
      coopNote = 'Quick join is unreachable right now. Friends can still join with your code.';
      renderCoop();
    });
  }
  const n = coop!.roster.length;
  lobby.advertise(!coop!.running && n < MAX_PARTY ? { code: coop!.code, n, max: MAX_PARTY, name: coop!.mine.name, roles: coop!.roster.map((r) => roleOf(CLASSES[r.hero.cls].role, r.hero.stance)) } : null);
}

/** Two quick-join players who both found nothing each opened a party: the one with the larger code joins the other. */
function foldLoneParty(): void {
  if (!lobby || !coop || coop.role !== 'host' || !coopQuick || coop.running || coop.roster.length !== 1) return;
  const into = shouldMerge({ code: coop.code, n: 1, max: MAX_PARTY, name: '' }, lobby.list());
  if (!into) return;
  coop.close();
  coopOpen = false;
  audio.play('matchFound');
  joinParty(into.code, `Joined ${into.name}'s party.`);
  coopQuick = true;
  syncLobby();
}

function joinParty(code: string, note = ''): void {
  coop = CoopSession.join(code, myCard(), SUPABASE.url, SUPABASE.key, coopEvents);
  coopNote = note;
  renderCoop();
}

/**
 * Quick join's wait line (batch 16 step 5r): seconds so far, the open parties heard (-1 = still reaching the lobby), and
 * what happens next. Words are a design call, open to Steve's veto.
 */
function quickWaitLine(sec: number, open: number): string {
  const t = sec > 0 ? ` ${sec} s` : '';
  if (open < 0) return `Looking for an open party...${t}. If none turns up, you host one.`;
  return `Looking for an open party...${t}. ${open ? `${open} open ${open === 1 ? 'party' : 'parties'} seen.` : 'None open yet: you host one next.'}`;
}

/** Join the best open party with a free spot; if there is none, open one for the next player. */
async function quickJoin(skip: string[] = []): Promise<void> {
  if (seeking || coop) return;
  seeking = true;
  coopNote = quickWaitLine(0, -1);
  renderCoop();
  const l = lobby ?? makeLobby(SUPABASE.url, SUPABASE.key);
  lobby = l;
  // Batch 16 step 5r (co-op duo, 5o panel: Quick join sat grey ~10 s on "Looking for an open party..." with no count or
  // hint): the line counts the seconds and the open parties seen, and says what happens if none turns up.
  const t0 = performance.now();
  let heard = false;
  const tick = setInterval(() => {
    coopNote = quickWaitLine(Math.floor((performance.now() - t0) / 1000), heard ? l.list().length : -1);
    const n = document.querySelector('#coop .cnote');
    if (n) n.textContent = coopNote;
  }, 1000);
  try {
    await l.ready;
    heard = true;
    await new Promise((r) => setTimeout(r, LISTEN_MS));
  } catch {
    clearInterval(tick);
    seeking = false;
    l.close();
    lobby = null;
    coopNote = 'Quick join is unreachable right now. Try a party code instead.';
    renderCoop();
    return;
  }
  clearInterval(tick);
  seeking = false;
  if (coop) return;
  const pick = pickParty(l.list().filter((a) => !skip.includes(a.code)), undefined, roleOf(CLASSES[myCard().cls].role, myCard().stance));
  quickSkip = skip;
  if (pick) {
    coopQuick = true;
    audio.play('matchFound');
    joinParty(pick.code, `Joined ${pick.name}'s party.`);
    syncLobby();
    return;
  }
  coop = CoopSession.host(myCard(), SUPABASE.url, SUPABASE.key, coopEvents);
  coopOpen = true;
  coopQuick = true;
  coopNote = 'No open party yet, so yours is open. The next player to press Quick join lands here.';
  lobby.onChange = foldLoneParty;
  syncLobby();
  renderCoop();
}
/** Codes a quick join already found full, so a retry skips them. */
let quickSkip: string[] = [];

function backToMenu(): void {
  game.scene.stop('game');
  el('end').hidden = true;
  el('pause').hidden = true;
  el('draft').hidden = true;
  hud.hideRun();
  hub.render();
  el('title').hidden = false;
}

const coopEvents = {
  onRoster: () => {
    // A chime when someone joins or leaves your party (not for your own arrival).
    const n = coop?.roster.length ?? 0;
    if (rosterSize && n > rosterSize) audio.play('partyJoin');
    else if (rosterSize && n && n < rosterSize) audio.play('partyLeave');
    rosterSize = n;
    renderCoop();
  },
  onStart: (opts: WorldOptions, _me: number) => {
    if (rejoin) { clearTimeout(rejoin.timer); rejoin = null; }
    if (game.scene.getScene('game')) game.scene.stop('game');
    el('end').hidden = true;
    el('title').hidden = true;
    runSeed = opts.seed;
    runApplied = false;
    lastBounty = false;
    lastKey = false;
    void cloud.startRun();
    game.scene.start('game', {
      opts,
      hud,
      glow: hero.wear?.glow,
      trail: wornTrail(hero),
      coop: coop!,
      onEnd: (w: World) => {
        const rewards = finishRun(w);
        hud.showEnd(w, rewards, hero);
        coopButton();
        offerLowerTier(w);
        audio.rewards(rewards);
      },
    });
  },
  onEnded: (reason: 'menu' | 'hostLeft' | 'hostClosed' | 'refused') => {
    if (reason === 'menu') {
      if (!el('end').hidden || game.scene.isActive('game')) {
        const scene = game.scene.getScene('game') as GameScene | null;
        if (scene?.world && scene.world.state !== 'ended') finishRun(scene.world);
        backToMenu();
      }
      return;
    }
    const scene = game.scene.getScene('game') as GameScene | null;
    const midDelve = !!scene?.world && game.scene.isActive('game') && scene.world.state !== 'ended';
    // Mid-delve, a lost host link (or a refused rejoin) is first retried: the host keeps our hero.
    if (coop?.role === 'guest' && reason !== 'hostClosed' && (rejoin || (reason === 'hostLeft' && midDelve))) {
      tryRejoin(coop.code);
      return;
    }
    if (midDelve) {
      finishRun(scene!.world);
      backToMenu();
    }
    const was = coop;
    const quick = coopQuick && was?.role === 'guest';
    leaveParty(reason === 'refused' ? 'That party is full (4 heroes at most).' : 'The host left the party.');
    // Quick join lost a race for the last spot: look again, skipping that party.
    if (quick && reason === 'refused' && was) void quickJoin([...quickSkip, was.code]);
  },
};

/** Hero names arrive from other players over the network, so never trust them as HTML. */
function esc(t: string): string {
  return t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function renderCoop(): void {
  const box = el('coop');
  hub.render();
  if (!coop) {
    box.innerHTML = `<div class="top"><b class="ttl">Play together</b><span class="muted">Up to ${MAX_PARTY} heroes</span></div>
      <div class="muted">One delve, shared fights. Each of you keeps your own loot.</div>
      ${coopNote ? `<div class="cnote">${coopNote}</div>` : ''}
      <div class="row2"><button id="quickBtn" class="quick">${pix('bolt', 16)}Quick join</button><button id="hostBtn" class="sbtn">Host a party</button></div>
      <div class="row2 joinrow">
      <input id="joinCode" maxlength="5" placeholder="CODE" autocomplete="off" aria-label="Party code"><button id="joinBtn" class="sbtn">Join</button></div>
      <div class="botline" id="coopBots"></div>`;
    (el('quickBtn') as HTMLButtonElement).disabled = seeking;
    // Batch 16 step 4b: while Quick join looks (up to its lobby timeout), Host and Join did nothing to a tap; they wait
    // with it now, and say why (the "Looking for an open party..." line above says it too).
    for (const id of ['hostBtn', 'joinBtn']) {
      const b = el(id) as HTMLButtonElement;
      b.disabled = seeking;
      if (seeking) b.title = 'Quick join is looking for a party';
    }
    el('quickBtn').addEventListener('click', () => void quickJoin());
    el('hostBtn').addEventListener('click', () => {
      if (seeking) return;
      coop = CoopSession.host(myCard(), SUPABASE.url, SUPABASE.key, coopEvents);
      coopNote = '';
      renderCoop();
    });
    const join = () => {
      const code = (el('joinCode') as HTMLInputElement).value.trim().toUpperCase();
      if (seeking) return;
      // Batch 15 step 4: Join with no code (or a short one) did nothing; it says why now.
      if (code.length !== 5) { coopNote = 'A party code has 5 letters and numbers. Ask the host for theirs.'; renderCoop(); return; }
      coopQuick = false;
      joinParty(code);
    };
    el('joinBtn').addEventListener('click', join);
    syncCoopBots();
    el('joinCode').addEventListener('keydown', (e) => {
      e.stopPropagation();
      if ((e as KeyboardEvent).key === 'Enter') join();
    });
    return;
  }
  // Seats: one per hero (an <li>, which the co-op checks count), then the open seats.
  const roster = coop.roster;
  const seat = (r: (typeof roster)[number]): string => {
    const ic = CLASS_ICON[r.hero.cls] ?? CLASS_ICON.emberwright;
    // Top ten step 16: tap a seat to look at that hero (view-only sheet, client/inspect.ts).
    return `<li class="seat" role="button" tabindex="0" title="Look at this hero" style="--gc:${ic.color}"><span class="gtile">${pix(ic.px, 24)}</span><b>${esc(r.hero.name)}</b>${r.you ? '<span class="you">(you)</span>' : ''}</li>`;
  };
  const seats = `<div class="seats"><ul>${roster.map(seat).join('')}</ul><div class="open" id="openSeats"></div></div>`;
  const linked = roster.length > 1;
  box.innerHTML = coop.role === 'host'
    ? `<div class="top"><b class="ttl">Your party</b><span class="muted" id="partyCount">${roster.length} of ${MAX_PARTY}</span></div>
       <div class="codechip"><span class="muted">Party code</span><b class="code" id="partyCode">${coop.code}</b></div>
       ${seats}<div class="muted">${linked ? 'Press Delve together when everyone is in.' : 'Share the code, or open the party to anyone.'}</div>
       <div class="botline" id="coopBots"></div>
       <label class="open"><input type="checkbox" id="openBox"${coopOpen ? ' checked' : ''}> Open to anyone (Quick join)</label>
       ${coopNote ? `<div class="cnote">${coopNote}</div>` : ''}
       <div class="row2"><button id="leaveBtn" class="sbtn danger">Leave party</button></div>`
    : `<div class="top"><b class="ttl">Party ${coop.code}</b><span class="muted">${roster.length} of ${MAX_PARTY}</span></div>
       ${seats}<div class="muted">${linked ? 'The host starts the delve.' : 'Connecting to the host...'}</div>
       ${coopNote ? `<div class="cnote">${coopNote}</div>` : ''}
       <div class="row2"><button id="leaveBtn" class="sbtn danger">Leave party</button></div>`;
  box.querySelectorAll<HTMLElement>('.seats li.seat').forEach((li, k) => {
    const r = roster[k];
    const look = () => openInspect({ name: r.hero.name, cls: r.hero.cls, level: r.hero.level, gear: r.hero.gear, stance: r.hero.stance, you: r.you });
    li.addEventListener('click', look);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); look(); } });
  });
  syncCoopBots();
  el('leaveBtn').addEventListener('click', () => leaveParty());
  el('openBox')?.addEventListener('change', (e) => {
    coopOpen = (e.target as HTMLInputElement).checked;
    if (!coopOpen) coopQuick = false;
    syncLobby();
  });
  syncLobby();
}
/** The host's party count: heroes, plus the bots that fill seats in this delve ("4 of 4 (3 bots)"). */
function partyCountText(heroes: number, bots: number): string {
  return bots > 0 ? `${heroes + bots} of ${MAX_PARTY} (${bots} ${bots === 1 ? 'bot' : 'bots'})` : `${heroes} of ${MAX_PARTY}`;
}
/**
 * Batch 14 fix 7d (18 Dec panel): the Group tab says where bots fill seats (one line, Hub.coopBots), and its open
 * seats say what they are: a bot that would come along in this delve (with its class), or a seat left for a friend.
 * They aren't buttons. Run on every hub render too, so picking another place updates them. A guest's seats are the
 * host's to fill, so a guest sees free seats and no bot line.
 */
function syncCoopBots(): void {
  const line = document.getElementById('coopBots');
  const open = document.getElementById('openSeats');
  const free = MAX_PARTY - (coop ? coop.roster.length : 1);
  const { bots, line: text } = coop?.role === 'guest' ? { bots: [], line: '' } : hub.coopBots(free);
  if (line) {
    line.innerHTML = text ? `${pix(BOT_ICON, 16)}<span>${text}</span>` : '';
    line.hidden = !text;
  }
  // Batch 15 step 13e (co-op duo): "1 of 4" beside three filled bot seats read as a party of one. The count takes the
  // bots that will come along in this delve: "4 of 4 (3 bots)".
  const count = document.getElementById('partyCount');
  if (count && coop) count.textContent = partyCountText(coop.roster.length, bots.filter(Boolean).length);
  if (!open) return;
  const names = botNames(bots);
  open.innerHTML = Array.from({ length: Math.max(0, free) }, (_, k) => {
    const cls = bots[k];
    if (!cls) return `<div class="seat empty" aria-label="Free seat, for a friend who joins"><span>Free seat</span><span class="why">${coop?.role === 'guest' ? 'For a friend of the host' : 'For a friend: share the code'}</span></div>`;
    const ic = CLASS_ICON[cls];
    // Batch 16 step 5y (5t panel, co-op duo and survivors fan: "Bot Bulwark" read as a placeholder). Design call, Steve
    // may veto: the seat reads like a player's. Batch 18 step 6: its Wick name, then what it is ("Bot · Bulwark, tank"), as
    // the run's rows show the name beside the class tile and the bot mark.
    const { role } = CLASSES[cls];
    return `<div class="seat empty bot" style="--gc:${ic.color}" aria-label="A bot, ${names[k].replace(' (bot)', '')}, ${CLASSES[cls].name}, ${role}, fills this seat"><span class="gtile">${pix(BOT_ICON, 24)}</span><span class="bn"><b>${names[k].replace(' (bot)', '')}</b><span class="why">Bot · ${CLASSES[cls].name}${role === 'Tank' || role === 'Healer' ? `, ${role.toLowerCase()}` : ''}</span></span></div>`;
  }).join('');
}
/** The Delve button follows the party: guests wait, a host with company delves together. */
function coopButton(): void {
  const b = el('startBtn') as HTMLButtonElement;
  b.disabled = coop?.role === 'guest' || !!hub.partyBlocker();
  if (coop?.role === 'guest') b.textContent = 'Waiting for the host';
  else if (coop?.role === 'host' && coop.roster.length > 1) { const go = b.querySelector('.go-do'); if (go) go.textContent = 'Delve together'; }
  // The end screen's "Delve again" did nothing for a guest: only the host starts delves.
  const again = el('againBtn') as HTMLButtonElement;
  again.disabled = coop?.role === 'guest';
  if (el('end').classList.contains('openloss')) return;
  if (el('end').classList.contains('rush')) { again.textContent = 'Rush again'; return; }
  // Batch 12 fix 9c (17 Dec panel): after a Key the button names the Key it starts ("Key +12 again"), the level the
  // result just moved it to (startRun asks keyPlayed the same way). Batch 16 step 5zzza: "again" only when it didn't move.
  const keyAgain = lastKey && !lastBounty && keysOpen(hero) ? keyButton(lastKeyLevel, keyPlayed(hero, againPlace()), lastKeyOwn) : 'Delve again';
  again.textContent = coop?.role === 'guest' ? 'Waiting for the host' : homeHub(hero) ? 'Back to Wick' : keyAgain;
}
const hubRender = hub.render.bind(hub);
hub.render = () => {
  // Group dungeons need the party's classes for their labels and the party-size check.
  hub.partyClasses = coop && coop.roster.length > 1 ? coop.roster.map((r) => r.hero.cls) : [];
  hub.partyStances = coop && coop.roster.length > 1 ? coop.roster.map((r) => r.hero.stance) : [];
  hub.hosting = !!coop && coop.role === 'host' && coop.roster.length > 1;
  hubRender();
  coopButton();
  syncCoopBots();
  // The hero may have changed (gear, a level): the host starts the next delve with this card.
  coop?.updateMine(myCard());
};
renderCoop();
