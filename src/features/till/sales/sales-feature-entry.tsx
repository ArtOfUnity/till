import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { Card } from 'heroui-native/card'
import { Spinner } from 'heroui-native/spinner'
import { useMemo } from 'react'
import { FlatList, Linking, Pressable, Text, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { $currency, $sales, type Sale } from '@/features/till/data-access/till-store'
import { useSolQuote } from '@/features/till/data-access/use-prices'
import { clusterLabel, explorerTxUrl } from '@/features/till/lib/explorer'
import { formatFiat, formatPercent, formatSol, lamportsToSol } from '@/features/till/lib/money'
import { CoinGeckoAttribution } from '@/features/till/ui/coingecko-attribution'

function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function Summary({ currency, sales }: { currency: string; sales: Sale[] }) {
  const quote = useSolQuote(currency)
  const today = sales.filter((s) => s.at >= startOfToday() && s.currency === currency)
  const fiatTotal = today.reduce((sum, s) => sum + s.fiat, 0)
  const lamports = today.reduce((sum, s) => sum + BigInt(s.lamports), 0n)
  const worthNow = quote.data ? lamportsToSol(lamports) * quote.data.price : null
  const diff = worthNow !== null && fiatTotal > 0 ? ((worthNow - fiatTotal) / fiatTotal) * 100 : null

  return (
    <Card className="gap-3 p-5">
      <Text className="text-sm text-neutral-500 dark:text-neutral-400">{`Today · ${today.length} sale${today.length === 1 ? '' : 's'}`}</Text>
      <Text className="text-4xl font-bold text-neutral-900 dark:text-neutral-50">{formatFiat(fiatTotal, currency)}</Text>
      <Text className="text-base text-neutral-600 dark:text-neutral-300">{`${formatSol(lamports)} received`}</Text>
      <View className="flex-row items-center gap-2 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-900">
        <Ionicons color="#6B7280" name="pulse-outline" size={18} />
        {quote.isPending ? (
          <Spinner size="sm" />
        ) : worthNow === null ? (
          <Text className="text-neutral-500">Live value unavailable</Text>
        ) : (
          <Text className="flex-1 text-neutral-700 dark:text-neutral-200">
            {`Worth ${formatFiat(worthNow, currency)} now `}
            {diff !== null ? (
              <Text className={diff >= 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-red-500'}>
                {`(${formatPercent(diff)} vs. at sale)`}
              </Text>
            ) : null}
          </Text>
        )}
      </View>
      <CoinGeckoAttribution updatedAt={quote.data?.updatedAt} />
    </Card>
  )
}

export function SalesFeatureEntry() {
  const sales = useStore($sales)
  const currency = useStore($currency)
  const { mutedColor } = useTheme()
  const rows = useMemo(() => sales, [sales])

  return (
    <FlatList
      ListEmptyComponent={
        <View className="items-center gap-2 py-12">
          <Ionicons color={mutedColor} name="receipt-outline" size={40} />
          <Text className="text-neutral-500">Paid sales show up here.</Text>
        </View>
      }
      ListHeaderComponent={<Summary currency={currency} sales={sales} />}
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-3 px-4 pb-6 pt-2"
      data={rows}
      keyExtractor={(s) => s.id}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          className="flex-row items-center gap-3 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800"
          onPress={() => void Linking.openURL(explorerTxUrl(item.signature, item.cluster))}
        >
          <View className="h-10 w-10 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950">
            <Ionicons color="#10B981" name="arrow-down" size={20} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-base font-semibold text-neutral-900 dark:text-neutral-50">
              {formatFiat(item.fiat, item.currency)}
              {item.note ? <Text className="font-normal text-neutral-500">{`  ${item.note}`}</Text> : null}
            </Text>
            <Text className="text-xs text-neutral-500">
              {`${new Date(item.at).toLocaleString([], { day: 'numeric', hour: '2-digit', minute: '2-digit', month: 'short' })} · ${clusterLabel(item.cluster)}`}
            </Text>
          </View>
          <View className="items-end gap-0.5">
            <Text className="text-sm text-neutral-700 dark:text-neutral-200">{formatSol(BigInt(item.lamports), 4)}</Text>
            <Text className="text-xs text-neutral-500">{`@ ${formatFiat(item.rate, item.currency)}`}</Text>
          </View>
        </Pressable>
      )}
    />
  )
}
