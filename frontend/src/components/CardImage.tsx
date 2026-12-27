import { useEffect, useState } from 'react'

export function resolveCardImageUrl(url?: string | null) {
  if (!url) return null
  if (url.startsWith('/card-images/')) return `/api${url}`
  return url
}

interface CardImageProps {
  src?: string | null
  alt: string
  className?: string
  iconClassName?: string
}

export function CardImage({ src, alt, className = '', iconClassName = '' }: CardImageProps) {
  const normalizedSrc = resolveCardImageUrl(src)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [normalizedSrc])

  if (!normalizedSrc || failed) {
    return (
      <span
        role="img"
        aria-label={`Imagem indisponível para ${alt}`}
        className={`material-symbols-outlined w-full h-full flex items-center justify-center text-outline ${iconClassName}`}
      >
        image
      </span>
    )
  }

  return (
    <img
      src={normalizedSrc}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  )
}
