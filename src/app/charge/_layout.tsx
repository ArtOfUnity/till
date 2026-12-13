import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export default function Layout() {
  const { foregroundColor, navigationHeaderOptions, tintColor } = useTheme()

  return (
    <Stack screenOptions={{ gestureEnabled: true, ...navigationHeaderOptions }}>
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => (
            <ShellUiHeaderTitle foregroundColor={foregroundColor} icon="storefront-outline" tintColor={tintColor} title="Charge" />
          ),
          title: 'Charge',
        }}
      />
      <Stack.Screen
        name="request"
        options={{
          headerTitle: () => (
            <ShellUiHeaderTitle foregroundColor={foregroundColor} icon="qr-code-outline" tintColor={tintColor} title="Scan to pay" />
          ),
          title: 'Scan to pay',
        }}
      />
    </Stack>
  )
}
