# The Coldmarrow's foes, from jobs (Checkpoint 5)

Design, 29 Nov 2026. Checkpoint 5, third place ([vision/vision.md](vision/vision.md) section 9). Same pattern as the Kiln ([kiln-foes.md](kiln-foes.md)), the Foundry ([foundry-foes.md](foundry-foes.md)) and the Glarewell ([glarewell-foes.md](glarewell-foes.md)): each place re-glazes 4 or 5 of the 8 jobs and adds one twist foe; packs mix 2 jobs; no two places share a trash list. Names follow [world.md](world.md). Pillars 2 (read it, answer it) and 5 (one world, one voice).

Steve can veto any name; design then brings one searched alternative. Work doesn't wait.

## Before

The Coldmarrow already used only its own five foes (Rimehound, Snuffer, Frost Warden, Hoarfrost Weaver, Dimhorn), and no other place used them. But 2 of its 7 openers were a single job (`rimepack`, five hounds; `frostwardens`, two Wardens), `frostwardens` was also a named fight, and `snuffers` was both an opener and a hard fight. Nameplates showed a hint ("Frost-touched", "Dims your coal") instead of the job. "Frost Warden" breaks the WoW name rule: the Drakkari Frost Warden is an elite ice troll in the Throne of Thunder ([warcraft.wiki.gg](https://warcraft.wiki.gg/wiki/Drakkari_Frost_Warden)), and Icecrown Citadel has Frostwarden Handlers, Sorceresses and Warriors.

## The roster: four jobs and one twist

Ids in the code don't change (saves, netsync, art and sound key on them). Only what players read changes.

| Job | Foe (was) | Tell, as the code has it | Answer |
|---|---|---|---|
| Charger | **Rimehound** (unchanged) | Fast (speed 92), lunges down a red lane (FOE_AI_LUNGERS); every kill feeds your coal | Step aside from the lane, and kill it to feed your coal |
| Swarm | **Snuffer** (unchanged) | Slow, comes in numbers (Nhevra's tides too); its swing dims your coal (COLD.snufferDim) | Kill it before it reaches you |
| Brute | **Frost Jar** (Frost Warden) | Heavy hits; takes x0.4 damage outside every coal's light, x1.4 inside (COLD.wardenCold/wardenWarm) | Fight it inside your coal's light |
| Caster | **Hoarfrost Weaver** (unchanged) | Frost Lace: a blue cast bar and a ring at your feet, interruptible | Step out of the ring, or Quench it |
| Twist | **Dimhorn** (unchanged) | Hangs just outside your coal's light; time in the dark builds its Dark Call, which brings hounds | Keep it inside your coal's light, where its horn can't sound |

The nameplate's second line is the job (Charger, Swarm, Brute, Caster) and, for the twist, "Keep it in your light", as in the other places.

Every job here is answered with the coal's light, the Coldmarrow's own verb: the Kiln teaches step aside, walk out, Quench and break the mender; the Foundry walk round a shield, drag a ring, keep a brute walking, break a pair together; the Glarewell pull into the light, hide from a look, burst in the open, keep out of a beam; the Coldmarrow feed your coal, keep the swarm off it, warm the brute and keep the horn lit.

No new foe kinds, so FOE_AI_OWN_MOVE, FOE_AI_LUNGERS, COLD_FED_BY and KILNTRASH_ONE (the Weaver, the Dimhorn and the Frost Jar keep their count in a trash pack) don't change. The Rimehound stays in REINFORCE_KINDS.

## The packs

Openers (trash: twice the foes at 30% health; a pack's single special foe keeps its count, sim/halls.ts). Every opener is two jobs, and no other place uses it.

| Id | Name | Foes (before trash doubling) | Jobs |
|---|---|---|---|
| snufferPack | The Snuffer and the Pack | 1 Snuffer, 3 Rimehounds (kept) | swarm + charger |
| wardenPack | Jar and Rime Pack | 1 Frost Jar, 3 Rimehounds (kept) | brute + charger |
| weaverSnuffers | Weaver and Snuffers | 1 Hoarfrost Weaver, 2 Snuffers (kept) | caster + swarm |
| dimhorn | The Dimhorn | 1 Dimhorn, 2 Snuffers (kept) | twist + swarm |
| jarSnuffers (new) | The Jar and the Snuffers | 1 Frost Jar, 2 Snuffers | brute + swarm |

Named: `weaver` the Hoarfrost Weaver (caster + charger, kept), `wardenPack` Jar and Rime Pack (brute + charger; also an opener, as the Glarewell's `lampeyeBrand` is), `twoWeavers` (caster + charger, kept). `wardenPack` replaces `frostwardens` (one job).

Hard (door guard): `weaverWardens` Weaver and Jar (caster + brute + swarm, kept) or `snuffers` Snuffers in the Dark (swarm + charger, kept; now a hard fight only).

Left the Coldmarrow's lists: `rimepack` and `frostwardens` (one job each), and `snuffers` as an opener. Their definitions stay (screenshot tools and tests route through them); their text uses the new name.

## Names searched (29 Nov 2026)

warcraft.wiki.gg (MediaWiki API: exact title and exact-phrase search), wowpedia (exact title), nine pages of wowsurvivors.com (home, guides, how to play, progression, updates, equipment, builds, tier list, talents) and a web search for each as a game enemy:

- **Frost Warden**: no page of its own, but 4 exact-phrase hits, led by the Drakkari Frost Warden (Throne of Thunder); "Frostwarden" has 6 (Frostwarden Handler, Sorceress and Warrior in Icecrown Citadel). Renamed.
- **Frost Jar**: no page on either wiki and 0 exact-phrase hits on warcraft.wiki.gg; no game enemy of that name on the web; not on wowsurvivors.com. A plain pot word, like the Foundry's Twin Jug.
- **Rimehound** (also "Rime Hound"), **Dimhorn**, **Hoarfrost Weaver**: no page on either wiki, 0 exact-phrase hits on warcraft.wiki.gg, not on wowsurvivors.com, no game enemy of that name on the web. "Hoarfrost" alone is a WoW rare (an ice fury in Frostfire Ridge) and RuneScape and RLCraft have a "Frostweaver"; the full name matches neither, so it is kept.
- **Snuffer**: no page on either wiki; 8 hits on warcraft.wiki.gg, all for the world quest "Shadowflame Snuffer" (Zaralek Cavern), not a creature. Not on wowsurvivors.com. Kept.

## Balance check

Smallest grid that answers "did the Coldmarrow get harder or easier": average skill (REACT=0.3 FORGET=0.2 STEPERR=0.5), HALLS=1, seeds 1-20, 5 classes, the Coldmarrow at t10 and t12 with heroes-r2 hero-t10-0. No other place's lists change. Bar: within 3 of 20. Results are in the PR body; grid copy in /mnt/project-files/horders/design/coldmarrow-foes/.

## Open

- Art: the Frost Jar has its own hand-drawn jar body since the visuals pass of 30 Nov (docs/art/frost-jar-inkpot): cold clay, rime glaze, a lid slid over cold eyes, an icicle-fanged belly crack, an ice-cased fist. Code and tools still say "Frost Warden" (`frostWarden`); only player text changed.
- Coldmarrow bosses stay under the 60 s floor (Nhevra 46-61 s on the gate's seeds 1-6), as before this pass (open design call, horders-glarewell-pacing).
- Next place: the Wrackline (teams/design.md item 7c).
