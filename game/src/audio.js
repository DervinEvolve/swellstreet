// All sound is synthesised: surf roar, wind, board hiss, the hollow of the tube, and the price played as notes.
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export class Sound {
  constructor() { this.on = true; this.c = null; }
  start() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(), sr = c.sampleRate, n = sr * 5, mk = f => { const b = c.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) f(b.getChannelData(ch)); return b; };
    const fadeLoop = d => { const k = sr * 0.25 | 0; for (let i = 0; i < k; i++) { const t = i / k; d[i] = d[i] * Math.sqrt(t) + d[n - k + i] * Math.sqrt(1 - t); } };
    const white = mk(d => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; });
    const pink = mk(d => { let a = 0, b = 0, e = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; e = 0.57 * e + w * 1.0526913; d[i] = (a + b + e + w * 0.1848) * 0.16; } fadeLoop(d); });
    const brown = mk(d => { let a = 0; for (let i = 0; i < n; i++) { a = (a + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = a * 3.2; } fadeLoop(d); });
    this.white = white; const out = this.out = c.createGain(); out.gain.value = 0; const lp = this.muffle = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; lp.connect(comp); comp.connect(out); out.connect(c.destination);
    const loop = (b, type, f, q, pan = 0) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); let o = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p; } o.connect(lp); s.start(0, Math.random() * 4); return { g: g.gain, f: fl.frequency }; };
    this.rumble = loop(brown, 'lowpass', 150, 0.4, -0.2); this.roar = loop(pink, 'bandpass', 420, 0.35, -0.45); this.crash = loop(white, 'bandpass', 2300, 0.4, -0.5); this.wind = loop(pink, 'bandpass', 700, 0.7, 0.35); this.hiss = loop(white, 'highpass', 3600, 0.3, 0.05); this.carve = loop(white, 'bandpass', 1500, 0.5, 0.1);
    // the tube: short tuned feedback delays
    const tin = this.tubeIn = c.createGain(); tin.gain.value = 0; [0.0113, 0.0171, 0.0237].forEach((t, i) => { const d = c.createDelay(0.1); d.delayTime.value = t; const g = c.createGain(); g.gain.value = 0.62; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; tin.connect(d); d.connect(f); f.connect(g); g.connect(d); f.connect(lp); }); const tl = c.createBufferSource(); tl.buffer = pink; tl.loop = true; tl.connect(tin); tl.start();
    out.gain.setTargetAtTime(this.on ? 0.85 : 0, c.currentTime, 0.4);
  }
  mute(m) { this.on = !m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : 0.85, this.c.currentTime, 0.08); }
  set(p, v, k = 0.09) { p.setTargetAtTime(v, this.c.currentTime, k); }
  update(g, menu) {
    if (!this.c || this.c.state !== 'running') return; const s = g.s; if (!s) return; const near = cl(1.25 - s.xi * 0.24), sp = cl(s.V / 19), w = g.state === 'wipe', T = this.c.currentTime, breathe = 0.85 + 0.15 * Math.sin(T * 0.9) * Math.sin(T * 0.37), k = menu ? 0.55 : 1, u = w && g.wipe.sunk ? cl((g.wipe.t - 0.5) * 2) * cl(3.2 - g.wipe.t) : 0;
    this.set(this.rumble.g, (0.35 + 0.75 * near) * breathe * k); this.set(this.rumble.f, 120 + 120 * near); this.set(this.roar.g, (0.10 + 0.42 * near * near) * breathe * k); this.set(this.roar.f, 360 + 260 * near); this.set(this.crash.g, 0.085 * near * near * breathe * k * (1 - 0.5 * s.tube)); this.set(this.wind.g, (0.05 + 0.20 * sp * sp) * k * (s.air ? 1.6 : 1) * (1 - 0.6 * s.tube)); this.set(this.wind.f, 420 + 700 * sp);
    this.set(this.hiss.g, s.air || w || menu ? 0 : 0.012 + 0.030 * sp); this.set(this.carve.g, s.air || w || menu ? 0 : 0.16 * Math.pow(cl(Math.abs(s.om) / 2.4), 1.6) * sp, 0.05); this.set(this.carve.f, 900 + 1500 * sp); this.set(this.tubeIn.gain, 0.55 * s.tube * k); this.set(this.muffle.frequency, u > 0 ? 18000 * Math.pow(0.012, u) : 18000, 0.12);
  }
  note(n, up) { // price level picks a note on a pentatonic scale
    if (!this.c || !this.on) return; const c = this.c, t = c.currentTime, sc = [0, 2, 4, 7, 9], d = Math.round(cl(n) * 14), f = 196 * Math.pow(2, (sc[d % 5] + 12 * Math.floor(d / 5)) / 12), o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 3.99; const g2 = c.createGain(); g2.gain.value = up ? 0.22 : 0.07; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.036, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + 0.55); o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.muffle); o.start(t); o2.start(t); o.stop(t + 0.6); o2.stop(t + 0.6);
  }
  hit(kind) {
    if (!this.c) return; const c = this.c, t = c.currentTime, big = kind === 'wipe', s = c.createBufferSource(); s.buffer = this.white; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(big ? 3200 : 2600, t); f.frequency.exponentialRampToValueAtTime(big ? 160 : 400, t + (big ? 1.6 : 0.35)); const g = c.createGain(); g.gain.setValueAtTime(big ? 0.9 : 0.42, t); g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 2.0 : 0.45)); s.connect(f); f.connect(g); g.connect(this.muffle); s.start(t, Math.random() * 3); s.stop(t + 2.1);
    const o = c.createOscillator(), q = c.createGain(); o.frequency.setValueAtTime(big ? 95 : 120, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.35); q.gain.setValueAtTime(big ? 0.9 : 0.4, t); q.gain.exponentialRampToValueAtTime(0.001, t + 0.6); o.connect(q); q.connect(this.muffle); o.start(t); o.stop(t + 0.7);
  }
  whale(up) {   // two slow gliding tones, like a humpback a long way off
    if (!this.c || !this.on) return; const c = this.c, t = c.currentTime + 0.05, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.5); g.gain.setValueAtTime(0.13, t + 1.5); g.gain.exponentialRampToValueAtTime(0.0005, t + 3.0); f.connect(g); g.connect(this.muffle); g.connect(this.tubeIn);
    for (const [m, a] of [[1, 1], [2.01, 0.35], [3.02, 0.12]]) { const o = c.createOscillator(), q = c.createGain(), v = c.createOscillator(), vg = c.createGain(); q.gain.value = a; o.type = 'sine'; const [p0, p1, p2] = up ? [92, 150, 262] : [240, 160, 78]; o.frequency.setValueAtTime(p0 * m, t); o.frequency.exponentialRampToValueAtTime(p1 * m, t + 1.2); o.frequency.exponentialRampToValueAtTime(p2 * m, t + 2.7); v.frequency.value = 5.2; vg.gain.value = 3.2 * m; v.connect(vg); vg.connect(o.frequency); o.connect(q); q.connect(f); o.start(t); v.start(t); o.stop(t + 3.1); v.stop(t + 3.1); }
  }
  chime(n = 3) { if (!this.c || !this.on) return; for (let i = 0; i < n; i++) setTimeout(() => this.note(0.45 + i * 0.16, true), i * 85); }
}
