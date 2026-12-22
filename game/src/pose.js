// Riding style: turns the state of the ride into body targets, then lets springs carry the weight.
import { V3 } from './gl.js'; import { M3 } from './surfer.js';
const { add, mul, mix } = V3;
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], rad = d => d * Math.PI / 180, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// yaw 0 = facing the wave (-z), + = toward the nose; pitch + = folding forward; roll + = leaning to the nose
const face = (yaw, pitch, roll) => M3.mul(M3.axis(Y, Math.PI - rad(yaw)), M3.mul(M3.axis(Z, rad(roll)), M3.axis(X, rad(pitch))));
const foot = (yaw, pitch = 0) => M3.mul(M3.axis(Y, Math.PI - rad(yaw)), M3.axis(X, rad(pitch)));
const K = {   // px,py,pz pelvis · pelvis yaw,pitch,roll · chest yaw,pitch,roll · head yaw,pitch · right (front) hand · left (back) hand
  trim: [-0.02, 0.660, 0.12, 24, 20, 0, 46, 34, 4, 84, 4, 0.92, 0.98, -0.34, -0.70, 1.14, 0.16],
  stand: [-0.03, 0.78, 0.07, 26, 12, 0, 46, 20, 2, 82, 4, 0.80, 1.00, -0.30, -0.60, 1.10, 0.18],
  bottom: [0.03, 0.550, 0.00, 36, 28, 8, 62, 42, 14, 72, -18, 1.00, 0.72, -0.50, -0.66, 1.30, 0.30],     // driving up into the face
  top: [-0.10, 0.70, 0.14, 8, 18, -10, 78, 24, -12, 104, 8, 0.62, 1.10, 0.50, -0.72, 1.36, -0.24],        // snapping back down
  tube: [-0.03, 0.44, 0.14, 26, 32, 0, 48, 56, 6, 86, -30, 0.86, 0.66, -0.26, -0.46, 0.86, -0.66],
  drop: [-0.12, 0.60, 0.14, 30, 20, -6, 52, 32, -4, 78, 12, 0.78, 1.22, -0.22, -0.66, 1.36, 0.22],
  air: [-0.03, 0.47, 0.13, 24, 28, 0, 50, 48, 4, 78, 14, 0.42, 0.20, 0.30, -0.70, 1.26, 0.10],
};
export class Rider {
  constructor(surfer) { this.s = surfer; this.v = K.trim.slice(); this.d = K.trim.map(() => 0); this.t = 0; }
  reset() { this.v = K.drop.slice(); this.d = K.drop.map(() => 0); }
  update(q, dt) {      // q: {carve -1..1 (+ up the face), crouch, tube, drop, air, speed 0..1, bump, look}
    this.t += dt; const tgt = new Array(17).fill(0); let w = 0; const mixIn = (k, a) => { if (a <= 0) return; w += a; for (let i = 0; i < 17; i++) tgt[i] += K[k][i] * a; };
    const up = cl(q.carve), dn = cl(-q.carve), rest = cl(1 - Math.max(up, dn, q.tube, q.air, q.drop)); mixIn('trim', rest * q.speed + 0.001); mixIn('stand', rest * (1 - q.speed)); const f = 1 - Math.max(q.tube, q.air); mixIn('bottom', up * f); mixIn('top', dn * f * (1 - q.drop)); mixIn('drop', q.drop * f); mixIn('tube', q.tube); mixIn('air', q.air);
    for (let i = 0; i < 17; i++) tgt[i] /= w;
    tgt[1] -= 0.16 * (q.crouch || 0) + (q.bump || 0) * 0.05;
    const n = (a, b) => Math.sin(this.t * a + b) * 0.6 + Math.sin(this.t * a * 2.17 + b * 1.7) * 0.4, j = 0.5 + 0.5 * q.speed;
    tgt[1] += n(5.1, 0) * 0.012 * j; tgt[12] += n(3.3, 1) * 0.045 * j; tgt[11] += n(2.7, 5) * 0.03; tgt[15] += n(3.7, 2) * 0.055 * j; tgt[16] += n(2.9, 4) * 0.05; tgt[8] += n(2.3, 3) * 2.5 * j; tgt[7] += n(4.1, 7) * 1.6 * j;
    if (q.flail) { const a = this.t * 7; tgt[11] += Math.sin(a) * 0.5; tgt[12] += Math.cos(a * 1.3) * 0.6 + 0.3; tgt[14] += Math.cos(a * 0.9) * 0.5; tgt[15] += Math.sin(a * 1.2) * 0.6 + 0.2; tgt[7] += Math.sin(a * 0.6) * 30; tgt[1] += 0.15; }
    const st = [95, 95, 95, 70, 80, 70, 60, 70, 60, 60, 60, 42, 42, 42, 34, 34, 34];
    const sub = Math.max(1, Math.ceil(dt / 0.012)), h = dt / sub; for (let s = 0; s < sub; s++) for (let i = 0; i < 17; i++) { this.d[i] += ((tgt[i] - this.v[i]) * st[i] - this.d[i] * 2 * Math.sqrt(st[i]) * (i > 10 ? 0.62 : 0.85)) * h; this.v[i] += this.d[i] * h; }
    const v = this.v, deck = x => 0.035 + 0.175 * Math.pow(Math.max(0, (x / 2.62 + 0.46 - 0.42) / 0.58), 2.1) + 0.06 * Math.pow(Math.max(0, (0.36 - x / 2.62 - 0.46) / 0.36), 2);
    const fx = [0.36, -0.46];
    this.s.solve({
      pelvis: [v[0], v[1] + 0.10, v[2]], Rp: face(v[3], v[4], v[5]), Rc: face(v[6], v[7], v[8]), Rh: face(v[9], v[10], v[8] * 0.3),
      handR: [v[11], v[12], v[13]], elR: [0.10, -0.60, 0.80], handL: [v[14], v[15], v[16]], elL: [-0.30, -0.70, 0.60], shR: 0.10, shL: 0.16,
      footR: [fx[0], deck(fx[0]) + 0.082, 0.035], footL: [fx[1], deck(fx[1]) + 0.086, 0.045], RfR: foot(38), RfL: foot(4), knR: [0.50, 0.35, -0.85], knL: [0.30, 0.35, -0.95],
    });
  }
}
