import { useStore } from '@nanostores/react'
import { address, type Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { $payout } from '@/features/till/data-access/till-store'
import { isBase58Address } from '@/features/till/lib/solana-pay'

/** Where a sale gets paid: the payout wallet from Settings, otherwise the connected wallet. */
export function usePayoutAddress(): { address: Address | null; source: 'settings' | 'wallet' | 'none' } {
  const payout = useStore($payout)
  const { account } = useMobileWallet()
  if (payout && isBase58Address(payout)) return { address: address(payout), source: 'settings' }
  if (account) return { address: account.address, source: 'wallet' }
  return { address: null, source: 'none' }
}
