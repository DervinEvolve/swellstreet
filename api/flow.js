// Who has been trading: the biggest orders of the last five hours, and how many small ones went each way.
import { flow, BS, market, json, fail } from '../lib/feeds.js';
export async function GET(req) {
  const id = market(req); if (!id || !Object.hasOwn(BS, id)) return fail('unknown market', 400);
  try { return json({ m: id, src: 'Bitstamp', ...await flow(id) }, [40, 120]); } catch (e) { return fail(e); }
}
