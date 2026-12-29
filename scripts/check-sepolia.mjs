import { existsSync, readFileSync } from 'node:fs'
import { Contract, JsonRpcProvider, ZeroHash, formatEther, isAddress } from 'ethers'
const artifact = JSON.parse(readFileSync(new URL('../src/models/ProofOfExistenceArtifact.json', import.meta.url), 'utf8'))

if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*(NEXT_PUBLIC_[A-Z_]+)=(.*)\s*$/)
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, '')
  }
}

const rpcUrl = process.env.NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC || 'https://sepolia-rollup.arbitrum.io/rpc'
const provider = new JsonRpcProvider(rpcUrl)
const walletIndex = process.argv.indexOf('--wallet')
const walletAddress = walletIndex >= 0 ? process.argv[walletIndex + 1] : undefined
const txIndex = process.argv.indexOf('--tx')
const transactionHash = txIndex >= 0 ? process.argv[txIndex + 1] : undefined
const contractAddress = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS

try {
  const chainId = (await provider.getNetwork()).chainId
  if (chainId !== 421614n) throw new Error(`RPC memakai chain ID ${chainId}, bukan Arbitrum Sepolia.`)
  const latestBlock = await provider.getBlockNumber()
  console.log(`Arbitrum Sepolia: chain ID ${chainId}, blok terbaru ${latestBlock}`)

  if (walletAddress) {
    if (!isAddress(walletAddress)) throw new Error('Alamat wallet tidak valid.')
    const balance = await provider.getBalance(walletAddress)
    console.log(`Saldo ${walletAddress}: ${formatEther(balance)} ETH`)
  }

  if (transactionHash) {
    if (!/^0x[a-fA-F0-9]{64}$/.test(transactionHash)) throw new Error('Hash transaksi tidak valid.')
    const receipt = await provider.getTransactionReceipt(transactionHash)
    if (!receipt) throw new Error('Transaksi belum ditemukan atau belum dikonfirmasi.')
    console.log(`Transaksi ${transactionHash}: status ${receipt.status}, blok ${receipt.blockNumber}, kontrak ${receipt.contractAddress ?? '-'}`)
    if (receipt.status !== 1) throw new Error('Transaksi gagal.')
  }

  if (contractAddress) {
    if (!isAddress(contractAddress)) throw new Error('NEXT_PUBLIC_CONTRACT_ADDRESS tidak valid.')
    const code = await provider.getCode(contractAddress)
    if (code === '0x') throw new Error('Tidak ada kode kontrak pada alamat yang dikonfigurasi.')
    if (code.toLowerCase() !== artifact.deployedBytecode.toLowerCase()) {
      throw new Error('Bytecode kontrak di chain tidak cocok dengan source/artifact proyek ini.')
    }
    const contract = new Contract(contractAddress, artifact.abi, provider)
    const emptyRecord = await contract.verifyWork(ZeroHash)
    if (emptyRecord.timestamp !== 0n) throw new Error('Respons verifyWork tidak sesuai kontrak ProofOfExistence.')
    const startBlock = Number(process.env.NEXT_PUBLIC_CONTRACT_START_BLOCK)
    if (!Number.isSafeInteger(startBlock) || startBlock < 1 || startBlock > latestBlock) {
      throw new Error('NEXT_PUBLIC_CONTRACT_START_BLOCK harus berisi blok deploy yang valid.')
    }
    console.log(`Kontrak ${contractAddress}: bytecode cocok, verifyWork berhasil, blok deploy ${startBlock}`)
  } else {
    console.log('Alamat kontrak belum diatur; pemeriksaan kontrak dilewati.')
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  provider.destroy()
}
