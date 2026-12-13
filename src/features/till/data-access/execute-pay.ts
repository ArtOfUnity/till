import {
  AccountRole,
  type Address,
  address,
  appendTransactionMessageInstructions,
  assertIsTransactionMessageWithSingleSendingSigner,
  compileTransactionMessage,
  createTransactionMessage,
  getBase58Decoder,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  type Instruction,
  lamports as toLamports,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signAndSendTransactionMessageWithSigners,
  type TransactionMessageBytesBase64,
  type TransactionSendingSigner,
} from '@solana/kit'
import { getAddMemoInstruction } from '@solana-program/memo'
import { getTransferSolInstruction } from '@solana-program/system'
import type { Account } from '@wallet-ui/react-native-kit'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { solStringToLamports } from '@/features/till/lib/money'
import type { TillPaymentRequest } from '@/features/till/lib/solana-pay'

/** Builds the Solana Pay transfer (memo + SOL transfer tagged with the reference) and asks the wallet to sign and send it. */
export async function executePay({
  account,
  client,
  getTransactionSigner,
  request,
}: {
  account: Account
  client: SolanaClient
  getTransactionSigner: (address: Address, minContextSlot: bigint) => TransactionSendingSigner
  request: TillPaymentRequest
}): Promise<string> {
  const amount = solStringToLamports(request.amount)
  const {
    context: { slot: minContextSlot },
    value: latestBlockhash,
  } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const signer = getTransactionSigner(account.address, minContextSlot)

  const transfer = getTransferSolInstruction({
    amount: toLamports(amount),
    destination: address(request.recipient),
    source: signer,
  })
  const transferWithReference: Instruction = request.reference
    ? {
        ...transfer,
        accounts: [...transfer.accounts, { address: address(request.reference), role: AccountRole.READONLY }],
      }
    : transfer
  const instructions: Instruction[] = []
  if (request.memo) instructions.push(getAddMemoInstruction({ memo: request.memo }))
  instructions.push(transferWithReference)

  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(signer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  assertIsTransactionMessageWithSingleSendingSigner(message)

  const encoded = getCompiledTransactionMessageEncoder().encode(compileTransactionMessage(message))
  const [{ value: balance }, { value: fee }] = await Promise.all([
    client.rpc.getBalance(signer.address, { commitment: 'confirmed' }).send(),
    client.rpc
      .getFeeForMessage(getBase64Decoder().decode(encoded) as TransactionMessageBytesBase64, { commitment: 'confirmed' })
      .send(),
  ])
  if (balance < amount + (fee ?? 5000n)) {
    throw new Error('Not enough SOL in this wallet for the payment plus network fee.')
  }

  const signatureBytes = await signAndSendTransactionMessageWithSigners(message)
  const signature = getBase58Decoder().decode(signatureBytes)
  if (!signature) throw new Error('The wallet sent the payment but returned no signature.')
  return signature
}
