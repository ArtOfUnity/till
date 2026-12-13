import Ionicons from '@expo/vector-icons/Ionicons'
import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Clipboard from 'expo-clipboard'
import { useIsFocused, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { useRef, useState } from 'react'
import { Text, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { parsePaymentUrl } from '@/features/till/lib/solana-pay'
import { formatError } from '@/features/wallet/util/format-error'

export function PayFeatureScan() {
  const router = useRouter()
  const focused = useIsFocused()
  const { tintColor } = useTheme()
  const [permission, requestPermission] = useCameraPermissions()
  const [error, setError] = useState<string | null>(null)
  const handled = useRef(false)

  function open(value: string) {
    try {
      parsePaymentUrl(value)
      handled.current = true
      setError(null)
      router.push({ params: { url: value.trim() }, pathname: '/pay/confirm' })
      setTimeout(() => (handled.current = false), 1500)
    } catch (e) {
      setError(formatError(e))
    }
  }

  return (
    <View className="flex-1 gap-4 bg-white px-4 pb-6 pt-2 dark:bg-black">
      <Text className="text-base text-neutral-600 dark:text-neutral-300">
        Scan a shop&apos;s Solana Pay code. Till shows the price in your own currency and checks the shop&apos;s rate
        against CoinGecko before you pay.
      </Text>
      <View className="flex-1 overflow-hidden rounded-3xl bg-neutral-900">
        {permission?.granted && focused ? (
          <CameraView
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            facing="back"
            onBarcodeScanned={({ data }) => {
              if (!handled.current && data.startsWith('solana:')) open(data)
            }}
            style={{ flex: 1 }}
          />
        ) : (
          <View className="flex-1 items-center justify-center gap-4 p-6">
            <Ionicons color="#9CA3AF" name="scan-outline" size={64} />
            <Button onPress={() => void requestPermission()}>
              <Button.Label>{permission?.canAskAgain === false ? 'Camera blocked in Android settings' : 'Turn on camera'}</Button.Label>
            </Button>
          </View>
        )}
      </View>
      {error ? <Text className="text-center text-sm text-red-600">{error}</Text> : null}
      <Button
        onPress={async () => {
          const text = await Clipboard.getStringAsync()
          if (!text) setError('Clipboard is empty. Copy a solana: payment link first.')
          else open(text)
        }}
        variant="outline"
      >
        <View className="flex-row items-center gap-2">
          <Ionicons color={tintColor} name="clipboard-outline" size={18} />
          <Button.Label>Paste payment link</Button.Label>
        </View>
      </Button>
    </View>
  )
}
