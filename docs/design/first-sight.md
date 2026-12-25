# First-sight lines (batch 14 fix 7f, 18 Dec 2026)

**23 Dec 2026: [mystery.md](mystery.md) wins over this page.** Lines here that explain the game show in a hero's first five delves only, and any that say how to win a fight show in the opening only.

The all-8 panel (playtesters/reports/2026-12-18-batch14, issue 6) met these words with no line the first time they
showed: Heat's bare number, Temper, iLvl, Spark before the first card, Omens and their HUD icons, the Planted and
Shielded chips, "Stops cast", Tier. Each now gets **one plain line the first time it shows**. Several already had
hold-to-read tips; testers didn't hold them, so these lines come unasked, once.

**Words open to Steve's veto.** Change a line in the file named; the check is `tools/firstsightshots.cjs`.

## In a fight (the coach line, once per browser: `client/coach.ts` WORD_LINES)

| Word | When it shows | Line |
|---|---|---|
| Heat (the resource bar's number) | First fight outside the opening with 10+ in the bar | "Your skills cost Heat. The number is how much you have, up to 100. From 80, your fire hits twice as hard." (other classes name their own bar and drop the last sentence) |
| "Stops cast" / "Stuns" (the F tile) | First foe cast it could stop, outside the opening | ""Stops cast": tap Quench while a foe's blue bar fills, and its move never lands." Lumen and Slagbinder: ""Stuns": tap X to stun a foe. A stun also stops its blue cast bar." |
| Omens (the HUD chip) | First fight with the Omen chip showing (Omens, or only the floor's rule) | "The chip under your health holds this delve's extra rules. Tap it to read them." (batch 15 step 13e; was "The round icons up top are this delve's Omens...", but since step 3 it is one chip and it can hold only the floor's rule: the kid's "clock icon") |
| Shielded (chip) | First time it shows (after a roll, Blink and some Sparks) | "Shielded: while it shows, most hits can't hurt you." |
| Planted (chip, Wrackrider set) | First time it shows | "Planted: you stood still, so your Wrackrider set cuts the damage you take. It ends 1 s after you move." |

The opening keeps its own lines (it already says what Heat and Quench are); these come after it. One line at a time,
after the older tips (red, gold, plant, Parry, no interrupter), 6 s each.

## Off a fight (once per hero, `hero.tipsSeen`; text in `sim/content/help.ts` FIRST_SIGHT)

| Word | Where | Line |
|---|---|---|
| Spark (before the first card) | The first draft a hero sees that isn't the opening's (a save from before it, a skipped opening), lit where the hold hint goes | "Sparks are power-ups for this delve. Pick one. Hold a card to read more about it." (the opening's own first draft already says it; it marks the word seen) |
| iLvl and gear score | Over the first loot rows on an end screen, lit | "iLvl is item level: higher means bigger stats. A rarer piece has more stats, so it can beat a higher iLvl. Your gear score is the average iLvl of what you wear." (batch 17 step 11f; was "the higher, the stronger") |
| Temper (and the Forge's numbers) | Under the first item opened in the Bags, lit in place of the grey line; the costs also wear a small ember | "The numbers on the buttons are embers. Upgrade raises the item's iLvl. Temper rerolls its weakest bonus stat." |
| Tier | The Delve sheet's Difficulty line (always; it is the row's own line) | "Tier is how hard a place is: higher tiers, tougher foes and better loot." then "Win your top tier to open the next." (or, at tier 1, "Beat the Kiln Mother to unlock tier 2 and the Drowned Foundry.") |

## Not here
- The run HUD's level badge: fix 7b, then batch 16 step 5a ("Run Lv" over the number, fills with XP; "Run level" on the
  draft header, "Run Lv" on the end screen tile; the first draft says "Run level 2: a Spark"; `tools/levelbadgecheck.cjs`).
- Other words testers named once (Gear score beyond the iLvl line, Salvage, Mythic, Trinket, Refire, Grit, Brood,
  Warded, Par): not on the 7f list; the step 8 re-check panel says whether any still stops a player.

## Batch 15 step 13e (panel 19 Dec 2026, W2): one pass over the words the six testers named

Each word the panel met with no explanation, and what was done. Words open to Steve's veto. Check:
`node tools/wordshots.cjs <hero.json> <out>` (frame, heat, Bags, world boss card at 320x568 and 430x932) and
`tools/coopcheck.cjs` (party count); `tests/words-13e.test.ts`.

| Word (testers) | Done | Now reads |
|---|---|---|
| Heat (5) | Word change on the bar: "fuels skills" said what it is for, not what the number is | "HEAT skills spend it 40"; Overheat "fire hits ×2!" (was "double damage!"); the coach's first-sight line unchanged |
| CHARGER / CASTER / BRUTE on the foe frame (new player, kid) | The job word becomes what the foe does and the answer (`JOB_LINE`, sim/content/help.ts; the sim's `title` stays the job) | Charger "Charges: step aside", Brute "Big hits: keep clear", Caster "Casts: stop its blue bar", Spitter "Hits from afar: keep moving", Mender "Heals foes: break it first", Swarm "Comes in numbers", Bomber "Bursts: lead it away", Shielder "Shield in front: go round". Titles that already say what to do ("Break it first") stay |
| The clock icon under health (kid) | It is the Omen chip holding only the floor's rule (Stone Floor). The first-sight line now names the chip and fits a chip with no Omen | see the Omens row above |
| Relic (kid: "Relic: Kiln Wash") | The short line says where a Relic comes from | "New door guard Relic: Kiln Wash" (Home card and short end screen; the long line already said "It can now be offered when a door guard falls") |
| iLvl, Gear score (new player, kid, min-maxer) | A lit first-sight line under the Bags' Equipped row the first time a hero opens the Bags (phones), until the Bags close (`FIRST_SIGHT.bags`) | "Gear score is the average iLvl of what you wear: the higher, the stronger." |
| Item tile icons (min-maxer: house, wave, shield) | They are set marks: the same Bags line adds a sentence when a tile carries one; a tile's spoken label names the set | "The small mark in a tile's corner is a set: wear 2 or 3 pieces of one set for its bonus." |
| Grit ×1 (min-maxer) | The short end screen line says what it adds (the hub and More lines already did) | "Grit ×1: +5% damage and health" (was "+5% on your next try") |
| Temper (new player, kid) | Reason: the Forge sheet's lit first-sight line already says it ("Temper rerolls its weakest bonus stat"); the new player found it there. No change | |
| "Walk in" by a foe at a room door (survivors fan) | Word change: the tag on a sealed room's grate while your party (bots or friends) fights inside | "Join your party" |
| "1 of 4" with 3 bots (co-op duo) | The host's count takes the bots that fill seats in this delve | "4 of 4 (3 bots)"; "1 of 4" in a solo place |
| "World boss −4,000" in red (small phone) | It is what your delve took off the boss, not a loss: says so, in gold | "You hit 4,000" |
| A foe named on the loss screen, never seen named (Spout, Kindled Dead) | The blow says what kind of foe it was, or that it was an Omen (only when the line still fits one 320 px line, else the name alone); an Omen's blow teaches its rule as the loss lesson | "Felled by Spout, a ranged foe"; "Felled by Kindled Dead (an Omen)" + lesson "Kindled Dead: Tough foes (gold or blue health bar) leave a fire circle where they die. Step away after a kill." |

Not chosen: making the Heat bar a button that shows the coach's line (the word change is smaller), and renaming iLvl
or Gear score (they show on every item tile and sheet; one line is smaller than a rename).

## Batch 16 step 5e (all-8 panel 19 Dec 2026, W1/W2): words, one more pass

The words the batch 16 panel still met with no explanation (playtesters/reports/2026-12-19-batch16/SUMMARY.md finding
5), each a line where it first shows, a plainer word, or a reason. Design calls made without Steve (he asked that nothing
wait on him); every word is open to his veto. Checks: `node tools/words5eshots.cjs <out>` (Omen chip, draft, New tag,
Treasure card, Heat line on a saved hero; 320x568 and 430x932), `tools/wordshots.cjs`, `tools/kidwordsshots.cjs`,
`tools/firstsightshots.cjs`; `tests/words-5e.test.ts`.

| Word (testers) | Done | Now reads |
|---|---|---|
| Heat / Resolve / Oil "skills spend it" (5) | Timing. The coach's line ("Your skills cost Heat...") reached the min-maxer's saved hero at 2:06: in a new browser the basic coach's move / cast / kick steps ran first, and the word lines also waited for a room fight. The line now comes right after the move line (before "Tap to cast", which spends it), and between rooms too. Bar words unchanged: the new player read it as a mana bar, which is what it is | Same line, at about 20 s on a saved hero that stands still (was 2:06) |
| Quench before its tip (new player, kid, co-op duo) | Line: the first-sight line now names the verb the room banners use, and also comes when a banner says Quench. Reason for the opening: Quench is taught with a freeze at the first blue bar (the Crock); a line before it would be a word before its moment (opening.md, one answer per room). "Quench" stays the game's verb in banners | "Quench stops a cast: tap it while a foe's blue bar fills, and its move never lands." Stun classes: "...A stun also stops its blue cast bar (the banners call that a Quench)." |
| BLUEPRINT tag on Spark cards (veteran, min-maxer) | Line: the first draft that shows the mark says what it is once, lit, where the hold hint goes (both read the tag but never held the card for its tip) | "Blueprint: a card whose plan you found in a delve. It can come up in every delve now." |
| Omen icons under health (veteran, casual, small phone, min-maxer) | Word on the chip: "OMENS" (or "MOOD" for the Court's Mood alone) before its glyphs. At under 360 px wide with 5 or more glyphs the word steps aside so the buff chips stay clear of Map (those heroes have met the coach's line by then) | "OMENS" + glyphs |
| "Next: Key +22 here drops iLvl 48" (min-maxer) | Plainer: says what to do and what it brings; the item level stays in the loot rows and the Key sheet | "Win Key +22 here for better gear" |
| "Treasure · rank 3 of 3" (min-maxer) | Line under the rank on the item card: how a rank grows | Below rank 3: "Find another copy to rank it up." At rank 3: "Top rank: more copies turn into embers." |
| Spark "Rank 1 of 3" (kid) | Plainer: a first rank says it can be taken again (later ranks keep "adds more") | "Rank 1 of 3 · take again for more" |
| A new skill (Blink) with no word where it went (new player) | Mark: a skill an end screen named as new wears a lit "NEW" tag on its button in the next run until its first press (hero.tipsSeen `abNew:<class>:<slot>` / `abSeen:...`; saves from before this have none, so no old skill is marked) | "NEW" on the Blink button |
| "Break the bellows" with no marker (min-maxer) | Plainer: the boss frame names the gold chevron the bellows already wear (batch 8 fix 9a) | "Break the gold-marked bellows" |
| Grit ×1 (casual) | Plainer short end-screen line: when it helps, not a ×N to look up (the More list and hub chip keep "Grit ×N: +N% damage and health") | "Grit: next try here, 5% stronger" |
| Combustion (kid) | Reason: a skill's own name; the fight-1 freeze already says "Combustion is lit! Tap it for a big hit." | |
| Temper (survivors fan) | Reason, as in 13e: the Forge's lit first-sight line says it ("Temper rerolls its weakest bonus stat") | |
| World boss "You hit 4,000" (min-maxer) | Reason: the panel's backend is faked, so the number didn't match his Damage; on the real backend it is what this delve took off the boss | |

Not chosen: renaming "Quench" (the game's verb in about 50 room lines and the Emberwright's button), and a coach line for
each new skill (the tag on the button answers "where did it go" without another line to read).


## Batch 16 step 5k (panel 20 Dec 2026, N1/N2): a big hit names its attack as it lands

5c named the blow only when you go down and on the end screen. Now a hit that takes 15% of max health or more (`BIG_HIT_SHARE`, sim/mastery.ts) floats its name over your own hero for 1.6 s, in the hurt colour, one name at a time: the attack's own name when it had one ("Ground Pound!", the same `Telegraph.blow` / `lastBlow` 5c keeps), else the foe or hazard ("Smolderhusk!", "Kiln Heat!"). Smaller hits stay quiet; allies' hits don't show on your screen. Design calls open to Steve's veto: the 15% line, the bare name with "!" (not "Hit by ..."), foe name when the attack has none. Check `node tools/bighitcheck.cjs <out>` (320x568 and 430x932).

## Batch 16 step 5p (panel 20 Dec 2026, N1/N2): damage that adds up names itself too

5 of 8 testers at 5o lost 15-70% of health in 1-4 s with no name: 5k names only one hit of 15%+. Measured first with new `npx tsx tools/burstfeel.ts` (every hit on the player's hero by source; bursts of 25%+ in 2 s, or a smaller share/window) on the panel's saves where they lost it. Unnamed bursts before the change: Ashvents t9 kid-ember-l9 standing still 15 of 26 (5 one source ticking: Split Pot, Smoker; 7 packs; 3 single hits just under 15%: Firebox 14.9%); Flue t12 Lumen t13 standing still 8 of 8 (Beadle swings x4, Damper + Twin Flare; 30%+ in 4 s, the co-op duo's 565 -> 219); hour-10 Kiln t15 0 at 25% but 5 at 12% (Lob x2 + Ground Pound, Charge x2, lava ticks; the veteran's 13.6% step). Mirror Ward reflections tick unnamed too ("its Mirror Ward" 7% x7). The survivors fan's Smoker drop is named in the sim ("Smoker!", 17% hits): that float fell between the tester's looks (hit at 39.3-39.9 s, next look 42.5 s).

Design call (open to Steve's veto): when **12% of max health goes inside 2 s** (`BURST_SHARE`, `BURST_WINDOW`, sim/mastery.ts), from one hit or many, what took most of it floats over your hero like a big hit, with its hit count from 2 to 6: "Lob ×3!", "Beadle ×2!"; a ring or pool with more ticks floats its bare name ("Lava!"). Then the count starts again, so the next name needs a fresh 12%. A single hit of 15%+ still names itself at once (5k). "its Mirror Ward" floats as "Mirror Ward!". A name within 0.6 s of another floats a line higher. After: every burst in the four runs above is named; hour-10 Kiln t15 floats about 1 name a run. Play driver `look` now reports `run.lastHitName` (name, game time, seconds ago) and actions.log notes it. Checks: `node tools/bighitcheck.cjs <out>` (adds "Lob ×3!"), `tests/burst-hit.test.ts`.

## Batch 16 step 5v (panel 5t, 20 Dec 2026, N2): the damage name reaches the screen

The 5t panel's `look` had "Kindled Dead ×2!" and "Kettle ×5!" 0.2-0.6 s of game time after the hit, but no name in the screenshot; the veteran's slow drains (338 -> 27 over ~30 s, 974 -> 330 in the boss) and his killing blow were never named.

- **Why the shots had no name (proven):** floats aged on the real clock (`render`'s frame time), while tools/playdriver.cjs freezes the game between commands (warp 0). A tester's next `look` comes seconds of real time later, at the same game time, so the 1.6 s name had faded. On main, `node tools/hitnamecheck.cjs` with `DIST=<main build>`: after 2.5 s of real time at 0.00 s of game time, no name. A real phone frame longer than the sim's 0.25 s cap (and pause, the opening's holds) did the same. **Not the float pool:** a probe of real pack fights at warp 1 (2D, hour-10 Kiln t15 perfect and average bot, Fill Ashvents t9) peaked at 8-12 of the 28 floats live; and with 40 numbers poured over a fresh name, the name (1.6 s, the longest life) outlives the numbers, so it is still drawn 0.5 s later on main too.
- **Fix:** while a run runs, floats age on the game's clock (`w.time` plus the frame's tick fraction, client/GameScene.ts `floatClock`); outside a run, the real clock as before.
- **Design call (open to Steve's veto), a slow drain:** as the hero's health falls past **half** and past **a quarter** (`DRAIN_LINES`, sim/mastery.ts), what took most of it in the last **10 s** (`DRAIN_WINDOW`) floats over the hero like a burst ("Warded Crock ×4!"). Each line names once and re-arms when health is back 10% above it (`DRAIN_REARM`), so at most two drain names per heal. Chosen over "25% in 8 s" because the veteran's drains ran at about 1-2% of max health a second, under any window short enough to mean "just now". Measured with tools/burstfeel.ts (4 seeds): hour-10 Kiln t15 casual 5 -> 5 names in 4 runs, still player 1 -> 1 in 3 runs (both never fell past half unnamed); Fill Ashvents t9 casual Bulwark (0/4 wins) 54 -> 65 names in 4 runs.
- **Design call, the killing blow:** the hit that downs the hero names itself as it lands, whatever its size (the end screen and the down banner already name it), so `look`'s lastHitName and the float carry it.

Checks: `node tools/hitnamecheck.cjs <out>` (320x568, 430x932, 2D: frozen 2.5 s, pack of 40 numbers, drain past half at hit 4, killing blow) ALL PASS (main fails frozen, drain and blow); `tests/hit-name-5v.test.ts`; bighitcheck and openingcheck ALL PASS; vitest 2174 pass.

## Batch 16 step 5l (panel 20 Dec 2026, W1): every HUD chip and tag answers a tap

Five testers tapped a chip in a fight and nothing happened (playtesters/reports/2026-12-20-batch16-5i/SUMMARY.md). Every
chip now answers a tap (and a hold, and a hover) with one plain line, as the run badge does: 6 s, or the next tap. Words in
`sim/content/chiptips.ts`, each read from the rule in the sim, not from the chip's name. Design calls made without Steve;
every line is open to his veto. Check: `node tools/chiptaps.cjs` (Kiln, Coldmarrow, Fill Ashvents at 320x568 and
430x932: goal line, every buff chip, "+N", Omen chip, foe frame Warded, Blueprint tag); `tests/chiptips.test.ts`.

| Chip | Tap line |
| --- | --- |
| Shielded | Shielded: most hits can't touch you for a moment. |
| Hot Heels | Hot Heels: you run 30% faster for a moment. |
| Anvil Skin, Sanctuary, Canopy | The ability's own card line ("Anvil Skin: For 6s take 60% less damage...") |
| Stored dmg +N | Stored damage: healing past full health stores it. Your basic attacks spend it as extra damage. (+ High Noon's sunbeam spends all of it at once, when taken) |
| Ward N | Ward: a shield that takes the next N damage before your health does. |
| (ability) ready | (Name) is ready: you have the (Heat/Fury/...) for it and it is off cooldown. |
| Kilnstopper +10%, Planted, Tidewalker, Glarewarden, Covered, Kinbound, Relayer, Crawsplitter, Handover | "(Set) set: " and the set bonus that chip shows (Planted with 3 pieces: both lines) |
| Warmth | Its old hover line (Warmth n of 5: +x% damage...) |
| A gear power (Banked Heart, Giant's Bane...) | (Name) (from your gear): its card line |
| "+N" (narrow phones) | "More effects on you now:" and each folded chip's line |
| Gold circle chips (Kiln Brand, vents, Tithe, rings) | Gold circles hit hard when they land without enough heroes inside. |
| Pressed / Downstroke | Pressed: you took the last Downstroke. Stay out of the next one. |
| Decree / Spent / Swallowed / spread mark / Summons / islands | One line each on what happens if you don't (chiptips.ts) |
| OMENS chip | Unchanged: lists each Omen with its line (batch 15 step 3) |
| Foe frame "Warded" / "Shield up" | Warded: a shield takes your hits before its health does. It is the striped part of the bar. |
| Foe frame "Mirrored" | Mirrored: part of every hit you land on it comes back at you while this lasts. |
| "Door guard: N rooms on" / "next room" | The door guard keeps the boss door shut: win its fight to open the door. "Rooms on" counts the rooms still to walk to it. |
| "Find the door guard" / "The boss door is open" | The same without the count / The door guard is beaten: walk to the boss door and through it to the boss. |
| BLUEPRINT (or New) tag on a draft card | The 5e Blueprint line / "New: a card you found in a delve. It can come up in every delve now." A tap on the tag picks no card; a tap anywhere else on the card picks it. |

Two layout fixes came with it: the gear chips (Mythic and Treasure powers) now come before the timed set chips, so on a
narrow phone a set proc folds into "+N" and no longer takes the gear chip's place ("Banked Heart" turning into
"Planted"); and in the Halls the chips that would run under the Map button fold into "+N" (at 430x932 the Map button
covered "+7", so it took no tap).

## Batch 16 step 5r (panel 5o, 20 Dec 2026, N3): the panel's small things, one PR

Each one a fix; words and layout calls are open to Steve's veto. Check: `npx vite build && node tools/smallthings5r.cjs <out>` (main 15 FAIL, branch ALL PASS, 31 ok).

| Found | Fix |
|---|---|
| Forge line "Refire your chest to iLvl 48197", under 580 bag tiles (min-maxer) | The cost sits 10 px apart with the ember coin ("iLvl 48  ● 197"), and the Forge line moved up, under what you wear and above the bag grid |
| 320 Large text: banner title and sentence side by side read as two broken pieces (small phone) | On a portrait phone a banner whose sentence wraps puts its title above it (the `stack` look 5m gave warnings); one-line banners stay side by side |
| 320 Large text: draft header three lines of caps (small phone) | "RUN LEVEL 2: A SPARK" in caps, then "Run level starts over each delve" in plain small words: 2 lines. Card 3 ends 7 px higher; whether it needs a scroll depends on card text (550 of 568 on main in the check, so not proven by it) |
| 320 Large text: end screen 4 of 5 loot lines (small phone) | Short portrait phones: a loot row is one line, name then "iLvl N" at the right (rarity = the row's colour; slot, flavour line and stats are in the card a hold away), and the loot comes before the Hero XP box. 5 of 5 whole above the buttons, with the Hero XP box and the iLvl line up (main: 1 of 5) |
| Quick join grey ~10 s with no count (co-op duo) | The wait line counts: "Looking for an open party... 3 s. If none turns up, you host one." then, once the lobby answers, "2 open parties seen." or "None open yet: you host one next." |
| No healer alert when an ally is low or down (co-op duo as the Lumen) | An ally under 35% health (clears over 45%) has a red pulsing row marked "Heal!" when you're the party's healer, "Low" otherwise; going down flashes the row once (the ally-down sound already played) |
| 2D Clinker drawn as a white silhouette at 100% (casual) | Cause: hits soaked by a ward (Warded Omen, a Warded named foe, a Court Ward) leave health full, and three bots' autos kept the solid white hit flash on. A warded foe's hit now brightens it a little, cool grey-blue (forced-ward probe: main 4-16 white samples, branch 0). 3D unchanged |
| Hero under the fight banner or coach tip at room edges in 2D (survivors fan) | The hero band (GameScene.heroBand) also keeps the hero above a banner or coach tip in the lower half across the hero's column. With a corridor lead holding the camera high at 430x932: main hero inside the banner (-33 px), branch 35 px above it |
| Omen strip one icon while the Door guard tip is up (veteran) | Not the strip: the tip box covered it. A run HUD line's tip that opens below now goes under the chip row (tips.ts); covers 0 of 3 chips (main 3 of 3) |

## Batch 16 step 5zp (panel 5zl, 20 Dec 2026, N2): the panel's small things, one PR

Each a fix or a proven reason; words and layout calls are open to Steve's veto. Check:
`npx vite build && node tools/smallthings5zp.cjs <out>` (320x568 Large text: main 7 FAIL, branch ALL PASS; TEXT=normal
and SIZE=390x844 ALL PASS). Also ALL PASS on the branch: hitnamecheck, bighitcheck, largetext5zd; vitest 2192.
smallthings5r has the same 3 FAIL on main and the branch (its ward sample finds 0 Clinkers, its omen tip text is the old
"Door guard" words): left for that tool.

| Found | Fix or reason |
|---|---|
| "Hound!" drawn over "Hound ×2!" (new player, nmp-011-r1f) | 5p stacked a name 22 px up only within 0.6 s of the last. Now a name from the source still floating ("Hound" in "Hound!" and "Hound ×2!") retells that float in place; any other name floats a full line above the one still up (Large text lines are taller than 22 px) |
| "...ueen grows restless!" cut at the left edge (small phone, 320 Large text, sp-boss-cinder-mark) | Floats were kept inside the view only when they fit it. A call-out wider than the view now shrinks to fit, then is kept inside. It can still sit under a DOM banner such as "Cinder Mark!" (the banner is on top and reads) |
| Hit names over banners and foe tags (small phone) | Canvas floats always draw under DOM banners; the overlap seen was the restless call-out above, fixed as said |
| End footer covers the Deeper Door text (small phone, 037-end2) | Proven reason, no change: the buttons are sticky, so mid-scroll they sit over what is under them; scrolled to the bottom the Deeper Door card ends at the buttons' top on main and on the branch (smallthings5zp `end`, 320 Large text: 492 / 492) |
| Loot toast "Ear-… to bags" (small phone) | On phones the name was cut with "…" to keep one line. It now wraps between its words, "to bags" or "▲ +N" under it, right-aligned ("Furnace-Kept Greatshield" in 2 lines at 320 Large text) |
| Flue party rows "Passed" read as down (co-op duo, cd-023-bossmid; second panel the word failed) | Design call (Steve may veto): a Spent ally's row has no word now, only its gear tile dimmed; the name keeps its room (it was cut to "Cut…") |
| Hub hero chip did nothing before the hero page opens (new player, 036-hero) | Design call: the chip is drawn shut (dimmed, dashed edge) until the Trade Hall wakes; a tap still has the Hearthkeeper say when it opens |
| Drain 238 -> 67 of 986 in "Hold the hearth", no name (veteran) | Proven with new tools/hearthdrain.ts (hero-h10-keys, Kiln t15, 80 seeds, a hero standing at the brazier): all health lost with no foe within 260 was the Emberwright's own Overheat (4% a scorch). Health was under 25% when it began, so no DRAIN_LINES mark was left to cross. Design call: a third line at a tenth (DRAIN_LINES 0.5, 0.25, 0.1), so it names "Overheat ×N!" once more before the end; the "Overheat!" pop no longer doubles that name on one spot |
| Max health 1026 -> 872 (veteran), 565 -> 501 (co-op duo), unexplained | Veteran: 1026 × 0.85 = 872, the Spare Wick Relic (its card says "Your health is 15% lower"; `auto` picked it). Co-op duo: Spare Wick is solo only; new tools/maxhpdrop.ts (matrix Lumen t13, Flue t12, Fill bots) traps Player.maxHp: World.pickUp at the boss kill wears the boss's item when it scores better, even with less health on it (max health fell in 6 of 8 seeds, 5 of them at the boss kill, e.g. 645 -> 591). Both now float over the hero: "Max health 1026 → 872: Spare Wick" / "...: wore <item>" |
| "Needs 30 Heat" with no word on what builds Heat (small phone) | The first tap short of the resource also shows a coach line, once per browser: "Heat fills on its own, and faster each time your attack hits: stand still so it fires, then tap again." (other classes: "<Resource> fills on its own as you go: wait a moment, then tap again.") |
| Driver `look` listed draft ids (holdTheLine), `tap "<name>"` failed (casual) | tools/playdriver.cjs `look` and the refused `cast` list the cards' names as the draft shows them |

## Batch 16 step 5zk (panel 5zf, 20 Dec 2026, N1/N2): the panel's small things, one PR

Each a fix, a proven reason, or left open (said so); words and layout calls are open to Steve's veto. Checks:
`npx vite build && node tools/resbar5zk.cjs <out>` (main 6 FAIL, branch ALL PASS), `node tools/labels5zk.cjs <out>`
(main 2 FAIL, branch ALL PASS), `PLACES=kiln node tools/chiptaps.cjs` (f), `node tools/smallthings5ze.cjs <out> boss`
(main 1 FAIL on the new line, branch ALL PASS).

| Found | Fix or reason |
|---|---|
| Blueprint Spark card "Cinder Skin" ignored 4 of 4 taps (veteran, vet-016-d2b) | Cause: since 5l a tap on the BLUEPRINT tag only toggled its tip (a capture handler on #cards stopped the card's click), and the tag had a 10 px larger tap area; by text or by `xy:215,640` the taps landed on it. A tap on the tag now picks its card like a tap anywhere on it; a hold (or mouse hover) still shows the tag's line, and the first draft with a Blueprint still says it in the hint line (5e). chiptaps (f) checks both |
| Hero hidden under the Kiln Mother in 2D, only a spark showed (new player, nmp-030-boss3) | 5ze sorts your hero behind a boss when your feet are above hers, and fades her to 0.55; on her bright belly that still hid you. Behind a boss a pale copy of your hero (warm white, 0.6) now draws over her too (BEHIND_GHOST_*, client/overlap5ze.ts). In front, nothing changes |
| 320 Large text: "Stand here 2.6" over the "Snuff!" warning (small phone, sp-boss-snuff) | The warning sits right under the boss frame by design (UI.placeBanner). While a banner shows where the gold circle's label would go, the label goes over the circle's rim instead (GameScene.soakUnderBanner) |
| Foe name cut at the left edge, "st Weaver" (small phone, 014-room3) | 2D foe names are kept whole on the screen (clamped 4 px inside the camera's view), the bar stays over the foe |
| "RESOLVE skills spend it100" (casual, cas-008-stuck) | Measured: on every portrait phone the words ended 0 px before the number and the number ran 7 px past the bar. Tighter caps (0.04em), a 5 px gap, the line words at 0.88em; Momentum (8 letters) says "skill fuel" (the Spark cards' word) instead. Every class's words now end 7-46 px before the number, nothing past the bar |
| First draft header read "A SPARK SPARKS ARE POWER-UPS..." (new player, nmp-009) | It was two lines, both green caps. The opening's line ("Sparks are power-ups for this delve. Pick one.") is now plain words under the caps, like 5r's reset note |
| "Win at Key +22 here" with no Key explained (veteran, min-maxer) | The first time a hero sees the Key chase line, one lit line under it: "A Key is a Delver's Key: a harder run of this place, from the Key chip under Difficulty. A win inside its par time raises it." (FIRST_SIGHT.key, seen-key keyWord). Removed 24 Dec 2026 ([mystery.md](mystery.md)) |
| "Taster's Ring copy" (veteran) | One maxed copy reads "+35 embers: extra Stoker's Last Tongs" ("copy" before); two still "x2" |
| "Your Kiln Mother's Mitts: iLvl 27 to 33" while Bags showed gloves at 47 (min-maxer) | Traced on the panel's save (hero-h10-keys): the Mitts (iLvl 27, Treasure) sat in the bag; the worn gloves were The Bargee's Gloves, iLvl 47. A Treasure that isn't worn now reads "Kiln Mother's Mitts (Bags): iLvl 27 to 33" |
| Hub hero chip "opened Bags", no place for Blink (new player) | Not reproduced: on the home hub (before the Trade Hall wakes) the chip only shows the Hearthkeeper's line (`KINDS=chip node tools/smallfixshots.cjs kid-ember-l9.json`, 320 and 430: the line shows, the Bags stay shut). Her line now says where new skills are: "New skills sit on your bar. Your hero page opens after your next delve." (14 words) |
| Loot toast "Tin R... to bags" cut behind a draft (small phone) | Left open: the draft covers the field by design; the toast's name is cut by its 320 px width |
| Casual lost 27 s finding room 3 (arrow down-left, corridor up-left) | Left open: not re-run on that seed (needs waycheck/arrowfollow on the casual's run) |

## Batch 16 step 5zj (panel 5zf, 20 Dec 2026, N2): the Kindled Dead fire names itself

Three testers (casual, survivors fan, co-op duo) lost a big chunk to "Kindled Dead!" and could not say what it was: the float named the Omen, not the fire circle a tough foe leaves where it dies. Words open to Steve's veto. Check: `npx vite build && node tools/firecirclecheck.cjs <out>` (main d2b65f3 6 FAIL, branch ALL PASS) and `tests/fire-circle-5zj.test.ts`.

| Where | Was | Now |
|---|---|---|
| Float over the hero when the fire hits (big hit, burst, drain or killing blow) | "Kindled Dead!" | "Fire Circle!" (the mark's blow, `OMENS.kindledDead.hit`) |
| Loss screen blow | "Felled by Kindled Dead (an Omen)" | "Felled by Fire Circle (an Omen)" (any Omen mark with its own name says "(an Omen)" when it fits one 320 px line) |
| Omen chip tip, run banner, hub, loss lesson (the Omen's text) | "...leave a fire circle where they die." | "...leave a Fire Circle where they die.", so the tip ties the hit's name to the Omen |

The hit is still put down to the Omen (`lastHurtBy` "Kindled Dead", "what hurt most" and the loss lesson unchanged). "Fire Circle" is the Omen's own plain words ("leave a fire circle"), not a new coined name.

## Batch 16 step 5ze (panel 5z, 20 Dec 2026, N1/N2): the panel's small things, one PR

Each a fix or a reason; words and layout calls are open to Steve's veto. Check: `npx vite build && node tools/smallthings5ze.cjs <out>` (main 4 FAIL, branch ALL PASS) and `tests/small-5ze.test.ts`.

| Found | Fix or reason |
|---|---|
| Two fork signs print over each other: "Easy doorard door" (min-maxer, mm-015-d3-doors) | Cause: each sign slid in from the screen edge it would run off on its own, so with both doors off one side they landed on the same spot. The second sign now stands beside the first (or above it when the screen has no room), 2D and 3D (`client/overlap5ze.ts` placeBeside) |
| Hero drawn on top of the boss in melee (new player, kid) | Cause: your hero always drew over every foe (depth 6 vs 4), so standing in a boss put you on her chest. Against a boss your hero now sorts by feet, as 3D does: behind her when your feet are above hers, and then she fades to 0.55 so you still see yourself; in front of her you draw over her as before. No sim change (heroes can still stand in a boss) |
| Bot name tags stack (casual, survivors fan, co-op duo) | The names already stacked apart from each other, but sat on your own green arrow (survivors fan sf-014: "the tags stack on my hero"). 2D names now step up past the arrow too, as 3D's do. Damage numbers still float over a name while they rise (reason: moving names out of every number would make them jitter) |
| Hub embers 3 -> 95 after a loss that said "Kept 12 embers" (survivors fan) | Traced: the run finished the Kilnstopper set, which pays 80 embers (COLLECTION_TUNING.setEmbers); 3 + 12 + 80 = 95. The short end line said only "Kilnstopper set found". It now reads "+80 embers: Kilnstopper set found", just before the carried line |
| "Felled by a lone flame" names nothing (survivors fan) | Cousin Fork's flare (a gold vent nobody stood in) is named "Empty Vent Flare", as her tip says "Someone in each gold vent": "Felled by Empty Vent Flare", and the big-hit float "Empty Vent Flare!" |
| Victory "You carried home 45 embers. Bring more." (new player) | "You carried home 45 embers. The Forge turns them into stronger gear." Keeper's "Bring more." stays |
| Heat line came after the bar moved 8 -> 29 (new player) | A saved hero's first delve says the resource line first, before the move line, with the bar at 0-1 (it waited for 10 on the bar, after the move line) |
| "Banked Heart" / "Phoenix Feather" chips (veteran, small phone, casual) | One first-sight line the first time a gear-power chip shows: "Phoenix Feather (from your gear): Once per run, rise again with half health." (its tap tip's words) |
| "Boss: 3 revive" (casual) | "3 boss revives left" ("Boss revive used" unchanged), and a tap says what a boss revive is |
| "Win Key +22 here for better gear": what is a Win Key? (min-maxer) | "Win at Key +22 here: better gear" |
| Driver: `cast` picked a draft card silently (4 of 8 testers) | `tools/playdriver.cjs` `cast` refuses while a Spark draft is open and names the cards (tap one by name); `look` drops a button note older than 5 game seconds |

## Batch 16 step 5y (panel 5t, 20 Dec 2026, N3): the panel's small things, one PR

Each a fix or a reason; words and layout calls are open to Steve's veto. Check: `npx vite build && node tools/smallthings5y.cjs <out>` (main 4 FAIL, branch ALL PASS).

| Found | Fix or reason |
|---|---|
| The fork's two doors were "unlabelled brown arches" (min-maxer, mm-010-doors) | Cause: the door signs hid while any room was awake, and with every room a fight the room before the fork always is one, so a hand player fought beside bare arches. The signs now stand through that fight (dimmed to 0.7); the big "Two doors: pick one" line still waits for a quiet room. 3D draws the same sign objects (drawLabels3d keeps their alpha), so it had the same gap and gets the same fix; this container has no 3D to shoot it |
| At 320 the coach tip box covers the lower-left floor (small phone) | On portrait phones at most 360 x 700 the corner tip is see-through (background 0.6, text shadow) and 12 px (13 px with Large text): 139x144 to 139x121 px at 320x568 |
| Hub plates 30 px tall (small phone, from `look`) | Reason, no change: `look` measured the visible box. Each plate's tap area (`.town-plate::before`) is 51 px tall at 320x568, measured with elementFromPoint, on main too |
| "Weekly Cache: pick yours in Wick" has no button (co-op duo) | The line names the place: "Weekly Cache pick: Notice Board" (34-character end line limit); the Notice Board plate in Wick already says "pick N". No button: the end footer stays three actions |
| "Equip upgrade" gone after Main menu (casual) | Cause: the Forge plate's "+N" (itemScore gain, e.g. +46 beside the end screen's "gear +0.5") lost to a fresh browser's "New", so the Forge said "New". Now the plate says "Equip" with "Better gear to wear", outranking "New" like Upgrade/Refire; a tap opens the bags as before |
| "Bot Bulwark" reads as a placeholder (co-op duo, survivors fan) | Design call: a bot keeps its class as its name (the party rows have no other class tag), but its Long Hall seat reads like a player's: the class, then "Bot · Tank" (its role) |

## Batch 16 step 5n (panel 20 Dec 2026, N3): the small things

Each of the panel's small things got a fix or a reason; words are open to Steve's veto. Check: `node tools/smallthings5n.cjs <out>` (main fails tip, ding and names) and `tests/small-things-5n.test.ts`.

| Found | Fix or reason |
|---|---|
| Run level 2 "Stronger cards" and no Spark (co-op duo, veteran) | Reason, checked: in every place (Kiln, Foundry, Ashvents, Flue, Hoard, Smeltery, Pressworks, Crucible) a run level comes when a room is cleared, and its draft opens that tick (test). "Stronger cards" shows only after you take a capstone Spark, so level 2's Spark was taken. Fix: that banner now says "Took Conflagration" over "Stronger cards: more ... cards to pick from" (`capstoneBanner`) |
| Run level tip 4 lines (kid) | "Run level: your level for this run only, not your hero's. Each level brings a Spark once the fight ends. Starts at 1 every delve." 3 lines at 320 px (main: 5) |
| "Back to level 1 next delve" odd (new player) | "Run level starts over each delve" (`RUN_LEVEL_RESET`) |
| First Quench tap after the pause only closes it (new player) | Reason, reproduced: the test driver keeps the game frozen between commands, so a `tap` queued the press (kept 350 ms) and no game time ran before it lapsed. A player's game isn't frozen. The driver's `tap` now runs 250 ms of game time in a delve (old driver: 0 interrupts, new: 1) |
| Goal arrow points the straight line (new player) | Reason, checked: `tools/arrowfollow.ts` walks the arrow from every corridor spot on the opening's map to each next room: 3,908 of 3,908 arrive, and the arrow bends off the straight line at 1,504 of them (it follows the path). Pointing back down a corridor means that corridor leads to a side room |
| "Cleared!" at 0:00 in delve 2 (kid) | Fix: the last delve's ding kept its `.show` class while the HUD was hidden, and the animation played again when the HUD came back (any last ding). `showRun` clears it |
| Forge's empty lower half (co-op duo) | Fix: a Forge line under the bag on phones: "Upgrade your head to iLvl 7" with its cost (opens the piece), or "Next: ..., 13 embers (you have 11)" |
| Trade Hall Health 491 vs the delve's 565 (co-op duo) | Reason, checked: the same file starts its Flue delve at 565, and the Hero tab says 565 before; the run equipped new loot (ring, hands), the run's end max was 503 and the Hero tab after said 503. The sheet shows what you wear now |
| Bags compare: no per-stat difference (min-maxer) | Fix: "If you equip it: +2.5% damage · -12 health ..." under the worn piece (`statSwap`) |
| Which stat Temper rerolls (min-maxer) | Fix: "Temper rerolls Power (+22.6% damage), its weakest bonus stat." on the card and the button's tip (`temperTarget`, the same pick `temperItem` makes) |
| Ally name tags over the hero in 2D (casual, survivors fan) | Fix: an ally's name over your own hero fades back (0.3), as it already did over a foe's bar |

## Batch 16 step 5q (panel 20 Dec 2026, N2): the last unread words

Each word the 5o panel still couldn't read got a word change, a line or a reason; words are open to Steve's veto. Check: `node tools/words5qshots.cjs <out>` (goal line, Omens line out of a fight, F tag and pop at 320x568 and 430x932) and `tests/words-5q.test.ts`.

| Found | Fix or reason |
|---|---|
| "Door guard: 3 rooms on" read by nobody without its tip (new player, kid, small phone, casual, min-maxer; "what guards what door?") | The line counts to the boss, which everyone knows: "4 rooms to the boss", "1 room to the boss", "Boss after this room" (in the guard's room), then "The boss door is open" (`guardLine`). The door guard keeps its name on the Map, its gold mark and the tap: "Rooms still to walk before the boss. The last one holds the door guard: win its fight and the boss door opens." The guard's room is always the last one before the door, so the count is true |
| Omen icon row unread (small phone, veteran, min-maxer, survivors fan); the "tap the chip" line came mid-fight | The line now comes out of a fight too, as a delve starts (walking a Halls map): "The icons under your health are Omens: this delve's foe tricks. Tap them to read each one." A word under every icon does not fit 7 icons at 320 px; the chip says "Omens" from 5e |
| Heat for a first-timer: "is more good or bad?" (new player, kid read it as a meter that hurts when full) | The opening's first cast line: "Heat is your skill fuel. It builds as you fight: tap to spend it." The word line for a saved hero: "Heat is fuel for your skills: more is better. ..." The bar keeps "skills spend it" (13e; "fuels skills" before it did no better) |
| Quench / Stuns / Interrupted, three words for one thing (co-op duo, kid) | One verb, Quench, the word 54 room banners already use. Every F button's tag says "Quench" (was "Stops cast" or "Stuns"); the Emberwright's button is named Quench, so its tag stays "Stops cast". The pop says "Quenched!" (was "Interrupted!"); the first-cast line says "Hush is your Quench: tap it while a foe's blue bar fills ..."; the coach pulse "Tap to Quench that cast!". "Stunned" on a foe frame stays: it is the foe's state after any stun (Rim Smash, Charge too) |
| "Cracking version" (small phone) | The short-phone boss banner title reads like the Omens' "Foe trick: Warded" beside it: "Trick: Cracking" (`bossTrickTitle`; no longer than the old one, so `tools/tauntfit.cjs` and `tools/shorttips.cjs` still pass at 320). Taller phones keep "Aunt Ebb · Surging version" with the boss's name |
| "CASTS: STOP ITS BLUE BAR" when no blue bar was up (kid) | The caster's frame line names the verb, not a bar that may not be showing: "Casts: Quench it mid-cast" |

## Batch 16 step 5x (panel 5t, 20 Dec 2026, N2): silent buttons, mixed tips, last words

Design calls, words open to Steve's veto. Check: `tests/words-5x.test.ts`; `tools/playdriver.cjs look` now reports `run.lastButtonNote` (why the last press couldn't fire).

| Panel finding | Change |
|---|---|
| A tap that can't fire says nothing: Combustion at low Heat (veteran), a skill on cooldown (new player, co-op duo) | A press that won't fire inside the 350 ms queue floats a word on its own tile for 1.4 s with a small shake (`client/abnote.ts`, `UI.abNote`): "Needs 70 Heat" (the class's own resource word), "Ready in 5 s". The short global cooldown says nothing (it passes inside the queue) |
| Quench with nothing to stop just went on cooldown (kid, twice) | Same note: "No cast to stop" (it then threw its small bolt and kept half its cooldown; step 5zu made a miss a 1 s lockout with no bolt). Not said for a Lumen, Bulwark or Slagbinder in a party, whose F is a group tool then |
| "Your attack fires on its own" vs "Stand still to shoot. You glow." (kid, survivors fan, both Emberwright) | A ranged hero (PLANT: Emberwright, Lumen, Slagbinder) shoots only while standing, so its lines say so: move line "Drag anywhere to move. Stop, and your attack fires on its own."; opening hound line "Stand and your attack fires on its own. Hounds bite up close: Roll away."; plant tip "Stand still to shoot: your attack fires only while you stop. You glow when it does." Melee heroes keep the old lines |
| Embers on the end screen, "is that money?" (new player, kid) | "+45 embers for the Forge" / "Kept 6 embers for the Forge" (were "+45 embers home" / "Kept your 6 embers"), the Weekly Cache's own words |
| Resolve (casual); Heat "is more good?" before 80 (new player) | The resource bar answers a tap with the coach's fuel line ("... is fuel for your skills: more is better ...", the Emberwright's adds "From 80, your fire hits twice as hard"). The Emberwright's bar wears a bright notch at 80 where Overheat starts. Bar words unchanged ("skills spend it"; "fuels skills" did no better, 13e) |
| SPENT on a party row (co-op duo) | "Passed": the Flue's verb ("pass it on"); the row's tap tip unchanged |
| Stored dmg / Ward (co-op duo), Warded (small phone, veteran): each answers a tap since 5l, nobody tapped | One first-sight line each the first time it shows in a fight (coach WORD_LINES stored / ward / warded): "Stored dmg: healing past full health is saved, and your basic attacks spend it as extra damage." / "Ward: a shield on you. The number is how much damage it takes before your health does." / "Warded: this foe has a shield. Break the shield first, then its health drops." |
| Banked Heart's "+N" read as part of it (min-maxer, veteran) | The folded-chips chip reads "+N more" |

## Batch 16 step 5zt (panel 5zr, 20 Dec 2026, N2): text that lingered over the fight

Check: `npx vite build && node tools/linger5zt.cjs <outDir>` (320x568, Large text; main 4 FAIL, this step ALL PASS). Layout and timings open to Steve's veto.

| Finding (tester) | Cause | Change |
|---|---|---|
| Run level tip open 12 s over the Urn Warden's bar (kid) | A press held past 380 ms opens the tip by the long-press path, which swallows the tap; only the tap set the 6 s close, so nothing closed it until the next touch (reproduced with the play driver) | Every run HUD tip closes on its own after 6 s however it opened (client/tips.ts HUD_TIP_MS; the Omen chip keeps its 4-12 s by list length) |
| "Frozen Locket to bags" toast under the Omens line at 320 (small phone) | On phones the coach's corner line and the loot toasts share the bottom corner by the stick, every size | While a line shows in that corner the toasts stand just above it (body.coachLift), and drop back when it goes |
| "Visitors" banner fading under the foe bar at 320 (small phone) | Proven no overlap: the banner starts 8 px under the foe frame at 320 Large text, opacity 1 (sp-017 shows it whole); sp-009 caught its 0.35 s fade-out | No change |
| Hint boxes stay after use, "Shielded" with no shield (min-maxer) | Word lines show 6 s; a roll's guard lasts a fraction of a second | Design call: a word line whose thing is over or used (shield gone, Ward gone, skill cast for the Heat line, Quench pressed for its line, no longer Planted) closes once it has been up 3 s (coach WORD_MIN / WORD_DONE) |
| "Ground Pound!" faint behind the orange arrow (new player) | The arrow is the door guard's gold chevron, a page element over the canvas, pointing down at the Crock while the hero stood beside it; "faint" was the name's last 0.1 s of fade (look 1.5 s after the 1.6 s name) | A hit name that would touch the guard chevron or the way-on arrow moves to the nearest clear spot just above (or, with no room under the top HUD, below) it, apart from other names still up (2D) |

## Batch 16 step 5zu (panel 5zr, 20 Dec 2026, N2): small things

Design calls and words open to Steve's veto. Checks: `tests/smallthings-5zu.test.ts`; probes in project files horders/design/batch16-step5zu/.

| Finding (tester) | Cause | Change |
|---|---|---|
| Quench with nothing to stop still takes its ~4.6 s cooldown (survivors fan, kid, veteran) | A miss kept half the cooldown (10 s / 2) and threw a 30-damage bolt no tester noticed | Design call: a miss is a 1 s lockout (`QUENCH_MISS_CD`), so a tap a beat early can go again before the cast lands. The bolt is gone: on a 1 s lockout it would let a ranged hero shoot on the move (STRICT plant, Steve 14 Dec). Bots never press it with nothing to stop, so no balance number moves |
| "Fire Circle!" for 114 in a cleared room with no circle (co-op duo), 786 -> 621 between rooms (veteran), 256 -> 209 right after a draft (survivors fan) | Kindled Dead: the room's last tough foe leaves its 1.1 s circle, the clear opens the Spark draft at once (the run pauses under the cards), and the circle lands after the pick. Probe (bot, Kiln t3, seeds 1, 2, 5, 6, Kindled Dead on): every circle from a room's last kills landed after a draft with 0 foes alive (13 of 13) | A cleared room is safe: its Omen fire circles go out on the clear (`World.douseOmenFire`, Halls clear and arena clear). Same probe: 0 circles land after a draft; fight hits unchanged |
| Spare Wick's max-health drop seen only on the end screen when `auto` picked it (veteran 986 -> 872, small phone 259 -> 220) | A hand pick shows the card ("Your health is 15% lower") and, since 5zp, a 2.4 s "Max health a → b: Spare Wick" over the hero. `auto` is the play driver's autopilot (no player has it) at up to 4x, which ran the float past before `look` | The Relic's pick-up line now carries it ("Spare Wick · Max health 986 → 872"), and `look` reports `run.maxHpNote` for 10 game s |
| Long Night's "brightest light" not findable at 320 colour-blind (small phone, solo) | Solo there is no spot: the only light is your own coal, which walks with you (`World.warmthAt` reads heroes' coals). The hit is 60% of max health x (1 - your coal) wherever you stand | Solo line: "It can't be stopped. The brighter your coal, the less it takes" (the boss tip already says "keep your coal bright for the Long Night"). The party line is unchanged: there, the lights are other heroes' rings, drawn with a solid edge |
| "Overheat!" over the hero read as trouble, "Heat" meant nothing (kid, new player) | It is trouble: full Heat scorches the Emberwright for 4% of max health. The Heat line said "more is better" and nothing said what full does | The Heat line adds "full, it burns you". The first Overheat scorch says once (coach WORD_LINES overheat): "Overheat: your Heat hit full and burned you. Tap Flame Wave to spend Heat before the bar fills." (the hero's own Q name) |
| Empty party start room and 5-6 s corridors (casual, kid) | Measured (bot, `walk.ts`): first room wakes 3.9-4.4 s in at Ashvents t9 with bots, 4.2-4.8 s in a solo Kiln t2; walks between rooms 3-9 s. The entrance has no pack by design (Halls, Steve 24 Nov) | Not changed here: moving the start or shortening corridors moves every seeded run (matrix, gates, baselines), so it is not a small thing. New row 5zw |
| Driver `look` kept last run's `lastButtonNote` with a negative secondsAgo | The scene object outlives a run and its note fields were never reset | Reset with the run's other fields in `GameScene.create`; the driver also skips a note from the future |

## Batch 16 step 5zzd (panel 5zza, 21 Dec 2026, N2): Key words and small things

Words and design calls open to Steve's veto. Checks: `tests/smallthings-5zzd.test.ts`, `tests/cbwords.test.ts`, and `node tools/smallthings5zzd.cjs <out>` after `npx vite build` (main 10 FAIL, branch ALL PASS).

| Finding (tester) | Cause | Change |
|---|---|---|
| "Key -1 to +64" on a loss, then the next Key was +65 again (min-maxer, veteran) | The end screen showed the Key's own move (`keyTo`); the floor (`KEYS.floorGap` 3 under the best Key won anywhere, `keyLevelOf`) lifts it back | The run result carries `keyNext` (the Key the next delve is played at) and `keyFloorBest`. A loss the floor holds reads "Fell at 0:09 · Key stays +65"; More says "(Keys stay within 3 of your best, +68)"; no down sound. The Key sheet's ladder says "▬ stays +65 on a loss (within 3 of your best)" when that is true |
| Key sheet "Loot here: up to iLvl 69", while every win gave a 101 piece (veteran, min-maxer) | `keyLootTop` is the run drops' top; L7b's first chest piece is made `KEYS.lootOver` over a worn piece | Past the caps: "Loot here: up to iLvl 69, and each win's first chest piece comes 1 iLvl over a piece you wear." |
| Chest "Your trinket goes up" (veteran) | winflow's slot words said trinket | "amulet", as item cards and the progress line say |
| End screen "Your Taster's Ring took a better copy: iLvl 44 to 69" about a ring in the Bags (min-maxer) | The More line didn't look at what is worn | "Your spare Taster's Ring took a better copy…" when the raised one isn't worn (the chest has said spare since 5zz part 2) |
| Chest "8 more from the chest" vs end screen Loot "2 items" (min-maxer) | The chest counted Treasure copies (they go into a held Treasure or break down) as pieces | "Also in your Bags: 1 more from the chest. 6 copies of Treasures you hold" |
| "Your closest try here yet" on a 0:09 loss with no damage dealt (min-maxer) | A first try at a Key level is always "closest", even at 0 | The line needs a try that got somewhere (cleared a fight or hurt the boss) |
| Key chip gone on the Pressworks with no word; Delve then started a plain delve (veteran, min-maxer) | Keys are solo places only, played alone | A dim, dashed "No Key here" chip; its sheet names the solo places (or says leave the party) |
| Bags with ~600 tiles, no way to find the new pieces (min-maxer) | New pieces were marked but sorted by score among the rest | New pieces first in the bag grid, under "New since your last look: N, first below (gold mark)" |
| "Fight 4 of 4" at the opening's boss after "3 rooms to the boss" read as an extra fight (new player) | Right count (3 rooms + boss), read as a fourth room | The boss's own fight says "Boss fight" (`fightWord`) |
| Blink came at level 2 and was never explained before delve 2's draft (new player) | The bar's "New" tag shows only in the run; the delve opened on a draft | The first draft after a new skill says once: "New skill on your bar: Blink. Teleport where you are moving, leaving fire behind." |
| Colour-blind on: lines say "red mark" over pink rings (small phone) | The palette changes, the words didn't | With the colour-blind palette, page text naming a red mark/ring/line/lane/circle (and "Red on the floor", "the red!") says pink (client/cbwords.ts, one pass over the page's text) |
| Colour-blind: rarity only by colour in the 320 loot list (small phone) | The short-phone loot row keeps only the iLvl | With colour-blind on, the rarity word shows beside the iLvl |
| 320 Large text: "Go deeper, or see mor" cut at the right edge (small phone) | Large text's 18 px beat the 320 rule; the buttons don't wrap | Under 360 wide the two ways may wrap, 16 px with Large text |
| "Split Flame 4s: step off your red mark, away f…" cut at the right (survivors fan, 430) | The mark chip never wrapped | The mark's how-to chip wraps inside the chip row |
| 320 Large text: "Snuffer Hunt!" under the boss frame and the fight banner (small phone) | 2D call-outs float where they are made | A 2D call-out under the top HUD / foe frame drops just under it, and one under the fight banner steps below it (above, with no room) |
| 320 Large text: loot toasts over the skill tiles and through the Spark draft (small phone) | Large text zooms toasts 1.18 past their width cap; nothing hid them for the draft | The cap is divided by the zoom; toasts wait while the draft is up |
| 320 Large text: "Bags & / Forge" on two lines, half under an open gear sheet (small phone) | A five-figure purse pill took the title's room | The title stays one line, 21 px under 360 wide |
| Not changed | | Taster deaths on delve 2 (measured in 5zz part 2: 0/20 for avg/casual/novice, drive-style play); kid's driver "Paused" box (tooling); red-tinted hero in a telegraph (not in this row) |

## Batch 16 step 5zzj (panel 5zze, 22 Dec 2026, N2): one message at a time in a fight

Steve, 22 Dec: "We need to keep the ui tight and the focus on the screen if possible, it's hard to not overcrowd it." 7 of 8 testers called the fight crowded. Design calls below are open to Steve's veto. Checks: `tests/onemsg-5zzj.test.ts`, and `npx vite build && node tools/onemsg5zzj.cjs <out>` (430x932 and 320x568; main 25 FAIL, branch ALL PASS). It samples every frame of a fight and counts the banner, a big mid-screen order, the coach line and the boss-order chips.

| Finding (tester) | Change |
|---|---|
| Two or three texts at once: tip box, banner, chip, mid-screen line (7 of 8) | In a fight only the most pressing one shows (`client/onemsg.ts`): the opening's freeze, a mid-screen order ("Get to the green!"), a warning, a Roll or Quench line, a boss-order chip, any other banner, any other coach line. A room or stage banner waits up to 6 s for its turn, then goes; a warning doesn't wait, it would be stale. "Quenched!" still pops beside a message, as the one word |
| The tip box in the corner is what to take off (min-maxer, survivors fan, small phone) | No tip box in a fight. A tip whose moment comes in a fight is said after it, at most 2 between two fights; one cut short by a fight comes back. The opening's own lines stay: that is the tutorial |
| Beginner tips on a hero with 372 delves (veteran) | From 10 delves with that hero (`PAST_RUNS`) no beginner lines (Heat, Omens, Quench, red, gold, stand still, Parry, Shielded, Overheat) and no "Drag to move" steps. Lines for things that first turn up later (gear powers, Ward, stored damage, set bonuses) still show once |
| Bot name tags (casual) | In a fight a bot has no name over its head, 2D and 3D; its class ring and the party rows say who it is. Co-op friends keep theirs |
| "Cracked" twice (new player) | Said once, by the warning line. The Fury step's and Split Flame's names no longer float over the boss as well: the same line names them |
| The big middle room banner (kid) | One line on every phone, with the short tip a small phone already had. The full text is in the pause menu's Recent messages |
| Two boss orders at once (casual: "Vents open" and "Split Flame") | One order chip at a time: where to stand now, then what is on you, then the gold circles, which the floor marks as well |
| "Two doors: pick one" stayed up into the fight and hid the room's banner (seen in the check) | It goes when the fight starts, and so does a chip's tip left open (small phone, sp-011) |

Not counted as messages: marks on the floor ("Stand here 3.1"), names over foes, damage numbers, the foe frame's own line.

## Batch 16 step 5zzk (22 Dec 2026): the 5zze panel's small things

Check: `npm run build && node tools/smallthings5zzk.cjs <out>` (main 18 FAIL, branch ALL PASS, under a minute) and tests/smallthings-5zzk.test.ts. Words are open to Steve's veto. Nothing here adds a line to the fight screen: each word replaces one or goes where a number already floats.

| Finding (tester) | Change |
|---|---|
| Party rows jump ~23 px when a cast bar shows, so a tap aims at the wrong friend (co-op duo) | On portrait phones the rows leave the cast bar's room under a foe frame, and in one fight only ever move down |
| An aimed heal at a full friend, or one out of reach, says nothing (co-op duo) | The friend's row floats "Full health" or "Too far" where "+84" would; the row stays aimed |
| "Back to town" cut at 320 with Large text (small phone) | Under 360 px wide, beside "Try tier N", it says "Town" |
| "Red ground" and "Red hits dodged" with Colour-blind on (small phone) | They say pink (client/cbwords.ts) |
| "Two doors" over the open Map (new player); over the hero at 320x568 (5zzf's check) | The open Map hides it, and it waits for the map to close; on a short phone it goes up under the chips |
| A gear chip under the Map button (veteran) | A chip ends in "..." at the row's end; its tap still says the whole line |
| A cleared side room doesn't count, and nothing says so (casual) | "Bonus cleared!", and the rooms line's tip says a side room is a bonus |
| "Use the key" starts the delve (both Key testers) | "Start Key +46" |
| What crit over 100% does (min-maxer) | The Crit tile says "Past 100% adds nothing": every hit already crits (World.critChance) |
| Phoenix Feather's rise unseen in a party (survivors fan) | "You rise again!" mid-screen with the pick-up's ring, in place of the slim banner |
| "MOOD" (3 testers) | "Twist", the word its tip uses |
| "Refire ring: 237 of 855 embers" (both Key testers) | "Ring to iLvl 48: 237 of 855 embers" |
| "Temper rerolls Power" (kid) | "Temper swaps Power (+x), its weakest bonus stat, for a random other one" |
| "Crock!" names the foe, not the attack (4 testers) | A plain swing floats "Crock's swing!"; named attacks keep their names |
| 3D: the Ashvents' entrance vents wash out the whole party (5zzf's check) | The jets, fume and stacks dim while your hero is beside them (`VENT_FADE`, client/hd2d/landmarks.ts) and draw before the heroes. Near-white pixels round the party 37% -> 11%, no extra draw |

Crit cards past 100% crit were left for their own step, built the same day (PR #1538): drafts stop offering them there, except a last rank, which adds the Maxed +5% damage.

## Batch 16 step 5zzn (panel 5zzl, 22 Dec 2026, N1 and N2): the win screen names the best thing you won

All 3 party testers: the chest said "The helm you wear is better. Also in your Bags: 1 found on foes" while the better Epic was that find, already on them (2) or waiting under More (1). Which piece leads, and the words, are design calls open to Steve's veto. No loot rule changed. Checks: `tests/winflow.test.ts`, and `npx vite build && node tools/bestfind5zzn.cjs <out>` (430x932 and 320x568; main fails, branch ALL PASS; `LARGE=1` for Large text).

| Finding | Change |
|---|---|
| The chest showed its own piece even when you won't wear it | The chest's own piece still leads when it is a Treasure or one for you. When it is neither, the best find that is for you rises instead: one ready to wear, or one the run already put on. Its kind line says "found on a foe" |
| A better find went unnamed when another piece led | It is named under it: "Also on you: The Sweep's Ring (Epic ring)" or "Better than yours: Cousin Fork's Hood (Epic helm)", and the Wear button is there too ("Wear the helm" when it isn't the piece shown) |
| "In your Bags" counted pieces already worn | It counts only new pieces that are neither worn nor named |
| "You are wearing it: iLvl 45" didn't say it was an upgrade | "You are wearing it: iLvl 30 to 45"; with a lower item level, "stronger stats, iLvl 47 to 45" |
| Max health fell 565 to 427 from a ring worn mid-run, with no word (co-op duo) | "Max health 565 to 427", the Hero tab's own numbers, when the pieces the run put on lowered it (`RunRewards.wornHp`). Said in the ring's own line when another piece leads |
| Room for it on small phones | A short phone drops the piece's flavour line when these lines show; landscape, and Large text on a short phone, also leave time/slain/damage to More when there is a Wear button |

Order kept on purpose: a Treasure from the chest leads even when you won't wear it (it is the rarest thing in the game and goes in the Journal); the find for you is then the line under it.

## Batch 16 step 5zzm (22 Dec 2026, N1 and N2): 3D boss rooms, see yourself and see the boss

Check: `npm run build && node tools/bossroomcheck.cjs <out>` (`PLACES=flue,crucible,smeltery` for a part). It walks your hero over 145 spots in each of the 12 boss rooms, finds the ones with scenery in front, and reads off the picture that at least half the figure shows. Before: hidden at 6 spots at the Flue, 8 at the Crucible, 3 at the Smeltery. Now: none in any room.

| Finding (5zzl panel) | Cause | Change |
|---|---|---|
| The Flue's chimney hid the hero for 3.6 s (co-op duo) | The boss room's quiet-motion ticks were called without the hero's spot, so `flueStackHides` never ran there; it did on the map | They get it (renderer.ts `life`). The chimney's foot, the Crucible's pot, the Smeltery's legs, the Ashvents' stacks, pillars and standing stones open a dithered window over your hero when they stand in front of it (client/hd2d/seethrough.ts), in map rooms too |
| Every friend had your green glow at the feet (3 testers) | One colour for every hero's ring | Green is yours alone; a friend's ring is a dim pale steel (`FRIEND_RING`) |
| The Kiln Mother and Cousin Fork melt into the floor (4 testers) | Free-pack bosses had no edge at all | Design call: every boss has a thin line of warm firelight with a dark line outside it (`BOSS_LINE`). A red line was tried and was lost on the Kiln's brick |

Draws at 320x568 with four heroes at the six group and raid bosses measured: 72 at most (bar 96), at most 1 more than before. New standing scenery a hero can walk behind should go through `seeThrough()`.

## Batch 16 step 5zzq (22 Dec 2026): small phone and small things from the 5zzl panel

Check: `npx vite build && node tools/smallphone5zzq.cjs <out>` (2D, about a minute; main fails every row below, branch ALL PASS) and tests/smallphone-5zzq.test.ts. Words and layout are open to Steve's veto. Nothing here adds a line to the fight screen.

| Finding (tester) | Change |
|---|---|
| 320 px: the tier row is below the fold of the delve chooser and nothing says so (small phone) | On a phone held upright the tiers are one more row of the picker ("Tier", like "Solo" and "Raid"). It stays at the sheet's bottom edge until you scroll to its own place, for every hero and text size. The "Difficulty / Tier 4 · 1 Omen" heading over it goes: the Delve button says the tier and the Omens chip the count |
| "125" printed over "Ground Pound!" (small phone) | A number that would land on a hit name steps to the nearest clear spot above or below it, never under the foe frame. 2D only: 3D already stacks its numbers |
| "Wanderer's ..." and "Combustion ..." beside the Map button (small phone; both Key testers at 430) | Between fights a chip may take two lines; if that is still too narrow, "Omens" gives up its word (its icons stay). A chip that still can't show its words whole is left off until the Map button goes |
| "Cut... Heal!", "Bul..." in the party rows (co-op duo) | A row with "Heal!", "Low", "Pressed" or a Decree on it grows to fit the name and the word; the others stay thin |
| Cinder Mark: "keep adds out of it", then "step off the red mark!" (kid) | One order, in the warning and in the chip after it: "Step off the red mark" (in a party "Step off your red mark, away from allies"). Same for every boss's spread mark (`spreadLine`, client/downline.ts) |
| Down, the screen said only "Reviving 53%" (survivors fan) | Once the down banner has gone, or while a warning holds it back, one chip says "Felled by Mirror Ward" until you are up. It takes the place of the other chips |

## Batch 16 step 5zzz (22 Dec 2026): fewer words and numbers on your hero

Checks: `npm run build && node tools/heroclear5zzz.cjs <out>` (2D and 3D, 430x932 and 320x568 with Large text; `KINDS=crowd,join,ward,restless,quench`, `VIEWS=`, `SIZES=`; about 40 s; main fails every kind, branch ALL PASS) and `tests/heroclear-5zzz.test.ts`. Drawing only: the sim is untouched. Everything here is open to Steve's veto; the design calls are marked (call). Nothing adds a line to the fight screen.

| Finding (5zzw panel, all 3 testers lost their hero in the second room) | Change |
|---|---|
| "Warded!" on the hero and under the numbers | (call) No word floats up. The bubble (2D), the pale end of the foe's bar and the frame's word say it. A small foe with no bar of its own shows a small one while its shield lasts |
| Damage numbers piled on the hero and on each other | (call) Hits on one foe within 0.3 s are one number, their sum. Numbers keep clear of each other, foes' names, hit names, the buttons and your hero. The biggest take their spots first; one with no clear spot within 90 px of its hit is left off |
| Foe names across the hero ("Cinderveil, Split Pot") and under a hit's name | (call) A name that only brushes your figure steps beside it (24 px at most). Any other, or one under a hit's name, is left off; the foe's bar stays |
| A hit's name on the hero in 3D | It goes over your head when there is room |
| "The Banked Queen grows restless!" under "Cracked!" (3D, 320) | (call) A HUD line under the one-message rule. It shows only when nothing else speaks and never waits, as her move lands 1.5 s later; it goes as the move lands. In 3D, floating words now keep off the banner and the top bars, as in 2D |
| "No cast to stop" over the button's "Stops cast" | The note takes the tag's place for its 1.4 s |

## Batch 16 step 5zzt (22 Dec 2026): no words on top of words

Check: `npm run build && node tools/textover5zzt.cjs <out>` (2D and 3D, 430x932 and 320x568 with Large text; `VIEWS=`, `SIZES=` and `KINDS=` split it up, about a minute for one view and size). Main fails every row below at one of the sizes or more, the branch passes all. Words and places are open to Steve's veto. Nothing here adds a line to the fight screen.

| Finding (5zzr panel) | Change |
|---|---|
| "Two doors: pick one" over "Took Conflagration" (small phone) | A banner waits while a big mid-screen order is up, between fights as in one, and has its turn after (`Hud.oneMessage`) |
| "You rise again!" over the foe's bar (small phone) | The mid-screen pop keeps clear of the foe frame, the route line, a banner and the party frames, and is placed again every tick, as a cast bar can open under it (`Hud.placePop`). On a short phone in a party it stands beside the frames in smaller words. Hit names step off it, and out from under the party frames, in 2D and 3D |
| A boss's warning over "RESOLVE" (casual) | In a party the warning stands on the action bar's real top edge. At 320 with Large text its words shrink to stay on two lines, clear of the party frames |
| "RESOLVE skills spen..." at 100 (casual) | "RESOLVE skill fuel", the words Momentum already used (`heatBarLine`) |
| "Fire Screen" cut to "creen" by the party rows (casual) | A foe's name slides out to the right of the frames when that keeps it by its foe; where it can't, or would land on another name, only the bar shows. 2D and 3D |
| The Dimhorn under the Heat bar at 320 (small phone) | While it makes its Dark Call, the phone camera keeps it clear of the bars, before the foe in the frame (`bossInView`). At 320 the bars covered all of it in 2D and half in 3D; now 0% in the 12 spots measured. Other foes that are neither in the frame nor calling can still pass under the buttons: the camera can't follow everyone |
| Resume and Quit run cut off on a long pause sheet (min-maxer) | On a phone held upright and on big screens the two buttons stay at the bottom of the screen while the sheet scrolls behind them. A phone on its side already has Resume at the top |

## Batch 16 step 5zzo (22 Dec 2026): nothing important under the bars and buttons

Check: `npm run build && node tools/bossclear5zzo.cjs <out>` (2D and 3D, 430x932 and 320x568; `VIEWS=`, `SIZES=` and `KINDS=` split it up). It stands a boss, a Crock and a "Stand here" circle at 8 bearings round your hero, 110 to 220 away, and measures how much of each the bars cover. Open to Steve's veto.

3D, looked at first: at 430 it was mostly fine (a boss at most 20% off the side). At 320x568 it was as bad as 2D: the boss camera switched itself off there, because it wanted 120 px between the bars and had 109. Your hero's feet stood on the buttons and a boss was up to half covered.

| Finding (tester) | Change |
|---|---|
| Cousin Fork under Heat and the buttons (survivors fan) | In a fight the phone's camera slides to keep the boss's whole body, head to feet, between the bars, at every size. What can't clear the buttons going up slides left of them (`bossInView`, client/GameScene.ts) |
| The Crock behind the health bar (kid) | The same for the tough foe the target frame shows, within 340 of you (`WATCH.reach`) |
| "Stand here" half under Rim Smash (casual) | The same for the nearest gold circle and its words. Your hero comes first, then the boss, then the circle |
| "HEAT fire hits x2!" struck out by its own bar (3 testers) | The words stand clear of the bar and its white-hot frame, on a dark strip. On portrait phones the action bar is about 4 px taller for it |
| Take off the Omens row (3 testers) | No Omens chip in a fight. It shows between fights, and pause lists the Omens at any time |
| Take off the line that repeats the cast bar (casual) | On phones, when the cast bar names the attack, the warning says only what to do ("Spread out: ..."). "Fire Rings" says nothing more when the cast bar already says to tap Quench |

Measured, most of a body covered: at 430, 0% in every spot in both views. At 320, at most 3%, except something straight above you, which can still go part under the foe frame (3D: a boss 35% at 220 away, a Crock 0%; 2D: 65%). The written reason: that phone has about 180 px between its bars, a boss a cast away and your hero need more, and your hero comes first. In 25 s of a real Cousin Fork fight in 2D, he was over a third covered in 10 to 21% of frames at 430 (now under 1% in every run), and 28 to 31% at 320 (now 3 to 19%, by how the fight goes). A phone on its side only slides sideways.

## Batch 16 step 5zzs (22 Dec 2026): say it while you hold an ember

Checks: `npm run build && node tools/embercarry5zzs.cjs <out>` (2D and 3D, 430x932 and 320x568 with Large text, Kiln and Coldmarrow; `VIEWS=`, `SIZES=`, `PLACES=` split it up; main fails, branch ALL PASS) and `tests/ember-line-5zzs.test.ts`. Words are open to Steve's veto.

| Finding (5zzr panel, small phone) | Cause | Change |
|---|---|---|
| Stood by Rimehounds for about 20 s with an ember in hand, dealing nothing, and never knew why | Only the start banner's second sentence said the attack is off, and phones drop it: at 430 as well as at 320 | For as long as you hold an ember, one chip under your health says "Holding ember: basic attack off. Follow the gold line". It takes the other chips' place, so the fight screen gets no extra line. While something more pressing speaks (a warning, a mid-screen order) it keeps only "Holding ember: basic attack off". A tap says what still works |
| "I never knew which ring was the gold one" | In the Coldmarrow your own light is a gold ring too | The line from you to the brazier is thicker and brighter, and the chip points at the line, not the ring |
| Felled by hound swings, told "Red ground lands where it shows" | The loss tip looked at red marks missed all run, not at the last blow | A death to a plain swing says "Rimehound's swings: step back or roll as it winds up." Hazards and Omens keep their own tips; other deaths are unchanged |

## Batch 16 step 5zzv (22 Dec 2026): small things from the 5zzr panel, and 5zzu's words

Checks: `npm run build && node tools/smallthings5zzv.cjs <out>` (`KINDS=under,nums,tile,refire,loss,twist,lit`, `VIEWS=2d,3d`, `DIST=` split it up; main fails each kind, branch ALL PASS) and `tests/smallthings-5zzv.test.ts`. Words are open to Steve's veto, and so are the design calls marked (call).

| Finding (tester) | Cause | Change |
|---|---|---|
| A red circle outlives the room, 133 to 69 health (survivors fan) | Proven by replaying 63 clears: a cast that ends lets go of its marks, so Twice Fired's second Ground Pound landed after the Crock died. Dead foes' Blooms, vents and a Vengeful burst did the same | (call) Every mark goes out when a room is cleared (`douseMarks`, sim/world.ts) |
| Omens tip on a delve that has only a Twist | One tip served both | A Twist has its own tip |
| A lost delve's loot list doesn't say if a piece beats yours | Only the won screen said it | Each row that beats yours is tagged "Better", and the heading says how many do |
| "+136 embers" with no label (a Key delve) | It ran into the loot line | "The Key paid +136 embers", as its own note |
| Hero tab gear tiles answer only to a hold | They weren't buttons | A tap opens the piece's card, a second tap closes it |
| "Stand still to shoot" against "Roll away" (kid) | Two lines, two orders | "Stand still to shoot. If a hound gets close, Roll, then stand again." for a ranged hero; the tip says the same |
| The Crock hidden under your hero (kid) | Foes may stand on your spot | (call) A foe on your spot is drawn up to 28 px to the side. Where it really stands, and what it hits, don't change. Clear of your hero: Crock 75% (main 44-45%), hound 57% (main 0%). Bosses keep their spot: your hero already fades behind them |
| Damage numbers over your own hero (3 testers) | They rose from the foe, across you | (call) A number that would cross your hero moves beside it (main: over the hero in 391 of 422 frames) |
| Refire leads with crit at 228.7% (5zzu, both Key testers) | The line listed every stat it raised | Once every hit crits, crit is left out. A piece that would gain only crit says "nothing more, every hit already crits". The item score still counts it: that is 5zzu's numbers |
| "Combustion is lit!" never showed (opening check, once) | Fire Rings starting on the same tick cleared the banner queue. Replayed on main's real HUD | It now follows the Fire Rings warning (`warnFirst`, client/GameScene.ts) |

Not changed, with the reason: the small phone met the "stand still" tip only after a death, because tips wait for the fight's end on purpose (5zzj).

## Batch 16 step 5zzx (22 Dec 2026): where the hearth is, and how long is left

Checks: `npm run build && node tools/jobroom5zzx.cjs <out>` (2D and 3D, 430x932 and 320x568 with Large text; `VIEWS=`, `SIZES=`, `JOBS=hearth,ember,seals`, `DIST=` split it up; main fails, branch ALL PASS) and `tests/hearth-line-5zzx.test.ts`. Words are open to Steve's veto, and so are the design calls marked (call).

| Finding (5zzw panel, small phone) | Cause | Change |
|---|---|---|
| "No timer anywhere" in Hold the hearth | The banner says 25 s once and goes; the clock is a ring on the floor at the brazier, off screen at 320 | For as long as the job runs one chip under your health says "Hold the hearth: 18 s". It takes the other chips' place, so the screen gets no extra line. (call) It isn't an order while the fire burns: as one it would hush the room's own banner |
| The clock stops when the fire is out, and nothing says so | Only a word that floats up once | The chip says "Fire out! Stand by it: 18 s", or "Clear the foe at it" while one stands there (the fire can't be lit again until it's gone). Then it is an order. The bowl gets the gold stand-here ring |
| 0:03 to 0:53 in the wrong place, taking the ring round their own hero for the hearth | Nothing pointed at the brazier | While the hearth is out of sight (off screen, or under the foe frame, the buttons or a banner) the gold room arrow points at it with the tag "Hearth". Foes' edge arrows are small, red and have no word |
| The banner said "brazier" for what its title calls the hearth, and didn't say that the fire burns without you | Words | "Its fire must burn for 25 s. Stop the foes that run to it." (at 320 with Large text, the first sentence) |
| The other two job rooms, looked at the same way | At both sizes the next ember or seal could be off screen with nothing pointing to it; seals never move, so the foes' arrows leave them out | The same arrow: "Ember" to the nearest loose one while your hands are empty, "Seal" to the nearest one still up, only while none is in sight. (call) No extra chip: a seal's time is on its cast bar |

## Batch 16 step 5zzza (22 Dec 2026): small things from the 5zzw panel

Checks: `npm run build && node tools/smallthings5zzza.cjs <out>` (`KINDS=ward,pain,mark,key,heat`, `VIEWS=2d,3d`, `DIST=` split it up; main fails each kind, branch ALL PASS) and `tests/smallthings-5zzza.test.ts`. Words are open to Steve's veto, and so is the design call marked (call).

| Finding (tester) | Cause | Change |
|---|---|---|
| "Warded: this foe has a shield" in an empty corridor (casual, veteran) | Tips wait for the fight's end (5zzj), and by then the shield is gone | The tip is gone. While the shield is up the foe's frame says "Break its shield" (was "Warded" / "Shield up"); its job line steps aside then, unless it is casting. A tap on the words still explains them |
| A named foe's bar went from 55% to 70% with no reason (casual) | Shared Pain: the mechanism gives that jump exactly in a test (55% to 70%), and the tester's numbers fit it (9156 to 11628 of 16641, +14.9%, while it was being hit). That run itself was not replayed | Its heal floats "Shared Pain +15%" in place of a bare number, for 2 s, once for foes standing together |
| "Key +40 again" after losing at +41 (veteran) | A lost lower Key steps down one, on purpose | "Down to Key +40"; after a win that climbs, "On to Key +44"; "again" only for the same Key |
| Your green rim round the red mark you must leave read as safe (casual) | On purpose since batch 6, to tell your mark from three others | (call) Yours has a solid line in the danger colour; friends' marks have only the dashed rim. Green is left for you, friends and safe ground. The Glarewell's gold Brand, which you carry, keeps the green |
| "1 copy of Treasures you hold" (small phone) | One phrase for one and many | "1 copy of a Treasure you already have" / "3 copies of Treasures you already have" |
| "Needs 30 Heat" doesn't say what builds Heat (small phone) | The coach's line on it waits for the fight's end | For 2.5 s after such a tap the bar's own small words read "hits build it" (every class's basic attack feeds its bar). The coach's line now says so for every class, not only the Emberwright |

## Batch 16 step 5zzzi (23 Dec 2026): how many embers are left, and what to do about the pack

Checks: `npm run build && JOBS=ember node tools/jobroom5zzx.cjs <out>` (2D and 3D, 430x932 and 320x568 with Large text; main fails, branch ALL PASS) and `tests/ember-line-5zzzi.test.ts`. Words are open to Steve's veto, and so are the design calls marked (call).

| Finding (5zzzb panel, small phone) | Cause | Change |
|---|---|---|
| No count of the embers left | It floated up once as each went in | For as long as the job runs one chip under your health counts them: "Embers: 4 left". It takes the other chips' place, as the hearth's clock does |
| Seven Rimehounds, basic attack off, 34 of 259 health left | The first ember lay on the way in: every hero held it 0.6 s after the pack woke, and it can't be put down but in the ring | (call) That ember lies half a room's radius to the side (`EMBER_SPOTS.doorSide`), so taking it is a choice. No foe, hit or count changed |
| "I expected to be told how to fight back" | The chip said only what is off | Holding: "Embers: 4 left. Skills and Roll only, follow the gold line". Empty-handed with 3 or more of the room's foes up: "Embers: 4 left. Fight first, then carry". The room's banner starts with "Fight first" too |
| "Needs 30 Heat" and "hits build it" with no hits to give | The bar's word didn't know about the ember | With an ember in hand it says "hands full" |

Measured (Coldmarrow t4, tools/heroes/hero-t4.json, casual bot, ember job forced, 40 seeds; health lost in the room, median). The probe is project file horders/design/batch16-5zzzi/emberroom.ts.

| | Before | After |
|---|---|---|
| Fights first, then carries | 23%, first ember at 0.6 s with 7 foes up | 12%, first ember at 4.1 s with 2 up |
| Carries with the pack up, as the tester did | 44%, under 20% health in 10 of 40 rooms | 43%, 9 of 40 |

The tester's own map (seed 4), before: 77% lost, lowest 23%. Hold the hearth in the same room costs 2%. Fighting first at Foundry t4 goes from 29% to 22%, at Glarewell t4 from 50% to 29% (30 seeds each).

The gate's baseline is refreshed for the Coldmarrow: with its 6 seeds the Emberwright's boss median fell under 60 s (62 to 56 s). At 40 seeds it is 65 to 64 s, with wins 40 to 39. The Kiln, Foundry and Glarewell pass on main's baseline.

## Batch 17 step 11e (23 Dec 2026): words for this hero, now

Checks: `npx vite build && node tools/herowords17s11e.cjs <out>` (`KINDS=call,ebb,mirror,armor`, `CLS=`, `SIZES=`, `DIST=` split it up; 430x932, and 320x568 with Large text; main fails each kind, branch ALL PASS), `node tools/shorttips.cjs`, `node tools/tauntfit.cjs` and `tests/herowords-11e.test.ts`. Words only: no number or rule changed. **Every word here is open to Steve's veto.**

| Where | Was | Now |
|---|---|---|
| Anvilfall, Stamp and Ladle Pour, on you | "Tanks: Anvil Skin or Cooling Shell now. Healers: heal them" (every class) | "It's on you: Anvil Skin now" (the skill on your own bar that softens it, only while it is ready: Anvil Skin, Cooling Shell, Muster, Canopy or Gather). None ready: "It's on you: stay near your healer", or "It's on you: a huge hit" with no healer up |
| The same, on a friend | the same | Healer: "It's on Bulwark: heal them" (Ladle Pour: "heal the burn off them"). A cover skill ready: "It's on Bulwark: Cooling Shell beside them". A tank who can take the boss back: "take him back". Everyone else: "keep hitting him" |
| Choir of Iron | "The whole party is hit. Healers: get ready" | Healer: "It hits everyone: heal the party". Others: "It hits everyone: stay near your healer" |
| The Iron Uncle's brief, to a tank | "Stay behind your tank." | "Turn him away from your party." |
| Grandmother Slag's brief | "Heal the tank's burn first." (still the healer's) | Tank: "Hold her, and dodge the red lanes." Damage: "Hit her, and dodge the red lanes." |
| The Colossus's brief, to a tank | "Hit his back, not his plate." | "Keep his plated front on you." |
| Stage lines in the Hammerdeep, Crucible and Smeltery | "Healers, ...", "Tank: take him back" to everyone | Each hero gets only its own part |
| Mirror Ward, a room's line | "Quench Mirror Ward." | "Quench, or hits bounce back." The full tip: "or your own hits hurt you" |
| Mirror Ward up, on the foe's frame | "Mirrored" | "Returns your hits" |
| Your own hit comes back | "Mirror Ward!" | "Your hits came back!" A loss to it says "Mirror Ward sends your own hits back. Quench it, or step away until it ends." |
| Dowager Bellows | "Kite her over the vents", "Temper x3", "Temper boiled off!" | "Lead her over the vents", "Armor x3" (a tap says each stack makes your hits 15% weaker and steam boils it off), "Armor boiled off!" The Forge's Temper keeps its name |
| Blue rings (Crawler, Smoker, Skim Pot) | "Drag the ring away." | "Lead foes out of blue rings." A ring never moves: it drops where you stand and heals foes inside, so the old order could not be done |
| The Ebb | "Get on a raft: the water keeps them off until it stops." | "Get on a raft: the water hurts you. Foes can't climb on" |
| Wrackline room lines | "Stand mid-raft.", "Wait on a raft." | "Water hurts: stand mid-raft.", "Water hurts: wait on a raft." |

Shorter fight names on the smallest phones, so the lines fit: "Warden, Hounds", "Warden and Kettle", "Warden, Ballast", "Screen, Clinkers", "The Bollards".

## Batch 17 step 11n (23 Dec 2026): words at the raid bosses

Checks: `npx vite build && node tools/raidwords17s11n.cjs <out>` (`KINDS=brief,wheel,quench,lid`, `CLS=`, `SIZES=`, `DIST=` split it up; 430x932, and 320x568 with Large text; main fails each kind, branch ALL PASS), `node tools/tauntfit.cjs` (now fits the one-role lines too) and `tests/raidwords-11n.test.ts`. Words only: no number or rule changed. **Every word here is open to Steve's veto.**

| Where | Was | Now | Why |
|---|---|---|---|
| Uncle Glut's opening line, all three versions | "Stand on each hot coal as it lands.", "He breathes in: walk away.", "Quench his Gorge or he eats you." | "Quench his Gorge, or he heals." with your own skill's name ("Shield Toss his Gorge, ..."). Lumen: "Heal your tank: he bites hard." Slagbinder: "Hit him, and step off red marks." | Coals and breath are his last phase, whose banner tells them. Gorge heals him; it is Swallow that eats you. A Lumen or Slagbinder can't stop a boss in a party |
| Grandmother Slag's, all versions | "Pit fills: stand on islands.", "Pit overflows: get close."; tank "Hold her, and dodge the red lanes."; damage "Hit her, and dodge the red lanes." | Healer "Heal the tank's burn first."; tank "Hold her and her Slaglings."; damage "Slaglings first, then her." | Pit and lanes start in phase 2; Slaglings come from the start |
| The Colossus's, all versions | "His plate moves: find his back.", "He turns: walk round behind him." | "Hit his back, not his plate."; tank "Keep his plated front on you." | Both moves start in phase 2, whose banner tells them |
| The Furnace Regent's, all versions (same fault, not in the row) | "Summons: get close.", "Tithe: share the gold ring." | "Walk the Decree to an ally." | The same |
| The Wheel's call | "He is turning on someone. Get out of his front" | Tank: "He turns on a friend, then back to you" (or ", not on you" when he isn't on you). Others: "He may turn on you: step out of the red" | He never picks a tank |
| The Wheel phase's banner | "He turns on whoever hurts him most." + tank "Take him back with Shield Toss", others "Get out of his front" | Tank: "He turns on whoever hurts him most, never on you. Hold him: he turns back". Others: "If he turns on you, step out of the red. He picks whoever hurts him most" | He was never taken: he turns back to his target by himself. A small phone shows the first sentence |
| A friend stops a cast (every party fight) | "Quenched!" | "Cutwick Quenched!" Yours is still "Quenched!" | The name is in the big word, as that is all that shows beside a banner |
| Loose Lid's card | "... but boils over 30 s sooner." | "... but starts hitting harder 30 s sooner." | The boss's plate says "Hits harder in 25 s" |
| Sand Glass's card, and the tier 5 rule Early Boil (same clock) | "The boss boils over 30 s later, but hits you 15% harder until it does.", "Bosses boil over 15 seconds sooner." | "The boss starts hitting harder 30 s later, but its hits on you are 15% stronger until then.", "Bosses start hitting harder 15 seconds sooner." | The same |

Left alone: "No cast to stop" coming up just after a friend stopped the cast (thread "Fix the new panel's small finds").

## Batch 17 step 7 (22 Dec 2026): the last four small leftovers in a run on a phone

Checks: `npm run build && node tools/leftovers17s7.cjs <out>` (`KINDS=doors,arrow,foe,loot`, `VIEWS=2d,3d`, `SIZES=`, `DIST=` split it up; 430x932, and 320x568 with Large text; main fails each kind, branch ALL PASS) and `tests/underbar.test.ts`. Drawing only. The design calls marked (call) are open to Steve's veto.

| Finding | Cause, replayed on main | Change |
|---|---|---|
| Door labels half under the Roll button at 320 (small phone, 5zzr) | Not while you choose: walking on through one door, both signs fall behind you into the buttons' corner, and the other door's sign is slid in from the screen's edge onto them | (call) A sign that would print under the buttons or off the screen's bottom is left off. In the room before the doors nothing changes |
| The way-on arrow over the Omens icons (casual, 5zzr) | The arrow kept below the buff chips and the Map button, not the Omens icons beside them | It keeps below those too |
| A foe behind the buttons that is neither in the foe frame nor casting (5zzt) | The camera watches only the frame's foe, a Dimhorn's call and a gold circle; edge marks count a foe behind the buttons as on screen | (call) The camera also keeps the nearest other tough foe clear, after all of those; your hero's own room comes first, so on a 320 phone in 2D one 250 or more away can still go behind. Any foe behind the buttons gets the red edge mark at the buttons' edge, pointing in at it (one a side, gold rim for a tough one; client/underbar.ts) |
| A loot line cut behind a Spark pick at 320 (small phone) | No longer cut: since 5zzd it hides while the pick is up. But its 4.5 s ran on, so a drop that came with the pick was gone unread | The time the pick is up doesn't count: the line shows once you have picked |

## Batch 17 step 11b (23 Dec 2026): a party's banner stays on a small phone's screen

Check: `npm run build && node tools/partybanner17s11b.cjs <out>` (about a minute; `SIZES=`, `TEXT=normal,large`, `DIST=` split it up). It shows 237 banners (every fight's, every boss version's, and every plainly written banner and warning in client/GameScene.ts) in a party at 320, 375, 390 and 430 wide, normal and Large text, with the foe frame up, without it, and with it coming up mid-banner. Main fails about half of them at 320 and 375; branch ALL PASS. Drawing only.

| Finding (tester) | Cause, replayed on main | Change |
|---|---|---|
| "The Solder Pot  Br" ran off a 320 screen in a party (Hammerdeep) | On a short phone the banner moves beside the party frames, but kept the whole screen's width there, so its words were fitted to room it didn't have | It is as wide as the room beside the frames and its words are fitted to that: the name, then the line under it, a little closer to the edges. Fitted again when the foe frame comes or goes while it is up |

Seen, not changed: at 320 with Large text a boss's two-line warning reaches up to 25 px into the last party frame, as on main.

## Batch 17 step 11f (23 Dec 2026): small leftovers from the five hand-played places

Check: `npm run build && node tools/leftovers17s11f.cjs <out>` (about a minute a view; `VIEWS=2d,3d`, `SIZES=`, `KINDS=death,ebb,maxhp,names`, `DIST=`). Main fails every kind in 2D at 320 and 430 wide; branch ALL PASS in 2D and 3D. Drawing and words only: no pick, foe or number changed. Words open to Steve's veto.

| Finding (tester) | Cause | Change |
|---|---|---|
| "Heavy Draught: stand in the gold circle!" and "Dowager Bellows" still up over her death line (Foundry) | The gold ring outlives her in the sim, and the route tag still counted her as the fight to win | Once the boss has fallen no order chip shows and the route tag goes |
| "The Ebb! Get on a raft" over a cleared room, 3 of 3 rooms (Wrackline) | A warning stayed until its own time was up. The water's clock also stops mid-way when a room clears (3 of 36 clears in a bot probe), so foam and lit rafts could stay too | A warning goes with the last fight that is on, in every place; between fights the water lies still |
| "Max health 245 → 234" after a card had made it 275 (Foundry) | Two picks in a row happen between two steps of the game, so the line compared with the number before both. A Relic's own event was wiped the same way: its pick-up line never showed for a hand pick, and the line had no "why" | "Max health 275 → 234: Spare Wick". A Relic with no health cost shows its name as its pick-up line; one with a cost is said once, in the max-health line |
| "Red Iron!" cut by the buttons at 320 (Hammerdeep) | In 2D only damage numbers kept off the buttons | On phones a hit's name or a call that would print there slides to their left, or goes just above them. In 3D, which already did that, a call by the side edge is now whole |
| "The higher the iLvl, the stronger" over a worn Rare iLvl 4 that beat an Uncommon iLvl 6 (Foundry) | True within one rarity only: a Rare has 2 bonus stats, an Uncommon 1 | "iLvl is item level: higher means bigger stats. A rarer piece has more stats, so it can beat a higher iLvl." |

### Are 10 Sparks and a Relic in a 2:40 Pressworks run too many? (design, answer for Steve)

**Recommendation: leave the number of picks as it is.** Nothing was changed. The tester's 10 is the top end, not the usual run.

Bot runs at the door tiers, 16 seeds a row, main path only (`average` hands; `casual` picks the same number):

| Place, tier | Sparks a run (lowest to highest) | Relic | From tough foes' chests | Most cards in a row |
|---|---|---|---|---|
| Pressworks 10 | 6.1 (4-7) | 1 | 2.1 | 3.3 |
| Hammerdeep 6 | 6.1 (4-7) | 1 | 2.1 | 3.3 |
| Ashvents 9 | 5.4 (4-7) | 1 | 1.4 | 2.6 |

- Where they come from: 2 at the entrance, 1 a room, and 1 from each tough foe's chest (the Hand Press and its like). The bots never enter a side room; the tester's log includes one, which pays a Spark for the room and one for each tough foe in it. So the extra picks were earned by an optional fight.
- One tester said "too many". Of the four who played the other places (4 to 6 stops), two called it right, one a bit many and one slightly too many.
- What was tried: only the first chest in a room gives a Spark. It takes the Pressworks from 6.1 to 5.6 and the longest row from 3.3 to 2.9 cards. Wins of 16: average 15 to 14, casual 4 to 2, too few runs to call either a change. It buys little and costs power in the place step 2 has just made fairer.
- What to do if another tester says it: treat the row of cards before the boss, not the count. The door guard's room gives up to 4 Sparks and then the Relic. Paying a side room's tough foes in embers instead of Sparks would cut the top end and leave the main path, and its balance, alone.

## Batch 17 step 11c (23 Dec 2026): whose turn it is, on Cousin Stamp's plate

Checks: `npm run build && node tools/plateturn17s11c.cjs <out>` (`VIEWS=2d,3d`, `SIZES=`, `DIST=` split it up; 430x932, and 320x568 with Large text; the plate at 48 spots a size and view; main fails all 48 in each, branch ALL PASS) and `tests/plateword.test.ts`. Drawing only. Words, and the design calls marked (call), are open to Steve's veto.

| Finding (Pressworks testers, step 11) | Cause | Change |
|---|---|---|
| 3 of 11 Downstrokes had no word of whose turn at first look | The banner and the chip that say it give way to "Cracked!" and stage banners (one message at a time) | The plate says it itself for its whole count, so nothing can push it aside. The other messages keep their order |
| "Stand here 3.0" reads the same on your turn and a friend's | One label for every gold circle | "Your turn! 3.0", larger and gold; "Cutwick's turn 3.0", smaller and pale, also while you are Pressed; "Stay out 3.0" when you are Pressed and nobody could be called. Other gold circles still say "Stand here" |
| Twice the plate lay under the boss's bar or the party list | The arrow for it came only while nobody stood on it, and in 2D it didn't count the party list or the buttons | While the plate's middle is off screen or behind the boss's bar, party list or buttons, an arrow points at it with the words beside it: gold for you, pale for a friend. The words step clear of those and of the banner. (call) An ally's edge arrow that would print on them is left off |
| "One hero who is not Pressed stands under the plate", and no plate in view | Not reproduced: in 114 simulated Downstrokes (6 seeds) every call had its plate and a name | The banner is left out if there is no plate |

## Batch 16 step 5zzzj (23 Dec 2026): a boss that splits doesn't look healed

Check: `npm run build && node tools/splitbar5zzzj.cjs <out>` (`SIZES=`, `DIST=`; 430x932, and 320x568 with Large text, 2D, under a minute; main fails four of its seven lines, branch ALL PASS), and `tests/ysmeretv2.test.ts`. Drawing only: her health, damage and moves are as they were. The design call (call) is open to Steve's veto.

| Finding (casual, 5zzzb panel) | Cause | Change |
|---|---|---|
| Cousin Fork's bar fell to 59%, then read 81% under "Next at 80%" again: "she healed" | When she splits at half health, her two flames share a new pool, and the bar showed that pool from full | (call) The bar carries on: it goes on down from about 50%, and "Next at 40%: Flame Bridge" stays where it was. The frame still says "Two flames · one health". `World.bossShare` |
| "81% left" after a loss to her flames, and in the closest try | The same new pool | Both use the share her bar showed. A closest try saved before this keeps its old number until it is beaten |

The other way, announcing a second full bar, was not taken: it needs one more message in the busiest second of the fight, and the bar would still jump up for anyone who missed it. The flames hold 1.6 times what she had left (as before), so each hit now moves the bar less after the split than before it.

## Batch 16 step 5zzzh (23 Dec 2026): one set of words on your hero at a boss

Checks: `npm run build && node tools/bosswords5zzzh.cjs <out>` (`KINDS=names,pain,coal`, `VIEWS=2d,3d`, `SIZES=`, `DIST=` split it up; 430x932, and 320x568 with Large text; about 30 s; main fails every kind, branch ALL PASS) and `tests/heroline-5zzzh.test.ts`. Drawing and words only: the sim is untouched. Words, and the design calls marked (call), are open to Steve's veto.

| Finding (5zzzb panel) | Cause, replayed on main | Change |
|---|---|---|
| "Cinder Mark!", "Long Night!" and "Being Frozen!" on the hero at once (small phone; seen in 2D, the same in 3D) | Each new hit's name floated a line above the last, up to three at once | (call) One name at a time. The newest takes the place of the one up; a lighter hit waits 0.8 s after a worse one. The blow that fells you always speaks. This replaces 5zp's stacking |
| Two heals over them, side by side | Heals joined only within half a second and 60 units of each other | (call) Your hero has one heal number: a heal soon after joins it, a later one replaces it |
| All of it on the hero | At 320 a boss's two-line warning leaves about 30 px over your head, and the words were pushed down onto you | A hit's name and a heal stand over your head if there is room, else beside you, clear of the banner, buttons and each other |
| "Shared Pain +15%" once per foe healed, on top of itself (small phone; the veteran would take it off) | Only foes standing together shared one | (call) Once a death, over the healed foe nearest you. Two deaths within 0.8 s say it once |
| "The brighter your coal, the less it takes": the tester never found a coal | The line named neither the light round you nor what feeds it | Solo: "Your coal, the light round you, holds it off. Kill Snuffers to widen it", "... Walk over embers to widen it" when embers lie on the floor, or "... The wider, the less it takes" when there is nothing to do. Snuff, solo: "Quench it, or the light round you shrinks" |

Not changed: "Being Frozen!" still doesn't say what to do about it.

## Batch 16 step 5zzzp (23 Dec 2026): fewer words round the hero in a fight

Checks: `npm run build && node tools/herowords5zzzp.cjs <out>` (`KINDS=words,banner,pain`, `VIEWS=2d,3d`, `SIZES=`, `DIST=` split it up; 430x932, and 320x568 with Large text; about 40 s; main fails words and pain everywhere and banner at 320, branch ALL PASS), `tests/heroline-5zzzh.test.ts` and `tools/partybanner17s11b.cjs` (237 banners). Drawing and words only: the sim is untouched. The design calls, marked (call), are open to Steve's veto.

**What may speak where, in a fight on a portrait phone (call).** Near your hero: one line of words at a time, the name of the hit you took or a call-out of your own ("Parry!"), besides numbers. Everything else speaks from the space the top HUD already takes.

| Finding (5zzzm panel) | Cause, replayed on main | Change |
|---|---|---|
| "The Long Night!" covers the boss and the hero at 320 (small phone; the same in 3D) | A short phone has no room above the buttons, so banners stood under the foe frame, on the fight. All five of the banners tried landed on the boss | (call) While a foe's frame is up, a banner or warning takes the frame's own place, over the chips and the foe's name. Her health bar and cast bar stay in sight |
| "Tinderback falls!" and "Ember set · 2 left" over a hit's name on the hero | The big word stands mid-screen, where your hero is, and knew nothing of the hit's name | (call) In a fight the big word takes the same place at the top. It waits up to 3 s behind a banner or an order. Between fights ("Cleared!") it stays mid-screen |
| Call-outs join the pile ("Parry!" with a hit's name) | 5zzzh's one-name rule covered hit names only | (call) The newest word near you replaces the last; a hit's name keeps its place for 0.8 s |
| "Shared Pain +15%": none of three knew what it means | The Omen's name says neither who was healed nor that it was a heal | (call) It no longer floats. Healed foes flash a green ring, and the frame of a healed foe says "Healed 15%" beside the bar that jumped. The Omen's icon still explains it between fights |

Seen, not changed: at some sizes a long banner (2 to 46 of the 684 shown, in a party) also covers the foe's health bar while it shows, never its cast bar. At 430 with Large text 42 of 684 don't fit in the frame and stand under it, as on main.

## Batch 16 step 5zzzq (23 Dec 2026): Cousin Fork, one thing to do at a time

Checks: `npx tsx tools/forkasks.ts` (what is up at once, by bot parties; `CLASSES=`, `SEEDS=`, `TIER=`, `VERBOSE=1`), `npm run build && node tools/forkcalm5zzzq.cjs <out>` (the real build in 3D at 430x932, and 320x568 with Large text; about 1 min; main fails turns and words, branch ALL PASS), `tests/fork-turns-5zzzq.test.ts`, `tests/hurtrecap.test.ts`. The calls and words are open to Steve's veto.

**Counted first.** Ashvents t9, bot parties at average skill. Main: 30 runs (five leads, seeds 1-6). Now: 20 runs (five leads, seeds 1-4). Looked at in 3D: the pile is as real there as in 2D (Third Tine's three lanes, Split Flame's circle and Flame Bridge in one picture).

| | Main | Now |
|---|---|---|
| Two or more of her moves up at once | 23% of her fight | 2%, all of it a flame nobody stands by |
| Most at once in a run | 3 to 5 | 1, or 2 with a flame left alone |
| After she splits: nothing / one / two or more | 29 / 41 / 30% | 32 / 66 / 3% |
| Won | 16 of 30 | 17 of 20 |
| Her fight, median of wins | 73 s | 71 s |

| Finding (5zzzm panel, casual) | Cause | Change |
|---|---|---|
| Two flames, gold rings, red circles, a fire trail and advice at once | Nine moves on nine clocks; only her leap waited for the others | (call) Her moves take turns (`World.forkTurn`): one at a time, half a second between, the longest-waiting next. A new Fury move goes first. Rolling Vents no longer lets Scatter Embers in |
| Gold rings all fight | Each flame wore a loud "stand here" ring even with a hero by it | (call) With a hero there the ring is thin and faint. Left alone it still turns red and beats |
| No answer known to Fork Leap, Fork Fire or Bellow Slam | Those three, Third Tine, Flame Bridge and Tine Lash never said one. Scatter Embers said its line every time | (call) Each move says its answer once a fight (`client/forkwords.ts`), and once more after it takes a big hit out of you (not Bellow Slam: it always lands on its tank) |
| "Hurt most by Cousin Fork (82%)" names no attack | Health lost was kept by foe only, and her floor fire had no name | "Hurt most by Cousin Fork (82%, worst: Scatter Embers)", for every foe with named attacks, unless plain swings took more. The hit name and "Felled by" now say "Tine Lash", not "Cousin Fork" |

**Numbers moved.** Turns alone made her too soft: a Bulwark who stood still won 7 of 8 at t9 (main 1 of 8). So a single blow hits harder at t7-11 and t13 (`ENTRY_BOSS.ashvents`; t9 0.85 -> 1.1), and parties with an Emberwright meet about 6-9% less of her health at t7-9 and t11, where fights had grown to 80-99 s. The merge gate passes on the old baseline (Lumen's party 4 of 6, 70 s).

**Watch.** She is still easier than on main for a weak player: with a bot party at t9 (seeds 1-8) the casual wins 7 (main 2) and the one who stands still 6 (main 1), now with 9 downs in 8 fights. Raising hits further cost average parties their wins (1.2 at t9: 8 of 12). A few cells sit just outside 60-90 s on 4 to 6 seeds (t7 and t10 Cutwick 57 s, t10 Lumen 95 s).

## Batch 16 step 5zzzk (23 Dec 2026): fewer card stops

Checks: `npx tsx tools/cardstops.ts` (screens and stops a run, by place and class), `npm run build && node tools/carddeal5zzzk.cjs <out>` (320x568 with Large text and 430x932) `node tools/coopdeal5zzzk.cjs <out>` (host and guest over a real party link) and `tests/card-deal-5zzzk.test.ts`. The calls and words are open to Steve's veto.

**What the count said** (the gate's cells, average bot, main path, 8 seeds each). The number of picks isn't what bunches: every card was its own screen, and up to four came one after another. Class makes no difference on the runs that reach the boss; the place does.

| Place | Card screens a run, before -> after | Longest row, before -> after | Before the first fight |
|---|---|---|---|
| Kiln | 6.3 -> 4.8 | 3 -> 2 | 1 -> 1 |
| Foundry | 4.8 -> 4.8 | 2 -> 2 | 1 -> 1 |
| Glarewell, Coldmarrow, Wrackline | 5.8 -> 4.8 | 2 -> 2 | 2 -> 1 |
| Hammerdeep, Pressworks | 7.1 -> 4.0 | 4 -> 2 | 2 -> 1 |
| Ashvents | 6.5 -> 4.0 | 3 -> 2 | 2 -> 1 |
| Raids | 6.0 -> 4.0 | 4 -> 2 | 1 -> 1 |

(Runs that reach the boss; ones that end in a room see fewer.) A side room, which the bots don't enter, adds one screen.

**The calls**

- **Two Sparks waiting are one screen: "Catch two Sparks".** Three cards, take two. They stay where they are; the one taken reads "Taken · again for rank 2" and can be taken again while it has a rank left. One set of cards to read, not two.
- **A fight's second chest gives its Spark with no card.** It raises a plain Spark you hold ("Chest: Heavy Lob, rank 2"), or gives a new plain one if none can go up. The first chest still adds a pick. So a fight leaves at most one screen of Sparks and the Relic.
- **Kept: one card before the first swing.** The casual asked for none. The entrance Spark is what makes the first room play like this run's build, and paying it later puts one more pick in the row after the first fight. Only holding the second one back was tried (Coldmarrow and Wrackline, 160 runs: 138 -> 136 wins). If the next panel still minds the one screen, that is the thing to try next.
- **Boss Rush is unchanged** (its picks at a door are the mode's own beat), and so is a deal of one.

**In a party.** Each hero has their own three cards and takes two; whoever is done first waits for the rest, whose cards don't move. The two-browser check found one bug: a guest's quick double tap reached the host as two picks, so the second Spark was chosen unseen. A guest now sends one pick, then waits for the host's answer.

**Tried and dropped**

- Every chest, and the second entrance Spark, raising a random held Spark: rows were as short, but boss fights ran up to twice as long (Coldmarrow Emberwright 59 -> 162 s), because random ranks are worth much less than picked ones.
- Two from a deal without taking the same card again: the Kiln Emberwright won 65 of 92, not 72, because she could no longer stack a Spark. With it, 72 of 92.

**Power.** Main against this change on the cells the six-seed gate flagged:

- Average hands, seeds 7-20 or 7-22: solo cells 102 -> 104 of 112 wins, group places, raids and the Kiln Duskblade 91 -> 88 of 112. Boss medians mostly within 10 s (Hammerdeep Bulwark +11).
- Casual hands, seeds 1-16: Foundry 3, Glarewell 4, Ashvents 9 and Pressworks 10 with an Emberwright and a Bulwark, 54 -> 53 of 128. Pressworks Emberwright was the one drop (5 -> 1 of 16); on 48 seeds it is 8 -> 4, and Lumen on 32 is 11 -> 11. Too few wins to call; if a tester finds it harder, start there.

The gate's baseline is refreshed: every run draws different cards now, so six seeds move a lot in both directions (193 -> 189 wins).

## Batch 16 step 5zzzr (23 Dec 2026): the last room pays one card screen

Checks: `npx tsx tools/cardstops.ts`, `npm run build && node tools/lastroom5zzzr.cjs <out>` (320x568 with Large text and 430x932), `node tools/coopdeal5zzzk.cjs <out>` and `tests/last-room-5zzzr.test.ts`. The calls are open to Steve's veto.

All three testers of 5zzzm named one spot: after the last room, a Spark screen and then "Pick a power for this delve" straight behind it. "One stop too many", "drags".

**The call: the door guard pays the power alone.** Nothing is lost; its level and Spark come earlier.

- Where a run opened on one Spark (Kiln, Foundry, raids) it opens on two, from one screen: every delve now starts "Catch two Sparks".
- Elsewhere the first room's clear pays two. With a chest in a group dungeon's first room that is three, from one screen: "Catch three Sparks", "Now two more", "Now one more".
- A chest in the door guard's room raises a Spark you hold, with a line and no card, as a second chest already does.
- The opening, its rematch, Quick Delve and Boss Rush are as they were.

| Bots, main path | Card screens a run | Longest row |
|---|---|---|
| Solo places | 4.5 -> 3.7 | 2 -> 1 |
| Group places and raids | 4.0 -> 3.0 | 2 -> 1 |

(The Sealed Jar, which you choose to break, is the fourth screen in a solo run. It can follow the power within seconds.)

**Not taken**

- Both choices on one screen: five cards, too much to read at 320 px.
- The Spark at the boss's door: the walk there is 1-8 s (1-3 s in the Hammerdeep), so it would still feel like two in a row.
- The power after the first room: it leaves up to four Sparks for the last one.

**Power** (average bots, the gate's 40 cells, seeds 1-16, main -> this change before the boss trim): 574 -> 594 of 640 wins, most of it at Kiln 1 (66 -> 77 of 80) and Smeltery (17 -> 24 of 32), because the Spark is there for the rooms too. The boss is met at the same level. Not measured with casual hands.

The Foundry's and Coldmarrow's bosses ran 12% and 9% longer (seeds 1-32, five classes): two deals show a hero fewer cards than three did. Their health is x0.9 and x0.92 (`PLACE_HP`), at every tier, which gives 75 -> 71 s and 77 -> 75 s against main. That also makes those two a little shorter in Quick Delve and Boss Rush. The gate's baseline is refreshed (208 -> 222 wins on its six seeds); ten cells moved past its limits on six seeds. On 16 seeds only the Wrackline still does (its Bulwark boss was already over 90 s: 107 -> 114; Duskblade 87 -> 91).

**A bug found on the way.** A Bulwark could kill a Glass Warden twice with one blow: its Mirror Ward hits back in the middle of the blow, the Bulwark's block strikes it dead, and then the blow itself lands (Foundry 4, seed 7 of the bot runs). It paid twice and left the count of living foes one short, so the boss's fight was called cleared the moment she walked in, with a card screen. Now a foe dies once.

## Batch 17 step 11l (23 Dec 2026): swallowed by Uncle Glut

Check: `npm run build && node tools/swallowed17s11l.cjs <out>` (`VIEWS=2d,3d`, `SIZES=`, `DIST=` split it up; 430x932, and 320x568 with Large text; about 30 s a size; main fails, branch ALL PASS). Drawing and words only: the sim is untouched. Words (client/inside.ts), and the design calls marked (call), are open to Steve's veto.

| Finding (Strongroom tester, step 11) | Cause, replayed on main | Change |
|---|---|---|
| "Hold on: your party is breaking the Craw" and "Swallowed! Break the Craw" at once | The words over a swallowed hero were the same for everyone | Inside, only the banner speaks: "Swallowed! Wait: your party is breaking you out", then the chip "Swallowed 5s: wait for your party". No words over your own head. For the others nothing changed: "Break the Craw" |
| (found while replaying) Another warning, a phase banner or "tap Quench!" could still give you an order inside | They didn't look at who is inside | (call) While you are inside nothing else gives an order. A warning is dropped; a phase banner waits its turn, as behind any order |
| Skill buttons lit for up to 8 s, doing nothing | The buttons knew only cooldowns and Heat | All five are grey and dim until you are out, Quench never lights up, and no "Combustion ready" chip shows. A tap on a skill says "Swallowed: wait" |
| (found while replaying) "Break the Craw" stayed up after the Craw had broken | The banner kept its own time | Both banners go the moment the hero is out |

## Batch 17 step 11p (23 Dec 2026): small leftovers from the raids

Check: `npm run build && node tools/smallfinds17s11p.cjs <out>` (`KINDS=chips,ding,ilvl`, `VIEWS=2d,3d`, `SIZES=` with an L for Large text, `DIST=` split it up; under two minutes in all; main fails all three kinds, branch ALL PASS). Drawing and words only: the sim is untouched. The words, and the design calls marked (call), are open to Steve's veto.

| Finding (Smeltery tester, 320 wide, Large text) | Cause, replayed on main | Change |
|---|---|---|
| The chest card says iLvl 33, the list under it iLvl 32, for one piece | The card names the level the piece has on you, with the slot's Forge levels carried over; the list names the piece as it lies in the Bags | (call) The list says both: "iLvl 32 (33 on you)", only on pieces worth wearing. Holding the row says why: "Your Forge levels carry over to it: iLvl 32 to 33", the words the Bags use |
| A buff chip cut to "Wa... 55" beside the Omens | Six Omens leave a chip about 48 px beside the Map button. The rule "whole words or not at all" (step 5zzq) measured the words after the "..." had shortened them, so it saw nothing cut | No "..." beside the Map button, and a little less padding under 360 px wide: "Ward 55" and "Anvil Skin" now show whole there. What still doesn't fit is left off until the button goes, "+1 more" too. The row is also laid out again when the Omens come or go |
| "Echo: Plate Shift" printed across the party's names | The big word is centred at 40% of the screen, where a small phone has its party list | On a portrait phone, a big word that would run over the party list stands right of it, smaller, on up to two or three lines. Every such word does this ("Cleared!", "The tide turns"), alone or with a banner up. Elsewhere it stays as it was |

## Batch 16 step 5zzzl (23 Dec 2026): small things from the 5zzzb panel

Checks: `npm run build && node tools/smallthings5zzzl.cjs <out>` (`KINDS=quench,pink,chip,key,word`, `VIEWS=2d,3d`, `DIST=` split it up; main fails each kind, branch ALL PASS), `node tools/bestfind5zzn.cjs <out>` and `tests/smallthings-5zzzl.test.ts`. Words are open to Steve's veto, and so is the design call marked (call). No number or rule changed.

| Finding (tester) | Cause | Change |
|---|---|---|
| Quench pressed early said "No cast to stop" with Ground Pound on screen (veteran, tier 10 up) | Hard Casts: a cast can't be stopped in its first half second, and that press got the same words as no cast at all | "Too soon: wait for blue" (the cast bar turns blue when it can be stopped). A cast out of reach, or one nobody can stop, still says "No cast to stop" |
| "step aside on a pink li..." (small phone, 320, Large text, colour-blind colours) | The banner was fitted with the word "red" and only then turned to "pink", which is wider | Banners are fitted with the words they will show |
| "Phoe... Feather" (small phone, 320, Large text) | The check for cut words measured to the chip's border; the browser cuts at its inner edge | It measures to the inner edge, so the Omen chip gives up its word and the name shows whole |
| The chest leads with a piece "found on a foe", and its own is "1 from the chest" in small print (casual) | On purpose since 5zzn: three testers had missed a better find | (call) The better find still leads, one voice against three, but the chest's own piece is named first under it: "From the chest: Coat and 1 more. From foes: 3 more" |
| "On to Key +15" when your own is +19 (veteran) | The same words for new ground and for climbing after a lower pick | "Back up to Key +15", and "Back to your Key +19" when the climb gets there. "On to" is only for new ground |
| A player whose best Key is +22 is told what a Key is (veteran) | The line shows once a save, whoever you are | Not to a hero who has won a Key |
| "A group set: it does nothing solo" on a solo hero's helm (veteran) | The three group sets' first bonus really needs an ally | It says where it works: "Works in a party only: friends or bots." |

The Key sheet's Omens, icons with no names, came after the pixel icons (#1575): a tap on "8 Omens ›" lists each one's name and what to do ([keys.md](keys.md); check `tools/omennames5zzzl.cjs`).

## Batch 16 step 5zzzs (23 Dec 2026): small things from the 5zzzm panel

Check: `npm run build && node tools/smallthings5zzzs.cjs <out>` (320x568 with Large text and 430x932, about a minute; main fails every kind but `signs`) and `tests/smallthings-5zzzs.test.ts`. The words are open to Steve's veto.

| What the testers saw | Now |
|---|---|
| The cast bar said "tap Shield Toss!" with 10 s left on it | "Ground Pound · Shield Toss in 10 s", or "needs 20 Resolve"; "tap" only when a tap fires |
| A worn piece's Forge sheet had a heading, "Equipped · Gear score 16.8", with nothing under it | One plain line, "Your gear score", 16.8 |
| An amulet's sheet gave Temper two meanings | An amulet says only what its own Temper does (its skill buff); other pieces keep the line on stats |
| Settings, How to play: four fights, a talent, a loot bag | Two big fights, then the boss; Sparks; gear is yours to keep, win or lose |
| A new player's "Catch two Sparks" with "Pick one." under it | "Pick two." there, "Pick one." on a single one |
| "Took Conflagration" over the open Map at 320 | No banner speaks over the open Map, as the big mid-screen words already didn't |
| "Max health 1029 → 823" over the Sealed Jar's odds | The words stand clear of the jar's sign, 2D and 3D |
| "Reviving 3.7" cut at the screen's edge | It slides in until it is whole, 2D and 3D |
| "none better", then "Gear score +0.4" on the same piece in Bags | The piece is tagged "Higher iLvl, weaker stats" on the end screen, and Bags adds "gear score counts iLvl only" (first five delves only since 24 Dec 2026) |
| Town signs 26 px tall at 320 | No change: the board is 26 px, but it answers a tap over 52 px (61 px at 430), more than the 44 a thumb needs. The tester read the board's size |

## Batch 16 step 5zzzv (23 Dec 2026): how to live through the big hit

Checks: `npx tsx tools/tankhits.ts` (bot parties, seat 0 by how it uses its guard; `PLACE=`, `TIER=`, `HERO=`, `SEEDS=`, `POLICY=`), `npx vite build && node tools/herowords17s11e.cjs <out>` (`KINDS=call,loss` for this step, `CLS=`, `SIZES=`; main fails `loss`, branch ALL PASS) and `tests/tank-hits-5zzzv.test.ts`. No damage number changed. **The words, and the design call marked (call), are open to Steve's veto.**

The big hits are Bellow Slam (Cousin Fork), Anvilfall (the Iron Uncle), Stamp (Cousin Stamp) and Ladle Pour (Grandmother Slag). They land on whoever holds the boss, through rolls and shields.

**Is saving the guard enough? Mostly.** Bot parties at average skill with a Bulwark in seat 0, 24 fights each way: Ashvents t9 (the casual's own save, 12), Hammerdeep t6, Pressworks t10 and Crucible t8 (4 each).

| Anvil Skin is | Big hits on the Bulwark | Met Anvil Skin | Felled by one | Won |
|---|---|---|---|---|
| kept for the big hit | 128 | 67 | 6 | 17 |
| pressed whenever it is ready | 134 | 40 | 12 | 17 |
| never pressed | 136 | 0 | 19 | 16 |

- A Bellow Slam takes about 24% of the casual's full health bare and 10% through Anvil Skin. The hardest one a tank lived through took 44% (Ladle Pour). The size of a hit that felled one was not measured: only the health it had left is booked.
- Anvil Skin is ready for only about half of them (20 s against one every 9-12 s). The rest are lived through on health, so the words name the healer too.
- It did not change how often the party wins (16 or 17 of 24), only how often the tank goes down. So no number moved.

| Where | Was | Now |
|---|---|---|
| The warning, on you, guard cooling | "It's on you: stay near your healer" | "It's on you: stay near your healer. Save Anvil Skin for these" (your own bar's guard: Cooling Shell, Muster, Canopy or Gather for others) |
| The same, no healer up | "It's on you: a huge hit" | "It's on you: save Anvil Skin for these"; with no guard on your bar, "It's on you: can't dodge it, so heal up" |
| Bellow Slam after its first time | Silent for the rest of the fight (5zzzq) | (call) Speaks again only when it is on you and your guard is ready: "It's on you: Anvil Skin now" |
| On a friend, and you can take the boss | "take her back" | "Shield Toss takes her back", or Charge when that is the one ready |
| Loss screen, felled by one | "Red ground lands where it shows. Walk out, or roll through it." | "You can't dodge Bellow Slam. Save Anvil Skin for it, and stay near your healer while it cools down." A red mark of the same cast keeps the red ground line |
| Loss screen, one of them took the most | "Watch Cousin Fork, Bellow Slam most of all: it took 60% of your health." | "Watch Cousin Fork, Bellow Slam most of all: save Anvil Skin for it." |

## Batch 16 step 5zzzy (23 Dec 2026): the top boxes don't hide the boss or the goal

Checks: `npm run build && node tools/topclear5zzzy.cjs <out>` (`KINDS=order,says,ember`, `VIEWS=2d,3d`, `SIZES=`, `DIST=` split it up; 430x932, and 320x568 with Large text; about 2 min; main fails at every size and view, branch ALL PASS) and `tools/partybanner17s11b.cjs`. Drawing only: no words and nothing in the sim changed. The calls, marked (call), are open to Steve's veto.

| Finding (5zzzt panel) | Cause, replayed on main | Change |
|---|---|---|
| Banners cover Cousin Fork's name, and at times her health bar (430) | 5zzzp let a banner stand over the foe's name, and over the bar when it was tall ("Felled by Bellow Slam", a boil-over) | (call) While a banner, a big word or an order speaks, the foe's name moves onto its health bar ("The Banked Queen 89%"). A tall banner makes the frame step down (up to 7 px at 430, 25 px at 320 Large in the check, 40 px at most) instead of covering the bar or the cast bar |
| The Banked Queen stands behind her own frame (320 Large, 3D) | An order, your own chips ("+3 more") and a full frame stacked to 203 of 568 px | (call) A boss's order speaks alone: your chips wait until it is gone, and the frame draws in to the health bar. The stack ends at 144 px |
| The ember room's gold ring lies under the tip and the foe's frame, and nothing points to it (320 Large) | The arrow went away once the brazier was on screen, whatever covered it | Carrying an ember, the arrow stays until the brazier can really be seen. A chip counts as cover too, for the other job rooms' arrows as well |

How much of the Queen the top HUD covers at 320 Large in 3D while an order is up, with her straight above you (at 430 she is clear, before and after):

| Distance | 140 | 170 | 200 |
|---|---|---|---|
| Main | 90% | 100% | 100% |
| Now | 28% | 42% | 55% |

**Left.** A 320 phone has too little room between its bars for your hero and a whole boss straight above. With no order up nothing changes there: over a 25 s bot fight in 2D a boss is over a third covered in about 31% of frames, on main and now. A hit's name ("Snuffer Hunt!") still prints across a boss who stands close above you: at 320 it is about half the screen wide, with the buttons right under your hero.

## Batch 16 step 5zzzza (23 Dec 2026): small things from the 5zzzt panel

Checks: `npm run build && node tools/smallthings5zzzza.cjs <out>` (`KINDS=doors,fade,fell,heat,town`, `VIEWS=2d,3d`, `DIST=` split it up; 430x932, and 320x568 with Large text; about 90 s), `tools/bestfind5zzn.cjs` for the chest line's fit, and `tests/smallthings-5zzzza.test.ts`. Words and drawing only: the sim is untouched. The words, and the calls marked (call), are open to Steve's veto.

| Finding (5zzzt panel) | Cause | Change |
|---|---|---|
| "Two doors: pick one" doesn't say which door is which, nor does the map (veteran) | Every Kiln run starts inside the hard door's corridor (step 5zw's shorter first walk, then the fork became the first room), with both door signs behind you | The line says where you are: "Two doors: this is Hard" / "Extra rare loot · Easy is back and left: Hold the hearth + a Spark". The open Map names the two rooms Hard and Easy. Step 5zzzzc (below) then moved the start |
| A boss's opening line fades over her name (casual) | The banner stands on the name's row and faded in and out over 0.35 s | A banner on that row comes and goes at once |
| A 63% bar under the fallen Queen's words, and "Max health" across the Snuffers' names (small phone) | The frame passed to the nearest helper she left behind | Once the run's boss has fallen no helper takes the frame, and none wears a name or bar |
| "New Treasure: The Burning Glass. From the chest: 1 more. Also: 1 copy of a Treasure you already have" reads like a log (veteran) | Three sentences | One list: "Also in the chest: The Burning Glass (new Treasure), 1 more and 1 Treasure copy" |
| Large text hardly changes the town (small phone) | Signs grew by 4 px | The signs' words are over a quarter bigger (24-25 px letters, were 21 against 19 at normal size). Her line, the place strip and Delve grow too, less at 320, where the town needs the room to keep its scale |
| The Heat tip doesn't say what builds Heat (small phone) | It explained the number instead | "Heat is fuel for your skills: more is better. Your hits build it, up to 100." |
| The locked Journal looks like an unnamed building (casual) | Signs hung only on open buildings | (call) After the first delves a shut building wears a grey sign with its name and "Not open yet" (the name alone at 320); a tap says when it opens |

## Batch 16 step 5zzzzf (23 Dec 2026): small things from the 5zzzzb panel

Checks: `npm run build && node tools/smallthings5zzzzf.cjs <out>` (`KINDS=quench,jar,stand,less,x`, `VIEWS=2d,3d`, `DIST=` split it up; 430x932, and 320x568 with Large text; about 90 s) and `tests/smallthings-5zzzzf.test.ts`. Words and drawing only: no number in the sim changed (`tools/hashcheck.ts` gives the same 24 runs as main). The words, and the calls marked (call), are open to Steve's veto.

| Finding (5zzzzb panel) | Cause | Change |
|---|---|---|
| "Quench it, or the light round you shrinks" stays up after the Snuff, and Quench answers "No cast to stop" (small phone) | A warning stayed its full time whatever became of the cast | A warning that tells you to stop a cast leaves with that cast: Snuff, Glare, Fire Rings, Frost Lace and Sink |
| The Sealed Jar's odds under the Heat bar at 320 Large and under the arrow at 430 (small phone, veteran) | The sign hung over the jar whatever stood there | It moves up or down to the nearest clear spot, off the buttons, the arrow, a banner and the big words. (call) With no clear spot within 110 px it is left off until there is one |
| "Show less" lands on another Victory screen (casual) | It opened a short end screen the player had never seen | Back to the win or loss screen "More about this delve" was tapped on, as it stood |
| Bags doesn't say a set Treasure counts as 2 or 3 pieces | Only the set's count showed it | On its card: "This Treasure alone counts as 2 pieces". The Bags' set hint: "A set Treasure alone counts as 2, or 3 from rank 2." |
| Deep Pocket's "carry home none" beside "The Key paid +76 embers" | It only ever took what fights pay | "Win, and your fights pay 50% more embers. Fall, and they pay none."; a loss with it says "Deep Pocket: your fights paid no embers" |
| Hits named only "Crock!" or "Cousin Fork!" | Lunges, boss rushes and marks drawn with no cast carried no attack name, nor did some boss clocks | "Crock's lunge!", the rush by its name, "Crock's red mark!" for a mark with no cast, and names such as "Meltdown!", "Tithe!" and "Decree!" for the raid bosses' clocks. The end screen's "Felled by" gains the same names |
| "Stand here" cut at the left edge | Its words are centred on the circle | They slide in until whole while the circle shows; past the edge the gold arrow points to it, as before |
| The X in Settings off-centre at 320 | 10 px of padding pushed it left | Centred, as in the Bags |
| A tank's end screen says nothing of what it soaked | Only damage and healing were counted | (call) A tank's share in a party says what part of the damage aimed at the party was aimed at them: "You 20%, 61% soaked · Party" |
| Two lettering styles | Hand-made pixel screens beside older plain ones | No change here, on purpose: #1613 (tutorial win card) and #1616 (Trade Hall, Long Hall, Settings) already carry the new look and wait on Steve. Restyling more before the choice could be work thrown away |

## Batch 16 step 5zzzzh (23 Dec 2026): words over the fight on a small phone

Checks: `npm run build && node tools/smallphone5zzzzh.cjs <out>` (`KINDS=cast,map,line,hunt,green,jar`, `VIEWS=2d,3d`, `SIZES=320,430`, `DIST=` split it up; 430x932, and 320x568 with Large text; about a minute; main fails every kind, the branch passes) and `tests/smallphone-5zzzzh.test.ts`. Words and drawing only: the sim is untouched. The words, and the calls marked (call), are open to Steve's veto.

| Finding (5zzzzg panel) | Cause | Change |
|---|---|---|
| A one-line call sits in a box nearly 90 px tall, mostly empty (both small phones) | The box was stretched over the chips and the foe's name so neither showed round it | The box is as tall as its words. The chips wait while it speaks and the foe's frame is drawn up under it, so the top boxes end at 134 px for one line and 147 px for two at 320 Large (were 163), 131 px at 430 (was 157). The camera doesn't move with it |
| "Snuffer Hunt!" across the Queen under a banner saying "Snuffer Tide!" (both) | A hit's name kept off your hero and the banner, but not off the boss | (call) While the top speaks, a hit's name keeps off the boss too, beside you or under her; with no room for it, it is left off. The damage number still shows |
| A tip covers "You" on the open Map | Coach tips drew over it | None shows over the open Map. A tip that was up keeps its time and comes back when the Map shuts |
| "Tap to cast" with no foe near | It showed as soon as the skill was ready | It waits for a fight with a foe within 340 units (about what a phone shows) |
| The Overheat tip at 11 Heat | Tips wait for the fight to end, but this one spoke of now | "In that fight your Heat hit full and burned you: an Overheat. Next time, tap Flame Wave before the bar fills." |
| A line cut by the top edge (sp1-029) | The Sealed Jar's sign, as you walk away below the jar | It comes down to just under the top boxes, or is left off when that is over 110 px from its place |
| "Stand in the green!" across the Kiln Mother's bellows at 320 (5zzzzi) | A big line at a third of the screen's height | (call) On a small phone (up to 700 px tall) it speaks from the top, in a green box over her name. Bigger phones keep it mid-screen |

**Left, on purpose.** With no call up, "Snuffer Hunt!" could still print across a boss who stands close above you at 320 (since step 5zzzzk it moves off the boss where there is room). The Omens list opened by your own tap still covers part of the open Map: you asked for it, and the next tap shuts it.

## Batch 16 step 5zzzzk (23 Dec 2026): small things from the 5zzzzg panel, played in 3D

Checks: `npm run build && node tools/smallthings5zzzzk.cjs <out>` (`KINDS=light,guard,stack,name,bag,forge,journal`, `SIZES=320,430`, `DIST=` split it up; 430x932, and 320x568 with Large text; about a minute; main fails every kind at both sizes, except `stack`, which it fails at 430 only) and `tests/smallthings-5zzzzk.test.ts`. Words and drawing only: no number in a fight changed. The words, and the calls marked (call), are open to Steve's veto.

| Finding (5zzzzg panel) | Cause | Change |
|---|---|---|
| "Your hits build it", then Heat fills on an empty walk | The tip left half of it out | "Heat is fuel for your skills: more is better. It fills on its own, faster with every hit, up to 100." |
| "Boss fight · 1" can't be read as a countdown | A bare number after a dot | "Boss fight in 3" |
| "48% soaked" half understood | A word of the genre | "took 48% of hits", on the share line and in More's heading |
| The Journal prints the same moves under "Boss versions" and "Late boss moves" | Both lists are right: from tier 8 a boss borrows a move from its other versions. Nothing said so | One line under each heading: "Each delve, the boss fights in one of these ways." and "From tier 8, late in a fight, it can also use a move from one of its other ways." |
| A foe heals and nobody knows why (Omens are pictures until tapped) | The heal named no cause | "Shared Pain: healed 15%" as it happens. The chip itself: see below |
| Coldmarrow's corridors: the light ring lies over the dark beside the floor, a hard edge through the hero | The 3D floor drawing of the coal's light was a whole disc | It is cut to the floor (sim/halls.ts `floorNear`) |
| "Party plates cover a foe's name" | Misread by us: names already keep off the plates in 3D. The shot (cas2-012) shows the door guard's gold arrow over the name | The arrow stands above the guard's name |
| Vent stacks stand before the boss | See-through windows opened for you and one boss only | (call) A third window: Cousin Fork's other flame, or with no boss the foe whose name is in the frame. The Ashvents' jets die down beside a boss |
| "Better gear to wear" gave way to "Upgrade gear" with nothing put on | Opening Bags counted as having dealt with it | It stays until the better piece is worn |
| The back arrow scrolls away in Bags at 320 | It sat in the scrolling page | It stays at the top |
| With no call up, a hit's name crosses a boss right above you (left from 5zzzzh) | It kept off the boss only while the top spoke | It keeps off the boss always where there is room, beside you or under them. With no room it still prints |

**Left, on purpose.** The Omens on the chip stay pictures. Up to eight names don't fit at 320 with Large text, the pause menu and the hub already list them, and a tap reads them out; Steve asked to keep the screen tight. An Omen is named when it acts instead. When the guard stands close under the top boxes there is no room above its name, so the arrow points up from under its feet, as before.

## Batch 16 step 5zzzzc (23 Dec 2026): choose your Kiln door in time

Checks: `npm run build && KINDS=doors node tools/smallthings5zzzza.cjs <out>` (2D and 3D, 430x932 and 320x568 with Large text) and `tests/smallthings-5zzzza.test.ts` (30 seeds). The calls, marked (call), are open to Steve's veto.

**The pick (call): the start moves.** A Kiln run began inside the hard door's corridor, so the choice was already made for you. It now begins in the entrance, midway between the two doors and 90 units short of them (`HALLS_START.forkBack`).

| Seconds to the first foe (bot, 20 seeds, delves 2-3 and later ones alike) | Hard | Easy |
|---|---|---|
| Before | 2.5 | 8.0 (walk back first) |
| Now | 5.4 | 5.4 |

- The cost is about 3 s more before the first foe for a player who wants Hard. Step 5zw aimed for a foe within 3 s, but there the wait was an empty room; here it holds a choice. The two corridors can't be much shorter: the map checker wants them mostly north-south between rooms that far apart.
- The first delve (its own map), Quick Delve and the other places start where they did.

| Also changed | Was | Now |
|---|---|---|
| The gold way-on arrow in the entrance (call) | Pointed at Hard, under "Two doors: pick one" | Waits while both doors are in front of you; shows once you go through one, or wander off |
| The line under "Two doors: pick one" | One sentence that broke mid-door on a phone | One door to a line: "Left is Easy: Hold the hearth + a Spark" / "Right is Hard: extra rare loot" |

**Balance.** Only the walk changed, but every seeded Kiln run plays out differently. Tiers 1-15, five classes, seeds 1-6: 405 of 450 wins before and after; boss fights inside 60-90 s 64 and 63 of 75. Tier 1 on 40 seeds: 176 and 178 of 200. The gate's six seeds put the Cutwick's boss at 89 s (was 69), which trips its 20% rule; on 40 seeds it is 72 and 76 s, so the Kiln rows of the baseline were re-made.

**Not checked.** A hand-played run by a tester: ask the next panel (5zzzzm) whether they chose a door and whether the start felt slow.

## Batch 16 step 5zzzzo (23 Dec 2026): no ember in hand by accident

Checks: `npm run build && JOBS=ember node tools/jobroom5zzx.cjs <out>` (2D and 3D, 430x932 and 320x568 with Large text), `tests/emberjob.test.ts`, `tests/ember-line-5zzzi.test.ts`. The rule and the words are design calls, open to Steve's veto.

**The rule (call).** With a fight on (2 or more of the room's foes within 320), passing over an ember does nothing. Standing on it, within 28, for a second takes it (`EMBER_JOB.busyR`, `busyN`, `hold`, `holdR`). In a lull it comes as you walk over it, as before. While you stand on one, a gold ring fills round your feet and the chip under your health says "Embers: 4 left. Stay on it to take it". Holding one is unchanged.

**Measured first** (`tools/emberpick.ts`: Kiln t2, Foundry, Glarewell and Coldmarrow t4, five classes, 40 seeds each, so 800 rooms a line; bots with the casual's slow eyes). An accident is an ember taken with a fight on by a player who wasn't going for one.

| Player | Rooms with an accident | Health lost in those rooms, average (other rooms) | Runs lost in the room |
|---|---|---|---|
| Casual bot, brings the ember in at once | 23% -> 2% | 43% (26%) before | 19 -> 11 |
| Steps off foes like the panel's driver, and doesn't notice the ember for 8 s | 6% -> 1% | 83% (39%) before; 19 of 49 such runs lost | 58 -> 48 |
| Goes for the embers with the pack up, on purpose | - | 49% -> 52%, all rooms | 92 -> 106 |

- It happens often to a player who keeps moving, and is dear only when they don't see why the attack stopped, which is what the tester met. The Lumen has it worst (45% of the casual's rooms).
- The cost: rushing the embers with the pack up is a little harder, the extra losses mostly the Lumen's (74 -> 90 of 160).

**Tried and dropped** (Emberwright, 60 seeds a place): 0.6 s anywhere within 44 left half or more of the accidents; no pick-up at all in a fight made an ember that won't lift, and a player who keeps trying lost 35 to 44 of 60. Not tried: a weaker attack while carrying (it would change what the job asks).

**Balance.** The gate passes at the Kiln, Foundry and Glarewell on main's baseline. At the Coldmarrow t10 its 6 seeds put the Lumen's boss at 88 s (was 47); on 40 seeds main and this step agree (74 and 78 s against 75 and 73, wins 35 and 34 of 40), so the Coldmarrow rows were re-made.

**Not checked.** A person's hands: the next panel (5zzzzt) should ask whether an ember was ever taken unasked, and whether "stay on it" was understood.

## Batch 16 step 5zzzzp (23 Dec 2026): one fight order at a time

Checks: `npm run build && node tools/fightwords5zzzzp.cjs <out>` (`KINDS=quench,kiln,jar,note`, `VIEWS=2d,3d`, `SIZES=320,430`, `DIST=` split it up; 430x932, and 320x568 with Large text; about a minute; main fails every kind, the branch passes) and `tests/fightwords-5zzzzp.test.ts`. Words and drawing only: the sim's fight is untouched. The words, and the calls marked (call), are open to Steve's veto.

| Finding (5zzzzm panel) | Cause | Change |
|---|---|---|
| "Tap to Quench that cast!" over the hero while the cast bar says "tap Quench!" (small phone) | The coach's lesson didn't know what the bar said | While the bar asks, the coach only lights the Quench button. With a boss in the frame and another foe casting, the bar can't ask, so the coach still does |
| Three orders at once in the kiln phase (both veterans) | Her version's order ("Get behind her"), the bellows line and "Stand in the green!" came from three places | (call) In the kiln her version's order is gone until she comes out. Her frame has one line: "Can't be hurt: break the gold-marked bellows", or "Can't be hurt while she is in the kiln" while "Stand in the green!" (or any other order) speaks. Same height, so nothing jumps |
| (same) | A blow on her floats "No effect: break the bellows", and the stage's banner said "Stand in the cool quarter. Break each bellows as it appears" | The float is "No effect" while another order speaks. The banner says "Break each bellows as it appears to get her out": the green has its own call |
| The Sealed Jar's odds are bare text on the scenery beside a banner and a tip | No plate, and its first line repeated the banner's | A dark plate behind them. On a phone "stand on it to break" joins the odds once the banner has gone, and a new tip waits for the banner |
| "Ready in 4 s" can hardly be read | It was fading: only 63% of its 1.4 s was at full strength, with the tile's own 4 behind it | Full strength for 87% of it, and the tile's count waits under it |

**Left, on purpose.** The "Max health 259 → 220" line and the loot boxes can still show with the jar's banner. Each says something that just happened to your hero, once, and they already keep off the banner and the odds.

## Batch 16 step 5zzzzs (23 Dec 2026): small things from the 5zzzzm panel

Checks: `npm run build && node tools/smallthings5zzzzs.cjs <out>` (`KINDS=keys,three,chest,gold,wall,vents,forge,more`, `SIZES=320,430`, `DIST=`, `DSF=2` for pictures; 430x932, and 320x568 with Large text; about a minute; main fails every kind at both sizes) and `tests/smallthings-5zzzzs.test.ts`. Words and drawing only: no number in a fight changed. The words, and the calls marked (call), are open to Steve's veto.

| Finding (5zzzzm panel) | Cause | Change |
|---|---|---|
| "Charge (E) is ready 8% sooner" on a phone | The amulet's line always named the key | On a touch screen: "Charge is ready 8% sooner". The end screen's "New ability: Blink (E)" loses its letter there too |
| Wet Rag: "Your blue F ability" | The same | "Your blue skill, the one that stops casts, comes back twice as fast. Your other skills come back 15% slower." |
| "Catch three Sparks" with three cards: "no choice" | There is one: a card with ranks left can be taken again. Nothing said so before the first tap | The line under the title says "Take each one, or the same card again for its next rank. Hold a card for details." |
| A chest's Spark with no card goes unseen | "Chest: ..." was said as the Spark cards came up, and ran out under them | What was said as the cards came up is said after they go, one line at a time, and not over "Two doors: pick one". The end screen's "Sparks you picked" is "Your Sparks", since a chest gave some |
| Health jumps as a room clears | A won room heals (30%, more in some places) and said only "Cleared!" | "Cleared! +134 health", also said after the cards |
| "Quench it mid-cast" beside a gold bar | The caster's line never looked at the cast | While it can't be stopped yet: "Casts: Quench once blue". Never: "This cast can't be stopped" |
| A wall in the Kiln's hard room stands before the hero | Walls were the one kind of scenery with no see-through window | They open round your hero, the boss and the framed foe like the rest, on every map; no extra draw |
| Vent "smoke" over foes and names | It is the Ashvents' stacks: near-black stone, darkened again when you stand by them, so they read as black smoke | Lighter stone, darkened less. The window of 5zzzzk still opens over the foe in the frame |
| Forge in town opens on one piece | A ruling of 30 Nov: the plate's "Upgrade" goes to that piece | (call) Only for the first buy. After it a phone opens the bags, where the gold button names the piece. On a wide screen the bags have no such button, so the piece still opens |
| "Your delve struck Uncle Glut" after another boss | It never said who he is | "**Uncle Glut** is this week's world boss. Every player's delves wear it down." |
| "More" is a wall of small text | Every reward was a bold gold sentence | Each reward's name in gold, what it does in plain words under it, a thin rule between two; the iLvl line is plain |

**Left, on purpose.**
- *The Phoenix Feather chip shows nothing when tapped.* It could not be made to happen: at 320 with Large text, the same save, place and seed, a tap at the tester's own spot opened its line each time, and so did the "Combustion ready" chip that takes its place after a Spark. Seen once by one tester.
- *A room with nothing in it before the first Coldmarrow fight.* It is the entrance, which is empty by design. The run starts 400 short of the first fight, about 2.3 s along the arrow. The tester went right and down, away from the arrow, and back.
- *The gold arrow over a second foe's name* (cas2-015): it keeps off the guard's own name only; in a tight pack there is nowhere free.

## Batch 16 step 5zzzzv (24 Dec 2026): slips from the 5zzzzt panel

Checks: `npm run build && node tools/smallthings5zzzzv.cjs <out>` (`KINDS=party,town,bis,key,fell,ding,toast,best,vent`, `SIZES=320,430`, `DIST=`, `DSF=2` for pictures; 430x932, and 320x568 with Large text; about a minute; main fails every kind, `town`, `ding` and `toast` at 320 only) and `tests/slips-5zzzzv.test.ts`. No fight number changed. Words and calls open to Steve's veto.

| Finding (5zzzzt panel) | Cause | Change |
|---|---|---|
| "Anvil Skin" over the Cutwick | An ordinary skill's event didn't say who cast it, so the screen used your class and your names, and the sound was your class's too | Every cast, dash and blink says who (`hero`). A friend's is drawn and sounds as their class. (call) Only your own skill floats its name and shakes the screen: a party of four is crowded enough. An ability option still floats its own name for whoever cast it |
| Forge's tag cut to "Ne" at 320 Large | The two signs in the front row are wider than the screen | The Forge's sign slides left first. With no room left ("Upgrade" beside "pick 3") its tag stands on top of the sign |
| "Best for you: Mythic, iLvl 47" beside a worn 54 | It named the drop's level and forgot the Forge levels that move onto a new piece | It counts them: "iLvl 86 with your Forge levels". If what you wear is higher all the same, it gives no number |
| Boxed key glyph on the Key line | The pixel font has no such letter | The game's own drawn key |
| "Finish the boss!" and a red mark after she is dead | The line looked at the boil-over clock alone; the 3D view kept drawing her last mark (2D already dropped it) | Both go as she falls |
| "Cleared!" under the Sealed Jar's banner | It stood 16 px below, then rose 20 px as it faded | Under a banner it fades where it stands |
| "The Hearthkeepe" in the loot box | A word wider than the box at 320 Large | For such a name the picture gives way to a strip in its rarity's colour |
| Equip best leaves a higher-iLvl ring | It judges by strength and never said so | One line under it: "Sulphur Ring stays in the bag. Higher iLvl, weaker stats." Only while Equip best is up or the piece is new since the last look |
| A gold ring with a red "!" | On purpose: empty | (call) Gold means come, red means go. An empty vent's badge is a gold arrow pointing in, and its dashes are gold; a green tick once someone stands there. The Pressworks' plate the same. Ysmeret's lone flames still turn red, since they are about to burn |

## Batch 16 step 5zzzzzb (24 Dec 2026): the whole party fell

Checks: `npm run build && node tools/partyfell5zzzzzb.cjs <out>` (`KINDS=onyou,fell`, `SIZES=390x844,320x568`, `DIST=`; 320 with Large text; about a minute; main fails both) and `tests/lossflow.test.ts`. No fight number changed. Words open to Steve's veto.

| Finding (5zzzzy panel, both casuals) | Cause | Change |
|---|---|---|
| "Edda is on the way", then YOU FELL | A party's run is lost only when all are down, and nothing said so | The loss screen counts everyone: "You all fell", "You both fell" for two, "The Tide took you all" in the Foundry, "You all fell in fight 2 of 3." Alone it stays "You fell". "On the way" goes the moment the last one is down |
| "On you" alone in a box over the boss's bar | A phone's warning dropped the blow's name when the cast bar had it | The name always stands with it: "Anvilfall! On you". The Downstroke's "Your turn" too. Only the opening's lines, whole sentences, still leave the name to the cast bar |

## Batch 16 step 5zzzzzc (24 Dec 2026): find yourself under the boss

Checks: `npm run build && node tools/heroclear5zzzzzc.cjs <out>` (`SIZES=`, `PLACES=`, `SEEDS=`, `CLS=`, `DIST=`) and `tests/boss-room.test.ts`. Calls open to Steve's veto.

**Measured first.** The testers' own hands play each solo boss for 30 s in the real 3D build, and every frame counts how much of your figure has something painted on it or behind it (a boss, her helpers, their bars, words). Red marks are not counted: they are the warning.

Share of the fight with more than half of you covered, all five solo bosses together:

| | Before | After |
|---|---|---|
| 320x568, Emberwright, seed 1 | 51.6% | 16.0% |
| 320x568, Emberwright, seed 2 | 48.6% | 15.8% |
| 430x932, Emberwright, seed 1 | 50.1% | 16.9% |
| 320x568, Cutwick (melee), Kiln, Foundry and Coldmarrow | 60.3% | 22.8% |

After, by boss (320, seed 1): Kiln Mother 39.7%, Banked Queen 33.1% (mostly her Snuffers), Dowager Bellows 7.3%, the Glass Heir and Aunt Ebb 0%. The same build run twice differs by up to 15 points for one boss and about 5 over all five.

**Why.** Nothing told a boss to stop. She walked until she stood on your very spot, at every phone size.

| Finding | Change |
|---|---|
| The boss stands on you | (call) In a solo boss fight she stops 2 short of touching you, and when she is below you on the screen, where her body hides yours, she walks round to your side (`BOSS_ROOM`, sim/world.ts). Rushes are as before, and you can still walk into her |
| Five Snuffers on one spot | The foes a solo boss calls do the same |
| A foe's bar across your face | It steps off you, as it did off another foe's bar; a small foe's bar is left off while it would lie on you |
| "I could not tell which circle was which" | (call) The edge of your coal's light in the Coldmarrow was orange beside the gold rings. It is one thin bone-white line now, and its glow is fainter. It still turns red as the coal runs low |

**Why 2 and not more.** At 10 the ranged bot stood and shot all fight, and the Dowager Bellows fell in 41 s instead of 79 (12 seeds). At 2 it backs off as it did and fights keep their length.

**Left, on purpose.** Party places: tanks and healers have to stand close there, so nothing changed. No new marker was added.

## Batch 16 step 5zzzzzd (24 Dec 2026): slips from the 5zzzzy panel

Checks: `npm run build && node tools/smallthings5zzzzzd.cjs <out>` (`KINDS=key,loot,foot,list,map,jar2,jar3,icon,lava,chalk`, `SIZES=320,430`, `DIST=`, `DSF=2` for pictures; 430x932, and 320x568 with Large text; about two minutes; main fails every kind it judges at 320, `chalk` is a picture only) and `tests/slips-5zzzzzd.test.ts`. No fight number changed. Words and calls open to Steve's veto.

| Finding (5zzzzy panel) | Cause | Change |
|---|---|---|
| "New best Key" after a +19, under "Your best Key (+22)" | It counts that place's best | "New best Key here: the Forge can now raise items one more level" |
| "See the 2 pieces" only turns its arrow | The pieces opened under the buttons that stay at the bottom | Whatever a line on the end screen opens scrolls up above those buttons |
| "Less" and "Town" tiny at Large text | An older rule held them at 15 px | They follow the page's text size (23 px at Large). At 320 the three buttons stand closer, and "Delve again" is a little smaller (26 px, was 31) so all three fit |
| The places' list cut mid-row over the tiers (320 Large) | The tier row stands over the list | Until you scroll, it covers the cut row whole, and a small gold arrow says there is more below |
| The open map's Close jams the chips (320 Large) | Close is wider than Map | Under 360 px wide the chips step aside while the map is open |
| The Sealed Jar's sign over the hero | It stepped off the buttons, the arrow and banners, but your hero alone never moved it | It steps off your hero too, in 2D and 3D. With no clear spot near, it would still sooner cover your hero than go |
| "Grate Shield" with a sword | One picture for every weapon | Nine hand-drawn kinds, picked by the name's last word (`client/weaponpix.ts`): shield, hammer, knife, lamp, gun, poker, shovel, brazier, lens. A test holds every weapon name in the game to one |
| "TH" on the Coldmarrow's floor | Not frost: Quick Study's chalk tally marks, on any place's floor. Fading them (batch 14 fix 5b) was not enough | (call) Smudges of chalk dust and a dropped stub: nothing with strokes |
| The Kiln's lava strips look pasted on | A ruled rectangle with square ends | 3D: broken stone banks, round tips (what burns always was round-ended), scorched floor and a glow, dark while it is cold. The width that burns is the same. 2D keeps its strip (sprites-2d.md waits on Steve) |

**Left, on purpose.**
- *An upgrade line leaves out crit lost past 100%* (design call): that crit did nothing, so nothing was lost. The Bags leave it out the same way (step 5zzv), and the Hero page's Crit line says "Past 100% adds nothing". Another number on the line would be one more to read for no change.

## Batch 16 step 5zzzzzh (24 Dec 2026): colour-blind marks and the letter "m"

Checks: `npm run build && node tools/cbmarks5zzzzzh.cjs <out>` (`VIEWS=3d,2d`, `KINDS=`, `DIST=`, `DSF=2` for pictures; 320x568 with Large text; about a minute and a half; main fails 20 of its 21 mark checks) and `tests/hurtcolour.test.ts`. Colours and one letter only; the standard palette looks as it did. Open to Steve's veto.

| Finding (5zzzzze panel) | Cause | Change |
|---|---|---|
| The Cinder Mark's rim stays red-orange with Colour-blind on | Its rim and ticks are pixel art in the ember colours, painted once | A second set in the palette's magenta (`HURT_CB`, settings.ts), used while the setting is on. Hot Mark and Red Iron share it |
| Other marks with a colour of their own | Found by looking at every mark the same way | Magenta with the setting on: the Kiln Mother's hot quarters and eruption rings, Ondrel's slag rim, a Decree's scorch ring, Cinder Marks and Scatter Embers, Bellow Slam, the edge of the Overflow (all 2D and 3D); in 2D alone, Vorhulm's bite ring and the Millstone's edge; a lone flame's flare (not in the check, like the Millstone) |
| "Smoldering Helm" reads "Swoldering Helw" | The sign face's "m" was open at the top and joined at the foot | Redrawn: closed at the top, three legs, one pixel wider (`tools/type/wicksign.txt`) |

A new hurting mark with its own colour goes through `hurtColour()` (2D and floor art) or `syncTelPalette` (renderer.ts).

**Left, on purpose.** Red that says "foe" and not "a hit lands here" stays red: foes' outlines and feet rings, a sleeping pack's ring, gates. Molten stuff (lava, slag, the flood itself, the Millstone's droplets) keeps its colour; where it has an edge line, the line is magenta.

## Batch 16 step 5zzzzzi (24 Dec 2026): the ember in the hero's hands

Checks: `npm run build && node tools/embercarry5zzzzzi.cjs <out>` (`CLS=`, `SIZES=320x568,430x932`, `VIEWS=3d,2d`, `DIST=`; about 40 s for three classes at one size). Pictures docs/art/ember-in-hand/. Drawing only: no number in a fight changed. The look is a design call, open to Steve's veto.

**The finding** (5zzzzze, small phone 2): its attack stopped and "nothing on my hero said so plainly". In its words, "in Zelda the hero holds the thing over their head, so anyone sees why they cannot swing".

**The change (call).** Whoever carries an ember holds it up over their head: a burning coal wider than the head, in two leather gauntlets (`client/carryart.ts`). It is the same picture for all five classes, so no hero's own sprite changed, and 3D and 2D draw the same art. It is drawn over foes, and costs one draw a carrier (58 to 59 in the Coldmarrow's room). An ally's name and your green party arrow move up over it. No words were added; the chip, the gold line and the glow at the feet are as before.

At 320x568 in 3D the space over the head is 46-63% fire with an ember in hand, against 0-28% in the same moment without (28% is the Lumen's own light).

**Why one was still picked up twice.** 5zzzzo's rule asks for a second's stand only while 2 or more of the room's foes are within 320. With one foe left, or the pack further off, it counts as a lull and an ember comes as you walk over it. `tools/emberpick.ts` missed this because it only counted accidents with 2 or more near. Its new `fighter` player has the testers' own hands, told to fight the nearest foe (Emberwright, Lumen, Bulwark; Coldmarrow t4, Foundry t4, Kiln t2; 40 seeds each, 360 rooms):

- 28 rooms (8%) had an ember nobody wanted. In 21 one foe was near, in 7 none was and the rest were further off. None came from standing on one in a fight. The testers' own two pick-ups were not replayed, so that these are the same thing is a reading, not a proof.

**The rule stays (call).** Asking for the second's stand while any foe of the room is up cuts it to 3 rooms of 360, but the Hounds that keep coming then break up every honest pick-up. Coldmarrow t4, a casual who carries in the lulls, 40 rooms a class:

| | Today | Any foe up |
|---|---|---|
| Bulwark: rooms lost, seconds | 0, 33 s | 5, 73 s |
| Emberwright | 0, 33 s | 3, 61 s |
| Lumen | 7, 32 s | 7, 51 s |

Counting 2 or more foes further out (520, or the whole room) hardly moved the accidents. An ember taken with one foe left is cheap once you can see that you hold it.

**Not checked.** A real phone, fresh testers, and a party: solo rooms are the only ones with this job today. Ask the next panel (5zzzzzl): when your attack stopped, did you know why?

## Batch 16 step 5zzzzzk (25 Dec 2026): the slips from 5zzzzze

Checks: `npm run build && node tools/slips5zzzzzk.cjs <out>` (`KINDS=pit,edge,cones,chip,list`, `SIZES=`, `DIST=`; about a minute), `node tools/keyfxcheck.cjs <out>` for the chest card, `tests/kerb-5zzzzzk.test.ts`. Pictures docs/art/room-edges/. Words and drawing only: no fight number changed. Words and looks are design calls, open to Steve's veto.

| Finding | Cause | Change |
|---|---|---|
| The chest card still says "Would be learned" under its tick | It never read the tap | After a tap the card says what is so: "Learned", "Rank 2", "3 of 5" |
| A second trick learned isn't worn, and nothing says so | One is worn at a time; the first stays on | The card: "Learned. Wear it on the Hero tab". The end screen: "You still wear Brush Fire: swap on the Hero tab." It is not put on for you |
| "Spouts behind the Urn (easy door)" | The fight's name carried which door it was | The name alone. The doors' own signs still say easy and hard; "(door guard)" stays |
| "Ember set" prints over another line | The job's chip stood under it: chips only waited when a foe's frame was up | They wait for any big word that stands on them |
| "Hurt most by Kiln Heat" when a room foe took more | Yes, it counts one fight: the count starts over with each | A win says "In the last fight, hurt most by ..." |
| Heroes look stood on the wall at a room's near edge | The near wall and its cap hid the floor up to 47 units behind it, 35 past where feet can stand | The near wall is a kerb: 15 units, 3 past the feet |
| Marks lie over the pit | The dark past the walls lay under the marks | It lies just over them, cut out where there is floor, so a mark ends at the wall (7-10% of a mark at the edge was past it, now under 0.2%). Same one draw |
| Heroes stand inside the Ashvents' mounds | The cones stood on open floor | They stand at the far wall, as in the boss room. On a Ring room's island they stay |

Beside these, 3D draws rooms 9 units behind you, not 7: on a tall phone a corridor stopped short at the foot of the screen. Rooms and corridors of all 12 places: 41 to 69 draws (bar 96).

**Left, on purpose.**
- *"Best for you: The Ice-Saw Mitts" beside "You wear your best in slot"*: #1702 already shows one or the other. A Treasure of the same level, rarity and rank from another place still counts as best: the named one is where to look, not a better piece.
- *One mid-run piece blamed for several pieces' health*: since #1701 a run never puts on a piece that costs health, so a new run has nothing to blame. The line stays for safety.
- *The Crucible's pot, the Smeltery's legs and the Flue's chimney* also stand on open floor. No tester named them, and place naming leans on them.

**Not checked.** A real phone, fresh testers, and place naming in the Ashvents' rooms now that the cones stand at the wall.

## Batch 16 step 5zzzzzp (25 Dec 2026): the slips from 5zzzzzl

Checks: `npm run build && node tools/slips5zzzzzp.cjs <out>` (`KINDS=town,draft,chest,quench,party,crack`, `SIZES=`, `DIST=`; about a minute; main fails town, draft, chest and quench), `node tools/tricklook5zzzzz.cjs <out>` with `ONLY=pokerStep`, `tests/slips-5zzzzzp.test.ts`. Picture docs/art/slips-5zzzzzp/. Words and drawing only: no fight number changed. Words and looks open to Steve's veto.

| Finding | Cause | Change |
|---|---|---|
| The second Spark screen looks like the first | The cards keep their places; only a small line changed | The taken card is darker with a gold tick over its picture, and the title ("Now one more") comes in lit |
| "Catch three Sparks" over exactly three cards is no choice | There is one, unsaid: a card with ranks left can be taken twice | The title says it: "All three, or one twice" ("Both, or one twice") |
| "Chest: Ward, rank 2" after rank 3 was taken | The line waits for the cards to go, and was old by then | A line that waited leaves the rank out: "Chest: Ward" |
| "(new Treasure)" on ones the Journal lists | It meant new to the bags | Found before: "(Treasure)". `RunRewards.foundBefore` |
| Poker Step looks like a plain Blink | A thin grey shaft, its head under the hero | The shaft is broad and red-hot, cools from the back, and bursts out past where you land. Same draws (69) |
| Its line names the Long Poker | The Fusion's text; the trick alone never fires one | "Blink stabs every foe on your path." |
| Quench's count prints over "Stops cast" | Both sat at the top of the button | The count takes the tag's place |
| "iLvl" is hard to read at Large | The i, the L's top foot and the l's flag closed up round the v | The L lost its top foot; the l no longer tucks in after a v. Every "L" in Wick Text and Wick Body changes |
| Town signs are 26 px tall at 320 | True, though each already answered on 52 px. On the panel's 1x screen the rows also stood 24 px apart, so signs lay on each other and the Trade Hall answered on 24; on a 2x phone they don't | 31 px tall, none on another at 1x, 2x or 3x, each answers on 57 px at 2x and 3x. The Long Hall's, Journal's and Hearth's signs step up |
| "You all fell" shows one hero | Only yours was drawn | Up to three others lie behind, in shadow (3D look) |
| The Censer reads as a brick box | It was the Wall Crack; the Censer is a clay pot | The Wall Crack is a broken piece of wall: stepped top, toothed sides, a bigger eye, rubble |

**Already gone.** "Slump falls!" over the ember line: #1706 made the chips wait for a big word (`KINDS=chip tools/slips5zzzzzk.cjs`; that check failed when the opening order was still up, and now waits for it).

**Not checked.** A real phone, fresh testers, and whether Poker Step is noticed in motion. In the 2D look the loss picture still shows your hero alone.

## Batch 16 step 5zzzzzn (25 Dec 2026): keep the fight in view

Checks: `npm run build && node tools/fightview5zzzzzn.cjs <out>` (`PART=map,boss`, `SIZES=`, `PLACES=`, `SEEDS=`, `CLS=`, `SEC=`, `DIST=`; about a minute a run, four at once), `tests/camera.test.ts`, `tests/boss-room.test.ts`. Picture docs/art/fight-view/before-after.jpg. Calls open to Steve's veto.

**The finding** (5zzzzzl, both veterans; in four of six testers' pictures): fight at a room's edge and up to half the screen is black, because the camera held the hero mid-screen even with nothing past the wall.

**Measured first.** The testers' own hands fight in the real 3D build, and about every half second a grid of points over the picture is cast into the room. A point that meets no floor and no far wall is past the walls. Share of fight time with over 40% of the picture past them (Emberwright, seed 1, 18-60 s a run):

| | Rooms, before | Rooms, after | Boss, before | Boss, after |
|---|---|---|---|---|
| **430x932, all five** | **27.6%** | **8.3%** | **31.7%** | **17.6%** |
| Kiln | 62.2 | 39.6 | 62.3 | 49.6 |
| Foundry | 0 | 0 | 34.9 | 34.7 |
| Glarewell | 44.2 | 5.9 | 39.6 | 3.4 |
| Coldmarrow | 0 | 0 | 13.0 | 0 |
| Wrackline | 35.9 | 0 | 14.3 | 4.9 |
| **320x568, all five** | **27.2%** | **5.8%** | **38.1%** | **10.6%** |
| Kiln | 41.7 | 23.7 | 61.5 | 7.2 |
| Foundry | 4.2 | 0 | 60.7 | 27.5 |
| Glarewell | 45.9 | 5.4 | 40.9 | 11.6 |
| Coldmarrow | 0 | 0 | 18.7 | 0 |
| Wrackline | 45.2 | 0 | 8.4 | 6.7 |

One run a cell, and two runs of a fight play out differently: read the two "all five" lines, not one cell. The bar (halved) is met for all fights together at both sizes. Not halved: the Kiln's rooms, the Kiln Mother and the Dowager at 430. On a tall phone those rooms are smaller than the picture, so some dark is left wherever the camera stands.

**The change (call).** `LEAN`, `roomLean` and `leanKeeping` in client/camera.ts, used by GameScene.leanIn, 3D and 2D:
- In a fight the camera moves toward the middle of the floor in view. In mid-room that is no move at all; at a wall your hero stands up to 20% of the width from that side.
- A foe or mark within 340 that would show without the lean holds it back. Off the picture, before and after: foes in reach 0.5-0.9% and 0.1-0.9%, marks you stand by 0-0.2% and 0-0.1%. Your hero never left the clear band after (0.4% before at 320).
- Between fights the camera follows you as before, so the way on is not pushed out of view. The zoom and your hero's size are unchanged.

**The hero under the Snuffers.** Their leap ends on your spot, and #1696's rule told a foe that near to stand still. Now the Banked Queen's Snuffers keep 11 off (their swing reaches 14), step back when they land on you, and stand at your sides (`BOSS_ROOM.snuffGap`, World.snufferRoom). At 320x568, seeds 1-3, share of the fight with more than half of you covered: by foes other than the Queen 31.2 -> 4.4%, by anything 43.8 -> 29.1%. What is left is mostly the Queen herself. No other foe moves differently.

Balance, Coldmarrow t10, average bot, fresh seeds 101-148, five classes: wins 225 -> 229 of 240, boss medians 72-84 s -> 70-82 s.

**Not checked.** A real phone, fresh testers. Group places and raids: see the next part. Landscape and desktop were only looked at in one or two rooms: your hero and foes stay in view, but the room is narrower than the picture there, so the dark at its sides stays. Ask the next panel (5zzzzzq): did the camera ever move in a way you did not want?

### Group places and raids (25 Dec 2026)

The three group places and four raids, each as a party of four with bots, at 430x932 and 320x568. `PLACES=hammerdeep,ashvents,pressworks,crucible,hoard,smeltery,flue` on the same tool. It now also books the boss's body, your friends and how fast the picture slides, and draws only the pictures it saves, so a run takes under a minute.

**Found.** Rooms were fine. In the boss arenas on the large phone, the lean showed *more* dark on average than no lean (18.9 -> 20.8%). It counted the floor alone, so it gave up the far wall, which fills the picture, for the dark below the near edge.

**The fix (call).** `LEAN.wall`, `LEAN.arenaWall`, `withWall` in client/camera.ts: the standing far wall counts as part of the picture (3D only). Friends within 340 now hold the lean back as foes do, and what is held stays below the top bars.

| Emberwright, seed 1, 45 s a run | No lean | Lean | With the fix |
|---|---|---|---|
| Bosses 430, average dark | 18.9% | 20.8% | 15.5% |
| Bosses 320, average dark | 9.2 | 9.6 | 7.6 |
| Rooms 430, average dark | 35.8 | 33.2 | 33.1 |
| Rooms 320, average dark | 34.6 | 25.3 | 25.8 |
| Rooms 430, time over 40% dark | 28.2 | 4.6 | 2.7 |
| Rooms 320, time over 40% dark | 26.6 | 0 | 0 |

- As Bulwark and Lumen (seed 2, bosses, no lean against the fix): 16.6 -> 14.3% at 430, 6.4 -> 4.7% at 320.
- Boss over a third off the picture or under a bar, while within 340: 0% in every run with the fix. Your hero outside the clear band: 0-0.4% averaged over the seven places.
- Marks you stand by, floor off the picture: 2.1 -> 1.2% and 1.7 -> 0.8% (Emberwright bosses); 1.0 -> 0.6% and 0 -> 0.7% (Bulwark and Lumen).
- Friends hidden, bosses: 0.3-0.5 -> 0.5-1.0% at 430; 2.9 -> 3.7% and 5.7 -> 4.6% at 320. No clear change. The most is a tank at Uncle Glut on the small phone, 23% before and after: friends stand under the bars there.
- Solo places, seeds 1-2, #1713 against the fix: bosses 27.2 -> 23.5% dark at 430 and 20.9 -> 17.5% at 320; rooms the same (three more seeds in three places at 320: 28.3 and 28.4%).

**Left.** The picture slides about twice as fast as with no lean in boss fights at 430 (11 -> 17-22 px a second). Hammerdeep's narrow rooms at 430 are smaller than the picture. Grandmother Slag's middle is off the picture for much of a ranged hero's fight, with or without the lean: she stands over 340 away. Picture docs/art/fight-view/raids.jpg (Colossus with the lean, then with the fix; Grandmother Slag). A real phone and fresh testers are not checked.

## Batch 16 step 5zzzzzu (25 Dec 2026): the slips from 5zzzzzq

Words and looks are design calls open to Steve's veto. No fight number changed. Check: `tools/slips5zzzzzu.cjs` (main fails fire, marks at both sizes and class at 320; its Delve button never named a Key). Picture docs/art/slips-5zzzzzu/before-after.jpg.

| What testers met | Now |
|---|---|
| Turning Fire fills the screen with pink stripes, safe floor hard to find (veteran) | One cone picture was stretched to any reach, so on her 900-long cones the hatch's stripes were wider than a hero and the bare brick between them read as gaps. A 3D cone 500 long or more is one even tint with a fine hatch and a thin edge (`paintWideCone`, client/hd2d/renderer.ts), so bare floor is safe floor. The cone that lands next is the strongest. Floor in the cones that looks bare: 53-58% -> 21-29% (what is left is eggs, bodies and firelight). The same goes for every other cone that long. 2D never had the stripes |
| The next-step mark is drawn through the boss's name when the bar folds (veteran control) | While the name stands on the bar, the marks are 5 px ticks at its lower edge |
| "Cleared! +75 health" under the Sealed Jar's banner at 320 (small phone) | Not an overlap: the picture shows the word fading out under the banner, and at 320 Large the two keep 15 px or more over the word's whole life, whichever comes first. At 430 its opening swell touched the banner's box by 2-3 px; the swell is gone while a banner is up |
| After a won Key the big DELVE button starts a plain delve (veteran control) | Back from a Key, the button and the place line name the Key it starts ("Kiln Depths Key +11"), won or lost, as "Key again" on the end screen does. Picking a place, a tier, a Dare or a class puts the plain delve back, as does playing one. It is forgotten when the page reloads |
| Class names on the Hero tab in two letterings at 320 (small phone control) | Where "Emberwright" doesn't fit in the sign hand, all five take the reading hand. It was so at the normal size too |
| The Taster's Ring says one lost effect where two may go (veteran) | Checked: both would go, and both were on the line, but the second was given by the worn ring's own name ("The Dowager's Shawl"). It now has its power's name, as the worn piece's card has it: "You lose Hot Rim: Your crits hit 25% harder and Wanderer's Wake" |
| A hero under the boss bar in the Ashvents arena (casual, 430) | Gone since #1715, no change here: at the far wall your hero's head stands 51 px or more under the bar at 430. At 320 up to 13 px of it can go behind the bar, the room the camera gives up on purpose for the boss (`WATCH.give`) |

**Left.** At 320 in a party, your hero at the far wall can stand behind the party's health rows. **Not checked:** a real phone, fresh testers.

## Batch 16 step 5zzzzzr (25 Dec 2026): one thing at a time on the hero

Checks: `npm run build && node tools/heroalone5zzzzzr.cjs <out>` (`PART=map,boss`, `SIZES=`, `PLACES=`, `CLS=`, `SEC=`, `DIST=`, `SNAP=`; 20 runs take 4-5 minutes, so slice it), `tests/herospace-5zzzzzr.test.ts`. Picture docs/art/hero-alone/before-after.jpg (top before, bottom after, the same moments). Calls open to Steve's veto.

**The finding** (5zzzzzq): over eight panels, 19 of 48 testers lost most Clarity to things drawn over their hero.

**Measured first.** The testers' own hands play each fight, stepped by hand, so both builds play the very same one. Your hero's space is the figure and a third of its height round it. Emberwright, seed 1, 30 s a run, five solo places:

| | 320 rooms | 320 bosses | 430 rooms | 430 bosses |
|---|---|---|---|---|
| **Things in the space, on average** | **1.46 -> 0.47** | **1.10 -> 0.59** | **1.48 -> 0.47** | **1.07 -> 0.58** |
| of them damage numbers | 0.50 -> 0.02 | 0.35 -> 0 | 0.51 -> 0.02 | 0.31 -> 0 |
| of them foes' bodies | 0.82 -> 0.44 | 0.71 -> 0.58 | 0.81 -> 0.44 | 0.71 -> 0.58 |
| Time with 3 or more | 21.4 -> 5.5% | 10.2 -> 1.8% | 20.9 -> 5.2% | 10.4 -> 1.6% |
| Figure with a foe's body behind it | 13.3 -> 5.6% | 17.2 -> 13.7% | 13.3 -> 5.6% | 17.1 -> 13.8% |
| Figure painted over in 3D | 2.3 -> 0.7% | 2.3 -> 0.7% | 2.5 -> 0.8% | 2.2 -> 0.8% |

So words were hardly ever printed on the figure itself (0-0.2%): earlier fixes had moved each one just off it, and together they made a ring round it. What hid you were the numbers in that ring and the bodies behind you.

**The rule (call)**, client/herospace.ts, 3D and 2D:
1. **Your hero.** Nothing is painted on the figure: foes' red edges and the red ring now go under it (3D).
2. **The danger**: marks on the floor and the red ring.
3. **One word**: what hit you, over your head.
4. **All else stays out.** A foe's name goes and its bar steps out. Of the damage numbers that would land there, the biggest is drawn, just outside; the rest are left off. Trash and elites on top of you are drawn beside you, by their 3D size (it was the 2D sheet's, a third of a hound's width), up to 48 units off, feet and all. What still stands behind you, a boss mostly, loses 60% of its light right round your figure while bodies crowd you (3D).

**What it costs.** Fewer damage numbers: Cutwick at 320, Coldmarrow and Hammerdeep, numbers on screen 2.0 -> 0.8 in rooms, 1.0 -> 0.7 at bosses. A foe on top of you is drawn off its true spot; its red wedge is not.

**Cutwick and a party of four** (320, Coldmarrow and Hammerdeep, 20 s): things 2.52 -> 0.80 in rooms, 1.20 -> 0.61 at bosses. The Coldmarrow room lasted only 5 s.

**Six picture testers.** 11 crowded moments, each before and after; a tester saw each moment once, mixed. Right on their hero: 33 of 33 before, 33 of 33 after. Over the 90% bar, but the old game passes it too, so pointing does not show the change (a still picture gives time to look). "How quickly did you find it", 1 to 5: 2.8 -> 3.4; better in 8 moments, the same in 3, worse in none.

**Left.** Bosses' bodies behind you are dimmed, not moved (Dowager 28% of the figure before and after, Kiln Mother 27 -> 25%). All six testers said a white glare washes the hero out in the Glarewell moments. (Fixed 25 Dec 2026, next section.) A long hit name is most of a 320 px screen wide. **Not checked:** a real phone, fresh players, landscape, the other raids, the 2D view by eye.

## The white glare on the hero (25 Dec 2026, left by step 5zzzzzr)

Checks: `npm run build && node tools/herowhite.cjs <out>` (`SIZES=`, `PART=map,boss`, `PLACES=`, `CLS=`, `SEC=`, `DIST=`), `tests/herowhite.test.ts`. Picture docs/art/hero-white/before-after.jpg (top before, bottom after).

**Two causes, neither of them the room's light.**
1. The second of the Emberwright's four hit frames was a plain white cut-out in the free pack, and the 3D bloom spread it. Every hit, in every place, blanked the figure for about 0.06 s. No other hero has such a frame. It is left out now; the flinch, the red ring and the red screen edge still say you were hit.
2. When a Glare lands the whole screen washes pale (0.55, or 0.33 if you hid), and the wash lay over the hero. In 3D it now fades in round the figure (HERO_SPACE.wash); the 2D look always drew it under the hero. The same goes for the wash when a boss falls. The flash, the cast bar and the shadows to hide in are as before.

**Measured**, Glarewell, Emberwright, seed 1, the same fight replayed on both builds:

| | 320 | 430 |
|---|---|---|
| Rooms: fight time with the figure a pale blot | 2.6 -> 0% | 3.1 -> 0% |
| Boss: the same | 0.5 -> 0% | 0.5 -> 0% |
| Light and dark left in the figure in the wash (61 without it) | 47.4 -> 56.5 | 47.0 -> 56.1 |

That wash was a Glare hidden from (0.33 at most). One that hits you was only looked at in the picture. The boss runs are 14 s before and 12 s after. **Not checked:** a real phone, fresh testers. Calls, open to Steve's veto: both.

## Batch 16 step 5zzzzzt (25 Dec 2026): every chip and icon answers a tap

Both veterans in the 5zzzzzq panel asked for it. I tapped every chip, tag and icon in the fight, Bags and Hero tab on main (320 and 430 px), listed what answered, and filled the gaps. No new words stand on the screen.

**The rule now (`client/tips.ts`).** Anything with a tip that isn't a button opens it on a tap; a second tap closes it. Before, each box needed its own listener, so a new chip was silent on a phone until someone remembered. A tap still works if the chip is redrawn under your finger. The foe frame's tips open under it, so they don't cover your health.

### The list: the fight

| On screen | A tap on main | A tap now |
|---|---|---|
| Effects on you: Shielded, Hot Heels, Ward, Stored dmg, "ready", Pressed, Swallowed, Decree, Spent, spread marks, Summons, Island sinks, ember and hearth jobs, Mythic and Treasure powers, set chips ("Planted"), "+N" | Its line | The same |
| "Kiln Brand 4s", "Vents", "Tithe", TOGETHER rings | "Gold circles hit hard..." | The same |
| "Snuffed Out", "Banked Coal", "Downstroke" chips | The same gold-circle line, which was wrong for these | What that circle does |
| Omens, goal line, run level | Its line | The same |
| "Felled by an empty gold circle" | Nothing said what it was | "Felled by Kiln Brand (gold circle)" (or Vents, Downstroke); a tap says what gold circles do. Same on the loss screen |
| Foe frame: Warded, Mirror Ward, Armor | Its line | The same |
| Foe frame: Named and its trait, boss version, Objective, Stunned, boil-over, two flames, phase | Nothing | What it is, never how to beat it (mystery.md) |
| Marks on the boss's bar, "Next at 80%" | Nothing | The boss changes there |
| Clock with a Key | Nothing | Key level and par time |
| Resource bar | Nothing | What Heat, Resolve and the rest are for |
| Party rows: picture, name, bot mark, tags | Nothing | Name, class, role, bot or not, and what the tag means |
| Boss revives chip | Had a line, but taps passed through it | Its line |

### The list: Bags and Hero tab

| On screen | A tap on main | A tap now |
|---|---|---|
| Gear tiles, "Best in slot", verdicts | The piece's card | The same |
| Fork, spool and other set marks on a tile | The card, which never said what the mark was | The card's set name wears the same mark |
| Gear score | Nothing | What it is |
| Embers | Nothing | What they are for |
| Stats | Its line | The same |
| The class, skill, stance or trick already picked | Nothing | Its line |

**Left out on purpose.** Skill buttons and Roll act the moment you press; Pause explains them. As the Lumen a tap on a party row aims your heal. Plain clocks (no Key), health numbers and section headings say what they are.

**For the next chip.** Use `tipAttr` or `tipWord` with a line in `sim/content/chiptips.ts`, and give the word `pointer-events: auto`, because the HUD lets taps through to the thumb stick. A new gold circle gets its name in `sim/content/soaks.ts`; the chip, the blow and the loss screen all read it there.

**Check:** `npm run build && node tools/chipaudit5zzzzzt.cjs <out>` taps the ones that were silent, at both sizes, in about a minute. `tests/chip-taps-5zzzzzt.test.ts` holds the lines.

**Also.** A tester's `tap` in `tools/playdriver.cjs` now reports the tip it opened. Tips close after 6 s of real time, even while the tester's game stands still, which may be why testers said the level badge "does nothing". Not proved.

**Design calls, open to Steve's veto.** All the new lines, "(gold circle)" after the name, and the mark by the set name in the gear card.

**Not checked.** A real phone, the 3D look, fresh testers. The lines for boss versions, two flames, phases and boil-over were not tapped in a live fight. Picture: docs/art/chip-taps/taps-320.jpg.

## Foe tags stand apart (25 Dec 2026, from the 5zzzzzv panel)

Checks: `npm run build && node tools/foetags.cjs <out>` (`PART=map,boss`, `SIZES=`, `PLACES=`, `CLS=`, `SEC=`, `DIST=`, `SNAP=`; ten runs take about a minute and a half), `tests/foetags.test.ts`. Picture docs/art/foe-tags/before-after.jpg (top before, bottom after, the same moments).

**The finding.** Five of six testers lost most Clarity to foes' names, bars and bodies on top of each other.

**Measured first.** A tag is a foe's name and health bar. The same fights replayed on both builds, 3D, Emberwright, seed 1, up to 20 s each: rooms from the second fight on in the five solo places; bosses from 40% health in the Kiln, Coldmarrow, Wrackline and Hammerdeep (the Dowager and the Glass Heir showed no helpers with tags, nor did Iron Uncle in his 20 s).

| | 320 rooms | 430 rooms | 320 bosses | 430 bosses |
|---|---|---|---|---|
| **Time with two tags touching** | **14.7 -> 0%** | **16.4 -> 0%** | **1.7 -> 0%** | **1.3 -> 0%** |
| Tags standing off their own foe | 36 -> 8% | 34 -> 7% | 21 -> 3% | 20 -> 3% |
| Tags up at once | 2.8 -> 1.0 | 4.1 -> 1.8 | 0.6 -> 0.2 | 0.7 -> 0.3 |
| of them with a name | 1.3 -> 0.6 | 2.7 -> 1.2 | 0.4 -> 0.2 | 0.5 -> 0.2 |
| Foes with another's tag on them | 0.59 -> 0.41 | 0.74 -> 0.57 | 0.13 -> 0.01 | 0.11 -> 0.01 |
| Casts that show their bar | 105 -> 104 of 145 | 173 -> 168 of 173 | none | none |

So the old rule mostly kept tags off each other by stacking them up, and that made the heap: a third stood by some other foe. The Cutwick in Coldmarrow and with a party in the Hammerdeep: touching 2.1 -> 0% (320) and 20 -> 0% (430).

**The rule (call)**, client/foetags.ts, 3D and 2D:
1. **At its own foe.** Over its head, or up to 14 px aside. Never stacked.
2. **Who goes first.** A foe mid-cast, the foe in the target frame, tags already up, then the nearest.
3. **No room.** The name goes, then the bar. A foe mid-cast steps over what is in its way instead: its bar is what you stop.
4. **One name a kind.** Of five Snuffers one says so.
5. **Nothing to say.** A full bar with no name isn't drawn.

Tags also give way to your hero's space (herospace.ts, unchanged), the HUD, the party frames and a hit's name. It replaces the older patches: stacking, the name-twice rules, the slide out from the party frames and the nudge off your figure.

**What it costs.** Fewer tags: in a pack you see a foe's health only where there is room for its bar, so some hurt foes show none. At 430 names and bars come and go about as often as before (2.3 -> 2.4 a second), and more for the Cutwick (1.2 -> 2.5); at 320 less (3.5 -> 2.0).

**Left.** Bodies still overlap bodies: this moves tags, not foes. The 41 casts at 320 with no bar are nearly all in the Foundry, as before; I think they are foes up under the foe frame, not traced. **Not checked:** a real phone, fresh players, landscape, raids; 2D only in one Foundry room. Calls, open to Steve's veto: all of it.

## Batch 19 step 4 (25 Dec 2026): the slips the third scoring found
Words and places are design calls open to Steve's veto. No fight number changed. Check: `npm run build && node tools/slips19s4.cjs <out>` (about a minute).

| Slip | Before | Now |
|---|---|---|
| a. A new hero's Omen banner | Two lines at 320, 51 px | One line, 23 px: "Foe trick: Warded. Foes shield themselves once." (`OMENS[].short`). The whole rule is in the pause menu |
| b. The win's headline on the detail screen | "Cousin Fork falls. Wick will hear of this.", two lines at 320 for 11 of 12 bosses | "Cousin Fork falls.", one line for all 12. A headline that still wraps breaks evenly |
| c. Embers on a loss | "Kept 12", the tile +16 | Both 16: what the foes' bags paid counts as carried, on a win too. A Deed's or a set's embers keep their own line. The Deeper Door says "and 18 more embers", what it pays |
| d. The way arrow under the Omen strip | 4 px under it, pointing up at an icon | At least 26 px under it |
| e. The Forge's sign past the caps | "Refire ready" and "Refire" | "Refire" |
| f. A friend's name and bar don't answer a tap | | Left as it is: the rows lie where a left thumb steers, and a row that takes the touch stops your hero in a fight. The class picture and the tags answer (step 5zzzzzt); a Lumen's rows take a tap because it aims her heal |
| g. The Omens tip | Eight Omens: 110 words, 78% of a 320x568 screen | 35 words, 55%: a name and a few words each. The whole rules are in the pause menu |
| h. A room's name over the foe frame's name | | Not a fault: while a banner speaks, the foe's name moves onto its health bar ("Hound 100%") and the banner takes the name's row (step 5zzzy). In 40 looks at each size no name was lost and no bar covered. `uxaudit` counted the empty row; it now checks the bar instead |

## Batch 19 step 5 (25 Dec 2026): words with one meaning, and foe words a new player gets
Words are design calls open to Steve's veto. Check: `npm run build && node tools/foewords19s5.cjs <out>` (about a minute). Picture: docs/art/foe-words/before-after.jpg.

**Asked first.** Three fresh picture testers (played by Claude: a puzzle player, a 12-year-old, a bus player with English as a second language) saw each word shut, then with its tip open, on main 1246a7a at 390x844. Three new ones saw the new words. "Clear" is a tester saying the screen or its tip told them, and being right.

| Word | Clear before | Why it failed | Now | Clear after |
|---|---|---|---|---|
| Named | 3 of 3 with the tip | Its tip never said which trait while the shield was up | The word is kept; the tip always names the trait | 3 of 3 |
| Warded | 3 of 3 with the tip | Two looked for the shield at the bar's far end | "It is the striped part of the bar." | 3 of 3 |
| Vengeful | 0 of 3 | "It bursts where it falls": falls over? hurts me? when? | "A moment after it dies it blows up, and hurts you if you are near." | 3 of 3 |
| Cracked 20% (jar) | 0 of 3 | Could be nothing, or harm. A boss also Cracks, which means double damage | "Bad Omen + loot 20%", still three lines | 3 of 3 that it is good and bad; none could say what the Omen does |
| iLvl | 3 of 3 that higher is stronger, 0 of 3 sure of the letters | Never spelled out | The gear score line says "item level (iLvl)" | 3 of 3 |

With the tip shut, Named, Vengeful and Warded are still guesses: the row asks for the screen or its tip, and nothing new was put on the screen. Brood's line says "dies" too, for the same reason as Vengeful; not asked.

**Embers.** Quick Study said "Embers give 25% more experience". It also did nothing: it raised only run experience, which comes from pickups the Halls maps don't have. Bot runs in all five solo places collected none, with or without it. Now "Your hero gains 25% more experience", and it does, at the end of the delve (`applyRun`). A hero at the top level still gets nothing from it.

**Left.** Testers could not say what a Spark or a Relic is from the jar's sign alone; a player has picked both by then. **Not checked:** a real phone, real people, how much faster heroes level with Quick Study.

## Batch 19 step 7 (25 Dec 2026): did the foe tags fix the heap?
**Yes.** Three fresh picture testers (played by Claude: a puzzle player, a 12-year-old, a role-playing gamer) match a bar to its foe 93% of the time, up from 77%.

**How.** The same fights on 895f7ae (before) and 9e5e674 (#1726, after), which differ only in drawing: 3D, Emberwright, seed 1, the five solo places, rooms from the second on, 320 and 430. 21 moments, picked by one rule for both builds (four foes in the open part of the screen, 3 s apart). Foes carry letters and up to three bars, picked by chance, carry numbers. A tester saw each moment once, from one build, mixed, without being told there were two. Main's tag rule is the same as 9e5e674's, and its 320 rooms still read 0% touching.

**Does the question tell the builds apart?** Yes, where "point at your hero" did not. Before any tester, a plain rule (the nearest body under the bar) scored 49 of 63 before and 39 of 47 after.

| | Before | After |
|---|---|---|
| **Whose bar is this: right** | **72 of 93 (77%)** | **65 of 70 (93%)** |
| "Can't tell" / wrong | 17 / 4 | 3 / 2 |
| at 320 | 30 of 45 (67%) | 23 of 26 (88%) |
| at 430 | 42 of 48 | 42 of 44 |
| its foe stands clear | 57 of 63 | 56 of 56 |
| its foe shares a spot with others (any of them counts) | 15 of 30 | 9 of 14 |
| Ease, 1 to 5 | 2.0 | 3.1 |
| What is this foe called: right / not shown / can't tell / wrong | 30 / 13 / 2 / 1 | 21 / 23 / 3 / 0 |
| A hurt foe's health: right / not shown / can't tell | 8 / 0 / 7 | 7 / 6 / 2 |

By moment, ease went up in 15, stayed in 4 and fell in 2. One of the three gave the new pictures a slightly lower ease (2.7 -> 2.4), with more right.

**What it costs, seen.** Half the foes asked about show no name now, against 13 of 46 before: one name a kind, and a name goes first. No tester got a name wrong in the new pictures (one did in the old). Health is known about as often; what was "can't tell" is now mostly "not shown".

**N2 passes**, a judgement: this was its one open major. **Left, minor:** foes on one spot, where bodies cover bodies and no tag can help; a bar without a name can seem to belong to the name beside it; the gold arrow over a fight.

**Not checked:** real people, a real phone, moving pictures (a still gives time to look), bosses, parties, other classes, 2D. Small numbers: a few answers either way move a row. Pictures again: `ASK=3 DPR=2 PART=map DIST=<build> node tools/foetags.cjs <out>`; questions, answers and scoring: project files horders/design/batch19-step7/.

## Batch 20 step 3 (25 Dec 2026): the chest's words say what they mean
Words are design calls open to Steve's veto. No fight number changed and no line was added to a screen. Check: `npm run build && node tools/chestwords20s3.cjs <out>` (about 30 s, four phone sizes; main e5e7858 fails it). Picture: docs/art/chest-words/before-after.jpg.

| Found by the three veterans | Why it failed | Now |
|---|---|---|
| "-3.6% damage" over a ring whose card has more damage than the worn one | The line counts damage per hit, attack speed and crits together; the card's "damage" is one stat | The line says **firepower** wherever it is said: chest, end screens, Bags, Equip best. "Damage" on a piece is only the one stat. A tap on the chest's line or on the word on the item's card in the Bags says what firepower is |
| "an effect lost" | Only the item's card named it | "loses Splitting Cinders", on the chest, the end screens and the Bags rows, also when the new piece brings another effect. "Higher iLvl, but you lose an effect" names it too. The item's card leaves it out of the first line, as the line under it says it in full |
| "+437 XP" at the top level | The chest was the one screen left that said it | Gone, unless this win reached the top level |
| Delve opened on a raid with no Key | Not a real player's case as seen: the tester's old hero was in a browser that had never told of a door, so every door it had not entered counted as news and the last one was picked | Several unknown doors at once in a browser that never told of one are not news. A door that really opens is still picked once |
| "Your best Key (+22) lifts this one to +19" | Said what, not why | "You won a +22, so no Key goes under +19." |
| 627 health in 1.4 s to "Kindled Dead", with only "Fire Circle!" on screen | The screen was right: Fire Circle is the hit's one name (step 5zj). "Kindled Dead" stood in the tester's own log. A circle at Key +19 deals about 218, so this was about three circles at once, from foes that died together | Words unchanged; the tester's log now says Fire Circle. The size of it is a balance matter: off Keys a circle is capped at 15% of health, on Keys it is not |

**Also looked at: the Emberwright's three big Spark cards** (#1746), at 320 (normal and Large text), 360 and 390. Cards and hold tips fit and match the fight. One slip: Conflagration's tip said the target takes "one and a half times the orb's damage again"; now "another one and a half times the orb's damage".

**Not checked:** a real phone, fresh testers on "firepower".
