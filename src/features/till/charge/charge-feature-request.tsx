import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import type { Address } from '@solana/kit'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Chip } from 'heroui-native/chip'
import { Spinner } from 'heroui-native/spinner'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Linking, ScrollView, Text, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { createReference } from '@/features/till/data-access/create-reference'
import { findPayment } from '@/features/till/data-access/find-payment'
import { $shopName, addSale } from '@/features/till/data-access/till-store'
import { usePayoutAddress } from '@/features/till/data-access/use-payout-address'
import { useSolChart, useSolQuote } from '@/features/till/data-access/use-prices'
import { clusterLabel, explorerTxUrl } from '@/features/till/lib/explorer'
import { fiatToLamports, formatFiat, formatSol, lamportsToSolString } from '@/features/till/lib/money'
import { encodePaymentUrl } from '@/features/till/lib/solana-pay'
import { CoinGeckoAttribution } from '@/features/till/ui/coingecko-attribution'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

interface Locked {
  price: number
  lamports: bigint
  expiresAt: number
}

type RequestParams = { currency: string; fiat: string; id?: string; note?: string }

export function ChargeFeatureRequest() {
  const params = useLocalSearchParams<RequestParams>()
  // One body per sale: a reused screen must never carry over the last sale's reference or "paid" state.
  return <ChargeRequest key={`${params.id ?? ''}|${params.currency}|${params.fiat}|${params.note ?? ''}`} params={params} />
}

function ChargeRequest({ params }: { params: RequestParams }) {
  const currency = params.currency ?? 'usd'
  const fiat = Number(params.fiat ?? '0')
  const note = params.note ?? ''
  const router = useRouter()
  const { tintColor } = useTheme()
  const { client, cluster } = useAppCluster()
  const shopName = useStore($shopName)
  const payout = usePayoutAddress()
  const quote = useSolQuote(currency)
  const chart = useSolChart(currency)
  const lockSeconds = chart.data?.volatility?.lockSeconds ?? 60

  const [reference] = useState<Address>(createReference)
  const [locked, setLocked] = useState<Locked | null>(null)
  const [now, setNow] = useState(0)
  const issued = useRef<bigint[]>([])
  const [paid, setPaid] = useState<{ signature: string; received: bigint } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const { data: skr } = useGetPrimarySkrDomain(payout.address ?? ('11111111111111111111111111111111' as Address))
  const { data: seeker } = useHasSeekerGenesisToken(payout.address ?? ('11111111111111111111111111111111' as Address))

  // Lock a quote, and re-price when the lock runs out (lock length follows CoinGecko 24h volatility).
  const latestQuote = useRef(quote.data)
  useEffect(() => {
    latestQuote.current = quote.data
  }, [quote.data])

  useEffect(() => {
    if (paid) return
    const tick = () => {
      const t = Date.now()
      const q = latestQuote.current
      setNow(t)
      setLocked((prev) => {
        if (!q || (prev && t < prev.expiresAt)) return prev
        const lamports = fiatToLamports(fiat, q.price)
        if (!issued.current.includes(lamports)) issued.current.push(lamports)
        return { expiresAt: t + lockSeconds * 1000, lamports, price: q.price }
      })
    }
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 1000)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [fiat, lockSeconds, paid])

  // Watch the chain for a transaction carrying our reference key.
  useEffect(() => {
    if (paid || !payout.address || !locked) return
    let stopped = false
    const recipient = payout.address
    const tick = async () => {
      try {
        const minIssued = issued.current.reduce((a, b) => (b < a ? b : a), issued.current[0] ?? locked.lamports)
        const result = await findPayment({ client, lamports: minIssued, recipient, reference })
        if (stopped) return
        if (result.status === 'paid') {
          setPaid({ received: result.received, signature: result.signature })
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
          addSale({
            at: result.blockTime ?? Date.now(),
            cluster: cluster.id,
            currency,
            fiat,
            id: reference,
            lamports: result.received.toString(),
            note: note || undefined,
            rate: locked.price,
            reference,
            signature: result.signature,
          })
        } else if (result.status === 'invalid') {
          setProblem(result.reason)
        }
      } catch {
        // network hiccup: keep polling
      }
    }
    const id = setInterval(() => void tick(), 2500)
    void tick()
    return () => {
      stopped = true
      clearInterval(id)
    }
  }, [client, cluster.id, currency, fiat, locked, note, paid, payout.address, reference])

  const url = useMemo(() => {
    if (!locked || !payout.address) return null
    return encodePaymentUrl({
      amount: lamportsToSolString(locked.lamports),
      currency,
      fiat: params.fiat,
      label: shopName || skr || 'Till',
      memo: `till:${reference.slice(0, 8)}`,
      message: `${formatFiat(fiat, currency)}${note ? ` · ${note}` : ''}`,
      recipient: payout.address,
      reference,
    })
  }, [currency, fiat, locked, note, params.fiat, payout.address, reference, shopName, skr])

  if (paid) {
    return (
      <ScrollView className="flex-1 bg-white dark:bg-black" contentContainerClassName="flex-grow items-center justify-center gap-5 p-6">
        <View className="h-24 w-24 items-center justify-center rounded-full bg-emerald-500">
          <Ionicons color="white" name="checkmark" size={56} />
        </View>
        <Text className="text-4xl font-bold text-neutral-900 dark:text-neutral-50">{formatFiat(fiat, currency)}</Text>
        <Text className="text-lg text-neutral-600 dark:text-neutral-300">{`Received ${formatSol(paid.received)}`}</Text>
        <Text className="text-xs text-neutral-500">{`on ${clusterLabel(cluster.id)} · ${ellipsify(paid.signature, 6)}`}</Text>
        <View className="w-full gap-3">
          <Button onPress={() => router.back()} size="lg">
            <Button.Label>New sale</Button.Label>
          </Button>
          <Button onPress={() => void Linking.openURL(explorerTxUrl(paid.signature, cluster.id))} variant="outline">
            <Button.Label>View on Solana Explorer</Button.Label>
          </Button>
        </View>
      </ScrollView>
    )
  }

  const secondsLeft = locked ? Math.max(0, Math.ceil((locked.expiresAt - now) / 1000)) : 0

  return (
    <ScrollView className="flex-1 bg-white dark:bg-black" contentContainerClassName="items-center gap-4 px-6 pb-8 pt-2">
      <View className="items-center gap-1">
        <Text className="text-5xl font-bold text-neutral-900 dark:text-neutral-50">{formatFiat(fiat, currency)}</Text>
        <Text className="text-base text-neutral-600 dark:text-neutral-300">
          {locked ? `${formatSol(locked.lamports)} at ${formatFiat(locked.price, currency)}/SOL` : ' '}
        </Text>
      </View>

      <View className="rounded-3xl bg-white p-4" style={{ elevation: 3 }}>
        {url ? <QRCode backgroundColor="white" color="#0A0A0A" size={250} value={url} /> : <View className="h-[250px] w-[250px] items-center justify-center"><Spinner /></View>}
      </View>

      <View className="flex-row flex-wrap items-center justify-center gap-2">
        <Chip size="sm" variant="soft">{`Pay to ${skr ?? ellipsify(payout.address ?? '')}`}</Chip>
        {seeker ? (
          <Chip color="success" size="sm" variant="soft">
            Seeker verified
          </Chip>
        ) : null}
        <Chip color="warning" size="sm" variant="soft">
          {clusterLabel(cluster.id)}
        </Chip>
      </View>

      <View className="w-full flex-row items-center justify-center gap-2">
        <Spinner size="sm" />
        <Text className="text-neutral-600 dark:text-neutral-300">{`Waiting for payment · price held ${secondsLeft}s`}</Text>
      </View>
      {problem ? <Text className="text-center text-sm text-red-600">{problem}</Text> : null}
      {quote.error ? <Text className="text-center text-sm text-red-600">{formatError(quote.error)}</Text> : null}

      <View className="w-full gap-3">
        <Button
          isDisabled={!url}
          onPress={() => url && router.push({ params: { url }, pathname: '/pay/confirm' })}
          variant="secondary"
        >
          <View className="flex-row items-center gap-2">
            <Ionicons color={tintColor} name="phone-portrait-outline" size={18} />
            <Button.Label>Customer pays on this phone</Button.Label>
          </View>
        </Button>
        <Button isDisabled={!url} onPress={() => url && void Clipboard.setStringAsync(url)} variant="ghost">
          <Button.Label>Copy payment link</Button.Label>
        </Button>
      </View>
      <CoinGeckoAttribution updatedAt={quote.data?.updatedAt} />
    </ScrollView>
  )
}
