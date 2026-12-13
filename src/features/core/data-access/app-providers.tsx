import { address } from '@solana/kit'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { AppIdentity } from '@wallet-ui/react-native-kit'
import { MobileWalletProvider } from '@wallet-ui/react-native-kit'
import { HeroUINativeProvider } from 'heroui-native/provider'
import { View } from 'react-native'
import { createMMKV } from 'react-native-mmkv'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import type { PropsWithChildren, ReactNode } from 'react'

import { ClusterProvider, useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createClusterProps } from '@/features/cluster/data-access/create-cluster-props'
import { ShellUiThemeStatusBar } from '@/features/shell/ui/shell-ui-theme-status-bar'

// No `uri` on purpose. Solflare and the Seeker's Seed Vault wallet run an identity uri through
// a scam-site scanner that hard-blocks new hosts ("Scam site detected"), even for a plain SOL
// transfer. The MWA spec makes every identity field optional, and name-only gets the normal
// approval screen.
const identity: AppIdentity = { name: 'Till' }

// Authorizations are bound to the identity they were granted for, so this build keeps them
// under a new key and never replays a token issued to an older identity.
const authorizationStorage = createMMKV({ id: 'till-wallet-authorization-v2' })
const AUTHORIZATION_KEY = 'authorization'
const authorizationCache: NonNullable<Parameters<typeof MobileWalletProvider>[0]['cache']> = {
  clear: async () => {
    authorizationStorage.remove(AUTHORIZATION_KEY)
  },
  get: async () => {
    const raw = authorizationStorage.getString(AUTHORIZATION_KEY)
    if (!raw) return undefined
    try {
      return JSON.parse(raw, (key, value) => (key === 'address' && typeof value === 'string' ? address(value) : value))
    } catch {
      return undefined
    }
  },
  set: async (value) => {
    if (value === undefined) authorizationStorage.remove(AUTHORIZATION_KEY)
    else authorizationStorage.set(AUTHORIZATION_KEY, JSON.stringify(value))
  },
}
const queryClient = new QueryClient()
const clusterConfig = createClusterProps()

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <HeroUINativeProvider config={{ devInfo: { stylingPrinciples: false } }}>
        <QueryClientProvider client={queryClient}>
          <ClusterProvider store={clusterConfig.store}>
            <AppWalletProviders>{children}</AppWalletProviders>
          </ClusterProvider>
        </QueryClientProvider>
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  )
}

function AppWalletProviders({ children }: PropsWithChildren) {
  const { cluster } = useAppCluster()

  return (
    <MobileWalletProvider cache={authorizationCache} cluster={cluster} identity={identity}>
      <View className="flex-1 bg-white dark:bg-black">
        {children}
        <ShellUiThemeStatusBar />
      </View>
    </MobileWalletProvider>
  )
}
