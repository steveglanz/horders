import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { HUB_BY_SEASON, THEMES, themeFor, type ThemeId } from '../client/audio/music';
import { DUNGEONS } from '../sim/content/dungeon';
import { readdirSync } from 'node:fs';
import { BOSS_FURY_SONG, BOSS_SONG, PLACE_SONG, SHARED_SONG, TRACK_VOL, TRACKS, trackFor } from '../client/audio/tracks';
import { ENEMIES } from '../sim/content/enemies';

describe("Steve's Suno songs as the music (25 Nov)", () => {
  it("Steve's 11 Dec songs: one per place, the hub's in every season, later places borrowing one", () => {
    for (const id of HUB_BY_SEASON) if (id) expect(trackFor(id), id).toBe(id === 'hub' ? 'lastHearth' : PLACE_SONG[id] ?? 'lastHearth');
    expect(trackFor('kiln')).toBe('intoTheKiln');
    expect(trackFor('foundry')).toBe('underTheBellows');
    expect(trackFor('glarewell')).toBe('lensAndShadow');
    expect(trackFor('coldmarrow')).toBe('whereTheFireDied');
    expect(trackFor('wrackline')).toBe('blackWaterQuay');
    expect(trackFor('hammerdeep')).toBe('stolenIron');
    expect(trackFor('hoard')).toBe('strongroom');
    // Batch 10 step 7: the later places borrow the nearest place's song until Steve's own arrive (songs-wanted.md).
    expect(trackFor('ashvents')).toBe('underTheBellows');
    expect(trackFor('pressworks')).toBe('stolenIron');
    expect(trackFor('smeltery')).toBe('stolenIron');
    expect(trackFor('raid')).toBe('strongroom');
    expect(trackFor('flue')).toBe('strongroom');
    for (const id of Object.keys(THEMES) as ThemeId[]) {
      if (!PLACE_SONG[id]) expect(trackFor(id), id).toBe(id.startsWith('hub') ? SHARED_SONG.hub : SHARED_SONG.delve);
    }
  });

  it('every place has a song in PLACE_SONG (no place falls back to the shared delve song)', () => {
    for (const d of Object.values(DUNGEONS)) {
      const theme = themeFor(d.id) as ThemeId;
      expect(theme in THEMES, d.id).toBe(true);
      expect(PLACE_SONG[theme], d.id).toBeDefined();
    }
    for (const id of Object.keys(THEMES) as ThemeId[]) if (!id.startsWith('hub')) expect(PLACE_SONG[id], id).toBeDefined();
    expect(trackFor(null)).toBeNull();
  });

  it('first-round boss song at the start, its "II" remake from the first Fury step; the other bosses play "II" all fight', () => {
    expect(trackFor('kiln', 'kilnMother')).toBe('motherOfPots');
    expect(trackFor('kiln', 'kilnMother', true)).toBe('motherOfPotsII');
    expect(trackFor('foundry', 'maelra')).toBe('dowagersTemper');
    expect(trackFor('foundry', 'maelra', true)).toBe('dowagersTemperII');
    expect(trackFor('glarewell', 'lensmother')).toBe('glassHeir');
    expect(trackFor('glarewell', 'lensmother', true)).toBe('glassHeirII');
    for (const [boss, song] of [['nhevra', 'bankedQueenII'], ['hessa', 'auntEbbII'], ['ondrel', 'ironUncleII'], ['vorhulm', 'uncleGlutII']] as const) {
      expect(trackFor('kiln', boss), boss).toBe(song);
      expect(trackFor('kiln', boss, true), boss).toBe(song);
    }
    // A boss without a song keeps the place's song, Fury or not.
    expect(trackFor('hammerdeep', 'ysmeret', true)).toBe('stolenIron');
    // Every Fury boss sends castDone 'kmFury', and the engine hands the fight to the Fury song on it.
    const src = readFileSync('client/audio/index.ts', 'utf8');
    expect(src).toContain("else if (ev.type === 'castDone' && ev.id === 'kmFury') this.bossFury();");
    expect(src).toContain('const tr = trackFor(this.wantTheme, this.wantBoss, this.wantFury);');
    for (const kind of Object.keys(BOSS_FURY_SONG)) expect(BOSS_SONG[kind], kind).toBeDefined();
  });

  it('every file in client/public/music is a song in TRACKS (the free-plan songs are gone)', () => {
    const files = readdirSync('client/public/music').filter((f) => !f.startsWith('.')).sort();
    expect(files).toEqual(Object.values(TRACKS).map((t) => t.src.replace('music/', '')).sort());
    expect(files).not.toContain('shadow-protocol.m4a');
    expect(files).not.toContain('shadow-of-the-digital-dragon.m4a');
  });

  it('each song ships as a phone-sized AAC file next to the page', () => {
    for (const t of Object.values(TRACKS)) {
      const path = `client/public/${t.src}`;
      expect(statSync(path).size, t.src).toBeLessThan(3_000_000);
      // AAC, not the Opus Suno downloads in (iOS Safari can't be counted on to play Opus in MP4).
      expect(readFileSync(path).toString('latin1'), t.src).not.toContain('Opus');
      const head = readFileSync(path).subarray(0, 4096).toString('latin1');
      // An MP4 audio file (ftyp M4A/isom) whose sample entry is AAC: every phone browser plays it.
      expect(head.slice(4, 8)).toBe('ftyp');
      expect(readFileSync(path).toString('latin1')).toContain('mp4a');
    }
  });

  it('a song stands in for the synth theme, which only plays when the song cannot', () => {
    const src = readFileSync('client/audio/index.ts', 'utf8');
    expect(src).toContain('if (this.tracks && tr && this.tracks.can(tr)) {');
    expect(src).toContain('this.music?.play(null);');
    expect(src).toContain('this.music?.play(this.wantTheme);');
    // theme() goes through the same choice, and a song that fails to load hands back to the synth.
    expect(src).toContain('new TrackPlayer(ctx, this.musicBus, () => this.applyTheme())');
    expect(TRACK_VOL).toBeGreaterThan(0.3);
    expect(TRACK_VOL).toBeLessThanOrEqual(1);
  });

  it('every boss song is keyed by a real boss, and names a song that exists', () => {
    for (const [kind, id] of Object.entries(BOSS_SONG)) {
      expect(ENEMIES[kind as keyof typeof ENEMIES]?.rank, kind).toBe('boss');
      expect(TRACKS[id!], kind).toBeDefined();
    }
    for (const [kind, id] of Object.entries(BOSS_FURY_SONG)) {
      expect(ENEMIES[kind as keyof typeof ENEMIES]?.rank, kind).toBe('boss');
      expect(TRACKS[id!], kind).toBeDefined();
    }
    for (const [theme, id] of Object.entries(PLACE_SONG)) {
      expect(theme in THEMES, theme).toBe(true);
      expect(TRACKS[id!], theme).toBeDefined();
    }
  });

  it('the music swaps to the boss song on bossSpawn and back on encounterClear; a new place drops it', () => {
    const src = readFileSync('client/audio/index.ts', 'utf8');
    expect(src).toContain("if (ev.type === 'bossSpawn') { this.intensity(1); this.bossSong(ctx.boss ?? null); }");
    expect(src).toContain("else if (ev.type === 'encounterClear') { this.intensity(0); this.bossSong(null); }");
    expect(src).toContain('const tr = trackFor(this.wantTheme, this.wantBoss, this.wantFury);');
    expect(src).toMatch(/this\.wantTheme = id;\s*\/\/[^\n]*\n\s*this\.wantBoss = null;/);
    // The boss is known when its spawn event is read: every bossSpawn in the sim follows its bossIndex.
    const world = readFileSync('sim/world.ts', 'utf8');
    const scene = readFileSync('client/GameScene.ts', 'utf8');
    expect(scene).toContain('boss: w.bossIndex >= 0 ? w.enemies[w.bossIndex]?.kind : undefined,');
    const lines = world.split('\n');
    lines.forEach((l, i) => {
      if (!l.includes("this.events.push({ type: 'bossSpawn' })")) return;
      const before = lines.slice(Math.max(0, i - 25), i).join('\n');
      expect(before, `sim/world.ts:${i + 1}`).toContain('this.bossIndex = ');
    });
  });
});
