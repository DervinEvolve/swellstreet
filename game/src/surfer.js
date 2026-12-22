// The rider: a skinned human (MakeHuman base mesh, CC0) posed every frame by inverse kinematics, and a procedurally built board.
import { V3, startProgram, finishProgram, setU, tex2D } from './gl.js';
import { HEAD, WAVE, LIGHT } from './glsl/common.js';
const { add, sub, mul, mad, dot, cross, norm, len, mix } = V3;
const b64 = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
// 3x3 matrices as three column vectors
const M3 = {
  id: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  v: (m, a) => [m[0][0] * a[0] + m[1][0] * a[1] + m[2][0] * a[2], m[0][1] * a[0] + m[1][1] * a[1] + m[2][1] * a[2], m[0][2] * a[0] + m[1][2] * a[1] + m[2][2] * a[2]],
  mul: (a, b) => [M3.v(a, b[0]), M3.v(a, b[1]), M3.v(a, b[2])],
  t: m => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]],
  axis(a, t) { const [x, y, z] = norm(a), c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [[x * x * k + c, x * y * k + z * s, x * z * k - y * s], [x * y * k - z * s, y * y * k + c, y * z * k + x * s], [x * z * k + y * s, y * z * k - x * s, z * z * k + c]]; },
  frame(u, w) { const a = norm(u), c = norm(sub(w, mul(a, dot(w, a)))); return [a, c, cross(a, c)]; },
  mix(a, b, t) { const x = norm(mix(a[0], b[0], t)), y0 = mix(a[1], b[1], t), y = norm(sub(y0, mul(x, dot(x, y0)))); return [x, y, cross(x, y)]; },
};
export { M3 };
const vs = HEAD + `
layout(location=0) in vec3 aP;layout(location=1) in vec4 aM;layout(location=2) in vec4 aN;layout(location=3) in vec4 aJ;layout(location=4) in vec4 aW;
uniform mat4 uVP;uniform vec4 uBone[63];uniform vec3 uMc;uniform float uMs;uniform mat4 uModel;
out vec3 vP,vN,vL;out vec2 vM;
void main(){vec3 p=aP*uMs+uMc,q=vec3(0.),n=vec3(0.);
  for(int i=0;i<4;i++){int j=int(aJ[i]+.5)*3;float w=aW[i];if(w<=0.)continue;vec4 h=vec4(p,1.);q+=w*vec3(dot(uBone[j],h),dot(uBone[j+1],h),dot(uBone[j+2],h));n+=w*vec3(dot(uBone[j].xyz,aN.xyz),dot(uBone[j+1].xyz,aN.xyz),dot(uBone[j+2].xyz,aN.xyz));}
  vec4 w=uModel*vec4(q,1.);vP=w.xyz;vN=mat3(uModel)*n;vL=p;vM=vec2(aM.x*255.,aM.y);gl_Position=uVP*w;}`;
export const fsHead = HEAD + WAVE + LIGHT + `
in vec3 vP,vN,vL;in vec2 vM;layout(location=0) out vec4 o;uniform vec3 uCam,uAccent;uniform sampler3D uN3;uniform float uFogK,uWet;
vec3 lit(vec3 alb,vec3 N,vec3 V,float ao,float rough,float f0,float wrap,vec3 sss,vec3 sunV){
  float nl=dot(N,uSunDir),d=clamp((nl+wrap)/(1.+wrap),0.,1.);
  vec3 E=uSunE*sunV*d+irr(N)*ao;
  vec3 c=alb*E/PI+sss*uSunE*sunV*sq(1.-min(abs(nl),1.))*.05*alb;
  vec3 H=normalize(V+uSunDir);float nh=max(dot(N,H),0.),nv=max(dot(N,V),.04),vh=max(dot(V,H),0.),a2=rough*rough*rough*rough;
  float dg=nh*nh*(a2-1.)+1.,D=a2/(PI*dg*dg),F=f0+(1.-f0)*p5(1.-vh);
  c+=uSunE*sunV*min(D*F*max(nl,0.)/(4.*max(nv*max(nl,.05),.02)),12.);
  float Fr=f0+(1.-f0)*p5(1.-nv);vec3 R=reflect(-V,N);R.y=abs(R.y*.9)+.05;
  c+=min(dome(normalize(R),clamp(log2(rough*170.),0.,6.5)),vec3(2.2))*Fr*ao*(1.-rough*1.1);
  return c;}
`;
const fs = fsHead + `
void main(){vec3 V=normalize(uCam-vP),N=normalize(vN+1e-5);if(dot(N,V)<0.)N=mix(N,-N,step(.5,vM.x)*step(vM.x,1.5));
  float m=vM.x,ao=mix(.25,1.,vM.y);vec3 sv=sunThrough(vP);vec3 c;
  float n=texture(uN3,vL*2.3).b,n2=texture(uN3,vL*9.).g;
  if(m<.5){vec3 alb=vec3(.40,.215,.125)*mix(.86,1.12,n);alb=mix(alb,alb*vec3(1.12,.86,.80),smoothstep(.55,.8,n)*.5);
    float beads=smoothstep(.62,.80,texture(uN3,vL*17.).a)*.5;vec3 Nn=normalize(N+(vec3(n2,texture(uN3,vL*9.+.3).g,texture(uN3,vL*9.+.6).g)-.5)*.16);
    c=lit(alb,Nn,V,ao,mix(.42,.26,uWet*(.4+beads)),.035,.28,vec3(1.,.32,.18),sv);}
  else if(m<1.5){float side=smoothstep(.150,.158,abs(vL.x)-.10*clamp((.96-vL.y)/.40,0.,1.));float hem=smoothstep(.612,.606,vL.y)*smoothstep(.590,.596,vL.y);
    vec3 alb=mix(vec3(.030,.040,.055),uAccent,max(side,hem));alb*=mix(.75,1.,n);
    float w1=texture(uN3,vec3(vL.x*2.,vL.y*.9,vL.z*2.)).r,w2=texture(uN3,vec3(vL.x*2.+.02,vL.y*.9,vL.z*2.+.02)).r;N=normalize(N+vec3(w2-w1,.0,w1-w2)*2.2);
    if(!gl_FrontFacing)ao*=.35;c=lit(alb,N,V,ao,.52,.04,.15,vec3(0.),sv);}
  else if(m<2.5){vec3 q=vL*vec3(1.,.8,1.)*22.;float h=texture(uN3,q*.6).a;N=normalize(N+(vec3(h,texture(uN3,q*.6+.21).a,texture(uN3,q*.6+.43).a)-.5)*1.1);
    c=lit(vec3(.022,.016,.013)*mix(.5,1.5,h),N,V,ao*mix(.5,1.,h),.38,.05,.1,vec3(0.),sv);}
  else{float r=length(vL.xy-vec2(sign(vL.x)*.0345,1.6215));vec3 alb=mix(vec3(.02,.012,.008),vec3(.60,.57,.54),smoothstep(.0052,.0068,r)*step(.05,vL.z));c=lit(alb,N,V,ao*.8,.12,.04,.1,vec3(0.),sv);}
  float d=length(uCam-vP);c=mix(c,dome(normalize(vec3(-V.x,.03,-V.z)),4.5),1.-exp(-d*uFogK));o=vec4(finite(c),1.);}`;
const bvs = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aT;uniform mat4 uVP,uModel;out vec3 vP,vN,vL;out vec2 vM;void main(){vec4 w=uModel*vec4(aP,1.);vP=w.xyz;vN=mat3(uModel)*aN;vL=aT;vM=vec2(aP.y,aP.x);gl_Position=uVP*w;}`;
const bfs = fsHead + `uniform sampler2D uArt;
void main(){vec3 V=normalize(uCam-vP),N=normalize(vN+1e-5);if(dot(N,V)<0.)N=-N;vec3 sv=sunThrough(vP);vec3 alb;float ro=.10,f0=.045;
  if(vL.z>1.5){alb=vec3(.035,.04,.045);ro=.2;}
  else{alb=pow(texture(uArt,vec2(vL.x*.5+(vL.z>.5?.5:0.),vL.y)).rgb,vec3(2.2));
    if(vL.z<.5){float wax=texture(uN3,vec3(vL.xy*vec2(6.,34.),.2)).a*smoothstep(.10,.2,vL.y)*smoothstep(.80,.70,vL.y);ro=mix(.10,.42,wax);alb=mix(alb,vec3(.72),wax*.12);
      if(vL.y<.215&&vL.y>.045&&abs(vL.x-.5)<.36){float g=step(.35,fract(vL.y*210.))*step(.3,fract(vL.x*16.));alb=vec3(.022)*(1.+g);ro=.62;f0=.03;}}}
  vec3 c=lit(alb,N,V,1.,ro,f0,.12,vec3(0.),sv);float d=length(uCam-vP);c=mix(c,dome(normalize(vec3(-V.x,.03,-V.z)),4.5),1.-exp(-d*uFogK));o=vec4(finite(c),1.);}`;

export const BOARD = { len: 2.62, w: 0.50, th: 0.066 };
const rocker = t => 0.175 * Math.pow(Math.max(0, (t - 0.42) / 0.58), 2.1) + 0.060 * Math.pow(Math.max(0, (0.36 - t) / 0.36), 2);   // t 0 tail .. 1 nose
const outline = t => { const a = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.86) * 0.985 + 0.012), 0.72) * (1 - 0.22 * Math.pow(t, 3.2)); return Math.max(0.004, a * BOARD.w / 2 * 1.02 + (t < 0.03 ? 0.045 * (1 - t / 0.03) * 0 : 0)); };
function boardMesh() {
  const P = [], N = [], T = [], I = [], nl = 64, nr = 20;
  const pt = (i, j) => { const t = i / nl, a = j / nr * Math.PI * 2, w = outline(t), th = BOARD.th / 2 * Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * t)), 0.55), c = Math.cos(a), s = Math.sin(a);
    const z = Math.sign(c) * Math.pow(Math.abs(c), 0.62) * w, y = (s > 0 ? Math.pow(s, 0.75) * th * 0.95 : -Math.pow(-s, 0.45) * th * 0.80) + rocker(t); return [(t - 0.46) * BOARD.len, y, z]; };
  for (const top of [1, 0]) { const base = P.length / 3, h = nr / 2;
    for (let i = 0; i <= nl; i++) for (let k = 0; k <= h; k++) { const j = top ? k : k + h, p = pt(i, j), e = 0.35, du = sub(pt(Math.min(nl, i + e), j), pt(Math.max(0, i - e), j)), dv = sub(pt(i, j + e), pt(i, j - e)); let n = norm(cross(dv, du)); if ((n[1] > 0) !== !!top && Math.abs(n[1]) > 0.2) n = mul(n, -1); P.push(...p); N.push(...n); T.push(p[2] / BOARD.w + 0.5, i / nl, top ? 0 : 1); }
    for (let i = 0; i < nl; i++) for (let k = 0; k < h; k++) { const a = base + i * (h + 1) + k, b = a + h + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } }
  const fin = (t0, z0, h, chord, cant) => { const base = P.length / 3, x0 = (t0 - 0.46) * BOARD.len, y0 = rocker(t0) - BOARD.th * 0.38; for (const sd of [1, -1]) for (let i = 0; i <= 5; i++) for (const k of [0, 1]) { const a = i / 5, y = -a * h, ch = chord * (1 - a * a * 0.82), sw = a * a * chord * 0.75; P.push(x0 - sw + (k - 0.5) * ch, y0 + y, z0 + cant * a * h + sd * 0.004 * (1 - a)); N.push(0.1, 0, sd); T.push(k, a, 2); }
    for (const o of [0, 12]) for (let i = 0; i < 5; i++) { const a = base + o + i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } };
  fin(0.055, 0, 0.115, 0.115, 0); fin(0.13, 0.135, 0.112, 0.112, 0.12); fin(0.13, -0.135, 0.112, 0.112, -0.12);
  return { P: new Float32Array(P), N: new Float32Array(N), T: new Float32Array(T), I: new Uint16Array(I) };
}
export function boardArt(ticker, color, series) {   // deck and hull graphics: the asset's own chart runs the length of the board
  const c = document.createElement('canvas'); c.width = 512; c.height = 2048; const g = c.getContext('2d');
  g.fillStyle = '#efece4'; g.fillRect(0, 0, 512, 2048);
  const css = `rgb(${color.map(v => Math.round(255 * Math.pow(v, 1 / 2.2))).join()})`;
  for (const s of [0, 1]) { g.save(); g.beginPath(); g.rect(s * 256, 0, 256, 2048); g.clip(); g.translate(s * 256, 0);   // v runs tail(0) to nose(1), canvas is flipped on upload
    g.fillStyle = css; g.fillRect(0, s ? 0 : 1560, 256, s ? 2048 : 488); if (s) { g.fillStyle = '#efece4'; g.fillRect(0, 900, 256, 90); g.fillRect(0, 1030, 256, 24); }
    else { const lo = Math.min(...series), hi = Math.max(...series), n = series.length; g.beginPath(); g.moveTo(256, 480); for (let i = 0; i < n; i++) g.lineTo(256 - 26 - 168 * (series[i] - lo) / (hi - lo), 480 + 1090 * i / (n - 1)); g.lineTo(256, 1570); g.closePath(); g.fillStyle = css; g.fill(); }
    g.fillStyle = 'rgba(40,30,20,.55)'; g.fillRect(126.5, 0, 3, 2048);
    g.save(); g.translate(128, s ? 470 : 1790); g.rotate(-Math.PI / 2); g.scale(1, -1); g.rotate(Math.PI); g.scale(1, 1); g.fillStyle = s ? '#efece4' : '#efece4'; g.font = '800 92px "Archivo","Helvetica Neue",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ticker, 0, 0); g.restore(); g.restore(); }
  return c;
}
export class Surfer {
  static jobs(gl) { return { surfer: startProgram(gl, 'surfer', vs, fs), board: startProgram(gl, 'board', bvs, bfs) }; }
  constructor(gl, data) {
    this.gl = gl; this.d = data; const B = data.bones; this.ix = {}; B.forEach((b, i) => this.ix[b.n] = i); this.h = B.map(b => b.h); this.par = B.map(b => b.p === null ? -1 : this.ix[b.p]);
    this.R = B.map(() => M3.id); this.p = B.map(b => b.h.slice()); this.bone = new Float32Array(63 * 4);
    const v = b64(data.v), i = b64(data.i), vb = gl.createBuffer(), ib = gl.createBuffer(); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW); this.n = data.tris * 3;
    const A = (l, n, t, nz, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nz, 20, o); };
    A(0, 3, gl.SHORT, true, 0); A(1, 2, gl.UNSIGNED_BYTE, true, 6); A(2, 3, gl.BYTE, true, 8); A(3, 4, gl.UNSIGNED_BYTE, false, 12); A(4, 4, gl.UNSIGNED_BYTE, true, 16);
    const m = boardMesh(); this.vaoB = gl.createVertexArray(); gl.bindVertexArray(this.vaoB); [m.P, m.N, m.T].forEach((a, l) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.I, gl.STATIC_DRAW); this.nB = m.I.length; gl.bindVertexArray(null);
    this.accent = [0.9, 0.25, 0.04]; this.art = null; this.caps = new Float32Array(16);
  }
  setArt(canvas, color) {
    const gl = this.gl; if (this.art) gl.deleteTexture(this.art); this.accent = color; this.art = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.art);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (gl.extAniso) gl.texParameterf(gl.TEXTURE_2D, gl.extAniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.maxAniso));
  }
  set(n, R) { const i = this.ix[n], p = this.par[i]; this.R[i] = R; if (p >= 0) this.p[i] = add(this.p[p], M3.v(this.R[p], sub(this.h[i], this.h[p]))); }
  limb(a, b, c, target, pole, restHinge) {       // two-bone IK; returns end position
    const ia = this.ix[a], ib = this.ix[b], ic = this.ix[c], pr = this.par[ia], S = this.p[ia] = add(this.p[pr], M3.v(this.R[pr], sub(this.h[ia], this.h[pr])));
    const r1 = sub(this.h[ib], this.h[ia]), r2 = sub(this.h[ic], this.h[ib]), l1 = len(r1), l2 = len(r2); let d = sub(target, S), D = len(d); const mx = (l1 + l2) * 0.997; if (D > mx) { d = mul(d, mx / D); D = mx; } D = Math.max(D, restHinge ? Math.abs(l1 - l2) + 0.02 : (l1 + l2) * 0.60);   // arms never fold flat
    const u = norm(d), x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pv = norm(sub(pole, mul(u, dot(pole, u)))), E = mad(mad(S, u, x), pv, y), T = mad(S, u, D);
    const w = norm(cross(sub(E, S), sub(T, E))), rh = restHinge || norm(cross(r1, r2));
    const mk = (rest, now) => M3.mul(M3.frame(now, w), M3.t(M3.frame(rest, rh)));
    this.R[ia] = mk(r1, sub(E, S)); this.p[ib] = E; this.R[ib] = mk(r2, sub(T, E)); this.p[ic] = T; return T;
  }
  // t: targets in board space (+x nose, +y deck normal, -z toward the wave when riding down the line)
  solve(t) {
    const Y = [0, 1, 0]; const i0 = this.ix.pelvis; this.p[i0] = t.pelvis; this.R[i0] = t.Rp; this.set('spine', M3.mix(t.Rp, t.Rc, 0.45)); this.set('chest', t.Rc); this.set('neck', M3.mix(t.Rc, t.Rh, 0.5)); this.set('head', t.Rh);
    this.set('clavR', M3.mul(t.Rc, M3.axis([0, 0, 1], -(t.shR || 0)))); this.set('clavL', M3.mul(t.Rc, M3.axis([0, 0, 1], (t.shL || 0))));
    this.limb('armR', 'foreR', 'handR', t.handR, t.elR); this.R[this.ix.handR] = M3.mul(this.R[this.ix.foreR], t.wrR || M3.id);
    this.limb('armL', 'foreL', 'handL', t.handL, t.elL); this.R[this.ix.handL] = M3.mul(this.R[this.ix.foreL], t.wrL || M3.id);
    this.limb('thighR', 'shinR', 'footR', t.footR, t.knR, [1, 0, 0]); this.R[this.ix.footR] = t.RfR; this.set('toeR', t.RfR);
    this.limb('thighL', 'shinL', 'footL', t.footL, t.knL, [1, 0, 0]); this.R[this.ix.footL] = t.RfL; this.set('toeL', t.RfL);
    for (let i = 0; i < this.h.length; i++) { const R = this.R[i], q = sub(this.p[i], M3.v(R, this.h[i])); for (let r = 0; r < 3; r++) { const o = i * 12 + r * 4; this.bone[o] = R[0][r]; this.bone[o + 1] = R[1][r]; this.bone[o + 2] = R[2][r]; this.bone[o + 3] = q[r]; } }
  }
  world(model, p) { return [model[0] * p[0] + model[4] * p[1] + model[8] * p[2] + model[12], model[1] * p[0] + model[5] * p[1] + model[9] * p[2] + model[13], model[2] * p[0] + model[6] * p[1] + model[10] * p[2] + model[14]]; }
  updateCaps(model, bodyModel) { const c = this.caps, P = [this.world(bodyModel, this.p[this.ix.chest]), this.world(bodyModel, this.p[this.ix.pelvis]), this.world(model, [0.55, 0.05, 0]), this.world(model, [-0.55, 0.05, 0])], r = [0.26, 0.27, 0.42, 0.42]; P.forEach((p, i) => { c[i * 4] = p[0]; c[i * 4 + 1] = p[1]; c[i * 4 + 2] = p[2]; c[i * 4 + 3] = r[i]; }); return c; }
  draw(R, U, s) {
    const gl = this.gl, P = R.P; if (!s.rider || s.rider.hidden) return;
    const o = { ...U, uAccent: this.accent, uWet: 1, uMc: this.d.center, uMs: this.d.scale, uBone: this.bone };
    gl.useProgram(P.surfer.p); setU(gl, P.surfer, { ...o, uModel: s.rider.body || s.rider.board }); gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0);
    gl.useProgram(P.board.p); setU(gl, P.board, { ...o, uModel: s.rider.board, uArt: this.art }); gl.bindVertexArray(this.vaoB); gl.drawElements(gl.TRIANGLES, this.nB, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
  }
}
