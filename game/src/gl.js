// Thin WebGL2 helpers. No engine, no library.
export function makeGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) return null;
  gl.extCBF = gl.getExtension('EXT_color_buffer_float');
  gl.extCBHF = gl.getExtension('EXT_color_buffer_half_float');
  gl.extAniso = gl.getExtension('EXT_texture_filter_anisotropic');
  gl.maxAniso = gl.extAniso ? gl.getParameter(gl.extAniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
  gl.extPar = gl.getExtension('KHR_parallel_shader_compile');
  return gl;
}
export function startProgram(gl, name, vs, fs) {
  const p = gl.createProgram(), sh = [];
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); sh.push([o, s]);
  }
  gl.linkProgram(p);
  return { p, sh, name };
}
export function finishProgram(gl, j) {
  if (!gl.getProgramParameter(j.p, gl.LINK_STATUS)) {
    let msg = gl.getProgramInfoLog(j.p) || '';
    for (const [o, s] of j.sh) if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(o) || '';
      const m = /0:(\d+)/.exec(log), n = m ? +m[1] : 0, l = s.split('\n');
      msg += '\n' + log + (n ? '\n' + l.slice(Math.max(0, n - 3), n + 2).map((x, i) => (Math.max(0, n - 3) + i + 1) + ': ' + x).join('\n') : '');
    }
    throw new Error('Shader ' + j.name + ': ' + msg);
  }
  const u = {}, n = gl.getProgramParameter(j.p, gl.ACTIVE_UNIFORMS);
  let unit = 0;
  gl.useProgram(j.p);
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(j.p, i), nm = a.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(j.p, a.name);
    u[nm] = { loc, type: a.type, size: a.size };
    if (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D || a.type === gl.SAMPLER_2D_ARRAY) { u[nm].unit = unit; gl.uniform1i(loc, unit++); }
  }
  for (const [o] of j.sh) gl.deleteShader(o);
  return { p: j.p, u, name: j.name };
}
export function setU(gl, prog, vals) {
  for (const k in vals) {
    const a = prog.u[k]; if (!a) continue;
    const v = vals[k];
    switch (a.type) {
      case gl.FLOAT: a.size > 1 ? gl.uniform1fv(a.loc, v) : gl.uniform1f(a.loc, v); break;
      case gl.INT: case gl.BOOL: gl.uniform1i(a.loc, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(a.loc, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(a.loc, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(a.loc, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(a.loc, false, v); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(a.loc, false, v); break;
      case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + a.unit); gl.bindTexture(gl.TEXTURE_3D, v); break;
      case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + a.unit); gl.bindTexture(gl.TEXTURE_2D, v); break;
    }
  }
}
export function tex2D(gl, w, h, ifmt, fmt, type, data, o = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null);
  const f = o.filter === undefined ? gl.LINEAR : o.filter;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrapS || o.wrap || gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.wrapT || o.wrap || gl.CLAMP_TO_EDGE);
  if (o.mips) { gl.generateMipmap(gl.TEXTURE_2D); if (o.aniso && gl.extAniso) gl.texParameterf(gl.TEXTURE_2D, gl.extAniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, gl.maxAniso)); }
  return t;
}
export function texImage(gl, img, o = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrapS || o.wrap || gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.wrapT || o.wrap || gl.CLAMP_TO_EDGE);
  if (o.mips) { gl.generateMipmap(gl.TEXTURE_2D); if (o.aniso && gl.extAniso) gl.texParameterf(gl.TEXTURE_2D, gl.extAniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, gl.maxAniso)); }
  return t;
}
export function fbo(gl, colors, depth) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  if (colors.length > 1) gl.drawBuffers(colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer incomplete 0x' + s.toString(16));
  return f;
}
// ---- small vector / matrix kit (column major)
export const V3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
export const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  look(e, c, u) { const z = V3.norm(V3.sub(e, c)), x = V3.norm(V3.cross(u, z)), y = V3.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V3.dot(x, e), -V3.dot(y, e), -V3.dot(z, e), 1]); },
  inv(m) {
    const o = new Float32Array(16), a = m; const b = [];
    b[0] = a[0] * a[5] - a[1] * a[4]; b[1] = a[0] * a[6] - a[2] * a[4]; b[2] = a[0] * a[7] - a[3] * a[4]; b[3] = a[1] * a[6] - a[2] * a[5]; b[4] = a[1] * a[7] - a[3] * a[5]; b[5] = a[2] * a[7] - a[3] * a[6];
    b[6] = a[8] * a[13] - a[9] * a[12]; b[7] = a[8] * a[14] - a[10] * a[12]; b[8] = a[8] * a[15] - a[11] * a[12]; b[9] = a[9] * a[14] - a[10] * a[13]; b[10] = a[9] * a[15] - a[11] * a[13]; b[11] = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
    o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d;
    o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d;
    o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d;
    o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d;
    return o;
  },
};
