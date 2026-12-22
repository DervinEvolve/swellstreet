// game/ -> public/: one script, files with versioned addresses so browsers can keep them, and the tags a shared link shows.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const HOST = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'swellstreet.vercel.app';
const hash = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 8);
const put = (f, b) => { const p = path.join('public', f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); };
const swap = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 70)}`); return s.replace(a, () => b); };
const find = (s, re) => { const m = s.match(re); if (!m) throw new Error('not found: ' + re); return m[0]; };
fs.rmSync('public', { recursive: true, force: true });

// pictures, prices, the surfer and the typeface
const files = Object.fromEntries(fs.readdirSync('game/assets').sort().map(f => [f, fs.readFileSync('game/assets/' + f)]));
files['archivo.woff2'] = fs.readFileSync('node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2');
const v = hash(Buffer.concat(Object.values(files)));
for (const f in files) put(`a/${v}/${f}`, files[f]);

// the game
let js = (await build({ entryPoints: ['game/src/main.js'], bundle: true, minify: true, format: 'esm', target: ['es2022', 'safari15.4'], write: false, legalComments: 'none' })).outputFiles[0].text;
js = swap(js, '"assets/"', `"a/${v}/"`);
const app = `app.${hash(js)}.js`;
put(app, js);

// the page
const title = 'Swell Street: surf live market prices';
const about = 'A big wave surfing game where the wave is a live price chart. Surf Bitcoin, stocks, gold and oil as they move. Big trades surface as whales, small ones as fish. Made by Dervin Dimanche.';
let h = fs.readFileSync('game/index.html', 'utf8');
h = swap(h, find(h, /<title>.*?<\/title>/), `<title>${title}</title>`);
h = swap(h, find(h, /<meta name="claude:search".*?>\n/), `<meta name="description" content="${about}">
<meta name="author" content="Dervin Dimanche">
<link rel="author" href="https://github.com/dervinevolve">
<link rel="canonical" href="https://${HOST}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Swell Street">
<meta property="og:url" content="https://${HOST}/">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:image" content="https://${HOST}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A surfer on a huge blue wave as a humpback whale leaps out of it">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-180.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Swell Street">
`);
h = swap(h, find(h, /<link rel="preconnect"[^>]*>\n<link rel="stylesheet" href="https:\/\/fonts[^>]*>\n/), `<link rel="modulepreload" href="/${app}">
<link rel="preload" as="font" type="font/woff2" href="/a/${v}/archivo.woff2" crossorigin>
<link rel="preload" as="image" href="/a/${v}/foam3.webp">
<link rel="preload" as="fetch" href="/a/${v}/markets.json" crossorigin>
<link rel="preload" as="fetch" href="/a/${v}/surfer.json" crossorigin>
<style>@font-face{font-family:Archivo;src:url(/a/${v}/archivo.woff2) format("woff2");font-weight:100 900;font-stretch:62% 125%;font-display:swap}</style>
`);
h = swap(h, '<claude-share></claude-share>', '');          // these two only matter where the game runs inside claude.ai
h = swap(h, find(h, /#menu claude-share\{[^}]*\}/), '');
h = swap(h, 'src="./src/main.js"', `src="/${app}"`);
put('index.html', h);
put('manifest.webmanifest', JSON.stringify({ name: 'Swell Street', short_name: 'Swell Street', description: about, start_url: '/', display: 'fullscreen', background_color: '#06202e', theme_color: '#06202e', icons: [{ src: '/icon-180.png', sizes: '180x180', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }));
put('robots.txt', 'User-agent: *\nAllow: /\n');
for (const f of fs.readdirSync('brand')) put(f, fs.readFileSync('brand/' + f));
console.log(`${app}, ${(js.length / 1024) | 0} KB, for ${HOST}`);
