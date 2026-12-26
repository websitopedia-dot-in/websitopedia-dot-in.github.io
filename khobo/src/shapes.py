"""Khobo's 3D models, worked out ahead of time: every picture is the same N grains in new places.
Run: python3 src/shapes.py [name ...]   (needs numpy and scipy). Writes assets/js/g-<name>.js
A solid (lion, nilgai, truck ...) is a signed distance function; grains are laid over its skin and combed along a flow.
Each grain: place, long direction, facing direction, kind, length, and how much light reaches it."""
import numpy as np, sys, base64, json, pathlib
from scipy.spatial import cKDTree
N = 9000
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets/js'
CROP, BAJ, YEL, STRAW, DARK, CREAM, BROWN, JUTE, GREEN, AWN, STEM, TIE, CHAFF, STEEL, WHITE, EYE, RED, PUPIL = range(18)
ASP = {CROP: .5, BAJ: .72, YEL: .72, STRAW: .4, DARK: .5, CREAM: .5, BROWN: .5, JUTE: .5, GREEN: .2, AWN: .035, STEM: .1, TIE: .3, CHAFF: .5, STEEL: .6, WHITE: .55, EYE: .8, RED: .5, PUPIL: .85}
LONG = (GREEN, AWN, STEM)  # these are stored in coarser steps
R = np.random.default_rng(7)
V = lambda *a: np.array(a, float)
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)

# ---------- solids ----------
def ell(p, c, r, rot=None):
    q = p - V(*c)
    if rot is not None: q = q @ rot
    r = V(*r); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cone(p, a, b, ra, rb):
    a, b = V(*a), V(*b); ba = b - a; h = np.clip((p - a) @ ba / (ba @ ba), 0, 1)
    return np.linalg.norm(p - a - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)
def box(p, c, h, r=.02, rot=None):
    q = p - V(*c)
    if rot is not None: q = q @ rot
    q = np.abs(q) - (V(*h) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def wheel(p, c, r, w, t=.05):  # axle along z
    q = p - V(*c); rr = np.linalg.norm(q[:, :2], axis=1)
    d = np.stack([np.abs(rr - r + t) - t, np.abs(q[:, 2]) - w], 1)
    return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - .01
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def rotx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def roty(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rotz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def grad(f, p, e=2e-3):
    g = np.stack([f(p + V(*(e if i == j else 0 for j in range(3)))) - f(p - V(*(e if i == j else 0 for j in range(3)))) for i in range(3)], 1)
    return unit(g)

def thin(p, k, w=None, it=14):
    """Keep about k evenly spread points. w: closeness wanted (1 normal, 2 twice as close)."""
    w = np.ones(len(p)) if w is None else w
    o = R.permutation(len(p)); p = p[o]; w = w[o]; T = cKDTree(p); lo, hi = 0, .09; best = None
    for _ in range(it):
        r = (lo + hi) / 2; alive = np.ones(len(p), bool); keep = []
        nb = T.query_ball_point(p, r / w)
        for i in range(len(p)):
            if alive[i]:
                keep.append(i); alive[nb[i]] = False
        if len(keep) >= k: lo = r; best = keep
        else: hi = r
        if best is not None and k <= len(keep) < k * 1.01: break
    best = np.array(best); best = R.permutation(best)[:k]
    return o[best], lo
def skin(f, k, lo, hi, w=None, keep=None, over=9):
    """k grains on the surface f = 0 inside the box lo..hi"""
    P = []
    n = 0
    while n < k * over:
        p = R.uniform(lo, hi, (60000, 3)); d = f(p); m = np.abs(d) < .06; p = p[m]
        for _ in range(4): p = p - grad(f, p) * f(p)[:, None]
        p = p[np.abs(f(p)) < 3e-3]
        if keep is not None: p = p[keep(p, grad(f, p))]
        P.append(p); n += len(p)
    p = np.concatenate(P); i, r = thin(p, k, None if w is None else w(p)); p = p[i]
    return p, grad(f, p), r

class Heap:
    def __init__(s): s.P, s.D, s.S, s.K, s.L = [], [], [], [], []
    def add(s, p, d, n, k, l):
        m = len(p); s.P.append(np.asarray(p, float)); s.D.append(unit(np.broadcast_to(np.asarray(d, float), (m, 3)))); s.S.append(unit(np.broadcast_to(np.asarray(n, float), (m, 3)))); s.K.append(np.broadcast_to(k, m).astype(int)); s.L.append(np.broadcast_to(np.asarray(l, float), m).astype(float))
    @property
    def n(s): return sum(map(len, s.P))

def comb(n, f, up=.0):
    """long direction: flow f laid flat on the skin, lifted a little"""
    t = f - (f * n).sum(1, keepdims=True) * n; t = t + R.normal(0, .12, t.shape); return unit(unit(t) + n * up)

def light(p, n, k, r):
    T = cKDTree(p); sun = unit(V(-.45, .75, .62)); ao = np.zeros(len(p)); sh = np.ones(len(p))
    big = ~np.isin(k, [AWN]); T = cKDTree(p[big]); q = p[big]
    nb = T.query_ball_point(p + n * r * .9, r * 2.6)
    for i, a in enumerate(nb):
        if a:
            v = q[a] - p[i]; d = np.linalg.norm(v, axis=1) + 1e-6; c = np.maximum(0, (v @ n[i]) / d - .12); ao[i] = (c * np.maximum(0, 1 - d / (r * 3.4))).sum()
    ao = np.exp(-ao / max(np.percentile(ao, 88), 1e-6) * 1.15)
    for t in np.linspace(r * 1.3, r * 9, 12):
        d, _ = T.query(p + n * r * .5 + sun * t); sh = np.minimum(sh, np.clip(d / (r * .62), 0, 1) ** 1.5)
    return ao, sh

def ground(h, k, rad, kind, l, y=0, ex=1.0, hgt=.0, cz=0, cx=0):
    """a low heap of loose grain"""
    r = rad * np.sqrt(R.random(k)); a = R.random(k) * 6.283
    x = np.cos(a) * r * ex; z = np.sin(a) * r
    p = np.stack([x + cx, y + hgt * (1 - r / rad) + R.random(k) * l * .3, z + cz], 1); d = unit(np.stack([R.normal(0, 1, k), R.normal(0, .25, k), R.normal(0, 1, k)], 1)); h.add(p, d, V(0, 1, .2), kind, l * R.uniform(.9, 1.1, k))

# ---------- ears ----------
def frame(d):
    a = np.cross(d, V(0, 0, 1) if abs(d[2]) < .9 else V(1, 0, 0)); a = a / np.linalg.norm(a); return a, np.cross(d, a)
def wheat_ear(h, b, d, ln, kind=CROP, rows=9, awn=.75, g=None, bend=V(0, 0, 0), per=4, awk=AWN):
    d = unit(V(*d)); a, c = frame(d); g = g or ln / rows * 1.75; P, D, S = [], [], []; AP, AD = [], []
    for i in range(rows):
        t = (i + .5) / rows; ax = V(*b) + d * ln * t + bend * t * t; dd = unit(d * ln + bend * 2 * t); prof = np.sin(np.pi * min(1, .22 + t * .8)) ** .6
        for j in range(per):
            ph = (j + .5 * (i % 2)) * 2 * np.pi / per; o = a * np.cos(ph) + c * np.sin(ph) * .8; P.append(ax + o * g * .27 * prof); D.append(dd * .9 + o * .42); S.append(o)
            if awn and j % 2 == i % 2: AP.append(ax + o * g * .3 + (dd + o * .22) * awn * ln * .5); AD.append(dd + o * .22)
    h.add(P, D, S, kind, g * R.uniform(.92, 1.06, len(P)))
    if AP: h.add(AP, AD, V(0, 0, 1), awk, awn * ln * R.uniform(.85, 1.1, len(AP)))
def bajra_ear(h, b, d, ln, rad, k, kind=BAJ, bend=V(0, 0, 0)):
    d = unit(V(*d)); a, c = frame(d); i = np.arange(k); t = (i + .5) / k; ph = i * 2.39996; pr = np.sqrt(np.clip(1 - np.clip((t - .82) / .18, 0, 1) ** 2, 0, 1)) * (.72 + .28 * np.clip(t / .25, 0, 1)) * np.clip(t / .03, .3, 1)
    o = a * np.cos(ph)[:, None] + c * np.sin(ph)[:, None]; ax = V(*b) + d * (ln * t)[:, None] + bend * (t * t)[:, None]
    g = np.sqrt(2 * np.pi * rad * ln / k) * 1.62
    end = np.where(t > .93, (t - .93) / .07, 0)[:, None]; n = unit(o + d * end * 1.3)
    h.add(ax + o * (rad * pr)[:, None], d * .8 + o * .5, n, kind, g * R.uniform(.92, 1.08, k))
def stalk(h, pts, k=12, l=None, kind=STEM):
    pts = np.array(pts, float); t = np.linspace(0, 1, k); m = len(pts) - 1; s = np.minimum((t * m).astype(int), m - 1); u = (t * m - s)[:, None]; p = pts[s] * (1 - u) + pts[s + 1] * u; d = pts[s + 1] - pts[s]
    h.add(p, d, V(0, 0, 1), kind, l or np.linalg.norm(np.diff(pts, axis=0), axis=1).sum() / k * 1.7)
def blade(h, b, d, ln, k=5, kind=GREEN, bend=V(0, 0, 0)):
    t = (np.arange(k) + .5) / k; d = unit(V(*d)); p = V(*b) + d * (ln * t)[:, None] + bend * (t * t)[:, None]; h.add(p, d * ln + bend * 2 * t[:, None], V(0, .3, 1), kind, ln / k * 1.9)

# ---------- pictures ----------
def lion():
    h = Heap()
    def head(p):
        q = p.copy(); q[:, 0] = np.abs(q[:, 0])
        d = ell(p, (0, .34, -.12), (.6, .56, .56)); d = smin(d, ell(q, (.33, -.06, .1), (.33, .37, .38)), .12)
        d = smin(d, cone(p, (0, .44, .36), (0, -.1, .84), .2, .165), .09); d = smin(d, ell(q, (.155, -.29, .74), (.225, .185, .22)), .05)
        d = smin(d, ell(p, (0, -.55, .55), (.19, .15, .2)), .06); d = smin(d, cone(q, (.12, .4, .5), (.4, .3, .4), .1, .09), .07)
        d = smin(d, ell(p, (0, -.105, .955), (.165, .085, .09)), .025)
        d = np.maximum(d, -ell(q, (.285, .175, .64), (.125, .085, .15)))
        d = np.minimum(d, ell(q, (.285, .17, .47), (.105, .1, .1)))
        e = ell(q, (.64, .72, -.12), (.23, .23, .09), rotz(-.5)); e = np.maximum(e, -ell(q, (.655, .72, -.02), (.15, .155, .09))); return smin(d, e, .05)
    dens = lambda p: 1 + .75 * np.exp(-((np.abs(p[:, 0]) - .28) ** 2 + (p[:, 1] - .17) ** 2) / .035) * (p[:, 2] > .3) + .35 * (p[:, 2] > .55)
    p, n, r = skin(head, 5500, V(-1, -.8, -.5), V(1, 1.05, 1.1), dens, lambda p, n: (n[:, 2] > -.35) & (p[:, 2] > -.28))
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]); x, y, z = q.T; w = dens(p)
    k = np.full(len(p), CROP); u = R.random(len(p))
    k[(u < .16)] = YEL; k[(y > .45) & (u > .8)] = BROWN
    eye = ((x - .285) / .118) ** 2 + ((y - .17) / .083) ** 2; inn = z > .45
    k[(eye < 2.6) & inn] = DARK; 
    nose = (y > -.185 + x * .55) & (y < -.03) & (x < .165) & (z > .8); k[nose] = DARK
    k[(x < .022) & (y < -.15) & (y > -.36) & (z > .7)] = DARK
    ml = -.37 - .28 * x + 1.5 * (x * x); mouth = (np.abs(y - (-.375 - .42 * np.maximum(x - .02, 0) + .75 * x * x)) < .024) & (x < .36) & (z > .4); 
    muz = (((x - .155) / .24) ** 2 + ((y + .29) / .16) ** 2 < 1) & (z > .62) & ~nose; k[muz & (u < .85) & (x >= .022)] = CREAM; k[(y < -.42) & (x < .24) & (z > .45)] = CREAM; k[mouth] = DARK
    for wx, wy in ((.12, -.24), (.2, -.22), (.28, -.24), (.15, -.3), (.24, -.3)): k[(x - wx) ** 2 + (y - wy) ** 2 < .0002] = DARK
    ear = (x > .5) & (y > .58) & (((x - .655) / .13) ** 2 + ((y - .72) / .135) ** 2 < 1) & (z > -.14); k[ear] = BROWN; k[ear & (u < .5)] = DARK
    tear = (np.abs(x - (.2 - (.12 - y) * .28)) < .018) & (y < .12) & (y > -.06) & (z > .5); k[tear] = BROWN
    fl = np.stack([p[:, 0] * 1.0, (p[:, 1] + .08), (p[:, 2] - 1.25) * .55], 1); fl[y > .5] += V(0, .5, -.3); D = comb(n, fl, .16)
    l = r * 2.62 / w * R.uniform(.92, 1.08, len(p)); l[k == DARK] *= .88; ok = ~((eye < .95) & inn); h.add(p[ok], D[ok], n[ok], k[ok], l[ok])
    for s in (-1, 1):  # each eye is one big grain, with a pupil, a glint and a heavy lid
        h.add([V(s * .282, .168, .5)], V(0, 1, 0), V(0, 0, 1), EYE, .205); h.add([V(s * .268, .172, .572)], V(0, 1, 0), V(0, 0, 1), PUPIL, .092); h.add([V(s * .268 + .022, .195, .618)], V(0, 1, 0), V(0, 0, 1), WHITE, .034)
        for t in np.linspace(-1, 1, 9): h.add([V(s * (.29 + t * .125), .235 - .055 * t * t + t * .022, .6 - .05 * abs(t))], V(s, .1 - .5 * t, 0), V(0, .3, 1), DARK, .062)
    # the mane: ears of wheat and bajra
    def ring(m, rad, z, ln, tw, mk, back):
        for i in range(m):
            a = 2 * np.pi * (i + R.uniform(-.25, .25)) / m; sx, sy = np.sin(a), np.cos(a)
            if tw and abs(abs(sx) * .9 - .6) < .16 and sy > .35: continue
            b = V(sx * rad[0], sy * rad[1] + .1, z + R.uniform(-.06, .06)); L = ln * (1 + .38 * max(0, -sy) ** 1.5) * R.uniform(.86, 1.12)
            d = V(sx * 1.0, sy * .95 - .06, back + R.uniform(-.12, .12)); mk(b, d, L)
    ring(30, (.6, .62), .02, .44, 1, lambda b, d, L: wheat_ear(h, b, d, L, CROP, 9, .5, per=4, bend=V(0, -.05, 0), awk=AWN), .3)
    ring(34, (.74, .76), -.2, .55, 0, lambda b, d, L: bajra_ear(h, b, d, L, .062, 42, BAJ, V(0, -.09, 0)), .0)
    ring(26, (.66, .66), -.3, .66, 0, lambda b, d, L: bajra_ear(h, b, d, L, .06, 26, BROWN, V(0, -.09, 0)), -.2)
    # beard
    for i in range(9): wheat_ear(h, V((i - 4) * .085, -.6 - .03 * (4 - abs(i - 4)) * .5, .36), V((i - 4) * .09, -1, .1), .42 + .04 * (4 - abs(i - 4)), CROP, 8, .4, per=4)
    print(' lion', h.n); return h, .036, 1.36

def wheat():
    h = Heap(); m = 58
    for i in range(m):
        a = i * 2.39996; r = np.sqrt((i + .5) / m); x, z = np.cos(a) * r, np.sin(a) * r * .8; top = V(x * .78, .42 - r * r * .34 + R.uniform(-.05, .05), z * .6); neck = V(x * .1, -.42, z * .1); d = unit(top - neck)
        wheat_ear(h, top, d + V(x * .25, 0, 0), .52, CROP, 12, .75, per=4, bend=V(x * .1, -.07 * r, z * .08)); stalk(h, [V(-x * .5, -1.0, -z * .3), neck, top], 15)
    a = np.linspace(0, 2 * np.pi, 60, endpoint=False)
    for y in (-.47, -.44, -.41, -.38): h.add(np.stack([np.cos(a) * .16, np.full(60, y), np.sin(a) * .14], 1), np.stack([-np.sin(a), 0 * a, np.cos(a)], 1), np.stack([np.cos(a), 0 * a, np.sin(a)], 1), RED, .05)
    ground(h, N - h.n, 1.02, CROP, .056, -1.03, 1.1, .1); print(' wheat', h.n); return h, .05, 1.12

def bajra():
    h = Heap()
    E = [(V(0, -.2, .12), V(.02, 1, .02), 1.3, .145, 1900, V(.04, 0, 0)), (V(-.33, -.36, -.1), V(-.24, 1, 0), 1.12, .128, 1400, V(-.12, -.03, 0)), (V(.33, -.3, -.1), V(.25, 1, 0), 1.06, .125, 1350, V(.12, -.04, 0)), (V(-.62, -.5, -.3), V(-.55, 1, 0), .84, .105, 850, V(-.12, -.08, 0)), (V(.62, -.46, -.3), V(.55, 1, 0), .82, .105, 850, V(.12, -.08, 0))]
    for b, d, ln, rad, k, be in E:
        bajra_ear(h, b, d, ln, rad, k, BAJ, be)
        for o in (-.012, .012): stalk(h, [b + V(o, .03, 0), b * V(.5, 1, .5) + V(o, -.3, 0), V(b[0] * .2 + o, -1.0, b[2] * .3)], 16, .2)
    for x, y, dx, L in ((-.12, -.85, -.9, .95), (.12, -.8, .95, 1.0), (-.2, -.6, -.5, .8), (.2, -.62, .55, .75)):
        for j in range(4): blade(h, V(x, y, .02 * j - .03), V(dx, .8, .12 + .03 * j), L, 9, GREEN, V(dx * .35, -.62, .1))
    ground(h, N - h.n, 1.0, BAJ, .04, -1.03, 1.1, .16); print(' bajra', h.n); return h, .034, 1.12

def crop_rows(h, y, k, x0=1.12, z0=.5, hgt=.2, kind=GREEN):
    m = k // 3; rows = 7
    for i in range(m):
        rw = i % rows; x = R.uniform(-x0, x0); z = -z0 + 2 * z0 * rw / (rows - 1) + R.normal(0, .03); d = V(R.normal(0, .25), 1, R.normal(0, .25)); blade(h, V(x, y, z), d, hgt * R.uniform(.7, 1.15), 3, kind, V(R.normal(0, .06), 0, R.normal(0, .06)))
def beast(h, f, kinds, k, flow, mirror_keep=None, box=(V(-1.6, -.1, -.6), V(1.7, 1.9, .6)), lift=.12, over=8):
    p, n, r = skin(f, k, *box, None, None, over); kk = kinds(p, n); h.add(p, comb(n, flow(p), lift), n, kk, r * 2.45 * R.uniform(.92, 1.08, len(p))); return r
def legs(p, L, k=.05):
    d = None
    for pts, rs in L:
        for i in range(len(pts) - 1):
            e = cone(p, pts[i], pts[i + 1], rs[i], rs[i + 1]); d = e if d is None else smin(d, e, k)
    return d
def nilgai():
    h = Heap()
    def f(p):
        d = cone(p, (.36, 1.1, 0), (-.05, 1.02, 0), .27, .27); d = smin(d, cone(p, (-.05, 1.02, 0), (-.55, .98, 0), .27, .22), .1); d = smin(d, ell(p, (.3, 1.28, 0), (.24, .16, .12)), .12)
        d = smin(d, cone(p, (.5, 1.22, 0), (.92, 1.5, .05), .19, .105), .1); d = smin(d, ell(p, (.98, 1.56, .06), (.15, .11, .095)), .06); d = smin(d, cone(p, (1.04, 1.54, .07), (1.3, 1.4, .09), .09, .058), .05)
        for s in (-1, 1): d = np.minimum(d, cone(p, (.93, 1.63, .06 + s * .045), (.95, 1.8, .06 + s * .06), .022, .007)); d = smin(d, ell(p, (.86, 1.6, .06 + s * .14), (.05, .055, .1)), .02)
        lg = legs(p, [([(.42, .95, .13), (.46, .55, .13), (.44, .28, .13), (.47, .04, .13)], (.14, .07, .045, .05)), ([(.36, .95, -.13), (.26, .55, -.13), (.32, .28, -.13), (.24, .05, -.13)], (.14, .07, .045, .05)), ([(-.56, .92, .13), (-.5, .6, .13), (-.66, .36, .13), (-.6, .04, .13)], (.18, .1, .045, .05)), ([(-.55, .92, -.13), (-.62, .6, -.13), (-.8, .36, -.13), (-.78, .05, -.13)], (.18, .1, .045, .05))]); d = smin(d, lg, .06)
        d = np.minimum(d, cone(p, (-.76, 1.02, 0), (-.86, .6, 0), .035, .02)); return np.minimum(d, ell(p, (-.87, .54, 0), (.035, .1, .035)))
    def kd(p, n):
        x, y, z = p.T; k = np.full(len(p), BAJ); k[(y < .14) & (y > .08)] = WHITE; k[(y < .27) & (y > .21)] = WHITE; k[(y <= .07)] = DARK; k[(x > .62) & (x < .78) & (n[:, 1] < -.2) & (y > 1.1)] = WHITE; k[(x < .5) & (x > -.4) & (n[:, 1] < -.75) & (y > .6)] = CREAM
        k[(y > 1.645) & (x > .88)] = DARK; k[(x > 1.27)] = DARK; k[(x < -.8) & (y < .56) & (y > .42)] = DARK; k[(x > .1) & (x < .66) & (n[:, 1] > .85) & (y > 1.35)] = DARK; e = (x - 1.06) ** 2 + (y - 1.585) ** 2 < .0006; k[e & (np.abs(z - .07) > .05)] = DARK; return k
    fl = lambda p: np.stack([-np.ones(len(p)), -.5 - (p[:, 1] < .8) * 2.5, np.zeros(len(p))], 1)
    beast(h, f, kd, 6300, fl); h.add(V(.62, .98, 0) + R.normal(0, .02, (40, 3)) + np.outer(np.linspace(0, -.16, 40), V(0, 1, 0)), V(0, -1, 0), V(1, 0, 0), DARK, .07); crop_rows(h, 0, N - h.n - 300); ground(h, N - h.n, .52, BROWN, .04, -.01, 2.2, 0); print(' nilgai', h.n); return h, .034, None
def lionwalk():
    h = Heap()
    def f(p):
        d = cone(p, (.42, .98, 0), (-.08, .93, 0), .29, .235); d = smin(d, cone(p, (-.08, .93, 0), (-.62, .96, 0), .235, .235), .1); d = smin(d, cone(p, (.5, 1.05, 0), (.86, 1.2, .04), .27, .2), .1)
        d = smin(d, ell(p, (1.04, 1.27, .07), (.225, .2, .185)), .05); d = smin(d, ell(p, (1.25, 1.19, .09), (.14, .1, .115)), .05); d = smin(d, ell(p, (1.21, 1.075, .09), (.115, .05, .085)), .03)
        for s in (-1, 1): d = smin(d, ell(p, (.95, 1.47, .07 + s * .14), (.055, .075, .065)), .02)
        lg = legs(p, [([(.44, .9, .15), (.6, .55, .15), (.68, .3, .15), (.76, .07, .15)], (.17, .1, .075, .075)), ([(.4, .9, -.15), (.36, .55, -.15), (.22, .3, -.15), (.2, .07, -.15)], (.17, .1, .075, .075)), ([(-.6, .9, .14), (-.42, .58, .14), (-.62, .32, .14), (-.52, .06, .14)], (.21, .13, .07, .075)), ([(-.6, .9, -.14), (-.66, .58, -.14), (-.95, .33, -.14), (-.92, .07, -.14)], (.21, .13, .07, .075))]); d = smin(d, lg, .07)
        for x, z in ((.82, .15), (.26, -.15), (-.46, .14), (-.86, -.14)): d = smin(d, ell(p, (x, .055, z), (.11, .055, .075)), .03)
        T = [(-.82, 1.04, 0), (-1.08, .86, 0), (-1.2, .56, 0), (-1.3, .42, 0), (-1.38, .5, 0)]
        for i in range(4): d = smin(d, cone(p, T[i], T[i + 1], .04, .032), .02)
        return np.minimum(d, ell(p, (-1.42, .56, 0), (.085, .075, .06)))
    def kd(p, n):
        x, y, z = p.T; u = R.random(len(p)); k = np.where(u < .15, YEL, CROP); k[(n[:, 1] < -.7) & (y > .55) & (y < .85)] = CREAM; k[(x < -1.34)] = DARK; k[(x > 1.345) & (y > 1.19)] = DARK; k[(x > 1.13) & (y < 1.18)] = CREAM; k[(np.abs(y - 1.125) < .013) & (x > 1.13)] = DARK
        k[((x - 1.15) ** 2 + (y - 1.315) ** 2 < .0012)] = DARK; k[(y > 1.45) & (x > .9) & (n[:, 0] > .3)] = DARK; return k
    fl = lambda p: np.stack([-np.ones(len(p)), -.4 - (p[:, 1] < .7) * 2.5, np.zeros(len(p))], 1)
    beast(h, f, kd, 5200, fl)
    m = 1150  # mane, long grains combed back and down
    a = R.uniform(0, 6.283, m); t = R.random(m); c = V(.93, 1.24, .05) * (1 - t)[:, None] + V(.5, 1.0, 0) * t[:, None]; ax = unit(V(.48, .24, .05)); A, B = frame(ax); o = A * np.cos(a)[:, None] + B * np.sin(a)[:, None]; rr = .21 + .1 * np.sin(np.pi * np.clip(t * .9 + .1, 0, 1)); p = c + o * rr[:, None]
    ok = p[:, 0] < 1.0; p, o, t = p[ok], o[ok], t[ok]; kk = np.where(t < .28, CROP, np.where(R.random(len(t)) < .55, BROWN, DARK)); h.add(p, -ax * .8 + o * .55 + V(0, -.55, 0), o, kk, .125 * R.uniform(.8, 1.2, len(p)))
    crop_rows(h, 0, N - h.n - 300); ground(h, N - h.n, .52, BROWN, .04, -.01, 2.2, 0); print(' lionwalk', h.n); return h, .034, None

def hands():
    """your own two hands, palms up and cupped: wrists towards you, fingers away"""
    h = Heap()
    def one(q):
        d = cone(q, (-.62, -.62, 1.35), (-.42, -.36, .62), .17, .15); d = smin(d, ell(q, (-.37, -.3, .2), (.35, .12, .46), rotz(-.4)), .1); d = smin(d, ell(q, (-.64, -.13, .24), (.13, .13, .34), rotz(-.6)), .1); d = smin(d, ell(q, (-.2, -.36, .52), (.2, .13, .2)), .08)
        for x, y, ln, sp in ((-.1, -.37, .62, -.02), (-.285, -.34, .78, -.03), (-.465, -.27, .82, -.07), (-.63, -.17, .72, -.13)):
            a, b, c, e = V(x, y, -.1), V(x + sp * .3, y - .0, -.1 - ln * .42), V(x + sp * .7, y + .1, -.1 - ln * .78), V(x + sp, y + .27, -.1 - ln * 1.0)
            g = smin(cone(q, a, b, .09, .084), cone(q, b, c, .084, .077), .015); g = smin(g, cone(q, c, e, .077, .062), .015); d = smin(d, g, .022)
        t = smin(cone(q, (-.7, -.12, .4), (-.86, .06, .1), .115, .092), cone(q, (-.86, .06, .1), (-.84, .15, -.2), .088, .068), .02); return smin(d, t, .05)
    def f(p): q = p.copy(); q[:, 0] = -np.abs(q[:, 0]) - .01; return one(q)
    g = lambda q: ell(q, (0, -.24, .1), (.47, .3, .44))
    p, n, r = skin(f, 5300, V(-1.2, -.95, -1.2), V(1.2, .5, 1.35), None, lambda p, n: (p[:, 2] < 1.02) & (np.abs(p[:, 0]) > .01) & (n[:, 1] > -.5) & (g(p) > -.02))
    k = np.where(R.random(len(p)) < .22, JUTE, BROWN); fl = np.stack([p[:, 0] * .05, np.zeros(len(p)), -np.ones(len(p))], 1); h.add(p, comb(n, fl, .03), n, k, r * 2.5 * R.uniform(.92, 1.08, len(p)))
    m = N - h.n; q, qn, rr = skin(g, int(m * .84), V(-.7, -.5, -.6), V(.7, .3, .8), None, lambda q, n: (n[:, 1] > .0) & (f(q) > -.02))
    d = R.normal(0, 1, q.shape); d -= (d * qn).sum(1, keepdims=True) * qn; h.add(q, unit(d) + qn * .15, qn, np.where(R.random(len(q)) < .12, YEL, CROP), max(rr * 2.6, .046) * R.uniform(.9, 1.1, len(q)))
    m = N - h.n; t = R.random(m); th = R.normal(0, 1, (m, 3)) * .05 * (1 + t[:, None]); h.add(np.stack([th[:, 0], .06 + t * 1.0, .08 + th[:, 2]], 1), V(0, 1, 0) + R.normal(0, .5, (m, 3)), V(0, 0, 1), CROP, .05); print(' hands', h.n); return h, .036, None

def sack(c, s=(.17, .085, .12), a=0.):
    return lambda p, rt=roty(a): box(p, c, s, .075, rt)
def ride(h, prims, k, bx, flowx=1, over=7, gap=None, tone=None):
    f = lambda p: np.min([g(p) for g, _ in prims], 0); p, n, r = skin(f, k, *bx, None, gap, over); i = np.argmin([g(p) for g, _ in prims], 0); kk = np.array([a for _, a in prims])[i]
    if tone is not None: kk = np.where((kk == JUTE) & tone(p - n * .02), STRAW, kk)
    fl = np.tile(V(flowx, .0, .05), (len(p), 1)); fl[np.abs(n[:, 0]) > .7] = V(0, 1, 0); W = np.isin(kk, [DARK]) & (p[:, 1] < .55); fl[W] = np.stack([-n[W][:, 1], n[W][:, 0], 0 * n[W][:, 0]], 1) + V(.01, 0, 0); h.add(p, comb(n, fl, .02), n, kk, r * 2.5 * np.where((kk == DARK) & (p[:, 1] > .7), 1.35, 1) * R.uniform(.94, 1.06, len(p))); return r
def road(h, y=0, w=1.7): ground(h, N - h.n, .7, CROP, .035, y - .02, 2.2, 0)
def chhakdo():
    h = Heap(); P = []
    z = .42
    P += [(lambda p, s=s: wheel(p, (-.62, .24, s * z), .24, .06, .055), DARK) for s in (-1, 1)] + [(lambda p, s=s: wheel(p, (-.62, .24, s * z), .1, .068, .05), STEEL) for s in (-1, 1)]
    P += [(lambda p: wheel(p, (1.12, .27, 0), .27, .045, .045), DARK), (lambda p: wheel(p, (1.12, .27, 0), .075, .06, .037), STEEL)]
    P += [(lambda p, s=s: wheel(p, (1.12, .27, 0), .225, .006, .008) if s else 1e3 * np.ones(len(p)), STEEL) for s in (1,)]
    P += [(lambda p, s=s: cone(p, (1.12, .27, s * .07), (.9, .86, s * .075), .022, .026), STEEL) for s in (-1, 1)]
    P += [(lambda p: np.maximum(np.abs(np.linalg.norm((p - V(1.12, .27, 0))[:, :2], axis=1) - .31) - .018, np.maximum(np.abs(p[:, 2]) - .07, -(p[:, 1] - .36))), RED)]
    P += [(lambda p: ell(p, (.95, .86, 0), (.1, .1, .1)), WHITE), (lambda p: cone(p, (.86, .95, -.34), (.86, .95, .34), .02, .02), STEEL), (lambda p: cone(p, (.86, .95, -.34), (.74, .95, -.4), .03, .03), DARK), (lambda p: cone(p, (.86, .95, .34), (.74, .95, .4), .03, .03), DARK)]
    P += [(lambda p: ell(p, (.6, .78, 0), (.27, .12, .13)), RED), (lambda p: box(p, (.6, .42, 0), (.16, .19, .1), .04), STEEL), (lambda p: cone(p, (.6, .56, 0), (.86, .8, 0), .04, .04), DARK), (lambda p: box(p, (.24, .72, 0), (.14, .05, .24), .04), DARK)]
    P += [(lambda p: box(p, (-.42, .47, 0), (.66, .035, .46), .02), BROWN), (lambda p: box(p, (.22, .58, 0), (.025, .14, .46), .015), RED)] + [(lambda p, s=s: box(p, (-.42, .56, s * .45), (.66, .075, .02), .012), RED) for s in (-1, 1)] + [(lambda p, s=s: box(p, (-.42, .56, s * .472), (.6, .028, .008), .005), YEL) for s in (-1, 1)] + [(lambda p: box(p, (.1, .4, 0), (.5, .03, .06), .02), STEEL)]
    n = 0
    for lay, cols in enumerate(((0, 1, 2), (0, 1))):  # ten sacks: 6 below, 4 above
        for i in cols:
            for s in (-1, 1): P.append((sack((-.88 + i * .42 + lay * .21, .6 + lay * .175, s * .215), (.205, .09, .198), R.uniform(-.05, .05)), (JUTE, STRAW)[(i + lay + (s > 0)) % 2])); n += 1
    print(' sacks', n); r = ride(h, P, 7900, (V(-1.4, -.05, -.62), V(1.5, 1.2, .62))); road(h); print(' chhakdo', h.n); return h, .034, None
def truck(nx, ny, nz):
    def go():
        h = Heap(); P = []; z = .47
        for x in (-1.12, -.72, 1.12):
            for s in (-1, 1): P += [(lambda p, x=x, s=s: wheel(p, (x, .22, s * z), .22, .075, .07), DARK), (lambda p, x=x, s=s: wheel(p, (x, .22, s * z), .09, .085, .045), STEEL)]
        P += [(lambda p: box(p, (0, .34, 0), (1.42, .045, .3), .02), DARK)]
        P += [(lambda p: box(p, (1.17, .82, 0), (.3, .42, .5), .07), YEL), (lambda p: box(p, (1.465, .98, 0), (.035, .16, .43), .015), DARK), (lambda p: box(p, (1.46, .5, 0), (.03, .1, .4), .02), RED), (lambda p: box(p, (1.17, 1.29, 0), (.3, .07, .47), .05), RED), (lambda p: box(p, (1.49, .38, 0), (.04, .045, .52), .03), STEEL)]
        P += [(lambda p, s=s: box(p, (1.2, 1.0, s * .5), (.15, .13, .03), .01), DARK) for s in (-1, 1)] + [(lambda p, s=s: ell(p, (1.49, .52, s * .33), (.05, .06, .06)), WHITE) for s in (-1, 1)]
        P += [(lambda p: box(p, (-.33, .47, 0), (1.12, .05, .54), .02), BROWN)] + [(lambda p, s=s: box(p, (-.33, .64, s * .53), (1.12, .14, .02), .012), RED) for s in (-1, 1)] + [(lambda p, s=s: box(p, (-.33, .64, s * .553), (1.06, .04, .008), .005), YEL) for s in (-1, 1)] + [(lambda p, s=s: box(p, (-1.44, .64, 0), (.02, .14, .53), .012), RED) for s in (1,)]
        sx, sz, sy = 2.2 / nx, 1.0 / nz, .118 if ny > 5 else .13
        S = [(-1.43 + sx * (i + .5), .52 + sy * (j + .5), -.5 + sz * (k + .5)) for i in range(nx) for j in range(ny) for k in range(nz)]; C = np.array(S); hs = V(sx / 2 * .97, sy / 2 * 1.0, sz / 2 * .97)
        def sacks(p):  # nearest sack only
            i = np.clip(((p[:, 0] + 1.43) / sx).astype(int), 0, nx - 1); j = np.clip(((p[:, 1] - .52) / sy).astype(int), 0, ny - 1); k = np.clip(((p[:, 2] + .5) / sz).astype(int), 0, nz - 1)
            c = np.stack([-1.43 + sx * (i + .5), .52 + sy * (j + .5), -.5 + sz * (k + .5)], 1); q = np.abs(p - c) - (hs - .058); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .058
        tone = lambda p: (np.floor((p[:, 0] + 1.43) / sx) + np.floor((p[:, 1] - .52) / sy) + np.floor((p[:, 2] + .5) / sz)) % 2 > 0
        P.append((sacks, JUTE)); print(' sacks', len(S)); ride(h, P, 8300, (V(-1.6, -.05, -.72), V(1.65, 1.75, .72)), over=6, gap=lambda p, n: ~((np.abs(p[:, 2]) < .4) & (p[:, 0] < .6) & (p[:, 0] > -1.4) & (p[:, 1] < .52 + sy * ny - .06) & (p[:, 1] > .5)), tone=tone); road(h, 0, 1.8); print(' truck', h.n); return h, .034, None
    return go
ALL = dict(lion=lion, wheat=wheat, bajra=bajra, nilgai=nilgai, lionwalk=lionwalk, hands=hands, chhakdo=chhakdo, truck100=truck(5, 5, 4), truck200=truck(5, 8, 5))

def oct8(n):
    n = n / np.abs(n).sum(1, keepdims=True); x, y = n[:, 0].copy(), n[:, 1].copy(); m = n[:, 2] < 0; sx = np.where(x >= 0, 1, -1); sy = np.where(y >= 0, 1, -1); nx = np.where(m, (1 - np.abs(y)) * sx, x); ny = np.where(m, (1 - np.abs(x)) * sy, y); return np.stack([np.round(nx * 127), np.round(ny * 127)], 1).astype(np.int8)
def save(name):
    h, r, fit = ALL[name](); p, d, n, k, l = (np.concatenate(a) for a in (h.P, h.D, h.S, h.K, h.L))
    if len(p) > N: i = R.permutation(len(p))[:N]; p, d, n, k, l = p[i], d[i], n[i], k[i], l[i]
    ao, sh = light(p, n, k, r); lo, hi = p.min(0), p.max(0); c = (lo + hi) / 2; ext = (hi - lo) / 2
    if name == 'hands': m = (k == CROP) & (p[:, 1] > .1); ao[m] = sh[m] = 1
    o = R.permutation(len(p)); p, d, n, k, l, ao, sh = (a[o] for a in (p, d, n, k, l, ao, sh)); assert len(p) == N, len(p)
    buf = np.round((p - c) * 8000).astype('<i2').tobytes() + oct8(d).tobytes() + oct8(n).tobytes() + k.astype('u1').tobytes() + np.clip(np.round(l * np.where(np.isin(k, LONG), 175, 1000)), 1, 255).astype('u1').tobytes() + np.round(ao * 255).astype('u1').tobytes() + np.round(sh * 255).astype('u1').tobytes()
    (OUT / f'g-{name}.js').write_text(f'(window.KG=window.KG||{{}})[{json.dumps(name)}]={{n:{N},ext:{json.dumps([round(float(e), 3) for e in ext])},d:"{base64.b64encode(buf).decode()}"}};\n'); print(name, 'ext', ext.round(2), 'max l', l.max().round(3))
if __name__ == '__main__':
    for a in sys.argv[1:] or ALL: save(a)
