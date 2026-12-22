# Swell Street

![A surfer on a big blue wave. A humpback whale jumps out of the water in front of the surfer.](brand/og.jpg)

**Play it here: [swellstreet.vercel.app](https://swellstreet.vercel.app)**

Swell Street is a surfing game. The wave is a real market price.

When Bitcoin goes up, the wave goes up. When Bitcoin goes down, the wave goes down. You ride the price on a surfboard.

The game runs in your browser, on a computer or a phone. You do not need to install it.

## Why I made it

This is a fun project. I keep a personal benchmark for AI models, and this game is my one-shot test of Claude Opus 5.6.

One-shot means that the model gets one prompt. This was my prompt:

> Build me a big wave surfing game like this. Must run in browser. And be hyper realistic 3D like this. The only difference is that the waves are a representation of the financial markets. So visitors can ride the waves of different assets like btcusd etc

I also gave it two pictures of a different surfing game as an example. Opus 5.6 made a game that I could play.

I liked it, so I continued. I used more prompts to make the rules easier and to add whales, fish, live prices and this website. This page shows the game as it is now.

## What you see

| You see | It means |
| --- | --- |
| The top of the wave | The price of the market that you selected |
| Green arrows | The price goes up next. Go high. |
| Red arrows | The price goes down next. Go low. |
| A whale that jumps | One order bought $50,000 or more |
| A whale that hits the water with its tail | One order sold $50,000 or more |
| Fish that jump | Most of the small orders are buys |
| Fish that dive | Most of the small orders are sells |
| A tube | The price has a big drop |

## How to play

1. Open the game and select a market.
2. Push the **Start surfing** button.
3. Go up when the arrows are green.
4. Go down when the arrows are red.

Your height on the wave is the size of your bet. High on the wave is a big bet. Low on the wave is no bet. You start with $10,000 of game money.

| Action | Computer | Phone |
| --- | --- | --- |
| Go up or down | Up and down arrow keys, or `W` and `S` | Drag up or down |
| Stay at the same height | Release the keys | Lift your finger |
| Pause | `Esc` or `P` | Pause button |
| Sound | `M` | Pause menu |
| Guide arrows | `L` | Pause menu |

The pause menu also has a Pro mode. It adds jumps, speed control and more ways to fall.

## Where the prices come from

All prices are real. The server gets them from public sources. You do not need an API key.

Live waves show the last 5 hours for crypto. They show the last 24 hours for shares, gold and oil. You can also ride the past year of each market.

| Market | Source |
| --- | --- |
| Bitcoin, Ethereum, Solana, Dogecoin | Coinbase |
| Nvidia, Tesla, Apple, Strategy, Coinbase, Palantir, Robinhood | Kraken. These are tokens that follow the share price. |
| Gold | Coinbase. This is PAX Gold, a token for one ounce of gold. |
| Oil | Coinbase. This is a US crude oil futures contract. |
| VIX | Cboe, through [finance-vix](https://github.com/datasets/finance-vix), one time each day |
| Whales and fish on live waves | Bitstamp. The game looks at each trade from the last 5 hours. |

On the past year of Bitcoin, Ethereum and Solana, the whales show the biggest days for US ETFs. An ETF is a fund that people buy on the stock market.

There are also four famous waves: the crash of 1929, the S&P 500 from 1995, the crisis of 2008 and the Bitcoin boom of 2021.

Swell Street is a game. It is not financial advice.

## Run it on your computer

You need Node.js. Type these commands in the project folder:

```
npm install
npm run dev
```

Then open http://localhost:3000 in your browser.

## Files

| Folder or file | Contents |
| --- | --- |
| `game/` | The game: the page, the source code and the pictures |
| `api/` and `lib/` | The small server that gets live prices and trades |
| `brand/` | The icon and the picture for shared links |
| `build.mjs` | Makes the website from `game/` |

There is no game engine. The game draws the ocean, the sky, the surfer and the whales with WebGL 2. Vercel updates the website each time `main` changes.

## Credits

Made by [Dervin Dimanche](https://github.com/DervinEvolve). Claude Opus 5.6 wrote the code from my prompts.

- Surfer model: MakeHuman (CC0)
- Font: Archivo (OFL)
- Old prices and flows: Coin Metrics, currency-api, DefiLlama, US EIA, Cboe and Robert Shiller

Coin Metrics gives its community data for non-commercial use only. If you want to make money with this game, read the terms of each source first.
