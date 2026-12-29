import Link from 'next/link'
import { Navbar } from '@/components/layout/Navbar'

export default function ArtNotFound() {
  return (
    <>
      <Navbar />
      <main className="art-detail-route art-detail-not-found">
        <p className="workflow-overline">KARYA TIDAK TERSEDIA</p>
        <h1>Preview publik tidak ditemukan.</h1>
        <p>Periksa sidik jari karya, atau buka Galeri untuk melihat karya yang memilih tampil secara publik.</p>
        <Link className="workflow-button workflow-button-primary" href="/gallery">Kembali ke Galeri</Link>
      </main>
    </>
  )
}
