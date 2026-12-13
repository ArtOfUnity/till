// Parsers for CoinGecko API responses (raw JSON passed through the Till price proxy).
// Kept free of imports so they can be unit-tested against saved fixtures in Node.

export interface SolQuote {
  currency: string
  price: number
  change24h: number | null
  updatedAt: number | null
}

/** GET /simple/price?ids=solana&vs_currencies=eur&include_24hr_change=true&include_last_updated_at=true */
export function parseSimplePrice(json: unknown, currency: string): SolQuote {
  const cur = currency.toLowerCase()
  const sol = (json as Record<string, Record<string, unknown>> | null)?.solana
  const price = sol?.[cur]
  if (typeof price !== 'number' || !(price > 0)) {
    throw new Error(`CoinGecko returned no SOL price in ${cur.toUpperCase()}`)
  }
  const change = sol?.[`${cur}_24h_change`]
  const updated = sol?.last_updated_at
  return {
    change24h: typeof change === 'number' ? change : null,
    currency: cur,
    price,
    updatedAt: typeof updated === 'number' ? updated * 1000 : null,
  }
}

/** GET /simple/supported_vs_currencies */
export function parseSupportedCurrencies(json: unknown, allowList: readonly string[]): string[] {
  if (!Array.isArray(json)) throw new Error('Unexpected currency list from CoinGecko')
  const live = new Set(json.filter((x): x is string => typeof x === 'string').map((x) => x.toLowerCase()))
  return allowList.filter((c) => live.has(c))
}

/** GET /coins/solana/market_chart?vs_currency=eur&days=1 -> [timestampMs, price][] */
export function parseMarketChart(json: unknown): [number, number][] {
  const prices = (json as { prices?: unknown } | null)?.prices
  if (!Array.isArray(prices)) throw new Error('Unexpected chart data from CoinGecko')
  return prices.filter(
    (p): p is [number, number] => Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number',
  )
}

export interface Volatility {
  /** (max - min) / min over the window, in percent */
  range24h: number
  /** price change over the last hour, in percent */
  change1h: number | null
  level: 'calm' | 'moving' | 'wild'
  /** how long a quoted SOL amount is held before Till re-prices it */
  lockSeconds: number
}

export function computeVolatility(points: [number, number][]): Volatility | null {
  if (points.length < 2) return null
  let min = Infinity
  let max = -Infinity
  for (const [, p] of points) {
    if (p < min) min = p
    if (p > max) max = p
  }
  const range24h = ((max - min) / min) * 100
  const last = points[points.length - 1]
  const hourAgo = last[0] - 60 * 60 * 1000
  let ref: [number, number] | undefined
  for (const pt of points) {
    if (pt[0] <= hourAgo) ref = pt
    else break
  }
  const change1h = ref ? ((last[1] - ref[1]) / ref[1]) * 100 : null
  const move1h = Math.abs(change1h ?? 0)
  const level = range24h >= 8 || move1h >= 2 ? 'wild' : range24h >= 3 || move1h >= 0.75 ? 'moving' : 'calm'
  const lockSeconds = level === 'wild' ? 30 : level === 'moving' ? 60 : 120
  return { change1h, level, lockSeconds, range24h }
}

/**
 * How much more (positive) or less (negative) the payer pays versus a fair conversion of the shop's
 * fiat price at the CoinGecko rate, in percent.
 */
export function rateMarkupPercent(fiat: number, solAmount: number, marketPrice: number): number {
  const fairSol = fiat / marketPrice
  return (solAmount / fairSol - 1) * 100
}
