// Where each market's live price comes from. Everything here is public market data that needs no key.
//   Coinbase: crypto, gold (PAX Gold, one ounce per token) and crude oil futures.  Kraken: tokenized US shares, which trade day and night.
//   The VIX has no open live feed, so it is brought up to date once a day from the published closes.
const DAY = 86400, now = () => Math.floor(Date.now() / 1000);
const CB = { btc: 'BTC-USD', eth: 'ETH-USD', sol: 'SOL-USD', doge: 'DOGE-USD', gold: 'PAXG-USD' };
const KR = { nvda: 'NVDAxUSD', tsla: 'TSLAxUSD', aapl: 'AAPLxUSD', mstr: 'MSTRxUSD', coin: 'COINxUSD', pltr: 'PLTRxUSD', hood: 'HOODxUSD' };
export const BS = { btc: 'btcusd', eth: 'ethusd', sol: 'solusd', doge: 'dogeusd' };      // Bitstamp, for the size of every trade
export const LIVE = [...Object.keys(CB), ...Object.keys(KR), 'wti'];
export const STEP = id => BS[id] ? 60 : 300;      // seconds between points: a minute for crypto, five for the quieter markets
export const SRC = id => CB[id] ? 'Coinbase' : KR[id] ? 'Kraken' : id === 'wti' ? 'Coinbase oil futures' : 'Cboe';

export async function get(url, ms = 7000, as = 'json') {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: as === 'json' ? 'application/json' : 'text/plain', 'user-agent': 'swell-street (https://github.com/dervinevolve)' } });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`); return r[as]();
}
// One request upstream serves everyone who asks within `ttl` seconds. If a source goes quiet, its last good answer stands in for a while.
const memo = new Map();
export async function cached(key, ttl, fn, keep = 1800) {
  let m = memo.get(key); if (!m) memo.set(key, m = { at: -1e9, val: undefined, run: null }); if (now() - m.at < ttl) return m.val;
  m.run ??= fn().then(v => { m.val = v; m.at = now(); return v; }).finally(() => { m.run = null; });
  try { return await m.run; } catch (e) { if (m.val !== undefined && now() - m.at < keep) return m.val; throw e; }
}
const good = a => a.filter(([t, p]) => t > 0 && p > 0 && Number.isFinite(p)).sort((a, b) => a[0] - b[0]);
// even steps with no holes: a quiet stretch keeps its last price
export function even(a, step, end = now()) {
  const out = []; if (!a.length) return out; let i = 0, p = a[0][1]; const t0 = Math.floor(a[0][0] / step) * step;
  for (let t = t0; t <= Math.min(end, a[a.length - 1][0] + step - 1); t += step) { while (i < a.length && a[i][0] < t + step) p = a[i++][1]; out.push([t, p]); } return out;
}
const coinbase = async (id, step, from, to) => good((await get(`https://api.exchange.coinbase.com/products/${CB[id]}/candles?granularity=${step}&start=${new Date(from * 1000).toISOString()}&end=${new Date(to * 1000).toISOString()}`)).map(a => [a[0], +a[4]]));
const kraken = async (id, step, from) => { const j = await get(`https://api.kraken.com/0/public/OHLC?pair=${KR[id]}&interval=${step / 60}&asset_class=tokenized_asset&since=${from}`); if (j.error?.length) throw new Error('kraken ' + j.error[0]); const k = Object.keys(j.result).find(k => k !== 'last'); return good(j.result[k].map(a => [a[0], +a[4]])); };
// the last trade in every tokenized share, in one request
const tickers = async () => { const j = await get(`https://api.kraken.com/0/public/Ticker?pair=${Object.values(KR).join(',')}&asset_class=tokenized_asset`), o = {}; if (j.error?.length) throw new Error('kraken ' + j.error[0]); for (const id in KR) { const p = +j.result[KR[id]]?.c?.[0]; if (p > 0) o[id] = p; } return o; };
// the oil contract people trade most right now; contracts roll every month
const FUT = 'https://api.coinbase.com/api/v3/brokerage/market/products';
export const oilContract = () => cached('oil', 6 * 3600, async () => {
  const j = await get(FUT + '?product_type=FUTURE&contract_expiry_type=EXPIRING&limit=500', 9000), c = (j.products || []).filter(p => p.future_product_details?.contract_code === 'NOL' && Date.parse(p.future_product_details.contract_expiry) > Date.now()).sort((a, b) => b.volume_24h - a.volume_24h);
  if (!c.length) throw new Error('no oil contract'); return c[0].product_id;
}, 48 * 3600);
const GR = { 60: 'ONE_MINUTE', 300: 'FIVE_MINUTE', 86400: 'ONE_DAY' };
const futures = async (step, from, to) => { const id = await oilContract(); return good(((await get(`${FUT}/${id}/candles?start=${from}&end=${to}&granularity=${GR[step]}&limit=340`)).candles || []).map(a => [+a.start, +a.close])); };

// -> [[seconds, price], ...] at even steps, newest last
export const bars = id => cached('b' + id, STEP(id) === 60 ? 8 : 20, async () => {
  const step = STEP(id), to = now(), n = step === 60 ? 300 : 288; let a;
  if (CB[id]) a = await coinbase(id, step, to - step * 299, to);
  else if (KR[id]) a = await kraken(id, step, to - step * 700);
  else a = await futures(step, to - step * 330, to);
  a = even(a, step, to).slice(-n); if (a.length < 60) throw new Error('too few prices for ' + id); return a;
}, 900);
// -> daily closes since `from` (seconds, UTC midnight), the last one being the price right now
const weekday = t => { const d = new Date(t * 1000).getUTCDay(); return d > 0 && d < 6; };
export async function daily(id, from) {
  const to = now(); if (CB[id]) return cached('d' + id, 12, () => coinbase(id, DAY, Math.max(from, to - 299 * DAY), to));
  if (KR[id]) { const [a, q] = await Promise.all([cached('d' + id, 1800, () => kraken(id, DAY, from - DAY), DAY), cached('kt', 12, tickers).catch(() => ({}))]), t0 = Math.floor(to / DAY) * DAY, b = a.filter(([t]) => t >= from && t < t0 && weekday(t)), p = q[id] || a[a.length - 1][1]; return [...b, [t0, p]]; }
  if (id === 'wti') return (await cached('dwti', 20, () => futures(DAY, from, to))).filter(([t], i, a) => weekday(t) || i === a.length - 1);
  const csv = await cached('vix', 3600, () => get('https://raw.githubusercontent.com/datasets/finance-vix/main/data/vix-daily.csv', 7000, 'text'), 3 * DAY), L = csv.trim().split(/\r?\n/), h = L[0].split(','), c = h.indexOf('CLOSE'), d = h.indexOf('DATE');
  return good(L.slice(-400).map(r => r.split(',')).map(r => { const x = r[d]; const t = /^\d{4}-/.test(x) ? Date.parse(x + 'T00:00:00Z') : Date.UTC(+x.slice(6), +x.slice(0, 2) - 1, +x.slice(3, 5)); return [t / 1000, +r[c]]; })).filter(a => a[0] >= from);
}

// Every Bitstamp trade of the last day: { date (s), amount, price, type 0 = bought, 1 = sold }, newest first.
// Fills of one order share a second and a side, so they are added up before sizes are judged.
const WHALE = 5e4, FISH = 1e3;      // dollars in one order: at least this much, or less than this much
export function sortTrades(raw, from) {
  const orders = []; let o = null;
  for (let i = raw.length - 1; i >= 0; i--) { const a = raw[i], t = +a.date, usd = a.amount * a.price, buy = +a.type === 0; if (!(usd > 0) || t < from) continue; if (o && o.t === t && o.buy === buy) o.usd += usd; else orders.push(o = { t, usd, buy }); }
  const big = orders.filter(o => o.usd >= WHALE).sort((a, b) => b.usd - a.usd).slice(0, 48).map(o => [o.t, Math.round(o.usd), o.buy ? 1 : 0]);
  const bins = new Map(); let bb = 0, bs = 0; for (const o of orders) { if (o.usd < FISH) { const k = Math.floor(o.t / 300) * 300, b = bins.get(k) || [k, 0, 0]; b[o.buy ? 1 : 2]++; bins.set(k, b); } else if (o.usd >= WHALE) o.buy ? bb += o.usd : bs += o.usd; }
  return { from, to: orders.length ? orders[orders.length - 1].t : 0, n: orders.length, sum: [Math.round(bb), Math.round(bs)], big, small: [...bins.values()].sort((a, b) => a[0] - b[0]) };
}
export const flow = id => cached('f' + id, 40, async () => sortTrades(await get(`https://www.bitstamp.net/api/v2/transactions/${BS[id]}/?time=day`, 12000), now() - 302 * 60), 900);
// only ?m= is accepted, so nobody can slip past the shared answers with made-up addresses
export const market = req => { const q = new URL(req.url).searchParams, k = [...q.keys()]; return k.length === 1 && k[0] === 'm' ? q.get('m') : null; };
export const json = (o, cache) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache ? `public, max-age=0, s-maxage=${cache[0]}, stale-while-revalidate=${cache[1]}` : 'no-store' } });
export const fail = (e, status = 502) => new Response(JSON.stringify({ error: String(e.message || e).slice(0, 120) }), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
