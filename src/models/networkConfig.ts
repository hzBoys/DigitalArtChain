export const ARBITRUM_SEPOLIA = {
  chainId: 421614,
  chainIdHex: '0x66eee',
  chainName: 'Arbitrum Sepolia',
  nativeCurrency: {
    name: 'Arbitrum Sepolia Ether',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrls: [process.env.NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC ?? 'https://sepolia-rollup.arbitrum.io/rpc'],
  blockExplorerUrls: [process.env.NEXT_PUBLIC_EXPLORER_URL ?? 'https://sepolia.arbiscan.io'],
} as const

export const TARGET_CHAIN_ID = ARBITRUM_SEPOLIA.chainId
// Alamat dan blok deploy bersifat publik. Default ini memastikan build Vercel
// memakai registri bersama saat variabel NEXT_PUBLIC_* belum diatur.
export const SHARED_REGISTRY_ADDRESS = '0x2F5fC1DBCf5709c48484c46180F7bDe5d9F63505'
export const SHARED_REGISTRY_START_BLOCK = 342219152

export function getPublicRegistryAddress(): string | null {
  const configured = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS?.trim()
  if (configured && /^0x[a-fA-F0-9]{40}$/.test(configured) && !/^0x0{40}$/i.test(configured)) return configured
  if (process.env.NEXT_PUBLIC_ENABLE_CONTRACT_DEPLOY === 'true') return null
  return SHARED_REGISTRY_ADDRESS
}

export function getPublicRegistryStartBlock(): number | null {
  const configured = process.env.NEXT_PUBLIC_CONTRACT_START_BLOCK?.trim()
  const block = configured ? Number(configured) : NaN
  if (Number.isSafeInteger(block) && block >= 0) return block
  const address = getPublicRegistryAddress()
  return address?.toLowerCase() === SHARED_REGISTRY_ADDRESS.toLowerCase() ? SHARED_REGISTRY_START_BLOCK : null
}
export const EXPLORER_URL = ARBITRUM_SEPOLIA.blockExplorerUrls[0]
export const IPFS_GATEWAY = process.env.NEXT_PUBLIC_PINATA_GATEWAY ?? 'https://gateway.pinata.cloud/ipfs'
export const METAMASK_DOWNLOAD_URL = 'https://metamask.io/download/'
