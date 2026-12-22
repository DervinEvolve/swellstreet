// Turns a price series into a ridable wave: distance along the wave is time, crest height is price.
const DAY = 864e5;
export const COLORS = {   // linear RGB accents used on the board and shorts, css used in the HUD
  btc: ['#f7931a', [0.93, 0.29, 0.010]], eth: ['#8c9cff', [0.26, 0.33, 1.0]], sol: ['#17e0a2', [0.010, 0.74, 0.36]], doge: ['#e8c34a', [0.80, 0.54, 0.07]], nvda: ['#8fd400', [0.27, 0.66, 0.0]], tsla: ['#ff3b3f', [1.0, 0.045, 0.05]],
  aapl: ['#a3b7c9', [0.72, 0.80, 0.89]], mstr: ['#ff6a2b', [1.0, 0.145, 0.024]], coin: ['#3f7bff', [0.05, 0.20, 1.0]], pltr: ['#8ea9c1', [0.30, 0.42, 0.56]], hood: ['#a9de12', [0.45, 0.80, 0.006]], gold: ['#ffcf4a', [1.0, 0.62, 0.07]], wti: ['#ff8f6b', [1.0, 0.27, 0.147]], vix: ['#ff5ea8', [1.0, 0.11, 0.39]],
};
export const colorOf = id => COLORS[id.replace(/\d+$/, '')] || ({ spx29: COLORS.aapl, spx00: ['#6fd0ff', [0.16, 0.63, 1.0]] })[id] || ['#ffffff', [0.9, 0.9, 0.9]];
// A gaussian average over neighbouring prices: daily noise out, real swings in
const smooth = (a, s) => { const R = Math.ceil(s * 3), n = a.length, g = []; for (let k = -R; k <= R; k++) g.push(Math.exp(-k * k / (2 * s * s))); return a.map((_, i) => { let q = 0, v = 0; for (let k = -R; k <= R; k++) { const j = i + k; if (j < 0 || j >= n) continue; const w = g[k + R]; q += w; v += w * a[j]; } return v / q; }); };
export const HIGH = 0.70, LOW = 0.24, SAFE = 0.36;           // where to ride while the price rises, and while it falls
export const bet = q => Math.min(1, Math.max(0, (q - SAFE) / 0.36));   // height on the face -> share of the price move your money feels: none in the lower third, all of it near the top
const MOST = 22;                               // swings in a ride
export class Ride {
  constructor(m) {
    this.m = m; this.p = m.p; const t0 = Date.parse(m.start + 'T00:00:00Z'); this.t = m.t || m.d.map(d => t0 + d * DAY); this.live = m.kind === 'live';
    this.Hlo = 6.5; this.Hhi = 21.5; this.color = colorOf(m.id); this.usd = !/^(vix|spx)/.test(m.id); this.prep();
  }
  // everything derived from the prices; runs again when live prices arrive
  prep() {
    const n = this.n = this.p.length, a = this.ls = smooth(this.p.map(Math.log), this.live ? 4 : 1.6); this._tags = null; if (this.live) this._wh = this._sc = null;
    const first = this.lo === undefined; if (first) { this.lo = Math.exp(Math.min(...a)); this.hi = Math.exp(Math.max(...a)); this.log = this.m.log || this.hi / this.lo > 3.2; }
    // rises and falls: the extremes of the smoothed price, with the smallest wobbles merged into their neighbours
    let ex, floor = 0.030 * Math.log(this.hi / this.lo); const amp = i => Math.abs(a[ex[i + 1]] - a[ex[i]]);
    for (let pass = 0; pass < 5; pass++, floor *= 0.62) { ex = [0]; for (let i = 1; i < n - 1; i++) if ((a[i] - a[i - 1]) * (a[i + 1] - a[i]) < 0) ex.push(i); ex.push(n - 1);
    while (ex.length > 4) { let k = 0; for (let i = 1; i < ex.length - 1; i++) if (amp(i) < amp(k)) k = i; if (amp(k) >= floor && ex.length <= MOST + 1) break; if (k === 0) ex.splice(1, 1); else if (k === ex.length - 2) ex.splice(k, 1); else ex.splice(k, 2); }
    if (ex.length > 15) break; }
    const sw = []; for (let i = 0; i < ex.length - 1; i++) { const g = a[ex[i + 1]] - a[ex[i]], d = g >= 0 ? 1 : -1, L = sw[sw.length - 1]; if (L && L.d === d) { L.i1 = ex[i + 1]; L.g += g; } else sw.push({ i0: ex[i], i1: ex[i + 1], d, g }); }
    // every swing gets room to be read and ridden: time runs slower through fast moves and quicker through quiet ones (live minutes keep even steps, so the wave behind you never shifts)
    const mean = sw.reduce((q, w) => q + Math.abs(w.g), 0) / sw.length; let x = 0; sw.forEach((w, i) => { w.x0 = x; x += this.live ? (w.i1 - w.i0) * 7 : Math.min(140, Math.max(66, 50 + 46 * Math.sqrt(Math.abs(w.g) / mean))) + (i ? 0 : 26); w.x1 = x; }); this.sw = sw; this.len = x;
    sw.slice(1).filter(w => w.d < 0 && w.x1 - w.x0 > 88).sort((p, q) => p.g - q.g).slice(0, 5).forEach(w => { w.big = true; });      // the biggest drops throw a barrel
    // how much the top of the wave multiplies price moves: set so that riding every swing well grows the money four to five times over
    if (first) { let U = 0, D = 0; for (const w of sw) w.d > 0 ? U += w.g : D -= w.g; this.lev = 1.5 / Math.max(0.004, bet(HIGH) * U - bet(LOW) * D); }
  }
  si(x) { const s = this.sw; let i = 0; while (i < s.length - 1 && x >= s[i].x1) i++; return i; }
  swing(x) { return this.sw[this.si(x)]; }
  // the good line: high through every rise, low through every fall, moving over just before each turn
  path(x) { const s = this.sw, L = 21, lead = 9; let i = 0; while (i < s.length - 1 && x >= s[i].x1 - lead + L) i++; const q = w => w.d > 0 ? HIGH : LOW, a = s[i], b = s[i + 1]; if (!b) return q(a); const t = Math.min(1, Math.max(0, (x - (a.x1 - lead - L)) / (2 * L))); return q(a) + (q(b) - q(a)) * t * t * (3 - 2 * t); }
  // days when the most money moved, spaced out so each one gets its moment
  whales() {
    if (this._wh) return this._wh; const w = this.m.w, out = []; if (!w) return this._wh = out; const t0 = Date.parse(this.m.start + 'T00:00:00Z');
    for (const calm of [true, false]) for (const [day, v] of w.e) { const t = w.ms ? day : t0 + day * DAY; let i = 0; while (i < this.n - 2 && this.t[i + 1] <= t) i++; const x = this.xOf(i + (t - this.t[i]) / (this.t[i + 1] - this.t[i])), k = this.swing(x - 45); if (out.length >= (this.live ? 5 : 7) || x < 130 || x > this.len - 90 || calm && (k.big || this.swing(x).big) || out.some(o => Math.abs(o.x - x) < (this.live ? 270 : 175))) continue; if (!calm) { k.big = false; this.swing(x).big = false; } out.push({ x, v, t, up: v > 0, k: w.k }); }
    return this._wh = out.sort((a, b) => a.x - b.x);
  }
  // schools of fish: how the small traders leaned around that time, wherever there is room between the whales
  schools() {
    if (this._sc) return this._sc; const f = this.m.f, out = []; if (!f || !f.small) return this._sc = out; const W = this.whales(), half = 9e5;
    for (let x = 150; x < this.len - 100; x += 10) {
      const c = this.swing(x - 30); if (c.big || this.swing(x + 30).big || W.some(w => w.x - x < 128 && x - w.x < 100) || out.length && x - out[out.length - 1].x < 260) continue;
      const t = this.time(x); let b = 0, s = 0; for (const [k, p, q] of f.small) if (Math.abs(k * 1000 + 15e4 - t) <= half) { b += p; s += q; } if (b + s >= 16) out.push({ x, t, buys: b, sells: s, up: b >= s });
    }
    return this._sc = out;
  }
  norm(v) { return Math.min(1.12, Math.max(-0.12, this.norm0(v))); }
  norm0(v) { return this.log ? Math.log(v / this.lo) / Math.log(this.hi / this.lo) : (v - this.lo) / (this.hi - this.lo); }
  hOf(v) { return this.Hlo + (this.Hhi - this.Hlo) * this.norm(v); }
  idx(x) { if (x <= 0) return 0; if (x >= this.len) return this.n - 1; const w = this.swing(x); return w.i0 + (w.i1 - w.i0) * (x - w.x0) / (w.x1 - w.x0); }
  xOf(i) { const w = this.sw.find(w => i <= w.i1) || this.sw[this.sw.length - 1]; return w.x0 + (w.x1 - w.x0) * (i - w.i0) / (w.i1 - w.i0); }
  at(a, x) { const i = this.idx(x), k = Math.min(i | 0, this.n - 2), f = i - k; return a[k] * (1 - f) + a[k + 1] * f; }
  price(x) { return this.at(this.p, x); }
  trend(x) { return this.at(this.ls, x); }      // log of the smoothed price: what the wave, and your money, follow
  time(x) { return this.at(this.t, x); }
  apply(wave) {
    const h = this.ls.map(v => this.hOf(Math.exp(v))), raw = x => this.at(h, x), R = 8, g = []; let q = 0; for (let i = -R; i <= R; i++) { const w = Math.exp(-i * i / 20); g.push(w); q += w; }
    wave.setHeights(x => { let s = 0; for (let i = -R; i <= R; i++) s += g[i + R] * raw(x + i); return s / q; });
  }
  // price tags on the crest: the turning points of the chart
  tags() {
    if (this._tags) return this._tags; const out = this.sw.slice(1).map(w => { const near = [-2, -1, 0, 1, 2].map(k => Math.min(this.n - 1, Math.max(0, w.i0 + k))), i = near.reduce((a, b) => (this.p[b] - this.p[a]) * -w.d > 0 ? b : a); return { i, x: w.x0, p: this.p[i], t: this.t[i] }; });
    out.push({ i: this.n - 1, x: this.len, p: this.p[this.n - 1], t: this.t[this.n - 1], end: true }); return this._tags = out;
  }
  fmt(v) { const d = this.m.dec; return (this.usd ? '$' : '') + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  when(t) { return this.live ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', ...(this.t[this.n - 1] - this.t[0] > 432e5 ? { weekday: 'short' } : {}) }) : this.m.every === 'monthly' ? this.date(t, { month: 'short', year: 'numeric' }) : this.date(t); }
  short(t) { return this.live ? this.when(t) : this.date(t, this.m.every === 'monthly' ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' }); }
  date(t, o) { return new Date(t).toLocaleDateString('en-US', { timeZone: 'UTC', ...(o || { month: 'short', day: 'numeric', year: 'numeric' }) }); }
}
