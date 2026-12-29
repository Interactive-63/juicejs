# Draws the logo's lettering, Packed In, as distance fields: fat soft letters pressed together until they
# dent each other.
import math
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d

STEP = 3  # font units to a grid cell

def spline(points, per=14):
    """Points along a Catmull-Rom curve through (x, y, r)."""
    p = [np.array(q, float) for q in points]
    if len(p) == 1: return np.array(p)
    out = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for s in range(per):
            t = s / per
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-1])
    return np.array(out)

def dense(s, gap=7):
    """The same curve with its points evenly close."""
    if len(s) == 1: return s
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(s[:, :2], axis=0).T))]
    n = max(2, int(d[-1] / gap)); u = np.linspace(0, d[-1], n)
    return np.stack([np.interp(u, d, s[:, k]) for k in range(3)], 1)

def eased(s, units=48):
    """A spine with its corners rounded off and its ends kept."""
    if len(s) < 8: return s
    pad = np.r_[2 * s[0] - s[1:40][::-1], s, 2 * s[-1] - s[-40:-1][::-1]]
    k = min(39, len(s) - 1); pad[:, 2] = np.maximum(pad[:, 2], 1)
    return gaussian_filter1d(pad, units / 7, axis=0)[k:k + len(s)]

class Grid:
    def __init__(self, x0, y0, x1, y1):
        self.x0, self.y0 = x0, y0
        self.X, self.Y = np.meshgrid(np.arange(x0, x1, STEP, float), np.arange(y0, y1, STEP, float))
    def field(self, pts):
        """How deep each cell is inside a brush of circles; negative outside."""
        f = np.full(self.X.shape, -1e4)
        for x, y, r in pts:
            m = r + 170
            i0, i1 = [int(np.clip((v - self.x0) / STEP, 0, f.shape[1])) for v in (x - m, x + m)]
            j0, j1 = [int(np.clip((v - self.y0) / STEP, 0, f.shape[0])) for v in (y - m, y + m)]
            if i1 <= i0 or j1 <= j0: continue
            w = (slice(j0, j1), slice(i0, i1))
            f[w] = np.maximum(f[w], r - np.hypot(self.X[w] - x, self.Y[w] - y))
        return f

def soften(f, units): return gaussian_filter(np.clip(f, -160, 160), units / STEP)

def trace(g, f):
    """Outlines of f > 0 as one SVG path, by marching squares."""
    f = np.pad(f, 1, constant_values=-50); H, W = f.shape
    inside = f > 0; segs = {}
    code = inside[:-1, :-1] * 1 + inside[:-1, 1:] * 2 + inside[1:, 1:] * 4 + inside[1:, :-1] * 8
    def cut(a, b): return a / (a - b)
    table = {1: [(3, 0)], 2: [(0, 1)], 3: [(3, 1)], 4: [(1, 2)], 5: [(3, 2), (1, 0)], 6: [(0, 2)], 7: [(3, 2)], 8: [(2, 3)], 9: [(2, 0)], 10: [(0, 3), (2, 1)], 11: [(2, 1)], 12: [(1, 3)], 13: [(1, 0)], 14: [(0, 3)]}
    pos = {}
    for j, i in zip(*np.nonzero((code > 0) & (code < 15))):
        keys = [('h', j, i), ('v', j, i + 1), ('h', j + 1, i), ('v', j, i)]
        for a, b in table[int(code[j, i])]:
            for e in (a, b):
                k = keys[e]
                if k not in pos:
                    if k[0] == 'h': pos[k] = (k[2] + cut(f[k[1], k[2]], f[k[1], k[2] + 1]), k[1])
                    else: pos[k] = (k[2], k[1] + cut(f[k[1], k[2]], f[k[1] + 1, k[2]]))
            segs[keys[a]] = keys[b]
    d, rings = '', []
    while segs:
        start = next(iter(segs)); ring = [start]; k = segs.pop(start)
        while k != start and k in segs: ring.append(k); k = segs.pop(k)
        if len(ring) < 12: continue
        p = np.array([pos[q] for q in ring])
        p = gaussian_filter1d(p, 1.6, axis=0, mode='wrap')[::2]
        rings.append(p); q = (p - 1) * STEP + [g.x0, g.y0]
        d += 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in q) + 'Z'
    return d

def shear(pts, k):
    pts = np.array(pts, float).copy(); pts[:, 0] -= pts[:, 1] * k; return pts

def placed(strokes, x, y=0, turn=0, lean=0, about=(230, -290)):
    """A letter's strokes leaned, turned about its middle and moved to x, y."""
    out, a = [], math.radians(turn)
    for s in strokes:
        p = shear(eased(dense(spline(s))), lean); cx, cy = about[0] - about[1] * lean, about[1]
        dx, dy = p[:, 0] - cx, p[:, 1] - cy
        p[:, 0], p[:, 1] = cx + dx * math.cos(a) - dy * math.sin(a) + x, cy + dx * math.sin(a) + dy * math.cos(a) + y
        out.append(p)
    return np.concatenate(out)

def arc(cx, cy, rx, ry, a0, a1, r, n=9):
    return [(cx + rx * math.cos(math.radians(a)), cy + ry * math.sin(math.radians(a)), r) for a in np.linspace(a0, a1, n)]

def packed_letters():
    """The letters of Packed In where they sit, before their neighbours dent them."""
    R = 108; lean = .1
    J = [[(105, -655, R), (330, -655, R)], [(330, -655, R), (330, -540, R), (330, -400, R)] + arc(165, -262, 165, 166, 0, 172, R, 11)]
    u = [[(104, -480, R), (104, -380, R)] + arc(254, -250, 150, 152, 180, 0, R, 11) + [(404, -380, R), (404, -480, R)]]
    i = [[(108, -470, R + 6), (108, -108, R + 6)]]; dot = [[(108, -765, R + 18)]]
    c = [arc(268, -295, 182, 196, -50, -310, R)]
    # The bowl starts thin at the bar and fattens as it climbs, so its end does not crowd the next letter.
    e = [[(x, y, r) for (x, y, _), r in zip(arc(275, -300, 184, 206, -2, -296, 94, 15), [58, 74, 88] + [94] * 12)], [(130, -288, 33), (425, -290, 38)]]
    S_ = [[(440, -545, 100), (385, -640, 102), (270, -672, 104), (145, -625, 104), (125, -500, 106), (240, -405, 108), (370, -320, 108), (400, -190, 106), (300, -100, 104), (170, -100, 102), (60, -190, 98)]]
    g = Grid(-180, -1000, 3640, 200)
    put = [(J, 0, 0, 0), (u, 446, 20, -4), (i, 942, -14, 6), (dot, 967, 10, 0), (c, 1140, 16, -8), (e, 1618, -6, 6), (J, 2146, 14, -3), (S_, 2594, -8, 5)]
    return g, [soften(g.field(placed(s, x, y, t, lean)), 7) for s, x, y, t in put]

def dented(F):
    """Every letter with its neighbours pressed into it, a clean gap left between them."""
    out = []
    for n, f in enumerate(F):
        rest = np.max([h for m, h in enumerate(F) if m != n], 0)
        out.append(soften(np.minimum(f, (f - rest - 16) / 2), 13) - 1.5)
    return out

def packed_in():
    g, F = packed_letters()
    return g, dented(F)

def packed_j():
    """The first J by itself, with no neighbour to dent it."""
    R = 108; g = Grid(-240, -900, 720, 200)
    J = [[(105, -655, R), (330, -655, R)], [(330, -655, R), (330, -540, R), (330, -400, R)] + arc(165, -262, 165, 166, 0, 172, R, 11)]
    return g, [soften(soften(g.field(placed(J, 0, 0, 0, .1)), 7), 10) - 1.5]

def box(g, fs):
    """The outline's bounds as an SVG view box with a little air."""
    ys, xs = np.nonzero(np.max(fs, 0) > 0)
    x0, x1, y0, y1 = xs.min() * STEP + g.x0, xs.max() * STEP + g.x0, ys.min() * STEP + g.y0, ys.max() * STEP + g.y0
    return [round(float(v)) for v in (x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12)]
