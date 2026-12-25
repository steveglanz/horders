# Fusions (top ten step 2, 11 Dec 2026)

Roadmap "The top ten", step 2; why and how they compare with BALL x PIT, Vampire Survivors-style evolutions, Hades II duo boons and Megabonk: [top-ten.md](top-ten.md) section 1.

## The rule
- A Fusion is a card with two parts: one plain Spark and one play-changing Spark of the same class, in the same branch.
- Once you hold both parts (any rank), the next draft shows the Fusion as its **first card**. Every Fusion has a play-changer as a part, so its card only appears after the delve's play-changer is caught, when that card's slot is free.
- Since 25 Dec 2026 it doesn't wait for the next draft when the cards on screen have a pick left: the Spark that completes a Fusion turns into the Fusion card in the same place (see "On the spot" below).
- Taking it keeps both parts working and adds the Fusion's own effect, which always changes a **pressed** ability (pillar 1: no new auto-fire).
- Each part's draft card says **"Fuses with X"** (gold line), so no wiki is needed. The Fusion card says "Fusion: A + B" and wears the play-changer frame with a "Fusion" tag; it plays the capstone sting.
- Bots take a Fusion when it is shown, and take a card that completes one (its other part held) before other plain cards, as a player reading the card would.

## The four in step 2 (the free classes)
| Fusion | Parts | Effect (FUSION in sim/content/emberwright.ts) |
|---|---|---|
| **Brush Fire** | Searing Burn + Conflagration (Wildfire) | Flame Wave sets each foe it hits burning for 3 s at 30/s per Searing Burn rank; a foe already burning bursts for 60% of the wave's damage on foes within 100 px |
| **Poker Step** | Quickcast + Long Poker (Kindling) | Blink hits every foe on its path for 75, and the Long Poker fires at once from where you land |
| **Red Spill** | Serrated Edge + Crimson Tide (Bloodletting) | Execution spills its target's bleed onto every foe within 160 px, kill or not: 4 s, at least 5/s per Serrated Edge rank |
| **Shear Spin** | Quick Blades + Whirling Dusk (Tempo) | The swing you land with after Rending Dash is always a Whirling Dusk spin |

Ring of Ash and Killing Rhythm have no Fusion yet; Fusion Blueprints can add them later. Names searched exact-phrase on warcraft.wiki.gg and wowpedia (11 Dec 2026): Poker Step, Red Spill, Shear Spin no hits; Brush Fire one false hit (an item list where "Brush" and "Fire" are in different item names). "Hot Poker" dropped (a Blackrock Caverns mob's "Red-Hot Poker"). Steve may veto any name or line.

## Decisions made while building (11 Dec 2026)
1. **Brush Fire's burn is 30/s per rank, not 10.** At 10/s the path was a trap: bots that followed "Fuses with" took Searing Burn over Twin Cinders/Quickcast and Emberwright won 24/30 at Kiln t3 against 29/30 on main (same seeds). With the burn effect switched off it was 25/30, so the cost was the path, and the Fusion has to pay for it. 30/s: 28/30; 50/s: 29/30. 30 kept (within 3, and not a must-pick).
2. **Bots complete Fusions** (sim/bot.ts botChoose `completes`). Without it bots ignored the line (their branch count skips play-changers) and never reached Brush Fire. With it: a Fusion in 50-70% of delves (the ceiling is 67%: one play-changer in three has none yet).
3. **Done-when reworded:** "taken in 20-50% of delves that offer it" made no sense once bots always take it; the measure is how often a delve reaches one. 30 seeds Kiln t3: Emberwright 19/30 (Brush Fire 10, Poker Step 9), Cutwick 18/30 (9 and 9). No Fusion in over 40% of winning builds (Brush Fire 10/28 = 36%).

## Measured (average skill, Halls, rotating Omens)
- Probe: /mnt/project-files/horders/classes/fusions/fusionprobe.ts (CELLS=kiln:3 SEEDS=1-30 CLS=...; LOSS=1 lists losing builds).
- Kiln t3, seeds 1-30: Emberwright 28/30 (main 29/30), Cutwick 30/30 (main 30/30). Kiln t1 and Foundry t4, seeds 1-10: 10/10 both classes, same as main.
- Gate `CHECK=1 CLASSES=emberwright,duskblade npx tsx tools/matrix.ts`: pass.
- Shots: tools/fusionshots.cjs (desk + phone draft with a Fusion card and a "Fuses with" line); copies in /mnt/project-files/horders/classes/fusions/.

## Step 3: the other three classes (11 Dec 2026)
| Fusion | Parts | Effect |
|---|---|---|
| **Rim Rush** | Momentum + Shield Wake (Vanguard) | Charge brings Rim Smash back at once, and a Rim Smash within 3 s of the Charge deals double damage |
| **Spike Bloom** | Spiked Shield + Thornwall (Retribution) | Raising Anvil Skin hits every foe within 150 px for 60 + 30 per Spiked Shield rank, double on elites and bosses |
| **Noon Flash** | Searing Radiance + High Noon (Dawn) | Each Radiant Burst also fires the High Noon sunbeam (it spends Brilliance as ever; the beam's own 4 s timer runs on) |
| **Lamp Walk** | Gleam Guard + Haven (Grace) | While Sanctuary is up, each Radiant Burst moves it under your feet, so Haven comes along |
| **Crack Line** | Packed Shot + Breakpoint (Clinker) | A charged shot held at least halfway leaves every foe it went through Brittle (after a full shot shatters them) |
| **Hot Coat** | Quickset + Twin Coat (Forge) | Putting on Molten Plating fires a full charged shot at your target at once; the cannon keeps its rhythm |

No Fusion yet for Warpath, Choir of Dawn or Slag Tide (Fusion Blueprints can add them). Names searched exact-phrase on warcraft.wiki.gg and wowpedia (11 Dec 2026): no hits for any of the six. "Follow-Through" dropped (a WoW quest, "Faithless Follow-Through"). Steve may veto any name or line.

### Decisions made while building step 3
1. **Rebound Tide dropped for Hot Coat.** The first Slagbinder pick was Hot Blood + Slag Tide ("each foe the Recoil wave hits takes 1 s off Recoil"). With its effect switched off the probe gave the same seconds to the second, so the bot's Recoil wave almost never hits anything (the gunner leaps away from foes), and the Hot Blood path made those delves slow (192 s against 145 s for Slag Tide runs on main, Kiln t3). Hot Coat uses the Forge branch instead and changes Q, the gunner's main button.
2. **Every effect is on a pressed ability** (Charge/Rim Smash, Anvil Skin, Radiant Burst, the charged shot, Molten Plating); none adds auto-fire. Warpath, Choir of Dawn and High Noon are auto effects, so only High Noon got a Fusion, and its Fusion ties it to a press.

### Measured (average skill, Halls, rotating Omens; main d9a05ef)
Probe as above with `CLS=bulwark,lumen,slagbinder`; wins and average delve seconds, new vs main:
- Kiln t3, seeds 1-30: Bulwark 30/30 both, 133 s vs 138 s; Lumen 30/30 both; Slagbinder 30/30 both, 135 s vs 138 s.
- Foundry t4 (hero-t4), seeds 1-20/30: Lumen 20/20 both, 230 s vs 226 s; Slagbinder 30/30 both, 153 s vs 151 s. Glarewell t7 (hero-t6) Lumen 20/20 both, 207 s vs 203 s.
- A Fusion is reached in 60-67% of delves for all three classes (each one about half of that).
- Watch: Lamp Walk runs are the slowest Lumen runs (222 s vs 206 s with none at Glarewell t7, 6 seeds) and Hot Coat runs at Foundry t4 (170 s vs 137 s for Twin Coat runs on main, 8 seeds; 182 s with its effect off, so the Quickset path is the cost). Both inside the gate; worth a look when event-log pick rates arrive.
- Gate `CHECK=1 CLASSES=bulwark,lumen,slagbinder npx tsx tools/matrix.ts`: pass. Full test suite passes.

All five classes now have two Fusions (10 in all), so top ten step 3 is done.

## Skill tricks (24 Dec 2026)
Won Delver's Keys teach a Fusion's own effect for good, without its parts (loot-chase.md section 45). A new Fusion also needs a row in `TRICKS` (sim/content/tricks.ts); a test fails without it. Past the caps, chests teach more tricks that belong to one skill (sim/content/chesttricks.ts, loot-chase.md section 54).

## On the spot (25 Dec 2026)
**Why.** The 24 Dec Key check logged the first Fusion at 54 and 210 minutes (target 45). Two causes:
- **Too few deals.** Since the two-fight maps and shared deals (a deal gives up to three Sparks), a delve has about 2.2 Spark deals. The first gives the play-changer and never its other half (one card a branch), the second gives the half, and a third seldom comes. So "With your X: brings a stronger card" was a promise most delves broke.
- **The script missed some.** tools/firsthour.cjs doesn't hear a Boss Rush's cards, and all three runs had taken a Fusion in their first Rush, at 21-24 minutes. It now counts a Fusion held at the end as offered.

**Built (design call, open to Steve's veto).** World.leftOfDeal: when the Spark just taken completes a Fusion and the deal has a pick left, the Fusion takes that card's place, instead of the card's next rank. The opening and its rematch keep the old rule (their fights are tuned on it).

**Measured** (fresh sim careers, 24 seeds a class, average bot, solo delves only, no Boss Rush):

| | Before | After |
|---|---|---|
| Careers offered a Fusion by 45 min | 83 of 120 | 120 of 120 |
| Emberwright / Cutwick / Bulwark / Lumen / Slagbinder, of 24 | 16 / 14 / 17 / 17 / 19 | 24 each |
| Delves that offer one | 195 of 2,602 (7%, first 75 min) | 439 of 1,629 (27%, first 45 min) |
| Own Keys won, three hour-14 Emberwright saves, 10 seeds a place | 120 of 150 | 116 of 150 |

**Fill bots keep the old rule.** With it, the Lumen's Smeltery party won 73 of 144 (88 before); with only the real hero getting it, 95. A raid is tuned on the ranks the bots take instead.

**The gate plays 24 seeds, not 6, in Hammerdeep, Glarewell and Wrackline now**, with their baselines rewritten to match (Coldmarrow and Smeltery already did). A new card reshuffles a six-seed cell: the same change read bosses at 50-59 s and 91-96 s there. On 40 seeds a class in the five solo places every boss median stayed 63-82 s and no class's wins moved by more than 4 of 40. Checked again with the cracking last foe (batch 16 step 5zzzzzj) in, before and after: Glarewell Emberwright 67 then 61 s, Wrackline Cutwick 76 then 77, Wrackline Emberwright 66 then 64, Hammerdeep Bulwark 80 then 82, Hammerdeep Lumen 72 then 78.

Not measured: Key wins of the other four classes. Still true: a Spark that completes a Fusion with a delve's very last pick brings nothing. Checks: tests/fusions.test.ts, tools/fusionshots.cjs.
