# Turns a dense outline into a few cubic curves that meet without corners.
import numpy as np
from scipy.ndimage import gaussian_filter1d

NODE_EVERY = 14      # units between places a node may go
TOLERANCE = 2.2      # furthest a curve may sit from the outline, in font units
MAX_TURN = 100       # degrees one curve may turn through
LEVEL_BONUS = 0.45   # how much cheaper a node is where the outline runs level or upright

def ring(points, units):
    """A closed outline at even steps, with the tracing's stairs smoothed away."""
    p = np.vstack([points, points[:1]]); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    n = int(d[-1] / 2); u = np.linspace(0, d[-1], n, endpoint=False)
    q = np.stack([np.interp(u, d, p[:, k]) for k in (0, 1)], 1); step = d[-1] / n
    return gaussian_filter1d(q, units / step, axis=0, mode='wrap'), step

def cubic(p, t0, t1):
    """The best cubic through p's ends along the given tangents, its handles and its worst miss."""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = d[-1]; t = d / L; a, b = p[0], p[-1]
    for _ in range(4):
        B0, B1, B2, B3 = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
        A1, A2 = B1[:, None] * t0, -B2[:, None] * t1
        rest = p - (B0 + B1)[:, None] * a - (B2 + B3)[:, None] * b
        c11, c12, c22 = (A1 * A1).sum(), (A1 * A2).sum(), (A2 * A2).sum(); x1, x2 = (A1 * rest).sum(), (A2 * rest).sum()
        det = c11 * c22 - c12 * c12
        if abs(det) < 1e-9: return None
        h0, h1 = (x1 * c22 - x2 * c12) / det, (c11 * x2 - c12 * x1) / det
        if not (.08 * L < h0 < .75 * L and .08 * L < h1 < .75 * L): return None
        c0, c1 = a + h0 * t0, b - h1 * t1
        q = B0[:, None] * a + B1[:, None] * c0 + B2[:, None] * c1 + B3[:, None] * b
        s = 1 - t
        v = 3 * (s * s)[:, None] * (c0 - a) + 6 * (s * t)[:, None] * (c1 - c0) + 3 * (t * t)[:, None] * (b - c1)
        t = np.clip(t - ((q - p) * v).sum(1) / np.maximum((v * v).sum(1), 1e-6), 0, 1)
    return c0, c1, float(np.hypot(*(q - p).T).max())

def fit(points, smooth=9):
    """The outline as nodes with a handle each side: the fewest curves that stay within the tolerance."""
    p, step = ring(points, smooth); n = len(p)
    start = int(np.argmin(p[:, 1])); p = np.roll(p, -start, axis=0)
    v = gaussian_filter1d(np.roll(p, -1, 0) - np.roll(p, 1, 0), 4 / step, axis=0, mode='wrap')
    tan = v / np.hypot(*v.T)[:, None]; ang = np.unwrap(np.arctan2(tan[:, 1], tan[:, 0]))
    level = np.abs((np.degrees(ang) + 45) % 90 - 45)
    # Candidates: evenly spaced places, plus the exact spots where the outline runs level or upright.
    c = set(range(0, n, max(1, int(NODE_EVERY / step))))
    c |= {i for i in range(1, n - 1) if level[i] < 6 and level[i] <= level[i - 1] and level[i] < level[i + 1]}
    c = sorted(c) + [n]; P = np.vstack([p, p[:1]]); T = np.vstack([tan, tan[:1]])
    turn = np.r_[ang, ang[0] + (ang[-1] - ang[0]) + ((tan[0] @ [0, 0]))]; lev = np.r_[level, level[0]]
    best = [(0, -1, None)] + [(1e9, -1, None)] * (len(c) - 1)
    for j in range(1, len(c)):
        for i in range(j - 1, -1, -1):
            a, b = c[i], c[j]
            seg = ang[a:min(b + 1, n)]
            if np.degrees(seg.max() - seg.min()) > MAX_TURN: break
            if b - a < 8 or best[i][0] > 1e8: continue
            k = max(1, (b - a) // 40); idx = np.r_[np.arange(a, b, k), b]
            got = cubic(P[idx], T[a], T[b])
            if got is None or got[2] > TOLERANCE: continue
            cost = best[i][0] + 1 + .25 * (got[2] / TOLERANCE) ** 2 - (LEVEL_BONUS if lev[b] < 1.2 else 0)
            if cost < best[j][0]: best[j] = (cost, i, (P[a], got[0], got[1], P[b], got[2]))
    out, j = [], len(c) - 1
    while j > 0:
        if best[j][1] < 0: raise ValueError('no fit')
        out.append(best[j][2]); j = best[j][1]
    return out[::-1]

def path(curves):
    f = lambda q: f'{q[0]:.1f} {q[1]:.1f}'
    return 'M' + f(curves[0][0]) + ''.join(f'C{f(c[1])} {f(c[2])} {f(c[3])}' for c in curves) + 'Z'
