# The reward screen (batch 18 step 8, 24 Dec 2026)

![Shut](shut.jpg)
![Open](open.jpg)
![YOU FELL](you-fell.jpg)

Three of three testers named it first: a plain chest, a light beam of hard bars, a broken grey line for a floor, an empty lower half, and dashes under the big words.

| What | Was | Now |
|---|---|---|
| Chests | one box of flat rectangles in four colours, 36 px wide | four chests, 54 px wide: oak boards with iron straps; hammered iron plate with rust and a padlock; red lacquer with gold and a gem; beaten gold scales with horns, teeth and an eye |
| Open | a glowing lip | the box holds coins, and a sword, a cup and a crown in the better ones |
| Place | a grey line | a vault: a coursed wall, flagstones, pots and candles that flicker; the open chest lights it in the piece's colour |
| Light | three bars, one inside another | one shaft in five dithered steps that gives out before the word, with rays turning in it |
| Before the tap | the picture at the top over an empty half | the picture waits in the middle and rises as the chest opens |
| Big words | a brown shadow that showed only as dashes | a solid side under each stroke, inside one ink outline |
| Splash, YOU FELL, a won room | a grey line and a black bar | a patch of flagstones |

- **Words (from row 12).** "Stronger than your ring, but 2 iLvl lower" replaces "Stronger stats than your worn ring, but iLvl 47 to 45". A treasure's line no longer leaves one word alone.
- **Code.** `client/chestart.ts` paints everything (chests, vault, shaft, ground); `winflow.ts` and `lossflow.ts` only place it. Vault and chests are painted once and kept.
- **Gotcha.** While it waits, the picture lies over the piece's hidden words, so `.wf-loot` takes no taps until the chest opens.
- **Check.** `node tools/rewardscreen18s8.cjs <out>` (no build needed, about a minute; the figures are stand-ins), then `winflowcheck.cjs` and `lossflowcheck.cjs` in the real game.
