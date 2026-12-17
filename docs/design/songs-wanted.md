# Songs wanted: the later places and their bosses

Sound team, 17 Dec 2026 (roadmap batch 10 step 7). One page for Steve: ten songs to make in Suno in one sitting. Every place in the game already plays a song; these give the last five places and five bosses their own.

## What is missing (checked on main, client/audio/tracks.ts)
`PLACE_SONG` has its own song for the hub, the Kiln Depths, the Drowned Foundry, the Glarewell, the Coldmarrow, the Wrackline, the Hammerdeep and the Strongroom. `BOSS_SONG` has the Kiln Mother, Dowager Bellows, the Glass Heir, the Banked Queen, Aunt Ebb, the Iron Uncle and Uncle Glut. Missing:

| Place (world.md) | Boss | Plays now (borrowed, see below) |
|---|---|---|
| The Ashvents: twin vents, Cousin Fork burns in two places at once | Cousin Fork | Under the Bellows (Foundry) |
| The Pressworks: Cousin Stamp's presses, where the Court's mark is struck | Cousin Stamp | Stolen Iron (Hammerdeep) |
| The Crucible (raid): Grandmother Slag's own pot, the oldest fire | Grandmother Slag | The Strongroom |
| The Smeltery (raid): where the Colossus was fired and still stands | The Colossus | Stolen Iron (Hammerdeep) |
| The Flue (raid): the great chimney the Regent rules from | The Furnace Regent | The Strongroom |

Quick Delve and the daily run play the song of the place they are in, so they need nothing of their own.

## How to make them
- Turn **Instrumental** on. Paste the style prompt as written; the title is a suggestion.
- Make them on the paid plan and download while subscribed (the commercial-use rule, project notes horders-music-suno). Ten songs is half of a Pro month's 20 downloads.
- **Key and tempo.** Every prompt keeps the album's base: D minor, around 144 BPM (the measured key and tempo of the songs, sound brief B8), so the stings, which are built on D, sit on top. A slower or faster tempo is written in where the place asks for it.
- **Length and loop.** 2 to 3 minutes, like the songs in the game now (2:03 to 3:19). The game loops the whole file from the top, so: no long intro, no fade-out, end on a full bar. I trim the tail to the last full bar, match the loudness (-15.2 LUFS) and make the phone-sized file.
- **Boss songs** start when the boss appears and hand back to the place's song when it falls. A boss can also have a second song (the "II" remakes) that takes over at its first Fury step; make one only if the first comes out well.

Shared base, already inside every prompt below: `dark epic fantasy, cinematic hybrid orchestra, D minor, instrumental, no long intro, no fade-out ending, loopable`.

## Place songs
**The Ashvents**: *Two Vents Breathing*. Fire in clay chimneys, two flames that argue.
```
dark epic fantasy, cinematic hybrid orchestra, D minor, 146 BPM, restless 3-against-2 drums, roaring vent whooshes, hot ember plucks, instrumental, no fade-out ending, loopable
```

**The Pressworks**: *Downstroke*. Clay presses and moulds, a clerk's stamp on everything.
```
dark epic fantasy, cinematic hybrid orchestra, D minor, 144 BPM, heavy press thud then steam hiss as the groove, clay mallet knocks, clipped staccato strings, instrumental, no fade-out ending, loopable
```

**The Crucible**: *Grandmother's Pot*. The oldest fire, molten slag in a black iron pot.
```
dark epic fantasy raid, cinematic hybrid orchestra, D minor, 96 BPM, slow ceremonial 3/4, molten rumble, great bell, low brass, wordless choir, ancient, instrumental, no fade-out ending, loopable
```

**The Smeltery**: *Where It Was Fired*. Cast iron, tapping pots, a giant still standing.
```
dark epic fantasy raid, cinematic hybrid orchestra, D minor, 140 BPM, giant footstep drums on 1 and 3, flywheel whir, sparks, heavy brass, towering, instrumental, no fade-out ending, loopable
```

**The Flue**: *By Order of the Regent*. A soot-black chimney, a pompous court.
```
dark epic fantasy raid, regal cinematic orchestra, D minor, 144 BPM, sinister brass fanfares, chimney wind howl, harpsichord ostinato, synth bass, instrumental, no fade-out ending, loopable
```

## Boss songs
Each adds to: `dark epic fantasy boss battle, full cinematic hybrid orchestra, pounding war drums, distorted synth bass, D minor, urgent, instrumental, no long intro, no fade-out ending, loopable`.

| Boss | Song | Add to the base |
|---|---|---|
| Cousin Fork (Ashvents) | *Forked Flame* | `154 BPM, two fiery lead lines trading phrases, 3-against-2 drums, roaring vents` |
| Cousin Stamp (Pressworks) | *Next* | `148 BPM, press slam on every downbeat, steam hiss, stamping clay, clipped brass` |
| Grandmother Slag (Crucible) | *Before Your Town Had a Name* | `100 BPM, slow and certain, huge wordless choir, molten rumble, great bell, ancient` |
| The Colossus (Smeltery) | *Cooling Giant* | `132 BPM, giant footstep drums, low groaning brass like a cooling kiln, cracking clay` |
| The Furnace Regent (Flue) | *Decree* | `150 BPM, royal fanfares turned cruel, harpsichord, chimney roar, timpani rolls` |

None names a real artist, song or game.

## Until the songs arrive: borrowed songs
Each later place plays the nearest place's song by material and mood, not the shared delve song (`PLACE_SONG` in client/audio/tracks.ts; tests/tracks.test.ts checks every place has one). Steve can veto any pairing; each is one line.

| Place | Borrows | Why |
|---|---|---|
| The Ashvents | Under the Bellows (Foundry) | Breathing fire and steam: vents and bellows |
| The Pressworks | Stolen Iron (Hammerdeep) | Struck metal and hammer blows (roadmap's own example) |
| The Smeltery | Stolen Iron (Hammerdeep) | Cast iron and a forge floor (roadmap's own example) |
| The Crucible | The Strongroom | A raid in the Court's own hoard, the matriarch's pot |
| The Flue | The Strongroom | A raid where the Court rules: regal, not cold or wet |

The bosses of these places keep their place's (borrowed) song until their own arrives.

## When a song arrives
Send it here with the place or boss it is for. Wiring is one line in `PLACE_SONG` or `BOSS_SONG` plus the file (sound brief, "To wire a song Steve sends"). The older prompt sheet (project files horders/sound/suno-album-prompts.md) covers the songs already made.
