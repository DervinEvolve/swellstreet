// The latest stretch of one market: the last five hours by the minute for crypto, the last day in five-minute steps for the rest.
import { bars, LIVE, STEP, SRC, market, json, fail } from '../lib/feeds.js';
export async function GET(req) {
  const id = market(req); if (!LIVE.includes(id)) return fail('unknown market', 400);
  try { const a = await bars(id); return json({ m: id, src: SRC(id), step: STEP(id), t: a.map(b => b[0]), p: a.map(b => b[1]) }, STEP(id) === 60 ? [8, 20] : [20, 90]); } catch (e) { return fail(e); }
}
