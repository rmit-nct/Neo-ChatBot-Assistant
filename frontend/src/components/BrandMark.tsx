import { cn } from '@/lib/utils'

/**
 * Official NCT logomark (tilted "N") from the club branding.
 * The light asset is used on light backgrounds, the dark (neon) asset on dark.
 * Decorative here: the adjacent heading already names the product.
 */
export function BrandMark({
  className,
  variant = 'auto',
}: {
  className?: string
  variant?: 'auto' | 'light' | 'dark'
}) {
  if (variant === 'light') {
    return (
      <img
        src="/branding/nct-logo-light.png"
        alt=""
        aria-hidden="true"
        className={cn('object-contain', className)}
      />
    )
  }

  if (variant === 'dark') {
    return (
      <img
        src="/branding/nct-logo-dark.png"
        alt=""
        aria-hidden="true"
        className={cn('object-contain', className)}
      />
    )
  }

  return (
    <>
      <img
        src="/branding/nct-logo-light.png"
        alt=""
        aria-hidden="true"
        className={cn('object-contain dark:hidden', className)}
      />
      <img
        src="/branding/nct-logo-dark.png"
        alt=""
        aria-hidden="true"
        className={cn('hidden object-contain dark:block', className)}
      />
    </>
  )
}
