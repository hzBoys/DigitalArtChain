import type { FeeData } from 'ethers'

// maxFeePerGas adalah batas, bukan harga yang pasti dibayar. Arbitrum tidak
// memerlukan tip sequencer; biaya aktual mengikuti base fee saat transaksi masuk.
export function chooseArbitrumMaxFeePerGas(
  baseFeePerGas: bigint | null,
  feeData: Pick<FeeData, 'gasPrice' | 'maxFeePerGas'>,
): bigint {
  const baseFeeCap = (baseFeePerGas ?? BigInt(0)) * BigInt(3)
  const gasPriceCap = (feeData.gasPrice ?? BigInt(0)) * BigInt(3)
  const providerCap = feeData.maxFeePerGas ?? BigInt(0)
  const cap = [baseFeeCap, gasPriceCap, providerCap].reduce((highest, value) => value > highest ? value : highest, BigInt(0))
  if (cap <= BigInt(0)) throw new Error('Harga gas Arbitrum Sepolia belum dapat dibaca. Coba lagi sebentar.')
  return cap
}
