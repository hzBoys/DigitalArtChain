'use client'

import Link from 'next/link'
import { Navbar } from '@/components/layout/Navbar'

export default function ArtError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <Navbar />
      <main className="art-detail-route art-detail-not-found">
        <p className="workflow-overline">KONEKSI BLOCKCHAIN TERGANGGU</p>
        <h1>Detail karya belum dapat dimuat.</h1>
        <p>Data karya diambil langsung dari Arbitrum Sepolia. Coba muat ulang setelah koneksi RPC kembali tersedia.</p>
        <div className="art-detail-actions"><button className="workflow-button workflow-button-primary" type="button" onClick={() => retry()}>Coba lagi</button><Link className="workflow-button workflow-button-outline" href="/gallery">Kembali ke Galeri</Link></div>
      </main>
    </>
  )
}
