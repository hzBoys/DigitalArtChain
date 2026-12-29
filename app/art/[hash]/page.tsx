import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, Check, Fingerprint, ShieldCheck } from 'lucide-react'
import { Navbar } from '@/components/layout/Navbar'
import { CopyValueButton } from '@/src/components/CopyValueButton'
import { isBytes32Hash } from '@/src/models/ProofRecord'
import { EXPLORER_URL, IPFS_GATEWAY, getPublicRegistryAddress } from '@/src/models/networkConfig'
import { getPublicArtDetail } from '@/src/services/publicArt'
import { formatDateTime, shortenHash } from '@/src/utils/formatters'

export const metadata: Metadata = {
  title: 'Detail Karya — DigitalArtChain',
  description: 'Lihat preview publik karya dan bukti pencatatannya di Arbitrum Sepolia.',
}

export default async function ArtPage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params
  const fileHash = hash.toLowerCase()
  if (!isBytes32Hash(fileHash)) notFound()
  const detail = await getPublicArtDetail(fileHash)
  if (!detail) notFound()

  const { record, blockNumber } = detail
  const title = record.title || 'Karya tanpa judul'
  const explorer = EXPLORER_URL.replace(/\/$/, '')
  const previewUrl = `${IPFS_GATEWAY.replace(/\/$/, '')}/${encodeURIComponent(record.ipfsCid)}`
  const registryAddress = getPublicRegistryAddress()

  return (
    <>
      <Navbar />
      <main className="art-detail-route">
        <div className="art-detail-topline">
          <Link className="workflow-back-link" href="/gallery"><ArrowLeft aria-hidden="true" /> Kembali ke Galeri</Link>
          <span>DETAIL KARYA / ARBITRUM SEPOLIA</span>
        </div>

        <div className="art-detail-layout">
          <section className="art-detail-media" aria-label={`Preview karya ${title}`}>
            <div className="art-detail-image-frame">
              <span className="art-detail-image-loading">Memuat preview publik dari IPFS…</span>
              <img src={previewUrl} alt={`Preview ber-watermark dari ${title}`} />
              <span className="art-detail-image-tag">PREVIEW PUBLIK / IPFS</span>
            </div>
            <div className="art-detail-media-caption">
              <span><ShieldCheck aria-hidden="true" /> Preview ber-watermark. File master tetap di perangkat kreator.</span>
              <a href={previewUrl} target="_blank" rel="noopener noreferrer">Buka di IPFS <ArrowUpRight aria-hidden="true" /></a>
            </div>
          </section>

          <article className="art-detail-content">
            <div className="art-detail-status"><span className="status-pulse" /> BUKTI TERCATAT DI ARBITRUM SEPOLIA</div>
            <p className="art-detail-index">DIGITAL ART CHAIN / {shortenHash(fileHash)}</p>
            <h1>{title}</h1>
            <div className="art-detail-tags"><span>{record.category || 'Karya digital'}</span><span><Check aria-hidden="true" /> Bukti terverifikasi</span></div>

            <div className="art-detail-creator">
              <span>KREATOR / PENCATAT PERTAMA</span>
              <a href={`${explorer}/address/${record.creator}`} target="_blank" rel="noopener noreferrer">
                <strong>{record.creator}</strong><ArrowUpRight aria-hidden="true" />
              </a>
            </div>

            <section className="art-detail-panel" aria-labelledby="art-proof-title">
              <div className="art-detail-panel-heading"><Fingerprint aria-hidden="true" /><h2 id="art-proof-title">Bukti karya</h2></div>
              <dl className="art-detail-facts">
                <div><dt>Waktu pencatatan</dt><dd>{formatDateTime(record.timestamp)}</dd></div>
                <div><dt>Jaringan</dt><dd>Arbitrum Sepolia · Chain ID 421614</dd></div>
                <div><dt>Blok</dt><dd>{blockNumber !== null ? <a href={`${explorer}/block/${blockNumber}`} target="_blank" rel="noopener noreferrer">#{blockNumber.toLocaleString('id-ID')} <ArrowUpRight aria-hidden="true" /></a> : 'Nomor blok belum dapat dimuat'}</dd></div>
                <div><dt>Transaksi</dt><dd>{record.txHash ? <a href={`${explorer}/tx/${record.txHash}`} target="_blank" rel="noopener noreferrer">{shortenHash(record.txHash)} <ArrowUpRight aria-hidden="true" /></a> : 'Tautan transaksi belum dapat dimuat'}</dd></div>
                {registryAddress && <div><dt>Kontrak registri</dt><dd><a href={`${explorer}/address/${registryAddress}`} target="_blank" rel="noopener noreferrer">{registryAddress} <ArrowUpRight aria-hidden="true" /></a></dd></div>}
              </dl>
            </section>

            <section className="art-detail-identifiers" aria-label="Identitas digital karya">
              <div className="art-detail-identifier"><div><span>SIDIK JARI SHA-256</span><CopyValueButton value={record.fileHash} label="sidik jari SHA-256" /></div><code>{record.fileHash}</code></div>
              <div className="art-detail-identifier"><div><span>TANDA TANGAN WALLET</span><CopyValueButton value={record.signature} label="tanda tangan wallet" /></div><code>{record.signature}</code></div>
              {record.txHash && <div className="art-detail-identifier"><div><span>HASH TRANSAKSI</span><CopyValueButton value={record.txHash} label="hash transaksi" /></div><code>{record.txHash}</code></div>}
              <div className="art-detail-identifier"><div><span>IPFS CID</span><CopyValueButton value={record.ipfsCid} label="IPFS CID" /></div><code>{record.ipfsCid}</code></div>
            </section>

            <div className="art-detail-actions">
              <Link className="workflow-button workflow-button-primary" href={`/verify?hash=${encodeURIComponent(record.fileHash)}`}><ShieldCheck aria-hidden="true" /> Verifikasi bukti</Link>
              <Link className="workflow-button workflow-button-outline" href="/gallery">Lihat galeri</Link>
            </div>
            <p className="art-detail-footnote">Halaman ini menampilkan preview yang dipilih kreator untuk publik. Bukti blockchain mencatat fingerprint file, alamat pencatat, dan waktu transaksi.</p>
          </article>
        </div>
      </main>
    </>
  )
}
