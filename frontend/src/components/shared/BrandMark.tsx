import { cn } from '@/lib/utils'

interface BrandMarkProps {
  iconUri?: string
  name?: string
  className?: string
  size?: number
}

export function BrandMark({ iconUri, name = '黑羽短腿机场', className, size = 28 }: BrandMarkProps) {
  const src = iconUri || '/qingzhou-mark.svg'
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg',
        iconUri ? 'border border-border bg-card' : 'bg-transparent',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <img src={src} alt={name} className="h-full w-full object-contain" />
    </span>
  )
}
