# Swell Street

![A surfer on a huge blue wave as a humpback whale leaps out of it](brand/og.jpg)

A big wave surfing game that runs in the browser. The top of the wave is a live price: when Bitcoin climbs, the wave climbs. Ride high while the price rises to earn, and get low before it falls to stay safe.

Made by [Dervin Dimanche](https://github.com/dervinevolve).

**Play it: https://swellstreet.vercel.app**

## What you see

- **The wave** is the price. Live waves cover the last 5 hours for crypto and the last 24 hours for everything else. "Past year" ends at the price right now.
- **Whales** are big money. On live crypto waves, each one is a single order of $50,000 or more. On the past year of Bitcoin, Ethereum and Solana, they mark the biggest days for US ETFs. They leap when buying and slam their tails when selling.
- **Fish** are small traders: orders under $1,000. The school leaps when they are mostly buying and dives when they are mostly selling.
- There are also four famous waves: 1929, 2008, the 2021 Bitcoin boom, and the S&P 500 since 1995.

There is no game engine. The ocean, sky, spray, surfer and whales are drawn with plain WebGL 2.

## Where the numbers come from

None of these need an API key. The server in `api/` asks each source once and shares the answer with everyone who is playing.

| Market | Live source | Worth knowing |
| --- | --- | --- |
| Bitcoin, Ethereum, Solana, Dogecoin | Coinbase | Minute by minute |
| Nvidia, Tesla, Apple, Strategy, Coinbase, Palantir, Robinhood | Kraken | Tokenized shares that trade day and night. They follow the real share price closely, but not to the cent |
| Gold | Coinbase | PAX Gold, a token worth one ounce |
| Oil | Coinbase | The busiest US crude oil futures contract |
| VIX | Cboe, through [finance-vix](https://github.com/datasets/finance-vix) | Once a day |
| Whales and fish on live waves | Bitstamp | Every trade of the last 5 hours. Trades in the same second, on the same side, count as one order |

Saved history: Coin Metrics, currency-api, DefiLlama (share prices and ETF flows), US EIA, Cboe and Robert Shiller. Surfer model: MakeHuman (CC0). Typeface: Archivo (OFL).

If the game ever makes money, check the terms of each source first. Coin Metrics, for one, shares its community data for non-commercial use.

This is a game, not investment advice.

## Run it yourself

```
npm install
npm run dev
```

Then open http://localhost:3000.

## Where things are

| Folder | What is in it |
| --- | --- |
| `game/` | The game: page, source and pictures |
| `api/`, `lib/` | The small server that fetches live prices and trades |
| `brand/` | Icon and the picture shown when the link is shared |
| `build.mjs` | Bundles `game/` into `public/`, which is what visitors get |

Vercel builds and publishes the site every time `main` changes.
