import { makeGL, startProgram, finishProgram, setU, tex2D, texImage, fbo, M4, V3 } from './gl.js';
import { NU, NR, HN, NE, IDX, buildLight, buildEnvelope, C } from './wave.js';
import { oceanPatch, noise3D } from './seatex.js';
import { oceanVS, oceanFS } from './glsl/ocean.js';
import { fullVS, skyFS, postFS } from './glsl/sky.js';
import { mistFS, mistUpFS, dropVS, dropFS } from './glsl/air.js';

export const asset = f => new URL('assets/' + f, document.baseURI).href;
export const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src)); i.src = src; });

// the three foam layers are stored side by side in grey, which keeps their detail in a third of the size; here they become red, green and blue
function foamLayers(img) {
  const N = 1024, P = 16, W = N + 2 * P, c = document.createElement('canvas'); c.width = 3 * W; c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const s = g.getImageData(0, 0, 3 * W, N).data, o = new ImageData(N, N), d = o.data; for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) { const i = (y * 3 * W + x + P) * 4; d[k] = s[i]; d[k + 1] = s[i + W * 4]; d[k + 2] = s[i + 2 * W * 4]; d[k + 3] = 255; } return o;
}
export const LOOKS = {   // water and grade per sky
  golden: { deep: [0.005, 0.066, 0.108], glow: [0.07, 0.54, 0.86], air: [0.32, 0.60, 0.68], abs: [0.38, 0.088, 0.064], exp: 0.92, tint: [1.0, 0.99, 0.99], sat: 1.08, fog: 1 / 9000, sunVis: 1, bloom: 0.055, fill: 1.45 },
  clear: { deep: [0.004, 0.050, 0.100], glow: [0.04, 0.34, 0.46], air: [0.26, 0.58, 0.68], abs: [0.40, 0.100, 0.062], exp: 0.62, tint: [1.0, 1.0, 1.0], sat: 1.06, fog: 1 / 14000, sunVis: 1, bloom: 0.040, fill: 1.25 },
  storm: { deep: [0.009, 0.050, 0.062], glow: [0.10, 0.52, 0.58], air: [0.30, 0.48, 0.50], abs: [0.40, 0.120, 0.102], exp: 1.24, tint: [0.97, 1.0, 1.04], sat: 0.94, fog: 1 / 5500, sunVis: 0.55, bloom: 0.055, fill: 1.35 },
  dusk: { deep: [0.010, 0.050, 0.100], glow: [0.20, 0.62, 1.60], air: [0.36, 0.52, 0.66], abs: [0.30, 0.110, 0.070], exp: 1.35, tint: [1.02, 0.97, 1.03], sat: 1.04, fog: 1 / 8000, sunVis: 0.75, bloom: 0.065, fill: 1.5 },
};

export class Renderer {
  constructor(canvas, q) {
    this.canvas = canvas; this.gl = makeGL(canvas); this.q = q; this.scale = 1; this.envs = {};
    if (!this.gl) throw new Error('nogl');
    if (!this.gl.extCBF && !this.gl.extCBHF) throw new Error('nofloat');
  }
  async init(progress = () => {}, wave) {
    const gl = this.gl; this.vao0 = gl.createVertexArray();
    const jobs = {
      ocean: startProgram(gl, 'ocean', oceanVS, oceanFS), sky: startProgram(gl, 'sky', fullVS, skyFS),
      down: startProgram(gl, 'down', fullVS, postFS.down), up: startProgram(gl, 'up', fullVS, postFS.up), final: startProgram(gl, 'final', fullVS, postFS.final),
      mist: startProgram(gl, 'mist', fullVS, mistFS(this.q.mist)), mistUp: startProgram(gl, 'mistUp', fullVS, mistUpFS), drops: startProgram(gl, 'drops', dropVS, dropFS),
      ...(this.extraJobs ? this.extraJobs(gl) : {}),
    };
    progress(0.1, 'Mixing sea water'); await tick();
    const p = oceanPatch(512); this.patch = p; this.tPatch = mipTex(gl, 512, p.data);
    progress(0.25, 'Mixing sea water'); await tick();
    const n = noise3D(64); this.tN3 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, this.tN3);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 64, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, n.data); gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    progress(0.4, 'Shaping the wave'); await tick();
    this.wave = wave; const s = wave.shape;
    const T = (w, h, d, i, f) => tex2D(gl, w, h, i, f, gl.FLOAT, d, { filter: gl.NEAREST });
    this.tA = T(NU, NR, s.A, gl.RGBA32F, gl.RGBA); this.tB = T(NU, NR, s.B, gl.RGBA32F, gl.RGBA); this.tC = T(NU, NR, null, gl.RGBA32F, gl.RGBA); this.tH = T(2048, 4, wave.H, gl.RG32F, gl.RG);
    this.tEnv = tex2D(gl, NE, NR, gl.R16F, gl.RED, gl.FLOAT, buildEnvelope(), { filter: gl.LINEAR });
    this.tZero = tex2D(gl, 1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); this.tTrail = this.tZero; this.trailM = [1e9, 0, 0, 0];
    this.buildMesh();
    progress(0.5, 'Loading foam');
    this.tFoam = texImage(gl, foamLayers(await loadImg(asset('foam3.webp'))), { wrap: gl.REPEAT, mips: true, aniso: 8 });
    this.skyMeta = await (await fetch(asset('sky.json'))).json();
    progress(0.6, 'Compiling light'); await tick();
    if (gl.extPar) for (let i = 0; i < 600 && Object.values(jobs).some(j => !gl.getProgramParameter(j.p, gl.extPar.COMPLETION_STATUS_KHR)); i++) await new Promise(r => setTimeout(r, 16));
    this.P = {}; for (const k in jobs) this.P[k] = finishProgram(gl, jobs[k]);
    if (this.extraInit) await this.extraInit(progress);
    progress(0.75, 'Loading sky');
  }
  buildMesh() {
    const gl = this.gl, dx = this.q.dx, X = [], near = [-60, 135];
    for (let x = near[0]; x <= near[1]; x += dx) X.push(x);
    for (let d = dx, x = near[1]; x < 6000;) { d *= 1.075; x += d; X.push(x); }
    for (let d = dx, x = near[0]; x > -6000;) { d *= 1.075; x -= d; X.unshift(x); }
    const Jc = []; for (let j = 0; j < NU; j++) { const face = j >= IDX.trough - 40 && j <= IDX.crest + 26; if (this.q.colStep > 1 && j % this.q.colStep && !(j === NU - 1) && (this.q.colStep > 2 || !face || j % 2)) { if (![IDX.trough, IDX.wall, IDX.root, IDX.tipIn, IDX.tipOut, IDX.crest].includes(j)) continue; } Jc.push(j); }
    const nx = X.length, nj = Jc.length, v = new Float32Array(nx * nj * 2); let k = 0;
    for (const x of X) for (const j of Jc) { v[k++] = x; v[k++] = j; }
    const ix = new Uint32Array((nx - 1) * (nj - 1) * 6); k = 0;
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nj - 1; j++) { const a = i * nj + j, b = a + nj; ix[k++] = a; ix[k++] = b; ix[k++] = a + 1; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b + 1; }
    this.vaoSea = gl.createVertexArray(); gl.bindVertexArray(this.vaoSea);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null); this.nSea = ix.length; this.seaDx = dx;
  }
  async setEnv(name) {
    const gl = this.gl;
    if (!this.envs[name]) {
      const old = Object.keys(this.envs).filter(k => k !== this.envName); if (old.length >= this.q.skies) { gl.deleteTexture(this.envs[old[0]].sky); gl.deleteTexture(this.envs[old[0]].dome); delete this.envs[old[0]]; }
      const [a, b] = await Promise.all([loadImg(asset(`sky_${name}.webp`)), loadImg(asset(`dome_${name}.jpg`))]);
      this.envs[name] = { sky: texImage(gl, a, {}), dome: texImage(gl, b, { mips: true, wrapS: gl.REPEAT }), ...this.skyMeta[name], look: LOOKS[name], light: buildLight(this.skyMeta[name].dir) };
    }
    const e = this.env = this.envs[name]; this.envName = name;
    gl.bindTexture(gl.TEXTURE_2D, this.tC); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NU, NR, gl.RGBA, gl.FLOAT, e.light);
  }
  uploadHeights(a = 0, b = HN) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tH); for (let r = a >> 11; r <= Math.min(3, (b - 1) >> 11); r++) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r, 2048, 1, gl.RG, gl.FLOAT, this.wave.H, r * 4096); }
  resize(w, h) {
    const gl = this.gl; w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (this.w === w && this.h === h) return; this.w = w; this.h = h;
    if (this.colorOnly) gl.deleteFramebuffer(this.colorOnly); for (const t of this.rt || []) { gl.deleteTexture(t.t); if (t.d) gl.deleteTexture(t.d); gl.deleteFramebuffer(t.f); }
    const mk = (w, h, depth) => { const t = tex2D(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), d = depth ? tex2D(gl, w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, { filter: gl.NEAREST }) : null; return { t, d, w, h, f: fbo(gl, [t], d) }; };
    this.main = mk(w, h, true); this.rt = [this.main]; this.colorOnly = fbo(gl, [this.main.t]); this.mips = [];
    for (let i = 0, a = w, b = h; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const m = mk(a, b); this.mips.push(m); this.rt.push(m); }
    const k = this.q.mistDiv; this.mist = mk(Math.ceil(w / k), Math.ceil(h / k)); this.rt.push(this.mist);
        if (this.extraResize) this.extraResize(w, h, mk);
  }
  camera(c) {
    const asp = this.w / this.h, view = M4.look(c.eye, c.at, c.up || [0, 1, 0]), proj = M4.persp(c.fov, asp, 0.25, 14000), vp = M4.mul(proj, view);
    return { vp, ivp: M4.inv(vp), view, proj, eye: c.eye, fwd: V3.norm(V3.sub(c.at, c.eye)) };
  }
  common(s, cam) {
    const e = this.env, l = e.look, w = this.wave;
    return {
      uTabA: this.tA, uTabB: this.tB, uTabC: this.tC, uHgt: this.tH, uEnv: this.tEnv, uPatch: this.tPatch, uFoam: this.tFoam, uN3: this.tN3, uDome: e.dome, uSky: e.sky, uTrail: this.tTrail, uTrailM: this.trailM,
      uCurl: [w.xc, w.Hc, s.time, s.peel || 14], uSea: [s.flow, s.chop, w.x0, s.wind || 6], uSunDir: e.dir, uSunE: e.sun.map(v => v * l.sunVis), uSunVis: l.sunVis, uFill: l.fill, uAbs: l.abs, uDeep: l.deep, uGlow: l.glow, uAir: l.air, uFogK: l.fog,
      uSH: this.shFlat(e), uVP: cam.vp, uIVP: cam.ivp, uCam: cam.eye, uFoamAmt: s.foam === undefined ? 1 : s.foam, uRider: s.riderCaps || new Float32Array(16), uWh: this.wh || [0, 0, 0, 0], uFi: this.fi || [0, 0, 0, 0], uTime: s.time, uRef: Math.round(s.ref / (this.seaDx * 4)) * this.seaDx * 4,
    };
  }
  foamC() { const e = this.env, f = e.look.fill * 0.86 / Math.PI, sh = e.sh; const g = [0, 1, 2].reduce((a, i) => a + (sh[0][i] + sh[1][i] * 0.8 - sh[6][i]) * f / 3, 0) * 1.25; return [g * 0.95, g, g * 1.04]; }
  shFlat(e) { return e.shf || (e.shf = new Float32Array(e.sh.flat())); }
  frame(s) {
    const gl = this.gl, cam = this.camera(s.cam), U = this.common(s, cam); this.U = U; this.cam = cam;
    if (this.preFrame) this.preFrame(s, U, cam);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.f); gl.viewport(0, 0, this.w, this.h); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (this.drawSolid) this.drawSolid(s, U, cam);
    let p = this.P.ocean; gl.useProgram(p.p); setU(gl, p, U); gl.bindVertexArray(this.vaoSea); gl.drawElements(gl.TRIANGLES, this.nSea, gl.UNSIGNED_INT, 0);
    p = this.P.sky; gl.useProgram(p.p); setU(gl, p, U); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
    this.air(s, U, cam);
    this.post(s);
  }
  air(s, U, cam) {
    const gl = this.gl, P = this.P, m = s.mist || [1, 1];
    Object.assign(U, { uMist: [m[0], m[1], 0, 0], uDepth: this.main.d, uJit: (s.frame || 0) * 0.618 % 1, uRes: [this.w * 0.5, this.h * 0.5], uCount: this.q.drops, uShutter: 0.014, uNF: [0.25, 14000] });
    gl.bindVertexArray(this.vao0);
    if (!this.lite) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.mist.f); gl.viewport(0, 0, this.mist.w, this.mist.h); gl.disable(gl.BLEND);
      gl.useProgram(P.mist.p); setU(gl, P.mist, U); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.colorOnly); gl.viewport(0, 0, this.w, this.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (!this.lite) { gl.useProgram(P.mistUp.p); setU(gl, P.mistUp, { uMistT: this.mist.t, uDepth: this.main.d, uPx: [1 / this.mist.w, 1 / this.mist.h], uNF: U.uNF }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.f); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(P.drops.p); setU(gl, P.drops, U); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.lite ? this.q.drops >> 1 : this.q.drops);   // slow devices skip the volumetrics
    if (this.drawSpray) this.drawSpray(s, U, cam);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  }
  post(s) {
    const gl = this.gl, P = this.P, l = this.env.look; gl.bindVertexArray(this.vao0); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(P.down.p); let src = this.main;
    this.mips.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h); setU(gl, P.down, { uSrc: src.t, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3); src = m; });
    gl.useProgram(P.up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.mips.length - 1; i > 0; i--) { const a = this.mips[i], b = this.mips[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); setU(gl, P.up, { uSrc: a.t, uPx: [1 / a.w, 1 / a.h], uK: 0.95 }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(P.final.p); setU(gl, P.final, { uSrc: this.main.t, uBloom: this.mips[0].t, uPx: [1 / this.w, 1 / this.h], uExp: l.exp * (s.exposure || 1), uTime: s.time, uBloomK: l.bloom, uSat: l.sat, uTint: l.tint, uFade: s.fade === undefined ? 1 : s.fade, uWhite: s.white || 0, uLens: s.lens || 0, uAsp: this.w / this.h, uFoamC: this.foamC(), uFoam: this.tFoam }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
// float mip chain built here, so it does not depend on the driver being able to render half floats for generateMipmap
function mipTex(gl, n, data) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); let d = data;
  for (let l = 0; ; l++) {
    gl.texImage2D(gl.TEXTURE_2D, l, gl.RGBA16F, n, n, 0, gl.RGBA, gl.FLOAT, d); if (n === 1) break;
    const m = n >> 1, o = new Float32Array(m * m * 4), r = n * 4; for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = (j * 2 * n + i * 2) * 4; for (let c = 0; c < 4; c++, k++) o[k] = (d[a + c] + d[a + 4 + c] + d[a + r + c] + d[a + r + 4 + c]) / 4; } d = o; n = m;
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (gl.extAniso) gl.texParameterf(gl.TEXTURE_2D, gl.extAniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.maxAniso)); return t;
}
const tick = () => new Promise(r => setTimeout(r, 0));
