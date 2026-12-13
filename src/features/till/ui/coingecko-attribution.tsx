import { Linking, Pressable, Text } from 'react-native'

import { cn } from 'heroui-native/utils'

/** Required wherever CoinGecko data appears (https://brand.coingecko.com/resources/attribution-guide). */
export function CoinGeckoAttribution({ className, updatedAt }: { className?: string; updatedAt?: number | null }) {
  const time = updatedAt ? ` · updated ${new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''
  return (
    <Pressable
      accessibilityRole="link"
      className={cn('self-center py-1', className)}
      onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
    >
      <Text className="text-center text-xs text-neutral-500 dark:text-neutral-400">
        Data by <Text className="font-semibold underline">CoinGecko API</Text>
        {time}
      </Text>
    </Pressable>
  )
}
