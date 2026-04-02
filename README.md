# Ergo Token Radar

## Live Demo

**[https://ad-ergo-token-radar-1775098131970.vercel.app](https://ad-ergo-token-radar-1775098131970.vercel.app)**

> Scan your Ergo wallet. Decode your token DNA.

A read-only, single-page web app that visualizes an Ergo wallet's complete token portfolio using live data from the Ergo Explorer API. Enter any Ergo wallet address and instantly see a polar area chart, diversity scores, whale classification, and an AI-style oracle reading of your token personality.

## Features

- **Polar Area Chart** — Visual breakdown of your wallet across 6 dimensions: ERG Wealth, Token Count, NFTs, Variety, Whale Index, and Type Diversity
- **Token Personality Oracle** — Personalized reading based on your holdings: The Ghost, The Purist, The Collector, The Degen Oracle, The Leviathan, The Explorer, or The Initiate
- **Whale Classification** — Shrimp / Fish / Dolphin / Shark / Whale tier badge
- **Diversity Score** — Composite 0–10 score measuring how well-spread your token portfolio is
- **Token Grid** — All holdings displayed with name, token ID, amount, and NFT/Rare/Token tags
- **Fully client-side** — No backend, no wallet connection, no private keys ever touched

## How to Use

1. Open `index.html` in any modern browser (or visit the live deployment)
2. Paste an Ergo wallet address starting with `9`
3. Click **SCAN** or press Enter
4. Read your token DNA

## How to Run Locally

```bash
# No build step needed — plain HTML/CSS/JS
open index.html
# or
npx serve .
```

## API

Uses the public [Ergo Explorer API](https://api.ergoplatform.com):
- `GET /api/v1/addresses/{address}/balance/confirmed` — fetches ERG balance + all token holdings

No API key required. All data is read-only.

## Tech Stack

- Vanilla HTML / CSS / JavaScript (no framework)
- [Chart.js 4](https://www.chartjs.org/) — polar area visualization
- Ergo Explorer REST API

## Scoring Logic

| Dimension | Max Score | Full Score At |
|-----------|-----------|---------------|
| ERG Wealth | 10 | 1,000 ERG |
| Token Count | 10 | 30+ tokens |
| NFTs | 10 | 10+ NFTs |
| Variety | 10 | 20+ token types |
| Whale Index | 10 | 5,000+ ERG |
| Type Diversity | 10 | Mixed NFT + fungible |

## Personality Tiers

| Personality | Trigger Condition |
|-------------|-------------------|
| The Ghost | No tokens, near-zero ERG |
| The Purist | ERG only, no tokens |
| The Collector | 70%+ of holdings are NFTs |
| The Degen Oracle | 15+ tokens, diversity ≥ 7 |
| The Leviathan | 1000+ ERG or whale score ≥ 7 |
| The Explorer | 5–14 tokens |
| The Initiate | New / small wallet |

## License

MIT — built by [Degens-World](https://github.com/Degens-World)
