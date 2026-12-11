# Fusions (top ten step 2, 11 Dec 2026)

Roadmap "The top ten", step 2; why and how they compare with BALL x PIT, Vampire Survivors-style evolutions, Hades II duo boons and Megabonk: [top-ten.md](top-ten.md) section 1.

## The rule
- A Fusion is a card with two parts: one plain Spark and one play-changing Spark of the same class, in the same branch.
- Once you hold both parts (any rank), the next draft shows the Fusion as its **first card**. Every Fusion has a play-changer as a part, so its card only appears after the delve's play-changer is caught, when that card's slot is free.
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

## Next (step 3)
Two Fusions each for the Bulwark, Lumen and Slagbinder, same rule and same checks. Add each to FUSIONS, TALENTS (with `fusion`), BOT_PRIORITY, and tests/fusions.test.ts's class list.
