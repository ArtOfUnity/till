import { useStore } from '@nanostores/react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { Spinner } from 'heroui-native/spinner'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { $currency, $payout, $shopName, clearSales, setCurrency, setPayout, setShopName } from '@/features/till/data-access/till-store'
import { useFiatCurrencies } from '@/features/till/data-access/use-prices'
import { isBase58Address } from '@/features/till/lib/solana-pay'
import { CoinGeckoAttribution } from '@/features/till/ui/coingecko-attribution'

export function SettingsFeatureShop() {
  const currency = useStore($currency)
  const shopName = useStore($shopName)
  const payout = useStore($payout)
  const { account } = useMobileWallet()
  const [nameDraft, setNameDraft] = useState(shopName)
  const [payoutDraft, setPayoutDraft] = useState(payout)
  const [status, setStatus] = useState<string | null>(null)
  const currencies = useFiatCurrencies()

  return (
    <ShellUiPage>
      <Card className="gap-3 p-5">
        <Card.Title className="text-xl font-bold">Shop</Card.Title>
        <Input onChangeText={setNameDraft} placeholder="Shop name shown to customers" value={nameDraft} />
        <Input
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setPayoutDraft}
          placeholder={account ? 'Payout address (empty = connected wallet)' : 'Payout address'}
          value={payoutDraft}
        />
        {status ? <Text className="text-sm text-neutral-600 dark:text-neutral-300">{status}</Text> : null}
        <Button
          onPress={() => {
            if (payoutDraft.trim() && !isBase58Address(payoutDraft.trim())) {
              setStatus('That payout address is not a valid Solana address.')
              return
            }
            setShopName(nameDraft)
            setPayout(payoutDraft)
            setStatus('Saved.')
          }}
          variant="outline"
        >
          <Button.Label>Save</Button.Label>
        </Button>
      </Card>

      <Card className="gap-3 p-5">
        <Card.Title className="text-xl font-bold">Your currency</Card.Title>
        <Card.Description>Prices you charge, and what you see when paying, use this currency.</Card.Description>
        {currencies.isPending ? (
          <Spinner size="sm" />
        ) : currencies.error ? (
          <Text className="text-sm text-red-600">Could not load currencies from CoinGecko.</Text>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {currencies.data.map((code) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: code === currency }}
                className={`min-w-14 items-center rounded-lg border px-2 py-1.5 ${code === currency ? 'border-transparent bg-emerald-600' : 'border-neutral-300 dark:border-neutral-700'}`}
                key={code}
                onPress={() => setCurrency(code)}
              >
                <Text className={code === currency ? 'font-semibold text-white' : 'text-neutral-700 dark:text-neutral-300'}>
                  {code.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <CoinGeckoAttribution />
      </Card>

      <Button onPress={() => clearSales()} variant="danger-soft">
        <Button.Label>Clear sales history</Button.Label>
      </Button>
    </ShellUiPage>
  )
}
