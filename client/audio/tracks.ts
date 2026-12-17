/**
 * Recorded music: Steve's Suno songs (25 Nov 2026: "The music sounds pretty bad ... I used Suno to create an epic song";
 * 11 Dec 2026: "different music for different levels and bosses"). Eighteen songs he made on a paid Suno plan on 11 Dec
 * (PR #1100): one per place, and one or two per boss. The synth theme (music.ts) only plays when a song can't (it failed
 * to load, or the browser has no audio element).
 *
 * Phones: one <audio> element, unlocked inside the first tap, plays every song in turn (iOS lets a blessed element
 * change its source and play again later without a tap). It is routed through the music bus, so the music slider,
 * mute and the warning duck work on it as on the synth. Each file is AAC at 96 kb/s, 44.1 kHz, about 2 MB, streamed
 * (never decoded whole into memory). Suno's downloads are Opus in MP4, which iOS Safari can't be counted on to play,
 * so each is transcoded to AAC with Suno's own tag (the "made with suno" comment) kept.
 */
import type { ThemeId } from './music';

export type TrackId =
  | 'lastHearth' | 'intoTheKiln' | 'underTheBellows' | 'lensAndShadow' | 'whereTheFireDied' | 'blackWaterQuay'
  | 'stolenIron' | 'strongroom'
  | 'motherOfPots' | 'motherOfPotsII' | 'dowagersTemper' | 'dowagersTemperII' | 'glassHeir' | 'glassHeirII'
  | 'bankedQueenII' | 'auntEbbII' | 'ironUncleII' | 'uncleGlutII';

export interface Track {
  /** Path next to index.html (client/public/music, copied into dist/music by the build). */
  src: string;
  /** The song's title, as Steve named it in Suno. */
  title: string;
}

export const TRACKS: Record<TrackId, Track> = {
  lastHearth: { src: 'music/the-last-hearth.m4a', title: 'The Last Hearth' },
  intoTheKiln: { src: 'music/into-the-kiln.m4a', title: 'Into the Kiln' },
  underTheBellows: { src: 'music/under-the-bellows.m4a', title: 'Under the Bellows' },
  lensAndShadow: { src: 'music/lens-and-shadow.m4a', title: 'Lens and Shadow' },
  whereTheFireDied: { src: 'music/where-the-fire-died.m4a', title: 'Where the Fire Died' },
  blackWaterQuay: { src: 'music/black-water-quay.m4a', title: 'Black Water Quay' },
  stolenIron: { src: 'music/stolen-iron.m4a', title: 'Stolen Iron' },
  strongroom: { src: 'music/the-strongroom.m4a', title: 'The Strongroom' },
  motherOfPots: { src: 'music/mother-of-pots.m4a', title: 'Mother of Pots' },
  motherOfPotsII: { src: 'music/mother-of-pots-ii.m4a', title: 'Mother of Pots II' },
  dowagersTemper: { src: 'music/the-dowagers-temper.m4a', title: "The Dowager's Temper" },
  dowagersTemperII: { src: 'music/the-dowagers-temper-ii.m4a', title: "The Dowager's Temper II" },
  glassHeir: { src: 'music/the-glass-heir.m4a', title: 'The Glass Heir' },
  glassHeirII: { src: 'music/the-glass-heir-ii.m4a', title: 'The Glass Heir II' },
  bankedQueenII: { src: 'music/the-banked-queen-ii.m4a', title: 'The Banked Queen II' },
  auntEbbII: { src: 'music/aunt-ebb-pulls-the-drain-ii.m4a', title: 'Aunt Ebb Pulls the Drain II' },
  ironUncleII: { src: 'music/the-iron-uncle-ii.m4a', title: 'The Iron Uncle II' },
  uncleGlutII: { src: 'music/uncle-gluts-feast-ii.m4a', title: "Uncle Glut's Feast II" },
};

/**
 * The songs' level on the music bus. Every file is loudness-matched (EBU R128) to -15.2 LUFS, where the first two Suno
 * songs sat (25 Nov); the hub and Kiln synth themes measure -17.0 / -18.9 LUFS before the bus, so 0.7 (-3.1 dB) sits
 * the songs between.
 */
export const TRACK_VOL = 0.7;
/** Seconds to fade a song out before the next one starts. */
export const TRACK_FADE = 0.8;

/** The shared songs: the hub's in every hub season, and the delve song for a place with none (none left, 17 Dec). */
export const SHARED_SONG = { hub: 'lastHearth', delve: 'intoTheKiln' } as const satisfies Record<string, TrackId>;

/**
 * A place's song, keyed by its synth theme (music.ts themeFor: the Crucible is 'raid'; the hub seasons are 'hub',
 * 'hubBellows', ...). Every place has one (tests/tracks.test.ts). The Ashvents, Pressworks, Crucible, Smeltery and Flue
 * have no song of their own yet, so each borrows the nearest place's by material and mood (batch 10 step 7, 17 Dec;
 * the songs Steve is asked for are in docs/design/songs-wanted.md). Quick Delve and the bounty play their place's song.
 */
export const PLACE_SONG: Partial<Record<ThemeId, TrackId>> = {
  hub: 'lastHearth',
  kiln: 'intoTheKiln',
  foundry: 'underTheBellows',
  glarewell: 'lensAndShadow',
  coldmarrow: 'whereTheFireDied',
  wrackline: 'blackWaterQuay',
  hammerdeep: 'stolenIron',
  hoard: 'strongroom',
  // Borrowed until their own songs arrive (docs/design/songs-wanted.md).
  ashvents: 'underTheBellows',
  pressworks: 'stolenIron',
  smeltery: 'stolenIron',
  raid: 'strongroom',
  flue: 'strongroom',
};

/**
 * A boss's own song, keyed by its EnemyKind (CueContext.boss, as PHASE_STING is). It takes over on bossSpawn and hands
 * back to the place's song on encounterClear (AudioEngine.events), a TRACK_FADE crossfade each way. A boss not listed
 * keeps the place's song playing, unbroken.
 */
export const BOSS_SONG: Partial<Record<string, TrackId>> = {
  kilnMother: 'motherOfPots',
  maelra: 'dowagersTemper',
  lensmother: 'glassHeir',
  nhevra: 'bankedQueenII',
  hessa: 'auntEbbII',
  ondrel: 'ironUncleII',
  vorhulm: 'uncleGlutII',
};

/**
 * A boss's second song, from its first Fury step on (the sim's castDone 'kmFury', which every Fury boss sends): the
 * first-round song opens the fight, the "II" remake takes it to the end.
 */
export const BOSS_FURY_SONG: Partial<Record<string, TrackId>> = {
  kilnMother: 'motherOfPotsII',
  maelra: 'dowagersTemperII',
  lensmother: 'glassHeirII',
};

/**
 * Which song plays: the boss's own in its fight (its Fury song once it has reached a Fury step), else the place's own,
 * else the shared one (the hub's in the hub, in every season; the delve song everywhere else).
 */
export function trackFor(theme: ThemeId | null, boss?: string | null, fury = false): TrackId | null {
  if (!theme) return null;
  if (theme.startsWith('hub')) return PLACE_SONG[theme] ?? SHARED_SONG.hub;
  const bossSong = boss ? (fury ? BOSS_FURY_SONG[boss] : undefined) ?? BOSS_SONG[boss] : undefined;
  return bossSong ?? PLACE_SONG[theme] ?? SHARED_SONG.delve;
}

/** 0.1 s of silent 8 kHz mono WAV, to unlock the element in the first tap. */
const SILENCE = (() => {
  const n = 800, buf = new Uint8Array(44 + n);
  const v = new DataView(buf.buffer);
  const str = (o: number, x: string) => [...x].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, 'data'); v.setUint32(40, n, true); buf.fill(128, 44);
  return 'data:audio/wav;base64,' + btoa(String.fromCharCode(...buf));
})();

export class TrackPlayer {
  private el: HTMLAudioElement;
  private gain: GainNode;
  private want: TrackId | null = null;
  private playing: TrackId | null = null;
  private failed = new Set<TrackId>();
  private swap: ReturnType<typeof setTimeout> | null = null;

  /** `onFail` is told when a song can't play, so the synth theme can stand in for it. */
  constructor(private ctx: AudioContext, dest: AudioNode, private onFail: (id: TrackId) => void) {
    this.el = new Audio();
    this.el.loop = true;
    this.el.preload = 'auto';
    this.el.crossOrigin = 'anonymous';
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    ctx.createMediaElementSource(this.el).connect(this.gain).connect(dest);
    this.el.addEventListener('error', () => {
      const id = this.playing;
      if (!id) return;
      this.failed.add(id);
      this.playing = null;
      if (this.want === id) this.onFail(id);
    });
    // Inside the first tap: playing a moment of silence unlocks the element for every later song (iOS Safari, Chrome
    // on Android only let an element play without a tap once it has played inside one).
    this.el.src = SILENCE;
    void this.el.play().then(() => { if (!this.playing) this.el.pause(); }, () => undefined);
  }

  /** Whether this song can play (it hasn't failed to load). */
  can(id: TrackId): boolean {
    return !this.failed.has(id);
  }

  /** The song that should be playing now (null: none). Fades the last one out first. */
  play(id: TrackId | null): void {
    if (id === this.want) return;
    this.want = id;
    if (this.swap) clearTimeout(this.swap);
    const t = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setValueAtTime(this.gain.gain.value, t);
    this.gain.gain.linearRampToValueAtTime(0, t + TRACK_FADE);
    // Nothing playing yet: start now, still inside the tap that called us if there was one.
    if (!this.playing) this.start();
    else this.swap = setTimeout(() => this.start(), TRACK_FADE * 1000);
  }

  private start(): void {
    this.swap = null;
    const id = this.want;
    if (!id || this.failed.has(id)) {
      this.el.pause();
      this.playing = null;
      return;
    }
    if (this.playing !== id) {
      this.el.src = TRACKS[id].src;
      this.playing = id;
    }
    void this.el.play().catch(() => undefined);
    const t = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setValueAtTime(0, t);
    this.gain.gain.linearRampToValueAtTime(TRACK_VOL, t + 1.2);
  }

  /** The tab went to the background (or came back): pause the element so a phone isn't kept playing. */
  hold(hidden: boolean): void {
    if (hidden) this.el.pause();
    else if (this.playing) void this.el.play().catch(() => undefined);
  }
}
