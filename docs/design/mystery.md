# Keep the mystery, drop the clutter

*Design, 23 Dec 2026.* Steve, 23 Dec: "tooltips for delves give away the entire raid. Some things need to remain a mystery. Don't give instructions for things after 'tutorial mode' is done", and "You've got a lot of info shoved into each screen, which is great for new players then will get annoying to have to see for someone who has played it more than a few hours (which should be our goal)."

This outranks the tester panel's Clarity score. Where an older design page asks for a tip, a brief or an answer in a fight, this page wins.

## The two rules

1. **Outside the opening, the game names a move and never its answer.** The marks on the floor, the cast bar and the loss teach the rest. The opening (`w.firstDelve`) is the only place that says what to do.
2. **A line that explains the game goes after a hero's first few delves** (`PAST_RUNS` = 5, the opening counted). A line that says what is true right now (a clock, a count, a reward, who a blow is on) stays.

Code: `client/mystery.ts` holds both rules, `client/fightcalls.ts` the names a fight says. Test: `tests/mystery.test.ts`.

**Before adding a line, ask:** does it tell the player what to do in a fight? Then it belongs to the opening or nowhere. Does it say what something is? Then it shows to a newcomer only, or waits behind a tap.

## What changed

| Where | Before | Now |
|---|---|---|
| Delve sheet, place cards | A blurb that named the boss and her moves | One line of the place's own air |
| Banner as a fight starts | The fight's name and how to win it | The name; a boss's version from the second meeting on |
| Boss casts and stages | The move and its answer ("Hide behind a pillar") | The move, and whom it is on in a party |
| Foe frame | Job, "Next at 50%", what the version does, "tap Quench!" | Name, health, cast bar, "Warded" |
| In-run room list (desktop) | Every room and boss with a tip each | Rooms you have met; the boss once you have met them |
| Journal | Unmet foes and bosses by name | "?" until met |
| Kiln Mother's kiln phase | "Stand in the green!", "break the bellows" | The green floor, the gold mark, and "No effect" on a blow |
| Loss screen | "Next time" and a lesson on its face | What felled you and what you kept; the lesson waits under More |
| Status chips (hold to read) | What it is and what to do | What it is |
| Town plates, Delve sheet hints, pause how-to, gear and Heat words | Always | First five delves |
| Room jobs, the Sealed Jar, shrines, gates | Explained every time | Explained the first time |

## Calls open to Steve's veto

- The number of delves an explainer lives for (5).
- The loss lesson stays, behind More.
- Bosses' and stages' names (`client/fightcalls.ts`) and the twelve place lines (`sim/content/dungeon.ts` `blurb`).
- What Omens, Dares and tier rules do is still said in full: the player picks those before the delve, so they are a choice and not a surprise. Since 24 Dec (batch 18 step 13) their sheets say a few words each (`OMENS[].short`), and a tap has the whole rule.

## Left as it is

`ENCOUNTERS[].tip` stays in the data, but only the shrine's is shown. The rest can be deleted once no other change is open on those rows.
