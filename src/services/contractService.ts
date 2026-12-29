import { BrowserProvider, Contract, ContractFactory, Interface, JsonRpcProvider, getBytes, type BaseContract, type ContractTransactionResponse } from 'ethers'
import { ARBITRUM_SEPOLIA, EXPLORER_URL, getPublicRegistryAddress, getPublicRegistryStartBlock } from '@/src/models/networkConfig'
import { PROOF_OF_EXISTENCE_ABI } from '@/src/models/proofOfExistenceAbi'
import { addMockProof, getMockGallery, getMockProof } from '@/src/models/mockRegistry'
import { getSessionDeployment, setSessionDeployment } from '@/src/models/sessionDeployment'
import type { ProofRecord, RegistrationInput, RegistrationUiState } from '@/src/models/ProofRecord'
import { createWatermarkedPreview } from '@/src/utils/createWatermarkedPreview'
import { chooseArbitrumMaxFeePerGas } from '@/src/services/arbitrumFee'

export class ProofServiceError extends Error {
  constructor(message: string, readonly code?: string, readonly existingRecord?: ProofRecord | null) {
    super(message)
    this.name = 'ProofServiceError'
  }
}

function walletErrorCode(error: unknown): unknown {
  if (typeof error !== 'object' || error === null) return undefined
  if ('code' in error && (error.code === 4100 || error.code === 4001)) return error.code
  if ('error' in error) return walletErrorCode(error.error)
  if ('info' in error) return walletErrorCode(error.info)
  return undefined
}

function walletErrorContains(error: unknown, phrase: string): boolean {
  if (typeof error !== 'object' || error === null) return false
  if ('message' in error && typeof error.message === 'string' && error.message.toLowerCase().includes(phrase)) return true
  if ('error' in error && walletErrorContains(error.error, phrase)) return true
  if ('info' in error && walletErrorContains(error.info, phrase)) return true
  return false
}

function walletTransactionError(error: unknown): Error {
  if (walletErrorContains(error, 'max fee per gas less than block base fee')) {
    return new ProofServiceError('Harga gas Arbitrum Sepolia naik sebelum transaksi dikirim. Transaksi belum tercatat; coba lagi untuk mengambil harga terbaru. Pastikan MetaMask tidak memakai batas gas kustom yang terlalu rendah.', 'GAS_FEE_CHANGED')
  }
  if (walletErrorCode(error) === 4100) {
    return new ProofServiceError('MetaMask belum memberi izin transaksi untuk akun ini pada Arbitrum Sepolia. Putuskan koneksi situs di menu Connected sites MetaMask, muat ulang halaman, lalu Connect Wallet lagi.', 'WALLET_UNAUTHORIZED')
  }
  if (walletErrorCode(error) === 4001) {
    return new ProofServiceError('Transaksi dibatalkan di MetaMask.', 'USER_REJECTED')
  }
  return error instanceof Error ? error : new ProofServiceError('MetaMask menolak transaksi. Periksa akun dan jaringan yang aktif.', 'WALLET_ERROR')
}

export function isMockContract(): boolean {
  if (process.env.NEXT_PUBLIC_USE_MOCK_CONTRACT === 'true') return true
  if (process.env.NEXT_PUBLIC_USE_MOCK_CONTRACT === 'false') return false
  return process.env.NODE_ENV !== 'production'
}

export function getConfiguredContractAddress(): string | null {
  return getPublicRegistryAddress() ?? getSessionDeployment()?.address ?? null
}

function getPublicProvider(): JsonRpcProvider {
  return new JsonRpcProvider(
    process.env.NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC ?? ARBITRUM_SEPOLIA.rpcUrls[0],
    ARBITRUM_SEPOLIA.chainId,
  )
}

function getWalletProvider(): BrowserProvider {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new ProofServiceError('MetaMask belum terpasang. Pasang ekstensi resmi untuk melanjutkan.', 'NO_WALLET')
  }
  const provider = new BrowserProvider(window.ethereum as unknown as ConstructorParameters<typeof BrowserProvider>[0])
  return provider
}

function getReadContract(provider: JsonRpcProvider): Contract {
  const address = getConfiguredContractAddress()
  if (!address) {
    throw new ProofServiceError('Alamat kontrak Arbitrum Sepolia belum dikonfigurasi.', 'NO_CONTRACT')
  }
  return new Contract(address, PROOF_OF_EXISTENCE_ABI, provider)
}

function toProofRecord(
  fileHash: string,
  result: readonly [string, bigint, string, string, string, string],
): ProofRecord | null {
  const [creator, timestamp, signature, title, category, ipfsCid] = result
  if (Number(timestamp) === 0) return null
  return {
    fileHash,
    creator,
    timestamp: Number(timestamp),
    signature,
    title,
    category,
    ipfsCid,
    txHash: null,
    isMock: false,
  }
}

export async function verifyWork(fileHash: string): Promise<ProofRecord | null> {
  if (isMockContract()) return getMockProof(fileHash)
  const contract = getReadContract(getPublicProvider())
  const result = await contract.getFunction('verifyWork')(fileHash) as readonly [string, bigint, string, string, string, string]
  return toProofRecord(fileHash, result)
}

async function uploadGalleryPreview(input: RegistrationInput, creator: string, signature: string): Promise<string> {
  const preview = await createWatermarkedPreview(input.file, input.title, input.category, input.fileHash)
  const form = new FormData()
  form.set('preview', preview, 'digitalartchain-preview.webp')
  form.set('fileHash', input.fileHash)
  form.set('creator', creator)
  form.set('signature', signature)

  let response: Response
  try {
    response = await fetch('/api/ipfs/upload', { method: 'POST', body: form })
  } catch {
    throw new ProofServiceError('Koneksi unggah preview terputus. Coba kembali atau matikan opsi galeri untuk mendaftar secara privat.', 'IPFS_NETWORK')
  }
  const payload = await response.json() as { ipfsCid?: string; error?: string }
  if (!response.ok || !payload.ipfsCid) {
    throw new ProofServiceError(payload.error ?? 'Preview gagal diunggah. Coba kembali atau matikan opsi galeri untuk mendaftar secara privat.', 'IPFS_UPLOAD')
  }
  return payload.ipfsCid
}

export async function registerProof(
  input: RegistrationInput,
  onState: (state: RegistrationUiState) => void,
): Promise<ProofRecord> {
  if (isMockContract() && input.publishToGallery) {
    throw new ProofServiceError('Publikasi galeri memerlukan kontrak Arbitrum Sepolia yang aktif.', 'MOCK_GALLERY')
  }
  const duplicate = await verifyWork(input.fileHash)
  if (duplicate) {
    throw new ProofServiceError('Hash karya ini sudah terdaftar dan tidak dapat diklaim ulang.', 'DUPLICATE', duplicate)
  }

  const provider = getWalletProvider()
  await provider.send('eth_requestAccounts', [])
  const network = await provider.getNetwork()
  if (network.chainId !== BigInt(ARBITRUM_SEPOLIA.chainId)) {
    throw new ProofServiceError('Ganti wallet ke jaringan yang didukung sebelum mendaftar.', 'WRONG_NETWORK')
  }
  const signer = await provider.getSigner()
  const creator = await signer.getAddress()

  onState('AWAITING_SIGNATURE')
  let signature: string
  try {
    signature = await signer.signMessage(getBytes(input.fileHash))
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 4001) {
      throw new ProofServiceError('Permintaan tanda tangan dibatalkan oleh Anda.', 'USER_REJECTED')
    }
    throw error
  }

  let ipfsCid = ''
  if (input.publishToGallery) {
    onState('UPLOADING_PREVIEW')
    ipfsCid = await uploadGalleryPreview(input, creator, signature)
  }

  const recordBase = {
    fileHash: input.fileHash,
    creator,
    timestamp: Math.floor(Date.now() / 1000),
    signature,
    title: input.publishToGallery ? input.title.trim() : '',
    category: input.publishToGallery ? input.category : '',
    ipfsCid,
  }

  if (isMockContract()) {
    const record: ProofRecord = { ...recordBase, txHash: null, isMock: true }
    addMockProof(record)
    return record
  }

  const address = getConfiguredContractAddress()
  if (!address) {
    throw new ProofServiceError('Kontrak belum di-deploy. Gunakan tombol deploy di halaman ini, lalu ulangi pendaftaran.', 'NO_CONTRACT')
  }
  const contract = new Contract(address, PROOF_OF_EXISTENCE_ABI, signer)
  const readProvider = getPublicProvider()
  const [latestBlock, feeData] = await Promise.all([
    readProvider.getBlock('latest'),
    readProvider.getFeeData(),
  ])
  const maxFeePerGas = chooseArbitrumMaxFeePerGas(latestBlock?.baseFeePerGas ?? null, feeData)
  onState('AWAITING_TX_APPROVAL')
  let transaction: ContractTransactionResponse
  try {
    transaction = await contract.getFunction('registerWork')(
      input.fileHash,
      signature,
      recordBase.title,
      recordBase.category,
      ipfsCid,
      { maxFeePerGas, maxPriorityFeePerGas: BigInt(0) },
    )
  } catch (error) {
    throw walletTransactionError(error)
  }
  onState('MINING')
  const receipt = await transaction.wait()
  if (!receipt || receipt.status !== 1) {
    throw new ProofServiceError('Transaksi tidak berhasil dikonfirmasi. Periksa aktivitas dompet sebelum mencoba ulang.', 'TX_FAILED')
  }

  const confirmed = await verifyWork(input.fileHash)
  return {
    ...(confirmed ?? recordBase),
    txHash: transaction.hash,
    isMock: false,
  }
}

export async function deployProofContract(): Promise<{ address: string; blockNumber: number }> {
  const { default: artifact } = await import('@/src/models/ProofOfExistenceArtifact.json')
  const provider = getWalletProvider()
  await provider.send('eth_requestAccounts', [])
  const network = await provider.getNetwork()
  if (network.chainId !== BigInt(ARBITRUM_SEPOLIA.chainId)) {
    throw new ProofServiceError('Pindahkan wallet ke jaringan yang didukung sebelum deploy kontrak.', 'WRONG_NETWORK')
  }
  const signer = await provider.getSigner()
  const factory = new ContractFactory(artifact.abi, artifact.bytecode, signer)
  let contract: BaseContract
  try {
    contract = await factory.deploy()
  } catch (error) {
    throw walletTransactionError(error)
  }
  const transaction = contract.deploymentTransaction()
  const receipt = await transaction?.wait()
  if (!receipt || receipt.status !== 1) {
    throw new ProofServiceError('Deploy kontrak belum terkonfirmasi. Periksa aktivitas dompet.', 'DEPLOY_FAILED')
  }
  const deployment = { address: await contract.getAddress(), blockNumber: receipt.blockNumber }
  setSessionDeployment(deployment)
  return deployment
}

export interface GalleryPage {
  records: ProofRecord[]
  nextBlock: number | null
}

const GALLERY_PAGE_BLOCKS = 50_000
const GALLERY_LOG_CHUNK = 5_000

export async function fetchGalleryPage(beforeBlock?: number): Promise<GalleryPage> {
  if (isMockContract()) return { records: getMockGallery(), nextBlock: null }
  const provider = getPublicProvider()
  const contract = getReadContract(provider)
  const latestBlock = await provider.getBlockNumber()
  const configuredStartBlock = getPublicRegistryStartBlock()
  const sessionStartBlock = getSessionDeployment()?.blockNumber
  const deploymentBlock = configuredStartBlock ?? sessionStartBlock
  if (deploymentBlock === undefined || deploymentBlock === null || !Number.isSafeInteger(deploymentBlock) || deploymentBlock < 0) {
    throw new ProofServiceError('Blok deploy kontrak belum dikonfigurasi. Isi NEXT_PUBLIC_CONTRACT_START_BLOCK.', 'NO_START_BLOCK')
  }
  const toBlock = Math.min(beforeBlock ?? latestBlock, latestBlock)
  if (toBlock < deploymentBlock) return { records: [], nextBlock: null }
  const fromBlock = Math.max(deploymentBlock, toBlock - GALLERY_PAGE_BLOCKS + 1)
  const eventInterface = new Interface(PROOF_OF_EXISTENCE_ABI)
  const eventFragment = eventInterface.getEvent('WorkRegistered')
  if (!eventFragment) throw new ProofServiceError('Event kontrak tidak ditemukan.', 'ABI_EVENT_MISSING')

  const address = await contract.getAddress()
  const records: ProofRecord[] = []
  const chunkSize = GALLERY_LOG_CHUNK
  for (let start = fromBlock; start <= toBlock; start += chunkSize) {
    const end = Math.min(start + chunkSize - 1, toBlock)
    const logs = await provider.getLogs({
      address,
      fromBlock: start,
      toBlock: end,
      topics: [eventFragment.topicHash],
    })
    for (const log of logs) {
      const parsed = eventInterface.parseLog(log)
      if (!parsed) continue
      const [fileHash, creator, timestamp, title, category, ipfsCid] = parsed.args
      if (!String(ipfsCid)) continue
      records.push({
        fileHash: String(fileHash),
        creator: String(creator),
        timestamp: Number(timestamp),
        signature: '',
        title: String(title),
        category: String(category),
        ipfsCid: String(ipfsCid),
        txHash: log.transactionHash,
        isMock: false,
      })
    }
  }
  return {
    records: records.sort((left, right) => right.timestamp - left.timestamp),
    nextBlock: fromBlock > deploymentBlock ? fromBlock - 1 : null,
  }
}

export function getTransactionExplorerUrl(txHash: string): string {
  return `${EXPLORER_URL.replace(/\/$/, '')}/tx/${txHash}`
}

export function getAddressExplorerUrl(address: string): string {
  return `${EXPLORER_URL.replace(/\/$/, '')}/address/${address}`
}
