import { Contract, Interface, JsonRpcProvider, type Log } from 'ethers'
import { isBytes32Hash, type ProofRecord } from '@/src/models/ProofRecord'
import { ARBITRUM_SEPOLIA, getPublicRegistryAddress, getPublicRegistryStartBlock } from '@/src/models/networkConfig'
import { PROOF_OF_EXISTENCE_ABI } from '@/src/models/proofOfExistenceAbi'

export interface PublicArtDetail {
  record: ProofRecord
  blockNumber: number | null
}

const LOG_WINDOW = 5_000

async function findRegistrationLog(
  provider: JsonRpcProvider,
  address: string,
  fileHash: string,
  timestamp: number,
): Promise<Log | null> {
  const deploymentBlock = getPublicRegistryStartBlock()
  if (deploymentBlock === null) return null

  const event = new Interface(PROOF_OF_EXISTENCE_ABI).getEvent('WorkRegistered')
  if (!event) return null
  const latestBlock = await provider.getBlockNumber()
  const recentFrom = Math.max(deploymentBlock, latestBlock - LOG_WINDOW + 1)
  const filter = { address, topics: [event.topicHash, fileHash] }
  const recent = await provider.getLogs({ ...filter, fromBlock: recentFrom, toBlock: latestBlock })
  if (recent[0]) return recent[0]
  if (recentFrom === deploymentBlock) return null

  // Event memakai block.timestamp yang sama dengan nilai di verifyWork.
  // Cari bloknya secara biner agar karya lama tidak memerlukan ribuan getLogs.
  let first = deploymentBlock
  let last = recentFrom - 1
  while (first < last) {
    const middle = Math.floor((first + last) / 2)
    const block = await provider.getBlock(middle)
    if (!block) return null
    if (block.timestamp < timestamp) first = middle + 1
    else last = middle
  }

  const firstBlock = await provider.getBlock(first)
  if (!firstBlock || firstBlock.timestamp !== timestamp) return null
  for (let fromBlock = first; fromBlock < recentFrom; fromBlock += LOG_WINDOW) {
    const toBlock = Math.min(fromBlock + LOG_WINDOW - 1, recentFrom - 1)
    const logs = await provider.getLogs({ ...filter, fromBlock, toBlock })
    if (logs[0]) return logs[0]
    const endBlock = await provider.getBlock(toBlock)
    if (!endBlock || endBlock.timestamp > timestamp) break
  }
  return null
}

export async function getPublicArtDetail(fileHash: string): Promise<PublicArtDetail | null> {
  if (!isBytes32Hash(fileHash)) return null
  const address = getPublicRegistryAddress()
  if (!address) return null

  const provider = new JsonRpcProvider(ARBITRUM_SEPOLIA.rpcUrls[0], ARBITRUM_SEPOLIA.chainId)
  const contract = new Contract(address, PROOF_OF_EXISTENCE_ABI, provider)
  const [creator, timestamp, signature, title, category, ipfsCid] = await contract.getFunction('verifyWork')(fileHash) as readonly [string, bigint, string, string, string, string]
  if (timestamp === BigInt(0) || !ipfsCid) return null

  let log: Log | null = null
  try {
    log = await findRegistrationLog(provider, address, fileHash, Number(timestamp))
  } catch {
    // Bukti dari mapping kontrak tetap ditampilkan jika RPC log sedang bermasalah.
  }
  return {
    record: {
      fileHash,
      creator,
      timestamp: Number(timestamp),
      signature,
      title,
      category,
      ipfsCid,
      txHash: log?.transactionHash ?? null,
      isMock: false,
    },
    blockNumber: log?.blockNumber ?? null,
  }
}
