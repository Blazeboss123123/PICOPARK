# Clean up the native sprites, add a little extra shading, and derive the full animation set.
import os
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, 'source'); WORK = os.path.join(HERE, 'build')
os.makedirs(WORK + '/native', exist_ok=True)
from PIL import Image
import numpy as np, json
from collections import Counter

NAMES = ['devil', 'blue', 'cat', 'chick', 'crown', 'frog', 'raccoon', 'bunny', 'panda', 'dino', 'tiger', 'bear', 'fox', 'duck']
FW = 48; FH = 40
FRAMES = ['idle', 'breathe', 'walk1', 'pass1', 'walk2', 'pass2', 'jump', 'fall', 'land', 'carry', 'point']

def load(n, f): return np.array(Image.open(f'{WORK}/native/{n}_{f}.png').convert('RGBA')).astype(int)
def lum(c): return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
def mix(a, b, t): return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))

def palette(frames, thr=24):
    cnt = Counter()
    for f in frames:
        for c in f[f[:, :, 3] > 0][:, :3]: cnt[tuple(c)] += 1
    cents = []  # [sumvec, weight]
    for c, w in cnt.most_common():
        c = np.array(c)
        best = None
        for k, (s, ww) in enumerate(cents):
            d = np.linalg.norm(s / ww - c)
            if d < thr and (best is None or d < best[0]): best = (d, k)
        if best: cents[best[1]][0] = cents[best[1]][0] + c * w; cents[best[1]][1] += w
        else: cents.append([c * w, w])
    P = [tuple(np.round(s / w).astype(int)) for s, w in cents]
    return P

def quant(f, P):
    out = f.copy(); Pa = np.array(P)
    a = f[:, :, 3] > 0
    for y, x in zip(*np.where(a)):
        out[y, x, :3] = Pa[np.argmin(((Pa - f[y, x, :3]) ** 2).sum(1))]
    return out

def comps(mask, four=False):
    h, w = mask.shape; lab = np.zeros((h, w), int); n = 0; sizes = {}
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not lab[y, x]:
                n += 1; st = [(y, x)]; lab[y, x] = n; s = 0
                while st:
                    cy, cx = st.pop(); s += 1
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            if four and dy and dx: continue
                            yy, xx = cy + dy, cx + dx
                            if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                                lab[yy, xx] = n; st.append((yy, xx))
                sizes[n] = s
    return lab, sizes

def process(name):
    src = [load(name, f) for f in range(4)]
    if name in ('panda', 'bear', 'dino', 'raccoon'):
        f = src[2]; hh_ = f.shape[0]
        for y in range(hh_ - 5, hh_):
            for x in range(f.shape[1]):
                r_, g_, b_ = f[y, x, :3]
                if f[y, x, 3] and r_ - b_ > 70 and r_ > 100 and not (name == 'raccoon' and x < f.shape[1] * 0.7): f[y, x] = 0
        # remove now-orphaned dark specks under the feet, then trim empty rows
        lab, sz = comps(f[:, :, 3] > 0); big_ = max(sz, key=sz.get)
        for k in sz:
            if k != big_ and sz[k] < 12: f[lab == k] = 0
        ys_ = np.where(f[:, :, 3].any(1))[0]; src[2] = f[:ys_.max() + 1]
    P = palette(src)
    src = [quant(f, P) for f in src]
    # ink = darkest common colour
    darks = [c for c in P if lum(c) < 48]
    cnt = Counter(); [cnt.update([tuple(c) for c in f[f[:, :, 3] > 0][:, :3] if lum(c) < 48]) for f in src]
    INK = (22, 16, 30)
    body = Counter([tuple(c) for c in src[0][src[0][:, :, 3] > 0][:, :3] if lum(c) >= 48]).most_common(1)[0][0]
    out = []
    for fi, f in enumerate(src):
        a = f[:, :, 3] > 0
        # drop stray specks
        lab, sz = comps(a)
        for k, s in sz.items():
            yy = np.where(lab == k)[0]
            if s < 4: f[lab == k] = 0
        lab, sz = comps(f[:, :, 3] > 0, True)
        for k, s in sz.items():
            yy = np.where(lab == k)[0]
            if s < 14 and yy.min() > f.shape[0] * 0.6: f[lab == k] = 0
        if fi == 2 and name in ('panda', 'bear', 'dino', 'devil', 'cat', 'crown', 'frog', 'blue', 'bunny'):
            hh_ = f.shape[0]
            for y in range(int(hh_ * 0.72), hh_):
                for x in range(f.shape[1]):
                    r_, g_, b_ = f[y, x, :3]
                    if f[y, x, 3] and r_ > 170 and b_ < 110 and r_ - b_ > 110 and g_ > 60: f[y, x] = 0
            lab, sz = comps(f[:, :, 3] > 0, True)
            big_ = max(sz, key=sz.get)
            for k, s_ in sz.items():
                if k != big_ and s_ < 10 and np.where(lab == k)[0].min() > hh_ * 0.6: f[lab == k] = 0
        a = f[:, :, 3] > 0
        isink = a & (np.array([[lum(f[y, x, :3]) < 30 for x in range(f.shape[1])] for y in range(f.shape[0])]))
        f[isink, :3] = INK
        # pad and close the outline
        f = np.pad(f, ((2, 2), (2, 2), (0, 0)))
        a = f[:, :, 3] > 0; ink = a & (f[:, :, 0] == INK[0]) & (f[:, :, 1] == INK[1]) & (f[:, :, 2] == INK[2])
        fill = a & ~ink; h, w = a.shape; add = np.zeros_like(a)
        for y in range(h):
            for x in range(w):
                if a[y, x]: continue
                for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h and 0 <= xx < w and fill[yy, xx]: add[y, x] = True; break
        f[add, :3] = INK; f[add, 3] = 255
        a = f[:, :, 3] > 0; ink = a & (f[:, :, 0] == INK[0]) & (f[:, :, 1] == INK[1]) & (f[:, :, 2] == INK[2])
        ys, xs = np.where(a); top, bot = ys.min(), ys.max()
        # polish: rim light along the top, a soft shadow along the bottom of the main body colour,
        # and a warm/cool hue shift so the shading reads as light rather than grey
        HI = mix(body, (255, 250, 232), 0.30); SH = mix(body, (40, 20, 70), 0.30)
        isbody = a & (f[:, :, 0] == body[0]) & (f[:, :, 1] == body[1]) & (f[:, :, 2] == body[2])
        g = f.copy()
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if not isbody[y, x]: continue
                rel = (y - top) / max(1, bot - top)
                if ink[y - 1, x] and rel < 0.5 and not ink[y, x - 1]: g[y, x, :3] = HI
                elif (ink[y + 1, x] or (y + 2 < h and ink[y + 2, x] and isbody[y + 1, x])) and rel > 0.55: g[y, x, :3] = SH
                elif ink[y, x - 1] and 0.2 < rel < 0.9 and x < (xs.min() + xs.max()) / 2: g[y, x, :3] = SH
        f = g
        # eye glints on 2x2+ interior ink clusters in the upper part
        interior = ink.copy()
        for y in range(h):
            for x in range(w):
                if ink[y, x] and not all(0 <= y + dy < h and 0 <= x + dx < w and a[y + dy, x + dx] for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0))): interior[y, x] = False
        lab, sz = comps(interior)
        for k, s in sz.items():
            yy, xx = np.where(lab == k)
            if 4 <= s <= 9 and yy.max() - yy.min() >= 1 and xx.max() - xx.min() >= 1 and (yy.min() - top) / max(1, bot - top) < 0.62:
                # skip if it already has a light pixel inside its box (panda)
                f[yy.min(), xx.min(), :3] = (255, 255, 255)
        out.append(f)
    return out, body

def trim(f):
    a = f[:, :, 3] > 0; ys, xs = np.where(a)
    return f[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

def headx(f):
    a = f[:, :, 3] > 0; ys, xs = np.where(a); top, bot = ys.min(), ys.max()
    cut = top + int((bot - top) * 0.5); sub = a[top:cut]
    xx = np.where(sub.any(0))[0]; return (xx.min() + xx.max()) / 2

def align_dx(ref, f):
    """horizontal shift that best overlays f's top body on ref's (both bottom-aligned)"""
    H = 60; W = 80
    def place(g, dx):
        c = np.zeros((H, W), bool); m = g[:, :, 3] > 0; hh, ww = m.shape
        c[H - hh:H, 20 + dx:20 + dx + ww] = m; return c
    r = place(ref, 0); hr = ref.shape[0]; band = slice(H - hr, H - int(hr * 0.45))
    best = max(range(-8, 9), key=lambda d: (place(f, d)[band] & r[band]).sum() - 0.5 * (place(f, d)[band] ^ r[band]).sum())
    return best

def canvas(f, ox):
    c = np.zeros((FH, FW, 4), int); hh, ww = f.shape[:2]
    x0 = int(round(ox)); y0 = FH - hh
    for y in range(hh):
        for x in range(ww):
            if f[y, x, 3] and 0 <= x0 + x < FW and 0 <= y0 + y < FH: c[y0 + y, x0 + x] = f[y, x]
    return c

def shift(c, dy):
    o = np.zeros_like(c)
    if dy < 0: o[:dy] = c[-dy:]
    else: o[dy:] = c[:FH - dy] if dy else c
    return o

def squash_rows(c, rows, at):
    """remove `rows` rows just above `at`, dropping everything above down"""
    o = np.zeros_like(c); o[at:] = c[at:]; o[rows:at] = c[0:at - rows]; return o
def stretch_rows(c, rows, at):
    o = np.zeros_like(c); o[at:] = c[at:]; o[0:at - rows] = c[rows:at]
    for k in range(rows): o[at - rows + k] = c[at - 1]
    return o

def mirror_legs(c, rows, cx):
    o = c.copy(); bot = np.where(c[:, :, 3].any(1))[0].max()
    for y in range(bot - rows + 1, bot + 1):
        row = c[y].copy(); new = np.zeros_like(row)
        for x in range(FW):
            if row[x, 3]:
                nx = int(round(2 * cx - x))
                if 0 <= nx < FW: new[nx] = row[x]
        o[y] = new
    return o

sheet = np.zeros((FH * len(NAMES), FW * len(FRAMES), 4), np.uint8)
meta = {'names': NAMES, 'frames': FRAMES, 'fw': FW, 'fh': FH, 'bomb': [], 'body': []}
for ci, n in enumerate(NAMES):
    fr, body = process(n)
    fr = [trim(f) for f in fr]
    hx = headx(fr[0]); ox0 = 24 - hx
    xs = [ox0 + align_dx(fr[0], f) for f in fr]
    C = [canvas(f, x) for f, x in zip(fr, xs)]
    idle, walk, carry, point = C
    top = np.where(idle[:, :, 3].any(1))[0].min(); waist = top + int((FH - top) * 0.55)
    legs = 4 if FH - top < 29 else 5
    out = [idle, squash_rows(idle, 1, waist), walk, shift(idle, -1), mirror_legs(walk, legs, 23.5), shift(idle, -1),
           stretch_rows(walk, 1, waist), walk, squash_rows(idle, 2, waist + 2), carry, point]
    for k, f in enumerate(out): sheet[ci * FH:(ci + 1) * FH, k * FW:(k + 1) * FW] = f
    # does the carry frame hold a bomb? (lots of dark grey) and where is its fuse spark?
    cf = carry; dg = (cf[:, :, 3] > 0) & (np.abs(cf[:, :, 0] - cf[:, :, 2]) < 22) & (cf[:, :, :3].max(2) > 30) & (cf[:, :, :3].max(2) < 110)
    sp = (cf[:, :, 3] > 0) & (cf[:, :, 0] > 200) & (cf[:, :, 1] > 90) & (cf[:, :, 2] < 120)
    spy, spx = np.where(sp)
    has = int(n not in ('bunny', 'tiger', 'bear'))
    sp = sp.copy(); sp[FH // 2:] = False; spy, spx = np.where(sp)
    ty_, tx_ = np.where(cf[:, :, 3] > 0); k_ = np.argmin(ty_)
    meta['bomb'].append([has, int(tx_[k_]), int(ty_[k_])])
    meta['body'].append('#%02x%02x%02x' % body)
    print(n, 'bomb', meta['bomb'][-1], 'body', meta['body'][-1])

Image.fromarray(sheet, 'RGBA').save(WORK + '/chars.png')
json.dump(meta, open(WORK + '/chars.json', 'w'))
S = 5; big = Image.fromarray(sheet, 'RGBA').resize((sheet.shape[1] * S, sheet.shape[0] * S), Image.NEAREST)
bg = Image.new('RGBA', big.size, (58, 62, 86, 255)); bg.alpha_composite(big); bg.save(WORK + '/chars_preview.png')
