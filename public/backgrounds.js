// Huddle Peak backgrounds: layered parallax scenery for each world.
// Each layer is generated in 640px-wide segments on demand from global coordinates, so a level of any
// length scrolls through scenery that never visibly repeats and joins seamlessly at segment edges.
// Animated pieces (waterfalls, torches, lanterns, glints) are recorded per segment and drawn every frame.
(function () {
'use strict';
const A = window.HPArt;
const { mk, clamp, pk, rgb, mixh, mixu, RU, h1, h2, vn, vn2, bay, rng, dp, rings, orb, cloudBank, pine, canopy, spire, shard } = A;
const SEG = 640, TH = 360;

// ---------- segment buffer: draws in global layer coordinates ----------
function SB(ox, w, h) {
  const id = new ImageData(w, h), u = new Uint32Array(id.data.buffer);
  const B = {
    ox, w, h, u, id, x0: ox, x1: ox + w, anim: [],
    s(a, b, c) { a = Math.floor(a) - ox; b = Math.floor(b); if (a >= 0 && b >= 0 && a < w && b < h) u[b * w + a] = pk(c); },
    r(a, b, ww, hh, c) { const v = pk(c); a = Math.floor(a); b = Math.floor(b); for (let j = Math.max(0, b); j < Math.min(h, b + hh); j++) for (let q = Math.max(ox, a); q < Math.min(ox + w, a + ww); q++) u[j * w + q - ox] = v; },
    b(a, b, c, al) { a = Math.floor(a) - ox; b = Math.floor(b); if (a < 0 || b < 0 || a >= w || b >= h || al <= 0) return; const k = b * w + a, C = pk(c), o = u[k]; if (al >= 1) { u[k] = C; return; } if (!(o >>> 24)) { u[k] = ((Math.round(al * 255) << 24) | (C & 0xffffff)) >>> 0; return; } u[k] = ((mixu(o, C, al) & 0xffffff) | (o & 0xff000000)) >>> 0; },
    g(a, b) { a = Math.floor(a) - ox; b = Math.floor(b); return (a >= 0 && b >= 0 && a < w && b < h) ? u[b * w + a] : 0; },
    has(a, b) { return (B.g(a, b) >>> 24) > 0; },
    cv() { const c = mk(w, h); c.getContext('2d').putImageData(id, 0, 0); return c; },
  };
  return B;
}

// ---------- non-periodic noise along global x ----------
const n1 = (x, sc, seed) => vn(x / sc + seed * 17.31);
function f1(x, sc, oct, seed) { let s = 0, a = 1, n = 0, f = 1; for (let k = 0; k < oct; k++) { s += vn(x * f / sc + seed * 17.31 + k * 31.7) * a; n += a; a *= 0.5; f *= 2.03; } return s / n; }
const n2 = (x, y, sc, seed) => vn2(x / sc + seed * 13.7, y / sc + seed * 7.1);
function f2(x, y, sc, oct, seed) { let s = 0, a = 1, n = 0, f = 1; for (let k = 0; k < oct; k++) { s += n2(x * f, y * f, sc, seed + k * 11) * a; n += a; a *= 0.5; f *= 2; } return s / n; }
const lerp = (a, b, t) => a + (b - a) * t;
// place things on a global grid of cells so neighbouring segments agree on every object
function scatter(B, spacing, seed, margin, fn) {
  const c0 = Math.floor((B.x0 - margin) / spacing), c1 = Math.floor((B.x1 + margin) / spacing);
  for (let c = c0; c <= c1; c++) { const r = rng(seed * 7919 + c * 104729 + 13); fn(c * spacing + r() * spacing, r, c); }
}
// ramp sampler with ordered dither between steps
const RD = (R, v, x, y, sh) => dp(R, v, x, y, sh || 2.4);

// ---------- big shapes ----------
// a mountain range lit by a low moon or sun: facets follow ridges that run down from the peaks
function mountains(B, o) {
  const M = 40, W = B.w + M * 2, X0 = B.x0 - M, R = RU(o.R), N = R.length - 1, SR = o.snowR && RU(o.snowR), hz = o.haze && pk(o.haze);
  const shape = n => { if (o.sharp) { const r = 1 - Math.abs(2 * n - 1); n = Math.pow(r, 1.7) * 0.82 + n * 0.18; } return n; };
  const P = [];
  for (let lv = 0; lv < 5; lv++) { const a = new Float32Array(W); for (let i = 0; i < W; i++) a[i] = o.base - o.amp * shape(f1(X0 + i, o.scale, 6 - lv, o.seed)); P.push(a); }
  const prof = P[0], sun = o.sun || 1;
  for (let i = M; i < M + B.w; i++) {
    const x = X0 + i, top = Math.max(0, Math.ceil(prof[i]));
    const sl = SR ? o.snowLine + (n1(x, 22, o.seed + 5) - 0.5) * 26 : -1e9;
    for (let y = top; y < TH; y++) {
      const dep = y - prof[i], lv = clamp(Math.log2(1 + dep / 7), 0, 3.99), l0 = lv | 0, lf = lv - l0;
      const wob = Math.round((n2(x, y * 1.4, 30, o.seed + 9) - 0.5) * 14 * Math.min(1, dep / 24)), j = clamp(i + wob, 4, W - 5);
      const s0 = (P[l0][j + 4] - P[l0][j - 4]) / 8, s1 = (P[l0 + 1][j + 4] - P[l0 + 1][j - 4]) / 8, lit = clamp(-(s0 * (1 - lf) + s1 * lf) * sun * 4, -1, 1);
      const gul = f2(x, y * 0.5, 40, 2, o.seed + 3) - 0.5;
      let c;
      if (SR && y < sl + dep * 0.15 && dep < (o.snowDepth || 999)) c = RD(SR, (SR.length - 1) * (0.55 + lit * 0.45) + gul * 0.9 + (dep < 1.5 ? 1 : 0), x, y);
      else c = RD(R, N * 0.5 + lit * N * 0.42 + gul * 1.2 + (dep < 1.5 ? (lit > -0.2 ? 1.1 : 0.4) : 0) - Math.min(1.2, dep / 160), x, y);
      if (hz) { const a = clamp((y - o.hazeTop) / (o.hazeBot - o.hazeTop), 0, 1) * o.hazeA, q = Math.floor(a * 4 + bay(x, y)) / 4; if (q > 0) c = mixu(c, hz, q); }
      B.u[y * B.w + i - M] = c;
    }
  }
  return x => prof[clamp(Math.round(x - X0), 0, W - 1)];
}
// rolling ground band; returns its surface height
function hills(B, o) {
  const R = RU(o.R), N = R.length - 1, hz = o.haze && pk(o.haze);
  const prof = x => o.base - o.amp * f1(x, o.scale, 3, o.seed);
  for (let x = B.x0; x < B.x1; x++) {
    const p = prof(x), s = (prof(x + 3) - prof(x - 3)) / 6, lit = clamp(-s * (o.sun || 1) * 5, -1, 1);
    for (let y = Math.max(0, Math.ceil(p)); y < TH; y++) {
      const dep = y - p; let v = N * 0.55 + lit * 0.9 - Math.min(2, dep / 34) + (dep < 2 ? 1.2 : 0) + (n2(x, y, 9, o.seed) - 0.5) * 0.9;
      let c = RD(R, v, x, y); if (hz) c = mixu(c, hz, o.hazeA * clamp(1 - dep / 60, 0.2, 1)); B.u[y * B.w + x - B.x0] = c;
    }
  }
  return prof;
}
// fill everything below a profile with a flat colour (for silhouettes)
function under(B, prof, c, top) { const C = pk(c); for (let x = B.x0; x < B.x1; x++) for (let y = Math.max(top || 0, Math.ceil(prof(x))); y < TH; y++) B.u[y * B.w + x - B.x0] = C; }
// soft dithered haze band (a layer of mist hanging over the scenery)
function mist(B, y0, y1, col, a, seed, up) {
  const C = pk(col);
  for (let y = Math.max(0, y0); y < Math.min(TH, y1); y++) {
    const t = up ? 1 - (y - y0) / (y1 - y0) : (y - y0) / (y1 - y0);
    for (let x = B.x0; x < B.x1; x++) {
      const A_ = clamp((t + (f1(x + y * 3.1, 70, 2, seed) - 0.5) * 0.8) * a, 0, 1), q = Math.floor(A_ * 5 + bay(x, y)) / 5; if (q <= 0) continue;
      const k = y * B.w + x - B.x0, o = B.u[k];
      if ((o >>> 24) === 255) B.u[k] = mixu(o, C, q); else { const oa = (o >>> 24) / 255, na = oa + q * (1 - oa); B.u[k] = ((Math.round(na * 255) << 24) | ((oa > 0 ? mixu(o, C, q) : C) & 0xffffff)) >>> 0; }
    }
  }
}
function disc(B, cx, cy, r, c) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) B.s(x, y, c); }
function ell(B, cx, cy, rx, ry, fn) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy; if (d <= 1) fn(x, y, dx, dy, d); } }
// a glowing window: frame, warm pane, a light bar, and a recorded glow that flickers
function windowLit(B, x, y, w, h, frame, pane, glowA) {
  B.r(x - 1, y - 1, w + 2, h + 2, frame); B.r(x, y, w, h, pane); B.r(x, y, w, 1, mixh(pane, '#ffffff', 0.5));
  if (w >= 4) B.r(x + (w >> 1), y, 1, h, frame); if (h >= 6) B.r(x, y + (h >> 1), w, 1, frame);
  if (glowA) B.anim.push({ k: 'glow', x: x + w / 2, y: y + h / 2, r: 6 + w * 2, c: pane, a: glowA, fl: 0.15, ph: h2(x, y) * 6 });
}

// ---------- recorded animations ----------
// a falling sheet of water or lava drawn from a scrolling texture
const FALLTEX = {};
function fallTex(kind, w) {
  const key = kind + w; if (FALLTEX[key]) return FALLTEX[key];
  const H = 48, c = mk(w, H), x = c.getContext('2d'), C = kind === 'lava' ? ['#ffe070', '#ffb030', '#ff7a1a', '#e0501a', '#a8280a'] : kind === 'ice' ? ['#ffffff', '#d8f4ff', '#a8dcff', '#78b8f0', '#4a88d0'] : ['#ffffff', '#d8f0ff', '#9ad0f8', '#6aa8e8', '#3e78c8'];
  for (let i = 0; i < w; i++) {
    const edge = Math.min(i, w - 1 - i), ph = h1(i * 7 + w) * H;
    for (let y = 0; y < H; y++) {
      const v = (Math.sin(((y + ph) / H) * Math.PI * 2 * (1 + (i % 3))) * 0.5 + 0.5), streak = ((y + ph * 1.7) % 12) < 3;
      let k = edge === 0 ? 4 : edge === 1 ? 3 : streak ? 0 : v > 0.6 ? 1 : v > 0.25 ? 2 : 3;
      x.fillStyle = C[k]; x.fillRect(i, y, 1, 1);
    }
  }
  return FALLTEX[key] = c;
}
function waterfall(B, x, y, w, h, kind) {
  B.anim.push({ k: 'fall', x, y, w, h, tex: fallTex(kind || 'water', w), sp: kind === 'lava' ? 26 : 70 });
  // foam / splash where it lands (static), mist glow
  const foam = kind === 'lava' ? ['#ffe070', '#ffb030', '#ff7a1a'] : ['#ffffff', '#e0f4ff', '#a8d4f4'];
  for (let k = 0; k < w + 10; k++) { const fx = x - 5 + k, fh = 2 + Math.round(h1(fx * 3) * 4 * (1 - Math.abs(k - (w + 10) / 2) / ((w + 10) / 2))); for (let j = 0; j < fh; j++) B.s(fx, y + h - j, foam[Math.min(2, j)]); }
  B.anim.push({ k: 'glow', x: x + w / 2, y: y + h, r: w * 2.2 + 10, c: kind === 'lava' ? '#ff8a2a' : '#bfe6ff', a: kind === 'lava' ? 0.5 : 0.18, fl: 0.1, ph: x });
}
function flame(B, x, y, s, glow) { B.anim.push({ k: 'flame', x, y, s: s || 1, ph: h2(x, y) * 6 }); if (glow !== false) B.anim.push({ k: 'glow', x, y: y - 3 * (s || 1), r: 22 * (s || 1), c: '#ff9a3a', a: 0.45, fl: 0.25, ph: h2(y, x) * 6 }); }

// ---------- reusable scenery pieces ----------
// a snow-dusted pine (wraps the shared painter with global hashing)
function pineT(B, x, gy, h, R, snow, sun) { pine(B, x, gy, h, R, sun == null ? 1 : sun, snow); }
// broadleaf tree with a trunk
function tree(B, x, gy, r, leaf, trunk, seed, lx, ly) { const th = Math.round(r * 1.1); B.r(x - 1, gy - th, 3, th + 2, trunk[0]); B.r(x - 1, gy - th, 1, th + 2, trunk[1]); for (let k = 0; k < 3; k++) B.s(x + (k - 1) * 2, gy - th + 2 + k, trunk[0]); canopy(B, x, gy - th - r * 0.55, r, leaf, lx == null ? 0.6 : lx, ly == null ? -0.8 : ly, seed); }
// a twisted bare tree (haunted)
function bareTree(B, x, gy, h, col, seed, lanterns) {
  const r = rng(seed), C = pk(col), lamps = [];
  const br = (px, py, ang, len, w, d) => {
    for (let t = 0; t < len; t++) { const a = ang + Math.sin(t * 0.09 + d * 2 + seed) * 0.35; px += Math.sin(a); py -= Math.cos(a); for (let q = -w; q <= w; q++) B.s(px + q, py, C); }
    if (d < 4 && len > 8) { const n = d < 1 ? 3 : 2; for (let k = 0; k < n; k++) br(px, py, ang + (k - (n - 1) / 2) * 0.9 + (r() - 0.5) * 0.5, len * (0.55 + r() * 0.15), Math.max(0, w - 1), d + 1); }
    else { for (let k = 0; k < 5; k++) B.s(px + k * Math.sign(Math.sin(ang) || 1), py + (k > 2 ? k - 2 : 0), C); if (lanterns && d >= 2 && r() < 0.35) lamps.push([px, py]); }
  };
  // roots and flared base
  for (let k = -8; k <= 8; k++) { const hh = Math.max(0, 6 - Math.abs(k) * 0.7); B.r(x + k, gy - hh, 1, hh + 2, C); }
  br(x, gy, (r() - 0.5) * 0.25, h, Math.max(2, Math.round(h / 22)), 0);
  for (const [lx, ly] of lamps) { const len = 4 + (r() * 6 | 0); B.r(lx, ly, 1, len, '#2a1a3a'); B.r(lx - 2, ly + len, 5, 6, '#1a1024'); B.r(lx - 1, ly + len + 1, 3, 4, '#9aff6a'); B.s(lx, ly + len + 1, '#e8ffb0'); B.anim.push({ k: 'glow', x: lx, y: ly + len + 3, r: 18, c: '#8aff5a', a: 0.45, fl: 0.2, ph: lx }); }
}
// giant toadstool
function shroom(B, x, gy, h, cw, C, seed, spots, glowA, ST) {
  ST = ST || ['#5a4a52', '#9a8a88', '#e8dcc8', '#fff4e0'];
  const bend = (h1(seed) - 0.5) * cw * 0.6; let cx = x;
  for (let j = 0; j <= h; j++) { const t = j / h; cx = x + bend * t * t; const w = Math.max(2, cw * 0.16 * (1.25 - t * 0.5)); for (let q = -Math.ceil(w); q <= Math.ceil(w); q++) { if (Math.abs(q) > w) continue; B.s(cx + q, gy - j, q < -w + 1 ? ST[0] : q > w - 1.5 ? ST[1] : q < 0 ? ST[2] : ST[3]); } }
  const capY = gy - h, R = RU(C);
  // gills under the cap
  for (let q = -cw; q <= cw; q++) { const d = Math.abs(q) / cw; for (let y = 0; y < 3 - d * 2; y++) B.s(cx + q, capY + y, y === 0 ? '#f8ecd8' : '#c8b8a0'); }
  ell(B, cx, capY, cw, cw * 0.62, (X, Y, dx, dy, d) => { if (Y > capY) return; if (d > 0.86) { B.s(X, Y, C[0]); return; } B.s(X, Y, RD(R, (R.length - 1) * clamp(0.35 - dx * 0.35 - dy * 0.45, 0.05, 1), X, Y)); });
  if (spots) { const r = rng(seed + 3); for (let k = 0; k < 6; k++) { const sx = cx + (r() - 0.5) * cw * 1.4, sy = capY - r() * cw * 0.45 - 1, sr = 1.5 + r() * cw * 0.12; ell(B, sx, sy, sr, sr * 0.8, (X, Y) => { const dx = (X - cx) / cw, dy = (Y - capY) / (cw * 0.62); if (Y < capY && dx * dx + dy * dy < 0.8) B.s(X, Y, spots); }); } }
  if (glowA) B.anim.push({ k: 'glow', x: cx, y: capY - cw * 0.2, r: cw * 2.2, c: C[3], a: glowA, fl: 0.08, ph: seed });
}
// a stone column, optionally broken, with an optional snow cap
function column(B, x, gy, h, w, M, broken, snow) {
  for (let y = 0; y < h; y++) for (let q = -w; q <= w; q++) { if (broken && y > h - 5 && h2(q + x, y) < 0.5) continue; const c = q <= -w + 1 ? M[3] : q >= w - 1 ? M[0] : (q + 20) % 3 === 0 ? M[1] : M[2]; B.s(x + q, gy - y, c); }
  B.r(x - w - 2, gy - 3, w * 2 + 5, 3, M[1]); B.r(x - w - 2, gy - 3, w * 2 + 5, 1, M[3]);
  if (!broken) { B.r(x - w - 2, gy - h - 3, w * 2 + 5, 3, M[2]); B.r(x - w - 2, gy - h - 3, w * 2 + 5, 1, M[3]); B.r(x - w - 1, gy - h, w * 2 + 3, 1, M[0]); }
  if (snow) { const top = broken ? gy - h + 3 : gy - h - 3; for (let q = -w - 2; q <= w + 2; q++) { const hh = 2 + (h2(q, x) * 2 | 0) - (Math.abs(q) > w ? 1 : 0); for (let k = 0; k < hh; k++) B.s(x + q, top - k, k === hh - 1 ? '#ffffff' : '#dceeff'); } }
}
// banner with a crown emblem
function banner(B, x, y, w, h, cloth, trim) {
  const C = RU(cloth), mid = (w - 1) / 2;
  for (let j = 0; j < h; j++) for (let q = 0; q < w; q++) { const dep = j - (h - w / 2); if (dep > 0 && Math.abs(q - mid) < dep) continue; const d = Math.min(q, w - 1 - q); B.s(x + q, y + j, d === 0 ? trim : C[q < w * 0.3 ? 2 : q > w * 0.75 ? 0 : 1]); }
  B.r(x - 2, y - 2, w + 4, 2, '#3a2a1a');
  const cx = x + w / 2, cy = y + h * 0.42, s = Math.max(1, Math.round(w / 9)); // crown
  B.r(cx - 3 * s, cy, 6 * s, 2 * s, trim); for (const k of [-3, -0.5, 2]) B.r(cx + k * s, cy - 2 * s, s, 2 * s, trim);
}
// a castle tower with crenellations and lit windows
function tower(B, x, gy, w, h, S, win, glow, roof) {
  for (let y = gy - h; y < TH; y++) for (let q = -w; q <= w; q++) { const brick = ((y + (Math.floor((q + 40) / 6) % 2) * 3) % 6 === 0) || ((q + 40 + (Math.floor(y / 6) % 2) * 3) % 6 === 0); B.s(x + q, y, q <= -w + 1 ? S[2] : q >= w - 1 ? S[0] : brick ? S[0] : S[1]); }
  if (roof) { for (let k = 0; k <= w + 4; k++) { const hh = Math.round(k * 2.2) + 1; B.r(x - w - 4 + k, gy - h - hh, 1, hh, k < 2 ? roof[1] : roof[0]); B.r(x + w + 4 - k, gy - h - hh, 1, hh, roof[1]); } }
  else for (let q = -w - 1; q <= w + 1; q += 4) B.r(x + q, gy - h - 4, 3, 4, S[1]);
  for (let wy = gy - h + 10; wy < gy - 14; wy += 18) if (h2(x, wy) < 0.7) windowLit(B, x - 2, wy, 4, 7, S[2], win, glow);
}
const STARS = (B, n, top, seed, cols) => { const r = rng(seed + B.x0); for (let i = 0; i < n * B.w / 640; i++) { const x = B.x0 + r() * B.w, y = Math.pow(r(), 1.5) * top, v = r(); B.s(x, y, cols[v > 0.93 ? 0 : v > 0.6 ? 1 : 2]); if (v > 0.985) { B.b(x + 1, y, cols[1], 0.6); B.b(x - 1, y, cols[1], 0.6); B.b(x, y + 1, cols[1], 0.6); B.b(x, y - 1, cols[1], 0.6); } } };

// floating island (sky worlds): grassy top, layered rock that tapers to a point, roots, optional ruins and falls
function island(B, cx, cy, w, o) {
  o = o || {}; const seed = o.seed | 0, H = o.haze ? pk(o.haze) : 0, hA = o.hazeA || 0, hz = c => H ? mixu(pk(c), H, hA) : pk(c);
  const rock = RU(o.rock || ['#3e2a30', '#5a3a3a', '#7a5244', '#9c6c50', '#be8a62', '#dcae7c']), grass = RU(o.grass || ['#2a6a34', '#3a8a38', '#5aae40', '#88cc4c', '#c4ec6a']);
  const hzu = u => H ? mixu(u, H, hA) : u, r = rng(seed);
  for (let x = Math.floor(cx - w); x <= cx + w; x++) {
    const t = (x - cx) / w, d = Math.round(Math.pow(1 - Math.abs(t), 0.75) * w * (o.deep || 0.9) * (0.7 + 0.3 * n1(x, 14, seed)) + h2(x, seed) * 3);
    for (let y = 0; y < d; y++) {
      const strata = Math.floor((y + n1(x, 18, seed + 1) * 7) / 7) % 2, lit = -t;
      const c = y < 3 ? RD(grass, 3.6 - y, x, cy + y) : RD(rock, 3.4 + lit * 1.3 - (y / d) * 2.4 - strata * 0.55, x, cy + y);
      B.s(x, cy + y, hzu(c));
    }
    if (h2(x, seed + 3) < 0.3) { const bl = 1 + (h2(x, seed + 4) * 3 | 0); for (let k = 1; k <= bl; k++) B.s(x, cy - k, hzu(grass[k === bl ? 4 : 3])); }
    if (h2(x, seed + 5) < 0.1) { let xx = x; const len = 4 + h2(x, seed + 6) * 18; for (let k = 0; k < len; k++) { xx += Math.sin(k * 0.4 + x) * 0.4; B.s(xx, cy + d + k - 3, hz(k % 4 ? '#3a6a3a' : '#5a9a4a')); } }
  }
  if (o.ruin) {
    const M = (o.marble || ['#7a7a96', '#a6a6bc', '#d0cfe0', '#f6f4fa']).map(hz);
    const n = 2 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const px = cx - w * 0.55 + (k + 0.5) / n * w * 1.1; column(B, px, cy, 12 + r() * 26 * (w / 60), Math.max(2, Math.round(w / 22)), M, r() < 0.4); }
  }
  if (o.tree && r() < 0.7) { const tx = cx + (r() - 0.5) * w; tree(B, tx, cy, 6 + w * 0.08, ['#1e4a3a', '#2e6a3a', '#4a8e3e', '#74b448', '#a8d65a'], ['#4a2e22', '#7a4a32'], seed + 9); }
  if (o.fall) { const fx = Math.round(cx + (r() < 0.5 ? -1 : 1) * w * (0.35 + r() * 0.3)), fw = 3 + (r() * 4 | 0), len = TH - cy + 20; B.anim.push({ k: 'fall', x: fx, y: cy + 1, w: fw, h: len, tex: fallTex('water', fw), sp: 80, fade: 1 }); }
}

// ---------- the worlds ----------
const W = [];
// 1. Snowpeak: a moonlit mountain kingdom
W[0] = {
  weather: 'snow', vf: 0.5,
  sky: { stops: [[0, '#0b0a2e'], [90, '#18154e'], [170, '#2a2474'], [240, '#40368f'], [300, '#5646a8'], [360, '#7058bc']],
    paint(S, w) { STARS(S, 260, 230, 11, ['#ffffff', '#c8c0ff', '#7a70c0']); const mx = w * 0.66; rings(S, mx, 74, 24, 110, '#c8c4ff', 0.28, 7); orb(S, mx, 74, 24, ['#8a88c4', '#bcbce8', '#e4e4fa', '#ffffff'], 0.6, -0.4); [[-8, -5, 4], [7, 4, 5], [-3, 10, 3], [10, -9, 3], [-12, 6, 2]].forEach(([a, b, r]) => orb(S, mx + a, 74 + b, r, ['#9a98cc', '#c4c4e8'], -0.5, -0.5)); } },
  layers: [
    { f: 0.03, gen(B) { const CL = ['#221e5a', '#2e2874', '#3c348c', '#5046a4', '#6a5cbc', '#8a7ad0']; scatter(B, 400, 101, 220, (x, r) => cloudBank(B, x, 110 + r() * 80, 150 + r() * 140, 26 + r() * 20, CL, 0.4, -1, (x | 0) + 7)); } },
    { f: 0.07, gen(B) { mountains(B, { base: 304, amp: 210, scale: 230, seed: 31, sharp: true, sun: 1, R: ['#1c1850', '#262066', '#342c7e', '#463c96', '#5c4eae', '#7462c2'], snowR: ['#55529e', '#7a76bc', '#9e98d6', '#c0b8ea', '#ddd6f6'], snowLine: 196, haze: '#6e5cb6', hazeTop: 170, hazeBot: 320, hazeA: 0.72 }); const CL = ['#3a3080', '#4e4296', '#6656ae', '#8270c4', '#a090d8']; scatter(B, 260, 102, 200, (x, r) => cloudBank(B, x, 286 + r() * 18, 220 + r() * 120, 22 + r() * 10, CL, 0.4, -1, (x | 0) + 9)); } },
    { f: 0.14, gen(B) { mountains(B, { base: 332, amp: 130, scale: 140, seed: 41, sharp: true, sun: 1, R: ['#141040', '#1c1652', '#261e66', '#32287c', '#423494'], snowR: ['#4e4c94', '#7a76ba', '#a6a0da', '#cec6f0', '#eee8ff'], snowLine: 252, haze: '#4a3c8e', hazeTop: 270, hazeBot: 350, hazeA: 0.6 }); mist(B, 300, 360, '#5a4a9e', 0.55, 3); } },
    { f: 0.26, gen(B) {
      const hp = hills(B, { base: 334, amp: 34, scale: 120, seed: 51, R: ['#141234', '#1c1a46', '#262458', '#34326c', '#484684'] });
      scatter(B, 900, 52, 160, (x, r) => { if (r() < 0.55) return; const gy = hp(x) + 6, S = ['#2e2e6a', '#46468a', '#6060aa']; tower(B, x - 34, gy, 9, 70, S, '#ffd27a', 0.35, ['#d8e4ff', '#9aa8d8']); tower(B, x, gy, 14, 104, S, '#ffd27a', 0.35, ['#e8f0ff', '#a8b4e0']); tower(B, x + 38, gy, 10, 80, S, '#ffd27a', 0.35, ['#d8e4ff', '#9aa8d8']); B.r(x - 30, gy - 40, 64, 40, S[1]); for (let q = -30; q < 34; q += 5) B.r(x + q, gy - 44, 3, 4, S[1]); B.r(x - 30, gy - 41, 64, 2, '#dce6ff'); windowLit(B, x - 6, gy - 22, 12, 22, S[2], '#ffb850', 0.4); });
      scatter(B, 9, 53, 40, (x, r) => pineT(B, x, hp(x) + 4, 16 + r() * 30, ['#0a0822', '#121034', '#1c1a48', '#28285e'], ['#7a7ab8', '#b2b2de', '#e6e6fa'])); mist(B, 330, 360, '#3a3474', 0.5, 5); } },
    { f: 0.5, gen(B) { scatter(B, 150, 61, 70, (x, r) => { if (r() < 0.35) return; pineT(B, x, 368, 70 + r() * 60, ['#060418', '#0c0a24', '#141232', '#1e1c44'], ['#38386e', '#5a5a94', '#8a8ab8']); }); scatter(B, 70, 62, 30, (x, r) => { const w = 16 + r() * 22; ell(B, x, 366, w, 10 + r() * 6, (X, Y, dx, dy) => B.s(X, Y, dy < -0.6 ? '#e6eaff' : dx < -0.3 ? '#b4bce8' : '#8a90c8')); }); } },
  ],
};
// 2. Autumn Woods: a valley at sunset
W[1] = {
  weather: 'leaves', vf: 0.5,
  sky: { stops: [[0, '#2a2270'], [70, '#463286'], [140, '#743f96'], [200, '#ac5596'], [250, '#e2708e'], [298, '#ff9480'], [338, '#ffbc78'], [360, '#ffd68c']],
    paint(S, w) { const sx = w * 0.44, sy = 214; rings(S, sx, sy, 26, 150, '#ffd8a0', 0.38, 8); orb(S, sx, sy, 26, ['#ffc070', '#ffd890', '#fff0c0', '#ffffff'], 0, 0); } },
  layers: [
    { f: 0.03, gen(B) { const CR = ['#40306e', '#6a3c88', '#9e4c8c', '#d0608a', '#f68a86', '#ffb496', '#ffdcb4', '#fff2dc']; scatter(B, 230, 201, 280, (x, r) => { const y = 30 + r() * 150; cloudBank(B, x, y, 200 + r() * 240, 40 + r() * 46, CR, 0, 1, (x | 0) + 3); }); } },
    { f: 0.065, gen(B) {
      mountains(B, { base: 318, amp: 112, scale: 210, seed: 81, sharp: true, sun: -1, R: ['#3a2a6a', '#4c3680', '#624294', '#7c52a4', '#9c66ae', '#c07eb4'], snowR: ['#9a7ab8', '#c08cbe', '#e8a8c4', '#ffcccc', '#fff0e4'], snowLine: 190, snowDepth: 40, haze: '#f09aa0', hazeTop: 220, hazeBot: 316, hazeA: 0.82 });
      // lake catching the sunset
      const L = RU(['#9c5a96', '#c8708e', '#ec8c8c', '#ffb092', '#ffd0a0']);
      for (let x = B.x0; x < B.x1; x++) for (let y = 318; y < TH; y++) { const t = (y - 318) / 42, v = 3.6 - t * 3 + (n2(x, y * 4, 30, 9) - 0.5) * 0.9; B.u[y * B.w + x - B.x0] = RD(L, v, x, y); if (((y * 7 + (x >> 3) * 13) % 23) === 0 && h2(x >> 2, y) < 0.4) B.s(x, y, '#ffe8c8'); }
      scatter(B, 60, 83, 0, (x, r) => B.anim.push({ k: 'glint', x, y: 322 + r() * 34, w: 4 + r() * 10, c: '#fff4d8', ph: r() * 6 })); } },
    { f: 0.13, gen(B) { const hp = hills(B, { base: 322, amp: 12, scale: 90, seed: 91, R: ['#20142e', '#2a1a3a', '#36214a', '#422858'] }); scatter(B, 6, 92, 30, (x, r) => pineT(B, x, hp(x) + 3, 14 + r() * 26, ['#1a1028', '#241634', '#311e44', '#3e2652'], null)); mist(B, 296, 340, '#ff9c98', 0.45, 7, true); } },
    { f: 0.25, gen(B) {
      const hp = hills(B, { base: 332, amp: 42, scale: 140, seed: 101, sun: -1, R: ['#3a1a2a', '#542434', '#70303a', '#8e443e', '#ae5c44', '#cc7a4c'] });
      const VR = [['#4a1e2a', '#7a2e2a', '#b04a2a', '#e07432', '#ffa848', '#ffd476'], ['#3e1426', '#6a1e2a', '#9e2c2c', '#d24a34', '#f47a4a', '#ffb070'], ['#4e2a22', '#7e4826', '#b8742a', '#e8a434', '#ffd050', '#fff090'], ['#2a1e2a', '#4a2a2e', '#7a3a2e', '#a8502e', '#d06a34', '#f0904a']];
      scatter(B, 24, 102, 40, (x, r) => tree(B, x, hp(x) + 4, 9 + r() * 9, VR[r() * 4 | 0], ['#2a1420', '#4a2430'], (x | 0) + 1, -0.7, -0.6)); } },
    { f: 0.48, gen(B) {
      const VR = [['#3a1420', '#6a2224', '#a03a26', '#d8602c', '#ff9040', '#ffc464'], ['#3e2018', '#704020', '#b07024', '#e8a42c', '#ffd448', '#fff08a']];
      scatter(B, 120, 111, 70, (x, r) => { if (r() < 0.3) return; const rr = 22 + r() * 14; B.r(x - 3, 300, 6, 70, '#24101a'); B.r(x - 3, 300, 2, 70, '#40202a'); canopy(B, x, 300 - rr * 0.3, rr, VR[r() * 2 | 0], -0.7, -0.6, (x | 0) + 5); });
      scatter(B, 46, 112, 30, (x, r) => canopy(B, x, 362, 10 + r() * 8, ['#30141c', '#58201e', '#8a3422', '#bc5428', '#e87a34'], -0.7, -0.6, (x | 0) + 8)); } },
  ],
};
// 3. Crystal Caves: a bioluminescent cavern
W[2] = {
  weather: 'motes', vf: 0,
  sky: { stops: [[0, '#02070c'], [120, '#05141c'], [240, '#08222c'], [360, '#0b2e38']], paint() {} },
  layers: [
    { f: 0.05, gen(B) {
      const AR = RU(['#03080e', '#061019', '#0a1826', '#0e2232', '#143040', '#1e4452']);
      const ceil = x => 30 + f1(x, 90, 3, 112) * 70, floor_ = x => 300 - f1(x, 110, 3, 113) * 70;
      for (let x = B.x0; x < B.x1; x++) { const t = ceil(x), b = floor_(x); for (let y = 0; y < TH; y++) { if (y < t || y > b) { const e = y < t ? t - y : y - b; B.u[y * B.w + x - B.x0] = RD(AR, e < 2 ? 4 : 1.4 + (n2(x, y, 20, 5) - 0.5) * 1.2, x, y); } } }
      scatter(B, 46, 114, 30, (x, r) => spire(B, x, ceil(x) - 2, 30 + r() * 110, 4 + r() * 11, ['#03080e', '#08121e', '#0e1c2c', '#16303e'], 1, 1, '#2a6a74'));
      scatter(B, 60, 115, 30, (x, r) => spire(B, x, floor_(x) + 2, 20 + r() * 80, 5 + r() * 12, ['#03080e', '#08121e', '#0e1c2c', '#16303e'], -1, 1, '#2a6a74'));
      // light pouring through cracks in the roof
      scatter(B, 520, 116, 120, (x, r) => { if (r() < 0.4) return; const ang = (r() - 0.5) * 0.5; for (let t = 0; t < 300; t++) { const cx = x + t * Math.sin(ang), y = ceil(x) + t, wd = 8 + t * 0.12; for (let q = -wd; q <= wd; q++) { const a = 0.32 * (1 - t / 300) * (1 - Math.abs(q) / wd); if (a * 3 > bay(Math.round(cx + q), y)) B.b(cx + q, y, '#7af0e0', 0.16); } } B.anim.push({ k: 'glow', x, y: ceil(x) + 40, r: 60, c: '#5ae8d0', a: 0.2, fl: 0.06, ph: x }); });
      mist(B, 120, 300, '#0e3a48', 0.4, 9); } },
    { f: 0.12, gen(B) {
      const P = ['#040a12', '#0a1a26', '#12303e', '#1e4e5a', '#3a8a8a'];
      scatter(B, 230, 121, 60, (x, r) => { if (r() < 0.3) return; const w = 12 + r() * 16; for (let y = 0; y < 320; y++) { const pinch = 1 - 0.45 * Math.exp(-((y - 170 - r() * 0) ** 2) / 5000), ww = w * pinch + n1(y, 9, x) * 3; for (let q = -ww; q <= ww; q++) { const t = q / ww; B.s(x + q, y, t < -0.8 ? P[4] : t < -0.5 ? P[3] : t > 0.6 ? P[0] : P[1]); } } });
      // underground lake
      const L = RU(['#04141c', '#082430', '#0e3a46', '#16585e', '#2a8a86']);
      for (let x = B.x0; x < B.x1; x++) for (let y = 322; y < TH; y++) B.u[y * B.w + x - B.x0] = RD(L, 2.6 - (y - 322) / 22 + (n2(x, y * 5, 40, 3) - 0.5) * 1.2, x, y);
      scatter(B, 50, 122, 0, (x, r) => B.anim.push({ k: 'glint', x, y: 326 + r() * 30, w: 3 + r() * 8, c: '#8affe8', ph: r() * 6 })); } },
    { f: 0.24, gen(B) {
      const GOLD = ['#3a2410', '#7a5a20', '#c09a38', '#f2d060', '#fff4a8'], TEAL = ['#06303a', '#0e5a5e', '#1a8c80', '#3ac4a8', '#9affe0'], PURP = ['#2a0e3a', '#5a1e6a', '#8a3aa0', '#c06ad0', '#f0b0ff'];
      scatter(B, 120, 131, 90, (x, r) => { const C = [TEAL, GOLD, TEAL, PURP][r() * 4 | 0]; shroom(B, x, 380, 110 + r() * 150, 22 + r() * 30, C, (x | 0) + 1, null, 0.22, ['#06222a', '#0e4a50', '#1e6e6e', '#3a9a90']); });
      mist(B, 250, 360, '#0c3a46', 0.55, 10); } },
    { f: 0.42, gen(B) {
      scatter(B, 34, 141, 20, (x, r) => { const len = 30 + r() * 120; let xx = x; for (let j = 0; j < len; j++) { xx += Math.sin(j * 0.13 + x) * 0.3; B.s(xx, j, j % 7 === 3 ? '#2a8a6a' : '#0c2a26'); if (j % 9 === 4) { B.s(xx - 1, j, '#1e6a4a'); B.s(xx - 2, j - 1, '#2a8a5a'); } } B.s(xx, len, '#b0fff0'); B.s(xx, len + 1, '#5affd0'); B.anim.push({ k: 'glow', x: xx, y: len + 1, r: 10, c: '#5affd0', a: 0.5, fl: 0.3, ph: x }); });
      const CYC = ['#d6ffff', '#6af0ff', '#1aa8d0', '#ffffff'], MAG = ['#ffd6ff', '#f070e8', '#a030a8', '#ffffff'];
      scatter(B, 90, 142, 30, (x, r) => { const mag = r() < 0.45, C = mag ? MAG : CYC; for (let k = 0; k < 3 + (r() * 3 | 0); k++) shard(B, x + (k - 2) * 5 + r() * 3, 366, 10 + r() * 26, 2 + r() * 2, (k - 2) * 0.12, C); B.anim.push({ k: 'glow', x, y: 346, r: 40, c: C[1], a: 0.35, fl: 0.1, ph: x }); });
      scatter(B, 40, 143, 10, (x, r) => { const mx = x, hh = 5 + r() * 8; B.r(mx, 366 - hh, 2, hh, '#6ac0b0'); ell(B, mx + 1, 366 - hh, 5, 3, (X, Y, dx, dy) => B.s(X, Y, dy < -0.3 ? '#b0fff0' : '#3ad0b0')); B.anim.push({ k: 'glow', x: mx, y: 362 - hh, r: 14, c: '#5affd0', a: 0.35, fl: 0.15, ph: x }); }); } },
  ],
};
// 4. Sky Ruins: floating temples above the clouds
W[3] = {
  weather: 'sparkle', vf: 0.5,
  sky: { stops: [[0, '#1a48bc'], [100, '#2a66d6'], [200, '#468eec'], [280, '#76b6f6'], [360, '#b6deff']],
    paint(S, w) { const sx = w * 0.72; rings(S, sx, 72, 20, 130, '#fff8d0', 0.3, 7); orb(S, sx, 72, 20, ['#fff0b0', '#fffad8', '#ffffff'], 0, 0); } },
  layers: [
    { f: 0.025, gen(B) { const CL = ['#7a9edc', '#9cbcec', '#c0d8f6', '#e2eefc', '#f8fbff', '#ffffff']; scatter(B, 300, 301, 300, (x, r) => cloudBank(B, x, 150 + r() * 120, 240 + r() * 220, 60 + r() * 60, CL, 0.4, -1, (x | 0) + 1, { haze: pk('#a8ccf6'), hazeA: 0.35 })); } },
    { f: 0.06, gen(B) { mountains(B, { base: 350, amp: 60, scale: 200, seed: 311, sun: 1, R: ['#6a90d0', '#7aa0dc', '#8cb2e6', '#a0c4f0', '#b8d6f8'] }); scatter(B, 150, 312, 80, (x, r) => { if (r() < 0.15) return; island(B, x, 130 + r() * 110, 16 + r() * 20, { seed: (x | 0), haze: '#a4c8f4', hazeA: 0.6, ruin: r() < 0.6 }); }); } },
    { f: 0.14, gen(B) { scatter(B, 230, 321, 120, (x, r) => { if (r() < 0.12) return; island(B, x, 110 + r() * 110, 36 + r() * 30, { seed: (x | 0) + 5, haze: '#b0d2f8', hazeA: 0.28, ruin: r() < 0.7, tree: true, fall: r() < 0.6 }); }); } },
    { f: 0.26, raise: 0, gen(B) { const CL = ['#88aae4', '#a8c4f0', '#c8dcf8', '#e6f0fe', '#f8fbff', '#ffffff']; scatter(B, 150, 331, 160, (x, r) => cloudBank(B, x, 322 + r() * 14, 200 + r() * 140, 70 + r() * 30, CL, 0.4, -1, (x | 0) + 2)); for (let x = B.x0; x < B.x1; x++) for (let y = 330; y < TH; y++) if (!B.has(x, y)) B.s(x, y, RD(RU(CL), 3.2 + (n2(x, y, 14, 3) - 0.5) * 1.4, x, y)); } },
    { f: 0.45, gen(B) { scatter(B, 520, 341, 220, (x, r) => { if (r() < 0.2) return; island(B, x, 90 + r() * 90, 70 + r() * 34, { seed: (x | 0) + 9, ruin: true, tree: true, fall: true, deep: 1 }); }); } },
  ],
};
// 5. Ember Forge: a volcanic fortress
W[4] = {
  weather: 'embers', vf: 0.5,
  sky: { stops: [[0, '#120304'], [80, '#260706'], [160, '#460c08'], [230, '#741808'], [290, '#aa2c0a'], [336, '#d8521a'], [360, '#ee7428']],
    paint(S) { const r = rng(5); for (let i = 0; i < 160; i++) S.s(r() * S.w, r() * 220, r() < 0.3 ? '#ff8a4a' : '#5a1a14'); } },
  layers: [
    { f: 0.03, gen(B) { const SM = ['#120608', '#1e0a0c', '#2c1012', '#3e1614', '#5a1e16', '#88301c', '#c04e22']; scatter(B, 320, 401, 260, (x, r) => cloudBank(B, x, 60 + r() * 120, 220 + r() * 200, 40 + r() * 34, SM, 0, 1, (x | 0) + 1)); } },
    { f: 0.07, gen(B) {
      const VR = RU(['#12060a', '#1c0a0e', '#281014', '#36161a', '#4c1e1c', '#6e2a1e']);
      mountains(B, { base: 330, amp: 90, scale: 160, seed: 411, sharp: true, sun: -1, R: ['#12060a', '#1c0a0e', '#281014', '#36161a', '#4c1e1c'], haze: '#6a1a10', hazeTop: 260, hazeBot: 360, hazeA: 0.5 });
      scatter(B, 760, 412, 340, (x, r) => { if (r() < 0.3) return; const vw = 240 + r() * 80, peak = 110 + r() * 40;
        for (let X = Math.floor(x - vw); X <= x + vw; X++) { const ax = Math.abs(X - x) / vw, t = peak + Math.pow(ax, 1.4) * 260 + (n1(X, 20, 7) - 0.5) * 10 - (Math.abs(X - x) < 22 ? -6 : 0); for (let y = Math.max(0, Math.floor(t)); y < TH; y++) { const dep = y - t, lit = X < x ? 0.5 : -0.3; B.s(X, y, RD(VR, 2.2 + lit * 1.4 - dep / 140 + (f2(X, y * 0.4, 30, 2, 9) - 0.5) * 1.6 + (dep < 1.5 ? 1.4 : 0), X, y)); } }
        rings(B, x, peak + 4, 6, 80, '#ff7a2a', 0.5, 6); B.anim.push({ k: 'glow', x, y: peak, r: 70, c: '#ff6a1a', a: 0.4, fl: 0.2, ph: x });
        for (let k = 0; k < 7; k++) { let lx = x + (k - 3) * 7, y = peak + 6; const len = 100 + r() * 180, bias = (k - 3) * 0.32 + (r() - 0.5) * 0.2; for (let s = 0; s < len; s++) { const surf = peak + Math.pow(Math.abs(lx - x) / vw, 1.4) * 260; if (y < surf) y = surf; lx += bias + (h2(s * 7 + k * 31, x | 0) - 0.5) * 1.8; y += 1; const a = 1 - s / len; B.s(lx, y, a > 0.55 ? '#ffc040' : '#ff6a1a'); if (a > 0.25) B.s(lx + 1, y, a > 0.7 ? '#ffe890' : '#e0501a'); B.b(lx - 1, y, '#ff8a2a', 0.4 * a); B.b(lx + 2, y, '#ff8a2a', 0.3 * a); } }
        const SM = ['#0c0609', '#160a0e', '#221014', '#321518', '#4c1c1a', '#76301e', '#b04e24']; for (let k = 6; k >= 0; k--) cloudBank(B, x + k * k * 3 + Math.sin(k * 1.7) * 14, peak - 8 - k * 17, 40 + k * 30, 22 + k * 6, SM, 0.3, 1, (x | 0) + k); });
      mist(B, 300, 360, '#a8300e', 0.4, 4); } },
    { f: 0.14, gen(B) { const hp = mountains(B, { base: 340, amp: 120, scale: 110, seed: 421, sharp: true, sun: -1, R: ['#0c0406', '#14080a', '#1e0c0e', '#2a1214', '#3c1a18'], haze: '#5a1a12', hazeTop: 250, hazeBot: 360, hazeA: 0.5 });
      scatter(B, 180, 422, 20, (x, r) => { if (r() < 0.4) return; let lx = x; for (let y = Math.round(hp(x)) + 4; y < TH; y++) { lx += (h2(y, x | 0) - 0.5) * 1.2; B.s(lx, y, y % 6 ? '#e04a12' : '#ffb040'); B.s(lx + 1, y, '#a8300e'); } B.anim.push({ k: 'glow', x, y: hp(x) + 40, r: 26, c: '#ff6a1a', a: 0.3, fl: 0.2, ph: x }); });
      for (let x = B.x0; x < B.x1; x++) { const t = Math.round(hp(x)); if (hp(x + 1) > hp(x)) B.s(x, t, '#a03a1a'); } } },
    { f: 0.27, gen(B) {
      const FR = RU(['#070304', '#0e0607', '#160a0b', '#200e0e', '#2e1412']);
      scatter(B, 70, 431, 60, (x, r) => { const cw = 18 + r() * 30, ht = 50 + r() * 110 + f1(x, 300, 2, 7) * 60; for (let q = 0; q < cw; q++) for (let y = TH - ht; y < TH; y++) B.s(x + q, y, RD(FR, q < 2 ? 3.2 : q > cw - 3 ? 0.5 : 1.4 - (y - (TH - ht)) / 120, x + q, y));
        for (let q = 0; q < cw; q += 5) B.r(x + q, TH - ht - 4, 3, 4, FR[1]);
        if (r() < 0.5) { const sh = 20 + r() * 40, sx = x + cw / 2; for (let y = TH - ht - sh; y < TH - ht; y++) for (let q = -3; q <= 3; q++) B.s(sx + q, y, q === -3 ? FR[3] : FR[1]); for (let k = 0; k < 7; k++) B.r(sx - 6 + k, TH - ht - sh - (7 - Math.abs(k - 3)) * 2, 1, (7 - Math.abs(k - 3)) * 2, FR[1]); }
        for (let wy = TH - ht + 10; wy < TH - 16; wy += 16) for (let wx = x + 4; wx < x + cw - 6; wx += 9) if (r() < 0.22) windowLit(B, wx, wy, 3, 5, FR[0], '#e8742a', 0.3); });
      mist(B, 320, 360, '#c8400e', 0.35, 8, false); } },
    { f: 0.48, gen(B) {
      scatter(B, 160, 441, 60, (x, r) => { const k = r(); if (k < 0.35) { const h = 60 + r() * 60; column(B, x, 366, h, 6, ['#120708', '#22100e', '#341a14', '#4a261a'], r() < 0.6, false); } else if (k < 0.7) { B.r(x - 1, 300, 3, 70, '#1a0e0c'); B.r(x - 1, 300, 1, 70, '#3a2218'); B.r(x - 5, 292, 11, 9, '#140a08'); B.r(x - 4, 293, 9, 6, '#3a1a0e'); flame(B, x, 298, 1.2); } });
      scatter(B, 50, 442, 30, (x, r) => ell(B, x, 366, 10 + r() * 16, 6 + r() * 6, (X, Y, dx, dy) => B.s(X, Y, dy < -0.5 ? '#4a221a' : dx < -0.3 ? '#2e1410' : '#1a0a08'))); } },
  ],
};
// 6. Frostbite Summit: frozen ruins under a bright blue moon
W[5] = {
  weather: 'snow', vf: 0.5,
  sky: { stops: [[0, '#06123a'], [100, '#0e2466'], [200, '#1a3e92'], [290, '#2e62b8'], [360, '#4e8ad6']],
    paint(S, w) { STARS(S, 300, 250, 61, ['#ffffff', '#d8ecff', '#8ab4ee']); const mx = w * 0.7; rings(S, mx, 70, 28, 140, '#d8f0ff', 0.3, 8); orb(S, mx, 70, 28, ['#c8dcf4', '#e4f0ff', '#f8fcff', '#ffffff'], -0.3, -0.4); } },
  layers: [
    { f: 0.03, gen(B) { const CL = ['#183070', '#22428a', '#3060a8', '#4a80c4', '#78a6dc', '#a8c8ee']; scatter(B, 330, 601, 260, (x, r) => cloudBank(B, x, 80 + r() * 120, 200 + r() * 180, 34 + r() * 30, CL, 0.4, -1, (x | 0) + 3)); } },
    { f: 0.07, gen(B) { mountains(B, { base: 312, amp: 200, scale: 210, seed: 611, sharp: true, sun: -1, R: ['#163676', '#1e448a', '#2a56a0', '#386cb6', '#4c84ca', '#649ade'], snowR: ['#80b0e6', '#a8ccf4', '#ccE4ff'.toLowerCase(), '#eaf6ff', '#ffffff'], snowLine: 206, haze: '#6aa0e0', hazeTop: 240, hazeBot: 340, hazeA: 0.6 }); } },
    { f: 0.15, gen(B) {
      const hp = hills(B, { base: 318, amp: 50, scale: 160, seed: 621, sun: -1, R: ['#1e3e86', '#2a52a0', '#3a6ab8', '#5084cc', '#6c9ede', '#a8ccf2'] });
      const ICE = ['#ffffff', '#a8e4ff', '#4aa0e0', '#ffffff'];
      scatter(B, 210, 622, 80, (x, r) => { if (r() < 0.3) return; const n = 3 + (r() * 4 | 0); for (let k = 0; k < n; k++) shard(B, x + (k - n / 2) * 9 + r() * 4, hp(x) + 6, 30 + r() * 70 * (1 - Math.abs(k - n / 2) / n), 4 + r() * 4, (k - n / 2) * 0.08, ICE); B.anim.push({ k: 'glint', x: x - 4, y: hp(x) - 30 - r() * 30, w: 3, c: '#ffffff', ph: r() * 6 }); });
      // frozen falls hanging from the ridge
      scatter(B, 520, 623, 40, (x, r) => { if (r() < 0.5) return; const top = hp(x) - 2, w = 10 + r() * 10, len = 50 + r() * 30; for (let q = 0; q < w; q++) { const l = len * (0.7 + 0.3 * h1(q + (x | 0))); for (let y = 0; y < l; y++) B.s(x + q, top + y, q === 0 || y > l - 2 ? '#3a78c8' : (q + (y >> 2)) % 4 === 0 ? '#ffffff' : q < w / 3 ? '#d8f2ff' : '#9ad0f4'); } B.anim.push({ k: 'glint', x: x + 2, y: top + 10 + r() * 30, w: 2, c: '#ffffff', ph: r() * 6 }); });
      mist(B, 300, 360, '#8abcee', 0.45, 6); } },
    { f: 0.28, gen(B) {
      const hp = hills(B, { base: 336, amp: 26, scale: 120, seed: 631, sun: -1, R: ['#4a7cc8', '#6a98da', '#8eb6ea', '#b8d6f6', '#e0f0ff', '#ffffff'] });
      const M = ['#2c4c8c', '#4a6eae', '#7898d0', '#b8d0f0'];
      scatter(B, 260, 632, 120, (x, r) => { const k = r(), gy = hp(x) + 4; if (k < 0.4) { column(B, x, gy, 40 + r() * 50, 5, M, r() < 0.5, true); column(B, x + 40 + r() * 20, gy, 30 + r() * 50, 5, M, r() < 0.6, true); }
        else if (k < 0.65) { const w = 40 + r() * 20, h = 70 + r() * 30; column(B, x - w, gy, h, 5, M, false, true); column(B, x + w, gy, h, 5, M, false, true); for (let q = -w; q <= w; q++) { const ay = gy - h - 4 - Math.sqrt(Math.max(0, w * w - q * q)) * 0.5; for (let j = 0; j < 7; j++) B.s(x + q, ay - j, j === 6 ? '#ffffff' : j > 4 ? '#dceeff' : M[(q + 50) % 9 === 0 ? 0 : 2]); } } });
      scatter(B, 22, 633, 40, (x, r) => { if (r() < 0.5) pineT(B, x, hp(x) + 3, 18 + r() * 26, ['#0c2448', '#123460', '#1a4878', '#265e90'], ['#a8ccf0', '#d4e8ff', '#ffffff'], -1); }); } },
    { f: 0.5, gen(B) {
      scatter(B, 160, 641, 70, (x, r) => { if (r() < 0.4) return; pineT(B, x, 368, 70 + r() * 60, ['#061630', '#0a2040', '#102c54', '#183a68'], ['#5a86c0', '#8ab0e0', '#c8e0ff'], -1); });
      scatter(B, 120, 642, 30, (x, r) => { if (r() < 0.5) return; for (let k = 0; k < 3; k++) shard(B, x + (k - 1) * 7, 366, 14 + r() * 22, 3, (k - 1) * 0.2, ['#e8f8ff', '#7ac4f0', '#2a70b8', '#ffffff']); });
      scatter(B, 60, 643, 30, (x, r) => ell(B, x, 366, 14 + r() * 20, 8 + r() * 6, (X, Y, dx, dy) => B.s(X, Y, dy < -0.6 ? '#ffffff' : dx < -0.3 ? '#cfe4ff' : '#8eb4e6'))); } },
  ],
};
// 7. Haunted Hollow: a gothic town under a huge moon
W[6] = {
  weather: 'fireflies', vf: 0.5,
  sky: { stops: [[0, '#0e0828'], [90, '#1c1050'], [180, '#30186c'], [260, '#4a2486'], [320, '#663296'], [360, '#8444a6']],
    paint(S, w) { STARS(S, 200, 220, 71, ['#ffffff', '#e0c8ff', '#8a6ac0']); const mx = w * 0.8; rings(S, mx, 82, 32, 150, '#f4e0ff', 0.3, 8); orb(S, mx, 82, 32, ['#d8c4a0', '#efe0c0', '#fff6e0', '#ffffff'], -0.4, -0.3); [[-10, -8, 5], [9, 6, 6], [-4, 13, 4], [14, -12, 3]].forEach(([a, b, r]) => orb(S, mx + a, 82 + b, r, ['#d0bc98', '#e4d4b4'], 0.5, 0.5)); } },
  layers: [
    { f: 0.03, gen(B) { const CL = ['#1c0e3e', '#2a1654', '#3c206c', '#542c86', '#703e9e', '#9858b6']; scatter(B, 300, 701, 260, (x, r) => cloudBank(B, x, 70 + r() * 120, 200 + r() * 200, 34 + r() * 30, CL, 0.6, -0.8, (x | 0) + 1)); } },
    { f: 0.07, gen(B) {
      const hp = hills(B, { base: 300, amp: 40, scale: 200, seed: 711, R: ['#2a1852', '#34205e', '#3e286a', '#4a3076'], haze: '#6a3c96', hazeA: 0.3 });
      const S = ['#2a1850', '#382262', '#4a2c78'];
      scatter(B, 380, 712, 160, (x, r) => { if (r() < 0.25) return; const gy = hp(x) + 4, n = 3 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const tx = x + (k - n / 2) * 26 + r() * 8, th = 50 + r() * 90; tower(B, tx, gy, 6 + (r() * 5 | 0), th, S, '#ffd86a', 0.22, ['#2e1a56', '#24144a']); } B.r(x - n * 13, gy - 34, n * 26, 34, S[1]); });
      mist(B, 250, 330, '#7a46a6', 0.5, 7); } },
    { f: 0.15, gen(B) {
      const S = ['#160a30', '#20103e', '#2c1650'];
      scatter(B, 70, 721, 60, (x, r) => { const w = 18 + r() * 16, h = 40 + r() * 60, gy = 336 + r() * 10; for (let y = gy - h; y < TH; y++) B.r(x - w / 2, y, w, 1, (y % 7 === 0) ? S[0] : S[1]); const rh = w * 0.9; for (let k = 0; k <= w / 2 + 3; k++) B.r(x - w / 2 - 3 + k, gy - h - rh * (k / (w / 2 + 3)), 1, rh * (k / (w / 2 + 3)) + 1, S[0]), B.r(x + w / 2 + 3 - k, gy - h - rh * (k / (w / 2 + 3)), 1, rh * (k / (w / 2 + 3)) + 1, S[0]);
        for (let wy = gy - h + 8; wy < gy - 8; wy += 13) for (let wx = x - w / 2 + 3; wx < x + w / 2 - 4; wx += 7) if (r() < 0.45) windowLit(B, wx, wy, 3, 5, S[0], '#ffcc5a', 0.25); if (r() < 0.3) B.r(x + w / 4, gy - h - rh * 0.6, 3, 10, S[0]); });
      scatter(B, 900, 722, 140, (x, r) => { if (r() < 0.5) return; for (let q = -120; q <= 120; q++) { const d = Math.abs(q % 40) - 20, ay = 300 - Math.sqrt(Math.max(0, 400 - d * d)) * 0.8; for (let y = 268; y < TH; y++) if (y < ay || y < 280) B.s(x + q, y, S[2]); } });
      mist(B, 300, 360, '#5a2a86', 0.5, 8); } },
    { f: 0.28, gen(B) { scatter(B, 230, 731, 160, (x, r) => { if (r() < 0.2) return; bareTree(B, x, 372, 80 + r() * 70, '#1a0c32', (x | 0) + 3, true); }); mist(B, 320, 360, '#4a2476', 0.45, 9); } },
    { f: 0.5, gen(B) {
      const FC = '#140a24';
      for (let x = B.x0 - 4; x < B.x1 + 4; x++) { if (((x % 8) + 8) % 8 === 0) { B.r(x, 330, 2, 40, FC); B.r(x - 1, 328, 4, 2, FC); B.s(x, 326, FC); } }
      B.r(B.x0, 338, B.w, 2, FC); B.r(B.x0, 356, B.w, 2, FC);
      scatter(B, 90, 741, 40, (x, r) => { const k = r(); if (k < 0.45) { const w = 7 + r() * 5, h = 14 + r() * 12, gy = 368; for (let y = 0; y < h; y++) for (let q = -w; q <= w; q++) { if (y > h - w && Math.hypot(q, y - (h - w)) > w) continue; B.s(x + q, gy - y, q < -w + 2 ? '#8a7ab0' : q > w - 2 ? '#3a2c5a' : '#5e4e84'); } B.r(x - 2, gy - h + 5, 5, 1, '#2e2250'); B.r(x, gy - h + 3, 1, 7, '#2e2250'); }
        else if (k < 0.65) { B.r(x - 1, 290, 3, 80, FC); B.r(x - 4, 284, 9, 8, FC); B.r(x - 3, 285, 7, 6, '#ffcc5a'); B.r(x - 2, 286, 5, 2, '#fff2b0'); B.anim.push({ k: 'glow', x, y: 288, r: 34, c: '#ffc85a', a: 0.45, fl: 0.15, ph: x }); }
        else canopy(B, x, 360, 12 + r() * 8, ['#3a0c1c', '#6a1424', '#a02a2a', '#d84a34', '#ff7a4a'], 0.6, -0.8, (x | 0) + 4); }); } },
  ],
};
// 8. Glimmer Depths: a moonlit jungle gorge of giant glowing mushrooms
W[7] = {
  weather: 'fireflies', vf: 0.5,
  sky: { stops: [[0, '#050a26'], [100, '#0a1648'], [200, '#122a64'], [300, '#1a3e78'], [360, '#22507e']],
    paint(S, w) { STARS(S, 220, 220, 81, ['#ffffff', '#c8dcff', '#6a8ac8']); const mx = w * 0.66; rings(S, mx, 64, 26, 120, '#d8e8ff', 0.28, 7); orb(S, mx, 64, 26, ['#a8b8e0', '#d0dcf4', '#eef4ff', '#ffffff'], -0.4, -0.4); } },
  layers: [
    { f: 0.035, gen(B) { const CL = ['#0c1640', '#142256', '#1e306e', '#2c4486', '#40609e']; scatter(B, 320, 801, 240, (x, r) => cloudBank(B, x, 80 + r() * 90, 200 + r() * 160, 30 + r() * 20, CL, 0.4, -1, (x | 0) + 1));
      scatter(B, 700, 802, 200, (x, r) => { if (r() < 0.4) return; const S = '#1e3460', L = '#2a4878', gy = 250 + r() * 30; for (let q = -110; q <= 110; q++) { const d = ((q + 110) % 44) - 22, ay = gy - 20 - Math.sqrt(Math.max(0, 196 - d * d)); for (let y = gy - 70; y < TH; y++) if (y < ay || Math.abs(d) > 14) B.s(x + q, y, y === gy - 70 ? L : S); } }); } },
    { f: 0.08, gen(B) {
      const hp = mountains(B, { base: 300, amp: 150, scale: 110, seed: 811, sun: -1, R: ['#061a22', '#0a2630', '#0e343a', '#164640', '#205a48', '#2e7050'], haze: '#14365a', hazeTop: 150, hazeBot: 330, hazeA: 0.6 });
      scatter(B, 300, 812, 40, (x, r) => { if (r() < 0.35) return; const w = 12 + (r() * 10 | 0); let top = 0; for (let q = -2; q <= w + 2; q++) top = Math.max(top, hp(x + q)); top = Math.round(top) + 4; for (let q = -2; q <= w + 1; q++) { B.s(x + q, top - 1, '#0a2028'); B.s(x + q, top, q < 0 || q >= w ? '#0a2028' : '#e8f8ff'); } waterfall(B, x, top + 1, w, TH - top - 20, 'water'); });
      scatter(B, 16, 813, 10, (x, r) => { const top = hp(x); let xx = x; const len = 10 + r() * 50; for (let j = 0; j < len; j++) { xx += Math.sin(j * 0.2 + x) * 0.3; B.s(xx, top + j, j % 5 ? '#2a7a4a' : '#4aaa5a'); } }); } },
    { f: 0.17, gen(B) {
      const LEAF = ['#04141a', '#082228', '#0e3234', '#16463e', '#22604a', '#348058'];
      scatter(B, 40, 821, 60, (x, r) => canopy(B, x, 300 + r() * 30, 26 + r() * 22, LEAF, -0.5, -0.8, (x | 0) + 1));
      for (let x = B.x0; x < B.x1; x++) for (let y = 320; y < TH; y++) B.s(x, y, '#061a1e');
      scatter(B, 22, 822, 10, (x, r) => { let xx = x; const len = 20 + r() * 90; for (let j = 0; j < len; j++) { xx += Math.sin(j * 0.12 + x) * 0.3; B.s(xx, j, j % 6 === 2 ? '#2a8a5a' : '#0e3a2e'); if (j % 8 === 5) { B.s(xx + 1, j, '#3aa060'); B.s(xx + 2, j - 1, '#3aa060'); } } });
      mist(B, 260, 340, '#1a4a6a', 0.45, 3); } },
    { f: 0.32, gen(B) {
      const PU = ['#2a0a40', '#5a1a7a', '#8a34b0', '#b45ad8', '#e0a0ff'], RE = ['#4a0a14', '#8a1a24', '#c83038', '#f05a5a', '#ffb0a8'], CY = ['#06303e', '#0e5a6a', '#1a8a9a', '#3ac4d0', '#a8f8ff'];
      scatter(B, 170, 831, 90, (x, r) => { const C = [PU, RE, CY][r() * 3 | 0]; shroom(B, x, 372, 70 + r() * 110, 22 + r() * 22, C, (x | 0) + 1, '#ffe8f0', 0.28, ['#2a2a4a', '#6a6a8e', '#a8a8c8', '#d0d0e6']); });
      scatter(B, 50, 832, 20, (x, r) => { const C = [PU, RE, CY][r() * 3 | 0]; shroom(B, x, 370, 10 + r() * 16, 6 + r() * 5, C, (x | 0) + 7, null, 0.3); }); } },
    { f: 0.55, gen(B) {
      scatter(B, 30, 841, 20, (x, r) => { for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.32 + (r() - 0.5) * 0.1, len = 12 + r() * 14; for (let s = 0; s < len; s++) { const px = x + Math.cos(a) * s + Math.sin(s * 0.3) * (k - 3) * 0.3, py = 370 + Math.sin(a) * s + s * s * 0.012; B.s(px, py, s < len * 0.4 ? '#0e3a2a' : s < len * 0.8 ? '#1e6a3a' : '#3aa050'); } } });
      scatter(B, 70, 842, 20, (x, r) => { const hh = 6 + r() * 8; B.r(x, 368 - hh, 2, hh, '#d8f0e8'); ell(B, x + 1, 368 - hh, 5, 3, (X, Y, dx, dy) => B.s(X, Y, dy < -0.3 ? '#c0fff8' : '#3ad0d0')); B.anim.push({ k: 'glow', x, y: 364 - hh, r: 14, c: '#5affe8', a: 0.4, fl: 0.15, ph: x }); }); } },
  ],
};
// 9. Thunder Spires: castle ramparts in a storm
W[8] = {
  weather: 'rain', vf: 0.5,
  sky: { stops: [[0, '#070a22'], [100, '#10163e'], [200, '#1c2458'], [300, '#2a3070'], [360, '#383c7e']],
    paint(S, w) { STARS(S, 80, 160, 91, ['#ffffff', '#c0c8ff', '#6a70b0']); const mx = w * 0.78; rings(S, mx, 70, 24, 110, '#d8dcff', 0.25, 7); orb(S, mx, 70, 24, ['#a8acd8', '#cfd2f0', '#eef0ff', '#ffffff'], -0.4, -0.4); } },
  layers: [
    { f: 0.03, gen(B) { const SC = ['#0c0e26', '#141836', '#1e244a', '#2a3462', '#3e4a7a', '#626ea0']; scatter(B, 280, 901, 240, (x, r) => cloudBank(B, x, 70 + r() * 110, 220 + r() * 200, 46 + r() * 40, SC, 0.2, -1, (x | 0) + 1)); scatter(B, 500, 902, 60, (x, r) => { if (r() < 0.4) return; const pts = []; let xx = x, y = 120 + r() * 40; while (y < 330) { pts.push([xx, y]); xx += (r() - 0.5) * 30; y += 8 + r() * 14; } B.anim.push({ k: 'bolt', pts, ph: r() }); }); } },
    { f: 0.07, gen(B) {
      const hp = mountains(B, { base: 300, amp: 120, scale: 170, seed: 911, sun: 1, R: ['#121638', '#1a1e48', '#22285a', '#2e346e', '#3c4482'], haze: '#3a4080', hazeTop: 220, hazeBot: 330, hazeA: 0.5 });
      scatter(B, 820, 912, 240, (x, r) => { if (r() < 0.35) return; const gy = hp(x) + 10, S = ['#14183a', '#20264e', '#2c3462']; tower(B, x - 40, gy, 9, 60, S, '#ffc860', 0.25, ['#2a1a2a', '#1a1020']); tower(B, x, gy, 13, 100, S, '#ffc860', 0.25, ['#2a1a2a', '#1a1020']); tower(B, x + 44, gy, 10, 76, S, '#ffc860', 0.25, ['#2a1a2a', '#1a1020']); B.r(x - 40, gy - 36, 84, 36, S[1]); for (let q = -40; q < 44; q += 5) B.r(x + q, gy - 40, 3, 4, S[1]); B.r(x + 4, -6 + gy - 140, 1, 20, '#9a9ab8'); for (let k = 0; k < 10; k++) B.r(x + 5 + k, gy - 146 + Math.round(Math.sin(k * 0.6) * 1.5), 1, 5 - k * 0.3, '#c83040'); waterfall(B, x + 70, gy - 6, 9, TH - gy, 'water'); }); } },
    { f: 0.15, gen(B) { const hp = hills(B, { base: 300, amp: 26, scale: 120, seed: 921, R: ['#0a0c22', '#10142e', '#161c3c'] }); scatter(B, 8, 922, 30, (x, r) => pineT(B, x, hp(x) + 4, 18 + r() * 34, ['#06081a', '#0c1026', '#141a34', '#1c2444'], null)); mist(B, 300, 360, '#2a3070', 0.5, 4); } },
    { f: 0.28, gen(B) {
      const S = RU(['#161a36', '#20264a', '#2c345e', '#3a4474', '#4c568a']), top = 236;
      for (let x = B.x0; x < B.x1; x++) { const crenel = (((x % 14) + 14) % 14) < 8; for (let y = top - (crenel ? 8 : 0); y < TH; y++) { const row = Math.floor(y / 9), off = (row % 2) * 7, bx = ((x + off) % 14 + 14) % 14, mortar = y % 9 === 0 || bx === 0; const v = mortar ? 0.6 : 2 + (h2(Math.floor((x + off) / 14), row) - 0.5) * 1.2 - (y - top) / 160 + (bx === 1 ? 0.6 : 0); B.u[y * B.w + x - B.x0] = RD(S, v, x, y); } }
      scatter(B, 120, 931, 60, (x, r) => { const w = 34, h = 70; for (let q = -w; q <= w; q++) { const ay = 360 - h - Math.sqrt(Math.max(0, w * w - q * q)) * 0.9; for (let y = Math.round(ay); y < TH; y++) B.s(x + q, y, y < ay + 2 ? '#3a4474' : '#0a0c1e'); } });
      scatter(B, 260, 932, 80, (x, r) => { for (let y = top - 60; y < TH; y++) for (let q = -16; q <= 16; q++) B.s(x + q, y, q < -14 ? '#4c568a' : q > 13 ? '#141830' : ((y + (q + 20 >> 3) * 4) % 9 === 0) ? '#161a36' : '#2a3258'); for (let q = -18; q <= 18; q += 6) B.r(x + q, top - 68, 4, 8, '#2a3258'); banner(B, x - 7, top - 44, 14, 46, ['#6a1020', '#a01c2c', '#d02e3a'], '#e8b440'); B.r(x + 20, top - 30, 3, 10, '#2a1a10'); flame(B, x + 21, top - 32, 1); B.r(x - 23, top - 30, 3, 10, '#2a1a10'); flame(B, x - 22, top - 32, 1); }); } },
    { f: 0.5, gen(B) {
      for (let x = B.x0; x < B.x1; x++) { if (((x % 22) + 22) % 22 < 3) B.r(x, 334, 1, 40, '#2a1c14'); }
      B.r(B.x0, 340, B.w, 3, '#3a2818'); B.r(B.x0, 340, B.w, 1, '#5a4028'); B.r(B.x0, 352, B.w, 3, '#3a2818');
      scatter(B, 200, 941, 60, (x, r) => { const k = r(); if (k < 0.45) { B.r(x - 1, 300, 3, 70, '#1e140e'); B.r(x - 4, 294, 9, 6, '#2a1c14'); flame(B, x, 296, 1.3); } else if (k < 0.75) { const w = 16; B.r(x - w / 2, 352, w, 16, '#4a2e1a'); B.r(x - w / 2, 352, w, 2, '#6a4628'); B.r(x - w / 2, 352, 2, 16, '#6a4628'); line(B, x - w / 2, 352, x + w / 2, 368, '#2a1a0e'); } else pineT(B, x, 372, 60 + r() * 40, ['#04061a', '#080c24', '#0e1430', '#141c3e'], null); }); } },
  ],
};
// 10. Molten Core: inside the furnace castle
W[9] = {
  weather: 'embers', vf: 0.3,
  sky: { stops: [[0, '#140604'], [180, '#2a0c06'], [300, '#46160a'], [360, '#62200c']], paint() {} },
  layers: [
    { f: 0.04, gen(B) {
      const BR = RU(['#140604', '#1e0a06', '#2a0e08', '#38140a', '#4a1c0e', '#62260e']);
      for (let y = 0; y < TH; y++) { const row = Math.floor(y / 12), off = (row % 2) * 12; for (let x = B.x0; x < B.x1; x++) { const lx = ((x + off) % 24 + 24) % 24, glow = clamp((y - 100) / 260, 0, 1); B.u[y * B.w + x - B.x0] = (lx === 0 || y % 12 === 0) ? pk('#0a0302') : RD(BR, 1 + glow * 2.6 + (h2(Math.floor((x + off) / 24), row) - 0.5) * 1.1 - (y % 12 > 9 ? 0.7 : 0) + (lx < 3 ? 0.5 : 0), x, y); } }
      scatter(B, 210, 1001, 80, (x, r) => { const w = 40, top = 90 + r() * 30; for (let y = top - w; y < TH; y++) for (let q = -w; q <= w; q++) { const ay = top - Math.sqrt(Math.max(0, w * w - q * q)); if (y < ay) continue; const edge = Math.abs(q) > w - 4 || y < ay + 4; B.s(x + q, y, edge ? '#0a0302' : mixh('#1a0604', '#c8400e', clamp((y - top) / 260, 0, 1) ** 1.5)); } B.anim.push({ k: 'glow', x, y: 330, r: 70, c: '#ff6a1a', a: 0.3, fl: 0.15, ph: x }); }); } },
    { f: 0.1, gen(B) {
      scatter(B, 260, 1011, 60, (x, r) => { if (r() < 0.25) return; const w = 16 + (r() * 14 | 0); for (let y = 0; y < TH; y++) for (let q = -w - 6; q <= w + 6; q++) if (Math.abs(q) > w) B.s(x + q, y, Math.abs(q) > w + 4 ? '#2a0e08' : '#4a1a0c'); waterfall(B, x - w, 0, w * 2, TH - 26, 'lava'); });
      for (let x = B.x0; x < B.x1; x++) for (let y = 336; y < TH; y++) { const w = Math.sin((x + y) * 0.07) * 2; B.s(x, y, y < 338 + w ? '#fff0a0' : y < 344 + w ? '#ffb030' : '#e8601a'); }
      scatter(B, 70, 1012, 0, (x, r) => B.anim.push({ k: 'glint', x, y: 340 + r() * 16, w: 4 + r() * 8, c: '#fff4b0', ph: r() * 6 })); } },
    { f: 0.2, gen(B) {
      scatter(B, 320, 1021, 100, (x, r) => { knight(B, x, 336, 1 + r() * 0.25); banner(B, x + 70, 30 + r() * 30, 22, 80, ['#5a0c14', '#901822', '#c02a30'], '#e8a830'); });
      scatter(B, 90, 1022, 10, (x, r) => { if (r() < 0.5) return; const len = 30 + r() * 120; for (let y = 0; y < len; y += 4) { B.r(x - 1, y, 3, 3, '#1a0a08'); B.s(x, y + 1, '#6a4a3a'); } if (r() < 0.5) { B.r(x - 4, len, 9, 9, '#1a0a08'); B.r(x - 3, len + 1, 7, 7, '#3a2018'); } }); } },
    { f: 0.36, gen(B) {
      scatter(B, 240, 1031, 60, (x, r) => { const w = 18, top = 140 + r() * 40, BR = RU(['#140604', '#22100a', '#341a10', '#4a2614', '#6a3a1c']); for (let y = top; y < TH; y++) for (let q = -w; q <= w; q++) { const mortar = (y % 10 === 0) || (((q + w + (Math.floor(y / 10) % 2) * 9) % 18 + 18) % 18 === 0); B.s(x + q, y, mortar ? '#0a0302' : RD(BR, 2.2 - q / w * 1.2 + (h2(Math.floor((q + w + (Math.floor(y / 10) % 2) * 9) / 18) + (x | 0), y / 10 | 0) - 0.5) * 0.8, x + q, y)); } B.r(x - w - 4, top - 6, w * 2 + 8, 6, '#2a1208'); B.r(x - w - 4, top - 6, w * 2 + 8, 1, '#6a3a1c'); B.r(x - 9, top - 16, 18, 10, '#1a0a06'); B.r(x - 7, top - 14, 14, 6, '#3a1a0c'); flame(B, x, top - 15, 2); }); } },
  ],
};
// simple statue of a knight holding a spear
function knight(B, x, gy, s, C) {
  // a stone guardian lit from below by the lava: plinth, armoured body, round helm, shield and spear
  C = C || ['#1a0a06', '#341a10', '#523020', '#74482e', '#9a6640'];
  const R = (a, b, w, h, c) => B.r(Math.round(x + a * s), Math.round(gy + b * s), Math.ceil(w * s), Math.ceil(h * s), c);
  const E = (a, b, rx, ry, fn) => ell(B, x + a * s, gy + b * s, rx * s, ry * s, fn);
  R(-26, -14, 52, 14, C[1]); R(-26, -14, 52, 2, C[3]); R(-22, -20, 44, 6, C[2]); R(-22, -20, 44, 1, C[4]);
  R(-11, -64, 9, 44, C[2]); R(2, -64, 9, 44, C[1]); R(-11, -64, 3, 44, C[3]); R(-13, -24, 12, 5, C[2]); R(1, -24, 12, 5, C[1]);
  E(0, -88, 17, 28, (X, Y, dx) => B.s(X, Y, dx < -0.55 ? C[4] : dx < -0.1 ? C[3] : dx < 0.5 ? C[2] : C[1]));
  R(-12, -74, 24, 14, '#5a1010'); R(-12, -74, 24, 2, '#8a2018'); R(-2, -74, 4, 14, '#c8a040');
  E(-17, -108, 9, 7, (X, Y, dx, dy) => B.s(X, Y, dy < -0.3 ? C[4] : C[3])); E(17, -108, 9, 7, (X, Y, dx, dy) => B.s(X, Y, dy < -0.3 ? C[3] : C[2]));
  E(0, -128, 11, 13, (X, Y, dx, dy) => B.s(X, Y, dx < -0.4 ? C[4] : dx < 0.3 ? C[3] : C[2])); R(-8, -128, 16, 3, '#0a0302'); R(-1, -140, 2, 24, C[1]);
  R(-1, -152, 3, 12, '#8a2014'); R(-3, -148, 2, 6, '#c03020');
  E(-24, -82, 10, 16, (X, Y, dx, dy, d) => B.s(X, Y, d > 0.7 ? C[1] : dx < -0.2 ? C[4] : C[3])); E(-24, -82, 3, 5, (X, Y) => B.s(X, Y, '#c8a040'));
  R(22, -170, 3, 156, C[2]); R(22, -170, 1, 156, C[4]); for (let k = 0; k < 10; k++) R(23.5 - k * 0.5, -182 + k, k + 1, 1, k < 2 ? C[4] : C[3]);
  R(14, -96, 14, 8, C[3]); B.anim.push({ k: 'glow', x, y: gy - 40 * s, r: 60 * s, c: '#ff6a1a', a: 0.18, fl: 0.2, ph: x });
}
function line(B, x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; B.s(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), c); } }

// ---------- runtime: cache, draw, prefetch ----------
const SC = {};
function scene(w) {
  w = clamp(w | 0, 0, W.length - 1); if (SC[w]) return SC[w];
  const d = W[w];
  return SC[w] = { w, d, weather: d.weather, vf: d.vf, top: d.sky.stops[0][1], layers: d.layers.map(L => ({ f: L.f, gen: L.gen, segs: new Map(), raise: L.raise != null ? L.raise : L.f <= 0.035 ? 0 : L.f < 0.1 ? 24 : L.f < 0.2 ? 44 : 62 })), skyC: null, skyW: 0 };
}
function sky(sc, w) {
  if (sc.skyW === w && sc.skyC) return sc.skyC;
  const S = SB(0, w, TH), st = sc.d.sky.stops, R = RU(st.map(s => s[1]));
  for (let y = 0; y < TH; y++) { let i = 0; while (i < st.length - 2 && y > st[i + 1][0]) i++; const t = clamp((y - st[i][0]) / (st[i + 1][0] - st[i][0]), 0, 1); for (let x = 0; x < w; x++) S.u[y * w + x] = dp(R, i + t, x, y, 3); }
  sc.d.sky.paint(S, w); sc.skyC = S.cv(); sc.skyW = w; return sc.skyC;
}
function seg(L, k) {
  let s = L.segs.get(k);
  if (!s) { const B = SB(k * SEG, SEG, TH); try { L.gen(B); } catch (e) { console.warn('bg', e); } s = { c: B.cv(), anim: B.anim }; L.segs.set(k, s); if (L.segs.size > 20) { let far = null, fd = -1; for (const kk of L.segs.keys()) { const d = Math.abs(kk - k); if (d > fd) { fd = d; far = kk; } } L.segs.delete(far); } }
  return s;
}
const GLOW = {};
function glowSprite(c, r) { r = Math.max(4, Math.round(r / 2) * 2); const key = c + r; if (GLOW[key]) return GLOW[key]; const cv = mk(r * 2, r * 2), x = cv.getContext('2d'), [R_, G, B_] = rgb(c), g = x.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, `rgba(${R_},${G},${B_},1)`); g.addColorStop(0.4, `rgba(${R_},${G},${B_},0.35)`); g.addColorStop(1, `rgba(${R_},${G},${B_},0)`); x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2); return GLOW[key] = cv; }
function drawAnim(ctx, a, ox, oy, t, flash, GW) {
  const X = a.x + ox; if (X < -200 || X > GW + 200) return;
  if (a.k === 'fall') { const s = (t * a.sp) % 48; ctx.save(); ctx.beginPath(); ctx.rect(Math.round(X), a.y + oy, a.w, a.h); ctx.clip(); for (let yy = -48 + s; yy < a.h; yy += 48) ctx.drawImage(a.tex, Math.round(X), Math.round(a.y + oy + yy)); ctx.restore(); }
  else if (a.k === 'glow') { const g = glowSprite(a.c, a.r), al = a.a * (1 - a.fl + a.fl * Math.sin(t * 3 + a.ph) * Math.sin(t * 7.3 + a.ph * 2)); if (al <= 0) return; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, al); ctx.drawImage(g, Math.round(X - g.width / 2), Math.round(a.y + oy - g.height / 2)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  else if (a.k === 'flame') { const f = Math.floor(t * 10 + a.ph) % 3, s = a.s, x0 = Math.round(X), y0 = Math.round(a.y + oy), P = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x0 + Math.round(dx * s), y0 + Math.round(dy * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))); };
    P(-3, -4, 6, 4, '#e0501a'); P(-2 + (f === 1 ? 1 : 0), -8, 4, 5, '#ff8a2a'); P(-1 + (f === 2 ? -1 : 0), -11 + (f === 0 ? 1 : 0), 2, 4, '#ffd060'); P(-1, -5, 2, 3, '#fff4b0'); if (f === 2) P(1, -13, 1, 2, '#ffb040'); }
  else if (a.k === 'glint') { const v = Math.sin(t * 2.2 + a.ph); if (v > 0.55) { ctx.globalAlpha = (v - 0.55) * 2; ctx.fillStyle = a.c; ctx.fillRect(Math.round(X), Math.round(a.y + oy), Math.round(a.w), 1); ctx.globalAlpha = 1; } }
  else if (a.k === 'bolt') { if (flash > 0.08 && ((a.ph * 10) | 0) % 2 === (Math.floor(t * 0.37) % 2)) { ctx.globalAlpha = Math.min(1, flash * 3); for (let i = 0; i + 1 < a.pts.length; i++) { const [x0, y0] = a.pts[i], [x1, y1] = a.pts[i + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let k = 0; k <= n; k++) { const px = Math.round(x0 + (x1 - x0) * k / n + ox), py = Math.round(y0 + (y1 - y0) * k / n + oy); ctx.fillStyle = '#ffffff'; ctx.fillRect(px, py, 2, 1); ctx.fillStyle = '#b8c8ff'; ctx.fillRect(px - 1, py, 1, 1); ctx.fillRect(px + 2, py, 1, 1); } } ctx.globalAlpha = 1; } }
}
let budgetUsed = 0;
function draw(ctx, sc, ccx, lift, GW, t, flash, lowq) {
  ctx.drawImage(sky(sc, GW), 0, 0);
  const t0 = performance.now(); let pref = null;
  for (const L of sc.layers) {
    // layers sit a little higher than their 360px canvas so their ground line meets the level's floor;
    // the strip this opens at the bottom is filled by stretching each segment's last row
    const off = Math.round(ccx * L.f - GW / 2), oy = Math.round(lift * L.f) - L.raise, k0 = Math.floor(off / SEG), k1 = Math.floor((off + GW) / SEG);
    for (let k = k0; k <= k1; k++) { const c = seg(L, k).c; ctx.drawImage(c, k * SEG - off, oy); if (oy + TH < TH) ctx.drawImage(c, 0, TH - 1, SEG, 1, k * SEG - off, oy + TH, SEG, TH - (oy + TH) + 1); }
    for (let k = k0; k <= k1; k++) for (const a of seg(L, k).anim) if (!(lowq && a.k === 'glow')) drawAnim(ctx, a, -off, oy, t, flash, GW);
    if (!pref) for (const k of [k1 + 1, k0 - 1]) if (!L.segs.has(k)) { pref = [L, k]; break; }
  }
  // build one upcoming segment per frame when there is time to spare
  if (pref && performance.now() - t0 < 6) seg(pref[0], pref[1]);
}
// generate everything a level will show, up front (called when a level starts)
function prewarm(sc, ccx0, ccx1, GW, ms) {
  const t0 = performance.now();
  for (const L of sc.layers) { const k0 = Math.floor((ccx0 * L.f - GW / 2) / SEG), k1 = Math.floor((ccx1 * L.f + GW / 2) / SEG); for (let k = k0; k <= k1; k++) { if (performance.now() - t0 > (ms || 400)) return; seg(L, k); } }
}
window.HPBG = { scene, draw, prewarm, SEG, TH, worlds: W, _gen(w, li, ox) { const B = SB(ox, SEG, TH); W[w].layers[li].gen(B); return B.u; } };
})();
