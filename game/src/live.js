// Live prices and trades. The website serves them from /api; inside claude.ai outside data is blocked,
// so there the game keeps to its saved history and none of this runs.
const DAY = 864e5, CB = { btc: 'BTC-USD', eth: 'ETH-USD', sol: 'SOL-USD', doge: 'DOGE-USD' }, DEC = { btc: 0, doge: 5 };
export const ONLINE = !window.claude && /^https?:$/.test(location.protocol) && !/\.(claude\.ai|claudeusercontent\.com|frame\.localhost)$/.test(location.hostname);
async function get(url, ms = 8000) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } }
export const prices = async () => { const j = await get('/api/now', 9000); if (!j.q || !j.live) throw new Error('no prices'); return j; };
// the saved year carried on to this minute
export function upToNow(m, q) {
  const t0 = Date.parse(m.start + 'T00:00:00Z'), d = m.d.slice(), p = m.p.slice(); for (const [s, v] of q.d) { const k = Math.round((s * 1000 - t0) / DAY); if (k > d[d.length - 1] && v > 0) { d.push(k); p.push(v); } else if (k === d[d.length - 1] && s === q.d[q.d.length - 1][0]) p[p.length - 1] = v; }
  let i = 0; while (d[i] < d[d.length - 1] - 366) i++; return { ...m, d: d.slice(i), p: p.slice(i), now: q.p };
}
// the last hours of one market, in even steps
async function bars(id) { try { return await get('/api/live?m=' + id); } catch (e) { if (!CB[id]) throw e; const a = (await get(`https://api.exchange.coinbase.com/products/${CB[id]}/candles?granularity=60`, 6000)).map(b => [b[0], +b[4]]).filter(b => b[1] > 0).sort((x, y) => x[0] - y[0]); return { m: id, src: 'Coinbase', step: 60, t: a.map(b => b[0]), p: a.map(b => b[1]) }; } }
const trades = async id => { if (!CB[id]) return null; try { return await get('/api/flow?m=' + id, 14000); } catch { return null; } };
const put = (m, f) => { if (!f || !f.big) return m; m.w = { k: 'trade', ms: true, src: f.src, e: f.big.map(([t, usd, up]) => [t * 1000, up ? usd : -usd]) }; m.f = f; return m; };
export async function liveMarket(base) {
  const [b, f] = await Promise.all([bars(base.id), Promise.race([trades(base.id), new Promise(r => setTimeout(r, 6000, null))])]); if (!b.t || b.t.length < 60) throw new Error('too few prices');
  return put({ ...base, kind: 'live', src: b.src, step: b.step, every: 'live', log: 0, dec: DEC[base.id] ?? 2, t: b.t.map(s => s * 1000), p: b.p, w: null, f: null }, f);
}
export class Tail {     // keeps the end of the wave growing while you ride toward it, and lets new trades surface
  constructor(ride, apply) {
    this.stop = false; const id = ride.m.id, step = ride.m.step * 1000; let n = 0;
    this.h = setInterval(async () => {
      try {
        const c = await bars(id), f = ++n % 5 === 0 ? await trades(id) : null; if (this.stop) return; let k = 0;
        c.t.forEach((s, i) => { const t = s * 1000, last = ride.t[ride.n - 1], p = c.p[i]; if (t === last && p !== ride.p[ride.n - 1]) { ride.p[ride.n - 1] = p; k++; } else if (t > last) { ride.t.push(t); ride.p.push(p); ride.n++; k++; } });
        if (f) { put(ride.m, f); k++; } if (k) { ride.prep(); apply(); }
      } catch { /* keep riding on what we have */ }
    }, step === 6e4 ? 12000 : 30000);
  }
  end() { this.stop = true; clearInterval(this.h); }
}
