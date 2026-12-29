import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseArbitrumMaxFeePerGas } from '../src/services/arbitrumFee.ts'

test('batas gas tetap mencakup kenaikan base fee yang menolak transaksi 0,02 gwei', () => {
  const cap = chooseArbitrumMaxFeePerGas(20_000_000n, {
    gasPrice: 20_004_000n,
    maxFeePerGas: 40_000_000n,
  })
  assert.ok(cap >= 21_482_000n)
  assert.equal(cap, 60_012_000n)
})

test('harga terbaru yang lebih tinggi dari saran provider menjadi dasar batas', () => {
  const cap = chooseArbitrumMaxFeePerGas(35_000_000n, {
    gasPrice: 20_000_000n,
    maxFeePerGas: 40_000_000n,
  })
  assert.equal(cap, 105_000_000n)
})

test('gagal dengan pesan jelas jika RPC tidak memberi data harga', () => {
  assert.throws(() => chooseArbitrumMaxFeePerGas(null, { gasPrice: null, maxFeePerGas: null }), /belum dapat dibaca/)
})
