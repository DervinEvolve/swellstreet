// Follows the ride the way a boat or drone operator would, and ducks inside the tube with you.
import { V3 } from './gl.js'; const { add, sub, mul, mix, norm } = V3, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
export class Camera {
  constructor() { this.white = 0; this.lens = 0; this.eye = null; this.at = null; this.fov = 1; this.mode = 'chase'; this.sh = 0; this.t = 0; this.roll = 0; this.cut = true; }
  env(w, x, z) { return w.crestY(w.xi(x)) * w.h(x); }
  update(g, dt, asp, kind) {
    const s = g.s, w = g.w; if (!s || !g.f) return null; this.t += dt; const wide = g.wide = cl((asp - 0.62) / 1.1), p = g.state === 'wipe' ? g.wipe.p : s.air ? s.air.p : g.f.p, H = g.f.H, sp = cl(s.V / 18), T = this.t;
    let eye, at, fov, k = 5.5, ka = 7;
    if (kind === 'drone') { const a = T * 0.05; eye = [p[0] + 6 + Math.sin(a) * 26, H * 0.62 + 6 + Math.sin(T * 0.11) * 2.5, p[2] + 46 + Math.cos(a) * 8]; at = [p[0] + 12, H * 0.42, 0]; fov = 0.80 + 0.34 * (1 - wide); k = 1.6; ka = 1.6; }
    else if (kind === 'line') { const tl = 1 - wide; eye = [p[0] - 21 + 4 * tl, H * 0.50 + 3, p[2] + 17 + 3 * tl]; at = [p[0] + 12 - 5 * tl, H * 0.44, 1 + 2 * tl]; fov = 0.86 + 0.34 * tl; k = 2.2; ka = 2.2; }
    else if (kind === 'front') { eye = [p[0] + 13, p[1] + 2.4, p[2] + 11.5]; at = [p[0] - 2.5, p[1] + 1.6, p[2] - 2.5]; fov = 0.78 + 0.34 * (1 - wide); k = 2.6; ka = 3; }
    else {
      const up = p[1], t = s.tube, D = this.mode === 'close' ? 0.72 : 1, tall = 1 - wide;
      // open wall: behind and shoreward, looking down the line at what is coming
      const e0 = [p[0] - (6.0 + 1.6 * sp) * D - 1.6 * tall, up + (3.1 + 0.075 * H) * D, p[2] + (10.4 - 3.4 * tall + 0.8 * sp) * D], a0 = [p[0] + 5.0 + 2.2 * tall, up + 1.7 + 0.085 * H, p[2] - 2.6 + 1.0 * tall];
      // curl closing in: swing ahead so it shows over the rider's shoulder
      const e2 = [p[0] + (1.2 - 4.4 * tall) * D, up + (2.6 + 0.05 * H) * D, p[2] + (10.2 - 1.4 * tall) * D], a2 = [p[0] - 1.6 + 1.8 * tall, up + 1.6 + 0.075 * H, p[2] - 2.4];
      // inside the tube: tucked behind the rider, looking out of the almond
      const back = Math.min(4.6, Math.max(1.9, p[0] - w.xc - 0.05 * w.Hc)), e1 = [p[0] - back, up + 0.95 + 0.25 * (4.6 - back) / 2.7, p[2] + 0.55 + 0.02 * H], a1 = [p[0] + 9, up + 1.1 + 0.115 * H, p[2] - 0.2 + 0.03 * H];
      this.near = damp(this.near === undefined ? 0 : this.near, ss(2.75, 1.75, s.xi) * (1 - ss(0.3, 0.8, t)), 1.5, dt); const n0 = this.near * this.near * (3 - 2 * this.near) * (g.easy ? 0.22 : 1), q = g.easy ? Math.max(ss(0.2, 0.75, t) * ss(2.0, 1.55, s.xi), g.barrel ? ss(2.15, 1.65, s.xi) : 0) : ss(0.35, 0.95, t) * ss(1.5, 0.85, s.xi); eye = mix(mix(e0, e2, n0), e1, q); at = mix(mix(a0, a2, n0), a1, q);
      this.white = ss(0.26, -0.22, s.xi) * ss(0.2, 0.6, t);       // foam ball catching up: the view whites out
      fov = (0.93 + 0.08 * sp + 0.26 * q) + 0.24 * tall; if (g.state === 'wipe') { const u = cl(g.wipe.t / 1.6); eye = [p[0] - 7.5 + 2 * u, Math.max(up + 3.2, 4.5), p[2] + 11 + 3 * u]; at = [p[0] - 1, up + 0.6, p[2]]; k = 2.0; ka = 5; } if (s.air) { k = 7; ka = 8; }
    }
    if (g.look && !kind && g.state === 'ride') {     // a glance at the whale: turn towards it as far as the rider can stay in view; a tall screen also drops back
      const up = p[1], n = g.look.k * (1 - ss(0.2, 0.6, s.tube)), tl = 1 - wide, o = g.look.p; fov += (0.12 + 0.03 * wide) * n;
      const e = mix(eye, [p[0] - 15, up + 5 + 0.05 * H, p[2] + 8], tl), hv = Math.tan(fov / 2), yaw = q => Math.atan2(e[2] - q[2], q[0] - e[0]), tilt = q => Math.atan2(q[1] - e[1], Math.hypot(q[0] - e[0], q[2] - e[2])), low = tilt(p), v0 = tilt(at) - 0.04, side = f => Math.atan(f * hv * asp);
      let y = Math.max(yaw(o) + 0.03, yaw(p) - side(0.66)); y = Math.min(y, Math.max(yaw(o) + side(0.56), yaw(p) - side(0.80)));      // never lose either off the edge
      const v = v0 + (Math.min(low + Math.atan(0.40 * hv), Math.max(tilt(o) - Math.atan(0.26 * hv), low + Math.atan(0.10 * hv))) - v0) * tl;
      eye = mix(eye, e, n); at = mix(at, [e[0] + 20 * Math.cos(y), e[1] + 20 * Math.tan(v), e[2] - 20 * Math.sin(y)], n); k -= 2 * tl * n; ka -= 3 * n;
    }
    if (kind) eye[0] = Math.max(eye[0], w.xc + (kind === 'line' ? 1.15 : 0.2) * w.Hc);   // never film from inside the white water
    if (this.cut || !this.eye) { this.eye = eye; this.at = at; this.fov = fov; this.cut = false; this.pv = p.slice(); }
    // move with the rider, then settle: no lag along the line, soft everywhere else
    const dv = sub(p, this.pv); this.pv = p.slice(); if (Math.hypot(...dv) < 5) { const c = kind ? 1 : 0.985; this.eye = add(this.eye, [dv[0] * c, dv[1] * (kind ? 0 : 0.35), dv[2] * (kind ? 0 : 0.35)]); this.at = add(this.at, [dv[0] * c, dv[1] * (kind ? 0 : 0.35), dv[2] * (kind ? 0 : 0.35)]); }
    this.eye = mix(eye, this.eye, Math.exp(-k * dt)); this.at = mix(at, this.at, Math.exp(-ka * dt)); this.fov = damp(this.fov, fov, 3, dt);
    // stay out of the water
    const o = this.o || (this.o = {}); let e = this.eye.slice(); if (!kind) { const y = g.heightAt(e[0], e[2]); const m = 0.75; if (e[1] < y + m) e[1] = y + m; }
    const shake = calm * ((g.state === 'wipe' ? 0.5 * Math.exp(-g.wipe.t * 1.2) : 0) + 0.10 * ss(2.4, 0.2, s.xi) * (kind ? 0.2 : 1) + 0.025 * sp + (s.bump || 0) * 0.16); s.bump = damp(s.bump || 0, 0, 5, dt); const n = (a, b) => Math.sin(T * a + b) * 0.55 + Math.sin(T * a * 1.9 + b * 2.3) * 0.45; e = add(e, [n(9.1, 0) * shake * 0.35, n(11.3, 1) * shake * 0.35, n(8.3, 2) * shake * 0.35]);
    const at2 = add(this.at, [0, n(7.7, 4) * shake * 0.5, n(6.1, 3) * shake * 0.4]); this.roll = damp(this.roll, kind ? 0 : -s.carve * 0.055 * calm + n(5.3, 6) * shake * 0.03, 4, dt); const f = norm(sub(at2, e)), rt = norm(V3.cross(f, [0, 1, 0])); return { eye: e, at: at2, fov: this.fov, up: norm(add([0, Math.cos(this.roll), 0], mul(rt, Math.sin(this.roll)))) };
  }
}
