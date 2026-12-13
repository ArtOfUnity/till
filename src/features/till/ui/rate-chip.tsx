import { Chip } from 'heroui-native/chip'

import type { Volatility } from '@/features/till/lib/coingecko'

export function VolatilityChip({ volatility }: { volatility: Volatility }) {
  const label =
    volatility.level === 'calm'
      ? `SOL calm · quote held ${volatility.lockSeconds}s`
      : volatility.level === 'moving'
        ? `SOL moving · quote held ${volatility.lockSeconds}s`
        : `SOL volatile · quote held ${volatility.lockSeconds}s`
  const color = volatility.level === 'calm' ? 'success' : volatility.level === 'moving' ? 'warning' : 'danger'
  return (
    <Chip color={color} size="sm" variant="soft">
      {label}
    </Chip>
  )
}
