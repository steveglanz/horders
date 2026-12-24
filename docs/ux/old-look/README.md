# The title, the Spark cards and pause (batch 18 step 5, part 1)

The first three of the last old-look screens, in the win screen's hand and Wick's own letters. Pictures: `title.jpg`, `sparks.jpg`, `pause.jpg` (390x844, before on the left).

- **Title** (`client/wakescene.ts`, `client/wakehand.css`). The town painter's own Wick with nothing lit (`TownState.heat` 0) and only the Hearthkeeper up, by the last coal. Her two lines come from her, on the paper the town uses. Words unchanged. A frame may take an eighth of the time at most, so a slow phone gets fewer; reduced motion gets one still.
- **Spark cards** (`client/runhand.css`). No box round the cards; the picture stands on a plate of the branch's colour; a card that changes play is gilt. Each Relic has a drawn picture (`client/relicpix.ts`, 14 x 14). Words unchanged, but a co-op player waiting for the party is no longer told to tap a card.
- **Pause.** One plate, its parts ruled off, no boxes inside it. Sparks are listed with their pictures instead of a line joined by dots. Resume is the one big gold button.

The type is bigger than the old 11-14 px, so pause scrolls further on small phones; Resume and Quit run stay on the screen (on a phone on its side, Resume does). On the smallest phones Large text leaves the cards at the normal size, so all three still show.

Check: `npm run build && node tools/oldlook18s5.cjs <out>` (about a minute). 13 states on 10 screens: every word in our own fonts, nothing cut, all three cards without a scroll, Resume on the screen, 44 px buttons.

Left for part 2: the Notice Board, the Omens, Dares and Key sheets, "More about this delve"; the fight display once PR 1502 is settled.
