/** Camera QR scanning for the building's UPI QR, shared by the full app and Simple Mode. */

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>
}
type BarcodeDetectorCtor = new (opts: {
  formats: string[]
}) => BarcodeDetectorLike

/**
 * Starts the camera in `video` and calls `onText` with the first QR text found.
 * Uses the native BarcodeDetector API when present, otherwise the qr-scanner library.
 * Returns a stop function.
 */
export async function startScan(
  video: HTMLVideoElement,
  onText: (text: string) => void,
) {
  const Detector = (
    window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }
  ).BarcodeDetector
  if (Detector) {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
    })
    video.srcObject = stream
    await video.play()
    const detector = new Detector({ formats: ['qr_code'] })
    let stopped = false
    const tick = async () => {
      if (stopped) return
      try {
        const codes = await detector.detect(video)
        if (codes.length > 0 && codes[0].rawValue) {
          onText(codes[0].rawValue)
          return
        }
      } catch {
        // ignore a failed frame and keep scanning
      }
      setTimeout(tick, 250)
    }
    void tick()
    return () => {
      stopped = true
      stream.getTracks().forEach((t) => t.stop())
      video.srcObject = null
    }
  }

  const { default: QrScanner } = await import('qr-scanner')
  const scanner = new QrScanner(video, (result) => onText(result.data), {
    preferredCamera: 'environment',
    returnDetailedScanResult: true,
    highlightScanRegion: false,
  })
  await scanner.start()
  return () => {
    scanner.stop()
    scanner.destroy()
  }
}
