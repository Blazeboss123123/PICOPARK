# Recover each character's native pixel grid from the user's sheets.
# Output: tools/characters/build/native/<name>_<frame>.png (RGBA, 1 px per art pixel) and a preview.
import os
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, 'source'); WORK = os.path.join(HERE, 'build')
os.makedirs(WORK + '/native', exist_ok=True)
from PIL import Image
import numpy as np, os, json
os.makedirs(WORK + '/native', exist_ok=True)
A = np.array(Image.open(SRC + '/animals-a.png').convert('RGB')).astype(float)
B = np.array(Image.open(SRC + '/animals-b.png').convert('RGB')).astype(float)

def cellsA(row, blk):
    cw = 1376 / 8; ch = 768 / 4
    return [(A, int(row * ch), int((blk * 4 + i) * cw), int((row + 1) * ch), int((blk * 4 + i + 1) * cw)) for i in range(4)]
def cellsB(row):
    cw = 1024 / 4; ch = 1024 / 6
    return [(B, int(row * ch), int(i * cw), int((row + 1) * ch), int((i + 1) * cw)) for i in range(4)]

CH = {
 'devil': cellsB(0), 'panda': cellsB(1), 'cat': cellsB(2), 'dino': cellsB(3), 'raccoon': cellsB(4), 'crown': cellsB(5),
 'blue': cellsA(0, 0), 'fox': cellsA(0, 1), 'chick': cellsA(1, 0), 'duck': cellsA(1, 1), 'bear': cellsA(2, 0), 'bunny': cellsA(2, 1),
 'frog': cellsA(3, 0), 'tiger': cellsA(3, 1),
}

def fit_grid(c, m, lo=4.0, hi=6.6):
    """find period and phase (same period on both axes) that make blocks most uniform"""
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    sub = c[max(0, y0 - 6):y1 + 6, max(0, x0 - 6):x1 + 6]
    gx = np.abs(np.diff(sub, axis=1)).sum(2).sum(0)  # edge energy per column boundary
    gy = np.abs(np.diff(sub, axis=0)).sum(2).sum(1)
    best = None
    for p in np.arange(lo, hi, 0.0125):
        sc = 0; ph = []
        for g in (gx, gy):
            n = len(g); bestph = None
            for f in np.arange(0, p, 0.25):
                pos = np.arange(f, n, p)
                ip = np.clip(np.round(pos).astype(int), 0, n - 1)
                # edges should land on grid lines; penalise energy away from them
                e = g[ip].sum() / (len(ip) ** 0.5 + 1)
                if bestph is None or e > bestph[0]: bestph = (e, f)
            sc += bestph[0]; ph.append(bestph[1])
        if best is None or sc > best[0]: best = (sc, p, ph)
    _, p, (fx, fy) = best
    return p, fx + max(0, x0 - 6) + 0.5, fy + max(0, y0 - 6) + 0.5

def sample(cell):
    im, y0, x0, y1, x1 = cell
    c = im[y0:y1, x0:x1]
    bg = np.median(np.concatenate([c[:4].reshape(-1, 3), c[-4:].reshape(-1, 3)]), 0)
    m = np.abs(c - bg).sum(2) > 34
    p, ox, oy = fit_grid(c, m, *( (5.6,5.9) if im is A else (4.35,4.95)))
    # step the grid back to cover the whole cell
    while ox - p > 0: ox -= p
    while oy - p > 0: oy -= p
    nx = int((c.shape[1] - ox) / p); ny = int((c.shape[0] - oy) / p)
    out = np.zeros((ny, nx, 4), np.uint8)
    for j in range(ny):
        for i in range(nx):
            ya, yb = oy + j * p, oy + (j + 1) * p; xa, xb = ox + i * p, ox + (i + 1) * p
            iy0, iy1 = int(ya + p * 0.25), int(np.ceil(yb - p * 0.25)); ix0, ix1 = int(xa + p * 0.25), int(np.ceil(xb - p * 0.25))
            blk = c[iy0:iy1, ix0:ix1]; mm = m[iy0:iy1, ix0:ix1]
            if blk.size == 0 or mm.mean() < 0.5: continue
            px = blk[mm]; med = np.median(px, 0)
            out[j, i, :3] = np.clip(med, 0, 255); out[j, i, 3] = 255
    # fill enclosed holes (a bomb body is nearly the sheet's background colour)
    a = out[:, :, 3] > 0; H_, W_ = a.shape; seen = np.zeros_like(a)
    st = [(y, x) for y in range(H_) for x in (0, W_ - 1)] + [(y, x) for x in range(W_) for y in (0, H_ - 1)]
    while st:
        y, x = st.pop()
        if y < 0 or x < 0 or y >= H_ or x >= W_ or seen[y, x] or a[y, x]: continue
        seen[y, x] = True; st += [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]
    for j, i in zip(*np.where(~a & ~seen)):
        ya, xa = oy + j * p, ox + i * p
        blk = c[int(ya + p * 0.25):int(np.ceil(ya + p * 0.75)), int(xa + p * 0.25):int(np.ceil(xa + p * 0.75))]
        out[j, i, :3] = np.clip(np.median(blk.reshape(-1, 3), 0), 0, 255); out[j, i, 3] = 255
    # trim
    a = out[:, :, 3] > 0; ys, xs = np.where(a)
    return out[ys.min():ys.max() + 1, xs.min():xs.max() + 1], p

meta = {}
for name, cells in CH.items():
    meta[name] = []
    for fi, cell in enumerate(cells):
        spr, p = sample(cell)
        Image.fromarray(spr, 'RGBA').save(f'{WORK}/native/{name}_{fi}.png')
        meta[name].append([spr.shape[1], spr.shape[0], round(float(p), 3)])
    print(name, meta[name])
json.dump(meta, open(WORK + '/native/meta.json', 'w'))

# preview
names=list(CH); W=40
pv=Image.new('RGBA',(W*4*6,W*len(names)*6),(70,70,84,255))
for r,n in enumerate(names):
    for f in range(4):
        im=Image.open(f'{WORK}/native/{n}_{f}.png'); im=im.resize((im.width*6,im.height*6),Image.NEAREST)
        pv.alpha_composite(im,(f*W*6+(W*6-im.width)//2, r*W*6+W*6-im.height-6))
pv.save(WORK + '/native_preview.png')
