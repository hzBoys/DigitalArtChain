'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchGalleryPage } from '@/src/services/contractService'
import type { ProofRecord } from '@/src/models/ProofRecord'

export function useIpfsGallery() {
  const [records, setRecords] = useState<ProofRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const nextBlock = useRef<number | null | undefined>(undefined)
  const requestId = useRef(0)

  const loadPage = useCallback(async (reset = false) => {
    if (reset) nextBlock.current = undefined
    if (nextBlock.current === null) return
    const id = ++requestId.current
    setIsLoading(true)
    setError(null)
    try {
      const page = await fetchGalleryPage(nextBlock.current)
      if (id !== requestId.current) return
      nextBlock.current = page.nextBlock
      setHasMore(page.nextBlock !== null)
      setRecords((current) => {
        if (reset) return page.records
        const seen = new Set(current.map((record) => record.fileHash.toLowerCase()))
        return [...current, ...page.records.filter((record) => !seen.has(record.fileHash.toLowerCase()))]
      })
    } catch (loadError) {
      if (id === requestId.current) {
        setError(loadError instanceof Error ? loadError.message : 'Galeri gagal dimuat.')
      }
    } finally {
      if (id === requestId.current) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPage(true)
    return () => { requestId.current += 1 }
  }, [loadPage])

  return {
    records,
    error,
    isLoading,
    hasMore,
    refresh: () => loadPage(true),
    loadMore: () => loadPage(),
  }
}
