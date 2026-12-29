# Works out how Packed In looks with each letter pressed flat, as the same curves moved.
# A pressed letter is squashed whole, the letters beside it are shoved over and lean in above it, and
# all of them are dented against each other again the way the lettering was drawn.
# The badge's J is squashed the same way with nothing beside it.
# Reads packed.json; writes the still logo and badge (../*.svg), word.svg and badge.svg (the layers) and poses.json (every shape).
import json, math, re, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates

HERE = Path(__file__).parent
sys.dont_write_bytecode = True
import curves, lettering as lab
from packed import rings as outlines

BASE = -4               # the line the letters stand on
FLAT, WIDE = .68, 1.27  # the pressed letter's height and width
BELLY = .30             # how much more it spreads at its foot than at its top
SHOVE = [.62, .26]      # how far the next letter and the one after move, as a share of the spread on that side
THIN = [.94, .985]      # their width
RISE = [1.05, 1.015]    # and their height
TIP = [3.4, 1.0]        # degrees their tops lean in over the pressed letter
TALL = -.24             # how far past rest the tall pose is, against the flat one
DOT_HOP = -92           # how far the dot is thrown when its own letter springs up
DOT_FLAT = .80          # the dot's height as it is pressed down on its letter
J_FLAT, J_WIDE = .72, 1.2 # the badge's J, pressed: its height and width
J_TIP, J_SINK = 9, 14   # degrees it rocks back, and how far it settles into the droplet
BADGE, BADGE_CORNER, BADGE_FILL = 1000, 120, .62  # the droplet's size, its tight corner and how much of it the J fills
PAD = [70, 120, 70, 60] # room kept round the poses: left, top, right, bottom

NAMES = ['J', 'u', 'i', 'c', 'e', 'J2', 'S']
LAYERS = ['J', 'u', 'i', 'dot', 'c', 'e', 'J2', 'S']  # in the order the lettering draws them
LEAN = .1

def read():
    """The lettering's outlines for each layer: a start, then two handles and an end for each curve."""
    d = json.loads((HERE / 'packed.json').read_text(encoding='utf-8'))['d']
    r = [np.array([float(v) for v in re.findall(r'-?\d+\.?\d*', s)]).reshape(-1, 2) for s in re.findall(r'M[^Z]+', d)]
    return {'J': [r[0]], 'u': [r[1]], 'i': [r[2]], 'dot': [r[3]], 'c': [r[4]], 'e': r[5:7], 'J2': [r[7]], 'S': [r[8]]}

def write(rings):
    q = lambda p: f'{round(p[0])} {round(p[1])}'
    return ''.join('M' + q(r[0]) + ''.join(f'C{q(r[i])} {q(r[i + 1])} {q(r[i + 2])}' for i in range(1, len(r), 3)) + 'Z' for r in rings)

class Change:
    """One letter's change of shape: widened and lowered about its foot, tipped, then moved."""
    def __init__(s, box, wide=1, high=1, belly=0, tip=0, x=0, y=0):
        s.cx, s.top, s.wide, s.high, s.belly, s.x, s.y = (box[0] + box[1]) / 2, box[2], wide, high, belly, x, y
        s.c, s.s = math.cos(math.radians(tip)), math.sin(math.radians(tip))
    def spread(s, y):
        """How wide it is at a height: more at its foot than its top."""
        return 1 + (s.wide - 1) * (1 + s.belly * (np.clip((y - s.top) / (BASE - s.top), 0, 1) - .5) * 2)
    def go(s, p):
        u = p[:, 0] + LEAN * p[:, 1] - s.cx; v = (p[:, 1] - BASE) * s.high; u = u * s.spread(p[:, 1])
        a = u - LEAN * (v + BASE); b = v; o = -LEAN * BASE
        return np.stack([s.cx + o + (a - o) * s.c - b * s.s + s.x, BASE + (a - o) * s.s + b * s.c + s.y], 1)
    def back(s, X, Y):
        o = -LEAN * BASE; a, b = X - s.cx - o - s.x, Y - BASE - s.y
        a, b = a * s.c + b * s.s + o, -a * s.s + b * s.c
        y = b / s.high + BASE; u = a + LEAN * (b + BASE)
        return u / s.spread(y) + s.cx - LEAN * y, y

def warped(g, f, ch):
    """A letter's field after its change, still reading as a distance."""
    x, y = ch.back(g.X, g.Y)
    return map_coordinates(f, [(y - g.y0) / lab.STEP, (x - g.x0) / lab.STEP], order=1, cval=-160) * math.sqrt(ch.wide * ch.high)

def dense(ring):
    """A traced outline at even steps, with its direction at each."""
    p, step = curves.ring(ring, 9)
    v = gaussian_filter1d(np.roll(p, -1, 0) - np.roll(p, 1, 0), 4 / step, axis=0, mode='wrap')
    return p, v / np.hypot(*v.T)[:, None]

def refit(rest, ch, ring):
    """The rest outline's own curves laid on a new outline, node for node."""
    p, tan = dense(ring); n = len(p); nodes = rest[:-1:3]; m = len(nodes)
    want = ch.go(nodes); lead = ch.go(nodes + .01 * (np.roll(rest[1::3], 0, 0) - nodes)) - want
    if (lead * tan[((p[None] - want[:, None]) ** 2).sum(2).argmin(1)]).sum() < 0: p, tan = p[::-1], -tan[::-1]
    lead /= np.maximum(np.hypot(*lead.T)[:, None], 1e-9)
    # Each node goes to the near place that runs the same way, and never overtakes the one before.
    cost = ((p[None] - want[:, None]) ** 2).sum(2) + 1600 * (1 - lead @ tan.T)
    first = int(cost[0].argmin()); cost = np.roll(cost, -first, 1); p, tan = np.roll(p, -first, 0), np.roll(tan, -first, 0)
    least = 6; best = np.full(n, 1e12); best[0] = cost[0, 0]; came = []
    for k in range(1, m):
        low = np.minimum.accumulate(best); arg = np.where(best == low, np.arange(n), 0); arg = np.maximum.accumulate(arg)
        nxt = np.full(n, 1e12); nxt[least:] = low[:-least] + cost[k, least:]; came.append(np.r_[np.zeros(least, int), arg[:-least]]); best = nxt
    at = [int(best[:n - least].argmin())]
    for c in came[::-1]: at.append(int(c[at[-1]]))
    at = at[::-1] + [n]; P, T = np.vstack([p, p[:1]]), np.vstack([tan, tan[:1]]); out, miss = [P[0]], 0
    for a, b in zip(at, at[1:]):
        q = P[a:b + 1]; got = curves.cubic(q, T[a], T[b])
        if got is None:
            h = np.hypot(*np.diff(q, axis=0).T).sum() / 3; got = (P[a] + h * T[a], P[b] - h * T[b], curve_miss(q, P[a] + h * T[a], P[b] - h * T[b]))
        out += [got[0], got[1], P[b]]; miss = max(miss, got[2])
    return np.array(out), miss

def curve_miss(q, a, b):
    t = np.linspace(0, 1, 60)[:, None]; c = (1 - t) ** 3 * q[0] + 3 * t * (1 - t) ** 2 * a + 3 * t * t * (1 - t) * b + t ** 3 * q[-1]
    return float(np.sqrt(((c[:, None] - q[None]) ** 2).sum(2).min(1)).max())

def boxes(layer):
    """Each letter's edges along the slant, and its top."""
    out = {}
    for n in LAYERS:
        p = np.vstack(layer[n]); u = p[:, 0] + LEAN * p[:, 1]; out[n] = (u.min(), u.max(), p[:, 1].min())
    return out

def changes(box, name):
    """What every layer does when a letter is pressed. A layer left out does not move."""
    k = NAMES.index(name); w = box[name][1] - box[name][0]; spread = w * (WIDE - 1) / 2
    ch = {name: Change(box[name], WIDE, FLAT, BELLY)}
    for side in (-1, 1):
        for step in (1, 2):
            m = k + side * step
            if 0 <= m < len(NAMES):
                s = step - 1; ch[NAMES[m]] = Change(box[NAMES[m]], THIN[s], RISE[s], 0, -side * TIP[s], side * SHOVE[s] * spread)
    if 'i' in ch:
        # The dot rides its letter: it goes where the letter's top goes.
        c = ch['i']; d = box['dot']; mid = np.array([[(d[0] + d[1]) / 2 - LEAN * (d[2] + 118), d[2] + 118.]]); moved = c.go(mid)[0] - mid[0]
        if name == 'i':
            own = Change(d, 1.14, 1); own.top = d[2]; ch['dot'] = Dot(mid[0], moved + [0, -26], 1.14, DOT_FLAT)
        else: ch['dot'] = Dot(mid[0], moved, 1, 1)
    return ch

class Dot(Change):
    """The dot's change: flattened about its own middle and moved."""
    def __init__(s, mid, move, wide, high): s.mid, s.move, s.wide, s.high = np.array(mid), np.array(move), wide, high
    def go(s, p): return (p - s.mid) * [s.wide, s.high] + s.mid + s.move
    def back(s, X, Y): return (X - s.mid[0] - s.move[0]) / s.wide + s.mid[0], (Y - s.mid[1] - s.move[1]) / s.high + s.mid[1]

def sampled(rings, per=24):
    t = np.linspace(0, 1, per, endpoint=False)[:, None]
    return np.vstack([(1 - t) ** 3 * r[i - 1] + 3 * t * (1 - t) ** 2 * r[i] + 3 * t * t * (1 - t) * r[i + 1] + t ** 3 * r[i + 2] for r in rings for i in range(1, len(r), 3)])

def gaps(shapes):
    """The narrowest gap between each layer and the next, with the dot against its own letter."""
    s = {n: sampled(shapes[n]) for n in LAYERS}
    near = lambda a, b: round(float(np.hypot(*(s[a][:, None] - s[b][None]).transpose(2, 0, 1)).min()), 1)
    return [near(a, b) for a, b in zip(NAMES, NAMES[1:])] + [near('i', 'dot')]

def badge():
    """The droplet, and its J at rest, pressed flat and sprung tall."""
    d = json.loads((HERE / 'packed.json').read_text(encoding='utf-8'))['j']['d']; lab.STEP = 3
    rest = np.array([float(v) for v in re.findall(r'-?\d+\.?\d*', d)]).reshape(-1, 2)
    u = rest[:, 0] + LEAN * rest[:, 1]; ch = Change((u.min(), u.max(), rest[:, 1].min()), J_WIDE, J_FLAT, BELLY, J_TIP, 0, J_SINK)
    g, (f,) = lab.packed_j(); (found,) = outlines(g, warped(g, f, ch)); flat, miss = refit(rest, ch, found); print(f'badge worst miss {miss:.1f}')
    lo, hi = rest.min(0), rest.max(0); s = BADGE * BADGE_FILL / max(hi[1] - lo[1], (hi[0] - lo[0]) * 1.15); r, c = BADGE // 2, BADGE_CORNER
    place = lambda p: (p - (lo + hi) / 2) * s + r
    droplet = f'M{r} 0A{r} {r} 0 0 1 {r} {BADGE}H{c}Q0 {BADGE} 0 {BADGE - c}V{r}A{r} {r} 0 0 1 {r} 0Z'
    return droplet, {n: write([place(p)]) for n, p in (('rest', rest), ('flat', flat), ('tall', rest + TALL * (flat - rest)))}

def pressed(name):
    """Every layer with one letter pressed flat, and sprung tall."""
    lab.STEP = 3; g, F = lab.packed_letters(); F = dict(zip(LAYERS, F)); layer = read(); box = boxes(layer)
    ch = changes(box, name); flat, worst = dict(layer), 0
    fields = lab.dented([warped(g, F[n], ch[n]) if n in ch else F[n] for n in LAYERS])
    size = lambda r: np.ptp(r[:, 0]) * np.ptp(r[:, 1])
    for n, f in zip(LAYERS, fields):
        if n not in ch: continue
        found = sorted(outlines(g, f), key=size)
        if len(found) != len(layer[n]): raise ValueError(f'{name} pressed: {n} has {len(found)} outlines')
        got = [None] * len(found)
        for i, r in zip(sorted(range(len(found)), key=lambda i: size(layer[n][i])), found):
            got[i], miss = refit(layer[n][i], ch[n], r); worst = max(worst, miss)
        flat[n] = got
    tall = {n: [r + TALL * (q - r) for r, q in zip(layer[n], flat[n])] for n in LAYERS}
    if name == 'i': tall['dot'] = [r + [-LEAN * DOT_HOP, DOT_HOP] for r in layer['dot']]
    return ch, flat, tall, f'{name:3} worst miss {worst:.1f}  flat gaps {gaps(flat)}  tall gaps {gaps(tall)}'

if __name__ == '__main__':
    layer = read(); print('rest gaps', gaps(layer)); poses, reach = {}, []
    with ProcessPoolExecutor(4) as pool: done = dict(zip(NAMES, pool.map(pressed, NAMES)))
    for name, (ch, flat, tall, said) in done.items():
        print(said); poses[name] = {'moves': [n for n in LAYERS if n in ch], 'flat': {n: write(flat[n]) for n in LAYERS}, 'tall': {n: write(tall[n]) for n in LAYERS}}
        reach += [r for s in (flat, tall) for rs in s.values() for r in rs]
    p = np.vstack(reach); lo, hi = p.min(0), p.max(0); l, t, r, b = PAD
    view = [round(v) for v in (lo[0] - l, lo[1] - t, hi[0] - lo[0] + l + r, hi[1] - lo[1] + t + b)]; print('box', view)
    rest = {n: write(layer[n]) for n in LAYERS}
    (HERE / 'word.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(map(str, view))}" fill="#C93A14">' + ''.join(f'<path id="{n}" d="{rest[n]}"/>' for n in LAYERS) + '</svg>\n', encoding='utf-8', newline='\n')
    droplet, j = badge()
    (HERE / 'badge.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {BADGE} {BADGE}"><path id="droplet" fill="#C93A14" d="{droplet}"/><path id="J" fill="#FFFAEC" d="{j["rest"]}"/></svg>\n', encoding='utf-8', newline='\n')
    (HERE / 'poses.json').write_text(json.dumps({'tall': TALL, 'box': view, 'rest': rest, 'poses': poses, 'badge': j}, separators=(',', ':')), encoding='utf-8', newline='\n')
    # The still versions, cropped to the drawing.
    word = json.loads((HERE / 'packed.json').read_text(encoding='utf-8'))
    (HERE / '../juice-js-logo.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(map(str, word["box"]))}" role="img" aria-label="Juice JS"><path fill="#C93A14" d="{word["d"]}"/></svg>\n', encoding='utf-8', newline='\n')
    (HERE / '../juice-js-badge.svg').write_text((HERE / 'badge.svg').read_text(encoding='utf-8').replace('<svg ', '<svg role="img" aria-label="Juice JS" ', 1), encoding='utf-8', newline='\n')
