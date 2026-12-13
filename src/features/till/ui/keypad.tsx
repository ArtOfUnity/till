import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { Pressable, Text, View } from 'react-native'

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'back'],
] as const

export function Keypad({ color, onKey, showDot }: { color: string; onKey: (key: string) => void; showDot: boolean }) {
  return (
    <View className="gap-2">
      {ROWS.map((row) => (
        <View className="flex-row gap-2" key={row.join()}>
          {row.map((key) => {
            const hidden = key === '.' && !showDot
            return (
              <Pressable
                accessibilityLabel={key === 'back' ? 'Delete' : key}
                accessibilityRole="button"
                className="h-16 flex-1 items-center justify-center rounded-2xl bg-neutral-100 active:bg-neutral-200 dark:bg-neutral-900 dark:active:bg-neutral-800"
                disabled={hidden}
                key={key}
                onLongPress={key === 'back' ? () => onKey('clear') : undefined}
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => undefined)
                  onKey(key)
                }}
                style={hidden ? { opacity: 0 } : undefined}
              >
                {key === 'back' ? (
                  <Ionicons color={color} name="backspace-outline" size={26} />
                ) : (
                  <Text className="text-3xl font-medium text-neutral-900 dark:text-neutral-50">{key}</Text>
                )}
              </Pressable>
            )
          })}
        </View>
      ))}
    </View>
  )
}
