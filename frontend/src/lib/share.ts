/** Web Share (iOS share sheet, Android share). Printing from an installed iOS app is unreliable, so sharing the
 * link or image is the dependable way to get a receipt or poster out of the phone. */
export function canShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function'
}

/** Resolves true when shared, false when the user closed the share sheet or sharing isn't available. */
export async function share(data: ShareData): Promise<boolean> {
  if (!canShare()) return false
  try {
    if (data.files && navigator.canShare && !navigator.canShare({ files: data.files })) {
      const { files: _files, ...rest } = data
      void _files
      await navigator.share(rest)
    } else {
      await navigator.share(data)
    }
    return true
  } catch {
    return false // AbortError when the user closes the sheet
  }
}

export async function dataUrlToFile(dataUrl: string, name: string): Promise<File> {
  const blob = await (await fetch(dataUrl)).blob()
  return new File([blob], name, { type: blob.type || 'image/png' })
}
