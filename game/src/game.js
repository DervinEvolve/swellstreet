// Surf physics on the wave face, and what the market does to it.
import { V3 } from './gl.js'; import { C, IDX, NU } from './wave.js'; import { bet } from './market.js';
const { add, sub, mul, mad, dot, cross, norm, mix } = V3, G = 9.81, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const START = 10000;
export class Game {
  constructor(wave) { this.w = wave; this.ev = []; this.s = null; this.time = 0; this.flow = 0; this.chop = 0.75; this.state = 'idle'; this.easy = true; }
  setPatch(p) { // half-resolution heights, matching the mip level the vertex shader reads
    const n = p.n / 2, o = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (j * 2 * p.n + i * 2) * 4 + 3, r = p.n * 4; o[j * n + i] = (p.data[a] + p.data[a + 4] + p.data[a + r] + p.data[a + r + 4]) / 4; } this.ph = o; this.pn = n;
  }
  hs(u, v) { const n = this.pn, m = n - 1, x = u * n - 0.5, y = v * n - 0.5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, o = this.ph; return (o[(j & m) * n + (i & m)] * (1 - fx) + o[(j & m) * n + ((i + 1) & m)] * fx) * (1 - fy) + (o[((j + 1) & m) * n + (i & m)] * (1 - fx) + o[((j + 1) & m) * n + ((i + 1) & m)] * fx) * fy; }
  chopAt(x, W, q, lip) { if (!this.ph) return 0; return (this.hs(x / 64, W / 64) * 64 + this.hs(W / 23.7 + 0.31, x / 23.7 + 0.31) * 19) * this.chop * (1 + (0.55 - 1) * ss(-0.1, 0.6, q)) * (1 - 0.8 * lip); }
  // surface frame at (x, arc a) including the small waves
  surf(x, a, o = {}) {
    const w = this.w, j = w.colAt(x, a); w.at(x, j, o); const B = w.shape.B, r0 = o.r | 0, fr = o.r - r0, j0 = j | 0, fj = j - j0, g = c => { const i = (r0 * NU + j0) * 4 + c; return (B[i] * (1 - fj) + B[i + 4] * fj) * (1 - fr) + (B[i + NU * 4] * (1 - fj) + B[i + NU * 4 + 4] * fj) * fr; };
    o.j = j; o.W = g(2) * o.H + this.flow; o.q = a / o.H; o.ch = this.chopAt(x, o.W, o.q, 0); o.p = mad(o.p, o.n, o.ch); return o;
  }
  begin(ride, auto = false) {
    this.ride = ride; this.auto = auto; const x = -14, w = this.w; w.Hc = w.h(x - 20); w.xc = x - 3.4 * w.Hc;
    this.s = { x, a: w.faceLen(x) * 0.90, V: 5.5, psi: -0.55, om: 0, carve: 0, xi: 3, q: 0.9, tube: 0, tubeT: 0, tubeBest: 0, tubeTot: 0, air: null, airs: 0, crouch: 0, bump: 0, roll: 0, spin: 0, drop: 1, dig: 0, bet: 0, t: 0, dist: 0, top: 0 };
    this.eq = START; this.bonus = 0; this.style = { tube: 0, air: 0, turn: 0 }; this.lnP = ride.trend(0); this.swing = 0; this.swingEq = START; this.trick = 0; this.gap = 3; this.lag = 0; this.barrel = false; this.peel = 13; this.state = 'ride'; this.t0 = this.time; this.candle = 0; this.best = START; this.turnArm = 0; this.cause = null; this.wipe = null;
    this.emit('start');
  }
  emit(k, d) { this.ev.push({ k, ...d }); }
  autopilot() {  // follows the same line the guide draws on the water: high through rises, low through falls, clear of the lip
    const s = this.s, r = this.ride, want = r.path(s.x + 7) + 0.03 * Math.sin(this.time * 1.7);
    const e = want - s.q; let y = cl(e * 3.4 - s.psi * 0.55, -1, 1), x = 0; if (s.xi < 2.0) x = 1; else if (s.xi > 3.6) x = -0.5; if (s.xi < 1.6) y = cl((0.42 - s.q) * 3 - s.psi, -1, 1); return { x, y };
  }
  step(dt, input) {
    this.time += dt; this.flow += C * dt; const w = this.w, s = this.s; if (!s) return;
    if (this.state === 'ride') { const n = Math.max(1, Math.ceil(dt / 0.0085)); for (let i = 0; i < n && this.state === 'ride'; i++) this.sub(dt / n, this.auto ? this.autopilot() : input); }
    else if (this.state === 'wipe') this.wiped(dt);
    else if (this.state === 'done') this.kick(dt);
    if (this.state !== 'ride') { w.xc += this.peel * dt; w.Hc = damp(w.Hc, w.h(w.xc + 0.8 * w.Hc), 1.2, dt); }
  }
  sub(dt, inp) {
    const w = this.w, s = this.s, r = this.ride; s.t += dt;
    // ---- the curl: rallies slow it down, sell-offs make it run
    const slope = w.dh(w.xc + 1.4 * w.Hc), grow = 1 + 0.10 * ss(0, r.len, s.x); let vp = 13.2 * grow * (1 + cl(-slope * 0.85, -0.10, 0.26));
    if (s.xi > 4.2) vp *= 1 + Math.min(0.9, (s.xi - 4.2) * 0.16); if (s.xi < 0.7) vp *= 0.96; if (s.tubeT > 2.5) vp *= 1 + Math.min(0.2, (s.tubeT - 2.5) * 0.022) + 0.05 * Math.sin(s.tubeT * 1.9); if (s.t < 4) vp *= 0.86 + 0.035 * s.t;
    if (this.easy) {                             // the wave keeps you company: close and barrelling through the big drops, further back on the way up; only holding left lets it catch you
      const u = r.swing(s.x + 12); this.barrel = !!u.big && u.x1 - s.x > 30 && s.x - u.x0 < 118 &&      // a long slide does not mean an endless tube
         r.len - s.x > 75 && s.q < 0.5 && s.t > 7; this.lag = inp.x < -0.3 && !s.air ? this.lag + dt : Math.max(0, this.lag - dt * 1.5);
      let g = s.t < 7 ? 3 : this.barrel ? 0.66 : u.d < 0 ? 2.0 : 2.6; if (s.q > 0.55) g = Math.max(g, 2.0 + (s.q - 0.55)); g -= this.lag * 0.55; this.gap = damp(this.gap, g, this.barrel ? 1.7 : 1.2, dt);
      vp = cl(s.V * Math.cos(s.psi) + (s.xi - this.gap) * w.Hc * 0.6, 8, this.barrel ? 27 : 21);
    }
    this.peel = damp(this.peel, vp, this.easy ? 3 : 1.6, dt); w.xc += this.peel * dt; w.Hc = damp(w.Hc, w.h(w.xc + 0.8 * w.Hc), 1.2, dt);
    const xOld = s.x; s.xi = w.xi(s.x);
    if (s.air) this.fly(dt, inp); else this.glide(dt, inp);
    if (this.state !== 'ride') return;
    // ---- the market
    const lp = r.trend(s.x), d = lp - this.lnP; this.lnP = lp; s.bet = bet(s.q); if (s.x > 0) this.eq *= Math.exp(r.lev * s.bet * d);      // the higher you ride, the more of every price move your money feels
    const st = this.style, b = st.tube + st.air + st.turn; this.eq += b - this.bonus; this.trick += b - this.bonus; this.bonus = b; this.best = Math.max(this.best, this.eq);
    const k = r.si(s.x); if (k !== this.swing) { const w = r.sw[this.swing]; if (w && k > this.swing) this.emit('swing', { up: w.d > 0, gain: this.eq - this.swingEq - this.trick }); this.swing = k; this.swingEq = this.eq; this.trick = 0; }
    const c = Math.floor(r.idx(s.x)); if (c !== this.candle && s.x > 0) { this.candle = c; this.emit('candle', { i: c, up: c > 0 && r.p[c] >= r.p[c - 1], n: r.norm(r.p[c]) }); }
    s.dist += s.x - xOld;
    if (s.x >= r.len + 6) { this.state = 'done'; this.barrel = false; this.kt = 0; this.emit('done'); }
  }
  glide(dt, inp) {
    const w = this.w, s = this.s, Lf = w.faceLen(s.x); if (s.Lf && s.a > 0) s.a *= Lf / s.Lf; s.Lf = Lf;      // let go and you keep your place on the face as the wave grows or shrinks
    const f = this.f = this.surf(s.x, s.a, this.f || {}), sin = Math.max(0, f.ta[1]); s.q = s.a / Lf; s.crestY = f.H;
    let iy = inp.y, ix = inp.x; if (s.drop > 0) { s.drop = Math.max(0, s.drop - dt / 1.5); if (!this.auto) iy = Math.min(iy, 0) * 0.4 + (s.q > 0.42 ? -1 : -0.1); }
    if (this.easy && !this.auto) { if (iy > 0) iy *= 1 - ss(0.70, 0.80, s.q); else iy *= ss(0.13, 0.24, s.q); }      // no flying off the top or bogging at the bottom by accident
    // ---- steering: ask for a line up or down the face, the rail gets you there
    let want = iy * (iy > 0 ? 1.08 : 1.02); const near = ss(0.80, 0.97, s.q); if (want > 0 && !(iy > 0.8 && s.V > 9.5 && s.xi > 1.9)) want = want * (1 - near) - 0.25 * near; if (s.q < 0.05) want = Math.max(want, -0.9 * ss(-0.35, 0.05, s.q) + 0.22 * ss(0.02, -0.2, s.q));
    const rate = (2.0 + 1.7 * Math.abs(iy)) * (0.75 + 0.25 * ss(6, 14, s.V)), dp = cl((want - s.psi) * 4.2, -rate, rate); s.om = damp(s.om, dp, 13, dt); s.psi += s.om * dt; const cs = Math.cos(s.psi), sn = Math.sin(s.psi);
    // ---- speed: gravity along the line, push from the wall, drag
    const wall = sin * (0.75 + 0.25 * ss(0.05, 0.4, s.q)), trimming = 1 + 0.16 * Math.max(0, ix), stall = Math.max(0, -ix); const pump = Math.max(0, s.om * (0.48 - s.q) * 2) * 1.9;   // compress in the trough, unweight at the top
    const pocket = ss(-0.6, 0.2, s.xi) * ss(2.3, 1.2, s.xi) * ss(0.12, 0.3, s.q);   // the steepest water is right by the curl
    const push = G * (wall * 0.585 + pocket * 0.13) * Math.max(0.2, cs) * trimming + pump, grav = -G * sin * sn * 0.80, drag = 0.0122 * s.V * s.V * (1 + 0.70 * stall) + 0.25 + stall * 2.4 + Math.abs(s.om) * s.V * 0.013 + (s.q < 0 ? 1.0 + 1.6 * ss(0, -0.5, s.q) : 0);
    const help = this.easy && ix > -0.3 ? 5.5 * cl((13.4 - s.V) / 3) : 0; s.V = Math.max(this.easy ? 7 : 2.5, s.V + (push + grav - drag + help) * dt); s.x += s.V * cs * dt; s.a += s.V * sn * 0.80 * dt; s.a = Math.max(-9, s.a);
    s.carve = damp(s.carve, cl(s.om / 2.6 + sn * 0.25, -1, 1), 9, dt); s.roll = damp(s.roll, s.carve * 0.62, 10, dt); s.crouch = damp(s.crouch, cl(Math.max(0, ix) * 0.7 + Math.abs(s.om) * 0.14), 7, dt);
    // ---- under the lip?
    const A = w.shape.A, r0 = f.r | 0, tipZ = A[(r0 * NU + IDX.tipOut) * 4] * f.H, tipY = A[(r0 * NU + IDX.tipOut) * 4 + 1] * f.H, z = f.p[2], covered = s.xi < 1.45 && tipZ > z - 0.4 && s.q > 0.02 && f.p[1] < f.H * 0.8;
    s.tube = damp(s.tube, covered ? 1 : 0, covered ? 5 : 3.5, dt);
    if (covered) { s.tubeT += dt; s.tubeTot += dt; if (s.tubeT > 0.5 && !s.tubeOn) { s.tubeOn = true; this.emit('tubeIn'); } }
    else if (s.tubeOn && s.xi > 1.0) { const t = s.tubeT, pay = Math.round(30 * Math.pow(t, 1.25)) * 10; this.style.tube += pay; s.tubeBest = Math.max(s.tubeBest, t); s.tubeOn = false; s.tubeT = 0; this.emit('tubeOut', { t, pay }); } else if (!s.tubeOn) s.tubeT = 0;
    // ---- turns under the lip
    if (s.q > 0.74 && sn > 0.25) this.turnArm = 1; if (this.turnArm && s.q > 0.55 && sn < -0.30 && Math.abs(s.om) > 0.8) { this.turnArm = 0; const pay = Math.round(60 + 9 * s.V); this.style.turn += pay; this.emit('turn', { pay }); } if (s.q < 0.5) this.turnArm = 0;
    // ---- ways to go down
    if (s.xi < -0.42) return this.fall('curl'); if (!this.easy) { if (s.V < 4.2 && s.t > 3 && s.xi < 1.2) return this.fall('slow'); if (s.q > 0.90 && s.xi < 1.75) return this.fall('lip'); }
    if (s.q >= 0.965) { if (s.V * sn > 4.6 && s.xi > 1.75 && !this.easy) this.launch(); else { s.psi = Math.min(s.psi, -0.12); s.a = Lf * 0.965; } }
  }
  launch() { const s = this.s, f = this.f, sn = Math.sin(s.psi), cs = Math.cos(s.psi); const up = s.V * sn; s.air = { p: f.p.slice(), v: [s.V * cs, up * 0.86 + 1.2, 1.9 + up * 0.10], t: 0, spin: 0, w: 0, y0: f.p[1], top: 0 }; s.airs++; s.tubeOn = false; s.tubeT = 0; this.emit('launch', { v: up }); }
  fly(dt, inp) {
    const s = this.s, a = s.air, w = this.w; a.t += dt; a.v[1] -= 8.6 * dt; a.p = mad(a.p, a.v, dt); s.x = a.p[0]; a.top = Math.max(a.top, a.p[1] - a.y0); s.xi = w.xi(s.x);
    a.w = damp(a.w, inp.x * 7.4, 5, dt); if (Math.abs(inp.x) < 0.2) { const near = Math.round(a.spin / 6.2832) * 6.2832; a.w = damp(a.w, (near - a.spin) * 5.5, 7, dt); } a.spin += a.w * dt; s.crouch = damp(s.crouch, 0.35, 8, dt); s.carve = damp(s.carve, 0, 5, dt); s.psi = damp(s.psi, -0.35, 1.8, dt); s.om = 0; s.tube = damp(s.tube, 0, 5, dt);
    // where is the face below?
    const Lf = w.faceLen(s.x), f = this.f; let lo = -8, hi = Lf; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; w.at(s.x, w.colAt(s.x, m), f); if (f.p[2] > a.p[2]) lo = m; else hi = m; } const arc = (lo + hi) / 2; this.surf(s.x, arc, f); s.q = arc / Lf; s.a = arc;
    if (a.v[1] < 0 && a.p[1] <= f.p[1] + 0.05) {
      const off = Math.abs(a.spin - Math.round(a.spin / 6.2832) * 6.2832), turns = Math.round(Math.abs(a.spin) / 6.2832), fallV = -a.v[1]; s.air = null; s.a = arc; s.Lf = Lf;
      if (off > 1.15 || arc < -3 && fallV > 11) return this.fall('land');
      const down = Math.max(0, -dot(a.v, [0, 1, 0])); s.V = Math.max(9, Math.hypot(a.v[0], down * 0.62)); s.psi = -Math.atan2(down * 0.7, a.v[0]) * 0.8; s.bump = 1; const pay = Math.round((160 + 170 * a.top + 420 * a.t) * (1 + turns * 1.5) / 10) * 10; this.style.air += pay; this.emit('land', { pay, turns, h: a.top, t: a.t, v: fallV });
    }
  }
  fall(cause) {
    if (this.state !== 'ride') return; const s = this.s; this.state = 'wipe'; this.cause = cause; const f = this.f, cs = Math.cos(s.psi), sn = Math.sin(s.psi); const p = s.air ? s.air.p.slice() : f.p.slice(), v = s.air ? s.air.v.slice() : [s.V * cs * 0.8, s.V * sn * f.ta[1] * 0.4 + 1.5, s.V * sn * f.ta[2] * 0.4 + 2.5]; if (cause === 'lip') { v[1] = 2.5; v[2] = 6; }
    s.air = null; this.wipe = { t: 0, p, v, bp: p.slice(), bv: [v[0] * 0.7 - 2, v[1] + 5.5, v[2] + 3.5], ang: [0, 0, 0], w: [3.2 + Math.random() * 2, 1.5 - Math.random() * 3, 4 + Math.random() * 2], bang: 0, sunk: 0 }; this.emit('wipe', { cause, p });
  }
  wiped(dt) {
    const u = this.wipe, w = this.w; u.t += dt; const step = (p, v, fl) => { v[1] -= G * dt; for (let i = 0; i < 3; i++) p[i] += v[i] * dt; const xi = w.xi(p[0]), z = p[2], H = w.h(p[0]); const y = this.heightAt(p[0], z); if (p[1] < y + fl) { p[1] = damp(p[1], y + fl, 10, dt); v[1] = Math.max(v[1], 0) * 0.3 + (z < H * 0.9 ? 2.2 : 0); v[0] = damp(v[0], 2, 2.2, dt); v[2] = damp(v[2], z > 1.6 * H ? -2.5 : 4.5, 2.0, dt); return true; } return false; };
    const hit = step(u.p, u.v, -0.55 - 0.5 * ss(0.8, 2.2, u.t)); if (hit && !u.sunk) { u.sunk = 1; this.emit('splash', { p: u.p.slice() }); } step(u.bp, u.bv, 0.05); const k = u.sunk ? 0.5 : 1; for (let i = 0; i < 3; i++) u.ang[i] += u.w[i] * k * dt; u.bang += dt * 5 * Math.exp(-u.t * 0.6);
    if (u.t > 2.6 && !u.over) { u.over = true; this.emit('over'); }
  }
  heightAt(x, z) { const w = this.w; let lo = -14 * 1, hi = w.faceLen(x); const o = this.ho || (this.ho = {}); if (z < 0) return w.h(x); for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; w.at(x, w.colAt(x, m), o); if (o.p[2] > z) lo = m; else hi = m; } return o.p[1]; }
  kick(dt) { const s = this.s; this.kt += dt; s.V = damp(s.V, 9, 0.8, dt); s.psi = damp(s.psi, -0.25, 1.5, dt); s.x += s.V * Math.cos(s.psi) * dt; const Lf = this.w.faceLen(s.x); s.a = damp(s.a, Lf * 0.10, 0.9, dt); this.f = this.surf(s.x, s.a, this.f || {}); s.q = s.a / Lf; s.xi = this.w.xi(s.x); s.carve = damp(s.carve, 0, 3, dt); s.roll = s.carve * 0.6; s.om = 0; s.crouch = damp(s.crouch, 0, 3, dt); s.tube = damp(s.tube, 0, 3, dt); this.peel = damp(this.peel, 9, 0.8, dt); if (this.kt > 2.2 && !this.kover) { this.kover = true; this.emit('over'); } }
  // board matrix (column major), surface frame, contact data
  board() {
    const s = this.s, f = this.f; let n = f.n, tx = norm(sub(f.tx, mul(n, dot(f.tx, n)))), up = cross(n, tx), p = f.p, psi = s.psi, roll = s.roll, pitch = 0.05;
    if (this.state === 'wipe') { const u = this.wipe, a = u.bang; const R = (v) => { const c = Math.cos(a), d = Math.sin(a), c2 = Math.cos(a * 0.7 + 0.4), d2 = Math.sin(a * 0.7 + 0.4); let q = [v[0] * c - v[1] * d, v[0] * d + v[1] * c, v[2]]; return [q[0] * c2 + q[2] * d2, q[1], -q[0] * d2 + q[2] * c2]; }; return this.mat(R([1, 0, 0]), R([0, 1, 0]), R([0, 0, 1]), u.bp); }
    if (s.air) { const a = s.air, k = cl(a.t * 2.5); n = norm(mix(f.n, [0.0, 0.92, 0.38], k)); tx = norm(sub([1, 0, 0], mul(n, n[0]))); up = cross(n, tx); p = a.p; psi = s.psi * 0.5 + a.spin; pitch = 0.05 + 0.30 * cl(a.v[1] / 9, -0.6, 1); roll = 0.12; }
    else { const L = 1.05, o = this.o1 || (this.o1 = {}), o2 = this.o2 || (this.o2 = {}), cs = Math.cos(psi), sn = Math.sin(psi), a1 = this.surf(s.x + cs * L, s.a + sn * L, o), a2 = this.surf(s.x - cs * L, s.a - sn * L, o2); const fw = norm(sub(a1.p, a2.p)); p = mul(add(add(a1.p, a2.p), f.p), 1 / 3); n = norm(add(add(a1.n, a2.n), f.n)); n = norm(sub(n, mul(fw, dot(n, fw)))); const rt = cross(fw, n), c = Math.cos(roll), d = Math.sin(roll), u2 = add(mul(n, c), mul(rt, -d)), r2 = add(mul(rt, c), mul(n, d)); const fp = norm(mad(fw, u2, 0.03)), u3 = cross(r2, fp); let low = 1; const oc = this.oc || (this.oc = {}); for (const t of [-1.15, -0.6, 0, 0.6]) { const b = mad(p, fp, t), h = this.surf(s.x + cs * t, s.a + sn * t, oc); low = Math.min(low, dot(sub(b, h.p), h.n)); } this.lift = this.lift === undefined ? 0.03 - low : damp(this.lift, 0.03 - low, 25, 1 / 60); return this.mat(fp, u3, r2, mad(p, n, this.lift + Math.abs(d) * 0.04)); }
    const c = Math.cos(psi), d = Math.sin(psi), fw = add(mul(tx, c), mul(up, d)), rt = cross(fw, n), cr = Math.cos(roll), sr = Math.sin(roll), u2 = add(mul(n, cr), mul(rt, -sr)), r2 = add(mul(rt, cr), mul(n, sr)), fp = norm(mad(fw, u2, pitch)), u3 = cross(r2, fp); return this.mat(fp, u3, r2, mad(p, u2, 0.02));
  }
  body() { if (this.state !== 'wipe') return null; const u = this.wipe, [a, b, c] = u.ang, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); const R = v => { let q = [v[0] * cc - v[1] * sc, v[0] * sc + v[1] * cc, v[2]]; q = [q[0], q[1] * ca - q[2] * sa, q[1] * sa + q[2] * ca]; return [q[0] * cb + q[2] * sb, q[1], -q[0] * sb + q[2] * cb]; }; const x = R([1, 0, 0]), y = R([0, 1, 0]), z = R([0, 0, 1]); return this.mat(x, y, z, sub(u.p, mul(y, 0.75))); }
  mat(x, y, z, p) { return new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1]); }
}
