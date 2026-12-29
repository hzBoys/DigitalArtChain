'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export function CopyValueButton({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setStatus('copied')
    } catch {
      setStatus('error')
    }
    window.setTimeout(() => setStatus('idle'), 2200)
  }

  return (
    <button className="copy-value-button" type="button" onClick={() => void copy()} aria-label={`Salin ${label}`} title={`Salin ${label}`}>
      {status === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{status === 'copied' ? 'Tersalin' : status === 'error' ? 'Gagal menyalin' : 'Salin'}</span>
    </button>
  )
}
