import { getLocales } from 'expo-localization'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import { FIAT_CODES } from '@/features/till/lib/money'

const storage = createMMKV({ id: 'till' })

export interface Sale {
  id: string
  /** ms since epoch */
  at: number
  /** fiat the shop typed */
  fiat: number
  currency: string
  /** lamports as a decimal string (MMKV stores JSON) */
  lamports: string
  /** CoinGecko SOL price in `currency` when the quote was made */
  rate: number
  signature: string
  reference: string
  cluster: string
  note?: string
}

function read<T>(key: string, fallback: T): T {
  const raw = storage.getString(key)
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  storage.set(key, JSON.stringify(value))
}

function defaultCurrency() {
  const code = getLocales()[0]?.currencyCode?.toLowerCase()
  return code && (FIAT_CODES as readonly string[]).includes(code) ? code : 'usd'
}

export const $currency = atom<string>(read('currency', defaultCurrency()))
export const $shopName = atom<string>(read('shop-name', ''))
export const $sales = atom<Sale[]>(read('sales', []))
/** Optional fixed payout wallet. Empty = the connected wallet receives payments. */
export const $payout = atom<string>(read('payout', ''))

export function setPayout(value: string) {
  $payout.set(value.trim())
  write('payout', value.trim())
}

export function setCurrency(code: string) {
  $currency.set(code)
  write('currency', code)
}

export function setShopName(name: string) {
  const trimmed = name.slice(0, 40)
  $shopName.set(trimmed)
  write('shop-name', trimmed)
}

export function addSale(sale: Sale) {
  if ($sales.get().some((s) => s.signature === sale.signature)) return
  const next = [sale, ...$sales.get()].slice(0, 500)
  $sales.set(next)
  write('sales', next)
}

export function clearSales() {
  $sales.set([])
  write('sales', [])
}
