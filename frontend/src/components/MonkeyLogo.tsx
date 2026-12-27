import logoUrl from '../assets/logo.png'

export function MonkeyLogo({ size = 50 }: { size?: number }) {
  return (
    <img
      src={logoUrl}
      alt="Monkey"
      width={size}
      height={size}
      className="rounded-md object-contain"
      style={{ width: size, height: size }}
    />
  )
}
