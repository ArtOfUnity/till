import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fiatToLamports, lamportsToSolString, solStringToLamports, pressKey, FIAT_CODES } from '../src/features/till/lib/money.ts'
import { encodePaymentUrl, parsePaymentUrl, toStandardSolanaPayUrl } from '../src/features/till/lib/solana-pay.ts'
import { parseSimplePrice, parseSupportedCurrencies, parseMarketChart, computeVolatility, rateMarkupPercent } from '../src/features/till/lib/coingecko.ts'
import { verifyPayment } from '../src/features/till/lib/verify-payment.ts'

const fx = (n: string) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'))
const A = 'GsbwXfJraMomNxBcjYLcG3mxkBUiyWXAB32fGbSMQRdW'
const R = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'

test('fiat to lamports rounds up and round-trips', () => {
  const l = fiatToLamports(12.5, 118.42)
  assert.equal(l % 1000n, 0n)
  assert.ok(Number(l) / 1e9 >= 12.5 / 118.42)
  assert.equal(lamportsToSolString(l), '0.105557')
  assert.equal(solStringToLamports('0.105557'), l)
  assert.equal(fiatToLamports(0, 100), 0n)
  assert.throws(() => solStringToLamports('1.0000000001'))
})

test('keypad', () => {
  let s = '0'
  for (const k of ['1', '2', '.', '5', '0', '9']) s = pressKey(s, k, 'eur')
  assert.equal(s, '12.50')
  assert.equal(pressKey('12', '.', 'jpy'), '12')
  assert.equal(pressKey('7', 'back', 'eur'), '0')
})

test('solana pay round trip', () => {
  const url = encodePaymentUrl({ recipient: A, amount: '0.105557', reference: R, label: 'Café Lumen', message: 'Order 12 & co', fiat: '12.50', currency: 'eur' })
  assert.ok(url.startsWith(`solana:${A}?amount=0.105557&reference=${R}`))
  const p = parsePaymentUrl(url)
  const std = toStandardSolanaPayUrl(url)
  assert.ok(!/fiat=|currency=/.test(std))
  assert.equal(parsePaymentUrl(std).reference, R)
  assert.equal(parsePaymentUrl(std).amount, '0.105557')
  assert.equal(p.label, 'Café Lumen')
  assert.equal(p.message, 'Order 12 & co')
  assert.equal(p.fiat, '12.50')
  assert.equal(p.currency, 'eur')
  assert.throws(() => parsePaymentUrl('https://x'))
  assert.throws(() => parsePaymentUrl(`solana:${A}`))
  assert.throws(() => parsePaymentUrl(`solana:${A}?amount=-1`))
  // plain wallets' links without Till extras still parse
  assert.equal(parsePaymentUrl(`solana:${A}?amount=1`).fiat, undefined)
})

test('coingecko parsing', () => {
  const q = parseSimplePrice(fx('simple-price.json'), 'EUR')
  assert.equal(q.price, 118.42)
  assert.equal(q.change24h, -2.314)
  assert.equal(q.updatedAt, 1781179200000)
  assert.throws(() => parseSimplePrice(fx('simple-price.json'), 'gbp'))
  const cur = parseSupportedCurrencies(fx('supported-vs.json'), FIAT_CODES)
  assert.ok(cur.includes('eur') && cur.includes('ngn') && !cur.includes('btc') && !cur.includes('kes'))
  const pts = parseMarketChart(fx('market-chart.json'))
  assert.equal(pts.length, 289)
  const v = computeVolatility(pts)!
  assert.ok(v.range24h > 0 && v.change1h !== null)
  assert.ok([30, 60, 120].includes(v.lockSeconds))
  assert.equal(computeVolatility([[0, 100], [3_600_000, 100.1]])!.level, 'calm')
  assert.equal(computeVolatility([[0, 100], [3_600_000, 110]])!.level, 'wild')
})

test('rate markup', () => {
  assert.ok(Math.abs(rateMarkupPercent(100, 1, 100)) < 1e-9)
  assert.ok(Math.abs(rateMarkupPercent(100, 1.05, 100) - 5) < 1e-9)
})

test('verify payment', () => {
  const tx = { meta: { err: null, preBalances: [5e9, 1e9, 1], postBalances: [4.89e9, 1.105557e9, 1] }, transaction: { message: { accountKeys: ['payer', A, '11111111111111111111111111111111'] } } }
  assert.deepEqual(verifyPayment(tx, A, 105_557_000n), { ok: true, received: 105_557_000n })
  assert.equal(verifyPayment(tx, A, 200_000_000n).ok, false)
  assert.equal(verifyPayment(tx, R, 1n).ok, false)
  assert.equal(verifyPayment({ ...tx, meta: { ...tx.meta, err: { x: 1 } } }, A, 1n).ok, false)
  assert.equal(verifyPayment(null, A, 1n).ok, false)
})
