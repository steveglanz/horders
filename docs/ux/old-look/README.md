# The title, the Spark cards and pause (batch 18 step 5, part 1)

The first three of the last old-look screens, in the win screen's hand and Wick's own letters. Pictures: `title.jpg`, `sparks.jpg`, `pause.jpg` (390x844, before on the left).

- **Title** (`client/wakescene.ts`, `client/wakehand.css`). The town painter's own Wick with nothing lit (`TownState.heat` 0) and only the Hearthkeeper up, by the last coal. Her two lines come from her, on the paper the town uses. Words unchanged. A frame may take an eighth of the time at most, so a slow phone gets fewer; reduced motion gets one still.
- **Spark cards** (`client/runhand.css`). No box round the cards; the picture stands on a plate of the branch's colour; a card that changes play is gilt. Each Relic has a drawn picture (`client/relicpix.ts`, 14 x 14). Words unchanged, but a co-op player waiting for the party is no longer told to tap a card.
- **Pause.** One plate, its parts ruled off, no boxes inside it. Sparks are listed with their pictures instead of a line joined by dots. Resume is the one big gold button.

The type is bigger than the old 11-14 px, so pause scrolls further on small phones; Resume and Quit run stay on the screen (on a phone on its side, Resume does). On the smallest phones Large text leaves the cards at the normal size, so all three still show.

Check: `npm run build && node tools/oldlook18s5.cjs <out>` (about a minute). 13 states on 10 screens: every word in our own fonts, nothing cut, all three cards without a scroll, Resume on the screen, 44 px buttons.

# The Notice Board, the delve's sheets and "More about this delve" (part 2)

Pictures: `board.jpg`, `sheets.jpg`, `more.jpg` (390x844, before on the left).

- **Notice Board** (`client/prephand.css`, with every sheet below). Planks, a nailed paper for Quick Delve and one for Boss Rush, each with its gold button; the Weekly Cache is a crate with three seals, and each reward has its picture.
- **Twist, Omens, Dares.** A ruled list with pictures. A Dare is a plate: iron while off, red with its price on gold once on. What the delve carries anyway is a flat outline.
- **Delver's Key.** The key on its plate, its three numbers in a row, one gold Start button, an iron slider.
- **More about this delve** (`client/endhand.css`). One page with ruled parts in place of the boxes and chips. Loot rows show the piece on its rarity's colour (the stripe down the left is gone); Sparks are listed with pictures as on pause. The Deeper Door is the only box left.
- **Wide screens** used to list all of these as boxes down the Delve pane. They have the phones' chips and sheets now, so there is one look to keep.

Words are the same but for dots between facts (now lines) and "Hold a piece for its stats". Type is bigger, so sheets scroll further. With "Try tier N" up, a phone's end buttons stand two by two.

Check: `npm run build && node tools/oldlook18s5b.cjs <out>` (about three minutes; KINDS and VPS split it). 14 states on 10 screens: own fonts, 16 px or more, nothing cut, 44 px buttons, no round corner or soft shadow, the Key slider holds still.

# The First Seal and pause's Settings (part 3)

Pictures: `seal.jpg` (the sheet, sealed then broken), `seal-row-pause.jpg` (its row on the Delve sheet, pause's Settings); 390x844, before on the left of each pair.

- **The First Seal's sheet** (`client/sealhand.css`, hand `seal`). The smooth grey arch and red dot are now a drawn door (`client/sealdoor.ts`): Court stone, strapped leaves, a chain and the Court's crown in wax. Broken, it stands open on firelight with the wax in halves on the step. Each line behind it has a picture; the ticks are drawn. Break the Seal is a sunk plate while nothing is on sale and the one gold button once a store gives a price.
- **Its row and the "7 · Sealed" tier** on the Delve sheet are plates with the wax's red along the top, not dashed boxes.
- **Pause's Settings** took this look in part 1. What was left: the credits stood between the settings and Sound. They are last now, under their own name.

Words, price and what the Seal holds are the same; only "Credits" is new. The type is bigger, so the sheet scrolls further; Break the Seal (with its price) and Not now stay on the screen, as Resume does on pause.

Check: `npm run build && node tools/sealhand.cjs <out>` (under a minute). 11 states on 10 screens.

# The display during a fight (part 4, the last)

Pictures: `fight.jpg` (a named foe with loot, then the boss), `fight-party.jpg` (between fights, then a party); 390x844, before on the left of each pair.

- **Look** (`client/fighthand.css`). The foe's name stands on the scene with an ink edge; the box round its frame is gone. Bars, buttons and rows have pixel corners. Heat's word and number are in its bar. Loot shows the piece on its rarity's colour, and a friend's class picture stands on the class colour, in place of the stripes down the left. The thumb stick and the way-on arrow are stepped shapes. No round corner, blur or glow. Signal colours, the dashed Interrupt edge and the button sizes on phones are unchanged.
- **Less on it.** Gone for everyone: the kill count, and "Boss fight" while the boss's own bar is up. Gone after a hero's first 5 delves (`newcomer()`): the words "Run Lv" and "Omens" (a tap still explains both) and "Phase 1 of 3" where the notches on the boss's bar say it.
- **Letters** are 11 px or more; they went down to 8.

Check: `npm run build && node tools/fighthand18s5c.cjs <out>` (about a minute; KINDS=, VPS=, DIST= for another build, LOOK=3d). 8 states on 11 screens: own fonts, nothing cut, no part on another, no round corner or soft shadow. It also prints the share of the screen the display's boxes cover: 22% to 20% with a party, 19% to 18% at the boss (390x844).

# Shorter sheets (batch 18 step 13)

Pictures: `short-sheets.jpg` (Omens before and after, Dares before, after and with two on), `short-more.jpg` ("More about this delve" past the caps and after a first win, before then after); 390x844. Two of three fresh testers saw stacks of the same dark box with long text.

- **Omens.** A few words each (`OMENS[].short`); a tap swaps them for the whole rule. The lower tiers' rules are one line that opens, and now says what each rule does, not only its name. A lone Omen stands open.
- **Dares.** Lines of a list, no longer boxes. The deal ("+10% loot for each") stands once on top and adds up as you add them. A Dare shows its whole rule once it is on; adding and removing one is free. What the delve carries anyway is one line that opens.
- **More about this delve.** World boss, This delve (rooms, twist, power, fights cleared) and Your Sparks each stand as one line that opens. So does a note with more to say. Loot shows what you wear, what is better and Treasures; two or more others are "5 more, none better". "Hold a piece for its stats" goes after a hero's first 5 delves.

Check: `npm run build && node tools/oldlook18s5b.cjs <out>`, which looks at every sheet shut and open.

# Shorter again: the end details and the gear card (batch 16 step 5zzzzzf)

Picture: `shorter-5zzzzzf.jpg`, before then after: a party win, a won Key, a worn Treasure on the Hero page, a spare piece in the Bags; 430x932. The 5zzzzze panel ranked "More about this delve" last of every screen and the gear card near it.

- **More about this delve** is the time, the embers in one sum, your damage, your share of the party's in words, the loot, and what changed on your hero (level, ability, Spark, Treasure, Key). All else is one line, **Every number**: how you fought, the party, the rooms, Sparks, each source of embers, sets, Deeds, titles, the world boss. A killing blow on the world boss still stands on the page.
- **A gear card** is its name, level, numbers and effect. Its rank, set, set rules and line of story wait behind "Treasure, rank 3 of 3 · Wrackrider set". A tip on the Hero page can't be tapped, so it shows that line alone; the Bags have the rest.
- **An item's sheet** folds the piece you wear to one line ("Wearing now: ...") and what Upgrade and Temper change to another. The swap's gains and losses stay out.
- **Best in slot** is one line once you wear it.

Lines before a scroll, old then new: 430x932 win 16/8, Key 19/8, loss 17/9, Hero page card 23/6, worn piece 22/9, spare 20/11. 320x568 Large text: win 11/8, Key 12/11, loss 11/9, Hero page card 23/6, worn 8/9, spare 6/6. There the old pages ran on past the screen; the new end details fit it whole.

Rule for new lines here: what changed on the hero goes in `notes`, any other source or count in `also` (client/ui.ts showEnd).

Check: `npm run build && node tools/shorter5zzzzzf.cjs <out>` (under a minute; COUNT=1 DIST= counts an older build).

# Shorter Bags & Forge and item card (batch 16 step 5zzzzzo)

Picture: `shorter-bags-5zzzzzo.jpg`, before then after: the Bags at 430x932, an item's card at 320x568 with Large text. The 5zzzzzl panel ranked these two screens worst: bag pieces were pictures without names, and at 320 the "Wearing now" line lay under the Equip button.

- **A spare piece is a row**: its picture and level, its name, and what it is to you, in the chest's numbers (`wearVerdict`, sim/hero.ts). **Better** takes nothing, **A trade** gives and takes, **A poor trade** gives something but Equip best would leave it, **Weaker** only takes. Better and A trade are exactly the pieces Equip best would put on by themselves.
- **New pieces first** (marked "New"), then what Equip best would take, then the rest. Five rows show, more if more are new; the others are "Show 569 more". The verdict replaces the line "Smoke Pipe stays in the bag".
- **The Forge's raise** stands right under what you wear, without its own title. **Delver's Craft** and **Blueprints** are one line each under the bag; Craft's lights up when you can pay for the next rank.
- **An item's card** has the piece's name as its title, then the verdict, then the buttons, then its numbers and folds. The buttons no longer float, so nothing lies under them; a long card runs on past the screen.
- A fall in move speed of over a point makes a piece a trade too, on the chest as well. One read "Better: ... -7.3% move speed".

| | Before | After |
|---|---|---|
| A ten-hour bag (574 spares), screens tall at 430x932 | 8.1 | 1.0 |
| The same at 320x568 Large | 20.9 | 2.2 |
| Five spares at 430x932 | 0.7 | 0.8 |
| Five spares at 320x568 Large | 1.5 | 1.6 |
| Lines of words on the first screen of the Bags, 430x932, five spares / full | 16 / 19 | 22 / 23 |
| Lines on a spare piece's card, 430x932, plain / Treasure | 11 / 16 | 9 / 15 |

So a small bag is no shorter: the names and verdicts take the room the titles gave back. The wide-screen Bags already list full cards and are unchanged.

Check: `npm run build && node tools/shorterbags5zzzzzo.cjs <out>` (under a minute; COUNT=1 DIST= counts an older build).
