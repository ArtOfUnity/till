// Pure money helpers. No imports so they can be unit-tested in plain Node.

export const LAMPORTS_PER_SOL = 1_000_000_000n

// Fiat currencies CoinGecko quotes that a shop would actually price in.
// The live list from /simple/supported_vs_currencies is intersected with this.
export const FIAT_CODES = [
  'usd', 'eur', 'gbp', 'jpy', 'cny', 'inr', 'idr', 'php', 'thb', 'vnd', 'myr', 'sgd', 'krw', 'twd', 'hkd',
  'aud', 'nzd', 'cad', 'mxn', 'brl', 'ars', 'clp', 'ngn', 'zar', 'try', 'aed', 'sar', 'ils', 'pln', 'czk',
  'huf', 'sek', 'nok', 'dkk', 'chf', 'uah', 'pkr', 'bdt', 'lkr', 'kwd', 'bhd', 'gel', 'mmk', 'rub', 'kes',
] as const

const ZERO_DECIMAL = new Set(['jpy', 'krw', 'vnd', 'idr', 'clp', 'huf', 'twd', 'ugx', 'pkr', 'mmk', 'lkr'])

export function fiatDecimals(currency: string) {
  return ZERO_DECIMAL.has(currency.toLowerCase()) ? 0 : 2
}

/** Keypad input -> normalized decimal string, e.g. "12.5" stays "12.5", "007" -> "7". */
export function pressKey(current: string, key: string, currency: string): string {
  const decimals = fiatDecimals(currency)
  if (key === 'back') return current.length <= 1 ? '0' : current.slice(0, -1)
  if (key === 'clear') return '0'
  if (key === '.') {
    if (decimals === 0 || current.includes('.')) return current
    return current + '.'
  }
  if (!/^\d$/.test(key)) return current
  const [, frac] = current.split('.')
  if (frac !== undefined && frac.length >= decimals) return current
  if (current.replace('.', '').length >= 10) return current
  return current === '0' ? key : current + key
}

/** Fiat amount -> lamports at a SOL price, rounded UP to the nearest 1000 lamports (0.000001 SOL). */
export function fiatToLamports(fiat: number, solPrice: number): bigint {
  if (!(fiat > 0) || !(solPrice > 0)) return 0n
  const lamports = Math.ceil(((fiat / solPrice) * 1e9) / 1000) * 1000
  return BigInt(lamports)
}

/** Lamports -> SOL decimal string without trailing zeros, e.g. 1500000000n -> "1.5". */
export function lamportsToSolString(lamports: bigint): string {
  const whole = lamports / LAMPORTS_PER_SOL
  const frac = (lamports % LAMPORTS_PER_SOL).toString().padStart(9, '0').replace(/0+$/, '')
  return frac ? `${whole}.${frac}` : whole.toString()
}

/** SOL decimal string -> lamports. Throws on more than 9 decimals or bad input. */
export function solStringToLamports(sol: string): bigint {
  if (!/^\d+(\.\d{1,9})?$/.test(sol)) throw new Error(`Invalid SOL amount: ${sol}`)
  const [whole, frac = ''] = sol.split('.')
  return BigInt(whole) * LAMPORTS_PER_SOL + BigInt(frac.padEnd(9, '0'))
}

export function lamportsToSol(lamports: bigint): number {
  return Number(lamports) / 1e9
}

export function formatFiat(amount: number, currency: string): string {
  const code = currency.toUpperCase()
  const decimals = fiatDecimals(currency)
  try {
    return new Intl.NumberFormat(undefined, {
      currency: code,
      maximumFractionDigits: decimals,
      minimumFractionDigits: decimals,
      style: 'currency',
    }).format(amount)
  } catch {
    return `${amount.toFixed(decimals)} ${code}`
  }
}

/** Format a typed keypad string as money while the user is still typing ("12." stays visible). */
export function formatTyped(typed: string, currency: string): string {
  const n = Number(typed)
  const base = formatFiat(Number.isFinite(n) ? n : 0, currency)
  if (fiatDecimals(currency) === 0) return base
  const frac = typed.split('.')[1]
  if (frac === undefined) return base.replace(/[.,]00(?=\D*$)/, '')
  return base
}

export function formatSol(lamports: bigint, maxDecimals = 6): string {
  const sol = lamportsToSol(lamports)
  return `${sol.toLocaleString(undefined, { maximumFractionDigits: maxDecimals, minimumFractionDigits: 2 })} SOL`
}

export function formatPercent(p: number, digits = 1): string {
  const sign = p > 0 ? '+' : ''
  return `${sign}${p.toFixed(digits)}%`
}
