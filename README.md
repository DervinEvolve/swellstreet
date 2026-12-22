# Swell Street

<p align="center">
  <img src="media/hero.webp" width="100%" alt="A surfer rides a big blue wave. A humpback whale jumps out of the water. The text says: Whale bought $93K of Bitcoin.">
</p>

<p align="center">
  <a href="https://swellstreet.vercel.app"><img src="media/play.png" width="240" alt="Play the game"></a>
</p>

Swell Street is a surfing game. The wave is a real market price.

When Bitcoin goes up, the wave goes up. When Bitcoin goes down, the wave goes down. You ride the price on a surfboard.

The game runs in your browser, on a computer or a phone. You do not need to install it. Play it at [swellstreet.vercel.app](https://swellstreet.vercel.app).

## Why I made it

This is a fun project. I keep a personal benchmark for AI models, and this game is my one-shot test of Claude Opus 5.6.

One-shot means that the model gets one prompt. This was my prompt:

> Build me a big wave surfing game like this. Must run in browser. And be hyper realistic 3D like this. The only difference is that the waves are a representation of the financial markets. So visitors can ride the waves of different assets like btcusd etc

I also gave it two pictures of a different surfing game as an example. Opus 5.6 made a full game that I could play.

I liked it, so I continued. I used more prompts to make the rules easier and to add whales, fish, live prices and the website. The clips on this page show the game after those changes.

## What you see

<table>
  <tr>
    <th width="50%">Green: go high</th>
    <th width="50%">Red: go low</th>
  </tr>
  <tr>
    <td><img src="media/up.webp" width="100%" alt="The surfer climbs the wave. The arrows are green."></td>
    <td><img src="media/down.webp" width="100%" alt="The surfer goes down the wave. The arrows are red."></td>
  </tr>
  <tr>
    <td>Green arrows show that the price goes up next. Go high on the wave to earn money. This is the oil price.</td>
    <td>Red arrows show that the price goes down next. Go low on the wave to keep your money. This is the S&amp;P 500 after the crash of 1929.</td>
  </tr>
  <tr>
    <th width="50%">A whale buys</th>
    <th width="50%">A whale sells</th>
  </tr>
  <tr>
    <td><img src="media/whale.webp" width="100%" alt="A whale jumps out of the wave in front of the surfer."></td>
    <td><img src="media/tail.webp" width="100%" alt="A whale lifts its tail and hits the water."></td>
  </tr>
  <tr>
    <td>One order bought $257,000 of Bitcoin. A whale jumps out of the wave.</td>
    <td>One order sold $111,000 of Bitcoin. A whale hits the water with its tail.</td>
  </tr>
  <tr>
    <th width="50%">Small traders</th>
    <th width="50%">The tube</th>
  </tr>
  <tr>
    <td><img src="media/fish.webp" width="100%" alt="A school of fish swims in the wave and jumps."></td>
    <td><img src="media/tube.webp" width="100%" alt="The surfer rides inside the tube at sunset."></td>
  </tr>
  <tr>
    <td>The fish are small orders of less than $1,000. They jump when most of these orders are buys. They dive when most of them are sells.</td>
    <td>A big drop in the price makes a tube. Stay in the tube to get bonus money. This is the gold price.</td>
  </tr>
</table>

The whales and the fish are real orders. The live clips on this page use real prices from December 21 and 22, 2026.

## How to play

<img src="media/how.webp" width="100%" alt="The How to play screen of the game.">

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

There is also a Pro mode. To use it, open the pause menu and set **Difficulty** to Pro. Pro mode adds jumps, speed control and more ways to fall.

## Select a market

<img src="media/menu.webp" width="100%" alt="The menu. The wave and the sky change for each market.">

There are 18 waves. You can ride crypto, shares, gold, oil and the VIX. Four waves come from history. They show the crash of 1929, the S&P 500 from 1995, the crisis of 2008 and the Bitcoin boom of 2021.

Live waves show the last 5 hours for crypto. They show the last 24 hours for shares, gold and oil. You can also ride the past year of each market.

## The end of the ride

<img src="media/end.webp" width="100%" alt="The results screen shows the money at the end of the ride.">

The game shows how much money you have at the end. It also shows how much you have if you only buy and wait.

## On a phone

<table>
  <tr>
    <th width="33%">Nvidia</th>
    <th width="33%">Bitcoin</th>
    <th width="33%">Gold</th>
  </tr>
  <tr>
    <td><img src="media/phone-nvidia.webp" width="100%" alt="The Nvidia wave on a phone."></td>
    <td><img src="media/phone-bitcoin.webp" width="100%" alt="The Bitcoin wave on a phone. A whale jumps."></td>
    <td><img src="media/phone-gold.webp" width="100%" alt="The gold wave on a phone. The surfer is in the tube."></td>
  </tr>
</table>

## Where the prices come from

All prices are real. The server gets them from public sources. You do not need an API key.

| Market | Source |
| --- | --- |
| Bitcoin, Ethereum, Solana, Dogecoin | Coinbase |
| Nvidia, Tesla, Apple, Strategy, Coinbase, Palantir, Robinhood | Kraken. These are tokens that follow the share price. |
| Gold | Coinbase. This is PAX Gold, a token for one ounce of gold. |
| Oil | Coinbase. This is a US crude oil futures contract. |
| VIX | Cboe, through [finance-vix](https://github.com/datasets/finance-vix), one time each day |
| Whales and fish on live waves | Bitstamp. The game looks at each trade from the last 5 hours. |

A whale is one order of $50,000 or more. The game counts trades as one order when they are in the same second and on the same side.

On the past year of Bitcoin, Ethereum and Solana, the whales show the biggest days for US ETFs. An ETF is a fund that people buy on the stock market.

Swell Street is a game. It is not financial advice.

## Run it on your computer

You need Node.js 20 or later. Type these commands in the project folder:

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
| `media/` | The clips on this page |
| `brand/` | The icon and the picture for shared links |
| `build.mjs` | Makes the website from `game/` |

There is no game engine. The game draws the ocean, the sky, the surfer and the whales with WebGL 2. Vercel updates the website each time `main` changes.

## Credits

Made by [Dervin Dimanche](https://github.com/DervinEvolve). Claude Opus 5.6 wrote the code from my prompts.

- Surfer model: MakeHuman (CC0)
- Font: Archivo (OFL)
- Old prices and flows: Coin Metrics, currency-api, DefiLlama, US EIA, Cboe and Robert Shiller

Coin Metrics gives its community data for non-commercial use only. If you want to make money with this game, read the terms of each source first.
