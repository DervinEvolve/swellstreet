// Procedural data textures: an ocean surface patch from an inverse FFT of a wind-wave spectrum, and tileable 3D noise.
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function fft1(re, im, off, stride, n, cos, sin, rev, tr, ti) {
  for (let i = 0; i < n; i++) { const j = off + rev[i] * stride; tr[i] = re[j]; ti[i] = im[j]; }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, st = n / len;
    for (let i = 0; i < n; i += len) for (let j = 0, k = 0; j < h; j++, k += st) {
      const a = i + j, b = a + h, c = cos[k], s = sin[k], xr = tr[b] * c - ti[b] * s, xi = tr[b] * s + ti[b] * c;
      tr[b] = tr[a] - xr; ti[b] = ti[a] - xi; tr[a] += xr; ti[a] += xi;
    }
  }
  for (let i = 0; i < n; i++) { const j = off + i * stride; re[j] = tr[i]; im[j] = ti[i]; }
}
function ifft2(re, im, n) {
  const cos = new Float32Array(n / 2), sin = new Float32Array(n / 2), rev = new Uint16Array(n), bits = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); rev[i] = r; }
  const tr = new Float32Array(n), ti = new Float32Array(n);
  for (let y = 0; y < n; y++) fft1(re, im, y * n, 1, n, cos, sin, rev, tr, ti);
  for (let x = 0; x < n; x++) fft1(re, im, x, n, n, cos, sin, rev, tr, ti);
}
// Returns RGBA float data: slope x, slope z, slope^2, height; tile side = 1, slopes are scale free.
export function oceanPatch(n = 512, seed = 7) {
  const rnd = mulberry(seed), g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2831853 * rnd());
  const hr = new Float32Array(n * n), hi = new Float32Array(n * n), dr = new Float32Array(n * n), di = new Float32Array(n * n);
  const wx = 0.35, wz = -0.937;                         // dominant chop direction: offshore, slightly cross
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const kx = i <= n / 2 ? i : i - n, kz = j <= n / 2 ? j : j - n, k2 = kx * kx + kz * kz;
    if (k2 === 0 || kx === n / 2 || kz === n / 2) continue;
    const k = Math.sqrt(k2), c = (kx * wx + kz * wz) / k;
    const dir = 0.30 + 0.70 * c * c * (c > 0 ? 1 : 0.35);
    // equilibrium range k^-4 (scale free), softened at the largest and smallest scales
    const amp = Math.pow(k, -2.0) * Math.sqrt(dir) * Math.exp(-Math.pow(2.6 / k, 2)) * Math.exp(-Math.pow(k / (n * 0.33), 2));
    const a = g() * amp, b = g() * amp, id = j * n + i;
    hr[id] = a; hi[id] = b;
  }
  // displacement spectrum D = i k/|k| h, packed as Dx + i Dz
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const kx = i <= n / 2 ? i : i - n, kz = j <= n / 2 ? j : j - n, k = Math.hypot(kx, kz) || 1, id = j * n + i;
    // make h hermitian by averaging with its mirror
    const m = ((n - j) % n) * n + (n - i) % n; if (m < id) continue;
    const ar = (hr[id] + hr[m]) / 2, ai = (hi[id] - hi[m]) / 2; hr[id] = ar; hi[id] = ai; hr[m] = ar; hi[m] = -ai;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const kx = i <= n / 2 ? i : i - n, kz = j <= n / 2 ? j : j - n, k = Math.hypot(kx, kz) || 1, id = j * n + i;
    const xr = -hi[id] * kx / k, xi = hr[id] * kx / k, zr = -hi[id] * kz / k, zi = hr[id] * kz / k;
    dr[id] = xr - zi; di[id] = xi + zr;
  }
  ifft2(hr, hi, n); ifft2(dr, di, n);
  let v = 0; for (let i = 0; i < n * n; i++) v += hr[i] * hr[i]; v = 1 / Math.sqrt(v / (n * n));
  for (let i = 0; i < n * n; i++) { hr[i] *= v; dr[i] *= v; di[i] *= v; }
  // rms height as a fraction of tile side, chosen for natural steepness
  const S = 0.0065, ch = 1.15, M = n - 1, H = new Float32Array(n * n);
  const samp = (f, x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, a = i & M, b = j & M, c = (i + 1) & M, d = (j + 1) & M; return (f[b * n + a] * (1 - fx) + f[b * n + c] * fx) * (1 - fy) + (f[d * n + a] * (1 - fx) + f[d * n + c] * fx) * fy; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {   // horizontal displacement sharpens crests
    let x = i, y = j; const q = S * ch * n;
    for (let it = 0; it < 4; it++) { const u = samp(dr, x, y), w = samp(di, x, y); x = i - q * u; y = j - q * w; }
    H[j * n + i] = samp(hr, x, y) * S;
  }
  const o = new Float32Array(n * n * 4); let ss = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const id = j * n + i, sx = (H[j * n + ((i + 1) & M)] - H[j * n + ((i - 1) & M)]) * n / 2, sz = (H[((j + 1) & M) * n + i] - H[((j - 1) & M) * n + i]) * n / 2;
    o[id * 4] = sx; o[id * 4 + 1] = sz; o[id * 4 + 2] = sx * sx + sz * sz; o[id * 4 + 3] = H[id]; ss += sx * sx + sz * sz;
  }
  return { data: o, n, rmsSlope: Math.sqrt(ss / (n * n)), rmsHeight: S };
}
// RGBA8 tileable volume: R billowy fbm, G finer billows, B perlin fbm, A worley cells
export function noise3D(n = 64, seed = 3) {
  const hash = (x, y, z, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) + Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
  const o = new Uint8Array(n * n * n * 4), f = [0, 1, 2, 3].map(() => new Float32Array(n * n * n));
  const perlinOct = (p, s, out, w, billow) => {
    const G = new Float32Array(p * p * p * 3);
    for (let i = 0; i < p * p * p; i++) { const u = hash(i, 1, 2, s) * 2 - 1, t = hash(i, 5, 7, s) * 6.2831853, r = Math.sqrt(1 - u * u); G[i * 3] = r * Math.cos(t); G[i * 3 + 1] = r * Math.sin(t); G[i * 3 + 2] = u; }
    const st = p / n, fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    for (let z = 0, id = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, id++) {
      const X = x * st, Y = y * st, Z = z * st, i = X | 0, j = Y | 0, k = Z | 0, fx = X - i, fy = Y - j, fz = Z - k, u = fade(fx), v = fade(fy), q = fade(fz);
      const i1 = (i + 1) % p, j1 = (j + 1) % p, k1 = (k + 1) % p;
      const d = (a, b, c, dx, dy, dz) => { const g = (c * p + b) * p * 3 + a * 3; return G[g] * dx + G[g + 1] * dy + G[g + 2] * dz; };
      const a0 = d(i, j, k, fx, fy, fz), a1 = d(i1, j, k, fx - 1, fy, fz), a2 = d(i, j1, k, fx, fy - 1, fz), a3 = d(i1, j1, k, fx - 1, fy - 1, fz);
      const b0 = d(i, j, k1, fx, fy, fz - 1), b1 = d(i1, j, k1, fx - 1, fy, fz - 1), b2 = d(i, j1, k1, fx, fy - 1, fz - 1), b3 = d(i1, j1, k1, fx - 1, fy - 1, fz - 1);
      const A = (a0 + (a1 - a0) * u) + ((a2 + (a3 - a2) * u) - (a0 + (a1 - a0) * u)) * v, B = (b0 + (b1 - b0) * u) + ((b2 + (b3 - b2) * u) - (b0 + (b1 - b0) * u)) * v;
      const r = A + (B - A) * q; out[id] += w * (billow ? 1 - Math.abs(r) * 2.6 : r);
    }
  };
  perlinOct(4, seed, f[0], 1, true); perlinOct(8, seed + 1, f[0], 0.55, true); perlinOct(16, seed + 2, f[0], 0.28, true);
  perlinOct(12, seed + 4, f[1], 1, true); perlinOct(24, seed + 5, f[1], 0.5, true);
  perlinOct(4, seed + 7, f[2], 1); perlinOct(8, seed + 8, f[2], 0.5); perlinOct(16, seed + 9, f[2], 0.25);
  { const p = 7, st = p / n; const px = new Float32Array(p * p * p * 3); for (let i = 0; i < px.length; i++) px[i] = hash(i, 9, 4, seed);
    for (let z = 0, id = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, id++) {
      const X = x * st, Y = y * st, Z = z * st, i = X | 0, j = Y | 0, k = Z | 0; let m = 9;
      for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
        const I = i + a, J = j + b, K = k + c, g = (((K + p) % p) * p + (J + p) % p) * p * 3 + ((I + p) % p) * 3;
        const dx = I + px[g] - X, dy = J + px[g + 1] - Y, dz = K + px[g + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d;
      }
      f[3][id] = 1 - Math.sqrt(m);
    } }
  for (let c = 0; c < 4; c++) { let a = 1e9, b = -1e9; const q = f[c]; for (let i = 0; i < q.length; i++) { if (q[i] < a) a = q[i]; if (q[i] > b) b = q[i]; } for (let i = 0; i < q.length; i++) o[i * 4 + c] = 255 * (q[i] - a) / (b - a); }
  return { data: o, n };
}
