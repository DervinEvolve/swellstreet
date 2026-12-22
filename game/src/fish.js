// The small traders: a school of fish inside the wave. When they buy, it leaps; when they sell, it dives.
import { V3, startProgram, setU } from './gl.js'; import { fsHead } from './surfer.js'; import { HEAD } from './glsl/common.js';
const { sub, cross, norm } = V3, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, N = 48;
function build() {      // nose at +x, one unit long; body, forked tail, fins
  const P = [], Q = [], S = [0, .07, .18, .32, .46, .60, .72, .82, .88], H = [.004, .050, .094, .118, .112, .084, .050, .026, .020], K = 10, at = (i, j) => { const a = j / K * 6.2832, h = H[i]; return [.5 - S[i], Math.cos(a) * h * (Math.cos(a) < 0 ? 1.08 : .94), Math.sin(a) * h * .56]; };
  const tri = (a, b, c, n) => { for (const p of [a, b, c]) { P.push(...p); Q.push(...n(p)); } }, body = i => p => norm([i < 2 ? .55 : i > 4 ? -.16 : .05, p[1] / .118, p[2] / .037]);
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < K; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1); tri(a, b, c, body(i)); tri(b, d, c, body(i)); }
  const flat = (...p) => { const n = norm(cross(sub(p[1], p[0]), sub(p[2], p[0]))); tri(p[0], p[1], p[2], () => n); }; for (const s of [1, -1]) { flat([-.36, 0, 0], [-.545, .158 * s, 0], [-.44, .012 * s, 0]); flat([-.36, .016 * s, 0], [-.36, -.004 * s, 0], [-.44, .012 * s, 0]); flat([.20, -.02, .05 * s], [.02, .015, .155 * s], [.10, -.02, .05 * s]); }
  flat([.10, .098, 0], [-.045, .178, 0], [-.10, .078, 0]); flat([-.10, -.075, 0], [-.21, -.128, 0], [-.22, -.052, 0]); return [new Float32Array(P), new Float32Array(Q)];
}
const vs = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aA;layout(location=3) in vec4 aB;uniform mat4 uVP;uniform float uFT;out vec3 vP,vN,vL;
void main(){float t=uFT-aA.w;vec3 v=aB.xyz-vec3(0.,9.81*t,0.),c=aA.xyz+aB.xyz*t-vec3(0.,4.905*t*t,0.);vec3 X=normalize(v),Z=normalize(cross(X,vec3(0.,1.,0.))),Y=cross(Z,X);float r=.55*sin(t*3.1+aA.x*3.)+.25,cr=cos(r),sr=sin(r);vec3 Y2=Y*cr+Z*sr;Z=cross(X,Y2);Y=Y2;
  vec3 p=aP;p.z+=.085*sin(t*31.+aA.x*7.+p.x*5.5)*(.5-p.x)*(.5-p.x);vP=c+(X*p.x+Y*p.y+Z*p.z)*aB.w;vN=X*aN.x+Y*aN.y+Z*aN.z;vL=aP;gl_Position=t<0.||t>2.4?vec4(2.,2.,2.,1.):uVP*vec4(vP,1.);}`;
const fs = fsHead + `void main(){vec3 V=normalize(uCam-vP),N=normalize(vN+1e-5);if(dot(N,V)<0.)N=-N;vec3 sv=sunThrough(vP);float b=smoothstep(.0,.055,vL.y),e=smoothstep(.013,.009,length(vL.xy-vec2(.415,.012)));
  vec3 alb=mix(vec3(.66,.69,.70),vec3(.030,.075,.115),b);alb=mix(alb,vec3(.01),e);alb*=1.-.35*smoothstep(-.33,-.40,vL.x);
  vec3 c=lit(alb,N,V,mix(.6,1.,smoothstep(-1.,1.,N.y+.4)),.24,mix(.34,.07,b),.20,vec3(0.),sv);float d=length(uCam-vP);c=mix(c,dome(normalize(vec3(-V.x,.03,-V.z)),4.5),1.-exp(-d*uFogK));o=vec4(finite(c),1.);}`;
export const fishJobs = gl => ({ fish: startProgram(gl, 'fish', vs, fs) });
export class Fish {
  constructor(R) {
    const gl = this.gl = R.gl, [P, Q] = build(); this.n = P.length / 3; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); [P, Q].forEach((d, i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0); });
    this.buf = new Float32Array(N * 8).fill(-1e4); this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.buf, gl.DYNAMIC_DRAW); for (const l of [2, 3]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, (l - 2) * 16); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); this.reset();
  }
  reset() { this.ev = null; this.list = null; this.next = 0; this.t = 0; this.fi = [0, 0, 0, 0]; this.head = 0; this.last = -1e9; this.acc = 0; this.buf.fill(-1e4); this.dirty = true; this.falls = []; }
  near(s, e) { return e.up ? (s.q > .77 ? s.q - .20 : Math.max(.40, s.q + .135)) : Math.min(.68, Math.max(.50, s.q + .05)); }      // in the bright water just above the rider; a dive starts higher, to stay in view
  update(g, ride, dt, fx, on) {
    const s = g.s, list = ride.schools(), T = this.T = g.time; this.fi = [0, 0, 0, 0]; if (!s) return; if (this.list !== list) { this.list = list; this.next = 0; }
    this.falls = this.falls.filter(f => { if (T < f[0]) return true; for (let i = 0; i < 7; i++) fx.emit(f[1], [9 + 5 * (Math.random() - .5), 1.2 + 2.6 * Math.random(), 1.2 + 2 * (Math.random() - .5)], T, .008 + .028 * Math.random() ** 3); return false; });
    if (!this.ev) { const e = list[this.next]; if (!e) return; if (s.x > e.x - 40) { this.next++; return; } if (s.x > e.x - 75) { this.ev = e; this.next++; this.t = this.acc = 0; this.said = false; this.q = this.near(s, e); } else return; }
    const e = this.ev, w = g.w, t = this.t += dt, D = 7.0, R = Math.random, x = s.x + 1 + 6.5 * ss(0, 2.4, t) + (e.up ? 0 : 3.5 * ss(0, 2.4, t) + 4 * ss(2, 6, t)); this.q += (this.near(s, e) - this.q) * (1 - Math.exp(-dt * 1.1)); const q = this.q + (e.up ? .07 * ss(1, 4, t) : -.36 * ss(1.6, 6, t)), hd = e.up ? .10 + .16 * ss(.8, 2, t) : -.75 * ss(1.4, 2.8, t); this.fi = [x, q * w.faceLen(x), hd + .05 * Math.sin(T * 1.9), ss(0, .9, t) * ss(D, D - 1.6, t)];
    if (e.up && t > 1.3 && t < 4.9) for (this.acc += dt * 8.5; this.acc > 1; this.acc--) {      // out through the surface, along with you, and back in
      const fx0 = x + 10 * (R() - .36), v = [s.V + 2.6 * (R() - .35), 4.9 + 2.2 * R(), 2.1 + 1.7 * R()], p = w.at(fx0, w.colAt(fx0, (q + .16 * (R() - .5)) * w.faceLen(fx0)), {}).p, k = .07, o = [p[0] - v[0] * k, p[1] - v[1] * k, p[2] - v[2] * k]; this.buf.set([...o, T, ...v, 1.10 + .40 * R()], this.head * 8); this.head = (this.head + 1) % N; this.last = T; this.dirty = true;
      for (let i = 0; i < 6; i++) fx.emit(p, [v[0] * .8 + 2 * (R() - .5), 1 + 2.4 * R(), 1.4 + 1.6 * R()], T, .008 + .026 * R() ** 3); for (let a = .5; a < 2.3; a += .05) { const c = [o[0] + v[0] * a, o[1] + v[1] * a - 4.905 * a * a, o[2] + v[2] * a]; if (c[1] < g.heightAt(c[0], c[2])) { this.falls.push([T + a, c]); break; } }
    }
    if (!this.said && t > 1.5) { this.said = true; on(e); } if (t > D) this.ev = null;
  }
  draw(R, U) { if (this.T - this.last > 2.5) return; const gl = this.gl, p = R.P.fish; if (this.dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.buf); this.dirty = false; } gl.useProgram(p.p); setU(gl, p, { ...U, uFT: this.T, uAccent: [1, 1, 1], uWet: 1 }); gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.n, N); gl.bindVertexArray(null); }
}
