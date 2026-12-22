import { Renderer, asset } from './render.js';
import { WaveModel, IDX } from './wave.js';
import { Surfer, boardArt } from './surfer.js';
import { Rider } from './pose.js';
import { Game, START } from './game.js';
import { Ride, colorOf, SAFE } from './market.js';
import { Fx } from './fx.js';
import { Whale, whaleJobs } from './whale.js';
import { Camera } from './camera.js';
import { Sound } from './audio.js';
import { Fish, fishJobs } from './fish.js';
import { ONLINE, prices, upToNow, liveMarket, Tail } from './live.js';

const $ = id => document.getElementById(id), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const Q = new URLSearchParams(location.search), LAB = Q.has('lab'), touch = matchMedia('(pointer:coarse)').matches || Q.has('touch');
const money = v => (v < 0 ? '−$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US'), signed = v => (v < 0 ? '−$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US'), pct = v => (v < 0 ? '−' : '+') + Math.abs(v * 100).toFixed(1) + '%';
function store0(k) { try { return localStorage.getItem('swell.' + k); } catch { return null; } }
const canvas = $('sea'), wave = new WaveModel(), game = new Game(wave), cam = new Camera(), snd = new Sound();
const store = { get: k => { try { return localStorage.getItem('swell.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('swell.' + k, v); } catch { /* private mode */ } } };
let R, S, rider, fx, whale, fish, markets, cur, ride, mode = 'load', scale = 1, guideOn = store0('guide') !== '0', pro = store0('pro') === '1', fade = 0, fadeTo = 1, paused = false, ref = 0, slow = 1, hintStep = 0;

// ---------- plain names, and a sky that suits each market
const SKY = { btc: 'golden', eth: 'clear', sol: 'dusk', doge: 'clear', nvda: 'golden', tsla: 'storm', aapl: 'clear', mstr: 'storm', coin: 'dusk', pltr: 'golden', hood: 'storm', gold: 'dusk', wti: 'golden', vix: 'storm', btc21: 'golden', spx29: 'storm', spx00: 'clear', vix08: 'storm' };
// what the wave is; the label over the price; the thing itself; short name on the button
const SAY = { gold: ['the gold price', 'Gold price', 'gold', 'Gold'], wti: ['the oil price', 'Oil price', 'oil', 'Oil'], vix: ['the VIX, Wall Street\u2019s fear index', 'VIX fear index', 'the VIX', 'VIX fear index'], btc21: ['the Bitcoin price through the 2021 boom and bust', 'Bitcoin price', 'Bitcoin', 'Bitcoin 2021'], spx29: ['the S&P 500 through the crash of 1929', 'S&P 500', 'the S&P 500', 'Crash of 1929'], spx00: ['the S&P 500 since 1995', 'S&P 500', 'the S&P 500', 'S&P 500'], vix08: ['the VIX fear index through the 2008 crisis', 'VIX fear index', 'the VIX', 'Crisis of 2008'] };
const say = m => SAY[m.id] || (/USD/.test(m.sym) ? [`the ${m.name} price`, `${m.name} price`, m.name, m.name] : [`${m.name}\u2019s share price`, `${m.name} share price`, m.name, m.name]);

// ---------- input
const inp = { x: 0, y: 0 }, keys = {};
const KEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'ride') setPause(!paused); return; } if (e.code === 'KeyM') return toggleSound(); if (e.code === 'KeyL') return toggleGuide(); if (e.code === 'KeyC') { cam.mode = cam.mode === 'chase' ? 'close' : 'chase'; return; } if ((e.code === 'Enter' || e.code === 'Space') && e.target === document.body) { if (!$('how').hidden) return; if (mode === 'menu' || mode === 'end') { e.preventDefault(); go(); } } const k = KEY[e.code]; if (k) { keys[k] = 1; e.preventDefault(); } });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys[k] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
let drag = null; const stick = $('stick');
canvas.addEventListener('pointerdown', e => { if (mode !== 'ride' || drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.style.opacity = 1; stick.style.setProperty('--dx', '0px'); stick.style.setProperty('--dy', '0px'); });
canvas.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; let dx = e.clientX - drag.x, dy = e.clientY - drag.y; const l = Math.hypot(dx, dy), M = 52; if (l > M) { drag.x += dx * (1 - M / l); drag.y += dy * (1 - M / l); dx *= M / l; dy *= M / l; stick.style.left = drag.x + 'px'; stick.style.top = drag.y + 'px'; } drag.dx = dx / M; drag.dy = dy / M; stick.style.setProperty('--dx', dx + 'px'); stick.style.setProperty('--dy', dy + 'px'); });
const drop = e => { if (drag && e.pointerId === drag.id) { drag = null; stick.style.opacity = 0; } }; canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
function readInput(dt) { let x = (keys.r || 0) - (keys.l || 0), y = (keys.u || 0) - (keys.d || 0); if (drag) { const dz = v => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) / 0.88; x = dz(drag.dx); y = -dz(drag.dy); } const k = 1 - Math.exp(-dt * 14); inp.x += (x - inp.x) * k; inp.y += (y - inp.y) * k; if (Math.abs(inp.y) > 0.97) inp.y = Math.sign(inp.y); }

// ---------- market picker
const spark = (m, w, h) => { const lo = Math.min(...m.p), hi = Math.max(...m.p), lg = m.log || hi / lo > 3.2, n = m.p.length, st = Math.max(1, n / 60), pts = []; for (let i = 0; i < n; i += st) { const v = m.p[i | 0], t = lg ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo); pts.push((w * i / (n - 1)).toFixed(1) + ' ' + (h - 3 - t * (h - 8)).toFixed(1)); } return pts; };
function buildList() {
  $('list').innerHTML = markets.map(m => { const w = 140, h = 40, p = spark(m, w, h), c = colorOf(m.id)[0], ch = m.p[m.p.length - 1] / m.p[0] - 1; return `<button data-id="${m.id}" aria-pressed="false"><b>${say(m)[3].replace('&', '&amp;')}</b><span class="num">${m.kind === 'legend' ? `${m.start.slice(0, 4)}–${m.end.slice(0, 4) === '2026' ? 'now' : m.end.slice(0, 4)}` : m.now ? cost(m) : pct(ch)}</span><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="M0 ${h}L${p.join('L')}L${w} ${h}Z" fill="${c}" fill-opacity=".30"/><path d="M${p.join('L')}" fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></button>`; }).join('');
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) { snd.start(); choose(b.dataset.id); } };
}
let choosing = 0, busy = 0, queued = false, quotes = null, span = store0('span') === 'past' ? 'past' : 'live', tail = null;
const hours = m => /^(btc|eth|sol|doge)$/.test(m.id) ? '5 hours' : '24 hours', hasLive = m => !!quotes && m.kind === 'now' && quotes.live.includes(m.id);
const cost = (m, v = m.now) => { const d = m.id === 'btc' ? 0 : v < 1 ? 4 : 2; return (/^(vix|spx)/.test(m.id) ? '' : '$') + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
function takePrices(q) { quotes = q; markets = markets.map(m => m.kind === 'now' && q.q[m.id] ? upToNow(m, q.q[m.id]) : m); if (cur) cur = markets.find(m => m.id === cur.id); }
async function refresh() { if (document.hidden || mode !== 'menu') return; try { takePrices(await prices()); for (const b of $('list').children) { const m = markets.find(a => a.id === b.dataset.id); if (m.now) b.children[1].textContent = cost(m); } } catch { /* the last prices stay up */ } }
$('span').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.s !== span) { span = b.dataset.s; store.set('span', span); choose(cur.id); } };
async function choose(id, now) {
  let m = markets.find(a => a.id === id) || markets[0]; cur = m; const my = busy = ++choosing, can = hasLive(m); let live = can && span === 'live'; store.set('id', m.id);
  const marks = () => { for (const b of $('span').children) b.setAttribute('aria-pressed', b.dataset.s === (live ? 'live' : 'past')); }; $('span').hidden = !can; $('span').firstElementChild.textContent = `Live, last ${hours(m)}`; marks(); $('iname').textContent = say(m)[3];
  for (const b of $('list').children) b.setAttribute('aria-pressed', b.dataset.id === m.id); const b = $('list').querySelector(`[data-id="${m.id}"]`); if (b && !now) b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  if (!now) fadeTo = 0; if (live) { if (!now) $('imeta').textContent = 'Getting live prices'; try { m = await liveMarket(m); } catch { live = false; marks(); } if (my !== choosing) return; }
  const r = new Ride(m); info(r); document.documentElement.style.setProperty('--acc', r.color[0]); if (!now) await wait(260); await R.setEnv(SKY[m.id] || 'golden'); if (my !== choosing) return; load(r, true); fadeTo = 1; busy = 0; if (queued) { queued = false; go(); }
}
// everything the menu says about the wave you are about to ride
const LINK = (t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
function info(r) {
  const m = r.m, live = r.live, n = m.p.length, ch = m.p[n - 1] / m.p[0] - 1, [what, , it, short] = say(m), mon = { month: 'short', year: 'numeric' }, move = `${ch < 0 ? 'down' : 'up'} ${Math.abs(ch * 100).toLocaleString('en-US', { maximumFractionDigits: Math.abs(ch) < 1 ? 1 : 0 })}%`, k = m.w ? m.w.k : '';
  $('tag').textContent = `This wave is ${what}${live ? ', live' : ''}. When it climbs, the wave climbs.`; $('iname').textContent = short; $('imeta').className = live ? 'live' : '';
  $('imeta').textContent = live ? `${r.fmt(m.p[n - 1])} now. Last ${hours(m)}: ${move}` : m.kind === 'legend' ? `${r.date(r.t[0], mon)} to ${r.date(r.t[r.n - 1], mon)}: ${move}` : `Past year: ${r.fmt(m.p[0])} to ${r.fmt(m.p[n - 1])}, ${move}`;
  const from = live ? ({ Kraken: `Live from Kraken, where ${m.name} shares trade as tokens day and night.`, 'Coinbase oil futures': 'Live from Coinbase oil futures.' })[m.src] || (m.id === 'gold' ? 'Live from Coinbase, where gold trades as tokens worth one ounce.' : 'Live prices from Coinbase.') : m.now ? 'Real daily prices up to now.' : `Real ${/^(daily|monthly)$/.test(m.every) ? m.every + ' ' : ''}prices.`;
  $('isrc').textContent = `${from}${k === 'trade' ? ' Whales are big trades, fish are small ones.' : k === 'etf' ? ` Whales mark the biggest days for US ${m.name} ETFs.` : k ? ' Whales mark the biggest flows on and off exchanges.' : ''} A game, not investment advice.`;
  $('hwh').hidden = !k; $('hwh').textContent = k === 'trade' ? 'Whales are big trades. Fish are small traders. They jump when buying and dive when selling.' : k === 'etf' ? 'Whales mark days of big money. They jump when funds buy and slam their tails when funds sell.' : 'Whales mark the biggest moves on and off exchanges.';
  const now = { gold: 'Coinbase (PAX Gold)', wti: 'Coinbase oil futures', vix: 'Cboe, once a day' }[m.id] || (/USD/.test(m.sym) ? 'Coinbase' : 'Kraken (tokenized shares)');
  $('hsrc').innerHTML = `Prices: ${m.src}${!live && m.now ? `; latest days: ${now}` : ''}.${k === 'etf' ? ` Whales: ETF flows, ${LINK('DefiLlama', 'https://defillama.com/etfs')}.` : k === 'trade' ? ` Whales and fish: trades on ${m.w.src} in the last 5 hours.` : k ? ' Whales: net exchange flows, Coin Metrics.' : ''} Surfer model: MakeHuman, CC0.`;
}
function load(r, auto) { if (tail) tail.end(); tail = r.live ? new Tail(r, () => { r.apply(wave); R.uploadHeights(); fx.chart(r); if (mode === 'ride') { drawMap(); hT = 1; } else if (mode === 'menu') info(r); }) : null; ride = r; r.apply(wave); R.uploadHeights(); fx.chart(r); game.easy = auto || !pro; S.setArt(boardArt(r.m.sym.split('/')[0].replace('S&P 500', 'SPX'), r.color[1], r.p), r.color[1]); game.begin(r, auto); fx.reset(); whale.reset(); fish.reset(); cam.cut = true; rider.v = null; rider.reset(); game.ev.length = 0; }
const wait = ms => LAB ? Promise.resolve() : new Promise(r => setTimeout(r, ms));

// ---------- state changes
let howFrom = 'menu', first = false;
function go() { if (!ride) return; snd.start(); if (busy) { queued = true; return; } if (!store.get('how')) return openHow('menu'); start(); }
function start() { store.set('how', '1'); for (const k of ['menu', 'end', 'pause', 'how']) $(k).hidden = true; paused = false; first = store.get('seen') !== (pro ? 'pro' : 'easy') && store.get('seen') !== 'pro'; load(ride, false); mode = 'ride'; hud(true); drawMap(); hT = 1; hintStep = 0; slow = 1; flash = lens = 0; toast(''); cS = ''; $('coach').className = ''; $('gain').className = ''; $('hsym').textContent = say(ride.m)[1] + (ride.live ? ', live' : ''); fade = 0; fadeTo = 1; }
function openHow(from) { howFrom = from; $('hctl').textContent = touch ? 'Drag up or down to steer. Let go to hold your height.' : 'Steer with the up and down arrow keys. Let go to hold your height.'; $('hgo').textContent = from === 'pause' ? 'Keep surfing' : 'Start surfing'; $('menu').hidden = $('pause').hidden = true; $('how').hidden = false; $('hgo').focus({ preventScroll: true }); }
$('share').onclick = async () => { const d = { title: 'Swell Street', text: 'Surf the Bitcoin price, live.', url: location.origin + location.pathname }; try { if (navigator.share && touch) return await navigator.share(d); await navigator.clipboard.writeText(d.url); $('share').textContent = 'Link copied'; setTimeout(() => { $('share').textContent = 'Share'; }, 1800); } catch { /* closed without sharing */ } };
$('hbtn').onclick = () => { snd.start(); openHow('menu'); }; $('phow').onclick = () => openHow('pause'); $('hgo').onclick = () => { snd.start(); if (howFrom === 'pause') { $('how').hidden = true; setPause(false); } else start(); };
function menu() { mode = 'menu'; paused = false; $('end').hidden = true; $('pause').hidden = true; $('menu').hidden = false; hud(false); load(ride, true); fade = 0; fadeTo = 1; }
function hud(on) { $('hud').classList.toggle('on', on); $('hud').setAttribute('aria-hidden', !on); $('bpause').inert = !on; }
function setPause(p) { paused = p; $('pause').hidden = !p; $('hud').classList.toggle('on', !p); if (snd.c) p ? snd.c.suspend() : snd.c.resume(); if (p) { sets(); $('presume').focus({ preventScroll: true }); } }
const label = (id, v) => { $(id).lastElementChild.textContent = v; }, sets = () => { label('bsnd', snd.on ? 'On' : 'Off'); label('bline', guideOn ? 'On' : 'Off'); label('bpro', pro ? 'Pro' : 'Easy'); };
const toggleSound = () => { snd.mute(snd.on); sets(); }, toggleGuide = () => { guideOn = !guideOn; store.set('guide', guideOn ? '1' : '0'); sets(); }, setPro = v => { pro = v; store.set('pro', v ? '1' : '0'); if (mode === 'ride') game.easy = !v; sets(); };
$('go').onclick = go; $('again').onclick = go; $('other').onclick = menu; $('presume').onclick = () => setPause(false); $('pquit').onclick = menu; $('bpause').onclick = () => setPause(true); $('bsnd').onclick = toggleSound; $('bline').onclick = toggleGuide; $('bpro').onclick = () => setPro(!pro); $('epro').onclick = () => { setPro(true); start(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'ride' && !paused && game.state === 'ride') setPause(true); });
const END = {
  curl: ['The wave caught you', touch ? 'When it gets close, drag right to speed up. Dragging left slows you down.' : 'When it gets close, press the right arrow to speed up. Left slows you down.'], lip: ['Thrown over the top', 'Right beside the break, the top of the wave throws. Stay a little lower there.'], land: ['Missed the landing', touch ? 'In the air, let go of the screen and the board levels out.' : 'In the air, let go of the keys and the board levels out.'], slow: ['You ran out of speed', 'The bottom of the wave is slow. Climb back up to speed up.'], done: ['You made it!', ''],
};
function finish() {
  mode = 'end'; hud(false); const g = game, done = g.state === 'done', r = ride, [h, p] = END[done ? 'done' : g.cause], i = Math.min(r.n - 1, Math.max(0, Math.round(r.idx(g.s.x)))), [what, , it] = say(r.m), live = r.live ? '.live' : ''; $('eh').textContent = h;
  $('ep').textContent = !done ? p : r.live ? `You surfed ${it} right up to this minute.` : r.m.kind === 'legend' ? `You surfed ${what}, start to finish.` : `You surfed a whole year of ${it}.`;
  const key = 'best2.' + r.m.id + live + (pro ? '.pro' : ''), old = +(store.get(key) || 0), eq = Math.round(g.eq), best = Math.max(old, eq); store.set(key, best); $('eeq').textContent = money(eq); $('eeq').className = 'num ' + (eq < START ? 'dn' : 'up');
  $('ecmp').textContent = `You started with ${money(START)}. If it had just followed ${it}, you\u2019d have ${money(START * r.p[i] / r.p[0])}.`;
  $('edl').innerHTML = [['From the wave', signed(g.eq - START - g.bonus)], ['From tricks', signed(g.bonus)], ['You got to', r.when(r.t[i])], ['Your best', old && eq > old ? money(best) + ', new!' : money(best)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); $('epro').hidden = pro || !done; const f = r.m.f, T = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1e3) + 'K'), sum = i => f.small.reduce((q, b) => q + b[i], 0).toLocaleString('en-US'); $('eflow').hidden = !f; if (f) $('eflow').textContent = `Whales bought ${T(f.sum[0])} and sold ${T(f.sum[1])}. Small traders: ${sum(1)} buys, ${sum(2)} sells.`; $('end').hidden = false; $('again').focus({ preventScroll: true });
}

// ---------- HUD
let tT = 0; function toast(t, sub, ms = 1700, low = false) { const e = $('toast'); clearTimeout(tT); if (!t) { e.classList.remove('on'); return; } e.textContent = t; e.classList.toggle('low', low); if (sub) { const s = document.createElement('small'); s.className = 'num'; s.textContent = sub; e.append(s); } e.classList.add('on'); tT = setTimeout(() => e.classList.remove('on'), ms); }
let mapP = null; function drawMap() { const e = $('msvg'), w = Math.max(200, e.clientWidth || innerWidth - 32), h = 42, r = ride, n = r.n; e.setAttribute('viewBox', `0 0 ${w} ${h}`); const pts = []; for (let i = 0; i < n; i++) pts.push([w * i / (n - 1), h - 4 - r.norm(r.p[i]) * (h - 10)]); const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'); const part = up => r.sw.filter(w => (w.d > 0) === up).map(w => 'M' + pts.slice(w.i0, w.i1 + 1).map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')).join(''); $('m0').textContent = r.short(r.t[0]) + (r.live || r.m.every === 'monthly' ? '' : ', ' + new Date(r.t[0]).getUTCFullYear()); $('m1').textContent = r.live ? 'Now' : r.short(r.t[n - 1]) + (r.m.every === 'monthly' ? '' : ', ' + new Date(r.t[n - 1]).getUTCFullYear()); e.innerHTML = `<path d="${part(true)}" fill="none" stroke="#4fe0a2" stroke-opacity=".85" stroke-width="2.5" stroke-linejoin="round"/><path d="${part(false)}" fill="none" stroke="#ff8571" stroke-opacity=".85" stroke-width="2.5" stroke-linejoin="round"/><path id="mdone" d="${d}" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" pathLength="1" stroke-dasharray="0 1"/>${r.whales().map(w => { const q = onIdx(pts, r.idx(w.x)); return `<path transform="translate(${q[0].toFixed(1)} ${(q[1] - 9).toFixed(1)})" d="M0 4C-.6 0-2.6-1.4-7-3.6-4-5.4-1.4-4.6 0-2.4 1.4-4.6 4-5.4 7-3.6 2.6-1.4.6 0 0 4Z" fill="#fff"/>`; }).join('')}<circle id="mdot" r="6" fill="${r.color[0]}" stroke="#fff" stroke-width="2.5"/>`; mapP = { w, h, pts, L: [0] }; for (let i = 1; i < n; i++) mapP.L.push(mapP.L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
const onIdx = (p, i) => { const a = Math.min(i | 0, p.length - 2), f = i - a; return [p[a][0] + (p[a + 1][0] - p[a][0]) * f, p[a][1] + (p[a + 1][1] - p[a][1]) * f]; };
const onMap = x => { const i = ride.idx(x), a = Math.min(i | 0, ride.n - 2), f = i - a, p = mapP.pts, q = [p[a][0] + (p[a + 1][0] - p[a][0]) * f, p[a][1] + (p[a + 1][1] - p[a][1]) * f]; q.l = (mapP.L[a] + (mapP.L[a + 1] - mapP.L[a]) * f) / mapP.L[ride.n - 1]; return q; };
let hT = 1, eqS = START; const gy = q => 100 - cl((q - 0.08) / 0.76) * 100;      // the gauge spans the useful part of the face
function drawHud(dt) {
  const s = game.s, r = ride, q = r.path(s.x + 10); hT += dt; $('levm').style.top = gy(s.q).toFixed(1) + '%'; $('levz').style.top = Math.min(74, Math.max(0, gy(q) - 13)).toFixed(1) + '%'; if (hT < 0.07) return; hT = 0; const i = Math.min(r.n - 1, Math.round(r.idx(s.x)));      // only real prices on their own dates, never a blend
  $('levz').style.opacity = guideOn ? 1 : 0; $('levm').style.background = guideOn && Math.abs(s.q - q) < 0.13 ? '#5df2b1' : '#fff'; $('hpx').textContent = r.fmt(r.p[i]); $('hdate').textContent = r.when(r.t[i]); $('heq').textContent = money(game.eq); const pl = game.eq - START; $('hpl').textContent = signed(pl); $('hpl').className = 's num ' + (pl < -0.5 ? 'dn' : 'up');
  const a = onMap(s.x); $('mdot').setAttribute('cx', a[0]); $('mdot').setAttribute('cy', a[1]); $('mdone').setAttribute('stroke-dasharray', `${a.l.toFixed(4)} 1`);
}
// ---------- the coach: one short line that says what to do next, or that you are doing it
const ICON = { up: 'M12 19V6M6 11.5l6-6 6 6', down: 'M12 5v13M6 12.5l6 6 6-6', hi: 'M5 12.5l4.6 4.6L19 7.5', go: 'M5 12h13M12.5 6l6 6-6 6' }; ICON.lo = ICON.tube = ICON.hi;
const TIP = { up: 'Rising ahead: go high', hi: 'High on the rise: earning', down: 'Falling ahead: go low', lo: 'Low on the drop: safe', tube: 'In the tube: bonus money', go: touch ? 'Too slow: drag right' : 'Too slow: press \u2192' }; let cS = '', cT = 0, noteT = 0;
function coach(dt) {
  const s = game.s, r = ride; cT += dt; let k = '';
  if (guideOn && game.state === 'ride' && !s.air && s.t > (first ? 7.6 : 1.8) && s.x < r.len - 12) { const up = r.path(s.x + 11) > 0.47; k = game.lag > 0.9 || !game.easy && s.xi < 1.5 && s.tube < 0.4 ? 'go' : s.tubeT > 0.4 ? 'tube' : up ? s.q > 0.57 ? 'hi' : 'up' : s.q < SAFE + 0.02 ? 'lo' : 'down'; }
  if (k === cS || cT < 0.55 && k && k !== 'go') return; cS = k; cT = 0; const e = $('coach'); e.className = k ? 'on' : ''; if (k) { e.dataset.k = k; $('ctext').textContent = TIP[k]; $('cpath').setAttribute('d', ICON[k]); }
}
function gain({ up, gain: g }) { const e = $('gain'), small = Math.abs(g) < game.eq * 0.015; e.textContent = up ? small ? 'Missed that rise' : `Rise ${signed(g)}` : small ? 'Dodged that drop' : `Drop ${signed(g)}`; e.className = 'num'; void e.offsetWidth; e.className = `num on ${up ? small ? '' : 'up' : small ? 'up' : 'dn'}`; }
const pool = []; for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.innerHTML = '<span></span><span></span>'; $('tags').append(d); pool.push({ d, k: null }); }
function drawTags(vp, show) {
  const T = show && !$('toast').classList.contains('on') ? ride.tags().filter(t => t.x > game.s.x + 14 && t.x < game.s.x + 560).slice(0, 4) : []; const W = innerWidth, H = innerHeight, used = new Set(); let lastX = -1e9;
  for (const t of T) { const x = t.x, y = wave.h(x) * wave.crestY(wave.xi(x)) + 0.4, c = [0, 1, 3].map(i => vp[i] * x + vp[4 + i] * y + vp[12 + i]); if (c[2] < 1) continue; const sx = (c[0] / c[2] * 0.5 + 0.5) * W, sy = (0.5 - c[1] / c[2] * 0.5) * H; if (sx < 90 || sx > W - 138 || sy < 96 || sy < 176 && (sx < 180 || sx > W - 200) || sy > H * 0.72 || Math.abs(sx - lastX) < 92) continue; let o = pool.find(p => p.k === t) || pool.find(p => p.k === null || !T.includes(p.k)); if (!o) continue; used.add(o); lastX = sx; if (o.k !== t) { o.k = t; const [a, b] = o.d.children; a.textContent = ride.fmt(t.p); b.textContent = ride.short(t.t); } o.d.style.transform = `translate(${sx.toFixed(1)}px,${(sy - 56).toFixed(1)}px)`; o.d.style.opacity = cl((t.x - game.s.x - 14) / 30) * cl((560 - t.x + game.s.x) / 90); }
  for (const p of pool) if (!used.has(p)) { p.d.style.opacity = 0; if (p.k && !T.includes(p.k)) p.k = null; }
}
// ---------- whales: say what moved, how much, and when
function onWhale(k, e) {
  if (k === 'call') return snd.whale(e.up); if (k === 'fall') { snd.hit('wipe'); return; } const a = Math.abs(e.v), day = ride.date(e.t);
  if (e.k === 'trade') toast(`Whale ${e.up ? 'bought' : 'sold'} ${a >= 1e6 ? '$' + (a / 1e6).toFixed(1) + 'M' : '$' + Math.round(a / 1e3) + 'K'}`, `of ${ride.m.name} on ${ride.m.w.src}, ${ride.when(e.t)}`, 3400, true);
  else if (e.k === 'etf') toast(`Big funds ${e.up ? 'bought' : 'sold'} ${a >= 1000 ? '$' + (a / 1000).toFixed(1) + 'B' : '$' + a + 'M'}`, `US ${ride.m.name} ETFs, ${day}`, 3400, true); else toast(`${a.toLocaleString('en-US')} BTC ${e.up ? 'left' : 'moved to'} exchanges`, `Often a sign of ${e.up ? 'holding' : 'selling'}. ${day}`, 3400, true);
}
const onFish = e => toast(`Small traders ${e.up ? 'bought' : 'sold'}`, `${e.buys.toLocaleString('en-US')} buys, ${e.sells.toLocaleString('en-US')} sells around ${ride.when(e.t)}`, 3200, true);
// ---------- a first ride explains itself, one line at a time
function hints() {
  const s = game.s; if (!first) return; const say3 = pro ? [[0.4, touch ? 'Drag right for speed' : '\u2192 for speed', touch ? 'Drag left to slow into the tube' : '\u2190 to slow into the tube'], [4.2, 'Climb fast to jump', 'Let go in the air to land']] : [[0.4, touch ? 'Drag up or down to steer' : 'Steer with \u2191 and \u2193', 'Let go to hold your height'], [4.0, 'Follow the arrows', 'Green: climb. Red: get low.']];
  if (hintStep < say3.length && s.t > say3[hintStep][0]) { toast(say3[hintStep][1], say3[hintStep][2], 3000); hintStep++; } else if (hintStep === say3.length && s.t > 7.6) { hintStep++; first = false; store.set('seen', pro ? 'pro' : 'easy'); }
}
function events() {
  for (const e of game.ev) {
    if (mode === 'menu') { if (e.k === 'over' || e.k === 'done') { load(ride, true); return; } if (e.k === 'wipe') fx.burst(e.p, game.time, 160, 7, game.f.W); continue; }
    if (e.k === 'swing') { gain(e); snd.chime(e.up ? 2 : 1); } else if (e.k === 'candle') { if (mode === 'ride' && game.time - noteT > 0.62) { noteT = game.time; snd.note(e.n, e.up); } } else if (e.k === 'tubeIn') toast('In the tube'); else if (e.k === 'tubeOut') { lens = Math.max(lens, 0.6); toast(`Tube ${e.t.toFixed(1)} s`, signed(e.pay)); snd.chime(4); } else if (e.k === 'turn') { toast('Nice turn', signed(e.pay), 1000); } else if (e.k === 'launch') snd.hit('pop'); else if (e.k === 'land') { toast(e.turns ? `${e.turns * 360} spin` : 'Big air', signed(e.pay)); snd.hit('land'); lens = Math.max(lens, 0.45); snd.chime(3 + e.turns); fx.burst(game.f.p, game.time, 90, 5, game.f.W); }
    else if (e.k === 'wipe') { snd.hit('wipe'); slow = 0.5; toast(''); fx.burst(e.p, game.time, 240, 8, game.f.W); } else if (e.k === 'splash') { flash = Math.max(flash, 0.55); lens = 1; fx.burst(e.p, game.time, 260, 9, game.f.W); } else if (e.k === 'done') toast('You made it!', '', 2200); else if (e.k === 'over') finish();
  } game.ev.length = 0;
}

// ---------- frame
let last = 0, frame = 0, acc = 0, cnt = 0, was = null, stuck = 0, top0 = 1, lock = false, W0 = 0, H0 = 0; const DPR = () => Math.min(touch ? 2 : 1.75, devicePixelRatio || 1);
function size() { const d = DPR(), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (w !== W0 || h !== H0) { canvas.width = W0 = w; canvas.height = H0 = h; if (mode === 'ride' && ride) drawMap(); } R.resize(w * scale, h * scale); }
function tick(dt, real = dt) {
  if (lost) return;
  size(); readInput(dt); if (!paused) { slow += ((first && mode === 'ride' && hintStep < 3 ? 0.72 : 1) - slow) * (1 - Math.exp(-dt * 0.9)); const d = dt * (mode === 'ride' || mode === 'end' ? slow : 1); if (game.s) advance(d); }
  fade += (fadeTo - fade) * (1 - Math.exp(-Math.max(dt, Math.min(0.5, real)) * 7)); if (game.s) { snd.update(game, mode !== 'ride' && mode !== 'end'); draw(dt); if (mode === 'ride') { drawHud(dt); if (!paused) { coach(dt); if (game.state === 'ride') hints(); } } }
}
let M = null, st = null, flash = 0, lens = 0;      // flash: splash whiting out the view; lens: water left on the glass
function advance(d) {
  game.step(d, inp); events(); const s = game.s; if (!game.f) return; M = game.board(); const B = game.body(), w = game.state === 'wipe';
  rider.update({ carve: s.air ? 0 : s.carve, crouch: s.crouch + (s.bump || 0) * 0.6, tube: cl((s.tube - 0.3) * 1.6), drop: cl(s.drop * 1.4) * (1 - s.tube), air: s.air ? 1 : w ? 0.35 : 0, speed: cl((s.V - 5) / 9), bump: s.bump || 0, flail: w ? 1 : 0 }, d); st = { board: M, body: B }; S.updateCaps(M, B || M); fx.board(game, M, d); if (mode === 'ride') { whale.update(game, ride, d, fx, onWhale); fish.update(game, ride, d, fx, onFish); } R.wh = whale.wh; R.fi = mode === 'ride' ? fish.fi : [0, 0, 0, 0]; fx.update(game, d, game.time);
}
const KINDS = ['line', 'front', 'drone']; let kind = null;
function draw(dt) {
  flash *= Math.exp(-dt * 1.9); lens = Math.max(0, lens - dt * 0.42); if (!st) return; const asp = W0 / H0, t = game.s.t; kind = mode === 'ride' ? null : mode === 'end' ? (game.state === 'done' ? 'drone' : null) : KINDS[Math.floor(t / 11) % 3]; if (draw.k !== kind) { cam.cut = true; draw.k = kind; } const c = cam.update(game, paused ? 0 : dt, asp, kind); ref = game.s.x;
  const s = { cam: c, time: game.time, flow: game.flow % 100000, chop: game.chop, ref, peel: game.peel, rider: st, riderCaps: S.caps, frame: frame++, fade, line: mode === 'load' ? 0 : mode === 'ride' ? (guideOn ? 1 : 0) : mode === 'menu' ? 1 : 0.35, guide: mode === 'ride', lineX: ref - 30, lineLen: 900, linePx: 1.4 * DPR() * scale * (touch ? 0.95 : 1), white: Math.max(kind ? 0 : cam.white, flash), lens, mist: [1, 0.8 + 0.5 * cl(Math.abs(wave.dh(ref + 20)) * 3)] };
  fx.guide(game, guideOn && mode === 'ride' && game.s.t > (first ? 3.4 : 1.2), paused ? 0 : dt); R.frame(s); drawTags(R.cam.vp, (guideOn && mode === 'ride' || mode === 'menu') && game.state === 'ride');
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = raw > 0.4 ? 1 / 60 : Math.min(0.045, Math.max(0.001, raw)); tick(dt, raw);   // after a stall, resume gently but always draw
  // hold a smooth frame rate by trading resolution; back off if resolution was not what limited it
  if (paused || lost || mode === 'load' || lock) return; if (raw > 2) { acc = cnt = 0; return; } acc += raw; if (++cnt < 45 && !(cnt >= 4 && acc > 1.0)) return; const ms = acc / cnt * 1000; acc = cnt = 0;
  if (was && ms > was.ms * 0.94) { if (++stuck >= 2 && ms < 60) { scale = top0; lock = ms < 36; stuck = 0; was = null; return; } } else if (was) { stuck = 0; top0 = scale; }
  if (ms > 21 && scale > 0.36) { if (!was) top0 = scale; was = { ms }; scale = Math.max(0.36, scale * (ms > 90 ? 0.6 : ms > 30 ? 0.80 : 0.90)); } else if (ms > 40) { R.lite = true; was = null; } else { was = null; stuck = 0; if (ms < 14.5 && scale < 1) scale = Math.min(1, scale * 1.06); }
}
// everything that lives on the graphics chip; built again if the device drops it (phones do that to pages in the background)
const low = touch || (navigator.deviceMemory || 8) < 4; let lost = false, data;
async function world(bar) {
  R = new Renderer(canvas, low ? { dx: 0.75, colStep: 1, mist: 20, mistDiv: 3, drops: 5000, skies: 1 } : { dx: 0.5, colStep: 1, mist: 30, mistDiv: 2, drops: 11000, skies: 3 });
  R.extraJobs = gl => ({ ...Surfer.jobs(gl), ...Fx.jobs(gl), ...whaleJobs(gl), ...fishJobs(gl) }); R.extraInit = async pr => { pr(0.65, 'Waxing the board'); data = data || await (await fetch(asset('surfer.json'))).json(); S = new Surfer(R.gl, data); rider = new Rider(S); fx = new Fx(R); whale = new Whale(R); fish = new Fish(R); };
  R.drawSolid = (s, U) => { S.draw(R, U, s); whale.draw(R, U); fish.draw(R, U); }; R.drawSpray = (s, U) => fx.draw(s, U); await R.init(bar, wave); game.setPatch(R.patch);
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (mode === 'ride' && !paused && game.state === 'ride') setPause(true); });
canvas.addEventListener('webglcontextrestored', async () => {
  if (!ride) return; try { await world(() => {}); await R.setEnv(SKY[ride.m.id] || 'golden'); R.uploadHeights(); S.setArt(boardArt(ride.m.sym.split('/')[0].replace('S&P 500', 'SPX'), ride.color[1], ride.p), ride.color[1]); st = null; if (game.s) advance(1e-4); fade = 0; fadeTo = 1; lost = false; }
  catch (e) { console.error(e); location.reload(); }
});
async function boot() {
  const bar = (p, m) => { $('bar').style.setProperty('--p', Math.round(p * 100) + '%'); if (m) $('msg').textContent = m; };
  try {
    const mk = fetch(asset('markets.json')).then(r => r.json()); mk.catch(() => {}); const early = ONLINE ? prices().catch(() => null) : Promise.resolve(null); await world(bar); scale = low ? 0.62 : 0.85; markets = await mk; bar(0.8, 'Reading the forecast'); const q = await Promise.race([early, new Promise(r => setTimeout(r, 4500, null))]); if (q) takePrices(q); buildList(); const id = Q.get('m') || store.get('id') || 'btc'; size(); await choose(id, true); bar(1);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (ride) S.setArt(boardArt(ride.m.sym.split('/')[0].replace('S&P 500', 'SPX'), ride.color[1], ride.p), ride.color[1]); });
    if (!q) early.then(q => { if (q) { takePrices(q); buildList(); if (mode === 'menu') choose(cur.id); } }); if (ONLINE) { setInterval(refresh, 30000); $('share').hidden = false; } $('tolive').hidden = !window.claude;      // inside claude.ai outside data is blocked, so point to the live site
    mode = 'menu'; $('menu').hidden = false; $('load').style.opacity = 0; setTimeout(() => $('load').remove(), LAB ? 0 : 750); const b = $('list').querySelector('[aria-pressed=true]'); if (b) $('list').scrollLeft = Math.max(0, b.offsetLeft - 60);
    if (!LAB) requestAnimationFrame(t => { last = t; loop(t); });
  } catch (e) { console.error(e); $('bar').hidden = true; $('msg').textContent = /nogl|nofloat/.test(e.message) ? 'This game needs WebGL 2, which this browser or device has turned off. Try a current version of Safari, Chrome, Edge or Firefox.' : 'The game could not start. Reload the page to try again.'; window.__err = String(e.stack || e); }
}
if (LAB) window.lab = { game, wave, cam, inp, get fx() { return fx; }, get whale() { return whale; }, get fish() { return fish; }, coachStep: d => { coach(d); hints(); }, get R() { return R; }, get ride() { return ride; }, tick, hud: () => { hT = 1; drawHud(0); }, go: start, menu, choose, finish, advance, draw, set scale(v) { scale = v; }, get mode() { return mode; }, set(k, v) { ({ fade: () => { fade = fadeTo = v; }, line: () => { guideOn = v; }, first: () => { first = v; }, pro: () => { pro = v; } })[k](); }, snap(q = .92) { return canvas.toDataURL('image/jpeg', q); } };
boot();
