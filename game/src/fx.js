// Everything the board does to the water: the foam track, rail spray, and the price line drawn along the crest.
import { V3, startProgram, setU, tex2D, fbo } from './gl.js';
import { HEAD, SAFE, WAVE, LIGHT, ENV } from './glsl/common.js';
import { fullVS } from './glsl/sky.js';
const LX = 72, LW = 36, NX = 1024, NW = 512, NP = 2600;
const trailFS = `#version 300 es
precision highp float;precision highp sampler2D;${SAFE}in vec2 vU;out vec4 o;uniform sampler2D uSrc;uniform vec4 uCen;uniform float uDt,uTime;uniform vec4 uSeg[8];uniform vec4 uSegP[8];
const vec2 L=vec2(${LX}.,${LW}.);
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 w=L*(vU+floor(uCen.xy/L-vU+.5));vec2 e=1./vec2(${NX}.,${NW}.);
  float a=texture(uSrc,vU).r,b=(texture(uSrc,vU+vec2(e.x,0)).r+texture(uSrc,vU-vec2(e.x,0)).r+texture(uSrc,vU+vec2(0,e.y)).r+texture(uSrc,vU-vec2(0,e.y)).r)*.25;
  float r=mix(a,b,min(.5,uDt*5.));r=max(0.,r*exp(-uDt*.30)-uDt*.10);r-=min(1.,uDt*2.2)*max(0.,r-.50);
  if(any(greaterThan(abs(w-uCen.zw),L*.5)))r=0.;
  float n=vn(w*2.3)*.55+vn(w*6.1)*.45;
  for(int i=0;i<8;i++){if(uSegP[i].y<=0.)continue;vec2 p=uSeg[i].xy,q=uSeg[i].zw-p,d=w-p;float t=clamp(dot(d,q)/max(dot(q,q),1e-5),0.,1.);float D=length(d-q*t)/uSegP[i].x;r=max(r,uSegP[i].y*smoothstep(1.,.25,D+(n-.5)*uSegP[i].z));}
  o=vec4(r,0.,0.,1.);}`;
const sprayVS = HEAD + WAVE + LIGHT + `
layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;   // position, birth ; velocity, size (negative = soft puff)
uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uRes;uniform float uShutter;out vec2 vQ;out vec4 vC;out vec3 vS;
void main(){float age=uCurl.z-aA.w;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float puff=step(aB.w,0.),size=abs(aB.w);
  float big=smoothstep(.45,.9,size)*puff,life=mix(1.15,.85,puff)+fract(aA.w*7.31+aB.x)*.35+big*.35+smoothstep(.9,1.3,size)*puff*.9;vec3 wind=vec3(0.,0.,-8.);float k=mix(.55,2.6,puff);vec3 vt=wind*mix(.35,1.,puff)+vec3(0.,-9.81/k*mix(1.,.28,puff),0.);
  float e=(1.-exp(-k*age))/k;vec3 p=aA.xyz+vt*(age-e)+aB.xyz*e,vel=vt+(aB.xyz-vt)*exp(-k*age);
  float f=age<0.||age>life?0.:smoothstep(0.,.04,age)*smoothstep(life,life*mix(.55,.1,puff),age);
  size*=1.+puff*age*mix(5.5,2.2,big);
  vec4 c0=uVP*vec4(p,1.),c1=uVP*vec4(p-vel*uShutter*(1.-puff),1.);vec2 a=c0.xy/c0.w*uRes,b=c1.xy/c1.w*uRes,dr=a-b;float L=length(dr);vec2 u=L>1e-3?dr/L:vec2(1.,0.),n=vec2(-u.y,u.x);
  float px=size*uRes.y*1.2/max(c0.w,.1),am=min(1.,px/.8);px=max(px,.8);vec2 pos=(a+b)*.5+u*q.x*(L*.5+px)+n*q.y*px;
  vec3 rd=normalize(p-uCam);vec4 cz=uVP*vec4(p-rd*puff*min(size*2.,c0.w*.4),1.);      // mist sits a little nearer than its centre, so the wave never slices it
  gl_Position=c0.w<.35||f<=0.?vec4(2.,2.,2.,1.):vec4(pos/uRes*c0.w,cz.z/max(cz.w,.05)*c0.w,c0.w);
  float c=dot(rd,uSunDir);vec3 col=uSunE*sunThrough(p)*(.10+.75*pow(max(0.,.5+.5*c),5.))+irr(vec3(0.,1.,0.))/PI*.92;
  vC=vec4(col,f*am*am*mix(min(1.,px*2.6/(L*.5+px*1.6)),mix(.075,.34,big),puff)*smoothstep(mix(.35,1.8,puff),mix(1.6,6.5,puff),c0.w));vQ=q;vS=vec3(puff*(1.+big),aA.w*13.7,age);}`;
const sprayFS = HEAD + `in vec2 vQ;in vec4 vC;in vec3 vS;out vec4 o;uniform sampler3D uN3;
void main(){float d=dot(vQ,vQ);if(d>1.)discard;float a=vC.a*(1.-d);vec3 c=vC.rgb;if(vS.x>.5){float b=vS.x-1.,n=texture(uN3,vec3(vQ*.30+vS.y,vS.y*.37+vS.z*.22)).r,n2=texture(uN3,vec3(vQ*.85-vS.y,vS.y*.61+vS.z*.30)).r;a*=(1.-d)*(1.-d)*smoothstep(.25,1.,n)*2.;a*=mix(1.,smoothstep(.34,.72,n*.55+n2*.45+.10*(1.-d)),max(b,0.));c*=mix(1.,mix(.62,1.08,n2)*mix(.84,1.04,.5+.5*vQ.y),max(b,0.));}o=vec4(c*a,a);}`;
const lineVS = HEAD + WAVE + ENV + `
uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uRes;uniform vec4 uLine;uniform float uTurn[40];uniform float uFirst;out vec2 vE;out float vA;
vec3 at(float x){float xi=xiOf(x);vec4 A=tab(uTabA,int(J_CREST),rowOf(xi));float h=Hs(x).x;return vec3(x,h*A.y+.30+.011*length(vec3(x,h,0.)-uCam),h*A.x+.01*h);}
void main(){int s=gl_VertexID>>1;float g=float(s)/float(${420 - 1});float x=uLine.x+uLine.y*(g*.35+.65*g*g);float side=float(gl_VertexID&1)*2.-1.;
  vec4 a=uVP*vec4(at(x),1.),b=uVP*vec4(at(x+.8),1.);vec2 d=normalize((b.xy/b.w-a.xy/a.w)*uRes+1e-5);vec2 n=vec2(-d.y,d.x)/uRes;float w=uLine.w*(1.9+11./max(a.w,4.));
  vec3 P0=at(x),to=uCam-P0;float dl=length(to);vec4 z=uVP*vec4(P0+to/dl*min(4.,dl*.3),1.);      // seen through up to four metres of water, so the crest never hides it
  gl_Position=vec4(a.xy+n*side*w*a.w,z.z/z.w*a.w,a.w);if(a.w<.3)gl_Position=vec4(2.,2.,2.,1.);
  int c=0;for(int i=0;i<40;i++)if(x>uTurn[i])c++;vE=vec2(side,(c&1)==0?uFirst:1.-uFirst);vA=smoothstep(0.,.04,g)*smoothstep(1.,.75,g)*smoothstep(-1.4,-.1,xiOf(x))*smoothstep(3.,9.,a.w);}`;
const lineFS = HEAD + `in vec2 vE;in float vA;out vec4 o;uniform float uLineK,uGain;void main(){float e=abs(vE.x),a=vA*uLineK*smoothstep(1.,.72,e);
  vec3 c=mix(vec3(1.,.085,.045),vec3(.02,.82,.36),smoothstep(.4,.6,vE.y));c=mix(c*.30,mix(c,vec3(1.),.12)*2.1*uGain,smoothstep(.92,.62,e));o=vec4(c*a,a);}`;      // a dark rim keeps it readable against bright cloud
// the good line, painted on the water as arrows
const NG = 56, guideVS = HEAD + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;uniform mat4 uVP;out vec4 vG;void main(){gl_Position=uVP*vec4(aP.xyz,1.);gl_Position.z-=.0016*gl_Position.w;vG=vec4(aP.w,aQ.xyz);}`;
const guideFS = HEAD + `in vec4 vG;out vec4 o;uniform float uTime,uLineK,uGain;void main(){float e=abs(vG.x),u=vG.y/2.1+e*.34-uTime*1.3,f=fract(u);float ch=smoothstep(.0,.06,f)*smoothstep(.54,.48,f)*smoothstep(1.,.92,e),core=smoothstep(.10,.18,f)*smoothstep(.44,.36,f)*smoothstep(.86,.74,e);
  vec3 c=mix(vec3(1.,.10,.05),vec3(.02,.86,.38),vG.z);float a=ch*vG.w*uLineK;o=vec4(mix(c*.75,mix(c,vec3(1.),.42)*1.9,core)*uGain*a,a*.93);}`;
export class Fx {
  static jobs(gl) { return { trail: startProgram(gl, 'trail', fullVS, trailFS), spray: startProgram(gl, 'spray', sprayVS, sprayFS), line: startProgram(gl, 'line', lineVS, lineFS), guide: startProgram(gl, 'guide', guideVS, guideFS) }; }
  constructor(R) {
    const gl = this.gl = R.gl; this.R = R; const mk = () => { const t = tex2D(gl, NX, NW, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, { wrap: gl.REPEAT }); return { t, f: fbo(gl, [t]) }; }; this.a = mk(); this.b = mk(); this.cen = null; this.seg = new Float32Array(32); this.segP = new Float32Array(32); this.ns = 0;
    this.buf = new Float32Array(NP * 8).fill(-1e4); this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.buf, gl.DYNAMIC_DRAW); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); this.head = 0; this.d0 = 1e9; this.d1 = -1; this.acc = 0; this.last = null; this.wrap = false; this.turns = new Float32Array(40).fill(1e9); this.first = 1;
    this.gb = new Float32Array(NG * 16); this.gvb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.gvb); gl.bufferData(gl.ARRAY_BUFFER, this.gb, gl.DYNAMIC_DRAW); this.gvao = gl.createVertexArray(); gl.bindVertexArray(this.gvao); for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); } gl.bindVertexArray(null); this.gk = 0; this.gkTo = 0;
  }
  // where the chart turns, for the colours of the crest
  chart(ride) { this.turns.fill(1e9); ride.sw.slice(0, 40).forEach((w, i) => { this.turns[i] = w.x1; }); this.first = ride.sw[0].d > 0 ? 1 : 0; }
  // the guide leaves the board at its own height and bends onto the good line ahead
  guide(g, on, dt) {
    const s = g.s, r = g.ride; this.gkTo = on && g.state === 'ride' && !s.air ? 1 - Math.min(1, s.tube * 1.4) : 0; this.gk += (this.gkTo - this.gk) * (1 - Math.exp(-dt * 5)); if (this.gk < 0.01 || !g.f) return;
    const st = 1.0, x0 = Math.floor((s.x + 1) / st) * st, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, P = [], o = this.go || (this.go = {}), w = g.w;
    for (let k = -1; k <= NG; k++) { const x = x0 + k * st, q = s.q + (r.path(x) - s.q) * sm(s.x + 1, s.x + 17, x); g.surf(x, Math.max(0.02, q) * w.faceLen(x), o); P.push([V3.mad(o.p, o.n, 0.10), o.n.slice(), x]); }
    for (let k = 0; k < NG; k++) { const [p, n, x] = P[k + 1], d = V3.norm(V3.sub(P[k + 2][0], P[k][0])), sd = V3.cross(n, d), hw = 0.36 + 0.021 * Math.max(0, x - s.x), a = sm(s.x + 1.8, s.x + 4.5, x) * (1 - sm(s.x + 34, s.x + 54, x)) * (x < r.len ? 1 : 0), up = r.path(x) > 0.47 ? 1 : 0;
      for (const e of [0, 1]) { const v = e * 2 - 1; this.gb.set([p[0] + sd[0] * hw * v, p[1] + sd[1] * hw * v, p[2] + sd[2] * hw * v, v, x, up, a, 0], (k * 2 + e) * 8); } }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.gvb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.gb);
  }
  reset() { this.cen = null; this.last = null; this.ns = 0; this.buf.fill(-1e4); this.d0 = 0; this.d1 = NP; }
  mark(x0, w0, x1, w1, r, k, rough = 0.8) { if (this.ns >= 8) return; const i = this.ns++ * 4; this.seg.set([x0, w0, x1, w1], i); this.segP.set([r, k, rough, 0], i); }
  emit(p, v, t, size) { const i = this.head; this.buf.set([p[0], p[1], p[2], t, v[0], v[1], v[2], size], i * 8); this.d0 = Math.min(this.d0, i); this.d1 = Math.max(this.d1, i + 1); this.head = (i + 1) % NP; }
  // called once per frame with the board state
  board(g, m, dt) {
    const s = g.s, f = g.f, t = g.time; if (!f) return; const air = s.air || g.state === 'wipe', W = f.W, X = s.x, cs = Math.cos(s.psi), sn = Math.sin(s.psi), V = s.V, hard = Math.min(1, Math.abs(s.om) / 2.2 * V / 13), rnd = Math.random;
    if (!air) {
      const tail = [X - cs * 1.0, W + sn * 1.0], mid = [X + cs * 0.1, W - sn * 0.1], side = Math.sign(s.om) || 1, L = this.last;
      if (L && Math.abs(L.tail[0] - tail[0]) < 4) { this.mark(L.tail[0], L.tail[1], tail[0], tail[1], 0.34 + 0.42 * hard, 0.92 + 0.08 * hard, 1.3); const ox = sn * side * 0.55, ow = cs * side * 0.55; this.mark(L.mid[0] + ox, L.mid[1] + ow, mid[0] + ox, mid[1] + ow, 0.28 + 0.62 * hard, 0.30 + 0.62 * hard, 1.7); if (hard > 0.35) this.mark(L.mid[0] + ox * 3.2, L.mid[1] + ow * 3.2, mid[0] + ox * 3.2, mid[1] + ow * 3.2, 0.5 + 1.0 * hard, 0.62 * hard, 1.6); }
      this.last = { tail, mid };
      // rail spray: thrown to the outside of the turn, plus a steady hiss from the fins
      const rate = (110 + 2100 * hard * hard + 220 * Math.abs(s.carve)) * Math.min(1, V / 9); this.acc += rate * dt; let k = Math.min(60, this.acc | 0); this.acc -= this.acc | 0;
      const fx = [m[0], m[1], m[2]], up = [m[4], m[5], m[6]], rt = [m[8], m[9], m[10]], o = [m[12], m[13], m[14]], sd = s.om > 0 ? 1 : -1;
      for (; k > 0; k--) { const along = -1.05 + 1.35 * rnd() * (0.35 + 0.65 * hard), lat = sd * (0.16 + 0.10 * rnd()) * (rnd() < 0.18 ? -1 : 1), q = [0, 1, 2].map(i => o[i] + fx[i] * along + rt[i] * lat + up[i] * 0.02), sp = V * (0.10 + 0.34 * hard * (0.3 + 0.7 * rnd())), lift = 0.9 + 4.8 * hard * (0.25 + 0.75 * rnd()) + 1.1 * rnd(), puff = hard > 0.3 && rnd() < 0.42 * hard; const v = [0, 1, 2].map(i => fx[i] * V * (0.30 - 0.12 * hard) * (0.6 + 0.6 * rnd()) + rt[i] * sd * sp * (0.8 + 0.7 * rnd()) + f.n[i] * lift + (rnd() - 0.5) * 1.3); this.emit(q, v, t - rnd() * dt, puff ? -(0.14 + 0.20 * rnd()) : 0.0045 + 0.017 * rnd() * rnd() * rnd()); }
    } else this.last = null;
  }
  burst(p, t, n, pow, W) { const r = Math.random; for (let i = 0; i < n; i++) { const a = r() * 6.283, q = pow * (0.25 + r()), puff = r() < 0.22; this.emit([p[0] + Math.cos(a) * 0.5 * r(), p[1] + 0.1, p[2] + Math.sin(a) * 0.5 * r()], [Math.cos(a) * q * 0.7 + 3, q * (0.5 + 0.9 * r()), Math.sin(a) * q * 0.7], t - r() * 0.03, puff ? -(0.25 + 0.4 * r()) : 0.01 + 0.05 * r() * r()); } if (W !== undefined) this.mark(p[0], W, p[0] + 0.1, W, 0.8 + pow * 0.16, 1, 1.2); }
  update(g, dt, time) {
    const gl = this.gl, P = this.R.P.trail, s = g.s; if (!s || !g.f) return; const c = [s.x - 27, g.f.W + 1.5], pc = this.cen || [1e7, 1e7]; this.cen = c;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.b.f); gl.viewport(0, 0, NX, NW); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(P.p); for (let i = this.ns; i < 8; i++) this.segP[i * 4 + 1] = 0;
    setU(gl, P, { uSrc: this.a.t, uCen: [c[0], c[1], pc[0], pc[1]], uDt: dt, uTime: time, uSeg: this.seg, uSegP: this.segP }); gl.bindVertexArray(this.R.vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); [this.a, this.b] = [this.b, this.a]; this.ns = 0;
    this.R.tTrail = this.a.t; this.R.trailM = [c[0], c[1], 1 / LX, 1 / LW];
    if (this.d1 > this.d0) { gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); const a = this.d0, b = this.d1; gl.bufferSubData(gl.ARRAY_BUFFER, a * 32, this.buf, a * 8, (b - a) * 8); this.d0 = 1e9; this.d1 = -1; }
  }
  draw(s, U) {
    const gl = this.gl, P = this.R.P; gl.useProgram(P.spray.p); setU(gl, P.spray, U); gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NP);
    const gain = 1 / this.R.env.look.exp;
    if (this.gk > 0.01 && s.guide) { gl.useProgram(P.guide.p); setU(gl, P.guide, { ...U, uLineK: this.gk, uGain: gain }); gl.bindVertexArray(this.gvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, NG * 2); }
    if (s.line > 0) { gl.useProgram(P.line.p); setU(gl, P.line, { ...U, uLine: [s.lineX, s.lineLen, s.ref, s.linePx || 1.1], uLineK: s.line, uTurn: this.turns, uFirst: this.first, uGain: gain }); gl.bindVertexArray(this.R.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 840); }
  }
}
