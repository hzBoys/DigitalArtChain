'use client'

import Image from 'next/image'
import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Fingerprint } from 'lucide-react'

const artworks = [
  {
    title: 'Ashina',
    artist: '@exhozt_',
    image: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Ashina-%E1%B4%98%CA%80%C9%AA%C9%B4%E1%B4%9B%EA%9C%B1%20-%20%C9%B4%EA%9C%B0%E1%B4%9B%20-%20%E1%B4%8D%E1%B4%8F%CA%80%E1%B4%87%CA%9F%C9%AA%C9%B4%E1%B4%8B%20%E1%B4%8F%C9%B4%20%E1%B4%8D%CA%8F%20%CA%99%C9%AA%E1%B4%8F%40exhozt%C2%A0%40exhozt_swipe%20for%20full._lofiart_animeaesthetic_p-xM7fFpUIDDbVTJiLt9pvlSPpc3MEi9.jpg',
    alt: 'Pagoda di bawah langit senja biru dan pohon sakura ungu',
  },
  {
    title: 'Exhausted',
    artist: '@rubahitam',
    image: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/90__motiondesign%20_motiongraphics%20_animation%20_3d%20_3dart%20_3drender%20_3danimation%20_cinema4d%20_c4d%20_sk-Ik8PY4DNsLWy2W6D8MePcB48sjPVfe.jpg',
    alt: 'Karya digital penuh warna menampilkan perangkat musik dan teknologi dalam ruang futuristik',
  },
  {
    title: "YOU CAN'T KILL ME",
    artist: '@bangerboyzz',
    image: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/YOU%20CAN%E2%80%99T%20KILL%20ME%20by%20%40bangerboyzz%20%F0%9F%97%A1Go%20show%20him%20some%20support%20for%20this%20absolutely%20sick%20artwork%21%F0%9F%90%88-qIfmcrLbzqdymh4aYdHANAAfMlAPdB.jpg',
    alt: 'Sosok berzirah gelap dengan pedang di kota malam berhujan',
  },
]

export function ArtworkShowcase() {
  const stackRef = useRef<HTMLDivElement>(null)
  const switchUntilRef = useRef(0)
  const [activeIndex, setActiveIndex] = useState(0)

  function switchTo(nextIndex: number) {
    switchUntilRef.current = Date.now() + 440
    if (stackRef.current) delete stackRef.current.dataset.tilting
    setActiveIndex(nextIndex)
  }

  function showPrevious() {
    switchTo((activeIndex - 1 + artworks.length) % artworks.length)
  }

  function showNext() {
    switchTo((activeIndex + 1) % artworks.length)
  }

  function handleCardClick(index: number) {
    if (index === activeIndex) {
      showNext()
      return
    }
    switchTo(index)
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || !stackRef.current) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    if (Date.now() > switchUntilRef.current) {
      stackRef.current.dataset.tilting = 'true'
    }
    stackRef.current.style.setProperty('--tilt-x', `${-y * 5}deg`)
    stackRef.current.style.setProperty('--tilt-y', `${x * 7}deg`)
  }

  function resetTilt() {
    if (!stackRef.current) return
    delete stackRef.current.dataset.tilting
    stackRef.current.style.setProperty('--tilt-x', '0deg')
    stackRef.current.style.setProperty('--tilt-y', '0deg')
  }

  return (
    <div className="proof-showcase">
      <div
        className="proof-card-stack"
        ref={stackRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
        aria-label="Tumpukan tiga karya digital interaktif"
      >
        {artworks.map((artwork, index) => {
          const layer = (index - activeIndex + artworks.length) % artworks.length
          const isFront = layer === 0
          return (
            <button
              type="button"
              className={`proof-card proof-card-layer proof-card-layer-${layer + 1}`}
              key={artwork.title}
              onClick={() => handleCardClick(index)}
              aria-pressed={isFront}
              aria-label={
                isFront
                  ? `${artwork.title} oleh ${artwork.artist}. Klik untuk ganti ke karya berikutnya.`
                  : `Tampilkan ${artwork.title} oleh ${artwork.artist} ke depan.`
              }
            >
              <div className="proof-artwork">
                <Image
                  className="proof-artwork-image"
                  src={artwork.image}
                  alt={artwork.alt}
                  fill
                  priority={index === 0}
                  sizes="(max-width: 640px) 84vw, 370px"
                />
                <div className="proof-artwork-tags" aria-hidden="true"><span>KARYA DIGITAL</span></div>
                <span className="proof-artwork-index" aria-hidden="true">DAC / 0{index + 1}</span>
              </div>
              <div className="proof-card-info">
                <div className="proof-card-title-wrap">
                  <span className="proof-card-label">IDENTITAS KARYA</span>
                  <strong>{artwork.title}</strong>
                  <span className="proof-card-artist">Karya oleh {artwork.artist}</span>
                </div>
                <span className="proof-card-icon"><Fingerprint size={20} strokeWidth={1.5} aria-hidden="true" /></span>
              </div>
            </button>
          )
        })}
      </div>

      <div className="proof-card-controls" aria-label="Navigasi kartu karya">
        <button type="button" className="proof-card-nav" onClick={showPrevious} aria-label="Karya sebelumnya">
          <ChevronLeft size={14} aria-hidden="true" />
        </button>
        <div className="proof-card-dots" role="group" aria-label="Pilih karya">
          {artworks.map((artwork, index) => (
            <button
              type="button"
              key={artwork.title}
              className={index === activeIndex ? 'proof-card-dot is-active' : 'proof-card-dot'}
              onClick={() => switchTo(index)}
              aria-pressed={index === activeIndex}
              aria-label={`Tampilkan ${artwork.title}`}
            >
              0{index + 1}
            </button>
          ))}
        </div>
        <button type="button" className="proof-card-nav" onClick={showNext} aria-label="Karya berikutnya">
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
      <span className="proof-card-hint" aria-live="polite">
        Klik kartu untuk ganti · {artworks[activeIndex].title}
      </span>
    </div>
  )
}
