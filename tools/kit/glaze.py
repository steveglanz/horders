# The glaze palette (art direction "fired clay, one hand", 11 Dec 2026): every kit sprite is mapped into these ramps,
# dark to light. World and the Court: ink, ash, sand, clay. Heroes: cobalt, celadon, plum, gold, olive (cool or bright,
# so the eye finds them first). Ember is only for fire, eyes and danger. Used by tools/kit/kitkiln.py; the doc is
# https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ and the mocks are in the project files, visuals/art-direction-11dec/.
import colorsys

RAMPS = {
    'ink':     ['#140f12', '#241b1f'],
    'ash':     ['#2c2427', '#4a4044', '#6f6467', '#9b8f8c', '#c9bcb2', '#efe5d6'],
    'sand':    ['#2f2522', '#4d3d35', '#74604f', '#9c826a', '#c6a98a', '#e9d2b0'],
    'clay':    ['#2e1611', '#4f2417', '#7c3b22', '#a95a36', '#cf8253', '#ebb283'],
    'ember':   ['#5c1010', '#a3221b', '#e0502a', '#ff9440', '#ffd870'],
    'cobalt':  ['#151c3a', '#243866', '#3a5c9e', '#6d92d6', '#b6cdf4'],
    'celadon': ['#173029', '#2b574a', '#4a8a70', '#84c2a0', '#cbeccd'],
    'plum':    ['#25122d', '#482552', '#76407a', '#ad6daa', '#dcaad2'],
    'gold':    ['#3d2a10', '#6e4c1a', '#a8792c', '#ddb255', '#f6e19a'],
    'olive':   ['#1f2615', '#3a4626', '#5e6d3a', '#8e9c5a', '#c4cc8e'],
    # The places' two accents (client/style.ts ACCENTS) as ramps, for the other places' foes (tools/kit/kitsprites.py).
    # Each ramp holds its accent at or near the middle. Brass (Glarewell) uses 'gold'; whetstone (Hammerdeep) uses 'ash'.
    'verdigris': ['#142420', '#1f3d35', '#2e5e51', '#3f8f7a', '#72b8a2', '#b4e0cf'],
    'rust':    ['#2a120a', '#4a2112', '#6e3620', '#8a4a2a', '#b06e45', '#d29a6e'],
    'lens':    ['#1a1430', '#2e2558', '#4c3f98', '#8c7bff', '#b9aeff', '#e2dcff'],
    'frost':   ['#1c2830', '#33495a', '#577587', '#7f9fb2', '#a9c8d8', '#dcebf2'],
    'slate':   ['#121c21', '#1d2f37', '#2f4a55', '#46697a', '#6a8f9f', '#9dbcc8'],
    'amber':   ['#3a220c', '#6a3f16', '#a86a24', '#d99a3e', '#efc27a', '#fbe6b4'],
    'steel':   ['#14181f', '#232c3a', '#3e5168', '#5a7090', '#8398b4', '#b8c6d8'],
    'iron':    ['#1a1c20', '#2e3238', '#464c55', '#646c76', '#8a929c', '#bcc2c8'],
}
_hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
RG = {k: [_hx(c) for c in v] for k, v in RAMPS.items()}
INK = RG['ink'][0]


def lum(c):
    return (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255


def to_ramp(c, ramp, k=1.0):
    """The ramp colour at this pixel's lightness (k > 1 lifts it)."""
    rr = RG[ramp]
    return rr[min(len(rr) - 1, max(0, int(lum(c) * len(rr) * k)))]


def nearest_ramp(c, ramps):
    """Hero cloth: the ramp nearest this pixel's hue (low-saturation pixels go to ash), then its lightness."""
    h, l, s = colorsys.rgb_to_hls(*[x / 255 for x in c])
    best = None
    for name in ramps:
        rr = RG[name]; mh, ml, ms = colorsys.rgb_to_hls(*[x / 255 for x in rr[len(rr) // 2]])
        if s < 0.16 or ms < 0.16: d = abs(s - ms) * 2 + (0 if name == 'ash' else 0.3)
        else: d = min(abs(h - mh), 1 - abs(h - mh)) * 3 + abs(s - ms) * 0.5
        if best is None or d < best[0]: best = (d, name)
    return to_ramp(c, best[1], 1.05)


def hot(c):
    """Fire, eyes and glowing bits: bright, saturated reds to yellows."""
    h, l, s = colorsys.rgb_to_hls(*[x / 255 for x in c])
    return (s > 0.55 and (h < 0.12 or h > 0.95) and l > 0.45) or (l > 0.75 and s > 0.5 and h < 0.17)
