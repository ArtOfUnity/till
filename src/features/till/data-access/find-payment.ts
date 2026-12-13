import type { Address, Signature } from '@solana/kit'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { verifyPayment, type MinimalTx } from '@/features/till/lib/verify-payment'

export type FindPaymentResult =
  | { status: 'waiting' }
  | { status: 'paid'; signature: string; received: bigint; blockTime: number | null }
  | { status: 'invalid'; signature: string; reason: string }

/** Solana Pay "find + validate": look up transactions that include the reference key, then check the transfer. */
export async function findPayment({
  client,
  lamports,
  recipient,
  reference,
}: {
  client: SolanaClient
  lamports: bigint
  recipient: Address
  reference: Address
}): Promise<FindPaymentResult> {
  const signatures = await client.rpc.getSignaturesForAddress(reference, { commitment: 'confirmed', limit: 10 }).send()
  if (signatures.length === 0) return { status: 'waiting' }

  let lastInvalid: FindPaymentResult | null = null
  // Oldest first, so a valid earlier payment wins over later noise.
  for (const entry of [...signatures].reverse()) {
    const tx = await client.rpc
      .getTransaction(entry.signature as Signature, {
        commitment: 'confirmed',
        encoding: 'json',
        maxSupportedTransactionVersion: 0,
      })
      .send()
    if (!tx) continue
    const result = verifyPayment(tx as unknown as MinimalTx, recipient, lamports)
    if (result.ok) {
      return {
        blockTime: tx.blockTime == null ? null : Number(tx.blockTime) * 1000,
        received: result.received,
        signature: entry.signature,
        status: 'paid',
      }
    }
    lastInvalid = { reason: result.reason, signature: entry.signature, status: 'invalid' }
  }
  return lastInvalid ?? { status: 'waiting' }
}
