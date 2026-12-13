import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { address } from '@solana/kit'
import { useMutation } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { Spinner } from 'heroui-native/spinner'
import { useMemo, useState } from 'react'
import { Linking, ScrollView, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { executePay } from '@/features/till/data-access/execute-pay'
import { $currency } from '@/features/till/data-access/till-store'
import { useSolQuote } from '@/features/till/data-access/use-prices'
import { rateMarkupPercent } from '@/features/till/lib/coingecko'
import { clusterLabel, explorerTxUrl } from '@/features/till/lib/explorer'
import { formatFiat, formatPercent, formatSol, lamportsToSol, solStringToLamports } from '@/features/till/lib/money'
import { parsePaymentUrl, toStandardSolanaPayUrl } from '@/features/till/lib/solana-pay'
import { CoinGeckoAttribution } from '@/features/till/ui/coingecko-attribution'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

function RateCheck({ fiat, shopCurrency, sol }: { fiat: number; shopCurrency: string; sol: number }) {
  const shopQuote = useSolQuote(shopCurrency)
  if (shopQuote.isPending) return <Spinner size="sm" />
  if (!shopQuote.data) return <Text className="text-sm text-neutral-500">Could not check the shop&apos;s rate.</Text>
  const markup = rateMarkupPercent(fiat, sol, shopQuote.data.price)
  const fair = Math.abs(markup) <= 1
  const color = markup <= 1 ? 'success' : markup <= 3 ? 'warning' : 'danger'
  const text = fair
    ? `Fair rate · within ${Math.max(0.1, Math.abs(markup)).toFixed(1)}% of CoinGecko`
    : markup < 0
      ? `You pay ${Math.abs(markup).toFixed(1)}% less than CoinGecko rate`
      : `Shop rate is ${formatPercent(markup)} above CoinGecko`
  return (
    <View className="gap-1">
      <Chip className="self-start" color={color} size="md" variant="soft">
        {text}
      </Chip>
      <Text className="text-xs text-neutral-500">
        {`Shop charges ${formatFiat(fiat, shopCurrency)}. CoinGecko: 1 SOL = ${formatFiat(shopQuote.data.price, shopCurrency)}.`}
      </Text>
    </View>
  )
}

export function PayFeatureConfirm() {
  const { url } = useLocalSearchParams<{ url: string }>()
  // The Pay tab keeps this screen mounted between sales and only swaps its params, so key the
  // body by the request. Otherwise the previous sale's "Paid" state would show for a new request.
  return <PayConfirm key={url ?? ''} url={url} />
}

function PayConfirm({ url }: { url: string | undefined }) {
  const router = useRouter()
  const wallet = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const myCurrency = useStore($currency)
  const myQuote = useSolQuote(myCurrency)
  const [openError, setOpenError] = useState<string | null>(null)

  const parsed = useMemo(() => {
    try {
      return { request: parsePaymentUrl(url ?? '') }
    } catch (e) {
      return { error: formatError(e) }
    }
  }, [url])
  const request = parsed.request
  const recipient = request ? address(request.recipient) : address('11111111111111111111111111111111')
  const { data: skr } = useGetPrimarySkrDomain(recipient)
  const { data: seeker } = useHasSeekerGenesisToken(recipient)

  const pay = useMutation({
    mutationFn: async () => {
      if (!wallet.account || !request) throw new Error('Connect a wallet first')
      return executePay({ account: wallet.account, client, getTransactionSigner: wallet.getTransactionSigner, request })
    },
    onSuccess: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined),
  })

  if (!request) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white p-6 dark:bg-black">
        <Text className="text-center text-red-600">{parsed.error}</Text>
        <Button onPress={() => router.back()} variant="outline">
          <Button.Label>Back</Button.Label>
        </Button>
      </View>
    )
  }

  const lamports = solStringToLamports(request.amount)
  const sol = lamportsToSol(lamports)
  const fiat = request.fiat ? Number(request.fiat) : null

  if (pay.data) {
    return (
      <ScrollView className="flex-1 bg-white dark:bg-black" contentContainerClassName="flex-grow items-center justify-center gap-5 p-6">
        <View className="h-24 w-24 items-center justify-center rounded-full bg-emerald-500">
          <Ionicons color="white" name="checkmark" size={56} />
        </View>
        <Text className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">Paid</Text>
        <Text className="text-lg text-neutral-600 dark:text-neutral-300">
          {`${formatSol(lamports)} to ${request.label ?? skr ?? ellipsify(request.recipient)}`}
        </Text>
        <View className="w-full gap-3">
          <Button onPress={() => router.back()} size="lg">
            <Button.Label>Done</Button.Label>
          </Button>
          <Button onPress={() => void Linking.openURL(explorerTxUrl(pay.data, cluster.id))} variant="outline">
            <Button.Label>View on Solana Explorer</Button.Label>
          </Button>
        </View>
      </ScrollView>
    )
  }

  return (
    <ScrollView className="flex-1 bg-white dark:bg-black" contentContainerClassName="gap-4 px-4 pb-8 pt-2">
      <Card className="gap-3 p-5">
        <View className="flex-row items-center gap-2">
          <Ionicons color="#10B981" name="storefront-outline" size={22} />
          <Card.Title className="flex-1 text-xl font-bold">{request.label ?? 'Payment request'}</Card.Title>
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Chip size="sm" variant="soft">{skr ?? ellipsify(request.recipient)}</Chip>
          {seeker ? (
            <Chip color="success" size="sm" variant="soft">
              Seeker verified shop
            </Chip>
          ) : null}
          <Chip color="warning" size="sm" variant="soft">
            {clusterLabel(cluster.id)}
          </Chip>
        </View>
        {request.message ? <Card.Description>{request.message}</Card.Description> : null}
      </Card>

      <View className="items-center gap-1 py-2">
        <Text className="text-5xl font-bold text-neutral-900 dark:text-neutral-50">{formatSol(lamports)}</Text>
        {myQuote.data ? (
          <Text className="text-xl text-neutral-600 dark:text-neutral-300">
            {`≈ ${formatFiat(sol * myQuote.data.price, myCurrency)} in your currency`}
          </Text>
        ) : (
          <Spinner size="sm" />
        )}
      </View>

      {fiat && request.currency ? (
        <Card className="gap-2 p-4">
          <Card.Title className="text-base font-semibold">Rate check</Card.Title>
          <RateCheck fiat={fiat} shopCurrency={request.currency} sol={sol} />
        </Card>
      ) : (
        <Text className="text-sm text-neutral-500">This link has no shop price, so the rate can&apos;t be checked.</Text>
      )}
      <CoinGeckoAttribution updatedAt={myQuote.data?.updatedAt} />

      {pay.error ? <Text className="text-center text-sm text-red-600">{formatError(pay.error)}</Text> : null}

      {wallet.account ? (
        <Button isDisabled={pay.isPending} onPress={() => pay.mutate()} size="lg">
          {pay.isPending ? <Spinner color="white" size="sm" /> : null}
          <Button.Label>{pay.isPending ? 'Waiting for wallet…' : `Pay ${formatSol(lamports)}`}</Button.Label>
        </Button>
      ) : (
        <WalletUiConnectButton connect={wallet.connect} size="lg">
          Connect wallet to pay
        </WalletUiConnectButton>
      )}
      {openError ? <Text className="text-center text-sm text-red-600">{openError}</Text> : null}
      <Button
        onPress={() => {
          setOpenError(null)
          Linking.openURL(toStandardSolanaPayUrl(url ?? '')).catch(() =>
            setOpenError('No wallet app on this phone opens Solana Pay links.'),
          )
        }}
        variant="ghost"
      >
        <Button.Label>Open in a wallet app instead</Button.Label>
      </Button>
    </ScrollView>
  )
}
