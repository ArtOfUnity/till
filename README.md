# Till: phone checkout for Solana, priced in your own currency

**Download the APK:** [till.apk](https://github.com/ArtOfUnity/till/releases/latest/download/till.apk) · **Demo video:** [2-minute demo on YouTube](https://youtu.be/GIQ_hP0-DjA)

Till turns any Android phone (and especially a Solana Seeker) into a card-terminal-style till for SOL payments.

- **The shop** types the price in its own currency (euro, baht, naira, peso, 40+ others). Till converts it to SOL at the live CoinGecko rate and shows a Solana Pay QR code. The phone watches the chain and lights up green the moment the payment lands.
- **The customer** scans the code with Till, sees the price in *their* home currency, and gets a rate check: is the shop's SOL price fair compared with CoinGecko? Then they pay with one tap through their mobile wallet (Mobile Wallet Adapter).
- **At closing time** the Sales tab shows the day's takings, the SOL received, and what that SOL is worth right now versus at the time of each sale.

It only makes sense on a phone: two people standing at a counter, one showing a QR code, the other scanning it.

Built for the CoinGecko × Superteam Long Tail hackathon, Seeker Mobile Apps track. Everything here was built from 1 December 2026, starting from the official Solana Mobile template (`npx solana-mobile@latest create`, template `expo-kit-wallet`).

| Charge | Check & pay | Paid |
|---|---|---|
| ![Charge screen: price typed in dollars, converted to SOL](docs/screenshots/1-charge.webp) | ![Check and pay screen with the fair-rate check](docs/screenshots/3-pay.webp) | ![Shop screen after the payment landed](docs/screenshots/4-received.webp) |

## How the CoinGecko API is used

CoinGecko data drives every number a shop or customer acts on. Data is attributed ("Data by CoinGecko API") on every screen where it appears.

| Endpoint | Where | What it does |
|---|---|---|
| `/simple/price?ids=solana&vs_currencies=…&include_24hr_change=true&include_last_updated_at=true` | Charge, Scan to pay, Check & pay, Sales | Converts the shop's fiat price to SOL; shows the customer the price in their own currency; values the day's takings at the current rate. Refreshed every 30 s. |
| `/coins/solana/market_chart?vs_currency=…&days=1` | Charge | 24 h sparkline, plus a **volatility guard**: Till measures the 24 h range and the last-hour move and sets how long a quoted SOL amount is held (120 s when calm, 60 s when moving, 30 s when volatile) before it re-prices. |
| `/simple/supported_vs_currencies` | Settings | The list of currencies a shop can price in (intersected with real fiat codes). |

**Rate check.** Till's QR codes carry the shop's fiat price and currency next to the SOL amount. The customer's phone fetches the CoinGecko rate in the shop's currency and computes the markup: within 1% shows a green "Fair rate" badge, 1–3% above turns it amber, and more than 3% above turns it red.

**The API key never ships in the APK.** The app calls a tiny proxy (`/proxy`, three read-only routes) that adds the key server-side from an environment variable and caches responses. The repo contains no key.

## How Solana Mobile is used

- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`): connect the shop's payout wallet, and **sign and send** the customer's payment. Tested end to end on **Solana mainnet with Solflare** on a Samsung Android phone (the demo video shows a real payment). Phantom's Android app did not show its approval prompt for Till in our tests, so we recommend Solflare. Seed Vault and the Fake Wallet speak the same protocol, but we have not tested them.
- **Solana Pay transfer requests**: the shop QR is a standard `solana:` URL with `amount`, `label`, `message`, `memo` and a fresh random `reference` key. Other Solana Pay wallets can pay it too, and the pay screen has an **Open in a wallet app instead** button that hands the same request to any installed Solana Pay wallet.
- **On-chain confirmation**: the shop's phone polls `getSignaturesForAddress(reference)` and validates the transaction with `getTransaction` (no error, right recipient, at least the quoted lamports) before marking the sale paid.
- **Seeker features**: the shop's primary **.skr domain** is shown on the QR screen and to the customer, and a **Seeker verified** badge appears when the shop wallet holds the **Seeker Genesis Token** (both read from mainnet). A customer can see they're paying `cafe.skr`, a verified Seeker owner, not a random address.
- Runs on **devnet** by default. For **mainnet**: Settings → Cluster → Mainnet, enter an RPC URL (for example `https://api.mainnet-beta.solana.com`), tap **Update URL**, then tap Mainnet again to select it.
- Till sends wallets a name-only app identity. Solflare runs an identity URL through a scam-site scanner that blocked our new host, even for a plain SOL transfer (other developers report the same from the Seeker's Seed Vault wallet). With a name-only identity the wallet shows Till as an unknown app, which you confirm with one switch.

## Try it (judges)

1. Install [till.apk](https://github.com/ArtOfUnity/till/releases/latest/download/till.apk) on an Android phone or emulator.
2. Install a wallet that supports Mobile Wallet Adapter. On **mainnet** we tested Solflare (switch Till to Mainnet as described above; a few cents of SOL is enough). On **devnet**, the [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/tree/main/android/fakewallet) works; fund it at [faucet.solana.com](https://faucet.solana.com).
3. **Charge:** Settings → Shop & currency → pick a currency (and a shop name). If you test on one phone with one wallet, paste any *other* address as the payout address, because a wallet paying itself receives nothing. Back on Charge, type an amount and tap **Charge**.
4. **Pay:** tap **Customer pays on this phone** (or scan the QR from a second phone with Till's **Pay** tab). Check the rate badge, tap **Connect wallet to pay**, then **Pay**, and approve in the wallet.
5. The QR screen turns green when the payment is confirmed on chain. Open **Sales** to see it.

## Build it yourself

Requirements: Node 22, JDK 17, Android SDK (API 37, NDK 27.1).

```bash
npm install
cp .env.example .env          # set EXPO_PUBLIC_PRICE_API_URL to your proxy
npm test                      # unit tests (pricing, Solana Pay, CoinGecko parsing, payment check, proxy)
npx expo prebuild -p android
cd android && ./gradlew assembleRelease   # APK in android/app/build/outputs/apk/release/
```

Or use the **Android APK** GitHub Action (`.github/workflows/android-apk.yml`): set the repository variable `PRICE_API_URL`, then publish a GitHub Release; the APK is attached to it as `till.apk`.

### Deploy the price proxy

The proxy is a zero-dependency Vercel project in `/proxy`:

1. Import the repo in Vercel and set **Root Directory** to `proxy`.
2. Add environment variables `COINGECKO_API_KEY` (your key) and `COINGECKO_PLAN` (`pro` for Analyst/paid keys, `demo` for free Demo keys).
3. Deploy. Routes: `/api/price?vs=eur`, `/api/chart?vs=eur`, `/api/currencies`.

## Project layout

```
src/features/till/lib/          pure logic: money math, Solana Pay URLs, CoinGecko parsing, payment check
src/features/till/data-access/  price client, MWA payment, on-chain lookup, local storage
src/features/till/charge|pay|sales|settings/   screens
proxy/                           CoinGecko key proxy (Vercel functions)
test/                            node:test unit tests + fixtures
```

## Roadmap

USDC settlement (SPL transfer) on mainnet, printable/NFC tap-to-pay, end-of-day export, and a dApp Store release.

## License

Apache-2.0. Based on the Solana Mobile `expo-kit-wallet` template.
