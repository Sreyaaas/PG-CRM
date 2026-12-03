import { useQrPng } from '@/lib/useQrPng'
import { cn } from '@/lib/utils'

/**
 * The building's UPI QR with the amount filled in, for the tenant to scan with their phone's camera. Black on white
 * whatever the theme, since UPI apps read that best.
 */
export function QrImage({
  text,
  alt,
  className,
  testId,
}: {
  text: string
  alt: string
  className?: string
  testId?: string
}) {
  const { png } = useQrPng(text)
  return png ? (
    <img
      src={png}
      alt={alt}
      data-testid={testId}
      width={256}
      height={256}
      className={cn('aspect-square rounded-control border border-line bg-white', className)}
    />
  ) : (
    <div
      data-testid={testId}
      className={cn('aspect-square rounded-control border border-line bg-surface-2', className)}
      aria-hidden="true"
    />
  )
}
