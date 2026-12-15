# The Pressworks' foes in clay (15 Dec 2026)

teams/visuals.md item 25 follow-up. The six Pressworks foes (docs/design/pressworks-foes.md) wore the 3D set of the foe each
fights as, hue-shifted seal-wax red (client/reglaze.ts). In 3D they now have their own shapes, drawn by hand as the clay
tools of the presses in `tools/kit/kitpress.py` (output `client/hd2d/kitpress.ts`, wired by `client/hd2d/press48.ts`):

| Foe | Shape | Attack frames |
|---|---|---|
| Press Weight (brute) | iron-banded clay weight, ring handle, two stubby feet | hops up, feet tucked, slams down (dust) = Weight Drop |
| Mallet (charger) | clay mallet head on four legs, iron hoops + striking face, haft up behind | rears back (shows its lane), lunges |
| Hand Press (caster) | clay screw press, T-bar turns as it walks, toothed iron platen | platen rises, slams to the base = Ground Pound |
| Grease Pot (mender) | round pot dipped in black grease that runs down it, lid, nub feet | lid lifts (the mend) |
| Mould (twist) | two-part clay mould in iron clamps, toothy seam; stands still | top lifts, a Blank inside |
| Blank (spill) | small disc of pale clay on its edge | rolls and hops |

One look for the place: fired clay, the presses' iron, the Court's seal pressed in seal-wax red on every foe, ember only
for eyes. Each has a face (slanted brows, burning eyes, a jagged mouth over an ember throat) so they read as creatures
(Steve's "menacing and creature like" rule), not props. 17-18 frames each: walk 0-3, idle0-3, wind0-1(2), atk0-2, hit0-1.

**Why drawn, not a free pack:** searched 15 Dec on itch.io (free golems, slimes, boars, mimic chests, LuizMelo, Kalponic,
Admurin, Foozle, CraftPix): the fits were AI-made (spritecanvas, Pixel Bestiary, Twizzy's boar), paid (LuizMelo's heavy
armour/creatures, Admurin's cubic slime, CraftPix golems), top-down (Spire bugs, Magicae boars), or 16-28 px (Admurin
golems, riekahq mimic chest), which would break the one pixel grid. No third-party art is used, so credits.md is unchanged.

The 2D flat QA view (?flat=1) still shows the re-glazed sheets (textures.ts).

Draws (shots.cjs, Pressworks boss room, before = main 9561ced, after = this branch): solo 62/62; 4 heroes 320x568 68/68;
with one of each foe 78 -> 77 (430x932) and 86 -> 85 (4 heroes 320x568); map room 1 64/64.

Rebuild: `python3 -I tools/kit/kitpress.py client/hd2d/kitpress.ts docs/art/pressworks-foes/contact-sheet.png`.
Shots: `npm run build && FOES=1 node docs/art/pressworks-foes/shots.cjs dist out after` (PARTY=1, MAP=n, VW/VH, DUNGEON/BOSS/TIER).
