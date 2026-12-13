import { useQuery } from '@tanstack/react-query'

import { fetchFiatCurrencies, fetchSolChart, fetchSolQuote } from '@/features/till/data-access/price-api'
import { computeVolatility } from '@/features/till/lib/coingecko'

export function useSolQuote(currency: string) {
  return useQuery({
    queryFn: () => fetchSolQuote(currency),
    queryKey: ['sol-quote', currency],
    refetchInterval: 30_000,
    staleTime: 20_000,
  })
}

export function useSolChart(currency: string) {
  return useQuery({
    queryFn: () => fetchSolChart(currency),
    queryKey: ['sol-chart', currency],
    refetchInterval: 5 * 60_000,
    select: (points) => ({ points, volatility: computeVolatility(points) }),
    staleTime: 4 * 60_000,
  })
}

export function useFiatCurrencies() {
  return useQuery({
    queryFn: fetchFiatCurrencies,
    queryKey: ['fiat-currencies'],
    staleTime: 24 * 60 * 60_000,
  })
}
