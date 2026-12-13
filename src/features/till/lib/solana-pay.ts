// Minimal Solana Pay transfer-request URL encoder/parser (https://docs.solanapay.com/spec).
// Till adds two extra query params, `fiat` and `currency`, so the payer's phone can check the
// shop's exchange rate against CoinGecko. Wallets that don't know them ignore them.

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function isBase58Address(value: string) {
  return BASE58.test(value)
}

export interface TillPaymentRequest {
  recipient: string
  /** SOL decimal string */
  amount: string
  reference?: string
  label?: string
  message?: string
  memo?: string
  /** Fiat price the shop typed, decimal string */
  fiat?: string
  /** Lowercase CoinGecko vs_currency code, e.g. "eur" */
  currency?: string
}

export function encodePaymentUrl(req: TillPaymentRequest): string {
  const params: string[] = [`amount=${encodeURIComponent(req.amount)}`]
  if (req.reference) params.push(`reference=${encodeURIComponent(req.reference)}`)
  if (req.label) params.push(`label=${encodeURIComponent(req.label)}`)
  if (req.message) params.push(`message=${encodeURIComponent(req.message)}`)
  if (req.memo) params.push(`memo=${encodeURIComponent(req.memo)}`)
  if (req.fiat) params.push(`fiat=${encodeURIComponent(req.fiat)}`)
  if (req.currency) params.push(`currency=${encodeURIComponent(req.currency)}`)
  return `solana:${req.recipient}?${params.join('&')}`
}

export function parsePaymentUrl(input: string): TillPaymentRequest {
  const url = input.trim()
  if (!url.startsWith('solana:')) throw new Error('Not a Solana Pay link')
  const rest = url.slice('solana:'.length)
  const q = rest.indexOf('?')
  const recipient = decodeURIComponent(q === -1 ? rest : rest.slice(0, q))
  if (recipient.startsWith('http')) throw new Error('Transaction-request links are not supported yet')
  if (!isBase58Address(recipient)) throw new Error('Invalid recipient address')
  const query = q === -1 ? '' : rest.slice(q + 1)
  const get = (key: string) => {
    for (const part of query.split('&')) {
      const eq = part.indexOf('=')
      const k = eq === -1 ? part : part.slice(0, eq)
      if (k === key) return decodeURIComponent((eq === -1 ? '' : part.slice(eq + 1)).replace(/\+/g, ' '))
    }
    return undefined
  }
  const amount = get('amount')
  if (!amount) throw new Error('This link has no amount')
  if (!/^\d+(\.\d{1,9})?$/.test(amount)) throw new Error('Invalid amount')
  const reference = get('reference')
  if (reference && !isBase58Address(reference)) throw new Error('Invalid reference')
  const currency = get('currency')?.toLowerCase()
  const fiat = get('fiat')
  return {
    amount,
    currency: currency && /^[a-z]{3,5}$/.test(currency) ? currency : undefined,
    fiat: fiat && /^\d+(\.\d+)?$/.test(fiat) ? fiat : undefined,
    label: get('label'),
    memo: get('memo'),
    message: get('message'),
    recipient,
    reference,
  }
}

/**
 * The same request without Till's own `fiat` and `currency` fields, for handing to any
 * wallet app that opens standard Solana Pay links.
 */
export function toStandardSolanaPayUrl(url: string): string {
  const [base, query = ''] = url.split('?')
  const kept = query.split('&').filter((part) => part && !/^(fiat|currency)=/.test(part))
  return kept.length ? `${base}?${kept.join('&')}` : base
}
