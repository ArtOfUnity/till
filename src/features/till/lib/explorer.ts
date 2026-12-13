export function explorerTxUrl(signature: string, clusterId: string) {
  const suffix = clusterId.endsWith('devnet') ? '?cluster=devnet' : clusterId.endsWith('testnet') ? '?cluster=testnet' : ''
  return `https://explorer.solana.com/tx/${signature}${suffix}`
}

export function clusterLabel(clusterId: string) {
  return clusterId.replace('solana:', '').replace(/^\w/, (c) => c.toUpperCase())
}
