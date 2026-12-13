import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Spinner } from 'heroui-native/spinner'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { $currency, $shopName } from '@/features/till/data-access/till-store'
import { usePayoutAddress } from '@/features/till/data-access/use-payout-address'
import { useSolChart, useSolQuote } from '@/features/till/data-access/use-prices'
import { fiatDecimals, fiatToLamports, formatFiat, formatPercent, formatSol, formatTyped, pressKey } from '@/features/till/lib/money'
import { CoinGeckoAttribution } from '@/features/till/ui/coingecko-attribution'
import { Keypad } from '@/features/till/ui/keypad'
import { VolatilityChip } from '@/features/till/ui/rate-chip'
import { Sparkline } from '@/features/till/ui/sparkline'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'

export function ChargeFeatureEntry() {
  const router = useRouter()
  const { tintColor } = useTheme()
  const currency = useStore($currency)
  const shopName = useStore($shopName)
  const { connect } = useMobileWallet()
  const payout = usePayoutAddress()
  const [typed, setTyped] = useState('0')
  const [note, setNote] = useState('')
  const quote = useSolQuote(currency)
  const chart = useSolChart(currency)

  const fiat = Number(typed)
  const lamports = quote.data ? fiatToLamports(fiat, quote.data.price) : 0n
  const change = quote.data?.change24h ?? null
  const canCharge = fiat > 0 && !!quote.data && !!payout.address

  return (
    <ScrollView className="flex-1 bg-white dark:bg-black" contentContainerClassName="gap-4 px-4 pb-6 pt-2">
      <View className="gap-1">
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">{shopName || 'New sale'}</Text>
        <Text
          accessibilityLabel={`Amount ${formatFiat(fiat, currency)}`}
          adjustsFontSizeToFit
          className="text-6xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50"
          numberOfLines={1}
        >
          {formatTyped(typed, currency)}
        </Text>
        <View className="min-h-6 flex-row items-center gap-2">
          {quote.isPending ? (
            <Spinner size="sm" />
          ) : quote.error ? (
            <Text className="text-sm text-red-600">{formatError(quote.error)}</Text>
          ) : (
            <Text className="text-base text-neutral-600 dark:text-neutral-300">
              {fiat > 0 ? `≈ ${formatSol(lamports)}` : `1 SOL = ${formatFiat(quote.data.price, currency)}`}
              {change !== null ? (
                <Text className={change >= 0 ? 'text-emerald-600' : 'text-red-500'}>{`  ${formatPercent(change)} 24h`}</Text>
              ) : null}
            </Text>
          )}
        </View>
      </View>

      <View className="gap-2 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-950">
        {chart.data ? (
          <>
            <Sparkline color={tintColor} points={chart.data.points} />
            <View className="flex-row items-center justify-between">
              {chart.data.volatility ? <VolatilityChip volatility={chart.data.volatility} /> : <View />}
              <Text className="text-xs text-neutral-500">
                {chart.data.volatility ? `24h range ${chart.data.volatility.range24h.toFixed(1)}%` : ''}
              </Text>
            </View>
          </>
        ) : (
          <View className="h-20 items-center justify-center">{chart.isPending ? <Spinner size="sm" /> : null}</View>
        )}
        <CoinGeckoAttribution updatedAt={quote.data?.updatedAt} />
      </View>

      <Keypad color={tintColor} onKey={(k) => setTyped((t) => pressKey(t, k, currency))} showDot={fiatDecimals(currency) > 0} />

      <View className="flex-row flex-wrap gap-2">
        {['Coffee', 'Lunch', 'Groceries', 'Tip'].map((label) => (
          <Pressable
            accessibilityRole="button"
            className={`rounded-full border px-3 py-1.5 ${note === label ? 'border-transparent bg-emerald-600' : 'border-neutral-300 dark:border-neutral-700'}`}
            key={label}
            onPress={() => setNote((n) => (n === label ? '' : label))}
          >
            <Text className={note === label ? 'text-white' : 'text-neutral-700 dark:text-neutral-300'}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {payout.address ? (
        <Button
          isDisabled={!canCharge}
          onPress={() =>
            router.push({ params: { currency, fiat: typed, id: String(Date.now()), note }, pathname: '/charge/request' })
          }
          size="lg"
        >
          <View className="flex-row items-center gap-2">
            <Ionicons color="white" name="qr-code-outline" size={20} />
            <Button.Label>{fiat > 0 ? `Charge ${formatFiat(fiat, currency)}` : 'Enter an amount'}</Button.Label>
          </View>
        </Button>
      ) : (
        <View className="gap-2">
          <WalletUiConnectButton connect={connect} size="lg">
            Connect wallet to get paid
          </WalletUiConnectButton>
          <Text className="text-center text-xs text-neutral-500">Or set a payout address in Settings.</Text>
        </View>
      )}
    </ScrollView>
  )
}
