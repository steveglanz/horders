# Decisions log

Calls Steve has made. Don't reopen them without a reason.

- **18 Nov 2026:** Approved the 4-step build plan in the original design doc.
- **18 Nov 2026:** Title is **Horders**.
- **18 Nov 2026:** Wants a genuinely original game, not an adaptation; don't copy any existing game's names, characters or art.
- **18 Nov 2026:** Dislikes swarms of meaningless monsters. Wants epic, tough fights: hard one-on-one battles, and bigger enemies that need a group, a raid or a very strong hero. The swarm "Hoard the Horde" prototype is paused on the `hoard-prototype` branch.
- **18 Nov 2026:** Core is dungeon runs of tough encounters plus shared world bosses.
- **20 Nov 2026:** Backend is the free Horders Supabase project; the game is hosted at https://horders.netlify.app.
- **20 Nov 2026:** Keep building along the plan without stopping to check in. Deploy only for significant updates (engineering deploys).
- **20 Nov 2026:** Work is split into teams: engineering, game design, skills/abilities, and visuals/animation.

## 20 Nov 2026: the Bulwark's solo edge in the Kiln stays (for now)
With geared heroes, the Bulwark wins the Kiln about 25 points more than the middle classes at tier 6 and sits about 8 points under them at Foundry tier 8. It kills the Kiln Mother as fast as the Emberwright but survives her ground hits far better, and it loses Maelra's damage race. Every general toughness cut cost more in the Foundry than it saved in the Kiln (skills team traces). Decision: accept "strong against swarms, weak in a damage race" as the tank's solo identity until co-op lands, where its toughness goes to the group instead. Revisit if the Kiln gap grows past 25 points, or when the co-op threat rules ship.

## 23 Dec 2026: players pick a class right after the first win
Steve asked whether to pick before the first delve, and how a healer plays before group delves. He picked "Right after the first win": the first delve stays the Emberwright's, then the pick with one line on each class; every class gets an eased first run; bot parties (the Hammerdeep) show at tier 4, not 7. Alone, the Lumen heals itself with its own light and wins as often as the others (bots, casual, tiers 2-5, 64 delves a class: Lumen 50, the rest 47 to 55).
