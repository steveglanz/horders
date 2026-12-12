# Clear on phones, pass 1 (12 Dec 2026)

From a kid's playtest and an AI panel (kid + casual phone player, project files playtesters/reports/2026-12-12-kid-phone/SUMMARY.md): words that didn't say what they do.

- hub-430.png / hub-320.png: town plates carry a plain line under the name (hidden at x2 scale, 320-375 px wide).
- run-430.png / run-320.png / run-land.png: "HEAT fuels skills" on the resource bar; the F tag reads "Stops cast" across the top.
- draft-430.png: Emberwright cards say "Your basic attack"; header "Level 2" with no "last pick".

Shot with tools/playdriver.cjs (hero-t4, 2D) at phone 430x932, p320 320x568 and land 932x430.

## Pass 2 (12 Dec, thread "Clear up the remaining game words")
- `pass2/draft-pro.png`: Spark cards tag what their group does (BRANCH_DOES: "Hit harder", "Burn groups", "Stay alive"...), not Kindling/Wildfire/Ashguard.
- `pass2/hub-430.png`, `pass2/hub-320.png`: the place pill says "Higher tier: tougher foes, more loot · Omens: foe tricks" under the place (not on the home hub).
- `pass2/relic-pro.png`: Relic pick reads "Pick a power for this delve", cards tagged "Lasts this delve".
- End cards: "Blue casts stopped" (was "Casts stopped" / the F ability's name on the mastery tile), lost opening "New skill unlocked: Combustion" (was "The Forge lights one thing for you").

## Pass 3 (12 Dec, thread "Plain card text for every class")
- `pass3/slagbinder-cards.png`, `pass3/lumen-cards.png`: every class's Spark text in plain words ("Your basic attack", "Brittle (takes 15% more damage)", "(skill fuel)", Molten Plating = shield).

## Pass 4 (12 Dec, thread "Fix the phone menus testers got stuck on")
From the second kid + casual panel (playtesters/reports/2026-12-12-kid-phone-2/SUMMARY.md, open items 1, 2, 3, 5).
- `pass4/end-chips-pro.png`, `pass4/end-chips-320.png`: end-screen chips say what they did: "Easy door: +1 card pick" / "Hard door: extra rare loot", "Your power: <Relic>. <what it does>" (full row), "Tough foe: Warded, shields itself", "Hazards: Cave-in", "Foes came: from both sides", "Boss move: Kiln Ripple". Mastery tiles "Red hits dodged", "Gold circles stood in". The Spark row is labelled "Sparks you picked:".
- `pass4/trade-rows-320.png`: Trade Hall talent rows wrap instead of cutting off with "...".
- `pass4/pause-touch.png`: on touch, pause lists each ability with its first sentence (no hold), no keyboard keys, and the class verb's short phone line (ClassDef.verb.touch). The hub's "Level 2: unlock X" drops the key on touch too.
- `pass4/retry-card.png`: a save that lost the opening and then quit the rematch (or closed the app) opens on "The Kiln Mother waits / You keep Combustion... / Back to her door", not the intro lines (opening.ts retryCard). tools/openingcheck.cjs section 3 checks it.
