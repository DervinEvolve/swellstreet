// Cross-section of a plunging wave, normalised by wave height, as a function of breaking phase.
// phase 0 = open green wall, 1 = about to throw, 2 = lip touches down, 3+ = whitewater bore.
// The thrown lip is a ballistic parabola (free fall from the crest), which is what a real plunging jet follows.

const V = 0.6;                       // lip launch speed in units of sqrt(gH)
function para(tau) {                 // tip position and end tangent of the lip after `tau`
  return { P: [V * tau, 1 - 0.5 * tau * tau], tP: [V * tau, -tau * tau], mC: V * tau };
}
const L = [0.62, 1.06, 1.42].map(para);
// phase, crest height, back width, mC, tip P, tangent tP, tip-return tangent tQ, tip thickness, root R, tR, back wall B, tB, trough T, tT
const KEYS = [
  [0.0, 1.00, 1.95, 0.36, [0.30, 0.885], [0.27, -0.16], [0.20, -0.1185], 0.000, [0.50, 0.755], [0.20, -0.150], [0.86, 0.45], [0.36, -0.29], [1.98, -0.05], [0.95, 0]],
  [0.5, 1.00, 1.75, 0.25, [0.20, 0.910], [0.16, -0.18], [0.115, -0.129], 0.000, [0.325, 0.75], [0.12, -0.200], [0.54, 0.45], [0.23, -0.37], [1.52, -0.06], [0.92, 0]],
  [0.85, 1.00, 1.60, 0.18, [0.145, 0.93], [0.08, -0.14], [0.057, -0.100], 0.000, [0.20, 0.78], [0.03, -0.200], [0.29, 0.48], [0.11, -0.42], [1.22, -0.07], [0.88, 0]],
  [1.1, 1.00, 1.50, 0.16, [0.165, 0.935], [0.10, -0.10], [-0.02, -0.08], 0.022, [0.10, 0.800], [-0.03, -0.150], [0.10, 0.52], [0.00, -0.43], [1.08, -0.08], [0.86, 0]],
  [1.4, 1.00, 1.42, L[0].mC, L[0].P, L[0].tP, [-0.24, 0.20], 0.030, [0.03, 0.855], [-0.20, -0.020], [-0.08, 0.52], [0, -0.45], [1.00, -0.08], [0.85, 0]],
  [1.7, 0.99, 1.38, L[1].mC, L[1].P, L[1].tP, [-0.42, 0.62], 0.030, [0.04, 0.835], [-0.28, 0.000], [-0.15, 0.50], [0, -0.46], [0.97, -0.08], [0.82, 0]],
  [2.0, 0.96, 1.38, L[2].mC, L[2].P, L[2].tP, [-0.50, 1.10], 0.030, [0.06, 0.790], [-0.34, 0.000], [-0.20, 0.46], [0, -0.46], [0.93, -0.07], [0.78, 0]],
  [2.35, 0.87, 1.45, 0.80, [1.00, -0.02], [0.55, -1.40], [-0.34, 0.70], 0.030, [0.20, 0.620], [-0.25, 0.000], [0.00, 0.36], [0, -0.35], [1.03, -0.05], [0.60, 0]],
  [2.8, 0.73, 1.60, 0.95, [1.22, -0.02], [0.25, -0.95], [-0.10, 0.20], 0.020, [0.98, 0.150], [-0.08, -0.020], [0.90, 0.06], [0, -0.06], [1.25, -0.03], [0.20, 0]],
  [3.4, 0.60, 1.85, 1.15, [1.42, -0.01], [0.20, -0.78], [-0.02, 0.01], 0.004, [1.39, 0.005], [-0.01, -0.005], [1.38, 0.00], [0.01, -0.005], [1.44, -0.01], [0.05, 0]],
  [4.2, 0.48, 2.25, 1.25, [1.62, 0.00], [0.42, -0.48], [0.01, -0.005], 0.000, [1.63, 0.00], [0.01, 0.000], [1.64, 0.00], [0.01, 0.000], [1.66, 0.00], [0.05, 0]],
  [5.2, 0.35, 2.80, 1.30, [1.90, 0.00], [0.80, -0.30], [0.01, 0.000], 0.000, [1.91, 0.00], [0.01, 0.000], [1.92, 0.00], [0.01, 0.000], [1.94, 0.00], [0.05, 0]],
];
const flat = KEYS.map(k => k.flat());
const NK = flat.length, NC = flat[0].length;
// monotone cubic slopes per component
const slope = flat.map(() => new Float64Array(NC));
for (let c = 1; c < NC; c++) {
  const d = [];
  for (let i = 0; i < NK - 1; i++) d.push((flat[i + 1][c] - flat[i][c]) / (flat[i + 1][0] - flat[i][0]));
  for (let i = 0; i < NK; i++) {
    if (i === 0) slope[i][c] = d[0]; else if (i === NK - 1) slope[i][c] = d[NK - 2];
    else slope[i][c] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  }
}
function keyAt(ph) {
  ph = Math.min(Math.max(ph, 0), flat[NK - 1][0]);
  let i = 0; while (i < NK - 2 && ph > flat[i + 1][0]) i++;
  const a = flat[i], b = flat[i + 1], h = b[0] - a[0], t = (ph - a[0]) / h, t2 = t * t, t3 = t2 * t, o = new Float64Array(NC);
  for (let c = 0; c < NC; c++) o[c] = (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * slope[i][c] + (-2 * t3 + 3 * t2) * b[c] + (t3 - t2) * h * slope[i + 1][c];
  return o;
}
function herm(p0, m0, p1, m1, t) {
  const t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2;
  return [a * p0[0] + b * m0[0] + c * p1[0] + d * m1[0], a * p0[1] + b * m0[1] + c * p1[1] + d * m1[1]];
}
// column layout along the section (front far -> trough -> face -> lip underside -> tip -> lip top -> crest -> back far)
export const SEG = { front: 84, lower: 46, upper: 30, under: 30, tip: 8, outer: 38, back: 64 };
export const NU = SEG.front + SEG.lower + SEG.upper + SEG.under + SEG.tip + SEG.outer + SEG.back;
export const IDX = {};
{ let i = 0; IDX.trough = i += SEG.front; IDX.wall = i += SEG.lower; IDX.root = i += SEG.upper; IDX.tipIn = i += SEG.under; IDX.tipOut = i += SEG.tip; IDX.crest = i += SEG.outer; }
const geo = (n, d0, g1, n1, g2) => { const r = [0]; let d = d0; for (let i = 1; i < n; i++) { r.push(r[i - 1] + d); d *= i < n1 ? g1 : g2; } return r; };
const FRONT = geo(SEG.front + 1, 0.030, 1.043, 62, 1.34), BACK = geo(SEG.back + 1, 0.022, 1.066, 44, 1.42);

export function section(ph) {        // -> array of [z, y] of length NU
  const k = keyAt(ph), o = [];
  const hc = k[1], bw = k[2], C = [0, hc], mC = [k[3], 0], P = [k[4], k[5]], tP = [k[6], k[7]], tQ = [k[8], k[9]], wt = k[10],
    R = [k[11], k[12]], tR = [k[13], k[14]], B = [k[15], k[16]], tB = [k[17], k[18]], T = [k[19], k[20]], tT = [k[21], k[22]];
  // front flat: trough depression relaxing to sea level
  for (let i = SEG.front; i > 0; i--) { const s = FRONT[i], q = s / 0.9; o.push([T[0] + s, T[1] * (1 + q) * Math.exp(-q)]); }
  const kr = 1 + 0.55 * Math.min(Math.max(ph, 0), 1) * Math.max(0, 1 - Math.max(0, ph - 2.3) * 2);   // rounder bowl once the wave stands up
  for (let i = 0; i < SEG.lower; i++) o.push(herm(T, [-tT[0] * kr, -tT[1]], B, [-tB[0] * kr, -tB[1] * kr], i / SEG.lower));
  for (let i = 0; i < SEG.upper; i++) o.push(herm(B, [-tB[0], -tB[1]], R, [-tR[0], -tR[1]], i / SEG.upper));
  // underside of the lip, offset from the tip by its thickness
  const tl = Math.hypot(tP[0], tP[1]) || 1, n = [tP[1] / tl, -tP[0] / tl], Q = [P[0] + n[0] * wt, P[1] + n[1] * wt];
  const tQr = [-tQ[0], -tQ[1]], ts = 1.0;
  for (let i = 0; i < SEG.under; i++) o.push(herm(R, [-tR[0] * ts, -tR[1] * ts], Q, tQr, i / SEG.under));
  for (let i = 0; i < SEG.tip; i++) {            // rounded tip
    const a = i / SEG.tip, w = Math.sin(a * Math.PI) * wt * 0.5;
    o.push([Q[0] + (P[0] - Q[0]) * a + tP[0] / tl * w, Q[1] + (P[1] - Q[1]) * a + tP[1] / tl * w]);
  }
  for (let i = 0; i < SEG.outer; i++) o.push(herm(P, [-tP[0], -tP[1]], C, [-mC[0], 0], i / SEG.outer));
  for (let i = 0; i < SEG.back; i++) { const s = BACK[i], c = 1 / Math.cosh(s / bw); o.push([-s, hc * c * c]); }
  return o;
}
