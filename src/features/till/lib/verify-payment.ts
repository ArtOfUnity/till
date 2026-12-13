// Checks a confirmed transaction (getTransaction, encoding "json") pays at least `lamports`
// to `recipient`. Free of imports for Node unit tests.

export interface MinimalTx {
  meta: { err: unknown; preBalances: readonly (number | bigint)[]; postBalances: readonly (number | bigint)[] } | null
  transaction: { message: { accountKeys: readonly string[] } }
  blockTime?: number | bigint | null
}

export type VerifyResult = { ok: true; received: bigint } | { ok: false; reason: string }

export function verifyPayment(tx: MinimalTx | null, recipient: string, lamports: bigint): VerifyResult {
  if (!tx) return { ok: false, reason: 'Transaction not found yet' }
  if (!tx.meta) return { ok: false, reason: 'Transaction has no status' }
  if (tx.meta.err) return { ok: false, reason: 'Transaction failed on chain' }
  const index = tx.transaction.message.accountKeys.indexOf(recipient)
  if (index === -1) return { ok: false, reason: 'Payment went to a different wallet' }
  const received = BigInt(tx.meta.postBalances[index]) - BigInt(tx.meta.preBalances[index])
  if (received < lamports) return { ok: false, reason: 'Paid amount is too low' }
  return { ok: true, received }
}
