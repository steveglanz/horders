# Builds client/hd2d/kitraids.ts: the Crucible's and the Strongroom's own clay shapes (batch 5, teams/visuals.md item 25),
# free sprites whose shape reads as a fired or molten vessel, in place of the Kiln/Foundry bodies they were re-glazed
# from (client/reglaze.ts). Same clay glaze, ink outline and full frame sets as tools/kit/kitashvents.py (kitkiln.py's
# helpers are reused by running everything above its `sets = []` line). The 3D view then gives them their raid's glaze
# (rose copper / ember gold, REGLAZE `pix` in client/reglaze.ts), so each raid still reads as one set.
# usage: python3 -I tools/kit/kitraids.py <packs dir> client/hd2d/kitraids.ts <contact-sheet.png>
# Packs (download with tools/kit/itch.cjs <url> <packs>/<slug>, unzip into <packs>/<slug>/x):
#   free-slime: PhantomCooper's "Free Slime" (https://phantomcooper.itch.io/free-slime, "Slime pack.rar"; page: "can be
#     modified freely and used commercially, credit is appreciated but not required"; tagged no generative AI).
#   rpg-miniatures-the-mimic: IvoryRed's "RPG Miniatures: The Mimic" (https://ivoryred.itch.io/rpg-miniatures-the-mimic,
#     "Mimic pack v1.0.zip"; licence field Creative Commons Attribution 4.0: commercial use and edits allowed, credit
#     "IvoryRed"; tagged no generative AI). unar extracts the .zip (the .rar has a broken entry).
import sys, os, json
_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, 'kitkiln.py')).read()
exec(_src[:_src.index('\nsets = []')])
from PIL import Image

cg = lambda seed, n=2: (lambda f, c=crack_template(seed, n): clay_glaze(f, c))
sets = []


def strip(path, cw, ch=None, row=0, idx=None):
    """Cells of a sheet (cw x ch, row `row`), only `idx` if given, empty cells dropped."""
    im = Image.open(P + '/' + path).convert('RGBA'); ch = ch or im.height
    n = im.width // cw; idx = range(n) if idx is None else idx
    fr = [im.crop((i * cw, row * ch, i * cw + cw, row * ch + ch)) for i in idx]
    return [f for f in fr if f.getbbox()]


# Dross: PhantomCooper's large slime: the scum skimmed off molten copper, up and crawling. 48 px cells, 10 x 9: rows 0-2
# are its three facings (front, side facing right, back) of idle (cols 0-1), crawl (2-5) and spit (6-9); rows 3-5 the
# same facings of the spike burst (cols 0-2) and its death (4-9). Side row only: crawl for walk, the spike burst for the
# lunge (the spikes land on its 3rd frame), the knockback splash for hit. The blue colourway, so the glaze maps the body onto clay by lightness (the red one reads as fire, the danger colour).
_sl = 'free-slime/x/Slime pack/Slime blue.png'
sets.append(('DROSS_KIT', glazed('drossClay', foe_full(strip(_sl, 48, 48, 1, range(2, 6)),
                                                       strip(_sl, 48, 48, 4, range(0, 3)) + strip(_sl, 48, 48, 5, [0]), 2,
                                                       idle=strip(_sl, 48, 48, 1, range(0, 2)), hit=strip(_sl, 48, 48, 4, [3])), cg(41, 1))))

# Drips: the same pack's tiny slime: the hot drips a Spill Pan sheds. 24 px cells, 10 x 6: rows 0-2 facings of crawl
# (cols 0-3), knockback (4) and death (5-9); rows 3-5 the spike burst (cols 0-2). Side row for walk and hit.
_ts = 'free-slime/x/Slime pack/Tiny_Slime Blue.png'
sets.append(('DRIP_KIT', glazed('dripClay', foe_full(strip(_ts, 24, 24, 1, range(0, 4)),
                                                     strip(_ts, 24, 24, 4, range(0, 3)) + strip(_ts, 24, 24, 5, [0]), 2,
                                                     idle=strip(_ts, 24, 24, 1, range(0, 2)), hit=strip(_ts, 24, 24, 1, [4])), cg(42, 0))))

# Coal Scuttle: IvoryRed's treasure-coffer mimic: an iron-banded coal box with a black coal tentacle and a blade, the
# Strongroom's brute. Its lash (10 frames of 96 px, the tentacle lands on frame 6) is the Scuttle Slam.
_mt = 'rpg-miniatures-the-mimic/x/Mimic pack v1.0/Mimic (Treasure)/'
sets.append(('SCUTTLE_KIT', glazed('scuttleClay', foe_full(
    strip(_mt + 'mimic treasure transformed walk/mimic treasure transformed walk cycle -Sheet.png', 64),
    strip(_mt + 'treasure mimic attack transfomed/treasure mimic transformed attack -Sheet.png', 96), 6,
    idle=strip(_mt + 'mimic transformed idle/mimic transformed idle-Sheet.png', 64),
    hit=strip(_mt + 'mimic trasure damaged/mimic treasure damaged-Sheet.png', 64, idx=[3])), cg(43, 1))))

# Tithe Pot A and B: IvoryRed's barrel mimic: a squat hooped pot on two legs with arms and a toothed lip. Its attack
# (20 frames of 128 px) raises both arms (6-9) and swings them down (10); the frames after it throw the arms away, so
# only 6-11 are used. Hit = its damaged frames without the red flash (the renderer flashes hits). B = the other half:
# the same body with its own cracks, as the Twin Jug's two halves.
_mb = 'rpg-miniatures-the-mimic/x/Mimic pack v1.0/Mimic (Barrell)/'
_tw = lambda: foe_full(strip(_mb + 'walk cycle/mimic walk (transformed) -Sheet.png', 64),
                       strip(_mb + 'Attack/Mimic attack -Sheet.png', 128, idx=range(5, 12)), 5,
                       idle=strip(_mb + 'tranformed idle/Mimic Idle (Transformed ) -Sheet.png', 64),
                       hit=strip(_mb + 'Damaged/mimic Damaged (transformed -Sheet.png', 64, idx=[3, 4]))
sets.append(('TITHE_KIT', glazed('titheClay', _tw(), cg(44, 2))))
sets.append(('TITHEB_KIT', glazed('titheClayB', _tw(), cg(45, 3))))

ts = ['// Generated by tools/kit/kitraids.py, do not edit. Free sprites by PhantomCooper and IvoryRed (docs/art/credits.md),',
      '// in the glaze palette (tools/kit/glaze.py). Two chars a pixel (palette index in KIT_CH), "~" + two chars = a run of transparent pixels.',
      "import type { KitSet } from './kit';"]
sheet = []
for var, (name, W, H, pal, out) in sets:
    ts.append('export const %s: KitSet = %s;' % (var, json.dumps({'w': W, 'h': H, 'pal': pal, 'frames': {k: v[0] for k, v in out.items()}})))
    sheet.append((var, out)); print(var, W, H, len(pal), len(out))
open(sys.argv[2], 'w').write('\n'.join(ts) + '\n')
S = 4; rows = [[c for _, (_, c) in out.items()] for _, out in sheet]
Wc = max(sum(c.width * S + 6 for c in r) for r in rows) + 10; Hc = sum(max(c.height for c in r) * S + 10 for r in rows) + 10
cv = Image.new('RGB', (Wc, Hc), (74, 60, 50)); y = 10
for r in rows:
    x = 10
    for c in r:
        c2 = c.resize((c.width * S, c.height * S), Image.NEAREST); cv.paste(c2, (x, y), c2); x += c2.width + 6
    y += max(c.height for c in r) * S + 10
cv.save(sys.argv[3])
