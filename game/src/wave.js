// The wave: a crest line driven by price, and a breaking phase that peels along it.
// World frame: x runs down the line, z toward shore, y up. The frame travels shoreward with the wave,
// so water streams through it at -C along z and climbs the face.
import { section, NU, IDX } from './profile.js';
export { NU, IDX };
export const NR = 192;               // rows of the section table, spaced finely around the curl
export const C = 11.5;               // wave speed, m/s
const K = 3;
export const rowOf = xi => (xi / (K + Math.abs(xi)) * 0.5 + 0.5) * (NR - 1);
const xiOf = r => { const t = (r / (NR - 1) - 0.5) * 2; return Math.max(-400, Math.min(400, K * t / Math.max(1e-3, 1 - Math.abs(t)))); };
// distance from the curl (in wave heights, + = ahead of it) -> breaking phase
const PH = [[-60, 5.2], [-16, 5.0], [-7, 4.2], [-3, 3.4], [-1.55, 2.8], [-0.75, 2.35], [0, 2.0], [0.62, 1.7], [1.25, 1.4], [1.9, 1.1], [2.6, 0.9], [4.2, 0.55], [8, 0.2], [16, 0.08], [60, 0.05]];
const PS = PH.map((p, i) => { const d = j => (PH[j + 1][1] - PH[j][1]) / (PH[j + 1][0] - PH[j][0]); if (i === 0) return d(0); if (i === PH.length - 1) return d(i - 1); const a = d(i - 1), b = d(i); return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
export function phase(xi) {
  if (xi <= PH[0][0]) return PH[0][1]; const n = PH.length - 1; if (xi >= PH[n][0]) return PH[n][1];
  let i = 0; while (xi > PH[i + 1][0]) i++;
  const h = PH[i + 1][0] - PH[i][0], t = (xi - PH[i][0]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * PH[i][1] + (t3 - 2 * t2 + t) * h * PS[i] + (-2 * t3 + 3 * t2) * PH[i + 1][1] + (t3 - t2) * h * PS[i + 1];
}
const cache = {};
// A: Z, Y, dZ/dxi, dY/dxi   B: tangent dz, dy (along increasing column), flow coordinate, arc length from trough
export function buildShape() {
  if (cache.A) return cache;
  const A = new Float32Array(NU * NR * 4), B = new Float32Array(NU * NR * 4);
  for (let r = 0; r < NR; r++) {
    const xi = xiOf(r), e = 0.02 * (1 + Math.abs(xi) * 0.3), s = section(phase(xi)), p = section(phase(xi + e)), m = section(phase(xi - e));
    const arc = new Float64Array(NU);
    for (let j = 1; j < NU; j++) arc[j] = arc[j - 1] + Math.hypot(s[j][0] - s[j - 1][0], s[j][1] - s[j - 1][1]);
    const a0 = arc[IDX.trough];
    for (let j = 0; j < NU; j++) {
      const i = (r * NU + j) * 4, j0 = Math.max(0, j - 1), j1 = Math.min(NU - 1, j + 1);
      A[i] = s[j][0]; A[i + 1] = s[j][1]; A[i + 2] = (p[j][0] - m[j][0]) / (2 * e); A[i + 3] = (p[j][1] - m[j][1]) / (2 * e);
      // centred tangent, weighted by segment length so uneven spacing does not kink normals
      let tz = 0, ty = 0; const L0 = arc[j] - arc[j0], L1 = arc[j1] - arc[j];
      if (L0 > 1e-7) { const w = 1 / L0; tz += (s[j][0] - s[j0][0]) / L0 * Math.min(w, 1e6); ty += (s[j][1] - s[j0][1]) / L0 * Math.min(w, 1e6); }
      if (L1 > 1e-7) { const w = 1 / L1; tz += (s[j1][0] - s[j][0]) / L1 * Math.min(w, 1e6); ty += (s[j1][1] - s[j][1]) / L1 * Math.min(w, 1e6); }
      const l = Math.hypot(tz, ty) || 1; B[i] = tz / l; B[i + 1] = ty / l;
      B[i + 2] = j <= IDX.trough ? s[j][0] : s[IDX.trough][0] - (arc[j] - a0);
      B[i + 3] = arc[j] - a0;
    }
    // where the lip has not formed its columns share one point: give them all one direction, or the mesh cracks there
    for (let j = 0; j < NU - 1; j++) {
      if (arc[j + 1] - arc[j] > 2e-5) continue; let e = j + 1; while (e < NU - 1 && arc[e + 1] - arc[e] <= 2e-5) e++;
      const p = Math.max(0, j - 1), n = Math.min(NU - 1, e + 1), dir = (a, b) => { const z = s[b][0] - s[a][0], y = s[b][1] - s[a][1], l = Math.hypot(z, y) || 1; return [z / l, y / l]; }, u = dir(p, j), v = dir(e, n), tz = u[0] + v[0], ty = u[1] + v[1], l = Math.hypot(tz, ty) || 1;
      for (let k = j; k <= e; k++) { B[(r * NU + k) * 4] = tz / l; B[(r * NU + k) * 4 + 1] = ty / l; } j = e;
    }
  }
  cache.A = A; cache.B = B; cache.xi = Float64Array.from({ length: NR }, (_, r) => xiOf(r));
  return cache;
}
// C: water path toward the sun (straight ray, and refracted ray), sky visibility, curvature.   Depends on sun direction.
export function buildLight(sun) {
  const { A, B } = buildShape(), O = new Float32Array(NU * NR * 4);
  const pick = []; for (let j = 40; j < NU; j += (j < IDX.trough ? 6 : j < IDX.crest ? 3 : j < IDX.crest + 40 ? 4 : 8)) pick.push(j); pick.push(NU - 1);
  const n = pick.length, X = new Float64Array(n), Y = new Float64Array(n);
  const hyz = Math.hypot(sun[1], sun[2]);
  const air = [sun[2] / hyz, sun[1] / hyz];                      // 2D direction toward the sun (z, y)
  // refraction through the sloping back of the wave steepens the ray
  const el = Math.atan2(sun[1], Math.abs(sun[2])), tilt = 0.42, inc = Math.PI / 2 - el - tilt, ew = Math.PI / 2 - (Math.asin(Math.sin(Math.max(inc, 0.05)) / 1.333) + tilt);
  const wat = [Math.sign(sun[2] || -1) * Math.cos(ew), Math.sin(ew)];
  const dirs = []; for (let a = 0; a < 9; a++) { const t = Math.PI * (a + 0.5) / 9; dirs.push([Math.cos(t), Math.sin(t)]); }
  const inside = (oz, oy, dz, dy) => {                            // total length of the ray that is under water
    const ts = []; for (let k = 0; k < n - 1; k++) {
      const az = X[k] - oz, ay = Y[k] - oy, ez = X[k + 1] - X[k], ey = Y[k + 1] - Y[k], den = dz * ey - dy * ez; if (Math.abs(den) < 1e-9) continue;
      const t = (az * ey - ay * ez) / den, u = (az * dy - ay * dz) / den; if (t > 1e-3 && u >= 0 && u < 1) ts.push(t);
    }
    return ts;
  };
  for (let r = 0; r < NR; r++) {
    for (let k = 0; k < n; k++) { const i = (r * NU + pick[k]) * 4; X[k] = A[i]; Y[k] = A[i + 1]; }
    const cols = []; for (let j = 0; j < NU; j += (j < 40 ? 10 : j < IDX.trough ? 4 : j < IDX.crest + 6 ? 2 : j < IDX.crest + 40 ? 6 : 14)) cols.push(j); if (cols[cols.length - 1] !== NU - 1) cols.push(NU - 1);
    const val = cols.map(j => {
      const i = (r * NU + j) * 4, z = A[i], y = A[i + 1], i0 = (r * NU + Math.max(0, j - 1)) * 4, i1 = (r * NU + Math.min(NU - 1, j + 1)) * 4;
      let tz = A[i1] - A[i0], ty = A[i1 + 1] - A[i0 + 1]; const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l;
      const nz = ty, ny = -tz;                                    // outward normal in (z, y)
      const len = (d) => { const below = d[0] * nz + d[1] * ny < 0; const s = below ? -1 : 1, ts = inside(z + nz * 0.004 * s, y + ny * 0.004 * s, d[0], d[1]).sort((a, b) => a - b); let L = 0, w = below, p = 0; for (const t of ts) { if (w) L += t - p; p = t; w = !w; } return L; };
      let ao = 1; if (Math.abs(z) < 5 && j < IDX.crest + 4) { let s = 0, q = 0; for (const d of dirs) { const c = d[0] * nz + d[1] * ny; if (c <= 0) continue; q += c; if (!inside(z + nz * 0.01, y + ny * 0.01, d[0], d[1]).length) s += c; } ao = q > 0 ? s / Math.max(q, 1.2) : 0; ao = Math.min(1, ao); }
      return [Math.min(9, len(air)), Math.min(9, len(wat)), ao];
    });
    for (let c = 0; c < cols.length - 1; c++) for (let j = cols[c]; j <= cols[c + 1]; j++) { const t = (j - cols[c]) / (cols[c + 1] - cols[c]), i = (r * NU + j) * 4; for (let q = 0; q < 3; q++) O[i + q] = val[c][q] + (val[c + 1][q] - val[c][q]) * t; }
  }
  // the rounded tip is degenerate for ray casting: take it from its neighbours, by distance along the surface
  for (let r = 0; r < NR; r++) { const a = (r * NU + IDX.tipIn - 3) * 4, b = (r * NU + IDX.tipOut + 3) * 4; const s0 = B[a + 3], ds = B[b + 3] - s0 || 1; for (let j = IDX.tipIn - 2; j < IDX.tipOut + 3; j++) { const i = (r * NU + j) * 4, t = (B[i + 3] - s0) / ds; for (let q = 0; q < 3; q++) O[i + q] = O[a + q] + (O[b + q] - O[a + q]) * t; } }
  // light smoothing between rows hides ray-casting steps
  const T = O.slice(); for (let r = 1; r < NR - 1; r++) for (let i = r * NU * 4; i < (r + 1) * NU * 4; i++) O[i] = (T[i - NU * 4] + 2 * T[i] + T[i + NU * 4]) / 4;
  return O;
}
// small irregularity of the breaking line, mirrored exactly in the shaders
export const rag = x => 0.075 * Math.sin(x * 0.21 + 1.3) + 0.05 * Math.sin(x * 0.47 + 4.1) + 0.03 * Math.sin(x * 0.93 + 0.7);
export const HN = 8192;              // crest-height samples, 1 m apart
export class WaveModel {
  constructor() {
    this.shape = buildShape();
    this.H = new Float32Array(HN * 2); this.x0 = -700; this.xc = 0; this.Hc = 14; this.H.fill(0); for (let i = 0; i < HN; i++) this.H[i * 2] = 14;
  }
  setHeights(fn) { for (let i = 0; i < HN; i++) this.H[i * 2] = fn(this.x0 + i); this.derive(0, HN); }
  derive(a, b) { const H = this.H; for (let i = Math.max(1, a); i < Math.min(HN - 1, b); i++) H[i * 2 + 1] = (H[i * 2 + 2] - H[i * 2 - 2]) / 2; }
  h(x) { const s = Math.min(Math.max(x - this.x0, 1), HN - 3), i = s | 0, f = s - i; return this.H[i * 2] * (1 - f) + this.H[i * 2 + 2] * f; }
  dh(x) { const s = Math.min(Math.max(x - this.x0, 1), HN - 3), i = s | 0, f = s - i; return this.H[i * 2 + 1] * (1 - f) + this.H[i * 2 + 3] * f; }
  xi(x) { return (x - this.xc) / this.Hc + rag(x); }
  // point on the surface at column j (may be fractional) and position x; returns position + frame
  at(x, j, out = {}) {
    const { A, B } = this.shape, r = Math.min(Math.max(rowOf(this.xi(x)), 0), NR - 1.001), r0 = r | 0, fr = r - r0, j0 = Math.min(Math.max(j | 0, 0), NU - 2), fj = j - j0;
    const g = (T, c) => { const a = (r0 * NU + j0) * 4 + c, b = a + NU * 4; return (T[a] * (1 - fj) + T[a + 4] * fj) * (1 - fr) + (T[b] * (1 - fj) + T[b + 4] * fj) * fr; };
    const ix = 1 / this.Hc + 0.01575 * Math.cos(x * 0.21 + 1.3) + 0.0235 * Math.cos(x * 0.47 + 4.1) + 0.0279 * Math.cos(x * 0.93 + 0.7);
    const H = this.h(x), dH = this.dh(x), Z = g(A, 0), Y = g(A, 1), Zx = g(A, 2) * ix, Yx = g(A, 3) * ix;
    let tz = g(B, 0), ty = g(B, 1); const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l;
    const Tx = [1, dH * Y + H * Yx, dH * Z + H * Zx], nx = Tx[1] * tz - Tx[2] * ty, ny = -tz, nz = ty, nl = Math.hypot(nx, ny, nz);
    out.p = [x, H * Y, H * Z]; out.ta = [0, ty, tz]; out.tx = Tx; out.n = [nx / nl, ny / nl, nz / nl]; out.H = H; out.arc = g(B, 3) * H; out.r = r;
    return out;
  }
  // column whose arc length from the trough is `a` metres, at position x (monotone search)
  colAt(x, a) {
    const { B } = this.shape, r = Math.min(Math.max(rowOf(this.xi(x)), 0), NR - 1.001), r0 = r | 0, fr = r - r0, H = this.h(x), t = a / H;
    let lo = 0, hi = IDX.tipIn; const f = j => B[(r0 * NU + j) * 4 + 3] * (1 - fr) + B[((r0 + 1) * NU + j) * 4 + 3] * fr;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (f(m) <= t) lo = m; else hi = m; }
    const a0 = f(lo), a1 = f(hi); return lo + Math.min(1, Math.max(0, (t - a0) / Math.max(1e-6, a1 - a0)));
  }
  faceLen(x) { const { B } = this.shape, r = Math.min(Math.max(rowOf(this.xi(x)), 0), NR - 1.001), r0 = r | 0, fr = r - r0; return this.h(x) * (B[(r0 * NU + IDX.root) * 4 + 3] * (1 - fr) + B[((r0 + 1) * NU + IDX.root) * 4 + 3] * fr); }
  crestY(xi) { const { A } = this.shape, r = Math.min(Math.max(rowOf(xi), 0), NR - 1.001), r0 = r | 0, fr = r - r0; return A[(r0 * NU + IDX.crest) * 4 + 1] * (1 - fr) + A[((r0 + 1) * NU + IDX.crest) * 4 + 1] * fr; }
}
// Upper envelope of the section as a height field: rows as above, columns z/H from -4 to 4. Used by spray, camera and shadows.
export const NE = 160;
export function buildEnvelope() {
  if (cache.E) return cache.E;
  const { A } = buildShape(), E = new Float32Array(NE * NR);
  for (let r = 0; r < NR; r++) {
    const row = E.subarray(r * NE, (r + 1) * NE).fill(-9);
    for (let j = 0; j < NU - 1; j++) {
      const a = (r * NU + j) * 4, b = a + 4; let z0 = (A[a] + 4) / 8 * (NE - 1), z1 = (A[b] + 4) / 8 * (NE - 1), y0 = A[a + 1], y1 = A[b + 1]; if (z0 > z1) { [z0, z1, y0, y1] = [z1, z0, y1, y0]; }
      for (let c = Math.max(0, Math.ceil(z0)); c <= Math.min(NE - 1, Math.floor(z1)); c++) { const t = z1 - z0 > 1e-9 ? (c - z0) / (z1 - z0) : 0, y = y0 + (y1 - y0) * t; if (y > row[c]) row[c] = y; }
    }
    for (let c = 0; c < NE; c++) if (row[c] < -8) row[c] = c ? row[c - 1] : 0;
  }
  return cache.E = E;
}
