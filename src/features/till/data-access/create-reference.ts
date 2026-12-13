import { getAddressDecoder, type Address } from '@solana/kit'

/** A random, never-used public key. Added to the payment so the shop's phone can find it on chain. */
export function createReference(): Address {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return getAddressDecoder().decode(bytes)
}
