// Huddle Peak art: painted pixel backgrounds and terrain, built once per world/level.
(function () {
'use strict';
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- colour ----------
const CC = new Map(), CR = new Map();
function pk(h) { if (typeof h === 'number') return h; let v = CC.get(h); if (v === undefined) { const n = parseInt(h.slice(1), 16); v = ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)) >>> 0; CC.set(h, v); } return v; }
function rgb(h) { let v = CR.get(h); if (!v) { const n = parseInt(h.slice(1), 16); v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; CR.set(h, v); } return v; }
function mixh(a, b, t) { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function mixu(a, b, t) { const ar = a & 255, ag = (a >>> 8) & 255, ab = (a >>> 16) & 255; return ((255 << 24) | (Math.round(ab + (((b >>> 16) & 255) - ab) * t) << 16) | (Math.round(ag + (((b >>> 8) & 255) - ag) * t) << 8) | Math.round(ar + ((b & 255) - ar) * t)) >>> 0; }
const RU = a => a.map(pk);
const hex = u => '#' + [u & 255, (u >>> 8) & 255, (u >>> 16) & 255].map(v => v.toString(16).padStart(2, '0')).join('');

// ---------- pixel buffer ----------
function PB(w, h, wrap) {
  const id = new ImageData(w, h), u = new Uint32Array(id.data.buffer);
  const ix = (a, b) => { a = Math.floor(a); b = Math.floor(b); if (wrap) a = ((a % w) + w) % w; return (a >= 0 && b >= 0 && a < w && b < h) ? b * w + a : -1; };
  return { w, h, id, u, ix,
    s(a, b, c) { const k = ix(a, b); if (k >= 0) u[k] = pk(c); },
    r(a, b, ww, hh, c) { const v = pk(c); for (let j = 0; j < hh; j++) for (let q = 0; q < ww; q++) { const k = ix(a + q, b + j); if (k >= 0) u[k] = v; } },
    b(a, b, c, al) { const k = ix(a, b); if (k < 0 || al <= 0) return; const C = pk(c), o = u[k]; if (al >= 1) { u[k] = C; return; } if (!(o >>> 24)) { u[k] = ((Math.round(al * 255) << 24) | (C & 0xffffff)) >>> 0; return; } u[k] = ((mixu(o, C, al) & 0xffffff) | (o & 0xff000000)) >>> 0; },
    g(a, b) { const k = ix(a, b); return k >= 0 ? u[k] : 0; },
    has(a, b) { const k = ix(a, b); return k >= 0 && (u[k] >>> 24) > 0; },
    cv() { const c = mk(w, h); c.getContext('2d').putImageData(id, 0, 0); return c; } };
}

// ---------- noise ----------
const h2 = (a, b) => { let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const h1 = a => h2(a, 7331);
function vn(t) { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; }
function fbm(t, o) { let s = 0, a = 1, n = 0, f = 1; for (let k = 0; k < (o || 4); k++) { s += vn(t * f + k * 31.7) * a; n += a; a *= .5; f *= 2.03; } return s / n; }
function vn2(a, b) { const ix = Math.floor(a), iy = Math.floor(b), fx = a - ix, fy = b - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), p = h2(ix, iy), q = h2(ix + 1, iy), r = h2(ix, iy + 1), s = h2(ix + 1, iy + 1); return p + (q - p) * ux + (r - p) * uy + (p - q - r + s) * ux * uy; }
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (a, b) => (BAY[(b & 3) * 4 + (a & 3)] + .5) / 16;
function rng(seed) { let s = (Math.imul(seed | 0, 2654435761) >>> 0) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
// periodic (seamless) noise across a background strip
const TW = 1280, TH = 360;
function pv(x, cells, seed) { const u = x * cells / TW, i = Math.floor(u), f = u - i, w = f * f * (3 - 2 * f), i0 = ((i % cells) + cells) % cells, a = h2(i0, seed), b = h2((i0 + 1) % cells, seed); return a + (b - a) * w; }
function pf(x, cells, oct, seed) { let s = 0, a = 1, n = 0, c = cells; for (let k = 0; k < oct; k++) { s += pv(x, c, seed + k * 101) * a; n += a; a *= 0.5; c *= 2; } return s / n; }
function pv2(x, y, cells, seed) { const cs = TW / cells, u = x / cs, v = y / cs, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), i0 = ((i % cells) + cells) % cells, i1 = (i0 + 1) % cells, p = h2(i0, j * 977 + seed), q = h2(i1, j * 977 + seed), r = h2(i0, (j + 1) * 977 + seed), s = h2(i1, (j + 1) * 977 + seed); return p + (q - p) * ux + (r - p) * uy + (p - q - r + s) * ux * uy; }
function pf2(x, y, cells, oct, seed) { let s = 0, a = 1, n = 0, c = cells; for (let k = 0; k < oct; k++) { s += pv2(x, y, c, seed + k * 131) * a; n += a; a *= 0.5; c *= 2; } return s / n; }

// pick from a colour ramp with a narrow ordered-dither band between steps
function dp(R, v, X, Y, sh) { const n = R.length - 1; if (!(v > 0)) return R[0]; if (v >= n) return R[n]; const i = v | 0; let f = v - i; if (sh) f = clamp((f - 0.5) * sh + 0.5, 0, 1); return R[f > bay(X, Y) ? i + 1 : i]; }

// ---------- painting helpers ----------
function rings(pb, cx, cy, r0, r1, col, a, steps) { const C = pk(col); steps = steps || 5; for (let y = Math.floor(cy - r1); y <= cy + r1; y++) for (let x = Math.floor(cx - r1); x <= cx + r1; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d < r0 || d > r1) continue; const t = 1 - (d - r0) / (r1 - r0), q = Math.ceil(t * t * steps) / steps; pb.b(x, y, C, q * a); } }
function orb(pb, cx, cy, r, R, lx, ly) { R = RU(R); const N = R.length - 1; for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r, d = dx * dx + dy * dy; if (d > 1) continue; const nz = Math.sqrt(1 - d), l = dx * lx + dy * ly + nz * 0.7; pb.s(x, y, dp(R, N * clamp(0.3 + l * 0.55, 0, 1), x, y, 2)); } }
// banked cumulus: posterised lobes (one tone each, lit rim toward the light, shadow rim away) over a domed body
function cloudBank(pb, cx, cy, w, h, R, lx, ly, seed, o) {
  o = o || {}; R = RU(R); const rnd = rng(seed), N = R.length - 1, L = Math.hypot(lx, ly) || 1, ex = lx / L, ey = ly / L;
  const env = t => Math.pow(Math.max(0, Math.sin(Math.PI * clamp(t, 0, 1))), 0.6), topY = x => cy - h * env((x - (cx - w / 2)) / w) * (0.72 + 0.28 * pv(x, 48, seed));
  const base = x => cy + Math.round((pv(x, 24, seed + 3) - 0.5) * h * 0.22), put = (x, y, v) => { if (y > base(x)) return; let c = dp(R, v, x, y, 5); if (o.haze) c = mixu(c, o.haze, o.hazeA); pb.s(x, y, c); };
  const along = (x, y) => clamp(((x - cx) / (w * 0.5)) * ex + ((y - (cy - h * 0.45)) / (h * 0.55)) * ey, -1, 1);
  for (let x = Math.floor(cx - w * 0.46); x <= cx + w * 0.46; x++) { const ty = Math.round(topY(x) + h * 0.2); for (let y = ty; y <= cy + h * 0.12; y++) put(x, y, N * (0.32 + 0.22 * along(x, y))); }
  const Lb = [], n = Math.max(5, Math.round(w / (h * 0.26)));
  for (let i = 0; i < n; i++) { const t = (i + rnd() * 0.9) / n, xx = cx - w / 2 + t * w, r = h * (0.14 + 0.22 * env(t)) * (0.7 + rnd() * 0.6); if (r < 3) continue; Lb.push({ x: xx, y: topY(xx) + r * 0.85, r }); }
  for (let i = 0; i < n * 0.8; i++) { const t = 0.08 + rnd() * 0.84, xx = cx - w / 2 + t * w, r = h * (0.1 + 0.16 * env(t)) * (0.7 + rnd() * 0.5), ty = topY(xx) + r; if (r < 3 || ty > cy - r * 0.5) continue; Lb.push({ x: xx, y: ty + rnd() * (cy - ty - r * 0.4), r }); }
  Lb.sort((a, b) => a.y - b.y);
  for (const c of Lb) { const r = c.r, vb = N * clamp(0.4 + 0.36 * along(c.x, c.y) + (rnd() - 0.5) * 0.12, 0.12, 0.86); for (let y = Math.floor(c.y - r); y <= c.y + r; y++) { if (y > cy) continue; for (let x = Math.floor(c.x - r); x <= c.x + r; x++) { const dx = (x + 0.5 - c.x) / r, dy = (y + 0.5 - c.y) / r, d = dx * dx + dy * dy; if (d > 1) continue; const l = dx * ex + dy * ey; let v = vb + l * 0.5; if (d > 1 - 2.4 / r) v = l > 0.15 ? vb + 1.2 : l < -0.25 ? vb - 0.9 : v; put(x, y, v); } } }
}
function pine(pb, cx, gy, h, R, sun, snow) {
  cx = Math.round(cx); gy = Math.round(gy); R = RU(R); snow = snow && RU(snow); const N = R.length - 1, tiers = Math.max(3, Math.round(h / 9)), th = Math.max(2, Math.round(h * 0.1));
  for (let j = -2; j < th; j++) { pb.s(cx, gy - j, R[0]); pb.s(cx - 1, gy - j, R[0]); }
  for (let j = 0; j < h; j++) {
    const y = gy - th - j, tp = j / h * tiers, tf = tp - Math.floor(tp), mw = (1 - j / h) * h * 0.3 + 0.8, w = mw * (1 - tf * 0.5);
    for (let q = -Math.ceil(w); q <= Math.ceil(w); q++) {
      const aq = Math.abs(q); if (aq > w + (h2(cx * 7 + q, y) < 0.35 ? 0.7 : 0)) continue;
      const lit = -q / Math.max(1, w) * sun; let c = dp(R, N * 0.45 + lit * N * 0.35 - (tf > 0.78 ? 0.9 : 0) + (h2(cx + q, y) - 0.5) * 0.6, cx + q, y, 2);
      if (snow && ((tf < 0.22 && aq < w * 0.9) || (aq >= w - 1 && tf < 0.6)) && h2(q + cx * 3, y * 5) < 0.75) c = dp(snow, (snow.length - 1) * (0.5 + lit * 0.5), cx + q, y, 2);
      pb.s(cx + q, y, c);
    }
  }
  pb.s(cx, gy - th - h, R[1]);
}
function canopy(pb, cx, cy, r, R, lx, ly, seed, o) {
  o = o || {}; R = RU(R); const rnd = rng(seed), C = [{ x: cx, y: cy, r }], k = 4 + (rnd() * 4 | 0), N = R.length - 1;
  for (let i = 0; i < k; i++) { const a = rnd() * Math.PI * 2, d = r * (0.4 + rnd() * 0.35); C.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.7 - r * 0.1, r: r * (0.42 + rnd() * 0.3) }); }
  C.sort((a, b) => a.y - b.y); const L = Math.hypot(lx, ly, 0.8);
  for (const c of C) for (let y = Math.floor(c.y - c.r); y <= c.y + c.r; y++) for (let x = Math.floor(c.x - c.r); x <= c.x + c.r; x++) {
    const dx = (x + 0.5 - c.x) / c.r, dy = (y + 0.5 - c.y) / c.r, d = dx * dx + dy * dy; if (d > 1) continue; if (d > 0.72 && h2(x * 3, y * 7 + seed) < 0.38) continue;
    const nz = Math.sqrt(1 - d), l = (dx * lx + dy * ly + nz * 0.8) / L; let v = N * clamp(0.14 + 0.7 * (l * 0.5 + 0.5) + (cy - y) / r * 0.12, 0, 1) + (h2(x >> 1, (y >> 1) + seed) - 0.5) * 1.1;
    let col = dp(R, v, x, y, 2.4); if (o.haze) col = mixu(col, o.haze, o.hazeA); pb.s(x, y, col);
  }
}
// tapered spike (stalactite when dir=1 hangs down, stalagmite when dir=-1)
function spire(pb, cx, y0, len, wd, R, dir, sun, rim) { R = RU(R); const N = R.length - 1; for (let j = 0; j < len; j++) { const t = j / len, w = wd * (1 - t) * (0.85 + 0.15 * Math.sin(j * 0.4 + cx)), y = y0 + j * dir; for (let q = -Math.ceil(w); q <= Math.ceil(w); q++) { if (Math.abs(q) > w) continue; const lit = -q / Math.max(1, w) * sun; let c = dp(R, N * 0.4 + lit * N * 0.35, cx + q, y, 2); if (rim && lit > 0.75) c = pk(rim); pb.s(cx + q, y, c); } } }
function shard(pb, cx, gy, h, w, lean, C) { // crystal: C = [light, mid, dark, tip]
  for (let j = 0; j < h; j++) { const t = j / h, ww = w * (t < 0.75 ? 1 : (1 - t) / 0.25), x0 = cx + lean * j; for (let q = -Math.ceil(ww); q <= Math.ceil(ww); q++) { if (Math.abs(q) > ww) continue; const c = q < -ww * 0.35 ? C[0] : q > ww * 0.35 ? C[2] : C[1]; pb.s(Math.round(x0 + q), gy - j, c); } }
  pb.s(Math.round(cx + lean * h), gy - h, C[3]);
}

// ---------- terrain ----------
const PADX = 14, PADY = 6, T = 20;
const TP = [
  { R: ['#120e22', '#1c162e', '#262040', '#322a52', '#423868', '#564a80', '#6e629c', '#9088bc'], C: ['#4e5090', '#7a80b8', '#a8b2dc', '#d4def4', '#ffffff'], O: '#0a0716' },
  { R: ['#1a0c10', '#2a1416', '#3e1e1a', '#542a20', '#6e3a28', '#8a4e32', '#a8683e', '#c88a52'], C: ['#1e3a22', '#2e5a2a', '#4e8434', '#7cae3e', '#b4d454', '#e8f07a'], O: '#120608' },
  { R: ['#04080f', '#08101c', '#0e1828', '#142236', '#1c2e46', '#263c58', '#34506e', '#4a6a8c'], C: ['#0a3034', '#125248', '#1e7c66', '#36ac8a', '#72dcb4', '#c4fff0'], O: '#02040a' },
  { R: ['#2a1a1e', '#40282a', '#5a3a34', '#76503e', '#94684a', '#b28656', '#cca466', '#e6c482'], C: ['#24502e', '#327034', '#4c963c', '#78bc48', '#aedc5a', '#e4f68a'], O: '#1a0e12' },
  { R: ['#070405', '#0e080a', '#160d10', '#201418', '#2c1c20', '#3a262a', '#4c3436', '#664846'], C: ['#140c0e', '#24161a', '#3a2224', '#5a3026', '#ff7a2a', '#ffd070'], O: '#040203' },
  { R: ['#163464', '#1e4682', '#285aa0', '#3672bc', '#4a8ed6', '#66aaea', '#8cc8f8', '#bce4ff'], C: ['#6aa8e8', '#98caf6', '#c8e4ff', '#eef8ff', '#ffffff'], O: '#0c1e40' },
  { R: ['#120a1e', '#1c1028', '#281636', '#341e46', '#442858', '#56346c', '#6c4484', '#86589e'], C: ['#1a3a2a', '#24503a', '#3a7a4a', '#5aa05a', '#8ac86a', '#c0f08a'], O: '#0a0612' },
  { R: ['#0c0e08', '#14180e', '#1e2414', '#2a301c', '#383e24', '#4a502e', '#5e663a', '#7a804a'], C: ['#123a14', '#1e5a1e', '#2e7e2a', '#48a03a', '#7acc50', '#c0f080'], O: '#060704' },
  { R: ['#141a2e', '#1e263e', '#283252', '#344066', '#42507a', '#546490', '#6a7ca6', '#8698c0'], C: ['#1a4a4a', '#246058', '#348068', '#4aa07a', '#70c08a', '#a8e0a8'], O: '#0a0e1c' },
  { R: ['#0e0403', '#180806', '#240c08', '#32120c', '#421a10', '#562416', '#6e301c', '#8a4024'], C: ['#1a0806', '#2e100a', '#4a180c', '#7a280e', '#ff8a2a', '#ffe070'], O: '#060201' }].map(p => ({ R: RU(p.R), C: RU(p.C), O: pk(p.O), Rh: p.R, Ch: p.C }));
const VO = { d1: 0, d2: 0, id: 0, fx: 0, fy: 0 };
function vor(X, Y, cw, ch, seed) { const gx = Math.floor(X / cw), gy = Math.floor(Y / ch); let d1 = 1e9, d2 = 1e9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = gx + i, cy = gy + j, px = (cx + 0.15 + h2(cx, cy * 7 + seed) * 0.7) * cw, py = (cy + 0.15 + h2(cx * 3 + seed, cy) * 0.7) * ch, dx = (X - px) / cw, dy = (Y - py) / ch, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; VO.id = h2(cx * 11 + seed, cy * 5); VO.fx = dx; VO.fy = dy; } else if (d < d2) d2 = d; } VO.d1 = Math.sqrt(d1); VO.d2 = Math.sqrt(d2); return VO; }
const M = { t: 0, m: 0, glow: 0 };
function mat(th, X, Y, deep) {
  M.t = 0; M.m = 0; M.glow = 0;
  if (th === 0) { const v = vor(X, Y, 15, 11, 3), e = v.d2 - v.d1; if (e < 0.09) { M.m = 1; return M; } const ep = 1 - clamp(e / 0.34, 0, 1), dir = -(v.fx * 0.6 + v.fy * 0.8) / (Math.hypot(v.fx, v.fy) + 0.01); M.t = (v.id - 0.5) * 1.3 + ep * dir * 1.3 + (h2(X, Y) < 0.012 ? 1 : 0); return M; }
  if (th === 1) { const n = vn2(X / 14, Y / 9); M.t = n > 0.62 ? 0.8 : n < 0.34 ? -0.8 : 0; const v = vor(X, Y, 17, 13, 5); if (v.id < 0.3 && v.d1 < 0.3) { const dir = -(v.fx * 0.6 + v.fy * 0.8) / (v.d1 + 0.01); M.t = 1.6 + (v.d1 > 0.22 ? dir * 0.9 : dir * 0.3); if (v.d1 > 0.27) M.m = 1; } if (Math.abs(vn2(X / 22, Y / 5) - 0.5) < 0.018) M.t = -1.6; if (h2(X, Y) < 0.02) M.t += 0.9; return M; }
  if (th === 2) { const s = Y / 7 + vn2(X / 30, Y / 30) * 3, b = Math.floor(s) % 3; M.t = [0, 0.7, -0.5][(b + 3) % 3]; if (Math.abs(vn2(X / 12, Y / 12) - 0.5) < 0.03) M.t = -1.8; if (!deep && h2(X >> 1, Y >> 1) < 0.005) M.glow = 1; return M; }
  if (th === 3) { const bw = 40, bh = 20, row = Math.floor(Y / bh), off = ((row % 2 + 2) % 2) * 20 + (h2(row, 3) * 6 | 0), lx = ((X + off) % bw + bw) % bw, ly = ((Y % bh) + bh) % bh, bid = h2(Math.floor((X + off) / bw), row); if (lx === 0 || ly === 0) { M.m = 1; return M; } M.t = (bid - 0.5) * 1.2; if (lx === 1 || ly === 1) M.t += 1; else if (lx === bw - 1 || ly === bh - 1) M.t -= 0.9; if (vn2(X / 7, Y / 7) < 0.16) M.t -= 0.5; if (bid > 0.82 && lx > 8 && lx < 32 && ly > 5 && ly < 15) { const mx = lx - 20, my = ly - 10; if ((Math.abs(Math.abs(mx) - 7) < 1 && Math.abs(my) < 4) || (Math.abs(my) === 4 && Math.abs(mx) < 8) || (mx === 0 && Math.abs(my) < 2)) M.t -= 1.2; } return M; }
  const cw = 12, col = Math.floor((X + vn2(Y / 40, 1) * 6) / cw), lx = ((Math.floor(X + vn2(Y / 40, 1) * 6) % cw) + cw) % cw, off = Math.floor(h2(col, 9) * 26), jy = ((Y + off) % 26 + 26) % 26; M.t = (h2(col, 3) - 0.5) * 1.2; if (lx === 0 || jy === 0) { M.m = 1; return M; } if (lx === 1 || jy === 1) M.t += 0.9; else if (lx === cw - 1) M.t -= 0.7; if (!deep && Math.abs(vn2(X / 26, Y / 26) - 0.5) < 0.006 && vn2(X / 70, Y / 70) > 0.55) M.glow = 1; return M;
}
// props standing on the ground (drawn before the terrain so the ground overlaps their base)
function prop(pb, th, cx, gy, seed, glow, world) {
  const r = h1(seed), r2 = h1(seed + 5);
  if (world === 6) { // haunted: tombstones, red bushes, little lamps
    if (r < 0.45) { const w = 4 + (r2 * 3 | 0), h = 9 + (r2 * 6 | 0); for (let y = 0; y < h; y++) for (let q = -w; q <= w; q++) { if (y > h - w && Math.hypot(q, y - (h - w)) > w + 0.3) continue; const edge = Math.abs(q) === w || y === h - 1; pb.s(cx + q, gy - y, edge ? '#2a2044' : q < -w + 2 ? '#9a8cc0' : q > w - 2 ? '#4a3c6a' : '#6e5e96'); } pb.r(cx - 2, gy - h + 4, 5, 1, '#3a2c5a'); pb.r(cx, gy - h + 2, 1, 6, '#3a2c5a'); }
    else if (r < 0.75) canopy(pb, cx, gy - 5, 6 + r2 * 3, ['#3a0c1c', '#6a1424', '#a02a2a', '#d84a34', '#ff7a4a'], -0.6, -0.7, seed);
    else { pb.r(cx, gy - 22, 2, 22, '#1a1028'); pb.r(cx - 3, gy - 27, 8, 6, '#1a1028'); pb.r(cx - 2, gy - 26, 6, 4, '#ffcc5a'); pb.r(cx - 1, gy - 25, 4, 1, '#fff2b0'); glow.push({ x: cx, y: gy - 24, r: 40, c: '#ffc85a', a: 0.5 }); }
    return; }
  if (world === 7) { // glimmer: glowing toadstools and ferns
    if (r < 0.55) { const C = [['#5a1a7a', '#b45ad8', '#e0a0ff'], ['#8a1a24', '#f05a5a', '#ffb0a8'], ['#0e5a6a', '#3ac4d0', '#a8f8ff']][r2 * 3 | 0], hh = 6 + (r2 * 8 | 0); pb.r(cx - 1, gy - hh, 3, hh, '#d8d8ec'); pb.r(cx + 1, gy - hh, 1, hh, '#9a9ab8'); for (let q = -6; q <= 6; q++) for (let y = 0; y < 5; y++) if (Math.abs(q) < 7 - y * 1.2) pb.s(cx + q, gy - hh - y, y === 0 ? '#2a1a2a' : q < -2 && y > 1 ? C[2] : C[1]); pb.s(cx - 3, gy - hh - 3, '#ffffff'); pb.s(cx + 2, gy - hh - 2, '#ffffff'); glow.push({ x: cx, y: gy - hh - 2, r: 30, c: C[1], a: 0.5 }); }
    else { for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.36; for (let s_ = 0; s_ < 11; s_++) pb.s(cx + Math.round(Math.cos(a) * s_), gy - 1 + Math.round(Math.sin(a) * s_ + s_ * s_ * 0.03), s_ < 5 ? '#1e6a3a' : s_ < 9 ? '#3aa050' : '#7ad870'); } }
    return; }
  if (world === 8) { // thunder: torch posts and barrels
    if (r < 0.4) { pb.r(cx - 1, gy - 24, 3, 24, '#3a2818'); pb.r(cx - 1, gy - 24, 1, 24, '#6a4a2a'); pb.r(cx - 3, gy - 28, 7, 4, '#2a1c10'); pb.r(cx - 2, gy - 33, 5, 5, '#ff8a2a'); pb.r(cx - 1, gy - 35, 3, 4, '#ffd060'); pb.s(cx, gy - 36, '#fff4b0'); glow.push({ x: cx, y: gy - 30, r: 46, c: '#ff9a3a', a: 0.55 }); }
    else if (r < 0.7) { for (let y = 0; y < 14; y++) { const w = 6 - (y === 0 || y === 13 ? 1 : 0); pb.r(cx - w, gy - 1 - y, w * 2 + 1, 1, y % 5 === 2 ? '#3a3448' : '#7a4a2a'); pb.s(cx - w, gy - 1 - y, '#4a2a18'); pb.s(cx - w + 1, gy - 1 - y, '#a06a3a'); } }
    else canopy(pb, cx, gy - 4, 5 + r2 * 3, ['#0e1e1a', '#1a3a2a', '#2a5a3a', '#3e7a46', '#5a9a52'], -0.6, -0.7, seed);
    return; }
  if (th === 0) { if (r < 0.55) pine(pb, cx, gy + 2, 26 + r2 * 34, ['#0c0a24', '#161436', '#22204c', '#302f64', '#40427c'], 1, ['#8a8ec4', '#c4c8ea', '#ffffff']);
    else if (r < 0.82) { canopy(pb, cx, gy - 5, 6 + r2 * 3, ['#2a2648', '#3e3864', '#565082', '#7068a0'], -0.7, -0.6, seed); for (let x = -7; x <= 7; x++) { const hh = Math.round(3 - Math.abs(x) * 0.35); for (let y = 0; y < hh; y++) pb.s(cx + x, gy - 9 - y + Math.round(Math.abs(x) * 0.4), y === hh - 1 ? '#ffffff' : '#dce4fa'); } }
    else { orb(pb, cx, gy - 6, 6, ['#9aa4d8', '#d4dcf4', '#ffffff'], -0.6, -0.6); orb(pb, cx, gy - 15, 4, ['#9aa4d8', '#d4dcf4', '#ffffff'], -0.6, -0.6); pb.s(cx - 1, gy - 16, '#160c2e'); pb.s(cx + 2, gy - 16, '#160c2e'); pb.r(cx + 1, gy - 14, 3, 1, '#ff8a3a'); pb.r(cx - 5, gy - 10, 10, 2, '#e8404a'); pb.r(cx + 2, gy - 9, 2, 4, '#e8404a'); } return; }
  if (th === 1) { if (r < 0.42) { const t = [['#4a1e2a', '#7a2e2a', '#b04a2a', '#e07432', '#ffa848', '#ffd476'], ['#3e1426', '#6a1e2a', '#9e2c2c', '#d24a34', '#f47a4a', '#ffb070'], ['#4e2a22', '#7e4826', '#b8742a', '#e8a434', '#ffd050', '#fff090']][r2 * 3 | 0], rr = 10 + r2 * 6; pb.r(cx - 2, gy - rr * 1.4, 4, rr * 1.4, '#3a2018'); pb.r(cx - 2, gy - rr * 1.4, 1, rr * 1.4, '#6a3a26'); canopy(pb, cx, gy - rr * 1.8, rr, t, -0.6, -0.7, seed); }
    else if (r < 0.7) canopy(pb, cx, gy - 4, 5 + r2 * 3, ['#3a1e1e', '#6a2e22', '#a8482a', '#e0703a', '#ffa050'], -0.6, -0.7, seed);
    else if (r < 0.88) { pb.r(cx - 1, gy - 6, 3, 6, '#f4e8d0'); pb.r(cx + 1, gy - 6, 1, 6, '#c8b898'); orb(pb, cx, gy - 7, 5, ['#8a1a1a', '#c8302a', '#ff5a4a', '#ff9a8a'], -0.6, -0.7); for (let y = gy - 7; y < gy - 3; y++) for (let x = cx - 5; x <= cx + 5; x++) if (y >= gy - 5) pb.s(x, y, 0); pb.s(cx - 2, gy - 10, '#ffffff'); pb.s(cx + 2, gy - 9, '#ffffff'); pb.s(cx, gy - 11, '#ffffff'); }
    else { for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.4; for (let s = 0; s < 9; s++) pb.s(cx + Math.round(Math.cos(a) * s), gy - 1 + Math.round(Math.sin(a) * s), s < 5 ? '#4a7a2e' : s < 8 ? '#7cae3e' : '#c8e070'); } } return; }
  if (th === 2) { if (r < 0.5) { const mag = r2 < 0.35, C = mag ? ['#ffd6ff', '#f070e8', '#a030a8', '#ffffff'] : ['#d6ffff', '#6af0ff', '#1aa8d0', '#ffffff']; for (let k = 0; k < 3 + (r2 * 3 | 0); k++) shard(pb, cx + (k - 1.5) * 4, gy, 8 + h1(seed + k) * 16, 1.5 + h1(seed + k + 9), (k - 1.5) * 0.15, C); glow.push({ x: cx, y: gy - 10, r: 46, c: mag ? '#f070e8' : '#5ae8ff', a: 0.5 }); }
    else if (r < 0.82) { for (let k = 0; k < 3; k++) { const mx = cx + (k - 1) * 6, hh = 4 + (k % 2) * 4 + r2 * 3; pb.r(mx, gy - hh, 1, hh, '#6ac0b0'); pb.r(mx + 1, gy - hh, 1, hh, '#2a6a64'); for (let x = -3; x <= 3; x++) for (let y = -2; y <= 0; y++) if (x * x / 9 + y * y / 4 <= 1) pb.s(mx + x, gy - hh + y, y === -2 || x < -1 ? '#b0fff0' : y === 0 ? '#1a8a7a' : '#5affd0'); } glow.push({ x: cx, y: gy - 8, r: 34, c: '#5affd0', a: 0.45 }); }
    else spire(pb, cx, gy, 16 + r2 * 10, 4, ['#08101c', '#142236', '#263c58', '#3e5a7a'], -1, 1); return; }
  if (th === 3) { if (r < 0.45) { const hh = 14 + r2 * 22, Mm = ['#6a6a86', '#9a9ab0', '#cac8d8', '#f2f0f6']; for (let y = 0; y < hh; y++) for (let q = -3; q <= 3; q++) pb.s(cx + q, gy - y, Mm[q <= -2 ? 3 : q >= 2 ? 0 : (q & 1) ? 2 : 1]); if (r2 < 0.5) { pb.r(cx - 5, gy - hh - 2, 11, 2, Mm[3]); pb.r(cx - 4, gy - hh, 9, 1, Mm[1]); } else { pb.s(cx - 3, gy - hh - 1, Mm[2]); pb.s(cx + 1, gy - hh - 2, Mm[2]); } pb.r(cx - 5, gy - 2, 11, 2, Mm[2]); pb.r(cx - 5, gy - 1, 11, 1, Mm[0]); }
    else if (r < 0.72) { pb.r(cx - 4, gy - 7, 9, 7, '#b0603a'); pb.r(cx - 4, gy - 7, 2, 7, '#d88a5a'); pb.r(cx + 3, gy - 7, 2, 7, '#7a3a26'); pb.r(cx - 5, gy - 8, 11, 2, '#e8a070'); canopy(pb, cx, gy - 12, 5, ['#1e4a2e', '#2e6a3a', '#4a8e3e', '#74b448', '#a8d65a'], -0.6, -0.7, seed); pb.s(cx - 2, gy - 14, '#ff6a8a'); pb.s(cx + 2, gy - 12, '#ffe040'); pb.s(cx, gy - 16, '#ffffff'); }
    else canopy(pb, cx, gy - 5, 6, ['#1e4a2e', '#2e6a3a', '#4a8e3e', '#74b448', '#a8d65a'], -0.6, -0.7, seed); return; }
  if (r < 0.45) canopy(pb, cx, gy - 3, 4 + r2 * 4, ['#0e080a', '#1e1418', '#2e2226', '#463438'], -0.6, -0.7, seed);
  else if (r < 0.75) { pb.r(cx - 1, gy - 22, 3, 22, '#1e1618'); pb.r(cx - 1, gy - 22, 1, 22, '#3a2e30'); pb.r(cx - 4, gy - 27, 9, 6, '#140e10'); pb.r(cx - 3, gy - 26, 7, 4, '#ff9a30'); pb.r(cx - 2, gy - 25, 5, 2, '#ffe080'); glow.push({ x: cx, y: gy - 24, r: 44, c: '#ff8a2a', a: 0.6 }); }
  else { pb.r(cx - 5, gy - 4, 11, 4, '#1e1618'); pb.r(cx - 4, gy - 5, 9, 2, '#ff6a1a'); pb.r(cx - 2, gy - 5, 4, 1, '#ffd070'); glow.push({ x: cx, y: gy - 5, r: 30, c: '#ff6a1a', a: 0.5 }); }
}
function spikesStatic(pb, th, X0, Y0, world) {
  if (th === 4) return;
  // spear-tipped iron railings (haunted town)
  if (world === 6) { pb.r(X0, Y0 + 14, 20, 6, '#1a1030'); pb.r(X0, Y0 + 14, 20, 1, '#4a3a6a'); pb.r(X0, Y0 + 9, 20, 2, '#2a1c48');
    for (let s = 0; s < 4; s++) { const bx = X0 + 2 + s * 5; pb.r(bx, Y0 + 6, 2, 10, '#2a1c48'); pb.r(bx, Y0 + 6, 1, 10, '#5a4a80'); for (let k = 0; k < 5; k++) { const w = Math.min(2, k >> 1); pb.r(bx - w + (k < 2 ? 0 : 0), Y0 + 1 + k, w * 2 + 2, 1, k < 2 ? '#e0d8ff' : '#9a8ac8'); } } return; }
  // bramble of glowing thorns (glimmer jungle)
  if (world === 7) { pb.r(X0, Y0 + 15, 20, 5, '#123a20'); for (let x = 0; x < 20; x++) pb.s(X0 + x, Y0 + 14 + Math.round(Math.sin(x * 0.7) * 1.5), '#2a6a3a');
    for (let s = 0; s < 4; s++) shard(pb, X0 + 3 + s * 5, Y0 + 17, 9 + h2(X0 + s, Y0) * 6, 1.8, (s - 1.5) * 0.12, ['#ffd0f0', '#ff6ac8', '#9a1a7a', '#ffffff']); return; }
  // steel spikes on a hazard-striped plate (storm ramparts)
  if (world === 8) { for (let x = 0; x < 20; x++) { const st = ((x + Y0) >> 2) % 2; pb.r(X0 + x, Y0 + 16, 1, 4, st ? '#ffd23f' : '#1a1a24'); } pb.r(X0, Y0 + 15, 20, 1, '#6a7090');
    for (let s = 0; s < 3; s++) { const bx = X0 + 3 + s * 7; for (let k = 0; k < 13; k++) { const w = Math.round(k / 13 * 3.2); for (let q = -w; q <= w; q++) pb.s(bx + q, Y0 + 2 + k, k < 2 ? '#ffffff' : q < 0 ? '#c8d0f0' : q > 0 ? '#3a4470' : '#7a86b8'); } } return; }
  // gilded marble spikes (sky temples)
  if (world === 3) { pb.r(X0, Y0 + 15, 20, 5, '#c8b898'); pb.r(X0, Y0 + 15, 20, 1, '#fff4d0');
    for (let s = 0; s < 3; s++) { const bx = X0 + 3 + s * 7; for (let k = 0; k < 13; k++) { const w = Math.round(k / 13 * 3.2); for (let q = -w; q <= w; q++) pb.s(bx + q, Y0 + 2 + k, k < 3 ? '#ffd23f' : q < 0 ? '#ffffff' : q > 0 ? '#a89880' : '#e8dcc0'); } } return; }
  if (world === 5) { pb.r(X0, Y0 + 16, 20, 4, '#2a5aa0'); for (let s = 0; s < 4; s++) shard(pb, X0 + 2 + s * 5, Y0 + 17, 10 + h2(X0 + s, Y0) * 5, 2, (s - 1.5) * 0.08, ['#ffffff', '#a8dcff', '#3a7ad0', '#ffffff']); return; }
  if (th === 2) { for (let s = 0; s < 3; s++) shard(pb, X0 + 4 + s * 6, Y0 + 19, 10 + h2(X0 + s, Y0) * 6, 2.4, 0, ['#ffd0fa', '#ff7af0', '#a83aa0', '#ffffff']); pb.r(X0, Y0 + 18, 20, 2, '#5a1a5a'); return; }
  pb.r(X0, Y0 + 15, 20, 5, th === 1 ? '#4a2a18' : th === 0 ? '#3a3a6a' : '#5a2a28'); pb.r(X0, Y0 + 15, 20, 1, th === 1 ? '#7a4a2a' : th === 0 ? '#6a6aa0' : '#8a4a3a');
  for (let s = 0; s < 3; s++) { const bx = X0 + 3 + s * 7; for (let k = 0; k < 13; k++) { const w = Math.round(k / 13 * 3.2); for (let q = -w; q <= w; q++) { let c; if (th === 1) c = k < 2 ? '#ffe0b0' : q < 0 ? '#c08850' : q > 0 ? '#6a4024' : '#9a6a3a'; else if (th === 0) c = k < 2 ? '#ffffff' : q < 0 ? '#e6f4ff' : q > 0 ? '#6a9ad0' : '#a8d4f4'; else c = k < 2 ? '#ff5a4a' : q < 0 ? '#d4d8e8' : q > 0 ? '#3e4260' : '#868ca8'; pb.s(bx + q, Y0 + 3 + k, c); } } }
}
function plankStatic(pb, th, X0, Y0) {
  const P = [['#5a4a6a', '#8a7aa0', '#2a2238'], ['#7a4a2a', '#b07a48', '#3a2214'], ['#2e5462', '#6ab0b4', '#10222a'], ['#c8b898', '#f2e8d0', '#7a6a58'], ['#3a3438', '#6a6268', '#141014']][th];
  pb.r(X0, Y0, 20, 7, P[0]); pb.r(X0, Y0, 20, 2, P[1]); pb.r(X0, Y0 + 6, 20, 1, P[2]); for (let k = 3; k < 20; k += 8) { pb.r(X0 + k, Y0 + 2, 1, 4, P[2]); pb.s(X0 + k + 1, Y0 + 3, P[1]); }
  if (th === 0) for (let x = 0; x < 20; x++) { pb.s(X0 + x, Y0 - 1, '#ffffff'); if (h2(X0 + x, Y0) < 0.6) pb.s(X0 + x, Y0 - 2, '#e6ecff'); }
  if (th === 1 || th === 3) for (let x = 0; x < 20; x += 2) if (h2(X0 + x, Y0) < 0.5) pb.s(X0 + x, Y0 - 1, '#7cae3e');
  if (th === 2) for (let x = 0; x < 20; x++) if (h2(X0 + x, Y0) < 0.5) pb.s(X0 + x, Y0 - 1, '#36ac8a');
  for (let y = 0; y < 4; y++) for (let x = 0; x < 20; x++) pb.b(X0 + x, Y0 + 7 + y, '#000000', 0.22 * (1 - y / 4));
}
function iceStatic(pb, X0, Y0) { const R = RU(['#3a6aa8', '#5a94c8', '#86c0e8', '#b4e0fa', '#e2f6ff', '#ffffff']); for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) { let v = 2.6 + ((x + y) % 14 < 2 ? 1.4 : 0) - y * 0.05; if (y < 2) v = 5 - y; if (x === 0) v = 1; if (x === 19 || y === 19) v = 0.6; if (h2(X0 + x, Y0 + y) < 0.02) v = 5; pb.s(X0 + x, Y0 + y, dp(R, v, X0 + x, Y0 + y, 2)); } }

const worldCache = {};
function buildWorld(g) {
  const ck = g.li + '-' + g.n; if (worldCache[ck]) return worldCache[ck];
  const th = g.theme, W = g.W, H = g.H, gr = g.grid, AW = (W + 2 * PADX) * T, AH = (H + 2 * PADY) * T, OX = PADX * T, OY = PADY * T, pb = PB(AW, AH), P = TP[g.world != null && TP[g.world] ? g.world : th], glow = [];
  const rock = (tx, ty) => { if (tx < 0 || tx >= W) return true; if (ty < 0) return gr[0][tx] === '#'; if (ty >= H) return gr[H - 1][tx] === '#'; return gr[ty][tx] === '#'; };
  const cell = (tx, ty) => (tx < 0 || tx >= W || ty < 0 || ty >= H) ? (rock(tx, ty) ? '#' : '.') : gr[ty][tx];
  // props
  const avoid = new Set(), mark = (wx, r) => { const t = Math.floor(wx / 10); for (let k = -r; k <= r; k++) avoid.add(t + k); };
  mark(g.door.x + 10, 2); mark(g.keyHome.x, 1); g.plateDefs.forEach(p => mark(p.x + 10, 2)); g.leverDefs.forEach(p => mark(p.x, 1)); g.lights.forEach(p => mark(p.x, 1)); g.torchDefs.forEach(p => mark(p.x, 1)); g.fanDefs.forEach(f => { for (let k = 0; k < f.w / 10; k++) mark(f.x + k * 10, 1); }); g.liftDefs.forEach(l => { mark(l.x, 1); mark(l.x + l.w, 1); mark(l.x2, 1); mark(l.x2 + l.w, 1); }); g.crateDefs.forEach(c => { for (let k = 0; k <= c.w / 10; k++) mark(c.x + k * 10, 0); });
  for (let tx = 1; tx < W - 1; tx++) { if (avoid.has(tx)) continue; let ty = 0; while (ty < H && gr[ty][tx] !== '#') ty++; if (ty >= H || ty < 4) continue; let clear = true; for (let k = 1; k <= 3; k++) if (gr[ty - k][tx] !== '.') clear = false; if (!clear || h2(tx, g.li * 13) > 0.32) continue; prop(pb, th, OX + tx * T + 10, OY + ty * T, tx * 7 + g.li * 131, glow, g.world); }
  for (const gl of glow) { gl.x = (gl.x - OX) / 2; gl.y = (gl.y - OY) / 2; }
  // solid mask and distance fields
  const N = AW * AH, Ms = new Uint8Array(N);
  for (let ty = -PADY; ty < H + PADY; ty++) for (let tx = -PADX; tx < W + PADX; tx++) if (rock(tx, ty)) { const x0 = OX + tx * T, y0 = OY + ty * T; for (let y = y0; y < y0 + T; y++) Ms.fill(1, y * AW + x0, y * AW + x0 + T); }
  const D = new Uint16Array(N); for (let i = 0; i < N; i++) D[i] = Ms[i] ? 60000 : 0;
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { const i = y * AW + x; if (!Ms[i]) continue; let d = D[i]; if (x > 0 && D[i - 1] + 10 < d) d = D[i - 1] + 10; if (y > 0) { if (D[i - AW] + 10 < d) d = D[i - AW] + 10; if (x > 0 && D[i - AW - 1] + 14 < d) d = D[i - AW - 1] + 14; if (x < AW - 1 && D[i - AW + 1] + 14 < d) d = D[i - AW + 1] + 14; } D[i] = d; }
  for (let y = AH - 1; y >= 0; y--) for (let x = AW - 1; x >= 0; x--) { const i = y * AW + x; if (!Ms[i]) continue; let d = D[i]; if (x < AW - 1 && D[i + 1] + 10 < d) d = D[i + 1] + 10; if (y < AH - 1) { if (D[i + AW] + 10 < d) d = D[i + AW] + 10; if (x < AW - 1 && D[i + AW + 1] + 14 < d) d = D[i + AW + 1] + 14; if (x > 0 && D[i + AW - 1] + 14 < d) d = D[i + AW - 1] + 14; } D[i] = d; }
  const dU = new Uint8Array(N), dDn = new Uint8Array(N), dL = new Uint8Array(N), dR = new Uint8Array(N);
  for (let x = 0; x < AW; x++) { let r = 60; for (let y = 0; y < AH; y++) { const i = y * AW + x; r = Ms[i] ? Math.min(255, r + 1) : 0; dU[i] = r; } r = 60; for (let y = AH - 1; y >= 0; y--) { const i = y * AW + x; r = Ms[i] ? Math.min(255, r + 1) : 0; dDn[i] = r; } }
  for (let y = 0; y < AH; y++) { let r = 60; for (let x = 0; x < AW; x++) { const i = y * AW + x; r = Ms[i] ? Math.min(255, r + 1) : 0; dL[i] = r; } r = 60; for (let x = AW - 1; x >= 0; x--) { const i = y * AW + x; r = Ms[i] ? Math.min(255, r + 1) : 0; dR[i] = r; } }
  // rock body
  const R = P.R, b0 = th === 3 ? 4.6 : 4.3, DEEP = [3.1, 3, 2.8, 1.7, 2.6][th], glowC = th === 2 ? pk('#7af6ff') : pk('#ff7a2a'), glowH = th === 2 ? pk('#e0ffff') : pk('#ffd070');
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
    const i = y * AW + x; if (!Ms[i]) continue; const d = D[i] / 10;
    if (d < 1.5) { pb.u[i] = (dU[i] <= 1 || dL[i] <= 1) ? R[1] : P.O; continue; }
    const deepF = sst(4, 38, d), X = x - OX, Y = y - OY; mat(th, X, Y, d > 22 || d < 3);
    if (M.glow) { pb.u[i] = h2(X, Y + 1) < 0.5 ? glowH : glowC; if (h2(X, Y + 7) < 0.07) glow.push({ x: X / 2, y: Y / 2, r: 14, c: th === 2 ? '#5ae8ff' : '#ff6a1a', a: 0.35 }); continue; }
    let v = b0 + M.t * (1 - 0.55 * deepF) - deepF * DEEP;
    if (dU[i] <= 3) v += 1.4; else if (dL[i] <= 3) v += 1.0; if (dR[i] <= 3) v -= 0.9; if (dDn[i] <= 3) v -= 1.2;
    if (M.m) v -= 2 * (1 - 0.5 * deepF);
    pb.u[i] = dp(R, v, x, y, 7);
  }
  // top caps, hangings and static tiles
  const C = P.C, CN = C.length - 1, capT = [7, 5, 4, 5, 3][th];
  for (let ty = -PADY; ty < H + PADY; ty++) for (let tx = -PADX; tx < W + PADX; tx++) {
    if (!rock(tx, ty)) continue; const above = cell(tx, ty - 1);
    if (!rock(tx, ty - 1) && '=%[]<>'.indexOf(above) < 0) {
      const Y0 = OY + ty * T, lo = !rock(tx - 1, ty) && cell(tx - 1, ty) === '.', ro = !rock(tx + 1, ty) && cell(tx + 1, ty) === '.';
      for (let px = lo ? -3 : 0; px < (ro ? 23 : 20); px++) {
        const X = OX + tx * T + px; if (X < 0 || X >= AW) continue; const ov = px < 0 ? -px : px > 19 ? px - 19 : 0, seed = X * 3 + ty * 17;
        const bump = ov ? 0 : Math.round((th === 0 ? 1.2 : 0.6) + Math.sin(X * 0.23) * 1.1 + Math.sin(X * 0.071 + ty) * 1.2), thick = capT + (h2(X, ty) < 0.3 ? 1 : 0) - ov * 2 + (th === 0 && h2(X >> 1, ty) < 0.12 ? 3 : 0);
        if (thick <= 0) continue; const top = Y0 - Math.max(0, bump);
        for (let y = Math.max(0, top); y < Math.min(AH, Y0 + thick); y++) { const k = y - top, rel = k / (thick + bump); let v = CN - 0.4 - rel * (CN - 0.4) * 1.05 + (ov ? -0.6 : 0) + (px <= 1 && lo ? 0.5 : 0) + (px >= 18 && ro ? -0.6 : 0); if (k === 0) v = CN; if (th === 1 || th === 3) v += (h2(X >> 1, y) - 0.5) * 0.9; pb.u[y * AW + X] = dp(C, v, X, y, 2.4); }
        const sy = Y0 + thick; for (let k = 0; k < 2; k++) { const i = (sy + k) * AW + X; if (i < N && Ms[i]) pb.u[i] = mixu(pb.u[i], 0, 0.35 - k * 0.15); }
        if (th === 0 && !ov && h2(X, ty * 5 + 1) < 0.3) { const L_ = 2 + (h2(X >> 1, ty * 3) * 6 | 0); for (let k = 0; k < L_; k++) { const i = (sy + k) * AW + X; if (i < N && Ms[i]) pb.u[i] = k === 0 ? C[CN] : k < L_ - 1 ? (k < 2 ? C[CN - 1] : C[CN - 2]) : C[1]; } if (L_ > 4) { const i = (sy + 1) * AW + X + 1; if (i < N && Ms[i]) pb.u[i] = C[CN - 2]; } }
        if (ov) continue;
        if ((th === 1 || th === 3) && h2(seed, 1) < 0.35) { const bh = 1 + (h2(seed, 2) * 4 | 0); for (let k = 1; k <= bh; k++) pb.s(X, top - k, k === bh ? C[CN] : C[CN - 1]); }
        if (th === 1 && h2(seed, 3) < 0.05) { pb.s(X, top - 1, ['#e07432', '#d24a34', '#ffd050'][h2(seed, 4) * 3 | 0]); pb.s(X + 1, top - 1, '#b04a2a'); }
        if (th === 3 && h2(seed, 5) < 0.025 && px > 1 && px < 18) { const fc = ['#ffffff', '#ffe040', '#ff8ac0'][h2(seed, 6) * 3 | 0]; pb.s(X, top - 4, fc); pb.s(X - 1, top - 3, fc); pb.s(X + 1, top - 3, fc); pb.s(X, top - 3, '#ffd040'); pb.s(X, top - 2, '#4c963c'); pb.s(X, top - 1, '#4c963c'); }
        if (th === 0 && h2(seed, 7) < 0.04) pb.s(X, top, '#ffffff');
        if (th === 2 && h2(seed, 8) < 0.04) { pb.s(X, top - 1, '#b0fff0'); pb.s(X, top, '#5affd0'); if (h2(seed, 9) < 0.4) glow.push({ x: (X - OX) / 2, y: (top - OY) / 2, r: 12, c: '#5affd0', a: 0.4 }); }
        if (th === 4 && h2(seed, 10) < 0.08) { pb.s(X, top, h2(seed, 11) < 0.5 ? '#ff7a2a' : '#ffd070'); if (h2(seed, 12) < 0.3) glow.push({ x: (X - OX) / 2, y: (top - OY) / 2, r: 10, c: '#ff6a1a', a: 0.35 }); }
      }
    }
    const below = cell(tx, ty + 1);
    if (!rock(tx, ty + 1) && below === '.' && ty + 1 < H) {
      const Y0 = OY + (ty + 1) * T;
      for (let px = 0; px < 20; px++) { const X = OX + tx * T + px; for (let y = 0; y < 6; y++) pb.b(X, Y0 + y, '#000000', 0.26 * (1 - y / 6)); }
      for (let px = 1; px < 19; px += 2 + (h2(tx * 20 + px, ty) * 4 | 0)) {
        const X = OX + tx * T + px, Ln = 3 + (h2(X, ty * 7) * 11 | 0), s = h2(X, ty * 3);
        if (th === 0) { if (s < 0.6) for (let k = 0; k < Ln * 0.8; k++) { const w = k < Ln * 0.3 ? 1 : 0; for (let q = 0; q <= w; q++) pb.s(X + q, Y0 + k, q ? '#7aa8e0' : k > Ln * 0.6 ? '#b4e0fa' : '#e6f6ff'); } }
        else if (th === 1) { let wx = X; for (let k = 0; k < Ln; k++) { wx += Math.round(Math.sin(k * 0.7 + X) * 0.6); pb.s(wx, Y0 + k, k % 4 === 0 ? '#6a4428' : '#3e2418'); } if (s < 0.3) { pb.s(wx, Y0 + Ln, '#4e8434'); pb.s(wx + 1, Y0 + Ln, '#7cae3e'); } }
        else if (th === 2) { if (s < 0.55) { for (let k = 0; k < Ln; k++) pb.s(X, Y0 + k, k % 3 ? '#125248' : '#1e7c66'); pb.s(X, Y0 + Ln, '#b0fff0'); glow.push({ x: (X - OX) / 2, y: (Y0 + Ln - OY) / 2, r: 10, c: '#5affd0', a: 0.4 }); } }
        else if (th === 3) { let wx = X; for (let k = 0; k < Ln + 6; k++) { wx += Math.round(Math.sin(k * 0.5 + X) * 0.5); pb.s(wx, Y0 + k, '#327034'); if (k % 4 === 2) { pb.s(wx + 1, Y0 + k, '#78bc48'); pb.s(wx + 2, Y0 + k - 1, '#aedc5a'); } } }
        else { if (s < 0.35) { spire(pb, X, Y0, Math.min(Ln, 9), 2, ['#0e080a', '#201418', '#3a262a'], 1, 1); if (s < 0.12) { pb.s(X, Y0 + Math.min(Ln, 9), '#ff7a2a'); glow.push({ x: (X - OX) / 2, y: (Y0 + 9 - OY) / 2, r: 10, c: '#ff6a1a', a: 0.35 }); } } }
      }
    }
  }
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) { const ch = gr[ty][tx], X0 = OX + tx * T, Y0 = OY + ty * T; if (ch === '^') { spikesStatic(pb, th, X0, Y0, g.world); if (th === 4) glow.push({ x: tx * 10 + 5, y: ty * 10 + 4, r: 34, c: '#ff5a10', a: 0.55 }); } else if (ch === '-') plankStatic(pb, th, X0, Y0); else if (ch === '=') iceStatic(pb, X0, Y0); }
  // soft glow layer (quarter resolution), added on top with screen blending
  let gc = null;
  if (glow.length) { gc = mk(Math.ceil(AW / 4), Math.ceil(AH / 4)); const gx = gc.getContext('2d'); gx.globalCompositeOperation = 'lighter';
    for (const gl of glow) { const cx = (gl.x * 2 + OX) / 4, cy = (gl.y * 2 + OY) / 4, rr = gl.r / 4, [r0, g0, b0_] = rgb(gl.c), gd = gx.createRadialGradient(cx, cy, 0, cx, cy, rr); gd.addColorStop(0, `rgba(${r0},${g0},${b0_},${gl.a})`); gd.addColorStop(0.45, `rgba(${r0},${g0},${b0_},${gl.a * 0.35})`); gd.addColorStop(1, `rgba(${r0},${g0},${b0_},0)`); gx.fillStyle = gd; gx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); } }
  return worldCache[ck] = { c: pb.cv(), glow: gc, ox: OX, oy: OY };
}

window.HPArt = { mk, clamp, sst, pk, rgb, mixh, mixu, hex, RU, PB, h1, h2, vn, fbm, vn2, bay, rng, dp, rings, orb, cloudBank, pine, canopy, spire, shard, buildWorld, TW, TH, PADX, PADY, TP };
})();
