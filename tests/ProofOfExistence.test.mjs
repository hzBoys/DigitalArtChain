import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ganache from 'ganache'
import solc from 'solc'
import { BrowserProvider, ContractFactory, Wallet, getBytes, sha256, toUtf8Bytes } from 'ethers'

const source = await readFile(new URL('../contracts/ProofOfExistence.sol', import.meta.url), 'utf8')
const artifact = JSON.parse(await readFile(new URL('../src/models/ProofOfExistenceArtifact.json', import.meta.url), 'utf8'))
const compilerInput = {
  language: 'Solidity',
  sources: { 'ProofOfExistence.sol': { content: source } },
  settings: {
    evmVersion: 'shanghai',
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } },
  },
}
const compilerOutput = JSON.parse(solc.compile(JSON.stringify(compilerInput)))
const compilationErrors = compilerOutput.errors?.filter((error) => error.severity === 'error') ?? []
assert.deepEqual(compilationErrors, [], 'Kontrak Solidity harus berhasil dikompilasi')
const compiled = compilerOutput.contracts['ProofOfExistence.sol'].ProofOfExistence

test('ABI dan bytecode tersimpan sesuai dengan source kontrak', () => {
  assert.deepEqual(artifact.abi, compiled.abi)
  assert.equal(artifact.bytecode, `0x${compiled.evm.bytecode.object}`)
  assert.equal(artifact.deployedBytecode, `0x${compiled.evm.deployedBytecode.object}`)
})

async function deployFixture() {
  const localChain = ganache.provider({
    chain: { chainId: 421614, hardfork: 'shanghai' },
    logging: { quiet: true },
    wallet: { deterministic: true },
  })
  const provider = new BrowserProvider(localChain)
  const accounts = Object.values(localChain.getInitialAccounts())
  const creator = new Wallet(accounts[0].secretKey, provider)
  const other = new Wallet(accounts[1].secretKey, provider)
  const factory = new ContractFactory(compiled.abi, `0x${compiled.evm.bytecode.object}`, creator)
  const contract = await factory.deploy()
  await contract.waitForDeployment()
  return { contract, creator, other, provider }
}

function workHash(label) {
  return sha256(toUtf8Bytes(label))
}

async function expectRevert(promise, reason) {
  await assert.rejects(promise, (error) => {
    assert.equal(error.code, 'CALL_EXCEPTION')
    assert.equal(error.info?.error?.data?.reason, reason)
    return true
  })
}

test('registrasi privat tersimpan, dapat diverifikasi, dan tidak masuk event galeri', async () => {
  const { contract, creator, provider } = await deployFixture()
  const hash = workHash('karya privat')
  const before = await contract.verifyWork(hash)
  assert.equal(before.timestamp, 0n)

  const signature = await creator.signMessage(getBytes(hash))
  const tx = await contract.registerWork(hash, signature, '', '', '')
  const receipt = await tx.wait()
  const record = await contract.verifyWork(hash)
  const block = await provider.getBlock(receipt.blockNumber)

  assert.equal(receipt.status, 1)
  assert.equal(record.creator, creator.address)
  assert.equal(record.timestamp, BigInt(block.timestamp))
  assert.equal(record.signature, signature)
  assert.equal(record.title, '')
  assert.equal(record.category, '')
  assert.equal(record.ipfsCid, '')
  const events = await contract.queryFilter(contract.filters.WorkRegistered())
  assert.equal(events.length, 1)
  assert.equal(events[0].args.ipfsCid, '')
})

test('registrasi publik memancarkan metadata dan CID untuk galeri', async () => {
  const { contract, creator } = await deployFixture()
  const hash = workHash('karya publik')
  const signature = await creator.signMessage(getBytes(hash))
  const cid = 'bafybeigdyrzt5examplecid'
  await (await contract.registerWork(hash, signature, 'Senja', 'Ilustrasi', cid)).wait()

  const record = await contract.verifyWork(hash)
  const events = await contract.queryFilter(contract.filters.WorkRegistered())
  assert.equal(record.title, 'Senja')
  assert.equal(record.category, 'Ilustrasi')
  assert.equal(record.ipfsCid, cid)
  assert.equal(events.length, 1)
  assert.equal(events[0].args.fileHash, hash)
  assert.equal(events[0].args.creator, creator.address)
  assert.equal(events[0].args.title, 'Senja')
  assert.equal(events[0].args.category, 'Ilustrasi')
  assert.equal(events[0].args.ipfsCid, cid)
})

test('hash kosong ditolak', async () => {
  const { contract, creator } = await deployFixture()
  const zeroHash = `0x${'00'.repeat(32)}`
  const signature = await creator.signMessage(getBytes(zeroHash))
  await expectRevert(contract.registerWork(zeroHash, signature, '', '', ''), 'Hash tidak valid!')
})

test('tanda tangan dari wallet lain dan format tidak valid ditolak', async () => {
  const { contract, other } = await deployFixture()
  const hash = workHash('bukan pemilik tanda tangan')
  const otherSignature = await other.signMessage(getBytes(hash))
  await expectRevert(contract.registerWork(hash, otherSignature, '', '', ''), 'Tanda tangan tidak cocok!')
  await expectRevert(contract.registerWork(hash, '0x1234', '', '', ''), 'Tanda tangan tidak valid!')
  assert.equal((await contract.verifyWork(hash)).timestamp, 0n)
})

test('pendaftaran ulang hash ditolak secara atomis dan pemilik pertama tetap tercatat', async () => {
  const { contract, creator, other } = await deployFixture()
  const hash = workHash('hash yang sama')
  const firstSignature = await creator.signMessage(getBytes(hash))
  await (await contract.registerWork(hash, firstSignature, 'Pertama', 'Fotografi', '')).wait()

  const secondSignature = await other.signMessage(getBytes(hash))
  await expectRevert(
    contract.connect(other).registerWork(hash, secondSignature, 'Kedua', 'Fotografi', ''),
    'Karya sudah terdaftar!',
  )
  const record = await contract.verifyWork(hash)
  assert.equal(record.creator, creator.address)
  assert.equal(record.title, 'Pertama')
  assert.equal((await contract.queryFilter(contract.filters.WorkRegistered())).length, 1)
})
