// Big money, literally: a humpback for the days when the most money moved. Buying breaches, selling dives.
import { V3, startProgram, setU } from './gl.js'; import { fsHead } from './surfer.js'; import { HEAD } from './glsl/common.js';
const { add, sub, mul, mad, cross, norm } = V3, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, L = 14, SC = 1.30;
const key = (S, V) => s => { let i = 0; while (i < S.length - 2 && s > S[i + 1]) i++; const m = k => { const a = Math.max(0, k - 1), b = Math.min(S.length - 1, k + 1); return (V[b] - V[a]) / (S[b] - S[a]); }, h = S[i + 1] - S[i], t = cl((s - S[i]) / h), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * V[i] + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * V[i + 1] + (t3 - t2) * h * m(i + 1); };
const S = [0, .02, .06, .12, .20, .28, .36, .46, .56, .66, .76, .86, .94, 1], up = key(S, [.06, .22, .40, .62, .92, 1.16, 1.26, 1.22, 1.06, .84, .60, .42, .34, .16]), dn = key(S, [.06, .36, .70, 1.04, 1.36, 1.50, 1.48, 1.32, 1.08, .82, .58, .40, .30, .14]), wd = key(S, [.08, .46, .84, 1.12, 1.34, 1.46, 1.46, 1.32, 1.08, .80, .52, .30, .18, .10]);
function build() {
  const P = [], N = [], T = [], I = [], grid = (nu, nv, f, info, wrap) => {
    const base = P.length / 3, pts = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pts.push(f(i / nu, j / nv)); const at = (i, j) => pts[Math.min(nu, Math.max(0, i)) * (nv + 1) + (wrap ? (j + nv) % nv : Math.min(nv, Math.max(0, j)))];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const du = sub(at(i + 1, j), at(i - 1, j)), dv = sub(at(i, j + 1), at(i, j - 1)); let n = cross(du, dv); if (Math.hypot(...n) < 1e-9) n = [i ? -1 : 1, 0, 0]; P.push(...at(i, j)); N.push(...norm(n)); T.push(...info(i / nu, j / nv)); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + nv + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  };
  // body: angle 0 is the back, half way round is the belly; pleats run from chin to navel, knobs sit on the snout
  grid(110, 84, (u, v) => { const s = Math.pow(u, 1.25), a = v * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), belly = ss(-.12, -.62, c) * ss(.03, .08, s) * ss(.60, .46, s), knob = s < .22 && c > -.1 ? .045 * Math.max(0, Math.sin(s * 92)) * Math.max(0, Math.cos(a * 5)) * ss(.0, .05, s) * ss(.22, .15, s) : 0; const r = 1 + .026 * belly * Math.cos((a - Math.PI) * 27) + knob, flat = 1 - .16 * ss(.24, .06, s) * Math.max(0, c); return [L * (.5 - s), c * (c > 0 ? up(s) * flat : dn(s)) * r + .10 * ss(.7, 1, s), q * wd(s) * r]; }, (u, v) => [0, Math.pow(u, 1.25), v], true);
  // fins: root, span, chord, thickness
  const fin = (O, D, len, ch, sweep, th, kind, side, knob, nu = 26) => { const X = [-1, 0, 0], Nn = norm(cross(D, X)); grid(nu, 16, (t, v) => { const a = v * Math.PI * 2, c = ch(t) , x = sweep(t) + c * (.5 - .5 * Math.cos(a)) - knob * Math.max(0, Math.sin(t * 24)) * (a < 1.2 || a > 5.1 ? 1 : 0) * (1 - t), y = th * c * Math.sin(a) * (1 - .55 * (.5 - .5 * Math.cos(a))); return add(add(add(O, mul(D, t * len)), mul(X, x)), mul(Nn, y * (side || 1))); }, (t, v) => [kind, t, v < .5 ? 1 : 0], true); };
  for (const sd of [1, -1]) {
    fin([3.0, -.55, 1.18 * sd], norm([-.42, -.30, .86 * sd]), 4.6, t => 1.05 * (1 - .28 * t) * Math.sqrt(Math.max(.02, 1 - Math.pow(t, 5))), t => .35 * t * t, .11, 1, sd, .09);
    fin([-6.35, .12, .04 * sd], norm([-.30, .02, .95 * sd]), 2.75, t => (1.38 * Math.pow(1 - t, .62) + .06) * (1 - .32 * Math.exp(-t * t * 90)) + .035 * Math.abs(Math.sin(t * 34)) * (1 - t), t => .80 * t * t, .075, 2, sd, 0, 40);      // notched in the middle, swept at the tips
  }
  fin([-1.9, .92, 0], norm([-.55, .83, 0]), .62, t => .95 * (1 - t) + .08, t => .20 * t, .10, 3, 1, 0, 8);
  return { P: new Float32Array(P), N: new Float32Array(N), T: new Float32Array(T), I: new Uint16Array(I) };
}
const vs = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aT;uniform mat4 uVP,uModel;uniform vec4 uPose;out vec3 vP,vN,vL,vLN;out vec3 vT;
void main(){vec3 p=aP,n=aN;                                              // pose: spine bend, flipper lift, fluke beat, wetness
  if(aT.x>.5&&aT.x<1.5){float t=aT.y;p.y+=uPose.y*t*t*2.6;p.x-=abs(uPose.y)*t*.5;}
  if(aT.x>1.5&&aT.x<2.5)p.y+=uPose.z*aT.y*aT.y*.9;
  float k=uPose.x,th=k*p.x*.11;float c=cos(th),s=sin(th);float y=p.y;p.y=y*c+k*p.x*p.x*.050;p.x-=y*s;n=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z);
  vec4 w=uModel*vec4(p,1.);vP=w.xyz;vN=mat3(uModel)*n;vL=aP;vLN=aN;vT=aT;gl_Position=uVP*w;}`;
const fs = fsHead + `in vec3 vLN,vT;uniform vec4 uPose;uniform float uLevel;
void main(){vec3 V=normalize(uCam-vP),N=normalize(vN+1e-5);if(dot(N,V)<0.)N=-N;vec3 sv=sunThrough(vP);
  float n1=texture(uN3,vL*.09+.2).r,n2=texture(uN3,vL*.31).g,n3=texture(uN3,vL*1.3).a,n4=texture(uN3,vL*4.1).r;
  float belly=vT.x<.5?smoothstep(-.12,-.46,vLN.y+(n1-.5)*.42+(n2-.5)*.26+(n3-.5)*.10)*smoothstep(.74,.50,vT.y+(n2-.5)*.2):vT.x<1.5?mix(.35,1.,1.-vT.z)*smoothstep(.30,.62,n2+.25):(1.-vT.z)*smoothstep(.34,.60,n2+.12);
  vec3 alb=mix(vec3(.020,.024,.030)*mix(.7,1.5,n2),vec3(.60,.61,.60)*mix(.72,1.05,n3),belly);
  if(vT.x<.5){float a=vT.z*6.28318-3.14159,g=.5+.5*cos(a*27.),w=smoothstep(1.35,1.05,abs(a))*smoothstep(.03,.08,vT.y)*smoothstep(.60,.46,vT.y);alb*=mix(1.,mix(.34,1.,smoothstep(.10,.55,g)),w);alb=mix(alb,alb*vec3(1.05,.86,.82),w*(1.-g)*.6);}
  float sc=smoothstep(.70,.74,texture(uN3,vec3(vL.x*.22,vL.y*1.9,vL.z*1.9)+.4).b);alb=mix(alb,vec3(.34),sc*.35);                 // old scars
  alb=mix(alb,vec3(.55,.53,.47),smoothstep(.80,.86,n4)*smoothstep(.55,.75,n1+.18)*.8);                                              // barnacles
  float h=vP.y-uLevel,run=texture(uN3,vec3(vP.x*.55,vP.y*.13+uCurl.z*.55,vP.z*.55)).r*.6+texture(uN3,vec3(vP.x*1.7,vP.y*.34+uCurl.z*1.1,vP.z*1.7)).r*.4;   // water pouring off
  float rill=smoothstep(.69,.90,texture(uN3,vec3(vL.x*.11+uCurl.z*.45,vL.y*1.15,vL.z*1.15)).r*.55+texture(uN3,vec3(vL.x*.30+uCurl.z*1.1,vL.y*2.9,vL.z*2.9)+.3).r*.45);      // long streams running back along the body
  float foam=clamp(rill*uPose.w*.50+smoothstep(1.6,-.2,h+run*2.2-1.)*.9,0.,1.);
  N=normalize(N+(vec3(n4,texture(uN3,vL*4.1+.37).r,texture(uN3,vL*4.1+.71).r)-.5)*.16);
  vec3 c=lit(alb,N,V,mix(.55,1.,smoothstep(-1.,1.,N.y+.4)),.26+.20*smoothstep(.55,.80,vT.y)*step(vT.x,.5),.045,.20,vec3(0.),sv);
  vec3 E=uSunE*sv*(clamp(dot(N,uSunDir)*.7+.3,0.,1.))+irr(N);c=mix(c,vec3(.84,.87,.89)*E/PI,foam*.92);
  float d=length(uCam-vP);c=mix(c,dome(normalize(vec3(-V.x,.03,-V.z)),4.5),1.-exp(-d*uFogK));o=vec4(finite(c),1.);}`;
export const whaleJobs = gl => ({ whale: startProgram(gl, 'whale', vs, fs) });
export class Whale {
  constructor(R) {
    const gl = this.gl = R.gl, m = build(); this.R = R; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); [m.P, m.N, m.T].forEach((d, i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.I, gl.STATIC_DRAW); gl.bindVertexArray(null); this.n = m.I.length; this.reset();
  }
  reset() { this.ev = null; this.next = 0; this.t = 0; this.model = null; this.wh = [0, 0, 0, 0]; this.pose = [0, 0, 0, 0]; this.level = 0; this.p0 = null; }
  // one step of the show; `on` is called when there is something to say or hear
  update(g, ride, dt, fx, on) {
    const s = g.s, list = ride.whales(); if (this.list !== list) { this.list = list; this.next = 0; } this.wh = [0, 0, 0, 0]; this.model = null; g.look = null; if (!s) return;
    if (!this.ev) { const e = list[this.next]; if (!e) return; if (s.x > e.x - 60) { this.next++; return; } if (s.x > e.x - 100) { this.ev = e; this.next++; this.t = 0; this.said = this.fell = false; on('call', e); } else return; }
    const wd = g.wide === undefined ? 1 : g.wide, e = this.ev, w = g.w, t = this.t += dt, IN = 4.2, u = t - IN, T = g.time, Lq = .84 - .20 * wd;      // a tall screen has room above the wave, so there it leaves from the top
    if (u < 0.2) { const k = cl(t / IN), x = s.x - 4 + (24 + 12 * wd) * Math.pow(k, 1.9), q = .52 + (e.up ? Lq - .52 : -.10) * k * k, Lf = w.faceLen(x); this.xb = x; this.wh = [x, q * Lf, (e.up ? .10 + (.85 - .35 * wd) * k * k : .06 - .5 * k * k) + .07 * Math.sin(T * 2.4), ss(0, .9, t) * ss(.2, -.1, u)]; }      // first a shape gliding past inside the wave
    if (u < 0) { if (u > -1.3 - 1.2 * wd) g.look = { p: w.at(this.xb + 4, w.colAt(this.xb + 4, .7 * w.faceLen(this.xb)), {}).p.slice(), k: ss(-1.3 - 1.2 * wd, -.2, u) }; return; }
    const len = L * SC, R = Math.random, fine = b => .010 + b * Math.pow(R(), 3.2),      // mostly fine spray, a few fat drops
       spin = (r, y0) => { let y = norm(sub([0, 1, 0], mul(ax, ax[1]))); const z = cross(ax, y), cr = Math.cos(r), sr = Math.sin(r), y2 = add(mul(y, cr), mul(z, sr)), z2 = cross(ax, y2); this.model = new Float32Array([...mul(ax, SC), 0, ...mul(y2, SC), 0, ...mul(z2, SC), 0, ...c, 1]); this.level = y0; };
    const plume = (p, k, n) => { for (let j = 0; j < n; j++) { const a = R() * 6.283, q = Math.sqrt(R()), puff = j < n * (.05 + .08 * wd), f = R(); fx.emit([p[0] + Math.cos(a) * q * 5 * k, Math.max(.3, p[1]), p[2] + Math.sin(a) * q * 4 * k], [9 + Math.cos(a) * 8 * f * k, (puff ? 5 + 11 * R() : 5 + 14 * R()) * k * (1.2 - .6 * q), Math.sin(a) * 7 * f * k], T - R() * .12, puff ? -(.9 + .8 * R()) * k : .03 + .11 * R() * R()); } };
    let ax, c, look;
    if (e.up) {                                    // out through the face, across the line, down in front of the wave
      if (!this.p0) { const Lf = w.faceLen(this.xb); this.p0 = w.at(this.xb, w.colAt(this.xb, Lq * Lf), {}).p.slice(); this.d0 = norm([.42, .86 - .12 * wd, .26 + .26 * wd]); this.v0 = [12.5 - 2.5 * wd, 13.0 + .2 * wd, 4.6 + 4.0 * wd]; }
      const v0 = this.v0, P = this.p0, d0 = this.d0; c = [P[0] - d0[0] * len * .55 + v0[0] * u, P[1] - d0[1] * len * .55 + v0[1] * u - 4.905 * u * u, P[2] - d0[2] * len * .55 + v0[2] * u]; const vel = norm([v0[0], (v0[1] - 9.81 * u) * .72, v0[2]]); ax = norm(V3.mix(d0, vel, ss(.3, 1.9, u)));
      spin(-.9 + 1.05 * u, c[1] < 6 && u > 1.6 ? 0 : -60); this.pose = [.16 * Math.sin(1.3 * u + .4) - .06, .85 * Math.sin(1.9 * u + .4), .5 * Math.sin(4.5 * u), ss(3.2, .7, u) * .9]; look = c;
      if (u < 1.25) { const o = mad(P, d0, .8); for (let i = 0; i < 40; i++) { const a = R() * 6.283, r = 1.0 + 1.7 * R(), puff = R() < .022 + .033 * wd; fx.emit([o[0] + 10 * u * .35 + Math.cos(a) * r, o[1] + Math.sin(a) * r, o[2] + .4], [8 + Math.cos(a) * 4 * R(), 2 + 7 * R() + Math.sin(a) * 3, 1.5 + 4.5 * wd + 5.5 * R()], T, puff ? -(.55 + .35 * R()) : fine(.05)); } }
      for (let i = 0; i < 16; i++) { const k = (R() - .5) * len * .9, q = mad(c, ax, k); if (this.level > -9 || u < .5) break; fx.emit(add(q, [(R() - .5) * 2, -1.1 - .5 * R(), (R() - .5) * 2.2]), [v0[0] + (R() - .5) * 2, (v0[1] - 9.81 * u) * .8 - 1.5, v0[2] * .8 + (R() - .5) * 2], T, fine(.038)); }
      const y = g.heightAt(c[0], c[2]); if (!this.fell && u > 1.1 && c[1] < y + 1) { this.fell = true; on('fall', e); plume([c[0] + 3, y + .4, c[2] + .6], .75 + .25 * wd, 760); } if (u > 1.4 && c[1] < y - 8) this.model = null;
    } else {                                      // a tail as tall as a house rises in front of the wave, then slams down
      if (!this.p0) this.p0 = [cl(s.q * .85, .17, .58)];      // on a tall screen it comes up near the rider's own height, so both fit
      const H = w.h(this.xb), a = ss(0, 1.15, u), x = this.xb + 3 + 4 * wd + (13 - 4 * wd) * u, bp = w.at(x, w.colAt(x, this.p0[0] * w.faceLen(x)), {}).p, z = bp[2] + (1.2 * H - bp[2]) * wd, y0 = Math.max(0, bp[1] * (1 - wd)), dn = Math.max(0, u - 1.75), th = -.35 - 1.12 * a; ax = norm([.55 * Math.cos(th), Math.sin(th), -.85 * Math.cos(th)]); c = [x, y0 - 5.2 + 4.4 * a - 7.5 * dn * dn - 2 * dn, z]; spin(.35, y0 - .2);
      this.pose = [-.45 * (1 - a) - .08, .1, -.7 + 1.3 * ss(1.35, 1.95, u), ss(3, .8, u) * .9]; look = [x, y0 + 5, z];
      if (u < 2.1) for (let i = 0; i < 20; i++) { const b = R() * 6.283, r = .8 + 1.3 * R(), puff = R() < .05 + .10 * wd; fx.emit([x + Math.cos(b) * r, y0 + .3, z + Math.sin(b) * r], [9 + Math.cos(b) * 3 * R(), 1.5 + 5 * R(), Math.sin(b) * 3 * R()], T, puff ? -(.5 + .4 * R()) : .025 + .05 * R() * R()); }
      if (!this.fell && u > 2.1) { this.fell = true; on('fall', e); plume([x, y0 + .4, z], .62 + .18 * wd, 620); } if (c[1] < y0 - 14) this.model = null;
    }
    g.look = { p: look, k: ss(4.0, 2.9, u) };
    if (!this.said && u > .4) { this.said = true; on('say', e); } if (u > 4.4) { this.ev = null; this.model = null; this.p0 = null; g.look = null; }
  }
  draw(R, U) { if (!this.model) return; const gl = this.gl, p = R.P.whale; gl.useProgram(p.p); setU(gl, p, { ...U, uModel: this.model, uPose: this.pose, uLevel: this.level, uAccent: [1, 1, 1], uWet: 1 }); gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0); }
}
