// The price of every current market right now, and the daily closes since the game's saved history ends.
import { daily, LIVE, json, fail } from '../lib/feeds.js';
const FROM = Date.UTC(2026, 11, 14) / 1000, IDS = [...LIVE, 'vix'], wait = ms => new Promise(r => setTimeout(r, ms));
export async function GET(req) {
  if (new URL(req.url).search) return fail('nothing to ask here', 400);
  const q = {}, bad = []; await Promise.all(IDS.map(async (id, i) => { for (const w of [i * 40, 900 + i * 60]) try { await wait(w); const d = await daily(id, FROM); if (!d.length) throw new Error('empty'); q[id] = { p: d[d.length - 1][1], d }; return; } catch (e) { if (w >= 900) bad.push(`${id}: ${String(e.message).slice(0, 60)}`); } }));
  return Object.keys(q).length ? json({ at: Date.now(), live: LIVE.filter(id => q[id]), q, bad }, [20, 90]) : fail(bad.join('; ') || 'no prices');
}
