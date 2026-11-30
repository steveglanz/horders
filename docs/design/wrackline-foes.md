# The Wrackline's foes, from jobs (Checkpoint 5)

Design, 29 Nov 2026. Checkpoint 5, fourth place and the last solo one ([vision/vision.md](vision/vision.md) section 9). Same pattern as the Kiln ([kiln-foes.md](kiln-foes.md)), the Foundry ([foundry-foes.md](foundry-foes.md)), the Glarewell ([glarewell-foes.md](glarewell-foes.md)) and the Coldmarrow ([coldmarrow-foes.md](coldmarrow-foes.md)): each place re-glazes 4 or 5 of the 8 jobs and adds one twist foe; packs mix 2 jobs; no two places share a trash list. Names follow [world.md](world.md). Pillars 2 (read it, answer it) and 5 (one world, one voice).

Steve can veto any name; design then brings one searched alternative. Work doesn't wait.

## Before

The Wrackline had only three foes of its own (Shoal Lurker, Barge Hauler, Conchblower) and filled its packs with other places': 4 of its 7 openers and 2 of its fights held a Kiln or Foundry foe. `lurkers` had Hounds, `quayCharge` the Foundry's Kettles, `quaySpitters` and `haulerSpitters` the Kiln's Spouts, `shoalRift` the Kiln's Wall Crack, and `wardenShoal` and `haulerWarden` the Kiln's Urn Wardens. Nameplates showed a hint ("Can't board rafts", "Haul", "Calls the Ebb") instead of the job.

Three foes give two jobs and a twist, and the vision asks for 4 or 5 jobs, so this pass adds two foe kinds: the Wrackline's own spitter and brute, in the slots the Spouts and Urn Wardens filled.

## The roster: four jobs and one twist

Ids of the old foes don't change (saves, netsync, art and sound key on them). Only what players read changes.

| Job | Foe (was) | Tell, as the code has it | Answer |
|---|---|---|---|
| Charger | **Shoal Lurker** (unchanged) | Fast (speed 84), lunges down a red lane (FOE_AI_LUNGERS); swims, so the Ebb doesn't drag it and it surges in the water (WRACK.lurkerSurge); can't climb onto a raft | Stand in the middle of a raft; step aside from the lane |
| Caster | **Barge Hauler** (unchanged) | Haul: a blue, Quenchable 1.6 s cast and a thin line at you; if it lands it yanks you toward it, off your raft (WRACK.haul*) | Quench it, or step out of the line |
| Spitter | **Bilge Pot** (new, id `bilgePot`) | Keeps its distance and lobs a slow circle where you stand (the Spout's Lob: VARIETY.lob*, SPITTERS in sim/world.ts) | Keep moving, or close in on it |
| Brute | **Bollard** (new, id `bollard`) | Slow, heavy; a red ring slam round it (the Urn Warden's slam, 1.2 s); the Ebb drags it to the drain, which wears it down | Walk out of the slam, and let the water take it while you ride a raft |
| Twist | **Conchblower** (unchanged) | Conch Call: a Quenchable blast that brings the next Ebb sooner (CONCH) | Quench its call, and be near a raft when the water turns |

The nameplate's second line is the job (Charger, Caster, Spitter, Brute) and, for the twist, "Quench its call", as in the other places.

Every job here is answered with the rafts and the Ebb, the Wrackline's own verb: stand where the Lurker can't reach, keep the Haul from pulling you off, keep moving on a moving floor, let the water take the brute, and keep the Ebb on its clock.

**The new kinds share code, not names.** The Bilge Pot moves and lobs as the Spout does (it joins FOE_AI_OWN_MOVE and the new SPITTERS set, which also covers the Spitter situations of site cards and Reaching Light); the Bollard slams as the Urn Warden does ("Bollard Slam"). Same stats as the foes they replace, so the fights measure the same. Neither is in KILNTRASH_ONE (they double in a trash pack, as the Spout and Warden did). Both drift with the Ebb like every foe but the Lurker and the Conchblower. NEW_FOES (the Seen bits) is unchanged. REINFORCE_KINDS keeps the Lurker.

**Art:** since 30 Nov the Bilge Pot and the Bollard have their own hand-drawn bodies (client/textures.ts `drawBilgePot`, `drawBollard`): Court clay half-dipped in sea-slate glaze, barnacles, barge rope and lantern-amber eyes. Before and after shots in [docs/art/wrackline-foes](../art/wrackline-foes/README.md). Until then they wore teal re-glazes of the Spout and Urn Warden. Since 30 Nov (HD-2D step 4f) the 3D view draws all five Wrackline foes as 48 px pixel art instead (client/hd2d/foes48.ts, [docs/art/wrackline-foes48](../art/wrackline-foes48/README.md)); the 2D sheets stay for the 2D view. The Bollard's death is a big one, as the Warden's.

## The packs

Openers (trash: twice the foes at 30% health; a pack's single special foe keeps its count, sim/halls.ts). Every opener is two jobs, and no other place uses it.

| Id | Name | Foes (before trash doubling) | Jobs |
|---|---|---|---|
| haulers | The Barge Hauler | 1 Barge Hauler, 2 Shoal Lurkers (kept) | caster + charger |
| wardenShoal | Bollards in the Shoals (was Warden in the Shoals) | 2 Bollards, 3 Shoal Lurkers | brute + charger |
| quaySpitters | Bilge Pots on the Quay (was Spouts on the Quay) | 2 Bilge Pots, 2 Shoal Lurkers | spitter + charger |
| conch | The Conchblower | 1 Conchblower, 2 Shoal Lurkers (kept) | twist + charger |
| bollardPots (new) | The Bollard and the Bilge Pots | 1 Bollard, 2 Bilge Pots | brute + spitter |

Named: `twoHaulers` (kept), `wardenShoal` (also an opener, as before), `haulerSpitters` Hauler and Bilge Pots (caster + spitter; was Hauler and Spouts).

Hard (door guard): `haulerWarden` Hauler and Bollard (caster + brute + charger; was Hauler and Warden) or `twoHaulers` (kept).

Left the Wrackline's lists: `lurkers` (Hounds), `quayCharge` (Kettles) and `shoalRift` (the Wall Crack). Their definitions stay (screenshot tools and tests route through them).

## Names searched (29 Nov 2026)

warcraft.wiki.gg (MediaWiki API: exact title and exact-phrase search), wowpedia (exact title), eleven pages of wowsurvivors.com (home, guides, builds, equipment, how to play, paladin build, progression, talents, tier list, updates, warrior build) and a web search for each as a game enemy:

- **Bilge Pot**: no page on either wiki, 0 exact-phrase hits on warcraft.wiki.gg, not on wowsurvivors.com, no game enemy of that name on the web. A pot word, like the Foundry's Twin Jug. ("Bailer" was the first idea: no page, but warcraft.wiki.gg has the Speedbarge Bailer, a WoW shield, so it was dropped.)
- **Bollard**: no page on either wiki; 1 exact-phrase hit on warcraft.wiki.gg (GM Island, an object, not a creature); not on wowsurvivors.com; no game enemy of that name on the web. The squat mooring post barges tie up to. Close in sound to the Foundry's Ballast; they never share a place.
- **Shoal Lurker**, **Barge Hauler**, **Conchblower**: no page on warcraft.wiki.gg and 0 exact-phrase hits; not on wowsurvivors.com. Kept.

## Balance check

Smallest grid that answers "did the Wrackline get harder or easier": average skill (REACT=0.3 FORGET=0.2 STEPERR=0.5), HALLS=1, seeds 1-20, 5 classes, the Wrackline at t13 and t15 with heroes-r2 hero-t13-0. No other place's lists change. Bar: within 3 of 20. Results are in the PR body; grid copy in /mnt/project-files/horders/design/wrackline-foes/.

## Open

- Sound: the Bilge Pot's lob and the Bollard's slam are still the Spout's and Warden's sounds. (Art done 30 Nov, docs/art/wrackline-foes.)
- Next place: the Hammerdeep (teams/design.md item 7c). After it, every place has its own trash list; the shared group and raid fights stay until their places come back (vision: raids are held for later seasons).
