# Writes the lettering as real curves to packed.json: the whole word, and the first J by itself for the badge.
import json, sys
from pathlib import Path
import numpy as np

sys.dont_write_bytecode = True
import lettering as lab, curves

lab.STEP = 3
def rings(g, f):
    """The outlines of f > 0 as dense points."""
    return [np.array([[float(v) for v in p.split()] for p in s[1:].rstrip('Z').split('L')]) for s in lab.trace(g, f).replace('ZM', 'Z\nM').split('\n')]

def outline(g, fs):
    """Every outline in fs as one path of curves, with its box."""
    d, nodes, worst = '', [], 0
    for f in fs:
        for r in rings(g, f):
            c = curves.fit(r); d += curves.path(c); nodes.append(len(c)); worst = max(worst, max(q[4] for q in c))
    print('curves', nodes, sum(nodes), 'worst miss', round(worst, 2))
    return {'box': lab.box(g, fs), 'd': d}

if __name__ == '__main__':
    out = {**outline(*lab.packed_in()), 'j': outline(*lab.packed_j())}
    (Path(__file__).parent / 'packed.json').write_text(json.dumps(out, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
