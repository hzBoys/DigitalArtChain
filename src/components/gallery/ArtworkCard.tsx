'use client'

import Link from 'next/link'
import { ArrowUpRight, Fingerprint } from 'lucide-react'
import type { ProofRecord } from '@/src/models/ProofRecord'
import { IPFS_GATEWAY } from '@/src/models/networkConfig'
import { shortenAddress, shortenHash } from '@/src/utils/formatters'

export function ArtworkCard({ record }: { record: ProofRecord }) {
  return (
    <article className="artwork-card">
      <Link href={`/art/${encodeURIComponent(record.fileHash)}`} className="artwork-card-link" aria-label={`Lihat detail karya ${record.title || 'tanpa judul'}`}>
        <div className="artwork-preview">
          {record.ipfsCid ? <img src={`${IPFS_GATEWAY.replace(/\/$/, '')}/${encodeURIComponent(record.ipfsCid)}`} alt={`Preview ber-watermark: ${record.title || record.category}`} loading="lazy" /> : <div className="artwork-placeholder" aria-hidden="true"><Fingerprint /><span>{record.category || 'KARYA'}</span></div>}
          <span className="artwork-open"><ArrowUpRight aria-hidden="true" /></span>
        </div>
        <div className="artwork-details">
          <div className="artwork-heading"><h3>{record.title || 'Karya tanpa judul'}</h3><span>{record.category || 'Tanpa kategori'}</span></div>
          <div className="artwork-meta"><code>{shortenHash(record.fileHash)}</code><span>{shortenAddress(record.creator)}</span></div>
          <span className="artwork-verify-link">Lihat detail karya <ArrowUpRight aria-hidden="true" /></span>
        </div>
      </Link>
    </article>
  )
}
