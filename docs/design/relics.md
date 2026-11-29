# Relics: the launch twelve

*Design, 29 Nov 2026. Checkpoint 4 item "Relics to about 12" ([vision/vision.md](vision/vision.md) section 9, [roadmap.md](roadmap.md) "What changes"). Pillar: replay value (one Relic gives the run a theme). Follows [world.md](world.md): plain kiln and pottery words, no banned word, no Ember-/Cinder-/Ash-/Smolder- prefix.*

You pick 1 of 2 after the door guard, so a Relic only plays in the boss fight (Deep Pocket also on the way home). Each one bends one rule and has a cost. Code: `sim/content/relics.ts` (text and `RELIC` tuning), hooks in `sim/world.ts`, Deep Pocket in `sim/hero.ts` `runEmbers`.

| Relic | Rule it bends | Cost | Offered |
|---|---|---|---|
| Spare Wick (CP2) | First fatal blow leaves you at a quarter | 15% less health | Solo only |
| Loose Lid (CP2) | Boss starts with 20% less health | Boils over 30 s sooner | Bosses with Boil-over |
| Fire Brick (CP2) | 30% less damage standing still | 15% more moving | All |
| Slip Glaze (CP2) | Roll back twice as fast | Each roll costs 4% health | All |
| **Warming Pan** | Hits mend you for 4% of their damage | All other healing on you halved | All |
| **Deep Pocket** | A win carries 50% more embers home | A loss carries none | All |
| **Wet Rag** | Blue F ability back twice as fast | Other abilities 15% slower | All |
| **Sand Glass** | Boss boils over 30 s later | Boss hits you 15% harder until then | Bosses with Boil-over |
| **Thin Wall** | 30% harder hits below half health | 10% softer above half | All |
| **Wet Clay** | Your hits slow foes for 2 s (bosses at most 20%) | You move 10% slower | All |
| **Kiln Wash** | One blow turned aside every 8 s | 20% less health | All |
| **Crackle Jar** | Crits hit three times as hard | Crit half as often | All |

**Names.** Searched 29 Nov 2026 exact-phrase on warcraft.wiki.gg and wowpedia (search API), the Slay the Spire relic list and wowsurvivors.com: no match. "Hot Spot" was dropped (a WoW quest object, Fire Plume Ridge Hot Spot). Steve can veto any.

**Balance** (Kiln, average skill REACT=0.3 FORGET=0.2 STEPERR=0.5, HALLS=1, 10 seeds, each Relic forced as the only offer). Tier 3: every class wins 10/10 with every Relic; boss medians 41-75 s, Thin Wall the slowest (Bulwark and Lumen medians about 73 s, top seeds 92-94 s), Loose Lid the fastest. Tier 6, Bulwark / Emberwright / Lumen: every Relic within 1 win of Deep Pocket (which leaves the fight alone, so it is the control): 3-5/10, 8/10, 9-10/10. The tier 6 losses come before the boss, where no Relic plays. Raw tables: /mnt/project-files/horders/classes/relics-cp4/.

**Not here (other threads):** Blueprints decide which Relics are in your pool (CP4 Blueprints thread); today all twelve are in it. Pick and win rates per Relic come from the event log.
