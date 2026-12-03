import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** A QR code for `text` as a PNG data URL, drawn on this phone (nothing is sent anywhere). */
export function useQrPng(text: string | null): { png: string | null; failed: boolean } {
  const [state, setState] = useState<{ text: string | null; png: string | null; failed: boolean }>({
    text: null,
    png: null,
    failed: false,
  })

  useEffect(() => {
    if (!text) return
    let cancelled = false
    QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 2, width: 512 })
      .then((png) => {
        if (!cancelled) setState({ text, png, failed: false })
      })
      .catch(() => {
        if (!cancelled) setState({ text, png: null, failed: true })
      })
    return () => {
      cancelled = true
    }
  }, [text])

  // A QR drawn for an older amount is never shown for the new one.
  return state.text === text ? { png: state.png, failed: state.failed } : { png: null, failed: false }
}
