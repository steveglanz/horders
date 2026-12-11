import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { HUB_BY_SEASON, THEMES, type ThemeId } from '../client/audio/music';
import { BOSS_SONG, PLACE_SONG, TRACK_VOL, TRACKS, trackFor } from '../client/audio/tracks';
import { ENEMIES } from '../sim/content/enemies';

describe("Steve's Suno songs as the music (25 Nov)", () => {
  it('the hub plays Shadow of the Digital Dragon in every season; every delve and raid plays Shadow Protocol', () => {
    for (const id of HUB_BY_SEASON) if (id) expect(trackFor(id)).toBe('hub');
    for (const id of Object.keys(THEMES) as ThemeId[]) expect(trackFor(id)).toBe(id.startsWith('hub') ? 'hub' : 'delve');
    expect(trackFor(null)).toBeNull();
    expect(TRACKS.hub.title).toBe('Shadow of the Digital Dragon');
    expect(TRACKS.delve.title).toBe('Shadow Protocol');
  });

  it('each song ships as a phone-sized AAC file next to the page', () => {
    for (const t of Object.values(TRACKS)) {
      const path = `client/public/${t.src}`;
      expect(statSync(path).size, t.src).toBeLessThan(3_000_000);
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

  it('a place and a boss can each have their own song (11 Dec): boss over place over the shared one', () => {
    const place = { ...PLACE_SONG }, boss = { ...BOSS_SONG };
    try {
      // Stand-ins for songs Steve hasn't made yet: the rule, not the songs, is under test.
      PLACE_SONG.kiln = 'hub';
      BOSS_SONG.kilnMother = 'hub';
      expect(trackFor('kiln')).toBe('hub');
      expect(trackFor('kiln', 'kilnMother')).toBe('hub');
      expect(trackFor('foundry', 'kilnMother')).toBe('hub');
      // A boss without a song keeps the place's song; a place without one keeps Shadow Protocol.
      expect(trackFor('kiln', 'maelra')).toBe('hub');
      expect(trackFor('foundry', 'maelra')).toBe('delve');
      expect(trackFor('foundry', null)).toBe('delve');
      PLACE_SONG.hubBellows = 'delve';
      expect(trackFor('hubBellows')).toBe('delve');
      expect(trackFor('hubBellows', 'kilnMother')).toBe('delve'); // the hub never plays a boss song
      expect(trackFor(null, 'kilnMother')).toBeNull();
    } finally {
      for (const k of Object.keys(PLACE_SONG)) delete (PLACE_SONG as Record<string, unknown>)[k];
      for (const k of Object.keys(BOSS_SONG)) delete BOSS_SONG[k];
      Object.assign(PLACE_SONG, place);
      Object.assign(BOSS_SONG, boss);
    }
  });

  it('every boss song is keyed by a real boss, and names a song that exists', () => {
    for (const [kind, id] of Object.entries(BOSS_SONG)) {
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
    expect(src).toContain('const tr = trackFor(this.wantTheme, this.wantBoss);');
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
