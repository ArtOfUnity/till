import { FIAT_CODES } from '@/features/till/lib/money'
import {
  parseMarketChart,
  parseSimplePrice,
  parseSupportedCurrencies,
  type SolQuote,
} from '@/features/till/lib/coingecko'

// The CoinGecko API key never ships in the APK. The app calls a tiny proxy (see /proxy) that adds the key
// server-side and forwards only three read-only CoinGecko endpoints. Override with EXPO_PUBLIC_PRICE_API_URL.
const DEFAULT_PRICE_API_URL = 'https://till-proxy.vercel.app'
export const PRICE_API_URL = (process.env.EXPO_PUBLIC_PRICE_API_URL || DEFAULT_PRICE_API_URL).replace(/\/+$/, '')

async function getJson(path: string): Promise<unknown> {
  if (!PRICE_API_URL) {
    throw new Error('Price service is not configured (EXPO_PUBLIC_PRICE_API_URL).')
  }
  const res = await fetch(`${PRICE_API_URL}${path}`, { headers: { accept: 'application/json' } })
  if (!res.ok) {
    throw new Error(res.status === 429 ? 'CoinGecko rate limit hit, retrying shortly.' : `Price service error ${res.status}`)
  }
  return res.json()
}

export async function fetchSolQuote(currency: string): Promise<SolQuote> {
  const cur = currency.toLowerCase()
  return parseSimplePrice(await getJson(`/api/price?vs=${encodeURIComponent(cur)}`), cur)
}

export async function fetchSolChart(currency: string): Promise<[number, number][]> {
  return parseMarketChart(await getJson(`/api/chart?vs=${encodeURIComponent(currency.toLowerCase())}`))
}

export async function fetchFiatCurrencies(): Promise<string[]> {
  return parseSupportedCurrencies(await getJson('/api/currencies'), FIAT_CODES)
}
